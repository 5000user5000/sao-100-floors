"""Half-drowned houses of the sunken old town. z = 0 is the lake; everything reaches far enough below it."""
import math

import numpy as np

from floor_024_sunken_shapes import UP, V, Piece, ridge, rng, sag, tiles, unit

DEEP = -2.3


def wall_column(out, o, d, n, s0, s1, low, top0, top1, region, far):
    """Plaster between two posts with a level or sloping upper edge."""
    tall = max(top0, top1) - low
    parts = max(1, math.ceil(tall / 1.9))
    for k in range(parts):
        (a, b), (c, e) = [[low + (t - low) * (k + j) / parts for t in (top0, top1)] for j in (0, 1)]
        p = [o + d * s + UP * h for s, h in ((s0, a), (s1, b), (s1, e), (s0, c))]
        steps = (1, 1) if far else (max(1, round((s1 - s0) / .6)), max(1, round(tall / parts / .5)))
        out.sheet(*p, region, *steps, size=(s1 - s0, max(b, c, e, a) - min(a, b, c, e)), out=n, along=d)


def window(out, o, d, n, s, z, w, h, far, shutters=(1.9, 2.5)):
    """Dark opening with frame, bars, sill and shutters that stand open by the given angles, None where one is lost."""
    def at(a, b, e=0.):
        return o + d * (s + a) + UP * (z + b) + n * e
    out.sheet(at(-w / 2, 0, .012), at(w / 2, 0, .012), at(w / 2, h, .012), at(-w / 2, h, .012), "dark", out=n)
    frame = dict(bevel=.01, strip=.6)
    for a, b, c, e in ((-w / 2, -.05, -w / 2, h + .05), (w / 2, -.05, w / 2, h + .05), (-w / 2 - .06, h, w / 2 + .06, h)):
        out.strap(at(a, b, .04), at(c, e, .04), .11, .10, n, **frame)
    out.strap(at(-w / 2 - .14, -.04, .07), at(w / 2 + .14, -.04, .07), .10, .16, n, True, **frame)
    if not far:
        out.strap(at(0, 0, .03), at(0, h, .03), .04, .035, n, **frame)
        for k in (1, 2):
            out.strap(at(-w / 2, h * k / 3, .03), at(w / 2, h * k / 3, .03), .035, .03, n, **frame)
    for side, angle in zip((-1, 1), shutters):
        if angle is None:
            continue
        hinge, way, wide = at(side * w / 2, 0, .09), d * -side * math.cos(angle) + n * math.sin(angle), w / 2
        face = np.cross(way, UP)
        boards = 1 if far else 3
        for k in range(boards):
            a, b = wide * k / boards + .004, wide * (k + 1) / boards - .004
            low, top = rng.uniform(-.05, .02), h + rng.uniform(-.03, .03)
            if not far and rng.random() < .25:
                low += h * rng.uniform(.1, .3)
            mid = hinge + way * (a + b) / 2
            out.strap(mid + UP * low, mid + UP * top, b - a, .03, face, True, True, strip=.85)
        if far:
            continue
        for e in (.2, .8):
            for f in (-.025, .025):
                p = hinge + UP * h * e + face * f
                out.strap(p + way * .02, p + way * (wide - .02), .09, .025, face * f, strip=.2)


