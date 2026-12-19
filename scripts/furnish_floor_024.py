"""Place lamps, barrels, planters, moorings and boats in the main city.

Writes the "furniture" list of docs/demos/floor-024/world/city.json. The same seed always gives the same city.
Map metres, x east and y north. rot turns a model counter-clockwise from facing south.
"""
import json
import math
from pathlib import Path

import numpy as np

path = Path(__file__).resolve().parents[1] / "docs/demos/floor-024/world/city.json"
city = json.loads(path.read_text(encoding="utf8"))
rng = np.random.default_rng(2409)
RADIUS = {"lamp": .2, "barrels": .7, "crates": .8, "planter": .55, "tub": .5, "bench": .6, "bollard": .2, "cart": 1.1, "nets": .9, "rowboat": 0}
out = []


def turn(b, x, y):
    c, s = math.cos(math.radians(b["rot"])), math.sin(math.radians(b["rot"]))
    return b["center"][0] + x * c - y * s, b["center"][1] + x * s + y * c


def gap(p, b):
    """Distance from a point to a building's footprint."""
    t = city["types"][b["type"]]
    dx, dy = p[0] - b["center"][0], p[1] - b["center"][1]
    c, s = math.cos(math.radians(b["rot"])), math.sin(math.radians(b["rot"]))
    return math.hypot(max(0, abs(dx * c + dy * s) - t["width"] / 2), max(0, abs(dy * c - dx * s) - t["depth"] / 2))


def inside(p, ring):
    hit = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            hit = not hit
    return hit


def segment(p, a, b):
    d = np.subtract(b, a)
    t = np.clip(np.dot(np.subtract(p, a), d) / np.dot(d, d), 0, 1)
    return math.hypot(*(np.subtract(p, a) - d * t))


def shore(p):
    return min(segment(p, a, b) for i in city["islands"] for a, b in zip(i["polygon"], i["polygon"][1:] + i["polygon"][:1]))


def on_land(p):
    return any(inside(p, i["polygon"]) for i in city["islands"] if i["level"] > .5)


doors = [turn(b, city["types"][b["type"]]["door"]["x"], -city["types"][b["type"]]["depth"] / 2) for b in city["buildings"]
         if "door" in city["types"][b["type"]]]
spans = [(b["path"], b["width"] / 2) for b in [*city["bridges"], *({"path": [s["bottom"], s["top"]], "width": s["width"]} for s in city["stairs"])]]


def fits(p, kind, wall=0.0, street=0.0, door=1.2):
    """Clear of walls, doors, bridge ends, other props and the middle of every street."""
    r = RADIUS[kind]
    return (all(gap(p, b) >= wall for b in city["buildings"])
            and all(math.dist(p, d) > door + r for d in doors)
            and all(segment(p, *s) > half + r + 1 for s, half in spans)
            and all(math.dist(p, q["center"]) > r + q["radius"] + 1 for q in city["props"])
            and all(math.dist(p, q["center"]) > r + RADIUS[q["kind"]] + (.5 if r else 5) for q in out if r or q["kind"] == "rowboat")
            and all(segment(p, a, b) > s["width"] * street + r for s in city["streets"] for a, b in zip(s["path"], s["path"][1:])))


def put(kind, p, rot, level=.8):
    out.append({"kind": kind, "center": [round(float(v), 2) for v in p], "rot": round(float(rot) % 360, 1), "level": level, "radius": RADIUS[kind]})


# Lamps alternate along both sides of each street, then circle the gate plaza.
for s in city["streets"]:
    for a, b in zip(s["path"], s["path"][1:]):
        length, heading = math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0])
        for k, d in enumerate(np.arange(5, length, 12)):
            for side in ((1, -1) if k % 2 else (-1, 1)):
                for off in (s["width"] / 2 - .3, s["width"] / 2 + .3, s["width"] / 2 - .7):
                    p = (a[0] + d * math.cos(heading) - side * off * math.sin(heading), a[1] + d * math.sin(heading) + side * off * math.cos(heading))
                    if on_land(p) and shore(p) > .5 and fits(p, "lamp", .12, .3, .9) and all(math.dist(p, q["center"]) > 9 for q in out):
                        put("lamp", p, math.degrees(heading) + (0 if side > 0 else 180))
                        break
                else:
                    continue
                break
