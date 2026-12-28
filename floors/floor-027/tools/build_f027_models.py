"""Floor 027 《龍眠溪谷與隆貝爾》 — Blender 4.3.2 PBR model builder.

Rebuilds the 10 base64-embedded, untextured GLB templates of
docs/demos/floor-027/index.html as textured PBR models:

  house027_v1, house027_v2, house027_v3            (Ronbaru timber-and-stone houses)
  batch2/tree_foliage_v1                            (snow pine)
  batch2/stall027                                   (market stall)
  batch2/lamp027                                    (street lantern)
  batch2/rock027_v1                                 (valley rock)
  batch2/boat027                                    (river boat)
  batch2/dock027                                    (dock)
  batch2/bridge027                                  (valley bridge)

The originals are authored with -Z up; index.html rotates every template by
+90 deg about X when instancing, so the *placed* frame is glTF Y-up. These
models are built directly in that placed Y-up frame (Blender Z-up -> exported
Y-up), grounded at Y=0, keeping each original's X/Z pivot and footprint.

Usage:
  blender -b --factory-startup -P build_f027_models.py -- --out /tmp/f27raw [--tex-size 512] [--only name,name]

Output: <out>/<name>.glb (uncompressed PNG textures) + <out>/build_stats.json
Then run compress_f027_models.py to produce the Meshopt + WebP deliverables.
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

TAU = math.tau

# ----------------------------------------------------------------------------
# scene / material helpers
# ----------------------------------------------------------------------------
TEX_PATHS = {}
MATS = {}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()


def _img(path, noncolor):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = "Non-Color" if noncolor else "sRGB"
    return im


def material(fam, name=None, tint=(1, 1, 1, 1), emissive=0.0, rough_mul=1.0):
    key = name or fam
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    paths = TEX_PATHS[fam]
    if "basecolor" in paths:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = _img(paths["basecolor"], False)
        t.location = (-700, 300)
        if tuple(tint[:3]) != (1, 1, 1):
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            nt.links.new(t.outputs["Color"], mix.inputs[6])
            mix.inputs[7].default_value = tint
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        else:
            nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
    if "orm" in paths:
        o = nt.nodes.new("ShaderNodeTexImage")
        o.image = _img(paths["orm"], True)
        o.location = (-700, 0)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(o.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
    if "normal" in paths:
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = _img(paths["normal"], True)
        n.location = (-700, -300)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(n.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if "emissive" in paths:
        e = nt.nodes.new("ShaderNodeTexImage")
        e.image = _img(paths["emissive"], False)
        nt.links.new(e.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(e.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emissive or 2.5
        bsdf.inputs["Roughness"].default_value = 0.35
    return m


# ----------------------------------------------------------------------------
# geometry helpers — all coordinates are in the PLACED glTF frame (x, y-up, z)
# converted to Blender (x, -z, y)
# ----------------------------------------------------------------------------
def B(x, y, z):
    return Vector((x, -z, y))


PARTS = []  # objects created for current model


def _finish(obj, mat, bevel=0.0, smooth=False, uv_scale=1.0):
    if mat is not None:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    if bevel > 0:
        mod = obj.modifiers.new("bev", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(40)
    if smooth:
        for p in obj.data.polygons:
            p.use_smooth = True
    obj["uv_scale"] = uv_scale
    PARTS.append(obj)
    return obj


def box(name, cx, cy, cz, sx, sy, sz, mat, rot_y=0.0, rot_x=0.0, rot_z=0.0, bevel=0.02, uv_scale=1.0):
    """Axis-aligned box centred at placed (cx, cy, cz) with placed size (sx, sy, sz).
    rot_y: rotation about placed vertical axis (deg). rot_x: about placed X. rot_z: about placed Z."""
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    o = bpy.context.active_object
    o.name = name
    # placed size (sx, sy, sz) -> blender (sx, sz, sy)
    o.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(scale=True)
    # rotations: placed rot about Y == blender rot about Z; placed rot about X == blender rot about X;
    # placed rot about Z == blender rot about -Y
    R = (Matrix.Rotation(math.radians(rot_y), 4, "Z")
         @ Matrix.Rotation(math.radians(rot_x), 4, "X")
         @ Matrix.Rotation(math.radians(-rot_z), 4, "Y"))
    o.matrix_world = Matrix.Translation(B(cx, cy, cz)) @ R
    return _finish(o, mat, bevel, False, uv_scale)


def cylinder(name, cx, cy, cz, r, h, mat, axis="Y", r2=None, verts=16, rot=None, bevel=0.0, uv_scale=1.0, smooth=True):
    """Cylinder along placed axis. axis 'Y' vertical."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = bpy.context.active_object
    o.name = name
    M = Matrix.Identity(4)
    if axis == "X":  # blender X
        M = Matrix.Rotation(math.radians(90), 4, "Y")
    elif axis == "Z":  # placed Z == blender -Y
        M = Matrix.Rotation(math.radians(90), 4, "X")
    if rot:
        M = Matrix.Rotation(math.radians(rot[1]), 4, "Z") @ Matrix.Rotation(math.radians(-rot[2]), 4, "Y") @ Matrix.Rotation(math.radians(rot[0]), 4, "X") @ M
    o.matrix_world = Matrix.Translation(B(cx, cy, cz)) @ M
    return _finish(o, mat, bevel, smooth, uv_scale)


def cone(name, cx, cy, cz, r, h, mat, verts=16, uv_scale=1.0):
    return cylinder(name, cx, cy, cz, r, h, mat, r2=0.0, verts=verts, uv_scale=uv_scale)


