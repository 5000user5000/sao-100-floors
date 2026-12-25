"""Commercial-grade detail upgrade for the 4 core Floor 10 landmarks.

Builders return an MB (see f010_mesh.py). Coordinates are metres, Z up; the
front of each building faces -Y. Overall footprints match the previous versions
so scene placement stays aligned.
"""
import math
import random
import bmesh
from mathutils import Vector, Matrix
from f010_mesh import MB
from f010_models import rock, culm


# =============================================================== generic helpers
def loft(mb, rings, mat, uv=1.0, cap_bottom=True, cap_top=True, smooth=True):
    """Loft closed rings (lists of Vector, equal length)."""
    n = len(rings[0])
    vr = [[mb.bm.verts.new(p) for p in ring] for ring in rings]
    faces = []
    for k in range(len(vr) - 1):
        a, b = vr[k], vr[k + 1]
        for i in range(n):
            j = (i + 1) % n
            try:
                faces.append(mb.bm.faces.new((a[i], a[j], b[j], b[i])))
            except ValueError:
                pass
    if cap_bottom:
        try:
            faces.append(mb.bm.faces.new(list(reversed(vr[0]))))
        except ValueError:
            pass
    if cap_top:
        try:
            faces.append(mb.bm.faces.new(vr[-1]))
        except ValueError:
            pass
    bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
    mb._tag(faces, mat, "box", uv)
    if not smooth:
        for f in faces:
            f.smooth = False
    return faces


def profile_solid(mb, pts2d, origin, u_dir, v_dir, w_dir, depth, mat, uv=1.0, bevel=0.0):
    """Extrude a 2D polygon (u,v) along w by depth, centred on depth. Optional bevel."""
    o = Vector(origin); u = Vector(u_dir); v = Vector(v_dir); w = Vector(w_dir).normalized()
    a = [mb.bm.verts.new(o + u * p[0] + v * p[1] - w * depth / 2) for p in pts2d]
    b = [mb.bm.verts.new(o + u * p[0] + v * p[1] + w * depth / 2) for p in pts2d]
    faces = []
    try:
        faces.append(mb.bm.faces.new(list(reversed(a))))
        faces.append(mb.bm.faces.new(b))
    except ValueError:
        pass
    n = len(pts2d)
    for i in range(n):
        j = (i + 1) % n
        try:
            faces.append(mb.bm.faces.new((a[i], a[j], b[j], b[i])))
        except ValueError:
            pass
    if bevel > 0:
        verts = list({vv for f in faces for vv in f.verts})
        edges = list({e for vv in verts for e in vv.link_edges})
        before = set(mb.bm.faces)
        bmesh.ops.bevel(mb.bm, geom=verts + edges, offset=bevel, segments=1, affect='EDGES')
        faces = [f for f in mb.bm.faces if f not in before] + [f for f in faces if f.is_valid]
    bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
    mb._tag(faces, mat, "box", uv)
    return faces


def beam(mb, a, b, w, h, mat, uv=1.0, up=Vector((0, 0, 1))):
    """Rectangular beam from a to b; w horizontal width, h vertical thickness."""
    a = Vector(a); b = Vector(b)
    d = b - a
    L = d.length
    t = d.normalized()
    side = t.cross(up)
    if side.length < 1e-5:
        side = Vector((1, 0, 0))
    side.normalize()
    upv = side.cross(t).normalized()
    rings = []
    for p in (a, b):
        rings.append([p - side * w / 2 - upv * h / 2, p + side * w / 2 - upv * h / 2,
                      p + side * w / 2 + upv * h / 2, p - side * w / 2 + upv * h / 2])
    return loft(mb, rings, mat, uv)


def rot_box(mb, center, size, mat, rot=(0, 0, 0), uv=1.0, bevel=0.0):
    return mb.box(center, size, mat, rot=rot, uv=uv, bevel=bevel)


# =============================================================== ishigaki
def stone_block(mb, center, size, rot_z, mat, seed, bevel=0.05, tilt=0.03):
    rng = random.Random(seed)
    before = set(mb.bm.faces)
    before_v = set(mb.bm.verts)
    res = bmesh.ops.create_cube(mb.bm, size=1.0)
    verts = res["verts"]
    sx, sy, sz = size
    for v in verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    edges = list({e for v in verts for e in v.link_edges})
    bmesh.ops.bevel(mb.bm, geom=verts + edges, offset=min(bevel, min(size) * 0.3), segments=1, affect='EDGES')
    m = Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Rotation(rng.uniform(-tilt, tilt), 4, 'X')
    bmesh.ops.transform(mb.bm, matrix=Matrix.Translation(Vector(center)) @ m, verts=[v for v in mb.bm.verts if v not in before_v])
    faces = mb._new_faces_from(before)
    mb._tag(faces, mat, "box", 1.3)
    return faces


def battered_ring_wall(mb, cx, cy, z0, w0, d0, height, batter, courses, mat="granite", core="ishigaki",
                       block_len=1.25, seed=1, quoin=True):
    """Battered (sloped) stone wall built from individual bevelled blocks in courses.
    w0/d0 = outer size at the base. Returns top outer size."""
    rng = random.Random(seed)
    ch = height / courses
    # core solid (dark joints) slightly inset
    rings = []
    for zz, k in ((z0, 0.0), (z0 + height, 1.0)):
        inset = batter * height * k + 0.10
        w = w0 - 2 * inset; d = d0 - 2 * inset
        rings.append([Vector((cx - w / 2, cy - d / 2, zz)), Vector((cx + w / 2, cy - d / 2, zz)),
                      Vector((cx + w / 2, cy + d / 2, zz)), Vector((cx - w / 2, cy + d / 2, zz))])
    loft(mb, rings, core, uv=2.0)
    for c in range(courses):
        zc = z0 + ch * (c + 0.5)
        inset = batter * (zc - z0)
        w = w0 - 2 * inset; d = d0 - 2 * inset
        lean = math.atan(batter)
        sides = [  # (axis, sign, length)
            ("y", -1, w), ("y", 1, w), ("x", -1, d), ("x", 1, d)]
        for si, (axis, sign, length) in enumerate(sides):
            usable = length - 2 * (1.1 if quoin else 0.0)
            n = max(1, int(round(usable / block_len)))
            bl = usable / n
            offset = (bl * 0.5) if c % 2 else 0.0
            for i in range(n + 1):
                start = -usable / 2 + i * bl - offset
                a0 = max(start, -usable / 2); a1 = min(start + bl, usable / 2)
                if a1 - a0 < 0.25:
                    continue
                mid = (a0 + a1) / 2
                jitter = rng.uniform(-0.03, 0.03)
                if axis == "y":
                    pos = (cx + mid, cy + sign * (d / 2 - 0.16), zc + jitter)
                    size = (a1 - a0 - 0.05, 0.42, ch - 0.05)
                    rot = 0.0
                else:
                    pos = (cx + sign * (w / 2 - 0.16), cy + mid, zc + jitter)
                    size = (0.42, a1 - a0 - 0.05, ch - 0.05)
                    rot = 0.0
                stone_block(mb, pos, size, rot, mat, seed * 100 + c * 10 + i)
        if quoin:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    # sangi-zumi: alternating long/short corner stones
                    long_x = (c % 2 == 0)
                    lx = 1.15 if long_x else 0.75
                    ly = 0.75 if long_x else 1.15
                    pos = (cx + sx * (w / 2 - lx / 2 + 0.04), cy + sy * (d / 2 - ly / 2 + 0.04), zc)
                    stone_block(mb, pos, (lx, ly, ch - 0.04), 0.0, mat, seed * 7 + c, bevel=0.06, tilt=0.0)
    top_inset = batter * height
    return w0 - 2 * top_inset, d0 - 2 * top_inset


