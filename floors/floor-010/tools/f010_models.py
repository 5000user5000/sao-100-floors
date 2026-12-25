"""Floor 10 (和風竹林與武士之城) model builders. Each build_* returns an MB."""
import math
import random
from mathutils import Vector, Matrix
from f010_mesh import MB


# =============================================================== helpers
def frustum(mb, center, bottom, top, height, mat, uv=1.0, rot_z=0.0):
    """Truncated rectangular pyramid: bottom/top = (sx, sy). Base at center.z."""
    import bmesh
    cx, cy, cz = center
    bx, by = bottom[0] / 2, bottom[1] / 2
    tx, ty = top[0] / 2, top[1] / 2
    pts = [(-bx, -by, 0), (bx, -by, 0), (bx, by, 0), (-bx, by, 0),
           (-tx, -ty, height), (tx, -ty, height), (tx, ty, height), (-tx, ty, height)]
    R = Matrix.Rotation(rot_z, 3, 'Z')
    vs = [mb.bm.verts.new(Vector((cx, cy, cz)) + R @ Vector(p)) for p in pts]
    quads = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    faces = [mb.bm.faces.new([vs[i] for i in q]) for q in quads]
    bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
    mb._tag(faces, mat, "box", uv)
    return faces


def beam_between(mb, a, b, w, h, mat, uv=1.0):
    a = Vector(a); b = Vector(b)
    d = b - a
    L = d.length
    rot = Vector((1, 0, 0)).rotation_difference(d.normalized()).to_euler()
    return mb.box((a + b) / 2, (L, w, h), mat, rot=(rot.x, rot.y, rot.z), uv=uv)


def timber_frame_walls(mb, cx, cy, z0, w, d, h, post=0.22, bays_x=4, bays_y=3, plaster="plaster", timber="timber"):
    """White plaster box framed by dark posts and horizontal beams."""
    mb.box((cx, cy, z0 + h / 2), (w - 0.06, d - 0.06, h), plaster, uv=2.0)
    for i in range(bays_x + 1):
        x = cx - w / 2 + w * i / bays_x
        for sy in (-1, 1):
            mb.box((x, cy + sy * d / 2, z0 + h / 2), (post, post, h), timber, uv=1.0)
    for j in range(1, bays_y):
        y = cy - d / 2 + d * j / bays_y
        for sx in (-1, 1):
            mb.box((cx + sx * w / 2, y, z0 + h / 2), (post, post, h), timber, uv=1.0)
    for zz in (z0 + 0.08, z0 + h * 0.5, z0 + h - 0.08):
        mb.box((cx, cy, zz), (w + post * 0.6, d + post * 0.6, 0.16), timber, uv=1.0)


def window(mb, x, y, z, w, h, axis="y", frame="timber"):
    """Dark lattice window on a wall facing +-Y (axis y) or +-X."""
    if axis == "y":
        mb.box((x, y, z), (w, 0.06, h), "timber", uv=1.0)
        mb.box((x, y + math.copysign(0.02, y), z), (w * 0.86, 0.05, h * 0.84), "washi", uv=1.0)
        for k in range(1, 4):
            mb.box((x - w * 0.43 + w * 0.86 * k / 4, y + math.copysign(0.05, y), z), (0.04, 0.03, h * 0.84), frame, uv=1.0)
        mb.box((x, y + math.copysign(0.05, y), z), (w * 0.86, 0.03, 0.04), frame, uv=1.0)
    else:
        mb.box((x, y, z), (0.06, w, h), "timber", uv=1.0)
        mb.box((x + math.copysign(0.02, x), y, z), (0.05, w * 0.86, h * 0.84), "washi", uv=1.0)
        for k in range(1, 4):
            mb.box((x + math.copysign(0.05, x), y - w * 0.43 + w * 0.86 * k / 4, z), (0.03, 0.04, h * 0.84), frame, uv=1.0)


def stone_steps(mb, cx, y_front, z_top, width, n, mat="granite", depth=0.42):
    for i in range(n):
        h = z_top * (i + 1) / n
        y = y_front - depth * (n - 1 - i) - depth / 2
        mb.box((cx, y, h / 2), (width, depth, h), mat, uv=1.2)


def rock(mb, center, scale, mat="granite", seed=0, subdiv=2):
    import bmesh
    rng = random.Random(seed)
    before = set(mb.bm.faces)
    res = bmesh.ops.create_icosphere(mb.bm, subdivisions=subdiv, radius=1.0)
    for v in res["verts"]:
        k = 1.0 + rng.uniform(-0.18, 0.18)
        v.co = Vector((v.co.x * scale[0] * k, v.co.y * scale[1] * k, v.co.z * scale[2] * k)) + Vector(center)
        if v.co.z < 0.0:
            v.co.z = 0.0
    faces = mb._new_faces_from(before)
    mb._tag(faces, mat, "box", 1.5)
    for f in faces:
        f.smooth = False
    return faces


# =============================================================== 武士之城
def build_samurai_castle():
    mb = MB()
    # ishigaki foundation (slightly battered)
    frustum(mb, (0, 0, 0), (15.0, 12.6), (13.6, 11.2), 2.6, "ishigaki", uv=2.2)
    mb.box((0, 0, 2.66), (13.9, 11.5, 0.14), "granite", uv=1.5)
    z = 2.73
    # tier 1
    timber_frame_walls(mb, 0, 0, z, 11.6, 9.2, 3.4, bays_x=5, bays_y=4)
    for x in (-3.5, 0, 3.5):
        window(mb, x, -4.62, z + 1.9, 1.3, 1.2)
    for x in (-3.6, 3.6):
        window(mb, x, 4.62, z + 1.9, 1.3, 1.2)
    for y in (-2.2, 2.2):
        window(mb, 5.82, y, z + 1.9, 1.3, 1.2, axis="x")
        window(mb, -5.82, y, z + 1.9, 1.3, 1.2, axis="x")
    # entrance door (front = -Y)
    mb.box((0, -4.66, z + 1.35), (2.2, 0.1, 2.7), "timber", uv=1.0)
    mb.box((0, -4.72, z + 1.3), (1.8, 0.06, 2.5), "wood_light", uv=1.0)
    # tier-1 roof with eave brackets
    zr1 = z + 3.4
    mb.box((0, 0, zr1 + 0.1), (12.6, 10.2, 0.2), "timber", uv=1.0)
    mb.hip_roof(0, 0, zr1 + 0.2, 14.6, 12.2, 2.3, "kawara", ridge_ratio=0.42, nu=18, nv=10, uv=1.4)
    # tier 2
    z2 = zr1 + 1.55
    timber_frame_walls(mb, 0, 0, z2, 8.6, 6.6, 2.9, bays_x=4, bays_y=3)
    for x in (-2.4, 0, 2.4):
        window(mb, x, -3.32, z2 + 1.6, 1.1, 1.0)
        window(mb, x, 3.32, z2 + 1.6, 1.1, 1.0)
    zr2 = z2 + 2.9
    mb.box((0, 0, zr2 + 0.1), (9.6, 7.6, 0.2), "timber", uv=1.0)
    mb.hip_roof(0, 0, zr2 + 0.1, 11.2, 9.2, 2.0, "kawara", ridge_ratio=0.4, nu=16, nv=9, uv=1.4)
    # tier 3 (top)
    z3 = zr2 + 1.35
    timber_frame_walls(mb, 0, 0, z3, 5.8, 4.4, 2.5, bays_x=3, bays_y=2)
    window(mb, 0, -2.22, z3 + 1.4, 1.2, 1.0)
    window(mb, 0, 2.22, z3 + 1.4, 1.2, 1.0)
    # balcony rail around tier 3
    for sy in (-1, 1):
        mb.box((0, sy * 3.25, z3 + 0.55), (6.6, 0.08, 0.08), "vermilion", uv=1)
        for x in (-3.2, -1.6, 0, 1.6, 3.2):
            mb.box((x, sy * 3.25, z3 + 0.3), (0.08, 0.08, 0.6), "vermilion", uv=1)
    zr3 = z3 + 2.5
    top_ridge_z = zr3 + 0.15 + 1.9
    mb.hip_roof(0, 0, zr3 + 0.15, 8.2, 6.8, 1.9, "kawara", ridge_ratio=0.36, nu=14, nv=8, uv=1.4)
    rl = 0.36 * 8.2
    mb.ridge_cap(0, 0, top_ridge_z - 0.05, rl + 0.6, "kawara", width=0.42, height=0.3)
    for sx in (-1, 1):
        # shachi-like ridge ornaments
        mb.box((sx * (rl / 2 + 0.25), 0, top_ridge_z + 0.45), (0.22, 0.3, 0.8), "bronze", uv=0.6, rot=(0, sx * -0.35, 0))
    # entrance stair up the ishigaki
    stone_steps(mb, 0, -6.3, 2.73, 3.2, 8, depth=0.4)
    # stone lanterns flanking the stair
    return mb


