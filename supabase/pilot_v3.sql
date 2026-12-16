-- Campus project only, after pilot_v2.sql. Only disclose the district, never the address.
begin;
create or replace function public.open_buddy_requests() returns json
language sql stable security definer set search_path = '' as $$
  with me as (select m.id, m.campus from public.campus_members m where m.id = auth.uid())
  select coalesce(json_agg(json_build_object(
    'id', r.id, 'authorName', case when r.show_author then (select nullif(m.display_name, '') from public.campus_members m where m.id = r.student) end,
    'period', case when extract(hour from r.starts_at at time zone 'Asia/Seoul') < 12 then 'am' else 'pm' end,
    'area', substring(r.place from '(미추홀구|제물포구|연수구|남동구|부평구|계양구|서구|검단구|영종구)'),
    'day', (r.starts_at at time zone 'Asia/Seoul')::date, 'help', r.help,
    'locale', r.locale, 'country', r.country, 'mine', r.student = me.id,
    'offers', (select count(*) from public.buddy_offers o where o.request = r.id),
    'offered', exists (select 1 from public.buddy_offers o where o.request = r.id and o.member = me.id)
  ) order by r.starts_at), '[]'::json)
  from public.buddy_requests r join me on r.campus = me.campus
  where r.status = 'requested' and r.starts_at > now()
$$;

alter table public.reports add column if not exists reason text check (reason in ('privacy','medicine','other'));
create or replace function public.report_with_reason(p_post uuid, p_comment uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare actor public.campus_members := public.require_member();
begin
  perform public.report_content(p_post, p_comment);
  update public.reports set reason = p_reason
    where reporter = actor.id and post = p_post and comment is not distinct from p_comment;
end $$;
revoke all on function public.report_with_reason(uuid,uuid,text) from public, anon;
grant execute on function public.report_with_reason(uuid,uuid,text) to authenticated;
commit;
