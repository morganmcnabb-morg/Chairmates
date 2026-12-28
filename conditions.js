// Conditions at your home mountain, on the homepage: open lifts and runs, weather, snow, and what skiers say.
// Lifts, runs and snow: LiftRadar, read from the resort three times a day. Weather: Open-Meteo.
function conditions() {
  const { mountain } = me();
  const box = el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, "Conditions"), el("span", {}, mountain || "")));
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

  const now = el("dl", { className: "now" });
  const fact = (title, value, note) => now.append(el("div", {}, el("dt", {}, title), el("dd", {}, value, el("small", {}, note))));
  if (!live) box.append(el("p", { className: "why" }, missed ? "Live lift and run status didn't load. Try again later." : report ? "The resort isn't reporting its lifts and runs right now." : "No live open or closed status here yet. Check the resort's own site."));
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

  const talk = talkAbout(id);
  const pick = el("p", { className: "why" });
  const whole = el("details", { className: "talk plainly" }, el("summary", {}, el("span", {}, "Comments on the mountain"), el("span", { className: "score" })),
    el("div", { className: "inside" }, ...talk.talker("mountain", mountain)));
  talk.onChange(() => { whole.querySelector(".score").textContent = talk.comments("mountain").length || "Add one"; });
  box.append(el("div", { className: "mountain" }, talk.voter("mountain", "How is it today?"), whole, pick, talk.oops));

  // The real map
  const rows = new Map();
  let chosen;
  const view = resortMap(resort, run => { const row = rows.get(run.id); if (!row) return; row.closest(".group").open = true; row.open = true; if (view.box.classList.contains("full")) view.box.querySelector(".grow").click(); row.scrollIntoView({ block: "center" }); });
  const choose = (run, move) => { chosen = run?.id; view.choose(run, move); };
  box.append(view.box, view.key);
  view.start();

  // Lifts and runs, folded away
  const group = (title, hint, list) => { const d = fold(title, hint, list); d.classList.add("group"); return d; };
  const folds = el("div", { className: "folds" });
  const closedLast = (a, b) => isOpen(b) - isOpen(a);
  const told2 = told(lifts), liftRow = l => el("li", {}, el("span", {}, l.name), el("span", { className: isOpen(l) ? "open" : isShut(l) ? "shut" : "unsure" }, statusOf(l)));
  const some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (told2.length) folds.append(group("Lifts", live ? `${openLifts} open` : some(told2.length, "lift"), el("ul", { className: "plain lifts" }, ...[...told2].sort(closedLast).map(liftRow))));
  else if (lifts.length) folds.append(group("Lifts", some(lifts.length, "lift"), el("ul", { className: "plain lifts" }, ...lifts.map(l => el("li", {}, el("span", {}, l.name))))));
  const runList = (title, these) => {
    if (!these.length) return;
    const known = these.filter(r => STATUS[r.status]).length;
    folds.append(group(title, known ? `${these.filter(isOpen).length} of ${these.length} open` : some(these.length, "run"), el("ul", { className: "plain" }, ...these.sort(closedLast).map(run => {
      const score = el("span", { className: "score" });
      const row = el("details", { className: "talk" }, el("summary", {}, dotOf(run), el("span", {}, run.name), score));
      // Vote buttons and comments are built the first time a run is opened.
      row.ontoggle = () => {
        if (!row.open) { if (chosen === run.id) choose(null); return; }
        rows.forEach(other => { if (other !== row) other.open = false; });
        if (row.children.length < 2) {
          row.append(talk.build(() => el("div", { className: "inside" }, talk.voter(run.id, isShut(run) ? `${statusOf(run)} today` : isOpen(run) ? "How is it?" : live ? "Status unknown. How is it?" : "How is it?"), ...talk.talker(run.id, run.name))));
        }
        choose(run, true);
      };
      talk.onChange(() => {
        const v = talk.votes(run.id), said = talk.comments(run.id).length;
        const lean = Math.sign(v.up - v.down); // which way skiers lean, without counting
        score.replaceChildren(...(lean ? [thumb(lean > 0), el("span", { className: "unseen" }, lean > 0 ? "Mostly good. " : "Mostly bad. ")] : []), [said && `${said} ${said === 1 ? "comment" : "comments"}`].filter(Boolean).join(" · ") || (lean ? "" : isOpen(run) || !live ? "" : statusOf(run)));
      });
      rows.set(run.id, row);
      return el("li", {}, row);
    }))));
  };
  ORDER.forEach(grade => {
    const these = told(runs).filter(r => r.difficulty === grade);
    if (these.length) runList({ ski_route: "Ski routes", freeride: "Off-piste" }[grade] || `${gradeOf(these[0])[1]} runs`, these);
  });
  runList("Also on the map", runs.filter(r => r.extra));
  box.append(folds);

  // Suggest only runs reported open that suit your level and that skiers like. Never ski routes or off-piste: those can carry avalanche risk.
  const SUITS = { beginner: ["novice", "easy"], intermediate: ["novice", "easy", "intermediate"] }, suits = SUITS[me().level] || ["novice", "easy", "intermediate", "difficult"];
  talk.onChange(() => {
    const best = runs.filter(r => isOpen(r) && suits.includes(r.difficulty)).map(r => ({ r, lead: talk.votes(r.id).up - talk.votes(r.id).down })).sort((a, b) => b.lead - a.lead)[0];
    pick.textContent = best?.lead > 0 ? `Ski this next: ${best.r.name}` : "No runs voted up yet. Open a run below to be the first.";
    pick.hidden = !live || !runs.some(isOpen);
  });
  talk.redraw();

  const credits = (report?.source_details?.conditions || []).filter(s => s.attribution_required !== false).flatMap(s => [", ", link(s.url, new URL(s.url).hostname.replace("www.", ""))]);
  box.append(el("p", { className: "fine" }, live ? "Lift and run status is updated about three times a day, so check the resort's own signs. " : "", "Votes last 8 hours, comments 48. Data: ", ...(report ? [link("https://liftradar.eu", "LiftRadar (liftradar.eu)"), ...credits, "; "] : []), "weather ", link("https://open-meteo.com", "Open-Meteo"),
    "; map ", link("https://openskidata.org", "OpenSkiData"), " / ", link("https://openskimap.org", "OpenSkiMap.org"), ", ", link("https://www.openstreetmap.org/copyright", "© OpenStreetMap contributors (ODbL)"), ", ", link("https://skimap.org", "Skimap.org"), ", ", link("https://whosonfirst.org/docs/licenses/", "Who's On First"), ", ", link("https://mapterhorn.com/attribution", "© Mapterhorn"), "."));
  await talk.load().catch(() => { talk.oops.textContent = "Votes and comments didn't load."; });
}