# =============================================================== 鳥居
def kasagi_curve(mb, length, y0, z0, depth, thick, mat, rise=0.35, segs=16):
    """Curved top beam: extruded profile along X with ends sweeping upward."""
    import bmesh
    rings = []
    for i in range(segs + 1):
        s = -1 + 2 * i / segs
        x = s * length / 2
        z = z0 + rise * abs(s) ** 3
        dz = rise * 3 * abs(s) ** 2 / (length / 2) * (1 if s >= 0 else -1)
        ang = math.atan(dz)
        # cross-section rectangle in YZ, tilted with slope
        cs = []
        for (yy, zz) in ((-depth / 2, 0), (depth / 2, 0), (depth / 2 * 0.8, thick), (-depth / 2 * 0.8, thick)):
            zz2 = zz * math.cos(ang)
            xx = -zz * math.sin(ang)
            cs.append(mb.bm.verts.new((x + xx, y0 + yy, z + zz2)))
        rings.append(cs)
    faces = []
    for k in range(segs):
        for j in range(4):
            j2 = (j + 1) % 4
            faces.append(mb.bm.faces.new((rings[k][j], rings[k][j2], rings[k + 1][j2], rings[k + 1][j])))
    faces.append(mb.bm.faces.new(list(reversed(rings[0]))))
    faces.append(mb.bm.faces.new(rings[-1]))
    bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
    mb._tag(faces, mat, "box", 1.0)


def build_torii(steel_base=True):
    mb = MB()
    span = 4.2
    H = 5.2
    for sx in (-1, 1):
        x = sx * span / 2
        if steel_base:
            # riveted steel anchor base (鋼鐵鉚接基座)
            mb.cylinder((x, 0, 0), (x, 0, 0.18), 0.52, 0.5, "granite", segs=20, uv=1.0)
            mb.cylinder((x, 0, 0.18), (x, 0, 1.05), 0.40, 0.38, "steel", segs=20, uv=0.8)
            for k in range(8):
                a = 2 * math.pi * k / 8
                for zz in (0.34, 0.9):
                    mb.sphere((x + 0.395 * math.cos(a), 0.395 * math.sin(a), zz), 0.045, "steel", seg=8, rings=5)
            mb.cylinder((x, 0, 1.05), (x, 0, 1.2), 0.42, 0.40, "steel", segs=20, uv=0.8)
            zb = 1.2
        else:
            mb.cylinder((x, 0, 0), (x, 0, 0.5), 0.42, 0.38, "granite", segs=20)
            zb = 0.5
        mb.cylinder((x, 0, zb - 0.02), (x, 0, H), 0.30, 0.25, "vermilion", segs=20, uv=1.0)
    # nuki (penetrating tie beam)
    mb.box((0, 0, H - 1.25), (span + 1.5, 0.26, 0.34), "vermilion", uv=1.0, bevel=0.02)
    # gakuzuka centre strut
    mb.box((0, 0, H - 0.62), (0.3, 0.22, 0.95), "vermilion", uv=1.0)
    mb.box((0, -0.13, H - 0.62), (0.24, 0.04, 0.62), "timber", uv=0.5)  # plaque
    # shimaki
    mb.box((0, 0, H + 0.12), (span + 2.0, 0.5, 0.24), "vermilion", uv=1.0)
    kasagi_curve(mb, span + 2.6, 0, H + 0.24, 0.66, 0.32, "vermilion", rise=0.42)
    # bronze caps on pillar tops hidden; small bronze fittings at nuki ends
    return mb


