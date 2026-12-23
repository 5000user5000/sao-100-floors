"""Build mist.glb and mist_low.glb: the mist isles after the accepted sheets ($F024_WORK_DIR/concept-mist/isles.png
and plan.png). Willow isle in the middle, north, west and east isles, three timber bridges 2.6 m clear between their
rails, a small pier to the south and three bell buoys.

blender -b --factory-startup --python-exit-code 1 -P scripts/build_floor_024_mist.py

The origin is the middle of the group, (1850, 950) on the floor map, at the water line. +X is east and +Y north in
Blender (glTF +X and -Z). The game lowers the model by 1.65 m (mist-isles.js), so the turf and the decks, at DECK here, lie
at the walking height of 0.8 m above the lake. Outlines, bridges and pier come from world/shapes.json, where people walk.
The buoys are their own nodes (Buoy_A..C) on one mesh, so the game can let them bob.
mist_low.glb has the same nodes with fewer willow cards and plain bridges, for far away.
The plume grass and the rocks (floor_024_mist_props.py) are single models in mist.glb, near and `_Low`; mist-isles.js sets
them out where world/shapes.json has them."""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import floor_024_lakeworks as lw  # noqa: E402
import floor_024_mist_props as props  # noqa: E402
from floor_024_lakeworks import Geo, box, cylinder, lathe, rope_path, trim_uv, rgb, tau  # noqa: E402

DECK = 2.445          # 5 mm under the walking height, so that the road boards of the game lie on top
BOARDS = .5           # the tone of the rails and of the long bridges beside them
TUCK = .02            # the turf runs this far below the boards that end on it
CLEAR = 2.6           # between the rails, which the game draws
CENTRE = np.array([1850, 950])
shapes = json.loads((lw.root / "docs/demos/floor-024/world/shapes.json").read_text(encoding="utf-8"))
ISLES = {"Willow": shapes["places"]["mist-isles"]["outline"]}
CROSSINGS = {}  # from, to; both ends lie on the land, the pier ends over the water
for _name in ("West", "East", "North", "Pier"):
    _spur = shapes["spurs"]["mist-" + _name.lower()]
    CROSSINGS["Pier_South" if _name == "Pier" else "Bridge_" + _name] = [np.array(p) - CENTRE for p in _spur["points"]]
    if _name != "Pier":
        ISLES[_name] = _spur["stops"][0]["polygon"]
ISLES = {k: np.array(v) - CENTRE for k, v in ISLES.items()}
BUOYS = {"Buoy_A": (-13, -22), "Buoy_B": (0, -26), "Buoy_C": (13, -22)}
WILLOW_AT = (3.5, 2.8)
PINES = {"North": (-2.2, 23.6), "West": (-36.5, 2.0)}
out_dir = lw.root / "docs/demos/floor-024"


# ---------- the shape of an isle ----------

def turf(g, name, low):
    """Level over the whole outline people walk in, then a rounded bank down into the lake."""
    ring = ISLES[name]
    if not low:
        ring = np.array([p for a, b in zip(ring, np.roll(ring, -1, 0)) for p in (a, (a + b) / 2)])
    middle = ring.mean(0)
    if (np.cross(ring - middle, np.roll(ring, -1, 0) - middle) < 0).any():
        ring = ring[::-1]
    n = len(ring)
    out = lw.unit(ring - middle)
    turn = np.arctan2(out[:, 1], out[:, 0]) + len(name)
    wob = 1 + .3 * np.sin(3 * turn) + .2 * np.sin(5 * turn + 1) + (0 if low else .15 * np.sin(11 * turn))
    grid = [np.c_[middle + (ring - middle) * .6, np.full(n, DECK - TUCK)], np.c_[ring, np.full(n, DECK - TUCK)]]
    for far, z in ((.28, DECK - .2), (.62, 1.75), (1.0, .9)):
        grid.append(np.c_[ring + out * far * wob[:, None], np.full(n, z)])
    s = 1 / 5.0
    shade = [1.0, .95, .84, .66, .4]
    centre = np.array([*middle, DECK - TUCK])

    run = np.r_[0, np.cumsum(np.hypot(*(np.roll(ring, -1, 0) - ring).T))]
    slope = [0, 0, .33, .95, 1.9]

    def uv(p):
        return p[0] * s, p[1] * s

    for i in range(n):
        j = (i + 1) % n
        q = [centre, grid[0][i], grid[0][j]]
        g.face(q, [uv(p) for p in q], "Grass", [1.02, 1.0, 1.0], True)
        for k in range(len(grid) - 1):
            q = [grid[k][i], grid[k + 1][i], grid[k + 1][j], grid[k][j]]
            # The bank is painted along the shore and down its slope.
            bank = [(run[i] * s, slope[k] * s), (run[i] * s, slope[k + 1] * s), (run[i + 1] * s, slope[k + 1] * s), (run[i + 1] * s, slope[k] * s)]
            g.face(q, bank if k else [uv(p) for p in q], "Grass", [shade[k], shade[k + 1], shade[k + 1], shade[k]], True)


