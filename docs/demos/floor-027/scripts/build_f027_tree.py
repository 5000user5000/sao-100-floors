"""Floor 027 - snowy alpine conifer hero tree (InstancedMesh, 60-100 instances).

Rebuilds models/batch2/tree_foliage_v1.glb and tree_foliage_v1_low.glb:
  bark     subtly curved, tapering fissured trunk + 4 flaring roots grounded at Y=0
  foliage  5 irregular tiers of radiating, drooping, serrated needle bough lobes
           (varied lengths and rotation offsets per tier) + irregular spire tip
  snow     variable-thickness snow caps lying on the upper surface of every bough

Exactly 3 materials / 3 primitives (bark, foliage, snow), double sided like the
previous tree. Budgets: full <= 1200 tris, low <= 450 tris.

Usage:
  blender -b --factory-startup -P build_f027_tree.py -- --out /tmp/f27tree/raw [--tex-size 512]
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import f027_textures  # noqa: E402
import build_f027_models as base  # noqa: E402
from build_f027_models import B, mesh_from_placed, material, TAU  # noqa: E402

PARTS = base.PARTS


def materials():
    m = {
        "bark": material("bark", "bark"),
        "foliage": material("needles", "foliage"),
        "snow": material("snow", "snow"),
    }
    for mat in m.values():
        mat.use_backface_culling = False
    return m


def trunk_center(y):
    """Gentle S-curve of the trunk axis (placed x, z)."""
    return (0.05 * math.sin(y * 0.9) + 0.02 * y / 4.0, 0.035 * math.sin(y * 1.3 + 0.8))


def trunk_radius(y, top=4.55):
    t = max(0.0, min(1.0, y / top))
    return 0.19 * (1 - t) ** 0.85 + 0.025 * t + 0.05 * max(0.0, 1 - y / 0.35) ** 2


def build_trunk(mat, sides, rings, top=4.55):
    verts, faces = [], []
    for i in range(rings + 1):
        y = top * i / rings
        cx, cz = trunk_center(y)
        r = trunk_radius(y, top)
        for k in range(sides):
            a = k * TAU / sides
            # subtle bark ridges
            rr = r * (1.0 + 0.05 * math.sin(a * 3 + y * 2.0))
            verts.append((cx + math.cos(a) * rr, y, cz + math.sin(a) * rr))
    for i in range(rings):
        for k in range(sides):
            k2 = (k + 1) % sides
            faces.append([i * sides + k, i * sides + k2, (i + 1) * sides + k2, (i + 1) * sides + k])
    faces.append(list(range(sides))[::-1])
    faces.append([rings * sides + k for k in range(sides)])
    return mesh_from_placed("trunk", verts, faces, mat, 0.0, 0.6, True)


def build_root(mat, ang, length, sides, segs):
    """Flaring root: tube from inside the trunk base outward and down to the ground."""
    verts, faces = [], []
    dx, dz = math.cos(ang), math.sin(ang)
    px, pz = -dz, dx
    path = []
    for i in range(segs + 1):
        t = i / segs
        rad = 0.08 + length * t
        y = 0.34 * (1 - t) ** 1.4 + 0.045 * t
        r = 0.105 * (1 - t) ** 1.2 + 0.025 * t
        path.append((dx * rad, y, dz * rad, r))
    for i, (x, y, z, r) in enumerate(path):
        for k in range(sides):
            a = k * TAU / sides
            # flatten slightly
            ox = px * math.cos(a) * r * 1.15
            oz = pz * math.cos(a) * r * 1.15
            oy = math.sin(a) * r * 0.8
            verts.append((x + ox, max(y + oy, 0.0), z + oz))
    for i in range(segs):
        for k in range(sides):
            k2 = (k + 1) % sides
            faces.append([i * sides + k, i * sides + k2, (i + 1) * sides + k2, (i + 1) * sides + k])
    faces.append(list(range(sides))[::-1])
    faces.append([segs * sides + k for k in range(sides)])
    return mesh_from_placed("root", verts, faces, mat, 0.0, 0.5, True)


# tier: (attach height, lobe count, base length, droop, rotation offset, width)
TIERS = [
    (1.30, 8, 1.45, 0.58, 0.10, 0.80),
    (2.05, 7, 1.25, 0.50, 0.55, 0.72),
    (2.75, 7, 1.02, 0.40, 0.25, 0.62),
    (3.40, 6, 0.78, 0.30, 0.80, 0.52),
    (3.95, 5, 0.54, 0.20, 0.40, 0.40),
]


def lobe_specs(tier_index, low):
    y0, n, L, droop, off, W = TIERS[tier_index]
    rnd = random.Random(100 + tier_index)
    specs = []
    for k in range(n):
        a = off + k * TAU / n + rnd.uniform(-0.16, 0.16)
        length = L * rnd.uniform(0.82, 1.14)
        dr = droop * rnd.uniform(0.8, 1.2)
        w = W * rnd.uniform(0.85, 1.12)
        specs.append((a, length, dr, w, rnd.uniform(0, TAU)))
    return specs


def lobe_surface(tier_index, spec, stations, y0):
    """Return rows of (left, ridge, right) placed points along one drooping bough."""
    a, length, droop, w, phase = spec
    dx, dz = math.cos(a), math.sin(a)
    px, pz = -dz, dx
    cx, cz = trunk_center(y0)
    rows = []
    r_in = trunk_radius(y0) * 0.6
    for i in range(stations + 1):
        t = i / stations
        u = r_in + (length - r_in) * t
        # rise slightly near the trunk then droop toward the tip, tip curls a touch
        y = y0 + 0.10 * (1 - t) - droop * (t ** 1.7) + 0.05 * math.sin(t * math.pi) * 0.5
        # width profile: narrow at trunk, widest ~40%, taper to tip; serrated edges
        prof = math.sin(min(1.0, 0.18 + t * 0.82) * math.pi) ** 0.7
        hw = w * (0.35 + 0.65 * prof) * (1 - 0.55 * t ** 3)
        serr_l = 1.0 + 0.22 * math.sin(t * math.pi * (stations + 1) + phase)
        serr_r = 1.0 + 0.22 * math.sin(t * math.pi * (stations + 1) + phase + 2.1)
        ridge_h = 0.07 * (1 - t) + 0.015
        cxp, czp = cx + dx * u, cz + dz * u
        left = (cxp + px * hw * serr_l, y - 0.05 * (1 - 0.5 * t) - 0.02 * serr_l, czp + pz * hw * serr_l)
        ridge = (cxp, y + ridge_h, czp)
        right = (cxp - px * hw * serr_r, y - 0.05 * (1 - 0.5 * t) - 0.02 * serr_r, czp - pz * hw * serr_r)
        rows.append((left, ridge, right, (cxp, y, czp), hw))
    # tip point
    t = 1.08
    u = length * 1.06
    y = y0 + 0.10 * (1 - 1) - droop * (1 ** 1.7) - 0.03
    tip = (cx + dx * u, y, cz + dz * u)
    return rows, tip


def add_bough(name, rows, tip, mat, thickness=0.0):
    verts, faces = [], []
    for (l, r_, rr, c, hw) in rows:
        verts.extend([l, r_, rr])
    tip_i = len(verts)
    verts.append(tip)
    n = len(rows)
    for i in range(n - 1):
        a0 = i * 3
        b0 = (i + 1) * 3
        faces.append([a0, a0 + 1, b0 + 1, b0])
        faces.append([a0 + 1, a0 + 2, b0 + 2, b0 + 1])
    last = (n - 1) * 3
    faces.append([last, last + 1, tip_i])
    faces.append([last + 1, last + 2, tip_i])
    return mesh_from_placed(name, verts, faces, mat, 0.0, 0.7, False)


def add_bough_low(name, rows, tip, mat):
    """Low bough: stations kept for a wide middle, last row pulled to the drooping tip (no extra tip faces)."""
    verts, faces = [], []
    rows = list(rows)
    l, r_, rr, c, hw = rows[-1]
    # shrink last row and shift it to the tip so the lobe still ends in a point
    def toward(p, f=0.15):
        return tuple(p[j] + (tip[j] - p[j]) * (1 - f) for j in range(3))
    rows[-1] = (toward(l), toward(r_, 0.05), toward(rr), tip, hw)
    for (l, r_, rr, c, hw) in rows:
        verts.extend([l, r_, rr])
    n = len(rows)
    for i in range(n - 1):
        a0 = i * 3
        b0 = (i + 1) * 3
        faces.append([a0, a0 + 1, b0 + 1, b0])
        faces.append([a0 + 1, a0 + 2, b0 + 2, b0 + 1])
    return mesh_from_placed(name, verts, faces, mat, 0.0, 0.7, False)


def add_snow(name, rows, tip, mat, tier_index, spec, simple=False):
    """Snow cap on the upper bough surface: inset from the edges, thicker on the ridge,
    edges tucked slightly below the needle surface so it is embedded, never floating."""
    a, length, droop, w, phase = spec
    verts, faces = [], []
    n = len(rows)

    def mix(p, q, f):
        return tuple(p[j] + (q[j] - p[j]) * f for j in range(3))
    idx = []
    for i in range(n):
        l, r_, rr, c, hw = rows[i]
        t = i / (n - 1)
        thick = 0.03 + 0.045 * math.sin(min(1.0, 0.15 + t * 0.85) * math.pi) + 0.012 * math.sin(phase + i * 1.7)
        inset = 0.66
        li = mix(r_, l, inset)
        ri = mix(r_, rr, inset)
        li = (li[0], li[1] - 0.004, li[2])
        ri = (ri[0], ri[1] - 0.004, ri[2])
        rg = (r_[0], r_[1] + thick, r_[2])
        idx.append(len(verts))
        verts.extend([li, rg, ri])
    lastrow = rows[-1]
    end = mix(lastrow[3], tip, 0.45)
    tip_i = len(verts)
    verts.append((end[0], end[1] + 0.012, end[2]))
    for j in range(len(idx) - 1):
        a0, b0 = idx[j], idx[j + 1]
        faces.append([a0, a0 + 1, b0 + 1, b0])
        faces.append([a0 + 1, a0 + 2, b0 + 2, b0 + 1])
    last = idx[-1]
    faces.append([last, last + 1, tip_i])
    faces.append([last + 1, last + 2, tip_i])
    return mesh_from_placed(name, verts, faces, mat, 0.0, 0.6, True)


def add_snow_low(name, rows, tip, mat, spec):
    """Low-poly snow cap: two triangles draped over the bough ridge, edges tucked into the needles."""
    a, length, droop, w, phase = spec
    n = len(rows)
    mid = rows[n // 2]
    def mix(p, q, f):
        return tuple(p[j] + (q[j] - p[j]) * f for j in range(3))
    l, r_, rr, c, hw = mid
    li = mix(r_, l, 0.62)
    ri = mix(r_, rr, 0.62)
    li = (li[0], li[1] - 0.004, li[2])
    ri = (ri[0], ri[1] - 0.004, ri[2])
    inner = rows[0][1]
    inner = (inner[0], inner[1] + 0.035, inner[2])
    thick = 0.055 + 0.012 * math.sin(phase)
    ridge = (r_[0], r_[1] + thick, r_[2])
    end = mix(rows[-1][3], tip, 0.35)
    end = (end[0], end[1] + 0.012, end[2])
    verts = [li, ridge, ri, end]
    faces = [
        [0, 3, 1],
        [1, 3, 2],
    ]
    return mesh_from_placed(name, verts, faces, mat, 0.0, 0.6, True)


def spire(mat_f, mat_s, low, top=4.55):
    """Irregular tapered spire: a few short upright needle sprays around the tip."""
    y0 = 4.25
    n = 4 if not low else 3
    for k in range(n):
        a = 0.4 + k * TAU / n
        spec = (a, 0.30 + 0.05 * (k % 2), 0.10, 0.13, k * 1.3)
        rows, tip = lobe_surface(0, spec, 2 if not low else 1, y0)
        # tilt sprays upward: rebuild rows rising
        rows2 = []
        for i, (l, r_, rr, c, hw) in enumerate(rows):
            t = i / (len(rows) - 1)
            lift = 0.28 * t
            rows2.append((tuple(p + d for p, d in zip(l, (0, lift, 0))), tuple(p + d for p, d in zip(r_, (0, lift, 0))),
                          tuple(p + d for p, d in zip(rr, (0, lift, 0))), c, hw))
        tip2 = (tip[0], tip[1] + 0.34, tip[2])
        add_bough("spire", rows2, tip2, mat_f)
    # central leader
    cx, cz = trunk_center(top)
    h = 0.42
    sides = 5 if not low else 4
    verts = []
    for k in range(sides):
        aa = k * TAU / sides
        verts.append((cx + math.cos(aa) * 0.07, top - 0.05, cz + math.sin(aa) * 0.07))
    verts.append((cx + 0.02, top + h, cz - 0.01))
    faces = [[k, (k + 1) % sides, sides] for k in range(sides)]
    faces.append(list(range(sides))[::-1])
    mesh_from_placed("leader", verts, faces, mat_f, 0.0, 0.5, False)
    # snow on leader
    verts = []
    for k in range(sides):
        aa = k * TAU / sides
        verts.append((cx + math.cos(aa) * 0.075, top + h * 0.35, cz + math.sin(aa) * 0.075))
    verts.append((cx + 0.02, top + h + 0.03, cz - 0.01))
    mesh_from_placed("leadersnow", verts, faces, mat_s, 0.0, 0.5, False)


def build(low, outdir):
    base.reset_scene()
    PARTS.clear()
    m = materials()
    if not low:
        build_trunk(m["bark"], 8, 6)
        for k in range(4):
            build_root(m["bark"], 0.5 + k * TAU / 4 + 0.2 * (k % 2), 0.42 + 0.05 * (k % 3), 5, 2)
        st_b, st_s = 4, 2
    else:
        build_trunk(m["bark"], 5, 3)
        for k in range(4):
            build_root(m["bark"], 0.5 + k * TAU / 4 + 0.2 * (k % 2), 0.42 + 0.05 * (k % 3), 3, 1)
        st_b, st_s = 2, 1
    for ti, tier in enumerate(TIERS):
        y0 = tier[0]
        for spec in lobe_specs(ti, low):
            rows, tip = lobe_surface(ti, spec, st_b, y0)
            if low:
                add_bough_low("bough", rows, tip, m["foliage"])
            else:
                add_bough("bough", rows, tip, m["foliage"])
            srows, stip = lobe_surface(ti, spec, st_s, y0)
            if low:
                add_snow_low("boughsnow", rows, tip, m["snow"], spec)
            else:
                add_snow("boughsnow", srows, stip, m["snow"], ti, spec)
    spire(m["foliage"], m["snow"], low)
    base.uv_all()
    objs = base.join_by_material()
    base.ground_and_measure(objs)
    # centre X/Z
    xs, ys = [], []
    for o in objs:
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            xs.append(w.x)
            ys.append(w.y)
    dx = (min(xs) + max(xs)) / 2
    dy = (min(ys) + max(ys)) / 2
    for o in objs:
        o.location.x -= dx
        o.location.y -= dy
    bpy.context.view_layer.update()
    for o in objs:
        o.data.materials[0].use_backface_culling = False
    os.makedirs(outdir, exist_ok=True)
    path = os.path.join(outdir, "tree_foliage_v1" + ("_low" if low else "") + ".glb")
    base.export(path)
    print("BUILT", "low" if low else "full", path, "tris", base.count_tris(objs), "meshes", len(objs),
          [o.data.materials[0].name for o in objs])
    return path


def pine_needles(size, seed=19):
    """Deep pine-green needle mat: layered green needles, no white snow dust."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    rng = random.Random(seed)
    img = Image.new("RGB", (size, size), (28, 62, 38))
    hgt = Image.new("L", (size, size), 90)
    d = ImageDraw.Draw(img)
    dh = ImageDraw.Draw(hgt)
    for i in range(int(size * 7.5)):
        x = rng.uniform(0, size)
        y = rng.uniform(0, size)
        a = rng.uniform(0, TAU)
        L = rng.uniform(size * 0.03, size * 0.09)
        w = max(1, int(size * 0.007))
        g = rng.randint(0, 55)
        # deep pine greens with lighter needle tips
        col = (22 + g // 4, 58 + g, 34 + g // 3)
        if rng.random() < 0.18:
            col = (48 + g // 3, 92 + g // 2, 46 + g // 3)
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                x2 = x + math.cos(a) * L + ox
                y2 = y + math.sin(a) * L + oy
                d.line([(x + ox, y + oy), (x2, y2)], fill=col, width=w)
                dh.line([(x + ox, y + oy), (x2, y2)], fill=170, width=w)
    img = img.filter(ImageFilter.SMOOTH)
    H = [[hgt.getpixel((x, y)) / 255 for x in range(size)] for y in range(size)]
    col = [[img.getpixel((x, y)) for x in range(size)] for y in range(size)]
    rough = [[int((0.72 + 0.16 * (1 - H[yy][xx])) * 255) for xx in range(size)] for yy in range(size)]
    ao = [[int(f027_textures.clamp(0.62 + H[y][x] * 0.35) * 255) for x in range(size)] for y in range(size)]
    return f027_textures._pack(size, H, col, rough, ao, None, 1.8)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = "/tmp/f27tree/raw"
    size = 512
    if "--out" in argv:
        out = argv[argv.index("--out") + 1]
    if "--tex-size" in argv:
        size = int(argv[argv.index("--tex-size") + 1])
    lib = f027_textures.build_library(size)
    lib["needles"] = pine_needles(size)
    base.TEX_PATHS.update(f027_textures.save_library(lib, os.path.join(out, "_textures")))
    build(False, out)
    build(True, out)


if __name__ == "__main__":
    main()
