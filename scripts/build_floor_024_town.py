"""Build the main city's houses: one shared atlas, a near and a far model for each building type.

Sizes come from docs/demos/floor-024/world/city.json. Model axes: x along the front, -y faces the street, z up.
Vertex colour: red is baked shade, green a random number for each window, alpha marks surfaces that take the wall tint.
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
from floor_024_kit import noise, rgb, tint, wood  # noqa: E402

CITY = json.loads((root / "docs/demos/floor-024/world/city.json").read_text(encoding="utf8"))
TYPES = CITY["types"]
rng = np.random.default_rng(2408)
W, H = 2048, 1536
TILE = 8.0  # metres across a repeating strip

# ---------- atlas ----------
color = np.full((H, W, 3), .4)
height = np.zeros((H, W))
rough = np.full((H, W), .85)
glass = np.zeros((H, W))
REGION = {}


def paint(name, x, y, w, h, art):
    s = (slice(y, y + h), slice(x, x + w))
    color[s], height[s], rough[s], glass[s] = art(h, w)
    REGION[name] = (x, y, w, h)


def grid(h, w):
    return np.mgrid[:h, :w]


def border(h, w):
    y, x = grid(h, w)
    return np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y))


def pick(mask, a, b):
    return np.where(mask[:, :, None], a, b)


def plaster(h, w):
    n, fine = noise(h, w, 10, 3, 5), noise(h, w, w / 5, h / 5, 2)
    stain = np.clip(noise(h, w, 40, 1, 3) - .52, 0, 1) * np.linspace(.2, 1, h)[:, None]
    return tint(rgb("EDE4D0"), .86 + .2 * n + .05 * (fine - .5) - .45 * stain), n * 2.5 + fine * 1.1, .93, 0


def courses(code, rows, per_row, spread, gap, tilt):
    """Rows of slates or cut stone with half-bond joints."""
    def art(h, w):
        y, x = grid(h, w)
        row = (y * rows // h).astype(int)
        u = x / w * per_row + .5 * (row % 2)
        column = np.floor(u).astype(int) % per_row
        fu, fv = u % 1, (y * rows / h) % 1
        tone = rng.random((rows, per_row))[row, column]
        warm = rng.random((rows, per_row))[row, column][:, :, None]
        n = noise(h, w, 60, 12, 3)
        out = tint(rgb(code), 1 - spread + 2 * spread * tone + .22 * (n - .5)) * (1 + .07 * (warm - .5) * np.array([1, 0, -1]))
        edge = np.minimum(np.minimum(fu, 1 - fu) * w / per_row, np.minimum(fv, 1 - fv) * h / rows)
        joint = np.clip(1 - edge / gap, 0, 1)
        return out * (1 - .62 * joint)[:, :, None], tilt * (1 - fv) + n * 1.5 - 3.5 * joint + 1.5 * tone, .8, 0
    return art


def boards(h, w):
    c, bump, r, _ = wood("7A5A3E", "3C2818", 4, .22)(w, h)
    return c.transpose(1, 0, 2), bump.T, r, 0


def panes(columns, rows, arch=False):
    def art(h, w):
        y, x = grid(h, w) + .5
        fx, fy = (x / w * columns) % 1, (y / h * rows) % 1
        bar = np.minimum(np.minimum(fx, 1 - fx) * w / columns, np.minimum(fy, 1 - fy) * h / rows) < 5
        sky = np.clip(.55 * y / h + .5 * noise(h, w, 2, 2, 2) - .15, 0, 1)[:, :, None]
        c = pick(bar, rgb("D9D2C0") * .8, rgb("1C2F3A") * (1 - sky) + rgb("7C9EAC") * sky)
        bump, r, g = np.where(bar, 3, 0), np.where(bar, .7, .16), np.where(bar, 0, 1)
        rim = border(h, w) < 15
        if arch:
            rim |= (y > h - w / 2) & (np.hypot(x - w / 2, y - h + w / 2) > w / 2 - 15)
        c = pick(rim, wood("6A4A30", "3A2515", 1, .1)(h, w)[0], c)
        bump, r, g = np.where(rim, 5, bump), np.where(rim, .8, r), np.where(rim, 0, g)
        if arch:
            out = (y > h - w / 2) & (np.hypot(x - w / 2, y - h + w / 2) > w / 2 - 2)
            c = pick(out, tint(rgb("BDB6A6"), .75 + .4 * noise(h, w, 8, 8)), c)
            bump, r = np.where(out, 7, bump), np.where(out, .85, r)
        return c, bump, r, g
    return art


def slats(h, w):
    y, _ = grid(h, w)
    f = (y / h * 17) % 1
    rim = border(h, w) < 11
    return (tint(rgb("4F7686"), np.where(rim, .98, .55 + .5 * f) * (.9 + .2 * noise(h, w, 8, 8)) * np.clip(.5 + border(h, w) / 4, 0, 1)),
            np.where(rim, 5, 4 * f), .72, 0)


def door(leaves):
    def art(h, w):
        c, bump, _, _ = wood("8A4F2C", "4A2614", 5 * leaves, .08)(h, w)
        y, x = grid(h, w)
        wide = w / leaves
        for leaf in range(leaves):
            u = x - leaf * wide
            for low, high in ((.08, .46), (.54, .93)):
                d = np.minimum(np.minimum(u - .16 * wide, .84 * wide - u), np.minimum(y - low * h, high * h - y))
                groove = np.abs(d) < 4
                c, bump = pick(groove, c * .45, c), np.where(groove, bump - 5, bump)
            c = pick(np.abs(u) < 3, c * .3, c)
            knob = np.hypot(u - (.88 if leaf == 0 else .12) * wide, y - h * .47) < 8
            c, bump = pick(knob, rgb("C79A4E"), c), np.where(knob, 8, bump)
        rim = (np.minimum(x, w - 1 - x) < 14) | (y > h - 15)
        return pick(rim, wood("5A3B25", "301D10", 1, .1)(h, w)[0], c), np.where(rim, 9, bump), .72, 0
    return art


def rose(h, w):
    y, x = grid(h, w)
    r = np.hypot(x - w / 2, y - h / 2) / (w / 2)
    a = np.arctan2(y - h / 2, x - w / 2)
    bar = (np.abs(np.sin(a * 2)) * r < .07) | (r > .78)
    out = pick(bar, rgb("62452E"), tint(rgb("42606E"), .7 + .6 * y / h))
    return pick(r > 1, plaster(h, w)[0], out), np.where(bar, 5, 0), np.where(bar, .8, .2), (~bar) & (r < .78)


def composite(h, w):
    """Window with open shutters, for distant houses."""
    side = int(w * .22)
    c, bump, _, _ = plaster(h, w)
    g, r = np.zeros((h, w)), np.full((h, w), .9)
    for x0, x1, art in ((4, side, slats), (side + 2, w - side - 2, panes(2, 3)), (w - side, w - 4, slats)):
        s = (slice(4, h - 4), slice(x0, x1))
        c[s], bump[s], r[s], g[s] = art(h - 8, x1 - x0)
    return c, bump, r, g


def awning(h, w):
    _, x = grid(h, w)
    n = noise(h, w, 8, 10)
    return pick((x / w * 6) % 1 < .5, rgb("B2452F"), rgb("EBDDBF")) * (.82 + .3 * n)[:, :, None], n * 2, .92, 0


def thatch(h, w):
    n = noise(h, w, w / 4, 6, 4)
    layer = (grid(h, w)[0] / h * 5) % 1
    return tint(rgb("B39A5C"), .5 + .6 * n + .22 * layer), n * 7 + 3 * layer, .97, 0


def leaves(h, w):
    """Dense foliage with a few flowers, drawn as overlapping leaf shapes."""
    c, bump = np.ones((h, w, 3)) * rgb("1E3016"), np.zeros((h, w))
    y, x = grid(h, w)
    for i in range(1500):
        px, py, a, size = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0, 6.3), rng.uniform(7, 15)
        s = (slice(max(0, int(py - size)), int(py + size) + 1), slice(max(0, int(px - size)), int(px + size) + 1))
        dx, dy = x[s] - px, y[s] - py
        u, v = dx * math.cos(a) + dy * math.sin(a), dy * math.cos(a) - dx * math.sin(a)
        leaf = (np.abs(v) < .42 * size * (1 - (u / size) ** 2)) & (np.abs(u) < size)
        tone = rgb("4C7A32" if rng.random() < .7 else "7A9A45") * (.45 + .6 * i / 1500 + .12 * np.sign(v))[:, :, None]
        c[s], bump[s] = pick(leaf, tone, c[s]), np.where(leaf, i / 190, bump[s])
    for i in range(46):
        px, py, size = rng.uniform(9, w - 9), rng.uniform(9, h - 9), rng.uniform(5, 8)
        a, r = np.arctan2(y - py, x - px), np.hypot(x - px, y - py)
        petal = r < size * (.72 + .28 * np.cos(5 * a))
        c, bump = pick(petal, rgb(("D8604E", "F0E3CC", "E0A23C")[i % 3]), c), np.where(petal, 10, bump)
        c = pick(r < size * .25, rgb("E9C46A"), c)
    return c, bump, .88, 0


def paper(h, w):
    y, x = grid(h, w)
    u, v = (x / w * 4) % 1, (y / h * 4) % 1
    bar = np.minimum(np.minimum(u, 1 - u) * w / 4, np.minimum(v, 1 - v) * h / 4) < 5
    return pick(bar, rgb("4A3020"), tint(rgb("F0BE62"), .85 + .25 * noise(h, w, 4, 4))), np.where(bar, 5, 0), .8, ~bar


def gauge(h, w):
    y, x = grid(h, w)
    f = y / h * 25
    mark = ((f % 1) < .34) & (x < np.where((f.astype(int) % 5) == 0, w * .86, w * .5)) & (x > 8)
    return pick(mark, rgb("146A78"), rgb("EDEBDD")) * np.clip(.5 + border(h, w) / 10, 0, 1)[:, :, None], 0, .35, 0


def copper(h, w):
    n = noise(h, w, 10, 10, 5)
    f = (grid(h, w)[1] / w * 6) % 1
    seam = np.minimum(f, 1 - f) * w / 6 < 3
    return tint(rgb("5D9480"), (.7 + .5 * n) * np.where(seam, .7, 1)), np.where(seam, 6, n * 2), .6, 0


def board(h, w):
    rim = border(h, w) < 10
    return pick(rim, rgb("B98D4B"), rgb("1D4555")) * (.85 + .25 * noise(h, w, 6, 6))[:, :, None], rim * 4., .6, 0


paint("plaster", 0, 0, W, 256, plaster)
paint("slate", 0, 256, W, 256, courses("687981", 8, 32, .22, 2.2, 5))
paint("stone", 0, 512, W, 192, courses("BDB6A6", 6, 14, .13, 3.5, 0))
paint("timber", 0, 704, W, 128, boards)
for name, x, w, art in (("door", 0, 224, door(1)), ("double", 228, 352, door(2)), ("gateway", 584, 360, door(2)), ("leaves", 948, 236, leaves),
                        ("awning", 1188, 200, awning), ("thatch", 1392, 320, thatch), ("paper", 1716, 330, paper)):
    paint(name, x, 836, w, 408, art)
for name, x, w, art in (("window", 0, 224, panes(2, 3)), ("shutter", 228, 96, slats), ("round", 328, 284, rose),
                        ("arched", 616, 224, panes(2, 4, True)), ("distant", 844, 448, composite), ("gauge", 1296, 120, gauge),
                        ("copper", 1420, 320, copper), ("board", 1744, 300, board)):
    paint(name, x, 1248, w, 284, art)


# ---------- geometry ----------
class Build:
    def __init__(self, far):
        self.far = far
        self.verts, self.faces, self.uvs, self.colors = [], [], [], []

    def face(self, points, uv, shade=1.0, take=0.0, lit=0.0):
        base = len(self.verts)
        self.verts += [tuple(float(v) for v in p) for p in points]
        self.faces.append(tuple(range(base, base + len(points))))
        self.uvs += uv
        shades = shade if isinstance(shade, (list, tuple)) else [shade] * len(points)
        self.colors += [(s, lit, 0, take) for s in shades]

    def patch(self, points, name, shade=1.0, lit=0.0, box=(0, 0, 1, 1)):
        """Four corners, counter-clockwise from lower left, filled with one picture."""
        x, y, w, h = REGION[name]
        a, b, c, d = box
        uv = [((x + 1 + (w - 2) * u) / W, (y + 1 + (h - 2) * v) / H) for u, v in ((a, b), (c, b), (c, d), (a, d))]
        self.face(points, uv, shade, lit=lit)

    def strip(self, points, name, u0=0.0, v=(0, 1), shade=1.0):
        """Four corners of a surface that repeats along its first edge."""
        p = [np.asarray(q, float) for q in points]
        _, y, _, h = REGION[name]
        low, high = [(y + 1.5 + (h - 3) * k) / H for k in v]
        edge = p[1] - p[0]
        run = np.linalg.norm(edge)
        slide, top = np.dot(p[3] - p[0], edge) / max(1e-6, run), np.linalg.norm(p[2] - p[3])
        self.face(points, [(u / TILE, k) for u, k in ((u0, low), (u0 + run, low), (u0 + slide + top, high), (u0 + slide, high))],
                  shade, float(name == "plaster"))

    def box(self, x0, x1, y0, y1, z0, z1, name="timber", v=None, shade=1.0, bottom=False):
        a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        v = v or ((.02, .23) if name == "timber" else (0, 1))
        upright = name == "timber" and z1 - z0 > max(x1 - x0, y1 - y0)  # grain follows the long side
        for i in range(4):
            (px, py), (qx, qy) = a[i], a[(i + 1) % 4]
            q = [(px, py, z0), (qx, qy, z0), (qx, qy, z1), (px, py, z1)]
            self.strip(q[1:] + q[:1] if upright else q, name, i * 1.7, v, shade)
        self.strip([(x, y, z1) for x, y in a], name, 0, v, shade)
        if bottom:
            self.strip([(x, y, z0) for x, y in a[::-1]], name, 0, v, shade * .6)


class Side:
    """One outer wall. u runs along it from the left as seen from outside, z up, out towards the viewer."""

    def __init__(self, b, width, origin, right):
        self.b, self.width = b, width
        self.o, self.r = np.array([*origin, 0.]), np.array([*right, 0.])
        self.n = np.array([right[1], -right[0], 0.])

    def at(self, u, z, out=0.0):
        return tuple(self.o + self.r * u + self.n * out + np.array([0, 0, z]))

    def rect(self, u0, u1, z0, z1, out=0.0):
        return [self.at(u0, z0, out), self.at(u1, z0, out), self.at(u1, z1, out), self.at(u0, z1, out)]

    def slab(self, u0, u1, z0, z1, out, name="timber", v=(.02, .23), back=0.0):
        """A board fixed to the wall: front, both ends, top and underside."""
        b, p, q = self.b, self.rect(u0, u1, z0, z1, back), self.rect(u0, u1, z0, z1, out)
        b.strip(q[1:] + q[:1] if name == "timber" and z1 - z0 > u1 - u0 else q, name, u0, v)
        b.strip([p[0], q[0], q[3], p[3]], name, 0, v, .8)
        b.strip([q[1], p[1], p[2], q[2]], name, 0, v, .8)
        b.strip([q[3], q[2], p[2], p[3]], name, 0, v)
        b.strip([p[0], p[1], q[1], q[0]], name, 0, v, .55)

    def wall(self, z0, z1, name, holes=(), shade=(.82, 1)):
        """Fill between z0 and z1 around holes (u0, u1, low, high)."""
        def tone(z):
            return shade[0] + (shade[1] - shade[0]) * min(1, max(0, (z - z0) / max(.01, min(1.2, z1 - z0))))

        def piece(u0, u1, a, c):
            if u1 - u0 < .01 or c - a < .01:
                return
            if name == "timber":  # upright boards, one metre at a time
                for i in range(math.ceil(u1 - u0 - .001)):
                    l, r = u0 + i, min(u1, u0 + i + 1)
                    q = self.rect(l, r, a, c)
                    self.b.strip(q[1:] + q[:1], name, i * 2.3, (0, r - l), [tone(a), tone(c), tone(c), tone(a)])
                return
            unit = 1.92 if name == "stone" else z1 - z0
            base = 0 if name == "stone" else z0
            z = a
            while z < c - .01:
                row = math.floor((z - base) / unit + 1e-6)
                top = min(c, base + (row + 1) * unit)
                v = ((z - base) / unit - row, (top - base) / unit - row)
                self.b.strip(self.rect(u0, u1, z, top), name, u0, v, [tone(z), tone(z), tone(top), tone(top)])
                z = top

        edges = sorted({0, self.width, *[e for h in holes for e in h[:2]]})
        for u0, u1 in zip(edges, edges[1:]):
            z = z0
            for h in sorted((h for h in holes if h[0] <= u0 + .001 and h[1] >= u1 - .001), key=lambda h: h[2]):
                piece(u0, u1, z, min(z1, h[2]))
                z = max(z, h[3])
            piece(u0, u1, z, z1)

    def opening(self, u0, u1, z0, z1, picture, depth=.17, reveal="plaster", shade=.92, lit=None):
        """A window or door: recessed with reveals when near, a flat picture when far."""
        b = self.b
        lit = float(rng.random()) if lit is None else lit
        if b.far:
            b.patch(self.rect(u0, u1, z0, z1, .03), picture, shade, lit)
            return
        back, front = self.rect(u0, u1, z0, z1, -depth), self.rect(u0, u1, z0, z1)
        b.patch(back, picture, shade, lit)
        b.strip([front[0], back[0], back[3], front[3]], reveal, 0, (.3, .7), .68)
        b.strip([back[1], front[1], front[2], back[2]], reveal, 0, (.3, .7), .68)
        b.strip([back[3], back[2], front[2], front[3]], reveal, 0, (.3, .5), .5)
        if z0 > 0:
            b.strip([front[0], front[1], back[1], back[0]], reveal, 0, (.3, .5), .9)

    def window(self, u, z, w=1.1, h=1.4):
        """Near windows have depth, a sill and open shutters. Far ones are one picture."""
        b = self.b
        if b.far:
            b.patch(self.rect(u - w, u + w, z, z + h, .03), "distant", 1, float(rng.random()))
            return
        self.opening(u - w / 2, u + w / 2, z, z + h, "window")
        self.slab(u - w / 2 - .12, u + w / 2 + .12, z - .12, z, .13, "stone", (.1, .16))
        for side in (-1, 1):
            a, c = sorted((u + side * (w / 2 + .03), u + side * (w / 2 + .52)))
            p, q = self.rect(a, c, z - .02, z + h + .02), self.rect(a, c, z - .02, z + h + .02, .06)
            b.patch(q, "shutter")
            b.patch([p[0], q[0], q[3], p[3]], "shutter", .6, box=(0, 0, .08, 1))
            b.patch([q[1], p[1], p[2], q[2]], "shutter", .6, box=(0, 0, .08, 1))


def sides(b, w, d, y0=None):
    """Front, right, back and left walls of a block w to each side and d deep to the back."""
    f = -d if y0 is None else y0
    return (Side(b, 2 * w, (-w, f), (1, 0)), Side(b, d - f, (w, f), (0, 1)),
            Side(b, 2 * w, (w, d), (-1, 0)), Side(b, d - f, (-w, d), (0, -1)))


def slope(b, low0, low1, high1, high0, name="slate"):
    """A roof plane from its eaves edge to its ridge edge, with a visible lower edge."""
    p = [np.asarray(q, float) for q in (low0, low1, high1, high0)]
    rise = np.linalg.norm((p[3] + p[2] - p[0] - p[1]) / 2)
    unit = 2.56 if name == "slate" else 99
    count = max(1, math.ceil(rise / unit - .15))
    for i in range(count):
        t0, t1 = i / count, (i + 1) / count
        q = [p[0] + (p[3] - p[0]) * t0, p[1] + (p[2] - p[1]) * t0, p[1] + (p[2] - p[1]) * t1, p[0] + (p[3] - p[0]) * t1]
        if name == "slate":
            b.strip(q, name, i * 1.3, (0, min(1, rise / count / unit)))
        else:
            b.patch(q, name)
    down = np.array([0, 0, .16])
    b.strip([p[0] - down, p[1] - down, p[1], p[0]], "timber", 0, (.27, .48), .7)
    if not b.far:
        b.strip([p[1] - down, p[0] - down, p[3] - down, p[2] - down], "timber", 0, (0, 1), .45)


def gable(b, w, d, eave, ridge, along, out=.45, wall="plaster", roof="slate", window=True):
    """Gable roof with closed ends. `along` is the ridge direction. Eaves carry on down the same slope."""
    X, Y = w + out, d + out
    low, lift = eave - (ridge - eave) / (w if along == "y" else d) * out, .12
    if along == "y":
        slope(b, (X, -Y, low + lift), (X, Y, low + lift), (0, Y, ridge + lift), (0, -Y, ridge + lift), roof)
        slope(b, (-X, Y, low + lift), (-X, -Y, low + lift), (0, -Y, ridge + lift), (0, Y, ridge + lift), roof)
        ends = [((-w, -d), (w, -d), (0, -d)), ((w, d), (-w, d), (0, d))]
        verge = [((s * X, y), (0, y)) for y in (-Y, Y) for s in (-1, 1)]
    else:
        slope(b, (-X, -Y, low + lift), (X, -Y, low + lift), (X, 0, ridge + lift), (-X, 0, ridge + lift), roof)
        slope(b, (X, Y, low + lift), (-X, Y, low + lift), (-X, 0, ridge + lift), (X, 0, ridge + lift), roof)
        ends = [((w, -d), (w, d), (w, 0)), ((-w, d), (-w, -d), (-w, 0))]
        verge = [((x, y), (x, 0)) for x in (-X, X) for y in (-Y, Y)]
    _, y, _, h = REGION[wall]
    bottom, top = (y + 2) / H, (y + 2 + (h - 4) * min(1, (ridge - eave) / 3.3)) / H
    for p, q, r in ends:
        span = math.dist(p, q)
        b.face([(*p, eave), (*q, eave), (*r, ridge)], [(0, bottom), (span / TILE, bottom), (span / 2 / TILE, top)],
               [.85, .85, .7], float(wall == "plaster"))
    if window and along == "y":
        front = sides(b, w, d)[0]
        b.patch(front.rect(w - .48, w + .48, eave + .55, eave + 1.51, .04), "round", 1, float(rng.random()))
        if not b.far:  # hoist beam for lifting goods from boats
            b.box(-.07, .07, -d - .95, -d, ridge - .78, ridge - .62)
            b.box(-.02, .02, -d - .84, -d - .8, ridge - 1.3, ridge - .78)
    if b.far:
        return
    for (x0, y0), (x1, y1) in verge:  # boards along the gable edges
        b.strip([(x0, y0, low - .12), (x1, y1, ridge - .12), (x1, y1, ridge + .16), (x0, y0, low + .16)], "timber", 0, (.52, .73), .9)
    e = .13
    b.box(*((-e, e, -Y, Y) if along == "y" else (-X, X, -e, e)), ridge + .02, ridge + .2, "stone", (.1, .2), .7)


def chimney(b, x, y, base, top):
    b.box(x - .35, x + .35, y - .35, y + .35, base, top, "stone", (0, .9))
    if not b.far:
        b.box(x - .44, x + .44, y - .44, y + .44, top - .28, top - .1, "stone", (.1, .2))


def lamp(b, side, u, z):
    if b.far:
        return
    side.slab(u - .03, u + .03, z + .42, z + .48, .42)
    x, y, _ = side.at(u, z, .4)
    c = [(x - .13, y - .13), (x + .13, y - .13), (x + .13, y + .13), (x - .13, y + .13)]
    for p, q in zip(c, c[1:] + c[:1]):
        b.patch([(*p, z), (*q, z), (*q, z + .36), (*p, z + .36)], "paper", 1, 0, (.26, .26, .49, .49))
    b.box(x - .17, x + .17, y - .17, y + .17, z + .36, z + .42)


def arcade_front(b, t, w, d, deep, top, door_hole, picture):
    """Ground floor set back behind stone piers and arches."""
    inner = sides(b, w, d, -d + deep)
    holes = [door_hole, *[(u - .75, u + .75, .9, 2.35) for u in (1.5, 2 * w - 1.5)]]
    cut = [] if b.far else holes
    inner[0].wall(0, .7, "stone", cut, (.55, .75))
    inner[0].wall(.7, top, "plaster", cut, (.75, .6))
    for h in holes:
        inner[0].opening(*h, "window" if h[2] else picture, .15, shade=.75)
    for k in (1, 3):
        inner[k].wall(0, .7, "stone", (), (.62, .9))
        inner[k].wall(.7, top, "plaster", (), (.9, .97))
    b.strip([(-w, -d + deep, top), (w, -d + deep, top), (w, -d, top), (-w, -d, top)], "timber", 0, (0, 1), .42)
    edges = np.linspace(-w, w, len(t["bays"]) + 1)
    for x in edges:
        a = min(max(-w, x - .25), w - .5)
        b.box(a, a + .5, -d, -d + .5, 0, top, "stone")
    for x0, x1 in zip(edges, edges[1:]):
        l, r = x0 + (.25 if x0 > -w else .5), x1 - (.25 if x1 < w else .5)
        curve = [((l + r) / 2 - (r - l) / 2 * math.cos(a), 2.05 + .95 * math.sin(a)) for a in np.linspace(0, math.pi, 4 if b.far else 9)]
        for (ax, az), (bx, bz) in zip(curve, curve[1:]):
            q = [(ax, -d, az), (bx, -d, bz), (bx, -d, top), (ax, -d, top)]
            b.strip(q, "stone", ax + w, (.2, .7))
            b.strip([(x, y + .5, z) for x, y, z in q][::-1], "stone", ax + w, (.2, .7), .7)
            b.strip([(ax, -d + .5, az), (bx, -d + .5, bz), (bx, -d, bz), (ax, -d, az)], "stone", 0, (.1, .3), .6)
    for side in (-1, 1):  # lintels over the open ends
        x = side * (w - .25)
        b.box(x - .25, x + .25, -d + .5, -d + deep, 2.7, top, "stone", (.1, .5), .9, True)


def house(b, t):
    """Any plastered town house. Bays, floors, door, arcade and roof come from the type table."""
    w, d, eave = t["width"] / 2, t["depth"] / 2, t["eave"]
    bays, deep = t["bays"], t.get("arcade", 0)
    levels = [*t["floors"], eave]
    centres = [sum(bays[:i]) + bays[i] / 2 for i in range(len(bays))]
    around = sides(b, w, d)
    dw, dh, door_u = t["door"]["w"], t["door"]["h"], w + t["door"]["x"]
    door_hole, picture = (door_u - dw / 2, door_u + dw / 2, 0, dh), "double" if dw > 1.5 else "door"
    for k, side in enumerate(around):
        for f, (z0, z1) in enumerate(zip(levels, levels[1:])):
            if f == 0 and deep and k != 2:
                continue
            if k in (0, 2):
                at = centres
            else:
                at = [side.width * .3, side.width * .7] if f and not b.far else []
            holes = [(u - .55, u + .55, z0 + 1.12, z0 + 2.55) for u in at]
            entry = None
            if f == 0 and k == 0:
                holes = [h for h in holes if abs((h[0] + h[1]) / 2 - door_u) > dw / 2 + .9]
                entry = door_hole
            if f == 0 and k == 2 and "boat_door" in t:
                gate = t["boat_door"]
                holes, entry, picture = [], (w - gate["w"] / 2, w + gate["w"] / 2, 0, gate["h"]), "gateway"
            cut = [] if b.far else holes + ([entry] if entry else [])
            if f == 0:
                side.wall(0, .7, "stone", cut, (.62, .9))
            side.wall(z0 if f else .7, z1, "plaster", cut, (.88, .97))
            for h in holes:
                u = (h[0] + h[1]) / 2
                side.window(u, h[2], h[1] - h[0], h[3] - h[2])
                if k == 0 and f and not b.far and rng.random() < .45:
                    side.slab(u - .5, u + .5, h[2] - .2, h[2] + .02, .34, "timber", (.02, .23), .1)
                    x, y, _ = side.at(u, 0, .24)
                    for j in (-.26, .24):
                        bush(b, x + side.r[0] * j, y + side.r[1] * j, h[2], .27, .16, .24, int(j > 0))
            if entry:
                u0, u1, _, top = entry
                side.opening(*entry, picture, .22)
                if not b.far:
                    side.slab(u0 - .18, u0, 0, top, .07)
                    side.slab(u1, u1 + .18, 0, top, .07)
                    side.slab(u0 - .22, u1 + .22, top, top + .2, .1)
            if b.far:
                continue
            if f:
                side.slab(0, side.width, z0 - .12, z0 + .12, .07)
            for u in ([0, *np.cumsum(bays)] if k in (0, 2) else [0, side.width]):
                a = min(max(0, u - .11), side.width - .22)
                side.slab(a, a + .22, z0 + .12 if f else .7, z1 - (.12 if f < len(levels) - 2 else 0), .06)
    if deep:
        arcade_front(b, t, w, d, deep, levels[1], door_hole, picture)
    gable(b, w, d, eave, t["ridge"], "y" if t["roof"] == "gable-front" else "x")
    return around[0]


def wide(b, t):
    house(b, t)
    chimney(b, 2.6, 1.6, t["eave"], t["ridge"] + .9)


def watergate(b, t):
    house(b, t)
    for i in range(0 if b.far else 4):  # steps down to the canal
        y = t["depth"] / 2 + .35 * i
        b.box(-1.5, 1.5, y, y + .35, -1.4, -.2 * (i + 1), "stone")


def inn(b, t):
    front = house(b, t)
    w, d, out, z = t["width"] / 2, t["depth"] / 2, t["balcony"], 3.6
    for x in (-4.6, 4.6):
        chimney(b, x, 0, t["eave"] + 2, t["ridge"] + 1.1)
    b.box(-w + .4, w - .4, -d - out, -d, z - .2, z - .04, "timber", (0, 1), bottom=True)
    b.box(-w + .4, w - .4, -d - out, -d - out + .1, z + .9, z + 1)
    for x in np.linspace(-w + .5, w - .5, 6 if b.far else 46):
        b.box(x - .03, x + .03, -d - out + .02, -d - out + .08, z - .04, z + .9)
    for x in (-w + .55, -w / 2, w / 2, w - .55):
        b.box(x - .1, x + .1, -d - out, -d - out + .2, 0, z - .2)
    b.patch(front.rect(w + 2.2, w + 4.4, 2.5, 3.3, .12), "board")
    if not b.far:
        letters(b, front, w + 3.3, 2.9, .62, "客 棧", .15)
    for u in (w - 1.5, w + 1.5):
        lamp(b, front, u, 2.2)


def pyramid(b, r, z0, z1, name):
    c = [(-r, -r), (r, -r), (r, r), (-r, r)]
    for p, q in zip(c, c[1:] + c[:1]):
        face = [(*p, z0), (*q, z0), (0, 0, z1), (0, 0, z1)]
        b.patch(face, name) if name == "copper" else slope(b, *face)
    b.strip([(x, y, z0) for x, y in c[::-1]], "timber", 0, (0, 1), .5)
    b.box(-.06, .06, -.06, .06, z1 - .2, z1 + 1.2)


def belfry(b, half, z0, z1, sill, centres, wide_):
    for side in sides(b, half, half):
        holes = [(u - wide_ / 2, u + wide_ / 2, sill, z1 - .5) for u in centres]
        side.wall(z0, z1, "stone", [] if b.far else holes)
        for h in holes:
            side.opening(*h, "arched", .18, "stone", lit=.1)


def hall(b, t):
    w, d, eave, r, k = t["width"] / 2, t["depth"] / 2, t["eave"], t["ridge"], .42
    for i, side in enumerate(sides(b, w, d)):
        at = [1.5 + 3 * j for j in range(7)] if i in (0, 2) else [2.5, 7.5, 12.5]
        tall = [(u - .75, u + .75, 1.2, 4.2) for u in at if i or abs(u - w) > 4]
        small = [(u - .6, u + .6, 6.3, 8.3) for u in at]
        doors = [(w - 1.2, w + 1.2, 0, 3.2)] if i == 0 else []
        side.wall(0, 5.2, "stone", [] if b.far else tall + doors, (.7, 1))
        side.wall(5.2, eave, "stone", [] if b.far else small, (.95, 1))
        for group, name in ((tall, "arched"), (small, "window"), (doors, "double")):
            for h in group:
                side.opening(*h, name, .25, "stone")
        if not b.far:
            side.slab(-.1, side.width + .1, 5.0, 5.3, .16, "stone", (.1, .25))
            side.slab(-.1, side.width + .1, eave - .45, eave, .28, "stone", (.1, .3))
    e = [(-w - .6, -d - .6), (w + .6, -d - .6), (w + .6, d + .6), (-w - .6, d + .6)]
    for p, q in zip(e, e[1:] + e[:1]):
        slope(b, (*p, eave), (*q, eave), (q[0] * k, q[1] * k, r), (p[0] * k, p[1] * k, r))
    b.strip([(x * k, y * k, r) for x, y in e], "slate")
    belfry(b, 2.5, r - .6, t["top"] - 3.5, r + .6, (1, 2.5, 4), .8)
    pyramid(b, 3, t["top"] - 3.5, t["top"], "copper")
    for i in range(3):  # porch steps, columns and pediment
        g = .3 * (2 - i)
        b.box(-4.2 - g, 4.2 + g, -d - 2.4 - g, -d, .15 * i, .15 * (i + 1), "stone", (.1, .25))
    for x in (-3.7, -1.9, 1.9, 3.7):
        ring = [(x + .24 * math.cos(a), -d - 2 + .24 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 5 if b.far else 11)[:-1]]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            b.strip([(*p, .45), (*q, .45), (*q, 4.2), (*p, 4.2)], "stone", 0, (.35, .48))
        for z0, z1 in () if b.far else ((.45, .65), (4.1, 4.35)):
            b.box(x - .34, x + .34, -d - 2.34, -d - 1.66, z0, z1, "stone", (.1, .2))
    y = -d - 2.4
    b.box(-4.2, 4.2, y, -d, 4.35, 4.8, "stone", (.1, .35), bottom=True)
    b.strip([(-4.2, y, 4.8), (4.2, y, 4.8), (0, y, 6.2), (0, y, 6.2)], "stone", 0, (0, .7))
    slope(b, (4.5, y - .2, 4.75), (4.5, -d, 4.75), (0, -d, 6.3), (0, y - .2, 6.3))
    slope(b, (-4.5, -d, 4.75), (-4.5, y - .2, 4.75), (0, y - .2, 6.3), (0, -d, 6.3))


def fishing_boat(b):
    def hull(u,h,side):
        return (.6+side*1.26*(1-u*u)*math.sin(h*1.53), u*(4+.46*h),
                .44+1.52*h+u*u*(.18+(.42 if u<0 else .2)*h))

    for y in (-3,0,3):
        b.box(.26,.94,y-.16,y+.16,.03,.35)
    b.box(.53,.67,-4,4,.35,.46)
    for end in (-1,1):
        post=[(.6,end*3.8,.42),hull(end,0,1),(.6,end*4.32,1.24),hull(end,1,1)]
        for a,c in zip(post,post[1:]):
            closed_bar(b,a,c,.04)
    for side in (-1,1):
        for u in np.linspace(-.91,.91,11):
            for j in range(4):
                closed_bar(b,hull(u,j/4,side),hull(u,(j+1)/4,side),.032,sides=3)
        for a in range(-4,4):
            u,v=a/4,(a+1)/4
            closed_bar(b,hull(u,1,side),hull(v,1,side),.032)
            for j in range(5):
                face=[]
                for station,h in ((u,j),(v,j),(v,j+1),(u,j+1)):
                    x,y,z=hull(station,h*.115,side)
                    face.append((x+side*.04*(1-station**2),y,z))
                b.strip(face if side==1 else face[::-1],"timber",0,(.04,.23),.78+.08*(j%2))
        for u in (-.72,-.25,.25,.72):
            x,y,z=hull(u,.7,side)
            closed_bar(b,(x+side*.75,y,.05),(x,y,z),.05)
    for y in (-1,1):
        for side in (-1,1):
            closed_bar(b,(-2.7+side*.47,y,.05),(-2.7+side*.24,y,.82),.05)
        b.box(-3.17,-2.23,y-.06,y+.06,.78,.9)
    for j in range(3):
        x=-3.15+.31*j
        b.box(x,x+.28,-1.7,1.7,.9,.99)
    for y in (-.23,.23):
        closed_bar(b,(2.7,y,.06),(1.87,y,1.9),.032)
    for f in (.16,.34,.52,.7,.88):
        x,z=2.7-.83*f,.06+1.84*f
        closed_bar(b,(x,-.23,z),(x,.23,z),.024)


def fish(b,x,y,base,n):
    angle=math.radians((-3,2,-1,2,-2,1)[n])
    length=(.40,.42,.38,.44,.36,.41)[n]
    def point(a,u,v):
        a*=length
        return (x+u*math.cos(angle)-a*math.sin(angle),
                y+u*math.sin(angle)+a*math.cos(angle),base+.035+v)
    px,py,w,h=REGION["plaster"]
    uv=((px+.5*w)/W,(py+.2*h)/H)
    def face(points):
        b.face(points,[uv]*len(points),[max(.75,min(1,.875+2.5*((p[0]-x)*math.cos(angle)+(p[1]-y)*math.sin(angle)))) for p in points])
    rings=[]
    for a,r,count in ((-.32,.19,3),(-.15,.78,6),(.16,1,6),(.47,.23,3)):
        rings.append([point(a,.057735*r*math.sin(k*math.tau/count),.035*r*math.cos(k*math.tau/count)) for k in range(count)])
    face(rings[0][::-1])
    face(rings[-1])
    for left,right in zip(rings,rings[1:]):
        for k in range(6):
            corners=[left[k*len(left)//6],left[((k+1)%6)*len(left)//6],
                     right[((k+1)%6)*len(right)//6],right[k*len(right)//6]]
            face(list(dict.fromkeys(corners)))
    for side in (-1,1):
        tail=[point(-.31,0,0),point(-.53,.047*side,0),point(-.44,0,0)]
        face(tail if side<0 else tail[::-1])
    face([point(-.1,-.034,.004),point(.01,-.061,.004),point(.14,-.048,.004)])


def fish_tray(b, x, y, bottom, width, depth, count):
    left, right = x-width/2, x+width/2
    front, back = y-depth/2, y+depth/2
    floor, rim = bottom+.04, bottom+.10
    b.box(left+.03,right-.03,front+.03,back-.03,bottom,floor)
    for edge in (left,right-.03):
        b.box(edge,edge+.03,front,back,bottom,rim)
    for edge in (front,back-.03):
        b.box(left+.03,right-.03,edge,edge+.03,bottom,rim)
    spacing=(width-.06)/count
    for n in range(count):
        fish(b,left+.03+spacing*(n+.5),y,floor,n)


def barn(b, t, wall):
    """Warehouse or boat shed. The shed front stays open."""
    w, d, eave, g, slip = t["width"] / 2, t["depth"] / 2, t["eave"], t["door"], t.get("slip")
    for k, side in enumerate(sides(b, w, d)):
        gate = [(w - g["w"] / 2, w + g["w"] / 2, 0, g["h"])] if k == 0 else []
        at = ([] if slip else [2, 2 * w - 2]) if k == 0 else [] if k == 2 else [side.width * q for q in (.2, .5, .8)]
        windows = [(u - .6, u + .6, 1.7, 2.7) for u in at]
        side.wall(0, eave, wall, (gate if slip or not b.far else []) + ([] if b.far else windows), (.65, 1))
        for h in windows:
            side.opening(*h, "window", .2, wall)
        if gate and not slip:
            side.opening(*gate[0], "gateway", .25, wall)
        if b.far:
            continue
        if wall == "timber":
            for u in np.linspace(0, side.width - .24, round(side.width / 4) + 1):
                if not any(h[0] - .1 < u < h[1] - .05 for h in gate):
                    side.slab(u, u + .24, 0, eave, .08)
        for h in gate:
            side.slab(h[0] - .3, h[1] + .3, h[3], h[3] + .3, .14)
    gable(b, w, d, eave, t["ridge"], "y", window=False, wall="stone" if wall == "stone" else "plaster")
    if slip:  # floor, rails and stacked timber seen through the open front
        b.strip([(-w, -d, .03), (w, -d, .03), (w, d, .03), (-w, d, .03)], "timber", 0, (0, 1), .5)
        if not b.far:
            fishing_boat(b)
        for x in () if b.far else (-1.1, 1.1):
            b.box(x - .12, x + .12, -d - .3, d - 3, .03, .22)
        for i in range(0 if b.far else 5):
            b.box(-5.4 + .38 * i, -5.1 + .38 * i, -2, 5, .05, .33 + .3 * (i % 2))
    else:
        b.patch(sides(b, w, d)[0].rect(w - .8, w + .8, eave + .9, eave + 2.6, .05), "double")
        if not b.far:
            b.box(-.08, .08, -d - 1.1, -d, eave + 3, eave + 3.16)


def market(b, t):
    w, d, eave = t["width"] / 2, t["depth"] / 2, t["eave"]
    for i in range(7):
        x = min(max(-w + .15, -w + 4 * i), w - .15)
        for y in (-d + .15, -2.2, 2.2, d - .15):
            b.box(x - .15, x + .15, y - .15, y + .15, 0, eave + (0 if abs(y) > 3 else 2.2))
            if not b.far:
                b.box(x - .25, x + .25, y - .25, y + .25, 0, .35, "stone", (0, .2))
    for y in (-d + .15, d - .15):
        b.box(-w, w, y - .14, y + .14, eave - .3, eave, bottom=True)
    gable(b, w, d, eave, t["ridge"], "x", wall="timber", window=False)
    for x in (-10, -6, -2, 6, 10):
        for y in (-4.6, 4.6):
            b.box(x - 1.4, x + 1.4, y - .7, y + .7, .75, .85, "timber", (0, 1), bottom=True)
            if b.far:
                continue
            for sx in (-1.25, 1.25):
                for sy in (-.55, .55):
                    b.box(x + sx - .05, x + sx + .05, y + sy - .05, y + sy + .05, 0, .75)
            for k in range(3):
                c = x - .9 + .9 * k
                if x == -2 and k == 1:
                    fish_tray(b,c,y,.85,.74,.53,6)
                else:
                    b.box(c-.36,c+.36,y-.45,y+.45,.85,1.1+.06*k,"timber",(.5,.98))



def stall(b, t):
    w, d = t["width"] / 2, t["depth"] / 2
    for x in (-w + .06, w - .06):
        b.box(x - .05, x + .05, -d + .05, -d + .15, 0, 2.35)
        b.box(x - .05, x + .05, d - .15, d - .05, 0, 2.8)
    b.box(-w + .2, w - .2, -d + .35, -d + 1.15, .06, .88, "timber", (0, 1))
    b.box(-w + .1, w - .1, -d + .28, -d + 1.22, .88, .95, "timber", (.52, .73))
    X, a, c = w + .2, -d - .35, d + .1
    b.patch([(-X, a, 2.4), (X, a, 2.4), (X, c, 2.95), (-X, c, 2.95)], "awning")
    b.patch([(-X, a, 2.12), (X, a, 2.12), (X, a, 2.4), (-X, a, 2.4)], "awning", .9, box=(0, 0, 1, .2))
    if b.far:
        return
    for i in range(4):  # trays of fish and vegetables
        x = -1.02 + .68 * i
        if i % 2 == 0:
            fish_tray(b,x,-d+.735,.95,.62,.63,5)
        else:
            b.box(x-.29,x+.29,-d+.42,-d+1.05,.95,1.06,"timber",(.5,.98))
            for n in range(7):
                angle=n*math.tau/6
                cx=x+(.174*math.cos(angle) if n<6 else 0)
                cy=-d+.74+(.18*math.sin(angle) if n<6 else 0)
                ring(b,cx,cy,.034,1.06,1.12,"copper",6,r1=.077)
                ring(b,cx,cy,.077,1.12,1.175,"copper",6,r1=.025,cap="copper")
    b.patch([(.75, -d - .02, 1.75), (1.35, -d - .02, 1.75), (1.35, -d - .02, 2.08), (.75, -d - .02, 2.08)], "board")


def bridge_gate(b, t):
    w, d, eave, pier, top = t["width"] / 2, t["depth"] / 2, t["eave"], t["bays"][0], t["door"]["h"]
    for x0, x1 in ((-w, -w + pier), (w - pier, w)):
        for z0, z1 in ((0, 1.92), (1.92, 3.84), (3.84, eave)):
            b.box(x0, x1, -d, d, z0, z1, "stone")
        if not b.far:
            b.box(x0 - .12, x1 + .12, -d - .12, d + .12, 0, .6, "stone", (0, .31))
            b.box(x0 - .1, x1 + .1, -d - .1, d + .1, eave - .62, eave - .3, "stone", (.1, .3))
    b.box(-w + pier, w - pier, -d + .2, d - .2, top, eave, "stone", (0, .94), bottom=True)
    b.box(-w + pier, w - pier, -d, -d + .2, top - .05, top + .25, bottom=True)
    gable(b, w, d, eave, t["ridge"], "x", .5, "stone", window=False)
    for side in sides(b, w, d)[::2]:
        side.slab(w - 2.1, w + 2.1, top + .12, top + 1.12, .72, "timber", (.5, .73), .6)
        b.patch(side.rect(w - 2, w + 2, top + .2, top + 1.04, .735), "board")
        if not b.far:
            letters(b, side, w, top + .62, .8, "帕納雷澤", .75)
            for u in (w - 1.7, w + 1.7):
                side.slab(u - .05, u + .05, top + 1.1, top + 1.2, .68)
        for u in (pier - .35, 2 * w - pier + .35):
            lamp(b, side, u, 3.3)


def gauge_tower(b, t):
    w = t["width"] / 2
    for k, side in enumerate(sides(b, w, w)):
        windows = [(u - .4, u + .4, z, z + 1.5) for z in (5.5, 10, 14.5, 19, 23) for u in (1.4, 6.6)]
        entry = [(w - .7, w + .7, 0, 2.4)] if k == 0 else []
        side.wall(0, 27, "stone", [] if b.far else windows + entry, (.75, 1))
        for h in windows + entry:
            side.opening(*h, "arched" if h[2] else "door", .25, "stone")
        for i in range(2):  # enamel scale
            b.patch(side.rect(w - .9, w + .9, 4.4 + 10.4 * i, 14.8 + 10.4 * i, .08), "gauge")
        if not b.far:
            for u0, u1, z0, z1, out, name in ((0, .9, 0, 27, .18, "stone"), (2 * w - .9, 2 * w, 0, 27, .18, "stone"),
                                              (w - 1.1, w - .9, 4.2, 25.4, .14, "timber"), (w + .9, w + 1.1, 4.2, 25.4, .14, "timber")):
                for j in range(math.ceil((z1 - z0) / 1.92) if name == "stone" else 1):
                    low = z0 + 1.92 * j if name == "stone" else z0
                    side.slab(u0, u1, low, min(z1, low + 1.92) if name == "stone" else z1, out, name, (.02, .98) if name == "stone" else (.02, .23))
    b.box(-w - .7, w + .7, -w - .7, w + .7, 27, 27.8, "stone", (0, .45), bottom=True)
    for side in () if b.far else sides(b, w + .7, w + .7):
        for i in range(8):
            side.slab(.1 + 1.17 * i, .8 + 1.17 * i, 27.8, 28.5, 0, "stone", (.1, .4), -.35)
    belfry(b, 3, 27.8, 31, 28.4, (1.2, 3, 4.8), 1.1)
    pyramid(b, 3.6, 31, 36, "copper")


def lantern_tower(b, t):
    w = t["width"] / 2
    b.box(-w - .2, w + .2, -w - .2, w + .2, 0, 1.2, "stone", (0, .62))
    levels = [1.2, 4.9, 8.6, 12.3, 16]
    for z0, z1 in zip(levels, levels[1:]):
        a, c = (w * (1 - .14 * z / 16) for z in (z0, z1))
        for k in range(4):
            def at(x, y, z, k=k):
                return (*[(x, y), (-y, x), (-x, -y), (y, -x)][k], z)
            for i in range(6):
                l, r = -1 + i / 3, -1 + (i + 1) / 3
                b.strip([at(r * a, -a, z0), at(r * c, -c, z1), at(l * c, -c, z1), at(l * a, -a, z0)], "timber", i * 2.1, (0, 1), .95)
            if b.far:
                continue
            for s in (-1, 1):  # crossed braces
                q = [at(s * a, -a - .1, z0), at(s * a, -a - .1, z0 + .32), at(-s * c, -c - .1, z1), at(-s * c, -c - .1, z1 - .32)]
                b.strip([q[0], q[3], q[2], q[1]], "timber", 0, (.27, .48), .62)
            b.strip([at(-a, -a - .1, z0 - .12), at(a, -a - .1, z0 - .12), at(a, -a - .1, z0 + .18), at(-a, -a - .1, z0 + .18)], "timber", 0, (.27, .48), .7)
    b.patch(sides(b, w + .2, w + .2)[0].rect(w - .4, w + .8, 0, 2.3, .05), "door")
    b.box(-3.7, 3.7, -3.7, 3.7, 15.8, 16.1, "timber", (0, 1), bottom=True)
    for side in sides(b, 3.4, 3.4):
        for i in range(2):
            b.patch(side.rect(3.4 * i, 3.4 * (i + 1), 16.1, 20.5), "paper")
    pyramid(b, 4.2, 20.5, 24, "slate")


def stilt_hut(b, t):
    w, d, eave = t["width"] / 2, t["depth"] / 2, t["eave"]
    for k, side in enumerate(sides(b, w, d)):
        holes = [(.95, 2.05, 0, 2.1), (3.9, 5.1, .95, 1.95)] if k == 0 else [(2.4, 3.6, .95, 1.95)]
        side.wall(0, eave, "timber", [] if b.far else holes, (.75, 1))
        for h in holes:
            side.opening(*h, "window" if h[2] else "door", .12, "timber", lit=.2)
        for u in () if b.far else (0, side.width - .2):
            side.slab(u, u + .2, 0, eave, .06)
    gable(b, w, d, eave, t["ridge"], "y", .7, "timber", "thatch", window=False)


# ---------- bridges, quays and street furniture ----------
def beam(b, p, q, half, name="timber", v=(.02, .23), shade=1.0):
    """A square bar between any two points."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    along = (q - p) / np.linalg.norm(q - p)
    side = np.cross(along, (0, 0, 1) if abs(along[2]) < .95 else (1, 0, 0))
    side = side / np.linalg.norm(side) * half
    up = np.cross(side, along)
    up = up / np.linalg.norm(up) * half
    c = [-side - up, side - up, side + up, -side + up]
    for i, (a, d) in enumerate(zip(c, c[1:] + c[:1])):
        b.strip([p + d, q + d, q + a, p + a], name, i * 1.3, v, shade * (.6 if i == 0 else 1))
    for end, order in ((p, c), (q, c[::-1])):
        b.strip([end + k for k in order], name, 0, v, shade * .8)


