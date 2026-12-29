// Resort data and the resort map, used by the homepage and your group.
// Lifts, runs and snow: LiftRadar, read from the resort three times a day. Weather: Open-Meteo.
// Map lines: OpenSkiData / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who's On First, © Mapterhorn.
const HOUR = 3600e3;
const SAVED = "chairmates-resort-";
const keepLive = (name, data) => {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("chairmates-live-")) localStorage.removeItem(key); // saved by an older version
      else if (key.startsWith(SAVED) && key !== name) try { if (Date.now() - JSON.parse(localStorage.getItem(key)).at > 6 * HOUR) localStorage.removeItem(key); } catch { localStorage.removeItem(key); }
    localStorage.setItem(name, JSON.stringify({ at: Date.now(), data }));
  } catch {}
};
// Both services ask not to be read more than about once an hour, so answers are kept on this device.
async function hourly(key, get) {
  const name = `${SAVED}${key}`;
  let kept;
  try { kept = JSON.parse(localStorage.getItem(name)); } catch {}
  if (kept?.data && Date.now() - kept.at < HOUR) return kept.data;
  try { const data = await get(); keepLive(name, data); return data; }
  catch (problem) { if (kept?.data) return kept.data; throw problem; } // no signal: the last answer, which says how old it is
}
const fetched = async url => { const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return answer.json(); };

// Our server reads each resort once an hour for everyone. If it can't answer, this phone asks the sources itself.
async function fromServer(id) {
  if (typeof cloud === "undefined" || !await session()) return null;
  const good = found => found?.at && Date.now() - new Date(found.at) < HOUR;
  const now = check(await cloud.rpc("resort_live", { r: id }));
  if (good(now)) return now;
  const reading = cloud.functions.invoke("resort-live", { body: { id } });
  if (now?.at && Date.now() - new Date(now.at) < 2 * HOUR) { reading.catch(() => {}); return now; } // just out of date: show it, and refresh it for the next person
  const { data } = await reading;
  return data?.at ? data : now?.at && Date.now() - new Date(now.at) < 24 * HOUR ? now : null;
}
const weatherAt = spots => {
  const join = k => spots.map(s => s[k]).join(), high = spots.every(s => s.elevation_m) ? `&elevation=${join("elevation_m")}` : "";
  return `https://api.open-meteo.com/v1/forecast?latitude=${join("lat")}&longitude=${join("lon")}${high}&current=temperature_2m,weather_code,wind_gusts_10m&daily=snowfall_sum&forecast_days=2&timezone=auto`;
};
async function direct(place, spots) {
  const report = place.report ? await fetched(`https://liftradar.eu/json/${place.report}.json`) : null;
  const details = report?.details ? await fetched(`https://liftradar.eu/${report.details}`).catch(() => null) : null;
  const weather = await fetched(weatherAt(spots(report, details))).catch(() => null);
  return { report, details, weather };
}

