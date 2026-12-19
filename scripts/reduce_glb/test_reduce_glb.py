"""reduce_glb 測試：找不到 Blender 就略過。執行：python scripts/reduce_glb/test_reduce_glb.py"""
import hashlib
import json
import os
import struct
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from batch import find_blender, run_one  # noqa: E402

MAKE = r'''
import bpy, sys
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24)
o = bpy.context.object; o.name = "Ball"
img = bpy.data.images.new("Checker", 64, 32); img.generated_type = "UV_GRID"
img.filepath_raw = out + ".png"; img.file_format = "PNG"; img.save()
mat = bpy.data.materials.new("BallMat"); mat.use_nodes = True
tex = mat.node_tree.nodes.new("ShaderNodeTexImage"); tex.image = img
mat.node_tree.links.new(tex.outputs[0], mat.node_tree.nodes["Principled BSDF"].inputs[0])
o.data.materials.append(mat)
bpy.ops.object.armature_add(); arm = bpy.context.object; arm.name = "Rig"
o.parent = arm
mod = o.modifiers.new("Armature", "ARMATURE"); mod.object = arm
vg = o.vertex_groups.new(name="Bone"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
arm.animation_data_create(); act = bpy.data.actions.new("Spin"); arm.animation_data.action = act
pb = arm.pose.bones["Bone"]; pb.rotation_mode = "XYZ"
pb.rotation_euler = (0, 0, 0); pb.keyframe_insert("rotation_euler", frame=1)
pb.rotation_euler = (0, 0, 1.5); pb.keyframe_insert("rotation_euler", frame=20)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB")
'''


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    n = struct.unpack_from("<I", data, 12)[0]
    meta = json.loads(data[20:20 + n])
    tris = 0
    for m in meta["meshes"]:
        for p in m["primitives"]:
            tris += meta["accessors"][p["indices"]]["count"] // 3
    return meta, tris, data


def image_hashes(meta, data):
    n = struct.unpack_from("<I", data, 12)[0]
    binstart = 20 + n + 8
    out = []
    for im in meta.get("images", []):
        bv = meta["bufferViews"][im["bufferView"]]
        s = binstart + bv.get("byteOffset", 0)
        out.append(hashlib.sha256(data[s:s + bv["byteLength"]]).hexdigest())
    return out


def main():
    blender = find_blender(os.environ.get("BLENDER"))
    if not blender:
        print("SKIP: 找不到 Blender（設定 BLENDER 環境變數）")
        return
    with tempfile.TemporaryDirectory() as d:
        src = os.path.join(d, "ball.glb")
        mk = os.path.join(d, "make.py")
        open(mk, "w", encoding="utf-8").write(MAKE)
        subprocess.run([blender, "-b", "--factory-startup", "-P", mk, "--", src], check=True, capture_output=True)
        m0, t0, d0 = read_glb(src)
        a = run_one(blender, src, os.path.join(d, "a_low.glb"), ["--ratio", "0.3"])
        b = run_one(blender, src, os.path.join(d, "b_low.glb"), ["--ratio", "0.3"])
        assert "error" not in a, a
        m1, t1, d1 = read_glb(a["output"])
        _, t2, d2 = read_glb(b["output"])
        assert t1 < t0 * 0.5, (t0, t1)
        assert a["tris_after"] == b["tris_after"] and t1 == t2, "三角面數應可重現"
        assert [x["name"] for x in m1["animations"]] == [x["name"] for x in m0["animations"]], "動畫遺失"
        assert m1.get("skins"), "骨架權重遺失"
        assert [x["name"] for x in m1["materials"]] == ["BallMat"], m1["materials"]
        assert image_hashes(m1, d1) == image_hashes(m0, d0), "預設不應改動貼圖位元組"
        same = d1 == d2
        c = run_one(blender, src, os.path.join(d, "c.glb"), ["--tris", "500", "--max-texture", "16"])
        assert c["tris_after"] <= 700, c["tris_after"]
        assert max(c["textures_after"][0]["size"]) == 16, c["textures_after"]
        print("PASS tris %d -> %d, bytes identical across runs: %s" % (t0, t1, same))


if __name__ == "__main__":
    main()