def ring(b, x, y, r, z0, z1, name, sides_=8, v=(0, 1), shade=1.0, r1=None, cap=None):
    """An upright drum."""
    a = np.linspace(0, 2 * math.pi, sides_ + 1)
    low = [(x + r * math.cos(k), y + r * math.sin(k), z0) for k in a]
    high = [(x + (r1 or r) * math.cos(k), y + (r1 or r) * math.sin(k), z1) for k in a]
    u = 0
    for i in range(sides_):
        b.strip([low[i], low[i + 1], high[i + 1], high[i]], name, u, v, shade)
        u += math.dist(low[i], low[i + 1])
    if cap:
        _, ry, _, rh = REGION[cap]
        b.face(high[:-1], [((p[0] - x + r) / TILE, (ry + rh * (.1 + .5 * (p[1] - y + r) / (2 * r))) / H) for p in high[:-1]], shade)


def lantern(b, x, y, z, s=.15):
    c = [(x - s, y - s), (x + s, y - s), (x + s, y + s), (x - s, y + s)]
    for p, q in zip(c, c[1:] + c[:1]):
        b.patch([(*p, z), (*q, z), (*q, z + 2.4 * s), (*p, z + 2.4 * s)], "paper", 1, 0, (.26, .26, .49, .49))
    e = s * 1.35
    c = [(x - e, y - e), (x + e, y - e), (x + e, y + e), (x - e, y + e)]
    for p, q in zip(c, c[1:] + c[:1]):
        b.strip([(*p, z + 2.4 * s), (*q, z + 2.4 * s), (x, y, z + 3.4 * s), (x, y, z + 3.4 * s)], "slate", 0, (.1, .3), .6)


