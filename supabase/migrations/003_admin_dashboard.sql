-- StageMatch admin access. Apply only after 001_initial_schema.sql and 002_private_cv_storage.sql.
-- This grants admin access only to the existing creator account shown in the setup session.
create table if not exists public.stagematch_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.stagematch_admins enable row level security;
revoke all on public.stagematch_admins from anon, authenticated;

insert into public.stagematch_admins(user_id)
values ('175c136f-befb-430a-bdcd-ac5432547d00'::uuid)
on conflict (user_id) do nothing;

create or replace function public.is_stagematch_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.stagematch_admins a where a.user_id = auth.uid()
  );
$$;
revoke all on function public.is_stagematch_admin() from public, anon;
grant execute on function public.is_stagematch_admin() to authenticated;

-- Admin-created organization profiles are managed by the creator account, so allow more than one.
alter table public.organizations drop constraint if exists organizations_owner_id_key;

drop policy if exists profiles_admin_read_all on public.profiles;
create policy profiles_admin_read_all on public.profiles for select to authenticated
using (public.is_stagematch_admin());
drop policy if exists student_profiles_admin_read_all on public.student_profiles;
create policy student_profiles_admin_read_all on public.student_profiles for select to authenticated
using (public.is_stagematch_admin());
drop policy if exists organizations_admin_all on public.organizations;
create policy organizations_admin_all on public.organizations for all to authenticated
using (public.is_stagematch_admin()) with check (public.is_stagematch_admin());
drop policy if exists offers_admin_all on public.offers;
create policy offers_admin_all on public.offers for all to authenticated
using (public.is_stagematch_admin()) with check (public.is_stagematch_admin());
drop policy if exists applications_admin_read_all on public.applications;
create policy applications_admin_read_all on public.applications for select to authenticated
using (public.is_stagematch_admin());
drop policy if exists favorites_admin_read_all on public.favorites;
create policy favorites_admin_read_all on public.favorites for select to authenticated
using (public.is_stagematch_admin());
drop policy if exists training_resources_admin_all on public.training_resources;
create policy training_resources_admin_all on public.training_resources for all to authenticated
using (public.is_stagematch_admin()) with check (public.is_stagematch_admin());
drop policy if exists university_links_admin_read_all on public.university_student_links;
create policy university_links_admin_read_all on public.university_student_links for select to authenticated
using (public.is_stagematch_admin());
drop policy if exists cv_admin_read_all on storage.objects;
create policy cv_admin_read_all on storage.objects for select to authenticated
using (bucket_id = 'private-cvs' and public.is_stagematch_admin());

grant select, insert, update, delete on public.organizations, public.offers, public.training_resources to authenticated;
grant select on public.profiles, public.student_profiles, public.applications, public.favorites, public.university_student_links to authenticated;

create or replace function public.admin_list_accounts()
returns table (
  user_id uuid,
  email text,
  email_confirmed_at timestamptz,
  account_created_at timestamptz,
  role text,
  display_name text,
  institution text,
  study_level text,
  specialty text,
  region text,
  organization_name text,
  organization_type text,
  organization_detail text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_stagematch_admin() then raise exception 'Accès administrateur requis'; end if;
  return query
  select u.id, u.email::text, u.email_confirmed_at, u.created_at,
         p.role, p.display_name, s.institution, s.study_level, s.specialty, s.region,
         o.names, o.types, o.details
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.student_profiles s on s.profile_id = u.id
  left join lateral (
    select string_agg(g.name, ', ' order by g.name) as names,
           string_agg(g.organization_type, ', ' order by g.organization_type) as types,
           string_agg(g.sector_or_department, ', ' order by g.name) as details
    from public.organizations g where g.owner_id = u.id
  ) o on true
  order by u.created_at desc;
end;
$$;
revoke all on function public.admin_list_accounts() from public, anon;
grant execute on function public.admin_list_accounts() to authenticated;

create or replace function public.admin_list_applications()
returns table (
  application_id uuid,
  submitted_at timestamptz,
  application_status text,
  application_message text,
  cv_path text,
  offer_title text,
  organization_name text,
  student_name text,
  student_email text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_stagematch_admin() then raise exception 'Accès administrateur requis'; end if;
  return query
  select a.id, a.created_at, a.status, a.message, a.cv_path, f.title, o.name, p.display_name, u.email::text
  from public.applications a
  join public.offers f on f.id = a.offer_id
  join public.organizations o on o.id = f.organization_id
  join public.profiles p on p.id = a.student_id
  join auth.users u on u.id = a.student_id
  order by a.created_at desc;
end;
$$;
revoke all on function public.admin_list_applications() from public, anon;
grant execute on function public.admin_list_applications() to authenticated;