# =============================================================== 演武場
def build_dojo_arena():
    mb = MB()
    # white-sand training ground disc with stone border
    mb.cylinder((0, 0, 0), (0, 0, 0.12), 9.0, 9.0, "granite", segs=48, uv=1.5)
    mb.cylinder((0, 0, 0.0), (0, 0, 0.16), 8.6, 8.6, "sand", segs=48, uv=3.0)
    # raised timber platform (dojo) at the back
    py = 5.2
    mb.box((0, py, 0.35), (9.6, 5.0, 0.7), "ishigaki", uv=2.0)
    mb.box((0, py, 0.76), (10.0, 5.4, 0.12), "wood_light", uv=1.2)
    z0 = 0.82
    # posts
    for x in (-4.4, -2.2, 0, 2.2, 4.4):
        for y in (py - 2.2, py + 2.2):
            mb.box((x, y, z0 + 1.6), (0.24, 0.24, 3.2), "timber", uv=1.0)
    # back wall + side walls, open front
    mb.box((0, py + 2.2, z0 + 1.6), (8.8, 0.12, 3.2), "wood_light", uv=1.5)
    for sx in (-1, 1):
        mb.box((sx * 4.4, py, z0 + 1.6), (0.12, 4.4, 3.2), "plaster", uv=2.0)
    # front header beam and hanging noren-like board
    mb.box((0, py - 2.2, z0 + 3.05), (9.2, 0.26, 0.3), "timber", uv=1)
    mb.box((0, py - 2.36, z0 + 2.55), (1.6, 0.05, 0.7), "cloth", uv=1)
    # floor boards inside
    mb.box((0, py, z0 + 0.02), (8.7, 4.3, 0.04), "tatami", uv=1.8)
    # roof
    zr = z0 + 3.2
    mb.hip_roof(0, py, zr + 0.1, 11.6, 7.2, 1.9, "kawara", ridge_ratio=0.5, nu=16, nv=8, uv=1.4)
    mb.ridge_cap(0, py, zr + 0.1 + 1.9 - 0.05, 0.5 * 11.6 + 0.5, "kawara")
    # steps to platform
    for i in range(3):
        mb.box((0, py - 2.7 - 0.2 - i * 0.38, 0.82 - 0.27 * (i + 1) + 0.1), (2.6, 0.38, 0.2 + 0.0), "granite", uv=1)
    # weapon rack with bokken on the sand, left
    rx, ry = -5.6, 0.6
    for sx in (-1, 1):
        mb.box((rx + sx * 1.1, ry, 0.16 + 0.8), (0.12, 0.5, 1.6), "timber", uv=1)
    mb.box((rx, ry, 0.16 + 1.45), (2.4, 0.14, 0.1), "timber", uv=1)
    mb.box((rx, ry, 0.16 + 0.55), (2.4, 0.3, 0.08), "timber", uv=1)
    for k in range(6):
        x = rx - 0.9 + k * 0.36
        mb.cylinder((x, ry - 0.02, 0.2), (x + 0.05, ry + 0.02, 1.75), 0.035, 0.028, "wood_light", segs=8, uv=0.5)
    # practice dummy (makiwara) right
    dx, dy = 5.6, 0.4
    mb.box((dx, dy, 0.16 + 0.95), (0.22, 0.18, 1.9), "timber", uv=1)
    mb.box((dx, dy - 0.12, 0.16 + 1.45), (0.26, 0.08, 0.7), "rope", uv=0.5)
    mb.box((dx, dy + 0.35, 0.2), (0.18, 0.9, 0.12), "timber", uv=1, rot=(0.0, 0, 0))
    # taiko on a stand near the platform
    tx, ty = 3.4, 2.2
    for sx in (-1, 1):
        mb.box((tx + sx * 0.55, ty, 0.16 + 0.45), (0.1, 0.1, 0.9), "vermilion", uv=1)
    mb.cylinder((tx, ty - 0.35, 1.25), (tx, ty + 0.35, 1.25), 0.48, 0.48, "cloth_red", segs=20, uv=1)
    mb.cylinder((tx, ty - 0.37, 1.25), (tx, ty - 0.34, 1.25), 0.5, 0.5, "wood_light", segs=20, uv=1)
    mb.cylinder((tx, ty + 0.34, 1.25), (tx, ty + 0.37, 1.25), 0.5, 0.5, "wood_light", segs=20, uv=1)
    return mb


