// Mock-up of your group. Nobody can really join yet: that needs accounts and a database.
(() => {
  const group = myGroup();
  if (!group.name) return location.replace("group-new.html");
  document.querySelector(".brand").append(meLink());
  const invite = new URL(`join.html?${new URLSearchParams({ group: group.name, from: me().name || "A friend" })}`, location.href).href;

  const said = el("p", { className: "said" });
  said.setAttribute("role", "status");
  const copy = el("button", { type: "button", className: "wide" }, "Copy group link");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(invite);
      said.textContent = "Link copied. In this mock-up it only opens on this computer.";
    } catch { said.textContent = "Couldn't copy the link. Try again."; }
  };

  const count = el("p", { className: "place" }), list = el("ul", { className: "plain friends" });
  const person = (name, detail, tint, link) => {
    const face = el("div", { className: "face" }, [...name][0].toUpperCase());
    face.style.background = tint;
    face.setAttribute("aria-hidden", "true");
    return el("li", { className: "who" }, face, el("div", {}, el("b", {}, link ? friendLink(name) : name), el("p", {}, detail)));
  };
  const about = p => [p.mountain, LEVELS[p.level]].filter(Boolean).join(" · ");
  const sample = el("button", { type: "button", className: "quiet" });
  let full = false;
  const show = () => {
    const friends = full ? Object.entries(PEOPLE) : [];
    list.replaceChildren(person(me().name ? `${me().name} (you)` : "You", about(me()) || "You started this group", "#2c5871"),
      ...friends.map(([name, p]) => person(name, about(p), p.tint, true)));
    count.textContent = friends.length ? `${friends.length + 1} people · sample friends` : "Just you so far";
    sample.textContent = full ? "Hide sample friends" : "Show it with sample friends";
  };
  sample.onclick = () => { full = !full; show(); };
  show();

  document.getElementById("group").append(
    el("div", { className: "title" }, el("h1", {}, group.name), el("a", { href: "group-new.html" }, "Rename")),
    count, copy, said, el("a", { className: "quiet", href: invite }, "See what friends see"),
    el("h2", { className: "sub" }, "People"), list, sample,
    el("p", { className: "place" }, "Being in a group doesn't share anyone's location."));
})();
