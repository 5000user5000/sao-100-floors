"""Build isle.glb for the duel island after the accepted sheet: the grassy rock bank in curved pieces, mossy boulders,
flowering bushes, a fallen branch and the meadow plants.

blender -b --factory-startup --python-exit-code 1 -P scripts/build_floor_024_isle.py [-- DIR]
The plant pictures take minutes. They are kept in DIR when it is given and used again; empty it after a change to their paint.
Bank pieces stand with the middle of their face on the origin, the back towards +Y, and are bent round a point BEND metres
in front of them: the middle of the island seen from the bank (isle-props.js)."""
import json
import math
import struct
import sys
import tempfile
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector, noise as mnoise

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "scripts"))
import floor_024_isle_paint as paint  # noqa: E402
from floor_024_reed_paint import place  # noqa: E402
from floor_024_reed_props import active, attribute, finish, join, modify, points, unwrap  # noqa: E402
import build_floor_024_bushes as shrubs  # noqa: E402

tau = math.tau
BEND = 18.75
JOINT = 1.2  # turf height where two bank pieces meet
keep = Path(sys.argv[sys.argv.index("--") + 1]) if "--" in sys.argv else None
work = keep or Path(tempfile.mkdtemp())


def once(name, make):
    path = work / (name + ".npz")
    if keep and path.exists():
        return [v for _, v in sorted(np.load(path).items())]
    made = make()
    if keep:
        np.savez_compressed(path, *(np.asarray(a, np.float32) for a in made))
    return made


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-9)


def fbm(p, scale, octaves=3, seed=0.0):
    return mnoise.fractal(Vector(p) * scale + Vector((seed, seed * 1.7, -seed)), 1.0, 2.0, octaves)


def bend(p):
    """Straight piece to curved piece: x runs along the face, y goes back."""
    p = np.asarray(p, float)
    t, r = p[..., 0] / BEND, BEND + p[..., 1]
    return np.stack([r * np.sin(t), r * np.cos(t) - BEND, p[..., 2]], -1)


def bent(obj):
    p = points(obj)
    obj.data.vertices.foreach_set("co", bend(p).astype(np.float32).ravel())
    obj.data.update()
    return obj


# ---------- cards ----------

class Cards:
    """Cut-out cards of one model, with their own normals and a shade that darkens their foot."""

    def __init__(self):
        self.p, self.n, self.uv, self.c, self.f = [], [], [], [], []

    def sheet(self, rows, normal, rect, shade):
        """`rows` from the foot of the picture to its top, each a left and a right point."""
        start, x, y, w, h = len(self.p), *rect
        for i, (a, b) in enumerate(rows):
            v = i / (len(rows) - 1)
            for u, q in ((0, a), (1, b)):
                self.p.append(np.asarray(q, float))
                self.n.append(unit(normal(q) if callable(normal) else normal))
                self.uv.append(((x + 1.5 + u * (w - 3)) / paint.SIZE, 1 - (y + 1.5 + (1 - v) * (h - 3)) / paint.SIZE))
                self.c.append(shade[0] + (shade[1] - shade[0]) * v)
        for i in range(len(rows) - 1):
            k = start + 2 * i
            self.f += [(k, k + 1, k + 3), (k, k + 3, k + 2)]

    def stand(self, rng, at, picture, size=1.0, turn=None, cards=3, shade=(.5, 1.0)):
        """Crossed upright cards: a clump seen from every side."""
        rect, (w, h) = picture
        turn = rng.uniform(0, tau) if turn is None else turn
        lean = rng.normal(0, .06, 2) * h * size
        at = np.asarray(at, float)
        for k in range(cards):
            a = turn + k * math.pi / cards
            d = np.array([math.cos(a), math.sin(a), 0]) * w / 2 * size
            rows = []
            for t in (0, .5, 1):
                mid = at + [lean[0] * t * t, lean[1] * t * t, t * h * size]
                rows.append((mid - d, mid + d))
            self.sheet(rows, lambda q, at=at: (q - at) * [.6, .6, 0] + [0, 0, 1.2], rect, shade)

    def mesh(self, name, material, warp=None):
        p, n = np.array(self.p), np.array(self.n)
        if warp:
            p, n = warp(p, n)
        m = bpy.data.meshes.new(name)
        m.from_pydata(p.tolist(), [], self.f)
        uv = m.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", np.array(self.uv, np.float32)[np.array(self.f).ravel()].ravel())
        tone = m.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        c = np.ones((len(p), 4), np.float32)
        c[:, :3] = np.array(self.c, np.float32)[:, None]
        tone.data.foreach_set("color", c.ravel())
        for poly in m.polygons:
            poly.use_smooth = True
        m.normals_split_custom_set_from_vertices((n / np.linalg.norm(n, axis=1)[:, None]).tolist())
        m.materials.append(material)
        obj = bpy.data.objects.new(name, m)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def bent_cards(p, n):
    t = p[:, 0] / BEND
    c, s = np.cos(t), np.sin(t)
    return bend(p), np.stack([n[:, 0] * c + n[:, 1] * s, -n[:, 0] * s + n[:, 1] * c, n[:, 2]], 1)


