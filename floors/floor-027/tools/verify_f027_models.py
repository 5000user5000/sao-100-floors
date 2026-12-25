#!/usr/bin/env python3
"""Verify floor-027 GLB deliverables against the red lines.

Checks per file: size <= 3 MB, every embedded image <= 500 KB, world bbox
min.y within +/-0.005 of 0, EXT_meshopt_compression + EXT_texture_webp present,
PBR textures present (baseColor + normal + metallicRoughness), glTF 2.0.

Handles EXT_meshopt_compression / KHR_mesh_quantization by reading accessor
min/max and applying node transforms (including the meshopt decode filter is not
needed: min/max are stored decoded in the accessor).

Usage: python3 verify_f027_models.py <models_dir> [--json out.json]
"""
import json, os, struct, sys, glob

LIMIT_FILE = 3 * 1024 * 1024
LIMIT_TEX = 500 * 1024


def read_glb(path):
    b = open(path, "rb").read()
    if b[:4] != b"glTF":
        raise ValueError("not GLB")
    version = struct.unpack("<I", b[4:8])[0]
    off = 12
    js, bin_ = None, b""
    while off < len(b):
        cl, ct = struct.unpack("<II", b[off:off + 8])
        data = b[off + 8:off + 8 + cl]
        if ct == 0x4E4F534A:
            js = json.loads(data)
        elif ct == 0x004E4942:
            bin_ = data
        off += 8 + cl
    return version, js, bin_, len(b)


def image_size(js, bin_, img):
    if "bufferView" in img:
        bv = js["bufferViews"][img["bufferView"]]
        return bv["byteLength"], bv.get("byteOffset", 0)
    return None, None


def image_dims(data):
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return "png", w, h
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        cc = data[12:16]
        if cc == b"VP8X":
            w = 1 + int.from_bytes(data[24:27], "little")
            h = 1 + int.from_bytes(data[27:30], "little")
        elif cc == b"VP8 ":
            w = int.from_bytes(data[26:28], "little") & 0x3FFF
            h = int.from_bytes(data[28:30], "little") & 0x3FFF
        elif cc == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            w = (bits & 0x3FFF) + 1
            h = ((bits >> 14) & 0x3FFF) + 1
        else:
            w = h = None
        return "webp", w, h
    if data[:2] == b"\xff\xd8":
        return "jpeg", None, None
    return "unknown", None, None


def local_matrix(n):
    if "matrix" in n:
        m = n["matrix"]
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get("translation", [0, 0, 0])
    s = n.get("scale", [1, 1, 1])
    x, y, z, w = n.get("rotation", [0, 0, 0, 1])
    R = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    M = [[R[r][c] * s[c] for c in range(3)] + [t[r]] for r in range(3)]
    M.append([0, 0, 0, 1])
    return M


