const KEY = "ski-feed-v1";
let saved = { likes: {}, comments: {} };
try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

function totals(day, resort) {
  let down = 0, top = 0;
  for (const [id, speed] of day.runs) {
    down += resort.runs[id].top - resort.runs[id].bottom;
    top = Math.max(top, speed);
  }
  return { down, top, best: resort.runs[day.runs[day.best][0]].name };
}

function drawMap(day, resort) {
  const skied = [...new Set(day.runs.map(r => r[0]))];
  const box = el("div");
  box.innerHTML = `<svg class="map" viewBox="0 0 360 200" role="img" aria-label="Map of runs skied: ${skied.map(id => resort.runs[id].name).join(", ")}">
    ${resort.lifts.map(d => `<path class="lift" d="${d}"/>`).join("")}
    ${skied.map(id => `<path class="run g-${resort.runs[id].grade}" data-run="${id}" d="${resort.runs[id].d}"/>`).join("")}</svg>`;
  return box.firstChild;
}

function card(day) {
  const resort = RESORTS[day.resort], t = totals(day, resort), map = drawMap(day, resort);

  const rows = day.runs.map(([id, speed], i) => {
    const run = resort.runs[id];
    const name = el("span", {}, `${i + 1}. ${run.name}`);
    if (i === day.best) name.append(" ", el("span", { className: "best" }, "Best run"));
    const b = el("button", { type: "button" },
      el("span", { className: `dot b-${run.grade}`, role: "img", "aria-label": `${run.grade} run` }),
      name, el("span", {}, `${metres(run.top - run.bottom)} m`), el("span", {}, `${speed} km/h`));
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      rows.forEach(r => r.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", String(on));
      map.classList.toggle("picked", on);
      map.querySelectorAll(".run").forEach(p => p.classList.toggle("on", on && p.dataset.run === id));
    };
    return b;
  });

  const like = el("button", { type: "button", className: "like" });
  const showLike = () => {
    const on = !!saved.likes[day.id], n = day.likes + on;
    like.textContent = `${on ? "Liked" : "Like"} · ${n}`;
    like.setAttribute("aria-pressed", String(on));
  };
  like.onclick = () => { saved.likes[day.id] = !saved.likes[day.id]; save(); showLike(); };
  showLike();

  const list = el("ul", { className: "comments" });
  const talk = fold("Comments", "", el("div", {}, list));
  const add = ([who, text]) => {
    list.append(el("li", {}, el("b", {}, who), " " + text));
    talk.querySelector(".hint").textContent = list.children.length;
  };
  talk.querySelector(".hint").textContent = "0";
  [...day.comments, ...(saved.comments[day.id] || [])].forEach(add);
  const input = el("input", { type: "text", maxLength: 280, placeholder: "Add a comment" });
  input.setAttribute("aria-label", `Comment on ${day.who}'s day`);
  const form = el("form", {}, input, el("button", { type: "submit" }, "Post"));
  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    (saved.comments[day.id] ||= []).push(["You", text]);
    save(); add(["You", text]); input.value = "";
  };

  talk.lastChild.append(form);

  const face = el("div", { className: "face" }, day.who[0]);
  face.style.background = day.tint;
  face.setAttribute("aria-hidden", "true");
  const parts = [
    el("div", { className: "who" }, face, el("div", {}, el("h2", {}, friendLink(day.who)), el("p", {}, `${resort.name} · ${day.when}`)), like)
  ];
  if (day.note) parts.push(el("p", { className: "note" }, day.note));
  parts.push(
    el("p", { className: "big" }, metres(t.down), el("small", {}, " m down")),
    el("p", { className: "stats" }, el("b", {}, String(day.runs.length)), " runs · top speed ", el("b", {}, `${t.top} km/h`)),
    map,
    el("div", { className: "folds" },
      fold("Runs", `Best: ${t.best}`, el("ul", { className: "runs" }, ...rows.map(b => el("li", {}, b)))), talk));
  return el("article", { className: "day" }, ...parts);
}
if (document.body.dataset.page === "feed") {
  document.querySelector(".brand").append(meLink());
  if (!myGroup().id) document.getElementById("feed").append(...DAYS.map(card)); // feed.js shows your real group
}
