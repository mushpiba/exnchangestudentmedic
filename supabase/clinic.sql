-- NARU 병·의원 계정과 환자 목록. pilot.sql 다음에 한 번 적용한다(같은 프로젝트).
--
-- 무엇을 담나
--   clinics         의원 계정 하나(로그인한 사람 = 그 의원). 의원 설정과 접수 질문지. QR에는 짧은 code만 들어간다.
--   visits          QR로 질문지에 답하고 '이 의원에 보내기'에 동의한 환자 한 명의 한 번 방문.
--   visit_messages  의원이 그 환자 휴대폰으로 보낸 것(호출, 질문, 안내, 양식, 비급여 동의서, 귀가 안내)과 환자의 답.
--   access_log      의원 쪽에서 환자 기록을 열고 보내고 지운 기록(개인정보 접속기록).
--
-- 지키는 것
--   * pilot.sql과 같은 방식: 테이블은 RLS를 켜고 정책을 두지 않는다. 브라우저는 테이블을 직접 읽거나 쓰지 못하고,
--     아래 SECURITY DEFINER 함수만 부른다. 함수가 호출자를 직접 확인한다.
--   * 환자는 계정이 없다. 보내면 방문 번호와 비밀 토큰을 받아 자기 휴대폰에만 둔다. 서버에는 토큰의 해시만 남는다.
--     토큰이 없으면 아무도 환자 쪽 함수로 그 방문을 열 수 없다.
--   * 동의 없이는 저장하지 않는다. 개인정보(이름·언어)와 민감정보(건강 상태 답)를 따로 동의받고, 동의한 문구의 판과
--     시각을 함께 남긴다(개인정보 보호법 제15조·제23조).
--   * 보관은 90일. 그보다 오래된 방문은 의원 쪽 함수가 불릴 때마다 지운다(public.clinic_retention()).
--     환자는 그 전에도 자기 휴대폰에서 지울 수 있고, 의원도 지울 수 있다.
--   * 환자 수는 의원 자신의 목록과 달력에만 보인다. NARU의 리포트·계약·영업 자료에는 쓰지 않는다(결정 2·25·35).
begin;

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users on delete cascade,
  code text not null unique check (code ~ '^[a-f0-9]{8}$'),
  name text not null default '' check (length(name) <= 80),
  name_en text not null default '' check (length(name_en) <= 120),
  -- 기기에 있던 의원 설정을 그대로 옮긴 것(주소, 전화, 진료 시간, 진료과, 응대 언어, 전화 통역).
  profile jsonb not null default '{}'::jsonb check (pg_column_size(profile) <= 20000),
  -- 접수 질문지 {picked: [줄 번호], own: [{kind, ko}]}. 고쳐도 QR(code)은 그대로다.
  sheet jsonb check (sheet is null or pg_column_size(sheet) <= 20000),
  -- 환자 정보 처리 위탁과 직원 열람 조건에 동의한 시각. 없으면 환자 정보를 받지 않는다.
  agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  clinic uuid not null references public.clinics on delete cascade,
  token_hash text not null,
  -- 달력은 한국 날짜로 묶는다.
  day date not null default ((now() at time zone 'Asia/Seoul')::date),
  created_at timestamptz not null default now(),
  locale text not null check (length(locale) between 2 and 10),
  name text not null check (length(trim(name)) between 1 and 60),
  -- 환자가 답한 그때의 질문지. 의원이 나중에 질문지를 고쳐도 지난 답이 엉키지 않는다.
  sheet jsonb not null check (pg_column_size(sheet) <= 20000),
  -- {"n<줄 번호>": "yes"|"no"|"unknown", "o<직접 적은 줄 순서>": ...}
  answers jsonb not null check (pg_column_size(answers) <= 8000),
  -- {version, personal: true, sensitive: true}. 동의한 문구의 판.
  consent jsonb not null,
  consent_at timestamptz not null default now(),
  called_at timestamptz,
  done_at timestamptz
);
create index visits_day on public.visits (clinic, day, created_at);
create index visits_age on public.visits (created_at);

create table public.visit_messages (
  id uuid primary key default gen_random_uuid(),
  visit uuid not null references public.visits on delete cascade,
  kind text not null check (kind in ('call', 'ask', 'tell', 'form', 'consent', 'homecare')),
  body jsonb not null check (pg_column_size(body) <= 20000),
  -- 서명 그림이 들어갈 수 있어 넉넉히 둔다.
  answer jsonb check (answer is null or pg_column_size(answer) <= 200000),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  answered_at timestamptz
);
create index visit_messages_visit on public.visit_messages (visit, created_at);