def gable_house(far):
    """House A: narrow front with a steep roof and a hole in it. The front faces -y."""
    out = Piece(plain=far)
    w, d, eave, top = 3.1, 3.5, 1.5, 5.05
    slope = (top - eave) / w

    def roof_at(s):
        return eave + slope * (w - abs(s - w)) - .04
    for o, x, n, posts in ((V(-w, -d, 0), V(1, 0, 0), V(0, -1, 0), [0, 1.35, 2.3, 3.95, 4.85, 2 * w]),
                           (V(w, d, 0), V(-1, 0, 0), V(0, 1, 0), [0, 2.1, w, 4.1, 2 * w])):
        def at(s, z, e=.03, o=o, x=x, n=n):
            return o + x * s + UP * z + n * e
        front = n[1] < 0
        for a, b in zip(posts, posts[1:]):
            cuts = [a, w, b] if a < w < b else [a, b]
            for p, q in zip(cuts, cuts[1:]):
                wall_column(out, o, x, n, p, q, .9, roof_at(p), roof_at(q), "wall", far)
            wall_column(out, o, x, n, a, b, DEEP, .95, .95, "bare", far)
        out.strap(at(-.12, .92, .06), at(2 * w + .12, .92, .06), .24, .22, n, True)
        out.strap(at(1.15, 2.78), at(2 * w - 1.15, 2.78), .17, .13, n)
        if far and not front:
            continue
        for s in posts:
            s = min(max(s, .1), 2 * w - .1)
            out.strap(at(s, DEEP if s in (.1, 2 * w - .1) else 1.0), at(s, roof_at(s) - .05), .17, .13, n)
        for a, b in (((.2, 1.05), (1.2, 2.45)), ((2 * w - .2, 1.05), (2 * w - 1.2, 2.45)), ((w, 2.86), (w, top - .25))):
            out.strap(at(*a), at(*b), .14, .12, n)
    front = V(-w, -d, 0), V(1, 0, 0), V(0, -1, 0)
    window(out, *front, w, 1.35, .92, 1.22, far, (2.2, 2.75))
    window(out, *front, 1.7, -.35, .8, .85, far, (None, None))
    window(out, *front, 4.5, -.35, .8, .85, far, (None, None))
    window(out, V(w, d, 0), V(-1, 0, 0), V(0, 1, 0), 3.1, 1.5, .7, .9, far, (2.6, None))
    for side in (-1, 1):  # long walls under the eaves, then the roof: boards, rafters and barge boards under the tiles
        o, x, n = V(side * w, -side * d, 0), V(0, side, 0), V(side, 0, 0)
        for a in np.arange(0, 2 * d - .1, 1.75):
            wall_column(out, o, x, n, a, a + 1.75, DEEP, eave + .1, eave + .1, "bare", far)
            if not far:
                p = o + x * (a + .1) + n * .03
                out.strap(p + UP * DEEP, p + UP * eave, .17, .12, n)
        out.strap(o + n * .04 + UP * .92, o + x * 2 * d + n * .04 + UP * .92, .2, .13, n, True)
        up, over = unit(V(-side * w, 0, top - eave)), .48
        long, wide = math.hypot(w, top - eave) + over, 2 * d + .84
        across = V(0, side, 0)
        corner = V(side * w, -side * (d + .42), eave) - up * over
        normal = unit(np.cross(across, up))

        def hole(a, b, open_=side < 0):
            # Near the ridge, where the water came through first.
            return open_ and (abs(a - 5.0) / 1.3) ** 1.5 + (abs(b - 3.45) / 1.05) ** 1.5 + .3 * math.sin(a * 9 + b * 7) < 1
        tiles(out, corner + normal * .07, across, up, wide, long, far or side > 0, hole)
        for a0, a1, b1 in ([(0, 3.5, long), (6.5, wide, long), (3.5, 6.5, 2.25)] if side < 0 else [(0, wide, long)]):
            p = [corner + across * a + up * b for a, b in ((a0, 0), (a1, 0), (a1, b1), (a0, b1))]
            out.sheet(*[q + normal * .05 for q in p], "wood", 4, tone=.1, shade=.35)
            out.sheet(*p, "wood", 4, 3, tone=.2, out=-normal, shade=.6 if side < 0 else .12)
        for a in np.arange(.2, wide - .04, 1.7 if far else .62):
            tail = corner + across * a - normal * .06
            out.strap(tail - up * .06, tail + up * (long if side < 0 and 3.4 < a < 6.6 else .95), .09, .12, -normal, True, True)
        if side < 0 and not far:
            for b in np.arange(2.35, 4.7, .31):
                p = corner + up * b + normal * .03
                a0, a1 = 3.5 + rng.uniform(0, .3), 6.5 - rng.uniform(0, .3)
                if rng.random() < .4:  # broken lath
                    a0, a1 = (a0, rng.uniform(4.4, 5.2)) if rng.random() < .5 else (rng.uniform(4.8, 5.6), a1)
                out.strap(p + across * a0, p + across * a1 + up * rng.normal(0, .07), .075, .035, normal, True)
            out.sheet(*[V(x, y, eave + .25) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))], "dark", out=UP, shade=.5)
        for a in (.05, wide - .05):
            p = corner + across * a - normal * .04
            p = p + normal * .07
            out.strap(p - up * .05, p + up * (long + .02), .07, .30, -normal, True, strip=.1)
    ridge(out, V(0, -d - .45, top + .1), V(0, d + .45, top + .1), far)
    sag(out, 1, d + .45, eave, top, .24)
    for y in (-d - .25, d + .25):
        for s in (-1, 1):
            out.beam((s * (w - .7), y - .25, eave + .72), (s * (w - .7), y + .45, eave + .72), .16, .18)
        out.beam((0, y - .2, top - .16), (0, y + .5, top - .16), .16, .2)
    return out