def sphere(name, cx, cy, cz, r, mat, scale=(1, 1, 1), subdiv=2, uv_scale=1.0, seed=0, displace=0.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r)
    o = bpy.context.active_object
    o.name = name
    if displace > 0:
        rnd = random.Random(seed)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        for v in bm.verts:
            n = v.co.normalized()
            k = 1 + displace * (math.sin(n.x * 5.1 + seed) * math.cos(n.y * 4.3 - seed) * 0.6
                                + math.sin(n.z * 6.7 + n.x * 2.0) * 0.4 + rnd.uniform(-0.25, 0.25))
            v.co = v.co * k
        bm.to_mesh(o.data)
        bm.free()
    # placed scale (x, y, z) -> blender (x, z, y)
    o.scale = (scale[0], scale[2], scale[1])
    bpy.ops.object.transform_apply(scale=True)
    o.location = B(cx, cy, cz)
    return _finish(o, mat, 0.0, True, uv_scale)


def mesh_from_placed(name, verts, faces, mat, bevel=0.0, uv_scale=1.0, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(B(*v)) for v in verts], [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return _finish(o, mat, bevel, smooth, uv_scale)


def prism(name, profile_zy, x0, x1, mat, bevel=0.0, uv_scale=1.0):
    """Extrude a closed polygon in the placed ZY plane along placed X from x0 to x1."""
    n = len(profile_zy)
    verts = [(x0, y, z) for (z, y) in profile_zy] + [(x1, y, z) for (z, y) in profile_zy]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    return mesh_from_placed(name, verts, faces, mat, bevel, uv_scale)


def gable_roof(name, cx, cz, width, depth, z_eave, z_ridge, mat, thickness=0.16, overhang_x=0.0, bevel=0.02):
    """Gable roof, ridge along placed X. width along X, depth along Z."""
    x0 = cx - width / 2 - overhang_x
    x1 = cx + width / 2 + overhang_x
    zf = cz + depth / 2
    zb = cz - depth / 2
    prof = [(zb, z_eave), (cz, z_ridge), (zf, z_eave), (zf, z_eave - thickness), (cz, z_ridge - thickness), (zb, z_eave - thickness)]
    return prism(name, prof, x0, x1, mat, bevel)


def snow_on_gable(name, cx, cz, width, depth, z_eave, z_ridge, mat, thickness=0.16, overhang_x=0.0, lift=0.0, shrink=0.0):
    """Snow blanket lying on both slopes of a gable roof (slightly above the tiles)."""
    x0 = cx - width / 2 - overhang_x + shrink
    x1 = cx + width / 2 + overhang_x - shrink
    zf = cz + depth / 2 - shrink * 0.5
    zb = cz - depth / 2 + shrink * 0.5
    t = thickness
    s = 0.07  # snow thickness
    # offset the roof top surface upward by lift, add snow slab
    prof = [(zb, z_eave + lift), (cz, z_ridge + lift), (zf, z_eave + lift),
            (zf, z_eave + lift + s), (cz, z_ridge + lift + s * 1.4), (zb, z_eave + lift + s)]
    return prism(name, prof, x0, x1, mat, 0.015)


def icicles(name, x0, x1, y, z, mat, count=6, seed=1, length=0.35):
    rnd = random.Random(seed)
    objs = []
    for i in range(count):
        x = lerp(x0, x1, (i + 0.5) / count) + rnd.uniform(-0.05, 0.05)
        L = length * rnd.uniform(0.5, 1.2)
        o = cone(name, x, y - L / 2, z, 0.035 * rnd.uniform(0.7, 1.3), L, mat, verts=6)
        # flip cone so tip points down
        o.rotation_euler = (math.pi, 0, 0)
        objs.append(o)
    return objs


def lerp(a, b, t):
    return a + (b - a) * t


# ----------------------------------------------------------------------------
# UV + export
# ----------------------------------------------------------------------------
def uv_all(default_scale=1.0):
    for o in PARTS:
        bpy.context.view_layer.objects.active = o
        for s in bpy.context.scene.objects:
            s.select_set(False)
        o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        sc = o.get("uv_scale", default_scale)
        bpy.ops.uv.cube_project(cube_size=sc, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")


def join_by_material():
    groups = {}
    for o in PARTS:
        m = o.data.materials[0].name if o.data.materials else "_"
        groups.setdefault(m, []).append(o)
    out = []
    for m, objs in groups.items():
        for s in bpy.context.scene.objects:
            s.select_set(False)
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        j.name = m
        out.append(j)
    return out


def apply_modifiers(objs):
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)


def ground_and_measure(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in objs:
        for v in o.data.vertices:
            zs.append((o.matrix_world @ v.co).z)
    dz = min(zs)
    if abs(dz) > 1e-9:
        for o in objs:
            o.location.z -= dz
    bpy.context.view_layer.update()


def export(path):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_apply=True,
        export_image_format="AUTO", export_materials="EXPORT", export_normals=True,
        export_texcoords=True, export_tangents=False,
    )


# ----------------------------------------------------------------------------
# models
# ----------------------------------------------------------------------------
def M():
    return {
        "plaster": material("plaster"),
        "stone": material("stone"),
        "timber": material("timber"),
        "planks": material("planks"),
        "bark": material("bark"),
        "roof": material("roof"),
        "roof2": material("roof", "roof2", tint=(0.82, 0.9, 1.0, 1)),
        "roof3": material("roof", "roof3", tint=(1.15, 0.95, 0.8, 1)),
        "snow": material("snow"),
        "iron": material("iron"),
        "canvas": material("canvas"),
        "needles": material("needles"),
        "rock": material("rock"),
        "goods": material("goods"),
        "glow": material("glow", emissive=3.0),
        "lantern": material("lantern", emissive=4.0),
        "ice": material("snow", "ice", tint=(0.8, 0.9, 1.0, 1)),
    }


def house(variant):
    """Timber-framed Ronbaru house. Dimensions follow the placed original bboxes."""
    P = {
        1: dict(fx=3.0, fz=2.31, wall_top=3.4, base=3.2, basez=2.51, ridge=7.567, roofx=3.267, porch=4.61, px=2.6, roof="roof", chim=(1.5, -0.8)),
        2: dict(fx=3.75, fz=2.89, wall_top=4.0, base=3.95, basez=3.09, ridge=8.984, roofx=4.084, porch=5.187, px=3.35, roof="roof2", chim=(1.87, -0.8)),
        3: dict(fx=2.5, fz=1.92, wall_top=3.0, base=2.7, basez=2.12, ridge=6.622, roofx=2.722, porch=4.225, px=2.1, roof="roof3", chim=(1.25, -0.8)),
    }[variant]
    m = M()
    fx, fz = P["fx"], P["fz"]
    # stone foundation (slightly wider than walls)
    box("foundation", 0, 0.3, 0, P["base"] * 2, 0.6, P["basez"] * 2, m["stone"], bevel=0.04, uv_scale=1.6)
    # snow drift banked against the foundation
    box("drift", 0, 0.09, P["basez"] + 0.12, P["base"] * 2 + 0.3, 0.18, 0.5, m["snow"], bevel=0.06, uv_scale=1.2)
    # plaster walls
    wall_h = P["wall_top"] - 0.6
    box("walls", 0, 0.6 + wall_h / 2, 0, fx * 2, wall_h, fz * 2, m["plaster"], bevel=0.02, uv_scale=2.4)
    # timber frame on all four facades
    t = 0.16
    posts_x = [-fx, -fx / 3, fx / 3, fx]
    for side, zc in (("front", fz), ("back", -fz)):
        zz = zc + (t / 2 if side == "front" else -t / 2)
        for x in posts_x:
            box("post", x, 0.6 + wall_h / 2, zz, t, wall_h + 0.05, t, m["timber"], bevel=0.015, uv_scale=0.8)
        for yy in (0.6 + t / 2, P["wall_top"] - t, 0.6 + wall_h * 0.5):
            box("beam", 0, yy, zz, fx * 2 + t, t, t * 0.9, m["timber"], bevel=0.015, uv_scale=0.8)
        # diagonal braces
        bl = fx * 0.62
        for sx in (-1, 1):
            box("brace", sx * fx * 0.66, 0.6 + wall_h * 0.5, zz, t * 0.8, bl * 1.25, t * 0.8, m["timber"],
                rot_z=sx * 35, bevel=0.01, uv_scale=0.8)
    for side, xc in (("left", -fx), ("right", fx)):
        xx = xc + (-t / 2 if side == "left" else t / 2)
        for z in (-fz, 0, fz):
            box("post", xx, 0.6 + wall_h / 2, z, t, wall_h + 0.05, t, m["timber"], bevel=0.015, uv_scale=0.8)
        for yy in (0.6 + t / 2, P["wall_top"] - t):
            box("beam", xx, yy, 0, t * 0.9, t, fz * 2 + t, m["timber"], bevel=0.015, uv_scale=0.8)
    # door + frame
    dw, dh = 1.0, 2.0
    box("door", 0, 0.6 + dh / 2, fz + 0.03, dw, dh, 0.08, m["planks"], bevel=0.01, uv_scale=1.0)
    for sx in (-1, 1):
        box("doorframe", sx * (dw / 2 + 0.07), 0.6 + dh / 2 + 0.05, fz + 0.06, 0.14, dh + 0.1, 0.12, m["timber"], bevel=0.01)
    box("doorframe", 0, 0.6 + dh + 0.1, fz + 0.06, dw + 0.28, 0.14, 0.12, m["timber"], bevel=0.01)
    cylinder("handle", dw * 0.32, 0.6 + dh * 0.5, fz + 0.09, 0.04, 0.04, m["iron"], axis="Z", verts=8)
    # steps
    box("step", 0, 0.15, fz + 0.35, dw + 0.6, 0.3, 0.6, m["stone"], bevel=0.03, uv_scale=1.2)
    box("step", 0, 0.45, fz + 0.2, dw + 0.4, 0.3, 0.35, m["stone"], bevel=0.03, uv_scale=1.2)
    # glowing windows with shutters, front and sides
    ww, wh = 1.1, 1.05
    wy = 0.6 + wall_h * 0.55
    for sx in (-1, 1):
        wx = sx * fx * 0.62
        box("window", wx, wy, fz + 0.025, ww, wh, 0.06, m["glow"], bevel=0.0, uv_scale=1.0)
        for ex, ey, sw, sh in ((0, wh / 2 + 0.05, ww + 0.2, 0.1), (0, -wh / 2 - 0.05, ww + 0.2, 0.1),
                               (ww / 2 + 0.05, 0, 0.1, wh + 0.2), (-ww / 2 - 0.05, 0, 0.1, wh + 0.2)):
            box("winframe", wx + ex, wy + ey, fz + 0.05, sw, sh, 0.08, m["timber"], bevel=0.008)
        box("muntin", wx, wy, fz + 0.06, 0.05, wh, 0.03, m["timber"], bevel=0)
        box("muntin", wx, wy, fz + 0.06, ww, 0.05, 0.03, m["timber"], bevel=0)
        for s2 in (-1, 1):
            box("shutter", wx + s2 * (ww / 2 + 0.1 + ww * 0.24), wy, fz + 0.05, ww * 0.42, wh + 0.04, 0.05, m["planks"], bevel=0.008, uv_scale=0.6)
        # sill with snow
        box("sill", wx, wy - wh / 2 - 0.12, fz + 0.1, ww + 0.3, 0.08, 0.2, m["timber"], bevel=0.01)
        box("sillsnow", wx, wy - wh / 2 - 0.05, fz + 0.1, ww + 0.32, 0.06, 0.22, m["snow"], bevel=0.02)
    for sx in (-1, 1):
        box("sidewindow", sx * (fx + 0.025), wy, fz * 0.1, 0.06, wh * 0.85, ww * 0.8, m["glow"], bevel=0)
        box("sideframe", sx * (fx + 0.04), wy, fz * 0.1, 0.05, wh * 0.85 + 0.16, ww * 0.8 + 0.16, m["timber"], bevel=0.008)
        box("sidewindow", sx * (fx + 0.07), wy, fz * 0.1, 0.02, wh * 0.85, ww * 0.8, m["glow"], bevel=0)
    # upper storey gable ends (front/back triangles) — plaster infill under the roof
    z_eave = P["wall_top"] - 0.05
    roof_depth = fz * 2 + 0.9
    slope = (P["ridge"] - z_eave) / (roof_depth / 2)
    gable_top = P["ridge"] - 0.25
    for zc, sgn in ((fz, 1), (-fz, -1)):
        prof_pts = [(-fx, z_eave), (fx, z_eave), (0, gable_top)]
        # triangle in XY plane at z = zc, thickness
        th = 0.12
        z0 = zc - th / 2
        z1 = zc + th / 2
        verts = [(x, y, z0) for x, y in prof_pts] + [(x, y, z1) for x, y in prof_pts]
        faces = [[0, 1, 2], [5, 4, 3], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]]
        mesh_from_placed("gable", verts, faces, m["plaster"], 0.0, 2.4)
        # gable timber trim along the slopes
        L = math.hypot(fx, gable_top - z_eave)
        ang = math.degrees(math.atan2(gable_top - z_eave, fx))
        for sx in (-1, 1):
            box("gabletrim", sx * fx / 2, (z_eave + gable_top) / 2, zc + sgn * (th / 2 + 0.03), L, 0.14, 0.08, m["timber"],
                rot_z=-sx * ang, bevel=0.01)
        box("gablepost", 0, (z_eave + gable_top) / 2, zc + sgn * (th / 2 + 0.03), 0.12, gable_top - z_eave, 0.08, m["timber"], bevel=0.01)
        # small attic window
        box("atticwin", 0, z_eave + (gable_top - z_eave) * 0.38, zc + sgn * (th / 2 + 0.02), 0.5, 0.55, 0.04, m["glow"], bevel=0)
    # main gable roof
    gable_roof("roof", 0, 0, P["roofx"] * 2, roof_depth, z_eave, P["ridge"], m[P["roof"]], thickness=0.18, bevel=0.02)
    snow_on_gable("roofsnow", 0, 0, P["roofx"] * 2, roof_depth, z_eave, P["ridge"], m["snow"], thickness=0.18, shrink=0.05)
    # ridge beam
    box("ridge", 0, P["ridge"] + 0.1, 0, P["roofx"] * 2 + 0.05, 0.12, 0.22, m["timber"], bevel=0.02)
    box("ridgesnow", 0, P["ridge"] + 0.2, 0, P["roofx"] * 2 + 0.02, 0.1, 0.3, m["snow"], bevel=0.04)
    # icicles along both eaves
    eave_z = roof_depth / 2
    icicles("icicle", -P["roofx"] + 0.3, P["roofx"] - 0.3, z_eave - 0.12, eave_z - 0.05, m["ice"], count=int(P["roofx"] * 3), seed=variant)
    icicles("icicle", -P["roofx"] + 0.3, P["roofx"] - 0.3, z_eave - 0.12, -eave_z + 0.05, m["ice"], count=int(P["roofx"] * 3), seed=variant + 7)
    # porch: posts + canopy roof at the front (+Z)
    porch_front = P["porch"]
    porch_back = fz + 0.05
    for sx in (-1, 1):
        px = sx * P["px"]
        cylinder("porchpost", px, 0.3 + (2.7 - 0.3) / 2 + 0.0, porch_front - 0.25, 0.11, 2.4, m["timber"], verts=10, uv_scale=0.8)
        box("porchbase", px, 0.42, porch_front - 0.25, 0.34, 0.84, 0.34, m["stone"], bevel=0.03, uv_scale=1.0)
    # porch canopy: sloped shed roof from wall to front
    py_back = 3.2 if variant != 3 else 2.85
    py_front = py_back - 0.55
    pw = fx * 2 + 0.2
    prof = [(porch_back, py_back), (porch_front, py_front), (porch_front, py_front - 0.12), (porch_back, py_back - 0.12)]
    prism("porchroof", prof, -pw / 2, pw / 2, m[P["roof"]], 0.015)
    s = 0.07
    prof = [(porch_back, py_back + 0.005), (porch_front, py_front + 0.005), (porch_front, py_front + s), (porch_back, py_back + s)]
    prism("porchsnow", prof, -pw / 2 + 0.04, pw / 2 - 0.04, m["snow"], 0.015)
    box("porchbeam", 0, py_front - 0.2, porch_front - 0.25, P["px"] * 2 + 0.3, 0.14, 0.14, m["timber"], bevel=0.01)
    icicles("icicle", -pw / 2 + 0.3, pw / 2 - 0.3, py_front - 0.1, porch_front - 0.03, m["ice"], count=int(fx * 2), seed=variant + 3, length=0.25)
    # porch deck
    box("porchdeck", 0, 0.62, (porch_back + porch_front) / 2 - 0.1, fx * 2 - 0.2, 0.08, porch_front - porch_back - 0.2, m["planks"], bevel=0.01, uv_scale=1.2)
    # chimney (stone) with snow cap
    cx, cz = P["chim"]
    ch_base = P["ridge"] - 2.4
    ch_top = P["ridge"] - 0.3 if variant != 2 else P["ridge"] - 0.1
    # chimney rises above roof; original chimney top ~ ridge-2.4? original stone cylinder y 4.48..5.72 for v1, ridge 7.57. Keep chimney visible above roof slope.
    box("chimney", cx, (z_eave + P["ridge"] + 0.55) / 2, cz, 0.62, P["ridge"] + 0.55 - z_eave, 0.62, m["stone"], bevel=0.03, uv_scale=1.0)
    box("chimcap", cx, P["ridge"] + 0.58, cz, 0.78, 0.1, 0.78, m["stone"], bevel=0.02)
    box("chimsnow", cx, P["ridge"] + 0.68, cz, 0.8, 0.1, 0.8, m["snow"], bevel=0.04)
    # firewood stack beside the house
    for i in range(3):
        for j in range(3 - (i % 2)):
            cylinder("log", -fx - 0.0 + 0.0, 0.14 + i * 0.22, -fz + 0.45 + j * 0.24 + (i % 2) * 0.12, 0.1, 0.9, m["bark"], axis="X", verts=8)
    # hanging sign
    box("signbracket", fx * 0.55, P["wall_top"] - 0.35, fz + 0.45, 0.06, 0.06, 0.8, m["iron"], bevel=0)
    box("sign", fx * 0.55, P["wall_top"] - 0.75, fz + 0.75, 0.6, 0.45, 0.05, m["planks"], bevel=0.01)
    for sx in (-1, 1):
        cylinder("signchain", fx * 0.55 + sx * 0.22, P["wall_top"] - 0.45, fz + 0.75, 0.012, 0.2, m["iron"], verts=6)