def tube(g, path, radii, sides, shade=(.75, .95)):
    """A bent trunk in one skin: neighbouring pieces share their ring, so no light shows at a bend."""
    path = [np.asarray(p, float) for p in path]
    rings = []
    for k, (p, r) in enumerate(zip(path, radii)):
        x = lw.unit(path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)])
        y = lw.unit(np.cross(x, [0, 1.0, 0]))
        z = np.cross(x, y)
        rings.append([p + (y * math.cos(tau * i / sides) + z * math.sin(tau * i / sides)) * r for i in range(sides + 1)])
    n = len(path) - 1
    for k in range(n):
        s0, s1 = (shade[0] + (shade[1] - shade[0]) * f for f in (k / n, (k + 1) / n))
        for i in range(sides):
            # Each piece runs the bark once, there and back, so the picture meets at the bends too.
            u0, u1 = (.02, .98) if k % 2 == 0 else (.98, .02)
            q = [rings[k][i], rings[k + 1][i], rings[k + 1][i + 1], rings[k][i + 1]]
            uv = [trim_uv("bark", u0, i / sides), trim_uv("bark", u1, i / sides), trim_uv("bark", u1, (i + 1) / sides), trim_uv("bark", u0, (i + 1) / sides)]
            c = (path[k] + path[k + 1]) / 2
            if np.dot(np.cross(q[1] - q[0], q[3] - q[0]), q[0] - c) < 0:
                q, uv, sh = q[::-1], uv[::-1], [s0, s1, s1, s0]
            else:
                sh = [s0, s1, s1, s0]
            g.face(q, uv, "Trim", sh, True)


# ---------- plants ----------

LEAF = {"willow": (0, 0, .5, 1), "crown": (.5, .5, .75, 1), "foliage": (.75, 0, 1, 1)}


def leaf_uv(region, s, t):
    u0, v0, u1, v1 = LEAF[region]
    return (u0 + (u1 - u0) * (.01 + .98 * s), v0 + (v1 - v0) * (.01 + .98 * t))


