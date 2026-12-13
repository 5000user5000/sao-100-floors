#!/usr/bin/env python3
"""
Parses floors/INDEX.md and docs/builders.json into docs/floors-data.json
so the GitHub Pages interactive 100-floor Aincrad tower stays automatically
in sync with every merged Pull Request.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX_FILE = ROOT / "floors" / "INDEX.md"
OUT_FILE = ROOT / "docs" / "floors-data.json"

ROW_RE = re.compile(
    r"^\|\s*(\d{3})\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*([\d.]+)\s*km\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|$"
)


def classify_status(raw: str) -> str:
    if "🟢" in raw or "Complete" in raw or "已完工" in raw:
        return "complete"
    if "🔵" in raw or "Review" in raw or "審核" in raw or "审核" in raw:
        return "review"
    if "🟡" in raw or "Draft" in raw or "建設" in raw or "示範" in raw:
        return "draft"
    return "open"


def parse_index() -> list[dict]:
    floors: list[dict] = []
    for line in INDEX_FILE.read_text(encoding="utf-8").splitlines():
        m = ROW_RE.match(line.strip())
        if not m:
            continue
        num = int(m.group(1))
        name = m.group(2).strip()
        kind_raw = m.group(3).strip()
        diameter = float(m.group(4))
        status_raw = m.group(5).strip()
        keeper = m.group(6).strip()
        dir_raw = m.group(7).strip()

        dir_match = re.search(r"\(\./(floor-\d{3})/\)", dir_raw)
        folder = dir_match.group(1) if dir_match else None

        floors.append(
            {
                "floor": num,
                "name": name,
                "canon_anchor": ("⭐" in kind_raw or "原著" in kind_raw),
                "diameter_km": diameter,
                "status": classify_status(status_raw),
                "status_label": status_raw,
                "keeper": "" if keeper in ("—", "-") else keeper,
                "folder": folder,
            }
        )
    floors.sort(key=lambda x: x["floor"])
    return floors


def main() -> int:
    floors = parse_index()
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(floors, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {len(floors)} floors to {OUT_FILE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