# ---------- stone ----------

def stone(box, seed, step):
    """Split stone filling `box` (x0, x1, y0, y1, z0, z1): rounded edges, flat facets on the front and top, a crack or two.
    The same seed gives the same stone at every `step`, so the coarse one can carry the relief of the fine one."""
    rng = np.random.default_rng(seed)
    lo, hi = np.array(box[0::2], float), np.array(box[1::2], float)
    size, mid = hi - lo, (hi + lo) / 2
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    for axis in range(3):
        cuts = max(1, round(size[axis] / step)) - 1
        edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[axis]) > 1.2]
        if cuts and edges:
            bmesh.ops.subdivide_edges(bm, edges=edges, cuts=cuts, use_grid_fill=True)
    planes = [(unit(rng.normal(0, 1, 3) * [.9, .5, .9] + [0, -1.1, .5]), rng.uniform(.80, .94)) for _ in range(int(rng.integers(3, 6)))]
    cracks = [(unit([1, rng.normal(0, .25), rng.normal(0, .35)]), lo + size * rng.uniform(.25, .75, 3)) for _ in range(int(rng.random() < .55))]
    if rng.random() < .35:
        cracks.append((unit([rng.normal(0, .3), rng.normal(0, .3), 1]), lo + size * rng.uniform(.3, .7, 3)))
    shift = rng.uniform(0, 90)
    for v in bm.verts:
        q = np.array(v.co)
        q /= np.sum(np.abs(q) ** 6) ** (1 / 6)
        for n, d in planes:
            over = q @ n - d
            if over > 0:
                q -= n * over * .85
        p = mid + q * size / 2
        out = unit(q * size)
        p += out * (.011 * fbm(p, 4.5, 3, shift) + .004 * fbm(p, 16, 2, shift))
        for n, c in cracks:
            gap = abs((p - c) @ n)
            if gap < .014:
                p -= out * .028 * (1 - gap / .014)
        v.co = p
    return bm


def merge(name, parts):
    """One object of (bmesh, turf) parts. Moss grows on the upper half, turf is painted where `turf` is set."""
    bm, turf = bmesh.new(), []
    for part, flag in parts:
        tmp = bpy.data.meshes.new("tmp")
        part.to_mesh(tmp)
        turf += list(flag) if np.ndim(flag) else [flag] * len(part.verts)
        part.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    obj = finish(bm, name)
    p = points(obj)
    attribute(obj, "care", np.stack([np.clip((p[:, 2] - .2) * .4, 0, .4), turf, np.zeros(len(p))], 1))
    return obj


def loft(sections):
    """A closed body through equal closed rings of points, as (verts, faces)."""
    verts = [v for ring in sections for v in ring]
    n, faces = len(sections[0]), []
    for i in range(len(sections) - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, a + n, b + n, b))
    faces += [tuple(range(n))[::-1], tuple(range((len(sections) - 1) * n, len(sections) * n))]
    return verts, faces