# =============================================================== 筍芽村
def build_takenoko_minka():
    mb = MB()
    # stone footing
    mb.box((0, 0.3, 0.2), (7.6, 5.8, 0.4), "granite", uv=1.4)
    z0 = 0.4
    w, d, h = 6.8, 5.0, 2.7
    # walls: lower boards + plaster
    mb.box((0, 0.3, z0 + h / 2), (w, d, h), "plaster", uv=2.0)
    mb.box((0, 0.3, z0 + 0.45), (w + 0.05, d + 0.05, 0.9), "wood_light", uv=1.2)
    for x in (-w / 2, -w / 4, 0, w / 4, w / 2):
        for sy in (-1, 1):
            mb.box((x, 0.3 + sy * d / 2, z0 + h / 2), (0.18, 0.18, h), "timber", uv=1)
    for y in (-d / 2 + 0.3, 0.3, d / 2 + 0.3):
        for sx in (-1, 1):
            mb.box((sx * w / 2, y, z0 + h / 2), (0.18, 0.18, h), "timber", uv=1)
    mb.box((0, 0.3, z0 + h - 0.1), (w + 0.2, d + 0.2, 0.2), "timber", uv=1)
    # sliding doors & windows on front (-Y)
    fy = 0.3 - d / 2 - 0.02
    for x in (-1.0, 0.1):
        mb.box((x, fy, z0 + 1.45), (1.05, 0.06, 1.9), "timber", uv=1)
        mb.box((x, fy - 0.02, z0 + 1.5), (0.9, 0.04, 1.7), "washi", uv=1)
        for k in range(1, 3):
            mb.box((x - 0.45 + 0.9 * k / 3, fy - 0.05, z0 + 1.5), (0.03, 0.02, 1.7), "timber", uv=1)
        for k in range(1, 4):
            mb.box((x, fy - 0.05, z0 + 0.65 + 1.7 * k / 4), (0.9, 0.02, 0.03), "timber", uv=1)
    window(mb, 2.2, fy, z0 + 1.7, 1.2, 0.9)
    window(mb, -2.3, fy, z0 + 1.7, 1.2, 0.9)
    # engawa veranda
    mb.box((0, fy - 0.55, z0 + 0.12), (w + 0.2, 1.0, 0.1), "wood_light", uv=1.0)
    for x in (-3.2, 3.2):
        mb.box((x, fy - 0.95, z0 / 2 + 0.05), (0.16, 0.16, z0 + 0.1), "timber", uv=1)
    # steep thatched roof (gable) with ridge
    zr = z0 + h
    mb.gable_roof(0, 0.3, zr + 0.05, w + 1.6, d + 1.8, 2.6, "thatch", flare=0.25, nu=12, nv=8, thickness=0.28, uv=1.6)
    # gable end infill (triangular plaster) both sides
    gx = w / 2
    tri = [(-(d + 0.1) / 2 + 0.0, 0), ((d + 0.1) / 2, 0), (0, 2.35)]
    # prism expects XZ polygon; gable is in YZ -> build manually via prism rotated: use prism on XZ then rotate by swapping
    for sx in (-1, 1):
        import bmesh
        y0 = 0.3 - d / 2; y1 = 0.3 + d / 2
        x = sx * (w / 2 - 0.02)
        a = [mb.bm.verts.new((x - 0.05, y0, zr)), mb.bm.verts.new((x - 0.05, y1, zr)), mb.bm.verts.new((x - 0.05, 0.3, zr + 2.35))]
        b = [mb.bm.verts.new((x + 0.05, y0, zr)), mb.bm.verts.new((x + 0.05, y1, zr)), mb.bm.verts.new((x + 0.05, 0.3, zr + 2.35))]
        faces = [mb.bm.faces.new(a), mb.bm.faces.new(list(reversed(b)))]
        for i in range(3):
            j = (i + 1) % 3
            faces.append(mb.bm.faces.new((a[i], a[j], b[j], b[i])))
        bmesh.ops.recalc_face_normals(mb.bm, faces=faces)
        mb._tag(faces, "wood_light", "box", 1.2)
    mb.box((0, 0.3, zr + 2.6 + 0.2), (w + 1.8, 0.55, 0.45), "thatch", uv=1.2, bevel=0.05)
    for k in range(5):
        mb.cylinder((-2.4 + k * 1.2, 0.3 - 0.45, zr + 2.75), (-2.4 + k * 1.2, 0.3 + 0.45, zr + 2.75), 0.09, 0.09, "bamboo", segs=8, uv=0.5)
    # rustic props: bamboo baskets with shoots, stacked bamboo
    for (bx, by, s) in ((-4.3, -2.2, 1.0), (-4.9, -1.2, 0.8)):
        mb.lathe([(0.0, 0.0), (0.32 * s, 0.0), (0.40 * s, 0.55 * s), (0.36 * s, 0.55 * s), (0.29 * s, 0.05 * s), (0.0, 0.05 * s)], "rope", center=(bx, by, 0), segs=14, uv=0.5)
        rng = random.Random(int(bx * 10))
        for k in range(5):
            a = rng.uniform(0, 6.28); r = rng.uniform(0, 0.18 * s)
            mb.cylinder((bx + r * math.cos(a), by + r * math.sin(a), 0.4 * s), (bx + r * math.cos(a) + 0.03, by + r * math.sin(a), 0.4 * s + rng.uniform(0.35, 0.55)), 0.07, 0.02, "bamboo", segs=8, uv=0.4)
    for k in range(4):
        mb.cylinder((4.0, -2.6 + 0.0, 0.12 + 0.11 * (k // 2) * 2), (5.8, -2.6, 0.12 + 0.11 * (k // 2) * 2), 0.1, 0.1, "bamboo", segs=8, uv=0.6)
    return mb


def build_village_well():
    mb = MB()
    mb.lathe([(0.0, 0.0), (0.85, 0.0), (0.85, 0.8), (0.68, 0.8), (0.68, 0.1), (0.0, 0.1)], "granite", segs=20, uv=1.0)
    for sx in (-1, 1):
        mb.cylinder((sx * 0.95, 0, 0), (sx * 0.95, 0, 2.5), 0.09, 0.08, "timber", segs=10, uv=0.6)
    mb.gable_roof(0, 0, 2.5, 2.6, 2.0, 0.6, "kawara", flare=0.3, nu=8, nv=5, thickness=0.08, uv=1.0)
    mb.cylinder((0, 0, 2.05), (-0.0, 0, 2.05), 0.01, 0.01, "timber", segs=4)
    mb.cylinder((-0.85, 0, 2.1), (0.85, 0, 2.1), 0.06, 0.06, "wood_light", segs=8, uv=0.5)
    mb.cylinder((0, 0, 2.1), (0, 0, 1.1), 0.015, 0.015, "rope", segs=5)
    mb.lathe([(0.0, 0.0), (0.16, 0.0), (0.2, 0.26), (0.17, 0.26), (0.14, 0.03), (0, 0.03)], "wood_light", center=(0, 0, 0.85), segs=12, uv=0.4)
    return mb


# =============================================================== 聽風崖
def build_wind_cliff():
    mb = MB()
    # cliff rock mass: stacked displaced rocks, flat-ish top
    rock(mb, (0, 0.6, 1.3), (4.6, 3.8, 1.6), "granite", seed=3, subdiv=3)
    rock(mb, (-2.6, -1.2, 0.8), (2.2, 2.0, 1.0), "granite", seed=5, subdiv=2)
    rock(mb, (2.8, -0.8, 0.7), (2.0, 1.8, 0.9), "granite", seed=7, subdiv=2)
    rock(mb, (0.4, 1.2, 2.6), (3.6, 2.8, 0.7), "granite", seed=9, subdiv=3)
    top = 3.05
    # flatten: add a stone terrace slab on top
    mb.cylinder((0, 0.8, top - 0.25), (0, 0.8, top), 3.1, 3.0, "granite", segs=28, uv=1.5)
    # unnamed sword mound (無名劍塚): stone cairn + upright blade
    mx, my = -1.3, 0.4
    rock(mb, (mx, my, top + 0.25), (0.9, 0.8, 0.35), "granite", seed=11, subdiv=2)
    rock(mb, (mx, my, top + 0.62), (0.6, 0.55, 0.28), "granite", seed=12, subdiv=2)
    mb.box((mx, my, top + 1.35), (0.07, 0.025, 1.3), "steel", uv=0.5, rot=(0, 0, 0.3))
    mb.box((mx, my, top + 0.78), (0.26, 0.08, 0.04), "bronze", uv=0.3, rot=(0, 0, 0.3))
    # sacred stone stele with shimenawa
    sx0, sy0 = 1.4, 1.4
    mb.box((sx0, sy0, top + 0.12), (1.0, 0.7, 0.24), "granite", uv=1)
    mb.box((sx0, sy0, top + 1.0), (0.62, 0.3, 1.6), "granite", uv=1, bevel=0.03)
    mb.lathe([(0.36, 0), (0.36, 0.06), (0.0, 0.2)], "rope", center=(sx0, sy0, top + 1.45), segs=16, uv=0.4)
    # shimenawa ring around stele
    pts = []
    for k in range(25):
        a = 2 * math.pi * k / 24
        pts.append((sx0 + 0.42 * math.cos(a), sy0 + 0.3 * math.sin(a), top + 1.42 + 0.03 * math.sin(3 * a)))
    mb.tube(pts, [0.06] * len(pts), "rope", segs=6, uv=0.4, cap=False)
    for k in range(4):
        a = math.pi * (0.15 + 0.7 * k / 3) + math.pi
        px = sx0 + 0.42 * math.cos(a); pyy = sy0 + 0.3 * math.sin(a)
        mb.box((px, pyy, top + 1.22), (0.1, 0.02, 0.32), "washi", uv=0.3, rot=(0, 0, a))
    # wind-chime shrine pavilion
    px, py = 0.2, -0.9
    for dx in (-0.9, 0.9):
        for dy in (-0.7, 0.7):
            mb.cylinder((px + dx, py + dy, top), (px + dx, py + dy, top + 2.3), 0.09, 0.08, "vermilion", segs=10, uv=0.6)
    mb.hip_roof(px, py, top + 2.3, 2.8, 2.4, 0.8, "kawara", ridge_ratio=0.3, nu=10, nv=6, thickness=0.08, uv=1.0)
    mb.box((px, py, top + 2.22), (2.0, 1.6, 0.1), "timber", uv=1)
    # wind chimes (風鈴) hanging from the eaves
    for k, (dx, dy) in enumerate(((-0.6, -0.75), (0.0, -0.85), (0.6, -0.75), (-0.95, 0.0), (0.95, 0.0))):
        x = px + dx; y = py + dy
        mb.cylinder((x, y, top + 2.3), (x, y, top + 2.05), 0.008, 0.008, "rope", segs=4)
        mb.lathe([(0.0, 0.12), (0.09, 0.1), (0.11, 0.0), (0.1, 0.0)], "bronze", center=(x, y, top + 1.92), segs=12, uv=0.3)
        mb.box((x, y, top + 1.7), (0.05, 0.01, 0.26), "cloth_red", uv=0.3)
    return mb


# =============================================================== 石燈籠
def build_stone_lantern():
    mb = MB()
    mb.lathe([(0.0, 0), (0.46, 0), (0.44, 0.16), (0.22, 0.22), (0.18, 0.3)], "granite", segs=8, uv=0.8)
    mb.lathe([(0.15, 0.3), (0.13, 0.34), (0.13, 1.25), (0.16, 1.3)], "granite", segs=8, uv=0.8)
    mb.lathe([(0.16, 1.3), (0.40, 1.36), (0.42, 1.46), (0.30, 1.5)], "granite", segs=8, uv=0.8)
    # fire box with openings: 6 posts + glowing paper core
    mb.lathe([(0.0, 1.5), (0.2, 1.5), (0.2, 1.98), (0.0, 1.98)], "washi", segs=6, uv=0.5)
    for k in range(6):
        a = 2 * math.pi * k / 6 + math.pi / 6
        mb.box((0.25 * math.cos(a), 0.25 * math.sin(a), 1.74), (0.08, 0.08, 0.5), "granite", rot=(0, 0, a), uv=0.5)
    mb.lathe([(0.30, 1.98), (0.34, 2.02)], "granite", segs=6, uv=0.5)
    # roof (hexagonal, flared) + jewel
    mb.lathe([(0.56, 2.02), (0.58, 2.08), (0.40, 2.2), (0.2, 2.34), (0.0, 2.38)], "granite", segs=6, uv=0.8)
    for k in range(6):
        a = 2 * math.pi * k / 6
        mb.sphere((0.56 * math.cos(a), 0.56 * math.sin(a), 2.1), 0.06, "granite", seg=8, rings=5)
    mb.lathe([(0.0, 2.36), (0.1, 2.4), (0.11, 2.5), (0.06, 2.58), (0.0, 2.62)], "granite", segs=8, uv=0.4)
    return mb


# =============================================================== 竹林
def culm(mb, x, y, height, r, lean=(0, 0), seed=0, leaf_mat="bamboo_leaf", leaf_scale=1.0):
    rng = random.Random(seed)
    segs_h = max(4, int(height / 0.55))
    pts = []
    radii = []
    for k in range(segs_h + 1):
        t = k / segs_h
        pts.append(Vector((x + lean[0] * t * t, y + lean[1] * t * t, height * t)))
        radii.append(r * (1 - 0.35 * t))
    mb.tube(pts, radii, "bamboo", segs=9, uv=0.6)
    # node rings
    node_gap = 0.5 * rng.uniform(0.9, 1.1)
    z = node_gap
    while z < height - 0.2:
        t = z / height
        cx = x + lean[0] * t * t; cy = y + lean[1] * t * t
        rr = r * (1 - 0.35 * t)
        mb.cylinder((cx, cy, z - 0.025), (cx, cy, z + 0.025), rr * 1.12, rr * 1.12, "bamboo", segs=9, uv=0.4)
        z += node_gap
    # branches + leaf clusters in upper part
    for k in range(7):
        t = rng.uniform(0.55, 0.98)
        cx = x + lean[0] * t * t; cy = y + lean[1] * t * t; cz = height * t
        a = rng.uniform(0, 2 * math.pi)
        L = rng.uniform(0.7, 1.4) * (1.1 - 0.4 * t)
        end = Vector((cx + math.cos(a) * L, cy + math.sin(a) * L, cz + L * rng.uniform(0.1, 0.5)))
        mb.tube([Vector((cx, cy, cz)), (Vector((cx, cy, cz)) + end) / 2 + Vector((0, 0, 0.05)), end], [r * 0.25, r * 0.18, r * 0.1], "bamboo", segs=5, uv=0.4)
        for m in range(3):
            aa = a + rng.uniform(-0.9, 0.9)
            dirv = Vector((math.cos(aa), math.sin(aa), rng.uniform(-0.35, 0.15)))
            mb.leaf_card(end, dirv, rng.uniform(0.7, 1.0) * leaf_scale, rng.uniform(0.8, 1.2) * leaf_scale, leaf_mat, roll=rng.uniform(-0.6, 0.6))
    # crown
    top = pts[-1]
    for m in range(5):
        aa = rng.uniform(0, 2 * math.pi)
        mb.leaf_card(top - Vector((0, 0, 0.3 * leaf_scale)), Vector((math.cos(aa), math.sin(aa), 0.35)), 0.9 * leaf_scale, 1.1 * leaf_scale, leaf_mat, roll=rng.uniform(-0.5, 0.5))


def build_bamboo_grove():
    mb = MB()
    rng = random.Random(10)
    # soil mound
    mb.lathe([(0.0, 0.0), (1.9, 0.0), (1.7, 0.12), (1.1, 0.22), (0.0, 0.26)], "soil", segs=24, uv=1.5)
    specs = [(0, 0, 9.5, 0.11), (0.55, 0.3, 8.6, 0.10), (-0.5, 0.35, 10.2, 0.12), (0.2, -0.55, 7.8, 0.09),
             (-0.35, -0.5, 9.0, 0.10), (0.9, -0.25, 6.9, 0.08), (-0.95, -0.1, 8.2, 0.09), (0.1, 0.85, 7.2, 0.08)]
    for i, (x, y, h, r) in enumerate(specs):
        culm(mb, x, y, h, r, lean=(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5)), seed=i)
    # shoots (筍)
    for i, (x, y) in enumerate(((1.2, 0.6), (-1.3, 0.7), (0.7, -1.1), (-0.6, -1.2))):
        hh = rng.uniform(0.45, 0.8)
        mb.lathe([(0.0, 0), (0.13, 0), (0.11, hh * 0.5), (0.05, hh * 0.9), (0.0, hh)], "thatch", center=(x, y, 0.1), segs=9, uv=0.4)
    rock(mb, (1.45, -0.5, 0.18), (0.45, 0.35, 0.25), "granite", seed=21)
    rock(mb, (-1.5, -0.6, 0.15), (0.4, 0.35, 0.22), "granite", seed=22)
    return mb


def build_bamboo_shoots():
    mb = MB()
    mb.lathe([(0.0, 0), (0.9, 0), (0.8, 0.08), (0.0, 0.12)], "soil", segs=18, uv=1.0)
    rng = random.Random(4)
    for i, (x, y, hh) in enumerate(((0, 0, 0.9), (0.35, 0.2, 0.6), (-0.3, 0.25, 0.7), (0.1, -0.35, 0.5), (-0.4, -0.2, 0.4))):
        mb.lathe([(0.0, 0), (0.15, 0), (0.13, hh * 0.45), (0.06, hh * 0.85), (0.0, hh)], "thatch", center=(x, y, 0.05), segs=10, uv=0.4)
        for k in range(3):
            z = hh * (0.25 + 0.22 * k)
            mb.leaf_card((x, y, z), (rng.uniform(-1, 1), rng.uniform(-1, 1), 0.6), 0.18, 0.3, "bamboo_leaf")
    return mb


# =============================================================== props
def build_nobori_banner():
    mb = MB()
    mb.lathe([(0.0, 0), (0.36, 0), (0.34, 0.18), (0.0, 0.2)], "granite", segs=12, uv=0.6)
    mb.cylinder((0, 0, 0.15), (0, 0, 5.2), 0.06, 0.045, "timber", segs=10, uv=0.6)
    mb.cylinder((0, 0, 4.95), (1.05, 0, 4.95), 0.035, 0.03, "timber", segs=8, uv=0.5)
    mb.sphere((0, 0, 5.25), 0.08, "bronze", seg=10, rings=6)
    # cloth with slight wave
    def fn(i, j):
        u = i / 6; v = j / 10
        x = 0.08 + u * 0.9
        y = 0.06 * math.sin(u * 5.0 + v * 2.0) * (0.3 + 0.7 * u)
        z = 4.9 - v * 3.6
        return Vector((x, y, z))
    mb.grid_surface(fn, 6, 10, "cloth_red", 0.0, 1.0)
    # sleeve along pole edge
    mb.cylinder((0.08, 0, 1.3), (0.08, 0, 4.92), 0.05, 0.05, "cloth_red", segs=8, uv=0.5)
    return mb


def build_takegaki_fence():
    mb = MB()
    L = 4.0
    n = 22
    for k in range(n):
        x = -L / 2 + L * (k + 0.5) / n
        h = 1.5 + 0.02 * (k % 3)
        mb.cylinder((x, 0, 0), (x, 0, h), 0.055, 0.05, "bamboo", segs=8, uv=0.5)
    for sx in (-1, 1):
        mb.cylinder((sx * (L / 2 + 0.08), 0, 0), (sx * (L / 2 + 0.08), 0, 1.75), 0.09, 0.085, "timber", segs=10, uv=0.6)
        mb.sphere((sx * (L / 2 + 0.08), 0, 1.78), 0.1, "timber", seg=8, rings=5)
    for z in (0.45, 1.2):
        mb.cylinder((-L / 2 - 0.1, -0.08, z), (L / 2 + 0.1, -0.08, z), 0.06, 0.06, "bamboo", segs=8, uv=0.5)
        for k in range(7):
            x = -L / 2 + 0.3 + k * (L - 0.6) / 6
            mb.cylinder((x, -0.15, z), (x, 0.1, z), 0.012, 0.012, "rope", segs=5)
    # diagonal bamboo cap
    mb.cylinder((-L / 2 - 0.15, 0, 1.56), (L / 2 + 0.15, 0, 1.56), 0.075, 0.075, "bamboo", segs=8, uv=0.5)
    return mb


def build_taiko_bridge():
    mb = MB()
    span = 7.0
    rise = 1.3
    width = 2.4

    def deck_z(x):
        return 0.35 + rise * math.cos(x / span * math.pi) ** 2 * 0 + rise * (1 - (2 * x / span) ** 2)
    # abutments
    for sx in (-1, 1):
        mb.box((sx * (span / 2 + 0.4), 0, 0.25), (1.0, width + 0.6, 0.5), "granite", uv=1.2)
    # deck planks
    n = 26
    for k in range(n):
        x = -span / 2 + span * (k + 0.5) / n
        z = deck_z(x)
        slope = (deck_z(x + 0.05) - deck_z(x - 0.05)) / 0.1
        mb.box((x, 0, z), (span / n * 0.92, width, 0.1), "wood_light", rot=(0, -math.atan(slope), 0), uv=1.0)
    # curved support beams underneath
    for sy in (-1, 1):
        pts = [Vector((-span / 2 + span * k / 20, sy * (width / 2 - 0.15), deck_z(-span / 2 + span * k / 20) - 0.16)) for k in range(21)]
        mb.tube(pts, [0.11] * len(pts), "vermilion", segs=8, uv=0.6)
    # railings
    for sy in (-1, 1):
        y = sy * (width / 2 - 0.05)
        pts = []
        for k in range(21):
            x = -span / 2 + span * k / 20
            pts.append(Vector((x, y, deck_z(x) + 0.95)))
        mb.tube(pts, [0.06] * len(pts), "vermilion", segs=8, uv=0.6)
        for k in range(7):
            x = -span / 2 + span * k / 6
            z = deck_z(x)
            mb.cylinder((x, y, z), (x, y, z + 1.08), 0.07, 0.06, "vermilion", segs=8, uv=0.5)
            mb.sphere((x, y, z + 1.12), 0.085, "bronze", seg=8, rings=6)
        # middle rail
        pts2 = [Vector((p.x, p.y, p.z - 0.45)) for p in pts]
        mb.tube(pts2, [0.04] * len(pts2), "vermilion", segs=6, uv=0.6)
        for k in range(18):
            x = -span / 2 + span * (k + 0.5) / 18
            z = deck_z(x)
            mb.box((x, y, z + 0.28), (0.04, 0.04, 0.5), "vermilion", uv=0.5)
    return mb


def build_katana_rack():
    """Standing sword rack (刀掛け): three katana leaning upright, saya down."""
    mb = MB()
    mb.box((0, 0, 0.04), (1.5, 0.55, 0.08), "timber", uv=1)
    for sx in (-1, 1):
        mb.box((sx * 0.62, 0.05, 0.62), (0.08, 0.08, 1.16), "timber", uv=1)
        mb.box((sx * 0.62, 0.0, 0.1), (0.1, 0.5, 0.06), "timber", uv=1)
    # top rail with notches, lower rail
    mb.box((0, 0.05, 1.12), (1.36, 0.1, 0.08), "wood_light", uv=1)
    mb.box((0, -0.12, 0.2), (1.36, 0.08, 0.06), "wood_light", uv=1)
    for k, x in enumerate((-0.4, 0.0, 0.4)):
        lean = 0.10 * (k - 1)
        base = Vector((x, -0.14, 0.08))
        top = Vector((x + lean, 0.08, 1.02))
        d = (top - base)
        mid = base + d * 0.70
        mb.cylinder(base, mid, 0.034, 0.03, "timber", segs=10, uv=0.4)          # saya
        mb.cylinder(mid, mid + d.normalized() * 0.035, 0.058, 0.058, "bronze", segs=12, uv=0.2)  # tsuba
        mb.cylinder(mid + d.normalized() * 0.035, top + d.normalized() * 0.22, 0.027, 0.024, "timber", segs=10, uv=0.3)  # tsuka (dark ito wrap)
        mb.sphere(top + d.normalized() * 0.23, 0.028, "bronze", seg=8, rings=5)
    return mb


def build_notice_board():
    """入林三則木牌 / village notice board."""
    mb = MB()
    for sx in (-1, 1):
        mb.box((sx * 0.9, 0, 1.15), (0.14, 0.14, 2.3), "timber", uv=1)
        mb.box((sx * 0.9, 0, 0.06), (0.4, 0.4, 0.12), "granite", uv=0.6)
    mb.box((0, 0, 1.45), (1.8, 0.08, 1.1), "wood_light", uv=1.0)
    mb.box((0, -0.05, 1.45), (1.6, 0.02, 0.92), "washi", uv=1.0)
    mb.gable_roof(0, 0, 2.3, 2.3, 0.8, 0.35, "kawara", flare=0.3, nu=8, nv=4, thickness=0.06, uv=0.8)
    # ink strokes suggesting the three rules
    for k in range(3):
        x = -0.5 + k * 0.5
        mb.box((x, -0.065, 1.45), (0.08, 0.01, 0.62), "timber", uv=0.3)
        mb.box((x + 0.1, -0.065, 1.55), (0.12, 0.01, 0.05), "timber", uv=0.3)
    return mb


def build_bamboo_planter():
    """Replacement for the borrowed winter barrel planter: bamboo planter with young bamboo."""
    mb = MB()
    mb.lathe([(0.0, 0), (0.42, 0), (0.48, 0.55), (0.44, 0.55), (0.40, 0.06), (0, 0.06)], "bamboo", segs=18, uv=0.6)
    for z in (0.12, 0.45):
        mb.lathe([(0.43 + z * 0.1, z), (0.47 + z * 0.1, z), (0.47 + z * 0.1, z + 0.05), (0.43 + z * 0.1, z + 0.05)], "rope", segs=18, uv=0.4)
    mb.cylinder((0, 0, 0.5), (0, 0, 0.54), 0.43, 0.43, "soil", segs=18, uv=0.6)
    rng = random.Random(2)
    for i, (x, y, h) in enumerate(((0, 0, 1.9), (0.15, 0.1, 1.5), (-0.14, 0.08, 1.6))):
        culm(mb, x, y, h, 0.035, lean=(rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2)), seed=30 + i, leaf_scale=0.38)
    return mb


def build_bamboo_bush():
    """Replacement for the borrowed winter snow bush: low bamboo grass / sasa cluster."""
    mb = MB()
    mb.lathe([(0, 0), (0.5, 0), (0.42, 0.06), (0, 0.08)], "soil", segs=14, uv=0.8)
    rng = random.Random(8)
    for k in range(16):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, 0.15)
        d = Vector((math.cos(a) * rng.uniform(0.5, 1.0), math.sin(a) * rng.uniform(0.5, 1.0), rng.uniform(0.6, 1.2)))
        mb.leaf_card((r * math.cos(a), r * math.sin(a), 0.05), d, rng.uniform(0.45, 0.65), rng.uniform(0.55, 0.85), "bamboo_leaf", roll=rng.uniform(-0.5, 0.5))
    return mb