def paint_leaves(w=1024, h=512, seed=21):
    rng = np.random.default_rng(seed)
    img = np.zeros((h, w, 4))

    def stamp(cx, cy, rx, ry, ang, col, region_px):
        x0, y0, x1, y1 = region_px
        r = int(max(rx, ry)) + 2
        xs, ys = np.arange(int(cx) - r, int(cx) + r + 1), np.arange(int(cy) - r, int(cy) + r + 1)
        xs, ys = xs[(xs >= x0) & (xs < x1)], ys[(ys >= y0) & (ys < y1)]
        if not len(xs) or not len(ys):
            return
        X, Y = np.meshgrid(xs, ys)
        dx, dy = X - cx, Y - cy
        ca, sa = math.cos(ang), math.sin(ang)
        u, v = (dx * ca + dy * sa) / rx, (-dx * sa + dy * ca) / ry
        m = u * u + v * v <= 1
        patch = img[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
        patch[m, :3] = col
        patch[m, 3] = 1

    def px(region):
        u0, v0, u1, v1 = LEAF[region]
        return int(u0 * w), int((1 - v1) * h), int(u1 * w), int((1 - v0) * h)

    light, mid, dark, yellow = rgb("BFDB63"), rgb("8DBB45"), rgb("5E8F33"), rgb("DCE87A")
    # Willow curtain: strands hang from the top edge, leaves narrow and pointed, lighter at the top.
    x0, y0, x1, y1 = px("willow")
    for k in range(70):
        sx = rng.uniform(x0 + 6, x1 - 6)
        length = rng.uniform(.55, .98) * (y1 - y0)
        sway, ph = rng.uniform(3, 9), rng.uniform(0, tau)
        for t in np.arange(0, length, 3.2):
            f = t / (y1 - y0)
            cx = sx + sway * math.sin(f * 5 + ph)
            cy = y0 + t
            shade = light * (1 - f) + dark * f if rng.random() > .12 else yellow
            if rng.random() < .25:
                shade = mid
            for side in (-1, 1):
                stamp(cx + side * 3.2, cy + 2, 4.8, 1.5, side * 1.15 + .2 * rng.normal(), shade * rng.uniform(.9, 1.08), (x0, y0, x1, y1))
        for t in np.arange(0, length, 2):
            stamp(sx + sway * math.sin(t / (y1 - y0) * 5 + ph), y0 + t, 1, 1, 0, dark * .8, (x0, y0, x1, y1))
    # Crown clump: a round mass of leaves with strands falling from its lower half.
    x0, y0, x1, y1 = px("crown")
    cxm, cym, R = (x0 + x1) / 2, y0 + (y1 - y0) * .42, (x1 - x0) * .42
    for k in range(1400):
        a, r = rng.uniform(0, tau), R * math.sqrt(rng.random())
        cx, cy = cxm + r * math.cos(a), cym + r * math.sin(a) * .8
        f = (cy - (cym - R)) / (2 * R)
        stamp(cx, cy, 4.5, 1.6, rng.uniform(1.2, 1.9), (light * (1 - f) + dark * f) * rng.uniform(.88, 1.1), (x0, y0, x1, y1))
    for k in range(26):
        sx = cxm + rng.uniform(-R, R) * .9
        for t in np.arange(0, (y1 - y0) * .5, 3):
            stamp(sx + 3 * math.sin(t * .05 + k), cym + R * .3 + t, 4, 1.4, 1.5 + .3 * rng.normal(), dark * (1 + .1 * rng.normal()), (x0, y0, x1, y1))
    # Solid foliage for pines and bushes.
    x0, y0, x1, y1 = px("foliage")
    img[y0:y1, x0:x1, :3] = rgb("4F8A3C")
    img[y0:y1, x0:x1, 3] = 1
    for k in range(2200):
        cx, cy = rng.uniform(x0, x1), rng.uniform(y0, y1)
        col = [rgb("7FB34E"), rgb("3B6E30"), rgb("5E9A42"), rgb("9CC860")][rng.integers(4)]
        stamp(cx, cy, rng.uniform(3, 7), rng.uniform(1.5, 3), rng.uniform(0, math.pi), col, (x0, y0, x1, y1))
    out = img.copy()
    out[..., :3] = np.clip(out[..., :3], 0, 1) ** (1 / 2.2)
    # Fill colour under the clear parts, so the edges do not go dark when the picture is filtered.
    out[out[..., 3] == 0, :3] = (rgb("7BA843") ** (1 / 2.2))
    return out


def card(g, a, b, up_a, up_b, region, s0=0, s1=1, t0=0, t1=1, shade=(1, 1), rows=1, droop=None):
    """A quad (or a strip of rows) from the edge a..b going along up_a/up_b."""
    for r in range(rows):
        f0, f1 = r / rows, (r + 1) / rows
        off0 = droop(f0) if droop else 0
        off1 = droop(f1) if droop else 0
        q = [a + up_a * f0 + off0, b + up_b * f0 + off0, b + up_b * f1 + off1, a + up_a * f1 + off1]
        tt0, tt1 = t0 + (t1 - t0) * f0, t0 + (t1 - t0) * f1
        uv = [leaf_uv(region, s0, tt0), leaf_uv(region, s1, tt0), leaf_uv(region, s1, tt1), leaf_uv(region, s0, tt1)]
        sh0, sh1 = shade[0] + (shade[1] - shade[0]) * f0, shade[0] + (shade[1] - shade[0]) * f1
        g.face(q, uv, "Leaf", [sh0, sh0, sh1, sh1], True)


def willow(low):
    """Old leaning willow: a thick crooked trunk, a few arching limbs, and curtains that hang to near the ground."""
    g = Geo()
    rng = np.random.default_rng(4)
    trunk = [np.array(p) for p in ((0, 0, -.3), (.15, .05, 1.2), (.5, .1, 2.5), (.3, -.05, 3.6), (-.1, .1, 4.6))]
    radii = [.8, .62, .5, .42, .34]
    sides = 6 if low else 10
    tube(g, trunk, radii, sides)
    limbs = []
    for k in range(5 if not low else 3):
        ang = tau * k / 5 + rng.uniform(-.3, .3)
        d = np.array([math.cos(ang), math.sin(ang), 0])
        start = trunk[2 + k % 3] * 1.0
        mid = start + d * rng.uniform(1.8, 2.6) + [0, 0, rng.uniform(1.3, 1.9)]
        end = mid + d * rng.uniform(1.8, 2.6) + [0, 0, rng.uniform(.1, .5)]
        cylinder(g, start, mid, .26, .17, 5 if low else 7, "Trim", "bark", caps=(False, False), shade=(.9, 1.0))
        cylinder(g, mid, end, .17, .07, 5 if low else 7, "Trim", "bark", caps=(False, True), shade=(1.0, 1.05))
        limbs.append((mid, end))
    # The crown: a dome about 5 m across at 6 m, curtains hang from it.
    top, R = np.array([0.3, 0, 7.9]), 6.4
    n = 26 if low else 64
    for k in range(n):
        ang = k * 2.39996 + rng.uniform(-.1, .1)
        f = math.sqrt((k + .5) / n)
        r = R * (.35 + .65 * f)
        z = top[2] - 2.3 * f * f + rng.uniform(-.2, .2)
        root = top + [r * math.cos(ang), r * math.sin(ang), z - top[2]]
        out = np.array([math.cos(ang), math.sin(ang), 0])
        side = np.array([-out[1], out[0], 0])
        wide = rng.uniform(1.3, 2.0)
        length = rng.uniform(2.0, 3.6) * (1.05 - .35 * (1 - f))
        lean = rng.uniform(.2, .55)
        rows = 2 if low else 4
        card(g, root - side * wide / 2, root + side * wide / 2, np.array([0, 0, -length]), np.array([0, 0, -length]), "willow",
             rng.uniform(0, .5), rng.uniform(.5, 1), 1, 0, (1.0, .78), rows, droop=lambda t, out=out, lean=lean: out * lean * math.sin(t * math.pi * .7))
    # Mass of the crown: clumps over the dome.
    m = 14 if low else 40
    for k in range(m):
        ang = k * 2.39996
        f = math.sqrt((k + .5) / m)
        r = R * .85 * f
        c = top + [r * math.cos(ang), r * math.sin(ang), .6 - 2.0 * f * f]
        for turn in ((0,) if low else (0, math.pi / 2)):
            a = ang + turn
            d = np.array([math.cos(a + math.pi / 2), math.sin(a + math.pi / 2), 0])
            s = rng.uniform(2.8, 3.8)
            card(g, c - d * s / 2 + [0, 0, -s * .45], c + d * s / 2 + [0, 0, -s * .45], np.array([0, 0, s]), np.array([0, 0, s]), "crown", 0, 1, 0, 1, (.92, 1.12))
    # Cards that lie back on the dome, so that it is closed seen from above.
    for k in range(5 if low else 12):
        ang = k * 2.39996 + .5
        f = math.sqrt((k + .5) / (5 if low else 12))
        r = R * .7 * f
        c = top + [r * math.cos(ang), r * math.sin(ang), .9 - 1.8 * f * f]
        out = np.array([math.cos(ang), math.sin(ang), 0])
        d = np.array([-out[1], out[0], 0])
        s = rng.uniform(3.2, 4.0)
        up = (np.array([0, 0, 1]) * .45 - out * .9) * s
        card(g, c - d * s / 2 + out * s * .45 - [0, 0, .2], c + d * s / 2 + out * s * .45 - [0, 0, .2], up, up, "crown", 0, 1, 0, 1, (.95, 1.15))
    return g


def pad(g, at, wide, deep, seed, low):
    """A flat cloud of needles: a lobed edge, a low rounded top in the light and a dark flat underside."""
    segs = 8 if low else 14
    high = .25 * (wide + deep)
    rng = np.random.default_rng(seed)
    lobes, start = 5, rng.uniform(0, tau)

    def ring(f, z):
        pts = []
        for i in range(segs):
            t = tau * i / segs
            r = f * (1 + (.0 if low else .11) * math.cos(lobes * t + start) + .05 * math.sin(2 * t + start))
            lift = 0 if low or not 0 < z < 1 else .14 * math.cos(lobes * t + start)
            pts.append(at + np.array([math.cos(t) * r * wide, math.sin(t) * r * deep, (z + lift) * high]))
        return pts

    rows = [ring(1, .12), ring(.72, .78)] if low else [ring(1, .15), ring(.92, .55), ring(.55, .9)]
    tones = [.62, 1.06] if low else [.6, .98, 1.14]
    top, under = at + np.array([0, 0, high]), at + np.array([0, 0, -.02])

    def uv(p, flat=1.0):
        return leaf_uv("foliage", .5 + (p[0] - at[0]) / 2.6 * flat, .5 + (p[1] - at[1]) / 5.2 * flat)

    for i in range(segs):
        j = (i + 1) % segs
        g.face([rows[0][j], rows[0][i], under], [uv(rows[0][j]), uv(rows[0][i]), uv(under)], "Leaf", [.5, .5, .38], True)
        for k in range(len(rows) - 1):
            q = [rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i]]
            g.face(q, [uv(p, 1 if k else 1.12) for p in q], "Leaf", [tones[k]] * 2 + [tones[k + 1]] * 2, True)
        q = [rows[-1][i], rows[-1][j], top]
        g.face(q, [uv(p) for p in q], "Leaf", [tones[-1], tones[-1], 1.2], True)


