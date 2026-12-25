"""High-craft vegetation rebuild for Floor 10: momiji maple, bamboo grove, kumazasa bush.

Foliage is built from painted alpha-cutout sprig cards (single quads, 2 tris each)
arranged along curved branches / slender shoots. No spheres or blobs for foliage.
Coordinates: metres, Z up.
"""
import math
import random
import bmesh
from mathutils import Vector
from f010_mesh import MB


def tube(mb, pts, radii, mat, segs=6, uv=1.0, cap=True):
    return mb.tube([Vector(p) for p in pts], radii, mat, segs=segs, uv=uv, cap=cap)


def card(mb, base, direction, width, length, mat, side_hint=None, bend=0.12, flip_uv=False):
    """Single quad (2 tris), slightly bent along its length. UV covers the sprig; base at v=0."""
    base = Vector(base)
    d = Vector(direction).normalized()
    if side_hint is None:
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
    else:
        side = Vector(side_hint) - d * Vector(side_hint).dot(d)
        if side.length < 1e-4:
            side = d.orthogonal()
    side.normalize()
    nrm = side.cross(d).normalized()
    m0 = base + d * (length * 0.5)
    m1 = m0 - nrm * (bend * length * 0.5)
    tip = base + d * length - nrm * (bend * length)
    rows = [
        (base, 0.0),
        (tip, 1.0),
    ]
    verts = []
    for p, v in rows:
        verts.append((mb.bm.verts.new(p - side * width * 0.5), mb.bm.verts.new(p + side * width * 0.5), v))
    idx = mb.mi(mat)
    for k in range(len(verts) - 1):
        a0, a1, v0 = verts[k]
        b0, b1, v1 = verts[k + 1]
        f = mb.bm.faces.new((a0, a1, b1, b0))
        f.material_index = idx
        f.smooth = True
        uvs = [(0, v0), (1, v0), (1, v1), (0, v1)]
        if flip_uv:
            uvs = [(1 - u, v) for u, v in uvs]
        for lp, c in zip(f.loops, uvs):
            lp[mb.uv].uv = c


def spray(mb, base, direction, width, length, mat, roll=0.0, bend=0.12, crossed=True, planes=2):
    """One sprig card, or a crossed pair (4 tris) / triple for volume."""
    d = Vector(direction).normalized()
    ref = Vector((math.cos(roll), math.sin(roll), 0.15))
    s1 = ref - d * ref.dot(d)
    if s1.length < 1e-4:
        s1 = d.orthogonal()
    s1.normalize()
    card(mb, base, d, width, length, mat, side_hint=s1, bend=bend)
    if crossed and planes >= 2:
        s2 = d.cross(s1).normalized()
        card(mb, base, d, width, length, mat, side_hint=s2, bend=bend * 0.5, flip_uv=True)
    if crossed and planes >= 3:
        s3 = (s1 + d.cross(s1)).normalized()
        card(mb, base, d, width * 0.9, length * 0.95, mat, side_hint=s3, bend=bend * 0.8)


def bezier(p0, p1, p2, p3, n):
    out = []
    for i in range(n + 1):
        t = i / n
        out.append((1 - t) ** 3 * Vector(p0) + 3 * (1 - t) ** 2 * t * Vector(p1)
                   + 3 * (1 - t) * t ** 2 * Vector(p2) + t ** 3 * Vector(p3))
    return out


def _at(pts, t):
    n = len(pts) - 1
    x = max(0.0, min(1.0, t)) * n
    i = min(n - 1, int(x))
    f = x - i
    p = pts[i].lerp(pts[i + 1], f)
    tang = (pts[i + 1] - pts[i]).normalized()
    return p, tang