def letters(b, side, u, z, size, words, out):
    """Raised lettering centred on u, cut from the open font that ships with Blender."""
    curve = bpy.data.curves.new("Sign", "FONT")
    curve.body, curve.size, curve.align_x, curve.align_y, curve.resolution_u = words, size, "CENTER", "CENTER", 2
    fonts = Path(bpy.utils.resource_path("LOCAL")) / "datafiles/fonts"
    curve.font = bpy.data.fonts.load(str(fonts / "Noto Sans CJK Regular.woff2"), check_existing=True)
    obj = bpy.data.objects.new("Sign", curve)
    bpy.context.scene.collection.objects.link(obj)
    mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    points = [side.at(u + p.co.x, z + p.co.y, out) for p in mesh.vertices]
    x, y, w, h = REGION["paper"]
    spot = ((x + w * .12) / W, (y + h * .12) / H)
    for f in mesh.polygons:
        b.face([points[i] for i in f.vertices], [spot] * len(f.vertices), 1.1, lit=.2)
    bpy.data.objects.remove(obj)


def deck_at(t, length):
    """Same deck profile as deckHeight in city-map.js."""
    a, mid, _ = t["deck"]
    run = min(4.5, length / 3) if t["kind"] == "pontoon" else t.get("risers", 0) * t.get("going", 0)
    return run, (lambda s: mid if not run else a + (mid - a) * min(1, max(0, min(s, length - s)) / run))


