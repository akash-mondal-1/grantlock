-- Tighten Storage RLS policies on 'grantlock-evidence' so uploads and deletes
-- enforce organisation folder ownership and project role membership.
-- Path convention: <organisation_id>/<project_id>/<milestone_id>/<timestamp>-<filename>

drop policy if exists "Org owners and providers upload evidence objects" on storage.objects;
create policy "Org owners and providers upload evidence objects"
  on storage.objects for insert
  with check (
    bucket_id = 'grantlock-evidence'
    and auth.uid() is not null
    and array_length(storage.foldername(name), 1) >= 3
    and exists (
      select 1
      from public.projects p
      where p.id::text = (storage.foldername(name))[2]
        and p.organisation_id::text = (storage.foldername(name))[1]
        and public.has_org_role(p.organisation_id, array['owner', 'provider']::public.org_role[])
    )
  );

drop policy if exists "Org owners delete evidence objects" on storage.objects;
create policy "Org owners delete evidence objects"
  on storage.objects for delete
  using (
    bucket_id = 'grantlock-evidence'
    and auth.uid() is not null
    and array_length(storage.foldername(name), 1) >= 3
    and exists (
      select 1
      from public.projects p
      where p.id::text = (storage.foldername(name))[2]
        and p.organisation_id::text = (storage.foldername(name))[1]
        and public.has_org_role(p.organisation_id, array['owner']::public.org_role[])
    )
  );
