-- GrantLock Core Schema (Supabase / PostgreSQL)
-- Evidence files belong in a PRIVATE Storage bucket ('grantlock-evidence').
-- Never store private evidence as public URLs. Only hashes and private object paths are persisted.

create extension if not exists pgcrypto;

-- Enums
do $$ begin
  create type public.org_role as enum ('owner', 'reviewer', 'provider', 'viewer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('draft', 'deployed', 'funded', 'active', 'completed', 'paused');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.milestone_status as enum ('pending', 'submitted', 'approved', 'released', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tx_action_type as enum (
    'deploy_escrow',
    'fund_escrow',
    'change_milestone_status',
    'approve_milestone',
    'release_milestone_funds'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tx_verification_status as enum ('submitted', 'verified', 'failed');
exception when duplicate_object then null; end $$;

-- 1. Organisations
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  primary_wallet text,
  verified_public boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Organisation Members
create table if not exists public.organisation_members (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'viewer',
  wallet_address text,
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

-- 3. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  goal_amount numeric(20, 7) not null check (goal_amount > 0),
  funded_amount numeric(20, 7) not null default 0 check (funded_amount >= 0),
  asset_code text not null default 'USDC',
  asset_issuer text not null default 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
  escrow_type text not null default 'multi-release',
  engagement_id text not null unique,
  platform_fee numeric(5, 2) not null default 0 check (platform_fee >= 0 and platform_fee <= 99),
  approver_wallet text not null,
  provider_wallet text not null,
  release_signer_wallet text not null,
  platform_wallet text not null,
  dispute_resolver_wallet text not null,
  escrow_contract_id text unique,
  deploy_tx_hash text,
  fund_tx_hash text,
  is_public boolean not null default true,
  public_summary text not null default '',
  status public.project_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Milestones
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  amount numeric(20, 7) not null check (amount > 0),
  sequence integer not null check (sequence > 0),
  receiver_wallet text not null,
  status public.milestone_status not null default 'pending',
  evidence_object_path text,
  evidence_hash text,
  rejection_reason text,
  public_update text not null default '',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  transaction_hash text,
  submitted_at timestamptz,
  approved_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, sequence)
);

-- 5. Evidence (strictly private to organisation members)
create table if not exists public.evidence (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid not null references public.milestones(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  uploader_wallet text,
  storage_bucket text not null default 'grantlock-evidence',
  object_path text not null unique,
  file_name text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  sha256_hash text not null,
  notes text not null default '',
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'rejected')),
  reviewer_id uuid references auth.users(id) on delete set null,
  review_reason text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Transaction Records (server-verified blockchain records)
create table if not exists public.transaction_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.milestones(id) on delete set null,
  initiated_by uuid references auth.users(id) on delete set null,
  signer_wallet text not null,
  action_type public.tx_action_type not null,
  tx_hash text not null unique,
  contract_id text,
  milestone_index integer,
  amount numeric(20, 7),
  asset_code text,
  network text not null default 'testnet',
  verification_status public.tx_verification_status not null default 'submitted',
  ledger_number bigint,
  verified_at timestamptz,
  chain_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 7. Audit Events
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.milestones(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_wallet text,
  event_type text not null,
  tx_hash text,
  is_public boolean not null default false,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_org_members_user on public.organisation_members(user_id);
create index if not exists idx_org_members_org on public.organisation_members(organisation_id);
create index if not exists idx_projects_org on public.projects(organisation_id);
create index if not exists idx_projects_owner on public.projects(owner_id);
create index if not exists idx_projects_status on public.projects(status);
create index if not exists idx_milestones_project on public.milestones(project_id, sequence);
create index if not exists idx_evidence_milestone on public.evidence(milestone_id);
create index if not exists idx_tx_records_project on public.transaction_records(project_id, created_at desc);
create index if not exists idx_audit_events_project on public.audit_events(project_id, created_at desc);

-- Updated-at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_organisations_updated_at on public.organisations;
create trigger trg_organisations_updated_at
  before update on public.organisations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_milestones_updated_at on public.milestones;
create trigger trg_milestones_updated_at
  before update on public.milestones
  for each row execute function public.set_updated_at();

-- Helper functions for RLS (security definer avoids recursive RLS lookups)
create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organisation_members om
    where om.organisation_id = target_org_id
      and om.user_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(target_org_id uuid, allowed_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organisation_members om
    where om.organisation_id = target_org_id
      and om.user_id = auth.uid()
      and om.role = any(allowed_roles)
  );
$$;

-- Enable Row Level Security on all user-owned tables
alter table public.organisations enable row level security;
alter table public.organisation_members enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.evidence enable row level security;
alter table public.transaction_records enable row level security;
alter table public.audit_events enable row level security;

-- Organisations policies
drop policy if exists "Members read their organisations" on public.organisations;
create policy "Members read their organisations"
  on public.organisations for select
  using (public.is_org_member(id) or created_by = auth.uid());

drop policy if exists "Authenticated users create organisations" on public.organisations;
create policy "Authenticated users create organisations"
  on public.organisations for insert
  with check (auth.uid() = created_by);

drop policy if exists "Owners update their organisations" on public.organisations;
create policy "Owners update their organisations"
  on public.organisations for update
  using (public.has_org_role(id, array['owner']::public.org_role[]))
  with check (public.has_org_role(id, array['owner']::public.org_role[]));

-- Organisation members policies
drop policy if exists "Members view fellow members" on public.organisation_members;
create policy "Members view fellow members"
  on public.organisation_members for select
  using (public.is_org_member(organisation_id) or user_id = auth.uid());

drop policy if exists "Owners manage organisation members" on public.organisation_members;
create policy "Owners manage organisation members"
  on public.organisation_members for all
  using (
    public.has_org_role(organisation_id, array['owner']::public.org_role[])
    or (
      user_id = auth.uid()
      and role = 'owner'::public.org_role
      and exists (
        select 1 from public.organisations o
        where o.id = organisation_id and o.created_by = auth.uid()
      )
    )
  )
  with check (
    public.has_org_role(organisation_id, array['owner']::public.org_role[])
    or (
      user_id = auth.uid()
      and role = 'owner'::public.org_role
      and exists (
        select 1 from public.organisations o
        where o.id = organisation_id and o.created_by = auth.uid()
      )
    )
  );

-- Projects policies
drop policy if exists "Org members read projects" on public.projects;
create policy "Org members read projects"
  on public.projects for select
  using (public.is_org_member(organisation_id));

drop policy if exists "Org owners create projects" on public.projects;
create policy "Org owners create projects"
  on public.projects for insert
  with check (
    auth.uid() = owner_id
    and public.has_org_role(organisation_id, array['owner']::public.org_role[])
  );

drop policy if exists "Org owners and reviewers update projects" on public.projects;
create policy "Org owners and reviewers update projects"
  on public.projects for update
  using (public.has_org_role(organisation_id, array['owner', 'reviewer']::public.org_role[]))
  with check (public.has_org_role(organisation_id, array['owner', 'reviewer']::public.org_role[]));

-- Milestones policies
drop policy if exists "Org members read milestones" on public.milestones;
create policy "Org members read milestones"
  on public.milestones for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.organisation_id)
  ));

