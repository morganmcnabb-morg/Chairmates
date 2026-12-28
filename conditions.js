// Conditions at your home mountain: open lifts and runs, weather, snow, and what skiers say.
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

function conditions() {
  const { mountain } = me(), id = SOURCES[mountain];
  const side = el("span", {}, mountain || "");
  const box = el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, "Conditions"), side));
  if (!mountain) box.append(el("p", { className: "why" }, "Add your home mountain to see its lifts, snow and weather."), el("a", { className: "row", href: "setup.html?edit#mountain" }, "Choose a mountain"));
  else if (!id) box.append(el("p", { className: "why" }, `No live conditions for ${mountain} yet. They cover 76 mountains in Europe for now.`), el("a", { className: "row", href: "setup.html?edit#mountain" }, "Change mountain"));
  else {
    const wait = el("p", { className: "why" }, "Loading conditions…");
    box.append(wait);
    fill(box, wait, id, mountain).catch(() => {
      wait.textContent = "Couldn't load conditions. Check your connection and reload.";
      if (!wait.isConnected) box.append(wait);
    });
  }
  return box;
}

async function fill(box, wait, id, mountain) {
  const base = "https://liftradar.eu/json/";
  const report = await hourly(id, `${base}${id}.json`);
  const [details, shapes] = await Promise.all([
    report.details ? hourly(`${id}-lifts`, `https://liftradar.eu/${report.details}`).catch(() => null) : null,
    MAPS[mountain] ? fetch(MAPS[mountain]).then(r => r.ok ? r.json() : null).catch(() => null) : null]);
  wait.remove();
  // A drawn map covers one side of a linked area, so the lists match the map.
  const near = (list, drawn) => (list || []).filter(x => !drawn || x.id in drawn);
  const lifts = near(details?.lifts, shapes?.lifts), runs = near(details?.slopes, shapes?.runs);

  const now = el("dl", { className: "now" });
  const fact = (title, value, note) => now.append(el("div", {}, el("dt", {}, title), el("dd", {}, value, el("small", {}, note))));
  box.append(now);
  const openLifts = lifts.length ? lifts.filter(isOpen).length : report.lifts?.open, allLifts = lifts.length || report.lifts?.total;
  if (allLifts && report.status !== "no_report") fact("Lifts open", `${openLifts} of ${allLifts}`, `Checked ${ago(report.status_from || report.fetched_at)}`);
  if (runs.length) fact("Runs open", `${runs.filter(isOpen).length} of ${runs.length}`, "Including ski routes");
  else if (report.slopes?.total) fact("Runs open", `${report.slopes.open ?? "?"} of ${report.slopes.total}`, "Whole ski area");
  const { mountain_cm: up, valley_cm: down, condition_type: type } = report.snow || {};
  if (up != null) fact("Snow depth", `${up} cm`, [down != null && `${down} cm in the valley`, SNOW[type]].filter(Boolean).join(" · ") || "On the mountain");
  const risk = report.avalanche;
  if (risk?.danger_level && new Date(risk.valid_until) > new Date()) fact("Avalanche risk", `${risk.danger_level} of 5`, `${risk.danger[0].toUpperCase()}${risk.danger.slice(1)}, off-piste`);

  const top = details?.top || report.location, low = details?.bottom || top;
  const spots = low === top ? [top] : [top, low], join = k => spots.map(s => s[k]).join();
  const high = spots.every(s => s.elevation_m) ? `&elevation=${join("elevation_m")}` : "";
  const weather = hourly(`${id}-weather`, `https://api.open-meteo.com/v1/forecast?latitude=${join("lat")}&longitude=${join("lon")}${high}&current=temperature_2m,weather_code,wind_gusts_10m&daily=snowfall_sum&forecast_days=2&timezone=auto`)
    .then(w => {
      const [a, b] = [w].flat(), t = x => `${Math.round(x.current.temperature_2m)}°`.replace("-", "−");
      fact(top.elevation_m ? `At ${metres(top.elevation_m)} m` : "On the mountain", t(a), `${sky(a.current.weather_code)}${b ? ` · ${t(b)} in the valley` : ""}`);
      const [today, next] = a.daily.snowfall_sum.map(cm => Math.round(cm));
      fact("Snow forecast", `${today} cm`, `Today · ${next} cm tomorrow · gusts ${Math.round(a.current.wind_gusts_10m)} km/h`);
    }).catch(() => box.querySelector(".mountain")?.before(el("p", { className: "oops" }, "Weather didn't load.")));

  // Votes and comments
  let talk = { votes: {}, comments: [] }, signedIn = false;
  const oops = el("p", { className: "oops", role: "alert" });
  const painters = [];
  const load = async () => {
    signedIn = !!(await session());
    if (signedIn) talk = check(await cloud.rpc("run_talk", { r: id }));
    painters.forEach(paint => paint());
  };
  const send = async (name, args) => {
    oops.textContent = "";
    try {
      if (!await session()) {
        if (!me().username) { location.href = "setup.html"; return false; }
        await signIn(me());
      }
      check(await cloud.rpc(name, args));
      await load();
      return true;
    } catch (error) {
      oops.textContent = /slow down/.test(error?.message) ? "That's a lot at once. Try again in a while." : "That didn't save. Check your connection and try again.";
      return false;
    }
  };
  const votes = target => talk.votes[target] || { up: 0, down: 0, mine: 0 };
  const voter = (target, label) => {
    const button = (v, sign, word) => {
      const b = el("button", { type: "button" });
      b.onclick = async () => { b.disabled = true; await send("vote_run", { r: id, t: target, v: votes(target).mine === v ? 0 : v }); b.disabled = false; };
      painters.push(() => {
        const n = votes(target)[v > 0 ? "up" : "down"];
        b.textContent = `${sign} ${n}`;
        b.setAttribute("aria-label", `${word}, ${n} ${n === 1 ? "vote" : "votes"}`);
        b.setAttribute("aria-pressed", String(votes(target).mine === v));
      });
      return b;
    };
    return el("div", { className: "vote" }, el("p", {}, label), button(1, "↑", "Good"), button(-1, "↓", "Bad"));
  };
  const talker = (target, name) => {
    const list = el("ul", { className: "comments" });
    painters.push(() => list.replaceChildren(...talk.comments.filter(c => c.target === target).map(c => {
      const li = el("li", {}, el("span", {}, el("b", {}, c.who), ` ${c.body} `, el("small", {}, ago(c.at))));
      if (c.mine) {
        const b = el("button", { type: "button", "aria-label": "Delete your comment" }, "Delete");
        b.onclick = () => send("delete_comment", { c: c.id });
        li.append(b);
      }
      return li;
    })));
    const input = el("input", { maxLength: 200, placeholder: "Every skier here sees this", "aria-label": `Comment on ${name}`, enterkeyhint: "send" });
    const form = el("form", {}, input, el("button", {}, "Post"));
    form.onsubmit = async e => {
      e.preventDefault();
      const b = input.value.trim(), button = form.lastChild;
      if (!b || button.disabled) return;
      button.disabled = true;
      if (await send("comment_run", { r: id, t: target, b })) input.value = "";
      button.disabled = false;
    };
    return [list, form];
  };

  const pick = el("p", { className: "why" });
  const whole = el("details", { className: "talk plainly" }, el("summary", {}, el("span", {}, "Comments on the mountain"), el("span", { className: "score" })),
    el("div", { className: "inside" }, ...talker("mountain", mountain)));
  painters.push(() => { whole.querySelector(".score").textContent = talk.comments.filter(c => c.target === "mountain").length || "Add one"; });
  box.append(el("div", { className: "mountain" }, voter("mountain", "How is it today?"), whole, pick, oops));

  // The real map
  const lines = new Map(), rows = new Map();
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
  if (window.L) {
    const place = el("div", { className: "terrain", role: "region", "aria-label": `Map of ${mountain}` });
    box.append(place);
    // On a phone one finger scrolls the page and two fingers move the map.
    map = L.map(place, { renderer: L.canvas({ tolerance: 9 }), scrollWheelZoom: false, zoomSnap: .25, dragging: !matchMedia("(pointer:coarse)").matches });
    map.attributionControl.setPrefix(false);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    if (shapes) {
      const all = L.featureGroup().addTo(map);
      lifts.forEach(lift => shapes.lifts[lift.id].forEach(p => L.polyline(p, { color: isOpen(lift) ? "#4d626c" : SHUT, weight: 1.5, dashArray: isOpen(lift) ? null : "2 5" })
        .bindTooltip(el("span", {}, `${lift.name}: ${(STATUS[lift.status] || "Unknown").toLowerCase()}`), { sticky: true }).addTo(all)));
      // Open runs go on top, so a tap picks them first.
      [...runs].sort((a, b) => isOpen(a) - isOpen(b)).forEach(run => lines.set(run.id, shapes.runs[run.id].map(p => L.polyline(p, {}).bindTooltip(el("span", {}, run.name), { sticky: true })
        .on("click", () => { const row = rows.get(run.id); row.closest(".group").open = true; row.open = true; row.scrollIntoView({ block: "center" }); }).addTo(all))));
      runs.forEach(paint);
      map.fitBounds(all.getBounds(), { padding: [8, 8] });
      box.append(el("p", { className: "key" }, ...Object.values(GRADES).map(([c, word]) => el("span", {}, el("i", { className: `dot b-${c}` }), word)), el("span", {}, el("i", { className: "dot b-shut" }), "Closed")));
    } else {
      map.setView([report.location.lat, report.location.lon], 13);
      box.append(el("p", { className: "key" }, `Runs aren't drawn on the ${mountain} map yet.`));
    }
    if (!box.isConnected) setTimeout(() => map.invalidateSize());
  }

  // Lifts and runs, folded away
  const group = (title, hint, list) => { const d = fold(title, hint, list); d.classList.add("group"); return d; };
  const folds = el("div", { className: "folds" });
  const closedLast = (a, b) => isOpen(b) - isOpen(a);
  if (lifts.length) folds.append(group("Lifts", `${openLifts} open`, el("ul", { className: "plain lifts" }, ...[...lifts].sort(closedLast).map(l =>
    el("li", {}, el("span", {}, l.name), el("span", { className: isOpen(l) ? "open" : "shut" }, STATUS[l.status] || "Unknown"))))));
  Object.entries(GRADES).forEach(([grade, [colour, word]]) => {
    const these = runs.filter(r => r.difficulty === grade).sort(closedLast);
    if (!these.length) return;
    folds.append(group(`${word} runs`.replace("route runs", "routes"), `${these.filter(isOpen).length} of ${these.length} open`, el("ul", { className: "plain" }, ...these.map(run => {
      const score = el("span", { className: "score" });
      const row = el("details", { className: "talk" }, el("summary", {}, el("span", { className: `dot b-${isOpen(run) ? colour : "shut"}` }), el("span", {}, run.name), score));
      // Vote buttons and comments are built the first time a run is opened.
      row.ontoggle = () => {
        if (!row.open) { if (chosen === run.id) choose(null); return; }
        rows.forEach(other => { if (other !== row) other.open = false; });
        if (row.children.length < 2) {
          const from = painters.length;
          row.append(el("div", { className: "inside" }, voter(run.id, isOpen(run) ? "How is it?" : "Closed today"), ...talker(run.id, run.name)));
          painters.slice(from).forEach(p => p());
        }
        if (map) choose(run, true);
      };
      painters.push(() => {
        const v = votes(run.id), said = talk.comments.filter(c => c.target === run.id).length;
        score.textContent = [v.up && `↑ ${v.up}`, v.down && `↓ ${v.down}`, said && `${said} ${said === 1 ? "comment" : "comments"}`].filter(Boolean).join(" · ") || (isOpen(run) ? "" : STATUS[run.status] || "Unknown");
      });
      rows.set(run.id, row);
      return el("li", {}, row);
    }))));
  });
  box.append(folds);

  // Suggest only open, marked runs that suit your level and that skiers like. Never ski routes: those can carry avalanche risk.
  const SUITS = { beginner: ["easy"], intermediate: ["easy", "intermediate"] }, suits = SUITS[me().level] || ["easy", "intermediate", "difficult"];
  painters.push(() => {
    const best = runs.filter(r => isOpen(r) && suits.includes(r.difficulty)).map(r => ({ r, lead: votes(r.id).up - votes(r.id).down })).sort((a, b) => b.lead - a.lead)[0];
    pick.textContent = best?.lead > 0 ? `Ski this next: ${best.r.name}` : "No runs voted up yet. Open a run below to be the first.";
    pick.hidden = !runs.length;
  });
  painters.forEach(p => p());

  const credits = (report.source_details?.conditions || []).filter(s => s.attribution_required !== false).flatMap(s => [", ", link(s.url, new URL(s.url).hostname.replace("www.", ""))]);
  box.append(el("p", { className: "fine" }, "Lift and run status is updated about three times a day, so check the resort's own signs. Votes last 8 hours, comments 48. Data: ", link("https://liftradar.eu", "LiftRadar (liftradar.eu)"), ...credits, "; weather ", link("https://open-meteo.com", "Open-Meteo"), "; map © OpenStreetMap contributors."));
  await Promise.all([weather, load().catch(() => { oops.textContent = "Votes and comments didn't load."; })]);
}
