"""Floor 027 round 2 - Blender 4.3.2 builder for 4 landmark / boss PBR models.

  watchtower027.glb     守望台  timber-and-stone watchtower, lookout, snow roof, beacon brazier
  thermometry027.glb    測溫所  stone observation hut, snow roof, glowing windows, brass pipes/gauges/coils
  dragon_pillar027.glb  龍眠迴廊 ancient fluted megalith pillar with broken arch springer, glowing cracks
  boss_pantong027.glb   磐瞳    rock / crystal guardian with jagged granite plates and a glowing single eye

Reuses the geometry / material helpers of build_f027_models.py (round 1). Models are
glTF Y-up, grounded at Y=0 and centred on X/Z.

Usage:
  blender -b --factory-startup -P build_f027_landmarks.py -- --out /tmp/f27raw [--tex-size 512] [--only a,b]
Output: <out>/<name>.glb and <out>/<name>_low.glb (Blender collapse-decimated) + <out>/build_landmarks_stats.json
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import f027_textures  # noqa: E402
import build_f027_models as base  # noqa: E402
from build_f027_models import (B, box, cylinder, cone, sphere, mesh_from_placed, prism,  # noqa: E402
                               gable_roof, snow_on_gable, icicles, material, lerp, TAU)

PARTS = base.PARTS


def LM():
    m = base.M()
    m.update({
        "brass": material("brass"),
        "ancient": material("ancient"),
        "granite": material("granite"),
        "crystal": material("crystal"),
        "rune": material("rune", emissive=2.2),
        "eye": material("eye", emissive=4.0),
        "fire": material("fire", emissive=5.0),
    })
    return m


def torus(name, cx, cy, cz, R, r, mat, axis="Y", major=24, minor=8, uv_scale=0.6):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor)
    o = bpy.context.active_object
    o.name = name
    M = Matrix.Identity(4)
    if axis == "Z":  # ring in placed XY plane (faces placed Z)
        M = Matrix.Rotation(math.radians(90), 4, "X")
    elif axis == "X":
        M = Matrix.Rotation(math.radians(90), 4, "Y")
    o.matrix_world = Matrix.Translation(B(cx, cy, cz)) @ M
    return base._finish(o, mat, 0.0, True, uv_scale)


def beam(name, p0, p1, w, mat, bevel=0.012, uv_scale=0.8):
    """Square beam from placed p0 to p1."""
    a, b = Vector(p0), Vector(p1)
    d = b - a
    L = d.length
    mid = (a + b) / 2
    o = box(name, mid.x, mid.y, mid.z, w, L, w, mat, bevel=bevel, uv_scale=uv_scale)
    # box local axes: blender Z is length. Rotate blender Z onto direction (in blender coords).
    db = B(*d).normalized()
    q = Vector((0, 0, 1)).rotation_difference(db)
    o.matrix_world = Matrix.Translation(B(mid.x, mid.y, mid.z)) @ q.to_matrix().to_4x4()
    return o


def shard(name, cx, cy, cz, r, h, mat, tilt=(0, 0), verts=6, uv_scale=0.8):
    """Crystal shard: hexagonal bipyramid-ish spike, tip up, optionally tilted (deg about placed X, Z)."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r * 0.55, depth=h * 0.7)
    o = bpy.context.active_object
    o.name = name
    # add tip
    bm = bmesh.new()
    bm.from_mesh(o.data)
    top = [v for v in bm.verts if v.co.z > 0]
    c = bm.verts.new((0, 0, h * 0.7 / 2 + h * 0.3))
    bm.verts.ensure_lookup_table()
    # simpler: scale top ring then extrude tip via cone on top -> instead move top verts inward already radius2
    tip = bm.verts.new((0, 0, h * 0.35 + h * 0.3))
    edges_top = [v for v in top]
    # build triangle fan
    ring = sorted(edges_top, key=lambda v: math.atan2(v.co.y, v.co.x))
    for i in range(len(ring)):
        bm.faces.new((ring[i], ring[(i + 1) % len(ring)], tip))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    M = Matrix.Rotation(math.radians(-tilt[1]), 4, "Y") @ Matrix.Rotation(math.radians(tilt[0]), 4, "X")
    o.matrix_world = Matrix.Translation(B(cx, cy + h * 0.35, cz)) @ M
    return base._finish(o, mat, 0.0, False, uv_scale)


def pyramid_roof(name, cx, cz, half, y_eave, y_apex, mat, rot=45, thickness=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=half * math.sqrt(2), radius2=0.0, depth=y_apex - y_eave)
    o = bpy.context.active_object
    o.name = name
    M = Matrix.Rotation(math.radians(rot), 4, "Z")
    o.matrix_world = Matrix.Translation(B(cx, (y_eave + y_apex) / 2, cz)) @ M
    return base._finish(o, mat, 0.0, False, 1.2)


