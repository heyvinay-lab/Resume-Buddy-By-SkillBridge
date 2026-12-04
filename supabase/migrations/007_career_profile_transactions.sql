begin;

create function public.save_career_entries(p_uid text, p_profile jsonb, p_items jsonb)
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

create function public.reorder_career_entries(p_uid text, p_items jsonb)
returns integer
language plpgsql set search_path = ''
as $$
declare
  matched integer;
begin
  update public.master_bank_items as m set sort_order = entry.sort_order
    from jsonb_to_recordset(p_items) as entry(id uuid, sort_order integer)
    where m.id = entry.id and m.user_id = p_uid;
  get diagnostics matched = row_count;
  if matched <> jsonb_array_length(p_items) then
    raise exception using errcode = 'P0001', message = 'career_entries_unavailable';
  end if;
  return matched;
end;
$$;

revoke all on function public.save_career_entries(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_career_entries(text, jsonb, jsonb) to service_role;
revoke all on function public.reorder_career_entries(text, jsonb) from public, anon, authenticated;
grant execute on function public.reorder_career_entries(text, jsonb) to service_role;

commit;