def mm(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def stats(path):
    version, js, bin_, size = read_glb(path)
    pts = []
    tris = verts = 0
    nodes = js.get("nodes", [])

    def walk(i, P):
        nonlocal tris, verts
        n = nodes[i]
        W = mm(P, local_matrix(n))
        if "mesh" in n:
            for pr in js["meshes"][n["mesh"]]["primitives"]:
                a = js["accessors"][pr["attributes"]["POSITION"]]
                mn, mx = list(a["min"]), list(a["max"])
                if a.get("normalized"):
                    div = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}[a["componentType"]]
                    mn = [max(v / div, -1.0) for v in mn]
                    mx = [max(v / div, -1.0) for v in mx]
                for x in (mn[0], mx[0]):
                    for y in (mn[1], mx[1]):
                        for z in (mn[2], mx[2]):
                            pts.append([sum(W[r][c] * (x, y, z, 1)[c] for c in range(4)) for r in range(3)])
                verts += a["count"]
                mode = pr.get("mode", 4)
                cnt = js["accessors"][pr["indices"]]["count"] if "indices" in pr else a["count"]
                if mode == 4:
                    tris += cnt // 3
                elif mode in (5, 6):
                    tris += max(0, cnt - 2)
        for ch in n.get("children", []):
            walk(ch, W)

    I = [[1 if i == j else 0 for j in range(4)] for i in range(4)]
    for r in js["scenes"][js.get("scene", 0)]["nodes"]:
        walk(r, I)
    bmin = [min(p[k] for p in pts) for k in range(3)]
    bmax = [max(p[k] for p in pts) for k in range(3)]
    images = []
    for im in js.get("images", []):
        ln, bo = image_size(js, bin_, im)
        fmt, w, h = image_dims(bin_[bo:bo + ln]) if ln else ("ext", None, None)
        images.append({"name": im.get("name"), "bytes": ln, "format": fmt, "width": w, "height": h, "mimeType": im.get("mimeType")})
    mats = js.get("materials", [])
    pbr = {"baseColor": 0, "normal": 0, "metallicRoughness": 0, "emissive": 0, "occlusion": 0}
    for m in mats:
        p = m.get("pbrMetallicRoughness", {})
        pbr["baseColor"] += "baseColorTexture" in p
        pbr["metallicRoughness"] += "metallicRoughnessTexture" in p
        pbr["normal"] += "normalTexture" in m
        pbr["emissive"] += "emissiveTexture" in m
        pbr["occlusion"] += "occlusionTexture" in m
    ext_used = js.get("extensionsUsed", [])
    r = lambda v: [round(float(x), 4) for x in v]
    res = {
        "file": os.path.basename(path), "bytes": size, "kb": round(size / 1024, 1),
        "gltf_version": version, "triangles": tris, "vertices": verts,
        "bbox": {"min": r(bmin), "max": r(bmax), "size": r([b - a for a, b in zip(bmin, bmax)])},
        "materials": len(mats), "textures": len(js.get("textures", [])), "images": images,
        "max_image_bytes": max([i["bytes"] or 0 for i in images] or [0]),
        "max_image_dimension": max([max(i["width"] or 0, i["height"] or 0) for i in images] or [0]),
        "image_formats": sorted(set(i["format"] for i in images)),
        "pbr_texture_slots": pbr, "extensionsUsed": ext_used, "extensionsRequired": js.get("extensionsRequired", []),
    }
    checks = {
        "file_le_3mb": size <= LIMIT_FILE,
        "textures_le_500kb": all((i["bytes"] or 0) <= LIMIT_TEX for i in images),
        "grounded_y0": abs(bmin[1]) <= 0.005,
        "meshopt": "EXT_meshopt_compression" in ext_used,
        "webp": "EXT_texture_webp" in ext_used and all(i["format"] == "webp" for i in images),
        "pbr_present": len(images) > 0 and pbr["baseColor"] > 0 and pbr["normal"] > 0 and pbr["metallicRoughness"] > 0,
        "gltf2": version == 2,
    }
    res["checks"] = checks
    res["pass"] = all(checks.values())
    return res


def main():
    d = sys.argv[1]
    out = sys.argv[sys.argv.index("--json") + 1] if "--json" in sys.argv else None
    results = [stats(p) for p in sorted(glob.glob(os.path.join(d, "**", "*.glb"), recursive=True))]
    allok = True
    for s in results:
        flag = "PASS" if s["pass"] else "FAIL " + ",".join(k for k, v in s["checks"].items() if not v)
        allok &= s["pass"]
        print(f"{s['file']:28s} {s['bytes']:8d} B {s['kb']:7.1f} KB tris {s['triangles']:6d} verts {s['vertices']:6d} "
              f"minY {s['bbox']['min'][1]:+.4f} size {s['bbox']['size']} imgs {len(s['images'])} maximg {s['max_image_bytes']/1024:.1f}KB "
              f"{s['max_image_dimension']}px {s['image_formats']} {flag}")
    print("ALL PASS" if allok else "SOME FAILED")
    if out:
        json.dump(results, open(out, "w"), indent=1)
    sys.exit(0 if allok else 1)


if __name__ == "__main__":
    main()
