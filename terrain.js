// The mountain itself, painted like a European piste map: white snow, blue shadows, trees and lakes.
// Heights: Terrain Tiles (Tilezen/Mapzen and others). Woods and lakes: read from OpenStreetMap's own map colours.
const picture = src => new Promise((good, bad) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => good(i); i.onerror = bad; i.src = src; });
const pixels = image => {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(image, 0, 0, 256, 256);
  return x.getImageData(0, 0, 256, 256).data;
};
const blend = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);

const metresHigh = data => { const h = new Float32Array(256 * 256); for (let i = 0; i < h.length; i++) h[i] = data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768; return h; };
// beside: the heights of the squares left, right, above and below, where they're loaded, so shadows carry on across the edges.
function snowTile(canvas, { x, y, z }, high, colours, beside = [], plant) {
  const N = 256, out = new ImageData(N, N), wood = new Uint8Array(N * N), dark = new Float32Array(N * N);
  const [west, east, north, south] = beside, own = (r, c) => high[r * N + c];
  const height = (r, c) => !high ? 0 : c < 0 ? west ? west[r * N + N - 1] : 2 * own(r, 0) - own(r, 1) : c >= N ? east ? east[r * N] : 2 * own(r, N - 1) - own(r, N - 2)
    : r < 0 ? north ? north[(N - 1) * N + c] : 2 * own(0, c) - own(1, c) : r >= N ? south ? south[c] : 2 * own(N - 1, c) - own(N - 2, c) : own(r, c);
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / 2 ** z))), metres = 156543 * Math.cos(lat) / 2 ** z;
  const SNOW = [255, 255, 255], FLAT = [238, 241, 250], SHADE = [128, 143, 189], ROCK = [122, 121, 148], WOOD = [176, 189, 204], LAKE = [104, 148, 190];
  // Water that's wide enough to be a lake. Streams would only show as broken dashes.
  const wet = new Uint8Array(N * N);
  if (colours) for (let i = 0; i < N * N; i++) wet[i] = Math.abs(colours[i * 4] - 170) < 9 && Math.abs(colours[i * 4 + 1] - 211) < 9 && Math.abs(colours[i * 4 + 2] - 223) < 9;
  const lake = (r, c) => { if (!wet[r * N + c]) return false; let n = 0, all = 0; for (let a = Math.max(r - 3, 0); a <= Math.min(r + 3, N - 1); a++) for (let b = Math.max(c - 3, 0); b <= Math.min(c + 3, N - 1); b++) { all++; n += wet[a * N + b]; } return n > all * .45; };
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const i = r * N + c;
    const dx = (height(r, c + 1) - height(r, c - 1)) / (2 * metres) * 1.6, dy = (height(r + 1, c) - height(r - 1, c)) / (2 * metres) * 1.6;
    // Sunlight from the top left, as on printed maps.
    const light = (dx + dy + 1.4) / Math.hypot(dx, dy, 1) / 2, flat = .7;
    dark[i] = Math.min(1, Math.max(0, (flat - light) / flat));
    let colour = light >= flat ? blend(FLAT, SNOW, Math.min(1, (light - flat) / .2)) : blend(FLAT, SHADE, Math.min(1, dark[i] * 1.15));
    const steep = Math.hypot(dx, dy) / 1.6;
    if (steep > 1) colour = blend(colour, ROCK, Math.min(.6, (steep - 1) * .9));
    if (colours) {
      const [R, G, B] = [colours[i * 4], colours[i * 4 + 1], colours[i * 4 + 2]];
      if (G > R + 18 && G > B + 28 && R < 192) { wood[i] = 1; colour = blend(colour, WOOD, .6); }
      else if (lake(r, c)) colour = LAKE;
    }
    out.data.set([...colour, 255], i * 4);
  }
  const small = document.createElement("canvas");
  small.width = small.height = N;
  small.getContext("2d").putImageData(out, 0, 0);
  const pen = canvas.getContext("2d"), S = canvas.width / N;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(small, 0, 0, canvas.width, canvas.width);
  // Little fir trees wherever there's woodland. Always in the same place, so they don't jump about.
  for (let r = 2; r < N; r += 3) for (let c = 1; c < N - 2; c += 3) {
    const seed = Math.sin((x * 256 + c) * 12.9898 + (y * 256 + r) * 78.233) * 43758.5453, chance = seed - Math.floor(seed);
    const cx = c + Math.round(chance * 2), i = r * N + cx;
    if (!wood[i] || chance > .85) continue;
    if (plant) { plant(cx, r + 1, 2.8 + chance * 1.6, Math.min(1, dark[i] * 1.4 + (chance - .4) * .3)); continue; } // the 3D view stands them up itself
    const tall = (2.8 + chance * 1.6) * S, px = cx * S, py = (r + 1) * S;
    pen.fillStyle = dark[i] > .3 ? "#3d5160" : chance > .4 ? "#6b8389" : "#536c74";
    pen.beginPath(); pen.moveTo(px, py - tall); pen.lineTo(px + tall * .36, py); pen.lineTo(px - tall * .36, py); pen.fill();
  }
}