def body(sections):
    verts, faces = loft(sections)
    bm = bmesh.new()
    vs = [bm.verts.new(tuple(map(float, v))) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    return bm


class Bank:
    """One piece of the bank: two courses of split stone, earth behind, turf on top that runs down to the ground at the back."""

    def __init__(self, name, length, seed, end=False):
        self.name, self.length, self.end = name, length, end
        rng = np.random.default_rng(seed)
        self.rng = rng
        self.phase = rng.uniform(0, tau, 2)
        self.blocks = []
        x = -length / 2 - .06
        while x < length / 2 + .02:
            w = min(rng.uniform(.42, .86), length / 2 + .08 - x)
            if w < .2:
                break
            h, face, deep = self.height(x + w / 2) * rng.uniform(.94, 1.04), rng.normal(.0, .025), rng.uniform(.58, .86)
            gap = rng.uniform(.012, .03)
            if rng.random() < .27 or h < .55:
                self.blocks.append((x + gap, x + w - gap, face, face + deep, -.1, h))
            else:
                split = h * rng.uniform(.42, .58)
                self.blocks.append((x + gap, x + w - gap, face, face + deep, -.1, split - gap))
                if rng.random() < .4:
                    cut = x + w * rng.uniform(.4, .6)
                    for a, b in ((x, cut), (cut, x + w)):
                        self.blocks.append((a + gap, b - gap, face + rng.uniform(.01, .07), face + deep, split + gap, h * rng.uniform(.97, 1.03)))
                else:
                    self.blocks.append((x + gap + rng.normal(0, .02), x + w - gap, face + rng.uniform(.01, .06), face + deep, split + gap, h))
            x += w
        for _ in range(3 if not end else 4):  # loose stones at the foot
            a = rng.uniform(-length / 2, length / 2 - .3)
            s = rng.uniform(.14, .3)
            self.blocks.append((a, a + s * 1.3, -.18 - s * .5, -.18 + s * .5, -.06, s * .7))
        self.seeds = rng.integers(0, 10 ** 6, len(self.blocks))

    def height(self, x):
        t = x / self.length + .5
        h = 1.14 + .09 * math.sin(tau * t * 1.3 + self.phase[0]) + .05 * math.sin(tau * t * 3.1 + self.phase[1])
        return h * (1 - .8 * min(1, max(0, t)) ** 1.7) if self.end else h

    def joint(self, x):
        """1 at a joint with the next piece, 0 from 0.45 m inside; the tapered end of an end piece is no joint."""
        d = min(abs(x + self.length / 2), 9 if self.end else abs(x - self.length / 2))
        t = max(0.0, 1 - d / .45)
        return t * t * (3 - 2 * t)

    def top(self, x):
        """Height of the turf: over the highest stone near x."""
        near = [b[5] for b in self.blocks if b[2] < .3 and b[0] - .15 < x < b[1] + .15]
        return max(near + [self.height(x) * .9]) + .03

    def build(self, step, fine):
        parts = [(stone(b, s, step), 0) for b, s in zip(self.blocks, self.seeds)]
        n = round(self.length / (.07 if fine else .2)) + 1
        xs = np.linspace(-self.length / 2 - .04, self.length / 2 + .04, n)
        profile = [(-.05, -.11), (.02, .0), (.16, .05), (.5, .07), (.95, .05), (1.3, -.04), (1.62, -.45), (1.95, -.85), (2.2, -1.0)]
        rings = []
        for x in xs:
            top, lip = self.top(x), .06 + .07 * fbm((x, 0, 0), 1.7, 2, 5)
            # Neighbouring pieces meet on the same turf and earth: at a joint every piece has one height, lip and no noise.
            e = self.joint(x)
            top, lip = top + (JOINT - top) * e, lip + (.06 - lip) * e
            ring = []
            for y, dz in profile:
                y = y + lip if y < .2 else y
                z = top + dz if dz > -.3 else top * (1 + dz) - .04
                if fine:
                    z += .012 * fbm((x, y, 0), 9, 2, 3) * (1 - e)
                ring.append((x, y, z + .015 * fbm((x, y, 1), 2.2, 2, 8) * (1 - e)))
            # Earth behind the stones closes the body, so no gap between them shows the sky.
            rings.append(ring + [(x, 2.2, -.12), (x, .12, -.12), (x, .12, top - .16)])
        turf = [1] * len(profile) + [0] * 3
        return bent(merge(self.name + ("-fine" if fine else ""), parts + [(body(rings), turf * n)]))

    def plants(self, material):
        c, rng, L = Cards(), self.rng, self.length
        x = -L / 2 + .3
        while x < L / 2 - .2:  # grass hanging over the front edge
            top, lip = self.top(x), .06 + .07 * fbm((x, 0, 0), 1.7, 2, 5)
            (rect, (w, h)), size = paint.FRINGE, rng.uniform(.75, .95)
            rows = [((x - w / 2 * size, lip - .03 - .03 * t, top - .22 * size + t * h * size), (x + w / 2 * size, lip - .03 - .03 * t, top - .22 * size + t * h * size)) for t in (0, .5, 1)]
            c.sheet(rows, (0, -1, .7), rect, (.55, 1.0))
            x += rng.uniform(.45, .6)
        for _ in range(int(L * 2.2)):  # on the top
            x = rng.uniform(-L / 2 + .15, L / 2 - .15)
            y = rng.uniform(.2, 1.25)
            kind = int(rng.choice([0, 0, 1, 2, 3, 4, 4]))
            c.stand(rng, (x, y, self.top(x) + .03 - max(0, y - 1.1) * .6), paint.MEADOW[kind] if kind < 4 else paint.TUFT, rng.uniform(.8, 1.1))
        for _ in range(int(L * 1.6)):  # at the foot
            x = rng.uniform(-L / 2, L / 2)
            c.stand(rng, (x, rng.uniform(-.34, -.12), -.02), paint.TUFT if rng.random() < .6 else paint.MEADOW[int(rng.integers(4))], rng.uniform(.7, 1.0), shade=(.35, .9))
        for _ in range(2 if self.end else 3):
            c.stand(rng, (rng.uniform(-L / 2 + .3, L / 2 - .3), rng.uniform(-.38, -.22), -.02), paint.FERN, rng.uniform(.75, 1.05), shade=(.3, .95))
        return c.mesh(self.name + "-turf", material, bent_cards)


def boulder(name, size, seed, level):
    rng = np.random.default_rng(seed)
    planes = [(unit(rng.normal(0, 1, 3) + [0, 0, .3]), rng.uniform(.80, .92)) for _ in range(6)]
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1)
    for v in bm.verts:
        q = np.array(v.co)
        r = 1 + .13 * fbm(q, 1.2, 3, seed % 50) + .035 * fbm(q, 4, 3, seed % 70)
        q = q * r
        for n, d in planes:
            over = q @ n - d
            if over > 0:
                q -= n * over * .6
        p = q * np.array(size) / 2
        floor = -.18 * size[2]
        if p[2] < floor:
            p[2] = floor + (p[2] - floor) * .12
        v.co = p - [0, 0, floor + .06]
    obj = finish(bm, name)
    p = points(obj)
    attribute(obj, "care", np.stack([np.clip((p[:, 2] / size[2] - .25) * 2.2, 0, 1) * .8, np.zeros(len(p)), np.zeros(len(p))], 1))
    return obj


