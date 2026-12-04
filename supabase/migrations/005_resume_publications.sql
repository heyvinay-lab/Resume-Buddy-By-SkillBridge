begin;

create table public.resume_publications (
  resume_id uuid primary key references public.tailored_resumes(id) on delete cascade,
  slug text not null unique check (slug ~ '^[A-Za-z0-9_-]{32}$'),
  published boolean not null default false,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  snapshot jsonb check (snapshot is null or jsonb_typeof(snapshot) = 'object'),
  updated_at timestamptz not null default now()
);

create trigger resume_publications_set_updated_at before update on public.resume_publications
  for each row execute function public.set_updated_at();

alter table public.resume_publications enable row level security;
revoke all on public.resume_publications from public, anon, authenticated;
grant select, insert, update, delete on public.resume_publications to service_role;

commit;