def tree():
    """Snow pine: upright trunk, tiered snow-laden needle skirts. Original canopy top ~3.96."""
    m = M()
    H = 3.96
    cylinder("trunk", 0, 0.75, 0, 0.2, 1.5, m["bark"], r2=0.13, verts=10, uv_scale=0.8)
    # roots
    for i in range(5):
        a = i * TAU / 5
        cylinder("root", math.cos(a) * 0.22, 0.08, math.sin(a) * 0.22, 0.07, 0.4, m["bark"], axis="X", verts=6,
                 rot=(0, -math.degrees(a), -20))
    tiers = [(1.05, 1.25, 1.15), (1.75, 1.05, 0.95), (2.4, 0.82, 0.8), (3.0, 0.58, 0.65), (3.5, 0.34, 0.5)]
    for i, (z0, r, h) in enumerate(tiers):
        cone("needles", 0, z0 + h / 2, 0, r, h, m["needles"], verts=12, uv_scale=0.9)
        # snow resting on each skirt: slightly larger shallow cone
        cone("tiersnow", 0, z0 + h * 0.62, 0, r * 0.86, h * 0.5, m["snow"], verts=12, uv_scale=1.0)
    cone("tip", 0, H - 0.12, 0, 0.12, 0.24, m["snow"], verts=8)
    # snow mound at base
    sphere("basesnow", 0, 0.02, 0, 0.55, m["snow"], scale=(1, 0.25, 1), subdiv=2)