def railing(b, length, half, high, spacing, rope=False, run=0):
    marks = []
    for x0, x1 in ((0, run), (run, length - run), (length - run, length)):  # posts stand where the slope changes
        if x1 > x0:
            marks += list(np.linspace(x0, x1, max(1, round((x1 - x0) / spacing)) + 1)[bool(marks):])
    for y in (-half, half):
        for s in marks:
            b.box(s - .07, s + .07, y - .07, y + .07, high(s) - .3, high(s) + 1.02)
        for s0, s1 in zip(marks, marks[1:]):
            for lift, r in ((.5, .03), (.94, .05)) if not rope else ((.9, .035),):
                p, q = (s0, y, high(s0) + lift), (s1, y, high(s1) + lift)
                if rope:  # sagging between posts
                    m = ((s0 + s1) / 2, y, (p[2] + q[2]) / 2 - .16)
                    beam(b, p, m, r, "plaster", (.4, .45), .62)
                    beam(b, m, q, r, "plaster", (.4, .45), .62)
                else:
                    beam(b, p, q, r)


def arch_bridge(b, t, length):
    half, (run, high) = t["width"] / 2, deck_at(t, length)
    n, wall, crown = t["risers"], .34, t["deck"][1] - .5
    rise = (t["deck"][1] - t["deck"][0]) / n
    inner = half - wall + .06
    for mirror in (False, True):
        at = (lambda s: length - s) if mirror else (lambda s: s)
        def quad(q, *rest):
            q = [(at(x), y, z) for x, y, z in q]
            b.strip(q if not mirror else [q[1], q[0], q[3], q[2]], *rest)
        for i in range(n):
            x0, x1 = i * t["going"], (i + 1) * t["going"]
            z0, z1 = .8 + max(0, i - .5) * rise, .8 + (i + .5) * rise
            quad([(x0, inner, z0), (x0, -inner, z0), (x0, -inner, z1), (x0, inner, z1)], "stone", i * 1.9, (.02, .15), .78)
            quad([(x1, -inner, z1), (x1, inner, z1), (x0, inner, z1), (x0, -inner, z1)], "stone", i * 1.3, (.51, .66), 1)
    b.strip([(run, -inner, t["deck"][1]), (length - run, -inner, t["deck"][1]), (length - run, inner, t["deck"][1]), (run, inner, t["deck"][1])], "stone", 0, (0, 1))
    steps = 20
    a0, span = 1.1, length - 2.2
    curve = [(a0 + span * (1 - math.cos(k)) / 2, -.3 + (crown + .3) * math.sin(k)) for k in np.linspace(0, math.pi, steps + 1)]
    for y, flip in ((-half, False), (half, True), (-half + wall, True), (half - wall, False)):
        outside = abs(y) == half
        for (x0, z0), (x1, z1) in [((0, -.6), (a0, -.6)), *zip(curve, curve[1:]), ((length - a0, -.6), (length, -.6))]:
            if x1 - x0 < .01:
                continue
            t0, t1 = high(x0) + .14, high(x1) + .14
            if not outside:
                z0, z1 = t0 - .35, t1 - .35
            q = [(x0, y, z0), (x1, y, z1), (x1, y, t1), (x0, y, t0)]
            b.strip([q[1], q[0], q[3], q[2]] if flip else q, "stone", x0, (max(0, 1 - (t0 - z0) / 1.92) if t0 - z0 < 1.92 else 0, 1), .95)
        if outside:
            for (x0, z0), (x1, z1) in zip(curve, curve[1:]):  # ring of arch stones
                o = y + (.05 if y > 0 else -.05)
                q = [(x0, o, z0), (x1, o, z1), (x1, o, z1 + .34), (x0, o, z0 + .34)]
                b.strip([q[1], q[0], q[3], q[2]] if flip else q, "stone", x0, (.34, .5), 1.08)
    for y0 in (-half, half - wall):
        for x0, x1 in ((0, run), (run, length - run), (length - run, length)):
            z0, z1 = high(x0) + .14, high(x1) + .14
            b.strip([(x0, y0, z0), (x1, y0, z1), (x1, y0 + wall, z1), (x0, y0 + wall, z0)], "stone", 0, (.35, .5), 1.05)
    for (x0, z0), (x1, z1) in zip(curve, curve[1:]):
        b.strip([(x1, -half, z1), (x0, -half, z0), (x0, half, z0), (x1, half, z1)], "stone", 0, (0, .4), .5)
    railing(b, length, half - wall / 2, lambda s: high(s) + .1, 1.7, run=run)
    for x in (.1, length - .1):
        for y in (-half + wall / 2, half - wall / 2):
            b.box(x - .22, x + .22, y - .22, y + .22, -.6, 2.0, "stone", (.1, .9))
            lantern(b, x, y, 2.0)


