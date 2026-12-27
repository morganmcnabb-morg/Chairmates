const EXPIRES = 120; // minutes. Snow changes fast, so older ratings are ignored.
const resort = RESORTS[LIVE.resort];

const runs = Object.entries(resort.runs).map(([id, run]) => {
  const votes = LIVE.ratings.filter(([r, mins]) => r === id && mins <= EXPIRES);
  const good = votes.filter(v => v[2] === "good").length;
  const bad = ["icy", "crowded"].map(k => [k, votes.filter(v => v[2] === k).length]).sort((a, b) => b[1] - a[1])[0];
  return { id, ...run, count: votes.length, good, share: votes.length ? good / votes.length : -1,
    latest: Math.min(...votes.map(v => v[1])),
    word: !votes.length ? "No ratings" : good * 2 > votes.length ? "Good" : bad[0] === "icy" ? "Icy" : "Crowded" };
}).sort((a, b) => b.share - a.share || b.count - a.count);

const evidence = r => r.count ? `${r.good} of ${r.count} say good · ${r.latest} min ago` : "Nothing in the last 2 hours";
// Suggest only runs that suit the level chosen at sign-up. No level saved means any run.
const SUITS = { beginner: ["blue"], intermediate: ["blue", "red"] };
const { level } = me();
const pick = runs.find(r => !SUITS[level] || SUITS[level].includes(r.grade)) || runs[0];

const mapBox = el("div");
mapBox.innerHTML = `<svg class="map" viewBox="0 0 360 200" role="img" aria-label="Map of ${resort.name} with runs, lifts and friends">
  ${resort.lifts.map(d => `<path class="lift" d="${d}"/>`).join("")}
  ${runs.map(r => `<path class="run g-${r.grade}" data-run="${r.id}" d="${r.d}"/>`).join("")}
  ${runs.map(r => { const [x, y, a] = LIVE.labels[r.id]; return `<text class="name" data-run="${r.id}" x="${x}" y="${y}" text-anchor="${a}">${r.name}</text>`; }).join("")}
  ${LIVE.friends.filter(f => f.at).map(f => `<g><circle cx="${f.at[0]}" cy="${f.at[1]}" r="11" fill="${f.tint}" stroke="#fff" stroke-width="2"/><text class="pin" x="${f.at[0]}" y="${f.at[1] + 4}">${f.who[0]}</text></g>`).join("")}</svg>`;
const map = mapBox.firstChild;

const how = el("p", { className: "how" });
how.setAttribute("aria-live", "polite");
const rows = runs.map(r => {
  const b = el("button", { type: "button", className: "pick" },
    el("span", { className: `dot b-${r.grade}`, role: "img", "aria-label": `${r.grade} run` }),
    el("span", {}, el("b", {}, r.name), el("small", {}, evidence(r))),
    el("span", { className: `word w-${r.word.split(" ")[0].toLowerCase()}` }, r.word));
  b.onclick = () => select(r);
  b.dataset.run = r.id;
  return b;
});
function select(r) {
  rows.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.run === r.id)));
  map.classList.add("picked");
  map.querySelectorAll("[data-run]").forEach(p => p.classList.toggle("on", p.dataset.run === r.id));
  how.replaceChildren("Take the ", el("b", {}, LIVE.via[r.id]), ` · ${metres(r.top - r.bottom)} m down`);
}
select(pick);

const friends = LIVE.friends.map(f => {
  const face = el("div", { className: "face" }, f.who[0]);
  face.style.background = f.tint;
  face.setAttribute("aria-hidden", "true");
  return el("li", { className: "who" }, face, el("div", {}, el("b", {}, friendLink(f.who)),
    el("p", {}, f.mins === null ? f.where : `${f.where} · ${f.mins} min ago`)));
});

const here = LIVE.friends.filter(f => f.at).length;

document.getElementById("home").append(
  el("p", { className: "brand" }, el("img", { src: "icon/logo.svg", alt: "" }), "Chairmates", meLink()),
  el("p", { className: "place" }, `${resort.name} · ${LIVE.time} · sample data`),
  el("p", { className: "lead" }, pick.word === "Good" ? "Ski this next" : "Best for your level"),
  el("h1", { className: "next" }, pick.name),
  el("p", { className: "why" }, evidence(pick)),
  map, how,
  el("div", { className: "folds" },
    fold("All runs", `${runs.filter(r => r.word === "Good").length} good now`, el("ul", { className: "plain" }, ...rows.map(b => el("li", {}, b)))),
    fold("Friends", `${here} on the mountain`, el("ul", { className: "plain friends" }, ...friends)),
    el("a", { className: "row", href: myGroup().name ? "group.html" : "group-new.html" }, el("span", {}, myGroup().name || "Start a group"), el("span", { className: "arrow" }, myGroup().name ? "Your group" : "Invite everyone with one link"))));