def eaves_house(far):
    """House B: long side with wide eaves on brackets over the plank way. The eaves face -y."""
    out = Piece(plain=far)
    w, d, eave, top, over = 5.2, 3.2, 3.95, 6.6, 1.15
    o, x, n = V(-w, -d, 0), V(1, 0, 0), V(0, -1, 0)

    def at(s, z, e=.03):
        return o + x * s + UP * z + n * e
    posts = np.linspace(.1, 2 * w - .1, 8)
    for a, b in zip([0, *posts[1:-1]], [*posts[1:-1], 2 * w]):
        wall_column(out, o, x, n, a, b, 1.2, eave + .1, eave + .1, "wall", far)
        wall_column(out, o, x, n, a, b, DEEP, 1.25, 1.25, "bare", far)
    for s in posts:
        out.strap(at(s, 1.2), at(s, eave), .18, .13, n)
    out.strap(at(-.1, 1.2, .05), at(2 * w + .1, 1.2, .05), .22, .16, n, True)
    out.strap(at(-.1, eave - .05, .05), at(2 * w + .1, eave - .05, .05), .22, .16, n, True)
    for a, b in ((0, 1), (6, 7)):
        out.strap(at(posts[a] + .1, 1.4), at(posts[b] - .1, eave - .3), .14, .11, n)
    if not far:
        for k in (1, 2, 4, 5):
            out.strap(at(posts[k], 2.75), at(posts[k + 1], 2.75), .13, .11, n)
    window(out, o, x, n, (posts[1] + posts[2]) / 2, 1.95, .86, 1.2, far, (2.75, 2.4))
    window(out, o, x, n, (posts[4] + posts[5]) / 2, 1.95, .86, 1.2, far, (2.6, 2.95))
    # The sill of the door lies at the height of the plank way.
    c = (posts[3] + posts[4]) / 2
    out.sheet(at(c - .5, 1.32, .012), at(c + .5, 1.32, .012), at(c + .5, 3.3, .012), at(c - .5, 3.3, .012), "dark", out=n)
    for k in range(5):
        s = c - .4 + k * .2
        out.strap(at(s, 1.34 + (.3 if k == 3 else 0), .05), at(s, 3.24, .05), .19, .04, n, bevel=.008, strip=.6)
    for a, b, e, f in ((c - .56, 1.3, c - .56, 3.4), (c + .56, 1.3, c + .56, 3.4), (c - .68, 3.38, c + .68, 3.38)):
        out.strap(at(a, b, .06), at(e, f, .06), .14, .14, n)
    for z in (1.85, 2.9):
        out.beam(at(c - .48, z, .085), at(c + .48, z, .085), .07, .02, up=n, bevel=.006, region="iron")
    for a in np.arange(0, 2 * w - .1, 2.6):
        wall_column(out, V(w, d, 0), V(-1, 0, 0), V(0, 1, 0), a, a + 2.6, DEEP, eave + .1, eave + .1, "wall", far)
        out.strap((w - a - .1, d + .03, DEEP), (w - a - .1, d + .03, eave), .18, .12, V(0, 1, 0))
    out.strap((-w, d + .04, 1.2), (w, d + .04, 1.2), .2, .14, V(0, 1, 0))
    rise = (top - eave) / d

    def up_to(s):
        return eave + rise * (d - abs(s - d)) - .03
    for side in (-1, 1):
        o2, x2, n2 = V(side * w, -side * d, 0), V(0, side, 0), V(side, 0, 0)

        def at2(s, z, o2=o2, x2=x2, n2=n2):
            return o2 + x2 * s + UP * z + n2 * .03
        marks = [0, 1.6, d, 4.8, 2 * d]
        for a, b in zip(marks, marks[1:]):
            wall_column(out, o2, x2, n2, a, b, 1.2, up_to(a), up_to(b), "wall", far)
            wall_column(out, o2, x2, n2, a, b, DEEP, 1.25, 1.25, "bare", far)
        for s in marks:
            s = min(max(s, .1), 2 * d - .1)
            out.strap(at2(s, DEEP if s in (.1, 2 * d - .1) else 1.2), at2(s, up_to(s)), .18, .13, n2)
        for z in (1.2, eave - .02):
            out.strap(at2(-.05, z), at2(2 * d + .05, z), .2, .15, n2, True)
        if not far:
            out.strap(at2(.2, 1.35), at2(1.5, 3.7), .14, .11, n2)
            out.strap(at2(2 * d - .2, 1.35), at2(4.9, 3.7), .14, .11, n2)
            window(out, o2, x2, n2, d + .8, 2.0, .7, 1.0, far, (2.5, None))
        # Roof. The slope away from the plank way is only seen from afar.
        reach = over if side < 0 else .45
        up, across = unit(V(0, -side * d, top - eave)), V(-side, 0, 0)
        long, wide = math.hypot(d, top - eave) + reach, 2 * w + .8
        corner = V(side * (w + .4), side * d, eave + .12) - up * reach
        normal = unit(np.cross(across, up))
        tiles(out, corner + normal * .07, across, up, wide, long, far or side > 0)
        p = [corner + across * a + up * b for a, b in ((0, 0), (wide, 0), (wide, long), (0, long))]
        out.sheet(*[q + normal * .05 for q in p], "wood", 6, tone=.1, shade=.35)
        for k in range(3):
            q = [p[0] + (p[1] - p[0]) * k / 3, p[0] + (p[1] - p[0]) * (k + 1) / 3]
            out.sheet(q[0], q[1], q[1] + up * 1.6, q[0] + up * 1.6, "wood", 2, 2, tone=.3, out=-normal, shade=.8)
        for a, b in ((0, .45), (wide - .45, wide)):  # boards under the edge beside each gable
            out.sheet(*[corner + across * s + up * t for s, t in ((a, 0), (b, 0), (b, long), (a, long))], "wood", tone=.2, out=-normal, shade=.6)
        for a in np.arange(.25, wide - .1, 1.6 if far else .55):
            tail = corner + across * a - normal * .05
            out.strap(tail - up * .05, tail + up * (reach + .1), .085, .11, -normal, True)
        for a in (.04, wide - .04):
            q = corner + across * a - normal * .05
            out.strap(q - up * .04, q + up * (long + .02), .07, .22, -normal, True, strip=.1)
    ridge(out, V(-w - .42, 0, top + .2), V(w + .42, 0, top + .2), far)
    sag(out, 0, w + .42, eave + .3, top, .26)
    for s in posts[::2] if far else posts:
        out.beam(at(s, eave - .66, .0), at(s, eave - .66, .78), .16, .17)
        out.beam(at(s, eave - 1.45, .05), at(s, eave - .70, .62), .14, .15)
    low = eave + .12 - rise * .60 - .15
    out.beam(at(-.35, low, .60), at(2 * w + .35, low, .60), .13, .14)
    return out