create table public.access_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  clinic uuid,
  visit uuid,
  action text not null check (length(action) <= 40)
);
create index access_log_clinic on public.access_log (clinic, at);

alter table public.clinics enable row level security;
alter table public.visits enable row level security;
alter table public.visit_messages enable row level security;
alter table public.access_log enable row level security;
revoke all on public.clinics, public.visits, public.visit_messages, public.access_log from public, anon, authenticated;

-- 보관 기간. 바꾸려면 이 숫자 하나와 환자 동의 문구(visit.consent.keep)를 같이 바꾼다.
create function public.clinic_retention() returns interval
language sql immutable set search_path = '' as $$ select interval '90 days' $$;

-- 보관 기간이 지난 방문(답·메시지·서명 포함)과 2년 지난 접속기록을 지운다.
create function public.purge_old_visits() returns void
language sql security definer set search_path = '' as $$
  delete from public.visits where created_at < now() - public.clinic_retention();
  delete from public.access_log where at < now() - interval '2 years';
$$;

-- 로그인한 사람의 의원, 없으면 오류.
create function public.require_clinic() returns public.clinics
language plpgsql stable security definer set search_path = '' as $$
declare c public.clinics;
begin
  select * into c from public.clinics where owner = auth.uid();
  if c.id is null then raise exception 'no clinic' using errcode = '42501'; end if;
  return c;
end $$;

-- 토큰이 맞는 방문, 아니면 오류. 환자 쪽 함수가 모두 이것을 거친다.
create function public.visit_for_token(p_visit uuid, p_token text) returns public.visits
language plpgsql stable security definer set search_path = '' as $$
declare v public.visits;
begin
  select * into v from public.visits
  where id = p_visit and token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  if v.id is null then raise exception 'not found' using errcode = '42501'; end if;
  return v;
end $$;

------------------------------------------------------------------------------------------------
-- 의원 쪽 (로그인한 사람)

create function public.my_clinic() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'name', c.name, 'nameEn', c.name_en, 'profile', c.profile,
    'sheet', c.sheet, 'agreedAt', c.agreed_at, 'updatedAt', c.updated_at)
  from public.clinics c where c.owner = auth.uid()
$$;

-- 의원을 처음 저장할 때 만든다. p_sheet가 null이면 질문지는 그대로 둔다. QR 코드(code)를 돌려준다.
-- 처음 만들 때는 환자 정보 처리 조건에 동의해야 한다(p_agree).
create function public.save_clinic(p_name text, p_name_en text, p_profile jsonb, p_sheet jsonb, p_agree boolean)
returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_code text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_sheet is not null and (jsonb_typeof(p_sheet -> 'picked') is distinct from 'array'
      or jsonb_typeof(coalesce(p_sheet -> 'own', '[]'::jsonb)) is distinct from 'array') then
    raise exception 'bad sheet' using errcode = '22023';
  end if;
  update public.clinics set
    name = left(coalesce(p_name, ''), 80),
    name_en = left(coalesce(p_name_en, ''), 120),
    profile = coalesce(p_profile, '{}'::jsonb),
    sheet = coalesce(p_sheet, sheet),
    agreed_at = case when p_agree then coalesce(agreed_at, now()) else agreed_at end,
    updated_at = now()
  where owner = uid
  returning code into v_code;
  if v_code is not null then return v_code; end if;
  if p_agree is not true then raise exception 'agreement required' using errcode = '22023'; end if;
  loop
    v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    begin
      insert into public.clinics (owner, code, name, name_en, profile, sheet, agreed_at)
      values (uid, v_code, left(coalesce(p_name, ''), 80), left(coalesce(p_name_en, ''), 120),
        coalesce(p_profile, '{}'::jsonb), p_sheet, now());
      return v_code;
    exception when unique_violation then
      if exists (select 1 from public.clinics where owner = uid) then raise; end if;
    end;
  end loop;
end $$;

-- 달력: 환자가 있었던 날과 그날의 수. 이 의원 자신에게만 보인다.
create function public.clinic_days(p_from date, p_to date) returns table (d date, n int)
language plpgsql security definer set search_path = '' as $$
declare c public.clinics;
begin
  c := public.require_clinic();
  perform public.purge_old_visits();
  return query
    select v.day, count(*)::int from public.visits v
    where v.clinic = c.id and v.day between p_from and p_to
    group by v.day order by v.day;
