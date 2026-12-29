// The mountain from the side, like the big board at the bottom of the lifts. Opens full screen from any resort map.
// Drawn on the phone's graphics chip from the same heights and colours as the flat map (terrain.js).
const HAZE = [226, 233, 246], WIDE = Math.PI / 4; // the colour far away, and how much the camera sees
const canTilt = () => typeof WebGL2RenderingContext !== "undefined";

// Loads the squares around a resort and joins them into one landscape. One unit is one height sample.
async function landscape(resort) {
  const { shapes } = resort, all = [...Object.values(shapes.lifts), ...Object.values(shapes.runs)].flat(2);
  const tx = (lon, z) => (lon + 180) / 360 * 2 ** z, ty = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z;
  let [s, w, n, e] = all.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [90, 180, -90, -180]);
  const more = Math.max(n - s, (e - w) * .7, .03) * .3;
  s -= more; n += more; w -= more * 1.4; e += more * 1.4;
  let z = 13, x0, y0, nx, ny;
  do { x0 = Math.floor(tx(w, z)); y0 = Math.floor(ty(n, z)); nx = Math.floor(tx(e, z)) - x0 + 1; ny = Math.floor(ty(s, z)) - y0 + 1; } while (nx * ny > 12 && z-- > 6);
  const N = 256, W = nx * N, H = ny * N, high = new Float32Array(W * H), size = Math.min(1024, Math.floor(3072 / Math.max(nx, ny)));
  const metres = 156543 * Math.cos((s + n) / 2 * Math.PI / 180) / 2 ** z;
  const squares = await Promise.all(Array.from({ length: nx * ny }, async (_, i) => {
    const X = x0 + i % nx, Y = y0 + Math.floor(i / nx);
    const [data, colours] = await Promise.all([picture(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${X}/${Y}.png`).then(pixels), picture(`https://tile.openstreetmap.org/${z}/${X}/${Y}.png`).then(pixels).catch(() => null)]);
    return { X, Y, i, high: metresHigh(data), colours };
  }));
  const paint = document.createElement("canvas"), pen = paint.getContext("2d"), one = document.createElement("canvas"), trees = [];
  paint.width = nx * size; paint.height = ny * size; one.width = one.height = size;
  for (const { X, Y, i, high: h, colours } of squares) {
    const a = i % nx, b = Math.floor(i / nx), at = (p, q) => p < 0 || q < 0 || p >= nx || q >= ny ? null : squares[q * nx + p].high;
    for (let r = 0; r < N; r++) high.set(h.subarray(r * N, r * N + N), (b * N + r) * W + a * N);
    snowTile(one, { x: X, y: Y, z }, h, colours, [at(a - 1, b), at(a + 1, b), at(a, b - 1), at(a, b + 1)], (c, r, tall, shade) => trees.push([a * N + c, b * N + r, tall, shade]));
    pen.drawImage(one, a * size, b * size);
    await new Promise(r => setTimeout(r)); // let the screen breathe between squares
  }
  const spot = ([lat, lon]) => [(tx(lon, z) - x0) * N, (ty(lat, z) - y0) * N];
  const tall = (x, y) => {
    x = Math.min(Math.max(x, 0), W - 1.001); y = Math.min(Math.max(y, 0), H - 1.001);
    const c = Math.floor(x), r = Math.floor(y), u = x - c, v = y - r, i = r * W + c;
    return ((high[i] * (1 - u) + high[i + 1] * u) * (1 - v) + (high[i + W] * (1 - u) + high[i + W + 1] * u) * v) / metres * 1.25; // a little taller than life, as painters do
  };
  // Runs and lifts, painted onto the snow.
  const k = size / N, line = (parts, colour, wide, dash = []) => { pen.strokeStyle = colour; pen.lineWidth = wide * k; pen.setLineDash(dash.map(d => d * k)); parts.forEach(l => { pen.beginPath(); l.forEach((p, i) => { const [x, y] = spot(p); pen[i ? "lineTo" : "moveTo"](x * k, y * k); }); pen.stroke(); }); };
  pen.lineJoin = pen.lineCap = "round";
  const thick = Math.max(1.3, Math.min(2.6, Math.hypot(tx(e, z) - tx(w, z), ty(n, z) - ty(s, z)) * N / 420));
  shapes.plainRuns.forEach(([dot, p]) => line([p], LOOKS[dot], thick * .7));
  const runs = resort.runs.filter(r => shapes.runs[r.id]), order = [...runs].sort((a, b) => isOpen(a) - isOpen(b));
  order.forEach(r => line(shapes.runs[r.id], gradeOf(r)[0] === "route" ? "#8a7a3a" : "#fff", thick * 1.9));
  order.forEach(r => line(shapes.runs[r.id], isShut(r) ? SHUT : gradeOf(r)[2], thick, isShut(r) ? [thick * 1.5, thick * 2] : []));
  shapes.plainLifts.forEach(p => line([p], LIFT, thick * .5));
  resort.lifts.forEach(l => line(shapes.lifts[l.id] || [], isShut(l) ? SHUT : LIFT, thick * .6));
  // From the bottom of the lifts to the top: the way the camera looks.
  let up = [0, 0];
  Object.values(shapes.lifts).flat().forEach(l => { const [a, b] = [spot(l[0]), spot(l.at(-1))], sign = tall(...b) > tall(...a) ? 1 : -1; up = [up[0] + sign * (b[0] - a[0]), up[1] + sign * (b[1] - a[1])]; });
  return { W, H, high, metres, paint, trees, spot, tall, turn: Math.hypot(...up) ? Math.atan2(up[0], -up[1]) : 0, points: all.map(spot) };
}

async function tiltView(resort, { pins, pick }) {
  const canvas = el("canvas", { tabIndex: 0 }), names = el("div", { className: "tilt-names" }), wait = el("p", { className: "tilt-wait", role: "status" }, "Painting the mountain…");
  canvas.setAttribute("aria-label", `${resort.mountain} from the side. Drag to move, pinch to zoom, twist to turn.`);
  const close = el("button", { type: "button", className: "grow" }, "Close"), sheet = el("div", { className: "tilt-run", hidden: true });
  const tool = (label, text, onclick) => { const b = el("button", { type: "button", onclick }, text); b.setAttribute("aria-label", label); return b; };
  const tools = el("div", { className: "tilt-tools", hidden: true });
  const credit = el("p", { className: "tilt-credit" }, "© OpenStreetMap, OpenSkiMap, Skimap, Tilezen terrain");
  const box = el("div", { className: "tilt", role: "dialog", "aria-label": `${resort.mountain} in 3D` }, canvas, names, tools, close, credit, sheet, wait);
  const before = document.activeElement, still = document.body.classList.contains("still"), off = new AbortController(), on = (t, k, f, o) => t.addEventListener(k, f, { signal: off.signal, ...o });
  let gl, timer, open = true;
  const shut = () => { if (!open) return; open = false; off.abort(); clearInterval(timer); gl?.getExtension("WEBGL_lose_context")?.loseContext(); box.remove(); document.body.classList.toggle("still", still); before?.focus({ preventScroll: true }); };
  close.onclick = shut;
  on(window, "keydown", e => { if (e.key === "Escape") { e.stopImmediatePropagation(); shut(); } }, { capture: true });
  document.body.append(box);
  document.body.classList.add("still");
  close.focus({ preventScroll: true });

  let land;
  try { land = await landscape(resort); }
  catch { wait.textContent = "The mountain didn't load. Check your connection and try again."; return; }
  if (!open) return;
  gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) { wait.textContent = "This phone can't show the 3D view. The flat map still works."; return; }
  on(canvas, "webglcontextlost", shut);
  const { W, H, spot, tall } = land;

  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${text}`); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, at: name => gl.getUniformLocation(p, name) };
  };
  const haze = `const vec3 HAZE = vec3(${HAZE.map(n => (n / 255).toFixed(3))}); float hazy(vec2 uv, float far) { vec2 e = min(uv, 1. - uv); return clamp(max(1. - smoothstep(0., .09, min(e.x, e.y)), smoothstep(.9, 2.6, far) * .75), 0., 1.); }`;
  const ground = program("in vec3 a; uniform mat4 m; uniform vec2 size; uniform float dist; out vec2 uv; out float far; void main() { gl_Position = m * vec4(a, 1.); uv = vec2(a.x, -a.y) / size; far = gl_Position.w / dist; }",
    `in vec2 uv; in float far; uniform sampler2D t; out vec4 o; ${haze} void main() { o = vec4(mix(texture(t, uv).rgb, HAZE, hazy(uv, far)), 1.); }`);
  const firs = program("in vec4 a; in float tone; uniform mat4 m; uniform vec2 size; uniform float dist, view, most, pixel; out float c; out vec2 uv; out float far; void main() { gl_Position = m * vec4(a.xyz, 1.); float s = min(a.w * view / gl_Position.w, most); gl_PointSize = max(s, 1.5); gl_Position.y += gl_Position.w * s * .9 * pixel; c = tone; uv = vec2(a.x, -a.y) / size; far = gl_Position.w / dist; }",
    `in float c; in vec2 uv; in float far; out vec4 o; ${haze} void main() { vec2 q = gl_PointCoord; if (abs(q.x - .5) > q.y * .36) discard; vec3 g = mix(vec3(.42, .52, .55), vec3(.22, .30, .36), c) * (q.x < .5 ? 1.12 : .88); o = vec4(mix(g, HAZE, hazy(uv, far)), 1.); }`);
  const buffer = (data, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
  const point = (p, name, n, b, stride, from) => { const at = gl.getAttribLocation(p.p, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, stride, from); };

  // The ground: a net of points lifted to their heights.
  const step = Math.max(W, H) / 340, GX = Math.round(W / step), GY = Math.round(H / step), net = new Float32Array(GX * GY * 3), faces = new Uint32Array((GX - 1) * (GY - 1) * 6);
  for (let r = 0, i = 0; r < GY; r++) for (let c = 0; c < GX; c++) { const x = c / (GX - 1) * W, y = r / (GY - 1) * H; net[i++] = x; net[i++] = -y; net[i++] = tall(x, y); }
  for (let r = 0, i = 0; r < GY - 1; r++) for (let c = 0; c < GX - 1; c++) { const a = r * GX + c; faces.set([a, a + GX, a + 1, a + 1, a + GX, a + GX + 1], i); i += 6; }
  const groundArray = gl.createVertexArray();
  gl.bindVertexArray(groundArray);
  point(ground, "a", 3, buffer(net), 0, 0);
  buffer(faces, gl.ELEMENT_ARRAY_BUFFER);
  const keep = Math.max(1, Math.ceil(land.trees.length / 45000)), planted = land.trees.filter((_, i) => i % keep === 0), wood = new Float32Array(planted.length * 5);
  planted.forEach(([x, y, size, dark], i) => wood.set([x, -y, tall(x, y), size * 1.15, dark], i * 5));
  const woodArray = gl.createVertexArray(), woodData = buffer(wood);
  gl.bindVertexArray(woodArray);
  point(firs, "a", 4, woodData, 20, 0);
  point(firs, "tone", 1, woodData, 20, 16);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, land.paint);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  land.paint.width = 0; // it's on the graphics chip now
  gl.enable(gl.DEPTH_TEST);

  // The camera looks at a point on the ground, from a distance, an angle above the horizon and a direction.
  const mid = i => { const all = land.points.map(p => p[i]).sort((a, b) => a - b); return (all[0] + all.at(-1)) / 2; };
  const cam = { x: mid(0), y: mid(1), turn: land.turn, lean: .5, dist: 100 }, SPAN = Math.max(W, H);
  let M = new Float32Array(16), eye = [0, 0, 0], wide = 1, high = 1, dpr = 1;
  const aim = () => {
    cam.x = Math.min(Math.max(cam.x, W * .08), W * .92); cam.y = Math.min(Math.max(cam.y, H * .08), H * .92);
    cam.lean = Math.min(Math.max(cam.lean, .22), 1.35); cam.dist = Math.min(Math.max(cam.dist, 45), SPAN * 3);
    const f0 = [Math.sin(cam.turn), Math.cos(cam.turn)], target = [cam.x, -cam.y, tall(cam.x, cam.y)], C = Math.cos(cam.lean), S = Math.sin(cam.lean);
    eye = [target[0] - f0[0] * C * cam.dist, target[1] - f0[1] * C * cam.dist, target[2] + S * cam.dist];
    if (eye[0] > 0 && eye[0] < W && -eye[1] > 0 && -eye[1] < H) eye[2] = Math.max(eye[2], tall(eye[0], -eye[1]) + 6); // never inside the mountain
    const d = target.map((t, i) => t - eye[i]), L = Math.hypot(...d), f = d.map(v => v / L), r = [f0[1], -f0[0], 0], u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const dot = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]), t = 1 / Math.tan(WIDE / 2), near = Math.max(1, cam.dist * .02), far = cam.dist + SPAN * 3, A = -(far + near) / (far - near), B = -2 * far * near / (far - near), sx = t * high / wide;
    M = new Float32Array([r[0] * sx, u[0] * t, -A * f[0], f[0], r[1] * sx, u[1] * t, -A * f[1], f[1], r[2] * sx, u[2] * t, -A * f[2], f[2], dot(r) * sx, dot(u) * t, -A * dot(f) + B, dot(f)]);
    // The sky starts where the landscape ends.
    const ways = [f0[0] > 0 ? (W - cam.x) / f0[0] : f0[0] < 0 ? -cam.x / f0[0] : Infinity, f0[1] > 0 ? cam.y / f0[1] : f0[1] < 0 ? (cam.y - H) / f0[1] : Infinity], reach = Math.min(...ways) * .97, end = place(cam.x + f0[0] * reach, cam.y - f0[1] * reach, tall(cam.x + f0[0] * reach, cam.y - f0[1] * reach));
    box.style.setProperty("--horizon", `${end ? Math.round(Math.max(0, Math.min(high, end.y))) : 0}px`);
  };
  const place = (x, y, z) => { const p = [x, -y, z], g = i => M[i] * p[0] + M[i + 4] * p[1] + M[i + 8] * p[2] + M[i + 12], w = g(3); return w <= 0 ? null : { x: (g(0) / w + 1) / 2 * wide, y: (1 - g(1) / w) / 2 * high, w }; };
  // Is there a mountain in the way?
  const hidden = (x, y, z) => { for (let i = 1; i < 48; i++) { const t = (i / 48) ** 1.6, X = x + (eye[0] - x) * t, Y = y + (-eye[1] - y) * t, Z = z + (eye[2] - z) * t; if (X < 0 || Y < 0 || X > W || Y > H) return false; if (tall(X, Y) > Z + 1) return true; } return false; };

  // Names, mates and the meeting flag stand on the ground as ordinary page elements.
  const { onRuns, onLifts } = namesOn(resort);
  let around = [], signs = [], people = [], stood = "";
  const sign = (n, lift) => { const [x, y] = spot(n.at), node = el("span", { className: `on-map is-${n.kind}${n.dot ? ` g-${n.dot}` : ""}`, hidden: true }, n.name); names.append(node); return { n, x, y, z: tall(x, y) + lift, node, half: Math.min(190, n.name.length * (n.kind === "town" ? 8.6 : 6.4) + 16) / 2 }; };
  const write = () => { signs.forEach(s => s.node.remove()); const towns = around.filter(a => a.kind === "town" && a.rank); signs = [...towns, ...around.filter(a => a.kind === "peak").slice(0, 60), ...onRuns, ...onLifts].filter(n => { const [x, y] = spot(n.at); return x > W * .04 && y > H * .04 && x < W * .96 && y < H * .96; }).map(n => sign(n, n.kind === "peak" ? 5 : 2)); };
  const stand = () => {
    const now = pins(), seen = now.map(p => [p.at, p.beside, p.faded]).join(";");
    if (seen === stood) return false; // nobody moved, so nothing to draw
    stood = seen;
    people.forEach(p => p.node.remove());
    people = now.map(({ at, html, beside, faded }) => { const [x, y] = spot(at), node = el("div", { className: "tilt-pin" }, html.cloneNode(true)); node.style.opacity = faded; names.append(node); return { x, y, z: tall(x, y), node, beside }; }).filter(p => p.x > 0 && p.y > 0 && p.x < W && p.y < H || p.node.remove());
    return true;
  };
  const choose = () => {
    const taken = [];
    people.forEach(p => { const at = place(p.x, p.y, p.z); if (at) taken.push({ x: at.x + p.beside, y: at.y - 25, w: 45, h: 32 }); });
    const close = cam.dist < SPAN * .75;
    for (const s of signs) {
      const at = place(s.x, s.y, s.z);
      const fits = at && taken.length < 45 && (close || !["run", "lift"].includes(s.n.kind)) && at.x > s.half + 4 && at.x < wide - s.half - 4 && at.y > 14 && at.y < high - 40 && !taken.some(t => Math.abs(t.x - at.x) < t.w + s.half && Math.abs(t.y - at.y) < t.h + 12) && !hidden(s.x, s.y, s.z);
      s.node.hidden = !fits;
      if (fits) taken.push({ x: at.x, y: at.y, w: s.half, h: 12 });
    }
  };
  const move = () => {
    for (const s of signs) if (!s.node.hidden) { const at = place(s.x, s.y, s.z); if (at) s.node.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%)`; else s.node.hidden = true; }
    for (const p of people) { const at = place(p.x, p.y, p.z); p.node.hidden = !at; if (at) p.node.style.transform = `translate(${(at.x + p.beside).toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-100%)`; }
  };
  let asked = 0, chosen = 0, later;
  const draw = () => {
    asked = 0;
    if (!open) return;
    aim();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = p => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.at("m"), false, M); gl.uniform2f(p.at("size"), W, H); gl.uniform1f(p.at("dist"), Math.max(cam.dist, SPAN * .5)); };
    use(ground);
    gl.bindVertexArray(groundArray);
    gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_INT, 0);
    use(firs);
    gl.uniform1f(firs.at("view"), canvas.height / 2 / Math.tan(WIDE / 2));
    gl.uniform1f(firs.at("most"), 60 * dpr);
    gl.uniform1f(firs.at("pixel"), 1 / canvas.height);
    gl.bindVertexArray(woodArray);
    gl.drawArrays(gl.POINTS, 0, planted.length);
    clearTimeout(later);
    if (performance.now() - chosen > 160) { chosen = performance.now(); choose(); } else later = setTimeout(() => { if (open) { choose(); move(); } }, 170);
    move();
  };
  const redraw = () => { asked ||= requestAnimationFrame(draw); };
  const measure = () => { wide = box.clientWidth; high = box.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr); redraw(); };
  on(window, "resize", measure);

  // Drag to move. Two fingers: pinch to zoom, twist to turn, slide up or down to tilt.
  const fingers = new Map();
  let from, last, moved = 0;
  const pan = (dx, dy) => { const k = cam.dist * 2 * Math.tan(WIDE / 2) / high, a = -dx * k, b = dy * k / Math.max(Math.sin(cam.lean), .45), s = Math.sin(cam.turn), c = Math.cos(cam.turn); cam.x += a * c + b * s; cam.y += a * s - b * c; };
  const pair = () => { const [a, b] = [...fingers.values()]; return { gap: Math.hypot(a.x - b.x, a.y - b.y) || 1, angle: Math.atan2(b.y - a.y, b.x - a.x), y: (a.y + b.y) / 2 }; };
  on(canvas, "pointerdown", e => { try { canvas.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) { from = e; moved = 0; } else { moved = 99; if (fingers.size === 2) last = pair(); } });
  on(canvas, "pointermove", e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 1) { if (moved < 6) return; if (e.shiftKey || e.buttons === 2) { cam.turn += dx * .006; cam.lean += dy * .005; } else pan(dx, dy); }
    else if (fingers.size === 2) { const now = pair(); let twist = now.angle - last.angle; twist = Math.atan2(Math.sin(twist), Math.cos(twist)); cam.dist *= last.gap / now.gap; cam.turn -= twist; cam.lean += (now.y - last.y) * .004; last = now; }
    redraw();
  });
  const lift = e => { fingers.delete(e.pointerId); if (e.type === "pointerup" && !fingers.size && moved < 6) tap(e.clientX - box.getBoundingClientRect().left, e.clientY - box.getBoundingClientRect().top); };
  on(canvas, "pointerup", lift);
  on(canvas, "pointercancel", lift);
  on(canvas, "contextmenu", e => e.preventDefault());
  on(canvas, "wheel", e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * .0015); redraw(); }, { passive: false });
  // Buttons glide, unless the phone asks for less movement.
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const glide = change => { const a = { ...cam }, b = { ...cam, ...change }, t0 = performance.now(); const go = () => { if (!open) return; const t = calm ? 1 : Math.min(1, (performance.now() - t0) / 450), s = t * t * (3 - 2 * t); for (const k in change) cam[k] = a[k] + (b[k] - a[k]) * s; redraw(); if (t < 1) requestAnimationFrame(go); }; go(); };
  tools.append(tool("Zoom in", "+", () => glide({ dist: cam.dist / 1.6 })), tool("Zoom out", "−", () => glide({ dist: cam.dist * 1.6 })), tool("Turn", "↻", () => glide({ turn: cam.turn + Math.PI / 4 })));
  on(canvas, "keydown", e => { const go = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (go) { e.preventDefault(); pan(...go); redraw(); } });

  // Tap a run for its name and whether it's open.
  const runs = resort.runs.filter(r => resort.shapes.runs[r.id]).map(run => ({ run, parts: resort.shapes.runs[run.id].map(l => l.map(p => { const [x, y] = spot(p); return [x, y, tall(x, y)]; })) }));
  const tap = (x, y) => {
    let best, gap = 24;
    for (const { run, parts } of runs) for (const l of parts) for (let i = 1; i < l.length; i++) {
      const a = place(...l[i - 1]), b = place(...l[i]);
      if (!a || !b) continue;
      const vx = b.x - a.x, vy = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1))), d = Math.hypot(a.x + vx * t - x, a.y + vy * t - y);
      if (d < gap && !hidden(l[i][0], l[i][1], l[i][2] + 1)) { gap = d; best = run; }
    }
    sheet.hidden = !best;
    if (best) sheet.replaceChildren(dotOf(best), el("div", {}, el("b", {}, best.name), el("span", {}, `${gradeOf(best)[1]} · ${statusOf(best)}`)), el("button", { type: "button", onclick: () => { shut(); pick(best); } }, "Photos and votes"));
  };

  measure();
  aim();
  // Step back until every run fits.
  for (let i = 0; i < 60; i++) { aim(); if (land.points.every(([x, y]) => { const p = place(x, y, tall(x, y)); return p && p.x > wide * .05 && p.x < wide * .95 && p.y > high * .14 && p.y < high * .88; })) break; cam.dist *= 1.07; }
  write(); stand(); draw();
  wait.remove();
  tools.hidden = false;
  timer = setInterval(() => { if (!document.hidden && stand()) redraw(); }, 5000); // saves battery: a still picture costs nothing
  namesAround(resort).then(list => { if (open) { around = list; write(); chosen = 0; redraw(); } }).catch(() => {});
}