def plank_deck(b, length, half, high, marks, thick=.14):
    for x0, x1 in zip(marks, marks[1:]):
        count = max(1, round(x1 - x0))
        for i in range(count):
            a, c = x0 + (x1 - x0) * i / count, x0 + (x1 - x0) * (i + 1) / count
            b.strip([(c, -half, high(c)), (c, half, high(c)), (a, half, high(a)), (a, -half, high(a))], "timber", i * 2.7, (0, min(1, c - a)), .92 + .1 * (i % 2))
        for y, s in ((-half, 1), (half, -1)):
            q = [(x0, y, high(x0) - thick), (x1, y, high(x1) - thick), (x1, y, high(x1)), (x0, y, high(x0))]
            b.strip(q if s > 0 else [q[1], q[0], q[3], q[2]], "timber", 0, (.27, .48), .75)


def lift_bridge(b, t, length):
    half, (_, high) = t["width"] / 2, deck_at(t, length)
    plank_deck(b, length, half, high, [0, length], .2)
    for y in (-half + .3, -.8, .8, half - .3):
        b.box(0, length, y - .14, y + .14, .25, .62, "timber", (.02, .23), .7, True)
    railing(b, length, half - .12, high, 1.85)
    for x in (2.2, length - 2.2):
        b.box(x - .6, x + .6, -half - .5, half + .5, -.8, .3, "stone")
    x, top = 5.2, 8.4  # portal, balance beams and chains
    for y in (-half - .12, half + .12):
        b.box(x - .2, x + .2, y - .2, y + .2, -.2, top)
        beam(b, (x - 2.4, y, .5), (x, y, 5), .11)
        beam(b, (x - 4.9, y, top + .75), (x + 6.6, y, top - .1), .17)
        beam(b, (x + 6.4, y, top - .1), (x + 6.4, y, .8), .03, shade=.5)
    for z in (top - .9, top):
        b.box(x - .18, x + .18, -half - .35, half + .35, z, z + .3, bottom=True)
    b.box(x - 5.2, x - 4.2, -half - .35, half + .35, top + .35, top + 1.1, "timber", (0, 1), .8, True)
    b.box(x + 6.25, x + 6.55, -half - .3, half + .3, top - .3, top, bottom=True)
    for y in (-half - .12, half + .12):
        lantern(b, x + .42, y, 3.1)


