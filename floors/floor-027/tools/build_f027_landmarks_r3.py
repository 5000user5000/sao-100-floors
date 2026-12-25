"""Floor 027 round 3 - commercial-grade detail upgrade of the 4 landmark / boss models.

  watchtower027.glb     守望台  buttressed masonry base, exposed diagonal timber trusses, corbels,
                               balustered lookout gallery, steep pointed snow roof, icicles, iron brazier
  thermometry027.glb    測溫所  dressed-stone hut, tapered curved chimney, brass steam pipes with flanges,
                               rivets, elbows, valve wheels, dial gauges, thick snow roof, arched windows
  dragon_pillar027.glb  龍眠迴廊 fluted carved shaft, moldings, chipped edges, jagged fracture, tilted
                               broken arch, rubble, glowing amber / ice-blue fissures, sculpted drifts
  boss_pantong027.glb   磐瞳    layered angular basalt armour plates, dorsal ridges, crystal-spiked
                               pauldrons, floating rune rings, recessed glowing single eye

Reuses helpers from build_f027_models.py / build_f027_landmarks.py. Output names are unchanged:
  <out>/<name>.glb and <out>/<name>_low.glb

Usage:
  blender -b --factory-startup -P build_f027_landmarks_r3.py -- --out /tmp/f27raw [--tex-size 512] [--only a,b]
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
import build_f027_landmarks as r2  # noqa: E402
from build_f027_models import (B, box, cylinder, cone, sphere, mesh_from_placed, prism,  # noqa: E402
                               gable_roof, snow_on_gable, material, lerp, TAU)
from build_f027_landmarks import torus, beam, shard  # noqa: E402

PARTS = base.PARTS


# ------------------------------------------------------------------ materials
def _set_input(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def crystal_material():
    m = material("crystal", "crystal_gloss")
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    _set_input(bsdf, ["Transmission Weight", "Transmission"], 0.35)
    _set_input(bsdf, ["Coat Weight", "Clearcoat"], 0.6)
    bsdf.inputs["Emission Color"].default_value = (0.45, 0.75, 1.0, 1)
    bsdf.inputs["Emission Strength"].default_value = 0.35
    return m


def glow_material(fam, name, strength, tint=None):
    m = material(fam, name, emissive=strength)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Emission Strength"].default_value = strength
    return m


def solid_glow(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Roughness"].default_value = 0.3
    return m


def LM():
    m = r2.LM()
    m.update({
        "crystal_gloss": crystal_material(),
        "rune_amber": glow_material("rune", "rune_amber", 6.0),
        "crack_glow": glow_material("rune", "crack_glow", 7.0),
        "eye_deep": glow_material("eye", "eye_deep", 6.0),
        "fire_hot": glow_material("fire", "fire_hot", 8.0),
        "window_warm": glow_material("glow", "window_warm", 4.0),
        "basalt": material("granite", "basalt", tint=(0.82, 0.84, 0.9, 1)),
        "amber_solid": solid_glow("amber_solid", (1.0, 0.55, 0.12), 5.0),
        "ice_solid": solid_glow("ice_solid", (0.35, 0.8, 1.0), 5.0),
        "flame_solid": solid_glow("flame_solid", (1.0, 0.45, 0.08), 6.0),
    })
    # amber tint for rune rings: multiply emissive texture colour
    for key, col in (("rune_amber", (1.0, 0.62, 0.18, 1)),):
        mtl = m[key]
        nt = mtl.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        src = bsdf.inputs["Emission Color"].links[0].from_socket
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        nt.links.new(src, mix.inputs[6])
        mix.inputs[7].default_value = col
        nt.links.new(mix.outputs[2], bsdf.inputs["Emission Color"])
    return m


# ------------------------------------------------------------------ helpers
def lathe(name, profile, mat, segs=24, cx=0.0, cz=0.0, flute=0.0, flute_n=0, uv_scale=1.0, smooth=True, cap=True):
    """Revolve a (radius, y) profile around the vertical axis. Optional sinusoidal fluting."""
    verts, faces = [], []
    n = len(profile)
    for i in range(segs):
        a = i * TAU / segs
        f = 1.0
        if flute_n:
            f = 1.0 - flute * (0.5 + 0.5 * math.cos(a * flute_n))
        for (r, y) in profile:
            rr = r * (f if r > 0.001 else 1.0)
            verts.append((cx + math.cos(a) * rr, y, cz + math.sin(a) * rr))
    for i in range(segs):
        j = (i + 1) % segs
        for k in range(n - 1):
            faces.append([i * n + k, j * n + k, j * n + k + 1, i * n + k + 1])
    if cap:
        if profile[0][0] > 0.001:
            faces.append([i * n for i in range(segs)][::-1])
        if profile[-1][0] > 0.001:
            faces.append([i * n + n - 1 for i in range(segs)])
    return mesh_from_placed(name, verts, faces, mat, 0.0, uv_scale, smooth)


def tube_path(name, pts, r, mat, sides=8, uv_scale=0.6):
    """Tube swept along a polyline of placed points."""
    verts, faces = [], []
    P = [Vector(p) for p in pts]
    for i, p in enumerate(P):
        if i == 0:
            t = (P[1] - P[0]).normalized()
        elif i == len(P) - 1:
            t = (P[-1] - P[-2]).normalized()
        else:
            t = (P[i + 1] - P[i - 1]).normalized()
        up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        n1 = t.cross(up).normalized()
        n2 = t.cross(n1).normalized()
        for s in range(sides):
            a = s * TAU / sides
            q = p + (n1 * math.cos(a) + n2 * math.sin(a)) * r
            verts.append(tuple(q))
    for i in range(len(P) - 1):
        for s in range(sides):
            s2 = (s + 1) % sides
            faces.append([i * sides + s, i * sides + s2, (i + 1) * sides + s2, (i + 1) * sides + s])
    faces.append(list(range(sides))[::-1])
    faces.append([(len(P) - 1) * sides + s for s in range(sides)])
    return mesh_from_placed(name, verts, faces, mat, 0.0, uv_scale, True)


def orient_cylinder(name, p, direction, r, h, mat, verts=12, r2=None):
    """Cylinder centred at placed p aligned with placed direction."""
    d = Vector(direction).normalized()
    o = cylinder(name, p[0], p[1], p[2], r, h, mat, verts=verts, r2=r2)
    db = B(d.x, d.y, d.z).normalized()
    q = Vector((0, 0, 1)).rotation_difference(db)
    o.matrix_world = Matrix.Translation(B(*p)) @ q.to_matrix().to_4x4()
    return o


def rock_chunk(name, cx, cy, cz, r, mat, seed=1, scale=(1, 0.7, 1), subdiv=1, disp=0.3, rot_y=0):
    o = sphere(name, cx, cy, cz, r, mat, scale=scale, subdiv=subdiv, seed=seed, displace=disp)
    o.rotation_euler = (0, 0, math.radians(rot_y))
    for p in o.data.polygons:
        p.use_smooth = False
    return o


def snow_drift(name, cx, cy, cz, r, mat, scale=(1.2, 0.22, 0.9), seed=1, subdiv=2):
    return sphere(name, cx, cy, cz, r, mat, scale=scale, subdiv=subdiv, seed=seed, displace=0.12)


def hip_roof(name, half_eave, y_eave, half_top, y_top, mat, cx=0.0, cz=0.0, rot=45):
    """Square pyramidal frustum (hip roof) - used for roof and snow layers."""
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=half_eave * math.sqrt(2), radius2=half_top * math.sqrt(2),
                                    depth=max(y_top - y_eave, 0.01))
    o = bpy.context.active_object
    o.name = name
    M = Matrix.Rotation(math.radians(rot), 4, "Z")
    o.matrix_world = Matrix.Translation(B(cx, (y_eave + y_top) / 2, cz)) @ M
    return base._finish(o, mat, 0.0, False, 1.2)


def ring_mesh(name, R, half_w, thick, mat, segs=48, cx=0, cy=0, cz=0, tilt=(0, 0, 0), uv_scale=0.8):
    """Flat band ring (annulus with thickness) in the vertical XY plane facing +Z, then tilted."""
    verts, faces = [], []
    prof = [(R - half_w, -thick / 2), (R + half_w, -thick / 2), (R + half_w, thick / 2), (R - half_w, thick / 2)]
    for i in range(segs):
        a = i * TAU / segs
        for (rr, zz) in prof:
            verts.append((math.cos(a) * rr, math.sin(a) * rr, zz))
    n = len(prof)
    for i in range(segs):
        j = (i + 1) % segs
        for k in range(n):
            k2 = (k + 1) % n
            faces.append([i * n + k, j * n + k, j * n + k2, i * n + k2])
    o = mesh_from_placed(name, verts, faces, mat, 0.0, uv_scale, False)
    rx, ry, rz = [math.radians(t) for t in tilt]
    # placed rotations -> blender: placed X = blender X, placed Y = blender Z, placed Z = blender -Y
    Rb = Matrix.Rotation(ry, 4, "Z") @ Matrix.Rotation(-rz, 4, "Y") @ Matrix.Rotation(rx, 4, "X")
    o.matrix_world = Matrix.Translation(B(cx, cy, cz)) @ Rb
    return o


# ----------------------------------------------------------------------------
# 1. 守望台 watchtower
# ----------------------------------------------------------------------------
def watchtower():
    m = LM()
    S, T, I, SN = m["stone"], m["timber"], m["iron"], m["snow"]
    # --- masonry plinth with moldings
    box("plinth0", 0, 0.18, 0, 5.6, 0.36, 5.6, S, bevel=0.06, uv_scale=1.5)
    box("plinth1", 0, 0.46, 0, 5.2, 0.2, 5.2, S, bevel=0.05, uv_scale=1.5)
    box("base", 0, 1.45, 0, 4.6, 1.8, 4.6, S, bevel=0.05, uv_scale=1.6)
    box("cornice", 0, 2.45, 0, 5.0, 0.22, 5.0, S, bevel=0.05, uv_scale=1.5)
    box("cornice2", 0, 2.66, 0, 4.8, 0.2, 4.8, S, bevel=0.04, uv_scale=1.5)
    # quoins on the four corners
    for sx in (-1, 1):
        for sz in (-1, 1):
            for k in range(5):
                w = 0.62 if k % 2 == 0 else 0.46
                d = 0.46 if k % 2 == 0 else 0.62
                box("quoin", sx * 2.3, 0.72 + k * 0.35, sz * 2.3, w, 0.32, d, S, bevel=0.025, uv_scale=0.9)
    # angled corner buttresses
    for sx in (-1, 1):
        for sz in (-1, 1):
            a = math.degrees(math.atan2(sx, sz))
            box("buttress", sx * 2.55, 1.25, sz * 2.55, 0.7, 2.5, 0.7, S, rot_y=45, bevel=0.04, uv_scale=1.2)
            # sloped buttress cap
            box("buttresscap", sx * 2.62, 2.62, sz * 2.62, 0.8, 0.5, 0.8, S, rot_y=45, bevel=0.03, uv_scale=1.0)
            box("buttresssnow", sx * 2.62, 2.91, sz * 2.62, 0.84, 0.1, 0.84, SN, rot_y=45, bevel=0.04)
    # stone steps to the door (front +Z)
    for k in range(4):
        box("step", 0, 0.09 + k * 0.17, 3.25 - k * 0.32, 1.8 - k * 0.05, 0.18, 0.34, S, bevel=0.025, uv_scale=1.0)
    box("door", 0, 1.45, 2.32, 1.0, 1.8, 0.08, m["planks"], bevel=0.01)
    for sx in (-1, 1):
        box("doorjamb", sx * 0.6, 1.5, 2.34, 0.2, 1.95, 0.12, S, bevel=0.02)
    # arch voussoirs over door
    for k in range(7):
        a = math.pi * (k + 0.5) / 7
        box("voussoir", math.cos(a) * 0.68, 2.45 + math.sin(a) * 0.68, 2.35, 0.26, 0.3, 0.14, S, rot_z=math.degrees(a) - 90, bevel=0.015)
    box("arrowslit", 1.4, 1.6, 2.31, 0.16, 0.7, 0.04, I, bevel=0)
    box("arrowslit", -1.4, 1.6, 2.31, 0.16, 0.7, 0.04, I, bevel=0)
    # snow drifts at base
    snow_drift("drift", -2.6, 0.02, 1.6, 0.9, SN, (1.3, 0.25, 0.8), 3)
    snow_drift("drift", 2.4, 0.02, -2.2, 0.8, SN, (1.2, 0.22, 0.9), 4)
    box("plinthsnow", 0, 0.38, 0, 5.64, 0.06, 5.64, SN, bevel=0.03)
    box("cornicesnow", 0, 2.8, 0, 4.84, 0.08, 4.84, SN, bevel=0.03)

    # --- timber tower: legs, girts, exposed diagonal trusses
    legs = [(-1.7, -1.7), (1.7, -1.7), (-1.7, 1.7), (1.7, 1.7)]
    leg_bot, leg_top = 2.75, 8.7
    for (x, z) in legs:
        box("leg", x, (leg_bot + leg_top) / 2, z, 0.38, leg_top - leg_bot, 0.38, T, bevel=0.03, uv_scale=0.8)
        box("legband", x, leg_bot + 0.2, z, 0.46, 0.12, 0.46, I, bevel=0.01)
        box("legband", x, leg_top - 0.25, z, 0.46, 0.12, 0.46, I, bevel=0.01)
        # corbels under gallery
        for (dx, dz) in ((0.45 if x < 0 else -0.45, 0), (0, 0.45 if z < 0 else -0.45)):
            beam("corbel", (x, leg_top - 1.1, z), (x + dx * 1.6, leg_top - 0.1, z + dz * 1.6), 0.16, T)
    storeys = [(3.0, 5.75), (5.75, 8.45)]
    for (y0, y1) in storeys:
        for s in (-1, 1):
            box("girt", 0, y0, s * 1.7, 3.8, 0.22, 0.2, T, bevel=0.015)
            box("girt", s * 1.7, y0, 0, 0.2, 0.22, 3.8, T, bevel=0.015)
            box("girt", 0, y1, s * 1.7, 3.8, 0.22, 0.2, T, bevel=0.015)
            box("girt", s * 1.7, y1, 0, 0.2, 0.22, 3.8, T, bevel=0.015)
        # X cross bracing on each face
        for s in (-1, 1):
            beam("xbrace", (-1.7, y0 + 0.1, s * 1.72), (1.7, y1 - 0.1, s * 1.72), 0.15, T)
            beam("xbrace", (1.7, y0 + 0.1, s * 1.72), (-1.7, y1 - 0.1, s * 1.72), 0.15, T)
            beam("xbrace", (s * 1.72, y0 + 0.1, -1.7), (s * 1.72, y1 - 0.1, 1.7), 0.15, T)
            beam("xbrace", (s * 1.72, y0 + 0.1, 1.7), (s * 1.72, y1 - 0.1, -1.7), 0.15, T)
        # iron strap plates at brace crossings
        for s in (-1, 1):
            box("strap", 0, (y0 + y1) / 2, s * 1.82, 0.3, 0.3, 0.04, I, bevel=0.005)
            box("strap", s * 1.82, (y0 + y1) / 2, 0, 0.04, 0.3, 0.3, I, bevel=0.005)
    # mid landing platform
    box("landing", 0, 5.75, 0, 3.9, 0.14, 3.9, m["planks"], bevel=0.015, uv_scale=1.0)
    # ladder with rungs, front
    for sx in (-0.32, 0.32):
        beam("ladderrail", (sx, 0.6, 2.55), (sx, 8.8, 2.05), 0.08, T, bevel=0.006)
    for k in range(17):
        y = 1.0 + k * 0.45
        z = 2.55 - (y - 0.6) / (8.8 - 0.6) * 0.5
        cylinder("rung", 0, y, z, 0.03, 0.66, T, axis="X", verts=6)

    # --- lookout gallery
    deck_y = 8.85
    box("deckjoist", 0, deck_y - 0.22, 0, 5.6, 0.18, 0.22, T, bevel=0.012)
    box("deckjoist", 0, deck_y - 0.22, 0, 0.22, 0.18, 5.6, T, bevel=0.012)
    npl = 14
    for k in range(npl):
        x = -2.8 + (k + 0.5) * 5.6 / npl
        box("deckplank", x, deck_y, 0, 5.6 / npl - 0.03, 0.12, 5.7, m["planks"], bevel=0.012, uv_scale=1.0)
    box("deckedge", 0, deck_y - 0.05, 2.86, 5.75, 0.2, 0.08, T, bevel=0.01)
    box("deckedge", 0, deck_y - 0.05, -2.86, 5.75, 0.2, 0.08, T, bevel=0.01)
    box("deckedge", 2.86, deck_y - 0.05, 0, 0.08, 0.2, 5.75, T, bevel=0.01)
    box("deckedge", -2.86, deck_y - 0.05, 0, 0.08, 0.2, 5.75, T, bevel=0.01)
    # railing: posts, balusters, handrail, snow on rail
    rail_h = 1.05
    posts = []
    for s in (-1, 1):
        for t in (-2.7, -0.9, 0.9, 2.7):
            posts.append((t, s * 2.7))
            posts.append((s * 2.7, t))
    seen = set()
    for (x, z) in posts:
        key = (round(x, 2), round(z, 2))
        if key in seen:
            continue
        seen.add(key)
        box("railpost", x, deck_y + 0.06 + rail_h / 2 + 0.05, z, 0.14, rail_h + 0.1, 0.14, T, bevel=0.012)
        box("postcap", x, deck_y + rail_h + 0.2, z, 0.19, 0.06, 0.19, T, bevel=0.012)
    for s in (-1, 1):
        for k in range(15):
            t = -2.7 + (k + 0.5) * 5.4 / 15
            if min(abs(t + 2.7), abs(t + 0.9), abs(t - 0.9), abs(t - 2.7)) < 0.12:
                continue
            lathe("baluster", [(0.035, 0), (0.055, 0.15), (0.035, 0.35), (0.05, 0.55), (0.035, 0.8)], T, segs=8, cx=t, cz=s * 2.7)
            PARTS[-1].location.z += deck_y + 0.06
            lathe("baluster", [(0.035, 0), (0.055, 0.15), (0.035, 0.35), (0.05, 0.55), (0.035, 0.8)], T, segs=8, cx=s * 2.7, cz=t)
            PARTS[-1].location.z += deck_y + 0.06
        box("handrail", 0, deck_y + rail_h + 0.12, s * 2.7, 5.6, 0.1, 0.18, T, bevel=0.015)
        box("handrail", s * 2.7, deck_y + rail_h + 0.12, 0, 0.18, 0.1, 5.6, T, bevel=0.015)
        box("railsnow", 0, deck_y + rail_h + 0.2, s * 2.7, 5.6, 0.07, 0.22, SN, bevel=0.025)
        box("railsnow", s * 2.7, deck_y + rail_h + 0.2, 0, 0.22, 0.07, 5.6, SN, bevel=0.025)
        box("midrail", 0, deck_y + 0.2, s * 2.7, 5.5, 0.08, 0.1, T, bevel=0.008)
        box("midrail", s * 2.7, deck_y + 0.2, 0, 0.1, 0.08, 5.5, T, bevel=0.008)
    # gallery snow patches on deck
    snow_drift("decksnow", -1.6, deck_y + 0.06, -1.8, 0.8, SN, (1.4, 0.12, 1.0), 5)

    # roof support posts + knee braces
    rp_top = 11.0
    for (x, z) in [(-2.45, -2.45), (2.45, -2.45), (-2.45, 2.45), (2.45, 2.45)]:
        box("roofpost", x, deck_y + (rp_top - deck_y) / 2, z, 0.22, rp_top - deck_y, 0.22, T, bevel=0.015)
        beam("knee", (x, rp_top - 0.75, z), (x * 0.7, rp_top - 0.05, z * 0.7), 0.12, T)
        beam("knee", (x, deck_y + 0.7, z), (x * 0.78, deck_y + 0.08, z * 0.78), 0.1, T)
    for s in (-1, 1):
        box("roofplate", 0, rp_top, s * 2.45, 5.2, 0.18, 0.2, T, bevel=0.012)
        box("roofplate", s * 2.45, rp_top, 0, 0.2, 0.18, 5.2, T, bevel=0.012)

    # --- steep pointed roof with overhanging snow eaves
    eave_y, apex_y, half = 10.95, 14.3, 3.45
    hip_roof("roof", half, eave_y, 0.0, apex_y, m["roof"])
    # fascia boards under eaves
    for s in (-1, 1):
        box("fascia", 0, eave_y - 0.08, s * half, half * 2 + 0.05, 0.2, 0.08, T, bevel=0.01)
        box("fascia", s * half, eave_y - 0.08, 0, 0.08, 0.2, half * 2 + 0.05, T, bevel=0.01)
    # snow: thick blanket slightly larger, with overhanging lip
    hip_roof("roofsnow", half * 0.97, eave_y + 0.12, 0.0, apex_y + 0.18, SN)
    hip_roof("snowlip", half + 0.12, eave_y + 0.02, half * 0.9, eave_y + 0.3, SN)
    # ridge hips: corner rafters
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam("hiprafter", (sx * (half + 0.02), eave_y + 0.05, sz * (half + 0.02)), (0, apex_y + 0.2, 0), 0.1, SN, bevel=0.03)
    # icicles around roofline
    rnd = random.Random(12)
    for side in range(4):
        for k in range(9):
            t = -half + 0.25 + (k + 0.5) * (2 * half - 0.5) / 9
            x, z = [(t, half + 0.08), (t, -half - 0.08), (half + 0.08, t), (-half - 0.08, t)][side]
            L = rnd.uniform(0.35, 0.9)
            o = cone("icicle", x, eave_y - 0.12 - L / 2, z, rnd.uniform(0.035, 0.06), L, m["ice"], verts=7)
            o.rotation_euler = (math.pi, 0, 0)
    # finial
    cylinder("finial", 0, apex_y + 0.35, 0, 0.06, 0.4, I, verts=8)

    # --- wrought-iron brazier with ribs and brackets
    by = apex_y + 0.55
    lathe("brazierbowl", [(0.0, 0.0), (0.28, 0.02), (0.5, 0.18), (0.58, 0.42), (0.56, 0.48), (0.5, 0.46), (0.44, 0.2), (0.0, 0.12)], I, segs=16, uv_scale=0.6)
    PARTS[-1].location.z += by
    for k in range(8):
        a = k * TAU / 8
        beam("brazierrib", (math.cos(a) * 0.3, by + 0.02, math.sin(a) * 0.3), (math.cos(a) * 0.6, by + 0.5, math.sin(a) * 0.6), 0.045, I, bevel=0.005)
        # curled bracket feet
        beam("brazierbracket", (math.cos(a) * 0.2, by - 0.02, math.sin(a) * 0.2), (math.cos(a) * 0.42, by - 0.3, math.sin(a) * 0.42), 0.04, I, bevel=0.004)
    torus("brazierband", 0, by + 0.3, 0, 0.55, 0.03, I, major=24, minor=6)
    torus("brazierband", 0, by + 0.47, 0, 0.58, 0.035, I, major=24, minor=6)
    # fire
    sphere("coals", 0, by + 0.36, 0, 0.42, m["fire_hot"], scale=(1, 0.45, 1), subdiv=2)
    for k in range(5):
        a = k * TAU / 5
        o = cone("flame", math.cos(a) * 0.16, by + 0.75, math.sin(a) * 0.16, 0.13, 0.7 + 0.15 * (k % 2), m["flame_solid"], verts=7)
    cone("flamecore", 0, by + 1.05, 0, 0.26, 1.3, m["flame_solid"], verts=8)
    # hanging lanterns under gallery corners + vigil bells
    for (x, z) in [(-2.4, 2.4), (2.4, 2.4), (2.4, -2.4), (-2.4, -2.4)]:
        cylinder("lanternchain", x, deck_y - 0.45, z, 0.012, 0.3, I, verts=5)
        lathe("lantern", [(0.1, 0), (0.16, 0.08), (0.16, 0.34), (0.1, 0.42)], m["lantern"], segs=6, cx=x, cz=z)
        PARTS[-1].location.z += deck_y - 0.95
        cone("lanterncap", x, deck_y - 0.5, z, 0.2, 0.12, I, verts=6)
    for k in range(5):
        x = -1.6 + k * 0.8
        cylinder("bellcord", x, deck_y - 0.2, 2.72, 0.012, 0.22, I, verts=5)
        lathe("bell", [(0.15, 0), (0.13, 0.08), (0.08, 0.22), (0.03, 0.27)], m["brass"], segs=10, cx=x, cz=2.72)
        PARTS[-1].location.z += deck_y - 0.58


# ----------------------------------------------------------------------------
# 2. 測溫所 thermometry station
# ----------------------------------------------------------------------------
def arch_window(m, cx, cy, cz, axis, w=1.0, h=1.3, sign=1):
    """Arched multi-pane window. axis 'Z': faces +/-Z (sign), axis 'X': faces +/-X."""
    r = w / 2
    S, T = m["stone"], m["timber"]
    G = m["window_warm"]
    # glass: rectangle + semicircle
    pts = [(-r, 0), (r, 0), (r, h - r)]
    for k in range(1, 10):
        a = math.pi * k / 10
        pts.append((math.cos(a) * r, h - r + math.sin(a) * r))
    pts.append((-r, h - r))
    n = len(pts)
    if axis == "Z":
        verts = [(cx + x, cy + y, cz) for (x, y) in pts] + [(cx + x, cy + y, cz + 0.05 * sign) for (x, y) in pts]
    else:
        verts = [(cx, cy + y, cz + x) for (x, y) in pts] + [(cx + 0.05 * sign, cy + y, cz + x) for (x, y) in pts]
    faces = [list(range(n)), list(range(n, 2 * n))[::-1]]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, i + n, j + n, j])
    mesh_from_placed("archglass", verts, faces, G, 0, 1.0)
    # stone surround + voussoirs
    def put(name, u, y, du, dy, depth, mat, rot=0, bevel=0.012):
        if axis == "Z":
            box(name, cx + u, y, cz + 0.06 * sign, du, dy, depth, mat, rot_z=rot if sign > 0 else -rot, bevel=bevel)
        else:
            box(name, cx + 0.06 * sign, y, cz + u, depth, dy, du, mat, rot_x=-rot * sign, bevel=bevel)
    for s in (-1, 1):
        put("jamb", s * (r + 0.11), cy + (h - r) / 2, 0.2, h - r + 0.05, 0.16, S)
    put("sill", 0, cy - 0.08, w + 0.5, 0.14, 0.26, S)
    put("sillsnow", 0, cy + 0.02, w + 0.52, 0.06, 0.28, m["snow"], bevel=0.02)
    nv = 9
    for k in range(nv):
        a = math.pi * (k + 0.5) / nv
        put("voussoir", math.cos(a) * (r + 0.13), cy + h - r + math.sin(a) * (r + 0.13), 0.22, 0.3, 0.16, S, rot=math.degrees(a) - 90)
    put("keystone", 0, cy + h + 0.16, 0.26, 0.4, 0.2, S)
    # mullions
    put("mullion", 0, cy + (h - r) / 2 + 0.0, 0.05, h - r, 0.08, T, bevel=0.004)
    put("mullion", 0, cy + h - r, 0.05, r, 0.08, T, bevel=0.004)
    for yy in (0.33, 0.66):
        put("transom", 0, cy + (h - r) * yy, w, 0.05, 0.08, T, bevel=0.004)
    # radial muntins in arch
    for a_deg in (45, 90, 135):
        a = math.radians(a_deg)
        put("radial", math.cos(a) * r / 2, cy + h - r + math.sin(a) * r / 2, 0.045, r, 0.08, T, rot=a_deg - 90, bevel=0.003)


def thermometry():
    m = LM()
    S, T, SN, BR, I = m["stone"], m["timber"], m["snow"], m["brass"], m["iron"]
    hx = -1.4
    hw, hd = 2.6, 2.3
    # foundation & plinth molding
    box("foundation", hx, 0.2, 0, hw * 2 + 0.6, 0.4, hd * 2 + 0.6, S, bevel=0.05, uv_scale=1.4)
    box("plinth", hx, 0.5, 0, hw * 2 + 0.3, 0.2, hd * 2 + 0.3, S, bevel=0.04, uv_scale=1.4)
    box("walls", hx, 0.6 + 1.5, 0, hw * 2, 3.0, hd * 2, S, bevel=0.03, uv_scale=1.5)
    box("stringcourse", hx, 2.35, 0, hw * 2 + 0.1, 0.12, hd * 2 + 0.1, S, bevel=0.025, uv_scale=1.2)
    box("eaveband", hx, 3.52, 0, hw * 2 + 0.25, 0.18, hd * 2 + 0.25, S, bevel=0.035, uv_scale=1.2)
    # quoins
    for sx in (-1, 1):
        for sz in (-1, 1):
            for k in range(7):
                w = 0.6 if k % 2 == 0 else 0.42
                d = 0.42 if k % 2 == 0 else 0.6
                box("quoin", hx + sx * hw, 0.8 + k * 0.4, sz * hd, w, 0.37, d, S, bevel=0.025, uv_scale=0.9)
    # plank door with iron straps, arched stone head
    dx = hx - 1.0
    box("door", dx, 0.6 + 1.05, hd + 0.03, 1.1, 2.1, 0.08, m["planks"], bevel=0.01)
    for yy in (0.95, 1.7, 2.4):
        box("doorstrap", dx, yy, hd + 0.08, 1.0, 0.07, 0.03, I, bevel=0.004)
    for sx in (-1, 1):
        box("doorjamb", dx + sx * 0.66, 1.65, hd + 0.06, 0.22, 2.15, 0.14, S, bevel=0.02)
    for k in range(7):
        a = math.pi * (k + 0.5) / 7
        box("doorvoussoir", dx + math.cos(a) * 0.74, 2.7 + math.sin(a) * 0.5, hd + 0.07, 0.26, 0.3, 0.16, S, rot_z=math.degrees(a) - 90, bevel=0.015)
    cylinder("doorring", dx + 0.35, 1.6, hd + 0.1, 0.07, 0.03, BR, axis="Z", verts=12)
    for k in range(2):
        box("step", dx, 0.1 + k * 0.2, hd + 0.75 - k * 0.3, 1.8, 0.2, 0.34, S, bevel=0.025)
    # arched windows
    arch_window(m, hx + 1.05, 1.55, hd + 0.01, "Z", 1.0, 1.45, 1)
    arch_window(m, hx + 0.2, 1.55, -hd - 0.01, "Z", 1.1, 1.45, -1)
    arch_window(m, hx - hw - 0.01, 1.55, 0.1, "X", 1.0, 1.45, -1)
    # gable ends
    eave, ridge = 3.6, 5.35
    for sx in (-1, 1):
        x0 = hx + sx * hw - 0.06
        x1 = hx + sx * hw + 0.06
        verts = [(x0, eave, -hd), (x0, eave, hd), (x0, ridge - 0.25, 0), (x1, eave, -hd), (x1, eave, hd), (x1, ridge - 0.25, 0)]
        faces = [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]]
        mesh_from_placed("gable", verts, faces, S, 0, 1.5)
        # round gable vent
        cylinder("gablevent", hx + sx * (hw + 0.07), eave + 0.75, 0, 0.26, 0.04, I, axis="X", verts=14)
    # roof with exposed rafter tails
    rw, rd = hw * 2 + 1.0, hd * 2 + 1.1
    gable_roof("roof", hx, 0, rw, rd, eave, ridge, m["roof"], thickness=0.16)
    for k in range(9):
        x = hx - rw / 2 + 0.3 + k * (rw - 0.6) / 8
        for sz in (-1, 1):
            box("raftertail", x, eave - 0.2, sz * (rd / 2 - 0.1), 0.1, 0.12, 0.5, T, rot_x=sz * 20, bevel=0.008)
    # thick sculpted snow roof: two stacked layers + rounded eave rolls + ridge crest
    snow_on_gable("snow1", hx, 0, rw, rd, eave, ridge, SN, lift=0.02, shrink=0.0)
    snow_on_gable("snow2", hx, 0, rw, rd, eave, ridge, SN, lift=0.14, shrink=0.12)
    for sz in (-1, 1):
        cylinder("snowroll", hx, eave + 0.12, sz * (rd / 2 + 0.02), 0.17, rw + 0.1, SN, axis="X", verts=10)
    cylinder("snowridge", hx, ridge + 0.2, 0, 0.2, rw + 0.05, SN, axis="X", verts=10)
    snow_drift("snowlump", hx + 1.2, ridge - 0.55, rd * 0.22, 0.9, SN, (1.3, 0.22, 0.8), 7)
    rnd = random.Random(5)
    for sz in (-1, 1):
        for k in range(10):
            x = hx - rw / 2 + 0.3 + k * (rw - 0.6) / 9 + rnd.uniform(-0.05, 0.05)
            L = rnd.uniform(0.2, 0.55)
            o = cone("icicle", x, eave - 0.2 - L / 2, sz * (rd / 2 + 0.05), rnd.uniform(0.03, 0.055), L, m["ice"], verts=7)
            o.rotation_euler = (math.pi, 0, 0)
    # curved / tapered stone chimney
    chx, chz = hx - 1.45, -0.7
    prof = []
    for k in range(9):
        t = k / 8
        y = 3.9 + t * 2.6
        rr = 0.5 - 0.18 * t + 0.04 * math.sin(t * math.pi)
        prof.append((rr, y))
    # curved tapered chimney: stacked stone courses, each offset along a gentle arc
    def ch_off(t):
        return 0.55 * (1 - math.cos(t * math.pi * 0.5))
    courses = 8
    for k in range(courses):
        t0, t1 = k / courses, (k + 1) / courses
        y0, y1 = 3.9 + t0 * 3.0, 3.9 + t1 * 3.0 + 0.01
        r0 = 0.52 - 0.2 * t0
        r1 = 0.52 - 0.2 * t1
        lathe("chimneycourse", [(r0 + 0.015, y0), (r0, y0 + 0.03), (r1, y1)], S, segs=14, cx=chx + ch_off((t0 + t1) / 2), cz=chz, uv_scale=0.8)
    topx = chx + ch_off(1.0)
    for tt, rr in ((0.25, 0.5), (0.62, 0.42)):
        yy = 3.9 + tt * 3.0
        lathe("chimneyring", [(rr + 0.06, yy), (rr + 0.08, yy + 0.08), (rr + 0.06, yy + 0.16)], S, segs=14, cx=chx + ch_off(tt), cz=chz, uv_scale=0.8)
    lathe("chimneycap", [(0.42, 6.9), (0.5, 6.98), (0.5, 7.08), (0.2, 7.12), (0.2, 7.35), (0.0, 7.35)], S, segs=14, cx=topx, cz=chz, uv_scale=0.8)
    lathe("chimneysnow", [(0.5, 7.08), (0.52, 7.14), (0.24, 7.2), (0.0, 7.2)], SN, segs=14, cx=topx, cz=chz)
    box("chimneybase", chx, 4.0, chz, 1.1, 0.5, 1.1, S, bevel=0.03)

    # ---- brass apparatus on the right (+X)
    ax = hx + hw
    px, pz = ax + 0.5, -1.3
    # vertical steam riser
    cylinder("riser", px, 2.6, pz, 0.15, 5.0, BR, verts=14)
    for yy in (0.55, 1.9, 3.3, 4.6):
        cylinder("flange", px, yy, pz, 0.25, 0.07, BR, verts=14)
        cylinder("flangegasket", px, yy + 0.045, pz, 0.2, 0.02, I, verts=14)
        for k in range(6):
            a = k * TAU / 6
            sphere("rivet", px + math.cos(a) * 0.215, yy + 0.04, pz + math.sin(a) * 0.215, 0.028, I, subdiv=1)
    # elbow at top -> horizontal to condenser, and exhaust cowl
    tube_path("elbow", [(px, 5.05, pz), (px, 5.3, pz), (px + 0.12, 5.45, pz + 0.1), (px + 0.35, 5.5, pz + 0.3), (px + 0.7, 5.5, pz + 0.7)], 0.15, BR, sides=12)
    lathe("cowl", [(0.17, 5.1), (0.2, 5.2), (0.34, 5.35), (0.36, 5.42), (0.0, 5.42)], I, segs=14, cx=px, cz=pz)
    # horizontal feed from wall
    cylinder("feed", ax + 0.25, 1.25, pz, 0.11, 0.55, BR, axis="X", verts=12)
    cylinder("feedflange", ax + 0.08, 1.25, pz, 0.19, 0.06, BR, axis="X", verts=12)
    # valve wheel with spokes
    torus("valvewheel", px, 1.75, pz + 0.36, 0.24, 0.035, I, axis="Z", major=20, minor=6)
    for k in range(4):
        a = k * math.pi / 4
        box("valvespoke", px, 1.75, pz + 0.36, 0.46, 0.03, 0.03, I, rot_z=math.degrees(a), bevel=0)
    cylinder("valvestem", px, 1.75, pz + 0.2, 0.045, 0.34, BR, axis="Z", verts=8)
    cylinder("valvebody", px, 1.75, pz, 0.2, 0.3, BR, verts=12)
    # condenser coil with end fittings
    coil_x, coil_z = ax + 1.35, 0.95
    turns, seg = 7, 16
    R = 0.55
    pts = []
    for i in range(turns * seg + 1):
        t = i / seg
        a = t * TAU
        pts.append((coil_x + math.cos(a) * R, 0.6 + t * 0.38, coil_z + math.sin(a) * R))
    tube_path("coil", pts, 0.055, BR, sides=7)
    lathe("coilcore", [(0.22, 0.35), (0.22, 3.55), (0.3, 3.6), (0.3, 3.7), (0.0, 3.7)], I, segs=14, cx=coil_x, cz=coil_z)
    lathe("coilbase", [(0.85, 0.0), (0.85, 0.25), (0.75, 0.35), (0.0, 0.35)], S, segs=16, cx=coil_x, cz=coil_z, uv_scale=1.0)
    tube_path("coilfeed", [(px + 0.7, 5.5, pz + 0.7), (coil_x, 5.5, coil_z - 0.6), (coil_x, 3.75, coil_z)], 0.07, BR, sides=8)
    tube_path("coilout", [(coil_x + R, 0.6, coil_z), (coil_x + 1.0, 0.45, coil_z + 0.3), (coil_x + 1.0, 0.1, coil_z + 0.3)], 0.06, BR, sides=8)
    # gauge stand with dial faces
    gx, gz = ax + 0.95, hd + 0.6
    for sx in (-0.6, 0.6):
        cylinder("gaugepost", gx + sx, 0.6, gz, 0.06, 1.2, I, verts=8)
        box("gaugefoot", gx + sx, 0.05, gz, 0.22, 0.1, 0.22, S, bevel=0.015)
    box("gaugeboard", gx, 1.6, gz, 1.75, 1.1, 0.1, m["planks"], bevel=0.015)
    box("gaugeframe", gx, 2.17, gz, 1.8, 0.06, 0.14, T, bevel=0.01)
    box("gaugesnow", gx, 2.22, gz, 1.82, 0.06, 0.18, SN, bevel=0.02)
    for i, dxx in enumerate((-0.5, 0.12)):
        cx_, cy_ = gx + dxx, 1.66
        cylinder("gaugecase", cx_, cy_, gz + 0.09, 0.28, 0.1, BR, axis="Z", verts=24)
        torus("gaugebezel", cx_, cy_, gz + 0.14, 0.27, 0.025, BR, axis="Z", major=24, minor=6)
        cylinder("gaugedial", cx_, cy_, gz + 0.145, 0.24, 0.01, SN, axis="Z", verts=24)
        for k in range(12):
            a = math.radians(-225 + k * 27)
            box("tick", cx_ + math.cos(a) * 0.19, cy_ + math.sin(a) * 0.19, gz + 0.153, 0.035 if k % 3 else 0.055, 0.012, 0.005, I, rot_z=math.degrees(a), bevel=0)
        box("needle", cx_ + math.cos(math.radians(40 + i * 70)) * 0.08, cy_ + math.sin(math.radians(40 + i * 70)) * 0.08, gz + 0.156, 0.18, 0.018, 0.006, m["fire_hot"], rot_z=40 + i * 70, bevel=0)
        sphere("needlepin", cx_, cy_, gz + 0.16, 0.025, BR, subdiv=1)
        cylinder("gaugestem", cx_, cy_ - 0.36, gz + 0.06, 0.04, 0.2, BR, verts=8)
    # thermometer tube with scale
    tx = gx + 0.64
    box("thermoscale", tx, 1.62, gz + 0.06, 0.14, 0.95, 0.03, m["planks"], bevel=0.004)
    cylinder("thermoglass", tx, 1.62, gz + 0.09, 0.035, 0.85, SN, verts=8)
    cylinder("thermocolumn", tx, 1.45, gz + 0.1, 0.018, 0.5, m["fire_hot"], verts=6)
    sphere("thermobulb", tx, 1.16, gz + 0.1, 0.055, m["fire_hot"], subdiv=1)
    for k in range(8):
        box("thermotick", tx + 0.05, 1.22 + k * 0.1, gz + 0.08, 0.03, 0.008, 0.01, I, bevel=0)
    snow_drift("drift", ax + 1.1, 0.02, -2.05, 0.75, SN, (1.5, 0.22, 0.8), 8)
    snow_drift("drift", hx - 2.9, 0.02, 1.2, 0.7, SN, (0.8, 0.22, 1.4), 9)


# ----------------------------------------------------------------------------
# 3. 龍眠迴廊 dragon pillar
# ----------------------------------------------------------------------------
def dragon_pillar():
    m = LM()
    A, SN = m["ancient"], m["snow"]
    rnd = random.Random(17)
    # stepped plinth with moldings
    box("plinth0", 0, 0.2, 0, 3.2, 0.4, 3.2, A, bevel=0.06, uv_scale=1.6)
    box("plinth1", 0, 0.55, 0, 2.75, 0.3, 2.75, A, bevel=0.05, uv_scale=1.6)
    box("plinth2", 0, 0.83, 0, 2.4, 0.26, 2.4, A, bevel=0.05, uv_scale=1.6)
    # chipped corners of plinth
    for (sx, sz) in ((1, 1), (-1, -1)):
        rock_chunk("chip", sx * 1.5, 0.36, sz * 1.5, 0.22, A, seed=3, scale=(1, 0.6, 1), disp=0.35, rot_y=30)
    # base moldings: torus + scotia
    lathe("base", [(1.15, 0.96), (1.18, 1.05), (1.1, 1.16), (1.0, 1.24), (1.02, 1.34), (0.92, 1.42)], A, segs=32, uv_scale=1.2)
    # fluted shaft, tapered, with entasis
    segs = 48
    prof = []
    for k in range(13):
        t = k / 12
        y = 1.42 + t * 5.0
        rr = 0.86 - 0.12 * t + 0.025 * math.sin(t * math.pi)
        prof.append((rr, y))
    lathe("shaft", prof, A, segs=segs, flute=0.07, flute_n=24, uv_scale=1.3)
    # carved relief bands (raised rings with bead pattern)
    for yy, rr in ((2.35, 0.86), (4.55, 0.81)):
        lathe("reliefband", [(rr + 0.0, yy - 0.2), (rr + 0.06, yy - 0.15), (rr + 0.06, yy + 0.15), (rr + 0.0, yy + 0.2)], A, segs=segs, uv_scale=1.0)
        for k in range(24):
            a = k * TAU / 24
            sphere("bead", math.cos(a) * (rr + 0.07), yy, math.sin(a) * (rr + 0.07), 0.055, A, subdiv=1)
    # glowing fissures: jagged emissive strips laid on the shaft surface, amber and ice-blue alternate
    def shaft_r(y):
        t = (y - 1.42) / 5.0
        return 0.86 - 0.12 * t + 0.025 * math.sin(t * math.pi)
    fissures = [(0.3, 1.6, 3.6, 0.0), (1.9, 2.7, 5.9, 0.25), (3.3, 1.5, 4.2, -0.2), (4.6, 3.0, 6.3, 0.15), (5.6, 1.7, 3.2, -0.3), (2.4, 4.4, 6.2, 0.3)]
    for idx, (a0, y0, y1, drift) in enumerate(fissures):
        mat = m["amber_solid"] if idx % 2 == 0 else m["ice_solid"]
        n = 10
        pts = []
        for k in range(n + 1):
            t = k / n
            y = lerp(y0, y1, t)
            a = a0 + drift * t + rnd.uniform(-0.07, 0.07)
            r = shaft_r(y) - 0.005
            pts.append((math.cos(a) * r, y, math.sin(a) * r))
        tube_path("fissure", pts, 0.04, mat, sides=5)
        kb = n // 2
        yb = pts[kb][1]
        ab = math.atan2(pts[kb][2], pts[kb][0])
        br = []
        for k in range(4):
            y = yb + k * 0.28
            a = ab + 0.14 * k
            r = shaft_r(y) - 0.005
            br.append((math.cos(a) * r, y, math.sin(a) * r))
        tube_path("fissurebranch", br, 0.028, m["ice_solid"] if idx % 2 == 0 else m["amber_solid"], sides=5)
    # glowing band cracks around relief bands
    for yy, rr in ((2.35, 0.86),):
        for k in range(6):
            a = k * TAU / 6 + 0.3
            box("bandcrack", math.cos(a) * (rr + 0.075), yy, math.sin(a) * (rr + 0.075), 0.04, 0.32, 0.14, m["ice_solid"], rot_y=-math.degrees(a), bevel=0)
    # capital with moldings
    lathe("necking", [(0.76, 6.42), (0.8, 6.5), (0.8, 6.56)], A, segs=segs)
    box("capital", 0, 6.78, 0, 2.05, 0.42, 2.05, A, bevel=0.05, uv_scale=1.3)
    box("abacus", 0, 7.06, 0, 2.25, 0.16, 2.25, A, bevel=0.04, uv_scale=1.3)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        sphere("volute", math.cos(a) * 1.0, 6.78, math.sin(a) * 1.0, 0.17, A, subdiv=2)
    # jagged fractured top: broken stump with irregular fracture surface, tilted
    top_y = 7.14
    segs2 = 14
    verts, faces = [], []
    ring_b, ring_t = [], []
    for i in range(segs2):
        a = i * TAU / segs2
        rr = 0.78 + rnd.uniform(-0.05, 0.05)
        ring_b.append(len(verts)); verts.append((math.cos(a) * rr, top_y, math.sin(a) * rr))
    for i in range(segs2):
        a = i * TAU / segs2
        rr = 0.7 + rnd.uniform(-0.12, 0.08)
        yy = top_y + 0.25 + rnd.uniform(0, 0.55) + 0.25 * math.cos(a - 0.8)
        ring_t.append(len(verts)); verts.append((math.cos(a) * rr + 0.05, yy, math.sin(a) * rr))
    for i in range(segs2):
        j = (i + 1) % segs2
        faces.append([ring_b[i], ring_b[j], ring_t[j], ring_t[i]])
    faces.append(ring_t[:])
    faces.append(ring_b[::-1])
    o = mesh_from_placed("fracture", verts, faces, A, 0.0, 1.2, False)
    # tilted broken arch springer emerging from the capital toward +X, tilted
    Rin, Rout = 1.45, 2.65
    a_start, a_end = math.radians(118), math.radians(22)
    outer, inner = [], []
    seg = 8
    for i in range(seg + 1):
        a = a_start + (a_end - a_start) * i / seg
        outer.append((math.cos(a) * Rout - math.cos(a_start) * Rout + 0.1, top_y + 0.1 + math.sin(a) * Rout - math.sin(a_start) * Rout))
        inner.append((math.cos(a) * Rin - math.cos(a_start) * Rin + 0.1, top_y + 0.1 + math.sin(a) * Rin - math.sin(a_start) * Rin))
    ex, ey = outer[-1]
    ix, iy = inner[-1]
    jag = [((ex * 0.65 + ix * 0.35) + 0.22, (ey * 0.65 + iy * 0.35) + 0.1), ((ex * 0.35 + ix * 0.65) + 0.05, (ey * 0.35 + iy * 0.65) - 0.14)]
    prof = outer + jag + inner[::-1]
    n = len(prof)
    z0, z1 = -0.6, 0.6
    vv = [(x, y, z0) for (x, y) in prof] + [(x, y, z1) for (x, y) in prof]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    arch = mesh_from_placed("brokenarch", vv, faces, A, 0.03, 1.4)
    # tilt the arch about placed X (lean) and Z
    tiltR = Matrix.Rotation(math.radians(-16), 4, "X") @ Matrix.Rotation(math.radians(12), 4, "Y")
    arch.matrix_world = Matrix.Translation(B(0, top_y, 0)) @ tiltR @ Matrix.Translation(B(0, -top_y, 0))
    # carved archivolts on arch faces
    # snow on arch top (outer curve) - irregular lumps
    for i in range(5):
        t = i / 4
        x, y = outer[int(t * seg)]
        sn = snow_drift("archsnow", x, y + 0.06, rnd.uniform(-0.1, 0.1), 0.42 - 0.04 * i, SN, (1.1, 0.22, 1.25), 20 + i)
        # The arch is tilted after it is built; carry its snow with the same tilt so the
        # drifts stay seated on the arch top instead of floating where the untilted arch was.
        bpy.context.view_layer.update()  # snow_drift sets .location; matrix_world is stale until updated
        sn.matrix_world = arch.matrix_world @ sn.matrix_world
    # glowing fissure on the arch face
    pts = []
    for i in range(5):
        x, y = outer[i + 1]
        pts.append((x - 0.1, y - 0.45 + 0.05 * (i % 2)))
    verts = [(x, y - 0.025, z1 + 0.01) for x, y in pts] + [(x, y + 0.025, z1 + 0.01) for x, y in pts]
    faces = [[k, k + 1, 5 + k + 1, 5 + k] for k in range(4)]
    tube_path("archfissure", [(x, y, z1 + 0.02) for x, y in pts], 0.035, m["amber_solid"], sides=5)
    fa = PARTS[-1]
    fa.matrix_world = arch.matrix_world.copy()
    # scattered broken stone chunks
    chunks = [(-1.95, 0.3, 1.3, 0.5, 22), (1.85, 0.25, -1.35, 0.42, 50), (1.55, 0.18, 1.6, 0.32, 10), (-1.6, 0.2, -1.55, 0.36, 70), (2.2, 0.14, 0.3, 0.26, 5)]
    for (x, y, z, r, ry) in chunks:
        rock_chunk("chunk", x, y, z, r, A, seed=int(ry), scale=(1.2, 0.65, 1.0), subdiv=1, disp=0.3, rot_y=ry)
        snow_drift("chunksnow", x, y + r * 0.45, z, r * 0.9, SN, (1.1, 0.2, 0.95), int(ry) + 1)
    # irregular snow drifts on ledges, base crevices
    snow_drift("basesnow", 0, 0.42, 0, 1.62, SN, (1.0, 0.07, 1.0), 31)
    snow_drift("drift", -1.1, 0.02, 1.45, 0.8, SN, (1.4, 0.25, 0.7), 32)
    snow_drift("drift", 1.3, 0.02, -1.5, 0.7, SN, (1.2, 0.22, 0.8), 33)
    snow_drift("drift", 0.2, 0.98, 1.12, 0.55, SN, (1.3, 0.2, 0.6), 34)
    snow_drift("capsnow", -0.55, 7.16, -0.5, 0.55, SN, (1.1, 0.22, 1.0), 35)
    snow_drift("capsnow", 0.97, 7.16, 0.2, 0.3, SN, (1.0, 0.25, 1.2), 36)


# ----------------------------------------------------------------------------
# 4. 磐瞳 Boss
# ----------------------------------------------------------------------------
def wedge(name, cx, cy, cz, w, h, d, mat, rot=(0, 0, 0), ridge=0.35):
    """Angular armour plate: pentagonal prism, flat back, front face rising to a central ridge (placed coords)."""
    hw, hh, hd = w / 2, h / 2, d / 2
    prof = [(-hw, -hh), (hw, -hh), (hw, hh * 0.2), (0, hh), (-hw, hh * 0.2)]
    verts = [(x, y, -hd) for x, y in prof] + [(x * 0.92, y * 0.92, hd) for x, y in prof]
    n = 5
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    o = mesh_from_placed(name, verts, faces, mat, 0.025, 1.1, False)
    rx, ry, rz = [math.radians(t) for t in rot]
    Rb = Matrix.Rotation(ry, 4, "Z") @ Matrix.Rotation(-rz, 4, "Y") @ Matrix.Rotation(rx, 4, "X")
    o.matrix_world = Matrix.Translation(B(cx, cy, cz)) @ Rb
    return o


def plate(name, cx, cy, cz, sx, sy, sz, mat, rot=(0, 0, 0), bevel=0.05, taper=0.7):
    """Angular armour plate: bevelled box whose top is tapered (chisel-like)."""
    o = box(name, cx, cy, cz, sx, sy, sz, mat, rot_y=rot[1], rot_x=rot[0], rot_z=rot[2], bevel=bevel, uv_scale=1.2)
    return o


def boss_pantong():
    m = LM()
    G, B_, C = m["granite"], m["basalt"], m["crystal_gloss"]
    rnd = random.Random(44)
    # rocky dais / feet
    rock_chunk("dais", 0, 0.18, -0.3, 2.7, G, seed=2, scale=(1.3, 0.16, 1.0), subdiv=2, disp=0.18)
    for sx in (-1, 1):
        # feet: angular blocks
        plate("foot", sx * 1.6, 0.45, 0.9, 1.7, 0.9, 2.3, G, rot=(0, sx * 10, 0), bevel=0.08)
        plate("footplate", sx * 1.65, 0.95, 1.2, 1.5, 0.35, 1.6, B_, rot=(-12, sx * 10, 0), bevel=0.05)
        for k in range(3):
            shard("toe", sx * 1.6 + (k - 1) * 0.5, 0.02, 2.05, 0.22, 0.7, B_, tilt=(72, sx * (k - 1) * 12), verts=5)
        # lower legs with overlapping shin plates
        plate("shin", sx * 1.5, 1.75, 0.25, 1.25, 1.9, 1.25, G, rot=(6, sx * 6, sx * 3), bevel=0.07)
        for k in range(3):
            plate("shinplate", sx * 1.5, 1.25 + k * 0.55, 0.92 - k * 0.04, 1.35 - k * 0.08, 0.5, 0.28, B_, rot=(-10, sx * 6, 0), bevel=0.04)
        plate("knee", sx * 1.52, 2.55, 0.85, 1.2, 0.7, 0.5, B_, rot=(-20, sx * 6, 0), bevel=0.06)
        shard("kneespike", sx * 1.52, 2.45, 1.05, 0.2, 0.8, B_, tilt=(60, 0), verts=5)
    # pelvis carapace
    plate("pelvis", 0, 2.85, -0.1, 3.4, 1.2, 2.2, G, bevel=0.1)
    for sx in (-1, 1):
        plate("hipplate", sx * 1.75, 3.0, 0.3, 0.9, 1.3, 1.8, B_, rot=(0, sx * 15, sx * 12), bevel=0.07)
    # torso: core + layered angular carapace plates
    sphere("torsocore", 0, 4.35, -0.2, 1.9, G, scale=(1.2, 1.0, 0.9), subdiv=2, seed=15, displace=0.1)
    layers = [
        (0, 3.55, 1.55, 3.2, 0.75, 0.45, -18),
        (0, 4.25, 1.75, 3.6, 0.8, 0.45, -12),
        (0, 4.95, 1.7, 3.3, 0.8, 0.45, -6),
        (0, 5.6, 1.45, 2.6, 0.7, 0.45, 4),
    ]
    for (x, y, z, sx_, sy_, sz_, rx) in layers:
        plate("chestplate", x, y, z, sx_, sy_, sz_, B_, rot=(rx, 0, 0), bevel=0.07)
    for sx in (-1, 1):
        for k, (y, z) in enumerate(((3.8, 1.35), (4.5, 1.5), (5.2, 1.35))):
            plate("ribplate", sx * (1.55 + k * 0.05), y, z, 1.2, 0.65, 0.4, B_, rot=(-10, sx * 22, sx * 8), bevel=0.05)
        # back plates
        plate("backplate", sx * 0.9, 4.6, -1.85, 1.7, 2.2, 0.45, B_, rot=(12, -sx * 10, 0), bevel=0.07)
    plate("backplate", 0, 5.45, -1.75, 2.6, 0.9, 0.45, B_, rot=(15, 0, 0), bevel=0.06)
    # jagged dorsal ridges
    for k in range(6):
        y = 3.3 + k * 0.5
        z = -2.05 - 0.15 * math.sin(k * 0.8)
        shard("dorsal", 0, y, z, 0.3 - 0.02 * k, 1.25 - 0.08 * k, B_, tilt=(-55, 0), verts=4)
    for sx in (-1, 1):
        for k in range(3):
            shard("dorsal", sx * 0.8, 3.8 + k * 0.6, -2.0, 0.2, 0.8, B_, tilt=(-50, -sx * 20), verts=4)
    # shoulders: armoured + crystal spiked pauldrons
    for sx in (-1, 1):
        plate("shoulder", sx * 2.75, 5.45, -0.15, 1.9, 1.1, 2.0, G, rot=(0, 0, -sx * 14), bevel=0.09)
        for k in range(3):
            plate("pauldron", sx * (2.85 + k * 0.12), 5.95 - k * 0.38, -0.1, 1.9 - k * 0.15, 0.36, 2.1 - k * 0.1, B_, rot=(0, 0, -sx * (18 + k * 6)), bevel=0.05)
        # crystal spikes jutting aggressively outward/up
        spikes = [(0.0, 1.9, 0, -sx * 35), (0.55, 1.5, 18, -sx * 50), (-0.55, 1.6, -18, -sx * 45), (0.25, 1.2, 30, -sx * 65), (-0.3, 1.3, -28, -sx * 60), (0.8, 1.0, 10, -sx * 75)]
        for (dz, hh, tx, tz) in spikes:
            shard("crystalspike", sx * 3.05, 6.05, -0.1 + dz, 0.2 + 0.04 * (hh > 1.5), hh, C, tilt=(tx, tz), verts=6)
        # arms
        plate("upperarm", sx * 3.2, 4.15, 0.3, 1.15, 1.9, 1.2, G, rot=(8, 0, sx * 6), bevel=0.07)
        plate("armplate", sx * 3.35, 4.3, 0.95, 1.0, 1.3, 0.3, B_, rot=(8, 0, sx * 6), bevel=0.04)
        plate("forearm", sx * 3.05, 2.6, 1.3, 1.25, 1.7, 1.35, G, rot=(-18, 0, sx * 4), bevel=0.08)
        for k in range(2):
            plate("vambrace", sx * 3.1, 2.3 + k * 0.6, 2.0, 1.3, 0.45, 0.28, B_, rot=(-18, 0, 0), bevel=0.04)
        plate("fist", sx * 2.85, 1.45, 2.0, 1.6, 1.25, 1.6, G, rot=(0, sx * 8, 0), bevel=0.1)
        for k in range(3):
            shard("knuckle", sx * 2.85 + (k - 1) * 0.45, 1.75, 2.75, 0.18, 0.6, B_, tilt=(70, 0), verts=5)
        for k in range(2):
            shard("fistcrystal", sx * (3.55), 1.6 + k * 0.3, 1.7 + k * 0.4, 0.14, 0.7, C, tilt=(20, -sx * 70), verts=6)
    # neck & head with armoured crest
    plate("neck", 0, 6.0, 0.45, 1.3, 0.8, 1.2, G, bevel=0.06)
    sphere("head", 0, 6.55, 0.95, 1.2, G, scale=(1.05, 0.9, 1.05), subdiv=2, seed=35, displace=0.08)
    for sx in (-1, 1):
        plate("cheekplate", sx * 0.95, 6.3, 1.45, 0.55, 1.1, 0.9, B_, rot=(0, sx * 25, sx * 10), bevel=0.05)
        plate("templeplate", sx * 1.05, 6.95, 0.9, 0.4, 0.7, 1.2, B_, rot=(0, 0, sx * 15), bevel=0.04)
    plate("brow", 0, 7.05, 1.85, 2.3, 0.45, 0.6, B_, rot=(-18, 0, 0), bevel=0.06)
    plate("jaw", 0, 5.85, 1.75, 1.6, 0.5, 0.7, B_, rot=(12, 0, 0), bevel=0.05)
    # recessed orbital housing for the single eye
    torus("orbit", 0, 6.5, 2.02, 0.78, 0.16, B_, axis="Z", major=28, minor=8)
    torus("orbit2", 0, 6.5, 1.95, 0.95, 0.12, G, axis="Z", major=28, minor=8)
    cylinder("socket", 0, 6.5, 1.9, 0.8, 0.2, B_, axis="Z", verts=28)
    # layered iris / pupil depth
    cylinder("iris_outer", 0, 6.5, 2.0, 0.66, 0.08, m["eye_deep"], axis="Z", verts=32)
    cylinder("iris_mid", 0, 6.5, 2.06, 0.5, 0.06, m["eye_deep"], axis="Z", verts=32)
    sphere("pupil", 0, 6.5, 2.08, 0.3, m["eye_deep"], scale=(0.55, 1.0, 0.35), subdiv=2)
    for k in range(8):
        a = k * TAU / 8 + math.pi / 8
        shard("orbitspike", math.cos(a) * 1.02, 6.5 + math.sin(a) * 1.02 - 0.1, 1.95, 0.09, 0.38, B_, tilt=(0, 0), verts=4)
        o = PARTS[-1]
    # crest crystals
    for k, (dx, dz, hh, tx, tz) in enumerate(((-0.6, -0.3, 1.3, -10, -22), (0.0, -0.55, 1.8, -22, 0), (0.6, -0.3, 1.25, -10, 22), (0.25, -0.1, 0.9, 8, 8), (-0.3, -0.05, 0.8, 8, -8))):
        shard("crest", dx, 7.35, 0.7 + dz, 0.2, hh, C, tilt=(tx, tz), verts=6)
    # floating rune rings framing head / upper torso
    ring_mesh("runering", 2.3, 0.13, 0.1, m["amber_solid"], segs=56, cx=0, cy=6.6, cz=-0.9, tilt=(12, 0, 18), uv_scale=0.6)
    ring_mesh("runering", 2.9, 0.1, 0.08, m["ice_solid"], segs=64, cx=0, cy=6.4, cz=-1.3, tilt=(-8, 0, -24), uv_scale=0.6)
    ring_mesh("runering", 1.7, 0.09, 0.08, m["amber_solid"], segs=48, cx=0, cy=7.0, cz=-0.5, tilt=(70, 0, 0), uv_scale=0.6)
    # rune glyphs on the rings: small raised emissive ticks
    for (R, cy_, cz_, tz, mat) in ((2.3, 6.6, -0.9, 18, m["flame_solid"]), (2.9, 6.4, -1.3, -24, m["amber_solid"])):
        for k in range(16):
            a = k * TAU / 16
            x = math.cos(a) * R
            y = math.sin(a) * R
            tzr = math.radians(tz)
            xr = x * math.cos(tzr) - y * math.sin(tzr)
            yr = x * math.sin(tzr) + y * math.cos(tzr)
            box("glyph", xr, cy_ + yr, cz_ + 0.07, 0.07, 0.16, 0.04, mat, rot_z=math.degrees(math.atan2(yr, xr)) - 90 + (k % 3) * 20, bevel=0)
    # glowing seams on chest
    for sx in (-1, 1):
        box("seam", sx * 0.5, 4.3, 2.0, 0.07, 1.4, 0.05, m["amber_solid"], rot_z=sx * 16, bevel=0)
    # chevron armour scales breaking up the torso silhouette
    for sx in (-1, 1):
        for k, (y, z, ww) in enumerate(((3.7, 1.85, 1.5), (4.4, 2.05, 1.7), (5.1, 1.95, 1.5), (5.7, 1.6, 1.1))):
            wedge("chevron", sx * ww * 0.48, y, z, ww, 0.85, 0.42, B_, rot=(-8, sx * 18, sx * (28 + k * 4)))
    wedge("sternum", 0, 4.45, 2.15, 1.1, 1.6, 0.4, B_, rot=(-6, 0, 180))
    # jagged silhouette spikes on hips, elbows and outer shoulders
    for sx in (-1, 1):
        for k in range(3):
            shard("hipspike", sx * (2.2 + k * 0.05), 3.2 + k * 0.25, -0.4 + k * 0.5, 0.22, 1.0 - k * 0.15, B_, tilt=(10, -sx * (70 - k * 10)), verts=4)
        shard("elbowspike", sx * 3.75, 3.3, 0.9, 0.24, 1.1, B_, tilt=(0, -sx * 80), verts=5)
        shard("elbowspike", sx * 3.6, 2.7, 1.6, 0.2, 0.9, B_, tilt=(30, -sx * 75), verts=5)
        for k in range(3):
            shard("pauldronspike", sx * (3.4 + k * 0.1), 5.6 - k * 0.3, 0.7 - k * 0.7, 0.2, 1.1, B_, tilt=(0, -sx * 85), verts=4)
        shard("fistspike", sx * 2.85, 0.9, 2.7, 0.22, 0.8, B_, tilt=(110, 0), verts=5)
    # snow / frost on upper surfaces
    snow_drift("snow", -2.95, 6.25, -0.15, 0.85, m["snow"], (1.0, 0.18, 0.95), 5)
    snow_drift("snow", 2.95, 6.25, -0.15, 0.85, m["snow"], (1.0, 0.18, 0.95), 6)
    snow_drift("snow", 0, 5.95, -1.6, 1.0, m["snow"], (1.2, 0.16, 0.6), 7)
    snow_drift("snow", -2.3, 0.04, -1.8, 0.9, m["snow"], (1.2, 0.16, 0.9), 8)
    snow_drift("snow", 2.4, 0.04, -1.6, 0.8, m["snow"], (1.1, 0.16, 0.9), 9)


BUILDERS = {
    "watchtower027": watchtower,
    "thermometry027": thermometry,
    "dragon_pillar027": dragon_pillar,
    "boss_pantong027": boss_pantong,
}
LOW_RATIO = {"watchtower027": 0.32, "thermometry027": 0.32, "dragon_pillar027": 0.35, "boss_pantong027": 0.32}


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
    r2.centre_xz(objs)
    os.makedirs(outdir, exist_ok=True)
    path = os.path.join(outdir, name + ("_low" if low else "") + ".glb")
    base.export(path)
    tris = base.count_tris(objs)
    print("BUILT", name, "low" if low else "full", path, "tris", tris, "meshes", len(objs))
    return {"name": name, "low": low, "path": path, "triangles": tris, "meshes": len(objs)}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = "/tmp/f27r3/raw"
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
    json.dump(stats, open(os.path.join(out, "build_landmarks_r3_stats.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
