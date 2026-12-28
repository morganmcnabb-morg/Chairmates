// Your group, live from the database.
(async () => {
  document.querySelector(".brand").append(meLink());
  const page = document.getElementById("group"), say = text => page.replaceChildren(el("p", { className: "empty", role: "status" }, text));
  const saved = myGroup();
  try {
    if (!(await session())) return location.replace("crew.html");
    if (me().name) await signIn(me()); // pass on any profile changes
    const user = (await session()).user.id;
    const groups = check(await cloud.from("groups").select("id, name, owner").order("created_at"));
    store(CHATS, Object.fromEntries(Object.entries(stored(CHATS, {})).filter(([g]) => groups.some(x => x.id === g)))); // forget chats of groups you left
    changeOutbox(all => all.filter(m => groups.some(x => x.id === m.g)));
    const group = groups.find(g => g.id === saved.id) || groups[0];
    if (!group) { keepGroup(null); return location.replace("crew.html"); }
    keepGroup({ id: group.id, name: group.name });
    const getMembers = async () => check(await cloud.from("members").select("person_id, people(name, username, mountain, level, photo)").eq("group_id", group.id).order("joined_at"));
    const members = await getMembers();
    const link = new URL(`join.html#${check(await cloud.rpc("group_link", { g: group.id }))}`, location.href).href;
    const mine = group.owner === user;

    const said = el("p", { className: "said" });
    said.setAttribute("role", "status");
    const copy = el("button", { type: "button", className: "wide" }, "Copy group link");
    const copyLink = async told => {
      try {
        await navigator.clipboard.writeText(link);
        told.textContent = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "Link copied. It only opens on this computer until Chairmates is online." : "Link copied. It works for at least a week.";
      } catch { told.textContent = "Couldn't copy the link. Try again."; }
    };
    copy.onclick = () => copyLink(said);
    const leave = async (id, question) => {
      if (!confirm(question)) return;
      try { check(await cloud.from("members").delete().eq("group_id", group.id).eq("person_id", id)); location.reload(); }
      catch (problem) { said.textContent = explain(problem); }
    };
    // Under each name: where they are if they're sharing, otherwise who they are.
    const under = new Map();
    const lineFor = (id, usual) => { const p = el("p", {}, usual); under.set(id, { p, usual }); return p; };
    const personRow = ({ person_id, people: p }, i) => {
      const row = el("li", { className: "who" }, face(p.name, i, p.photo), el("div", {}, el("b", {}, person_id === user ? `${p.name} (you)` : p.name),
        lineFor(person_id, [p.username && `@${p.username}`, p.mountain, LEVELS[p.level]].filter(Boolean).join(" · "))));
      if (mine && person_id !== user) {
        const remove = el("button", { type: "button", className: "remove" }, "Remove");
        remove.setAttribute("aria-label", `Remove ${p.name}`);
        remove.onclick = () => leave(person_id, `Remove ${p.name} from ${group.name}?`);
        row.append(remove);
      }
      return row;
    };
    // Everyone in the group, in small circles under its name. The + copies the link to invite someone.
    const circles = el("div", { className: "circles" }), count = el("p", { className: "total" }), told = el("p", { className: "place", role: "status" }), people = el("ul", { className: "plain friends" });
    const invite = el("button", { type: "button", className: "invite", onclick: () => copyLink(told) }, "+");
    invite.setAttribute("aria-label", "Copy the group link to invite someone");
    const initials = name => { const words = name.trim().split(/\s+/); return [words[0], ...(words.length > 1 ? [words.at(-1)] : [])].map(w => [...w][0]).join("").toUpperCase(); };
    const shown = new Set();
    const drawPeople = () => {
      const fit = members.length > 4 ? 3 : 4;
      circles.replaceChildren(...members.slice(0, fit).map(({ person_id: id, people: p }, i) => {
        const f = face(p.name, i, p.photo);
        f.title = p.name;
        if (!p.photo) f.textContent = initials(p.name);
        if (shown.size && !shown.has(id)) f.classList.add("new");
        return f;
      }), ...(members.length > fit ? [el("span", { className: "face rest" }, `+${members.length - fit}`)] : []), invite, count);
      members.forEach(m => shown.add(m.person_id));
      count.textContent = members.length > 8 ? `${members.length} people` : "8 seats"; // a chairlift's worth; bigger groups still work
      told.textContent = members.length === 1 ? "Tap + to copy your link and invite someone." : "";
      under.clear();
      people.replaceChildren(...members.map(personRow));
    };
    drawPeople();
    // Someone new appears without reloading the page.
    const checkMembers = async () => {
      const now = await getMembers();
      if (!now.some(m => m.person_id === user)) return location.reload(); // removed from the group
      if (now.map(m => m.person_id).join() === members.map(m => m.person_id).join()) return;
      members.splice(0, members.length, ...now);
      drawPeople();
      await live.look();
    };
    const others = groups.filter(g => g !== group).map(g => {
      const a = el("a", { className: "row", href: "group.html" }, el("span", {}, g.name), el("span", { className: "arrow" }, "Open"));
      a.onclick = () => keepGroup({ id: g.id, name: g.name });
      return a;
    });
    const chat = chatRow(group), meet = meetUp(group);
    const live = liveMap(group, members, under, user, meet);
    const title = el("div", { className: "title" }, el("h1", {}, group.name));
    if (mine) title.append(el("a", { href: `group-new.html?rename=${group.id}` }, "Rename"));
    page.replaceChildren(title, circles, told, chat.row, meet.row, meet.form,
      live.box, el("h2", { className: "sub" }, "People"), people,
      copy, said, el("a", { className: "quiet", href: link }, "See what friends see"),
      el("div", { className: "folds" }, ...others, el("a", { className: "row", href: "crew.html?more" }, el("span", {}, "Create or join another group"), el("span", { className: "arrow" }))));
    live.start();
    listen(group.id, { members: checkMembers, spots: live.look, chat: chat.look, unsaid: chat.look, meet: meet.look });
    chat.look().catch(() => {});
    meet.look().catch(() => {});
    if (!mine) {
      const go = el("button", { type: "button", className: "quiet" }, "Leave group");
      go.onclick = () => leave(user, `Leave ${group.name}?`);
      page.append(go);
    }
  } catch (problem) {
    if (navigator.onLine || !saved.id) return say(explain(problem));
    // Without signal you can still open the chat.
    const chat = chatRow(saved), meet = meetUp(saved);
    meet.row.disabled = true; // the last one we saw, but it can't be changed without signal
    page.replaceChildren(el("div", { className: "title" }, el("h1", {}, saved.name)), el("p", { className: "place" }, "No signal. The map and people come back when you're online."), chat.row, meet.row);
    addEventListener("online", () => location.reload());
  }
})();

