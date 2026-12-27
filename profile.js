// profile.html is you. profile.html?who=Noor is a friend (sample people for now).
(() => {
  const who = new URLSearchParams(location.search).get("who");
  const mine = !who, person = mine ? me() : PEOPLE[who];
  const page = document.getElementById("profile");

  if (mine && !(person.name && person.birthday && person.mountain && person.level)) return location.replace("setup.html");
  if (!person || (who && !Object.hasOwn(PEOPLE, who))) {
    page.append(el("h1", {}, "We can't find that person"), el("p", { className: "place" }, el("a", { href: "feed.html" }, "Back to the feed")));
    return;
  }

  const name = mine ? person.name : who;
  document.title = `${name} · Chairmates`;
  const days = mine ? [] : DAYS.filter(d => d.who === who); // nothing records your own days yet
  const down = days.reduce((sum, d) => sum + totals(d, RESORTS[d.resort]).down, 0);
  const runs = days.reduce((sum, d) => sum + d.runs.length, 0);
  const listed = person.country && person.country !== "Somewhere else";
  const stat = (n, label) => el("p", {}, el("b", {}, metres(n)), label);

  const face = el("div", { className: "face" }, [...name][0].toUpperCase());
  if (person.tint) face.style.background = person.tint;
  face.setAttribute("aria-hidden", "true");

  page.append(
    el("div", { className: "person" }, face, el("div", {}, el("h1", {}, name),
      ...(person.username ? [el("p", {}, `@${person.username}`)] : []),
      el("p", {}, person.mountain + (listed ? `, ${person.country}` : "")), el("p", {}, LEVELS[person.level] || ""))),
    el("div", { className: "sums" }, stat(days.length, days.length === 1 ? "ski day" : "ski days"), stat(runs, runs === 1 ? "run" : "runs"), stat(down, "m down")));

  if (mine) {
    const born = new Date(`${person.birthday}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const row = (step, label, value) => el("li", {}, el("a", { href: `setup.html?edit#${step}` }, el("span", {}, label), el("span", {}, value)));
    page.append(el("div", { className: "folds" }, fold("Edit your details", "", el("ul", { className: "plain edit" },
      row("name", "Name", person.name), row("username", "Username", person.username ? `@${person.username}` : "Add one"), row("birthday", "Birthday, only you see this", born),
      row("mountain", "Home mountain", person.mountain), row("level", "Comfort level", LEVELS[person.level])))));
  }
  page.append(...(days.length ? days.map(card)
    : [el("p", { className: "empty" }, mine ? "Your first ski day will appear here." : `${name} hasn't shared a ski day yet.`)]));
})();