# =============================================================== roofs
def roof_profile(t, h, sori):
    """Height above eave line: concave slope with upturned eaves (sori)."""
    return h * (1 - t) ** 1.7 + sori * (t ** 7) * h * 0.55


def hip_roof_curved(mb, cx, cy, z0, w, d, h, mat="kawara", ridge_ratio=0.42, sori=0.6,
                    nu=22, nv=12, thickness=0.16, uv=1.4, ridge_axis="x"):
    if ridge_axis == "y":
        w, d = d, w
    hr = ridge_ratio

    def P(x, y, z):
        if ridge_axis == "y":
            x, y = y, x
        return Vector((cx + x, cy + y, z))

    def side_fn(side):
        def fn(i, j):
            s = -1 + 2 * i / nu
            t = j / nv
            x = s * (hr + (1 - hr) * t) * (w / 2)
            y = side * t * (d / 2)
            z = z0 + roof_profile(t, h, sori) + sori * h * 0.45 * (abs(s) ** 8) * (t ** 5)
            return P(x, y, z)
        return fn

    def end_fn(end):
        def fn(i, j):
            s = -1 + 2 * i / nu
            t = j / nv
            x = end * (hr + (1 - hr) * t) * (w / 2)
            y = s * t * (d / 2)
            z = z0 + roof_profile(t, h, sori) + sori * h * 0.45 * (abs(s) ** 8) * (t ** 5)
            return P(x, y, z)
        return fn

    mb.grid_surface(side_fn(1), nu, nv, mat, thickness, uv, flip=False)
    mb.grid_surface(side_fn(-1), nu, nv, mat, thickness, uv, flip=True)
    mb.grid_surface(end_fn(-1), nu, nv, mat, thickness, uv, flip=False if ridge_axis == "x" else True)
    mb.grid_surface(end_fn(1), nu, nv, mat, thickness, uv, flip=True if ridge_axis == "x" else False)
    return {"P": P, "w": w, "d": d, "hr": hr}


def eave_rafters(mb, cx, cy, z0, w, d, h, sori, count_x=18, count_y=12, mat="timber", inset=0.0, thick=0.09):
    """Exposed rafters (taruki) under the eaves, following the roof underside."""
    for k in range(count_x):
        x = cx - w / 2 + w * (k + 0.5) / count_x
        for side in (-1, 1):
            t0, t1 = 0.70, 1.0
            pts = []
            for t in (t0, t1):
                y = cy + side * (t * d / 2 + 0.02)
                z = z0 + roof_profile(t, h, sori) - 0.2
                pts.append((x, y, z))
            beam(mb, pts[0], pts[1], thick, thick, mat, uv=0.6)
    for k in range(count_y):
        y = cy - d / 2 + d * (k + 0.5) / count_y
        for end in (-1, 1):
            pts = []
            for t in (0.70, 1.0):
                x = cx + end * (t * w / 2 + 0.02)
                z = z0 + roof_profile(t, h, sori) - 0.2
                pts.append((x, y, z))
            beam(mb, pts[0], pts[1], thick, thick, mat, uv=0.6)


def ridge_stack(mb, cx, cy, z, length, axis="x", mat="kawara", width=0.5, courses=3):
    """Prominent stacked ridge tiles."""
    for k in range(courses):
        ww = width * (1 - 0.18 * k)
        hh = 0.13
        zz = z + hh * (k + 0.5) - 0.04
        if axis == "x":
            mb.box((cx, cy, zz), (length, ww, hh), mat, uv=0.8, bevel=0.02)
        else:
            mb.box((cx, cy, zz), (ww, length, hh), mat, uv=0.8, bevel=0.02)
    return z + 0.13 * courses - 0.04


def onigawara(mb, pos, direction, mat="kawara", scale=1.0):
    """Ridge end-tile: upright shield-like tile with a raised rim, facing outward."""
    x, y, z = pos
    s = scale
    outline = [(-0.34, 0.0), (0.34, 0.0), (0.38, 0.28), (0.26, 0.52), (0.0, 0.66), (-0.26, 0.52), (-0.38, 0.28)]
    outline = [(a * s, b * s) for a, b in outline]
    if direction[0] != 0:
        profile_solid(mb, outline, (x, y, z), (0, 1, 0), (0, 0, 1), (1, 0, 0), 0.16 * s, mat, uv=0.6, bevel=0.02)
        mb.cylinder((x, y, z + 0.30 * s), (x + direction[0] * 0.12 * s, y, z + 0.30 * s), 0.13 * s, 0.11 * s, "bronze", segs=12, uv=0.3)
    else:
        profile_solid(mb, outline, (x, y, z), (1, 0, 0), (0, 0, 1), (0, 1, 0), 0.16 * s, mat, uv=0.6, bevel=0.02)
        mb.cylinder((x, y, z + 0.30 * s), (x, y + direction[1] * 0.12 * s, z + 0.30 * s), 0.13 * s, 0.11 * s, "bronze", segs=12, uv=0.3)


def shachihoko(mb, pos, facing, scale=1.0, mat="bronze"):
    """Golden carp-dragon ridge ornament: fish body rising from the ridge, tail fin curling up."""
    x, y, z = pos
    s = scale
    f = facing  # +1 or -1 along X
    pts = []
    radii = []
    N = 12
    for k in range(N + 1):
        t = k / N
        # body rises and leans outward
        px = x + f * s * (0.55 * t ** 1.6 - 0.1)
        pz = z + s * (1.25 * t)
        pts.append(Vector((px, y, pz)))
        radii.append(s * (0.20 * math.sin(math.pi * (0.25 + 0.7 * t)) + 0.05) * (1.0 - 0.25 * t))
    mb.tube(pts, radii, mat, segs=10, uv=0.5)
    # belly ridges / scales suggestion: small fins along back
    for k in range(4):
        t = 0.25 + 0.15 * k
        px = x + f * s * (0.55 * t ** 1.6 - 0.1) - f * s * 0.18
        pz = z + s * 1.25 * t
        profile_solid(mb, [(0, 0), (-0.22 * s, 0.10 * s), (-0.10 * s, 0.26 * s)], (px, y, pz), (f, 0, 0), (0, 0, 1), (0, 1, 0), 0.04 * s, mat, uv=0.3)
    top = pts[-1]
    # tail fin: fan curling upward and outward
    fin = [(0, 0), (-0.35 * s, 0.25 * s), (-0.55 * s, 0.62 * s), (-0.30 * s, 0.55 * s), (-0.05 * s, 0.78 * s),
           (0.18 * s, 0.52 * s), (0.42 * s, 0.62 * s), (0.34 * s, 0.25 * s), (0.12 * s, 0.05 * s)]
    profile_solid(mb, fin, (top.x, top.y, top.z - 0.05 * s), (f, 0, 0), (0, 0, 1), (0, 1, 0), 0.06 * s, mat, uv=0.3, bevel=0.01)
    # head with open mouth at base
    mb.sphere((x + f * s * 0.12, y, z + 0.12 * s), 0.2 * s, mat, seg=12, rings=8, scale=(1.2, 0.9, 0.8))
    for sy in (-1, 1):
        mb.sphere((x + f * s * 0.2, y + sy * 0.15 * s, z + 0.2 * s), 0.045 * s, "timber", seg=6, rings=4)