// The way into the group's chat, with the last message and how many you haven't read.
function chatRow(group) {
  const line = el("p"), unread = el("span", { className: "unread", hidden: true }), row = el("a", { className: "chat-row", href: "chat.html" });
  row.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#bd3b2b" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.500h16a1.500 1.500 0 0 1 1.500 1.500v8.500A1.500 1.500 0 0 1 20 17h-8.500L7 20.800V17H4a1.500 1.500 0 0 1-1.500-1.500V7A1.500 1.500 0 0 1 4 5.500Z"/></svg>';
  row.append(el("div", {}, el("b", {}, "Chat"), line), unread);
  const show = (last, count) => {
    const waiting = outbox().filter(m => m.g === group.id).at(-1);
    line.textContent = waiting ? `Waiting to send: ${waiting.body}` : last ? `${last.mine ? "You" : last.who}: ${last.body}` : "Say hi to your group";
    unread.hidden = !count;
    unread.textContent = count > 99 ? "99+" : count;
    unread.setAttribute("aria-label", `${count} unread`);
  };
  let last = keptChat(group.id).messages.at(-1), count = 0;
  show(last, count);
  const look = async () => { ({ last, unread: count } = check(await cloud.rpc("chat_peek", { g: group.id, seen: keptChat(group.id).seen }))); show(last, count); };
  addEventListener("outbox", () => show(last, count));
  return { row, look };
}

