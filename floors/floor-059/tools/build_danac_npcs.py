"""Run with blender -b --factory-startup --python-exit-code 1 -P floors/floor-059/tools/build_danac_npcs.py -- [--out DIR] [name ...]

The five residents of Danac (floors/floor-059/npcs) as models of their own: andy, helga, klaus, soren, talia.
Bodies, garments and clips come from the townspeople kit of floor 024 (scripts/floor_024_folk_*.py, only imported here);
this file adds who they are, their armour and what they carry.
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
import floor_024_folk_kit as kit  # noqa: E402
from build_floor_024_folk import idle, make, naked, skirts, waist  # noqa: E402
from floor_024_folk_kit import Figure, ease, length, mix, record, rough, shadow, stroke, unit, wave  # noqa: E402
from floor_024_folk_people import FIST, HALF, LOOSE, PEOPLE, fingers  # noqa: E402
from floor_024_folk_trades import belt, bend, box, grip, laid_on, long_sleeves, plain, scarf, tube, wood  # noqa: E402
from floor_024_folk_wear import (ARM, apron, bodice, boots, bun_hair, cloth, even, hair_base, hair_rect, leather, levels, moves_with, puffed_sleeves,  # noqa: E402
                                 rolled_sleeves, shadow_hex, shawl, shirt, skirt, solid, trousers, waistcoat)
from floor_024_kit import rgb  # noqa: E402

OUT = ROOT / "docs/demos/floor-059/npcs"
DRAFT = "--draft" in sys.argv  # a small, coarse picture: a look at the shapes in a third of the time
kit.SIZE = 768 if DRAFT else 1536
FINER = .7 if DRAFT else 1.4  # every rectangle of the kit is painted this much larger
if DRAFT:
    _build = Figure.build
    Figure.build = lambda self, **kw: _build(self, **kw | dict(samples=8))
_rect = Figure.rect
Figure.rect = lambda self, w, h, paint, ao=1.0: _rect(self, *((w * FINER, h * FINER) if max(w, h) > 20 else (w, h)), paint, ao)

X, Y, Z = np.eye(3)
SILVER, DARK_SILVER, BRASS = "9AA6B0", "5E6873", "C39A4E"


# ---------- shapes ----------

def hull(f, g, rect, w, closed=True, **kw):
    """A grid whose outside is found from its own middle, whichever way its rows run."""
    g = np.asarray(g, float)
    du, dv = np.gradient(g, axis=1), np.gradient(g, axis=0)
    away = g - (g.mean(1, keepdims=True) if closed else kw.pop("core"))
    f.grid(g, rect, w, closed=closed, flip=bool((np.cross(du, dv) * away).sum() < 0), **kw)


def rod(f, path, r, rect, w, sides=8, wide=1.0, across=None):
    """A closed bar like tube(), but it may be flat: `wide` times as broad along `across`."""
    p = np.asarray(path, float)
    d = unit(np.gradient(p, axis=0))
    side = unit(np.cross(d, across) if across is not None else np.cross(d, np.where(np.abs(d[:, 2:]) < .9, Z, X)))
    other = np.cross(side, d)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = np.broadcast_to(r, len(p))[:, None, None]
    hull(f, p[:, None] + r * (np.sin(a)[None, :, None] * side[:, None] + wide * np.cos(a)[None, :, None] * other[:, None]), rect, w, caps=True)


def plate(f, outline, centre, across, up, thick, rect, w):
    """A flat piece with real thickness. outline: (across, up) in metres."""
    n, flat = unit(np.cross(across, up)), np.array(outline, float)
    rim = centre + flat[:, :1] * across + flat[:, 1:] * up
    middle = rim.mean(0)
    shrink = lambda k, h: middle + (rim - middle) * k + n * h  # noqa: E731
    hull(f, [shrink(.02, -thick), shrink(.90, -thick), shrink(1, -thick * .5), shrink(1, thick * .5), shrink(.90, thick), shrink(.02, thick)], rect, w)


def around(f, side, start, end, profile, rect, cols=20):
    """A closed piece round an arm. start, end: 1 the shoulder, 2 the elbow, 3 the wrist. profile: (0 to 1 along it, metres off the skin)."""
    _, centre, d, flesh = f.body.limb([side + j for j in ARM], start, end, 9)
    a, rows, middles = np.linspace(0, 2 * np.pi, cols, endpoint=False), [], []
    for t, out in profile:
        c, q, r = (np.array([np.interp(t * 8, range(9), m[:, k]) for k in range(m.shape[1])]) for m in (centre, d, flesh[:, None]))
        q = unit(q)
        u = unit(X - q * q[0])
        rows.append(c + (r[0] + out) * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * np.cross(q, u)))
        middles.append(c)
    tag = ".L" if side == "left" else ".R"
    w = f.body.weights_near(np.array(middles), count=12, only=["UpperArm" + tag, "LowerArm" + tag])
    hull(f, rows, rect, np.repeat(w, cols, 0))


def on(tree, x, z, back=False, lift=.0):
    """The place on finished cloth at x, z, seen from the front or from behind."""
    s = 1 if back else -1
    hit = tree.ray_cast(Vector((x, s, z)), Vector((0, -s, 0)))[0]
    return np.array([x, (hit.y if hit else 0) + s * lift, z])


def sling(f, under, color, tilt=52, wide=.017, side=1, lift=.008, low=.155):
    """A flat strap over one shoulder (side 1: the left) and round the body to the other hip."""
    b, tree = f.body, solid(*under)
    mid = b.follow([[0, .005, levels(b)["shoulder"] - low]])[0][0]
    k = math.radians(tilt)
    slope, away = np.array([side * math.cos(k), 0, math.sin(k)]), np.array([-side * math.sin(k), 0, math.cos(k)])
    a = np.linspace(0, 2 * np.pi, 34, endpoint=False)
    ways = slope * np.cos(a)[:, None] - Y * np.sin(a)[:, None]
    r = []
    for d in ways:
        hit = [tree.ray_cast(Vector(mid + away * h + d * .45), Vector(-d), .45) for h in (-wide, 0, wide)]
        r.append(max((.45 - h[3] for h in hit if h[0]), default=np.nan))
    r = np.array(r)
    good = ~np.isnan(r)
    r = np.interp(a, a[good], r[good], period=2 * np.pi)
    for _ in range(4):
        r = np.maximum(r, r * .4 + (np.roll(r, 1) + np.roll(r, -1)) * .3)
    g = np.array([mid + away * h + (r + o)[:, None] * ways for h, o in ((-wide, -.004), (-wide * .94, lift), (wide * .94, lift), (wide, -.004))])
    w = b.weights_near(g.reshape(-1, 3), only=["Chest", "Spine"])
    f_out = np.cross(g[1, 1] - g[1, 0], g[2, 0] - g[1, 0]) @ ways[0] < 0
    f.grid(g, f.rect(260, 18, leather(color, lambda s: [(shadow_hex(color, .5), ease(.12, .06, np.abs(np.abs(s.v - .5) - .36)))])), w, closed=True, flip=bool(f_out))


def cape_back(f, under, color, top, hem, half=(.15, .24), trim=None):
    """The long part of a cape behind the back. A mantle over the shoulders hides its upper edge."""
    b, tree, tone = f.body, solid(*under), rgb(color)
    rows, cols = 14, 19
    x, t = np.linspace(-1, 1, cols), np.linspace(0, 1, rows)
    y = np.array([[(tree.ray_cast(Vector((u * np.interp(k, [0, 1], half) * .82, 1, top + (hem - top) * k)), Vector((0, -1, 0)))[0] or Vector((0, np.nan, 0))).y
                   for u in x] for k in t])
    for row in y:
        good = ~np.isnan(row)
        row[:] = np.interp(x, x[good], row[good]) if good.any() else 0
    y = np.maximum.accumulate(y, 0)
    for _ in range(5):
        y = np.maximum(y, y * .4 + .3 * (np.c_[y[:, :1], y[:, :-1]] + np.c_[y[:, 1:], y[:, -1:]]))
    fold = lambda u: np.cos(u * 10 + .4) * .6 + np.cos(u * 16.5 + 1.7) * .4  # noqa: E731
    k = t[:, None]
    y = y + .014 + .045 * k + .014 * k ** .8 * fold(x)[None] - .05 * np.abs(x[None]) ** 3
    g = np.stack([x[None] * np.interp(k, [0, 1], half), y, np.broadcast_to(top + (hem - top) * k - .012 * k * np.abs(x[None]) ** 2, y.shape)], -1)

    def folds(s):
        return .85 * ease(-.22, -.40, fold(s.u * 2 - 1) + .6 * ease(.4, .0, s.v))
    marks = lambda s: [(trim or shadow(tone, .5), .95 * ease(.915, .925, s.v) * ease(.96, .95, s.v)), (tone * 1.18 + .02, .5 * ease(.5, .8, fold(s.u * 2 - 1)) * ease(.2, .5, s.v))]  # noqa: E731
    w = even(b.weights_near(g.reshape(-1, 3) * [.6, 1, 1], only=["Chest", "Spine", "Hips"]), rows, cols, 8)
    core = g - Y
    hull(f, g, f.rect(260, 260, cloth(color, folds, marks)), w, closed=False, core=core)
    hull(f, g - Y * .005, f.rect(24, 24, cloth(shadow_hex(color, .7))), w, closed=False, core=g + Y)


def cowl(f, under, color, thick=.024):
    """The loop of a scarf without its hanging end."""
    parts = len(f.parts)
    scarf(f, under, color, color, thick)
    del f.parts[parts + 1:], f.rects[-1:]


def yoke(f, color, wide=.135, deep=.12, lift=.016):
    """Cloth that lies round the root of the neck and closes the gap between a collar and what is worn over the shoulders."""
    v = levels(f.body)
    f.shell(("body",), [lambda q: wide - np.hypot(q[:, 0], q[:, 1] - .012), lambda q: q[:, 2] - v["neck"] + deep, lambda q: v["neck"] + .030 - q[:, 2]], lift,
            f.rect(90, 70, cloth(color)), smooth=6, rim=.006)



def windblown(f, look, part=-24, seed=4):
    """Hair that lives in the wind: parted at one side, a long fringe swept across the brow, sides combed back over the ears
    and a ragged back whose points lift off the neck. Broad locks that overlap, so no gaps stand in a row."""
    dice, (at, lock) = np.random.default_rng(seed), locks(f, look, (170, 70))
    # Back, from the nape up like shingles. Each lock drifts to one side, all with the wind.
    for low, top, off, count, w in ((-43, 30, .008, 9, .0215), (-24, 48, .015, 9, .0230), (-4, 64, .020, 8, .0240), (18, 80, .024, 7, .0240)):
        for i in range(count):
            a = 96 + 168 * (i + .5) / count + dice.uniform(-4, 4)
            end, drift, flick = low + dice.uniform(-6, 5), 10 + dice.uniform(-6, 8), dice.uniform(.004, .016)
            lock([at(a - 4, top, off * .6), at(a, top - (top - end) * .30, off + .004), at(a + drift * .4, top - (top - end) * .65, off + .005), at(a + drift, end, off * .7 + flick)], w)
    # Sides, combed back over the top of the ear.
    for s in (1, -1):
        for first, up, last, low, off, w in ((52, 40, 84, -14, .008, .0170), (60, 46, 98, -8, .011, .0195), (50, 54, 88, 4, .016, .0205), (66, 60, 112, 2, .018, .0215), (54, 68, 100, 20, .022, .0220)):
            j = dice.uniform(-3, 3, 2)
            lock([at(s * first, up + 14, off * .7), at(s * (first + 6), up - 4, off + .005), at(s * (first + (last - first) * .55), (up + low) / 2 + 4, off + .006), at(s * (last + j[0]), low + j[1], off * .6 + .009)], w)
        # Pointed locks in front of the ear, and two that lie over its upper edge.
        for a0, a1, end, w in ((54, 62, -13, .0125), (62, 70, -20, .0135), (68, 77, -12, .0120)):
            lock([at(s * a0, 40, .014), at(s * (a0 + 5), 20, .017), at(s * a1, 2, .013), at(s * (a1 + 2), end, .005)], w, .0075)
        for a0, a1, end in ((64, 88, -3), (74, 102, -9)):
            lock([at(s * a0, 44, .020), at(s * (a0 + 9), 26, .025), at(s * (a1 - 5), 10, .027), at(s * a1, end, .026)], .0170, .0085)
    # Over the crown, from the parting to the far side and back.
    for to, lift in ((62, .023), (88, .025), (116, .026), (146, .026)):
        lock([at(part, 60, .012), at(part + 6, 78, .022), at(to, 74, lift + .003), at(to + 4, 50, lift), at(to + 10, 30, lift - .004)], .0240)
    for to in (-66, -96, -128):
        lock([at(part, 62, .012), at(part - 12, 76, .020), at(to, 66, .024), at(to - 8, 42, .020), at(to - 12, 24, .018)], .0225)
    # The long side of the fringe: one sweep over the brow, each lock lying on the next.
    for k, (root, mid, high, to, up, w) in enumerate(((66, 38, 38, 60, -6, .0170), (64, 28, 38, 50, 0, .0185), (62, 18, 37, 39, 5, .0190), (60, 8, 36, 27, 9, .0185), (58, -3, 35, 13, 11, .0170), (56, -12, 34, -1, 15, .0145))):
        lock([at(part, root, .012), at(part + (mid - part) * .45, (root + high) / 2 + 7, .027 - .001 * k), at(mid, high, .027 - .0015 * k), at(mid + (to - mid) * .62, high + (up - high) * .62, .021 - .001 * k), at(to, up, .008)], w, .0095, 13)
    # The short side falls the other way.
    for root, mid, high, to, up, w in ((62, -40, 42, -57, -4, .0165), (58, -34, 38, -47, 6, .0165), (55, -28, 36, -36, 13, .0140)):
        lock([at(part - 1, root, .012), at(part + (mid - part) * .5, (root + high) / 2 + 4, .023), at(mid, high, .022), at(to, up, .008)], w, .0090)
    # What the wind has pulled loose.
    lock([at(part, 58, .020), at(-8, 40, .030), at(8, 22, .024), at(13, 2, .011)], .0060, .0045, 11, THIN)
    for a, up, w in ((168, 62, .0150), (138, 56, .0160), (-166, 48, .0155), (112, 46, .0150), (-136, 52, .0145), (176, 30, .0155), (146, 24, .0150), (-150, 20, .0150)):
        lock([at(a - 6, up + 16, .016), at(a, up, .029), at(a + 9, up - 13, .034), at(a + 19, up - 22, .039)], w, .0080)
    for a, end in ((128, -40), (144, -49), (160, -52), (176, -54), (-168, -52), (-152, -48), (-134, -40)):
        lock([at(a - 5, -8, .012), at(a, -24, .015), at(a + 4, end + 10, .012), at(a + 9, end, .014)], .0140, .0075)


FULL = ([0, .18, .62, .86, 1], [.45, 1, 1, .58, .04])  # a lock that stays broad and comes to a point late
THIN = ([0, .3, .7, 1], [.5, 1, .7, .04])
ROOT = ([0, .16, .60, .85, 1], [.06, .75, 1, .62, .04])  # for hair whose roots show: it grows out of the skin in a point


def locks(f, look, knot, lift=.011):
    """The layer close to the skull, and a function that lays one lock over it."""
    hair_base(f, look, lift, knot=f.body.skull_at(*knot, 0))
    rect, n = hair_rect(f, look["hair"]), [0]

    def lock(path, w, thick=.0095, rows=10, sizes=FULL):
        n[0] += 1
        k = n[0] % 3
        f.lock(path, w, thick, rect, (k / 3, (k + 1) / 3, 0, 1), rows=rows, sizes=sizes)
    return f.body.skull_at, lock


def combed_back(f, look, seed=8):
    """Short stiff hair pushed back from the brow by hand, close at the sides, with one lock that has come loose."""
    at, lock = locks(f, look, (180, 40), .008)
    dice = np.random.default_rng(seed)
    behind = lambda a: 180 - a if a >= 0 else -180 - a  # noqa: E731
    for low, top, off, count, w in ((-33, 24, .004, 10, .0185), (-16, 42, .008, 10, .0195), (4, 58, .012, 9, .0205)):
        for i in range(count):
            a = 92 + 176 * (i + .5) / count + dice.uniform(-3, 3)
            end, drift = low + dice.uniform(-4, 4), dice.uniform(-7, 7)
            lock([at(a, top, off), at(a, top * .7 + end * .3, off + .004), at(a + drift * .5, top * .3 + end * .7, off + .004), at(a + drift, end, off * .6 + .005)], w, .0080)
    # The sides, from the temple back over the ear. Fine at the edge, so the hairline is ragged rather than cut in blocks.
    for s in (1, -1):
        for a0, u0, a1, u1, off, w in ((56, 15, 88, 1, .008, .0140), (55, 24, 96, 8, .009, .0145),
                                       (51, 31, 100, 15, .011, .0155), (50, 38, 106, 23, .013, .0165), (46, 44, 110, 32, .015, .0175), (44, 51, 116, 41, .017, .0185), (38, 57, 122, 50, .018, .0190)):
            j = dice.uniform(-3, 3)
            lock([at(s * a0, u0, .001), at(s * (a0 * .75 + a1 * .25), u0 * .75 + u1 * .25 + 2, off), at(s * (a0 * .4 + a1 * .6), u0 * .4 + u1 * .6 + 3, off + .003), at(s * a1, u1 + 2, off + .002), at(s * (a1 + 14), u1 - 7 + j, off * .8 + .002)], w, .0075, 11, ROOT)
        # Sideburns grow down, not back, and close up the temple.
        for a0, a1, up, end, w in ((58, 63, 24, -6, .0110), (64, 69, 22, -17, .0120), (70, 75, 20, -22, .0120), (75, 81, 20, -10, .0110)):
            lock([at(s * a0, up, .005), at(s * (a0 + 2), up - 10, .008), at(s * (a1 - 1), (up + end) / 2 - 3, .007), at(s * a1, end, .002)], w, .0060, 9)
    # From the brow over the crown, in straight lines from front to back, each row starting behind the last and lying on it.
    for row, (up, high) in enumerate(((39, .012), (49, .016), (61, .020))):
        for a in np.linspace(-46, 46, 9 - row % 2):
            j = dice.uniform(-4, 4, 2)
            back = behind(a * 1.1 + j[0])
            top = 84 - abs(a) * .42
            lock([at(a, up, .001), at(a, up + 8, high), at(a * 1.12, max(top, up + 9), high + .003), at(back, top, high + .002), at(back, top * .5 + 22, high), at(back, 28 + j[1], .013)], .0185, .0085, 12, ROOT)
    # One lock has come loose, and a thinner one with it.
    lock([at(20, 54, .014), at(19, 46, .024), at(14, 33, .019), at(7, 17, .006)], .0125, .0065, 11)
    lock([at(25, 52, .014), at(25, 44, .021), at(23, 34, .015), at(18, 24, .005)], .0080, .0055, 10)


def goggle_hair(f, look, seed=11):
    """Dry fair hair that a strap has pressed flat for years: smooth above it, sticking out in all directions below."""
    at, lock = locks(f, look, (176, 74))
    dice = np.random.default_rng(seed)
    for low, top, off, count, w in ((-48, 14, .008, 10, .0180), (-34, 18, .013, 10, .0190), (-18, 20, .017, 9, .0190)):
        for i in range(count):
            a = 94 + 172 * (i + .5) / count + dice.uniform(-5, 5)
            end, drift, flick = low + dice.uniform(-7, 7), dice.uniform(-15, 15), dice.uniform(.006, .022)
            lock([at(a, top + 14, off * .8), at(a, top - 4, off + .002), at(a + drift * .4, top * .35 + end * .65, off + .005), at(a + drift, end, off * .5 + flick)], w, .0085)
    # Over the crown to every side, ending under the strap.
    for ring_, (start, end, lift, count, w) in enumerate(((70, 6, .015, 15, .0225), (80, 24, .020, 11, .0225))):
        for i in range(count):
            a = -180 + 360 * (i + .5 * ring_) / count + dice.uniform(-6, 6)
            if abs(a) < 48:
                continue
            j = dice.uniform(-6, 6)
            lock([at(a - 12, 86 if ring_ else 80, .010), at(a - 6, start - 8, lift), at(a, (start + end) / 2, lift + .001), at(a + j, end, .015)], w, .0085)
    for a in np.linspace(-44, 44, 7):
        lock([at(170, 80, .010), at(a * 1.2, 80, .018), at(a, 60, .020), at(a, 42, .018), at(a, 30, .013)], .0200, .0085)
    # The sides: over the ear, and before it.
    for s in (1, -1):
        for a0, a1, end, off, w in ((56, 63, -16, .013, .0125), (62, 72, -24, .014, .0135), (68, 82, -10, .020, .0150), (76, 98, -4, .026, .0165), (84, 112, -14, .024, .0160)):
            j = dice.uniform(-4, 4)
            lock([at(s * a0, 36, .016), at(s * (a0 + 3), 20, off + .003), at(s * (a1 - 4), 6, off + .003), at(s * (a1 + j), end, off * .7 + .004)], w, .0080)
    # What is left of a fringe comes out below the goggles in bunches that lean on one another.
    for a0, a1, end, w, lift in ((-2, 20, 9, .0170, .021), (12, 32, 4, .0165, .019), (24, 45, 7, .0160, .020), (38, 54, -5, .0145, .018), (10, 7, 15, .0125, .024),
                                 (-10, -23, 5, .0170, .021), (-24, -36, 10, .0160, .019), (-34, -47, 0, .0160, .020), (-42, -56, -8, .0140, .018)):
        lock([at(a0, 46, .012), at(a0 * .8 + a1 * .2, 33, lift), at(a0 * .35 + a1 * .65, 21, lift + .001), at(a1, end, .009)], w, .0085)
    lock([at(4, 30, .022), at(-1, 20, .026), at(-8, 8, .020), at(-10, -2, .012)], .0055, .0042, 9, THIN)


def smooth_bob(f, look, part=20, long=.092, seed=14):
    """A short bob, cut in one line that falls towards the chin and turns in, with a full fringe swept from a side parting."""
    at, lock = locks(f, look, (178, 80))
    b, dice, down = f.body, np.random.default_rng(seed), -Z
    for count, first, off, drop, w in ((12, 66, .012, 1.0, .0215), (11, 60, .020, .90, .0230), (8, 70, .026, .62, .0235)):
        for s in (1, -1):
            for i in range(count):
                a = first + (180 - first) * (i + .5 * (count % 2)) / (count - .5)
                j = dice.uniform(-1, 1, 2)
                ear = at(s * a, 10, off + .003)
                away = unit((ear - b.heart) * [1, 1, 0])
                fall = long * drop * (1.12 - .30 * (a - first) / (180 - first)) * (1 + .05 * j[0])
                lock([at(s * a, 82, .008 + off * .5), at(s * a, 60, .008 + off * .8), at(s * a, 34, .006 + off), ear, ear + down * fall * .55 + away * .005, ear + down * fall - away * (.014 - .006 * j[1])], w, .0095, 11)
    for to, lift in ((-70, .024), (-115, .026), (-150, .026), (75, .024), (120, .026)):
        lock([at(part, 62, .014), at(part + (4 if to > 0 else -8), 78, .022), at(to, 72, lift + .002), at(to, 48, lift)], .0240)
    # Beside the face: longest in front.
    for s in (1, -1):
        for a, fall, w, off in ((50, .116, .0120, .015), (57, .128, .0145, .017), (65, .120, .0155, .020)):
            ear = at(s * a, 6, off)
            away = unit((ear - b.heart) * [1, 1, 0])
            lock([at(s * a * .8, 70, .020), at(s * a * .96, 40, .021), ear, ear + down * fall * .55 + away * .004, ear + down * fall - away * .010 - X * s * .004], w, .0085, 12)
    for k, (root, mid, high, to, up, w) in enumerate(((66, -42, 36, -55, -3, .0165), (65, -32, 36, -45, 3, .0180), (63, -20, 35, -33, 6, .0190), (61, -8, 34, -20, 8, .0190), (59, 3, 33, -7, 9, .0180), (57, 12, 33, 6, 12, .0155))):
        lock([at(part, root, .013), at(part + (mid - part) * .45, (root + high) / 2 + 7, .028 - .001 * k), at(mid, high, .028 - .0015 * k), at(mid + (to - mid) * .6, high + (up - high) * .6, .022 - .001 * k), at(to, up, .010)], w, .0092, 12)
    for root, mid, high, to, up, w in ((63, 40, 40, 54, -3, .0165), (59, 34, 37, 43, 6, .0170), (55, 27, 35, 31, 12, .0150)):
        lock([at(part + 1, root, .013), at(part + (mid - part) * .5, (root + high) / 2 + 4, .024), at(mid, high, .023), at(to, up, .010)], w, .0088)


def draw_on_face(f, marks):
    """More paint on the finished face: marks(s, across, height above the eyes, depth in front)."""
    face, eye = f.rects[0], f.body.mark["eye"]
    under = face["paint"]

    def paint(s):
        out = under(s)
        for tint, where in marks(s, np.abs(s.q[:, 0]) - eye[0], s.q[:, 2] - eye[2]):
            out = mix(out, out * tint, np.clip(where, 0, 1) * ease(.03, -.01, s.q[:, 1]))
        return out
    face["paint"] = paint


def speaking_mouth(f, look):
    """The base has a closed, drawn mouth. This opening lies flat behind its line; the shape Talk lowers its under side."""
    b = f.body
    smile = look.get("smile", 0)
    line = b.p[b.mouth] + smile * (b.shapes["Smile"][0][b.mouth] - b.p[b.mouth])
    left, right = line[:, 0].min(), line[:, 0].max()
    bow = np.polyfit(line[:, 0], line[:, 2], 2)
    skin_ = solid((b.p + smile * (b.shapes["Smile"][0] - b.p), b.faces))

    def sheet(tall, lift):
        rows = []
        for v in np.linspace(0, 1, 5):
            row = []
            for u in np.linspace(-1, 1, 11):
                x = (left + right) / 2 + u * (right - left) * .36
                z = np.polyval(bow, x) + .0004 - v * tall * max(0, 1 - u * u) ** .6
                hit = skin_.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
                row.append([x, hit.y - lift, z])
            rows.append(row)
        return np.array(rows)

    def paint(s):
        out = np.broadcast_to(rgb("5A2426"), (len(s.u), 3))
        out = mix(out, rgb("B8605C"), ease(.62, .80, s.v + .25 * (2 * s.u - 1) ** 2 * -1))
        return mix(out, rgb("F1E8E0"), ease(.26, .20, s.v) * ease(.40, .34, np.abs(s.u - .5)))
    shut, open_ = sheet(.0002, -.0012), sheet(.0105, .0010)
    hull(f, shut, f.rect(40, 24, paint, 0), "Head", closed=False, core=shut + Y, shapes={"Talk": open_})
    part = f.parts[-1]
    if part["n"][:, 1].sum() > 0:  # a line has no side of its own, so the open mouth decides
        part["n"] = -part["n"]
    a, c, d = (open_.reshape(-1, 3)[part["faces"][15][k]] for k in (0, 1, 2))
    if np.cross(c - a, d - a)[1] > 0:
        part["faces"], part["uv"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2)
    part["n"] = np.tile([0, -1.0, .1], (len(part["p"]), 1))


def tired(s, x, z):
    """Dark hollows under the eyes."""
    return [(np.array([.78, .72, .80]), .6 * np.exp(-((x + .002) / .017) ** 4 - ((z + .0165 - 6 * (x + .002) ** 2) / .0052) ** 2)),
            (np.array([.62, .52, .58]), .8 * stroke(x, z, kit.curve([(-.017, -.0165, .0002), (-.002, -.0215, .0007), (.015, -.0175, .0002)]), .0009))]


def laughing(s, x, z):
    """Three deep lines from the corner of each eye, and the cheeks that push them up."""
    lines = [[(.0235, .001 + a * .2, .0002), (.031, .001 + a, .0009), (.0385, .001 + a * 2.1, .0002)] for a in (.0045, .0005, -.0040)]
    lines.append([(-.012, -.0135, .0002), (.003, -.0170, .0008), (.017, -.0140, .0002)])
    return [(np.array([.68, .50, .48]), .9 * np.maximum.reduce([stroke(x, z, kit.curve(k), .0008) for k in lines]))]


# ---------- paint ----------

def scratches(seed, count, box_, long=.10, lean=-.35):
    """Marks that wind and grit leave on a plate, all in about one direction. box_: x0, x1, z0, z1 in the places given to it."""
    dice = np.random.default_rng(seed)
    lines = []
    for _ in range(count):
        x, z, l_ = dice.uniform(*box_[:2]), dice.uniform(*box_[2:]), long * dice.uniform(.25, 1)
        a = lean + dice.normal(0, .22)
        lines.append([(x, z, .0002), (x + l_ * .4 * math.cos(a), z + l_ * .4 * math.sin(a), dice.uniform(.0005, .0011)), (x + l_ * math.cos(a), z + l_ * math.sin(a), .0002)])
    return lambda x, z: np.maximum.reduce([stroke(x, z, line, .0006) for line in lines])


def metal(color, marks=None, shine=1.0):
    """Painted steel: a dark band below, a bright one above, and a thin light where the plate turns to the side."""
    base = rgb(color)

    def paint(s):
        out = base * (1 + .05 * rough(s.p, 24, 3))[:, None]
        out = mix(out, shadow(base, .52), .85 * ease(.05, -.55, s.n[:, 2] - .25 * s.n[:, 1]))
        band = np.exp(-((s.n[:, 2] * .8 + s.n[:, 0] * .35 - .30) / .16) ** 2)
        out = mix(out, base * 1.35 + .10, .75 * shine * band)
        for tint, where in marks(s) if marks else ():
            out = mix(out, rgb(tint) if isinstance(tint, str) else tint, np.clip(where, 0, 1))
        return out
    return paint


def edged(color, trim=None, bolts=0, wear=None):
    """Steel for a bent plate: a raised border, rivets along it and scratches. Drawn on the part's own rectangle."""
    base = rgb(color)

    def marks(s):
        edge = np.minimum(s.v, 1 - s.v)
        out = [(trim if trim else base * 1.3 + .06, ease(.10, .08, edge)), (shadow(base, .4), np.exp(-((edge - .105) / .014) ** 2))]
        if bolts:
            r = np.hypot((s.u * bolts) % 1 - .5, (edge - .05) * bolts * .5)
            out.append((base * .5, ease(.20, .14, r)))
        if wear:
            out.append((base * 1.5 + .12, .75 * wear(s.u, s.v)))
        return out
    return metal(color, marks)


