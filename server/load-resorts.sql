-- Loads the list of resorts the shared cache may read, from maps/server.json in the public GitHub repo.
-- Run after pushing a new build of the maps. Step 1, then a few seconds later step 2.

-- Step 1
create extension if not exists pg_net with schema extensions;
select net.http_get('https://raw.githubusercontent.com/morganmcnabb-morg/Chairmates/main/maps/server.json', timeout_milliseconds := 20000);

-- Step 2: refuses to run if the download failed or looks too small.
do $$
declare body jsonb;
begin
  select content::jsonb into body from net._http_response where status_code = 200 order by id desc limit 1;
  if body is null or jsonb_array_length(body) < 4000 then raise exception 'maps/server.json did not download'; end if;
  insert into private.resorts (id, lat, lon, high, low)
    select r->>0, (r->>1)::float8, (r->>2)::float8, (r->>3)::int, (r->>4)::int from jsonb_array_elements(body) r
    on conflict (id) do update set lat = excluded.lat, lon = excluded.lon, high = excluded.high, low = excluded.low;
  delete from private.resorts where id not in (select r->>0 from jsonb_array_elements(body) r);
  truncate net._http_response;
end $$;
select count(*) from private.resorts; -- should match the build: 5174

-- Step 3: the download tool is only needed for this job.
drop extension if exists pg_net;
