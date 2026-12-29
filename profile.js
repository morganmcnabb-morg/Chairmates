// Crops to a small square and redraws it, which also strips the location phones hide in photos.
async function shrink(file) {
  const image = await createImageBitmap(file), side = Math.min(image.width, image.height);
  const canvas = el("canvas", { width: 256, height: 256 }), draw = canvas.getContext("2d");
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, 256, 256);
  draw.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
  let quality = .85, photo;
  do { photo = canvas.toDataURL("image/jpeg", quality); quality -= .15; } while (photo.length > 90000 && quality > .2);
  return photo;
}

// profile.html is you. profile.html?who=Noor is a friend (sample people for now).
(() => {
  const asked = new URLSearchParams(location.search), who = asked.get("who");
  if (/^[0-9a-f-]{36}$/.test(asked.get("id") || "")) return matePage(asked.get("id"));
  const mine = !who, person = mine ? me() : PEOPLE[who];
  const page = document.getElementById("profile");

  if (mine && !(person.name && person.mountain && person.level)) return location.replace("setup.html");
  if (!person || (who && !Object.hasOwn(PEOPLE, who))) {
    page.append(el("h1", {}, "We can't find that person"), el("p", { className: "place" }, el("a", { href: "feed.html" }, "Back to the feed")));
    return;
  }

  const name = mine ? person.name : who;
  document.title = `${name} · Chairmates`;
  const days = mine ? [] : DAYS.filter(d => d.who === who);
  const down = days.reduce((sum, d) => sum + totals(d, RESORTS[d.resort]).down, 0);
  const runs = days.reduce((sum, d) => sum + d.runs.length, 0);
  const listed = person.country && person.country !== "Somewhere else";
  const stat = (n, label) => el("p", {}, el("b", {}, metres(n)), label);

  const face = el("div", { className: "face" }, inCircle(name, person.photo));
  if (person.tint) face.style.background = person.tint;
  face.setAttribute("aria-hidden", "true");

  // Your own circle opens the photo picker.
  const pick = el("input", { type: "file", accept: "image/*", hidden: true });
  const said = el("p", { className: "said" });
  said.setAttribute("role", "status");
  const add = el("button", { type: "button", className: "photo" });
  const remove = el("button", { type: "button", className: "photo" }, "Remove");
  const circle = mine ? el("button", { type: "button", className: "own" }, face) : face;
  const showPhoto = () => {
    face.replaceChildren(inCircle(name, person.photo));
    add.textContent = person.photo ? "Change photo" : "Add a photo";
    circle.setAttribute("aria-label", add.textContent);
    remove.hidden = !person.photo;
  };
  const savePhoto = async photo => {
    said.textContent = "";
    const next = { ...me(), photo };
    try { localStorage.setItem("chairmates-profile", JSON.stringify(next)); }
    catch { said.textContent = "There's no room to save that photo on this device."; return; }
    person.photo = photo;
    showPhoto();
    try { if (await session()) await signIn(next); } // only once you have an account; otherwise it's sent when you make a group
    catch { said.textContent = "Saved here, but your groups can't see it yet. Open your group to try again."; }
  };
  pick.onchange = async () => {
    const file = pick.files[0];
    pick.value = "";
    if (!file) return;
    try { await savePhoto(await shrink(file)); }
    catch { said.textContent = "That photo couldn't be opened. Try a JPEG or PNG."; }
  };
  if (mine) {
    circle.onclick = add.onclick = () => pick.click();
    remove.onclick = () => savePhoto(null);
    showPhoto();
  }

  page.append(
    el("div", { className: "person" }, circle, el("div", {}, el("h1", {}, name),
      ...(person.username ? [el("p", {}, `@${person.username}`)] : []),
      el("p", {}, person.mountain + (listed ? `, ${person.country}` : "")), el("p", {}, LEVELS[person.level] || ""))),
    ...(mine ? [el("div", { className: "photos" }, add, remove, pick), said] : []),
    el("div", { className: "sums" }, stat(days.length, days.length === 1 ? "ski day" : "ski days"), stat(runs, runs === 1 ? "run" : "runs"), stat(down, "m down")));

  if (mine) {
    const born = person.birthday ? new Date(`${person.birthday}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "Add";
    const row = (step, label, value) => el("li", {}, el("a", { href: `setup.html?edit#${step}` }, el("span", {}, label), el("span", {}, value)));
    page.append(el("div", { className: "folds" }, fold("Edit your details", "", el("ul", { className: "plain edit" },
      row("name", "Name", person.name), row("username", "Username", person.username ? `@${person.username}` : "Add one"), row("birthday", "Birthday, only you see this", born),
      row("mountain", "Home mountain", person.mountain), row("level", "Comfort level", LEVELS[person.level])))));
    // Wipes the account from the database, then everything on this device.
    const wipe = el("button", { type: "button", className: "quiet danger" }, "Delete my data"), told = el("p", { className: "oops", role: "alert" });
    wipe.onclick = async () => {
      if (!confirm("Delete your account and everything in it? Your profile, photos, posts, comments, votes, ski days and location are wiped. Groups you own pass to another member. This can't be undone.")) return;
      wipe.disabled = true;
      told.textContent = "";
      try {
        if (await session()) {
          const { error } = await cloud.rpc("delete_me");
          if (error && !(await cloud.auth.getUser()).error) throw error; // an account that is already gone counts as deleted
          await cloud.auth.signOut({ scope: "local" }).catch(() => {});
        }
        await window.forgetCopy?.(); // the local preview keeps a copy too
        for (const store of [localStorage, sessionStorage]) Object.keys(store).filter(k => /^(chairmates|ski-|sb-)/.test(k)).forEach(k => store.removeItem(k));
        for (const reg of await navigator.serviceWorker?.getRegistrations().catch(() => []) || []) await reg.unregister().catch(() => {});
        for (const name of await window.caches?.keys().catch(() => []) || []) if (name.startsWith("chairmates-")) await caches.delete(name).catch(() => {});
        location.replace("welcome.html");
      } catch { told.textContent = "Nothing was deleted on this device. Check your connection and try again."; wipe.disabled = false; }
    };
    page.append(wipe, told);
  }
  if (mine) {
    const list = el("div");
    page.querySelector(".sums").after(list);
    list.append(el("p", { className: "empty" }, "Your first ski day will appear here."));
    session().then(s => s && showDays(s.user.id, true, page.querySelector(".sums"), list)).catch(() => {});
    return;
  }
  page.append(...(days.length ? days.map(card)
    : [el("p", { className: "empty" }, `${name} hasn't shared a ski day yet.`)]));
})();