# ---------- armour ----------

def bracers(f, color, trim, sides=("left", "right"), start=2.22, end=2.92, oil=False, lift=0.0):
    """A steel guard on the forearm with two straps; oil: the dark finger marks of somebody who greases gears.
    lift: room for a sleeve below it."""
    wear = scratches(4, 12, (0, 1, .1, .9), .3)
    base = edged(color, trim, 0, wear)

    def paint(s):
        out = base(s)
        for v in (.32, .68):
            out = mix(out, rgb("3A2A20"), ease(.045, .035, np.abs(s.v - v)) * (np.abs(s.u - .5) > .16))
        return mix(out, rgb("221C1A"), .8 * ease(.35, .75, rough(np.c_[s.u * 4, s.v * 3, s.v * 0], 2.4, 12))) if oil else out
    rect = f.rect(170, 110, paint)
    for side in sides:
        around(f, side, start, end, [(t, out + lift) for t, out in ((.02, .006), (.0, .018), (.05, .025), (.12, .021), (.5, .017), (.9, .013), (.97, .016), (1, .012), (.98, .002))], rect)


def breastplate(f, color, trim, seed=1):
    """Front and back plates to the waist, with a ridge in front, a turned edge, rivets and what the wind has done to them."""
    v, tone = levels(f.body), rgb(color)
    end = v["waist"] - .055
    arm = lambda q: np.interp(q[:, 2], [v["shoulder"] - .12, v["shoulder"] - .08, v["shoulder"] - .03, v["shoulder"] + .03],  # noqa: E731
                              [.30, v["arm"] + .012, v["arm"] - .020, v["arm"] - .030]) - np.abs(q[:, 0])
    neck = lambda q: np.hypot(q[:, 0], (q[:, 1] - .012) * .9) - .078 + np.clip(v["neck"] - .055 - q[:, 2], 0, 1)  # noqa: E731
    low = lambda q: q[:, 2] - end + .035 * np.exp(-(q[:, 0] / .06) ** 2) * (q[:, 1] < 0)  # noqa: E731
    wear = scratches(seed, 46, (-.20, .20, end, v["neck"]), .12)

    def marks(s):
        x, z, front = s.q[:, 0], s.q[:, 2], s.q[:, 1] < .01
        edge = np.minimum(np.minimum(arm(s.q), neck(s.q)), low(s.q))
        ridge = front * np.exp(-(x / .0022) ** 2)
        lame = np.exp(-((z - v["waist"] - .035 + .10 * np.abs(x) * front) / .0022) ** 2)
        bolt = np.hypot((np.arctan2(x, -s.q[:, 1]) * 7) % 1 - .5, (z - v["waist"] - .020 + .10 * np.abs(x) * front) * 38)
        return [(trim, ease(.0125, .0115, edge)), (shadow(tone, .38), np.exp(-((edge - .0140) / .0012) ** 2)), (tone * 1.45 + .08, .8 * ridge), (shadow(tone, .4), lame),
                (tone * 1.4 + .1, ease(.20, .15, bolt)), (tone * 1.55 + .14, .8 * wear(x, z)), (shadow(tone, .45), .55 * wear(x + .0012, z + .0016))]
    p, _, faces, _ = f.shell(("body",), [arm, neck, low], lambda q: .031 + .012 * np.exp(-(q[:, 0] / .055) ** 2) * (q[:, 1] < 0) * ease(end, v["waist"] + .12, q[:, 2]),
                             f.rect(340, 270, metal(color, marks)), smooth=16, rim=.010)
    return p, faces


