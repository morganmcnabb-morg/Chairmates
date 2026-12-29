// Live location. Off until you turn it on, for one group, and only while your ski day is running.
// Only your latest position is stored, rounded to about 100 metres. It disappears when you stop, or 15 minutes after your last update.
// Nothing is sent until you are at the mountain.
const SHARE = "chairmates-sharing", AGAIN = "chairmates-share-again"; // AGAIN: the group you chose, so your next day shares by itself until you press Stop
const sharing = () => { try { return JSON.parse(localStorage.getItem(SHARE)); } catch { return null; } };

// How far (metres) a point is from a line, and how far along the line it sits.
function along(line, lat, lon) {
  const ky = 111320, kx = ky * Math.cos(lat * Math.PI / 180), at = ([a, b]) => [(b - lon) * kx, (a - lat) * ky];
  let best = { off: Infinity, done: 0 }, sum = 0;
  for (let i = 1; i < line.length; i++) {
    const [x1, y1] = at(line[i - 1]), [x2, y2] = at(line[i]), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    const k = len ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / (len * len))) : 0, off = Math.hypot(x1 + k * dx, y1 + k * dy);
    if (off < best.off) best = { off, done: sum + k * len };
    sum += len;
  }
  return best;
}
// Names the lift or run you're on. A lift needs you to be moving up its line; map lines are drawn from the bottom station.
function placeName(resort, trail) {
  if (!resort?.shapes) return null;
  const now = trail.at(-1), before = trail.findLast(p => now.at - p.at >= 15e3 && now.at - p.at <= 90e3);
  if (before) for (const lift of resort.lifts) for (const line of resort.shapes.lifts[lift.id] || []) {
    const a = along(line, before.lat, before.lon), b = along(line, now.lat, now.lon);
    if (a.off < 35 && b.off < 35 && b.done - a.done > 25) return `On ${lift.name}`;
  }
  const near = resort.runs.flatMap(run => (resort.shapes.runs[run.id] || []).map(line => ({ run, off: along(line, now.lat, now.lon).off }))).sort((a, b) => a.off - b.off)[0];
  return near?.off < 40 ? `On ${near.run.name.replace(/^\d+ /, "")}` : null;
}

const locationNow = () => new Promise((yes, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(yes, no, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }) : no({ code: 2 }));
const trail = [];
let sharer, resortHere, awayFrom = "";
// Tells your groups you're riding today, or that you've stopped. Tried again later if there was no signal.
const TOLD = "ski-told";
async function tellDay() {
  const now = String(dayBegan());
  try {
    if ((localStorage.getItem(TOLD) || "0") === now || !await session()) return;
    check(await cloud.rpc("ride", { yes: now !== "0" }));
    localStorage.setItem(TOLD, now);
  } catch {}
}
const atMountain = (resort, lat, lon) => {
  if (!resort) return true; // nothing to compare with
  const lines = resort.shapes ? [...Object.values(resort.shapes.lifts), ...Object.values(resort.shapes.runs)].flat() : [];
  return lines.length ? lines.some(l => along(l, lat, lon).off < 2500) : along([resort.at, resort.at], lat, lon).off < 10e3;
};
async function sendSpot() {
  const group = sharing();
  if (!group || !skiing()) return;
  const { coords } = await locationNow();
  if (coords.accuracy > 500) throw { code: 2 };
  resortHere ??= await loadResort(me().mountain).catch(() => null);
  const away = atMountain(resortHere, coords.latitude, coords.longitude) ? "" : resortHere.mountain;
  if (away !== awayFrom) { awayFrom = away; dispatchEvent(new Event("sharing")); }
  if (away) return;
  await tellDay(); // the database only takes positions while your day is running
  trail.push({ lat: coords.latitude, lon: coords.longitude, at: Date.now() });
  if (trail.length > 12) trail.shift();
  if (sharing()?.id !== group.id || !skiing()) return; // stopped while we were looking
  check(await cloud.rpc("share_spot", { g: group.id, lat: coords.latitude, lon: coords.longitude, place: placeName(resortHere, trail) }));
  if (!sharing()) check(await cloud.rpc("stop_spots")); // stopped while it was sending
}
const badge = el("p", { className: "live", hidden: true });
function showBadge() {
  const group = sharing();
  badge.hidden = !group;
  if (group) badge.replaceChildren(el("span", {}, `Sharing your location with ${group.name}`), el("button", { type: "button", onclick: () => { try { localStorage.removeItem(AGAIN); } catch {} stopSharing(); } }, "Stop"));
  dispatchEvent(new Event("sharing"));
}
function keepSharing() {
  clearInterval(sharer);
  sharer = setInterval(() => sendSpot().catch(() => {}), 10e3);
}
async function startSharing(group) {
  if (!skiing()) document.querySelector(".go").click(); // sharing needs a running day
  try { localStorage.setItem(SHARE, JSON.stringify(group)); await sendSpot(); }
  catch (problem) { await stopSharing(); throw problem; }
  showBadge();
  keepSharing();
}
async function stopSharing() {
  clearInterval(sharer);
  trail.length = 0;
  awayFrom = "";
  try { localStorage.removeItem(SHARE); } catch {}
  showBadge();
  try { if (await session()) check(await cloud.rpc("stop_spots")); } catch {} // offline: it expires by itself within 15 minutes
}
document.querySelector("nav")?.prepend(badge);
addEventListener("ski-day", async () => { if (!skiing() && sharing()) await stopSharing(); await tellDay(); dispatchEvent(new Event("told-day")); });
addEventListener("online", tellDay);
tellDay();
if (sharing()) {
  if (skiing()) { showBadge(); sendSpot().catch(() => {}); keepSharing(); }
  else stopSharing(); // a new day starts with sharing off
}