def stall():
    """Market stall: timber posts to the ground, plank counter, striped canvas canopy with snow, goods."""
    m = M()
    top = 4.838
    for sx in (-1, 1):
        for sz in (-1, 1):
            x = sx * 1.4
            z = sz * 1.25
            box("post", x, top * 0.42, z, 0.14, top * 0.84, 0.14, m["timber"], bevel=0.012, uv_scale=0.8)
            box("foot", x, 0.06, z, 0.26, 0.12, 0.26, m["stone"], bevel=0.02)
    # side rails
    for sx in (-1, 1):
        box("rail", sx * 1.4, 2.45, 0, 0.1, 0.1, 2.6, m["timber"], bevel=0.01)
    box("rail", 0, 2.5, -1.25, 2.9, 0.1, 0.1, m["timber"], bevel=0.01)
    # counter
    box("counter", 0, 1.0, 0.55, 3.1, 0.1, 1.1, m["planks"], bevel=0.015, uv_scale=1.0)
    box("counterfront", 0, 0.52, 1.05, 3.0, 0.9, 0.08, m["planks"], bevel=0.01, uv_scale=1.0)
    for sx in (-1, 1):
        box("counterside", sx * 1.5, 0.52, 0.55, 0.08, 0.9, 1.0, m["planks"], bevel=0.01)
    # canopy: pitched canvas roof, ridge along X, peak at top
    ridge = top - 0.05
    eave = 2.75
    gable_roof("canopy", 0, 0, 3.68, 4.3, eave, ridge, m["canvas"], thickness=0.05, bevel=0.0)
    snow_on_gable("canopysnow", 0, 0, 3.68, 4.3, eave, ridge, m["snow"], shrink=0.12)
    box("ridgpole", 0, ridge - 0.12, 0, 3.7, 0.08, 0.08, m["timber"], bevel=0)
    # scalloped valance on front
    for i in range(7):
        x = -1.65 + i * 0.55
        box("valance", x, eave - 0.14, 2.15, 0.5, 0.26, 0.04, m["canvas"], bevel=0.0)
    # goods on counter
    rnd = random.Random(5)
    for i, x in enumerate([-1.2, -0.72, -0.24, 0.24, 0.72, 1.2]):
        kind = i % 3
        z = 0.45 + rnd.uniform(-0.15, 0.15)
        if kind == 0:
            sphere("sack", x, 1.22, z, 0.2, m["goods"], scale=(1, 0.85, 1), subdiv=2)
        elif kind == 1:
            cylinder("jar", x, 1.24, z, 0.15, 0.38, m["goods"], verts=12)
            cylinder("jarlid", x, 1.45, z, 0.1, 0.06, m["timber"], verts=12)
        else:
            box("crate", x, 1.2, z, 0.38, 0.3, 0.36, m["goods"], bevel=0.01)
    # crates under counter
    box("crate", -0.8, 0.2, -0.4, 0.6, 0.4, 0.5, m["planks"], bevel=0.01)
    box("crate", 0.7, 0.25, -0.5, 0.5, 0.5, 0.5, m["planks"], bevel=0.01, rot_y=15)
    # hanging lantern
    cylinder("lanterncord", 1.0, 2.55, 1.0, 0.012, 0.3, m["iron"], verts=6)
    cylinder("lantern", 1.0, 2.22, 1.0, 0.14, 0.36, m["lantern"], verts=10)
    cylinder("lanterncap", 1.0, 2.42, 1.0, 0.17, 0.05, m["iron"], verts=10)
    # sign board with warm panel (original 'warm' sign at front)
    box("sign", 0, 2.55, 1.05, 2.2, 0.56, 0.06, m["planks"], bevel=0.01)
    box("signglow", 0, 2.55, 1.09, 1.9, 0.4, 0.02, m["lantern"], bevel=0)