# =============================================================== momiji maple
def build_maple(low=False):
    """Japanese maple: twisted trunk, buttress roots, tiered limbs that spread
    horizontally, foliage in layered pads along the outer limbs."""
    mb = MB()
    rng = random.Random(23)
    bark = "momiji_bark"
    leaf = "momiji_spray"
    tseg = 5 if low else 7

    # trunk with a gentle twist / lean, forking near 1.7 m
    steps = 5 if low else 7
    trunk = []
    for i in range(steps + 1):
        t = i / steps
        trunk.append(Vector((0.16 * math.sin(t * 2.6), 0.10 * math.sin(t * 3.4 + 0.6) - 0.04 * t, 1.75 * t)))
    radii = []
    for i in range(steps + 1):
        t = i / steps
        radii.append(0.17 * (1 - 0.42 * t) + (0.07 * (1 - t) ** 3))
    tube(mb, trunk, radii, bark, segs=tseg, uv=0.7)

    # buttress roots
    nroots = 4 if low else 5
    for k in range(nroots):
        a = 2 * math.pi * k / nroots + 0.4 + rng.uniform(-0.2, 0.2)
        L = rng.uniform(0.42, 0.62)
        pts = bezier((0, 0, 0.38),
                     (math.cos(a) * 0.20, math.sin(a) * 0.20, 0.12),
                     (math.cos(a) * L * 0.8, math.sin(a) * L * 0.8, 0.035),
                     (math.cos(a) * (L + 0.16), math.sin(a) * (L + 0.16), 0.0),
                     2 if low else 3)
        rr = [0.10, 0.07, 0.04, 0.018][:len(pts)]
        tube(mb, pts, rr, bark, segs=4 if low else 5, uv=0.5)

    fork = trunk[-1]
    # tiered primary limbs: lower tier spreads wide and nearly horizontal,
    # upper tier rises, giving the layered Japanese-maple silhouette.
    tiers = [
        # angle offset, reach, rise, droop of tip, height fraction
        (0.2, 1.85, 0.55, -0.18, 0.0),
        (1.35, 1.70, 0.70, -0.10, 0.0),
        (2.55, 1.95, 0.50, -0.22, 0.05),
        (3.75, 1.60, 0.85, -0.05, 0.05),
        (4.90, 1.80, 0.62, -0.15, 0.0),
        (5.90, 1.25, 1.35, 0.10, 0.15),
    ]
    if low:
        tiers = tiers[::1]
    branches = []  # (points, outward angle)
    for (a, reach, rise, droop, hf) in tiers:
        p0 = fork + Vector((0, 0, hf))
        horiz = Vector((math.cos(a), math.sin(a), 0))
        p3 = p0 + horiz * reach + Vector((0, 0, rise + droop))
        p1 = p0 + horiz * (reach * 0.30) + Vector((0, 0, rise * 0.75))
        p2 = p0 + horiz * (reach * 0.72) + Vector((0, 0, rise * 1.05))
        pts = bezier(p0, p1, p2, p3, 3 if low else 4)
        r0 = 0.075
        tube(mb, pts, [r0 * (1 - 0.72 * i / (len(pts) - 1)) + 0.010 for i in range(len(pts))], bark,
             segs=4 if low else 5, uv=0.5)
        branches.append((pts, a, True))
        # secondary twigs splitting sideways and slightly upward, forming pads
        ntw = 2 if low else 3
        for j in range(ntw):
            t = 0.42 + 0.5 * j / max(1, ntw - 1)
            q0, tang = _at(pts, t)
            side = rng.choice([-1, 1]) if j < ntw - 1 else 0
            b = a + side * rng.uniform(0.55, 0.95)
            L2 = rng.uniform(0.55, 0.85) * (1.0 - 0.15 * j)
            q3 = q0 + Vector((math.cos(b) * L2, math.sin(b) * L2, rng.uniform(0.05, 0.28)))
            q1 = q0.lerp(q3, 0.45) + Vector((0, 0, 0.10))
            tp = bezier(q0, q1, q0.lerp(q3, 0.8), q3, 2)
            tube(mb, tp, [0.030, 0.020, 0.010], bark, segs=3 if low else 4, uv=0.35)
            branches.append((tp, b, False))

    # foliage pads: clusters of sprig cards fanning around the outer part of each branch,
    # kept flatter than tall so the canopy reads as layered tiers.
    for pts, a, primary in branches:
        count = (2 if low else 4) if primary else (2 if low else 3)
        for c in range(count):
            t = 0.55 + 0.45 * c / max(1, count - 1)
            p, tang = _at(pts, t)
            fans = 2 if low else 3
            for s in range(fans):
                spread = a + (s - (fans - 1) / 2) * rng.uniform(0.55, 0.85) + rng.uniform(-0.2, 0.2)
                lift = rng.uniform(-0.05, 0.45)
                dirv = Vector((math.cos(spread), math.sin(spread), lift)).normalized()
                size = rng.uniform(0.62, 0.82) * (1.35 if low else 1.0)
                # lay cards mostly flat-ish: side axis horizontal so the sprig faces upward a bit
                spray(mb, p + dirv * rng.uniform(-0.05, 0.08) - Vector((0, 0, 0.04)), dirv,
                      size * 0.92, size, leaf, roll=spread + math.pi / 2, bend=rng.uniform(0.08, 0.22),
                      crossed=True, planes=2)
    # fill gaps along the limbs so the pads join into layered tiers
    for pts, a, primary in branches:
        if not primary:
            continue
        for c in range(1 if low else 3):
            t = 0.30 + 0.22 * c
            p, tang = _at(pts, t)
            side = 1 if c % 2 == 0 else -1
            spread = a + side * 0.9
            dirv = Vector((math.cos(spread) * 0.8 + tang.x * 0.4, math.sin(spread) * 0.8 + tang.y * 0.4, 0.25)).normalized()
            size = (0.85 if low else 0.72)
            spray(mb, p, dirv, size * 0.95, size, leaf, roll=spread, bend=0.12, crossed=True, planes=2)

    # a few crown sprigs above the fork, lower than the outer tips so tiers stay visible
    for k in range(2 if low else 3):
        a = 2 * math.pi * k / 3 + 0.5
        dirv = Vector((math.cos(a) * 0.75, math.sin(a) * 0.75, 0.8)).normalized()
        size = 0.7 if not low else 0.9
        spray(mb, fork + Vector((0, 0, 0.15)), dirv, size * 0.9, size, leaf, roll=a, bend=0.15)
    return mb