def skirt(name, size, material, seed):
    """Grass and flowers round the foot of a boulder."""
    c, rng = Cards(), np.random.default_rng(seed)
    for i in range(int(size[0] * 11)):
        a = i * 2.4 + rng.normal(0, .2)
        r = rng.uniform(.42, .56)
        at = (math.cos(a) * size[0] * r, math.sin(a) * size[1] * r, -.03)
        c.stand(rng, at, paint.TUFT if i % 3 == 0 else paint.MEADOW[int(rng.integers(4))], rng.uniform(.7, 1.0), shade=(.35, .95))
    return c.mesh(name + "-turf", material)


# ---------- wood and leaves ----------

LIMBS = [  # x, y, z, radius: a broken branch lying along +X, the break at -X
    [(-1.5, 0, .13, .13), (-.9, .05, .12, .12), (-.3, .02, .11, .10), (.3, -.05, .10, .085), (.9, -.1, .10, .07), (1.5, -.05, .12, .05), (2.0, .05, .17, .035), (2.4, .12, .24, .018)],
    [(-.25, .03, .12, .075), (.15, .32, .15, .055), (.55, .58, .21, .04), (.95, .74, .30, .02)],
    [(.45, -.06, .10, .06), (.85, -.38, .14, .045), (1.25, -.6, .22, .03), (1.55, -.7, .32, .014)],
    [(1.2, -.07, .11, .045), (1.5, .24, .2, .03), (1.8, .34, .33, .014)],
    [(.0, .0, .11, .05), (.1, -.2, .3, .03), (.15, -.25, .5, .012)],
]