// Grades are signed differently around the world: a blue is easy in Europe and medium in North America.
const LOOKS = { green: "#1d8a4e", blue: "#1766c2", red: "#cf2435", black: "#14181a", double: "#14181a", route: "#f0c400", free: "#8a5a9e", none: "#5d7079", shut: "#93a1a8" };
const SIGNS = {
  europe: { novice: ["green", "Beginner"], easy: ["blue", "Easy"], intermediate: ["red", "Intermediate"], difficult: ["black", "Difficult"], expert: ["double", "Expert"] },
  north_america: { novice: ["green", "Beginner"], easy: ["green", "Easy"], intermediate: ["blue", "Intermediate"], difficult: ["black", "Difficult"], expert: ["double", "Expert"] },
  japan: { novice: ["green", "Beginner"], easy: ["green", "Easy"], intermediate: ["red", "Intermediate"], difficult: ["black", "Difficult"], expert: ["double", "Expert"] },
};
const ORDER = ["novice", "easy", "intermediate", "difficult", "expert", "ski_route", "freeride", "ungraded"];
const signOf = (grade, signs) => ({ ski_route: ["route", "Ski route"], freeride: ["free", "Off-piste"] }[grade] || (SIGNS[signs] || SIGNS.europe)[grade] || ["none", "Ungraded"]);
// The dot, the word and the line colour for a run.
const gradeOf = run => { const [dot, word] = signOf(run.difficulty, run.signs); return [dot, word, LOOKS[dot]]; };
const SHUT = LOOKS.shut, LIFT = "#c2571a";
const isOpen = x => x.status === "open";
const isShut = x => x.status === "closed" || x.status === "preparation";
const STATUS = { open: "Open", closed: "Closed", preparation: "Being prepared" };
const statusOf = x => STATUS[x.status] || "Status unknown";
const dotOf = run => el("span", { className: `dot b-${isShut(run) ? "shut" : gradeOf(run)[0]}` });
const SNOW = { fresh: "Fresh", powder: "Powder", packed: "Packed", hard: "Hard", wet: "Wet", spring: "Spring snow", artificial: "Artificial", variable: "Variable", crust: "Crusty", windblown: "Windblown", no_snow: "No snow" };
const sky = c => c === 0 ? "Clear" : c < 3 ? "Some cloud" : c === 3 ? "Cloudy" : c < 50 ? "Fog" : c < 70 ? (c > 55 && c < 58 || c > 65 ? "Freezing rain" : "Rain") : c < 80 ? "Snow" : c < 85 ? "Showers" : c < 90 ? "Snow showers" : "Thunderstorm";
const ago = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60e3)); return m < 1 ? "now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 2880 ? "yesterday" : `${Math.floor(m / 1440)} days ago`; };
const link = (href, text) => el("a", { href, target: "_blank", rel: "noopener" }, text);