def build_maple_accent():
    mb = MB()
    mb.lathe([(0, 0), (0.7, 0), (0.6, 0.08), (0, 0.1)], "soil", segs=14, uv=1)
    pts = [Vector((0, 0, 0)), Vector((0.05, 0.02, 1.2)), Vector((-0.1, 0.1, 2.2)), Vector((0.1, 0.0, 3.0))]
    mb.tube(pts, [0.16, 0.12, 0.08, 0.04], "bark", segs=8, uv=0.8)
    rng = random.Random(5)
    for k in range(6):
        a = k * 2 * math.pi / 6 + rng.uniform(-0.3, 0.3)
        start = pts[2] if k % 2 else pts[1] + Vector((0, 0, 0.4))
        end = start + Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, rng.uniform(0.6, 1.1)))
        mb.tube([start, (start + end) / 2, end], [0.05, 0.035, 0.02], "bark", segs=6, uv=0.5)
        for m in range(4):
            aa = a + rng.uniform(-1.2, 1.2)
            mb.leaf_card(end + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), rng.uniform(-0.2, 0.2))),
                         Vector((math.cos(aa), math.sin(aa), rng.uniform(-0.6, 0.2))), 1.0, 1.0, "maple", roll=rng.uniform(0, 3))
    for m in range(5):
        aa = rng.uniform(0, 6.28)
        mb.leaf_card(pts[-1], Vector((math.cos(aa), math.sin(aa), 0.4)), 1.0, 1.0, "maple", roll=rng.uniform(0, 3))
    return mb


