-- The shared lift and weather cache, as applied to Supabase on 28 December 2026.
create table private.resorts (
  id text primary key check (id ~ '^[a-z]{2}/[a-z0-9-]{1,80}$'),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  high integer, low integer
);
create table private.live (
  id text primary key references private.resorts(id) on delete cascade,
  report jsonb, details jsonb, weather jsonb,
  fetched_at timestamptz, claimed_at timestamptz
);
alter table private.resorts enable row level security;
alter table private.live enable row level security;
revoke all on private.resorts, private.live from public, anon, authenticated;

-- What phones read.
create function public.resort_live(r text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('report', report, 'details', details, 'weather', weather, 'at', fetched_at) from private.live where id = r and fetched_at is not null;
$$;
-- One refresher at a time, at most hourly. A failed try waits five minutes. Returns where the resort is, or null if it's not your turn.
create function public.resort_claim(r text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare spot private.resorts;
begin
  select * into spot from private.resorts where id = r;
  if not found then return '{"unknown": true}'::jsonb; end if;
  insert into private.live as l (id, claimed_at) values (r, now())
    on conflict (id) do update set claimed_at = now()
    where (l.fetched_at is null or l.fetched_at < now() - interval '1 hour') and (l.claimed_at is null or l.claimed_at < now() - interval '5 minutes' or l.claimed_at < l.fetched_at);
  if not found then return null; end if;
  return to_jsonb(spot);
end $$;
create function public.resort_store(r text, new_report jsonb, new_details jsonb, new_weather jsonb) returns jsonb language sql security definer set search_path = '' as $$
  update private.live set report = coalesce(new_report, report), details = case when new_report is null then details else new_details end, weather = coalesce(new_weather, weather), fetched_at = clock_timestamp()
    where id = r returning jsonb_build_object('report', report, 'details', details, 'weather', weather, 'at', fetched_at);
$$;
revoke all on function public.resort_live(text), public.resort_claim(text), public.resort_store(text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.resort_live(text) to authenticated, service_role;
grant execute on function public.resort_claim(text), public.resort_store(text, jsonb, jsonb, jsonb) to service_role;
