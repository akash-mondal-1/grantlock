-- Grant table and function privileges to authenticated and service_role
-- (PostgreSQL requires table GRANTs in addition to RLS policies)

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.organisations,
  public.organisation_members,
  public.projects,
  public.milestones,
  public.evidence,
  public.transaction_records,
  public.audit_events
to authenticated, service_role;

grant execute on function
  public.is_org_member(uuid),
  public.has_org_role(uuid, public.org_role[])
to authenticated, service_role;