# =============================================================== creatures (decorative replacements)
def build_bamboo_hare():
    """竹林野兔 — replaces the borrowed reed-shade wolf decoration."""
    mb = MB()
    mb.sphere((0, 0.05, 0.26), 0.24, "fur_hare", seg=18, rings=12, scale=(0.85, 1.35, 0.9))
    mb.sphere((0, -0.32, 0.42), 0.15, "fur_hare", seg=16, rings=10, scale=(0.9, 1.1, 0.95))
    for sx in (-1, 1):
        mb.sphere((sx * 0.06, -0.30, 0.66), 0.05, "fur_hare", seg=10, rings=8, scale=(0.6, 0.5, 2.6), rot=(0.25, sx * 0.15, 0))
        mb.sphere((sx * 0.12, 0.22, 0.14), 0.09, "fur_hare", seg=10, rings=8, scale=(0.8, 1.8, 0.8))
        mb.sphere((sx * 0.08, -0.22, 0.12), 0.05, "fur_hare", seg=8, rings=6, scale=(0.8, 1.2, 1.6))
        mb.sphere((sx * 0.07, -0.44, 0.46), 0.022, "timber", seg=6, rings=4)
    mb.sphere((0, 0.38, 0.32), 0.07, "washi", seg=8, rings=6)
    mb.sphere((0, -0.47, 0.40), 0.025, "cloth_red", seg=6, rings=4)
    return mb


