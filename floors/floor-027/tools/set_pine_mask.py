"""Set the alpha-cutout pine materials (foliage, snow) in a GLB to alphaMode MASK.

Blender 4.3 exports clipped alpha as BLEND; the cutout cards need MASK so they
write depth and never sort against each other. Only the JSON chunk is rewritten.

Usage: python3 set_pine_mask.py file.glb [...]
"""
import json
import struct
import sys

CUTOUT = {"foliage", "snow"}


def set_mask(path, cutoff=0.45):
    data = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF"
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from("<I4s", data, off)
        chunks.append([ctype, data[off + 8:off + 8 + clen]])
        off += 8 + clen
    js = json.loads(chunks[0][1])
    changed = 0
    for m in js.get("materials", []):
        if m.get("name", "") in CUTOUT:
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = cutoff
            m["doubleSided"] = True
            changed += 1
    raw = json.dumps(js, separators=(",", ":")).encode("utf-8")
    raw += b" " * ((4 - len(raw) % 4) % 4)
    chunks[0][1] = raw
    body = bytearray()
    for ctype, payload in chunks:
        body += struct.pack("<I4s", len(payload), ctype)
        body += payload
    out = struct.pack("<4sII", b"glTF", ver, 12 + len(body)) + bytes(body)
    open(path, "wb").write(out)
    return changed


if __name__ == "__main__":
    for p in sys.argv[1:]:
        print(p, "materials set to MASK:", set_mask(p))
