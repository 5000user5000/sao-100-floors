"""Lighter files for the Floor 1 boss room, made from the full models next to them; the full models are not changed.

  python scripts/build_floor_001_boss_light.py [name ...]      Blender (on the PATH, or its place in BLENDER) and node are needed, about a minute a model

  <name>_lite.glb   laptop        <name>_phone.glb   phone
Each has fewer triangles and its own UV map. Colour, relief, roughness and metal are baked from the full model, so nothing is redrawn.
The last SHADE[name] triangles of the index are a rough body that uses the same points. Only the shadow draws them (see boss-models.js);
because the points are shared, they follow the same bones.

The full models are lit in the game with the green of the relief picture turned round (no tangents in the file and a positive
normalScale). The bake reads and writes it that way, so the light falls as before."""
import io
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "docs/demos/floor-001/models"
BLENDER = os.environ.get("BLENDER", "blender")
# name: ((laptop triangles, picture size), (phone triangles, picture size), shadow triangles)
PLAN = {
    "boss_illfang": ((28000, 1024), (11500, 1024), 1000),
    "minion_kobold_sentinel": ((9500, 1024), (2800, 512), 500),
    "player_swordsman": ((14000, 1024), (6000, 1024), 800),
    "ally_rapier_fencer": ((13500, 1024), (5000, 512), 700),
    "weapon_bone_axe": ((6000, 1024), (2000, 512), 300),
    "weapon_nodachi": ((3600, 512), (1500, 512), 250),
    "weapon_rapier": ((2600, 512), (900, 256), 150),
    "weapon_straight_sword": ((3000, 512), (1200, 512), 150),
}
SHADE = {name: row[2] for name, row in PLAN.items()}


