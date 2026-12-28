// One meeting point per group: a lift, a run or any place, and a time. Only the group sees it. It goes 30 minutes after the time.
const MEET = "chairmates-meet";
function meetUp(group) {
  const kept = () => { try { const k = JSON.parse(localStorage.getItem(MEET)); return k?.g === group.id ? k.meet : null; } catch { return null; } };
  const keep = m => { try { m ? localStorage.setItem(MEET, JSON.stringify({ g: group.id, meet: m })) : localStorage.removeItem(MEET); } catch {} };
  let meet = kept(), resort, map, pin, chosen, places = [];
  const big = el("b"), line = el("p"), row = el("button", { type: "button", className: "chat-row meet-row" });
  row.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#bd3b2b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21.500V3M6 4h12.500l-3 4 3 4H6"/></svg>';
  row.append(el("div", {}, big, line));

  const where = el("input", { type: "text", maxLength: 60, placeholder: "Lift, run or any place", autocomplete: "off", spellcheck: false, "aria-label": "Where to meet" });
  const found = el("ul", { className: "plain found" }), when = el("input", { type: "time", required: true, "aria-label": "When to meet" });
  const end = word => { const b = el("button", { type: "button" }, word); b.onclick = () => setEnd(word); return b; };
  const ends = el("div", { className: "ends", role: "group", "aria-label": "Which end" }, end("Bottom"), end("Top"));
  let which = "Bottom";
  const setEnd = word => { which = word; [...ends.children].forEach(b => b.setAttribute("aria-pressed", String(b.textContent === word))); };
  const tell = el("button", { type: "submit", className: "wide" }, "Tell the group"), drop = el("button", { type: "button", className: "quiet" }, "Remove meeting point"), oops = el("p", { className: "oops", role: "alert" });
  const form = el("form", { className: "meet-form", hidden: true, noValidate: true }, where, found, ends, when, tell, drop, oops);

  const clock = t => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const left = t => { const m = Math.round((new Date(t) - Date.now()) / 60e3); return m < 1 ? "now" : m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
  const draw = () => {
    if (meet && Date.now() - new Date(meet.at) > 30 * 60e3) { meet = null; keep(null); }
    row.classList.toggle("set", !!meet);
    if (!meet) { big.textContent = "Meeting point"; line.textContent = "Pick a lift or run"; }
    else {
      const other = new Date(meet.at).toDateString() !== new Date().toDateString();
      big.textContent = `${clock(meet.at)} · ${meet.place}`;
      line.textContent = [other && "Tomorrow", left(meet.at), meet.mountain !== me().mountain && meet.mountain !== "-" && meet.mountain, meet.mine ? "set by you" : `set by ${meet.who}`].filter(Boolean).join(" · ");
    }
    drop.hidden = !meet;
    pin?.remove();
    pin = null;
    if (map && meet?.lat != null && meet.mountain === me().mountain) {
      const flag = el("div", { className: "flag" }, el("b", {}, clock(meet.at)));
      pin = L.marker([meet.lat, meet.lon], { icon: L.divIcon({ html: flag, className: "", iconSize: [84, 40], iconAnchor: [42, 40] }), title: `Meeting point: ${meet.place}`, zIndexOffset: 500, keyboard: false }).addTo(map);
    }
  };
  const look = async () => { meet = check(await cloud.rpc("group_meet", { g: group.id })); keep(meet); draw(); };

  const flat = s => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const choose = place => { chosen = place; where.value = place.name; found.replaceChildren(); ends.hidden = false; };
  where.oninput = () => {
    chosen = null;
    ends.hidden = true;
    const typed = flat(where.value.trim());
    const hits = typed ? places.filter(p => flat(p.name).includes(typed)).sort((a, b) => flat(b.name).startsWith(typed) - flat(a.name).startsWith(typed)).slice(0, 5) : [];
    found.replaceChildren(...hits.map(p => { const b = el("button", { type: "button" }, p.kind === "runs" ? dotOf(p.x) : el("span", { className: "dot b-lift" }), p.name, el("small", {}, p.kind === "runs" ? "Run" : "Lift")); b.onclick = () => choose(p); return el("li", {}, b); }));
  };
  const open = place => {
    form.hidden = false;
    oops.textContent = "";
    setEnd("Bottom");
    if (place) choose(place);
    else { chosen = null; where.value = ""; found.replaceChildren(); ends.hidden = true; }
    const soon = new Date(Math.ceil((Date.now() + 20 * 60e3) / 900e3) * 900e3);
    when.value = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
    form.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  row.setAttribute("aria-expanded", "false");
  const shut = () => { form.hidden = true; row.setAttribute("aria-expanded", "false"); };
  row.onclick = () => { if (!form.hidden) return shut(); open(); row.setAttribute("aria-expanded", "true"); };

  // Map lines don't say which end is higher, so ask for the heights. Without an answer there's no pin, rather than a wrong one.
  const spot = async () => {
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
      check(await cloud.rpc("set_meet", { g: group.id, place: chosen ? `${name}, ${which.toLowerCase()}` : name, mountain: me().mountain || "-", t: t.toISOString(), lat: p?.[0] ?? null, lon: p?.[1] ?? null }));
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
    resort = r; map = m;
    const seen = new Set();
    places = ["lifts", "runs"].flatMap(kind => r[kind].map(x => ({ kind, x, name: x.name.slice(0, 60) }))).filter(p => !seen.has(p.kind + p.x.id) && seen.add(p.kind + p.x.id));
    draw();
  };
  const here = run => { const b = el("button", { type: "button", className: "wide" }, "Meet here"); b.onclick = () => { document.querySelector(".resort.full .grow")?.click(); open({ kind: "runs", x: run, name: run.name.slice(0, 60) }); row.setAttribute("aria-expanded", "true"); }; return b; };
  setInterval(draw, 30e3);
  draw();
  return { row, form, look, ready, here };
}