# Middle of each pad from the foot of the pine, half width and half depth: wide ones low, small ones towards the top.
PADS = [(-1.0, .25, 1.45, .85, .62), (1.05, -.15, 1.75, .9, .66), (-.55, -.3, 2.2, .7, .55), (.7, .35, 2.45, .72, .55), (.1, 0, 2.95, .85, .62)]


def pine(g, at, seed, low):
    """A small windswept pine as on the scene sheet: a crooked trunk and flat pads in layers."""
    pts = [at + np.array(p) for p in ((0, 0, -.1), (.2, 0, 1.0), (-.12, .08, 1.9), (.1, 0, 2.95))]
    tube(g, pts, (.19, .14, .1, .05), 5, (.8, .95))
    for k, (dx, dy, dz, wide, deep) in enumerate(PADS):
        c = at + np.array([dx, dy, dz])
        pad(g, c, wide, deep, seed + k, low)
        if k < 4:
            # The branch leaves the trunk below its pad and ends inside it.
            f = (dz - .5 + .1) / 3.05 * 3
            a = pts[int(f)] + (pts[int(f) + 1] - pts[int(f)]) * (f % 1)
            cylinder(g, a, c + [0, 0, .06], .055, .03, 4, "Trim", "bark", caps=(False, False))


# ---------- crossings ----------

