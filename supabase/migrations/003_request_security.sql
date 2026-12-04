begin;

create table public.request_rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null,
  window_seconds integer not null check (window_seconds > 0),
  hits integer not null check (hits > 0)
);

alter table public.request_rate_limits enable row level security;
revoke all on public.request_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.request_rate_limits to service_role;

create function public.take_request_quota(
  p_keys text[], p_limits integer[], p_seconds integer
) returns integer
language plpgsql
set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  window_at timestamptz;
  bucket record;
  current_hits integer;
  retry_seconds integer := 0;
begin
  if p_seconds not in (60, 86400) or cardinality(p_keys) not between 1 and 2
    or cardinality(p_keys) <> cardinality(p_limits) then
    raise exception 'Invalid quota configuration';
  end if;

  window_at := to_timestamp(floor(extract(epoch from now_at) / p_seconds) * p_seconds);
  for bucket in
    select key, max_hits from unnest(p_keys, p_limits) as entry(key, max_hits)
    order by key
  loop
    insert into public.request_rate_limits as q (bucket_key, window_start, window_seconds, hits)
    values (bucket.key, window_at, p_seconds, 1)
    on conflict (bucket_key) do update
      set window_start = excluded.window_start,
          hits = case when q.window_start = excluded.window_start
            then least(q.hits + 1, bucket.max_hits + 1) else 1 end
    returning hits into current_hits;

    if current_hits > bucket.max_hits then
      retry_seconds := greatest(1, ceil(extract(epoch from
        (window_at + make_interval(secs => p_seconds) - now_at)))::integer);
    end if;
  end loop;
  return retry_seconds;
end;
$$;

revoke all on function public.take_request_quota(text[], integer[], integer) from public, anon, authenticated;
grant execute on function public.take_request_quota(text[], integer[], integer) to service_role;

create function public.record_health_ping() returns void
language sql
set search_path = ''
as $$
  insert into public.health_checks as h (id, last_pinged_at, ping_count)
  values ('keepalive', now(), 1)
  on conflict (id) do update
    set last_pinged_at = excluded.last_pinged_at, ping_count = h.ping_count + 1;
  delete from public.request_rate_limits
    where window_start < now() - interval '2 days';
$$;

revoke all on function public.record_health_ping() from public, anon, authenticated;
grant execute on function public.record_health_ping() to service_role;

commit;
