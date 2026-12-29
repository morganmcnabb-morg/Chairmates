const part = (title, side, ...kids) => el("section", { className: "part" }, el("div", { className: "part-top" }, el("h2", {}, title), side), ...kids);

// Your real group if you have one, otherwise the sample friends.
const mine = myGroup();
const groupPage = mine.id ? "group.html" : "crew.html";
let others = mine.id ? [] : LIVE.friends.map(f => ({ name: f.who, tint: f.tint, href: `profile.html?who=${encodeURIComponent(f.who)}`,
  detail: f.mins === null ? f.where : `${f.where} · ${f.mins} min ago` }));
let status = mine.id ? "" : "With sample mates for now";

// The chairlift: you first, then your group, then a free seat.
const box = el("div", { className: "lift-box" }), title = el("h1"), under = el("p");
const people = el("ul", { className: "plain friends" }), count = el("span", { className: "open" });
box.append(el("div", { className: "lift-title" }, title, under));
let mates, riding = new Set(); // mates: the live group, once it has loaded
const plan = el("div", { className: "plan" }), slope = el("section", { className: "slope", hidden: true });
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
  if (!mates) people.replaceChildren(...list.slice(0, 6).map((p, i) => {
    const f = face(p.name, i, p.photo);
    if (p.tint) f.style.background = p.tint;
    return el("li", { className: "who" }, f, el("div", {}, el("b", {}, el("a", { className: "friend", href: p.href }, p.name)), el("p", {}, p.detail || "")));
  }));
}
draw();
addEventListener("ski-day", () => {
  draw();
  if (mates && skiing()) { sitDown(); return setTimeout(swap, 900); } // you drop into your seat, then the map takes over
  swap();
  sitDown();
});
function sitDown() {
  if (skiing() && !matchMedia("(prefers-reduced-motion: reduce)").matches) box.querySelector('[aria-label="Your profile"] .icon')?.animate([{ opacity: .4, transform: "translateY(-16px)" }, { opacity: 1, transform: "translateY(3px)", offset: .7 }, { opacity: 1, transform: "none" }], 600);
}
// While your day runs, the chairlift makes way for the map: where everyone is, and where you're meeting.
const swap = () => {
  const on = !!mates && skiing();
  slope.hidden = !on;
  box.hidden = on;
  if (!on) return;
  if (mates.up) mates.live.resize(); else { mates.up = true; mates.live.start(); }
  mates.live.again();
};
if (mine.id) (async () => {
  try {
    const user = (await session())?.user.id;
    const getMembers = async () => check(await cloud.from("members").select("person_id, people(name, username, mountain, level, photo)").eq("group_id", mine.id).order("joined_at"));
    const members = await getMembers(), under = new Map(), meet = meetUp(mine);
    const show = () => {
      others = members.filter(m => m.person_id !== user).map(({ person_id: id, people: p }) => ({ name: p.name, photo: p.photo, href: "group.html", away: !riding.has(id) }));
      // Riding first, then whoever joined first.
      others.sort((a, b) => a.away - b.away);
      status = others.length ? mine.name : "";
      draw();
      under.clear();
      const rows = members.map(({ person_id: id, people: p }, i) => {
        const line = el("p", {}, "Not out yet"), row = el("button", { type: "button" }, face(p.name, i, p.photo), el("div", {}, el("b", {}, id === user ? `${p.name} (you)` : p.name), line));
        under.set(id, { p: line, usual: "Not out yet" });
        row.onclick = () => mates.live.find(id);
        return { id, li: el("li", { className: "who" }, row) };
      });
      people.replaceChildren(...rows.sort((a, b) => riding.has(b.id) - riding.has(a.id)).map(r => r.li));
      count.textContent = riding.size ? `${riding.size} riding` : "";
    };
    let last = "";
    const live = liveMap(mine, members, under, user, meet, out => {
      const now = [...out].sort().join();
      if (now === last) return;
      last = now;
      riding = out;
      show();
      live.look().catch(() => {}); // fills in the new rows
    });
    mates = { live };
    plan.append(meet.row, meet.form);
    slope.append(live.box);
    show();
    swap();
    const checkMembers = async () => {
      const now = await getMembers();
      if (!now.some(m => m.person_id === user)) return location.reload();
      if (now.map(m => m.person_id).join() === members.map(m => m.person_id).join()) return;
      members.splice(0, members.length, ...now);
      show();
      await live.look();
    };
    listen(mine.id, { members: checkMembers, spots: live.look, riding: live.look, meet: meet.look });
    addEventListener("told-day", () => live.look().catch(() => {}));
    await Promise.all([live.look(), meet.look()]);
  } catch { if (!mates) { status = "Couldn't load your group"; draw(); } }
})();

document.getElementById("home").append(
  el("p", { className: "brand" }, el("img", { src: "icon/logo.svg", alt: "" }), "Chairmates", meLink()),
  box, plan, slope,
  part(mine.name || "Your group", el("div", { className: "side" }, count, el("a", { href: groupPage }, mine.id ? "Open group" : "Create or join")), people));
