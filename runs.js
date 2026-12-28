// "Where next?" at a glance: big cards to swipe, each with the run's real shape in its colour. Used on the Mountain tab.
const SVG = (tag, props, ...kids) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n; };

// Draws one run, north up like the map, with its neighbours faintly behind it.
function runShape(resort, run) {
  const W = 240, H = 170, own = resort.shapes?.runs[run.id];
  const pic = SVG("svg", { viewBox: `0 0 ${W} ${H}`, class: "shape", "aria-hidden": "true" });
  if (!own?.length) return pic;
  const points = own.flat(), lats = points.map(p => p[0]), lons = points.map(p => p[1]);
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2, lon = (Math.min(...lons) + Math.max(...lons)) / 2, squash = Math.cos(lat * Math.PI / 180);
  const size = Math.min((W - 50) / Math.max((Math.max(...lons) - Math.min(...lons)) * squash, 1e-4), (H - 44) / Math.max(Math.max(...lats) - Math.min(...lats), 1e-4));
  const at = ([a, b]) => [W / 2 + (b - lon) * squash * size, H / 2 - (a - lat) * size];
  const path = lines => lines.map(l => "M" + l.map(p => at(p).map(n => n.toFixed(1)).join(" ")).join("L")).join("");
  const near = lines => lines.filter(l => l.some(p => { const [x, y] = at(p); return x > -20 && x < W + 20 && y > -20 && y < H + 20; }));
  const { runs, lifts, plainRuns, plainLifts } = resort.shapes;
  pic.append(SVG("path", { d: path(near([...Object.values(runs).flat(), ...plainRuns.map(r => r[1])])), class: "near" }),
    SVG("path", { d: path(near([...Object.values(lifts).flat(), ...plainLifts])), class: "near lift" }),
    SVG("path", { d: path(own), class: "edge" }), SVG("path", { d: path(own), class: "line" }));
  return pic;
}

function runStrip(resort, talk, pick) {
  const { runs, live } = resort, made = new Map(), MOST = 12;
  // Ski routes and off-piste are never suggested: they can carry avalanche risk. They have their own buttons.
  const SUITS = { beginner: ["novice", "easy"], intermediate: ["novice", "easy", "intermediate"] }, suits = SUITS[me().level] || ["novice", "easy", "intermediate", "difficult"];
  const going = runs.filter(r => live ? isOpen(r) : !isShut(r));
  const lead = r => { const v = talk.votes(r.id); return v.up - v.down; };
  const strip = el("div", { className: "strip" }), chips = el("div", { className: "grades", role: "group", "aria-label": "Show runs" });
  const box = el("div", { className: "next", hidden: !going.length }, chips, strip);
  const card = run => {
    if (made.has(run.id)) return made.get(run.id);
    const liked = el("span", { className: "liked" }), photo = el("div", { className: "shot-behind" });
    const open = el("button", { type: "button", className: "look" }, photo, runShape(resort, run), el("span", { className: "sign" }, dotOf(run), statusOf(run)), liked, el("b", {}, run.name));
    open.setAttribute("aria-label", `${run.name}, ${gradeOf(run)[1]}, ${statusOf(run)}. Show on the map`);
    open.onclick = () => pick(run);
    const c = talk.build(() => el("article", { className: "run" }, open, talk.voter(run.id, "")));
    c.style.setProperty("--grade", gradeOf(run)[2]);
    c.classList.toggle("bare", !resort.shapes?.runs[run.id]);
    let asked;
    const paint = () => {
      const l = Math.sign(lead(run));
      liked.replaceChildren(...(l ? [thumb(l > 0), el("span", { className: "unseen" }, l > 0 ? "Skiers like it" : "Skiers don't like it")] : []));
      liked.classList.toggle("bad", l < 0);
      // The newest photo skiers posted of this run.
      const last = talk.comments(run.id).filter(x => x.photo).sort((a, b) => new Date(b.at) - new Date(a.at))[0];
      if (asked === last?.id) return;
      asked = last?.id;
      photo.style.backgroundImage = "";
      c.classList.remove("pictured");
      if (last) cloud.rpc("run_photos", { r: resort.id, t: run.id }).then(check).then(found => {
        if (asked !== last.id || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(found[last.id] || "")) return;
        photo.style.backgroundImage = `url("${found[last.id]}")`;
        c.classList.add("pictured");
      }).catch(() => {});
    };
    talk.onChange(paint);
    paint();
    made.set(run.id, c);
    return c;
  };
  const kinds = [["you", going.filter(r => suits.includes(r.difficulty))], ...ORDER.map(grade => [grade, going.filter(r => r.difficulty === grade)])].filter(([, list]) => list.length);
  let kind = kinds[0]?.[0];
  // The order is set when you open the page or change colour, so a card never moves while you vote.
  const draw = () => {
    const list = kinds.find(k => k[0] === kind)?.[1] || [], drawn = r => !!resort.shapes?.runs[r.id];
    // Best voted first. Where votes are equal, the colours take turns, hardest first.
    const turn = new Map(), count = {};
    [...list].sort((a, b) => drawn(b) - drawn(a)).forEach(r => turn.set(r, count[r.difficulty] = (count[r.difficulty] || 0) + 1));
    const best = [...list].sort((a, b) => lead(b) - lead(a) || drawn(b) - drawn(a) || turn.get(a) - turn.get(b) || ORDER.indexOf(b.difficulty) - ORDER.indexOf(a.difficulty)).slice(0, MOST);
    strip.replaceChildren(...best.map(card));
    made.forEach(c => c.classList.remove("top-pick"));
    if (best[0] && kind === "you" && live && lead(best[0]) > 0) card(best[0]).classList.add("top-pick");
    strip.scrollLeft = 0;
    chips.replaceChildren(...kinds.map(([k, l]) => {
      const word = k === "you" ? "For you" : { ski_route: "Ski routes", freeride: "Off-piste" }[k] || `${gradeOf(l[0])[1]} runs`;
      const b = el("button", { type: "button" }, ...(k === "you" ? [word] : [dotOf(l[0]), String(l.length)]));
      b.setAttribute("aria-pressed", String(k === kind));
      if (k !== "you") b.setAttribute("aria-label", `${word}, ${l.length}${live ? " open" : ""}`);
      b.onclick = () => { kind = k; draw(); };
      return b;
    }));
  };
  draw();
  const show = run => made.get(run.id)?.isConnected && strip.scrollTo({ left: made.get(run.id).offsetLeft - strip.offsetLeft - 24, behavior: "smooth" });
  return { box, draw, show };
}
