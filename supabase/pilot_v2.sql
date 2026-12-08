-- Run after pilot.sql on the campus project. Existing requests stay anonymous.
begin;
alter table public.buddy_requests add column show_author boolean not null default false;

create function public.request_named_buddy(p_starts_at timestamptz, p_place text, p_help text[], p_locale text, p_country text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  new_id := public.request_buddy(p_starts_at, p_place, p_help, p_locale, p_country);
  update public.buddy_requests set show_author = true where id = new_id;
  return new_id;
end $$;

create or replace function public.open_buddy_requests() returns json
language sql stable security definer set search_path = '' as $$
  with me as (select m.id, m.campus from public.campus_members m where m.id = auth.uid())
  select coalesce(json_agg(json_build_object(
    'id', r.id, 'authorName', case when r.show_author then (select nullif(m.display_name, '') from public.campus_members m where m.id = r.student) end,
    'day', (r.starts_at at time zone 'Asia/Seoul')::date, 'help', r.help,
    'locale', r.locale, 'country', r.country, 'mine', r.student = me.id,
    'offers', (select count(*) from public.buddy_offers o where o.request = r.id),
    'offered', exists (select 1 from public.buddy_offers o where o.request = r.id and o.member = me.id)
  ) order by r.starts_at), '[]'::json)
  from public.buddy_requests r join me on r.campus = me.campus
  where r.status = 'requested' and r.starts_at > now()
$$;
revoke all on function public.request_named_buddy(timestamptz,text,text[],text,text) from public, anon;
grant execute on function public.request_named_buddy(timestamptz,text,text[],text,text) to authenticated;
commit;
