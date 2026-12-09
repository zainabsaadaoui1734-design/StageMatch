-- StageMatch - schéma initial neuf uniquement. Ne pas exécuter à l'aveugle sur une base existante.
-- Les fonctions Auth alimentent profiles lors de l'inscription. Le rôle choisi est ensuite immuable.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('etudiant','entreprise','universite')),
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.create_stage_match_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare requested_role text := new.raw_user_meta_data ->> 'role';
begin
  if requested_role not in ('etudiant','entreprise','universite') then
    raise exception 'Rôle StageMatch invalide';
  end if;
  insert into public.profiles(id, role, display_name)
  values (new.id, requested_role, coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Nouveau membre'));
  if requested_role = 'etudiant' then
    insert into public.student_profiles(profile_id, institution, study_level, specialty)
    values (new.id, nullif(trim(new.raw_user_meta_data ->> 'organization_name'), ''), null, nullif(trim(new.raw_user_meta_data ->> 'organization_detail'), ''));
  elsif requested_role in ('entreprise','universite') then
    insert into public.organizations(owner_id, organization_type, name, sector_or_department)
    values (new.id, requested_role, coalesce(nullif(trim(new.raw_user_meta_data ->> 'organization_name'), ''), 'À compléter'), nullif(trim(new.raw_user_meta_data ->> 'organization_detail'), ''));
  end if;
  return new;
end $$;

create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role then raise exception 'Le rôle ne peut pas être modifié depuis le navigateur'; end if;
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

create trigger on_auth_user_created_stage_match after insert on auth.users
for each row execute function public.create_stage_match_profile();
create trigger profiles_role_immutable before update on public.profiles
for each row execute function public.prevent_profile_role_change();

create table public.student_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  institution text,
  study_level text,
  specialty text,
  region text,
  skills text[] not null default '{}',
  cv_path text,
  updated_at timestamptz not null default now()
);
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  organization_type text not null check (organization_type in ('entreprise','universite')),
  name text not null check (length(trim(name)) between 1 and 180),
  sector_or_department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  title text not null check (length(trim(title)) between 1 and 180),
  description text not null,
  domain text,
  skills text[] not null default '{}',
  location text,
  work_mode text check (work_mode is null or work_mode in ('sur_site','hybride','distance')),
  duration_months integer check (duration_months is null or duration_months between 1 and 36),
  deadline date,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index offers_public_search_idx on public.offers(status, domain, location) where status = 'published';
-- Vue publique limitée aux offres publiées et au nom public de l'entreprise.
create view public.published_offers with (security_barrier=true) as
select f.id, f.title, f.description, f.domain, f.skills, f.location, f.work_mode, f.duration_months,
       f.deadline, f.created_at, o.name as organization_name, o.sector_or_department as organization_sector
from public.offers f join public.organizations o on o.id=f.organization_id
where f.status='published' and o.organization_type='entreprise';

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.offers(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete cascade,
  cv_path text not null,
  message text check (message is null or length(message) <= 4000),
  status text not null default 'envoyee' check (status in ('envoyee','consultee','preselectionnee','entretien','acceptee','refusee')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, offer_id)
);
create index applications_student_date_idx on public.applications(student_id, created_at desc);
create index applications_offer_date_idx on public.applications(offer_id, created_at desc);

create or replace function public.guard_application_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare caller_role text;
begin
  select role into caller_role from public.profiles where id = auth.uid();
  if tg_op = 'INSERT' then
    if caller_role <> 'etudiant' or new.student_id <> auth.uid() then raise exception 'Seul un étudiant peut créer sa candidature'; end if;
    if not exists(select 1 from public.offers where id = new.offer_id and status = 'published') then raise exception 'Cette offre n’accepte pas de candidature'; end if;
    if not exists(select 1 from storage.objects where bucket_id = 'private-cvs' and name = new.cv_path and (storage.foldername(name))[1] = auth.uid()::text) then raise exception 'Le CV doit appartenir à l’étudiant'; end if;
    new.status := 'envoyee';
  else
    if caller_role <> 'entreprise' or new.student_id <> old.student_id or new.offer_id <> old.offer_id or new.cv_path <> old.cv_path or new.message <> old.message then raise exception 'Modification de candidature non autorisée'; end if;
    if not exists(select 1 from public.offers o join public.organizations g on g.id=o.organization_id where o.id=old.offer_id and g.owner_id=auth.uid()) then raise exception 'Cette candidature ne concerne pas votre offre'; end if;
    new.updated_at := now();
  end if;
  return new;
end $$;
create trigger applications_guard before insert or update on public.applications
for each row execute function public.guard_application_write();

