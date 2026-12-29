// Your group's feed: posts, likes and comments that everyone in the group sees. Without a group, app.js shows sample days.
if (myGroup().id) (async () => {
  const group = myGroup(), page = document.getElementById("feed"), oops = el("p", { className: "oops", role: "alert" }), list = el("div");
  document.querySelector(".place").textContent = group.name;
  const photos = {}, seen = new IntersectionObserver(all => all.filter(x => x.isIntersecting).forEach(({ target }) => { seen.unobserve(target); fetchPhoto(target); }), { rootMargin: "400px" });
  const fetchPhoto = async box => {
    const { id } = box.dataset;
    try { photos[id] ??= check(await cloud.rpc("post_photo", { p: id })); box.replaceChildren(el("img", { className: "snap", src: photos[id], alt: "Photo from the day" })); }
    catch { box.textContent = "Photo didn't load."; }
  };
  const act = async (name, args) => {
    oops.textContent = "";
    try { check(await cloud.rpc(name, args)); await load(); return true; }
    catch (problem) { oops.textContent = /slow down/.test(problem?.message) ? "That's a lot at once. Try again in a while." : "That didn't save. Check your connection and try again."; return false; }
  };
  const names = l => l.length > 3 ? `${l.slice(0, 2).join(", ")} and ${l.length - 2} others` : new Intl.ListFormat("en-GB").format(l);
  const cards = new Map(); // kept so a redraw never wipes a comment you're typing
  const draw = (post, i) => {
    let c = cards.get(post.id);
    if (!c) {
      const like = el("button", { type: "button", className: "like" }), liked = el("p", { className: "why" }), said = el("ul", { className: "comments" });
      const top = el("div", { className: "who" }, face(post.who, i, post.face), el("div", {}, el("h2", {}, el("a", { className: "friend", href: post.mine ? "profile.html" : `profile.html?id=${post.person}` }, post.mine ? `${post.who} (you)` : post.who)), el("p", {}, `${post.mountain ? `${post.mountain} · ` : ""}${ago(post.at)}`)), like);
      const box = el("article", { className: "day" }, top, ...(post.body ? [el("p", { className: "note" }, post.body)] : []));
      if (post.day) {
        const { id, down, runs, mins, route } = post.day, stat = (n, word) => el("p", {}, el("b", {}, n), word);
        box.append(el("div", { className: "sums" }, stat(metres(down), "m down"), stat(runs, runs === 1 ? "run" : "runs"), stat(lasted(mins * 60e3), "out")));
        if (route) box.append(el("a", { className: "photo", href: `${post.mine ? "profile.html" : `profile.html?id=${post.person}`}#d-${id}` }, "See the route"));
      }
      if (post.photo) { const p = el("div", { className: "frame" }); p.dataset.id = post.id; box.append(p); seen.observe(p); }
      box.append(liked, said, composer({ label: `Comment on ${post.who}'s post`, placeholder: "Add a comment", max: 200, photos: false, send: ({ body }) => act("reply_post", { p: post.id, b: body }) }));
      if (post.mine) box.append(el("button", { type: "button", className: "photo", onclick: () => confirm("Delete this post?") && act("delete_post", { p: post.id }) }, "Delete post"));
      cards.set(post.id, c = { box, like, liked, said });
    }
    c.like.textContent = `${post.liked ? "Liked" : "Like"} · ${post.likes.length}`;
    c.like.setAttribute("aria-pressed", String(post.liked));
    c.like.onclick = () => act("like_post", { p: post.id, yes: !post.liked });
    c.liked.textContent = post.likes.length ? `Liked by ${names(post.likes)}` : "";
    c.said.replaceChildren(...post.replies.map(r => el("li", {}, el("span", {}, el("b", {}, r.who), ` ${r.body} `, el("small", {}, ago(r.at))),
      ...(r.mine ? [el("button", { type: "button", "aria-label": "Delete your comment", onclick: () => act("delete_reply", { c: r.id }) }, "Delete")] : []))));
    return c.box;
  };
  const load = async () => {
    const posts = check(await cloud.rpc("group_feed", { g: group.id }));
    const next = posts.map(draw);
    if (next.length !== list.children.length || next.some((b, i) => b !== list.children[i])) list.replaceChildren(...next);
    if (!posts.length) list.replaceChildren(el("p", { className: "empty" }, "No posts yet. Share the first one."));
  };
  page.append(el("section", { className: "share" }, el("h2", {}, "How was your day?"),
    composer({ label: "Share your ski day", placeholder: `Tell ${group.name}`, max: 500, send: ({ body, photo }) => act("add_post", { g: group.id, b: body, p: photo, m: me().mountain || null }) })), oops, list);
  try { await load(); } catch (problem) { list.replaceChildren(el("p", { className: "empty" }, /not in this group|not signed in/.test(problem?.message) ? "You're not in this group any more." : "Couldn't load the feed. Check your connection.")); }
  listen(group.id, { meet: meetUp(group).look, feed: load }); // new posts, likes and comments appear by themselves
})();