def pontoon(b, t, length):
    half, (run, high) = t["width"] / 2, deck_at(t, length)
    plank_deck(b, length, half, high, [0, run, length - run, length])
    for x in np.arange(run, length - run + .1, 3.2):
        b.box(x - .75, x + .75, -half + .12, half - .12, -.3, .38, "timber", (0, 1), .7)
    railing(b, length, half - .1, high, 2.6, True, run)


def bridge_model(b, t):
    length = math.dist(*t["path"])
    {"arch": arch_bridge, "lift": lift_bridge, "pontoon": pontoon}[t["kind"]](b, t, length)


def quay(b, isle):
    """Wall down into the water with a projecting kerb, in map coordinates."""
    ring_, level = [np.array(p, float) for p in isle["polygon"]], isle["level"]
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(ring_, ring_[1:] + ring_[:1]))
    ring_ = ring_ if area > 0 else ring_[::-1]
    wood_ = isle["id"].startswith("islet")
    u = 0
    for p, q in zip(ring_, ring_[1:] + ring_[:1]):
        length = np.linalg.norm(q - p)
        d = (q - p) / length
        side = Side(b, length, p, d)
        if wood_:
            side.slab(-.1, length + .1, level - .34, level + .02, .12, "timber", (.02, .48), -.4)
            for x in np.arange(.5, length, 2.4):
                side.slab(x - .13, x + .13, -.6, level + .25, .3)
            continue
        low = level - 1.5
        b.strip(side.rect(0, length, low, level - .2, .03), "stone", u, (.22, .9), [.5, .5, .9, .9])
        b.strip(side.rect(-.05, length + .05, level - .22, level + .025, .1), "stone", u, (.34, .5), 1.06)
        b.strip([side.at(-.05, level + .025, .1), side.at(length + .05, level + .025, .1), side.at(length, level + .025, -.42), side.at(0, level + .025, -.42)], "stone", u, (.51, .83), 1.04)
        b.strip([side.at(0, level - .22, .03), side.at(length, level - .22, .03), side.at(length, level - .22, .1), side.at(0, level - .22, .1)], "stone", 0, (.1, .2), .4)
        u += length


def water_steps(b, t):
    length, half = math.dist(t["bottom"], t["top"]), t["width"] / 2
    n, (z0, z1) = t["risers"], t["levels"]
    for i in range(n):
        x, z = length * i / n, z0 + (z1 - z0) * (i + 1) / n
        b.strip([(x, half, z0 - .1), (x, -half, z0 - .1), (x, -half, z), (x, half, z)], "stone", i * 1.7, (.35, .49), .75)
        b.strip([(x + length / n + .01, -half, z), (x + length / n + .01, half, z), (x, half, z), (x, -half, z)], "stone", i * 2.3, (.5, .66))


def lamp_post(b, _):
    b.box(-.2, .2, -.2, .2, 0, .35, "stone", (0, .2))
    b.box(-.07, .07, -.07, .07, .35, 3.25)
    beam(b, (0, 0, 3.15), (0, -.62, 3.15), .04)
    if not b.far:
        beam(b, (0, 0, 2.75), (0, -.42, 3.12), .03)
    lantern(b, 0, -.55, 2.6, .16)


def barrel(b, x, y, r, z0, tall):
    marks = [(0, .82), (.28, .98), (.72, .98), (1, .82)]
    for (a, ra), (c, rc) in zip(marks, marks[1:]):
        ring(b, x, y, r * ra, z0 + tall * a, z0 + tall * c, "timber", 9, (.02, .98), .95, r * rc, "timber" if c == 1 else None)
    for z in (.26, .7):
        ring(b, x, y, r * 1.0, z0 + tall * z, z0 + tall * (z + .05), "slate", 9, (.2, .3), .5)


def barrels(b, _):
    barrel(b, -.32, .05, .33, 0, .95)
    barrel(b, .36, .1, .3, 0, .88)
    barrel(b, .05, -.42, .27, 0, .7)


def crate(b, x, y, half, z0, tall, turn=0.0):
    c = [(x + half * 1.414 * math.cos(turn + math.pi * (.25 + .5 * k)), y + half * 1.414 * math.sin(turn + math.pi * (.25 + .5 * k))) for k in range(4)]
    for p, q in zip(c, c[1:] + c[:1]):
        b.strip([(*p, z0), (*q, z0), (*q, z0 + tall), (*p, z0 + tall)], "timber", x, (0, 1), .95)
        for z in (z0, z0 + tall - .1):
            o = np.array([q[1] - p[1], p[0] - q[0]]) / math.dist(p, q) * .03
            s = [(*(np.array(p) + o), z), (*(np.array(q) + o), z), (*(np.array(q) + o), z + .1), (*(np.array(p) + o), z + .1)]
            b.strip(s, "timber", 0, (.27, .48), 1.15)
    b.strip([(*p, z0 + tall) for p in c], "timber", 0, (0, 1), 1.05)


def crates(b, _):
    crate(b, -.36, .1, .36, 0, .66, .08)
    crate(b, .42, .05, .34, 0, .6, -.2)
    crate(b, -.3, .12, .28, .66, .5, .5)


def bush(b, x, y, z, rx, ry, rz, seed=0):
    """A clipped shrub: a rounded shell with the leaf picture wrapped round it."""
    rows, cols = 4, 7
    wobble = np.random.default_rng(seed).uniform(.86, 1.12, (rows + 1, cols))
    def at(i, j):
        a, k = math.pi / 2 * i / rows, 2 * math.pi * (j % cols) / cols
        f = wobble[i, j % cols] if i < rows else 1
        return (x + rx * f * math.cos(a) * math.cos(k), y + ry * f * math.cos(a) * math.sin(k), z + rz * f * math.sin(a))
    for i in range(rows):
        for j in range(cols):
            u, v = (j % 3) / 3, i / rows
            b.patch([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], "leaves", [.6 + .12 * i] * 2 + [.72 + .12 * i] * 2, box=(u, v, u + .33, v + .25))


def planter(b, _):
    b.box(-.75, .75, -.24, .24, 0, .46, "timber", (0, .98))
    for x in (-.7, .7):
        b.box(x - .07, x + .07, -.28, .28, 0, .52)
    for i, x in enumerate((-.5, .02, .5)):
        bush(b, x, 0, .42, .34, .3, .42 + .1 * (i % 2), i)


def tub(b, _):
    barrel(b, 0, 0, .42, 0, .5)
    bush(b, 0, 0, .45, .46, .46, .85, 9)


def bench(b, _):
    b.box(-.85, .85, -.2, .2, .4, .47, "timber", (0, .5), bottom=True)
    b.box(-.85, .85, .16, .22, .62, .9, "timber", (0, .5))
    for x in (-.7, .7):
        b.box(x - .05, x + .05, -.17, .17, 0, .4)
        b.box(x - .05, x + .05, .14, .24, .4, .9)


def bollard(b, _):
    ring(b, 0, 0, .15, 0, .55, "slate", 8, (.1, .3), .55, .12)
    ring(b, 0, 0, .2, .55, .68, "slate", 8, (.3, .4), .65, .2, "slate")


def wheel(b, x, y, r):
    for s in (-.04, .04):
        c = [(x + s, y + r * math.cos(k), r + r * math.sin(k)) for k in np.linspace(0, 2 * math.pi, 13)]
        for p, q in zip(c, c[1:]):
            b.strip([p, q, (x + s, y + (q[1] - y) * .84, r + (q[2] - r) * .84), (x + s, y + (p[1] - y) * .84, r + (p[2] - r) * .84)], "timber", 0, (.02, .2))
    for k in range(4):
        a = math.pi * k / 4
        beam(b, (x, y - r * .9 * math.cos(a), r - r * .9 * math.sin(a)), (x, y + r * .9 * math.cos(a), r + r * .9 * math.sin(a)), .022)


