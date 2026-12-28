// Reads one resort's report and weather for everyone, at most once an hour. The phone only sends a resort id we already know.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const get = async (url: string) => {
  const r = await fetch(url, { headers: { "User-Agent": "chairmates/1.0" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`${r.status}`); }
  const text = await r.text();
  if (text.length > 1_500_000) throw new Error("too big");
  return JSON.parse(text);
};
const maybe = (p: Promise<unknown>) => p.catch(() => null);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return answer({ error: "POST only" }, 405);
  let id: unknown;
  try { id = (await req.json())?.id; } catch { /* handled below */ }
  if (typeof id !== "string" || !/^[a-z]{2}\/[a-z0-9-]{1,80}$/.test(id)) return answer({ error: "unknown resort" }, 400);

  const { data: spot, error } = await db.rpc("resort_claim", { r: id });
  if (error) return answer({ error: "try again" }, 500);
  if (spot?.unknown) return answer({ at: null });
  if (!spot) {
    // Someone else is reading it now. Pass on the last answer if it's under a day old, otherwise give them a moment.
    for (let i = 0; i < 6; i++) {
      const { data } = await db.rpc("resort_live", { r: id });
      if (data && (i === 5 || Date.now() - Date.parse(data.at) < 24 * 3600e3)) return answer(data);
      if (i < 5) await new Promise((r) => setTimeout(r, 700));
    }
    return answer({ at: null });
  }

  const reports = !id.startsWith("xm/");
  // deno-lint-ignore no-explicit-any
  const report: any = reports ? await maybe(get(`https://liftradar.eu/json/${id}.json`)) : null;
  // deno-lint-ignore no-explicit-any
  const details: any = report?.details ? await maybe(get(`https://liftradar.eu/json/${id}.details.json`)) : null;
  const at = { lat: spot.lat, lon: spot.lon };
  const good = (p: { lat?: unknown; lon?: unknown } | null) => typeof p?.lat === "number" && typeof p?.lon === "number";
  const spots = good(details?.top) && good(details?.bottom) ? [details.top, details.bottom]
    : spot.low !== null && spot.high > spot.low + 100 ? [{ ...at, elevation_m: spot.high }, { ...at, elevation_m: spot.low }] : [at];
  // deno-lint-ignore no-explicit-any
  const join = (k: string) => spots.map((s: any) => s[k]).join();
  // deno-lint-ignore no-explicit-any
  const high = spots.every((s: any) => s.elevation_m) ? `&elevation=${join("elevation_m")}` : "";
  const weather = await maybe(get(`https://api.open-meteo.com/v1/forecast?latitude=${join("lat")}&longitude=${join("lon")}${high}&current=temperature_2m,weather_code,wind_gusts_10m&daily=snowfall_sum&forecast_days=2&timezone=auto`));
  if ((reports && !report) || (!reports && !weather)) return answer({ at: null }); // the claim holds others back for five minutes
  const { data: saved, error: failed } = await db.rpc("resort_store", { r: id, new_report: report, new_details: details, new_weather: weather });
  return failed ? answer({ error: "try again" }, 500) : answer(saved);
});
