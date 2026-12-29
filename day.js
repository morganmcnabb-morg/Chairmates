// Your ski day: records where you go while Chairmates is open, works out the metres down, and shows it when you stop.
// The track stays on this device until you end the day. Then the numbers go to your groups' leaderboard; the route only if you say so.
const TRACK = "ski-track", WAITING = "ski-days-waiting", OPEN = "chairmates-route-open";
const kept = (key, empty) => { try { return JSON.parse(localStorage.getItem(key)) ?? empty; } catch { return empty; } };
const put = (key, value) => { try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const gap = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180));

// Points are [lat, lon, height or null, seconds since the start].
let watch;
function record() {
  if (watch != null) { navigator.geolocation.clearWatch(watch); watch = null; }
  const began = dayBegan();
  if (!began || !navigator.geolocation) return;
  let track = kept(TRACK);
  if (track?.began !== began) put(TRACK, track = { began, points: [] });
  watch = navigator.geolocation.watchPosition(({ coords: c }) => {
    if (c.accuracy > 60 || dayBegan() !== began) return;
    track = kept(TRACK) || track; // another tab may have added to it
    const p = [+c.latitude.toFixed(5), +c.longitude.toFixed(5), c.altitude != null && !(c.altitudeAccuracy > 30) ? Math.round(c.altitude) : null, Math.round((Date.now() - began) / 1000)], last = track.points.at(-1);
    if (last && (gap(last, p) < 15 || p[3] - last[3] < 3)) return; // standing still
    if (track.points.length < 6000) track.points.push(p);
    put(TRACK, track);
  }, () => {}, { enableHighAccuracy: true, maximumAge: 5000 });
}