def crossing(name, low):
    p0, p1 = (np.array([*p, DECK]) for p in CROSSINGS[name])
    pier, width = name.startswith("Pier"), CLEAR + .3
    if pier:
        p1 = p1 + lw.unit(p1 - p0) * .15
    g = Geo()
    along = lw.unit(p1 - p0)
    side = np.array([-along[1], along[0], 0])
    L = np.linalg.norm(p1 - p0)
    half = width / 2
    rng = np.random.default_rng(len(name))
    # Boards across.
    if low:
        q = [p0 - side * half, p1 - side * half, p1 + side * half, p0 + side * half]
        g.face(q, [(0, 0), (0, L), (width / 2, L), (width / 2, 0)], "Wood", [BOARDS] * 4)
        for sgn in (-1, 1):
            e0, e1 = p0 + side * sgn * half, p1 + side * sgn * half
            q = [e0, e1, e1 - [0, 0, .25], e0 - [0, 0, .25]]
            g.face(q if sgn > 0 else q[::-1], [(0, .03), (L / 2, .03), (L / 2, .2), (0, .2)], "Wood", [.42, .42, .35, .35])
    else:
        n = int(L / .24)
        for i in range(n):
            c = p0 + along * (L * (i + .5) / n) + [0, 0, rng.uniform(-.004, .004) - .035]
            box(g, c - side * (half + rng.uniform(0, .03)), c + side * (half + rng.uniform(0, .03)), L / n - .02, .07, band=int(rng.integers(4)), bottom=False, shade=(BOARDS, BOARDS))
        for sgn in (-1, 1):
            box(g, p0 + side * sgn * (half - .25) - [0, 0, .17], p1 + side * sgn * (half - .25) - [0, 0, .17], .14, .2, band=0, shade=(.6, .6), ends=False)
    # Supports over the water only: bents of log piles.
    span = 2.4 if not pier else 2.0
    count = max(2, int(round((L - 3.6) / span)) + 1)
    ts = np.linspace(1.8, L - 1.8, count)
    for t in ts:
        c = p0 + along * t
        for sgn in (-1, 1):
            foot = c + side * sgn * (half - .2)
            if pier:
                box(g, foot - [0, 0, DECK + 2.5], foot - [0, 0, .25], .2, .2, band=int(t) % 4, shade=(.45, .95), ends=False)
            else:
                cylinder(g, foot - [0, 0, DECK + 2.5], foot - [0, 0, .25], .12, .11, 5 if low else 8, "Wood", shade=(.45, .95), caps=(False, False))
        if not low:
            box(g, c - side * (half + .1) - [0, 0, .32], c + side * (half + .1) - [0, 0, .32], .18, .16, band=2, shade=(.8, .8))
            if not pier:
                for sgn in (-1, 1):
                    # Knee braces under the cap, as on the sheet.
                    a = c + side * sgn * (half - .2) - [0, 0, .95]
                    b = c + side * sgn * (half - .9) - [0, 0, .4]
                    box(g, a, b, .08, .12, band=1, shade=(.7, .8))
    return g


