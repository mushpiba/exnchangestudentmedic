-- NARU 환자 계정의 '내 정보'(2026-12-02). clinic_v2.sql 다음에 한 번 적용한다(같은 프로젝트).
--
-- 무엇을 담나
--   patient_records  로그인한 학생 한 명의 기록 하나: 저장한 증상 카드, 즐겨찾는 병원·약국, 기본 건강 정보와 비상 연락처.
--
-- 지키는 것
--   * clinic.sql과 같은 방식: 테이블은 RLS를 켜고 정책을 두지 않는다. 브라우저는 아래 SECURITY DEFINER 함수만 부르고,
--     함수는 로그인한 사람(auth.uid())의 행만 읽고 쓴다. 의원·학교·운영자 화면에는 이 테이블을 읽는 함수가 없다.
--   * 동의 없이는 저장하지 않는다. 건강 정보는 민감정보라 따로 동의받고, 동의한 문구의 판과 시각을 남긴다
--     (개인정보 보호법 제23조). 04번 결정 10의 두 번째 예외다(2026-12-02 대표자 결정).
--   * 학생이 '모든 기록 지우기'를 누르면 행을 지운다(동의 철회). 계정(auth.users)을 지우면 함께 지워진다.
--   * 광고 대상 고르기나 통계에 쓰지 않는다(02번 장기 방향: 건강 정보를 광고 타깃으로 쓰지 않는다).
begin;

create table public.patient_records (
  owner uuid primary key references auth.users on delete cascade,
  -- {version, sensitive: true}. 동의한 문구의 판(앱의 ME_CONSENT_VERSION).
  consent jsonb not null,
  consent_at timestamptz not null default now(),
  -- {cards: [...최근 20장], places: [...], health: {...}}. 앱이 통째로 바꿔 저장한다.
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.patient_records enable row level security;
revoke all on public.patient_records from public, anon, authenticated;

-- 내 기록. 동의하지 않았으면 null.
create function public.my_record() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('consentAt', r.consent_at, 'data', r.data)
  from public.patient_records r where r.owner = auth.uid()
$$;

-- 기록 저장에 동의한다. 이미 동의했으면 문구의 판과 시각만 새로 남기고 기록은 그대로 둔다.
create function public.agree_record(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if coalesce(length(p_version), 0) not between 1 and 20 then raise exception 'bad version' using errcode = '22023'; end if;
  insert into public.patient_records (owner, consent)
  values (uid, jsonb_build_object('version', p_version, 'sensitive', true))
  on conflict (owner) do update set consent = excluded.consent, consent_at = now();
end $$;

-- 기록을 통째로 바꾼다. 동의한 사람만.
create function public.save_record(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(p_data) is distinct from 'object' then raise exception 'bad data' using errcode = '22023'; end if;
  update public.patient_records set data = p_data, updated_at = now() where owner = auth.uid();
  if not found then raise exception 'consent required' using errcode = '42501'; end if;
end $$;

-- 기록을 모두 지우고 동의를 거둔다.
create function public.erase_record() returns void
language sql security definer set search_path = '' as $$
  delete from public.patient_records where owner = auth.uid()
$$;

do $$
declare f text;
begin
  -- 로그인한 사람만.
  foreach f in array array['my_record()', 'agree_record(text)', 'save_record(jsonb)', 'erase_record()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

commit;
