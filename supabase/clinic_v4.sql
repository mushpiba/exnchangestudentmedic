-- Apply after clinic_v3.sql. Reviewers set status in the Supabase dashboard.
-- Link clinics.map_place to the verified facility before approving a request.
begin;
create table public.clinic_language_requests (
  clinic uuid not null references public.clinics on delete cascade,
  locale text not null check (locale in ('en-US','uz','kk','ky','ru-RU','zh-CN','zh-TW','ja-JP','vi-VN','mn-MN','ne-NP','es-ES','fr-FR','ar-SA','ur-PK')),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  requested_at timestamptz not null default now(),
  primary key (clinic, locale)
);
alter table public.clinic_language_requests enable row level security;
revoke all on public.clinic_language_requests from public, anon, authenticated;
grant select, insert, update, delete on public.clinic_language_requests to service_role;

create function public.request_clinic_language(p_locale text) returns void
language plpgsql security definer set search_path = '' as $$
declare clinic_id uuid;
begin
  select id into strict clinic_id from public.clinics where owner = auth.uid() and agreed_at is not null;
  insert into public.clinic_language_requests as r (clinic, locale) values (clinic_id, p_locale)
    on conflict (clinic, locale) do update set status = 'pending', requested_at = now() where r.status = 'declined';
end
$$;

create function public.my_language_requests() returns table (locale text, status text)
language sql stable security definer set search_path = '' as $$
  select r.locale, r.status from public.clinic_language_requests r join public.clinics c on c.id = r.clinic
    where c.owner = auth.uid() order by r.requested_at
$$;

create function public.map_languages() returns table (place text, languages text[])
language sql stable security definer set search_path = '' as $$
  select c.map_place, array_agg(distinct r.locale order by r.locale)
  from public.clinic_language_requests r join public.clinics c on c.id = r.clinic
  where r.status = 'approved' and c.map_place is not null and c.agreed_at is not null group by c.map_place
$$;
revoke all on function public.request_clinic_language(text), public.my_language_requests(), public.map_languages() from public, anon, authenticated;
grant execute on function public.request_clinic_language(text), public.my_language_requests() to authenticated;
grant execute on function public.map_languages() to anon, authenticated;
commit;
