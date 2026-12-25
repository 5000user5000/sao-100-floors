#!/usr/bin/env python3
"""Compress the raw Blender exports of floor-027 into the deliverable models.

  full : dedup -> prune -> meshopt (EXT_meshopt_compression) -> webp (EXT_texture_webp)
  low  : dedup -> prune -> weld -> simplify (mobile ratio) -> resize textures
         -> meshopt -> webp

Output layout mirrors the original embedded keys:
  models/house027_v{1,2,3}.glb (+ _low)
  models/batch2/{tree_foliage_v1,stall027,lamp027,rock027_v1,boat027,dock027,bridge027}.glb (+ _low)

Usage:
  python3 compress_f027_models.py --raw /tmp/f27raw --out ../models
"""
import argparse, os, shutil, subprocess, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, "..", "models"))
NAMES = ["house027_v1", "house027_v2", "house027_v3", "tree_foliage_v1", "stall027",
         "lamp027", "rock027_v1", "boat027", "dock027", "bridge027"]
# Round 2 landmarks / boss: placed directly under models/
LANDMARKS = ["watchtower027", "thermometry027", "dragon_pillar027", "boss_pantong027"]


def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(" ".join(args) + "\n" + r.stdout + r.stderr)


def gt(*args):
    run(["gltf-transform", *args])


def compress(src, dst, low, a, tangents=False):
    """low=True expects the Blender-decimated <name>_low.glb raw export (already reduced)."""
    with tempfile.TemporaryDirectory() as td:
        p = lambda n: os.path.join(td, n)
        if tangents:
            # MikkTSpace tangents so normal-mapped primitives validate without
            # MESH_PRIMITIVE_GENERATED_TANGENT_SPACE warnings.
            gt("tangents", src, p("t.glb"))
            src = p("t.glb")
        gt("dedup", src, p("a.glb"))
        gt("prune", p("a.glb"), p("b.glb"), "--keep-attributes", "false")
        cur = p("b.glb")
        if low:
            gt("resize", cur, p("e.glb"), "--width", str(a.low_texture), "--height", str(a.low_texture))
            cur = p("e.glb")
        elif a.texture:
            gt("resize", cur, p("e.glb"), "--width", str(a.texture), "--height", str(a.texture))
            cur = p("e.glb")
        gt("webp", cur, p("f.glb"), "--quality", str(a.low_quality if low else a.quality), "--effort", "100")
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        gt("meshopt", p("f.glb"), dst, "--level", "high")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="/tmp/f27raw")
    ap.add_argument("--out", default=MODELS)
    ap.add_argument("--quality", type=int, default=82)
    ap.add_argument("--texture", type=int, default=0, help="max texture size for full models (0 = keep)")
    ap.add_argument("--low-ratio", type=float, default=0.4)
    ap.add_argument("--low-error", type=float, default=0.02)
    ap.add_argument("--low-texture", type=int, default=256)
    ap.add_argument("--low-quality", type=int, default=78)
    ap.add_argument("--only", default="")
    a = ap.parse_args()
    only = set(a.only.split(",")) if a.only else None
    for n in NAMES + LANDMARKS:
        if only and n not in only:
            continue
        sub = "" if (n.startswith("house") or n in LANDMARKS) else "batch2"
        src = os.path.join(a.raw, sub, n + ".glb")
        full = os.path.join(a.out, sub, n + ".glb")
        low = os.path.join(a.out, sub, n + "_low.glb")
        tang = n in LANDMARKS
        compress(src, full, False, a, tang)
        compress(os.path.join(a.raw, sub, n + "_low.glb"), low, True, a, tang)
        print(f"{n:18s} full {os.path.getsize(full):8d} B   low {os.path.getsize(low):8d} B")


if __name__ == "__main__":
    main()