def pauldrons(f, color, trim, seed=5):
    """Three plates over each shoulder; the upper one lies half on the chest."""
    b = f.body
    rects = [f.rect(170, 60, edged(color, trim, 9, scratches(seed + k, 10, (0, 1, .15, .9), .35))) for k in range(3)]
    for side, tag, s in (("left", ".L", 1), ("right", ".R", -1)):
        top, elbow = b.bone_at["UpperArm" + tag], b.bone_at["LowerArm" + tag]
        d = unit(elbow - top)
        u = unit(X * s + Z * .55 - d * ((X * s + Z * .55) @ d))
        front = np.cross(d, u)
        r = b.limb([side + j for j in ARM], 1.2, 1.7, 5)[3].max() + .024
        a = np.radians(np.linspace(-112, 112, 17))
        for k, rect in reversed(list(enumerate(rects))):
            start, swell = -.050 + .048 * k, .010 - .004 * k
            rows = []
            for along, out in (((-.034, -.085), (-.018, -.036), (.006, -.006), (.036, .006), (.072, .011), (.076, .004)) if k == 0 else ((0, -.010), (.010, .000), (.034, .006), (.060, .010), (.074, .012), (.076, .004))):
                rr = (r + out + swell) * (1 - .10 * (np.abs(a) / a[-1]) ** 3)
                rows.append(top + d * (start + along) + rr[:, None] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * front) + Z * (.012 if k == 0 else 0))
            g = np.array(rows)
            w = np.zeros((g.shape[0] * g.shape[1], len(kit.BONES)))
            share = (.45, .8, 1)[k]
            w[:, kit.BONES.index("UpperArm" + tag)], w[:, kit.BONES.index("Chest")] = share, 1 - share
            axis = np.array([top + d * ((row.mean(0) - top) @ d) for row in g])[:, None]
            hull(f, g, rect, w, closed=False, core=axis)
            hull(f, g + (axis - g) * .05, f.rect(12, 12, plain("454C55")), w, closed=False, core=g * 2 - axis)