def chidori_hafu(mb, cx, y_face, z_base, width, height, facing=-1, mat_roof="kawara", depth=0.9):
    """Triangular dormer gable (千鳥破風) projecting from a roof slope."""
    tri = [(-width / 2, 0), (width / 2, 0), (0, height)]
    y0 = y_face
    y1 = y_face + facing * depth
    profile_solid(mb, tri, (cx, (y0 + y1) / 2, z_base), (1, 0, 0), (0, 0, 1), (0, 1, 0), depth, "plaster", uv=1.2)
    # bargeboards along the two slopes
    for sx in (-1, 1):
        a = (cx + sx * width / 2, y1 + facing * 0.06, z_base)
        b = (cx, y1 + facing * 0.06, z_base + height)
        beam(mb, a, b, 0.12, 0.2, "timber", uv=0.6)
        # small gable roof over the dormer
    for sx in (-1, 1):
        def fn(i, j, sx=sx):
            u = i / 6; t = j / 4
            x = cx + sx * (u * (width / 2 + 0.25))
            yy0 = y_face - facing * 0.1
            yy = yy0 + (y1 + facing * 0.25 - yy0) * t
            z = z_base + height * (1 - u) + 0.12 - 0.05 * t + 0.08 * t ** 4
            return Vector((x, yy, z))
        mb.grid_surface(fn, 6, 4, mat_roof, 0.08, 1.0, flip=(sx < 0))
    # small lattice in the gable
    mb.box((cx, y1 + facing * 0.02, z_base + height * 0.35), (width * 0.3, 0.04, height * 0.35), "timber", uv=0.5)


def karahafu(mb, cx, y_face, z_base, width, height, facing=-1, mat_roof="kawara", depth=1.0):
    """Undulating cusped gable (唐破風): bell-shaped profile with upturned ends."""
    pts_top = []
    N = 28
    for k in range(N + 1):
        s = -1 + 2 * k / N
        # karahafu curve: central arch, concave shoulders, tips lifting
        z = height * (0.55 * math.cos(s * math.pi / 2) ** 1.4 + 0.45 * (abs(s) ** 6))
        pts_top.append((s * width / 2, z))
    outline = [(-width / 2, -0.05)] + pts_top + [(width / 2, -0.05)]
    y1 = y_face + facing * depth
    profile_solid(mb, outline, (cx, (y_face + y1) / 2, z_base), (1, 0, 0), (0, 0, 1), (0, 1, 0), depth, "plaster", uv=1.2)
    # curved bargeboard following the profile, plus a tiled cap
    for k in range(N):
        a = pts_top[k]; b = pts_top[k + 1]
        beam(mb, (cx + a[0], y1 + facing * 0.07, z_base + a[1]), (cx + b[0], y1 + facing * 0.07, z_base + b[1]), 0.14, 0.2, "timber", uv=0.5)
    for k in range(N):
        a = pts_top[k]; b = pts_top[k + 1]
        beam(mb, (cx + a[0], y1 + facing * 0.02, z_base + a[1] + 0.16), (cx + b[0], y1 + facing * 0.02, z_base + b[1] + 0.16), 0.34, 0.12, mat_roof, uv=0.6)
    # decorative ridge stub at the crown
    mb.box((cx, y1 - facing * depth * 0.4, z_base + height + 0.2), (0.4, depth * 0.8, 0.22), mat_roof, uv=0.5)
    # hanging ornament (gegyo) at the crown
    mb.box((cx, y1 + facing * 0.1, z_base + height * 0.72), (0.22, 0.05, 0.42), "timber", uv=0.3)


# =============================================================== walls & details
def lattice_window(mb, x, y, z, w, h, axis="y", sign=-1, cols=6, rows=3, glow="washi"):
    """Koshi-mado lattice window: warm glowing paper behind a dark timber lattice."""
    if axis == "y":
        yy = y
        mb.box((x, yy, z), (w + 0.16, 0.08, h + 0.16), "timber", uv=0.8)
        mb.box((x, yy + sign * 0.03, z), (w, 0.04, h), glow, uv=0.8)
        for k in range(cols + 1):
            mb.box((x - w / 2 + w * k / cols, yy + sign * 0.06, z), (0.035, 0.035, h), "timber", uv=0.4)
        for k in range(rows + 1):
            mb.box((x, yy + sign * 0.06, z - h / 2 + h * k / rows), (w, 0.035, 0.035), "timber", uv=0.4)
    else:
        xx = x
        mb.box((xx, y, z), (0.08, w + 0.16, h + 0.16), "timber", uv=0.8)
        mb.box((xx + sign * 0.03, y, z), (0.04, w, h), glow, uv=0.8)
        for k in range(cols + 1):
            mb.box((xx + sign * 0.06, y - w / 2 + w * k / cols, z), (0.035, 0.035, h), "timber", uv=0.4)
        for k in range(rows + 1):
            mb.box((xx + sign * 0.06, y, z - h / 2 + h * k / rows), (0.035, w, 0.035), "timber", uv=0.4)


def framed_walls(mb, cx, cy, z0, w, d, h, bays_x=5, bays_y=4, post=0.26, plaster="plaster", timber="timber",
                 lower_band=0.0):
    mb.box((cx, cy, z0 + h / 2), (w - 0.08, d - 0.08, h), plaster, uv=2.0)
    if lower_band > 0:
        mb.box((cx, cy, z0 + lower_band / 2), (w + 0.02, d + 0.02, lower_band), "timber", uv=1.2)
    for i in range(bays_x + 1):
        x = cx - w / 2 + w * i / bays_x
        for sy in (-1, 1):
            mb.box((x, cy + sy * d / 2, z0 + h / 2), (post, post * 0.8, h), timber, uv=1.0)
    for j in range(1, bays_y):
        y = cy - d / 2 + d * j / bays_y
        for sx in (-1, 1):
            mb.box((cx + sx * w / 2, y, z0 + h / 2), (post * 0.8, post, h), timber, uv=1.0)
    # beams: sill, middle, head, and bracket course under the eaves
    for zz, hh in ((z0 + 0.1, 0.2), (z0 + h * 0.52, 0.14), (z0 + h - 0.12, 0.24)):
        mb.box((cx, cy, zz), (w + post * 0.7, d + post * 0.7, hh), timber, uv=1.0)
    # tokyo bracket blocks under eaves
    nb = bays_x * 2
    for i in range(nb + 1):
        x = cx - w / 2 + w * i / nb
        for sy in (-1, 1):
            mb.box((x, cy + sy * (d / 2 + 0.12), z0 + h + 0.08), (0.18, 0.3, 0.18), timber, uv=0.5)
    nb2 = bays_y * 2
    for j in range(nb2 + 1):
        y = cy - d / 2 + d * j / nb2
        for sx in (-1, 1):
            mb.box((cx + sx * (w / 2 + 0.12), y, z0 + h + 0.08), (0.3, 0.18, 0.18), timber, uv=0.5)


