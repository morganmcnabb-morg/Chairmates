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
    const label = s("text", { class: "rider", x, y: rider.add ? 138 : 167 }, rider.add || short(rider.name));
    const a = s("a", { href: rider.href, "aria-label": rider.label || rider.name }, s("rect", { x: x - 25, y: 42, width: 50, height: 130, fill: "transparent" }));
    if (rider.add) {
      if (rider.onclick) a.addEventListener("click", rider.onclick);
      a.append(s("circle", { class: "free", cx: x, cy: 76, r: 19 }), s("path", { class: "plus", d: `M${x - 7} 76h14M${x} 69v14` }), label);
      return a;
    }
    // A simple icon of someone sitting and facing you: jacket, lap over the seat edge, legs hanging, boots fixed to skis or a board.
    const dark = "#14262e", line = (d, stroke, width, more = {}) => s("path", { d, stroke, fill: "none", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", ...more });
    const ride = rider.ride === "snowboard"
      ? [line(`M${x - 19} 142Q${x - 16} 145 ${x - 11} 144.5L${x + 11} 141.5Q${x + 16} 141 ${x + 19} 137`, "#bd3b2b", 6)]
      : [[-6, 5], [6, 0]].map(([k, y]) => line(`M${x + k - 13} ${143 + y}L${x + k + 9} ${139 + y}Q${x + k + 12} ${138 + y} ${x + k + 13} ${135 + y}`, "#bd3b2b", 3.6));
    a.append(
      ...ride,
      line(`M${x - 6} 117V${rider.ride === "snowboard" ? 136 : 139}M${x + 6} 117V134`, dark, 8.5),
      s("rect", { x: x - 12, y: 103, width: 24, height: 18, rx: 8, fill: dark }),
      s("path", { d: `M${x - 13} 94Q${x - 13} 77 ${x} 77Q${x + 13} 77 ${x + 13} 94V106Q${x + 13} 111 ${x + 8} 111H${x - 8}Q${x - 13} 111 ${x - 13} 106Z`, fill: rider.tint }),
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
    ...([left, right].some(r => r && !r.add) ? [s("path", { class: "metal thin", d: "M-53 104H53" }),
      ...[[-26, left], [26, right]].filter(([, r]) => r && !r.add).flatMap(([x]) => [x - 10, x + 10].map(cx => s("circle", { cx, cy: 103.5, r: 4, fill: "#14262e" })))] : [])));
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
