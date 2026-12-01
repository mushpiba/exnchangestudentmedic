-- NARU 병·의원 두 번째 판(2026-12-01). clinic.sql 다음에 한 번 적용한다.
--
-- 바뀌는 것
--   * QR은 먼저 등록한다. 환자는 이름과 동의만으로 의원 목록에 올라가고, 의원의 기본 질문지에는 그다음에 답한다
--     (public.answer_visit). 그 전에는 질문지에 다 답해야 보낼 수 있었다.
--   * 먹고 있는 약: 환자가 약 상자 사진(최대 3장)과 이름으로 찾은 약을 보낸다(public.save_meds). 사진은 목록에
--     싣지 않고, 환자 한 명 화면에서 따로 부를 때만 내려준다(public.clinic_meds). 목록은 몇 초마다 새로 가져오기 때문이다.
--   * 구글·네이버 다국어 등록 대행 신청을 NARU로 보낸다(listing_requests). NARU 운영자는 대시보드에서 본다.
--   * 의원이 기본 질문지를 아직 만들지 않았어도 환자를 등록받는다.
begin;

alter table public.visits
  -- 환자가 기본 질문지에 답한(마지막으로 고친) 시각. 없으면 등록만 하고 아직 답하지 않은 것.
  add column answered_at timestamptz,
  -- {photos: ["data:image/jpeg;base64,..."], found: [{key, name}]}
  add column meds jsonb check (meds is null or pg_column_size(meds) <= 600000),
  add column meds_at timestamptz;

create table public.listing_requests (
  id uuid primary key default gen_random_uuid(),
  clinic uuid not null references public.clinics on delete cascade,
  created_at timestamptz not null default now(),
  -- 의원 이름·주소·전화·진료 시간, 소개문 언어, 올릴 곳(구글·네이버).
  body jsonb not null check (pg_column_size(body) <= 40000),
  -- NARU 운영자가 대시보드에서 바꾼다.
  status text not null default 'new' check (status in ('new', 'doing', 'done', 'dropped')),
  note text not null default '' check (length(note) <= 2000)
);
create index listing_requests_clinic on public.listing_requests (clinic, created_at);
alter table public.listing_requests enable row level security;
revoke all on public.listing_requests from public, anon, authenticated;

------------------------------------------------------------------------------------------------
-- 의원 쪽

create or replace function public.my_clinic() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'name', c.name, 'nameEn', c.name_en, 'profile', c.profile,
    'sheet', c.sheet, 'agreedAt', c.agreed_at, 'updatedAt', c.updated_at,
    'listingAt', l.created_at, 'listingStatus', l.status)
  from public.clinics c
  left join lateral (select r.created_at, r.status from public.listing_requests r
                     where r.clinic = c.id order by r.created_at desc limit 1) l on true
  where c.owner = auth.uid()
$$;

create or replace function public.clinic_visits(p_day date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clinics;
begin
  c := public.require_clinic();
  perform public.purge_old_visits();
  insert into public.access_log (actor, clinic, action) values (auth.uid(), c.id, 'list ' || p_day::text);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', v.id, 'createdAt', v.created_at, 'name', v.name, 'locale', v.locale,
      'sheet', v.sheet, 'answers', v.answers, 'answeredAt', v.answered_at, 'medsAt', v.meds_at,
      'calledAt', v.called_at, 'doneAt', v.done_at,
      'open', (select count(*) from public.visit_messages m
               where m.visit = v.id and m.answered_at is null and m.kind in ('ask', 'form', 'consent')),
      'unseen', (select count(*) from public.visit_messages m where m.visit = v.id and m.seen_at is null)
    ) order by v.created_at)
    from public.visits v where v.clinic = c.id and v.day = p_day), '[]'::jsonb);
end $$;