const snowMap = shapes => {
  const Snow = L.GridLayer.extend({ createTile(at, done) {
    const canvas = document.createElement("canvas"), n = 2 ** (at.z - 1), x = ((at.x % n) + n) % n, z = at.z - 1, y = at.y;
    canvas.width = canvas.height = 1024;
    if (y < 0 || y >= n) { setTimeout(() => done(null, canvas)); return canvas; }
    const read = url => picture(url).then(pixels).catch(() => null);
    Promise.all([read(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`), read(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`)])
      .then(([data, colours]) => { const high = data && metresHigh(data); canvas.snow = { at: { x, y, z }, high, colours }; snowTile(canvas, canvas.snow.at, high, colours); done(null, canvas); }).catch(problem => done(problem, canvas));
    return canvas;
  } });
  const layer = new Snow({ tileSize: 512, minZoom: 2, maxZoom: 17, maxNativeZoom: 16, attribution: `© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>${shapes ? ', <a href="https://openskimap.org">OpenSkiMap</a>, <a href="https://skimap.org">Skimap</a>' : ""}, <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">terrain</a>` });
  // Once every square in view is there, shade each again together with its neighbours.
  layer.on("load", () => {
    const all = Object.values(layer._tiles).map(t => t.el).filter(c => c.snow?.high), name = (z, x, y) => `${z}/${x}/${y}`;
    const found = new Map(all.map(c => [name(c.snow.at.z, c.snow.at.x, c.snow.at.y), c.snow.high]));
    all.forEach(c => {
      const { at: { x, y, z }, high, colours } = c.snow, beside = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => found.get(name(z, x + a, y + b)));
      const now = beside.map(b => b ? 1 : 0).join("");
      if (now === "0000" || c.snow.beside === now) return;
      c.snow.beside = now;
      snowTile(c, c.snow.at, high, colours, beside);
    });
  });
  return layer;
};

