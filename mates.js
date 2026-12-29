// Used on the homepage while your day runs, and on the group page.
// The resort map with your mates on it. Without anyone sharing it's still a map you can move and tap.
function liveMap(group, members, under, user, meet, changed = () => {}) {
  const share = el("button", { type: "button", className: "wide" }), note = el("p", { className: "said", role: "status" }), slot = el("div", { className: "map-slot" });
  const box = el("section", { className: "group-map" }, slot, share, note);
  const showShare = () => {
    const on = sharing()?.id === group.id;
    share.textContent = "Show me on the map";
    share.hidden = on; // the bar at the bottom has Stop
    note.textContent = on ? awayFrom ? `You're not at ${awayFrom} yet. ${group.name} will see you once you're there.` : `${group.name} sees roughly where you are until you stop, or stop your day.` : skiing() ? `Only ${group.name} will see you, and only roughly.` : "Start your day to see your mates on the map";
  };
  share.onclick = async () => {
    share.disabled = true;
    try {
      await startSharing({ id: group.id, name: group.name });
      try { localStorage.setItem(AGAIN, group.id); } catch {}
      await look();
    }
    catch (problem) { showShare(); note.textContent = problem?.code === 1 ? "Location is blocked. Allow it for Chairmates in your browser settings, then try again." : "Couldn't find your location. Go outside or try again. The map still works."; }
    share.disabled = false;
  };
  addEventListener("sharing", showShare);
  addEventListener("ski-day", showShare);
  showShare();
  let view, framed = false;
  const pins = new Map();
  const since = s => s < 45 ? "now" : `${Math.max(1, Math.round(s / 60))} min ago`;
  async function look() {
    const [spots, out] = await Promise.all([cloud.rpc("group_spots", { g: group.id }).then(check), cloud.rpc("group_riding", { g: group.id }).then(check)]);
    const found = new Map(spots.map(s => [s.id, s])), riding = new Set(out), stood = {};
    members.forEach(({ person_id: id, people: p }, i) => {
      const spot = found.get(id), row = under.get(id);
      if (row) {
        row.p.textContent = spot ? `${spot.place || "On the mountain"} · ${since(spot.age)}` : riding.has(id) ? "Riding" : row.usual;
        row.p.classList.toggle("open", riding.has(id));
      }
      if (!view) return;
      if (!spot) { pins.get(id)?.remove(); pins.delete(id); return; }
      if (!pins.has(id)) pins.set(id, L.marker([spot.lat, spot.lon], { icon: L.divIcon({ className: "" }), keyboard: false }).addTo(view.map));
      // Positions are rough, so mates on one lift often share a spot. They stand side by side.
      const beside = stood[[spot.lat, spot.lon]] = (stood[[spot.lat, spot.lon]] ?? -1) + 1;
      const html = el("div", { className: "mate" }, face(p.name, i, p.photo), el("b", {}, id === user ? "You" : p.name.trim().split(" ")[0]));
      pins.get(id).setLatLng([spot.lat, spot.lon]).setIcon(L.divIcon({ html, className: "", iconSize: [44, 44], iconAnchor: [22 - beside * 50, 22] })).setOpacity(spot.age > 120 ? .5 : 1);
    });
    if (view && spots.length && !framed) { framed = true; everyone(); }
    changed(riding, found);
  }
  // Moves the map so every mate, and the meeting point, is in view.
  function everyone() {
    const points = [...[...pins.values()].map(p => p.getLatLng()), ...(meet.point() ? [meet.point()] : [])];
    if (points.length) view.map.fitBounds(L.latLngBounds(points), { paddingTopLeft: [60, 50], paddingBottomRight: [70, 100], maxZoom: 15 });
  }
  const find = id => { if (!pins.has(id)) return; view.map.setView(pins.get(id).getLatLng(), Math.max(view.map.getZoom(), 15)); view.box.scrollIntoView({ block: "center", behavior: "smooth" }); };
  async function start() {
    const mountain = me().mountain;
    try {
      const resort = window.L && await loadResort(mountain);
      if (!resort) slot.append(el("p", { className: "why" }, mountain ? `There's no map for ${mountain} yet.` : "Add your home mountain to see its map."));
      else {
        const talk = talkAbout(resort.id), { card, show } = runCard(resort, talk);
        const choose = run => { if (meet.picking()) return; view.choose(run, !!run); show(run); if (run) card.querySelector(".vote").after(meet.here(run)); };
        view = resortMap(resort, choose, card);
        card.addEventListener("done", () => choose(null));
        slot.append(view.box, ...(resort.shapes ? [] : [el("p", { className: "why hint-tap" }, `Runs aren't drawn on the ${mountain} map yet.`)]));
        view.box.querySelector(".stage").append(share);
        view.start();
        meet.ready(resort, view.map);
        talk.load().catch(() => {});
      }
    } catch { slot.append(el("p", { className: "why" }, "The map didn't load. Check your connection.")); }
    await look().catch(() => {});
  }
  // A day that starts again shares again, if that's what you chose last time.
  const again = () => { try { if (skiing() && !sharing() && localStorage.getItem(AGAIN) === group.id) share.click(); } catch {} };
  return { box, start, look, find, again, resize: () => view?.map.invalidateSize() };
}