drop policy if exists "Org owners insert milestones" on public.milestones;
create policy "Org owners insert milestones"
  on public.milestones for insert
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner']::public.org_role[])
  ));

drop policy if exists "Org owners, reviewers, providers update milestones" on public.milestones;
create policy "Org owners, reviewers, providers update milestones"
  on public.milestones for update
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer', 'provider']::public.org_role[])
  ))
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer', 'provider']::public.org_role[])
  ));

-- Evidence policies (strictly private — never public)
drop policy if exists "Org members read private evidence metadata" on public.evidence;
create policy "Org members read private evidence metadata"
  on public.evidence for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.organisation_id)
  ));

drop policy if exists "Org owners and providers upload evidence" on public.evidence;
create policy "Org owners and providers upload evidence"
  on public.evidence for insert
  with check (
    auth.uid() = uploaded_by
    and exists (
      select 1 from public.projects p
      where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'provider']::public.org_role[])
    )
  );

drop policy if exists "Org owners and reviewers review evidence" on public.evidence;
create policy "Org owners and reviewers review evidence"
  on public.evidence for update
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer']::public.org_role[])
  ))
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer']::public.org_role[])
  ));

-- Transaction records policies (only server/authorised org members read; writes validated server-side)
drop policy if exists "Org members read transaction records" on public.transaction_records;
create policy "Org members read transaction records"
  on public.transaction_records for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.organisation_id)
  ));

drop policy if exists "Org members insert transaction records" on public.transaction_records;
create policy "Org members insert transaction records"
  on public.transaction_records for insert
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer', 'provider']::public.org_role[])
  ));

drop policy if exists "Org owners and reviewers update transaction verification" on public.transaction_records;
create policy "Org owners and reviewers update transaction verification"
  on public.transaction_records for update
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer']::public.org_role[])
  ));

-- Audit events policies
drop policy if exists "Org members read audit events" on public.audit_events;
create policy "Org members read audit events"
  on public.audit_events for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and public.is_org_member(p.organisation_id)
  ));

drop policy if exists "Org members insert audit events" on public.audit_events;
create policy "Org members insert audit events"
  on public.audit_events for insert
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and public.has_org_role(p.organisation_id, array['owner', 'reviewer', 'provider']::public.org_role[])
  ));

-- Explicit PostgreSQL role privileges (RLS still enforces row-level access for authenticated users)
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
grant execute on function public.is_org_member(uuid), public.has_org_role(uuid, public.org_role[]) to authenticated, service_role;

-- Private Storage Bucket for Evidence
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'grantlock-evidence',
  'grantlock-evidence',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']
)
on conflict (id) do update set public = false;

-- Storage RLS policies for private evidence bucket
drop policy if exists "Org members read private evidence objects" on storage.objects;
create policy "Org members read private evidence objects"
  on storage.objects for select
  using (
    bucket_id = 'grantlock-evidence'
    and exists (
      select 1
      from public.evidence e
      join public.projects p on p.id = e.project_id
      where e.object_path = name
        and public.is_org_member(p.organisation_id)
    )
  );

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
