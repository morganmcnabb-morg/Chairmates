"""Draws icon.svg: a gondola in wobbly ink with a loose red wash. Change SEED for a different hand."""
import math, random, os
SEED = 11
R = random.Random(SEED)
INK, RED, DEEP, BLUE, PAPER = "#1b2a31", "#e0453c", "#b92d2a", "#8fc1da", "#fbfaf5"

def curve(pts, closed=False, n=22):
    """Smooth line through the points (Catmull-Rom)."""
    m, out = len(pts), []
    at = (lambda i: pts[i % m]) if closed else (lambda i: pts[max(0, min(m - 1, i))])
    for i in range(m if closed else m - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2*b[j] + (c[j]-a[j])*t + (2*a[j]-5*b[j]+4*c[j]-d[j])*t*t + (3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in (0, 1)))
    out.append(pts[0] if closed else pts[-1])
    return out

def wobble(pts, amt):
    p = [R.uniform(0, 6.3) for _ in range(4)]
    return [(x + amt*(math.sin(i*.11+p[0]) + .5*math.sin(i*.31+p[1])), y + amt*(math.sin(i*.13+p[2]) + .5*math.sin(i*.27+p[3]))) for i, (x, y) in enumerate(pts)]

def path(pts, fill, extra=""):
    return f'<path fill="{fill}" {extra} d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + 'Z"/>'

def stroke(pts, w, color=INK, amt=3.5, taper=True):
    """A pen line: a thin shape whose width swells and thins like real pressure."""
    pts = wobble(pts, amt); n = len(pts); a, b = [], []; ph = R.uniform(0, 6)
    for i, (x, y) in enumerate(pts):
        x0, y0 = pts[max(0, i-1)]; x1, y1 = pts[min(n-1, i+1)]
        l = math.hypot(x1-x0, y1-y0) or 1
        k = w/2 * (.85 + .25*math.sin(i*.09+ph))
        if taper: k *= min(1, .35 + 6*min(i, n-1-i)/n)
        a.append((x - (y1-y0)/l*k, y + (x1-x0)/l*k)); b.append((x + (y1-y0)/l*k, y - (x1-x0)/l*k))
    return path(a + b[::-1], color)

shell = [(300, 372), (512, 356), (724, 372), (806, 480), (836, 630), (800, 790), (716, 884), (512, 896), (308, 884), (224, 790), (188, 630), (218, 480)]
out = [f'<rect width="1024" height="1024" fill="{PAPER}"/>']
# red wash, printed slightly off the ink like a loose watercolour
wash = wobble(curve([(x + 20, y + 14) for x, y in shell], True), 7)
out.append(path(wash, RED))
out.append('<g clip-path="url(#c)">' + "".join(stroke(curve([(560 + i*52, 930), (640 + i*52, 800), (700 + i*52, 670)]), 20, DEEP, 5) for i in range(5)) + "</g>")
# glass
glass = curve([(262, 462), (512, 448), (762, 462), (790, 560), (792, 648), (512, 658), (232, 648), (234, 560)], True)
out.append(path(wobble(glass, 4), PAPER))
for x in (300, 420, 590, 706):
    out.append(stroke([(x + 44 - i*1.9, 494 + i*3.1) for i in range(42)], 24, BLUE, 3))
# ink
out.append(stroke(curve([(-40, 236), (300, 204), (700, 158), (1064, 112)]), 24, taper=False))
out.append(stroke(curve([(420, 190), (512, 178), (612, 168)]), 62, amt=3))
out.append(stroke(curve([(520, 180), (500, 240), (478, 296), (512, 362)]), 36))
out.append(stroke(curve(shell, True), 32, amt=5))
out.append(stroke(curve([(x + R.uniform(-9, 9), y + R.uniform(-9, 9)) for x, y in shell[3:11]]), 13, amt=6))
out.append(stroke(curve(glass[::22], True), 22, amt=4))
for x, bend in ((362, -10), (512, 0), (662, 10)):
    out.append(stroke(curve([(x, 446), (x + bend, 640), (x, 880)]), 24 if x == 512 else 18))
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="Chairmates: sketch of a red gondola">'
       f'<defs><clipPath id="c">{path(wash, "#000")}</clipPath></defs>' + "\n".join(out) + "</svg>\n")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "icon.svg"), "w").write(svg)
