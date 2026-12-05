begin;

alter table public.profiles
  add column if not exists social_links jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_social_links_array_check'
  ) then
    alter table public.profiles
      add constraint profiles_social_links_array_check
      check (jsonb_typeof(social_links) = 'array');
  end if;
end $$;

create or replace function public.save_career_entries(p_uid text, p_profile jsonb, p_items jsonb)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  saved_profile public.profiles;
  current_item public.master_bank_items;
  item record;
  saved_items jsonb := '[]'::jsonb;
begin
  select * into saved_profile from public.profiles where id = p_uid for update;
  if not found then raise exception 'Profile unavailable'; end if;

  if p_profile <> '{}'::jsonb then
    update public.profiles set
      full_name = case when p_profile ? 'full_name' then p_profile->>'full_name' else full_name end,
      email = case when p_profile ? 'email' then p_profile->>'email' else email end,
      phone = case when p_profile ? 'phone' then p_profile->>'phone' else phone end,
      location = case when p_profile ? 'location' then p_profile->>'location' else location end,
      linkedin_url = case when p_profile ? 'linkedin_url' then p_profile->>'linkedin_url' else linkedin_url end,
      github_url = case when p_profile ? 'github_url' then p_profile->>'github_url' else github_url end,
      portfolio_url = case when p_profile ? 'portfolio_url' then p_profile->>'portfolio_url' else portfolio_url end,
      social_links = case when p_profile ? 'social_links' then coalesce(p_profile->'social_links', '[]'::jsonb) else social_links end,
      summary = case when p_profile ? 'summary' then p_profile->>'summary' else summary end,
      languages = case when p_profile ? 'languages' then p_profile->'languages' else languages end
    where id = p_uid returning * into saved_profile;
  end if;

  for item in select * from jsonb_to_recordset(p_items) as entry(
    item_type text, title text, subtitle text, location text, start_date text, end_date text, is_current boolean,
    bullets jsonb, tags text[], metadata jsonb, sort_order integer
  ) loop
    select * into current_item from public.master_bank_items as m where m.user_id = p_uid
      and (m.item_type, m.title, m.subtitle, m.location, m.start_date, m.end_date, m.is_current, m.bullets, m.tags, m.metadata)
      is not distinct from (item.item_type, item.title, item.subtitle, item.location, item.start_date, item.end_date,
        item.is_current, item.bullets, item.tags, item.metadata)
      order by m.created_at limit 1;

    if not found then
      insert into public.master_bank_items (
        user_id, item_type, title, subtitle, location, start_date, end_date, is_current, bullets, tags, metadata, sort_order
      ) values (
        p_uid, item.item_type, item.title, item.subtitle, item.location, item.start_date, item.end_date,
        item.is_current, item.bullets, item.tags, item.metadata, item.sort_order
      ) returning * into current_item;
    end if;
    if not saved_items @> jsonb_build_array(jsonb_build_object('id', current_item.id)) then
      saved_items := saved_items || to_jsonb(current_item);
    end if;
  end loop;
  return jsonb_build_object('profile', to_jsonb(saved_profile), 'items', saved_items);
end;
$$;

create or replace function public.merge_guest_data(p_guest text, p_destination text) returns void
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
    social_links = (select coalesce(jsonb_agg(distinct item), '[]'::jsonb)
      from jsonb_array_elements(dest.social_links || source.social_links) as item),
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

revoke all on function public.save_career_entries(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_career_entries(text, jsonb, jsonb) to service_role;
revoke all on function public.merge_guest_data(text, text) from public, anon, authenticated;
grant execute on function public.merge_guest_data(text, text) to service_role;

commit;