// Unpacks a map line: Google's encoded polyline, five decimals.
function unpack(text) {
  const line = [];
  let at = 0, lat = 0, lon = 0;
  const next = () => { let bits = 0, shift = 0, b; do { b = text.charCodeAt(at++) - 63; bits |= (b & 31) << shift; shift += 5; } while (b >= 32); return bits & 1 ? ~(bits >> 1) : bits >> 1; };
  while (at < text.length) line.push([(lat += next()) / 1e5, (lon += next()) / 1e5]);
  return line;
}
// Splits "102 • Médran 2" into number 102 and name "medran 2". A map name can hold several names: "Wren, Dreathan-donn".
const LIFT_WORDS = /^(ts[dfk]?\d?|tcd?\d*|tk[ed]?\d?|td\d|tph|tp|sc|sl|\d+-?(eub|sb|ksb|sk|kmb|mgd|er)|telesiege|telecabine|teleski|telecadira|telesqui|telesilla|telecabina|cinta|tapis|seggiovia|cabinovia|sciovia|funivia|sessellift|skilift|gondelbahn|luftseilbahn)\b\.?\s*/;
function nameParts({ name, ref }, lift) {
  const flat = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’`´]/g, "'").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/ł/g, "l").trim();
  const tidy = s => s.replace(/\bst\b/g, "saint").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const code = s => flat(s).replace(/[^a-z0-9.]/g, "").replace(/^0+(?=\d)/, "");
  const CODE = "(?:[a-z]{1,2} ?)?\\d+(?:\\.\\d+)? ?[a-z]?";
  const names = new Set(), numbers = new Set();
  for (const part of name.split(/\s*[,;]\s+|\s+\/\s+/)) {
    let text = flat(part), number = null;
    if (lift) text = text.replace(LIFT_WORDS, "");
    else text = text.replace(/^(piste|skiroute|route|run|abfahrt|pista)\s+(nr\.?\s*)?(?=[a-z]?\d)/, "");
    for (let again = 0; again < 2; again++) {
      const front = text.match(new RegExp(`^(${CODE})(?:\\s*[•.:–-]\\s*|\\s+)(.*[a-z]{2}.*)$`)) || text.match(/^([a-z])\s*•\s*(.+)$/), back = text.match(new RegExp(`^(.*[a-z]{2}.*?)\\s*\\((${CODE}|[a-z])\\)$`));
      if (front) [, number, text] = front;
      else if (back) [, text, number] = back;
      else break;
    }
    if (new RegExp(`^${CODE}$`).test(text) || /^(chairlift|gondola|platter|t-bar|drag lift|cable car|magic carpet|lift) \S+$/.test(text)) { number = text.split(" ").length > 1 && !/^[a-z]{1,2} ?\d/.test(text) ? text.split(" ").at(-1) : text; text = ""; }
    if (tidy(text)) names.add(tidy(text));
    if (number) numbers.add(code(number));
  }
  if (!numbers.size && ref) ref.split(/[,;/]/).map(code).filter(Boolean).forEach(n => numbers.add(n));
  return { names: [...names], numbers: [...numbers] };
}
// Pairs what the resort reports with the lines on the map: the same name, and the same number when both have one.
// When one side has only a piste number, a number used once at the resort is enough, if the grade agrees too.
// Anything that could be two different runs is left unpaired, so a run never shows another run's status.
function pair(reported, drawn, lift) {
  const pairs = new Map(), parts = new Map([...reported, ...drawn].map(x => [x, nameParts(x, lift)]));
  const share = (a, b) => a.some(x => b.includes(x)), rough = { novice: "easy", expert: "difficult", ski_route: "", freeride: "", ungraded: "" };
  const level = x => rough[x.difficulty] ?? x.difficulty ?? "";
  const byName = (r, d) => { const a = parts.get(r), b = parts.get(d); return share(a.names, b.names) && (!a.numbers.length || !b.numbers.length || share(a.numbers, b.numbers)); };
  const byNumber = (r, d) => { const a = parts.get(r), b = parts.get(d); return (!a.names.length || !b.names.length) && share(a.numbers, b.numbers) && (!level(r) || !level(d) || level(r) === level(d)); };
  for (const fits of [byName, byNumber]) {
    const taken = new Set(pairs.values()), sameNumber = (list, x) => list.filter(y => share(parts.get(y).numbers, parts.get(x).numbers)).length;
    for (const r of reported) {
      if (pairs.has(r)) continue;
      const found = drawn.filter(d => fits(r, d));
      if (found.length !== 1 || taken.has(found[0]) || reported.filter(other => fits(other, found[0])).length !== 1) continue;
      if (fits === byNumber && (sameNumber(reported, r) !== 1 || sameNumber(drawn, found[0]) !== 1)) continue;
      pairs.set(r, found[0]);
    }
  }
  return pairs;
}
const LETTERS = { n: "novice", e: "easy", i: "intermediate", d: "difficult", x: "expert", f: "freeride", r: "ski_route" };
// Puts the map and the live report together. Runs the report doesn't name keep "unknown": never open, never closed.
function combine(doc, report, details) {
  const signs = doc?.signs || "europe", trust = report && report.status !== "no_report";
  const drawn = {
    lifts: (doc?.lifts || []).map(([id, name, lines, ref]) => ({ id, name, ref, lines })),
    runs: (doc?.runs || []).map(([id, name, grade, lines, ref]) => ({ id, name, ref, lines, signs, difficulty: LETTERS[grade] || "ungraded" })),
  };
  const shapes = doc ? { lifts: {}, runs: {}, plainLifts: (doc.plainLifts || []).map(unpack), plainRuns: (doc.plainRuns || []).map(([grade, line]) => [signOf(LETTERS[grade], signs)[0], unpack(line)]) } : null;
  const sort = kind => {
    const said = (details?.[kind === "runs" ? "slopes" : "lifts"] || []).map(x => ({ id: x.id, name: x.name, ref: x.ref, status: trust && STATUS[x.status] ? x.status : null, signs,
      difficulty: x.colour === "green" ? "novice" : ORDER.includes(x.difficulty) ? x.difficulty : "ungraded" }));
    const found = doc?.own ? new Map(said.flatMap(r => { const d = drawn[kind].find(x => x.id === r.id); return d ? [[r, d]] : []; })) : pair(said, drawn[kind], kind === "lifts");
    const used = new Set(found.values()), listed = doc?.only && said.length ? said.filter(r => found.has(r)) : said;
    if (shapes) for (const r of listed) if (found.has(r)) shapes[kind][r.id] = found.get(r).lines.map(unpack);
    const rest = drawn[kind].filter(d => !used.has(d) && !(doc?.own && said.length)).map(({ lines, ...d }) => { shapes[kind][d.id] = lines.map(unpack); return { ...d, status: null, extra: said.length > 0 }; });
    return [...listed, ...rest];
  };
  return { shapes, lifts: sort("lifts"), runs: sort("runs") };
}

// Everything known about a mountain today, or null if we have nothing for it.
const loading = {};
function loadResort(mountain, country = me().country) {
  return loading[`${country}/${mountain}`] ??= loadOnce(mountain, country).catch(problem => { delete loading[`${country}/${mountain}`]; throw problem; });
}
async function loadOnce(mountain, country) {
  const place = await findPlace(mountain, country);
  if (!place) return null;
  const doc = place.map ? await fetched(`maps/resorts/${place.map}.json`).catch(() => null) : null;
  // Where to ask the weather for: the top and bottom of the lifts.
  const spots = (report, details) => {
    const here = doc ? { lat: doc.at[0], lon: doc.at[1] } : report?.location;
    if (details?.top && details?.bottom) return [details.top, details.bottom];
    return doc?.high && doc?.low && doc.high > doc.low + 100 ? [{ ...here, elevation_m: doc.high }, { ...here, elevation_m: doc.low }] : [here];
  };
  const { report, details, weather } = await hourly(place.id, async () => await fromServer(place.id).catch(() => null) || direct(place, spots))
    .catch(async problem => { if (doc) return { weather: await fetched(weatherAt(spots())).catch(() => null) }; throw problem; }); // the map and weather still work without live data
  if (!doc && !report) { if (place.map) throw new Error(`${place.map}: map didn't load`); return null; }
  return { id: place.id, mountain, report: report || null, missed: !!place.report && !report, details, weather, spots: spots(report, details), at: doc?.at || [report.location.lat, report.location.lon], live: !!report && report.status !== "no_report", ...combine(doc, report, details) };
}