create table public.favorites (
  student_id uuid not null references public.profiles(id) on delete cascade,
  offer_id uuid not null references public.offers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(student_id, offer_id)
);
create table public.training_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text not null,
  url text not null check (url ~ '^https://'),
  language text,
  skills text[] not null default '{}',
  cost_type text not null check (cost_type in ('free','paid','verify')),
  price_amount numeric(10,2) check (price_amount is null or price_amount >= 0),
  currency text,
  last_verified_at date,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check ((cost_type = 'paid' and price_amount is not null and currency is not null) or cost_type <> 'paid')
);
create table public.university_student_links (
  university_id uuid not null references public.organizations(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  consented_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key(university_id, student_id)
);
create index university_links_student_idx on public.university_student_links(student_id);

alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.offers enable row level security;
alter table public.applications enable row level security;
alter table public.favorites enable row level security;
alter table public.training_resources enable row level security;
alter table public.university_student_links enable row level security;

create policy profiles_read_self on public.profiles for select to authenticated using (id=auth.uid());
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id=auth.uid());
create policy profiles_update_self on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy student_read_owner_or_consented_university on public.student_profiles for select to authenticated using (
 profile_id=auth.uid() or exists(select 1 from public.university_student_links l join public.organizations o on o.id=l.university_id where l.student_id=profile_id and o.owner_id=auth.uid() and o.organization_type='universite')
);
create policy student_insert_owner on public.student_profiles for insert to authenticated with check (profile_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant'));
create policy student_update_owner on public.student_profiles for update to authenticated using (profile_id=auth.uid()) with check (profile_id=auth.uid());
create policy organizations_read_owner on public.organizations for select to authenticated using (owner_id=auth.uid());
create policy organizations_insert_owner_role on public.organizations for insert to authenticated with check (owner_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role=organization_type));
create policy organizations_update_owner on public.organizations for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role=organization_type));
create policy offers_public_read on public.offers for select to anon, authenticated using (status='published');
create policy offers_owner_read_all on public.offers for select to authenticated using (exists(select 1 from public.organizations o where o.id=organization_id and o.owner_id=auth.uid() and o.organization_type='entreprise'));
create policy offers_owner_insert on public.offers for insert to authenticated with check (exists(select 1 from public.organizations o where o.id=organization_id and o.owner_id=auth.uid() and o.organization_type='entreprise'));
create policy offers_owner_update on public.offers for update to authenticated using (exists(select 1 from public.organizations o where o.id=organization_id and o.owner_id=auth.uid() and o.organization_type='entreprise')) with check (exists(select 1 from public.organizations o where o.id=organization_id and o.owner_id=auth.uid() and o.organization_type='entreprise'));
create policy applications_read_student on public.applications for select to authenticated using (student_id=auth.uid());
create policy applications_read_offer_owner on public.applications for select to authenticated using (exists(select 1 from public.offers f join public.organizations o on o.id=f.organization_id where f.id=offer_id and o.owner_id=auth.uid() and o.organization_type='entreprise'));
create policy applications_insert_student on public.applications for insert to authenticated with check (student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant'));
create policy applications_update_offer_owner on public.applications for update to authenticated using (exists(select 1 from public.offers f join public.organizations o on o.id=f.organization_id where f.id=offer_id and o.owner_id=auth.uid() and o.organization_type='entreprise')) with check (exists(select 1 from public.offers f join public.organizations o on o.id=f.organization_id where f.id=offer_id and o.owner_id=auth.uid() and o.organization_type='entreprise'));
create policy favorites_owner_all on public.favorites for all to authenticated using (student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant')) with check (student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant'));
create policy training_public_read on public.training_resources for select to anon, authenticated using (is_published=true);
create policy university_links_read_participants on public.university_student_links for select to authenticated using (student_id=auth.uid() or exists(select 1 from public.organizations o where o.id=university_id and o.owner_id=auth.uid() and o.organization_type='universite'));
create policy university_links_student_manage on public.university_student_links for insert to authenticated with check (student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant') and consented_at <= now());
create policy university_links_student_delete on public.university_student_links for delete to authenticated using (student_id=auth.uid());

grant select on public.offers, public.training_resources to anon, authenticated;
grant select on public.published_offers to anon, authenticated;
grant select, insert, update on public.profiles, public.student_profiles, public.organizations to authenticated;
grant select, insert, update, delete on public.favorites to authenticated;
grant select, insert, update on public.applications to authenticated;
grant select on public.university_student_links to authenticated;
grant insert, delete on public.university_student_links to authenticated;
grant insert, update on public.offers to authenticated;

-- Aucun seed fictif : les exemples du site statique ne sont pas importés en base.