def koran(mb, cx, cy, z, w, d, height=0.85, mat="vermilion", spacing=1.1, giboshi=True):
    """Wrap-around lacquered balcony railing with giboshi finials."""
    hw, hd = w / 2, d / 2
    corners = [(cx - hw, cy - hd), (cx + hw, cy - hd), (cx + hw, cy + hd), (cx - hw, cy + hd)]
    for k in range(4):
        a = corners[k]; b = corners[(k + 1) % 4]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, int(round(L / spacing)))
        for i in range(n + 1):
            t = i / n
            x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t
            mb.box((x, y, z + height / 2), (0.09, 0.09, height), mat, uv=0.5)
            if giboshi:
                mb.lathe([(0.0, 0.0), (0.075, 0.0), (0.085, 0.05), (0.05, 0.11), (0.055, 0.15), (0.0, 0.2)], "bronze",
                         center=(x, y, z + height), segs=8, uv=0.3)
        for zz, hh in ((z + height - 0.04, 0.09), (z + height * 0.45, 0.06), (z + 0.05, 0.08)):
            beam(mb, (a[0], a[1], z + zz - z), (b[0], b[1], z + zz - z), 0.08, hh, mat, uv=0.5)
        # balusters
        m = n * 3
        for i in range(1, m):
            t = i / m
            x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t
            mb.box((x, y, z + height * 0.7), (0.045, 0.045, height * 0.5), mat, uv=0.4)


def stone_stairs(mb, cx, y_top, z_top, width, n, run=0.42, mat="granite", cheek=True):
    """Stairs descending toward -Y from y_top. Each step is a solid block."""
    for i in range(n):
        h = z_top * (i + 1) / n
        y = y_top - run * (n - 1 - i) - run / 2
        mb.box((cx, y, h / 2), (width, run + 0.01, h), mat, uv=1.2, bevel=0.02)
    if cheek:
        for sx in (-1, 1):
            a = (cx + sx * (width / 2 + 0.22), y_top + 0.05, z_top + 0.25)
            b = (cx + sx * (width / 2 + 0.22), y_top - run * n - 0.05, 0.22)
            beam(mb, a, b, 0.42, 0.36, mat, uv=1.0)


# =============================================================== 1. 武士之城・天守
def build_samurai_castle():
    mb = MB()
    # --- multi-tier battered ishigaki with individual blocks and sangi-zumi quoins
    battered_ring_wall(mb, 0, 0, 0.0, 15.0, 12.6, 1.5, 0.16, 3, block_len=1.35, seed=3)
    mb.box((0, 0, 1.53), (14.7 - 0.1, 12.3 - 0.1, 0.08), "granite", uv=1.5)
    battered_ring_wall(mb, 0, 0, 1.5, 14.3, 11.9, 1.35, 0.18, 3, block_len=1.25, seed=5)
    z = 2.85
    mb.box((0, 0, z + 0.06), (13.9, 11.5, 0.12), "granite", uv=1.5)
    z = 2.97
    stone_stairs(mb, 0, -6.3 + 0.0, z, 3.4, 9, run=0.42)

    # --- tier 1
    framed_walls(mb, 0, 0, z, 11.6, 9.2, 3.3, bays_x=5, bays_y=4, lower_band=0.55)
    for x in (-3.6, 3.6):
        lattice_window(mb, x, -4.62, z + 1.95, 1.5, 1.25, cols=7, rows=3)
    lattice_window(mb, -3.6, 4.62, z + 1.95, 1.5, 1.25, sign=1, cols=7)
    lattice_window(mb, 3.6, 4.62, z + 1.95, 1.5, 1.25, sign=1, cols=7)
    for y in (-2.3, 2.3):
        lattice_window(mb, 5.82, y, z + 1.95, 1.4, 1.2, axis="x", sign=1, cols=6)
        lattice_window(mb, -5.82, y, z + 1.95, 1.4, 1.2, axis="x", sign=-1, cols=6)
    # entrance: framed gate with studded doors and a small karahafu canopy
    mb.box((0, -4.66, z + 1.45), (2.6, 0.12, 2.9), "timber", uv=1.0)
    for sx in (-1, 1):
        mb.box((sx * 0.58, -4.74, z + 1.38), (1.08, 0.06, 2.6), "vermilion", uv=0.8)
        for k in range(4):
            for r in range(5):
                mb.sphere((sx * 0.58 - 0.36 + k * 0.24, -4.79, z + 0.35 + r * 0.5), 0.035, "bronze", seg=6, rings=4)
    karahafu(mb, 0, -4.7, z + 3.0, 3.6, 0.95, facing=-1, depth=1.1)
    zr1 = z + 3.3
    eave_rafters(mb, 0, 0, zr1 + 0.25, 14.6, 12.2, 2.3, 0.7, count_x=26, count_y=20)
    mb.hip_roof = None
    hip_roof_curved(mb, 0, 0, zr1 + 0.25, 14.6, 12.2, 2.3, sori=0.7, ridge_ratio=0.42, nu=26, nv=12)
    # chidori-hafu dormers on the long slopes of tier-1 roof
    for sx in (-1, 1):
        chidori_hafu(mb, sx * 3.4, -4.55, zr1 + 0.95, 2.2, 1.15, facing=-1, depth=0.9)
        chidori_hafu(mb, sx * 3.4, 4.55, zr1 + 0.95, 2.2, 1.15, facing=1, depth=0.9)

    # --- tier 2
    z2 = zr1 + 1.55
    # balcony deck
    mb.box((0, 0, z2 - 0.08), (10.4, 8.4, 0.16), "timber", uv=1.2)
    koran(mb, 0, 0, z2, 10.2, 8.2, height=0.8, spacing=1.25)
    framed_walls(mb, 0, 0, z2, 8.6, 6.6, 2.8, bays_x=4, bays_y=3)
    for x in (-2.6, 0, 2.6):
        lattice_window(mb, x, -3.32, z2 + 1.6, 1.2, 1.05, cols=6, rows=3)
        lattice_window(mb, x, 3.32, z2 + 1.6, 1.2, 1.05, sign=1, cols=6, rows=3)
    for sy, sgn in ((-3.32, -1), (3.32, 1)):
        pass
    lattice_window(mb, 4.32, 0, z2 + 1.6, 1.2, 1.05, axis="x", sign=1, cols=6)
    lattice_window(mb, -4.32, 0, z2 + 1.6, 1.2, 1.05, axis="x", sign=-1, cols=6)
    zr2 = z2 + 2.8
    eave_rafters(mb, 0, 0, zr2 + 0.22, 11.2, 9.2, 2.0, 0.7, count_x=20, count_y=16)
    hip_roof_curved(mb, 0, 0, zr2 + 0.22, 11.2, 9.2, 2.0, sori=0.7, ridge_ratio=0.4, nu=22, nv=11)
    # karahafu on front and back of tier 2
    karahafu(mb, 0, -3.7, zr2 + 0.55, 3.4, 1.25, facing=-1, depth=1.0)
    karahafu(mb, 0, 3.7, zr2 + 0.55, 3.4, 1.25, facing=1, depth=1.0)

    # --- tier 3 (top)
    z3 = zr2 + 1.35
    mb.box((0, 0, z3 - 0.08), (7.6, 6.2, 0.16), "timber", uv=1.2)
    koran(mb, 0, 0, z3, 7.4, 6.0, height=0.78, spacing=1.2)
    framed_walls(mb, 0, 0, z3, 5.8, 4.4, 2.4, bays_x=3, bays_y=2)
    lattice_window(mb, 0, -2.22, z3 + 1.35, 1.3, 1.0, cols=6, rows=3)
    lattice_window(mb, 0, 2.22, z3 + 1.35, 1.3, 1.0, sign=1, cols=6, rows=3)
    lattice_window(mb, 2.92, 0, z3 + 1.35, 1.2, 1.0, axis="x", sign=1, cols=5)
    lattice_window(mb, -2.92, 0, z3 + 1.35, 1.2, 1.0, axis="x", sign=-1, cols=5)
    zr3 = z3 + 2.4
    eave_rafters(mb, 0, 0, zr3 + 0.2, 8.2, 6.8, 1.9, 0.75, count_x=16, count_y=12)
    hip_roof_curved(mb, 0, 0, zr3 + 0.2, 8.2, 6.8, 1.9, sori=0.75, ridge_ratio=0.36, nu=18, nv=10)
    chidori_hafu(mb, 0, -2.6, zr3 + 0.6, 2.4, 1.1, facing=-1, depth=0.8)
    top = zr3 + 0.2 + 1.9
    rl = 0.36 * 8.2
    rt = ridge_stack(mb, 0, 0, top - 0.08, rl + 0.5, courses=3, width=0.56)
    for sx in (-1, 1):
        onigawara(mb, (sx * (rl / 2 + 0.3), 0, top - 0.02), (sx, 0), scale=1.0)
        shachihoko(mb, (sx * (rl / 2 - 0.35), 0, rt - 0.05), sx, scale=1.15)
    return mb


