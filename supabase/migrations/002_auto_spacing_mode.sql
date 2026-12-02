-- Resume Buddy — Add Smart "auto" 1-page A4 spacing mode as default

do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.tailored_resumes'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%spacing_mode%'
  loop
    execute format(
      'alter table public.tailored_resumes drop constraint if exists %I',
      constraint_row.conname
    );
  end loop;
end $$;

alter table public.tailored_resumes
  add constraint tailored_resumes_spacing_mode_check
  check (spacing_mode in ('auto', 'compact', 'standard', 'relaxed'));

alter table public.tailored_resumes
  alter column spacing_mode set default 'auto';

update public.tailored_resumes
set spacing_mode = 'auto'
where spacing_mode is distinct from 'auto';
