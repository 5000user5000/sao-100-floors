"""Rebuild the 3 Floor 10 vegetation models (full + _low) with painted alpha-cutout foliage.

Usage (repo root):
  blender -b --factory-startup --python docs/demos/floor-010/scripts/rebuild_vegetation.py
Then post-process raw exports (WebP, tangents, meshopt) with:
  python3 docs/demos/floor-010/scripts/rebuild_vegetation.py --post
"""
import os
import sys
import shutil
from set_foliage_mask import set_mask
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
MODELS = os.path.abspath(os.path.join(HERE, "..", "models"))
TMP = "/tmp/f010veg"
TEX = os.path.join(TMP, "tex")
RAW = os.path.join(TMP, "raw")

TARGETS = ["f010_maple_accent", "f010_bamboo_grove", "f010_bamboo_bush"]
FOLIAGE = {"momiji_spray", "bamboo_spray"}


def post():
    os.makedirs(os.path.join(TMP, "post"), exist_ok=True)
    for stem in TARGETS:
        for suf in ("", "_low"):
            name = stem + suf
            src = os.path.join(RAW, name + ".glb")
            a = os.path.join(TMP, "post", name + "_a.glb")
            b = os.path.join(TMP, "post", name + "_b.glb")
            c = os.path.join(TMP, "post", name + "_c.glb")
            subprocess.run(["gltf-transform", "resize", src, a, "--width", "512", "--height", "512"], check=True, capture_output=True)
            q = "78" if stem == "f010_bamboo_bush" else "88"
            subprocess.run(["gltf-transform", "webp", a, b, "--quality", q], check=True, capture_output=True)
            subprocess.run(["gltf-transform", "tangents", b, c], check=True, capture_output=True)
            subprocess.run(["gltf-transform", "meshopt", c, os.path.join(MODELS, name + ".glb"), "--level", "high"], check=True, capture_output=True)
            set_mask(os.path.join(MODELS, name + ".glb"))
            print(name, os.path.getsize(os.path.join(MODELS, name + ".glb")))



FIT_XY = {
    "f010_maple_accent": 5.30,
    "f010_maple_accent_low": 5.30,
    "f010_bamboo_grove": 5.40,
    "f010_bamboo_grove_low": 5.40,
    "f010_bamboo_bush": 1.70,
    "f010_bamboo_bush_low": 1.70,
}


FIT_Z = {"f010_bamboo_grove": 10.35}


def fit_height(obj, target):
    me = obj.data
    zs = [v.co.z for v in me.vertices]
    h = max(zs) - min(zs)
    if h > target:
        k = target / h
        z0 = min(zs)
        for v in me.vertices:
            v.co.z = z0 + (v.co.z - z0) * k
        me.update()


def fit_footprint(obj, target):
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    span = max(max(xs) - min(xs), max(ys) - min(ys))
    if span > target:
        k = target / span
        for v in me.vertices:
            v.co.x *= k
            v.co.y *= k
        me.update()

def build():
    import bpy
    import f010_textures
    import f010_foliage_textures
    from f010_common import make_material_factory, clear_scene, ground_and_center, export_glb
    import f010_vegetation_v2 as V

    os.makedirs(TEX, exist_ok=True)
    os.makedirs(RAW, exist_ok=True)
    f010_textures.generate_all(TEX, 512)
    f010_foliage_textures.generate(TEX)

    builders = {
        "f010_maple_accent": V.build_maple,
        "f010_bamboo_grove": V.build_grove,
        "f010_bamboo_bush": V.build_bush,
    }
    for stem, fn in builders.items():
        for low in (False, True):
            clear_scene()
            factory = make_material_factory(TEX)
            mb = fn(low)
            obj = mb.to_object(stem, factory)
            for slot in obj.material_slots:
                mat = slot.material
                key = mat.name.replace("f010_", "").split(".")[0]
                if key in FOLIAGE:
                    nt = mat.node_tree
                    bsdf = nt.nodes.get("Principled BSDF")
                    base = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.name.startswith(key + "_base"))
                    if not bsdf.inputs["Alpha"].is_linked:
                        nt.links.new(base.outputs["Alpha"], bsdf.inputs["Alpha"])
                    mat.blend_method = 'CLIP'
                    mat.alpha_threshold = 0.45
                    try:
                        mat.surface_render_method = 'DITHERED'
                    except Exception:
                        pass
                    mat.use_backface_culling = False
            ground_and_center(obj)
            name = stem + ("_low" if low else "")
            fit_footprint(obj, FIT_XY[name])
            if name in FIT_Z:
                fit_height(obj, FIT_Z[name])
            ground_and_center(obj)
            export_glb(obj, os.path.join(RAW, name + ".glb"))
            tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
            print("BUILT", name, "tris", tris, "dims", tuple(round(d, 3) for d in obj.dimensions))


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    if "--post" in argv:
        post()
    else:
        build()