end $$;

-- 하루의 환자 목록(온 순서). 답과 질문지를 함께 보내 화면이 응급 신호 답을 표시할 수 있게 한다.
create function public.clinic_visits(p_day date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clinics;
begin
  c := public.require_clinic();
  perform public.purge_old_visits();
  insert into public.access_log (actor, clinic, action) values (auth.uid(), c.id, 'list ' || p_day::text);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', v.id, 'createdAt', v.created_at, 'name', v.name, 'locale', v.locale,
      'sheet', v.sheet, 'answers', v.answers, 'calledAt', v.called_at, 'doneAt', v.done_at,
      'open', (select count(*) from public.visit_messages m
               where m.visit = v.id and m.answered_at is null and m.kind in ('ask', 'form', 'consent')),
      'unseen', (select count(*) from public.visit_messages m where m.visit = v.id and m.seen_at is null)
    ) order by v.created_at)
    from public.visits v where v.clinic = c.id and v.day = p_day), '[]'::jsonb);
end $$;

-- 환자 한 명: 답, 보낸 것, 받은 답.
create function public.clinic_visit(p_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v public.visits;
begin
  c := public.require_clinic();
  select * into v from public.visits where id = p_visit and clinic = c.id;
  if v.id is null then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.access_log (actor, clinic, visit, action) values (auth.uid(), c.id, v.id, 'view');
  return jsonb_build_object(
    'id', v.id, 'createdAt', v.created_at, 'day', v.day, 'name', v.name, 'locale', v.locale,
    'sheet', v.sheet, 'answers', v.answers, 'consentAt', v.consent_at, 'calledAt', v.called_at, 'doneAt', v.done_at,
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'body', m.body, 'answer', m.answer,
        'createdAt', m.created_at, 'seenAt', m.seen_at, 'answeredAt', m.answered_at) order by m.created_at)
      from public.visit_messages m where m.visit = v.id), '[]'::jsonb));
end $$;

