-- Performance & query-plan optimization indexes for Resume Buddy.
-- Review and apply explicitly in production via Supabase SQL Editor / CLI.

begin;

-- Speeds filtered dashboard queries and base resume lookups ordered by updated_at desc.
create index if not exists tailored_resumes_user_kind_updated_idx
  on public.tailored_resumes (user_id, kind, updated_at desc);

-- Partial index covering active public share status joins and published counts.
create index if not exists resume_publications_published_resume_idx
  on public.resume_publications (resume_id)
  where published = true;

-- Partial index covering /r/[slug] active link resolution and X-Robots-Tag proxy checks.
create index if not exists resume_publications_slug_published_idx
  on public.resume_publications (slug)
  where published = true;

commit;