# ----------------------------------------------------------------------------
# 1. 守望台 watchtower
# ----------------------------------------------------------------------------
def watchtower():
    m = LM()
    # stepped stone base
    box("base0", 0, 0.25, 0, 5.2, 0.5, 5.2, m["stone"], bevel=0.05, uv_scale=1.6)
    box("base1", 0, 0.8, 0, 4.6, 0.6, 4.6, m["stone"], bevel=0.05, uv_scale=1.6)
    box("basesnow", 0, 0.55, 0, 5.3, 0.1, 5.3, m["snow"], bevel=0.04)
    box("basesnow2", 0, 1.13, 0, 4.66, 0.07, 4.66, m["snow"], bevel=0.03)
    # stone stair to the base, front (+Z)
    for i in range(3):
        box("step", 0, 0.1 + i * 0.18, 2.95 - i * 0.3, 1.6, 0.2 + i * 0.36 - i * 0.18, 0.32, m["stone"], bevel=0.02, uv_scale=1.2)
    leg_top = 8.6
    legs = [(-1.75, -1.75), (1.75, -1.75), (-1.75, 1.75), (1.75, 1.75)]
    for (x, z) in legs:
        box("leg", x, 1.1 + (leg_top - 1.1) / 2, z, 0.36, leg_top - 1.1, 0.36, m["timber"], bevel=0.02, uv_scale=0.8)
        box("legfoot", x, 1.25, z, 0.52, 0.3, 0.52, m["iron"], bevel=0.01)
    # horizontal girts and X braces on each face, two storeys
    levels = [(1.3, 4.6), (4.6, 8.3)]
    for (y0, y1) in levels:
        for s in (-1, 1):
            box("girt", 0, y1, s * 1.75, 3.9, 0.22, 0.22, m["timber"], bevel=0.012)
            box("girt", s * 1.75, y1, 0, 0.22, 0.22, 3.9, m["timber"], bevel=0.012)
        faces = [(((-1.75, y0, 1.75)), ((1.75, y1, 1.75))), (((1.75, y0, 1.75)), ((-1.75, y1, 1.75))),
                 (((-1.75, y0, -1.75)), ((1.75, y1, -1.75))), (((1.75, y0, -1.75)), ((-1.75, y1, -1.75))),
                 (((1.75, y0, -1.75)), ((1.75, y1, 1.75))), (((1.75, y0, 1.75)), ((1.75, y1, -1.75))),
                 (((-1.75, y0, -1.75)), ((-1.75, y1, 1.75))), (((-1.75, y0, 1.75)), ((-1.75, y1, -1.75)))]
        for p0, p1 in faces:
            beam("brace", p0, p1, 0.16, m["timber"])
    # ladder on the front face
    for sx in (-0.35, 0.35):
        beam("ladderrail", (sx, 0.5, 2.25), (sx, 8.75, 2.0), 0.08, m["timber"], bevel=0.005)
    for i in range(16):
        y = 0.9 + i * 0.48
        z = 2.25 - (y - 0.5) / (8.75 - 0.5) * 0.25
        box("rung", 0, y, z, 0.72, 0.05, 0.06, m["timber"], bevel=0.004)
    # lookout platform
    box("deck", 0, 8.75, 0, 5.4, 0.3, 5.4, m["planks"], bevel=0.02, uv_scale=1.2)
    box("decksnow", 0, 8.92, 2.45, 5.2, 0.05, 0.4, m["snow"], bevel=0.02)
    box("deckbeam", 0, 8.5, 0, 4.2, 0.24, 4.2, m["timber"], bevel=0.015)
    # railing + corner posts that carry the roof
    roof_posts_top = 11.2
    for (x, z) in [(-2.5, -2.5), (2.5, -2.5), (-2.5, 2.5), (2.5, 2.5)]:
        box("roofpost", x, 8.9 + (roof_posts_top - 8.9) / 2, z, 0.22, roof_posts_top - 8.9, 0.22, m["timber"], bevel=0.012)
        box("postsnow", x, roof_posts_top + 0.03, z, 0.3, 0.06, 0.3, m["snow"], bevel=0.02)
    for s in (-1, 1):
        for yy in (9.45, 9.95):
            box("rail", 0, yy, s * 2.5, 5.0, 0.1, 0.1, m["timber"], bevel=0.008)
            box("rail", s * 2.5, yy, 0, 0.1, 0.1, 5.0, m["timber"], bevel=0.008)
        box("railsnow", 0, 10.03, s * 2.5, 5.0, 0.06, 0.16, m["snow"], bevel=0.02)
        box("railsnow", s * 2.5, 10.03, 0, 0.16, 0.06, 5.0, m["snow"], bevel=0.02)
    for s in (-1, 1):
        for t in (-1, 1):
            if s == 1 and t == 1:
                continue
            box("railpost", s * 2.5 if t == -1 else 0, 9.45, t * 2.5 if s == -1 else 0, 0.12, 1.1, 0.12, m["timber"], bevel=0.008)
    # knee braces under the roof
    for (x, z) in [(-2.5, -2.5), (2.5, -2.5), (-2.5, 2.5), (2.5, 2.5)]:
        beam("knee", (x, 10.4, z), (x * 0.72, roof_posts_top, z * 0.72), 0.12, m["timber"])
    # pyramidal roof + snow cap
    pyramid_roof("roof", 0, 0, 3.35, 11.15, 13.25, m["roof"])
    pyramid_roof("roofsnow", 0, 0, 3.2, 11.35, 13.45, m["snow"])
    for (sx, sz) in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
        icicles("icicle", 0, 0, 11.1, 0, m["ice"], count=0)
    # icicles along the four eaves
    rnd = random.Random(4)
    for side in range(4):
        for i in range(6):
            t = -2.6 + (i + 0.5) * 5.2 / 6
            if side == 0:
                x, z = t, 3.25
            elif side == 1:
                x, z = t, -3.25
            elif side == 2:
                x, z = 3.25, t
            else:
                x, z = -3.25, t
            L = 0.3 * rnd.uniform(0.5, 1.2)
            o = cone("icicle", x, 11.12 - L / 2, z, 0.04, L, m["ice"], verts=6)
            o.rotation_euler = (math.pi, 0, 0)
    # beacon brazier on the roof apex
    cylinder("beaconpole", 0, 13.6, 0, 0.08, 0.5, m["iron"], verts=8)
    cylinder("brazier", 0, 13.95, 0, 0.42, 0.32, m["iron"], r2=0.55, verts=12)
    cylinder("fire", 0, 14.2, 0, 0.46, 0.2, m["fire"], r2=0.2, verts=10)
    cone("flame", 0, 14.55, 0, 0.26, 0.6, m["fire"], verts=8)
    for i in range(4):
        a = i * TAU / 4 + math.pi / 4
        beam("brazierleg", (math.cos(a) * 0.45, 13.8, math.sin(a) * 0.45), (math.cos(a) * 0.2, 13.35, math.sin(a) * 0.2), 0.05, m["iron"], bevel=0)
    # hanging lanterns under the deck corners + vigil bells on the front rail
    for (x, z) in [(-2.3, 2.3), (2.3, 2.3)]:
        cylinder("lantern", x, 8.25, z, 0.14, 0.34, m["lantern"], verts=6)
        cone("lanterncap", x, 8.47, z, 0.19, 0.12, m["iron"], verts=6)
    for i in range(5):
        x = -1.6 + i * 0.8
        cylinder("bellcord", x, 9.8, 2.5, 0.012, 0.25, m["iron"], verts=5)
        cylinder("bell", x, 9.55, 2.5, 0.14, 0.26, m["brass"], r2=0.08, verts=10)