def cart(b, _):
    b.box(-.6, .6, -.95, .95, .62, .7, "timber", (0, 1), bottom=True)
    for x in (-.6, .56):
        b.box(x, x + .04, -.95, .95, .7, 1.0, "timber", (0, .5))
    b.box(-.6, .6, .91, .95, .7, 1.0, "timber", (0, .5))
    for x in (-.5, .5):
        beam(b, (x, -.9, .66), (x, -2.1, .3), .035)
    wheel(b, -.7, .15, .52)
    wheel(b, .7, .15, .52)
    beam(b, (-.7, .15, .52), (.7, .15, .52), .04)
    crate(b, -.2, .4, .3, .7, .45, .15)
    bush(b, .22, -.35, .7, .32, .4, .3, 4)


def rowboat(b, _):
    """Open boat along x, waterline at z = 0."""
    stations = [(-2.1, .42, -.02, .52), (-1.4, .66, -.16, .42), (-.4, .78, -.2, .36), (.7, .72, -.18, .38), (1.6, .42, -.08, .5), (2.2, .03, .2, .66)]
    for out in (1, 0):
        rings = [[(x, -w, top), (x, -w * .8, low + .16), (x, 0, low), (x, w * .8, low + .16), (x, w, top)] if out else
                 [(x, -w * .9, top), (x, -w * .75, .16), (x, 0, .13), (x, w * .75, .16), (x, w * .9, top)] for x, w, low, top in stations]
        for r0, r1 in zip(rings, rings[1:]):
            for i in range(4):
                q = [r0[i], r1[i], r1[i + 1], r0[i + 1]]
                b.strip(q[::-1] if out else q, "timber", r0[0][0] + 3, (.25 * i, .25 * i + .24), .9 if out else .7)
    for (x0, w0, _, t0), (x1, w1, _, t1) in zip(stations, stations[1:]):
        for s in (-1, 1):
            beam(b, (x0, s * w0, t0), (x1, s * w1, t1), .04, shade=1.2)
    b.strip([(-2.1, .42, .52), (-2.1, -.42, .52), (-2.1, -.3, -.02), (-2.1, .3, -.02)], "timber")
    for x in (-1.3, .1, 1.1):
        b.box(x - .13, x + .13, -.62, .62, .2, .26, "timber", (0, .24), 1.1)
    beam(b, (-1.2, -.3, .32), (1.4, -.12, .4), .03)
    beam(b, (-1.2, .25, .32), (1.4, .2, .4), .03)


def net_rack(b, _):
    for x in (-1.1, 1.1):
        beam(b, (x, -.45, 0), (x, 0, 1.75), .05)
        beam(b, (x, .45, 0), (x, 0, 1.75), .05)
    beam(b, (-1.3, 0, 1.72), (1.3, 0, 1.72), .05)
    for i in range(5):
        x0, x1 = -1.05 + .42 * i, -1.05 + .42 * (i + 1)
        drop = .55 + .22 * (i % 3)
        for y in (-.07, .07):
            b.patch([(x0, y * 3, drop), (x1, y * 3, drop + .12), (x1, y, 1.76), (x0, y, 1.76)], "thatch", .7, box=(.2 * i, .1, .2 * i + .19, .5))
    barrel(b, .5, -.1, .26, 0, .4)


def crane(b, _):
    """Treadwheel harbour crane. The jib points along -y."""
    b.box(-1, 1, -1, 1, 0, .5, "stone", (0, .26))
    b.box(-.25, .25, -.25, .25, .5, 7.2)
    for s in (-1, 1):
        beam(b, (s * .9, -.2, .5), (0, 0, 3.4), .1)
        beam(b, (0, s * .9, .5), (0, 0, 3.4), .1)
        beam(b, (s * .2, .3, 2.6), (s * .2, -4.7, 8.2), .11)
    beam(b, (0, 0, 7.1), (0, -3.1, 6.6), .09)
    beam(b, (0, 1.7, 1.6), (0, 0, 7.1), .08)
    beam(b, (0, -4.6, 8.1), (0, 0, 7.15), .05)
    b.box(-.34, .34, -4.95, -4.5, 8, 8.35)
    beam(b, (0, -4.7, 8), (0, -4.7, 2.1), .025, shade=.6)
    crate(b, 0, -4.7, .42, 1.3, .7, .3)
    for s in (-1, 1):
        beam(b, (s * .4, -4.7, 2), (0, -4.7, 2.6), .02, shade=.6)
    wheel(b, -.75, .2, 1.05)
    wheel(b, .75, .2, 1.05)
    beam(b, (-.8, .2, 1.05), (.8, .2, 1.05), .14)


def notice(b, _):
    for x in (-.85, .85):
        b.box(x - .07, x + .07, -.07, .07, 0, 2.15)
    b.box(-.85, .85, -.04, .04, .95, 1.95, "timber", (0, 1), bottom=True)
    slope(b, (-1.1, -.34, 2.1), (1.1, -.34, 2.1), (1.1, 0, 2.38), (-1.1, 0, 2.38))
    slope(b, (1.1, .34, 2.1), (-1.1, .34, 2.1), (-1.1, 0, 2.38), (1.1, 0, 2.38))
    for x, z, w, h in ((-.55, 1.2, .4, .55), (-.08, 1.35, .34, .45), (.36, 1.1, .42, .62), (-.1, 1.02, .3, .26)):
        b.patch([(x - w / 2, -.055, z), (x + w / 2, -.055, z), (x + w / 2, -.055, z + h), (x - w / 2, -.055, z + h)], "awning", 1.05, box=(.1, .1, .15, .3))


def signpost(b, _):
    b.box(-.08, .08, -.08, .08, 0, 2.6)
    b.box(-.13, .13, -.13, .13, 2.6, 2.7)
    for z, s in ((2.15, 1), (1.78, -1)):
        tip, x0, x1 = s * .98, s * .12, s * .8
        for y, flip in ((-.1, s < 0), (-.06, s > 0)):
            q = [(x0, y, z), (x1, y, z), (tip, y, z + .14), (x1, y, z + .28), (x0, y, z + .28)]
            x, ry, w, h = REGION["board"]
            uv = [((x + w * (.1 + .6 * abs(p[0]))) / W, (ry + h * (.2 + 2 * (p[2] - z))) / H) for p in q]
            b.face(q[::-1] if flip else q, uv[::-1] if flip else uv)


def well(b, _):
    ring(b, 0, 0, 1, 0, .8, "stone", 12, (0, .42))
    ring(b, 0, 0, 1.06, .8, .92, "stone", 12, (.34, .42), 1.08, 1.06, "slate")
    for x in (-.85, .85):
        b.box(x - .08, x + .08, -.08, .08, .9, 2.2)
    beam(b, (-.95, 0, 1.95), (.95, 0, 1.95), .07)
    slope(b, (-1.2, -.8, 2.05), (1.2, -.8, 2.05), (1.2, 0, 2.7), (-1.2, 0, 2.7))
    slope(b, (1.2, .8, 2.05), (-1.2, .8, 2.05), (-1.2, 0, 2.7), (1.2, 0, 2.7))
    beam(b, (0, 0, 1.9), (0, 0, 1.35), .02, shade=.6)
    ring(b, 0, 0, .17, 1.05, 1.35, "timber", 8, (.02, .9), 1, .2, "timber")


def closed_bar(b, start, end, half, name="timber", tip=None, sides=4):
    p,q=np.asarray(start,float),np.asarray(end,float)
    axis=(q-p)/np.linalg.norm(q-p)
    u=np.cross(axis,(0,0,1) if abs(axis[2])<.9 else (1,0,0))
    u/=np.linalg.norm(u)
    v=np.cross(axis,u)
    offsets=[(u*math.cos((i+.5)*math.tau/sides)+v*math.sin((i+.5)*math.tau/sides))/math.cos(math.pi/sides) for i in range(sides)]
    low=[p+half*d for d in offsets]
    high=[q+(half if tip is None else tip)*d for d in offsets]
    center=(p+q)/2
    for face in [low[::-1],high]+[[low[i-1],low[i],high[i],high[i-1]] for i in range(sides)]:
        assert np.dot(np.cross(face[1]-face[0],face[2]-face[0]),np.mean(face,axis=0)-center)>0
        b.strip(face,name,0,(.04,.9),1) if len(face)==4 else b.face(face,[((REGION[name][0]+REGION[name][2]*(.5+.4*math.cos(i*math.tau/sides)))/W,(REGION[name][1]+REGION[name][3]*(.5+.4*math.sin(i*math.tau/sides)))/H) for i in range(sides)])


def straw_dummy(b, _):
    rng = np.random.default_rng(2418)
    for x, y in ((.28, 0), (0, .28)):
        closed_bar(b, (-x, -y, .04), (x, y, .04), .04)
    ring(b, 0, 0, .07, .07, 1.5, "timber")
    closed_bar(b, (-.31, 0, 1.28), (.31, 0, 1.28), .043)
    ring(b, 0, 0, .16, .67, 1.39, "thatch", 12, shade=.43, cap="thatch")

    # Each ribbon has paired edges followed by a single pointed tip.
    px, py, pw, ph = REGION["paper"]
    def blade(rows, tip):
        shade = rng.uniform(.62, .90)
        u = rng.uniform(.12, .84)
        def panel(points, tex):
            uv = [((px + pw*(u + .065*x))/W, (py + ph*(.16 + .67*y))/H) for x, y in tex]
            b.face(points, uv, shade)
            b.face(points[::-1], uv[::-1], shade)
        for i, ((l, r), (m, n)) in enumerate(zip(rows, rows[1:])):
            v, w = i/len(rows), (i+1)/len(rows)
            panel([l,r,n,m], [(0,v),(1,v),(1,w),(0,w)])
        v = (len(rows)-1)/len(rows)
        panel([*rows[-1],tip], [(0,v),(1,v),(.5,1)])

    for tier, top in enumerate((1.38, 1.12, .88)):
        for i in range(18):
            a = (i + .41*tier + rng.uniform(-.13,.13))*math.tau/18
            radial = np.array((math.cos(a), math.sin(a), 0))
            across = np.array((-math.sin(a), math.cos(a), 0))
            width = rng.uniform(.07,.10)
            bottom = top - rng.uniform(.45,.57)
            rows = []
            for z in [top] + [h for h in (1.22,.98) if bottom+.035 < h < top]:
                radius = .165 if z != top else .17
                mid = radial*radius + (0,0,z)
                rows.append((mid-across*width/2, mid+across*width/2))
            blade(rows, radial*rng.uniform(.23,.28) + across*rng.uniform(-.03,.03) + (0,0,bottom))
    for h in (1.22,.98):
        ring(b,0,0,.183,h-.012,h+.012,"timber",18,v=(.2,.25),shade=.65)

    for sign in (-1,1):
        for i in range(10):
            a = i*math.tau/10 + rng.uniform(-.09,.09)
            radial = np.array((0,math.cos(a),math.sin(a)))
            across = np.array((0,-math.sin(a),math.cos(a)))*.023
            rows = []
            for x,r in ((.105,.067),(.284,.047)):
                mid = np.array((sign*x,0,1.28)) + radial*r
                rows.append((mid-across,mid+across))
            blade(rows,np.array((sign*rng.uniform(.33,.35),0,1.28)) + radial*.067)
        closed_bar(b,(sign*.278,0,1.28),(sign*.292,0,1.28),.052,sides=10)
    for z,h,r,t in ((1.38,1.46,.068,.09),(1.46,1.53,.09,.145),
                    (1.53,1.63,.145,.15),(1.63,1.70,.15,.089),(1.70,1.72,.089,.043)):
        ring(b,0,0,r,z,h,"paper",10,r1=t,cap="paper" if h==1.72 else None)
    ring(b,0,0,.084,1.412,1.438,"timber",10,v=(.2,.25),shade=.65)
    for i in range(8):
        a = i*math.tau/8
        radial = np.array((math.cos(a),math.sin(a),0))
        mid = radial*.025 + (0,0,1.715)
        across = np.array((-math.sin(a),math.cos(a),0))*.014
        blade([(mid-across,mid+across)], radial*.055 + (0,0,1.8 if i==0 else rng.uniform(1.76,1.795)))


