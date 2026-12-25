#!/usr/bin/env python3
"""Write docs/demos/floor-027/models/MANIFEST.json from the verified deliverables.

Usage: python3 make_f027_manifest.py [--models ../models] [--originals /tmp/f27orig/original_report.json]
"""
import argparse, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from verify_f027_models import stats  # noqa: E402

MODELS = [
    ("house027_v1", "../models/house027_v1.glb", "house027_v1.glb", "隆貝爾木石民居 v1", "Ronbaru timber-and-stone house v1"),
    ("house027_v2", "../models/house027_v2.glb", "house027_v2.glb", "隆貝爾木石民居 v2（大型）", "Ronbaru timber-and-stone house v2 (large)"),
    ("house027_v3", "../models/house027_v3.glb", "house027_v3.glb", "隆貝爾木石民居 v3（小型）", "Ronbaru timber-and-stone house v3 (small)"),
    ("tree_foliage_v1", "../models/batch2/tree_foliage_v1.glb", "batch2/tree_foliage_v1.glb", "覆雪松樹", "Snow-laden pine"),
    ("stall027", "../models/batch2/stall027.glb", "batch2/stall027.glb", "市集攤位", "Market stall"),
    ("lamp027", "../models/batch2/lamp027.glb", "batch2/lamp027.glb", "街燈", "Street lantern"),
    ("rock027_v1", "../models/batch2/rock027_v1.glb", "batch2/rock027_v1.glb", "溪谷岩石", "Valley rock"),
    ("boat027", "../models/batch2/boat027.glb", "batch2/boat027.glb", "溪谷小船", "Valley boat"),
    ("dock027", "../models/batch2/dock027.glb", "batch2/dock027.glb", "碼頭", "Dock"),
    ("bridge027", "../models/batch2/bridge027.glb", "batch2/bridge027.glb", "溪谷拱橋", "Valley arched bridge"),
    # Round 2: core landmarks & boss (placed directly under models/)
    ("watchtower027", None, "watchtower027.glb", "守望台", "Timber-and-stone watchtower with beacon brazier"),
    ("thermometry027", None, "thermometry027.glb", "測溫所", "Stone thermometry station with brass pipes and gauges"),
    ("dragon_pillar027", None, "dragon_pillar027.glb", "龍眠迴廊古代巨石柱", "Ancient dragon-cloister megalith pillar with broken arch springer"),
    ("boss_pantong027", None, "boss_pantong027.glb", "磐瞳 Boss", "Pantong rock-and-crystal guardian with glowing single eye"),
]


def summary(st):
    return {
        "bytes": st["bytes"], "kb": st["kb"],
        "triangles": st["triangles"], "vertices": st["vertices"],
        "bbox": st["bbox"],
        "materials": st["materials"], "images": len(st["images"]),
        "max_texture_bytes": st["max_image_bytes"],
        "max_texture_kb": round(st["max_image_bytes"] / 1024, 1),
        "max_texture_dimension": st["max_image_dimension"],
        "texture_formats": st["image_formats"],
        "extensionsUsed": st["extensionsUsed"],
        "extensionsRequired": st["extensionsRequired"],
        "pbr_texture_slots": st["pbr_texture_slots"],
        "checks": st["checks"], "pass": st["pass"],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default=os.path.normpath(os.path.join(HERE, "..", "models")))
    ap.add_argument("--originals", default="/tmp/f27orig/original_report.json")
    a = ap.parse_args()
    orig = {}
    if os.path.exists(a.originals):
        for m in json.load(open(a.originals))["models"]:
            orig[m["original_relative_path"]] = m
    entries = []
    allpass = True
    for mid, key, rel, zh, en in MODELS:
        full = stats(os.path.join(a.models, rel))
        low_rel = rel[:-4] + "_low.glb"
        low = stats(os.path.join(a.models, low_rel))
        allpass &= full["pass"] and low["pass"]
        o = orig.get(rel)
        e = {
            "id": mid,
            "embedded_key": key,
            "name_zh": zh, "name_en": en,
            "file": rel, "low": low_rel, "low_file": low_rel,
            "upAxis": "Y", "scale": 1, "placements": [],
            "full": summary(full), "low_stats": summary(low),
            "up_axis": "Y",
            "grounded": abs(full["bbox"]["min"][1]) <= 0.005 and abs(low["bbox"]["min"][1]) <= 0.005,
        }
        if o:
            pb = o["placed_bbox_rotX90"]
            e["original_embedded"] = {
                "bytes": o["bytes"], "triangles": o["triangles"], "images": o["images"],
                "raw_bbox": o["raw_bbox"],
                "placed_bbox_after_scene_rotX90": pb,
                "note": "original authored -Z up; index.html instances it with rotation.x = +PI/2",
            }
            e["loader_hint"] = ("Authored in the placed Y-up frame. When replacing the embedded template, "
                                "do NOT apply the legacy rotation.x = +PI/2 that the base64 templates need.")
            if pb["min"][1] > 0.05:
                e["loader_hint"] += " Original floated at placed min.y=%s; this model is grounded at Y=0." % pb["min"][1]
        entries.append(e)
    manifest = {
        "floor": 27,
        "title": "龍眠溪谷與隆貝爾",
        "schema": "floor-027 models manifest v1",
        "generator": "docs/demos/floor-027/scripts/{extract_embedded_glb.py, f027_textures.py, build_f027_models.py, compress_f027_models.py, verify_f027_models.py, make_f027_manifest.py}",
        "pipeline": "Blender 4.3.2 procedural modelling + PIL procedural PBR textures (512px BaseColor / Normal / ORM metallicRoughness, emissive for windows & lanterns) -> gltf-transform dedup + prune + webp + meshopt; _low = Blender collapse decimate + 256px WebP + meshopt",
        "coordinate_system": "glTF Y-up, scene units matching the placed originals; base at Y=0; X/Z pivot kept from the original template",
        "red_lines": {"max_glb_bytes": 3 * 1024 * 1024, "max_texture_bytes": 500 * 1024, "base_y": 0.0, "base_tolerance": 0.005,
                      "required_extensions": ["EXT_meshopt_compression", "EXT_texture_webp"]},
        "model_count": len(entries),
        "file_count": len(entries) * 2,
        "all_pass": allpass,
        "total_bytes_full": sum(e["full"]["bytes"] for e in entries),
        "total_bytes_low": sum(e["low_stats"]["bytes"] for e in entries),
        "models": entries,
    }
    out = os.path.join(a.models, "MANIFEST.json")
    json.dump(manifest, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("wrote", out, "all_pass", allpass)


if __name__ == "__main__":
    main()
