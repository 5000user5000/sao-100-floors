#!/usr/bin/env python3
"""Extract the 10 base64-embedded GLB models from floor-027/index.html (read-only)
into an inspection directory (default /tmp/f27orig) and report their structure,
raw bounding boxes and the bounding boxes as placed by the scene.

index.html places these templates with
    dummy.rotation.set(Math.PI/2, 0, pl[4]||0)
i.e. a +90 deg rotation about X, which maps file coords (x, y, z) -> (x, -z, y).
The embedded files are therefore authored with -Z as "up"; the placed frame is
standard glTF Y-up. The upgraded PBR models are authored directly in the placed
Y-up frame, grounded at Y=0, keeping the original X/Z pivot and footprint.

Usage: python3 extract_embedded_glb.py [--out /tmp/f27orig] [--report /tmp/f27orig/original_report.json]
"""
import argparse, base64, json, math, os, struct

HERE = os.path.dirname(os.path.abspath(__file__))
INDEX = os.path.normpath(os.path.join(HERE, "..", "index.html"))


def read_glb_json(b):
    assert b[:4] == b"glTF", "not a GLB"
    jl = struct.unpack("<I", b[12:16])[0]
    return json.loads(b[20:20 + jl])


def mat_mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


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


def apply(M, p):
    return [sum(M[r][c] * p[c] for c in range(3)) + M[r][3] for r in range(3)]


def inspect(g):
    pts, tris, verts, mats, parts = [], 0, 0, set(), []
    nodes = g.get("nodes", [])

    def walk(i, P):
        nonlocal tris, verts
        n = nodes[i]
        W = mat_mul(P, local_matrix(n))
        if "mesh" in n:
            for pr in g["meshes"][n["mesh"]]["primitives"]:
                a = g["accessors"][pr["attributes"]["POSITION"]]
                mn, mx = a["min"], a["max"]
                corners = [apply(W, [x, y, z]) for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])]
                pts.extend(corners)
                verts += a["count"]
                t = g["accessors"][pr["indices"]]["count"] // 3 if "indices" in pr else a["count"] // 3
                tris += t
                mat = g["materials"][pr["material"]].get("name") if "material" in pr else None
                if mat:
                    mats.add(mat)
                placed = [[c[0], -c[2], c[1]] for c in corners]
                parts.append({"node": n.get("name"), "material": mat, "triangles": t,
                              "placed_min": r3([min(c[k] for c in placed) for k in range(3)]),
                              "placed_max": r3([max(c[k] for c in placed) for k in range(3)])})
        for ch in n.get("children", []):
            walk(ch, W)

    ident = [[1 if i == j else 0 for j in range(4)] for i in range(4)]
    for r in g["scenes"][g.get("scene", 0)]["nodes"]:
        walk(r, ident)
    raw_min = [min(p[k] for p in pts) for k in range(3)]
    raw_max = [max(p[k] for p in pts) for k in range(3)]
    placed = [[p[0], -p[2], p[1]] for p in pts]
    pl_min = [min(p[k] for p in placed) for k in range(3)]
    pl_max = [max(p[k] for p in placed) for k in range(3)]
    return {
        "raw_bbox": {"min": r3(raw_min), "max": r3(raw_max), "size": r3([b - a for a, b in zip(raw_min, raw_max)])},
        "placed_bbox_rotX90": {"min": r3(pl_min), "max": r3(pl_max), "size": r3([b - a for a, b in zip(pl_min, pl_max)])},
        "placed_pivot_offset_xz": r3([(pl_min[0] + pl_max[0]) / 2, (pl_min[2] + pl_max[2]) / 2]),
        "triangles": tris, "vertices": verts, "materials": sorted(mats),
        "images": len(g.get("images", [])), "extensionsUsed": g.get("extensionsUsed", []),
        "parts": parts,
    }


def r3(v):
    return [round(float(x), 3) for x in v]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="/tmp/f27orig")
    ap.add_argument("--report", default=None)
    ap.add_argument("--index", default=INDEX)
    a = ap.parse_args()
    src = open(a.index, encoding="utf-8").read()
    origin = a.index
    if "const EMB027=" not in src:
        # The working-tree index.html was restructured by another worker and no longer
        # inlines the templates; fall back to the committed version (read-only git show).
        import subprocess
        repo_rel = "docs/demos/floor-027/index.html"
        src = subprocess.run(["git", "-C", HERE, "show", "HEAD:" + repo_rel], capture_output=True, text=True, check=True).stdout
        origin = "HEAD:" + repo_rel
        print("note: working-tree index.html has no EMB027 block; reading", origin)
    i = src.index("const EMB027=")
    j = src.index("};", i)
    emb = json.loads(src[i + len("const EMB027="):j + 1])
    os.makedirs(a.out, exist_ok=True)
    report = {"source": origin, "count": len(emb),
              "placement_note": "scene applies rotation X=+90deg: (x,y,z)->(x,-z,y); placed frame is Y-up",
              "models": []}
    for key, b64 in emb.items():
        b = base64.b64decode(b64)
        rel = key.replace("../models/", "")
        fn = os.path.join(a.out, rel.replace("/", "_"))
        open(fn, "wb").write(b)
        info = inspect(read_glb_json(b))
        info.update({"key": key, "original_relative_path": rel, "bytes": len(b), "extracted_to": fn})
        report["models"].append(info)
        pb = info["placed_bbox_rotX90"]
        print(f"{key:42s} {len(b):7d} B  tris {info['triangles']:5d}  placed min {pb['min']} max {pb['max']}  imgs {info['images']}")
    rp = a.report or os.path.join(a.out, "original_report.json")
    json.dump(report, open(rp, "w"), ensure_ascii=False, indent=1)
    print("report:", rp)


if __name__ == "__main__":
    main()