def branch(material):
    rng = np.random.default_rng(12)
    skeleton, shells = [], []
    for limb in map(np.array, LIMBS):
        t = np.linspace(0, len(limb) - 1, (len(limb) - 1) * 5 + 1)
        i = np.minimum(t.astype(int), len(limb) - 2)
        f = (t - i)[:, None]
        q = limb[i] * (1 - f) + limb[i + 1] * f
        q[1:, :3] += rng.normal(0, .008, (len(q) - 1, 3))
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q[:, :3], axis=0), axis=1))]) + rng.uniform(0, 20)
        along = np.gradient(q[:, :3], axis=0)
        along /= np.linalg.norm(along, axis=1)[:, None]
        skeleton.append(np.concatenate([q, s[:, None], along], 1))
        rows = []
        for (x, y, z, r), d in zip(q, along):
            side = unit(np.cross(d, [0, 0, 1]))
            up = np.cross(side, d)
            rows.append([np.array([x, y, z]) + r * (math.cos(a) * side + math.sin(a) * up) for a in np.arange(12) * tau / 12])
        shells.append(finish(body(rows), "limb"))
    rough = join(shells, "branch-fine")
    modify(rough, "REMESH", mode="VOXEL", voxel_size=.012)
    modify(rough, "SMOOTH", factor=.5, iterations=3)
    nodes = np.concatenate(skeleton)
    p = points(rough)
    near = np.empty(len(p), int)
    for i in range(0, len(p), 4000):
        near[i:i + 4000] = (np.linalg.norm(p[i:i + 4000, None] - nodes[None, :, :3], axis=2) / (nodes[None, :, 3] + .05)).argmin(1)
    n = nodes[near]
    off = p - n[:, :3]
    along = (off * n[:, 5:]).sum(1)
    across = off - along[:, None] * n[:, 5:]
    angle = np.arctan2(across[:, 2], across[:, 1] + across[:, 0] * .3)
    grain = np.stack([n[:, 4] + along, np.cos(angle) * .12, np.sin(angle) * .12], 1)
    attribute(rough, "grain", grain)
    attribute(rough, "care", np.stack([np.clip(p[:, 2] * 4 - .3, 0, .9), np.clip(.5 - p[:, 2] * 2, 0, 1), np.zeros(len(p))], 1))
    light = rough.copy()
    light.data = rough.data.copy()
    bpy.context.scene.collection.objects.link(light)
    normal = np.empty(len(p) * 3, np.float32)
    rough.data.vertices.foreach_get("normal", normal)
    depth = np.array([abs(fbm((g[0] * .8, g[1] * 14, g[2] * 14), 1, 3, 3)) for g in grain])
    rough.data.vertices.foreach_set("co", (p + normal.reshape(-1, 3) * ((.5 - np.minimum(1, depth * 2.4)) * .012)[:, None]).astype(np.float32).ravel())
    rough.data.update()
    light.data.calc_loop_triangles()
    modify(light, "DECIMATE", ratio=1500 / len(light.data.loop_triangles))
    light.name = light.data.name = "Branch"
    for poly in (*light.data.polygons, *rough.data.polygons):
        poly.use_smooth = True
    unwrap(light, 66, .004)
    # Leaves at the ends of the twigs.
    c = Cards()
    for limb in LIMBS:
        for x, y, z, r in limb[-3:]:
            for _ in range(3):
                rect, (w, h) = paint.SPRAY[2 if rng.random() < .75 else 0]
                at, a = np.array([x, y, z]) + rng.normal(0, .12, 3) * [1, 1, .6], rng.uniform(0, tau)
                tilt = rng.uniform(.2, 1.1)
                d, e = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a) * math.cos(tilt), math.cos(a) * math.cos(tilt), math.sin(tilt)])
                size = rng.uniform(.55, .8)
                c.sheet([(at - d * w / 2 * size - e * h / 2 * size, at + d * w / 2 * size - e * h / 2 * size),
                         (at - d * w / 2 * size + e * h / 2 * size, at + d * w / 2 * size + e * h / 2 * size)], unit(np.cross(d, e)) + [0, 0, .8], rect, (.7, 1.0))
    return rough, light, c.mesh("Branch-leaves", material)


