#!/usr/bin/env python3
"""
Zero-manual Monument of Builders & Player Card Auto-Sync.
Discovers contributors automatically from floors/floor-*/ frontmatter and
merges them with docs/builders.json, computes Level / Titles / Skill bars,
and regenerates docs/builders.json + MONUMENT_OF_BUILDERS.md table.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FLOORS_DIR = ROOT / "floors"
BUILDERS_FILE = ROOT / "docs" / "builders.json"
MONUMENT_FILE = ROOT / "MONUMENT_OF_BUILDERS.md"

FLOOR_DIR_RE = re.compile(r"^floor-(\d{3})$")
HANDLE_RE = re.compile(r"@([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)")


def extract_frontmatter(text: str) -> dict[str, str]:
    match = re.match(r"^---\r?\n(.*?)\r?\n---", text, re.DOTALL)
    if not match:
        return {}
    data: dict[str, str] = {}
    for line in match.group(1).splitlines():
        s = line.strip()
        if not s or s.startswith("#") or ":" not in s:
            continue
        k, v = s.split(":", 1)
        data[k.strip()] = v.strip().strip('"').strip("'")
    return data


def clean_handle(raw: str) -> str | None:
    if not raw:
        return None
    m = HANDLE_RE.search(raw)
    if m:
        h = m.group(1)
        if h.lower() in ("your-github-handle", "community-starter"):
            return None
        return h
    return None


def main() -> int:
    existing: list[dict] = []
    if BUILDERS_FILE.exists():
        existing = json.loads(BUILDERS_FILE.read_text(encoding="utf-8"))

    by_handle: dict[str, dict] = {b["handle"].lower(): b for b in existing}

    # Scan all floor packages for keepers & curators
    if FLOORS_DIR.exists():
        for entry in sorted(FLOORS_DIR.iterdir()):
            if not entry.is_dir():
                continue
            m = FLOOR_DIR_RE.match(entry.name)
            if not m:
                continue
            floor_num = int(m.group(1))
            readme = entry / "README.md"
            if not readme.exists():
                continue
            fm = extract_frontmatter(readme.read_text(encoding="utf-8"))
            handle = clean_handle(fm.get("floor_keeper", ""))
            if not handle:
                continue

            has_boss = (entry / "boss.md").exists()
            has_env = (entry / "environment.yaml").exists()
            has_audio = (entry / "audio.md").exists()
            status = fm.get("status", "draft").lower()

            key = handle.lower()
            if key not in by_handle:
                titles = ["Beater", f"Floor {floor_num:03d} Keeper"]
                if has_audio:
                    titles.append("Bard of Aincrad")
                by_handle[key] = {
                    "handle": handle,
                    "display_name": handle,
                    "level": 3 + int(has_boss) + int(has_env) + int(has_audio),
                    "exp_percent": 65,
                    "titles": titles,
                    "floors": [floor_num],
                    "la_bonuses": [floor_num] if "complete" in status else [],
                    "stats": {
                        "lore": 78,
                        "boss": 82 if has_boss else 25,
                        "map_env": 88 if has_env else 55,
                        "audio": 76 if has_audio else 20,
                        "code": 35,
                    },
                    "quote": f"第 {floor_num} 層開拓層主 — 共同築起鋼鐵之城。",
                }
            else:
                rec = by_handle[key]
                floors = set(rec.get("floors", []))
                floors.add(floor_num)
                rec["floors"] = sorted(floors)
                if "complete" in status:
                    las = set(rec.get("la_bonuses", []))
                    las.add(floor_num)
                    rec["la_bonuses"] = sorted(las)
                rec["level"] = max(int(rec.get("level", 1)), 2 + len(floors) * 3)

    # Also ensure any newly merged PR author (even non-floor PRs like quests/code/translations) gets a card!
    pr_author = os.environ.get("MERGED_PR_AUTHOR", "").strip().lstrip("@")
    if pr_author and pr_author.lower() not in by_handle and not pr_author.endswith("[bot]"):
        by_handle[pr_author.lower()] = {
            "handle": pr_author,
            "display_name": pr_author,
            "level": 3,
            "exp_percent": 50,
            "titles": ["Beater", "Aincrad Pioneer"],
            "floors": [],
            "la_bonuses": [],
            "stats": {
                "lore": 65,
                "boss": 45,
                "map_env": 55,
                "audio": 40,
                "code": 60,
            },
            "quote": "共同建造真正飛上去的鋼鐵之城。",
        }

    ordered = list(by_handle.values())
    BUILDERS_FILE.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Synced {len(ordered)} builder(s) in {BUILDERS_FILE.relative_to(ROOT)}")

    # Sync Monument of Builders markdown table automatically
    if MONUMENT_FILE.exists():
        text = MONUMENT_FILE.read_text(encoding="utf-8")
        marker = "<!-- CONTRIBUTORS_TABLE_END -->"
        header = "| 玩家 ID | 稱號 / 徽章 | 等級 | 貢獻樓層與模組 | 個人狀態卡 |\n| :--- | :--- | :---: | :--- | :--- |"
        if header in text and marker in text:
            rows = []
            for b in ordered:
                h = b["handle"]
                titles = " · ".join(b.get("titles", ["Pioneer"]))
                lv = int(b.get("level", 1))
                fls = ", ".join(f"Floor {int(x):03d}" for x in b.get("floors", [])) or "Global"
                rows.append(
                    f"| [@{h}](https://github.com/{h}) | {titles} | `Lv. {lv}` | {fls} | [檢視狀態卡](./docs/cards/{h}.svg) |"
                )
            start_idx = text.index(header)
            end_idx = text.index(marker)
            new_table = header + "\n" + "\n".join(rows) + "\n\n"
            updated = text[:start_idx] + new_table + text[end_idx:]
            MONUMENT_FILE.write_text(updated, encoding="utf-8")
            print(f"Updated {MONUMENT_FILE.relative_to(ROOT)} with {len(rows)} builder rows.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
