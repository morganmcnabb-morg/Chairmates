// Resort data and the resort map, used by the homepage and your group.
// Lifts, runs and snow: LiftRadar, read from the resort three times a day. Weather: Open-Meteo.
const HOUR = 3600e3;
// Both services ask not to be read more than about once an hour, so answers are kept on this device.
async function hourly(key, url) {
  const name = `chairmates-live-${key}`;
  let kept;
  try { kept = JSON.parse(localStorage.getItem(name)); } catch {}
  if (kept && Date.now() - kept.at < HOUR) return kept.data;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${key}: ${answer.status}`);
  const data = await answer.json();
  try { localStorage.setItem(name, JSON.stringify({ at: Date.now(), data })); } catch {}
  return data;
}

const GRADES = { easy: ["blue", "Easy", "#1766c2"], intermediate: ["red", "Intermediate", "#cf2435"], difficult: ["black", "Difficult", "#14181a"], ski_route: ["route", "Ski route", "#b86a00"] };
const SHUT = "#93a1a8";
const gradeOf = run => GRADES[run.difficulty] || ["shut", "Ungraded", SHUT];
const isOpen = x => x.status === "open";
const STATUS = { open: "Open", closed: "Closed", preparation: "Being prepared" };
const SNOW = { fresh: "Fresh", powder: "Powder", packed: "Packed", hard: "Hard", wet: "Wet", spring: "Spring snow", artificial: "Artificial", variable: "Variable", crust: "Crusty", windblown: "Windblown", no_snow: "No snow" };
const sky = c => c === 0 ? "Clear" : c < 3 ? "Some cloud" : c === 3 ? "Cloudy" : c < 50 ? "Fog" : c < 70 ? (c > 55 && c < 58 || c > 65 ? "Freezing rain" : "Rain") : c < 80 ? "Snow" : c < 85 ? "Showers" : c < 90 ? "Snow showers" : "Thunderstorm";
const ago = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60e3)); return m < 1 ? "now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : "yesterday"; };
const link = (href, text) => el("a", { href, target: "_blank", rel: "noopener" }, text);

// Everything known about a mountain today, or null if there is no live source for it.
async function loadResort(mountain) {
  const id = SOURCES[mountain];
  if (!id) return null;
  const report = await hourly(id, `https://liftradar.eu/json/${id}.json`);
  const [details, shapes] = await Promise.all([
    report.details ? hourly(`${id}-lifts`, `https://liftradar.eu/${report.details}`).catch(() => null) : null,
    MAPS[mountain] ? fetch(MAPS[mountain]).then(r => r.ok ? r.json() : null).catch(() => null) : null]);
  // St. Anton's report covers the whole linked area, so its lists match the map. A "whole" map keeps every lift and run, drawn or not.
  const near = (list, drawn) => (list || []).filter(x => !drawn || shapes.whole || x.id in drawn);
  return { id, mountain, report, details, shapes, lifts: near(details?.lifts, shapes?.lifts), runs: near(details?.slopes, shapes?.runs) };
}

// The map. Tap a run to call onRun. On a phone two fingers move the small map; full screen moves with one.
function resortMap({ mountain, report, shapes, lifts, runs }, onRun, card) {
  const place = el("div", { className: "terrain", role: "region", "aria-label": `Map of ${mountain}` });
  const grow = el("button", { type: "button", className: "grow" }, "Full screen");
  const box = el("div", { className: "resort" }, el("div", { className: "stage" }, place, grow), ...(card ? [card] : []));
  const lines = new Map(), touch = matchMedia("(pointer:coarse)").matches;
  let chosen, map;
  const paint = run => (lines.get(run.id) || []).forEach(l => {
    l.setStyle({ color: isOpen(run) ? gradeOf(run)[2] : SHUT, weight: chosen === run.id ? 7 : 3, opacity: chosen && chosen !== run.id ? .45 : 1, dashArray: isOpen(run) ? null : "3 6" });
    if (chosen === run.id) l.bringToFront();
  });
  const choose = (run, move) => {
    chosen = run?.id;
    runs.forEach(paint);
    if (run && move && lines.get(run.id)?.length) map.fitBounds(L.featureGroup(lines.get(run.id)).getBounds(), { padding: [50, 50], maxZoom: 15 });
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
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    if (!shapes) return map.setView([report.location.lat, report.location.lon], 13);
    const all = L.featureGroup().addTo(map);
    lifts.forEach(lift => (shapes.lifts[lift.id] || []).forEach(p => L.polyline(p, { color: isOpen(lift) ? "#4d626c" : SHUT, weight: 1.5, dashArray: isOpen(lift) ? null : "2 5" })
      .bindTooltip(el("span", {}, `${lift.name}: ${(STATUS[lift.status] || "Unknown").toLowerCase()}`), { sticky: true }).addTo(all)));
    // Open runs go on top, so a tap picks them first.
    [...runs].sort((a, b) => isOpen(a) - isOpen(b)).forEach(run => lines.set(run.id, (shapes.runs[run.id] || []).map(p => L.polyline(p, {}).bindTooltip(el("span", {}, run.name), { sticky: true })
      .on("click", () => onRun(run)).addTo(all))));
    runs.forEach(paint);
    map.fitBounds(all.getBounds(), { padding: [8, 8] });
  };
  const key = shapes ? el("p", { className: "key" }, ...Object.values(GRADES).map(([c, word]) => el("span", {}, el("i", { className: `dot b-${c}` }), word)), el("span", {}, el("i", { className: "dot b-shut" }), "Closed"),
    ...(runs.some(r => !shapes.runs[r.id]) ? [el("span", {}, "A few runs aren't drawn yet. They're all in the lists below.")] : []))
    : el("p", { className: "key" }, `Runs aren't drawn on the ${mountain} map yet.`);
  // Call start once the box is on the page.
  return { box, key, start, choose, get map() { return map; } };
}
