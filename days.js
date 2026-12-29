// Ski days on profiles, and the group's leaderboard.
// One day, with its route on the real map once you tap it.
function dayCard(day, mine, again) {
  const when = new Date(day.began).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), stat = (n, word) => el("p", {}, el("b", {}, n), word);
  const oops = el("p", { className: "oops", role: "alert" }), frame = el("div"), box = el("article", { className: "outing", id: `d-${day.id}` }, el("h2", {}, when), el("p", { className: "why" }, day.mountain || ""),
    el("div", { className: "sums" }, stat(metres(day.down), "m down"), stat(day.runs, day.runs === 1 ? "run" : "runs"), stat(lasted(new Date(day.ended) - new Date(day.began)), "out")));
  const show = el("button", { type: "button", className: "photo" }, "Show route");
  show.onclick = async () => {
    show.disabled = true;
    oops.textContent = "";
    try {
      const [route, resort] = await Promise.all([cloud.rpc("day_route", { i: day.id }).then(check), loadResort(day.mountain, day.country)]);
      const view = resortMap(resort, () => {});
      frame.replaceChildren(view.box);
      view.start();
      for (const [color, weight] of [["#fff", 9], ["#bd3b2b", 5]]) L.polyline(route, { color, weight, interactive: false }).addTo(view.map);
      view.map.fitBounds(L.polyline(route).getBounds(), { padding: [30, 30], maxZoom: 15 });
      show.remove();
    } catch { oops.textContent = "The route didn't load. Try again."; show.disabled = false; }
  };
  if (day.route) box.append(show);
  box.append(frame, oops);
  if (mine) {
    const act = async (name, args) => { oops.textContent = ""; try { check(await cloud.rpc(name, args)); return true; } catch { oops.textContent = "That didn't save. Try again."; return false; } };
    const open = el("input", { type: "checkbox", checked: day.open });
    open.onchange = async () => { if (!await act("show_route", { i: day.id, yes: open.checked })) open.checked = !open.checked; };
    if (day.route) box.append(el("label", { className: "tick" }, open, "Mates can see this route"));
    box.append(el("button", { type: "button", className: "photo", onclick: async () => { if (confirm("Delete this day? It comes off the leaderboard and the Feed too.") && await act("delete_day", { i: day.id })) again(); } }, "Delete day"));
  }
  return box;
}
// Fills a profile's totals and list of days. sums: the three numbers; list: where the days go.
async function showDays(person, mine, sums, list) {
  try {
    const { days, runs, down, list: all } = check(await cloud.rpc("person_days", { p: person })), stat = (n, word) => el("p", {}, el("b", {}, metres(n)), word);
    sums.replaceChildren(stat(days, days === 1 ? "ski day" : "ski days"), stat(runs, runs === 1 ? "run" : "runs"), stat(down, "m down"));
    list.replaceChildren(...(all.length ? all.map(d => dayCard(d, mine, () => showDays(person, mine, sums, list))) : [el("p", { className: "empty" }, mine ? "Your first ski day will appear here." : "No ski days yet.")]));
    if (/^#d-[0-9a-f-]+$/.test(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  } catch { list.replaceChildren(el("p", { className: "empty" }, "Couldn't load the ski days. Check your connection.")); }
}
// A mate's profile. The database only answers if you share a group.
async function matePage(id) {
  const page = document.getElementById("profile"), gone = text => page.replaceChildren(el("h1", {}, text), el("p", { className: "place" }, el("a", { href: "group.html" }, "Back to your group")));
  try {
    if (!await session()) return gone("Join a group to see profiles");
    const p = check(await cloud.from("people").select("name, username, mountain, country, level, photo").eq("id", id).maybeSingle());
    if (!p) return gone("You don't share a group with this person");
    document.title = `${p.name} · Chairmates`;
    const sums = el("div", { className: "sums" }), list = el("div");
    page.append(el("div", { className: "person" }, face(p.name, 0, p.photo), el("div", {}, el("h1", {}, p.name), ...(p.username ? [el("p", {}, `@${p.username}`)] : []), el("p", {}, [p.mountain, p.country !== "Somewhere else" && p.country].filter(Boolean).join(", ")), el("p", {}, LEVELS[p.level] || ""))), sums, list);
    await showDays(id, false, sums, list);
  } catch { gone("Couldn't load this profile"); }
}

// Who has skied the most metres down.
function leaderboard(group) {
  const start = { Today: d => d, "This week": d => { d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }, Season: d => { d.setMonth(8, 1); if (d > new Date()) d.setFullYear(d.getFullYear() - 1); return d; } };
  const list = el("ol", { className: "board" }), chips = el("div", { className: "ends", role: "group", "aria-label": "Period" });
  let period = "This week", turn = 0;
  const look = async () => {
    const mine = ++turn, since = start[period](new Date(new Date().setHours(0, 0, 0, 0)));
    const rows = check(await cloud.rpc("group_board", { g: group.id, since: since.toISOString() }));
    if (mine !== turn) return; // a newer tap won
    list.replaceChildren(...(rows.length ? rows.map((r, i) => el("li", {}, el("a", { href: r.mine ? "profile.html" : `profile.html?id=${r.id}` }, el("span", { className: "rank" }, String(i + 1)), face(r.who, i, r.face),
      el("div", {}, el("b", {}, r.mine ? `${r.who} (you)` : r.who), el("span", {}, `${r.runs} ${r.runs === 1 ? "run" : "runs"} · ${r.days} ${r.days === 1 ? "day" : "days"}`)), el("strong", {}, `${metres(r.down)} m`))))
      : [el("li", { className: "why" }, "No one yet. Start your day and set the pace.")]));
  };
  chips.append(...Object.keys(start).map(word => { const b = el("button", { type: "button" }, word); b.setAttribute("aria-pressed", String(word === period)); b.onclick = () => { period = word; [...chips.children].forEach(c => c.setAttribute("aria-pressed", String(c === b))); look().catch(() => {}); }; return b; }));
  return { box: el("section", {}, el("h2", { className: "sub" }, "Most vertical"), chips, list), look };
}
