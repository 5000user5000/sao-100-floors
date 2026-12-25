#!/usr/bin/env python3
"""Rebuild the 4 core Floor 10 landmarks with the detail upgrade (f010_landmarks_v2).

Usage (repo root):
  blender -b --factory-startup --python docs/demos/floor-010/scripts/upgrade_landmarks.py -- [--only id,id]

Only these files are written: models/f010_{samurai_castle,torii_gate,takenoko_minka,dojo_arena}.glb
and their _low.glb counterparts, then models/MANIFEST.json via verify_manifest.py.
Other models are left untouched.

Pipeline per landmark:
  build -> ground (Z=0, centred) -> export raw GLB (/tmp)
  full: resize 512 -> WebP -> tangents -> Meshopt
  low:  reduce_glb.py --no-seam-lock -> resize 256 -> WebP -> tangents -> Meshopt
Tangents are (re)generated after compression so every normal-mapped primitive ships TANGENT.
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
MODELS_DIR = os.path.abspath(os.path.join(HERE, "..", "models"))
TMP = "/tmp/f010/upgrade"
TEX = "/tmp/f010/tex"

LANDMARKS = [
    # id, stem, builder, low ratio
    ("samurai_castle", "f010_samurai_castle", "build_samurai_castle", 0.42),
    ("torii_gate", "f010_torii_gate", "build_torii", 0.45),
    ("takenoko_minka", "f010_takenoko_minka", "build_takenoko_minka", 0.40),
    ("dojo_arena", "f010_dojo_arena", "build_dojo_arena", 0.40),
]
FULL_QUALITY = {"f010_dojo_arena": 80}


def run(cmd):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode != 0:
        print(r.stdout[-3000:])
        raise SystemExit("command failed: " + " ".join(cmd))
    return r.stdout


def compress(src, dst, tex_size, quality):
    a = os.path.join(TMP, "c1.glb"); b = os.path.join(TMP, "c2.glb"); c = os.path.join(TMP, "c3.glb")
    run(["gltf-transform", "resize", src, a, "--width", str(tex_size), "--height", str(tex_size)])
    run(["gltf-transform", "webp", a, b, "--quality", str(quality), "--effort", "90"])
    run(["gltf-transform", "tangents", b, c])
    run(["gltf-transform", "meshopt", c, dst])


def build_raw(only):
    import f010_textures
    import f010_landmarks_v2
    from f010_common import make_material_factory, clear_scene, ground_and_center, export_glb
    f010_textures.generate_all(TEX, 512)
    for mid, stem, builder, _ in LANDMARKS:
        if only and mid not in only:
            continue
        clear_scene()
        factory = make_material_factory(TEX)
        mb = getattr(f010_landmarks_v2, builder)()
        obj = mb.to_object(stem, factory)
        ground_and_center(obj)
        export_glb(obj, os.path.join(TMP, stem + ".glb"))
        print("BUILT", stem, "tris", sum(len(p.vertices) - 2 for p in obj.data.polygons), flush=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    only = set(argv[argv.index("--only") + 1].split(",")) if "--only" in argv else None
    os.makedirs(TMP, exist_ok=True)
    build_raw(only)
    for mid, stem, builder, ratio in LANDMARKS:
        if only and mid not in only:
            continue
        raw = os.path.join(TMP, stem + ".glb")
        compress(raw, os.path.join(MODELS_DIR, stem + ".glb"), 512, FULL_QUALITY.get(stem, 88))
        low_tmp = os.path.join(TMP, stem + "_low_raw.glb")
        run(["blender", "-b", "--factory-startup", "-P", os.path.join(ROOT, "scripts/reduce_glb/reduce_glb.py"),
             "--", raw, "--ratio", str(ratio), "--no-seam-lock", "--out", low_tmp])
        compress(low_tmp, os.path.join(MODELS_DIR, stem + "_low.glb"), 256, 82)
        print("DONE", stem, flush=True)
    if "--no-verify" not in argv:
        run(["python3", os.path.join(HERE, "verify_manifest.py")])


if __name__ == "__main__":
    main()