// Heights from the mountain itself, for phones that don't measure their own.
async function groundUnder(points) {
  const z = 13, squares = new Map();
  return Promise.all(points.map(async ([lat, lon]) => {
    const x = (lon + 180) / 360 * 2 ** z, y = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z, key = `${z}/${Math.floor(x)}/${Math.floor(y)}`;
    if (!squares.has(key)) squares.set(key, picture(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${key}.png`).then(pixels).then(metresHigh));
    return (await squares.get(key))[Math.floor(y % 1 * 256) * 256 + Math.floor(x % 1 * 256)];
  }));
}
// Metres down and runs. Small ups and downs are noise, so a change only counts once it passes 15 metres.
function descent(heights) {
  const calm = heights.map((_, i) => { const near = heights.slice(Math.max(0, i - 2), i + 3).sort((a, b) => a - b); return near[near.length >> 1]; });
  let down = 0, runs = 0, turn = calm[0], falling = false, top = calm[0];
  const land = low => { if (top - low >= 50) runs++; down += top - low; };
  for (const h of calm) {
    if (falling) { if (h < turn) turn = h; else if (h - turn > 15) { land(turn); falling = false; turn = h; } }
    else if (h > turn) turn = h; else if (turn - h > 15) { falling = true; top = turn; turn = h; }
  }
  if (falling) land(turn);
  return { down: Math.round(down), runs };
}
// Which points were spent on a lift: following its line closely, for most of its length, without a break.
function onLift(lifts, points) {
  const riding = points.map(() => false);
  for (const line of lifts) {
    const length = line.reduce((sum, p, i) => i ? sum + gap(line[i - 1], p) : 0, 0), where = points.map(p => along(line, p[0], p[1]));
    for (let a = 0; a < points.length; a++) {
      if (where[a].off > 35) continue;
      let b = a;
      while (b + 1 < points.length && where[b + 1].off <= 35) b++;
      const done = where.slice(a, b + 1).map(w => w.done);
      if (Math.max(...done) - Math.min(...done) > length * .75) riding.fill(true, a, b + 1);
      a = b;
    }
  }
  return riding;
}
async function sumUp({ began, points }) {
  const resort = await loadResort(me().mountain).catch(() => null), lifts = Object.values(resort?.shapes?.lifts || {}).flat(), lines = resort?.shapes ? [...lifts, ...Object.values(resort.shapes.runs).flat()] : null;
  const off = p => lines ? Math.min(...lines.map(l => along(l, p[0], p[1]).off)) : along([resort.at, resort.at], p[0], p[1]).off;
  const how = points.map(p => resort ? off(p) : 0);
  // From your first lift or run to your last, so the way there and home doesn't count.
  const first = how.findIndex(m => m < (lines ? 80 : 10e3)), last = how.findLastIndex(m => m < (lines ? 80 : 10e3));
  if (first < 0 || last - first < 4) return null;
  const day = points.slice(first, last + 1), riding = onLift([...lifts, ...(resort?.shapes?.plainLifts || [])], day);
  const own = day.filter(p => p[2] != null).length > day.length * .7, high = own ? day.map(p => p[2]) : await groundUnder(day);
  // Only skiing counts: lifts in either direction, and long gaps with nothing recorded, split the day into pieces.
  const pieces = [[]];
  day.forEach((p, i) => { if (riding[i] || high[i] == null) { if (pieces.at(-1).length) pieces.push([]); return; } if (i && p[3] - day[i - 1][3] > 600) pieces.push([]); pieces.at(-1).push(high[i]); });
  const { down, runs } = pieces.filter(p => p.length > 1).map(descent).reduce((a, b) => ({ down: a.down + b.down, runs: a.runs + b.runs }), { down: 0, runs: 0 });
  // The route starts at your first lift or run and ends at your last, and skips anywhere far from them, so the walk home isn't in it.
  const parts = [];
  points.forEach((p, i) => { if (first < 0 || i < first || i > last || how[i] > 400) return; if (!i || how[i - 1] > 400 || p[3] - points[i - 1][3] > 600 || !parts.length) parts.push([]); parts.at(-1).push([p[0], p[1]]); });
  const total = parts.flat().length, every = Math.max(1, Math.ceil(total / 1500)), route = parts.map(l => l.filter((_, i) => i % every === 0 || i === l.length - 1)).filter(l => l.length > 1);
  return { id: crypto.randomUUID(), began, ended: Math.max(began + 60e3, began + points.at(-1)[3] * 1000), down, runs, mountain: me().mountain || null, country: me().country || null, route: resort ? route : [] };
}

// Days that haven't reached the database yet, for example because there was no signal.
let sending;
const sendDays = () => sending ??= sendAll().finally(() => { sending = null; });
async function sendAll() {
  if (!kept(WAITING, []).length || !await session()) return;
  for (const d of kept(WAITING, [])) {
    const { error } = await cloud.rpc("save_day", { i: d.id, b: new Date(d.began).toISOString(), e: new Date(d.ended).toISOString(), d: d.down, r: d.runs, m: d.mountain, c: d.country, line: d.route, open: !!d.open });
    if (error && !/bad time|overlaps/.test(error.message) && !/^23/.test(error.code || "")) throw error; // try again later; anything else can never be saved
    put(WAITING, kept(WAITING, []).filter(x => x.id !== d.id));
  }
}
const lasted = ms => { const m = Math.round(ms / 60e3); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

async function finish() {
  const track = kept(TRACK);
  put(TRACK, null);
  const box = el("div", { className: "finish", role: "dialog", "aria-label": "Your ski day" }), panel = el("div", { className: "finish-card" }, el("p", { role: "status" }, "Adding up your day…"));
  const shut = () => { box.remove(); document.body.classList.remove("still"); };
  const done = el("button", { type: "button", className: "quiet", onclick: shut }, "Done");
  box.append(panel);
  document.body.append(box);
  document.body.classList.add("still");
  let day;
  try { day = track && await sumUp(track); } catch { // no signal for the heights: keep the track and add it up next time
    put(TRACK, track);
    return panel.replaceChildren(el("h2", {}, "Your day is saved"), el("p", {}, "There's no signal to add it up. Open Chairmates again when there is."), done);
  }
  if (!day || day.down < 30) return panel.replaceChildren(el("h2", {}, "Nothing recorded"), el("p", {}, "Chairmates only records while it's open on your screen, and needs your location."), done);
  const group = myGroup(), open = el("input", { type: "checkbox", checked: kept(OPEN, false) }), note = el("input", { type: "text", maxLength: 500, placeholder: "Say something (optional)", "aria-label": "Say something about your day" }), oops = el("p", { className: "oops", role: "alert" });
  const stat = (n, word) => el("p", {}, el("b", {}, n), word);
  const line = el("p", { role: "status" }, "Saving…");
  day.open = open.checked;
  put(WAITING, [...kept(WAITING, []), day]);
  const saved = () => sendDays().then(() => !kept(WAITING, []).some(d => d.id === day.id));
  const first = saved().catch(() => false);
  open.onchange = async () => {
    put(OPEN, day.open = open.checked);
    put(WAITING, kept(WAITING, []).map(d => d.id === day.id ? { ...d, open: open.checked } : d));
    if (await first) cloud.rpc("show_route", { i: day.id, yes: open.checked }).then(check).catch(() => { open.checked = !open.checked; put(OPEN, open.checked); oops.textContent = "That didn't save. Try again."; });
  };
  const post = el("button", { type: "button", className: "wide" }, "Post to Feed");
  post.onclick = async () => {
    post.disabled = true;
    oops.textContent = "";
    try { if (!await saved()) throw 0; check(await cloud.rpc("post_day", { g: group.id, i: day.id, b: note.value })); location.href = "feed.html"; }
    catch { oops.textContent = "Couldn't post it. Check your connection and try again."; post.disabled = false; }
  };
  panel.replaceChildren(el("h2", {}, "What a day"), el("div", { className: "sums" }, stat(metres(day.down), "m down"), stat(day.runs, day.runs === 1 ? "run" : "runs"), stat(lasted(day.ended - day.began), "on the mountain")),
    ...(group.id ? [line, ...(day.route.length ? [el("label", { className: "tick" }, open, "Let mates see my route on my profile")] : []), note, post, oops] : []), done);
  line.textContent = await first ? `Your metres are on the ${group.name} leaderboard.` : "Not on the leaderboard yet. It'll go up when there's signal.";
}

addEventListener("ski-day", () => { if (skiing()) record(); else { record(); finish(); } });
addEventListener("online", () => sendDays().catch(() => {}));
if (skiing()) record();
else if (kept(TRACK) && navigator.onLine) finish(); // ended while the app was closed, or without signal
sendDays().catch(() => {});