# ----------------------------------------------------------------------------
# 2. 測溫所 thermometry station
# ----------------------------------------------------------------------------
def thermometry():
    m = LM()
    # footprint centred: hut body left, apparatus right
    hx = -1.3
    hw, hd = 2.6, 2.3   # half width / depth of hut
    box("foundation", hx, 0.25, 0, hw * 2 + 0.4, 0.5, hd * 2 + 0.4, m["stone"], bevel=0.04, uv_scale=1.4)
    box("walls", hx, 0.5 + 1.45, 0, hw * 2, 2.9, hd * 2, m["stone"], bevel=0.03, uv_scale=1.5)
    # corner quoins
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i in range(6):
                box("quoin", hx + sx * hw, 0.72 + i * 0.47, sz * hd, 0.42 if i % 2 == 0 else 0.3, 0.42, 0.42 if i % 2 else 0.3, m["stone"], bevel=0.02, uv_scale=0.8)
    # timber lintel band
    box("band", hx, 3.3, 0, hw * 2 + 0.15, 0.2, hd * 2 + 0.15, m["timber"], bevel=0.015)
    # door front (+Z)
    box("door", hx - 0.9, 0.5 + 1.05, hd + 0.03, 1.1, 2.1, 0.08, m["planks"], bevel=0.01)
    for sx in (-1, 1):
        box("doorframe", hx - 0.9 + sx * 0.64, 1.6, hd + 0.06, 0.16, 2.25, 0.12, m["timber"], bevel=0.01)
    box("doorframe", hx - 0.9, 2.72, hd + 0.06, 1.44, 0.16, 0.12, m["timber"], bevel=0.01)
    cylinder("doorring", hx - 0.55, 1.55, hd + 0.1, 0.07, 0.03, m["brass"], axis="Z", verts=10)
    box("step", hx - 0.9, 0.12, hd + 0.55, 1.7, 0.24, 0.6, m["stone"], bevel=0.02)
    # warm windows: front, back, left side
    def window(cx, cy, cz, axis, w=0.9, h=1.0):
        if axis == "Z":
            box("window", cx, cy, cz, w, h, 0.06, m["glow"], bevel=0)
            for ex, ey, sw, sh in ((0, h / 2 + 0.06, w + 0.24, 0.12), (0, -h / 2 - 0.06, w + 0.24, 0.12),
                                   (w / 2 + 0.06, 0, 0.12, h + 0.24), (-w / 2 - 0.06, 0, 0.12, h + 0.24)):
                box("winframe", cx + ex, cy + ey, cz + (0.02 if cz > 0 else -0.02), sw, sh, 0.08, m["timber"], bevel=0.008)
            box("muntin", cx, cy, cz + (0.035 if cz > 0 else -0.035), 0.05, h, 0.03, m["timber"], bevel=0)
            box("muntin", cx, cy, cz + (0.035 if cz > 0 else -0.035), w, 0.05, 0.03, m["timber"], bevel=0)
            box("sill", cx, cy - h / 2 - 0.14, cz + (0.08 if cz > 0 else -0.08), w + 0.36, 0.08, 0.22, m["stone"], bevel=0.01)
            box("sillsnow", cx, cy - h / 2 - 0.07, cz + (0.08 if cz > 0 else -0.08), w + 0.38, 0.06, 0.24, m["snow"], bevel=0.02)
        else:
            sg = 1 if cx > hx else -1
            box("window", cx, cy, cz, 0.06, h, w, m["glow"], bevel=0)
            for ez, ey, sd, sh in ((0, h / 2 + 0.06, w + 0.24, 0.12), (0, -h / 2 - 0.06, w + 0.24, 0.12),
                                   (w / 2 + 0.06, 0, 0.12, h + 0.24), (-w / 2 - 0.06, 0, 0.12, h + 0.24)):
                box("winframe", cx + sg * 0.02, cy + ey, cz + ez, 0.08, sh, sd, m["timber"], bevel=0.008)
    window(hx + 1.0, 2.0, hd + 0.02, "Z")
    window(hx, 2.0, -hd - 0.02, "Z", w=1.2)
    window(hx - hw - 0.02, 2.0, 0.2, "X")
    # gable roof, ridge along X
    eave, ridge = 3.35, 5.25
    gable_roof("roof", hx, 0, hw * 2 + 0.9, hd * 2 + 1.0, eave, ridge, m["roof"], thickness=0.16)
    snow_on_gable("roofsnow", hx, 0, hw * 2 + 0.9, hd * 2 + 1.0, eave, ridge, m["snow"], shrink=0.05)
    box("ridge", hx, ridge + 0.1, 0, hw * 2 + 0.95, 0.12, 0.22, m["timber"], bevel=0.02)
    box("ridgesnow", hx, ridge + 0.2, 0, hw * 2 + 0.9, 0.1, 0.3, m["snow"], bevel=0.04)
    for sz in (-1, 1):
        icicles("icicle", hx - hw - 0.2, hx + hw + 0.2, eave - 0.12, sz * (hd + 0.45), m["ice"], count=8, seed=int(sz) + 3)
    # gable end infill (stone triangles) at +-X
    for sx in (-1, 1):
        x0 = hx + sx * hw - 0.06
        x1 = hx + sx * hw + 0.06
        verts = [(x0, eave, -hd), (x0, eave, hd), (x0, ridge - 0.2, 0), (x1, eave, -hd), (x1, eave, hd), (x1, ridge - 0.2, 0)]
        faces = [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]]
        mesh_from_placed("gable", verts, faces, m["stone"], 0, 1.5)
    # chimney
    chx, chz = hx - 1.5, -0.9
    box("chimney", chx, (4.0 + 6.0) / 2, chz, 0.7, 2.0, 0.7, m["stone"], bevel=0.03, uv_scale=1.0)
    box("chimcap", chx, 6.04, chz, 0.86, 0.1, 0.86, m["stone"], bevel=0.02)
    box("chimsnow", chx, 6.13, chz, 0.88, 0.09, 0.88, m["snow"], bevel=0.03)
    # ---- external apparatus on the right side (+X) ----
    ax = hx + hw  # right wall x
    # vertical steam pipe rising along wall with brass flanges
    px = ax + 0.45
    cylinder("steampipe", px, 2.3, -1.2, 0.16, 4.6, m["brass"], verts=12)
    for yy in (0.6, 2.2, 3.8):
        cylinder("flange", px, yy, -1.2, 0.23, 0.08, m["iron"], verts=12)
    cylinder("pipeelbow", px, 4.55, -1.2, 0.2, 0.2, m["brass"], verts=12)
    cylinder("ventcap", px, 4.75, -1.2, 0.32, 0.18, m["iron"], r2=0.12, verts=12)
    # horizontal pipe from wall into vertical pipe
    cylinder("pipeh", ax + 0.22, 1.2, -1.2, 0.12, 0.5, m["brass"], axis="X", verts=10)
    # condenser coil: helix of small segments
    coil_x, coil_z = ax + 1.25, 0.9
    turns, seg = 6, 14
    R = 0.55
    prev = None
    for i in range(turns * seg + 1):
        t = i / seg
        a = t * TAU
        p = (coil_x + math.cos(a) * R, 0.55 + t * 0.42, coil_z + math.sin(a) * R)
        if prev is not None:
            beam("coil", prev, p, 0.09, m["brass"], bevel=0.0, uv_scale=0.5)
        prev = p
    cylinder("coilcore", coil_x, 1.75, coil_z, 0.2, 3.3, m["iron"], verts=12)
    cylinder("coilbase", coil_x, 0.2, coil_z, 0.75, 0.4, m["stone"], verts=14, uv_scale=1.0)
    cylinder("coiltop", coil_x, 3.45, coil_z, 0.3, 0.12, m["brass"], verts=12)
    beam("coilfeed", (px, 3.6, -1.2), (coil_x, 3.6, coil_z - 0.1), 0.1, m["brass"])
    # pressure gauge panel on front-right
    gx, gz = ax + 0.9, hd + 0.55
    for sx in (-0.55, 0.55):
        cylinder("gaugepost", gx + sx, 0.6, gz, 0.06, 1.2, m["iron"], verts=8)
    box("gaugeboard", gx, 1.55, gz, 1.6, 1.0, 0.1, m["planks"], bevel=0.012)
    box("gaugeboardsnow", gx, 2.08, gz, 1.64, 0.06, 0.16, m["snow"], bevel=0.02)
    for i, dx in enumerate((-0.45, 0.1)):
        cylinder("gauge", gx + dx, 1.62, gz + 0.08, 0.24, 0.08, m["brass"], axis="Z", verts=16)
        cylinder("gaugeface", gx + dx, 1.62, gz + 0.125, 0.19, 0.01, m["snow"], axis="Z", verts=16)
        box("needle", gx + dx + 0.04, 1.66, gz + 0.135, 0.14, 0.02, 0.01, m["iron"], rot_z=30 + i * 40, bevel=0)
    # big thermometer tube
    cylinder("thermobracket", gx + 0.55, 1.55, gz + 0.07, 0.05, 0.9, m["brass"], verts=8)
    cylinder("thermoglass", gx + 0.55, 1.55, gz + 0.1, 0.06, 0.8, m["fire"], verts=8)
    # valve wheel on pipe
    torus("valvewheel", px, 1.7, -1.2 + 0.3, 0.22, 0.035, m["iron"], axis="Z", major=16, minor=6)
    cylinder("valvestem", px, 1.7, -1.2 + 0.15, 0.04, 0.3, m["brass"], axis="Z", verts=8)
    # snow drift at base of apparatus
    sphere("drift", ax + 1.0, 0.02, -1.9, 0.7, m["snow"], scale=(1.4, 0.22, 0.8), subdiv=2)


