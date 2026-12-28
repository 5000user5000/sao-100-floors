#!/usr/bin/env python3
"""Verify every Floor 10 GLB and write models/MANIFEST.json (pure Python, no deps).

Checks per file:
  * file size <= 3 MiB (3,145,728 bytes)
  * every embedded image is image/webp and <= 500 KB (512,000 bytes)
  * EXT_meshopt_compression present
  * exact triangle count (indices/3, or positions/3 for non-indexed primitives)
  * world-space bounding box in glTF Y-up coordinates; grounded when min.y in [-0.01, 0.01]

Meshopt-compressed POSITION accessors keep their min/max in the accessor metadata,
so bounds are computed from accessor min/max transformed by the node hierarchy
(including the quantization normalisation range).

Usage: python3 verify_manifest.py [--no-write]
"""
import json
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.abspath(os.path.join(HERE, "..", "models"))
MAX_GLB = 3 * 1024 * 1024
MAX_TEX = 500 * 1024

sys.path.insert(0, HERE)


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, version, length = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67:
        raise ValueError("not a GLB: " + path)
    off = 12
    js = None
    bins = b""
    while off < length:
        clen, ctype = struct.unpack_from("<II", data, off)
        chunk = data[off + 8: off + 8 + clen]
        if ctype == 0x4E4F534A:
            js = json.loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            bins = chunk
        off += 8 + clen
    return js, bins


def trs(node):
    if "matrix" in node:
        m = node["matrix"]
        return [[m[0], m[4], m[8], m[12]], [m[1], m[5], m[9], m[13]], [m[2], m[6], m[10], m[14]], [m[3], m[7], m[11], m[15]]]
    t = node.get("translation", [0, 0, 0])
    q = node.get("rotation", [0, 0, 0, 1])
    s = node.get("scale", [1, 1, 1])
    x, y, z, w = q
    R = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[R[r][c] * s[c] for c in range(3)] + [t[r]] for r in range(3)] + [[0, 0, 0, 1]]


def mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


IDENT = [[1 if i == j else 0 for j in range(4)] for i in range(4)]


def inspect(path):
    g, bins = read_glb(path)
    size = os.path.getsize(path)
    tris = 0
    prims = 0
    mins = [math.inf] * 3
    maxs = [-math.inf] * 3
    accessors = g.get("accessors", [])
    meshes = g.get("meshes", [])
    nodes = g.get("nodes", [])

    def visit(ni, parent):
        nonlocal tris, prims
        node = nodes[ni]
        m = mul(parent, trs(node))
        if "mesh" in node:
            for p in meshes[node["mesh"]].get("primitives", []):
                if p.get("mode", 4) != 4:
                    continue
                prims += 1
                if "indices" in p:
                    tris += accessors[p["indices"]]["count"] // 3
                else:
                    tris += accessors[p["attributes"]["POSITION"]]["count"] // 3
                acc = accessors[p["attributes"]["POSITION"]]
                lo, hi = list(acc["min"]), list(acc["max"])
                if acc.get("normalized") and acc["componentType"] in (5120, 5121, 5122, 5123):
                    # normalized integers: values are already mapped to [-1,1]/[0,1]; min/max stored raw
                    div = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[acc["componentType"]]
                    lo = [max(v / div, -1) for v in lo]; hi = [max(v / div, -1) for v in hi]
                for cx in (lo[0], hi[0]):
                    for cy in (lo[1], hi[1]):
                        for cz in (lo[2], hi[2]):
                            v = [cx, cy, cz, 1]
                            for r in range(3):
                                w = sum(m[r][k] * v[k] for k in range(4))
                                mins[r] = min(mins[r], w)
                                maxs[r] = max(maxs[r], w)
        for c in node.get("children", []):
            visit(c, m)

    scene = g.get("scenes", [{}])[g.get("scene", 0)]
    for ni in scene.get("nodes", range(len(nodes))):
        visit(ni, IDENT)

    images = []
    views = g.get("bufferViews", [])
    for im in g.get("images", []):
        if "bufferView" in im:
            bv = views[im["bufferView"]]
            images.append({"mimeType": im.get("mimeType"), "bytes": bv["byteLength"]})
        else:
            images.append({"mimeType": im.get("mimeType"), "bytes": None, "uri": im.get("uri")})
    exts = set(g.get("extensionsUsed", []))
    max_tex = max([i["bytes"] or 0 for i in images], default=0)
    problems = []
    if size > MAX_GLB:
        problems.append("file > 3 MB")
    for i in images:
        if i["mimeType"] != "image/webp":
            problems.append(f"texture not webp ({i['mimeType']})")
        if (i["bytes"] or 0) > MAX_TEX:
            problems.append("texture > 500 KB")
    if "EXT_meshopt_compression" not in exts:
        problems.append("no EXT_meshopt_compression")
    grounded = -0.01 <= mins[1] <= 0.01
    if not grounded:
        problems.append(f"not grounded min.y={mins[1]:.4f}")
    r = lambda v: round(v, 3)
    return {
        "file": os.path.basename(path),
        "bytes": size,
        "triangles": tris,
        "primitives": prims,
        "materials": len(g.get("materials", [])),
        "images": images,
        "maxTextureBytes": max_tex,
        "extensions": sorted(exts),
        "bbox": {"min": [r(v) for v in mins], "max": [r(v) for v in maxs],
                 "size": [r(maxs[i] - mins[i]) for i in range(3)]},
        "groundedY0": grounded,
        "problems": problems,
    }


