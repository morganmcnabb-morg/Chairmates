// Votes, comments and photos on runs, shared by everyone at the mountain.
function talkAbout(id) {
  let talk = { votes: {}, comments: [] }, signedIn = false;
  const oops = el("p", { className: "oops", role: "alert" });
  const painters = [];
  const load = async () => {
    signedIn = !!(await session());
    if (signedIn) talk = check(await cloud.rpc("run_talk", { r: id }));
    painters.forEach(paint => paint());
  };
  const send = async (name, args) => {
    oops.textContent = "";
    try {
      if (!await session()) {
        if (!me().username) { location.href = "setup.html"; return false; }
        await signIn(me());
      }
      check(await cloud.rpc(name, args));
      await load();
      return true;
    } catch (error) {
      oops.textContent = /slow down/.test(error?.message) ? "That's a lot at once. Try again in a while." : "That didn't save. Check your connection and try again.";
      return false;
    }
  };
  const votes = target => talk.votes[target] || { up: 0, down: 0, mine: 0 };
  const voter = (target, label) => {
    const button = (v, sign, word) => {
      const b = el("button", { type: "button" });
      b.onclick = async () => { b.disabled = true; await send("vote_run", { r: id, t: target, v: votes(target).mine === v ? 0 : v }); b.disabled = false; };
      painters.push(() => {
        const n = votes(target)[v > 0 ? "up" : "down"];
        b.textContent = `${sign} ${n}`;
        b.setAttribute("aria-label", `${word}, ${n} ${n === 1 ? "vote" : "votes"}`);
        b.setAttribute("aria-pressed", String(votes(target).mine === v));
      });
      return b;
    };
    return el("div", { className: "vote" }, el("p", {}, label), button(1, "↑", "Good"), button(-1, "↓", "Bad"));
  };
  const photos = {}, asked = {};
  const talker = (target, name) => {
    const list = el("ul", { className: "comments" });
    painters.push(() => {
      const said = talk.comments.filter(c => c.target === target);
      list.replaceChildren(...said.map(c => {
        const words = el("span", {}, el("b", {}, c.who), ` ${c.body} `, el("small", {}, ago(c.at)));
        const li = el("li", {}, words);
        if (c.mine) li.append(el("button", { type: "button", "aria-label": "Delete your comment", onclick: () => send("delete_comment", { c: c.id }) }, "Delete"));
        if (c.photo) li.append(photos[c.id] ? el("img", { className: "snap", src: photos[c.id], alt: `Photo of ${name} from ${c.who}` }) : el("p", { className: "why" }, "Loading photo…"));
        return li;
      }));
      // Photos are only fetched for a run you open.
      const missing = said.filter(c => c.photo && !(c.id in photos)).map(c => c.id).join();
      if (missing && asked[target] !== missing) {
        asked[target] = missing;
        cloud.rpc("run_photos", { r: id, t: target }).then(check).then(found => { Object.assign(photos, found); painters.forEach(paint => paint()); }).catch(() => { delete asked[target]; });
      }
    });
    return [list, composer({ label: `Comment on ${name}`, placeholder: "How is it?", max: 200, send: ({ body, photo }) => send("comment_run", { r: id, t: target, b: body, p: photo }) }),
      el("p", { className: "fine" }, "Every skier here can see this for 48 hours.")];
  };
  // Adds something that redraws when votes or comments change, and draws it now.
  const build = make => { const from = painters.length, made = make(); painters.slice(from).forEach(paint => paint()); return made; };
  return { load, redraw: () => painters.forEach(paint => paint()), votes, voter, talker, build, oops, onChange: paint => painters.push(paint), comments: target => talk.comments.filter(c => c.target === target) };
}

// The card for one run: status, votes, photos and comments. Used by the group map.
function runCard(resort, talk) {
  const card = el("div", { className: "card", hidden: true }), made = new Map();
  const show = run => {
    card.hidden = !run;
    if (!run) return;
    if (!made.has(run.id)) made.set(run.id, talk.build(() => el("div", {},
      el("div", { className: "card-top" }, el("span", { className: `dot b-${isOpen(run) ? gradeOf(run)[0] : "shut"}` }), el("h2", {}, run.name),
        el("button", { type: "button", "aria-label": "Close", onclick: () => card.dispatchEvent(new Event("done")) }, "×")),
      talk.voter(run.id, isOpen(run) ? `Open · ${gradeOf(run)[1]}` : STATUS[run.status] || "Unknown"), ...talk.talker(run.id, run.name))));
    card.replaceChildren(made.get(run.id), talk.oops);
    card.scrollTop = 0;
  };
  return { card, show };
}
