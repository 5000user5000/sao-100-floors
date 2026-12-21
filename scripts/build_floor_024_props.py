"""Run with blender -b --factory-startup --python-exit-code 1 -P scripts/build_floor_024_props.py

Shapes follow openly licensed photographs listed in floors/floor-024/model-references.md.
"""
import math
from pathlib import Path
import sys

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from floor_024_kit import (Model, cloth, export, leather, metal, noise, plain, rgb, rings, rope,  # noqa: E402
                           spline, stripes, tint, tube, turn, wood)

if not bpy.app.background:
    raise RuntimeError("Use a separate background Blender process")

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
m = Model("Harbor props", halve_color=True)
spots = {}


def node(name):
    """Keep objects apart while baking so they do not shade each other."""
    i = len(spots)
    spots[name] = np.array([(i % 4) * 9.0, (i // 4) * 9.0, 0])
    m.at = spots[name]
    return name


def lathe(profile, cols, paint, px, name, center=(0, 0), rows=None):
    """(z, radius) pairs, kept as authored unless `rows` asks for smoothing."""
    p = np.asarray(profile, float)
    if rows:
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        p = spline(np.c_[d, p], rows)
    a = math.pi / 2 + 2 * math.pi * np.arange(cols) / cols
    grid = np.stack([center[0] + np.outer(p[:, 1], np.cos(a)), center[1] + np.outer(p[:, 1], np.sin(a)),
                     np.repeat(p[:, :1], cols, 1)], 2)
    m.surface(grid, paint, px, name)


def cord(points, radius, rows, px, name, cols=8, paint=None):
    p = np.asarray(points, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    m.surface(tube(np.c_[t, p, np.full((len(p), 2), radius)], rows, cols), paint or rope(), px, name)


def coil(center, radius, turns, pitch, thickness, name, px, tilt=0.0):
    a = np.linspace(0, turns * 2 * math.pi, int(turns * 24))
    p = np.stack([center[0] + radius * np.cos(a), center[1] + radius * np.sin(a),
                  center[2] + pitch * a / (2 * math.pi) + tilt * np.cos(a)], 1)
    cord(p, thickness, len(p), px, name)


oak, oak_dark = "8E6238", "4A2E1A"

# ---------- Judge's table: MET 97132 and NGA 17970, scalloped trestles, keyed stretcher, one drawer ----------
n = node("Table")
w, d = .78, .42
top = [(-w + .1, -d), (w - .1, -d), (w, -d + .1), (w, d - .1), (w - .1, d), (-w + .1, d), (-w, d - .1), (-w, -d + .1)]
m.plate(top, .046, (0, 0, .745), turn(wood("A57A49", oak_dark, 5)), (560, 300), n, "z")
half = [(.31, .055), (.30, .075), (.215, .10), (.155, .13), (.15, .20), (.175, .235), (.145, .275), (.165, .315),
        (.13, .36), (.095, .39), (.10, .50), (.155, .53), (.165, .60), (.13, .625), (.15, .66), (.15, .725)]
side = half + [(-y, z) for y, z in reversed(half)]
for x in (-.5, .5):
    m.plate(side, .045, (x, 0, 0), wood(oak, oak_dark), (190, 220), n)
    foot = [(-.36, 0), (.36, 0), (.36, .02), (.335, .045), (.30, .05), (.27, .075), (-.27, .075), (-.30, .05), (-.335, .045), (-.36, .02)]
    m.plate(foot, .075, (x, 0, 0), wood(oak, oak_dark), (220, 60), n)
    m.box((.06, .62, .05), (x, 0, .70), wood(oak, oak_dark), (48, 180), n, .01)
    m.box((.022, .05, .17), (x + math.copysign(.05, x), 0, .45), wood("6B4526", "3A2312"), (32, 80), n, .006)
m.box((1.28, .03, .085), (0, 0, .45), wood(oak, oak_dark), (64, 320), n, .012)
m.box((.82, .44, .115), (0, -.06, .655), wood("94683D", oak_dark), (200, 300), n, .008)
m.box((.74, .012, .088), (0, -.284, .655), wood("A0723F", oak_dark), (80, 260), n, .005)
brass = metal("C9A24B", "5C4A22", .2)
cord([(-.05, -.292, .665), (-.045, -.312, .64), (0, -.318, .63), (.045, -.312, .64), (.05, -.292, .665)],
     .005, 16, (24, 60), n, 6, brass)
for x in (-.05, .05):
    m.surface(tube([(0, x, -.289, .665, .013, .013), (1, x, -.298, .665, .008, .008)], 3, 10), brass, (24, 16), n)


# ---------- Route map with the three rings centred on the old sluice ----------
def chart(h, w):
    n1, n2 = noise(h, w, 5, 4, 5), noise(h, w, 40, 30, 2)
    v, u = np.mgrid[:h, :w] / np.array([h, w])[:, None, None]
    edge = np.minimum(np.minimum(u, 1 - u) * w / h, np.minimum(v, 1 - v))
    out = tint(rgb("E3CC98"), .84 + .22 * n1 + .06 * n2)
    out *= (.62 + .38 * np.clip(edge / .09 + (n1 - .5), 0, 1))[:, :, None]

    def ink(mask, code, strength=.85):
        k = np.clip(mask, 0, 1)[:, :, None] * strength
        out[:] = out * (1 - k) + rgb(code) * k

    def line(dist, width=1.5):
        return width - np.abs(dist) * h

    x, y = (u - .5) * w / h, v - .5
    wobble = (n1 - .5) * .03
    for r in (.12, .21, .30):
        ink(line(np.hypot(x, y - .22) - r + wobble), "2E6E86")
    ink(line(np.hypot(x, y - .22) - .022, 3), "8C2F1E")
    ink((np.abs(x) < .014) * (np.abs(y - .22) < .014) * 1.0, "8C2F1E")
    for cx, r in ((-.48, .035), (0, .055), (.48, .045)):
        ink(line(np.hypot(x - cx, y + .24) - r + wobble, 2.2), "3A2A1C")
    dash = (np.sin(x * 190) > -.2) * (np.abs(x) < .44) * (np.abs(x) > .055)
    ink(line(y + .24 + wobble, 1.8) * dash, "3A2A1C")
    path = x - .48 + (y + .2) * .95 + .03 * np.sin(y * 25)
    ink(line(path, 2) * (y > -.19) * (y < .2) * (np.sin(y * 170) > -.2), "8C2F1E")
    for cx in np.linspace(-.6, .6, 15):
        for cy in (.40, .44):
            ink(line(y - cy - .008 * np.sin((x - cx) * 60), 1.2) * (np.abs(x - cx) < .028), "2E6E86", .5)
    a = np.arctan2(y - .33, x + .56)
    rose = np.hypot(x + .56, y - .33)
    ink((rose < .02 + .055 * np.abs(np.cos(2 * a)) ** 6) * 1.0, "3A2A1C")
    ink(line(edge - .035, 1.5), "3A2A1C", .6)
    return out, n2 * .8, .93, 0


n = node("Map")
u, v = np.meshgrid(np.linspace(-1, 1, 25), np.linspace(-1, 1, 17))
z = .004 + .010 * np.abs(u) ** 6 + .012 * np.abs(v) ** 8 * (1 + u) / 2 + .0025 * np.sin(u * 4 + v * 2)
m.surface(np.stack([u * .33, v * .23, z], 2), chart, (512, 358), n, closed=False, thick=.0015)
for x, y in ((-.28, -.18), (.27, .19)):
    lathe([(.008, .001), (.008, .02), (.018, .021), (.022, .012), (.034, .007), (.038, .001)], 14, brass, (48, 24), n, (x, y))


# ---------- Open ledger ----------
def page(mirror):
    def paint(h, w):
        n1 = noise(h, w, 4, 4)
        out = tint(rgb("EFE0BC"), .9 + .14 * n1)
        y, x = np.mgrid[:h, :w]
        fx = 1 - x / w if mirror else x / w
        rows = (y % 13 < 1) & (y > h * .07) & (y < h * .93)
        out[rows] *= [.78, .83, .9]
        for c in (.2, .45, .72):
            out[np.abs(fx - c) < .003] *= [.9, .62, .58]
        word = (noise(h, w, w / 5, h / 13, 1) > .42) & (y % 13 > 3) & (y % 13 < 9) & (np.sin(x * 1.7 + y // 13 * 5) > -.35)
        filled = (y > h * (.12 if mirror else .42)) & (y < h * .9) & (fx > .06) & (fx < .92)
        blank = (np.abs(fx - .2) > .02) & (np.abs(fx - .45) > .02) & (np.abs(fx - .72) > .02)
        out[word & filled & blank] *= .34
        if not mirror:
            missed = np.abs(y - h * .66) < 7
            out[missed & (np.abs(y - h * .66) < 1.5) & (fx > .05) & (fx < .95)] = rgb("A8321F")
        out *= (.75 + .25 * np.clip(fx / .12, 0, 1))[:, :, None]
        return out, n1 * .4, .94, 0
    return paint


n = node("Ledger")
t = np.linspace(0, 1, 15)
for s in (-1, 1):
    arch = .012 + .030 * np.sin(np.clip(t * 1.25, 0, 1) * math.pi) ** .8 * (1 - .45 * t) + .012 * (1 - t)
    xs = s * (.004 + .205 * t)
    if s < 0:
        xs, arch = xs[::-1], arch[::-1]
    grid = np.stack([np.stack([xs, np.full(15, y), arch], 1) for y in np.linspace(-.145, .145, 7)])
    under = grid.copy()
    under[:, :, 2] = .009
    m.surface(grid, page(s < 0), (210, 290), n, closed=False, facing=(0, 0, 1))
    ring = np.zeros((2, 2 * 15 + 2 * 5, 3))
    loop = [(0, j) for j in range(15)] + [(i, 14) for i in range(1, 6)] + [(6, j) for j in range(14, -1, -1)] + [(i, 0) for i in range(5, 0, -1)]
    for c, (i, j) in enumerate(loop):
        ring[0, c], ring[1, c] = under[i, j], grid[i, j]

    def leaves(h, w):
        y = np.arange(h)[:, None] * np.ones((1, w))
        return np.ones((h, w, 1)) * rgb("D9C79C") * (.72 + .28 * (y % 3 > 0))[:, :, None], (y % 3 > 0) * .6, .95, 0
    m.surface(ring, leaves, (300, 24), n, caps=(True, False))
    m.parts[-1]["flat"] = True
m.box((.445, .315, .009), (0, 0, .0045), leather("5B2F1C"), (180, 260), n, .003)
for x, y in ((-.215, -.15), (.215, -.15), (-.215, .15), (.215, .15)):
    m.box((.03, .03, .012), (x * .975, y * .97, .006), brass, (24, 24), n, .003)
ribbon = np.array([[(x, y, z) for x in (-.006, .006)] for y, z in
                   ((.10, .030), (0, .030), (-.10, .030), (-.15, .022), (-.19, .003), (-.215, .003))])
m.surface(ribbon, cloth("A8321F"), (16, 90), n, closed=False, thick=.001)

# ---------- Inkwell and quill ----------
n = node("Inkwell")
lathe([(0, .001), (0, .032), (.008, .034), (.03, .030), (.045, .016), (.055, .015), (.058, .019), (.062, .018), (.058, .011), (.04, .010)],
      18, plain("22343C", .2), (96, 64), n)
quill = [(0, .004, 0, .035, .002, .002), (.4, -.03, .012, .13, .002, .002), (1, -.095, .03, .27, .001, .001)]
m.surface(tube(quill, 12, 6), plain("E8DFC8", .6), (12, 64), n)
blade = np.zeros((14, 5, 3))
for i, s in enumerate(np.linspace(0, 1, 14)):
    c = np.array([-.03 - .07 * s, .012 + .02 * s, .12 + .165 * s])
    width = .017 * math.sin(math.pi * min(1, .12 + s * .9)) ** .6
    for j, q in enumerate((-1, -.5, 0, .5, 1)):
        blade[i, j] = c + np.array([.4, .85, .12]) * width * q + np.array([0, 0, -.006 * abs(q)])
m.surface(blade, stripes("F3ECDB", "D8CDB4", 2, 24), (40, 140), n, closed=False, thick=.0008)

# ---------- Closing bell: bronze bell in an oak frame, the mallet lashed for wind ----------
n = node("Bell")
for x in (-.62, .62):
    m.box((.12, .12, 2.02), (x, 0, 1.05), wood(oak, oak_dark), (80, 420), n, .014)
    m.box((.14, .86, .12), (x, 0, .06), wood(oak, oak_dark), (80, 240), n, .016)
    for s in (-1, 1):
        a = math.radians(-33) * s
        m.box((.07, .07, .56), (x, s * .2, .33), wood(oak, oak_dark), (48, 160), n, .01,
              [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]])
    lathe([(2.05, .085), (2.07, .09), (2.10, .05), (2.15, .058), (2.19, .03), (2.21, .001)], 14, metal("7E6A3B", "3F6B5C", .5), (80, 48), n, (x, 0))
beam = [(-.84, 1.80), (-.76, 1.77), (0, 1.745), (.76, 1.77), (.84, 1.80), (.84, 1.88), (.72, 1.905), (0, 1.885), (-.72, 1.905), (-.84, 1.88)]
m.plate(beam, .13, (0, 0, 0), wood("7A4F2C", oak_dark), (420, 60), n, "y")
bronze = metal("A67C3C", "3F7565", .42, .36)
lathe([(1.63, .001), (1.63, .05), (1.615, .11), (1.58, .155), (1.50, .175), (1.35, .19), (1.20, .205), (1.10, .235),
       (1.04, .275), (1.00, .292), (.985, .288), (.99, .262), (1.06, .225), (1.2, .188), (1.5, .155), (1.57, .05), (1.58, .001)],
      36, bronze, (420, 300), n, rows=44)
for z, r in ((1.52, .176), (1.30, .199), (1.12, .232)):
    a = np.linspace(0, 2 * math.pi, 37)
    cord(np.stack([np.cos(a) * r, np.sin(a) * r, np.full(37, z)], 1), .008, 37, (16, 200), n, 6, bronze)
cord([(-.05, 0, 1.60), (-.055, 0, 1.68), (0, 0, 1.715), (.055, 0, 1.68), (.05, 0, 1.60)], .02, 14, (40, 80), n, 8, bronze)
coil((0, 0, 1.66), .075, 3, .04, .012, n, (24, 260))
m.surface(tube([(0, .62, -.10, .70, .016, .016), (1, .62, -.085, 1.42, .019, .019)], 6, 10), wood("A57A49", oak_dark), (40, 260), n)
m.surface(tube([(0, .49, -.10, 1.43, .05, .05), (.12, .50, -.10, 1.43, .062, .062), (.5, .62, -.10, 1.43, .058, .058),
                (.88, .74, -.10, 1.43, .062, .062), (1, .75, -.10, 1.43, .05, .05)], 12, 16, (0, 0, 1)), wood("8A5A33", oak_dark), (110, 140), n)
for z in (.86, 1.22):
    a = np.linspace(0, 3 * 2 * math.pi, 64)
    sq = np.maximum(np.abs(np.cos(a)), np.abs(np.sin(a)))
    cord(np.stack([.62 + .078 * np.cos(a) / sq, -.022 + .10 * np.sin(a) / sq, z + a * .0042], 1), .0095, 64, (20, 330), n, 6)
cord([(.69, -.12, 1.25), (.72, -.16, 1.22), (.70, -.17, 1.10), (.715, -.165, 1.0)], .009, 14, (20, 90), n, 6)

# ---------- Buoy: coopered drum from the Burry Port mooring buoy, painted for the south shore ----------
n = node("Buoy")


def staves(h, w):
    count = 20
    rgb_, height, rough, met = wood("8A6B4A", "3D2A1B", count, .25)(h, w)
    y, x = np.mgrid[:h, :w]
    chip = noise(h, w, 24, 8, 4)
    v = y / h
    for lo, hi, code in ((.34, .62, "C63A22"), (.62, .80, "EFE6CF"), (.80, 1.0, "C63A22")):
        on = (v > lo) & (v < hi) & (chip > .36 - .1 * v)
        rgb_[on] = (.25 * rgb_ + .75 * rgb(code) * (.82 + .3 * chip[:, :, None]))[on]
    weed = np.clip((.36 - v) * 7 + (chip - .5) * 2, 0, 1)[:, :, None]
    return rgb_ * (1 - .75 * weed) + rgb("2F4A2C") * .75 * weed, height, rough, met


lathe([(-.42, .30), (-.40, .33), (-.2, .395), (.05, .42), (.3, .405), (.5, .36), (.52, .34)], 40, staves, (560, 260), n)
lathe([(.49, .33), (.495, .001)], 40, wood("8A6B4A", "3D2A1B", 6), (200, 60), n)
iron = metal("3B3A3A", "7A3E22", .55, .6)
for z, r in ((-.33, .358), (.0, .424), (.42, .386)):
    lathe([(z - .03, r - .012), (z - .03, r + .004), (z + .03, r + .002), (z + .03, r - .014)], 40, iron, (420, 24), n)
for i in range(4):
    a = i * math.pi / 2 + .4
    c, s = math.cos(a), math.sin(a)
    cord([(c * .40, s * .40, .22), (c * .455, s * .455, .20), (c * .465, s * .465, .13), (c * .42, s * .42, .10)], .014, 10, (24, 48), n, 6, iron)
a = np.linspace(0, 2 * math.pi, 49)
cord(np.stack([np.cos(a) * .462, np.sin(a) * .462, .12 + .035 * np.cos(4 * a - 1.6)], 1), .019, 49, (28, 560), n)
m.surface(tube([(0, 0, 0, .46, .035, .035), (1, 0, 0, 1.92, .024, .024)], 8, 12), wood("8A5A33", oak_dark), (48, 420), n)
for i in range(3):
    a = i * 2 * math.pi / 3 + .5
    cord([(math.cos(a) * .30, math.sin(a) * .30, .49), (0, 0, 1.32)], .009, 4, (16, 220), n, 6)
lathe([(1.90, .03), (1.93, .05), (1.98, .058), (2.03, .045), (2.06, .001)], 14, brass, (80, 40), n)

n = node("Pennant")
rows, cols = 9, 23
grid = np.zeros((rows, cols, 3))
for i, v in enumerate(np.linspace(-1, 1, rows)):
    for j, s in enumerate(np.linspace(0, 1, cols)):
        grid[i, j] = (.02 + s * 1.12, .05 * s * math.sin(s * 7 + v * .4), v * .17 * (1 - .78 * s) - .05 * s * s)
m.surface(grid, stripes("D9432A", "F2E7CC", 2.5), (260, 110), n, closed=False, thick=.004)

# ---------- Bollard ----------
n = node("Bollard")
lathe([(-.4, .17), (.62, .155), (.66, .165), (.72, .168), (.75, .15), (.765, .08), (.767, .001)], 18, wood("6E5136", "2E1E12", 5, .45), (300, 300), n)
lathe([(.56, .158), (.56, .166), (.61, .165), (.61, .156)], 18, iron, (200, 20), n)
coil((0, 0, .30), .182, 4, .045, .023, n, (32, 620), .012)
cord([(.18, 0, .31), (.23, -.10, .18), (.26, -.24, .04), (.20, -.34, .025), (.10, -.30, .025), (.14, -.20, .03)], .023, 24, (32, 200), n)


# ---------- Harbour stall ----------
n = node("Stall")
for x in (-2, 2):
    for y, top_z in ((-.9, 3.32), (1.5, 2.95)):
        m.box((.16, .16, top_z), (x, y, top_z / 2), wood("7A5232", "3A2416"), (64, 360), n, .018)
        m.box((.26, .26, .12), (x, y, .06), plain("7D7A72", .95, 0, .18, 2), (48, 48), n, .02)
    a = math.atan2(.37, 2.4)
    m.box((.12, 2.75, .12), (x, .3, 3.16), wood("7A5232", "3A2416"), (56, 300), n, .014,
          [[1, 0, 0], [0, math.cos(a), math.sin(a)], [0, -math.sin(a), math.cos(a)]])
for y, z in ((-.9, 3.36), (1.5, 2.98)):
    m.box((4.5, .12, .12), (0, y, z), wood("7A5232", "3A2416"), (56, 460), n, .014)
for s in (-1, 1):
    for y, z in ((-.9, 3.0), (1.5, 2.62)):
        a = math.radians(45) * s
        m.box((.07, .07, .6), (s * 1.8, y, z + .12), wood("7A5232", "3A2416"), (40, 120), n, .01,
              [[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])
for i in range(3):
    y = -.82 + (i + .5) * .74 / 3
    m.box((4.9, .242, .05), (0, y - .05, .985), wood("A57A49", oak_dark), (64, 520), n, .01)
for i in range(16):
    x = -2.28 + (i + .5) * 4.56 / 16
    m.box((.275, .03, .80), (x, -.80, .52), wood(["86603A", "7C5733", "8E6840"][i % 3], oak_dark, 1, .35), (48, 130), n, .008)
for z in (.2, .84):
    m.box((4.6, .04, .10), (0, -.832, z), wood("6B4526", "3A2312"), (40, 420), n, .008)
for x in (-2.26, 2.26):
    m.box((.10, .62, .94), (x, -.5, .48), wood("6B4526", "3A2312"), (90, 160), n, .012)

rows, cols = 17, 73
grid = np.zeros((rows, cols, 3))
for i, v in enumerate(np.linspace(0, 1, rows)):
    for j, u in enumerate(np.linspace(0, 1, cols)):
        sag = .07 * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 1.1)) + .018 * abs(math.sin(u * 9 * math.pi)) * v
        grid[i, j] = (-2.55 + 5.1 * u, 1.75 - 3.0 * v, 3.07 + .47 * v - sag)
m.surface(grid[::-1], stripes("B8432A", "F1DFB8", 8.5), (680, 360), n, closed=False, thick=.012)
rows, cols = 7, 145
grid = np.zeros((rows, cols, 3))
for i, v in enumerate(np.linspace(0, 1, rows)):
    for j, u in enumerate(np.linspace(0, 1, cols)):
        scallop = .14 + .13 * abs(math.sin(u * 17 * math.pi)) ** .6
        grid[i, j] = (-2.55 + 5.1 * u, -1.25 - .03 * v - .02 * v * math.sin(u * 60), 3.54 - .018 * abs(math.sin(u * 9 * math.pi)) - scallop * v)
m.surface(grid[::-1], stripes("B8432A", "F1DFB8", 8.5), (680, 48), n, closed=False, thick=.008)
for x, s in ((-1.45, 1), (-1.1, .86)):
    lathe([(1.01, .001), (1.01, .11 * s), (1.10, .145 * s), (1.22, .15 * s), (1.30, .12 * s), (1.315, .125 * s), (1.315, .11 * s), (1.25, .105 * s), (1.05, .09 * s)],
          18, wood("8A6B4A", "3D2A1B", 12), (200, 90), n, (x, -.55))
    for z, r in ((1.07, .136), (1.25, .146)):
        lathe([(z - .012, r * s - .006), (z - .012, r * s + .004), (z + .012, r * s + .005), (z + .012, r * s - .006)], 18, iron, (120, 12), n, (x, -.55))
coil((1.55, -.5, 1.03), .15, 3, .036, .02, n, (28, 420))

# ---------- Turning board: frame, axle, pulley and hand line ----------
n = node("BoardFrame")
for z in (-.385, .385):
    m.box((2.02, .07, .07), (0, 0, z), wood("6B4526", "3A2312"), (48, 420), n, .012)
for x in (-.975, .975):
    m.box((.07, .07, .70), (x, 0, 0), wood("6B4526", "3A2312"), (48, 180), n, .012)
m.box((1.9, .03, .72), (0, 0, 0), wood("5A3B22", "2E1C10", 1), (160, 420), n, .004)
for x in (-1.1, 1.1):
    m.surface(tube([(0, x - .1, 0, 0, .02, .02), (1, x + .1, 0, 0, .02, .02)], 3, 12, (0, 0, 1)), iron, (32, 48), n)

n = node("Pulley")
groove = [(-.032, .001), (-.032, .115), (-.022, .118), (-.008, .098), (.008, .098), (.022, .118), (.032, .115), (.032, .001)]
a = 2 * math.pi * np.arange(24) / 24
m.surface(np.stack([np.stack([np.full(24, x), np.cos(a) * r, np.sin(a) * r], 1) for x, r in groove]), wood("8A5A33", oak_dark), (200, 90), n)
for i in range(4):
    a = i * math.pi / 2
    m.surface(tube([(0, -.034, math.cos(a) * .06, math.sin(a) * .06, .011, .011), (1, .034, math.cos(a) * .06, math.sin(a) * .06, .011, .011)], 2, 8, (0, 0, 1)), iron, (16, 16), n)

n = node("HandLine")
cord([(0, 0, 0), (0, 0, -.35), (0, 0, -.7)], .011, 12, (20, 330), n)
m.surface(tube([(0, 0, 0, -.66, .012, .012), (.3, 0, 0, -.69, .026, .026), (.7, 0, 0, -.73, .026, .026), (1, 0, 0, -.76, .01, .01)], 10, 12), rope("B5925C"), (48, 60), n)

objects = m.build(spots)
for obj in objects.values():
    obj.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
out = root / "docs/demos/floor-024/props.glb"
export(out)
if "--" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[sys.argv.index("--") + 1]).resolve()))
triangles = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects.values()}
assert out.stat().st_size < 3_000_000
print("Props:", out.stat().st_size, "bytes", sum(triangles.values()), "triangles", triangles)