# =============================================================== bamboo grove
def culm(mb, x, y, height, r, lean, seed, low=False):
    rng = random.Random(seed)
    segs = 4 if low else 4
    # node positions
    nodes = []
    z = rng.uniform(0.45, 0.6)
    while z < height - 0.25:
        nodes.append(z)
        z += rng.uniform(0.55, 0.72)
    # sample points: base, and around each node a slight ring bulge for silhouette
    zs = [0.0]
    for i, nz in enumerate(nodes):
        if low and i % 2 == 1:
            continue
        zs.append(nz)
    zs.append(height)
    pts, radii = [], []
    for zz in zs:
        t = zz / height
        pts.append(Vector((x + lean[0] * t * t + 0.04 * math.sin(t * 5 + seed), y + lean[1] * t * t, zz)))
        rr = r * (1 - 0.40 * t)
        if zz == 0.0:
            rr *= 1.12
        if any(abs(zz - nz) < 0.002 for nz in nodes):
            rr *= 1.16
        radii.append(rr)
    tube(mb, pts, radii, "culm", segs=segs, uv=0.45)
    node_info = []
    for nz in nodes:
        t = nz / height
        c = Vector((x + lean[0] * t * t + 0.04 * math.sin(t * 5 + seed), y + lean[1] * t * t, nz))
        node_info.append((c, r * (1 - 0.40 * t), t))
    return pts, node_info


def spray_shoots(mb, pts, nodes, seed, low=False, leaf="bamboo_spray"):
    rng = random.Random(seed)
    upper = [n for n in nodes if n[2] >= 0.50]
    for i, (c, rr, t) in enumerate(upper):
        if low and i % 2 == 1 and i != len(upper) - 1:
            continue
        nbr = 1 if (low or rng.random() < 0.45) else 2
        for b in range(nbr):
            a = rng.uniform(0, 2 * math.pi)
            L = rng.uniform(0.55, 0.95)
            out = Vector((math.cos(a), math.sin(a), 0))
            p0 = c + out * rr * 0.8
            p2 = c + out * (rr + L) + Vector((0, 0, L * rng.uniform(0.05, 0.35)))
            shoot = bezier(p0, p0 + out * L * 0.4 + Vector((0, 0, L * 0.35)), p0 + out * L * 0.8 + Vector((0, 0, L * 0.3)), p2, 2)
            if not low and b == 0 and i % 3 == 0:
                tube(mb, shoot, [0.014, 0.010, 0.006], "culm", segs=3, uv=0.3, cap=False)
            ns = 2 if low else 2
            for s in range(ns):
                tt = 0.45 + 0.55 * s / max(1, ns - 1)
                base, _ = _at(shoot, tt)
                spread = a + rng.uniform(-0.8, 0.8)
                droop = rng.uniform(-0.85, -0.30)
                dirv = Vector((math.cos(spread), math.sin(spread), droop)).normalized()
                size = rng.uniform(1.25, 1.65) * (1.1 if low else 1.0)
                spray(mb, base, dirv, size * 0.85, size, leaf, roll=rng.uniform(0, 6.28), bend=0.22,
                      crossed=True, planes=2 if not low else 1)
    top = pts[-1]
    for k in range(2 if low else 3):
        a = 2 * math.pi * k / 3 + rng.uniform(-0.3, 0.3)
        dirv = Vector((math.cos(a), math.sin(a), rng.uniform(-0.35, 0.25))).normalized()
        spray(mb, top - Vector((0, 0, 0.45)), dirv, 1.15, 1.45, leaf, roll=rng.uniform(0, 6.28), bend=0.3,
              crossed=not low)