// Villages and summits around the resort, from OpenStreetMap. Kept for a month: mountains don't move.
async function namesAround({ id, mountain, at, shapes }) {
  const KEY = "chairmates-names-4";
  try { const k = JSON.parse(localStorage.getItem(KEY)); if (k?.id === id && Date.now() - k.at < 30 * 24 * HOUR) return k.list; } catch {}
  const all = shapes ? [...Object.values(shapes.lifts), ...Object.values(shapes.runs)].flat(2) : [], spots = all.length ? all : [[at[0] - .05, at[1] - .07], [at[0] + .05, at[1] + .07]];
  const edge = (i, way) => (spots.reduce((m, p) => way > 0 ? Math.max(m, p[i]) : Math.min(m, p[i]), spots[0][i]) + way * .02).toFixed(3);
  const area = [edge(0, -1), edge(1, -1), edge(0, 1), edge(1, 1)];
  if (area[2] - area[0] > .7 || area[3] - area[1] > 1) return []; // too big an area to ask for
  const ask = `[out:json][timeout:15];(node["name"]["place"~"^(town|village|hamlet)$"](${area});node["name"]["ele"]["natural"="peak"](${area}););out tags center 500;`;
  const { elements } = await fetched(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(ask.replace("out tags center", "out body"))}`);
  const RANK = { town: 5e4, village: 4e4, hamlet: 0 };
  const list = elements.map(({ lat, lon, tags }) => { const ele = parseInt(tags.ele) || 0; return tags.natural ? { at: [lat, lon], name: `${tags.name.slice(0, 40)} ${ele} m`, kind: "peak", rank: 1e4 + ele } : { at: [lat, lon], name: `${tags.name.slice(0, 40).toUpperCase()}${ele ? ` ${ele} m` : ""}`, kind: "town", rank: RANK[tags.place] && RANK[tags.place] + (mountain.includes(tags.name) ? 2e4 : 0) + (ele ? 5e3 : 0) }; })
    .sort((a, b) => b.rank - a.rank).slice(0, 150);
  try { localStorage.setItem(KEY, JSON.stringify({ id, at: Date.now(), list })); } catch {}
  return list;
}

// Run and lift names, and where each one goes.
function namesOn({ shapes, lifts, runs }) {
  const middle = parts => { const l = parts.reduce((a, b) => b.length > a.length ? b : a); return l[Math.floor(l.length / 2)]; };
  const said = new Set();
  const once = x => !said.has(x.name) && said.add(x.name);
  const onRuns = !shapes ? [] : runs.filter(r => shapes.runs[r.id]?.length && once(r)).map(r => ({ at: middle(shapes.runs[r.id]), name: r.name, kind: "run", dot: isShut(r) ? "shut" : gradeOf(r)[0], from: 13 }));
  const onLifts = !shapes ? [] : lifts.filter(l => shapes.lifts[l.id]?.length && once(l)).map(l => { const line = shapes.lifts[l.id][0], a = line[0], b = line.at(-1); return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], name: l.name.replace(/^\S+ • /, ""), kind: "lift", from: 13.5 }; });
  return { onRuns, onLifts };
}

// Writes names on the map, most important first, and leaves out any that would overlap.
function nameMap(map, resort) {
  const layer = L.layerGroup().addTo(map);
  let around = [];
  const { onRuns, onLifts } = namesOn(resort);
  const draw = () => {
    layer.clearLayers();
    const zoom = map.getZoom(), size = map.getSize(), taken = [], towns = around.filter(a => a.kind === "town" && a.rank), rest = around.filter(a => !towns.includes(a));
    const room = zoom < 13 ? 9 : 60;
    for (const n of [...towns, ...rest.slice(0, zoom < 13 ? 12 : 80), ...onRuns, ...onLifts]) {
      if (zoom < (n.from || 0) || taken.length >= room) continue;
      const p = map.latLngToContainerPoint(n.at), w = Math.min(190, n.name.length * (n.kind === "town" ? 8.6 : 6.4) + 16) / 2, h = 11;
      if (p.x < w || p.y < h || p.x > size.x - w || p.y > size.y - h) continue;
      if (taken.some(t => Math.abs(t.x - p.x) < t.w + w && Math.abs(t.y - p.y) < 24)) continue;
      taken.push({ x: p.x, y: p.y, w });
      const html = el("span", { className: `on-map is-${n.kind}${n.dot ? ` g-${n.dot}` : ""}` }, n.name);
      L.marker(n.at, { icon: L.divIcon({ html, className: "", iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: -1000 }).addTo(layer);
    }
  };
  map.on("moveend resize", draw);
  draw();
  namesAround(resort).then(list => { around = list; draw(); }).catch(() => {});
}
