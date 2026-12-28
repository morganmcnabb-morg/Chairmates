// Conditions at your home mountain, on the homepage: open lifts and runs, weather, snow, and what skiers say.
// Lifts, runs and snow: LiftRadar, read from the resort three times a day. Weather: Open-Meteo.
function conditions() {
  const { mountain } = me(), id = SOURCES[mountain];
  const side = el("span", {}, mountain || "");
  const box = el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, "Conditions"), side));
  if (!mountain) box.append(el("p", { className: "why" }, "Add your home mountain to see its lifts, snow and weather."), el("a", { className: "row", href: "setup.html?edit#mountain" }, "Choose a mountain"));
  else if (!id) box.append(el("p", { className: "why" }, `No live conditions for ${mountain} yet. They cover 76 mountains in Europe for now.`), el("a", { className: "row", href: "setup.html?edit#mountain" }, "Change mountain"));
  else {
    const wait = el("p", { className: "why" }, "Loading conditions…");
    box.append(wait);
    fill(box, wait, mountain).catch(() => {
      wait.textContent = "Couldn't load conditions. Check your connection and reload.";
      if (!wait.isConnected) box.append(wait);
    });
  }
  return box;
}

async function fill(box, wait, mountain) {
  const resort = await loadResort(mountain), { id, report, details, lifts, runs } = resort;
  wait.remove();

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

  const talk = talkAbout(id);
  const pick = el("p", { className: "why" });
  const whole = el("details", { className: "talk plainly" }, el("summary", {}, el("span", {}, "Comments on the mountain"), el("span", { className: "score" })),
    el("div", { className: "inside" }, ...talk.talker("mountain", mountain)));
  talk.onChange(() => { whole.querySelector(".score").textContent = talk.comments("mountain").length || "Add one"; });
  box.append(el("div", { className: "mountain" }, talk.voter("mountain", "How is it today?"), whole, pick, talk.oops));

  // The real map
  const rows = new Map();
  let chosen;
  const view = resortMap(resort, run => { const row = rows.get(run.id); row.closest(".group").open = true; row.open = true; if (view.box.classList.contains("full")) view.box.querySelector(".grow").click(); row.scrollIntoView({ block: "center" }); });
  const choose = (run, move) => { chosen = run?.id; view.choose(run, move); };
  box.append(view.box, view.key);
  view.start();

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
          row.append(talk.build(() => el("div", { className: "inside" }, talk.voter(run.id, isOpen(run) ? "How is it?" : "Closed today"), ...talk.talker(run.id, run.name))));
        }
        choose(run, true);
      };
      talk.onChange(() => {
        const v = talk.votes(run.id), said = talk.comments(run.id).length;
        score.textContent = [v.up && `↑ ${v.up}`, v.down && `↓ ${v.down}`, said && `${said} ${said === 1 ? "comment" : "comments"}`].filter(Boolean).join(" · ") || (isOpen(run) ? "" : STATUS[run.status] || "Unknown");
      });
      rows.set(run.id, row);
      return el("li", {}, row);
    }))));
  });
  box.append(folds);

  // Suggest only open, marked runs that suit your level and that skiers like. Never ski routes: those can carry avalanche risk.
  const SUITS = { beginner: ["easy"], intermediate: ["easy", "intermediate"] }, suits = SUITS[me().level] || ["easy", "intermediate", "difficult"];
  talk.onChange(() => {
    const best = runs.filter(r => isOpen(r) && suits.includes(r.difficulty)).map(r => ({ r, lead: talk.votes(r.id).up - talk.votes(r.id).down })).sort((a, b) => b.lead - a.lead)[0];
    pick.textContent = best?.lead > 0 ? `Ski this next: ${best.r.name}` : "No runs voted up yet. Open a run below to be the first.";
    pick.hidden = !runs.length;
  });
  talk.redraw();

  const credits = (report.source_details?.conditions || []).filter(s => s.attribution_required !== false).flatMap(s => [", ", link(s.url, new URL(s.url).hostname.replace("www.", ""))]);
  box.append(el("p", { className: "fine" }, "Lift and run status is updated about three times a day, so check the resort's own signs. Votes last 8 hours, comments 48. Data: ", link("https://liftradar.eu", "LiftRadar (liftradar.eu)"), ...credits, "; weather ", link("https://open-meteo.com", "Open-Meteo"), "; map © OpenStreetMap contributors."));
  await Promise.all([weather, talk.load().catch(() => { talk.oops.textContent = "Votes and comments didn't load."; })]);
}