create or replace function public.clinic_visit(p_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v public.visits;
begin
  c := public.require_clinic();
  select * into v from public.visits where id = p_visit and clinic = c.id;
  if v.id is null then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.access_log (actor, clinic, visit, action) values (auth.uid(), c.id, v.id, 'view');
  return jsonb_build_object(
    'id', v.id, 'createdAt', v.created_at, 'day', v.day, 'name', v.name, 'locale', v.locale,
    'sheet', v.sheet, 'answers', v.answers, 'answeredAt', v.answered_at, 'consentAt', v.consent_at,
    'calledAt', v.called_at, 'doneAt', v.done_at,
    'medsAt', v.meds_at, 'medPhotos', coalesce(jsonb_array_length(v.meds -> 'photos'), 0),
    'medFound', coalesce(v.meds -> 'found', '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'body', m.body, 'answer', m.answer,
        'createdAt', m.created_at, 'seenAt', m.seen_at, 'answeredAt', m.answered_at) order by m.created_at)
      from public.visit_messages m where m.visit = v.id), '[]'::jsonb));
end $$;

-- 환자가 보낸 약 사진. 환자 한 명 화면에서 사진이 바뀌었을 때만 부른다.
create function public.clinic_meds(p_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v public.visits;
begin
  c := public.require_clinic();
  select * into v from public.visits where id = p_visit and clinic = c.id;
  if v.id is null then raise exception 'not found' using errcode = '42501'; end if;
  insert into public.access_log (actor, clinic, visit, action) values (auth.uid(), c.id, v.id, 'view meds');
  return coalesce(v.meds, '{}'::jsonb);
end $$;

-- 구글·네이버 다국어 등록 대행을 NARU에 맡긴다. 하루 다섯 번까지.
create function public.send_listing(p_body jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v_at timestamptz;
begin
  c := public.require_clinic();
  if jsonb_typeof(p_body) is distinct from 'object' then raise exception 'bad body' using errcode = '22023'; end if;
  if (select count(*) from public.listing_requests r where r.clinic = c.id and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'too many' using errcode = '53400';
  end if;
  insert into public.listing_requests (clinic, body) values (c.id, p_body) returning created_at into v_at;
  return v_at;
end $$;

------------------------------------------------------------------------------------------------
-- 환자 쪽

-- 질문지를 아직 만들지 않은 의원도 QR로 등록받는다.
create or replace function public.clinic_sheet(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name, 'nameEn', c.name_en,
    'sheet', coalesce(c.sheet, '{"picked": [], "own": []}'::jsonb), 'accepts', c.agreed_at is not null)
  from public.clinics c where c.code = lower(trim(p_code))
$$;

-- 등록: 이름과 동의. 답(p_answers)은 보통 비어 있고, 등록한 뒤 answer_visit으로 온다.
create or replace function public.submit_visit(p_code text, p_locale text, p_name text, p_answers jsonb, p_consent jsonb)
returns table (visit_id uuid, visit_token text)
language plpgsql security definer set search_path = '' as $$
declare c public.clinics; v_token text; v_id uuid;
begin
  if (p_consent ->> 'personal') is distinct from 'true' or (p_consent ->> 'sensitive') is distinct from 'true'
      or coalesce(p_consent ->> 'version', '') = '' then
    raise exception 'consent required' using errcode = '22023';
  end if;
  select * into c from public.clinics where code = lower(trim(p_code));
  if c.id is null or c.agreed_at is null then
    raise exception 'no such clinic' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'name' using errcode = '22023'; end if;
  if jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) is distinct from 'object' then raise exception 'answers' using errcode = '22023'; end if;
  -- 한 의원에 1분에 60명까지. 누가 주소를 퍼뜨려 목록을 채우는 것을 막는 최소한의 둑.
  if (select count(*) from public.visits v where v.clinic = c.id and v.created_at > now() - interval '1 minute') >= 60 then
    raise exception 'busy' using errcode = '53400';
  end if;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.visits (clinic, token_hash, locale, name, sheet, answers, answered_at, consent)
  values (c.id, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(coalesce(p_locale, ''), 10), trim(p_name),
    coalesce(c.sheet, '{"picked": [], "own": []}'::jsonb), coalesce(p_answers, '{}'::jsonb),
    case when coalesce(p_answers, '{}'::jsonb) = '{}'::jsonb then null else now() end,
    jsonb_build_object('version', left(p_consent ->> 'version', 20), 'personal', true, 'sensitive', true))
  returning id into v_id;
  return query select v_id, v_token;
end $$;

-- 등록한 환자가 기본 질문지에 답한다. 다시 불러 고칠 수 있다.
create function public.answer_visit(p_visit uuid, p_token text, p_answers jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  v := public.visit_for_token(p_visit, p_token);
  if jsonb_typeof(p_answers) is distinct from 'object' then raise exception 'answers' using errcode = '22023'; end if;
  update public.visits set answers = p_answers, answered_at = now() where id = v.id;
end $$;

-- 먹고 있는 약. p_meds = {photos?: [더할 사진], found?: [{key, name}] (통째로 바꿈), clear?: true (사진을 모두 지움)}.
-- 사진은 jpeg data URL 한 장에 15만 자까지, 마지막 3장만 남긴다.
create function public.save_meds(p_visit uuid, p_token text, p_meds jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits; m jsonb; photos jsonb; p jsonb;
begin
  v := public.visit_for_token(p_visit, p_token);
  if jsonb_typeof(p_meds) is distinct from 'object' then raise exception 'bad meds' using errcode = '22023'; end if;
  m := coalesce(v.meds, '{"photos": [], "found": []}'::jsonb);
  if (p_meds ->> 'clear') = 'true' then m := jsonb_set(m, '{photos}', '[]'::jsonb); end if;
  if p_meds ? 'photos' then
    if jsonb_typeof(p_meds -> 'photos') is distinct from 'array' then raise exception 'bad meds' using errcode = '22023'; end if;
    for p in select * from jsonb_array_elements(p_meds -> 'photos') loop
      if jsonb_typeof(p) is distinct from 'string' or left(p #>> '{}', 23) <> 'data:image/jpeg;base64,'
          or length(p #>> '{}') > 150000 then
        raise exception 'bad photo' using errcode = '22023';
      end if;
    end loop;
    photos := coalesce(m -> 'photos', '[]'::jsonb) || (p_meds -> 'photos');
    select coalesce(jsonb_agg(e order by i), '[]'::jsonb) into photos
    from jsonb_array_elements(photos) with ordinality t(e, i) where i > jsonb_array_length(photos) - 3;
    m := jsonb_set(m, '{photos}', photos);
  end if;
  if p_meds ? 'found' then
    if jsonb_typeof(p_meds -> 'found') is distinct from 'array' or jsonb_array_length(p_meds -> 'found') > 10
        or pg_column_size(p_meds -> 'found') > 4000 then
      raise exception 'bad meds' using errcode = '22023';
    end if;
    m := jsonb_set(m, '{found}', p_meds -> 'found');
  end if;
  update public.visits set meds = m, meds_at = now() where id = v.id;
end $$;

create or replace function public.visit_inbox(p_visit uuid, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.visits; c public.clinics;
begin
  v := public.visit_for_token(p_visit, p_token);
  select * into c from public.clinics where id = v.clinic;
  update public.visit_messages set seen_at = now() where visit = v.id and seen_at is null;
  return jsonb_build_object(
    'clinic', jsonb_build_object('name', c.name, 'nameEn', c.name_en),
    'createdAt', v.created_at, 'keepUntil', v.created_at + public.clinic_retention(),
    'locale', v.locale, 'name', v.name, 'sheet', v.sheet, 'answers', v.answers, 'answeredAt', v.answered_at,
    'medPhotos', coalesce(jsonb_array_length(v.meds -> 'photos'), 0), 'medFound', coalesce(v.meds -> 'found', '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'body', m.body, 'answer', m.answer, 'createdAt', m.created_at) order by m.created_at)
      from public.visit_messages m where m.visit = v.id), '[]'::jsonb));
end $$;

do $$
declare f text;
begin
  foreach f in array array['clinic_meds(uuid)', 'send_listing(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['answer_visit(uuid,text,jsonb)', 'save_meds(uuid,text,jsonb)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

commit;