-- 의원이 환자 휴대폰으로 보낸다. 호출이면 방문에 호출 시각을 남긴다.
create function public.send_to_visit(p_visit uuid, p_kind text, p_body jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v_id uuid; v_msg uuid;
begin
  c := public.require_clinic();
  select id into v_id from public.visits where id = p_visit and clinic = c.id;
  if v_id is null then raise exception 'not found' using errcode = '42501'; end if;
  if jsonb_typeof(p_body) is distinct from 'object' then raise exception 'bad body' using errcode = '22023'; end if;
  -- 한 환자에게 1분에 30개까지. 실수로 버튼을 누르고 있어도 환자 휴대폰이 넘치지 않게.
  if (select count(*) from public.visit_messages m where m.visit = v_id and m.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too many' using errcode = '53400';
  end if;
  insert into public.visit_messages (visit, kind, body) values (v_id, p_kind, p_body) returning id into v_msg;
  if p_kind = 'call' then update public.visits set called_at = now() where id = v_id; end if;
  insert into public.access_log (actor, clinic, visit, action) values (auth.uid(), c.id, v_id, 'send ' || p_kind);
  return v_msg;
end $$;

-- 진료가 끝난 환자를 목록에서 흐리게(되돌릴 수 있다).
create function public.finish_visit(p_visit uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.clinics;
begin
  c := public.require_clinic();
  update public.visits set done_at = case when p_done then now() else null end where id = p_visit and clinic = c.id;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
end $$;

-- 의원이 환자 기록을 지운다(답·메시지·서명 모두).
create function public.delete_visit(p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.clinics;
begin
  c := public.require_clinic();
  delete from public.visits where id = p_visit and clinic = c.id;
  if not found then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.access_log (actor, clinic, visit, action) values (auth.uid(), c.id, p_visit, 'delete');
end $$;

------------------------------------------------------------------------------------------------
-- 환자 쪽 (계정 없음, anon)

-- QR을 찍은 환자가 보는 것: 의원 이름과 질문지. 환자 정보는 없다.
create function public.clinic_sheet(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name, 'nameEn', c.name_en, 'sheet', c.sheet, 'accepts', c.agreed_at is not null)
  from public.clinics c where c.code = lower(trim(p_code)) and c.sheet is not null
$$;

-- 환자가 동의하고 보낸다. 방문 번호와 비밀 토큰을 돌려주고, 서버에는 토큰의 해시만 남긴다.
create function public.submit_visit(p_code text, p_locale text, p_name text, p_answers jsonb, p_consent jsonb)
returns table (visit_id uuid, visit_token text)
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v_token text; v_id uuid;
begin
  if (p_consent ->> 'personal') is distinct from 'true' or (p_consent ->> 'sensitive') is distinct from 'true'
      or coalesce(p_consent ->> 'version', '') = '' then
    raise exception 'consent required' using errcode = '22023';
  end if;
  select * into c from public.clinics where code = lower(trim(p_code));
  if c.id is null or c.sheet is null or c.agreed_at is null then
    raise exception 'no such clinic' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'name' using errcode = '22023'; end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then raise exception 'answers' using errcode = '22023'; end if;
  -- 한 의원에 1분에 60명까지. 누가 주소를 퍼뜨려 목록을 채우는 것을 막는 최소한의 둑.
  if (select count(*) from public.visits v where v.clinic = c.id and v.created_at > now() - interval '1 minute') >= 60 then
    raise exception 'busy' using errcode = '53400';
  end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.visits (clinic, token_hash, locale, name, sheet, answers, consent)
  values (c.id, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(coalesce(p_locale, ''), 10), trim(p_name),
    c.sheet, p_answers, jsonb_build_object('version', left(p_consent ->> 'version', 20), 'personal', true, 'sensitive', true))
  returning id into v_id;
  return query select v_id, v_token;
end $$;

-- 환자 휴대폰: 의원 이름, 보낸 답, 의원이 보낸 것. 받은 것은 '봤음'으로 표시한다.
create function public.visit_inbox(p_visit uuid, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.visits; c public.clinics;
begin
  v := public.visit_for_token(p_visit, p_token);
  select * into c from public.clinics where id = v.clinic;
  update public.visit_messages set seen_at = now() where visit = v.id and seen_at is null;
  return jsonb_build_object(
    'clinic', jsonb_build_object('name', c.name, 'nameEn', c.name_en),
    'createdAt', v.created_at, 'keepUntil', v.created_at + public.clinic_retention(),
    'locale', v.locale, 'name', v.name, 'sheet', v.sheet, 'answers', v.answers,
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'body', m.body, 'answer', m.answer, 'createdAt', m.created_at) order by m.created_at)
      from public.visit_messages m where m.visit = v.id), '[]'::jsonb));
end $$;

-- 환자가 답한다. 동의서 서명은 한 번만, 나머지는 고쳐 답할 수 있다.
create function public.answer_message(p_visit uuid, p_token text, p_message uuid, p_answer jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  v := public.visit_for_token(p_visit, p_token);
  if jsonb_typeof(p_answer) is distinct from 'object' then raise exception 'bad answer' using errcode = '22023'; end if;
  update public.visit_messages set answer = p_answer, answered_at = now()
  where id = p_message and visit = v.id and (kind <> 'consent' or answered_at is null);
  if not found then raise exception 'not found' using errcode = '42501'; end if;
end $$;

-- 환자가 자기 기록을 지운다(동의 철회). 의원 목록에서도 사라진다.
create function public.forget_visit(p_visit uuid, p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  v := public.visit_for_token(p_visit, p_token);
  delete from public.visits where id = v.id;
  insert into public.access_log (clinic, visit, action) values (v.clinic, v.id, 'patient forget');
end $$;

do $$
declare f text;
begin
  -- 안에서만 쓰는 것: 아무도 직접 부르지 못한다.
  foreach f in array array['clinic_retention()', 'purge_old_visits()', 'require_clinic()', 'visit_for_token(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  -- 의원 쪽: 로그인한 사람만.
  foreach f in array array[
    'my_clinic()', 'save_clinic(text,text,jsonb,jsonb,boolean)', 'clinic_days(date,date)', 'clinic_visits(date)',
    'clinic_visit(uuid)', 'send_to_visit(uuid,text,jsonb)', 'finish_visit(uuid,boolean)', 'delete_visit(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- 환자 쪽: 계정 없이.
  foreach f in array array[
    'clinic_sheet(text)', 'submit_visit(text,text,text,jsonb,jsonb)', 'visit_inbox(uuid,text)',
    'answer_message(uuid,text,uuid,jsonb)', 'forget_visit(uuid,text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

commit;
