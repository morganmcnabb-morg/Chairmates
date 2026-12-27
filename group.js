// Your group, live from the database.
(async () => {
  document.querySelector(".brand").append(meLink());
  const page = document.getElementById("group"), say = text => page.replaceChildren(el("p", { className: "empty", role: "status" }, text));
  const saved = myGroup();
  try {
    if (!(await session())) return location.replace("group-new.html");
    if (me().name) await signIn(me()); // pass on any profile changes
    const user = (await session()).user.id;
    const groups = check(await cloud.from("groups").select("id, name, owner").order("created_at"));
    const group = groups.find(g => g.id === saved.id) || groups[0];
    if (!group) { keepGroup(null); return location.replace("group-new.html"); }
    keepGroup({ id: group.id, name: group.name });
    const members = check(await cloud.from("members").select("person_id, people(name, username, mountain, level, photo)").eq("group_id", group.id).order("joined_at"));
    const link = new URL(`join.html#${check(await cloud.rpc("group_link", { g: group.id }))}`, location.href).href;
    const mine = group.owner === user;

    const said = el("p", { className: "said" });
    said.setAttribute("role", "status");
    const copy = el("button", { type: "button", className: "wide" }, "Copy group link");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(link);
        said.textContent = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "Link copied. It only opens on this computer until Chairmates is online." : "Link copied. It works for at least a week.";
      } catch { said.textContent = "Couldn't copy the link. Try again."; }
    };
    const leave = async (id, question) => {
      if (!confirm(question)) return;
      try { check(await cloud.from("members").delete().eq("group_id", group.id).eq("person_id", id)); location.reload(); }
      catch (problem) { said.textContent = explain(problem); }
    };
    const people = members.map(({ person_id, people: p }, i) => {
      const row = el("li", { className: "who" }, face(p.name, i, p.photo), el("div", {}, el("b", {}, person_id === user ? `${p.name} (you)` : p.name),
        el("p", {}, [p.username && `@${p.username}`, p.mountain, LEVELS[p.level]].filter(Boolean).join(" · "))));
      if (mine && person_id !== user) {
        const remove = el("button", { type: "button", className: "remove" }, "Remove");
        remove.setAttribute("aria-label", `Remove ${p.name}`);
        remove.onclick = () => leave(person_id, `Remove ${p.name} from ${group.name}?`);
        row.append(remove);
      }
      return row;
    });
    const others = groups.filter(g => g !== group).map(g => {
      const a = el("a", { className: "row", href: "group.html" }, el("span", {}, g.name), el("span", { className: "arrow" }, "Open"));
      a.onclick = () => keepGroup({ id: g.id, name: g.name });
      return a;
    });
    const title = el("div", { className: "title" }, el("h1", {}, group.name));
    if (mine) title.append(el("a", { href: `group-new.html?rename=${group.id}` }, "Rename"));
    page.replaceChildren(title, el("p", { className: "place" }, members.length === 1 ? "Just you so far" : `${members.length} people`),
      copy, said, el("a", { className: "quiet", href: link }, "See what friends see"),
      el("h2", { className: "sub" }, "People"), el("ul", { className: "plain friends" }, ...people),
      el("p", { className: "place" }, "Being in a group doesn't share anyone's location."),
      el("div", { className: "folds" }, ...others, el("a", { className: "row", href: "group-new.html" }, el("span", {}, "Start another group"), el("span", { className: "arrow" }))));
    if (!mine) {
      const go = el("button", { type: "button", className: "quiet" }, "Leave group");
      go.onclick = () => leave(user, `Leave ${group.name}?`);
      page.append(go);
    }
  } catch (problem) { say(explain(problem)); }
})();