def bush(name, kind, size, material, seed):
    """Leafy sprays on the skin of a squat egg, a darker few inside."""
    c, rng = Cards(), np.random.default_rng(seed)
    centre = np.array([0, 0, size[2] * .52])
    for j in range(46):
        inner = j >= 38
        h = rng.uniform(-.35, 1)
        a = rng.uniform(0, tau)
        n = np.array([math.sqrt(1 - h * h) * math.cos(a), math.sqrt(1 - h * h) * math.sin(a), h])
        at = centre + n * np.array(size) / 2 * (rng.uniform(.45, .6) if inner else rng.uniform(.82, 1.0))
        at[2] = max(at[2], .1)
        rect, (w, hh) = paint.SPRAY[kind if rng.random() < .7 else 2]
        side = unit(np.cross(n, [rng.normal(0, .3), rng.normal(0, .3), 1]))
        up = unit(np.cross(side, n) * .7 + [0, 0, .5])
        s = rng.uniform(.6, .9) * (.8 if inner else 1)
        c.sheet([(at - side * w / 2 * s - up * hh / 2 * s, at + side * w / 2 * s - up * hh / 2 * s),
                 (at - side * w / 2 * s + up * hh / 2 * s, at + side * w / 2 * s + up * hh / 2 * s)],
                lambda q: q - centre * [1, 1, .6], rect, (.35, .55) if inner else (.6 + .3 * max(0, h), .85 + .15 * max(0, h)))
    for i in range(10):
        a = i * tau / 10 + rng.normal(0, .2)
        c.stand(rng, (math.cos(a) * size[0] * .45, math.sin(a) * size[1] * .45, -.02), paint.TUFT, rng.uniform(.7, .95), shade=(.3, .8))
    return c.mesh(name, material)


# ---------- texture space ----------