def main():
    from build_all import CATALOG
    write = "--no-write" not in sys.argv
    entries = []
    all_ok = True
    listed = set()
    for mid, stem, builder, zone, name, ratio, replaces, notes in CATALOG:
        full = os.path.join(MODELS_DIR, stem + ".glb")
        low = os.path.join(MODELS_DIR, stem + "_low.glb")
        if not (os.path.exists(full) and os.path.exists(low)):
            print("MISSING", stem)
            all_ok = False
            continue
        a = inspect(full); b = inspect(low)
        listed.update([a["file"], b["file"]])
        ok = not a["problems"] and not b["problems"]
        all_ok &= ok
        e = {
            "id": "f010_" + mid,
            "name": name,
            "zone": zone,
            "file": a["file"],
            "lowFile": b["file"],
            "boundingBox": a["bbox"],
            "lowBoundingBox": b["bbox"],
            "triangles": a["triangles"],
            "lowTriangles": b["triangles"],
            "fileSizeBytes": a["bytes"],
            "fileSizeKB": round(a["bytes"] / 1024, 1),
            "lowFileSizeBytes": b["bytes"],
            "lowFileSizeKB": round(b["bytes"] / 1024, 1),
            "compression": "meshopt+webp",
            "textures": len(a["images"]),
            "maxTextureKB": round(max(a["maxTextureBytes"], b["maxTextureBytes"]) / 1024, 1),
            "groundedY0": a["groundedY0"] and b["groundedY0"],
            "minY": a["bbox"]["min"][1],
            "lowMinY": b["bbox"]["min"][1],
            "lowRatio": ratio,
        }
        if replaces:
            e["replaces"] = replaces
        e["notes"] = notes
        if not ok:
            e["problems"] = a["problems"] + ["low: " + p for p in b["problems"]]
        entries.append(e)
        print(f"{'OK ' if ok else 'BAD'} {a['file']:34s} {a['bytes']/1024:8.1f} KB {a['triangles']:7d} tris  "
              f"low {b['bytes']/1024:7.1f} KB {b['triangles']:6d} tris  size {a['bbox']['size']}  minY {a['bbox']['min'][1]} / {b['bbox']['min'][1]}"
              f"  maxTex {max(a['maxTextureBytes'], b['maxTextureBytes'])/1024:.1f} KB  {a['problems'] + b['problems']}")
    others = sorted(f for f in os.listdir(MODELS_DIR) if f.endswith(".glb") and f not in listed)
    manifest = {
        "floor": 10,
        "name": "第 10 層：和風竹林與武士之城",
        "generator": "docs/demos/floor-010/scripts/build_all.py (Blender 4.3.2 + gltf-transform 4.5.1)",
        "units": "metres, glTF Y-up; origin at (0,0,0), base on Y=0",
        "limits": {"maxGlbBytes": MAX_GLB, "maxTextureBytes": MAX_TEX, "compression": "EXT_meshopt_compression + EXT_texture_webp"},
        "allChecksPassed": all_ok,
        "count": len(entries),
        "models": entries,
        "preexistingThirdParty": {
            "note": "既有 vinish.dev CC BY 4.0 模型（未修改，見 vinish-CREDITS.txt）",
            "files": [f for f in others if f.startswith("vinish-")],
        },
    }
    if write:
        with open(os.path.join(MODELS_DIR, "MANIFEST.json"), "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
            f.write("\n")
    print("ALL_OK" if all_ok else "SOME_FAILED", "models:", len(entries))
    return 0 if all_ok else 1


if __name__ == "__main__":
    sys.exit(main())