def tower_shield(f, color, trim, tag=".L"):
    """A man-high shield whose foot stands beside the boot. It belongs to the ground, not to the arm that rests on it."""
    at, _ = grip(f.body, tag)
    s = 1 if tag == ".L" else -1
    a = math.radians(52) * s
    n, across = np.array([math.sin(a), -math.cos(a), 0]), np.array([math.cos(a), math.sin(a), 0])
    middle, tall = (at + n * .075) * [1, 1, 0], 1.16
    keys = np.array([(0, .17), (.03, .215), (.12, .262), (.5, .285), (.86, .285), (.95, .255), (1, .12)])
    rows, cols = 15, 13
    v, u = np.linspace(0, 1, rows), np.linspace(-1, 1, cols)
    half = np.interp(v, *keys.T)
    g = np.array([[middle + across * x * h + n * (.050 - .085 * (x * h / .285) ** 2) + Z * (.015 + tall * t + .035 * (1 - x * x) * (t > .9) * (t - .9) * 10) for x in u] for t, h in zip(v, half)])
    base, wear = rgb(color), scratches(21, 60, (-.28, .28, 0, tall), .17, -.18)

    def marks(q):
        x, z = (q.u * 2 - 1) * np.interp(q.v, *keys.T), q.v * tall
        edge = np.minimum((1 - np.abs(q.u * 2 - 1)) * np.interp(q.v, *keys.T), np.minimum(z, tall - z))
        spine = np.abs(x)
        sign = np.zeros(len(x))
        # Three strokes of wind above one another, the mark of the plateau garrison.
        for k in range(3):
            zz = .70 - .085 * k
            sign = np.maximum(sign, stroke(x, z, kit.curve([(-.135 + .02 * k, zz - .012, .002), (-.05, zz + .022, .010), (.03, zz - .004, .011), (.13 - .035 * k, zz + .026, .002)]), .0012))
        bolt = np.hypot((z * 11) % 1 - .5, (edge - .021) * 11)
        return [(shadow(base, .62), .8 * ease(.030, .034, spine) * ease(.040, .036, spine)), (base * 1.35 + .05, .5 * ease(.028, .020, spine)),
                (trim, ease(.041, .038, edge)), (shadow(base, .35), np.exp(-((edge - .043) / .002) ** 2)), (shadow(rgb(trim), .5), ease(.12, .09, bolt)), ("C9D2D8", .9 * sign),
                (base * 1.6 + .16, .7 * wear(x, z)), (shadow(base, .45), .5 * wear(x + .0015, z + .002))]
    hull(f, g, f.rect(250, 420, metal(color, marks, .5)), "Root", closed=False, core=g - n)
    hull(f, g - n * .014, f.rect(120, 200, wood("5A4030", 5)), "Root", closed=False, core=g + n)
    rim = np.r_[g[0], g[1:-1, -1], g[-1, ::-1], g[1:-1, 0][::-1]] - n * .007
    steel = f.rect(24, 60, metal(DARK_SILVER))
    tube(f, rim, .013, steel, "Root", 6, closed=True)
    bar = [at - across * .095 + n * .050, at - across * .070, at + across * .070, at + across * .095 + n * .050]
    tube(f, bend(bar, 9), .012, f.rect(20, 60, leather("4A3222")), "Root", 7, caps=True)


# ---------- things to carry ----------

def sword(f, top, way, long, hide, steel, w="Hips", curve=0.0, handle=.15, flat=Y, wide=.022, guard=.075):
    """A sheathed sword. top: the mouth of the sheath, way: where its end points. curve: how far the middle bows, in metres."""
    way = unit(np.asarray(way, float))
    broad = unit(np.asarray(flat, float) - way * (np.asarray(flat, float) @ way))
    t = np.linspace(0, 1, 13)
    path = top + way * long * t[:, None] + broad * (curve * np.sin(np.pi * t))[:, None]
    skin_ = f.rect(60, 190, leather(hide, lambda s: [(steel, np.maximum(ease(.11, .105, s.v), ease(.90, .905, s.v))), (shadow_hex(hide, .45), np.exp(-((s.v - .12) / .006) ** 2)),
                                                    (shadow_hex(steel, .6), ease(.012, .008, np.abs(s.v - .33)))]))
    size = np.interp(t, [0, .85, 1], [wide, wide * .85, wide * .35])
    rod(f, path, size * .42, skin_, w, 10, 2.4, np.cross(way, broad))
    start = unit(path[0] - path[1])
    bow = lambda k: start * k + broad * curve * 2.2 * (k / .15) ** 2 * -.35  # noqa: E731
    bar = f.rect(40, 24, metal(steel))
    rod(f, [path[0] + start * .006 - broad * guard + start * .012, path[0] + start * .006, path[0] + start * .006 + broad * guard + start * .012], [.0070, .0095, .0070], bar, w, 8)
    wrap = f.rect(30, 70, leather(shadow_hex(hide, .75), lambda s: [(steel, .5 * ease(.55, .8, np.sin((s.u + s.v * 8) * 2 * np.pi)))]))
    rod(f, [path[0] + bow(k) for k in np.linspace(.014, handle, 6)], [.0115, .0125, .012, .0115, .012, .0125], wrap, w, 8)
    end = path[0] + bow(handle)
    rod(f, [end - start * .004, end + start * .006, end + start * .020, end + start * .028], [.010, .0175, .0165, .007], bar, w, 9)