def build_aotake_snake():
    """青竹蛇 — replaces the borrowed pond crab decoration."""
    mb = MB()
    rock(mb, (0.1, 0.1, 0.08), (0.55, 0.45, 0.12), "granite", seed=41)
    pts = []
    N = 60
    for k in range(N + 1):
        t = k / N
        a = t * 2 * math.pi * 2.3
        r = 0.42 * (1 - 0.75 * t)
        z = 0.14 + 0.07 * t + (0.28 * max(0, t - 0.82) / 0.18)
        pts.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    radii = [0.055 * (1 - 0.55 * (k / N) ** 2) * (0.6 + 0.4 * min(1, k / 4)) for k in range(N + 1)]
    mb.tube(pts, radii, "snake_skin", segs=8, uv=0.4)
    head = pts[-1]
    d = (pts[-1] - pts[-2]).normalized()
    mb.sphere(head + d * 0.05 + Vector((0, 0, 0.01)), 0.05, "snake_skin", seg=10, rings=8, scale=(1.0, 1.5, 0.7),
              rot=(0, 0, math.atan2(d.y, d.x) - math.pi / 2))
    side = d.cross(Vector((0, 0, 1))).normalized()
    for s in (-1, 1):
        mb.sphere(head + d * 0.06 + side * s * 0.035 + Vector((0, 0, 0.03)), 0.01, "timber", seg=6, rings=4)
    return mb


