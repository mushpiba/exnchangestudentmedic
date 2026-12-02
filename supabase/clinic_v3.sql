-- NARU 병·의원 세 번째 판(2026-12-02): 임시 휴진을 환자 지도에. clinic_v2.sql 다음에 한 번 적용한다.
--
-- 바뀌는 것
--   * 의원이 '설정과 준비 → 임시 휴진'에서 기간을 켠다. 기간은 의원 설정(profile)의 closedFrom·closedUntil('YYYY-MM-DD')에
--     들어가고, 환자 지도의 그 의원 자리에 '휴진'이 보인다(public.map_closures, 계정 없이 부른다).
--   * 지도 자리는 clinics.map_place(앱 지도 장소 id: src/content/hira-places.json·osm-places.json의 id, 예: n368757002,
--     hira-0dfe004b5eaac6f55c63). 의원이 직접 고르지 못하고 NARU 운영자가
--     대시보드에서 넣는다 — 지도 등록 신청(listing_requests)을 처리할 때. 아무 계정이나 다른 의원 자리를 '휴진'으로
--     표시하지 못하게 하려는 것이다.
--   * 유료 여부와 상관없이 모든 의원에 같다(결정 3). 휴진만 알리고, 의원을 위로 올리거나 추천하지 않는다.
begin;

alter table public.clinics
  add column map_place text check (map_place is null or map_place ~ '^([nwr][0-9]{1,15}|hira-[0-9a-f]{20})$');

-- clinic_v2.sql의 것에 지도 자리(mapPlace)를 더한다. 의원은 연결됐는지만 본다.
create or replace function public.my_clinic() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', c.code, 'name', c.name, 'nameEn', c.name_en, 'profile', c.profile,
    'sheet', c.sheet, 'agreedAt', c.agreed_at, 'updatedAt', c.updated_at,
    'listingAt', l.created_at, 'listingStatus', l.status, 'mapPlace', c.map_place)
  from public.clinics c
  left join lateral (select r.created_at, r.status from public.listing_requests r
                     where r.clinic = c.id order by r.created_at desc limit 1) l on true
  where c.owner = auth.uid()
$$;

-- 오늘(한국 날짜) 휴진인 의원의 지도 자리와 휴진 끝날. 날짜는 'YYYY-MM-DD' 글자 그대로 견준다 —
-- 형식이 깨진 값은 걸러지고, 날짜로 바꾸다 오류가 나 지도 전체가 비는 일이 없다.
create function public.map_closures() returns jsonb
language sql stable security definer set search_path = '' as $$
  with today as (select to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD') as d)
  select coalesce(jsonb_agg(jsonb_build_object('place', c.map_place, 'until', c.profile ->> 'closedUntil')), '[]'::jsonb)
  from public.clinics c, today
  where c.map_place is not null and c.agreed_at is not null
    and c.profile ->> 'closedFrom' ~ '^\d{4}-\d{2}-\d{2}$' and c.profile ->> 'closedUntil' ~ '^\d{4}-\d{2}-\d{2}$'
    and c.profile ->> 'closedFrom' <= today.d and c.profile ->> 'closedUntil' >= today.d
$$;

revoke all on function public.map_closures() from public;
grant execute on function public.map_closures() to anon, authenticated;

commit;
