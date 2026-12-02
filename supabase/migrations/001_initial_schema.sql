-- Resume Buddy — Initial Supabase PostgreSQL Schema
-- Zero-Cost Auth-to-DB Bridge:
--   * All client access (anon / authenticated) is denied by RLS and revoked privileges.
--   * Next.js Route Handlers verify Firebase ID tokens via firebase-admin, then
--     query Supabase exclusively via server-side service_role scoped by user_id.

-- ============================================================================
-- 1. Shared Trigger Function
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 2. Tables
-- ============================================================================

-- 2a. User Profiles (keyed by Firebase Auth UID)
create table public.profiles (
  id text primary key check (char_length(trim(id)) > 0),
  email text,
  full_name text not null default '',
  phone text,
  location text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  summary text,
  languages jsonb not null default '[]'::jsonb
    check (jsonb_typeof(languages) = 'array'),
  is_guest boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2b. Master Bank Items (reusable user career entries across resumes)
create table public.master_bank_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles(id) on delete cascade,
  item_type text not null
    check (item_type in ('education', 'experience', 'project', 'skill', 'certification', 'achievement')),
  title text not null check (char_length(trim(title)) > 0),
  subtitle text,
  location text,
  start_date text,
  end_date text,
  is_current boolean not null default false,
  bullets jsonb not null default '[]'::jsonb
    check (jsonb_typeof(bullets) = 'array'),
  tags text[] not null default '{}'::text[],
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2c. Tailored Resumes (AI-tailored snapshots + diff review state + ATS metrics)
create table public.tailored_resumes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  template_id text not null default 'portfolio-v1'
    check (char_length(trim(template_id)) > 0),
  spacing_mode text not null default 'standard'
    check (spacing_mode in ('compact', 'standard', 'relaxed')),
  tailored_content jsonb not null default '{}'::jsonb
    check (jsonb_typeof(tailored_content) = 'object'),
  diff_items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(diff_items) = 'array'),
  ats_score_before integer
    check (ats_score_before is null or (ats_score_before >= 0 and ats_score_before <= 100)),
  ats_score_after integer
    check (ats_score_after is null or (ats_score_after >= 0 and ats_score_after <= 100)),
  missing_skills jsonb not null default '[]'::jsonb
    check (jsonb_typeof(missing_skills) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2d. Job Applications & Interview Vault
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.profiles(id) on delete cascade,
  tailored_resume_id uuid references public.tailored_resumes(id) on delete set null,
  company_name text not null check (char_length(trim(company_name)) > 0),
  role_title text not null check (char_length(trim(role_title)) > 0),
  job_description text not null default '',
  job_url text,
  status text not null default 'Saved'
    check (status in ('Saved', 'Applied', 'Interviewing', 'Offer', 'Rejected')),
  applied_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2e. Lightweight Keep-Alive Table for /api/health (3-day GitHub Actions ping)
create table public.health_checks (
  id text primary key,
  last_pinged_at timestamptz not null default now(),
  ping_count bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.health_checks (id, last_pinged_at, ping_count)
values ('keepalive', now(), 0)
on conflict (id) do nothing;

-- ============================================================================
-- 3. Indexes (FK coverage, multi-column queries, and GIN tag search)
-- ============================================================================

-- Master Bank: user_id leftmost covers FK deletes + type/sort fetches
create index master_bank_items_user_type_sort_idx
  on public.master_bank_items (user_id, item_type, sort_order, created_at);

create index master_bank_items_tags_gin_idx
  on public.master_bank_items using gin (tags);

-- Tailored Resumes: user_id leftmost covers FK deletes + recent list sorting
create index tailored_resumes_user_updated_idx
  on public.tailored_resumes (user_id, updated_at desc);

-- Applications: composite status list + partial index on nullable FK
create index applications_user_status_updated_idx
  on public.applications (user_id, status, updated_at desc);

create index applications_tailored_resume_id_idx
  on public.applications (tailored_resume_id)
  where tailored_resume_id is not null;

-- ============================================================================
-- 4. updated_at Triggers
-- ============================================================================

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger master_bank_items_set_updated_at
  before update on public.master_bank_items
  for each row execute function public.set_updated_at();

create trigger tailored_resumes_set_updated_at
  before update on public.tailored_resumes
  for each row execute function public.set_updated_at();

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

create trigger health_checks_set_updated_at
  before update on public.health_checks
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. Row Level Security (Default-Deny for Public/Anon Clients)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.master_bank_items enable row level security;
alter table public.tailored_resumes enable row level security;
alter table public.applications enable row level security;
alter table public.health_checks enable row level security;

-- Least privilege: revoke direct client table privileges
revoke all on public.profiles from public, anon, authenticated;
revoke all on public.master_bank_items from public, anon, authenticated;
revoke all on public.tailored_resumes from public, anon, authenticated;
revoke all on public.applications from public, anon, authenticated;
revoke all on public.health_checks from public, anon, authenticated;

-- Grant explicit access to server-only service_role
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.master_bank_items to service_role;
grant select, insert, update, delete on public.tailored_resumes to service_role;
grant select, insert, update, delete on public.applications to service_role;
grant select, insert, update, delete on public.health_checks to service_role;

-- Explicit deny-all RLS policies for anon and authenticated client keys
create policy "profiles_deny_client_access"
  on public.profiles
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "master_bank_items_deny_client_access"
  on public.master_bank_items
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "tailored_resumes_deny_client_access"
  on public.tailored_resumes
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "applications_deny_client_access"
  on public.applications
  for all
  to anon, authenticated
  using (false)
  with check (false);

create policy "health_checks_deny_client_access"
  on public.health_checks
  for all
  to anon, authenticated
  using (false)
  with check (false);
