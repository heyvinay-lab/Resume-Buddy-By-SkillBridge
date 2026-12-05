begin;

alter table public.profiles
  add column if not exists onboarding_completed_at timestamptz,
  add column if not exists onboarding_dismissed_at timestamptz;

commit;
