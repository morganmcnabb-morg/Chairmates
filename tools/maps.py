"""Builds maps/ from open data. Run it rarely: OpenSkiData allows one download a day.

  python3 -I tools/maps.py <data folder> download   # about 1 GB unpacked, takes a few minutes
  python3 -I tools/maps.py <data folder> build      # about a minute

Runs, lifts and ski areas: OpenSkiData / OpenSkiMap.org, (c) OpenStreetMap contributors (ODbL), Skimap.org,
Who's On First, (c) Mapterhorn. Which resorts have a live report: LiftRadar (CC BY 4.0).
maps/resorts/verbier.json and st-anton.json were drawn and checked by hand. This script never touches them."""
import collections, hashlib, json, math, os, pathlib, pickle, re, sys, unicodedata, urllib.request

APP = pathlib.Path(__file__).resolve().parent.parent
DATA = pathlib.Path(sys.argv[1])
BY_HAND = {"verbier", "st-anton"}
FILES = {f"{f}.geojson": f"https://tiles.openskimap.org/geojson/{f}.geojson" for f in ("ski_areas", "lifts", "runs")} | {"live.json": "https://liftradar.eu/json/index.json"}
CODES = {"at": "Austria", "fr": "France", "it": "Italy", "no": "Norway", "ch": "Switzerland", "de": "Germany", "se": "Sweden", "pl": "Poland", "cz": "Czechia", "sk": "Slovakia",
         "fi": "Finland", "es": "Spain", "si": "Slovenia", "gr": "Greece", "ro": "Romania", "bg": "Bulgaria", "ba": "Bosnia and Herzegovina", "gb": "United Kingdom", "ad": "Andorra", "rs": "Serbia", "li": "Liechtenstein"}
GRADE = {"novice": "novice", "easy": "easy", "intermediate": "intermediate", "advanced": "difficult", "expert": "expert", "extreme": "expert", "freeride": "freeride"}
SHORT = {"novice": "n", "easy": "e", "intermediate": "i", "difficult": "d", "expert": "x", "freeride": "f", None: ""}
KIND = {"chair_lift": "Chairlift", "platter": "Platter", "magic_carpet": "Magic carpet", "drag_lift": "Drag lift", "t-bar": "T-bar", "gondola": "Gondola", "rope_tow": "Rope tow",
        "cable_car": "Cable car", "funicular": "Funicular", "railway": "Railway", "j-bar": "J-bar"}


def bare(s):
    s = s.translate(str.maketrans({"ø": "o", "Ø": "O", "ß": "ss", "ł": "l", "Ł": "L", "æ": "ae", "Æ": "AE", "đ": "d", "ı": "i", "’": "'", "`": "'"}))
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()

def slug(s, size=60):
    """Letters, digits and dashes only. Names in other alphabets get a short code made from the name."""
    out = re.sub(r"[^a-z0-9]+", "-", bare(s)).strip("-")
    letters = [c for c in bare(s) if c.isalpha()]
    if letters and sum(c.isascii() for c in letters) < .6 * len(letters):
        out = f"{out[:size - 9]}-{hashlib.md5(s.encode()).hexdigest()[:8]}".strip("-")
    return out[:size].strip("-") or hashlib.md5(s.encode()).hexdigest()[:8]

latin = lambda s: all(not c.isalpha() or unicodedata.name(c, "").startswith("LATIN") for c in s)
def nice(name):
    """One readable name out of 'ニセコユナイテッド, Niseko United'."""
    parts = [p.strip() for p in re.split(r"[,;]| / ", name) if p.strip()]
    good = [p for p in parts if latin(p) and re.search("[A-Za-z]{2}", p)]
    if good and len(good) < len(parts): return good[0]
    inside = re.match(r"^([^()]*)\(([^()]*)\)$", name)
    if inside and not latin(inside[1]) and latin(inside[2]): return inside[2].strip()
    words = [w for w in name.split() if latin(w)]
    if not latin(name) and len(words) > 1 and re.search("[A-Za-z]{3}", " ".join(words)): return " ".join(words).strip(" -–")
    return re.sub(r"\s+", " ", name).strip()

def fit(name, size=40):
    """Sign-up keeps 40 characters."""
    if len(name) <= size: return name
    for cut in (r"\s*\(.*", r"\s+[–-]\s+.*", r"\s*[,;/].*"):
        name = re.sub(cut, "", name) or name
        if len(name) <= size: return name
    return name[:size].rsplit(" ", 1)[0].rstrip(" -–,")


def rows(file):
    with open(DATA / file) as f:
        for line in f:
            i = line.find('{"geometry"')
            if i >= 0 and len(line) > 30: yield json.loads(line[i:].strip().rstrip(","))