def build_bamboo_monkey():
    """竹節猿 — replaces the borrowed goblin raider decoration."""
    mb = MB()
    mb.sphere((0, 0, 0.55), 0.26, "fur_monkey", seg=16, rings=12, scale=(1.0, 0.85, 1.25))
    mb.sphere((0, -0.02, 0.98), 0.18, "fur_monkey", seg=16, rings=10)
    mb.sphere((0, -0.15, 0.93), 0.10, "fur_hare", seg=12, rings=8, scale=(1.0, 0.7, 0.8))
    for sx in (-1, 1):
        mb.sphere((sx * 0.18, 0, 1.02), 0.06, "fur_hare", seg=8, rings=6, scale=(0.5, 1, 1))
        mb.sphere((sx * 0.06, -0.17, 1.02), 0.022, "timber", seg=6, rings=4)
        # arms
        mb.tube([Vector((sx * 0.22, 0, 0.78)), Vector((sx * 0.34, -0.05, 0.5)), Vector((sx * 0.30, -0.16, 0.28))], [0.07, 0.06, 0.05], "fur_monkey", segs=8)
        # legs
        mb.tube([Vector((sx * 0.12, 0.02, 0.32)), Vector((sx * 0.16, -0.02, 0.16)), Vector((sx * 0.17, -0.1, 0.05))], [0.09, 0.07, 0.06], "fur_monkey", segs=8)
    # tail
    mb.tube([Vector((0, 0.2, 0.4)), Vector((0, 0.45, 0.3)), Vector((0.05, 0.6, 0.5)), Vector((0.05, 0.55, 0.75))], [0.04, 0.035, 0.03, 0.02], "fur_monkey", segs=6)
    # bamboo staff
    mb.cylinder((0.32, -0.2, 0.0), (0.36, -0.22, 1.5), 0.035, 0.03, "bamboo", segs=8, uv=0.5)
    return mb


def build_mist_walker():
    """霧行者 — replaces the borrowed maneater flytrap decoration (竹海迷宮)."""
    mb = MB()
    # straw sandals feet
    for sx in (-1, 1):
        mb.box((sx * 0.13, -0.04, 0.04), (0.14, 0.32, 0.08), "rope", uv=0.4)
        mb.cylinder((sx * 0.13, 0.0, 0.08), (sx * 0.13, 0.02, 0.45), 0.07, 0.08, "mist_cloth", segs=8)
    # kimono body, tapered
    mb.lathe([(0.0, 0.35), (0.34, 0.35), (0.30, 0.8), (0.25, 1.2), (0.0, 1.25)], "mist_cloth", segs=16, uv=0.8)
    mb.lathe([(0.26, 0.95), (0.28, 0.95), (0.28, 1.05), (0.26, 1.05)], "cloth", segs=16, uv=0.5)  # obi
    for sx in (-1, 1):
        mb.tube([Vector((sx * 0.24, 0, 1.15)), Vector((sx * 0.36, -0.08, 0.85)), Vector((sx * 0.30, -0.22, 0.7))], [0.11, 0.12, 0.09], "mist_cloth", segs=8)
    # head under a deep straw hat (三度笠)
    mb.sphere((0, 0, 1.36), 0.12, "fur_hare", seg=12, rings=8)
    mb.lathe([(0.0, 1.62), (0.2, 1.52), (0.46, 1.36), (0.46, 1.34), (0.2, 1.49), (0.0, 1.58)], "thatch", segs=20, uv=0.6)
    # katana at the hip
    mb.cylinder((-0.2, 0.1, 0.95), (0.55, 0.22, 1.12), 0.025, 0.02, "timber", segs=8, uv=0.3)
    return mb


def build_bamboo_armor_warrior():
    """竹甲武者 — replaces the borrowed leaping perch decoration."""
    mb = MB()
    for sx in (-1, 1):
        mb.box((sx * 0.14, -0.03, 0.05), (0.16, 0.34, 0.1), "timber", uv=0.4)
        mb.cylinder((sx * 0.14, 0.0, 0.1), (sx * 0.15, 0.0, 0.7), 0.09, 0.1, "bamboo_armor", segs=8, uv=0.5)
    mb.lathe([(0.0, 0.62), (0.36, 0.62), (0.40, 0.75), (0.30, 1.2), (0.27, 1.35), (0, 1.38)], "bamboo_armor", segs=14, uv=0.6)
    # kusazuri skirt plates
    for k in range(6):
        a = 2 * math.pi * k / 6
        mb.box((0.34 * math.cos(a), 0.34 * math.sin(a), 0.62), (0.26, 0.05, 0.36), "bamboo_armor", rot=(0, 0, a + math.pi / 2), uv=0.5)
    for sx in (-1, 1):
        mb.sphere((sx * 0.34, 0, 1.3), 0.15, "bamboo_armor", seg=10, rings=6, scale=(1, 1.1, 0.6))
        mb.tube([Vector((sx * 0.38, 0, 1.25)), Vector((sx * 0.46, -0.1, 0.95)), Vector((sx * 0.36, -0.28, 0.85))], [0.08, 0.075, 0.07], "bamboo_armor", segs=8)
    # helmet (kabuto) with neck guard
    mb.sphere((0, 0, 1.52), 0.17, "steel", seg=14, rings=8, scale=(1, 1.05, 0.9))
    mb.lathe([(0.17, 1.46), (0.27, 1.36), (0.28, 1.34)], "bamboo_armor", segs=14, uv=0.4)
    mb.box((0, -0.2, 1.45), (0.2, 0.06, 0.1), "steel", uv=0.3)
    for sx in (-1, 1):
        mb.box((sx * 0.07, -0.12, 1.68), (0.04, 0.12, 0.18), "bronze", rot=(0.4, sx * 0.5, 0), uv=0.3)
    # naginata / katana held upright
    mb.cylinder((0.36, -0.32, 0.0), (0.36, -0.32, 1.9), 0.022, 0.02, "timber", segs=8, uv=0.4)
    mb.box((0.36, -0.32, 2.1), (0.05, 0.015, 0.42), "steel", uv=0.3)
    return mb


def build_bamboo_puppet():
    """迷宮守衛・竹偶 — replaces the borrowed winter snow bush? No: extra guardian for the waterworks."""
    mb = MB()
    mb.box((0, 0, 0.1), (0.9, 0.7, 0.2), "granite", uv=1)
    for sx in (-1, 1):
        mb.cylinder((sx * 0.18, 0, 0.2), (sx * 0.18, 0, 0.85), 0.09, 0.1, "bamboo", segs=10, uv=0.5)
    mb.cylinder((0, 0, 0.85), (0, 0, 1.7), 0.26, 0.24, "bamboo", segs=14, uv=0.6)
    for z in (1.0, 1.35, 1.65):
        mb.cylinder((0, 0, z - 0.02), (0, 0, z + 0.02), 0.27, 0.27, "rope", segs=14, uv=0.4)
    for sx in (-1, 1):
        mb.cylinder((sx * 0.26, 0, 1.55), (sx * 0.62, -0.05, 1.0), 0.07, 0.06, "bamboo", segs=8, uv=0.5)
    mb.cylinder((0, 0, 1.7), (0, 0, 1.8), 0.08, 0.08, "timber", segs=8)
    mb.cylinder((0, 0, 1.8), (0, 0, 2.2), 0.18, 0.17, "bamboo", segs=12, uv=0.5)
    mb.lathe([(0.0, 2.2), (0.3, 2.2), (0.32, 2.26), (0.0, 2.42)], "thatch", segs=14, uv=0.5)
    for sx in (-1, 1):
        mb.sphere((sx * 0.07, -0.16, 2.04), 0.03, "timber", seg=6, rings=4)
    # bamboo blade in right hand
    mb.box((0.64, -0.06, 0.7), (0.06, 0.02, 0.9), "bamboo", uv=0.4)
    return mb


MODELS = {}