def drill_dummy(b, _):
    ring(b,0,0,.35,0,.2,"stone",cap="stone")
    ring(b,0,0,.12,.2,.75,"timber")
    for z,h,r,t in ((.68,.86,.20,.29),(.86,1.32,.29,.29),(1.32,1.48,.29,.19),(1.48,1.54,.085,.15),(1.54,1.69,.15,.16),(1.69,1.77,.16,.11),(1.77,1.8,.11,.045)):
        ring(b,0,0,r,z,h,"timber",r1=t,cap="timber")
    for z in (.86,1.31):
        ring(b,0,0,.30,z,z+.04,"copper")
    closed_bar(b,(-.23,0,1.35),(-.36,0,1.35),.11,"copper",sides=10)
    b.patch([(-.06,-.157,1.62),(.06,-.157,1.62),(.06,-.159,1.65),(-.06,-.159,1.65)],"board",.22)
    b.patch([(-.14,-.295,.99),(.14,-.295,.99),(.14,-.295,1.27),(-.14,-.295,1.27)],"board",.32)
    for x in (-.15,.15):
        b.box(x-.015,x+.015,-.32,-.24,.97,1.29)
    for z in (.97,1.27):
        b.box(-.14,.14,-.32,-.24,z,z+.02)


def drill_arm(b, _):
    closed_bar(b,(0,0,0),(0,-.55,0),.05)
    closed_bar(b,(0,-.55,0),(0,-.72,0),.025)
    closed_bar(b,(-.12,-.72,0),(.12,-.72,0),.022)
    # Faceted lenticular blade with a narrowing, blunt nose.
    for y,h,r,t in ((-.72,-1.42,.054,.034),(-1.42,-1.48,.034,.023),(-1.48,-1.5,.023,.009)):
        low=[(-r,y,0),(0,y,-.012),(r,y,0),(0,y,.012)]
        high=[(-t,h,0),(0,h,-.012),(t,h,0),(0,h,.012)]
        for i in range(4):
            b.patch([low[i-1],low[i],high[i],high[i-1]],"timber")
        if y==-.72:
            b.patch(low[::-1],"timber")
        if h==-1.5:
            b.patch(high,"timber")


def drill_plate(b, _):
    q=[(-.13,0,-.26),(.13,0,-.26),(.13,0,0),(-.13,0,0)]
    b.patch(q,"awning",box=(.012,.1,.07,.9))
    b.patch(q[::-1],"board")


def arms_rack(b, _):
    for x in (-.84,.84):
        b.box(x-.06,x+.06,-.24,.24,0,.09)
        b.box(x-.05,x+.05,-.05,.05,.09,1.24)
    for z in (.19,.94):
        b.box(-.9,.9,-.07,.07,z,z+.11)
    for x in (-.63,-.21,.21,.63):
        closed_bar(b,(x,-.19,.12),(x+.08,-.09,1.42),.032)
        closed_bar(b,(x-.07,-.12,1.13),(x+.19,-.12,1.13),.025)


def travel_stone(b, _):
    ring(b,0,0,.35,0,.12,"stone",cap="stone")
    ring(b,0,0,.29,.12,.21,"stone",cap="stone")
    profile=[(.24,.21),(.19,.63),(.31,.76),(.31,.85)]
    for r in (.26,.20,.14):
        profile.extend([(r+.015,.85),(r,.87),(r-.015,.85)])
    profile.extend([(.09,.84),(.045,.80)])
    def point(r,z,i):
        a=math.tau*i/12
        y=r*math.sin(a)
        return (r*math.cos(a),y,z+(.32*y if z>.62 else 0))
    for j,((r,z),(t,h)) in enumerate(zip(profile,profile[1:])):
        for i in range(12):
            b.patch([point(r,z,i),point(r,z,i+1),point(t,h,i+1),point(t,h,i)],"stone",
                    lit=float(j in (4,5,7,8,10,11)))
    b.face([point(.045,.80,i) for i in range(12)],[(0,.55)]*12)


def fish_cages(b, _):
    for cx,cy,z,a in ((-1,1,0,0),(1.05,1,0,0),(-1,1,1,0),(.35,-1.16,.22,.22)):
        def pos(x,y,h):
            return (cx+x,cy+y*math.cos(a)-h*math.sin(a),z+y*math.sin(a)+h*math.cos(a))
        corners=[(-1,-1),(1,-1),(1,1),(-1,1)]
        for (x,y),(u,v) in zip(corners,corners[1:]+corners[:1]):
            closed_bar(b,pos(x,y,0),pos(x,y,1),.04)
            def side(t,h):
                return pos(x+(u-x)*t,y+(v-y)*t,h)
            for h in (.04,.96):
                closed_bar(b,side(0,h),side(1,h),.04)
            # Interleaved diagonal families form eight half-diamonds across and four high.
            for k in range(-2,6):
                intercept=(k+.5)/5.5
                lo=max(0,-2*intercept)
                hi=min(1,2*(1-intercept))
                if hi<=lo:
                    continue
                for flip in (False,True):
                    def cord(h,d):
                        t=intercept+.5*h+d
                        return side(1-t if flip else t,h)
                    q=[cord(lo,-.007),cord(lo,.007),cord(hi,.007),cord(hi,-.007)]
                    for f in (q,q[::-1]):
                        b.patch(f,"thatch",.76)


def old_beacon(b, _):
    b.box(-1,1,-1,1,0,.32,"stone")
    ring(b,0,0,.94,.32,3.85,"stone",r1=.46,cap="stone")
    for i in range(7):
        a=math.tau*i/8
        x,y=.4*math.cos(a),.4*math.sin(a)
        b.box(x-.14,x+.14,y-.14,y+.14,3.85,4.12,"stone")
    ring(b,0,0,.55,4.12,4.25,"copper",cap="copper")
    for x in (-.31,.31):
        for y in (-.31,.31):
            beam(b,(x,y,4.25),(x,y,5.15),.03,"copper",shade=.65)
    ring(b,0,0,.50,5.15,5.5,"copper",r1=.07,cap="copper")
    for i in range(8):
        a=i*2.4
        z,r=(.32,.93) if i%2 else (3.85,.46)
        x,y=r*math.cos(a),r*math.sin(a)
        q=[(x-.07,y,z),(x+.06,y,z),(x+.12,y+.06,z+.26),(x,y+.05,z+.2)]
        for face in (q,q[::-1]):
            b.patch(face,"leaves")


def isle_pier(b, _):
    for i in range(35):
        y=-i*.5
        b.strip([(-3,y-.495,0),(3,y-.495,0),(3,y,0),(-3,y,0)],"timber",i*.31,(.05,.92),.85+.04*(i%5))
    b.box(-3,3,-17.5,0,-.16,-.012,bottom=True)
    for x in (-2.88,2.88):
        stations=[-.10,-3.5,-7,-10.5,-13.75,-16.75,-17.4]
        for i,y in enumerate(stations):
            b.box(x-.09,x+.09,y-.09,y+.09,-2.2,1.26 if i==5 else 1.12)
            if i and (x<0 or i!=5):
                beam(b,(x,stations[i-1],1),(x,y,1),.048)
    for y in (-14.5,-15.12):
        beam(b,(2.98,y,-2.15),(2.98,y,.14),.035)
    for i in range(6):
        beam(b,(2.98,-14.5,-.23-.32*i),(2.98,-15.12,-.23-.32*i),.027)


STREET = {"lamp": lamp_post, "barrels": barrels, "crates": crates, "planter": planter, "tub": tub, "bench": bench, "bollard": bollard,
          "cart": cart, "rowboat": rowboat, "nets": net_rack, "crane": crane, "notice": notice, "signpost": signpost, "well": well,
          "straw-dummy": straw_dummy,
          "drill-dummy": drill_dummy,
          "drill-arm": drill_arm,
          "drill-plate": drill_plate,
          "arms-rack": arms_rack,
          "travel-stone": travel_stone,
          "fish-cages": fish_cages,
          "old-beacon": old_beacon,
          "isle-pier": isle_pier}


MAKE = {"house-narrow": house, "house-wide": wide, "house-arcade": house, "house-watergate": watergate, "inn": inn, "hall": hall,
        "warehouse": lambda b, t: barn(b, t, "stone"), "boat-shed": lambda b, t: barn(b, t, "timber"), "market-hall": market,
        "stall": stall, "bridge-gate": bridge_gate, "gauge-tower": gauge_tower, "lantern-tower": lantern_tower, "stilt-hut": stilt_hut}


def image(name, pixels, data, half):
    img = bpy.data.images.new(name, W, H, alpha=False)
    if data:
        img.colorspace_settings.name = "Non-Color"
    full = np.ones((H, W, 4), np.float32)
    full[:, :, :3] = np.clip(pixels, 0, 1)
    img.pixels.foreach_set(full.ravel())
    img.update()
    if half:
        img.scale(W // 2, H // 2)
    img.pack()
    return img


def atlas():
    gy, gx = np.gradient(height)
    n = np.stack([-gx, -gy, np.full_like(gx, 1.6)], 2)
    n = n / np.linalg.norm(n, axis=2)[:, :, None] * .5 + .5
    surface = np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], 2)
    light = glass[:, :, None] * (color * np.array([1.25, .95, .6]) + np.array([.5, .3, .1]))
    mat = bpy.data.materials.new("Town")
    mat.use_nodes = True
    tree, shader = mat.node_tree, mat.node_tree.nodes["Principled BSDF"]

    def texture(name, pixels, data, half):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image("Town " + name, pixels, data, half)
        return node.outputs[0]
    tree.links.new(texture("color", color, False, False), shader.inputs["Base Color"])
    split = tree.nodes.new("ShaderNodeSeparateColor")
    tree.links.new(texture("surface", surface, True, True), split.inputs[0])
    tree.links.new(split.outputs["Green"], shader.inputs["Roughness"])
    tree.links.new(split.outputs["Blue"], shader.inputs["Metallic"])
    bump = tree.nodes.new("ShaderNodeNormalMap")
    tree.links.new(texture("normal", n, True, True), bump.inputs["Color"])
    tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    tree.links.new(texture("light", light, False, True), shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1
    return mat


if __name__ == "__main__":
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    mat = atlas()
    total = {}

    def add(name, make, data, far=False):
        b = Build(far)
        make(b, data)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(b.verts, [], b.faces)
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array(b.uvs, np.float32).ravel())
        layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
        layer.data.foreach_set("color", np.array(b.colors, np.float32).ravel())
        mesh.materials.append(mat)
        bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, mesh))
        total[name] = sum(len(f) - 2 for f in b.faces)
    for name, make in MAKE.items():
        add(name, make, TYPES[name])
        add(name + "-far", make, TYPES[name], True)
    for name, make in STREET.items():
        add(name, make, None)
    add("lamp-far", lamp_post, None, True)
    for t in CITY["bridges"]:
        add(t["id"], bridge_model, t)
    for t in CITY["stairs"]:
        add(t["id"], water_steps, t)
    for t in CITY["islands"]:
        add("quay-" + t["id"], quay, t)
    print("TRIANGLES", total)
    bpy.ops.export_scene.gltf(filepath=str(root / "docs/demos/floor-024/town.glb"), export_format="GLB",
                              export_image_format="WEBP", export_image_quality=84, export_yup=True, export_animations=False,
                              export_vertex_color="ACTIVE", export_normals=False)