# ---------- buoy ----------

def buoy(low):
    g = Geo()
    R, r = .55, .17
    segs, sides = (12, 5) if low else (20, 8)
    for i in range(segs):
        for j in range(sides):
            a0, a1 = tau * i / segs, tau * (i + 1) / segs
            b0, b1 = tau * j / sides, tau * (j + 1) / sides

            def pt(a, b):
                return np.array([(R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), .1 + r * math.sin(b)])
            q = [pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1)]
            uv = [trim_uv("float", i / segs, j / sides), trim_uv("float", (i + 1) / segs, j / sides),
                  trim_uv("float", (i + 1) / segs, (j + 1) / sides), trim_uv("float", i / segs, (j + 1) / sides)]
            g.face(q, uv, "Trim", [.8 + .25 * math.sin(b0)] * 2 + [.8 + .25 * math.sin(b1)] * 2, True)
    # A brass arch over the ring with the bell under its crown.
    arch = [np.array([R * math.cos(a), 0, .22 + .83 * math.sin(a)]) for a in np.linspace(0, math.pi, 7 if low else 13)]
    rope_path(g, arch, .03, 4 if low else 6, "brass", turns_per_m=.5)
    lathe(g, (0, 0, .58), [(.2, 0), (.19, .03), (.14, .1), (.12, .2), (.11, .27), (.07, .33), (0, .35)] if not low else [(.2, 0), (.13, .15), (.09, .3), (0, .35)],
          8 if low else 12, "Trim", "bronze", shade=[.75, .8, .95, 1.05, 1.1, 1.15, 1.2][:7 if not low else 4])
    if not low:
        lathe(g, (0, 0, .5), [(.035, 0), (.04, .04), (.02, .09), (0, .1)], 6, "Trim", "iron")
        for sgn in (-1, 1):
            # Rope lashing where the arch meets the ring.
            c = np.array([sgn * R, 0, .2])
            pts = [c + [.2 * math.cos(a) * .9, .2 * math.sin(a), 0] for a in np.linspace(0, tau, 9)]
            rope_path(g, pts, .025, 4, "rope_tan")
    return g