def read():
    """Keeps only named, operating downhill areas and what belongs to them."""
    kept = DATA / "kept.pickle"
    if kept.exists() and kept.stat().st_mtime > (DATA / "runs.geojson").stat().st_mtime: return pickle.loads(kept.read_bytes())
    live = lambda p: p.get("status") in (None, "operating")
    areas = {a["properties"]["id"]: a["properties"] for a in rows("ski_areas.geojson") if live(a["properties"]) and a["properties"].get("name") and "downhill" in (a["properties"].get("activities") or [])}
    inside = {a: ([], []) for a in areas}
    for n, file in enumerate(("lifts.geojson", "runs.geojson")):
        for x in rows(file):
            p, g = x["properties"], x["geometry"]
            if not live(p) or p.get("access") == "private" or (n and "downhill" not in (p.get("uses") or [])): continue
            c = g["coordinates"]
            lines = {"LineString": lambda: [c], "MultiLineString": lambda: c, "Polygon": lambda: [c[0]], "MultiPolygon": lambda: [q[0] for q in c]}[g["type"]]()
            if not n and len(lines[0][0]) > 2 and lines[0][0][2] > lines[0][-1][2]: lines = [l[::-1] for l in lines]  # lifts run from the bottom up
            item = dict(name=p.get("name"), ref=p.get("ref"), grade=GRADE.get(p.get("difficulty")) if n else None, kind=KIND.get(p.get("liftType"), "Lift"), flat="Polygon" in g["type"], tall=[q[2] for l in lines for q in (l[0], l[-1]) if len(q) > 2], lines=[[q[:2] for q in l] for l in lines if len(l) > 1])
            for s in p.get("skiAreas") or []:
                if s["properties"]["id"] in inside: inside[s["properties"]["id"]][n].append(item)
    kept.write_bytes(pickle.dumps((areas, inside)))
    return areas, inside


def simple(line, off=5):
    """Drops points that move the line by less than 5 metres."""
    ky = 111320; kx = ky * math.cos(math.radians(line[0][1])); q = [(x * kx, y * ky) for x, y in line]; keep = {0, len(q) - 1}; todo = [(0, len(q) - 1)]
    while todo:
        a, b = todo.pop(); (ax, ay), (bx, by) = q[a], q[b]; dx, dy = bx - ax, by - ay; size = dx * dx + dy * dy; far = at = 0
        for i in range(a + 1, b):
            t = max(0, min(1, ((q[i][0] - ax) * dx + (q[i][1] - ay) * dy) / size)) if size else 0
            d = math.hypot(q[i][0] - ax - t * dx, q[i][1] - ay - t * dy)
            if d > far: far, at = d, i
        if far > off: keep.add(at); todo += [(a, at), (at, b)]
    return [line[i] for i in sorted(keep)]

def pack(line):
    """Encoded polyline, five decimals. resort.js unpacks it."""
    out = []; la = lo = 0
    for x, y in simple(line):
        y, x = round(y * 1e5), round(x * 1e5)
        for d in (y - la, x - lo):
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 32: out.append(chr((32 | d & 31) + 63)); d >>= 5
            out.append(chr(d + 63))
        la, lo = y, x
    return "".join(out)