def unwrap_fitted(obj, rect, angle=45, margin=.006):
    """Islands of at most `angle` degrees each, packed for the shape of the atlas rectangle, so a metre of stone gets as many
    pixels across as down. The general unwrap scales u and v apart: in a 1024 x 640 rectangle the bank stones got 1.6 times
    more pixels along than up, and faces up to 60 degrees off their island lost half of theirs; their sides looked smeared."""
    active(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    layer = obj.data.uv_layers.active.data
    uv = np.empty(len(layer) * 2, np.float32)
    layer.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    _, _, w, h = rect
    uv[:, 0] *= (h - 4) / (w - 4)  # place() stretches u by the rectangle's width: squeeze it first
    layer.foreach_set("uv", uv.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=False, margin=margin, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    layer = obj.data.uv_layers.active.data  # edit mode leaves the old handle dangling
    layer.foreach_get("uv", uv.ravel())
    uv = (uv - uv.min(0)) / (uv.max(0) - uv.min(0)).max()  # one scale for both directions
    layer.foreach_set("uv", uv.ravel())


# ---------- materials and export ----------

def image(name, pixels):
    h, w, depth = pixels.shape
    img = bpy.data.images.new(name, w, h, alpha=depth == 4)
    full = np.ones((h, w, 4), np.float32)
    full[:, :, :depth] = np.clip(pixels, 0, 1)
    img.pixels.foreach_set(full[::-1].ravel())
    img.pack()
    return img


def material(name, color, relief=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree, shader = mat.node_tree, mat.node_tree.nodes["Principled BSDF"]
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = color
    tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = .85
    if relief:
        bump, pic = tree.nodes.new("ShaderNodeNormalMap"), tree.nodes.new("ShaderNodeTexImage")
        pic.image = relief
        relief.colorspace_settings.name = "Non-Color"
        tree.links.new(pic.outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    else:
        clip = tree.nodes.new("ShaderNodeMath")
        clip.operation = "GREATER_THAN"
        clip.inputs[1].default_value = .4
        tree.links.new(tex.outputs["Alpha"], clip.inputs[0])
        tree.links.new(clip.outputs[0], shader.inputs["Alpha"])
    return mat


BOULDERS = {"Boulder_A": ((1.7, 1.45, 1.15), 31), "Boulder_B": ((1.15, 1.0, .8), 45), "Boulder_C": ((.72, .62, .5), 57)}
BUSHES = {"Bush_A": (0, (1.7, 1.5, 1.35), 61), "Bush_B": (1, (1.4, 1.25, 1.1), 62)}


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    atlas, = once("plants", lambda: [paint.plants(work)])
    layer, = once("shrubs", lambda: [shrubs.tiles(work)])
    atlas = shrubs.paste(atlas, layer)
    leafy = material("Isle plants", image("isle_plants", atlas))
    models, rough = {}, {}
    banks = [Bank("Ledge_A", 3.0, 3), Bank("Ledge_B", 3.0, 7), Bank("Ledge_End", 2.5, 11, end=True)]
    for b in banks:
        models[b.name], rough[b.name] = b.build(.16, False), b.build(.03, True)
        b.plants(leafy)
    for name, (size, seed) in BOULDERS.items():
        models[name], rough[name] = boulder(name, size, seed, 4 if size[0] > 1 else 3), boulder(name + "-fine", size, seed, 6)
        skirt(name, size, leafy, seed)
    rough["Branch"], models["Branch"], _ = branch(leafy)
    for name, (kind, size, seed) in BUSHES.items():
        bush(name, kind, size, leafy, seed)
    shrubs.low(Cards, leafy)
    shrubs.high(Cards, leafy)
    for name, obj in models.items():
        if name != "Branch":
            unwrap_fitted(obj, paint.RECTS[name])
        place(obj, paint.RECTS[name])
    for k, letter in enumerate("ABCD"):
        c = Cards()
        c.stand(np.random.default_rng(k), (0, 0, -.02), paint.MEADOW[k], turn=0)
        c.mesh("Meadow_" + letter, leafy)
    for name, picture in (("Tuft", paint.TUFT), ("Fern", paint.FERN)):
        c = Cards()
        c.stand(np.random.default_rng(9), (0, 0, -.02), picture, turn=0, shade=(.35, .95))
        c.mesh(name, leafy)
    color, relief = once("bake", lambda: paint.solid_maps(paint.bake(models, rough, {name: 0 for name in models})))
    for obj in rough.values():
        bpy.data.objects.remove(obj)
    solid = material("Isle stone", image("isle_stone", color), image("isle_stone_relief", relief))
    for obj in models.values():
        obj.data.materials.clear()
        obj.data.materials.append(solid)
        for a in [a.name for a in obj.data.attributes if a.name in ("care", "grain")]:
            obj.data.attributes.remove(obj.data.attributes[a])


def report(path):
    data = path.read_bytes()
    doc = json.loads(data[20:20 + struct.unpack_from("<I", data, 12)[0]])
    total = 0
    for m in doc["meshes"]:
        primitive, = m["primitives"]
        count = doc["accessors"][primitive["indices"]]["count"] // 3
        total += count
        print(f"{m['name']:18} {count:6} triangles")
    for img in doc["images"]:
        print(f"{img['name']:18} {doc['bufferViews'][img['bufferView']]['byteLength'] / 1000:7.0f} KB")
    print(f"{path.name} {len(data) / 1e6:.2f} MB, {total} triangles in all models")
    assert len(data) <= 3_000_000 and len(doc["materials"]) == 2
    assert all(doc["bufferViews"][img["bufferView"]]["byteLength"] <= 500_000 for img in doc["images"])
    assert next(m for m in doc["materials"] if m["name"] == "Isle plants")["alphaMode"] == "MASK"


if __name__ == "__main__":
    build()
    target = root / "docs/demos/floor-024/isle.glb"
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", export_yup=True, export_animations=False, export_vertex_color="ACTIVE",
                              export_all_vertex_colors=False, export_image_format="WEBP", export_image_quality=72)
    report(target)