def lamp():
    """Street lantern: stone foot, iron post, cross arm (original horizontal bar spanning z ±1.5), glowing lantern, snow cap."""
    m = M()
    cylinder("foot", 0, 0.16, 0, 0.24, 0.32, m["stone"], r2=0.2, verts=12, uv_scale=0.8)
    cylinder("post", 0, 1.75, 0, 0.07, 3.0, m["iron"], r2=0.055, verts=10)
    cylinder("collar", 0, 0.42, 0, 0.1, 0.08, m["iron"], verts=10)
    cylinder("collar", 0, 1.6, 0, 0.085, 0.1, m["iron"], verts=10)
    # cross arm along Z (matches original bar y ~1.65, z ±1.5)
    cylinder("arm", 0, 1.65, 0, 0.05, 3.0, m["iron"], axis="Z", verts=8)
    for sz in (-1, 1):
        sphere("armfinial", 0, 1.65, sz * 1.5, 0.07, m["iron"], subdiv=1)
        # hanging small lanterns at arm ends
        cylinder("hook", 0, 1.5, sz * 1.35, 0.012, 0.2, m["iron"], verts=6)
        cylinder("smalllantern", 0, 1.25, sz * 1.35, 0.1, 0.28, m["lantern"], verts=8)
        cone("smallcap", 0, 1.43, sz * 1.35, 0.14, 0.1, m["iron"], verts=8)
    # brackets
    for sz in (-1, 1):
        box("brace", 0, 1.85, sz * 0.35, 0.04, 0.04, 0.6, m["iron"], rot_x=sz * 35, bevel=0)
    # main lantern head
    cylinder("lanternglass", 0, 3.3, 0, 0.22, 0.48, m["lantern"], verts=6)
    for i in range(6):
        a = i * TAU / 6
        box("lanternbar", math.cos(a) * 0.225, 3.3, math.sin(a) * 0.225, 0.03, 0.5, 0.03, m["iron"], rot_y=-math.degrees(a), bevel=0)
    cylinder("lanternbase", 0, 3.03, 0, 0.26, 0.06, m["iron"], verts=6)
    cone("lanternroof", 0, 3.78, 0, 0.42, 0.5, m["iron"], verts=6)
    cone("lanternroofsnow", 0, 3.84, 0, 0.4, 0.48, m["snow"], verts=6)
    sphere("finial", 0, 4.05, 0, 0.05, m["iron"], subdiv=1)


