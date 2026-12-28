// The Mountain tab, for your home mountain: open lifts and runs, weather, snow, and what skiers say.
// Lifts, runs and snow: LiftRadar, read from the resort three times a day. Weather: Open-Meteo.
function conditions() {
  const { mountain } = me();
  const box = el("section", { className: "part" }, el("div", { className: "title" }, el("h1", {}, mountain || "Your mountain"), meLink()));
  const change = word => el("a", { className: "row", href: "setup.html?edit#mountain" }, word);
  if (!mountain) { box.append(el("p", { className: "why" }, "Add your home mountain to see its lifts, snow and weather."), change("Choose a mountain")); return box; }
  const wait = el("p", { className: "why" }, "Loading conditions…");
  box.append(wait);
  loadResort(mountain).then(resort => {
    if (resort) return fill(box, wait, resort);
    wait.textContent = `${mountain} isn't in our list yet, so there's no map, snow or weather for it.`;
    box.append(change("Change mountain"));
  }).catch(() => {
    wait.textContent = "Couldn't load conditions. Check your connection and reload.";
    if (!wait.isConnected) box.append(wait);
  });
  return box;
}

async function fill(box, wait, resort) {
  const { id, mountain, report, live, missed, weather, spots, lifts, runs } = resort;
  wait.remove();

  // Where next: cards to swipe, then the real map. Tapping a run in either shows it in both.
  const talk = talkAbout(id), { card, show } = runCard(resort, talk);
  const pick = run => { view.choose(run, !!run); show(run); if (!run) return next.box.append(talk.oops); next.show(run); if (!view.box.classList.contains("full")) view.box.scrollIntoView({ block: "center", behavior: "smooth" }); };
  const view = resortMap(resort, pick, card), next = runStrip(resort, talk, pick);
  card.addEventListener("done", () => pick(null));
  if (!live) box.append(el("p", { className: "why" }, missed ? "Live lift and run status didn't load. Try again later." : report ? "The resort isn't reporting its lifts and runs right now." : "No live open or closed status here yet. Check the resort's own site."));
  next.box.append(talk.oops);
  box.append(next.box, view.box, view.key);
  view.start();

  const now = el("dl", { className: "now" });
  const fact = (title, value, note) => now.append(el("div", {}, el("dt", {}, title), el("dd", {}, value, el("small", {}, note))));
  box.append(now);
  // Counted from what the resort reports, never from lines on the map that it doesn't mention.
  const told = list => list.filter(x => !x.extra), openLifts = told(lifts).filter(isOpen).length;
  if (live) {
    const allLifts = told(lifts).length || report.lifts?.total, upLifts = told(lifts).length ? openLifts : report.lifts?.open;
    if (allLifts) fact("Lifts open", `${upLifts ?? "?"} of ${allLifts}`, `Checked ${ago(report.status_from || report.fetched_at)}`);
    if (resort.details?.slopes?.length) fact("Runs open", `${told(runs).filter(isOpen).length} of ${told(runs).length}`, "Including ski routes");
    else if (report.slopes?.total) fact("Runs open", `${report.slopes.open ?? "?"} of ${report.slopes.total}`, "Whole ski area");
  }
  const { mountain_cm: up, valley_cm: down, condition_type: type } = report?.snow || {};
  if (up != null) fact("Snow depth", `${up} cm`, [down != null && `${down} cm in the valley`, SNOW[type]].filter(Boolean).join(" · ") || "On the mountain");
  const risk = report?.avalanche;
  if (risk?.danger_level && new Date(risk.valid_until) > new Date()) fact("Avalanche risk", `${risk.danger_level} of 5`, `${risk.danger[0].toUpperCase()}${risk.danger.slice(1)}, off-piste`);

  if (weather) {
    const [a, b] = [weather].flat(), t = x => `${Math.round(x.current.temperature_2m)}°`.replace("-", "−"), top = spots[0].elevation_m;
    fact(top ? `At ${metres(top)} m` : "On the mountain", t(a), `${sky(a.current.weather_code)}${b ? ` · ${t(b)} in the valley` : ""}`);
    const [today, next] = a.daily.snowfall_sum.map(cm => Math.round(cm));
    fact("Snow forecast", `${today} cm`, `Today · ${next} cm tomorrow · gusts ${Math.round(a.current.wind_gusts_10m)} km/h`);
  } else box.append(el("p", { className: "oops" }, "Weather didn't load."));

  const whole = el("details", { className: "talk plainly" }, el("summary", {}, el("span", {}, "Comments on the mountain"), el("span", { className: "score" })),
    el("div", { className: "inside" }, ...talk.talker("mountain", mountain)));
  talk.onChange(() => { whole.querySelector(".score").textContent = talk.comments("mountain").length || "Add one"; });
  box.append(el("div", { className: "mountain" }, talk.voter("mountain", "How is it today?"), whole));

  // Everything else, including closed lifts and runs, behind one row.
  const all = el("div", { className: "inside" });
  const closedLast = (a, b) => isOpen(b) - isOpen(a), state = x => el("span", { className: isOpen(x) ? "open" : isShut(x) ? "shut" : "unsure" }, statusOf(x));
  const list = (title, items) => items.length && all.append(el("h3", {}, title), el("ul", { className: "plain lifts" }, ...items));
  list("Lifts", [...(told(lifts).length ? told(lifts) : lifts)].sort(closedLast).map(l => el("li", {}, el("span", {}, l.name), state(l))));
  const runRows = these => [...these].sort(closedLast).map(run => {
    const b = el("button", { type: "button" }, dotOf(run), el("span", {}, run.name), state(run));
    b.onclick = () => pick(run);
    return el("li", {}, b);
  });
  ORDER.forEach(grade => { const these = told(runs).filter(r => r.difficulty === grade); list({ ski_route: "Ski routes", freeride: "Off-piste" }[grade] || (these[0] && `${gradeOf(these[0])[1]} runs`), runRows(these)); });
  list("Also on the map", runRows(runs.filter(r => r.extra)));
  if (all.children.length) box.append(el("div", { className: "folds" }, fold("All lifts and runs", "", all)));

  talk.redraw();

  const credits = (report?.source_details?.conditions || []).filter(s => s.attribution_required !== false).flatMap(s => [", ", link(s.url, new URL(s.url).hostname.replace("www.", ""))]);
  if (live) box.append(el("p", { className: "fine" }, "Status updates about three times a day. Check the resort's own signs."));
  box.append(el("p", { className: "fine" }, "Data: ", ...(report ? [link("https://liftradar.eu", "LiftRadar (liftradar.eu)"), ...credits, "; "] : []), "weather ", link("https://open-meteo.com", "Open-Meteo"),
    "; map ", link("https://openskidata.org", "OpenSkiData"), " / ", link("https://openskimap.org", "OpenSkiMap.org"), ", ", link("https://www.openstreetmap.org/copyright", "© OpenStreetMap contributors (ODbL)"), ", ", link("https://skimap.org", "Skimap.org"), ", ", link("https://whosonfirst.org/docs/licenses/", "Who's On First"), ", ", link("https://mapterhorn.com/attribution", "© Mapterhorn"), "."));
  await talk.load().then(next.draw).catch(() => { talk.oops.textContent = "Votes and comments didn't load."; });
}