# ---------- assembly ----------

def isle(name, low):
    g = Geo()
    turf(g, name, low)
    if name in PINES:
        pine(g, np.array([*PINES[name], DECK]), len(name) + 3, low)
    return g


def build(low):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lw.material("Wood", lw.image("wood", lw.paint_wood()), rough=.8)
    lw.material("Trim", lw.image("trim", lw.paint_trim()), rough=.5)
    lw.material("Grass", lw.image("grass", lw.paint_grass()), rough=.95)
    lw.material("Leaf", lw.image("leaf", paint_leaves()), rough=.9, cutout=True, two_sided=True)
    if not low:
        lw.material("Mist", lw.image("mist", props.paint()), rough=.95, cutout=True, two_sided=True)
    root = bpy.data.objects.new("Mist" + ("_Low" if low else ""), None)
    bpy.context.scene.collection.objects.link(root)
    root["kit"] = {"centre": [1850, 950], "deck": DECK, "note": "Origin at (1850, 950) on the water line, +X east, glTF -Z north."}
    made = {}

    def add(name, g, at=(0, 0, 0)):
        mats = [m for m in ("Grass", "Wood", "Trim", "Leaf", "Mist") if any(f[2] == m for f in g.faces)]
        obj = g.mesh(name, mats, sharp=180 if "Mist" in mats else 40)
        obj.parent = root
        obj.location = at
        made[name] = g.triangles()
        return obj

    for name in ISLES:
        add("Isle_" + name, isle(name, low))
    add("Willow", willow(low), (*WILLOW_AT, DECK - .05))
    for name in CROSSINGS:
        add(name, crossing(name, low))
    if not low:
        for end, small in (("", False), ("_Low", True)):
            add("Plume" + end, props.grass(small))
            for rock in props.ROCKS:
                add("Rock_" + rock + end, props.rock(rock, small))
        for rock in props.ROCKS:
            add("Sprigs_" + rock, props.sprigs(rock))
    gb = buoy(low)
    first = None
    for name, (x, y) in BUOYS.items():
        if first is None:
            first = add(name, gb, (x, y, 0))
        else:
            obj = bpy.data.objects.new(name, first.data)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = root
            obj.location = (x, y, 0)
            made[name] = gb.triangles()
    return made


if __name__ == "__main__":
    total = {}
    for low in (False, True):
        made = build(low)
        path = out_dir / ("mist_low.glb" if low else "mist.glb")
        lw.export(path)
        lw.report(path)
        total[path.name] = sum(made.values())
        for k, v in made.items():
            print(f"MIST {'low ' if low else 'high'} {k:14} {v:6}")
    print("TOTAL", total)
