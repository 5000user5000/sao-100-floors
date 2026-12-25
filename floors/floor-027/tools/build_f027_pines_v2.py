"""Floor 027 - three alpha-cutout PBR northern conifer variants.

  tree_foliage_v1        Tall Alpine Spruce      (narrow spire, layered drooping boughs)
  tree_pine_broad        Broad Snow-Laden Fir    (sturdy trunk, wide asymmetric boughs, full skirt)
  tree_pine_windswept    Windswept Mountain Pine (curved leaning trunk, one-sided bough clusters)

Each model has exactly 3 meshes / materials named bark, foliage, snow:
  bark     tapered trunk (+ roots / branch stubs), opaque pine_bark PBR
  foliage  crossed alpha-cutout pine bough cards (pine_bough_rgba)
  snow     snow-pillow cards lying just above the upward bough cards (pine_snow_rgba),
           hidden at runtime when snow is off
All models are authored in the placed Y-up frame and grounded at Y=0.

Usage:
  python3 f027_pine_textures.py /tmp/f27pines/tex
  blender -b --factory-startup -P build_f027_pines_v2.py -- --tex /tmp/f27pines/tex --out /tmp/f27pines/raw
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

TAU = math.tau


def P(x, y, z):
    """placed (x, y-up, z) -> Blender (x, -z, y)."""
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load_img(path, noncolor):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = "Non-Color" if noncolor else "sRGB"
    return im


def make_material(name, texdir, prefix, cutout):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = load_img(os.path.join(texdir, prefix + "_base.png"), False)
    nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if cutout:
        nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
        m.blend_method = "CLIP"
        m.alpha_threshold = 0.45
        if hasattr(m, "surface_render_method"):
            m.surface_render_method = "DITHERED"
    o = nt.nodes.new("ShaderNodeTexImage")
    o.image = load_img(os.path.join(texdir, prefix + "_orm.png"), True)
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(o.outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = load_img(os.path.join(texdir, prefix + "_normal.png"), True)
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    m.use_backface_culling = False
    bsdf.inputs["Metallic"].default_value = 0.0
    return m


class MB:
    def __init__(self):
        self.v = []
        self.f = []
        self.uv = []

    def quad(self, pts, uvs):
        i = len(self.v)
        self.v.extend(pts)
        self.f.append((i, i + 1, i + 2, i + 3))
        self.uv.append(uvs)

    def tri(self, pts, uvs):
        i = len(self.v)
        self.v.extend(pts)
        self.f.append((i, i + 1, i + 2))
        self.uv.append(uvs)

    def to_object(self, name, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.v], [], [list(f) for f in self.f])
        me.update()
        uvl = me.uv_layers.new(name="UVMap")
        for poly, uvs in zip(me.polygons, self.uv):
            for li, uv in zip(poly.loop_indices, uvs):
                uvl.data[li].uv = uv
        me.materials.append(mat)
        for p in me.polygons:
            p.use_smooth = True
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def tris(self):
        return sum(len(f) - 2 for f in self.f)


def tube(mb, pts, radii, sides, cap_top=True, uv_scale=1.0):
    """pts: placed-space centres."""
    rings = []
    n = len(pts)
    length = 0.0
    for i in range(n):
        c = Vector(pts[i])
        if i < n - 1:
            t = Vector(pts[i + 1]) - c
        else:
            t = c - Vector(pts[i - 1])
        t.normalize()
        ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        a = t.cross(ref).normalized()
        b = t.cross(a).normalized()
        ring = []
        for k in range(sides):
            ang = k * TAU / sides
            ring.append(c + (a * math.cos(ang) + b * math.sin(ang)) * radii[i])
        rings.append(ring)
    vlen = []
    acc = 0.0
    for i in range(n):
        if i:
            acc += (Vector(pts[i]) - Vector(pts[i - 1])).length
        vlen.append(acc)
    total = max(acc, 1e-6)
    for i in range(n - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            u0 = k / sides * uv_scale
            u1 = (k + 1) / sides * uv_scale
            mb.quad([P(*rings[i][k]), P(*rings[i][k2]), P(*rings[i + 1][k2]), P(*rings[i + 1][k])],
                    [(u0, vlen[i] / 1.5), (u1, vlen[i] / 1.5), (u1, vlen[i + 1] / 1.5), (u0, vlen[i + 1] / 1.5)])
    # bottom cap
    c0 = P(*pts[0])
    for k in range(sides):
        k2 = (k + 1) % sides
        mb.tri([c0, P(*rings[0][k2]), P(*rings[0][k])], [(0.5, 0), (0, 0), (1, 0)])
    if cap_top:
        c1 = P(*pts[-1])
        for k in range(sides):
            k2 = (k + 1) % sides
            mb.tri([c1, P(*rings[-1][k]), P(*rings[-1][k2])], [(0.5, 1), (0, 1), (1, 1)])


def card(mb, base, direction, width, length, roll_axis, droop=0.0, snow_lift=0.0, uv_flip=False):
    """Quad card. base/direction in placed space. The card plane contains `direction` and a
    width axis perpendicular to it, rotated so the card faces roughly upward/sideways.
    UV: v=1 at base (Blender bottom = image bottom after export flip), v=0 at tip."""
    base = Vector(base)
    d = Vector(direction).normalized()
    w = Vector(roll_axis) - d * Vector(roll_axis).dot(d)
    if w.length < 1e-5:
        w = d.orthogonal()
    w.normalize()
    nrm = w.cross(d).normalized()
    if nrm.y < 0:
        nrm = -nrm
    b = base + nrm * snow_lift
    mid = b + d * (length * 0.5) - Vector((0, droop * length * 0.35, 0)) + nrm * snow_lift * 0.0
    tip = b + d * length - Vector((0, droop * length, 0))
    hw = width * 0.5
    # slight taper: narrower at base
    p0 = b - w * hw * 0.85
    p1 = b + w * hw * 0.85
    p2 = tip + w * hw
    p3 = tip - w * hw
    # use a bent 2-row card? keep single quad (2 tris)
    uvs = [(0.08, 0.0), (0.92, 0.0), (0.98, 1.0), (0.02, 1.0)]
    if uv_flip:
        uvs = [(0.92, 0.0), (0.08, 0.0), (0.02, 1.0), (0.98, 1.0)]
    mb.quad([P(*p0), P(*p1), P(*p2), P(*p3)], uvs)


def spray_card(mb, origin, azimuth, pitch, roll, length, width, droop, lift=0.0):
    """Bough spray card whose plane contains the branch direction and is rolled by `roll`
    around it (roll=0 -> vertical card, roll=90 -> flat card)."""
    dx = math.cos(azimuth)
    dz = math.sin(azimuth)
    d = Vector((dx * math.cos(pitch), math.sin(pitch), dz * math.cos(pitch))).normalized()
    side = Vector((-dz, 0.0, dx))
    up = d.cross(side).normalized()
    if up.y < 0:
        up = -up
    w = side * math.cos(roll) + up * math.sin(roll)
    n = w.cross(d).normalized()
    if n.y < 0:
        n = -n
    o = Vector(origin) + n * lift
    hw = width * 0.5
    tip = o + d * length - Vector((0, droop * length, 0))
    p0 = o - w * hw * 0.8
    p1 = o + w * hw * 0.8
    p2 = tip + w * hw
    p3 = tip - w * hw
    mb.quad([P(*p0), P(*p1), P(*p2), P(*p3)], [(0.06, 0.0), (0.94, 0.0), (0.99, 1.0), (0.01, 1.0)])


def bough(fol, snow, origin, azimuth, pitch, length, width, droop, crossed=True, snow_on=True, flat=False):
    if flat:
        rolls = [math.radians(62), math.radians(118)]
        if not crossed:
            rolls = [math.radians(75)]
    else:
        rolls = [math.radians(58)]
        if crossed:
            rolls.append(math.radians(122))
    for r in rolls:
        spray_card(fol, origin, azimuth, pitch, r, length, width, droop)
    if snow_on:
        # snow pillow card lies just above the flattest spray, slightly shorter
        spray_card(snow, origin, azimuth, pitch, math.radians(70), length * 0.94, width * 0.9, droop * 0.8, lift=0.05)


def trunk_curve(kind, y, H):
    t = y / H
    if kind == "spruce":
        return (0.03 * math.sin(t * 5.0), 0.02 * math.sin(t * 4.0 + 1.0))
    if kind == "broad":
        return (0.06 * math.sin(t * 3.0), 0.04 * math.cos(t * 2.5))
    # windswept: leans toward +x and curves
    return (0.95 * t ** 1.7, 0.25 * math.sin(t * 2.6) * t)


def build_variant(kind, low, texdir, outdir):
    reset()
    rng = random.Random({"spruce": 11, "broad": 23, "windswept": 37}[kind])
    mats = {
        "bark": make_material("bark", texdir, "pine_bark", False),
        "foliage": make_material("foliage", texdir, "pine_bough_rgba", True),
        "snow": make_material("snow", texdir, "pine_snow_rgba", True),
    }
    bark, fol, snow = MB(), MB(), MB()

    if kind == "spruce":
        H = 5.4
        r0, r1 = 0.17, 0.025
        sides = 5 if not low else 4
        rings = 3 if not low else 2
        whorls = [0.15, 0.26, 0.37, 0.48, 0.59, 0.69, 0.79, 0.88] if not low else [0.17, 0.32, 0.47, 0.61, 0.75, 0.87]
        per = [6, 6, 5, 5, 4, 4, 3, 3] if not low else [5, 4, 4, 3, 3, 2]
        base_len, top_len = 1.75, 0.45
        width_k = 0.86
        pitch0 = math.radians(-8)
    elif kind == "broad":
        H = 4.8
        r0, r1 = 0.26, 0.04
        sides = 5 if not low else 4
        rings = 3 if not low else 2
        whorls = [0.09, 0.21, 0.33, 0.45, 0.57, 0.68, 0.79, 0.88] if not low else [0.11, 0.27, 0.43, 0.58, 0.73, 0.86]
        per = [6, 6, 5, 5, 4, 4, 3, 3] if not low else [5, 4, 4, 3, 3, 2]
        base_len, top_len = 2.35, 0.6
        width_k = 0.9
        pitch0 = math.radians(-16)
    else:
        H = 4.3
        r0, r1 = 0.22, 0.04
        sides = 5 if not low else 4
        rings = 3 if not low else 2
        whorls = [0.26, 0.38, 0.50, 0.62, 0.73, 0.83, 0.90] if not low else [0.30, 0.46, 0.61, 0.75, 0.87]
        per = [4, 4, 4, 3, 3, 3, 2] if not low else [4, 4, 3, 3, 2]
        base_len, top_len = 1.9, 0.5
        width_k = 0.86
        pitch0 = math.radians(-4)

    pts, radii = [], []
    for i in range(rings + 1):
        y = H * 0.97 * i / rings
        cx, cz = trunk_curve(kind, y, H)
        t = y / H
        r = r0 * (1 - t) ** 0.9 + r1 * t + (0.06 if kind != "spruce" else 0.04) * max(0.0, 1 - y / 0.4) ** 2
        pts.append((cx, y, cz))
        radii.append(r)
    tube(bark, pts, radii, sides)

    # roots
    nroots = 3 if not low else 0
    for k in range(nroots):
        a = k * TAU / nroots + 0.4
        cx, cz = trunk_curve(kind, 0.3, H)
        rp = [(cx, 0.32, cz), (cx + math.cos(a) * r0 * 1.4, 0.08, cz + math.sin(a) * r0 * 1.4),
              (cx + math.cos(a) * r0 * 2.3, 0.0, cz + math.sin(a) * r0 * 2.3)]
        tube(bark, rp, [r0 * 0.55, r0 * 0.35, r0 * 0.12], 3, cap_top=False)

    def trunk_at(y):
        return trunk_curve(kind, y, H)

    for wi, t in enumerate(whorls):
        y = H * t
        cx, cz = trunk_at(y)
        count = per[wi]
        L = base_len + (top_len - base_len) * ((t - whorls[0]) / (whorls[-1] - whorls[0]))
        off = wi * 2.39996 + rng.uniform(-0.2, 0.2)
        for k in range(count):
            a = off + k * TAU / count + rng.uniform(-0.18, 0.18)
            Lk = L * rng.uniform(0.86, 1.12)
            pitch = pitch0 + math.radians(rng.uniform(-6, 8)) + (0.25 * t if kind == "spruce" else 0.1 * t)
            if kind == "windswept":
                # bias toward downwind (+x): mirror branches that point upwind
                if math.cos(a) < -0.15:
                    a = math.pi - a + rng.uniform(-0.3, 0.3)
                    Lk *= 0.55
                pitch += math.radians(6)
            if kind == "broad":
                Lk *= 1.0 + 0.18 * math.cos(a - 0.8)  # asymmetric spread
            droop = 0.22 if kind == "spruce" else (0.12 if kind == "broad" else 0.08)
            droop *= (1.0 - 0.6 * t)
            origin = (cx, y, cz)
            # branch stub
            if False:
                d = (math.cos(a), 0.0, math.sin(a))
                tube(bark, [origin, (cx + d[0] * 0.28, y - 0.03, cz + d[2] * 0.28)], [0.035, 0.02], 3, cap_top=False)
            crossed = True
            if low and kind != "broad":
                crossed = (k % 2 == 0) or wi >= len(whorls) - 2
            bough(fol, snow, origin, a, pitch, Lk, Lk * width_k, droop, crossed=crossed, flat=(kind == 'broad'))

    # crown tip: two crossed upright cards
    yt = H * 0.86
    cx, cz = trunk_at(H * 0.9)
    tip_len = H - yt + 0.05
    for a in (0.0, math.pi / 2):
        side = Vector((-math.sin(a), 0, math.cos(a)))
        card(fol, (cx, yt, cz), (0.0, 1.0, 0.0), tip_len * 0.55, tip_len, side)
    side = Vector((1, 0, 0))
    card(snow, (cx, yt + tip_len * 0.35, cz), (0.0, 1.0, 0.0), tip_len * 0.4, tip_len * 0.62, side, snow_lift=0.03)

    objs = [bark.to_object("bark", mats["bark"]), fol.to_object("foliage", mats["foliage"]),
            snow.to_object("snow", mats["snow"])]

    # ground at Z=0 (blender) and centre X/Y
    bpy.context.view_layer.update()
    zs = [(o.matrix_world @ v.co).z for o in objs for v in o.data.vertices]
    xs = [(o.matrix_world @ v.co).x for o in objs for v in o.data.vertices]
    ys = [(o.matrix_world @ v.co).y for o in objs for v in o.data.vertices]
    dz = min(zs)
    dx = (min(xs) + max(xs)) / 2
    dy = (min(ys) + max(ys)) / 2
    for o in objs:
        o.location.z -= dz
        o.location.x -= dx
        o.location.y -= dy
    bpy.context.view_layer.update()
    for o in objs:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    os.makedirs(outdir, exist_ok=True)
    name = {"spruce": "tree_foliage_v1", "broad": "tree_pine_broad", "windswept": "tree_pine_windswept"}[kind]
    path = os.path.join(outdir, name + ("_low" if low else "") + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=True,
                             export_image_format="AUTO", export_materials="EXPORT", export_normals=True,
                             export_texcoords=True, export_tangents=True)
    print("BUILT", path, "bark", bark.tris(), "foliage", fol.tris(), "snow", snow.tris(),
          "total", bark.tris() + fol.tris() + snow.tris())
    return path


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    tex = argv[argv.index("--tex") + 1] if "--tex" in argv else "/tmp/f27pines/tex"
    out = argv[argv.index("--out") + 1] if "--out" in argv else "/tmp/f27pines/raw"
    for kind in ("spruce", "broad", "windswept"):
        for low in (False, True):
            build_variant(kind, low, tex, out)


if __name__ == "__main__":
    main()
