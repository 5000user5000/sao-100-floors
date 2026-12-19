#!/usr/bin/env python3
"""
Gather every floor's dome height for the shared sky's floor stack.

Reads floors/floor-XXX/environment.yaml (sky_dome_ceiling_height_m; the older key
sky_dome_height_m is accepted too) and writes docs/shared/sky/data/dome-heights.json.
Floors without a number are left out; sky-core.js interpolates them from their nearest
neighbours. The Pages deploy (.github/workflows/pages.yml) re-runs it, so a floor PR that adds
or changes a dome height does not have to; running it by hand just updates the local copy:

    python scripts/build_sky_dome_heights.py           # write the JSON
    python scripts/build_sky_dome_heights.py --check   # exit 1 if the JSON is out of date
    python scripts/build_sky_dome_heights.py --warn    # like --check, but only a CI warning (exit 0)
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FLOORS_DIR = ROOT / "floors"
OUT_FILE = ROOT / "docs" / "shared" / "sky" / "data" / "dome-heights.json"
FLOOR_DIR_RE = re.compile(r"^floor-(\d{3})$")
KEY_RE = re.compile(r"^\s*(sky_dome_ceiling_height_m|sky_dome_height_m)\s*:\s*([^#\n]*)", re.M)


def collect() -> dict:
    heights: dict[str, float] = {}
    keys: dict[str, str] = {}
    for d in sorted(FLOORS_DIR.iterdir()):
        m = FLOOR_DIR_RE.match(d.name)
        env = d / "environment.yaml"
        if not m or not env.is_file():
            continue
        found = KEY_RE.findall(env.read_text(encoding="utf-8"))
        if not found:
            continue
        found.sort(key=lambda kv: kv[0] != "sky_dome_ceiling_height_m")  # the standard key wins
        key, raw = found[0]
        raw = raw.strip().strip("\"'")
        try:
            value = float(raw)
        except ValueError:
            continue  # null / text: the floor has not decided
        if value <= 0:
            continue
        floor = str(int(m.group(1)))
        heights[floor] = int(value) if value.is_integer() else value
        if key != "sky_dome_ceiling_height_m":
            keys[floor] = key
    return {
        "source": "floors/floor-XXX/environment.yaml sky_dome_ceiling_height_m, gathered by scripts/build_sky_dome_heights.py",
        "notes": "Dome height of each floor that declares one (m). Floors not listed are interpolated by sky-core.js "
                 "domeHeightM(). Floor height = dome height + slab thickness (setFloorStack; slab undecided, default 25 m).",
        "otherKeys": keys,
        "domeHeightsM": heights,
    }


def main() -> int:
    text = json.dumps(collect(), ensure_ascii=False, indent=2) + "\n"
    if "--check" in sys.argv or "--warn" in sys.argv:
        current = OUT_FILE.read_text(encoding="utf-8") if OUT_FILE.exists() else ""
        if current != text:
            rel = OUT_FILE.relative_to(ROOT).as_posix()
            if "--warn" in sys.argv:
                print(f"::warning file={rel}::{rel} is out of date; the Pages deploy rebuilds it "
                      "(or run python scripts/build_sky_dome_heights.py)")
                return 0
            print(f"{rel} is out of date: run python scripts/build_sky_dome_heights.py")
            return 1
        print("dome heights up to date")
        return 0
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {OUT_FILE.relative_to(ROOT)} ({len(json.loads(text)['domeHeightsM'])} floors)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