# =============================================================== 2. 千本鳥居
def curved_beam_x(mb, cx, y0, z0, length, depth, thick, mat, rise=0.35, segs=20, taper=0.8, power=3.0):
    """Beam along X whose ends sweep upward; returns nothing."""
    rings = []
    for i in range(segs + 1):
        s = -1 + 2 * i / segs
        x = cx + s * length / 2
        z = z0 + rise * abs(s) ** power
        dz = rise * power * abs(s) ** (power - 1) / (length / 2) * (1 if s >= 0 else -1)
        ang = math.atan(dz)
        cs = []
        for (yy, zz) in ((-depth / 2, 0), (depth / 2, 0), (depth / 2 * taper, thick), (-depth / 2 * taper, thick)):
            cs.append(Vector((x - zz * math.sin(ang), y0 + yy, z + zz * math.cos(ang))))
        rings.append(cs)
    # loft expects closed rings; our rings are ordered around the section
    vr = [[mb.bm.verts.new(p) for p in ring] for ring in rings]
    faces = []
    for k in range(segs):
        for j in range(4):
            j2 = (j + 1) % 4
            faces.append(mb.bm.faces.new((vr[k][j], vr[k][j2], vr[k + 1][j2], vr[k + 1][j])))
    faces.append(mb.bm.faces.new(list(reversed(vr[0]))))
    faces.append(mb.bm.faces.new(vr[-1]))
    bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
    mb._tag(faces, mat, "box", 1.0)


def build_torii():
    mb = MB()
    span = 4.2
    H = 5.2
    for sx in (-1, 1):
        x = sx * span / 2
        # kamebara (turtle-belly) base: bevelled stone plinth + bulging collar
        profile = [(0.0, 0.0), (0.60, 0.0), (0.60, 0.10), (0.54, 0.16)]
        mb.lathe(profile, "granite", center=(x, 0, 0), segs=24, uv=0.8)
        mb.lathe([(0.50, 0.16), (0.56, 0.26), (0.55, 0.40), (0.47, 0.52), (0.40, 0.58)], "granite", center=(x, 0, 0), segs=24, uv=0.8)
        # riveted steel anchor band (本層鋼鐵錨點) around the stone collar
        mb.lathe([(0.555, 0.30), (0.575, 0.30), (0.575, 0.40), (0.55, 0.40)], "steel", center=(x, 0, 0), segs=24, uv=0.5)
        for k in range(10):
            a = 2 * math.pi * k / 10
            mb.sphere((x + 0.58 * math.cos(a), 0.58 * math.sin(a), 0.35), 0.03, "steel", seg=6, rings=4)
        # nemaki: damp mossy pillar foot collar, then vermilion pillar tapering upward with slight entasis
        mb.lathe([(0.40, 0.56), (0.40, 0.62), (0.36, 0.98), (0.345, 1.02)], "vermilion_moss", center=(x, 0, 0), segs=24, uv=0.8)
        rings = []
        for k in range(9):
            t = k / 8
            zz = 1.0 + (H - 1.0) * t
            r = 0.345 - 0.075 * t + 0.012 * math.sin(math.pi * t)
            rings.append([Vector((x + r * math.cos(2 * math.pi * i / 24), r * math.sin(2 * math.pi * i / 24), zz)) for i in range(24)])
        loft(mb, rings, "vermilion", uv=0.9)
    # nuki tie-beam protruding through the pillars
    nz = H - 1.25
    mb.box((0, 0, nz), (span + 1.6, 0.26, 0.36), "vermilion", uv=1.0, bevel=0.025)
    for sx in (-1, 1):
        x = sx * span / 2
        for sy in (-1, 1):
            # kusabi wedges driven beside the nuki where it pierces the pillar
            profile_solid(mb, [(0, -0.05), (0.34, -0.03), (0.34, 0.03), (0, 0.05)],
                          (x + sx * 0.30, sy * 0.17, nz + 0.2), (sx, 0, 0), (0, 0, 1), (0, 1, 0), 0.07, "timber", uv=0.3)
            profile_solid(mb, [(0, -0.04), (0.26, -0.025), (0.26, 0.025), (0, 0.04)],
                          (x - sx * 0.30, sy * 0.17, nz - 0.2), (-sx, 0, 0), (0, 0, 1), (0, 1, 0), 0.06, "timber", uv=0.3)
    # gakuzuka: central tablet strut with framed plaque
    mb.box((0, 0, H - 0.62), (0.34, 0.24, 0.92), "vermilion", uv=0.8, bevel=0.015)
    for sy in (-1, 1):
        mb.box((0, sy * 0.135, H - 0.62), (0.30, 0.03, 0.70), "timber", uv=0.5)
        mb.box((0, sy * 0.155, H - 0.62), (0.22, 0.02, 0.60), "plaque_torii", uv=1.0)
    # shimaki: gently curved secondary beam
    curved_beam_x(mb, 0, 0, H + 0.0, span + 2.0, 0.52, 0.22, "vermilion", rise=0.26, segs=20, taper=0.95)
    # kasagi: curved top lintel with upturned ends
    curved_beam_x(mb, 0, 0, H + 0.22, span + 2.6, 0.68, 0.30, "vermilion", rise=0.46, segs=24, taper=0.78)
    # dark copper cap trim over the kasagi
    curved_beam_x(mb, 0, 0, H + 0.50, span + 2.72, 0.60, 0.06, "copper", rise=0.47, segs=24, taper=1.0)
    for sx in (-1, 1):
        # copper end caps
        xx = sx * (span + 2.72) / 2
        mb.box((xx, 0, H + 0.50 + 0.47 + 0.12), (0.06, 0.62, 0.36), "copper", uv=0.4, rot=(0, sx * -0.38, 0))
    return mb