# ----------------------------------------------------------------------------
# 3. 龍眠迴廊 dragon pillar
# ----------------------------------------------------------------------------
def dragon_pillar():
    m = LM()
    # stepped plinth
    box("plinth0", 0, 0.22, 0, 3.0, 0.44, 3.0, m["ancient"], bevel=0.05, uv_scale=1.6)
    box("plinth1", 0, 0.66, 0, 2.5, 0.44, 2.5, m["ancient"], bevel=0.05, uv_scale=1.6)
    box("plinthsnow", 0, 0.47, 0, 3.04, 0.07, 3.04, m["snow"], bevel=0.03)
    # base moulding
    cylinder("base", 0, 1.05, 0, 1.12, 0.34, m["ancient"], verts=16, uv_scale=1.2)
    torus("basering", 0, 1.24, 0, 1.0, 0.1, m["ancient"], major=24, minor=8)
    # fluted shaft (tapered), 16 sides
    shaft_bottom, shaft_top = 1.2, 6.6
    cylinder("shaft", 0, (shaft_bottom + shaft_top) / 2, 0, 0.86, shaft_top - shaft_bottom, m["ancient"], r2=0.74, verts=16, uv_scale=1.3)
    # flute ridges: thin half-round strips following taper
    for i in range(16):
        a = i * TAU / 16 + TAU / 32
        for_ = None
    # carved bands with glowing rune cracks
    for yy, rr in ((2.2, 0.85), (4.3, 0.8)):
        cylinder("band", 0, yy, 0, rr, 0.34, m["rune"], verts=16, uv_scale=1.0)
        torus("bandedge", 0, yy + 0.19, 0, rr - 0.01, 0.045, m["ancient"], major=24, minor=6)
        torus("bandedge", 0, yy - 0.19, 0, rr + 0.01, 0.045, m["ancient"], major=24, minor=6)
    # vertical glowing crack strips on shaft (thin inset plates)
    rnd = random.Random(9)
    for i, a in enumerate((0.4, 2.3, 3.9, 5.4)):
        y0 = 1.5 + rnd.uniform(0, 0.6)
        L = rnd.uniform(1.2, 2.2)
        r = 0.86 - (0.86 - 0.74) * ((y0 + L / 2 - shaft_bottom) / (shaft_top - shaft_bottom))
        box("crack", math.cos(a) * (r + 0.005), y0 + L / 2, math.sin(a) * (r + 0.005), 0.05, L, 0.05, m["rune"],
            rot_y=-math.degrees(a), rot_z=rnd.uniform(-8, 8), bevel=0)
    # capital
    box("capital", 0, 6.85, 0, 2.0, 0.5, 2.0, m["ancient"], bevel=0.05, uv_scale=1.4)
    cylinder("echinus", 0, 6.62, 0, 0.95, 0.22, m["ancient"], r2=0.8, verts=16)
    box("capitalsnow", 0, 7.13, 0, 2.04, 0.07, 2.04, m["snow"], bevel=0.03)
    # broken arch springer on top, leaning to +X, jagged break
    ax0 = 0.2
    verts = []
    # arch segment: curved block from capital toward +X, broken end
    seg = 7
    Rin, Rout = 1.3, 2.25
    cz = 0.0
    cy = 7.1
    blocks_profile = []
    a_start, a_end = math.radians(100), math.radians(38)
    outer, inner = [], []
    for i in range(seg + 1):
        a = a_start + (a_end - a_start) * i / seg
        outer.append((ax0 + math.cos(a) * Rout - math.cos(a_start) * Rout, cy + math.sin(a) * Rout - math.sin(a_start) * Rout + 0.0))
        inner.append((ax0 + math.cos(a) * Rin - math.cos(a_start) * Rin, cy + math.sin(a) * Rin - math.sin(a_start) * Rin))
    # jagged break at end
    ex, ey = outer[-1]
    ix, iy = inner[-1]
    jag = [((ex + ix) / 2 + 0.18, (ey + iy) / 2 + 0.12)]
    prof = outer + jag + inner[::-1]
    n = len(prof)
    z0, z1 = -0.62, 0.62
    vv = [(x, y, z0) for (x, y) in prof] + [(x, y, z1) for (x, y) in prof]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    mesh_from_placed("archspringer", vv, faces, m["ancient"], 0.03, 1.4)
    # snow on the top of the springer (outer curve)
    snow_prof = [(x, y + 0.01) for (x, y) in outer] + [(x, y + 0.12) for (x, y) in outer[::-1]]
    n = len(snow_prof)
    vv = [(x, y, z0 + 0.05) for (x, y) in snow_prof] + [(x, y, z1 - 0.05) for (x, y) in snow_prof]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    mesh_from_placed("archsnow", vv, faces, m["snow"], 0.02, 1.2)
    # fallen broken block beside the plinth + rubble
    box("fallen", -1.75, 0.32, 1.25, 1.0, 0.64, 0.8, m["ancient"], rot_y=22, rot_z=8, bevel=0.04, uv_scale=1.2)
    box("fallensnow", -1.75, 0.67, 1.25, 0.95, 0.08, 0.76, m["ancient"] and m["snow"], rot_y=22, bevel=0.03)
    sphere("rubble", 1.7, 0.18, -1.3, 0.32, m["ancient"], scale=(1.2, 0.6, 1.0), subdiv=1, seed=4, displace=0.25)
    sphere("rubble", 1.35, 0.12, 1.55, 0.24, m["ancient"], scale=(1.0, 0.55, 1.1), subdiv=1, seed=6, displace=0.25)
    # snow drift around plinth
    sphere("drift", 0.9, 0.02, 1.5, 0.8, m["snow"], scale=(1.3, 0.2, 0.7), subdiv=2)