def rock():
    m = M()
    sphere("rock", 0, 0.42, 0, 1.0, m["rock"], scale=(1.3, 0.62, 0.93), subdiv=3, seed=3, displace=0.22)
    sphere("rock2", 0.75, 0.25, 0.35, 0.5, m["rock"], scale=(1.1, 0.6, 0.9), subdiv=2, seed=8, displace=0.25)
    sphere("rock3", -0.8, 0.2, -0.3, 0.45, m["rock"], scale=(1.0, 0.55, 1.0), subdiv=2, seed=11, displace=0.25)
    # snow cap
    sphere("snowcap", -0.05, 0.86, -0.02, 0.95, m["snow"], scale=(1.15, 0.28, 0.82), subdiv=3, seed=5, displace=0.08)
    sphere("snowcap2", 0.75, 0.48, 0.35, 0.42, m["snow"], scale=(1.05, 0.25, 0.85), subdiv=2)


def boat():
    """River boat: plank hull with raised bow/stern, ribs, mast, sail, snow on thwarts."""
    m = M()
    # hull cross-sections along X: (x, halfwidth, keel_y, gunwale_y)
    secs = [(-3.12, 0.05, 0.55, 1.1), (-2.6, 0.42, 0.18, 0.98), (-1.6, 0.68, 0.04, 0.9),
            (0.0, 0.75, 0.0, 0.86), (1.6, 0.68, 0.04, 0.9), (2.6, 0.42, 0.18, 0.98), (3.12, 0.05, 0.55, 1.1)]
    verts = []
    rings = []
    for (x, hw, ky, gy) in secs:
        ring = []
        pts = [(-hw, gy), (-hw * 0.92, (gy + ky) / 2 - 0.05), (-hw * 0.45, ky + 0.04), (0, ky),
               (hw * 0.45, ky + 0.04), (hw * 0.92, (gy + ky) / 2 - 0.05), (hw, gy)]
        for (z, y) in pts:
            ring.append(len(verts))
            verts.append((x, y, z))
        rings.append(ring)
    faces = []
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(len(a) - 1):
            faces.append([a[k], a[k + 1], b[k + 1], b[k]])
    # deck/inner floor
    hull = mesh_from_placed("hull", verts, faces, m["planks"], 0.0, 1.0, smooth=True)
    sol = hull.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.06
    # inner floor
    box("floor", 0, 0.2, 0, 4.6, 0.05, 1.1, m["planks"], bevel=0.0, uv_scale=1.0)
    # gunwale rails
    for sz in (-1, 1):
        for i in range(len(secs) - 1):
            x0, hw0, _, gy0 = secs[i]
            x1, hw1, _, gy1 = secs[i + 1]
            L = math.hypot(x1 - x0, sz * (hw1 - hw0))
            ang = math.degrees(math.atan2(hw1 - hw0, x1 - x0))
            box("gunwale", (x0 + x1) / 2, (gy0 + gy1) / 2 + 0.03, sz * (hw0 + hw1) / 2, L, 0.08, 0.1, m["timber"], rot_y=-sz * ang, bevel=0.01)
    # thwarts
    for x in (-1.3, 0.6):
        box("thwart", x, 0.7, 0, 0.25, 0.06, 1.35, m["timber"], bevel=0.01)
        box("thwartsnow", x, 0.75, 0, 0.25, 0.04, 1.3, m["snow"], bevel=0.015)
    # mast and yard (original horizontal yard at y~2.2 spanning z ±1.7)
    cylinder("mast", 0, 1.75, 0, 0.07, 3.3, m["timber"], r2=0.05, verts=10)
    cylinder("yard", 0, 2.2, 0, 0.045, 3.4, m["timber"], axis="Z", verts=8)
    # sail: slightly billowed quad from yard down
    sv = []
    faces = []
    nx, ny = 6, 5
    for j in range(ny + 1):
        for i in range(nx + 1):
            u = i / nx
            v = j / ny
            z = -1.55 + 3.1 * u
            y = 2.15 - 1.45 * v
            x = 0.08 + 0.22 * math.sin(u * math.pi) * math.sin(v * math.pi) + 0.05
            sv.append((x, y, z))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append([a, a + 1, a + nx + 2, a + nx + 1])
    sail = mesh_from_placed("sail", sv, faces, m["canvas"], 0, 1.2, smooth=True)
    sail.modifiers.new("solid", "SOLIDIFY").thickness = 0.02
    # snow dusting in the bow
    sphere("bowsnow", -2.3, 0.62, 0, 0.4, m["snow"], scale=(1.4, 0.25, 0.9), subdiv=2)
    # oar
    cylinder("oar", -1.6, 0.95, 0, 0.035, 1.6, m["timber"], axis="Z", verts=6, rot=(0, 0, 0))
    box("oarblade", -1.6, 0.95, 0.95, 0.16, 0.03, 0.45, m["timber"], bevel=0.005)
    # mooring rope coil
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.035, location=B(1.9, 0.3, 0.0))
    o = bpy.context.active_object
    o.name = "rope"
    _finish(o, m["canvas"], 0, True, 0.5)