# =============================================================== 3. 筍芽村・茅葺民家
def thatch_roof(mb, cx, cy, z0, w, d, h, layers=4, nu=16, nv=10):
    """Thick gassho-style thatched gable roof with stepped layered eaves."""
    for side in (-1, 1):
        def fn(i, j, side=side):
            x = (-0.5 + i / nu) * w
            t = j / nv
            y = cy + side * t * (d / 2)
            z = z0 + h * (1 - t) ** 1.35 + 0.10 * h * t ** 6
            # slight rounding of the roof near the gable ends
            edge = max(0.0, abs(x) - (w / 2 - 0.6)) / 0.6
            z -= 0.25 * edge * edge * (1 - t)
            return Vector((cx + x, y, z))
        mb.grid_surface(fn, nu, nv, "thatch", 0.0, 1.6, flip=(side < 0))
        # stepped layers: each lower layer is a thick band near the eave
        for L in range(layers):
            t_start = 0.55 + 0.11 * L
            drop = 0.10 + 0.07 * L
            def fl(i, j, side=side, t_start=t_start, drop=drop):
                x = (-0.5 + i / nu) * (w + 0.05 * L)
                t = t_start + (1.04 - t_start) * j / 3
                y = cy + side * t * (d / 2)
                z = z0 + h * (1 - min(t, 1)) ** 1.35 + 0.10 * h * min(t, 1) ** 6 - drop
                return Vector((cx + x, y, z))
            mb.grid_surface(fl, nu, 3, "thatch", 0.16, 1.2, flip=(side < 0))
    # thick eave edge boards (cut straw ends) + underside
    for side in (-1, 1):
        y = cy + side * (d / 2 * 1.04)
        z = z0 + 0.10 * h - 0.10 - 0.07 * (layers - 1)
        mb.box((cx, y, z - 0.08), (w + 0.2, 0.14, 0.34), "thatch", uv=1.0)
    # gable end thatch thickness: close the underside with a dark soffit plane
    mb.box((cx, cy, z0 - 0.05), (w - 0.6, d - 0.6, 0.08), "timber", uv=1.5)


