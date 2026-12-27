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

const part = (title, side, ...kids) => el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, title), side), ...kids);

// Your real group if you have one, otherwise the sample friends.
const mine = myGroup();
const groupPage = mine.id ? "group.html" : "group-new.html";
let others = mine.id ? [] : LIVE.friends.map(f => ({ name: f.who, tint: f.tint, href: `profile.html?who=${encodeURIComponent(f.who)}`,
  detail: f.mins === null ? f.where : `${f.where} · ${f.mins} min ago` }));
let status = mine.id ? "" : "With sample mates for now";

// The chairlift. Start day puts you in your seat.
const box = el("div", { className: "lift-box" }), title = el("h1"), under = el("p");
const people = el("ul", { className: "plain friends" });
box.append(el("div", { className: "lift-title" }, title, under));
function draw() {
  const on = skiing();
  title.textContent = on ? "Riding with you" : "Your seat's waiting";
  under.textContent = status;
  const you = on ? { name: "You", initial: me().name, label: "Your profile", href: "profile.html", photo: me().photo }
    : { add: "Start", label: "Start day", href: "#", onclick: e => { e.preventDefault(); document.querySelector(".go").click(); } };
  box.querySelector("svg")?.remove();
  box.append(lift(you, others, groupPage));
  const list = [{ name: `${me().name || "You"}${me().name ? " (you)" : ""}`, photo: me().photo, tint: "#2c5871", detail: on ? "Skiing today" : "Not skiing yet", href: "profile.html" }, ...others];
  people.replaceChildren(...list.slice(0, 6).map((p, i) => {
    const f = face(p.name, i, p.photo);
    if (p.tint) f.style.background = p.tint;
    return el("li", { className: "who" }, f, el("div", {}, el("b", {}, el("a", { className: "friend", href: p.href }, p.name)), el("p", {}, p.detail || "")));
  }));
}
draw();
addEventListener("ski-day", draw);
if (mine.id) (async () => {
  try {
    const user = (await session())?.user.id;
    const members = check(await cloud.from("members").select("person_id, people(name, username, photo)").eq("group_id", mine.id).order("joined_at"));
    others = members.filter(m => m.person_id !== user).map(({ people: p }) => ({ name: p.name, photo: p.photo, href: "group.html", detail: p.username && `@${p.username}` }));
    status = others.length ? mine.name : "Just you so far. Tap Add to invite your mates";
  } catch { status = "Couldn't load your group"; }
  draw();
})();

document.getElementById("home").append(
  el("p", { className: "brand" }, el("img", { src: "icon/logo.svg", alt: "" }), "Chairmates", meLink()),
  box,
  part(mine.name || "Your group", el("a", { href: groupPage }, mine.id ? "Add mates" : "Create group"), people),
  part("Conditions", el("span", {}, `${resort.name} · sample`), el("p", { className: "why" }, `${pick.word === "Good" ? "Ski this next" : "Best for your level"}: ${pick.name}`), map, how,
    el("ul", { className: "plain" }, ...rows.map(b => el("li", {}, b)))));