def in_blender(work, name):
    import bpy
    from mathutils.kdtree import KDTree

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 4

    def pick(*objects):
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objects[-1]

    def load(weld):
        bpy.ops.import_scene.gltf(filepath=str(work / f"{name}.glb"), merge_vertices=weld)
        o, = [o for o in bpy.context.selected_objects if o.type == "MESH"]
        pick(o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        return o

    def cut(o, triangles):
        o.data.calc_loop_triangles()
        mod = o.modifiers.new("cut", "DECIMATE")
        mod.use_collapse_triangulate = True
        mod.ratio = triangles / len(o.data.loop_triangles)
        pick(o)
        bpy.ops.object.modifier_apply(modifier=mod.name)

    full = load(False)
    height = full.dimensions.z
    material = full.data.materials[0]
    tree = material.node_tree
    nodes, links = tree.nodes, tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL")
    pictures = {"colour": shader.inputs["Base Color"].links[0].from_node}
    relief = shader.inputs["Normal"].links[0].from_node
    pictures["relief"] = relief.inputs["Color"].links[0].from_node
    pictures["metal"] = shader.inputs["Roughness"].links[0].from_node.inputs[0].links[0].from_node
    flip = nodes.new("ShaderNodeSeparateColor"), nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeCombineColor")
    links.new(pictures["relief"].outputs["Color"], flip[0].inputs[0])
    flip[1].operation = "SUBTRACT"
    flip[1].inputs[0].default_value = 1
    links.new(flip[0].outputs[1], flip[1].inputs[1])
    links.new(flip[0].outputs[0], flip[2].inputs[0])
    links.new(flip[1].outputs[0], flip[2].inputs[1])
    links.new(flip[0].outputs[2], flip[2].inputs[2])
    links.new(flip[2].outputs[0], relief.inputs["Color"])
    glow = nodes.new("ShaderNodeEmission")

    welded = load(True)
    pick(welded)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=height * 1e-5)
    bpy.ops.object.mode_set(mode="OBJECT")
    if welded.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    welded.data.materials.clear()

    for tier, (triangles, size) in zip(("lite", "phone"), PLAN[name]):
        low = welded.copy()
        low.data = welded.data.copy()
        scene.collection.objects.link(low)
        cut(low, triangles)
        while low.data.uv_layers:
            low.data.uv_layers.remove(low.data.uv_layers[0])
        low.data.uv_layers.new(name="uv")
        bpy.ops.object.shade_smooth_by_angle(angle=1.05)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=3 / size, rotate_method="AXIS_ALIGNED")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(margin=3 / size, rotate=True)
        bpy.ops.object.mode_set(mode="OBJECT")

        plain = bpy.data.materials.new(tier)
        plain.use_nodes = True
        target = plain.node_tree.nodes.new("ShaderNodeTexImage")
        plain.node_tree.nodes.active = target
        low.data.materials.append(plain)
        for kind, node in pictures.items():
            image = target.image = bpy.data.images.new(f"{tier}-{kind}", size, size, alpha=False, is_data=kind != "colour")
            if kind == "relief":
                links.new(shader.outputs[0], output.inputs["Surface"])
            else:
                links.new(node.outputs["Color"], glow.inputs["Color"])
                links.new(glow.outputs[0], output.inputs["Surface"])
            pick(full, low)
            bpy.ops.object.bake(type="NORMAL" if kind == "relief" else "EMIT", use_selected_to_active=True,
                                cage_extrusion=height * .012, max_ray_distance=height * .03, margin=max(4, size // 128))
            image.filepath_raw = str(work / f"{name}-{tier}-{kind}.png")
            image.file_format = "PNG"
            image.save()

        mesh = low.data
        mesh.calc_loop_triangles()
        n = len(mesh.loop_triangles)
        loops, corner = np.zeros(n * 3, np.int32), np.zeros(len(mesh.loops), np.int32)
        mesh.loop_triangles.foreach_get("loops", loops)
        mesh.loops.foreach_get("vertex_index", corner)
        points, normals, uv = np.zeros(len(mesh.vertices) * 3, np.float32), np.zeros(len(mesh.loops) * 3, np.float32), np.zeros(len(mesh.loops) * 2, np.float32)
        mesh.vertices.foreach_get("co", points)
        mesh.corner_normals.foreach_get("vector", normals)
        mesh.uv_layers[0].data.foreach_get("uv", uv)
        points, normals = points.reshape(-1, 3), normals.reshape(-1, 3)[loops].reshape(-1, 3, 3)
        # At thin edges smoothed normals can point away from each other and add up to nothing in between. Those triangles are shaded flat.
        a, b, c = (points[corner[loops[k::3]]] for k in range(3))
        flat = np.cross(b - a, c - a)
        flat /= np.maximum(np.linalg.norm(flat, axis=1), 1e-12)[:, None]
        away = (normals * flat[:, None]).sum(2).min(1) < .2
        normals[away] = np.where(np.linalg.norm(flat[away], axis=1)[:, None, None] > .5, flat[away][:, None], [[[0, 0, 1]]])

        rough = low.copy()
        rough.data = low.data.copy()
        scene.collection.objects.link(rough)
        cut(rough, PLAN[name][2])
        find = KDTree(len(points))
        for i, p in enumerate(points):
            find.insert(p, i)
        find.balance()
        near = [find.find(v.co)[1] for v in rough.data.vertices]
        rough.data.calc_loop_triangles()
        shade = np.array([[near[v] for v in t.vertices] for t in rough.data.loop_triangles])
        np.savez(work / f"{name}-{tier}.npz", points=points, corner=corner[loops], normals=normals.reshape(-1, 3), uv=uv.reshape(-1, 2)[loops], shade=shade)
        for o in (low, rough):
            bpy.data.objects.remove(o)


def pack(work, name, tier):
    from PIL import Image
    raw = np.load(work / f"{name}-{tier}.npz")
    corner = raw["corner"]
    rows = np.concatenate([corner[:, None], np.round(raw["normals"] * 127), np.round(raw["uv"] * 65535)], 1).astype(np.int64)
    keep, index = np.unique(rows, axis=0, return_inverse=True)
    index = index.reshape(-1)
    first = np.zeros(len(raw["points"]), np.int64)
    first[keep[::-1, 0]] = np.arange(len(keep))[::-1]
    shade = raw["shade"]
    shade = shade[(shade[:, 0] != shade[:, 1]) & (shade[:, 1] != shade[:, 2]) & (shade[:, 0] != shade[:, 2])][:SHADE[name]]
    shade = np.concatenate([shade, np.repeat(shade[-1:, :1], 3, 1).repeat(SHADE[name] - len(shade), 0)])  # empty triangles up to the agreed number
    p = raw["points"][keep[:, 0]][:, [0, 2, 1]] * [1, 1, -1]  # Blender's z is up
    middle, scale = (p.max(0) + p.min(0)) / 2, float((p.max(0) - p.min(0)).max() / 2)
    place = np.round((p - middle) / scale * 32767).astype(np.int16)
    index = np.concatenate([index, first[shade].reshape(-1)])
    normal = keep[:, 1:4][:, [0, 2, 1]] * [1, 1, -1]
    uv = keep[:, 4:6].copy()
    uv[:, 1] = 65535 - uv[:, 1]
    four = lambda a, kind: np.concatenate([a, np.zeros((len(a), 4 - a.shape[1]), a.dtype)], 1).astype(kind)

    blob, views, accessors, images = bytearray(), [], [], []

    def view(data, **more):
        blob.extend(b"\0" * (-len(blob) % 4))
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)} | more)
        blob.extend(data)
        return len(views) - 1

    def put(array, code, kind, target=34962, **more):
        stride = {"byteStride": array.itemsize * array.shape[1]} if target == 34962 else {}
        accessors.append({"bufferView": view(array.tobytes(), target=target, **stride), "componentType": code, "count": len(array), "type": kind} | more)
        return len(accessors) - 1

    short = len(keep) < 65536
    attributes = {
        "POSITION": put(four(place, np.int16), 5122, "VEC3", normalized=True, min=place.min(0).tolist(), max=place.max(0).tolist()),
        "NORMAL": put(four(normal, np.int8), 5120, "VEC3", normalized=True),
        "TEXCOORD_0": put(uv.astype(np.uint16), 5123, "VEC2", normalized=True)}
    indices = put(index.astype(np.uint16 if short else np.uint32), 5123 if short else 5125, "SCALAR", 34963)
    for kind, quality in (("colour", 88), ("relief", 86), ("metal", 82)):
        image = Image.open(work / f"{name}-{tier}-{kind}.png").convert("RGB")
        if kind == "relief":
            r, g, b = image.split()
            image = Image.merge("RGB", (r, g.point(lambda v: 255 - v), b))
        if kind == "metal" and image.width > 512:
            image = image.resize((image.width // 2,) * 2, Image.LANCZOS)
        out = io.BytesIO()
        image.save(out, "WEBP", quality=quality, method=6)
        images.append({"name": kind, "mimeType": "image/webp", "bufferView": view(out.getvalue())})
    blob.extend(b"\0" * (-len(blob) % 4))
    used = ["EXT_texture_webp", "KHR_mesh_quantization"]
    head = json.dumps({
        "asset": {"version": "2.0", "generator": Path(__file__).name}, "extensionsUsed": used, "extensionsRequired": used, "scene": 0, "scenes": [{"nodes": [0]}],
        "nodes": [{"name": name, "mesh": 0, "translation": middle.tolist(), "scale": [scale] * 3}],
        "meshes": [{"name": name, "primitives": [{"attributes": attributes, "indices": indices, "material": 0}]}],
        "materials": [{"name": name, "doubleSided": True, "normalTexture": {"index": 1},
                       "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicRoughnessTexture": {"index": 2}}}],
        "textures": [{"extensions": {"EXT_texture_webp": {"source": i}}} for i in range(3)], "images": images,
        "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(blob)}]}, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    path = MODELS / f"{name}_{tier}.glb"
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(blob)) + struct.pack("<I4s", len(head), b"JSON") + head
                     + struct.pack("<I4s", len(blob), b"BIN\0") + bytes(blob))
    print(f"{path.name}: {len(index) // 3 - SHADE[name]:,} triangles and {SHADE[name]} for the shadow, {len(keep):,} points, {path.stat().st_size // 1024} KB", flush=True)


def main():
    with tempfile.TemporaryDirectory() as folder:
        for name in sys.argv[1:] or PLAN:
            work = Path(folder)
            subprocess.run(["node", ROOT / "scripts/floor_024_glb_tool.mjs", "unpack", MODELS / f"{name}.glb", work / f"{name}.glb"], check=True)
            done = subprocess.run([BLENDER, "-b", "--factory-startup", "--python-exit-code", "1", "-t", "6", "-P", __file__, "--", folder, name], capture_output=True, text=True, errors="replace")
            if done.returncode:
                sys.exit(done.stdout[-3000:] + done.stderr[-3000:])
            for tier in ("lite", "phone"):
                pack(work, name, tier)


if __name__ == "__main__":
    if "--" in sys.argv and "bpy" in sys.modules:
        in_blender(Path(sys.argv[-2]), sys.argv[-1])
    else:
        main()
