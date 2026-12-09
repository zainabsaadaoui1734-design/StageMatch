-- Bucket privé pour des CV PDF de 5 Mo maximum.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-cvs', 'private-cvs', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;

create policy cv_student_upload_own_folder on storage.objects for insert to authenticated
with check (bucket_id='private-cvs' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant'));
create policy cv_student_read_own on storage.objects for select to authenticated
using (bucket_id='private-cvs' and (storage.foldername(name))[1]=auth.uid()::text);
create policy cv_employer_read_attached_to_owned_offer on storage.objects for select to authenticated
using (bucket_id='private-cvs' and exists (
  select 1 from public.applications a join public.offers f on f.id=a.offer_id join public.organizations o on o.id=f.organization_id
  where a.cv_path=name and o.owner_id=auth.uid() and o.organization_type='entreprise'
));
create policy cv_student_delete_own on storage.objects for delete to authenticated
using (bucket_id='private-cvs' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='etudiant') and not exists(select 1 from public.applications a where a.cv_path=name));