def dock():
    """Plank dock on timber piles, with bollards, rope and snow."""
    m = M()
    n = 12
    for i in range(n):
        x = -3.96 + (i + 0.5) * (7.92 / n)
        box("plank", x, 0.55, 0, 7.92 / n - 0.04, 0.12, 2.2, m["planks"], bevel=0.012, uv_scale=1.0)
    for sx in (-3.4, -1.2, 1.2, 3.4):
        box("beam", sx, 0.44, 0, 0.16, 0.12, 2.3, m["timber"], bevel=0.01)
        for sz in (-1, 1):
            cylinder("pile", sx, 0.36, sz * 0.95, 0.12, 0.72, m["timber"], verts=10, uv_scale=0.8)
            cylinder("pilecap", sx, 0.74, sz * 0.95, 0.14, 0.05, m["timber"], verts=10)
    # bollards with rope
    for sx in (-3.4, 3.4):
        cylinder("bollard", sx, 0.86, 1.35, 0.11, 0.5, m["timber"], verts=10)
        cylinder("bollardcap", sx, 1.12, 1.35, 0.13, 0.05, m["iron"], verts=10)
    # snow patches on deck edges
    box("snowedge", 0, 0.63, -1.0, 7.6, 0.05, 0.22, m["snow"], bevel=0.02)
    sphere("snowpile", -2.2, 0.62, 0.6, 0.45, m["snow"], scale=(1.6, 0.18, 0.8), subdiv=2)
    # side stringers
    for sz in (-1, 1):
        box("stringer", 0, 0.4, sz * 1.05, 7.8, 0.14, 0.08, m["timber"], bevel=0.01)