# ----------------------------------------------------------------------------
# 4. 磐瞳 Boss
# ----------------------------------------------------------------------------
def boss_pantong():
    m = LM()
    G, C = m["granite"], m["crystal"]
    # rocky mound base / feet
    sphere("mound", 0, 0.25, -0.2, 2.6, G, scale=(1.25, 0.22, 1.0), subdiv=2, seed=2, displace=0.18)
    for sx in (-1, 1):
        sphere("foot", sx * 1.55, 0.55, 0.9, 1.0, G, scale=(1.0, 0.6, 1.35), subdiv=2, seed=int(sx) + 5, displace=0.22)
        # toes / claws
        for k in range(3):
            shard("claw", sx * 1.55 + (k - 1) * 0.45, 0.05, 2.05, 0.2, 0.55, G, tilt=(70, 0), verts=5)
        # legs
        sphere("leg", sx * 1.45, 1.7, 0.2, 1.0, G, scale=(0.85, 1.25, 0.9), subdiv=2, seed=int(sx) + 9, displace=0.2)
        # knee plates
        box("kneeplate", sx * 1.5, 1.9, 1.0, 1.1, 0.9, 0.35, G, rot_x=-15, rot_y=sx * 8, bevel=0.06, uv_scale=1.2)
    # pelvis
    sphere("pelvis", 0, 2.6, -0.1, 1.7, G, scale=(1.25, 0.75, 0.95), subdiv=2, seed=12, displace=0.16)
    # torso
    sphere("torso", 0, 4.2, -0.2, 2.1, G, scale=(1.25, 1.0, 0.95), subdiv=3, seed=15, displace=0.14)
    # jagged granite plates layered on chest / back
    rnd = random.Random(21)
    plates = [(0, 5.3, 1.55, 2.6, 0.9, 0.35, -20), (-1.4, 4.4, 1.55, 1.3, 1.2, 0.35, -10), (1.4, 4.4, 1.55, 1.3, 1.2, 0.35, -10),
              (-1.9, 3.3, 1.2, 1.1, 1.0, 0.3, 5), (1.9, 3.3, 1.2, 1.1, 1.0, 0.3, 5),
              (0, 5.0, -1.9, 2.8, 1.4, 0.4, 15), (-1.3, 3.9, -1.9, 1.4, 1.3, 0.35, 10), (1.3, 3.9, -1.9, 1.4, 1.3, 0.35, 10)]
    for (x, y, z, sx_, sy_, sz_, rx) in plates:
        box("plate", x, y, z, sx_, sy_, sz_, G, rot_x=rx, rot_y=rnd.uniform(-6, 6), rot_z=rnd.uniform(-8, 8), bevel=0.07, uv_scale=1.3)
    # shoulders
    for sx in (-1, 1):
        sphere("shoulder", sx * 2.75, 5.25, -0.2, 1.25, G, scale=(1.1, 0.85, 1.0), subdiv=2, seed=int(sx) + 17, displace=0.22)
        box("pauldron", sx * 2.9, 5.75, -0.1, 1.8, 0.55, 1.9, G, rot_z=-sx * 18, bevel=0.08, uv_scale=1.3)
        # crystal clusters on shoulders
        for k in range(4):
            a = k * TAU / 4 + 0.4
            shard("crystal", sx * 2.9 + math.cos(a) * 0.55, 5.9, -0.1 + math.sin(a) * 0.55, 0.2 + 0.05 * (k % 2), 0.9 + 0.35 * (k % 3), C,
                  tilt=(math.sin(a) * 22, -math.cos(a) * 22 * sx), verts=6)
        # arms hanging forward
        sphere("upperarm", sx * 3.15, 4.0, 0.3, 0.85, G, scale=(0.8, 1.25, 0.85), subdiv=2, seed=int(sx) + 23, displace=0.2)
        sphere("forearm", sx * 3.05, 2.55, 1.25, 0.85, G, scale=(0.85, 1.1, 1.0), subdiv=2, seed=int(sx) + 27, displace=0.22)
        sphere("fist", sx * 2.85, 1.45, 1.95, 0.95, G, scale=(1.0, 0.8, 1.1), subdiv=2, seed=int(sx) + 31, displace=0.25)
        for k in range(3):
            shard("knuckle", sx * 2.85 + (k - 1) * 0.42, 1.55, 2.75, 0.16, 0.5, G, tilt=(65, 0), verts=5)
    # head, hunched forward
    sphere("neck", 0, 5.9, 0.5, 0.8, G, scale=(1.0, 0.7, 1.0), subdiv=2, seed=33, displace=0.15)
    sphere("head", 0, 6.35, 1.0, 1.25, G, scale=(1.05, 0.9, 1.1), subdiv=3, seed=35, displace=0.12)
    # brow ridge
    box("brow", 0, 6.75, 2.05, 2.2, 0.4, 0.55, G, rot_x=-12, bevel=0.06, uv_scale=1.0)
    # SINGLE glowing eye in the face
    sphere("eyesocket", 0, 6.3, 2.05, 0.72, G, scale=(1.0, 1.0, 0.45), subdiv=2)
    cylinder("eye", 0, 6.3, 2.3, 0.56, 0.12, m["eye"], axis="Z", verts=24, uv_scale=1.0)
    torus("eyerim", 0, 6.3, 2.32, 0.6, 0.09, m["brass"], axis="Z", major=28, minor=8)
    # jaw / mouth plates
    box("jaw", 0, 5.6, 1.95, 1.5, 0.45, 0.6, G, rot_x=10, bevel=0.05)
    # crown crystals on head
    for k, (dx, dz, hh, tx, tz) in enumerate(((-0.55, -0.2, 1.1, 0, -18), (0.0, -0.45, 1.5, -18, 0), (0.55, -0.2, 1.0, 0, 18), (0.2, 0.1, 0.8, 10, 6))):
        shard("crown", dx, 7.15, 0.8 + dz, 0.22, hh, C, tilt=(tx, tz), verts=6)
    # back crystal spines
    for k in range(5):
        y = 3.4 + k * 0.55
        shard("spine", 0, y, -2.15 - 0.1 * math.sin(k), 0.26, 1.1 - 0.08 * k, C, tilt=(-40, 0), verts=6)
    # chest energy core cracks around the eye? small glowing seams on chest
    for sx in (-1, 1):
        box("seam", sx * 0.55, 4.3, 1.78, 0.08, 1.2, 0.06, m["rune"], rot_z=sx * 18, bevel=0)
    # frost / snow on top surfaces
    sphere("snowshoulder", -2.9, 6.05, -0.1, 0.9, m["snow"], scale=(1.0, 0.22, 0.95), subdiv=2)
    sphere("snowshoulder", 2.9, 6.05, -0.1, 0.9, m["snow"], scale=(1.0, 0.22, 0.95), subdiv=2)
    sphere("snowback", 0, 5.75, -1.9, 1.2, m["snow"], scale=(1.2, 0.18, 0.6), subdiv=2)
    sphere("snowbase", -2.2, 0.05, -1.6, 0.9, m["snow"], scale=(1.2, 0.18, 0.9), subdiv=2)
    sphere("snowbase", 2.3, 0.05, -1.4, 0.8, m["snow"], scale=(1.1, 0.18, 0.9), subdiv=2)