def build_grove(low=False):
    mb = MB()
    rng = random.Random(10)
    mb.lathe([(0.0, 0.0), (1.55, 0.0), (1.25, 0.08), (0.0, 0.13)], "soil", segs=7 if low else 9, uv=1.5)
    specs = [(0, 0, 9.7, 0.105), (0.55, 0.3, 8.6, 0.092), (-0.5, 0.35, 10.2, 0.112), (0.2, -0.55, 7.8, 0.082),
             (-0.35, -0.5, 9.0, 0.098), (0.9, -0.25, 6.9, 0.078), (-0.95, -0.1, 8.2, 0.088), (0.1, 0.85, 7.3, 0.080)]
    for i, (x, y, h, r) in enumerate(specs):
        lean = (rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5))
        pts, nodes = culm(mb, x, y, h, r, lean, seed=i, low=low)
        spray_shoots(mb, pts, nodes, seed=100 + i, low=low)
    for i, (x, y) in enumerate(() if low else ((1.05, 0.55), (-1.15, 0.62))):
        hh = 0.55 + 0.12 * i
        mb.lathe([(0.0, 0), (0.12, 0), (0.10, hh * 0.5), (0.045, hh * 0.9), (0.0, hh)], "thatch",
                 center=(x, y, 0.05), segs=4 if low else 5, uv=0.4)
    return mb


# =============================================================== kumazasa bush
def build_bush(low=False):
    mb = MB()
    rng = random.Random(8)
    mb.lathe([(0, 0), (0.34, 0), (0.28, 0.035), (0, 0.05)], "soil", segs=8 if low else 12, uv=0.8)
    stems = 4 if low else 6
    for k in range(stems):
        a = 2 * math.pi * k / stems + rng.uniform(-0.25, 0.25)
        H = rng.uniform(0.42, 0.62)
        reach = rng.uniform(0.22, 0.42)
        p3 = Vector((math.cos(a) * reach, math.sin(a) * reach, H))
        pts = bezier((0, 0, 0.02), (0, 0, H * 0.65), p3 - Vector((math.cos(a) * 0.04, math.sin(a) * 0.04, 0.12)), p3, 3)
        tube(mb, pts, [0.016, 0.013, 0.010, 0.007], "culm", segs=3 if low else 4, uv=0.3)
        ns = 2 if low else 3
        for s in range(ns):
            t = 0.45 + 0.55 * s / max(1, ns - 1)
            base, _ = _at(pts, t)
            fans = 1 if low else 2
            for q in range(fans):
                spread = a + rng.uniform(-0.9, 0.9)
                dirv = Vector((math.cos(spread), math.sin(spread), rng.uniform(0.05, 0.6))).normalized()
                size = rng.uniform(0.40, 0.52) * (1.2 if low else 1.0)
                spray(mb, base, dirv, size * 0.9, size, "bamboo_spray", roll=rng.uniform(0, 6.28), bend=0.32,
                      crossed=(not low) or q == 0, planes=2)
    for k in range(2 if low else 3):
        a = rng.uniform(0, 6.28)
        dirv = Vector((math.cos(a) * 0.45, math.sin(a) * 0.45, 1.0)).normalized()
        spray(mb, Vector((0, 0, 0.08)), dirv, 0.42, 0.55, "bamboo_spray", roll=a, bend=0.3, crossed=not low)
    # mossy stones, low-poly, resting on the ground
    for i, (x, y, s) in enumerate(((0.46, 0.16, 0.12), (-0.40, -0.28, 0.10), (-0.12, 0.44, 0.085))):
        before = set(mb.bm.faces)
        res = bmesh.ops.create_icosphere(mb.bm, subdivisions=1, radius=1.0)
        rr = random.Random(50 + i)
        for v in res["verts"]:
            kk = 1.0 + rr.uniform(-0.15, 0.15)
            v.co = Vector((v.co.x * s * 1.2 * kk, v.co.y * s * kk, v.co.z * s * 0.62 * kk)) + Vector((x, y, s * 0.30))
            if v.co.z < 0:
                v.co.z = 0.0
        faces = mb._new_faces_from(before)
        mb._tag(faces, "granite", "box", 0.5)
        for f in faces:
            f.smooth = False
    return mb