def bridge():
    """Arched valley bridge: plank deck following the original stepped arch, stone abutments to the ground,
    timber railings, snow on rails and deck edges."""
    m = M()
    span = 4.529
    # deck segments following original stepped arch: heights of segment tops
    segs = [(-4.0, 1.44), (-3.0, 1.8), (-2.0, 2.04), (-1.0, 2.16), (0.0, 2.16), (1.0, 2.16), (2.0, 2.04), (3.0, 1.8), (4.0, 1.44)]
    # smooth arch curve
    def deck_y(x):
        t = max(-1, min(1, x / span))
        return 1.25 + 0.95 * math.cos(t * math.pi / 2) ** 1.2
    n = 22
    for i in range(n):
        x0 = -span + i * (2 * span / n)
        x1 = x0 + 2 * span / n
        xm = (x0 + x1) / 2
        y = deck_y(xm)
        slope = math.degrees(math.atan2(deck_y(x1) - deck_y(x0), x1 - x0))
        L = math.hypot(x1 - x0, deck_y(x1) - deck_y(x0))
        box("deck", xm, y - 0.06, 0, L + 0.01, 0.12, 2.4, m["planks"], rot_z=slope, bevel=0.01, uv_scale=1.0)
    # arch ribs under deck
    for sz in (-1, 1):
        for i in range(n):
            x0 = -span + i * (2 * span / n)
            x1 = x0 + 2 * span / n
            xm = (x0 + x1) / 2
            y = deck_y(xm) - 0.25
            slope = math.degrees(math.atan2(deck_y(x1) - deck_y(x0), x1 - x0))
            L = math.hypot(x1 - x0, deck_y(x1) - deck_y(x0))
            box("rib", xm, y, sz * 1.0, L + 0.01, 0.22, 0.18, m["timber"], rot_z=slope, bevel=0.01)
    # stone abutments down to ground at both ends
    for sx in (-1, 1):
        box("abutment", sx * (span - 0.35), deck_y(sx * (span - 0.35)) / 2 - 0.1, 0, 0.9, deck_y(sx * (span - 0.35)) - 0.2, 2.7, m["stone"], bevel=0.04, uv_scale=1.4)
        box("abutsnow", sx * (span - 0.35), 0.06, 1.45, 1.2, 0.12, 0.3, m["snow"], bevel=0.04)
        # approach ramp stones
        box("approach", sx * (span + 0.25), 0.12, 0, 0.6, 0.24, 2.5, m["stone"], bevel=0.03, uv_scale=1.4)
    # central stone piers
    for sx in (-1, 1):
        box("pier", sx * 1.6, (deck_y(sx * 1.6) - 0.3) / 2, 0, 0.5, deck_y(sx * 1.6) - 0.3, 2.3, m["stone"], bevel=0.03, uv_scale=1.4)
    # railings
    for sz in (-1, 1):
        z = sz * 1.15
        for x in (-4.0, -2.0, 0.0, 2.0, 4.0):
            y = deck_y(x)
            box("railpost", x, y + 0.42, z, 0.14, 0.84, 0.14, m["timber"], bevel=0.012)
            box("postsnow", x, y + 0.87, z, 0.2, 0.07, 0.2, m["snow"], bevel=0.025)
        for i in range(16):
            x0 = -4.3 + i * (8.6 / 16)
            x1 = x0 + 8.6 / 16
            xm = (x0 + x1) / 2
            y0 = deck_y(max(-span, x0))
            y1 = deck_y(min(span, x1))
            slope = math.degrees(math.atan2(y1 - y0, x1 - x0))
            L = math.hypot(x1 - x0, y1 - y0)
            ym = (y0 + y1) / 2
            box("handrail", xm, ym + 0.78, z, L + 0.01, 0.1, 0.12, m["timber"], rot_z=slope, bevel=0.01)
            box("railsnow", xm, ym + 0.86, z, L + 0.01, 0.06, 0.16, m["snow"], rot_z=slope, bevel=0.02)
            box("midrail", xm, ym + 0.42, z, L + 0.01, 0.07, 0.07, m["timber"], rot_z=slope, bevel=0.005)
    # snow along deck edges
    for sz in (-1, 1):
        for i in range(n):
            x0 = -span + i * (2 * span / n)
            x1 = x0 + 2 * span / n
            xm = (x0 + x1) / 2
            y = deck_y(xm)
            slope = math.degrees(math.atan2(deck_y(x1) - deck_y(x0), x1 - x0))
            L = math.hypot(x1 - x0, deck_y(x1) - deck_y(x0))
            box("decksnow", xm, y + 0.025, sz * 1.0, L + 0.01, 0.05, 0.28, m["snow"], rot_z=slope, bevel=0.015)
    # lanterns on end posts
    for sx in (-1, 1):
        x = sx * 4.0
        y = deck_y(x)
        for sz in (-1, 1):
            cylinder("lantern", x, y + 1.08, sz * 1.15, 0.1, 0.26, m["lantern"], verts=6)
            cone("lanterncap", x, y + 1.26, sz * 1.15, 0.14, 0.12, m["iron"], verts=6)


BUILDERS = {
    "house027_v1": lambda: house(1),
    "house027_v2": lambda: house(2),
    "house027_v3": lambda: house(3),
    "tree_foliage_v1": tree,
    "stall027": stall,
    "lamp027": lamp,
    "rock027_v1": rock,
    "boat027": boat,
    "dock027": dock,
    "bridge027": bridge,
}
SUBDIR = {"house027_v1": "", "house027_v2": "", "house027_v3": ""}


LOW_RATIO = {  # mobile decimate ratio per model (collapse decimate, applied per material mesh)
    "house027_v1": 0.45, "house027_v2": 0.45, "house027_v3": 0.45,
    "tree_foliage_v1": 0.5, "stall027": 0.45, "lamp027": 0.5, "rock027_v1": 0.45,
    "boat027": 0.45, "dock027": 0.5, "bridge027": 0.35,
}


def count_tris(objs):
    tris = 0
    for o in objs:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
    return tris


def build(name, outdir, low=False):
    reset_scene()
    PARTS.clear()
    BUILDERS[name]()
    uv_all()
    apply_modifiers(PARTS)
    objs = join_by_material()
    if low:
        for o in objs:
            if len(o.data.polygons) < 24:
                continue
            md = o.modifiers.new("dec", "DECIMATE")
            md.decimate_type = "COLLAPSE"
            md.ratio = LOW_RATIO[name]
            md.use_collapse_triangulate = True
        apply_modifiers(objs)
    ground_and_measure(objs)
    sub = "" if name.startswith("house") else "batch2"
    d = os.path.join(outdir, sub)
    os.makedirs(d, exist_ok=True)
    path = os.path.join(d, name + ("_low" if low else "") + ".glb")
    export(path)
    tris = count_tris(objs)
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
    texdir = os.path.join(out, "_textures")
    TEX_PATHS.update(f027_textures.save_library(f027_textures.build_library(size), texdir))
    stats = []
    for name in BUILDERS:
        if only and name not in only:
            continue
        stats.append(build(name, out))
        stats.append(build(name, out, low=True))
    json.dump(stats, open(os.path.join(out, "build_stats.json"), "w"), indent=1)


if __name__ == "__main__":
    main()
