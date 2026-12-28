// The homepage chairlift: you in the middle chair, your group around you, and a free seat to invite someone.
const lift = (() => {
  const s = (tag, props = {}, ...kids) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(props)) node.setAttribute(k, v);
    node.append(...kids);
    return node;
  };
  const TINTS = ["#0b6e69", "#8a3b12", "#5a3d8a", "#334455"];
  const short = name => { const first = name.trim().split(/\s+/)[0]; return first.length > 8 ? `${first.slice(0, 7)}…` : first; };

  // One seat, drawn around x. rider: { name, href, tint, photo } or { add, href } or nothing.
  function seat(x, rider) {
    if (!rider) return s("g");
    const label = s("text", { class: "rider", x, y: rider.add ? 138 : 165 }, rider.add || short(rider.name));
    const a = s("a", { href: rider.href, "aria-label": rider.label || rider.name }, s("rect", { x: x - 25, y: 42, width: 50, height: 130, fill: "transparent" }));
    if (rider.add) {
      if (rider.onclick) a.addEventListener("click", rider.onclick);
      a.append(s("circle", { class: "free", cx: x, cy: 76, r: 19 }), s("path", { class: "plus", d: `M${x - 7} 76h14M${x} 69v14` }), label);
      return a;
    }
    // Sitting: slim body against the backrest, facing uphill, knees bent over the seat, skis hanging, a hand on the bar.
    const limb = (d, width) => s("path", { d, fill: "none", stroke: rider.tint, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" });
    a.append(
      s("path", { class: "skis", d: `M${x - 7} 143L${x + 19} 137q3-1 3.5-4M${x - 3} 148L${x + 23} 142q3-1 3.5-4` }),
      s("g", { opacity: .75 }, limb(`M${x - 4} 111L${x + 8} 112L${x + 7} 137`, 6.5)),
      limb(`M${x - 5} 113L${x + 12} 115L${x + 11} 141`, 7),
      limb(`M${x - 4} 86L${x - 5} 111`, 11),
      limb(`M${x - 2} 88L${x + 4} 99L${x + 13} 103`, 4.5),
      s("circle", { cx: x, cy: 62, r: 19.5, fill: "#f8fbfc" }), s("circle", { cx: x, cy: 62, r: 18, fill: rider.tint }));
    a.append(rider.photo ? s("image", { href: rider.photo, x: x - 18, y: 44, width: 36, height: 36, "clip-path": "url(#round)", preserveAspectRatio: "xMidYMid slice" })
      : s("text", { class: "initial", x, y: 68 }, [...(rider.initial || rider.name)][0].toUpperCase()), label);
    return a;
  }
  // A chair hanging from the cable at 0,0. Riders sit in front of the seat, behind the safety bar.
  const chair = (x, left, right, i) => s("g", { transform: `translate(${x} ${cable(x)})` }, s("g", { class: "sway", style: `animation-delay:${-i * 1.7}s` },
    s("path", { class: "metal", d: "M-9 2L9-3", "stroke-width": 8 }),
    s("path", { class: "metal", d: "M0 0V30M-53 118V48Q-53 30-35 30H35Q53 30 53 48V118" }),
    s("path", { class: "metal thin", d: "M-53 72H53" }),
    s("path", { class: "metal", d: "M-53 118H53" }),
    seat(-26, left), seat(26, right),
    ...([left, right].some(r => r && !r.add) ? [s("path", { class: "metal thin", d: "M-53 104H53" })] : [])));
  const cable = x => 290 - x * .53;

  // you, others: riders. Before you start your day, your own seat is empty. invite: where the free seat goes.
  return (you, others, invite) => {
    const seats = others.slice(0, 4).map((r, i) => ({ tint: TINTS[i], ...r }));
    const more = others.length - 3;
    if (others.length > 4) seats[3] = { add: `${more} more`, label: `See ${more} more people`, href: "group.html" };
    const add = { add: "Add", label: "Invite someone", href: invite };
    const at = i => seats[i] || (i === seats.length ? add : null);
    return s("svg", { class: "lift-scene", viewBox: "0 0 375 430" },
      s("clipPath", { id: "round", clipPathUnits: "objectBoundingBox" }, s("circle", { cx: .5, cy: .5, r: .5 })),
      s("path", { fill: "#e3eff4", d: "M-700 440V330L-420 200L-160 350L40 235L190 345L330 250L560 380L800 210L1100 440Z" }),
      s("path", { fill: "#f8fbfc", d: "M-700 440V400L-300 330L-60 400L110 335L260 400L430 320L700 410L1100 350V440Z" }),
      s("path", { class: "metal", d: `M-700 ${cable(-700)}L1100 ${cable(1100)}`, "stroke-width": 2.5 }),
      chair(305, at(1), at(2), 0),
      chair(190, you.add ? you : { ...you, tint: "#2c5871" }, at(0), 1),
      chair(75, at(3), others.length === 4 ? add : null, 2));
  };
})();
