-- GrantLock initial schema (Supabase / PostgreSQL)
-- Evidence files belong in a PRIVATE Storage bucket. Store only a hash and private object path here.

create extension if not exists pgcrypto;

create type public.project_status as enum ('draft', 'active', 'completed', 'paused');
create type public.milestone_status as enum ('pending', 'submitted', 'approved', 'released', 'rejected');

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  goal_amount numeric(20, 7) not null check (goal_amount > 0),
  asset_code text not null default 'XLM',
  provider_wallet text not null,
  escrow_contract_id text unique,
  status public.project_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text not null default '',
  amount numeric(20, 7) not null check (amount > 0),
  sequence integer not null check (sequence > 0),
  status public.milestone_status not null default 'pending',
  evidence_object_path text,
  evidence_hash text,
  transaction_hash text,
  submitted_at timestamptz,
  approved_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  unique(project_id, sequence)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  milestone_id uuid references public.milestones(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.audit_events enable row level security;

create policy "Owners manage their projects"
  on public.projects for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners manage milestones in their projects"
  on public.milestones for all
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  ));

create policy "Owners read project audit events"
  on public.audit_events for select
  using (exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  ));

create policy "Owners insert project audit events"
  on public.audit_events for insert
  with check (exists (
    select 1 from public.projects p
    where p.id = project_id and p.owner_id = auth.uid()
  ));