def build_takenoko_minka():
    mb = MB()
    rng = random.Random(12)
    w, d = 6.8, 5.0
    cy = 0.3
    # foundation stones
    for k in range(9):
        x = -3.6 + k * 0.9
        for sy in (-1, 1):
            stone_block(mb, (x, cy + sy * 2.75, 0.2), (0.84, 0.5, 0.4), 0, "granite", 40 + k, bevel=0.04)
    # elevated engawa: piers, plank deck, posts
    fy = cy - d / 2
    deck_z = 0.62
    mb.box((0, fy - 0.75, deck_z - 0.05), (w + 0.6, 1.5, 0.1), "wood_light", uv=1.0)
    for k in range(14):
        x = -3.5 + k * 0.54
        mb.box((x, fy - 0.75, deck_z + 0.005), (0.50, 1.46, 0.02), "wood_light", uv=0.6)
    for x in (-3.4, -1.7, 0.0, 1.7, 3.4):
        stone_block(mb, (x, fy - 1.35, 0.28), (0.3, 0.3, 0.56), 0, "granite", 60 + int(x * 10), bevel=0.03)
        mb.box((x, fy - 1.35, deck_z - 0.1 - 0.0), (0.14, 0.14, 0.0 + 0.001), "timber", uv=0.5)
    mb.box((0, fy - 1.45, deck_z - 0.16), (w + 0.6, 0.1, 0.14), "timber", uv=1.0)
    # kutsu-nugi-ishi entrance steps
    stone_block(mb, (0, fy - 1.75, 0.16), (1.5, 0.7, 0.32), 0, "granite", 71, bevel=0.06)
    stone_block(mb, (0, fy - 2.25, 0.08), (1.2, 0.55, 0.16), 0, "granite", 72, bevel=0.05)
    # walls
    z0 = 0.4
    h = 2.7
    mb.box((0, cy, z0 + h / 2), (w, d, h), "plaster", uv=2.0)
    mb.box((0, cy, z0 + 0.45), (w + 0.05, d + 0.05, 0.9), "wood_light", uv=1.2)
    for x in (-w / 2, -w / 4, 0, w / 4, w / 2):
        for sy in (-1, 1):
            mb.box((x, cy + sy * d / 2, z0 + h / 2), (0.2, 0.2, h), "timber", uv=1)
    for y in (cy - d / 2, cy, cy + d / 2):
        for sx in (-1, 1):
            mb.box((sx * w / 2, y, z0 + h / 2), (0.2, 0.2, h), "timber", uv=1)
    mb.box((0, cy, z0 + h - 0.1), (w + 0.25, d + 0.25, 0.22), "timber", uv=1)
    # shoji sliding doors with fine lattice and warm glow
    for x in (-1.15, 0.05, 1.25):
        lattice_window(mb, x, fy - 0.03, z0 + 1.5, 1.08, 1.95, cols=4, rows=6)
    lattice_window(mb, -2.45, fy - 0.03, z0 + 1.75, 1.1, 0.9, cols=5, rows=3)
    lattice_window(mb, 2.5, fy - 0.03, z0 + 1.75, 1.1, 0.9, cols=5, rows=3)
    lattice_window(mb, w / 2 + 0.02, cy + 0.6, z0 + 1.75, 1.2, 0.9, axis="x", sign=1, cols=5, rows=3)
    # engawa posts holding the eaves
    for x in (-3.4, 3.4):
        mb.cylinder((x, fy - 1.35, deck_z), (x, fy - 1.35, z0 + h + 0.1), 0.1, 0.09, "timber", segs=10, uv=0.6)
    mb.box((0, fy - 1.35, z0 + h + 0.12), (w + 0.4, 0.16, 0.18), "timber", uv=1)
    # chochin lanterns hanging along the veranda
    for x in (-2.3, 2.3):
        mb.cylinder((x, fy - 1.2, z0 + h + 0.05), (x, fy - 1.2, z0 + h - 0.2), 0.012, 0.012, "timber", segs=5)
        mb.lathe([(0.06, 0.0), (0.17, 0.08), (0.21, 0.26), (0.17, 0.44), (0.06, 0.52)], "chochin", center=(x, fy - 1.2, z0 + h - 0.74), segs=16, uv=0.5)
        for zz in (z0 + h - 0.74, z0 + h - 0.22):
            mb.cylinder((x, fy - 1.2, zz - 0.03), (x, fy - 1.2, zz + 0.03), 0.075, 0.075, "timber", segs=12, uv=0.3)
    # roof
    zr = z0 + h
    thatch_roof(mb, 0, cy, zr + 0.1, w + 1.8, d + 2.6, 2.55, layers=4)
    # gable infill
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.02)
        y0 = cy - d / 2; y1 = cy + d / 2
        a = [mb.bm.verts.new((x - 0.05, y0, zr)), mb.bm.verts.new((x - 0.05, y1, zr)), mb.bm.verts.new((x - 0.05, cy, zr + 2.3))]
        b = [mb.bm.verts.new((x + 0.05, y0, zr)), mb.bm.verts.new((x + 0.05, y1, zr)), mb.bm.verts.new((x + 0.05, cy, zr + 2.3))]
        faces = [mb.bm.faces.new(a), mb.bm.faces.new(list(reversed(b)))]
        for i in range(3):
            j = (i + 1) % 3
            faces.append(mb.bm.faces.new((a[i], a[j], b[j], b[i])))
        bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
        mb._tag(faces, "wood_light", "box", 1.2)
        # gable lattice vent
        lattice_window(mb, x + sx * 0.06, cy, zr + 1.35, 0.9, 0.55, axis="x", sign=sx, cols=5, rows=2)
    # woven bamboo ridge cap
    ridge_z = zr + 0.1 + 2.55
    mb.box((0, cy, ridge_z + 0.12), (w + 2.0, 0.7, 0.36), "thatch", uv=1.0, bevel=0.08)
    mb.cylinder((-w / 2 - 1.05, cy, ridge_z + 0.36), (w / 2 + 1.05, cy, ridge_z + 0.36), 0.13, 0.13, "bamboo", segs=10, uv=0.5)
    for k in range(7):
        x = -3.3 + k * 1.1
        # crossed bamboo pressing poles (umazuka): X pairs straddling the ridge, tied at the crossing
        mb.cylinder((x - 0.10, cy - 0.95, ridge_z - 0.55), (x - 0.10, cy + 0.62, ridge_z + 0.78), 0.05, 0.042, "bamboo", segs=7, uv=0.4)
        mb.cylinder((x + 0.10, cy + 0.95, ridge_z - 0.55), (x + 0.10, cy - 0.62, ridge_z + 0.78), 0.05, 0.042, "bamboo", segs=7, uv=0.4)
        mb.sphere((x, cy, ridge_z + 0.58), 0.075, "rope", seg=8, rings=5)
    # horizontal bamboo ridge binders laid along both slopes below the ridge
    for s_ in (-1, 1):
        mb.cylinder((-w / 2 - 1.0, cy + s_ * 0.62, ridge_z - 0.12), (w / 2 + 1.0, cy + s_ * 0.62, ridge_z - 0.12), 0.06, 0.06, "bamboo", segs=8, uv=0.5)
    # props: bamboo baskets with shoots
    for (bx, by, s) in ((-4.4, -2.3, 1.0), (-4.95, -1.25, 0.8)):
        mb.lathe([(0.0, 0.0), (0.32 * s, 0.0), (0.40 * s, 0.55 * s), (0.36 * s, 0.55 * s), (0.29 * s, 0.05 * s), (0.0, 0.05 * s)], "rope", center=(bx, by, 0), segs=14, uv=0.5)
        for k in range(5):
            a = rng.uniform(0, 6.28); r = rng.uniform(0, 0.18 * s)
            mb.lathe([(0.0, 0), (0.07, 0), (0.05, 0.3), (0.0, 0.48)], "thatch",
                     center=(bx + r * math.cos(a), by + r * math.sin(a), 0.4 * s), segs=8, uv=0.3)
    for k in range(3):
        mb.cylinder((4.0, -2.4, 0.11 + 0.2 * (k // 2)), (5.8, -2.4 + 0.22 * (k % 2), 0.11 + 0.2 * (k // 2)), 0.1, 0.1, "bamboo", segs=8, uv=0.6)
    return mb


# =============================================================== 4. 神無月道場・演武場
def irimoya_gable_caps(mb, cx, cy, z0, w, d, h, sori, ridge_ratio):
    """Gable bargeboards on the two ends of an irimoya roof + gable wall infill."""
    hr = ridge_ratio
    for end in (-1, 1):
        # the hip end slope starts at the ridge end; gable sits where the upper slope meets
        xr = cx + end * hr * w / 2
        # bargeboards: from ridge down both sides of the upper gable, along the hip-end top edge
        for side in (-1, 1):
            pts = []
            for k in range(7):
                t = k / 6 * 0.55
                x = cx + end * (hr + (1 - hr) * t) * (w / 2)
                y = cy + side * t * (d / 2)
                zz = z0 + roof_profile(t, h, sori)
                pts.append((x, y, zz))
            for k in range(len(pts) - 1):
                beam(mb, pts[k], pts[k + 1], 0.12, 0.22, "timber", uv=0.6)
        # gable infill panel (plaster triangle) under the upper roof at the ridge end
        t = 0.5
        x_out = cx + end * (hr + (1 - hr) * t) * (w / 2)
        y_half = t * d / 2
        z_low = z0 + roof_profile(t, h, sori) - 0.05
        a = [mb.bm.verts.new((xr, cy - 0.0, z0 + h)), mb.bm.verts.new((x_out, cy - y_half, z_low)), mb.bm.verts.new((x_out, cy + y_half, z_low))]
        # vertical gable wall at x = xr
        g = [mb.bm.verts.new((xr, cy, z0 + h)), mb.bm.verts.new((xr, cy - hr * d / 2 * 0.9, z0 + roof_profile(0.0, h, sori) - h * 0.0 - 0.0))]
        faces = []
        try:
            tri = [mb.bm.verts.new((xr - end * 0.05, cy, z0 + h + 0.02)),
                   mb.bm.verts.new((xr - end * 0.05, cy - (d / 2) * 0.62, z0 - 0.25)),
                   mb.bm.verts.new((xr - end * 0.05, cy + (d / 2) * 0.62, z0 - 0.25))]
            faces.append(mb.bm.faces.new(tri))
            tri2 = [mb.bm.verts.new((xr + end * 0.05, cy, z0 + h + 0.02)),
                    mb.bm.verts.new((xr + end * 0.05, cy - (d / 2) * 0.62, z0 - 0.25)),
                    mb.bm.verts.new((xr + end * 0.05, cy + (d / 2) * 0.62, z0 - 0.25))]
            faces.append(mb.bm.faces.new(tri2))
            for i in range(3):
                j = (i + 1) % 3
                faces.append(mb.bm.faces.new((tri[i], tri[j], tri2[j], tri2[i])))
        except ValueError:
            pass
        bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
        mb._tag(faces, "plaster", "box", 1.2)


def curtain(mb, x0, x1, y, z_top, drop, mat="cloth_red", folds=8, amp=0.05, segs_z=4):
    nu = folds * 3
    def fn(i, j):
        u = i / nu
        x = x0 + (x1 - x0) * u
        zz = z_top - drop * j / segs_z
        yy = y + amp * math.sin(u * folds * 2 * math.pi) * (0.6 + 0.4 * j / segs_z)
        return Vector((x, yy, zz))
    mb.grid_surface(fn, nu, segs_z, mat, 0.0, 1.0)


def stone_lantern_post(mb, x, y, scale=1.0):
    s = scale
    mb.lathe([(0.0, 0), (0.40 * s, 0), (0.38 * s, 0.14 * s), (0.2 * s, 0.2 * s), (0.16 * s, 0.28 * s)], "granite", center=(x, y, 0), segs=8, uv=0.8)
    mb.lathe([(0.14 * s, 0.28 * s), (0.12 * s, 0.32 * s), (0.12 * s, 1.2 * s), (0.15 * s, 1.25 * s)], "granite", center=(x, y, 0), segs=8, uv=0.8)
    mb.lathe([(0.15 * s, 1.25 * s), (0.38 * s, 1.31 * s), (0.40 * s, 1.41 * s), (0.28 * s, 1.45 * s)], "granite", center=(x, y, 0), segs=8, uv=0.8)
    mb.lathe([(0.0, 1.45 * s), (0.19 * s, 1.45 * s), (0.19 * s, 1.92 * s), (0.0, 1.92 * s)], "washi", center=(x, y, 0), segs=6, uv=0.5)
    for k in range(6):
        a = 2 * math.pi * k / 6 + math.pi / 6
        mb.box((x + 0.24 * s * math.cos(a), y + 0.24 * s * math.sin(a), 1.685 * s), (0.075 * s, 0.075 * s, 0.48 * s), "granite", rot=(0, 0, a), uv=0.5)
    mb.lathe([(0.54 * s, 1.95 * s), (0.56 * s, 2.01 * s), (0.38 * s, 2.13 * s), (0.18 * s, 2.27 * s), (0.0, 2.31 * s)], "granite", center=(x, y, 0), segs=6, uv=0.8)
    mb.lathe([(0.0, 2.29 * s), (0.1 * s, 2.34 * s), (0.1 * s, 2.44 * s), (0.0, 2.54 * s)], "granite", center=(x, y, 0), segs=8, uv=0.4)


def build_dojo_arena():
    mb = MB()
    # white-sand training ground with stone border ring
    mb.cylinder((0, 0, 0), (0, 0, 0.12), 9.0, 9.0, "granite", segs=56, uv=1.5)
    mb.cylinder((0, 0, 0.0), (0, 0, 0.16), 8.6, 8.6, "sand", segs=56, uv=3.0)
    py = 5.2
    # kidan: wide multi-step stone plinth with corner edging
    steps = [(10.6, 6.0, 0.0, 0.26), (10.3, 5.7, 0.26, 0.52), (10.0, 5.4, 0.52, 0.78)]
    for (w, d, za, zb) in steps:
        mb.box((0, py, (za + zb) / 2), (w, d, zb - za), "granite", uv=1.4, bevel=0.025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for (w, d, za, zb) in steps:
                stone_block(mb, (sx * (w / 2 - 0.3), py + sy * (d / 2 - 0.3), (za + zb) / 2), (0.66, 0.66, zb - za + 0.02), 0, "granite", 90, bevel=0.04)
    # grand front stone stairs
    for i in range(4):
        h = 0.78 * (i + 1) / 4
        y = py - 3.0 - 0.4 * (3 - i) - 0.2
        mb.box((0, y, h / 2), (3.6, 0.41, h), "granite", uv=1.2, bevel=0.02)
    for sx in (-1, 1):
        beam(mb, (sx * 2.05, py - 3.0, 0.95), (sx * 2.05, py - 4.65, 0.25), 0.36, 0.3, "granite", uv=1.0)
    z0 = 0.78
    # vermilion pillars with dark metal base collars
    xs = (-4.4, -2.2, 0, 2.2, 4.4)
    for x in xs:
        for y in (py - 2.2, py + 2.2):
            if y < py and abs(x) < 0.1:
                continue
            mb.cylinder((x, y, z0), (x, y, z0 + 3.2), 0.16, 0.15, "vermilion", segs=14, uv=0.8)
            mb.lathe([(0.19, 0.0), (0.20, 0.0), (0.20, 0.22), (0.18, 0.24)], "copper", center=(x, y, z0), segs=14, uv=0.4)
            mb.box((x, y, z0 + 3.12), (0.42, 0.42, 0.16), "timber", uv=0.5)
    # walls
    mb.box((0, py + 2.2, z0 + 1.6), (8.8, 0.12, 3.2), "wood_light", uv=1.5)
    for sx in (-1, 1):
        mb.box((sx * 4.4, py, z0 + 1.6), (0.12, 4.4, 3.2), "plaster", uv=2.0)
        lattice_window(mb, sx * 4.47, py + 0.6, z0 + 1.9, 1.3, 1.0, axis="x", sign=sx, cols=6, rows=3)
    # floor
    mb.box((0, py, z0 + 0.03), (8.7, 4.3, 0.05), "tatami", uv=1.8)
    # header beam, plaque, curtains
    mb.box((0, py - 2.2, z0 + 3.02), (9.2, 0.28, 0.32), "timber", uv=1)
    mb.box((0, py - 2.38, z0 + 2.98), (2.3, 0.08, 0.78), "timber", uv=0.6, bevel=0.02)
    mb.box((0, py - 2.43, z0 + 2.98), (2.1, 0.03, 0.62), "plaque_dojo", uv=1.0)
    for (a, b) in ((-4.3, -1.35), (1.35, 4.3)):
        curtain(mb, a, b, py - 2.36, z0 + 2.86, 0.95, folds=7, amp=0.06)
    # noren over the central entrance below the plaque
    curtain(mb, -1.1, 1.1, py - 2.3, z0 + 2.5, 0.7, mat="cloth", folds=4, amp=0.04)
    # irimoya roof
    zr = z0 + 3.2
    eave_rafters(mb, 0, py, zr + 0.15, 11.6, 7.2, 1.9, 0.7, count_x=24, count_y=14, thick=0.08)
    hip_roof_curved(mb, 0, py, zr + 0.15, 11.6, 7.2, 1.9, sori=0.7, ridge_ratio=0.5, nu=26, nv=12)
    irimoya_gable_caps(mb, 0, py, zr + 0.15, 11.6, 7.2, 1.9, 0.7, 0.5)
    rl = 0.5 * 11.6
    rt = ridge_stack(mb, 0, py, zr + 0.15 + 1.9 - 0.06, rl + 0.4, courses=3, width=0.5)
    for sx in (-1, 1):
        onigawara(mb, (sx * (rl / 2 + 0.22), py, zr + 0.15 + 1.9 - 0.02), (sx, 0), scale=0.9)
    # perimeter stone lantern posts flanking steps and corners
    for (x, y) in ((-2.9, py - 4.3), (2.9, py - 4.3), (-7.6, -6.6), (7.6, -6.6)):
        stone_lantern_post(mb, x, y, 0.95)
    # weapon rack and makiwara kept from the previous version
    rx, ry = -5.6, 0.6
    for sx in (-1, 1):
        mb.box((rx + sx * 1.1, ry, 0.16 + 0.8), (0.12, 0.5, 1.6), "timber", uv=1)
    mb.box((rx, ry, 0.16 + 1.45), (2.4, 0.14, 0.1), "timber", uv=1)
    mb.box((rx, ry, 0.16 + 0.55), (2.4, 0.3, 0.08), "timber", uv=1)
    for k in range(6):
        x = rx - 0.9 + k * 0.36
        mb.cylinder((x, ry - 0.02, 0.2), (x + 0.05, ry + 0.02, 1.75), 0.035, 0.028, "wood_light", segs=8, uv=0.5)
    dx, dy = 5.6, 0.4
    mb.box((dx, dy, 0.16 + 0.95), (0.22, 0.18, 1.9), "timber", uv=1)
    mb.box((dx, dy - 0.12, 0.16 + 1.45), (0.26, 0.08, 0.7), "rope", uv=0.5)
    return mb
