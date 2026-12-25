"""Set painted foliage materials in a GLB to alphaMode MASK with a crisp cutoff.

Blender 4.3 exports clipped alpha as BLEND; the vegetation spec requires MASK.
Only the JSON chunk is rewritten; binary buffers stay byte-identical.
"""
import json
import struct
import sys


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
        if "spray" in m.get("name", ""):
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = cutoff
            m["doubleSided"] = True
            changed += 1
    raw = json.dumps(js, separators=(",", ":")).encode("utf-8")
    raw += b" " * ((4 - len(raw) % 4) % 4)
    chunks[0][1] = raw
    out = bytearray()
    body = bytearray()
    for ctype, payload in chunks:
        body += struct.pack("<I4s", len(payload), ctype)
        body += payload
    out += struct.pack("<4sII", b"glTF", ver, 12 + len(body))
    out += body
    open(path, "wb").write(out)
    return changed


if __name__ == "__main__":
    for p in sys.argv[1:]:
        print(p, "materials set to MASK:", set_mask(p))
