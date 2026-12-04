begin;

create table public.account_tombstones (
  user_hash bytea primary key,
  reason text not null check (reason in ('merged', 'deleted')),
  destination_hash bytea,
  firebase_pending_uid text,
  created_at timestamptz not null default now(),
  check ((reason = 'merged') = (destination_hash is not null))
);

alter table public.account_tombstones enable row level security;
revoke all on public.account_tombstones from public, anon, authenticated;
grant select, insert, update on public.account_tombstones to service_role;

create function public.prevent_retired_profile() returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.id, 0));
  if exists (
    select 1 from public.account_tombstones where user_hash = sha256(convert_to(new.id, 'UTF8'))
  ) then
    raise exception using errcode = 'P0001', message = 'account_retired';
  end if;
  return new;
end;
$$;
create trigger profiles_prevent_retired before insert on public.profiles
for each row execute function public.prevent_retired_profile();

create function public.merge_guest_data(p_guest text, p_destination text) returns void
language plpgsql set search_path = ''
as $$
declare
  source public.profiles;
  guest_hash bytea := sha256(convert_to(p_guest, 'UTF8'));
  v_destination_hash bytea := sha256(convert_to(p_destination, 'UTF8'));
begin
  if p_guest = p_destination then
    raise exception 'Accounts must be distinct';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(p_guest, p_destination), 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_guest, p_destination), 0));

  if exists (select 1 from public.account_tombstones as t where t.user_hash = guest_hash
      and t.reason = 'merged' and t.destination_hash = v_destination_hash) then
    return;
  end if;
  if exists (select 1 from public.account_tombstones as t where t.user_hash in (guest_hash, v_destination_hash)) then
    raise exception 'Account unavailable';
  end if;

  select * into source from public.profiles where id = p_guest and is_guest for update;
  if not found then raise exception 'Guest profile unavailable'; end if;
  perform 1 from public.profiles where id = p_destination and not is_guest for update;
  if not found then raise exception 'Destination profile unavailable'; end if;

  update public.profiles as dest set
    full_name = coalesce(nullif(dest.full_name, ''), source.full_name),
    phone = coalesce(nullif(dest.phone, ''), source.phone),
    location = coalesce(nullif(dest.location, ''), source.location),
    linkedin_url = coalesce(nullif(dest.linkedin_url, ''), source.linkedin_url),
    github_url = coalesce(nullif(dest.github_url, ''), source.github_url),
    portfolio_url = coalesce(nullif(dest.portfolio_url, ''), source.portfolio_url),
    summary = coalesce(nullif(dest.summary, ''), source.summary),
    languages = (select coalesce(jsonb_agg(distinct item), '[]'::jsonb)
      from jsonb_array_elements(dest.languages || source.languages) as item)
  where dest.id = p_destination;

  delete from public.master_bank_items as g where g.user_id = p_guest and exists (
    select 1 from public.master_bank_items as d where d.user_id = p_destination
    and (d.item_type, d.title, d.subtitle, d.location, d.start_date, d.end_date, d.is_current, d.bullets, d.tags, d.metadata)
    is not distinct from (g.item_type, g.title, g.subtitle, g.location, g.start_date, g.end_date, g.is_current, g.bullets, g.tags, g.metadata)
  );

  update public.master_bank_items set user_id = p_destination where user_id = p_guest;
  update public.tailored_resumes as g set
    user_id = p_destination,
    client_request_id = null,
    kind = case when g.kind = 'base' and exists(
      select 1 from public.tailored_resumes as d where d.user_id = p_destination and d.kind = 'base'
    ) then 'manual' else g.kind end
  where g.user_id = p_guest;
  update public.applications set user_id = p_destination where user_id = p_guest;

  insert into public.account_tombstones (user_hash, reason, destination_hash, firebase_pending_uid)
    values (guest_hash, 'merged', v_destination_hash, p_guest);
  delete from public.profiles where id = p_guest;
end;
$$;

create function public.erase_account_data(p_uid text) returns void
language plpgsql set search_path = ''
as $$
declare
  uid_hash bytea := sha256(convert_to(p_uid, 'UTF8'));
begin
  perform pg_advisory_xact_lock(hashtextextended(p_uid, 0));

  insert into public.account_tombstones (user_hash, reason, firebase_pending_uid)
    values (uid_hash, 'deleted', p_uid)
  on conflict (user_hash) do nothing;

  delete from public.profiles where id = p_uid;
end;
$$;

revoke all on function public.merge_guest_data(text, text) from public, anon, authenticated;
grant execute on function public.merge_guest_data(text, text) to service_role;
revoke all on function public.erase_account_data(text) from public, anon, authenticated;
grant execute on function public.erase_account_data(text) to service_role;

commit;
