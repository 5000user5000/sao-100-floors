"""Generate the browser snapshot with Python 3.11 and PyYAML."""
import json
import math
import sys
from pathlib import Path

import yaml

root = Path(__file__).resolve().parents[1]
src = root / "floors/floor-024"
target = root / "docs/demos/floor-024/world/data.json"
YARD = {"straw-dummy": 3, "drill-dummy": 1, "arms-rack": 1, "lamp": 2, "travel-stone": 1}


def check_yard(yard):
    """The training yard holds a fixed set of objects, and the dummies stand inside it and clear of each other."""
    kinds = [o["kind"] for o in yard["objects"]]
    if {k: kinds.count(k) for k in kinds} != YARD:
        raise ValueError(f"Training yard needs {YARD}")
    dummies = [o for o in yard["objects"] if o["kind"].endswith("dummy")]
    for o in dummies:
        if abs(o["center"][0] - yard["x"]) > yard["width"] / 2 or abs(o["center"][1] - yard["y"]) > yard["depth"] / 2:
            raise ValueError(f"Outside the yard: {o}")
    if any(math.dist(a["center"], b["center"]) < 3 for i, a in enumerate(dummies) for b in dummies[:i]):
        raise ValueError("Dummies are closer than 3 m")


def snapshot(layout, env):
    zones = layout["zones"]
    ids = {z["id"] for z in zones}
    opened = ["panareze", "dawn-harbor"]
    if len(ids) != len(zones) or not ids.issuperset(opened):
        raise ValueError("Missing or duplicate zone")
    for zone in zones:
        if "training_area" in zone:
            check_yard(zone["training_area"])
    ferry = env["ferry"]
    if (layout["floor"] != 24 or env["floor"] != 24 or
            env["zone_id"] != "floor-024-dawn-harbor" or ferry["from"] != "dawn-harbor"):
        raise ValueError("Harbor identity mismatch")
    for route in [*layout["routes"], ferry]:
        if not ids.issuperset([route["from"], route["to"]]):
            raise ValueError(f"Unknown route endpoint: {route}")
    if not ids.issuperset(ferry["walking_route"]) or ferry["interval_game_minutes"] != 30:
        raise ValueError("Unsupported ferry route or schedule")
    climate = env["climate"]
    weights = [item["probability"] for item in climate["weather_cycle"]]
    if min(weights) < 0 or not math.isclose(sum(weights), 1):
        raise ValueError("Invalid weather probabilities")
    return dict(zones=zones, routes=layout["routes"], opened=opened,
                climate=climate, ferry=ferry, zone_id=env["zone_id"])


if __name__ == "__main__":
    data = snapshot(*(yaml.safe_load((src / name).read_text(encoding="utf8"))
                      for name in ["map.yaml", "environment.yaml"]))
    content = json.dumps(data, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    if "--check" in sys.argv:
        if target.read_text(encoding="utf8") != content:
            sys.exit("Regenerate floor-024 world data")
    else:
        target.parent.mkdir(exist_ok=True)
        target.write_text(content, encoding="utf8", newline="\n")