def near(a, b):
    ends = lambda lines: [l[i] for l in lines for i in (0, len(l) // 2, -1)]
    pa, pb = ends(a), ends(b); k = math.cos(math.radians(pa[0][1]))
    return any(math.hypot((x - u) * k, y - v) * 111320 < 700 for x, y in pa for u, v in pb)

def named(items, word):
    """Joins the pieces of one run. The same name far away on another slope stays separate."""
    groups = collections.defaultdict(list)
    for x in items:
        name = nice(x["name"]) if x["name"] else f"{word or x['kind']} {x['ref']}" if x["ref"] else None
        if name: groups[name[:80], x["grade"]].append(x)
    found = []
    for (name, grade), pieces in groups.items():
        pieces = [x for x in pieces if not x["flat"]] or pieces
        joined = []
        for x in pieces:
            new = dict(name=name, grade=grade, ref=x["ref"], lines=x["lines"][:])
            for old in [j for j in joined if near(j["lines"], x["lines"])]:
                new["lines"] += old["lines"]; new["ref"] = new["ref"] or old["ref"]; joined.remove(old)
            joined.append(new)
        found += joined
    seen = set()
    for x in sorted(found, key=lambda x: (x["name"], str(x["grade"]), -max(p[1] for l in x["lines"] for p in l))):
        base = key = "map-" + slug(x["name"]); n = 1
        while key in seen: n += 1; key = f"{base}-{n}"
        seen.add(key); x["id"] = key
    return found

def draw(areas, lifts, runs):
    """One resort's map file, plus what is needed to find it. Needs at least one lift and one run."""
    if any(not r["flat"] for r in runs): runs = [r for r in runs if not r["flat"] or r["name"]]
    lifts, runs = [x for x in lifts if x["lines"]], [x for x in runs if x["lines"]]
    if not lifts or not runs: return None
    points = [p for x in lifts + runs for l in x["lines"] for p in l]
    heights = [h for x in lifts + runs for h in x["tall"]]
    mid = lambda i: round(sorted(p[i] for p in points)[len(points) // 2], 4)
    A, B = named(lifts, None), named(runs, "Run")
    row = lambda x, *more: [x["id"], x["name"], *more, [pack(l) for l in x["lines"]]] + ([x["ref"]] if x["ref"] else [])
    doc = dict(signs=areas[0].get("runConvention") or "europe", at=[mid(1), mid(0)], high=round(max(heights)) if heights else None, low=round(min(heights)) if heights else None,
        lifts=[row(x) for x in A], runs=[row(x, SHORT[x["grade"]]) for x in B],
        plainLifts=[pack(l) for x in lifts if not (x["name"] or x["ref"]) for l in x["lines"]], plainRuns=[[SHORT[x["grade"]], pack(l)] for x in runs if not (x["name"] or x["ref"]) for l in x["lines"]])
    lat, lon = [p[1] for p in points], [p[0] for p in points]
    return doc, dict(lifts=len(lifts), named=len(B), box=(min(lat), min(lon), max(lat), max(lon)))


def countries(p):
    return list(dict.fromkeys(c for q in p.get("places") or [] if (c := q["localized"]["en"].get("country"))))

def words(s): return {w for w in re.split(r"[^\w]+", bare(s)) if len(w) > 2} - {"ski", "resort", "area", "skigebiet", "skiarena", "the", "les", "san", "sankt", "skisenter", "alpinsenter", "station", "mountain", "bergbahnen", "skilift", "skilifte", "domaine", "skiable", "saint", "del", "della", "und", "bei", "von", "val"}

def away(box, lat, lon):
    return math.hypot(max(box[0] - lat, 0, lat - box[2]), max(box[1] - lon, 0, lon - box[3]) * math.cos(math.radians(lat))) * 111.3

def build():
    areas, inside = read()
    links = json.loads((APP / "tools/links.json").read_text())
    known, drawn = {}, {}
    taken = set(BY_HAND)
    def add(key, ids):
        made = draw([areas[i] for i in ids], *(list({id(x): x for i in ids for x in inside[i][n]}.values()) for n in (0, 1)))
        if made: drawn[key] = made
        return bool(made)
    order = sorted(areas, key=lambda a: (-len(inside[a][1]), a))
    for i in order:
        p = areas[i]; lands = countries(p)
        if not lands or not all(inside[i]): continue
        name = nice(p["name"]); key = slug(f"{lands[0]}-{name}", 70)
        if key in taken:
            region = next((q["localized"]["en"].get("region") for q in p["places"]), None)
            if not region: continue
            name = f"{name} ({region})"; key = slug(f"{lands[0]}-{name}", 70)
            if key in taken: continue
        if add(key, [i]): taken.add(key); known[key] = dict(name=name, all=p["name"], lands=lands, id=i)
    for key, parts in links["join"].items():
        if not add(key, [known[k]["id"] for k in parts]): raise SystemExit(f"{key}: nothing to draw")
        known[key] = dict(name=None, all="", lands=[], id=None)

    # Which map shows each live report: the hand-checked link, otherwise the closest area with a similar name or size.
    places = collections.defaultdict(dict); used = collections.defaultdict(set); live = json.loads((DATA / "live.json").read_text())["resorts"]; weather = {}
    grid = collections.defaultdict(list)
    for k, m in known.items():
        if m["id"]:
            b = drawn[k][1]["box"]
            for y in range(math.floor(b[0] - .05), math.floor(b[2] + .05) + 1):
                for x in range(math.floor(b[1] - .05), math.floor(b[3] + .05) + 1): grid[y, x].append(k)
    def closest(r):
        lat, lon = r["location"]["lat"], r["location"]["lon"]; mine = words(" ".join([r["name"], *(r.get("aliases") or [])])); total = (r.get("lifts") or {}).get("total"); best = (0, None)
        for k in grid[math.floor(lat), math.floor(lon)]:
            km = away(drawn[k][1]["box"], lat, lon)
            if km > 2.5: continue
            same = len(mine & words(known[k]["all"])); size = 1 - min(1, abs(math.log(max(1, drawn[k][1]["lifts"]) / total)) / math.log(3)) if total else .3
            if not same and (km > .5 or size < .5): continue
            score = 1.5 * min(same, 2) + 1.5 * size - km / 3 + .1
            if score > best[0]: best = (score, k)
        return best[1]
    def put(land, name, key, report=None, other=None):
        name = fit(name)
        if name in places[land]:
            if places[land][name][:2] == [key, report]: return
            region = fit(f"{name[:26].strip()} ({slug(str(report or key)).split('-', 1)[-1][:10]})")
            if region in places[land]: return
            name = region
        places[land][name] = [key, report, other]
        if key: used[land].add(key)
        if report: weather.setdefault(report, key)
    checked = {}
    for land, names in links["offered"].items():
        for name, (key, report) in names.items():
            if key and key not in known and key not in BY_HAND: raise SystemExit(f"{name}: no map called {key}")
            m = known.get(key)
            put(land, name, key, report, m and m["name"] and nice(m["name"]) != name and nice(m["name"]) or None)
            if report: checked[report] = key
    for r in sorted(live, key=lambda r: (-((r.get("lifts") or {}).get("total") or 0), r["id"])):
        report = f"{r['country']}/{r['id']}"
        if report in checked or r["country"] not in CODES or not r.get("location"): continue
        put(CODES[r["country"]], nice(r["name"]), closest(r), report, ", ".join((r.get("aliases") or [])[:3]) or None)
    for k, m in known.items():
        for land in m["lands"]:
            if k not in used[land] and k not in links["hide"]: put(land, m["name"], k)

    out = APP / "maps"; (out / "resorts").mkdir(parents=True, exist_ok=True); (out / "places").mkdir(exist_ok=True)
    needed = {key for names in places.values() for key, *_ in names.values() if key}
    dump = lambda path, data: path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    for old in (out / "resorts").glob("*.json"):
        if old.stem not in needed | BY_HAND: old.unlink()
    for k in needed - BY_HAND: dump(out / "resorts" / f"{k}.json", drawn[k][0])
    for old in (out / "places").glob("*.json"): old.unlink()
    lands = {}
    for land, names in sorted(places.items()):
        lands[land] = slug(land)
        dump(out / "places" / f"{slug(land)}.json", {n: v if v[2] else v[:2] if v[1] else v[:1] for n, v in sorted(names.items(), key=lambda x: bare(x[0]))})
    (APP / "places.js").write_text("// Countries with ski areas, and the file that lists them. Made by tools/maps.py.\nconst PLACES = " + json.dumps(lands, ensure_ascii=False, indent=1) + ";\n", "utf-8")

    # What the server needs for the weather: where each resort is. Resorts without a live report get an "xm/" id, a code no country uses.
    spots = {f"{r['country']}/{r['id']}": r["location"] for r in live if r.get("location")}; server = []
    for report, key in weather.items():
        if report not in spots: continue
        doc = drawn[key][0] if key in drawn else {}
        server.append([report, spots[report]["lat"], spots[report]["lon"], doc.get("high"), doc.get("low")])
    for k in sorted(needed - BY_HAND):
        if len(k) <= 80: server.append([f"xm/{k}", *drawn[k][0]["at"], drawn[k][0]["high"], drawn[k][0]["low"]])
    dump(out / "server.json", server)
    size = sum(f.stat().st_size for f in out.rglob("*.json"))
    total = sum(map(len, places.values())); reports = [v for names in places.values() for v in names.values() if len(v) > 1 and v[1]]
    print(f"{total} names in {len(places)} countries, {len(needed)} maps, {size / 1e6:.1f} MB. Live reports: {len(reports)}, {sum(1 for v in reports if v[0])} with a map.")


if sys.argv[2:] == ["download"]:
    DATA.mkdir(parents=True, exist_ok=True)
    for file, url in FILES.items():
        ask = urllib.request.Request(url, headers={"User-Agent": "chairmates-maps/1.0", "Accept-Encoding": "gzip"})
        with urllib.request.urlopen(ask, timeout=60) as answer, open(DATA / f"{file}.part", "wb") as f:
            import gzip, shutil
            shutil.copyfileobj(gzip.GzipFile(fileobj=answer) if answer.headers.get("Content-Encoding") == "gzip" else answer, f)
        os.replace(DATA / f"{file}.part", DATA / file)
elif sys.argv[2:] == ["build"]: build()
else: raise SystemExit(__doc__)
