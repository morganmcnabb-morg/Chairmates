// One meeting point per group: a lift, a run, a restaurant or a spot on the map, and a time. Only the group sees it. It goes 30 minutes after the time.
const MEET = "chairmates-meet";
// Restaurants near the lifts, from OpenStreetMap. Asked for once a week, when you first set a meeting point.
async function foodNear(resort) {
  const KEY = "chairmates-food";
  try { const k = JSON.parse(localStorage.getItem(KEY)); if (k?.id === resort.id && Date.now() - k.at < 7 * 24 * HOUR) return k.list; } catch {}
  const lines = [...Object.values(resort.shapes?.lifts || {}), ...Object.values(resort.shapes?.runs || {})].flat();
  if (!lines.length) return [];
  const all = lines.flat(), edge = (i, f) => f(...all.map(p => p[i])).toFixed(3);
  if (edge(0, Math.max) - edge(0, Math.min) > .6 || edge(1, Math.max) - edge(1, Math.min) > .9) return []; // a whole region is too much to ask for
  const area = [edge(0, Math.min), edge(1, Math.min), edge(0, Math.max), edge(1, Math.max)].join();
  const ask = `[out:json][timeout:15];(nwr["name"]["amenity"~"^(restaurant|cafe|bar|pub|fast_food)$"](${area});nwr["name"]["tourism"="alpine_hut"](${area}););out center tags 600;`;
  const { elements } = await fetched(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(ask)}`);
  const list = elements.map(e => ({ name: String(e.tags.name).slice(0, 60), at: [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon] })).filter(p => p.at[0] && lines.some(l => along(l, ...p.at).off < 600));
  try { localStorage.setItem(KEY, JSON.stringify({ id: resort.id, at: Date.now(), list })); } catch {}
  return list;
}

// Says so when a mate sets or changes the plan while the app is open. On the iPhone app this becomes a real notification.
function meetAlert(m, see) {
  document.querySelector(".meet-alert")?.remove();
  const words = `Meet ${new Date(m.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, ${m.place}`;
  const note = el("div", { className: "meet-alert", role: "alert" }, el("div", {}, el("b", {}, words), el("span", {}, `${m.who} just told the group`)), el("button", { type: "button", onclick: () => { note.remove(); see(); } }, "See it"));
  document.body.append(note);
  navigator.vibrate?.([200, 100, 200]);
}

function meetUp(group) {
  const kept = () => { try { const k = JSON.parse(localStorage.getItem(MEET)); return k?.g === group.id ? k.meet : null; } catch { return null; } };
  const keep = m => { try { m ? localStorage.setItem(MEET, JSON.stringify({ g: group.id, meet: m })) : localStorage.removeItem(MEET); } catch {} };
  let meet = kept(), resort, map, pin, chosen, places = [], fed, picking = false;
  const big = el("b"), line = el("p"), row = el("button", { type: "button", className: "chat-row meet-row" });
  row.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#bd3b2b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21.500V3M6 4h12.500l-3 4 3 4H6"/></svg>';
  row.append(el("div", {}, big, line));

  const where = el("input", { type: "text", maxLength: 60, placeholder: "Lift, run or restaurant", autocomplete: "off", spellcheck: false, "aria-label": "Where to meet" });
  const found = el("ul", { className: "plain found" }), when = el("input", { type: "time", required: true, "aria-label": "When to meet" });
  const end = word => { const b = el("button", { type: "button" }, word); b.onclick = () => setEnd(word); return b; };
  const ends = el("div", { className: "ends", role: "group", "aria-label": "Which end" }, end("Bottom"), end("Top"));
  let which = "Bottom";
  const setEnd = word => { which = word; [...ends.children].forEach(b => b.setAttribute("aria-pressed", String(b.textContent === word))); };
  const onMap = el("button", { type: "button", className: "pick", hidden: true }, "Or tap a spot on the map");
  const tell = el("button", { type: "submit", className: "wide" }, "Tell the group"), drop = el("button", { type: "button", className: "quiet" }, "Remove meeting point"), oops = el("p", { className: "oops", role: "alert" });
  const form = el("form", { className: "meet-form", hidden: true, noValidate: true }, where, found, onMap, ends, when, tell, drop, oops);

  const clock = t => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const left = t => { const m = Math.round((new Date(t) - Date.now()) / 60e3); return m < 1 ? "now" : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
  const draw = () => {
    if (meet && Date.now() - new Date(meet.at) > 30 * 60e3) { meet = null; keep(null); }
    row.classList.toggle("set", !!meet);
    if (!meet) { big.textContent = "Meeting point"; line.textContent = "Pick a place and a time"; }
    else {
      const other = new Date(meet.at).toDateString() !== new Date().toDateString();
      big.textContent = `${clock(meet.at)} · ${meet.place}`;
      line.textContent = [other && "Tomorrow", left(meet.at), meet.mountain !== me().mountain && meet.mountain !== "-" && meet.mountain, meet.mine ? "set by you" : `set by ${meet.who}`].filter(Boolean).join(" · ");
    }
    drop.hidden = !meet;
    pin?.remove();
    pin = null;
    if (map && meet?.lat != null && meet.mountain === me().mountain) {
      const flag = el("div", { className: "flag" }); // just the spot: the time is in the row above
      flag.innerHTML = '<svg viewBox="0 0 36 44" aria-hidden="true"><path d="M8 5v37" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M9 6h22l-6 7.500 6 7.500H9z" fill="#bd3b2b" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M8 5v37" stroke="#14262e" stroke-width="3" stroke-linecap="round"/></svg>';
      pin = L.marker([meet.lat, meet.lon], { icon: L.divIcon({ html: flag, className: "", iconSize: [36, 44], iconAnchor: [8, 42] }), title: `Meeting point: ${meet.place}`, zIndexOffset: 500, keyboard: false }).addTo(map);
    }
  };
  const look = async () => {
    const before = meet;
    meet = check(await cloud.rpc("group_meet", { g: group.id }));
    keep(meet);
    draw();
    if (meet && !meet.mine && (meet.at !== before?.at || meet.place !== before?.place)) meetAlert(meet, () => {
      if (map && pin) { map.setView(pin.getLatLng(), Math.max(map.getZoom(), 14)); row.scrollIntoView({ block: "start", behavior: "smooth" }); }
      else if (!row.isConnected) location.href = "index.html";
    });
  };

  const flat = s => s.normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const showEnds = () => { ends.hidden = !["lifts", "runs"].includes(chosen?.kind); };
  const choose = place => { chosen = place; where.value = place.name; found.replaceChildren(); showEnds(); };
  // The best match is selected while you type. Leaving the box, or Enter, fills in its full name.
  let own = ""; // what you typed, if you asked to keep it as it is
  const settle = () => { if (chosen && chosen.kind !== "spot") choose(chosen); else found.replaceChildren(); };
  const option = (on, click, ...kids) => {
    const b = el("button", { type: "button" }, ...kids);
    b.setAttribute("aria-pressed", String(on));
    b.onmousedown = e => e.preventDefault(); // keep the box focused until the tap lands
    b.onclick = click;
    return el("li", {}, b);
  };
  where.oninput = () => {
    if (chosen?.kind === "spot") return; // a spot on the map can be renamed
    const typed = flat(where.value);
    if (typed !== own) own = "";
    // Whole name first, then names that start with it, then any word that does, then anywhere in the name.
    const score = p => { const n = ` ${flat(p.name)}`; return n === ` ${typed}` ? 3 : n.startsWith(` ${typed}`) ? 2 : n.includes(` ${typed}`) ? 1 : n.includes(typed) ? 0 : -1; };
    const hits = typed ? places.map(p => ({ p, s: score(p) })).filter(h => h.s >= 0).sort((a, b) => b.s - a.s).slice(0, 5) : [];
    chosen = !own && typed.length > 1 && hits[0]?.s > 0 ? hits[0].p : null;
    found.replaceChildren(...hits.map(({ p }) => option(p === chosen, () => { choose(p); where.blur(); }, p.kind === "runs" ? dotOf(p.x) : el("span", { className: `dot b-${p.kind === "food" ? "food" : "lift"}` }), p.name, el("small", {}, { runs: "Run", lifts: "Lift", food: "Food & drink" }[p.kind]))),
      ...(chosen && flat(chosen.name) !== typed ? [option(false, () => { own = typed; chosen = null; found.replaceChildren(); showEnds(); }, `Just “${where.value.trim()}”`, el("small", {}, "Not on the map"))] : []));
    showEnds();
  };
  where.onblur = settle;
  where.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); where.blur(); } };
  // Tap the map to meet right there. It's named after whatever is closest.
  const stopPicking = () => { picking = false; map?.getContainer().classList.remove("aim"); onMap.textContent = "Or tap a spot on the map"; };
  const pickSpot = e => {
    const { lat, lng } = e.latlng, far = (a, b) => along([a, a], b[0], b[1]).off, here = [lat, lng];
    const near = places.map(p => ({ p, off: p.kind === "food" ? far(p.at, here) : Math.min(...(resort.shapes?.[p.kind][p.x.id] || []).map(l => along(l, lat, lng).off), Infinity) })).filter(n => n.off < (n.p.kind === "food" ? 60 : 150)).sort((a, b) => (b.p.kind === "food") - (a.p.kind === "food") || a.off - b.off)[0];
    choose({ kind: "spot", at: here, name: near ? near.p.kind === "food" ? near.p.name : `By ${near.p.name}`.slice(0, 60) : "Spot on the map" });
    form.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(stopPicking); // after the run underneath has had its turn at the tap
  };
  onMap.onclick = () => {
    if (picking) { map.off("click", pickSpot); return stopPicking(); }
    picking = true;
    onMap.textContent = "Tap the map now, or here to cancel";
    map.getContainer().classList.add("aim");
    map.once("click", pickSpot);
    map.getContainer().scrollIntoView({ block: "center", behavior: "smooth" });
  };
  // Lifts and runs, then restaurants. Works before the map is up, because the plan is often made before the day starts.
  const again = () => { if (document.activeElement === where && where.value) where.oninput(); };
  const know = r => {
    resort = r;
    const seen = new Set();
    places = [...["lifts", "runs"].flatMap(kind => r[kind].map(x => ({ kind, x, name: x.name.slice(0, 60) }))).filter(p => !seen.has(p.kind + p.x.id) && seen.add(p.kind + p.x.id)), ...places.filter(p => p.kind === "food")];
    again();
  };
  const fill = async () => {
    if (fed) return;
    fed = true;
    try {
      if (!resort) { const r = await loadResort(me().mountain); if (!r) return; if (!resort) know(r); }
      const list = await foodNear(resort);
      places.push(...list.map(f => ({ kind: "food", ...f })));
      again();
    } catch { fed = false; }
  };
  const open = place => {
    form.hidden = false;
    onMap.hidden = !map;
    fill();
    oops.textContent = "";
    setEnd("Bottom");
    if (place) choose(place);
    else { chosen = null; own = ""; where.value = ""; found.replaceChildren(); ends.hidden = true; }
    const soon = new Date(Math.ceil((Date.now() + 20 * 60e3) / 900e3) * 900e3);
    when.value = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
    form.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  row.setAttribute("aria-expanded", "false");
  const shut = () => { form.hidden = true; row.setAttribute("aria-expanded", "false"); };
  row.onclick = () => { if (!form.hidden) return shut(); open(); row.setAttribute("aria-expanded", "true"); };

  // Map lines don't say which end is higher, so ask for the heights. Without an answer there's no pin, rather than a wrong one.
  const spot = async () => {
    if (chosen.at) return chosen.at;
    const tips = (resort?.shapes?.[chosen.kind]?.[chosen.x.id] || []).flatMap(l => [l[0], l.at(-1)]).slice(0, 100);
    if (!tips.length) return null;
    try {
      const { elevation: high } = await fetched(`https://api.open-meteo.com/v1/elevation?latitude=${tips.map(p => p[0])}&longitude=${tips.map(p => p[1])}`);
      const low = Math.min(...high), top = Math.max(...high);
      return top - low < 15 ? null : tips[high.indexOf(which === "Top" ? top : low)];
    } catch { return null; }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    settle();
    const name = where.value.trim(), [h, m] = when.value.split(":").map(Number);
    if (!name) { oops.textContent = "Choose where to meet."; return where.focus(); }
    if (!when.value) { oops.textContent = "Choose a time."; return when.focus(); }
    const t = new Date();
    t.setHours(h, m, 0, 0);
    if (t < Date.now() - 4 * 60e3) t.setDate(t.getDate() + 1); // already past today, so tomorrow
    tell.disabled = true;
    oops.textContent = "";
    try {
      const p = chosen ? await spot() : null;
      check(await cloud.rpc("set_meet", { g: group.id, place: ["lifts", "runs"].includes(chosen?.kind) ? `${name}, ${which.toLowerCase()}` : name, mountain: me().mountain || "-", t: t.toISOString(), lat: p?.[0] ?? null, lon: p?.[1] ?? null }));
      shut();
      await look();
      if (pin) map.setView(pin.getLatLng(), Math.max(map.getZoom(), 14));
    } catch (problem) { oops.textContent = /slow down/.test(problem?.message) ? "Someone just changed it. Try again." : explain(problem); }
    tell.disabled = false;
  };
  drop.onclick = async () => {
    drop.disabled = true;
    try { check(await cloud.rpc("clear_meet", { g: group.id })); shut(); await look(); } catch (problem) { oops.textContent = explain(problem); }
    drop.disabled = false;
  };
  // Once the resort map is up: its lifts and runs can be picked, and the point shows as a flag.
  const ready = (r, m) => {
    map = m;
    know(r);
    onMap.hidden = false;
    draw();
  };
  const here = run => { const b = el("button", { type: "button", className: "wide" }, "Meet here"); b.onclick = () => { document.querySelector(".resort.full .grow")?.click(); open({ kind: "runs", x: run, name: run.name.slice(0, 60) }); row.setAttribute("aria-expanded", "true"); }; return b; };
  setInterval(draw, 30e3);
  draw();
  return { row, form, look, ready, here, picking: () => picking, point: () => pin?.getLatLng() };
}