BUILDERS = {
    "watchtower027": watchtower,
    "thermometry027": thermometry,
    "dragon_pillar027": dragon_pillar,
    "boss_pantong027": boss_pantong,
}
LOW_RATIO = {"watchtower027": 0.4, "thermometry027": 0.4, "dragon_pillar027": 0.4, "boss_pantong027": 0.35}


def centre_xz(objs):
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
    # bake locations so exported nodes are clean
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for s in bpy.context.scene.objects:
            s.select_set(False)
        o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def build(name, outdir, low=False):
    base.reset_scene()
    PARTS.clear()
    BUILDERS[name]()
    base.uv_all()
    base.apply_modifiers(PARTS)
    objs = base.join_by_material()
    if low:
        for o in objs:
            if len(o.data.polygons) < 24:
                continue
            md = o.modifiers.new("dec", "DECIMATE")
            md.decimate_type = "COLLAPSE"
            md.ratio = LOW_RATIO[name]
            md.use_collapse_triangulate = True
        base.apply_modifiers(objs)
    base.ground_and_measure(objs)
    centre_xz(objs)
    os.makedirs(outdir, exist_ok=True)
    path = os.path.join(outdir, name + ("_low" if low else "") + ".glb")
    base.export(path)
    tris = base.count_tris(objs)
    print("BUILT", name, "low" if low else "full", path, "tris", tris, "meshes", len(objs))
    return {"name": name, "low": low, "path": path, "triangles": tris, "meshes": len(objs)}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = "/tmp/f27raw"
    size = 512
    only = None
    if "--out" in argv:
        out = argv[argv.index("--out") + 1]
    if "--tex-size" in argv:
        size = int(argv[argv.index("--tex-size") + 1])
    if "--only" in argv:
        only = set(argv[argv.index("--only") + 1].split(","))
    base.TEX_PATHS.update(f027_textures.save_library(f027_textures.build_library(size), os.path.join(out, "_textures")))
    stats = []
    for name in BUILDERS:
        if only and name not in only:
            continue
        stats.append(build(name, out))
        stats.append(build(name, out, low=True))
    json.dump(stats, open(os.path.join(out, "build_landmarks_stats.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
