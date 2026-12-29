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

  let beat = 0;
  // One seat, drawn around x. rider: { name, href, tint, photo } or { add, href } or nothing.
  function seat(x, rider) {
    if (!rider) return s("g");
    const label = s("text", { class: "rider", x, y: rider.add ? 138 : 167 }, rider.add || rider.start || short(rider.name));
    const a = s("a", { href: rider.href, "aria-label": rider.label || rider.name }, s("rect", { x: x - 25, y: 42, width: 50, height: 130, fill: "transparent" }));
    if (rider.onclick) a.addEventListener("click", rider.onclick);
    if (rider.add) {
      a.append(s("circle", { class: "free", cx: x, cy: 76, r: 19 }), s("path", { class: "plus", d: `M${x - 7} 76h14M${x} 69v14` }), label);
      return a;
    }
    // An icon, not a person: a round face, one solid seated shape in one colour, and skis or a board under the feet.
    const line = (d, stroke, width) => s("path", { d, stroke, fill: "none", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" });
    const fill = rider.tint, leg = (left, low) => s("rect", { x: x + left, y: 112, width: 10, height: low - 112, rx: 5, fill });
    const ski = (k, y) => line(`M${x + k - 18} ${y + 3}L${x + k + 13} ${y - 3}Q${x + k + 17} ${y - 4} ${x + k + 18} ${y - 8}`, "#14262e", 3.8);
    // Each foot dangles with its own ski; on a board both feet move together.
    const feet = rider.ride === "snowboard" ? [s("g", { class: "foot" }, line(`M${x - 20} 141Q${x - 17} 145 ${x - 12} 145H${x + 12}Q${x + 17} 145 ${x + 20} 141`, "#14262e", 6), leg(-11.5, 142), leg(1.5, 142))]
      : [s("g", { class: "foot" }, ski(-3, 143), leg(-11.5, 142)), s("g", { class: "foot other" }, ski(5, 135), leg(1.5, 136))];
    const head = s("g", { class: "head" }, s("circle", { cx: x, cy: 62, r: 20.5, fill: "#dbe8ef" }), s("circle", { cx: x, cy: 62, r: 18, fill }),
      rider.photo ? s("image", { href: rider.photo, x: x - 18, y: 44, width: 36, height: 36, "clip-path": "url(#round)", preserveAspectRatio: "xMidYMid slice" })
        : s("text", { class: "initial", x, y: 68 }, [...(rider.initial || rider.name)][0].toUpperCase()));
    // Faded and still until the ride starts. Everyone moves in their own time.
    const icon = s("g", { class: rider.start || rider.away ? "icon" : "icon riding", opacity: rider.start || rider.away ? .4 : 1, style: `--late:${-(beat++ * 1.3)}s` }, ...feet,
      s("path", { d: `M${x} 83C${x + 9} 84 ${x + 14} 90 ${x + 14} 98V116Q${x + 14} 123 ${x + 7} 123H${x - 7}Q${x - 14} 123 ${x - 14} 116V98C${x - 14} 90 ${x - 9} 84 ${x} 84Z`, fill }), head);
    a.append(icon, label);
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
    beat = 0;
    const seats = others.slice(0, 4).map((r, i) => ({ tint: TINTS[i], ...r }));
    const more = others.length - 3;
    if (others.length > 4) seats[3] = { add: `${more} more`, label: `See ${more} more people`, href: "group.html" };
    const add = { add: "Add", label: "Invite someone", href: invite };
    const at = i => seats[i] || (i === seats.length ? add : null);
    return s("svg", { class: "lift-scene", viewBox: "0 60 375 370" },
      s("clipPath", { id: "round", clipPathUnits: "objectBoundingBox" }, s("circle", { cx: .5, cy: .5, r: .5 })),
      s("path", { fill: "#e3eff4", d: "M-700 440V330L-420 200L-160 350L40 235L190 345L330 250L560 380L800 210L1100 440Z" }),
      s("path", { fill: "#f8fbfc", d: "M-700 440V400L-300 330L-60 400L110 335L260 400L430 320L700 410L1100 350V440Z" }),
      s("path", { class: "metal", d: `M-700 ${cable(-700)}L1100 ${cable(1100)}`, "stroke-width": 2.5 }),
      chair(305, at(1), at(2), 0),
      chair(190, you.add ? you : { ...you, tint: "#2c5871" }, at(0), 1),
      chair(75, at(3), others.length === 4 ? add : null, 2));
  };
})();