// The map. Tap a run to call onRun. On a phone two fingers move the small map; full screen moves with one.
function resortMap(resort, onRun, card) {
  const { mountain, at, shapes, lifts, runs, live } = resort;
  const place = el("div", { className: "terrain", role: "region", "aria-label": `Map of ${mountain}` });
  const grow = el("button", { type: "button", className: "grow" }, "Full screen");
  const lean = el("button", { type: "button", className: "grow lean" }, "3D view");
  // Mates and the meeting flag come along to the 3D view.
  const pins = () => { const all = []; map.eachLayer(l => { const html = l.options.icon?.options.html; if (html?.matches?.(".mate, .flag")) { const { lat, lng } = l.getLatLng(), mate = html.matches(".mate"); all.push({ at: [lat, lng], html, beside: mate ? 22 - l.options.icon.options.iconAnchor[0] : 10, faded: l.options.opacity }); } }); return all; };
  lean.onclick = () => { if (map) tiltView(resort, { pins, pick: run => onRun(run) }); };
  const box = el("div", { className: "resort" }, el("div", { className: "stage" }, place, grow, ...(shapes && canTilt() ? [lean] : [])), ...(card ? [card] : []));
  const lines = new Map(), touch = matchMedia("(pointer:coarse)").matches;
  let chosen, map;
  // Open: solid colour. Closed: grey dashes. Unknown at a resort that does report: pale colour.
  const paint = run => (lines.get(run.id) || []).forEach(l => {
    const [dot, , colour] = gradeOf(run), picked = chosen === run.id;
    l.setStyle({ color: isShut(run) ? SHUT : colour, weight: (picked ? 7 : 3.5) + (dot === "double" ? 1.5 : 0), opacity: picked ? 1 : chosen ? .45 : live && !STATUS[run.status] ? .5 : 1, dashArray: isShut(run) ? "3 6" : null });
    if (picked) l.bringToFront();
  });
  const choose = (run, move) => {
    chosen = run?.id;
    runs.forEach(paint);
    if (run && move && lines.get(run.id)?.length) map.fitBounds(L.featureGroup(lines.get(run.id)).getBounds(), { padding: [50, 50], maxZoom: 15 });
  };
  // A finger covers several lines, and the map reports the top one. Pick the closest line instead; on a tie, the open run.
  const nearest = (tap, run) => {
    let gap = Infinity;
    lines.forEach((parts, id) => parts.forEach(l => { const d = l.closestLayerPoint(tap)?.distance; if (d <= gap) { gap = d; run = runs.find(r => r.id === id); } }));
    return run;
  };
  grow.onclick = () => {
    const full = box.classList.toggle("full");
    grow.textContent = full ? "Close" : "Full screen";
    document.body.classList.toggle("still", full);
    if (touch) map.dragging[full ? "enable" : "disable"]();
    map.invalidateSize();
  };
  addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("full")) grow.click(); });
  const start = () => {
    map = L.map(place, { renderer: L.canvas({ tolerance: 9 }), scrollWheelZoom: false, zoomSnap: .25, dragging: !touch });
    map.attributionControl.setPrefix(false);
    snowMap(shapes).addTo(map);
    if (!shapes) { map.setView(at, 13); return nameMap(map, resort); }
    const all = L.featureGroup().addTo(map);
    const plain = { interactive: false, weight: 2.5, opacity: .55 };
    shapes.plainLifts.forEach(p => L.polyline(p, { ...plain, color: LIFT, weight: 1.5 }).addTo(all));
    shapes.plainRuns.forEach(([dot, p]) => L.polyline(p, { ...plain, color: LOOKS[dot] }).addTo(all));
    // A white edge under every run, so the colours stand out on snow, trees and shadow.
    runs.forEach(run => (shapes.runs[run.id] || []).forEach(p => L.polyline(p, { interactive: false, color: gradeOf(run)[0] === "route" ? "#8a7a3a" : "#fff", weight: gradeOf(run)[0] === "route" ? 5 : 7, opacity: .9 }).addTo(all)));
    lifts.forEach(lift => (shapes.lifts[lift.id] || []).forEach(p => L.polyline(p, { color: isShut(lift) ? SHUT : LIFT, weight: 2, dashArray: isShut(lift) ? "2 5" : null })
      .bindTooltip(el("span", {}, `${lift.name}: ${statusOf(lift).toLowerCase()}`), { sticky: true }).addTo(all)));
    // Open runs go on top, so they stay visible where runs share a line.
    [...runs].sort((a, b) => isOpen(a) - isOpen(b)).forEach(run => lines.set(run.id, (shapes.runs[run.id] || []).map(p => L.polyline(p, {}).bindTooltip(el("span", {}, run.name), { sticky: true })
      .on("click", e => { e.target.closeTooltip(); onRun(nearest(e.layerPoint, run)); }).addTo(all))));
    // A station at each end of a lift.
    lifts.forEach(lift => (shapes.lifts[lift.id] || []).forEach(p => [p[0], p.at(-1)].forEach(end => L.circleMarker(end, { interactive: false, radius: 3, weight: 1, color: "#fff", fillColor: isShut(lift) ? SHUT : LIFT, fillOpacity: 1 }).addTo(all))));
    runs.forEach(paint);
    map.fitBounds(all.getBounds(), { padding: [8, 8] });
    nameMap(map, resort);
  };
  const drawn = runs.filter(r => shapes?.runs[r.id]), seen = new Map();
  ORDER.forEach(grade => drawn.filter(r => r.difficulty === grade).slice(0, 1).forEach(r => { const [dot, word] = gradeOf(r); seen.set(dot, word); }));
  const mark = (dot, word) => el("span", {}, el("i", { className: `dot b-${dot}` }), word);
  const missing = shapes ? runs.filter(r => !shapes.runs[r.id]).length : 0;
  const key = !shapes ? el("p", { className: "key" }, `Runs aren't drawn on the ${mountain} map yet.`) : el("p", { className: "key" }, ...[...seen].map(([dot, word]) => mark(dot, word)),
    ...(runs.some(isShut) ? [mark("shut", "Closed")] : []),
    ...(live && drawn.some(r => !STATUS[r.status]) ? [el("span", {}, "Pale: status unknown")] : []),
    ...(!live ? [el("span", {}, "No live open or closed status here yet.")] : []),
    ...(missing ? [el("span", {}, `${missing === 1 ? "1 run isn't" : `${missing} runs aren't`} drawn yet. ${missing === 1 ? "It's" : "They're"} in the lists below.`)] : []));
  // Call start once the box is on the page.
  return { box, key, start, choose, get map() { return map; } };
}
