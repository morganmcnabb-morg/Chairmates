const part = (title, side, ...kids) => el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, title), side), ...kids);

// Your real group if you have one, otherwise the sample friends.
const mine = myGroup();
const groupPage = mine.id ? "group.html" : "crew.html";
let others = mine.id ? [] : LIVE.friends.map(f => ({ name: f.who, tint: f.tint, href: `profile.html?who=${encodeURIComponent(f.who)}`,
  detail: f.mins === null ? f.where : `${f.where} · ${f.mins} min ago` }));
let status = mine.id ? "" : "With sample mates for now";

// The chairlift: you first, then your group, then a free seat.
const box = el("div", { className: "lift-box" }), title = el("h1"), under = el("p");
const people = el("ul", { className: "plain friends" });
box.append(el("div", { className: "lift-title" }, title, under));
function draw() {
  const on = skiing();
  title.textContent = on ? "Riding with you" : "Who's on the lift?";
  under.textContent = status;
  under.hidden = !status;
  // You always have the first seat. Until your day starts you're faded, and tapping your seat starts it.
  const you = { name: "You", initial: me().name || "You", photo: me().photo, ride: me().ride, ...(on ? { label: "Your profile", href: "profile.html" }
    : { start: "Start", label: "Start day", href: "#", onclick: e => { e.preventDefault(); document.querySelector(".go").click(); } }) };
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
addEventListener("ski-day", () => {
  draw();
  if (skiing() && !matchMedia("(prefers-reduced-motion: reduce)").matches) box.querySelector('[aria-label="Your profile"] .icon')?.animate([{ opacity: .4, transform: "translateY(-16px)" }, { opacity: 1, transform: "translateY(3px)", offset: .7 }, { opacity: 1, transform: "none" }], 600);
});
if (mine.id) (async () => {
  try {
    const user = (await session())?.user.id;
    const members = check(await cloud.from("members").select("person_id, people(name, username, photo)").eq("group_id", mine.id).order("joined_at"));
    others = members.filter(m => m.person_id !== user).map(({ people: p }) => ({ name: p.name, photo: p.photo, href: "group.html", detail: p.username && `@${p.username}` }));
    status = others.length ? mine.name : "";
  } catch { status = "Couldn't load your group"; }
  draw();
})();

document.getElementById("home").append(
  el("p", { className: "brand" }, el("img", { src: "icon/logo.svg", alt: "" }), "Chairmates", meLink()),
  box,
  part(mine.name || "Your group", el("a", { href: groupPage }, mine.id ? "Add mates" : "Create or join"), people));