def low_house():
    """House C: only the roof still stands out of the lake. Always seen from a distance."""
    out = Piece(plain=True)
    w, d, eave, top = 3.0, 4.4, -.15, 3.1
    slope = (top - eave) / w

    def up_to(s):
        return eave + slope * (w - abs(s - w)) - .03
    for side in (-1, 1):
        up, across = unit(V(-side * w, 0, top - eave)), V(0, side, 0)
        corner = V(side * w, -side * (d + .35), eave) - up * .5
        long, wide = math.hypot(w, top - eave) + .5, 2 * d + .7
        normal = unit(np.cross(across, up))
        tiles(out, corner + normal * .05, across, up, wide, long, True)
        out.sheet(corner, corner + across * wide, corner + across * wide + up * long, corner + up * long, "wood", tone=.2, out=-normal, shade=.4)
        for a in (.04, wide - .04):
            q = corner + across * a - normal * .03
            out.strap(q, q + up * long, .07, .22, -normal, True, strip=.1)
        o, x, n = V(side * w, side * d, 0), V(-side, 0, 0), V(0, side, 0)
        p = [0, 1.5, w, 4.5, 2 * w]
        for a, b in zip(p, p[1:]):
            wall_column(out, o, x, n, a, b, -1.6, up_to(a), up_to(b), "wall", True)
        for s in p[1:-1]:
            q = o + x * s + n * .03
            out.strap(q - UP, q + UP * up_to(s), .16, .12, n)
        q = o + n * .04 + UP * .75
        out.strap(q + x * .9, q + x * (2 * w - .9), .18, .13, n)
        window(out, o, x, n, w, .95, .8, .9, True, (2.4, 2.8))
    ridge(out, V(0, -d - .35, top + .1), V(0, d + .35, top + .1), True)
    sag(out, 1, d + .35, eave, top, .2)
    return out


def chimney(far):
    """Plastered brick stack with four openings below the cap."""
    out = Piece(plain=far)
    r, h = .46, 2.6
    for k in range(4):
        a = k * math.pi / 2
        n, x = V(math.cos(a), math.sin(a), 0), V(-math.sin(a), math.cos(a), 0)
        out.sheet(*[x * s + n * r + UP * z for s, z in ((-r, -1.2), (r, -1.2), (r, h), (-r, h))], "bare" if k % 2 else "wall", 1 if far else 3, 2 if far else 6, out=n)
        for s in (-r, -.02) if not far else []:
            out.block(x * (s + .10) + n * (r - .12) + UP * (h + .14), (.22, .2, .38), a, .012, "brick")
    for z, e, t in ((h, .07, .07), (h + .07, .03, .07), (h + .5, .05, .07), (h + .57, .09, .08)):
        out.block((0, 0, z), (2 * (r + e), 2 * (r + e), t), 0, .014, "brick")
    if far:
        out.block((0, 0, h + .12), (.8, .8, .42), 0, .012, "dark")
    for s in (-.25, .22) if not far else []:
        out.block((s, rng.uniform(-.2, .2), h + .64), (.24, .12, .075), rng.uniform(0, 3), .01, "brick", (.1, .05))
    return out