def anemometer(f, at, w="Hips"):
    """A brass wind gauge: four cups on a cross above a dial, hung from the belt."""
    brass, dial = f.rect(36, 36, metal(BRASS)), f.rect(44, 44, lambda s: mix(mix(np.broadcast_to(rgb("EFE6CC"), (len(s.u), 3)), rgb("3A2C20"), ease(.05, .03, np.abs(s.u - .5)) * (s.v > .45)), rgb(BRASS), ease(.36, .40, np.hypot(s.u - .5, s.v - .5))))
    tube(f, [at + Z * .012, at - Z * .020], .0035, brass, w, 6, caps=True)
    tube(f, [at - Z * .020, at - Z * .026, at - Z * .070, at - Z * .076], [.012, .022, .022, .012], brass, w, 12, caps=True)
    a = np.linspace(0, 2 * np.pi, 14, endpoint=False)
    c = at + [0, -.0225, -.048]
    disc = np.array([[c + [k * .018 * math.sin(t), -y, k * .018 * math.cos(t)] for t in a] for k, y in ((1, 0), (.9, .003), (.02, .0035))])
    f.grid(disc, dial, w, closed=True, flip=True, span=(0, 1, 0, 1))
    part = f.parts[-1]
    flat = (part["p"] - c)[:, [0, 2]] / .038 + .5
    part["uv"] = flat[part["faces"]].reshape(-1, 2)
    if (part["n"] @ -Y).sum() < 0:
        part["faces"], part["uv"], part["n"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -part["n"]
    hub = at - Z * .092
    tube(f, [at - Z * .076, hub - Z * .006], .004, brass, w, 6, caps=True)
    for k in range(4):
        q = math.radians(20 + 90 * k)
        out, along = np.array([math.cos(q), math.sin(q), 0]), np.array([-math.sin(q), math.cos(q), 0])
        tip = hub + out * .040
        tube(f, [hub, tip], .0022, brass, w, 5)
        ring_ = np.linspace(0, 2 * np.pi, 10, endpoint=False)
        cup = np.array([[tip + along * h + r * (math.cos(t) * out + math.sin(t) * Z) for t in ring_] for h, r in ((-.014, .003), (-.010, .011), (0, .0155), (.001, .0135), (-.008, .009), (-.010, .002))])
        hull(f, cup[:3], brass, w)
        hull(f, cup[2:], brass, w)


def wrench(f, top, way, w="Hips"):
    """An open-ended wrench of cold steel, its jaw up."""
    up, across = -unit(np.asarray(way, float)), X
    across = unit(across - up * (across @ up))
    steel = f.rect(60, 90, metal(SILVER))
    plate(f, [(-.0085, -.150), (.0085, -.150), (.0075, -.02), (-.0075, -.02)], top, across, up, .0045, steel, w)
    for s in (1, -1):
        plate(f, [(s * x, y) for x, y in ((-.001, -.026), (.016, -.020), (.027, .002), (.024, .026), (.012, .030), (.011, .008), (-.001, .002))], top, across, up, .0070, steel, w)
    ring_ = [top - up * .160 + .012 * (math.cos(t) * across + math.sin(t) * up) for t in np.linspace(0, 2 * np.pi, 10, endpoint=False)]
    tube(f, ring_, .0045, steel, w, 6, closed=True)


def chart_tube(f, tree, z):
    """A roll of wind charts in oiled paper, on the back from the left shoulder to the right hip."""
    c = on(tree, 0, z, True, .052)
    way = unit(np.array([.66, -.02, .75]))
    ends = [c + way * k for k in (-.315, -.31, -.295, 0, .295, .31, .315)]

    def paper(s):
        out = rgb("C9A978") * (1 + .07 * rough(np.c_[s.u * 3, s.v * 6, s.v * 0], 3, 6))[:, None]
        out = mix(out, rgb("8A6A42"), .6 * ease(.02, .008, np.abs((s.u + s.v * 1.7) % 1 - .5)))
        out = mix(out, rgb("E6D2A4"), .5 * ease(.2, .0, np.abs(s.u - .3)))
        for v in (.24, .76):
            out = mix(out, rgb("7A3A2C"), ease(.016, .012, np.abs(s.v - v)))
        return mix(out, rgb("4A3424"), np.maximum(ease(.075, .070, s.v), ease(.925, .930, s.v)))
    tube(f, ends, [.030, .040, .043, .041, .043, .040, .030], f.rect(110, 170, paper), "Chest", 14, caps=True)
    # The charts themselves look out at the upper end.
    white = f.rect(30, 30, lambda s: mix(np.broadcast_to(rgb("EFE7D2"), (len(s.u), 3)), rgb("9A8A6A"), ease(.3, .7, np.sin(s.v * 40))))
    tube(f, [ends[-1] - way * .01, ends[-1] + way * .030], .026, white, "Chest", 12, caps=True)


def goggles(f, up=32, color="6A4A30", rim=BRASS, glass="7FB4BE", lift=.028):
    """Wind goggles pushed up over the brow, with a strap round the head above the hair."""
    b = f.body
    a = np.linspace(-180, 180, 40, endpoint=False)
    line = np.array([b.skull_at(t, up - 17 * (1 - math.cos(math.radians(t))) / 2, 0) for t in a])
    out = unit((line - line.mean(0)) * [1, 1, 0])
    line = line + out * (lift - .004)
    for _ in range(3):
        line = line * .5 + (np.roll(line, 1, 0) + np.roll(line, -1, 0)) * .25
    g = np.array([line + Z * h + out * o for h, o in ((-.012, -.006), (-.011, .001), (.011, .001), (.012, -.006))])
    hull(f, b.on_head(g.reshape(-1, 3)).reshape(g.shape), f.rect(200, 16, leather(color)), "Head", q=g)
    brass = f.rect(24, 40, metal(rim))

    def lens(s):
        out_ = mix(np.broadcast_to(rgb(glass), (len(s.u), 3)), rgb(shadow_hex(glass, .55)), ease(.75, .25, s.v))
        return mix(out_, np.ones(3), .8 * ease(.05, .03, np.abs(s.u - s.v * .5 - .16)) * ease(.2, .3, s.v) * ease(.85, .75, s.v))
    pane, hide = f.rect(50, 50, lens), f.rect(40, 24, leather(shadow_hex(color, .8)))
    t = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    for s in (1, -1):
        c = b.skull_at(s * 20, up, lift + .002)
        n = unit(c - b.skull_at(s * 20, up, 0) + [-s * .008, 0, -.004])
        side = unit(np.cross(Z, n))
        top = np.cross(n, side)
        loop = lambda r, h: c + n * h + r * (np.cos(t)[:, None] * side * 1.12 + np.sin(t)[:, None] * top)  # noqa: E731
        for rows, rect in (([loop(.027, -.016), loop(.029, .002)], hide), ([loop(.029, .001), loop(.0305, .006), loop(.028, .013), loop(.0235, .012), loop(.0235, .006)], brass)):
            g = np.array(rows)
            hull(f, b.on_head(g.reshape(-1, 3)).reshape(g.shape), rect, "Head", q=g)
        g = np.array([loop(.0238, .008), loop(.013, .0105), loop(.0003, .011)])
        hull(f, b.on_head(g.reshape(-1, 3)).reshape(g.shape), pane, "Head", q=g)
        part = f.parts[-1]
        d = (part["q"] - c) / .054
        part["uv"] = np.c_[d @ side + .5, d @ top + .5][part["faces"]].reshape(-1, 2)
        if part["n"].mean(0) @ (b.on_head((c + n)[None]) - b.on_head(c[None]))[0] < 0:
            part["faces"], part["uv"], part["n"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -part["n"]
    g = np.array([b.skull_at(k, up + 1, lift + .010) for k in np.linspace(9, -9, 5)])
    tube(f, b.on_head(g), .0055, brass, "Head", 6)


def kites(f, tree, z):
    """Three folded wind kites, fanned out on the back: cloth rolled round the spars, with a tail tied on."""
    colors = (("D9D2BE", "3F7F86"), ("3F6F86", "E6DCC2"), ("B4553F", "F0E2C0"))
    spar, cord = f.rect(12, 60, wood("8A6440")), f.rect(12, 12, plain("4A3222"))
    for k, (lean, (main, stripe)) in enumerate(zip((-27, 1, 27), colors)):
        a = math.radians(lean)
        way = np.array([math.sin(a), .02, math.cos(a)])
        c = on(tree, 0, z, True, .050 + .030 * (k == 1)) + X * .045 * (k - 1) - Z * .06 * (k == 1)
        roll = lambda s, main=main, stripe=stripe: mix(mix(rgb(main) * (1 + .04 * rough(s.p, 30, 2))[:, None], shadow(rgb(main), .55), .8 * ease(.10, .03, np.abs((s.u * 3 + s.v * 1.2) % 1 - .5))),  # noqa: E731
                                                       rgb(stripe), ease(.40, .42, s.v) * ease(.52, .50, s.v) + ease(.74, .75, s.v) * ease(.80, .79, s.v))
        rect = f.rect(80, 190, roll)
        t = np.array([-.33, -.32, -.20, -.02, .16, .30, .38, .385])
        rod(f, [c + way * q for q in t], [.008, .017, .026, .031, .028, .019, .009, .004], rect, "Chest", 10, 1.25, Y)
        tube(f, [c - way * .40, c + way * .44], .0055, spar, "Chest", 6, caps=True)
        for q, r in ((-.17, .030), (.10, .033)):
            rod(f, [c + way * (q - .006), c + way * (q + .006)], r, cord, "Chest", 10, 1.25, Y)
        # The cross spar, folded along the roll, and the ribbon of the tail.
        side = np.cross(way, Y)
        tube(f, [c + way * .20 + side * .030 + Y * .012, c + way * .47 + side * .016 + Y * .010], .0042, spar, "Chest", 5, caps=True)
        x, h = np.linspace(-1, 1, 3), np.linspace(0, 1, 7)
        band = np.array([[c - way * (.32 + .15 * v) + side * (.010 * u + .018 * math.sin(v * 7 + k)) + Y * (.012 + .012 * math.sin(v * 5)) for u in x] for v in h])
        tail = f.rect(20, 60, cloth(stripe))
        hull(f, band, tail, "Chest", closed=False, core=band - Y)
        hull(f, band - Y * .002, tail, "Chest", closed=False, core=band + Y)
    # The leather holder that keeps them on the strap.
    c = on(tree, 0, z - .06, True, .052)
    rod(f, [c - Z * .075, c - Z * .07, c + Z * .055, c + Z * .06], [.040, .046, .054, .050], f.rect(150, 80, leather("5A3C28", lambda s: [("C9A45C", ease(.05, .03, np.abs(s.v - .86))), ("2E1E14", ease(.02, .01, np.abs(s.v - .10)))])), "Chest", 14, 1.7, Y)


def forge_hammer(f, tree, z):
    """A short-handled forging hammer across the back, its head behind the right shoulder."""
    c = on(tree, 0, z, True, .040)
    way = unit(np.array([-.60, .03, .80]))
    side = unit(np.cross(way, Y))
    grain = f.rect(40, 150, lambda s: mix(wood("8A5E3C")(s), rgb("33241A"), ease(.34, .32, s.v)))
    rod(f, [c - way * .27, c - way * .265, c - way * .10, c + way * .12, c + way * .27], [.010, .0155, .0135, .0135, .015], grain, "Chest", 9)
    top, wear = c + way * .235 + Y * .004, scratches(8, 14, (0, 1, 0, 1), .4)
    base = rgb(SILVER)
    steel = f.rect(110, 90, metal(SILVER, lambda s: [(base * 1.5 + .1, .6 * wear(s.u, s.v)), (shadow(base, .4), ease(.020, .012, np.abs(s.v - .30)) + ease(.020, .012, np.abs(s.v - .70)))]))
    a = np.radians(np.arange(8) * 45 + 22.5)
    rows = []
    for x, r in ((-.082, .024), (-.078, .031), (-.046, .032), (-.040, .026), (.030, .026), (.036, .031), (.080, .031), (.088, .024)):
        rows.append(top + side * x + r * 1.05 * (np.cos(a)[:, None] * way * 1.1 + np.sin(a)[:, None] * Y))
    hull(f, rows, steel, "Chest", caps=True)
    tube(f, [top - way * .040, top - way * .032, top + way * .036, top + way * .042], [.016, .020, .020, .014], f.rect(20, 20, metal(BRASS)), "Chest", 8, caps=True)


def magnifier(f, tag=".R"):
    """A smith's glass on a brass ring, held up in the fist."""
    at, _ = grip(f.body, tag)
    w, up = "Hand" + tag, unit(np.array([.10, -.22, 1.0]))
    rod(f, [at - up * .050, at - up * .046, at + up * .02, at + up * .060], [.007, .0105, .0095, .0065], f.rect(20, 70, wood("6A3E28")), w, 8)
    c, n = at + up * .108, unit(np.array([.25, -1.0, -.18]))
    n = unit(n - up * (n @ up))
    side, t = np.cross(up, n), np.linspace(0, 2 * np.pi, 22, endpoint=False)
    loop = lambda r, h=0: c + n * h + r * (np.cos(t)[:, None] * side + np.sin(t)[:, None] * up)  # noqa: E731
    tube(f, loop(.046), .0055, f.rect(24, 60, metal(BRASS)), w, 7, closed=True)
    tint = f.rect(60, 60, lambda s: mix(mix(np.broadcast_to(rgb("BFDDE2"), (len(s.u), 3)), rgb("84AEB8"), ease(.65, .15, s.v)), np.ones(3), .85 * np.maximum(ease(.05, .03, np.abs(s.u - s.v * .6 - .05)), ease(.02, .01, np.abs(s.u - s.v * .6 - .16)))))
    for h in (.003, -.003):
        g = np.array([loop(.044, h * .3), loop(.02, h), loop(.0003, h * 1.1)])
        f.grid(g, tint, w, closed=True)
        part = f.parts[-1]
        d = (part["p"] - c) / .092
        part["uv"] = np.c_[d @ side + .5, d @ up + .5][part["faces"]].reshape(-1, 2)
        if part["n"].mean(0) @ n * h < 0:
            part["faces"], part["uv"], part["n"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -part["n"]


def mug(f, tag=".L"):
    """A stout wooden mug of hot barley tea; the fist holds its handle."""
    at, _ = grip(f.body, tag)
    s, w = 1 if tag == ".L" else -1, "Hand" + tag
    c = at + np.array([-s * .072, -.040, -.012])
    a = np.linspace(0, 2 * np.pi, 18, endpoint=False)
    iron = lambda q: mix(wood("9A6E46", 1)(q) * (1 - .35 * ease(.44, .49, np.abs((q.u * 9) % 1 - .5)))[:, None], rgb("5A5650"), ease(.045, .035, np.abs(q.v - .20)) + ease(.045, .035, np.abs(q.v - .78)))  # noqa: E731
    hull(f, [c + np.c_[r * np.sin(a), -r * np.cos(a), np.full(18, z)] for z, r in ((-.066, .002), (-.066, .044), (-.060, .048), (.0, .046), (.058, .048), (.064, .046))], f.rect(150, 80, iron), w)
    inside = np.array([c + np.c_[r * np.sin(a), -r * np.cos(a), np.full(18, z)] for z, r in ((.064, .046), (.062, .040), (.046, .039))])
    f.grid(inside, f.rect(40, 12, plain("7A5434")), w, closed=True)
    tea = np.array([c + np.c_[r * np.sin(a), -r * np.cos(a), np.full(18, z)] for z, r in ((.046, .040), (.046, .02), (.046, .0005))])
    f.grid(tea, f.rect(30, 30, lambda q: mix(np.broadcast_to(rgb("A8642C"), (len(q.u), 3)), rgb("E0A860"), .7 * ease(.7, .9, np.sin(q.u * 13 + q.v * 5)))), w, closed=True)
    for part in f.parts[-2:]:
        if part["n"][:, 2].sum() < 0:
            part["faces"], part["uv"], part["n"] = part["faces"][:, ::-1], part["uv"].reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2), -part["n"]
    d = unit((at - c) * [1, 1, 0])
    handle = [c + d * .044 + Z * .040, c + d * .070 + Z * .042, at + d * .004 + Z * .018, at + d * .004 - Z * .022, c + d * .070 - Z * .042, c + d * .044 - Z * .040]
    tube(f, bend(handle, 12), .0085, f.rect(20, 60, wood("7E5636")), w, 7)


def ladle(f, tree, x, z):
    """An iron ladle tucked behind the apron string."""
    c, iron = on(tree, x, z, lift=.014), f.rect(30, 60, metal("7C8288"))
    tube(f, [c + Z * .10 + [0, -.012, 0], c + Z * .085, c, c - Z * .12 - Y * .006], .0048, iron, "Hips", 6, caps=True)
    a, b_ = np.linspace(0, 2 * np.pi, 12, endpoint=False), c - Z * .150 - Y * .012
    hull(f, [b_ + np.c_[r * np.sin(a), np.full(12, -y), r * np.cos(a)] for y, r in ((.026, .004), (.022, .020), (.006, .034), (.0, .035), (-.001, .032), (.016, .018), (.018, .001))], iron, "Hips")


def mace(f, tree, x, z):
    """A blunt one-handed mace, head up in its loop on the belt."""
    c, steel = on(tree, x, z, lift=.030), f.rect(90, 70, metal(DARK_SILVER, lambda s: [("8E9AA4", ease(.05, .03, np.abs((s.u * 8) % 1 - .5)) * .8)]))
    lean = unit(np.array([math.copysign(.18, x), .10, -1.0]))
    rod(f, [c, c + lean * .01, c + lean * .20, c + lean * .33, c + lean * .335], [.011, .0125, .0125, .0145, .008], f.rect(30, 130, lambda s: mix(wood("4E3828")(s), rgb("8A6A4A"), .7 * ease(.45, .48, s.v) * ease(.3, .7, np.sin((s.u + s.v * 14) * 6.28)))), "Hips", 9)
    rod(f, [c - lean * k for k in (.092, .088, .070, .064, .022, .016, -.004, -.010)], [.012, .026, .034, .041, .041, .034, .024, .013], steel, "Hips", 8)
    tube(f, [c + lean * .035 + [-.022, .030, 0], c + lean * .035 + [-.018, -.018, 0], c + lean * .035 + [.018, -.018, 0], c + lean * .035 + [.022, .030, 0]], .0055, f.rect(20, 20, leather("4A3222")), "Hips", 6)


def bandage(f, side):
    """Two turns of linen round the wrist, and the end tucked under."""
    linen = f.rect(110, 40, cloth("E9E1CF", lambda s: .8 * ease(.10, .04, np.abs((s.v * 3 + .12 * np.sin(s.u * 6.3)) % 1 - .5)), lambda s: [("B9AC92", ease(.06, .02, np.minimum(s.v, 1 - s.v)))]))
    for start, end in ((2.62, 2.77), (2.79, 2.94)):
        around(f, side, start, end, ((.05, .001), (0, .006), (.12, .010), (.88, .010), (1, .006), (.95, .001)), linen, 18)


def bib(f, over, color, strap):
    """The breast piece of a smith's apron and its straps, crossed behind (after bib() in scripts/build_anime_npcs.py)."""
    b, v = f.body, levels(f.body)
    top, low = v["neck"] - .115, v["waist"] - .100
    half = lambda z: np.interp(z, [low, v["waist"], top], [.150, .130, .085])  # noqa: E731
    inner = lambda q: np.minimum(np.minimum(top - q[:, 2], q[:, 2] - low), half(q[:, 2]) - np.abs(q[:, 0]))  # noqa: E731
    dash = lambda s: ease(-.2, .2, np.sin((s.q[:, 0] + s.q[:, 2]) * 700))  # noqa: E731
    burns = lambda s: .55 * ease(.55, .85, rough(s.q * [1, 0, 1], 30, 9))  # noqa: E731
    p, _, faces, _ = f.shell(("body",), [lambda q: top - q[:, 2], lambda q: q[:, 2] - low, lambda q: half(q[:, 2]) - np.abs(q[:, 0]), lambda q: .012 - q[:, 1]], .024,
                             f.rect(230, 200, leather(color, lambda s: [(shadow_hex(color, .45), burns(s)), ("D2A878", .8 * ease(.0014, .0007, np.abs(inner(s.q) - .010)) * dash(s))])), smooth=10, rim=.008)
    tree = solid(*over, (p, faces))
    band, brass = f.rect(24, 150, leather(strap)), f.rect(18, 18, leather(BRASS), 0)
    for s in (1, -1):
        keys = np.array([b.follow([k])[0][0] for k in ([s * .070, -.1, top - .012], [s * .080, -.06, v["neck"] - .055], [s * .082, .0, v["shoulder"] + .035], [s * .062, .08, v["neck"] - .075],
                                                       [-s * .030, .1, v["waist"] + .06], [-s * .090, .1, v["waist"] - .085])])
        path, rows = bend(keys, 26), []
        for i, c in enumerate(path):
            core = np.array([c[0] * .55, .012, c[2] - (.07 if abs(c[1]) < .05 and c[2] > v["shoulder"] - .02 else 0)])
            out = unit(c - core)
            hit = tree.ray_cast(Vector(core + out * .4), Vector(-out))[0]
            at, along = np.array(hit) if hit else c, unit(path[min(i + 1, 25)] - path[max(i - 1, 0)])
            side = unit(np.cross(along, out))
            rows.append([at + side * x + out * y for x, y in ((-.0150, .001), (-.0145, .008), (.0145, .008), (.0150, .001))])
        g = np.array(rows)
        for _ in range(3):
            g[1:-1] = g[1:-1] * .5 + (g[:-2] + g[2:]) * .25
        w = b.weights_near(g.reshape(-1, 3), only=["Chest", "Spine", "Hips"])
        way = np.cross(g[9, 2] - g[9, 1], g[10, 1] - g[9, 1]) @ (g[9, 1] - [g[9, 1, 0] * .55, .012, g[9, 1, 2] - .07])
        f.grid(g, band, w, flip=bool(way < 0))
        box(f, g[1].mean(0) - Y * .004, (.0085, .0030, .0085), brass, "Chest")
    return p, faces


# ---------- the five ----------

def dress_andy(f, look):
    windblown(f, look)
    grey, coat = "3E444C", "5F7274"
    shirt(f, "D9D4C4", look["bare"]["neck"], collar=False)
    trousers(f, "4A4640", .30, .75)
    vest = waistcoat(f, coat, deep=.06, hem=.085, button=BRASS, count=4, bound=coat)
    long_sleeves(f, "CFC9B8", "8A7A60", solid(vest))
    long, sway = skirts(f, vest, coat, .70, .190, "8A9A96", folds=.012, count=6)
    boots(f, "4A382C", .37)
    bracers(f, SILVER, None, oil=True, lift=.006)
    z = waist(vest)
    belt(f, (vest, long), z, "5A3C28", BRASS)
    outer = solid(vest, long)
    body = naked(f)
    cape_back(f, (vest, long, body), grey, levels(f.body)["shoulder"] - .02, .74, trim="6E7780")
    parts = len(f.parts)
    shawl(f, [vest, body], grey, "6E7780", tied=False)
    mantle = [(p["p"], p["faces"]) for p in f.parts[parts:parts + 1]]
    yoke(f, grey, lift=.024)
    cowl(f, (vest, long), "4A515A", .027)
    cape = [(p["p"], p["faces"]) for p in f.parts if p["p"].shape[0] == 14 * 19][:1]
    chart_tube(f, solid(*cape, *mantle), levels(f.body)["shoulder"] - .17)
    sling(f, [vest, *cape, *mantle], "6A4630")
    anemometer(f, on(outer, .085, z - .020, lift=.034))
    wrench(f, on(outer, -.105, z - .035, lift=.016), (-.05, .02, -1))
    hip = f.body.bone_at["Hips"]
    sword(f, np.array([.198, hip[1] - .060, z - .012]), (.10, .60, -.80), .66, "3A2E2A", SILVER)


def dress_helga(f, look):
    draw_on_face(f, laughing)
    bun_hair(f, look, part=-10)
    blouse = shirt(f, "EFE4CC", look["bare"]["neck"], collar=False)
    top = bodice(f, "7E4A3A", lace="E8D7B0", deep=.055, wide=.095, straps=True)
    puffed_sleeves(f, "EFE4CC", solid(top, blouse), end=2.32)
    body = naked(f)
    long, sway = skirt(f, (body,), "5C6650", .985, .085, width=.29, trim="C9B07A")
    first = len(f.parts)
    apron(f, (long,), "E6D9BC", .985, .24, 74, folds=.007, waves=4, corner=.07, band=.030, stain="F7F0DE", rect=(230, 230), skirt=(long[0], sway))
    front = f.parts[first]
    boots(f, "5A4030", .21, wide=.95, toe=.9)
    cowl(f, (top, blouse), "A8503A", .017)
    ladle(f, solid((front["p"], front["faces"]), long), -.125, .975)
    mug(f)


def dress_klaus(f, look):
    draw_on_face(f, tired)
    combed_back(f, look)
    steel, trim, pad = "77838E", "4E5863", "4A4038"
    shirt(f, "6A5E50", look["bare"]["neck"], collar=False)
    trousers(f, "3E3A38", .30, .75)
    vest = waistcoat(f, pad, deep=.03, hem=.085, count=0, sign=lambda s: [], room=.55)
    rolled_sleeves(f, "6A5E50", solid(vest), end=2.16, full=.8)
    long, sway = skirts(f, vest, pad, .62, .205, "8A7450", folds=.012, count=6)
    boots(f, "3A302A", .39, wide=1.08)
    plate_ = breastplate(f, steel, trim)
    yoke(f, "6E2C28", .100, .085, .017)
    cowl(f, (vest, plate_), "7A2F2A", .026)
    pauldrons(f, steel, trim)
    bracers(f, steel, trim, sides=("left",))
    bandage(f, "right")
    z = waist(vest) - .012
    belt(f, (vest, long, plate_), z, "4A3222", "A8A294", tall=.044)
    outer = solid(vest, long)
    base = rgb(steel)
    lame = f.rect(110, 150, metal(steel, lambda s: [(trim, ease(.07, .055, np.minimum(np.minimum(s.u, 1 - s.u), 1 - s.v))), (shadow(base, .4), np.exp(-(((s.v * 3) % 1 - .5) / .05) ** 2)),
                                                    (base * 1.5 + .12, .8 * scratches(33, 16, (0, 1, 0, 1), .4)(s.u, s.v))]))
    for x in (.108, -.108):
        laid_on(f, outer, (x, z - .145), (.070, .118), lame, lambda g: moves_with(g, long[0], sway), lift=.024, cols=6, rows=6)
    mace(f, outer, -.185, z - .030)
    tower_shield(f, "525C68", "8894A0")


def dress_soren(f, look):
    goggle_hair(f, look)
    coat = "6E6650"
    shirt(f, "D5CDB8", look["bare"]["neck"], collar=False)
    trousers(f, "3F464C", .28, .80)
    vest = waistcoat(f, coat, deep=.05, hem=.085, button="4A3A2A", count=4)
    long_sleeves(f, "7C8A8C", "4A3A2C", None, start=.62, room=(.012, .015, .013, .014, .011))
    yoke(f, coat, .115, .09, .020)
    long, sway = skirts(f, vest, coat, .74, .165, "3F7F86", folds=.010, count=6)
    boots(f, "4E3A2C", .40, wide=.94, toe=.95)
    z = waist(vest)
    belt(f, (vest, long), z, "4A3222", "9AA6B0")
    scarf(f, (vest, long), "3F7F86", "D9D2BE", thick=.024, tail=.26)
    goggles(f)
    kites(f, solid(vest, long), levels(f.body)["shoulder"] - .16)
    sling(f, (vest, long), "5A3C28", side=-1)
    hip = f.body.bone_at["Hips"]
    sword(f, np.array([.180, hip[1] - .065, z - .010]), (.09, .72, -.69), .62, "2E3640", DARK_SILVER, curve=-.050, wide=.024, guard=.045)


def dress_talia(f, look):
    smooth_bob(f, look)
    hide = "7A4E32"
    blouse = shirt(f, "C9C2B4", look["bare"]["neck"], collar=False)
    legs = trousers(f, "474C58", .28, .90)
    vest = waistcoat(f, "8E4A3C", deep=.05, hem=.085, count=0, sign=lambda s: [])
    long_sleeves(f, "C9C2B4", "4E3222", None, start=.62, room=(.013, .017, .016, .016, .010))
    boots(f, "4A362A", .34, wide=.94, toe=.9)
    chest = bib(f, (vest,), hide, "4E3222")
    top = f.body.follow([[0, -.1, levels(f.body)["waist"] - .085]])[0][0, 2]
    apron(f, (legs, vest, chest), hide, top, .46, 82, folds=.010, waves=4, corner=.03, band=.030, stain="4A2E1E", rect=(250, 240))
    belt(f, (vest, chest), top + .012, "3E281C", BRASS, tall=.036)
    bracers(f, DARK_SILVER, "8894A0", start=2.18, lift=.009)
    forge_hammer(f, solid(vest, chest), levels(f.body)["shoulder"] - .15)
    sling(f, (vest, chest), "4E3222", side=-1, wide=.015, lift=.012)
    magnifier(f)


# ---------- gestures: one more clip each, played now and then ----------

def held(p, a=.25, b=.72):
    return ease(0, a, p) * (1 - ease(b, 1, p))


def feel_the_wind(p):
    k = held(p)
    return {"UpperArm.R": (-34 * k, -6 * k, 0), "LowerArm.R": (-92 * k, 0, 6 * k), "Hand.R": (6 * k, 0, 8 * k * wave(p * 2)), "Head": (-8 * k, 0, 14 * k * wave(p, 1, .25)), "Neck": (-3 * k, 0, 0), "Chest": (-2 * k, 0, 0)}


def offer(p):
    k = held(p, .30, .66)
    return {"UpperArm.L": (-22 * k, 0, -4 * k), "LowerArm.L": (16 * k, 0, 0), "Hand.L": (6 * k, 0, 0), "Spine": (3 * k, 0, 0), "Head": (5 * k + 3 * k * wave(p * 2), 0, 0)}


def trembling_hand(p):
    k = held(p, .22, .78)
    shake = k * (wave(p * 21) + .5 * wave(p * 33, 1, .3))
    return {"UpperArm.R": (-12 * k, 4 * k, 0), "LowerArm.R": (-66 * k + .8 * shake, 0, 22 * k), "Hand.R": (3.2 * shake, 2.4 * shake, 0), "Head": (15 * k, 0, -9 * k), "Neck": (6 * k, 0, -4 * k), "Chest": (3 * k, 0, 0)}


def scan_the_ridge(p):
    k = held(p, .22, .80)
    far = k * wave(p * 1.5, 1, .1)
    return {"UpperArm.R": (-46 * k, -34 * k, 0), "LowerArm.R": (-84 * k, 0, 72 * k), "Hand.R": (-10 * k, 0, 20 * k), "Head": (-4 * k, 0, 16 * far), "Neck": (0, 0, 6 * far), "Chest": (0, 0, 5 * far)}


def look_closely(p):
    k = held(p, .28, .76)
    return {"UpperArm.R": (-22 * k, 5 * k, 0), "LowerArm.R": (-34 * k, 0, 32 * k), "Head": (9 * k, 4 * k, -7 * k), "Neck": (6 * k, 0, 0), "Spine": (4 * k, 0, 0), "Chest": (3 * k, 0, 0), "Hand.R": (0, 0, 7 * k * wave(p * 2))}


POINT = (14, 10, 6), (54, 74, 42), (58, 76, 42), (58, 74, 40)
BARE_ARM = dict(rightUpperArm=(0, -71, 0), rightLowerArm=(-16, 3, 0), rightHand=(8, -8, -8))
MAN = PEOPLE["guard"]["look"]
BROW = lambda color, inner=.0170, arch=.0200, wide=.0030, outer=.0165: dict(color=color, line=((-.020, inner, wide * .8), (-.007, (inner + arch) / 2 + .0006, wide * 1.15), (.009, arch + .0006, wide), (.024, outer, .0005)))  # noqa: E731

DANAC = {
    "andy": (dress_andy, feel_the_wind, dict(
        base="male", glance=1, tint=(.50, .57, .56),
        stance={"Spine": (0, 1, 2), "Head": (0, -1.5, -2), "UpperArm.L": (3, 0, 0), "LowerArm.L": (-8, 0, 0)},
        build=dict(all=(1, 1, 1), hips=(1.0, 1.02, 1), spine=(1.02, 1.04, 1), chest=(1.04, 1.04, 1), upperChest=(1.06, 1.04, 1), neck=(1.02, 1.02, .90), head=(1.0, 1.0, 1.0),
                   leftUpperArm=(1, 1.06, 1.06), leftLowerArm=(1, 1.06, 1.06), leftUpperLeg=(1.04, 1.04, 1.02), leftLowerLeg=(1.03, 1.03, 1.02)),
        pose=dict(leftUpperArm=(0, 68, 0), leftLowerArm=(-16, -3, 0), leftHand=(8, 8, 8), leftUpperLeg=(0, -5, 0), leftLowerLeg=(0, 3, 0)) | BARE_ARM | fingers("left", LOOSE) | fingers("right", POINT),
        face=dict(eyes=(1.0, .92), jaw=1.0, width=1.0, chin=.002, nose=.001),
        look=MAN | dict(skin="F0C8A4", blush="DC8468", rosy=.26, lips="BC7462", lip=.35, line="8A5040", age=0, smile=.8, crease=.0046,
                        iris=("3A5A6E", "8EBBCB", 1.0), gaze=.08, near=.04, lash=dict(color="2A2226", wide=.0027, low=.0006, wing=.0026, shape=[.6, .9, 1, .8]),
                        brow=BROW("3E2C22", .0185, .0215, .0026, .0170), hair=dict(dark="2E201A", mid="553C2C", light="93704F"), beard=None, bare=dict(neck=(.055, .034, .052, .02), arm=.60)))),
    "helga": (dress_helga, offer, dict(
        base="female", carries=".L", glance=-1, tint=(.60, .60, .62),
        stance={"Spine": (0, -1, -2), "Head": (1, 2, 2), "UpperArm.R": (3, 0, 0), "LowerArm.R": (-10, 0, -4)},
        build=dict(all=(1, 1, 1), hips=(1.22, 1.24, 1), spine=(1.36, 1.44, 1), chest=(1.24, 1.24, 1), upperChest=(1.15, 1.17, 1), neck=(1.20, 1.18, .74), head=(1, 1, .99),
                   leftShoulder=(1.08, 1.1, 1.1), leftUpperArm=(.98, 1.36, 1.36), leftLowerArm=(.98, 1.28, 1.28), leftHand=(1.02, 1.12, 1.16), leftUpperLeg=(1.14, 1.14, 1), leftLowerLeg=(1.12, 1.12, 1)),
        pose=dict(leftUpperArm=(-8, 62, 0), leftLowerArm=(-76, 0, -16), leftHand=(0, 0, 0), rightUpperArm=(0, -68, 0), rightLowerArm=(-18, 0, 0), rightHand=(6, -6, -8), leftUpperLeg=(0, -3, 0))
        | fingers("left", FIST) | fingers("right", LOOSE),
        face=dict(eyes=(.90, .70), jaw=1.18, width=1.09, chin=.001, flat=.40, nose=.002, nostrils=.15),
        look=PEOPLE["matron"]["look"] | dict(skin="F0C6A2", blush="E07C64", rosy=.55, age=.15, smile=1.7, lips="C06456", iris=("4E5A3A", "9CAA78", .96),
                                             brow=BROW("6A3E28", .0185, .0215, .0024, .0150), ribbon="A8503A",
                                             hair=dict(dark="6A3A26", mid="9A5C3C", light="D09A6C"), bare=dict(neck=(.045, .052, .058, .033), arm=.40)))),
    "klaus": (dress_klaus, trembling_hand, dict(
        base="male", carries=".L", hold=0, glance=-1, tint=(.50, .56, .58),
        stance={"Spine": (3, 0, 0), "Chest": (2, 0, 0), "Neck": (2, 0, 0), "Head": (2, 0, 1)},
        build=dict(all=(1.02, 1.02, 1.02), hips=(1.12, 1.14, 1.02), spine=(1.20, 1.28, 1.02), chest=(1.24, 1.24, 1.02), upperChest=(1.28, 1.20, 1.02), neck=(1.30, 1.24, .88), head=(1, 1, 1),
                   leftShoulder=(1.22, 1.1, 1.1), leftUpperArm=(1.02, 1.36, 1.36), leftLowerArm=(1.02, 1.32, 1.32), leftHand=(1.08, 1.18, 1.24), leftUpperLeg=(1.20, 1.18, 1.02), leftLowerLeg=(1.18, 1.18, 1.02)),
        pose=dict(leftUpperArm=(4, 58, 0), leftLowerArm=(-26, 0, 0), leftHand=(0, 0, 0), leftUpperLeg=(0, -8, 0), leftLowerLeg=(1, 5, 0)) | BARE_ARM | dict(rightUpperArm=(0, -64, 0)) | fingers("left", FIST) | fingers("right", HALF),
        face=dict(eyes=(.92, .66), sink=.003, lift=-.001, jaw=1.15, width=1.04, chin=.007, nose=.005, nostrils=.2, ears=.003, beard=dict(full=.0012, wide=.060)),
        look=MAN | dict(skin="D9A580", blush="B8664E", rosy=.18, lips="9E5E50", lip=.35, line="6E4034", age=1.0, wrinkles=.55, smile=-.2, crease=.0054,
                        iris=("4A4E56", "98A2AC", .94), gaze=.0, brow=BROW("3A3028", .0150, .0185, .0040, .0135),
                        hair=dict(dark="26211E", mid="4A423C", light="837970"), beard=dict(full=.0012, color="8A6450", light="9C7862", wide=.060), bare=dict(neck=(.050, .032, .056, .02), arm=.40)))),
    "soren": (dress_soren, scan_the_ridge, dict(
        base="male", glance=1, tint=(.52, .57, .56),
        stance={"Spine": (0, -1.5, -3), "Chest": (0, 0, -2), "Head": (-1, 2, 5), "UpperArm.L": (4, 0, 0), "LowerArm.L": (-14, 0, 0)},
        build=dict(all=(.99, .99, 1), hips=(.94, .94, 1), spine=(.94, .94, 1), chest=(.97, .96, 1), upperChest=(1.0, .98, 1), neck=(.96, .96, .92), head=(.98, .98, .99),
                   leftUpperArm=(1, .98, .98), leftLowerArm=(1, .98, .98), leftUpperLeg=(.98, .98, 1.01), leftLowerLeg=(.97, .97, 1.01)),
        pose=dict(leftUpperArm=(0, 69, 0), leftLowerArm=(-16, -3, 0), leftHand=(8, 8, 8), leftUpperLeg=(0, -5, 0), leftLowerLeg=(0, 3, 0)) | BARE_ARM | fingers("left", LOOSE) | fingers("right", LOOSE),
        face=dict(eyes=(.96, .80), sink=.001, jaw=.94, width=.96, chin=.005, nose=.005),
        look=MAN | dict(skin="E8B892", blush="DA6A54", rosy=.55, lips="B06A5A", lip=.35, line="7E4836", age=.25, smile=.3, crease=.0048,
                        iris=("3E6650", "92C0A0", .98), gaze=.10, brow=BROW("8A6E48", .0165, .0205, .0026, .0165),
                        hair=dict(dark="7A6442", mid="B59A6A", light="E6D2A2"), beard=None, bare=dict(neck=(.055, .034, .052, .02), arm=.60)))),
    "talia": (dress_talia, look_closely, dict(
        base="female", carries=".R", wave_side=".L", hold=2, glance=1, tint=(.50, .58, .56),
        stance={"Spine": (0, 1.5, 3), "Chest": (0, 0, 2), "Head": (3, -2, -4), "UpperArm.L": (3, 0, 0), "LowerArm.L": (-10, 0, 0)},
        build=dict(all=(.98, .98, .98), hips=(.97, .98, .98), spine=(1.0, 1.0, .98), chest=(1.0, .98, .98), upperChest=(1.02, 1.0, .98), neck=(.96, .96, .72), head=(1, 1, 1),
                   leftUpperArm=(.98, 1.08, 1.08), leftLowerArm=(.98, 1.06, 1.06), leftUpperLeg=(1, 1, .98), leftLowerLeg=(1, 1, .98)),
        pose=dict(leftUpperArm=(0, 66, 0), leftLowerArm=(-16, 0, 0), leftHand=(6, 6, 8), rightUpperArm=(-10, -62, 0), rightLowerArm=(-88, 0, 18), rightHand=(0, 0, 0), leftUpperLeg=(0, -4, 0))
        | fingers("left", LOOSE) | fingers("right", FIST),
        face=dict(eyes=(1.04, .96), jaw=.98, width=1.0, flat=.25, chin=-.001),
        look=PEOPLE["herbalist"]["look"] | dict(skin="F4CFB2", blush="E88C74", rosy=.36, freckles=.6, lips="CC7466", lip=.45, line="8E4E40", smile=.1, crease=.0046,
                                                iris=("8A4A1E", "E0A050", 1.02), gaze=.04, lash=dict(color="2A1E22", wide=.0033, low=.0006, wing=.0040),
                                                brow=BROW("2E3640", .0160, .0225, .0025, .0200),
                                                hair=dict(dark="222A34", mid="414E5E", light="8496A8"), bare=dict(neck=(.050, .042, .053, .030), arm=.38)))),
}


def build(name, out):
    dress, gesture, person = DANAC[name]
    person["look"] = {k: v for k, v in person["look"].items() if v is not None}

    def dressed(f, look):
        speaking_mouth(f, look)
        dress(f, look)

    def finish(_, rig):
        def clip(p):
            pose = idle(p * .75, person, {})
            for bone, turn_ in gesture(p).items():
                pose[bone] = tuple(np.add(pose.get(bone, (0, 0, 0)), turn_))
            return pose
        record(rig, "Gesture", 72, clip, 1 if name == "klaus" else 3)
    make(name, person, dressed, out=out / f"{name}.glb", clips=("Idle", "Talk"), finish=finish)


if __name__ == "__main__":
    words = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = OUT
    if "--out" in words:
        k = words.index("--out")
        out = Path(words[k + 1])
        del words[k:k + 2]
    out.mkdir(parents=True, exist_ok=True)
    for name in [w for w in words if w != "--draft"] or DANAC:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build(name, out)