// The resort map with your mates on it. Without anyone sharing it's still a map you can move and tap.
function liveMap(group, members, under, user, meet) {
  const share = el("button", { type: "button", className: "wide" }), note = el("p", { className: "said", role: "status" }), slot = el("div");
  const box = el("section", { className: "group-map" }, slot, share, note);
  const showShare = () => {
    const on = sharing()?.id === group.id;
    share.textContent = on ? "Stop sharing" : "Share my location";
    share.classList.toggle("off", on);
    note.textContent = on ? "Your group sees where you are until you stop, or stop your day." : "Off. Only this group would see you, while your day is running.";
  };
  share.onclick = async () => {
    share.disabled = true;
    try { await (sharing()?.id === group.id ? stopSharing() : startSharing({ id: group.id, name: group.name })); await look(); }
    catch (problem) { showShare(); note.textContent = problem?.code === 1 ? "Location is blocked. Allow it for Chairmates in your browser settings, then try again." : "Couldn't find your location. Go outside or try again. The map still works."; }
    share.disabled = false;
  };
  addEventListener("sharing", showShare);
  showShare();
  let view;
  const pins = new Map();
  const since = s => s < 45 ? "now" : `${Math.max(1, Math.round(s / 60))} min ago`;
  async function look() {
    const spots = check(await cloud.rpc("group_spots", { g: group.id })), found = new Map(spots.map(s => [s.id, s]));
    members.forEach(({ person_id: id, people: p }, i) => {
      const spot = found.get(id), row = under.get(id);
      row.p.textContent = spot ? `${spot.place || "On the map"} · ${since(spot.age)}` : row.usual;
      row.p.classList.toggle("open", !!spot);
      if (!view) return;
      if (!spot) { pins.get(id)?.remove(); pins.delete(id); return; }
      if (!pins.has(id)) {
        const pin = el("div", { className: "mate" }, face(p.name, i, p.photo), el("b", {}, id === user ? "You" : p.name.trim().split(" ")[0]));
        pins.set(id, L.marker([spot.lat, spot.lon], { icon: L.divIcon({ html: pin, className: "", iconSize: [44, 44], iconAnchor: [22, 22] }), keyboard: false }).addTo(view.map));
      }
      const pin = pins.get(id).setLatLng([spot.lat, spot.lon]);
      pin.setOpacity(spot.age > 120 ? .5 : 1);
    });
  }
  async function start() {
    const mountain = me().mountain;
    try {
      const resort = window.L && await loadResort(mountain);
      if (!resort) slot.append(el("p", { className: "why" }, mountain ? `There's no map for ${mountain} yet.` : "Add your home mountain to see its map."));
      else {
        const talk = talkAbout(resort.id), { card, show } = runCard(resort, talk);
        const choose = run => { view.choose(run, !!run); show(run); if (run) card.querySelector(".vote").after(meet.here(run)); };
        view = resortMap(resort, choose, card);
        card.addEventListener("done", () => choose(null));
        slot.append(view.box, el("p", { className: "why hint-tap" }, resort.shapes ? "Tap a run for photos, conditions and votes." : `Runs aren't drawn on the ${mountain} map yet.`));
        view.start();
        meet.ready(resort, view.map);
        talk.load().catch(() => {});
      }
    } catch { slot.append(el("p", { className: "why" }, "The map didn't load. Check your connection.")); }
    await look().catch(() => {});
  }
  return { box, start, look };
}
