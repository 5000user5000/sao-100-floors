"""Shapes shared by the pieces of the sunken old town: worn stones and timbers, wall patches, ropes and roof tiles.

Axes in metres: x east, y north, z up. Each point carries its own normal, a random tone, moss and shade."""
import math

import numpy as np

from floor_024_sunken_paint import REGIONS, SIZE

rng = np.random.default_rng(1040)


def V(*p):
    return np.array(p, float)


def unit(v):
    return v / np.linalg.norm(v)


UP = V(0, 0, 1)


class Piece:
    def __init__(self, plain=False):
        """`plain` drops the worn edges of solids and timbers, for pieces seen from twenty metres and more,
        where a bevel of one or two centimetres is far below a pixel. It throws the same dice."""
        self.verts, self.normals, self.uvs, self.faces, self.tone, self.moss, self.shade = [], [], [], [], [], [], []
        self.plain = plain

    def window(self, region, w, h, strip=None):
        """A random patch of w x h metres in a region, as a function of local metres."""
        x, y, rw, rh, ppm = REGIONS[region]
        pad = 5
        if strip is not None:
            y, rh = y + int(strip * 4) * rh / 4, rh / 4
        k = min(1, (rw - 2 * pad) / (w * ppm), (rh - 2 * pad) / (h * ppm))
        x0 = x + pad + rng.random() * max(0, rw - 2 * pad - w * ppm * k)
        y0 = y + pad + rng.random() * max(0, rh - 2 * pad - h * ppm * k)
        return lambda a, b: ((x0 + a * ppm * k) / SIZE, (y0 + b * ppm * k) / SIZE)

    def add(self, points, normals, uvs, faces, tone=.5, moss=0., shade=1.):
        n = len(self.verts)
        self.verts += [tuple(p) for p in points]
        self.normals += [tuple(unit(np.asarray(v, float))) for v in normals]
        self.uvs += uvs
        self.faces += [tuple(n + i for i in f) for f in faces]
        for store, value in ((self.tone, tone), (self.moss, moss), (self.shade, shade)):
            store += list(value) if np.ndim(value) else [value] * len(points)

    def solid(self, corners, bevel, region, tone=None, long=None, strip=None, skip=(), puff=.35, moss=0.):
        """Any box with eight corners (bottom ring, top ring) and worn edges. `long` is the edge axis the grain follows."""
        c = np.asarray(corners, float)
        tone = rng.random() if tone is None else tone
        axes = [c[1] - c[0], c[3] - c[0], c[4] - c[0]]
        size = [np.linalg.norm(a) for a in axes]
        order = sorted(range(3), key=lambda k: -size[k]) if long is None else [long] + [k for k in range(3) if k != long]
        strip = rng.random() * .74 if strip is None and region == "wood" else strip
        win = self.window(region, size[order[0]] + .01, max(size[order[1]], size[order[2]]) + .01, strip)
        quads = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        lies = [2, 2, 1, 0, 1, 0]
        middle = c.mean(0)
        sign = 1 if np.dot(np.cross(axes[0], axes[1]), axes[2]) > 0 else -1
        points, normals, uvs, faces, spot, sides = [], [], [], [], {}, {}
        for f, q in enumerate(quads):
            p = c[list(q)]
            n = unit(np.cross(p[2] - p[0], p[3] - p[1])) * sign
            flat = [k for k in order if k != lies[f]]
            for i, v in enumerate(q):
                a, b = p[(i + 1) % 4] - p[i], p[(i - 1) % 4] - p[i]
                la, lb = np.linalg.norm(a), np.linalg.norm(b)
                at = p[i] + a / la * min(bevel, la * .45) + b / lb * min(bevel, lb * .45)
                spot[f, v] = len(points)
                points.append(at)
                normals.append(n + puff * unit(at - middle))
                uvs.append(win(*(max(0, np.dot(at - c[0], axes[k]) / size[k]) for k in flat)))
                sides.setdefault(frozenset((v, q[(i + 1) % 4])), []).append((f, v, q[(i + 1) % 4]))
            if f not in skip:
                faces.append([spot[f, v] for v in (q if sign > 0 else q[::-1])])
        if self.plain:  # sharp box: the faces already meet at the corners
            self.add(points, normals, uvs, faces, tone, moss)
            return
        for (f, a, b), (g, _, _) in sides.values():
            if f in skip and g in skip:
                continue
            face = [spot[f, b], spot[f, a], spot[g, a], spot[g, b]]
            faces.append(face if sign > 0 else face[::-1])
        for v in range(8):
            own = [f for f, q in enumerate(quads) if v in q]
            tri = [spot[f, v] for f in own]
            p = [points[i] for i in tri]
            if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), p[0] - middle) < 0:
                tri = tri[::-1]
            faces.append(tri)
        self.add(points, normals, uvs, faces, tone, moss)

    def block(self, at, size, turn=0., bevel=.03, region="stone", tilt=(0, 0), jitter=0., **more):
        """Upright box: `at` is the middle of its foot."""
        w, d, h = size
        ring = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
        p = np.array([[x, y, z] for z in (0, h) for x, y in ring]) + (rng.uniform(-jitter, jitter, (8, 3)) if jitter else 0)
        for axis, a in ((0, tilt[0]), (1, tilt[1]), (2, turn)):
            i, j = [k for k in range(3) if k != axis]
            s, c = math.sin(a), math.cos(a)
            p[:, i], p[:, j] = p[:, i] * c - p[:, j] * s, p[:, i] * s + p[:, j] * c
        self.solid(p + np.asarray(at, float), bevel, region, **more)

    def beam(self, a, b, w, h, up=UP, bevel=.014, region="wood", **more):
        """Squared timber from a to b, `w` across and `h` along `up`."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        x = unit(b - a)
        y = unit(np.cross(up, x))
        z = np.cross(x, y)
        ring = [a - y * w / 2 - z * h / 2, b - y * w / 2 - z * h / 2, b + y * w / 2 - z * h / 2, a + y * w / 2 - z * h / 2]
        self.solid(ring + [p + z * h for p in ring], bevel, region, long=0, puff=.25, **more)

    def strap(self, a, b, w, h, out, ends=False, both=False, bevel=.012, **more):
        """Timber that lies against something: three sides with two worn edges, its back and ends only on request."""
        a, b, n = np.asarray(a, float), np.asarray(b, float), unit(np.asarray(out, float))
        x, long = unit(b - a), np.linalg.norm(b - a)
        y = np.cross(n, x)
        bevel = 0 if self.plain else min(bevel, w * .3, h * .4)
        line =[(-w / 2, -h / 2, 0), (-w / 2, h / 2 - bevel, 0), (-w / 2 + bevel, h / 2, 1), (w / 2 - bevel, h / 2, 1), (w / 2, h / 2 - bevel, 2), (w / 2, -h / 2, 2)]
        way = [n * .25 - y, n, n * .25 + y]
        across = np.concatenate([[0], np.cumsum([math.dist(p[:2], q[:2]) for p, q in zip(line, line[1:])])])
        girth = across[-1]
        win, tone = self.window("wood", long + .01, girth + .01, more.get("strip", rng.random() * .74)), more.get("tone", rng.random())
        bow = rng.uniform(-.004, .004, 2)
        points = [p + y * (s + e) + n * t for p, e in ((a, bow[0]), (b, bow[1])) for s, t, _ in line]
        self.add(points, [way[k] for _ in (0, 1) for *_, k in line], [win(u, v) for u in (0, long) for v in across],
                 [(i, i + 6, i + 7, i + 1) for i in ((0, 2, 4) if self.plain else range(5))], tone)
        small = self.window("wood", w + .01, h + .01, .1)
        corners = (0, 1, 4, 5) if self.plain else range(6)  # without bevels the end is a plain rectangle
        for start, away, on in ((0, -x, ends), (6, x, ends)):
            if on:
                cap = [points[start + i] for i in corners]
                face = tuple(range(len(cap)))
                if np.dot(np.cross(cap[1] - cap[0], cap[-2] - cap[0]), away) < 0:
                    face = face[::-1]
                self.add(cap, [away] * len(cap), [small(line[i][0] + w / 2, line[i][1] + h / 2) for i in corners], [face], tone)
        if both:
            back = [points[i] for i in (0, 5, 11, 6)]
            self.add(back, [-n] * 4, [win(0, 0), win(0, girth), win(long, girth), win(long, 0)], [(0, 1, 2, 3)], tone)

    def face_stone(self, o, d, n, a, b, z0, z1, proud, region="stone", joint=.028, inset=.026, rise=UP):
        """Front of one squared stone in a wall plane: the joints lie back, the face stands out."""
        w, h = b - a, z1 - z0
        win, tone = self.window(region, w, h), rng.random()
        rim = [(a, z0), (b, z0), (b, z1), (a, z1)]
        cut = rng.uniform(.6, 1.5, (4, 2)) * min(inset, w * .3, h * .3)
        if rng.random() < .14:
            cut[rng.integers(4)] *= 2.2
        cut = np.minimum(cut, [[w * .42, h * .42]])
        inner = [(s + c[0] * e, z + c[1] * f) for (s, z), c, (e, f) in zip(rim, cut, [(1, 1), (-1, 1), (-1, -1), (1, -1)])]
        lean = rng.uniform(-.008, .008, 4)

        def at(s, z, out):
            return o + d * s + rise * z + n * out
        points = [at(s, z, -joint) for s, z in rim] + [at(s, z, proud + e) for (s, z), e in zip(inner, lean)]
        mid = at((a + b) / 2, (z0 + z1) / 2, -.1)
        away = [unit(p - mid) for p in points]
        normals = [n * .5 + v * .6 for v in away[:4]] + [n + .22 * v for v in away[4:]]
        self.add(points, normals, [win(s - a, z - z0) for s, z in rim + inner],
                 [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], tone, 0, [.55] * 4 + [1] * 4)

    def sheet(self, p00, p10, p11, p01, region, nx=1, ny=1, size=None, tone=.5, out=None, win=None, shade=1., along=None, moss=0.):
        """Flat patch between four corners, textured at real size. With `along` the picture stays upright whatever its outline."""
        p00, p10, p11, p01 = (np.asarray(p, float) for p in (p00, p10, p11, p01))
        w, h = size or (max(np.linalg.norm(p10 - p00), np.linalg.norm(p11 - p01)), max(np.linalg.norm(p01 - p00), np.linalg.norm(p11 - p10)))
        win = win or self.window(region, w, h)
        facing = np.cross(p10 - p00, p11 - p00)
        n = facing if out is None else np.asarray(out, float)
        points, uvs, base = [], [], min(p[2] for p in (p00, p10, p11, p01))
        for j in range(ny + 1):
            for i in range(nx + 1):
                s, t = i / nx, j / ny
                points.append((p00 * (1 - s) + p10 * s) * (1 - t) + (p01 * (1 - s) + p11 * s) * t)
                uvs.append(win(s * w, t * h) if along is None else win(np.dot(points[-1] - p00, along), points[-1][2] - base))
        row = nx + 1
        faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(ny) for i in range(nx)]
        self.add(points, [n] * len(points), uvs, [f[::-1] for f in faces] if np.dot(facing, n) < 0 else faces, tone, moss, shade)

    def tube(self, path, r, region="rope", sides=6, tone=.5):
        """Rope along a path. The twist keeps its size."""
        path = [np.asarray(p, float) for p in path]
        x, y, w, h, _ = REGIONS[region]
        run = 0.
        for a, b in zip(path, path[1:]):
            d, long = unit(b - a), np.linalg.norm(b - a)
            side = unit(np.cross(d, UP if abs(d[2]) < .9 else V(1, 0, 0)))
            lift = np.cross(side, d)
            start = run % 64
            run = start + min(w - 70, long * 560)
            points, normals, uvs = [], [], []
            for p, u in ((a, start), (b, run)):
                for k in range(sides + 1):
                    t = 2 * math.pi * k / sides
                    n = side * math.cos(t) + lift * math.sin(t)
                    points.append(p + n * r)
                    normals.append(n)
                    uvs.append(((x + 2 + u) / SIZE, (y + 2 + (h - 4) * k / sides) / SIZE))
            self.add(points, normals, uvs, [(k, k + sides + 1, k + sides + 2, k + 1) for k in range(sides)], tone)


def heap(out, at, radius, height, count, brick=.3):
    """Fallen masonry: large stones below, broken bricks on top and around."""
    for i in range(count):
        a, r = i * 2.4 + rng.uniform(-.4, .4), radius * math.sqrt((i + .4) / count)
        rest = height * max(0, 1 - (r / radius) ** 1.4)
        s = rng.uniform(.24, .52) * (1.1 - .45 * r / radius)
        where = V(at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + rest * .72 - .08)
        if rng.random() < brick:
            out.block(where + UP * .12, (.25, .12, .075), rng.uniform(0, 6), .008, "brick", rng.uniform(-.5, .5, 2), skip=(0,))
        else:
            out.block(where, (s, s * rng.uniform(.6, .9), s * rng.uniform(.5, .8)), rng.uniform(0, 6), .03, "stone", rng.uniform(-.45, .45, 2), .03, skip=(0,))


def cushion(out, at, n, across, r):
    side, win, turn = np.cross(n, across), out.window("silt", 2 * r, 2 * r), rng.uniform(0, 6)
    ring = [(math.cos(a) * r * g, math.sin(a) * r * g * .8) for a, g in zip(turn + np.arange(6) * math.pi / 3, rng.uniform(.75, 1.15, 6))]
    out.add([at + across * s + side * t for s, t in ring] + [at + n * r * .5], [across * s + side * t + n * r * .5 for s, t in ring] + [n],
            [win(s + r, t + r) for s, t in [*ring, (0, 0)]], [(i, (i + 1) % 6, 6) for i in range(6)], rng.random(), 1., [.7] * 6 + [1])


def tiles(out, corner, across, up, width, length, far, hole=None):
    """Round tiles on one slope. `corner` is its lower left end, `up` runs to the ridge, hole(x, y) leaves tiles out."""
    n = unit(np.cross(across, up))
    if far:
        rows, parts = round(length / .333), max(1, math.ceil(width / 1.95))
        x, y, w, h, _ = REGIONS["roof"]
        for r in range(rows):
            y0, y1 = length * r / rows, length * (r + 1) / rows
            for c in range(parts):
                x0, x1 = width * c / parts, width * (c + 1) / parts
                if hole and hole((x0 + x1) / 2, (y0 + y1) / 2):
                    continue
                shift, row, wide = rng.integers(0, 8) * .25 * (1 - (x1 - x0) / 2), rng.integers(6), x1 - x0

                def win(a, b, shift=shift, row=row):
                    return (x + 2 + (shift + a) * 254) / SIZE, (y + (row + .03 + b * 2.82) * h / 6) / SIZE
                low, high = n * rng.uniform(.06, .075), n * .022
                p = [corner + across * a + up * b + e for a, b, e in ((x0, y0 - .03, low), (x1, y0 - .03, low), (x1, y1, high), (x0, y1, high))]
                tone = rng.uniform(.35, .65)
                out.sheet(*p, "roof", size=(wide, .333), win=win, tone=tone, moss=max(0, .7 - .3 * r))
                out.sheet(p[0] - low, p[1] - low, p[1], p[0], "dark", tone=tone, out=-up)
        return
    wide, step = .236, .30
    for _ in range(round(width * 2.2)):  # cushions of moss, most of them low down
        cushion(out, corner + across * rng.uniform(.1, width - .1) + up * length * .9 * rng.random() ** 2.6 + n * .06, n, across, rng.uniform(.07, .19))
    columns, rows = round(width / wide), math.ceil(length / step)
    profile = [(0, .004), (.27, .058), (.73, .058), (1, .004)]
    for r in range(rows):
        for c in range(columns):
            x, y = c * width / columns, r * step
            if (hole and hole(x + wide / 2, y + step / 2)) or rng.random() < .012:
                continue
            turn, slip, lift = rng.normal(0, .03), rng.normal(0, .016), rng.uniform(0, .014)
            loose = rng.random() < .04
            if loose:
                turn, slip = rng.uniform(-.3, .3), slip - rng.uniform(.05, .13)
            x += rng.normal(0, .006)
            size = .37 if y + .37 < length else length - y + .02
            a, u = across + up * turn, up - across * turn
            low = corner + across * x + up * (y + slip) + n * (.042 + lift)
            high = low + u * size - n * .04
            win, tone = out.window("tile", .24, .38), rng.random()
            points = [low + a * wide * s + n * h for s, h in profile] + [high + a * wide * s * .96 + n * h * .9 for s, h in profile]
            side = [across * (s - .5) * 1.5 + n * (.35 + 14 * h) for s, h in profile]
            uv = [win(s * .24, 0) for s, _ in profile] + [win(s * .24, .37) for s, _ in profile]
            out.add(points, side * 2, uv, [(i, i + 1, i + 5, i + 4) for i in range(3)], tone, np.array([.5, 0, 0, .5] * 2) * (.5 + .5 * (r < 4)) + max(0, .5 - .14 * r), [.6, 1, 1, .6, .5, .85, .85, .5])
            if r > 1 and not loose:  # its edge lies in the dark, only the lowest rows show theirs
                continue
            out.add(points[:4], [n * .3 - up] * 4, [win(s * .24, h) for s, h in profile], [(0, 3, 2, 1)], tone, 0, [.3, .55, .55, .3])


def sag(out, axis, half, eave, top, deep):
    """Let a roof hang through in the middle. `axis` is the one its ridge follows, `half` the reach of the ridge."""
    for i, p in enumerate(out.verts):
        t, h = min(1, abs(p[axis]) / half), min(1, max(0, (p[2] - eave) / (top - eave)))
        wave = .09 * math.sin(p[axis] * 2.1) * (1 - t)
        out.verts[i] = (p[0], p[1], p[2] - deep * h * ((1 - t * t) ** 1.4 + wave))


def ridge(out, a, b, far):
    d, long = unit(b - a), np.linalg.norm(b - a)
    side = unit(np.cross(d, UP))
    count = round(long / (1.2 if far else .36))
    arc = [(-.16, -.09), (-.11, .03), (0, .085), (.11, .03), (.16, -.09)]
    for i in range(count):
        p, q = a + d * long * i / count, a + d * (long * (i + 1) / count + .03)
        win, tone, bump = out.window("tile", .5, .4), rng.random(), rng.normal(0, .008)
        points = [p + side * s + UP * (h + .02 + bump) for s, h in arc] + [q + side * s * .9 + UP * (h + bump) for s, h in arc]
        normals = [side * s * 6 + UP * (.4 + h * 8) for s, h in arc] * 2
        out.add(points, normals, [win(.12 * k, v) for v in (0, .36) for k in range(5)], [(k, k + 1, k + 6, k + 5) for k in range(4)], tone, .3)
        if not far:
            out.add(points[:5], [-d] * 5, [win(.12 * k, 0) for k in range(5)], [(4, 3, 2, 1, 0)], tone, 0, .4)
