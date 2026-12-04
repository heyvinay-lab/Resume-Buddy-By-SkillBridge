begin;

alter table public.tailored_resumes
  add column kind text not null default 'manual' check (kind in ('base', 'manual', 'import', 'tailored')),
  add column revision integer not null default 0 check (revision >= 0),
  add column client_request_id uuid,
  add column job_title text,
  add column job_description text,
  add column analysis_source jsonb;

with ranked as (
  select id, title, ats_score_before, diff_items,
    row_number() over (partition by user_id, title order by created_at, id) as position
  from public.tailored_resumes
)
update public.tailored_resumes as resume set kind = case
  when ranked.title = 'Main Resume (Base)' and ranked.position = 1 then 'base'
  when ranked.ats_score_before is not null or jsonb_array_length(ranked.diff_items) > 0 then 'tailored'
  else 'manual' end
from ranked where resume.id = ranked.id;

create unique index tailored_resumes_user_base_idx on public.tailored_resumes (user_id) where kind = 'base';

create unique index tailored_resumes_user_request_idx
  on public.tailored_resumes (user_id, client_request_id) where client_request_id is not null;

create function public.bump_resume_revision() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;

create trigger tailored_resumes_bump_revision before update on public.tailored_resumes
  for each row execute function public.bump_resume_revision();

alter table public.master_bank_items
  drop constraint master_bank_items_item_type_check,
  add constraint master_bank_items_item_type_check
  check (item_type in ('education', 'experience', 'project', 'skill', 'certification', 'achievement', 'volunteer', 'publication'));

commit;