for k in range(10):
    a = math.radians(18 + 36 * k)
    p = (22 * math.cos(a), 22 * math.sin(a))
    if on_land(p) and fits(p, "lamp", .4, .3) and all(math.dist(p, q["center"]) > 9 for q in out):
        put("lamp", p, math.degrees(a) - 90)

# Goods and greenery stand against house fronts.
mix = {"house-narrow": ("planter", "tub", "barrels", "bench"), "house-wide": ("planter", "crates", "bench", "tub"), "house-watergate": ("barrels", "nets", "crates"),
       "inn": ("tub", "planter", "bench", "barrels"), "warehouse": ("crates", "barrels", "cart", "crates"), "boat-shed": ("nets", "crates", "barrels"),
       "market-hall": ("crates", "barrels", "cart"), "stilt-hut": ("nets", "barrels"), "hall": ("planter", "tub")}
for b in city["buildings"]:
    if b["type"] not in mix:
        continue
    t = city["types"][b["type"]]
    tries = round(t["width"] / 3) * 2
    for _ in range(tries):
        kind = mix[b["type"]][rng.integers(len(mix[b["type"]]))]
        away = {"planter": .34, "bench": .36, "tub": .52, "barrels": .74, "crates": .6, "cart": 1.5, "nets": .7}[kind]
        x = rng.uniform(-t["width"] / 2 + .8, t["width"] / 2 - .8)
        p = turn(b, x, -t["depth"] / 2 - away)
        if on_land(p) and shore(p) > 1.2 and fits(p, kind, away - .06, .24):
            put(kind, p, b["rot"])

# Moorings along the canals, and a boat at some of them.
for isle in city["islands"]:
    if isle["level"] < .5:
        continue
    ring = isle["polygon"]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))
    for a, b in zip(ring, ring[1:] + ring[:1]):
        a, b = (a, b) if area > 0 else (b, a)
        length, heading = math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0])
        normal = (math.sin(heading), -math.cos(heading))
        for d in np.arange(4, length - 2, 8.5):
            at = lambda off, d=d: (a[0] + d * math.cos(heading) + normal[0] * off, a[1] + d * math.sin(heading) + normal[1] * off)
            if not fits(at(-.42), "bollard", .9, .3):
                continue
            put("bollard", at(-.42), 0)
            ends = [(at(1.25)[0] + s * 2.4 * math.cos(heading) + w * normal[0], at(1.25)[1] + s * 2.4 * math.sin(heading) + w * normal[1]) for s in (-1, 1) for w in (-.5, 1.2)]
            if rng.random() < .42 and not any(inside(e, i["polygon"]) for e in ends for i in city["islands"]) and fits(at(1.25), "rowboat") and all(
                    segment(e, *s) > half + 1 for e in ends for s, half in spans):
                put("rowboat", at(1.25), math.degrees(heading) + (180 if rng.random() < .5 else 0) + rng.uniform(-4, 4), .06)

city["furniture"] = out
flat = lambda v: json.dumps(v, ensure_ascii=False)
text = "{\n" + ",\n".join(
    f' "{k}": ' + ("[\n" + ",\n".join("  " + flat(q) for q in v) + "\n ]" if isinstance(v, list) and isinstance(v[0], dict)
                  else "{\n" + ",\n".join(f"  {flat(n)}: {flat(q)}" for n, q in v.items()) + "\n }" if isinstance(v, dict) else flat(v))
    for k, v in city.items()) + "\n}\n"
path.write_text(text, encoding="utf8", newline="\n")
print({k: sum(q["kind"] == k for q in out) for k in RADIUS}, len(text) // 1024, "KB")
