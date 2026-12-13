#!/usr/bin/env python3
"""
Lightweight zero-dependency validator for the SAO 100 Floors repository.
Checks:
  1. Floor directory naming (`floors/floor-001` .. `floors/floor-100`)
  2. Presence of README.md with YAML frontmatter and required keys
  3. Basic structure of environment.yaml when present
  4. Consistency of floors/INDEX.md covering all 100 floors
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FLOORS_DIR = ROOT / "floors"
INDEX_FILE = FLOORS_DIR / "INDEX.md"

FLOOR_DIR_PATTERN = re.compile(r"^floor-(\d{3})$")
REQUIRED_FLOOR_KEYS = {"floor", "name_zh", "status", "biome"}
REQUIRED_ENV_SECTIONS = {"physics:", "climate:", "lighting:", "sensory_details:"}


def extract_frontmatter(text: str) -> dict[str, str]:
    match = re.match(r"^---\r?\n(.*?)\r?\n---", text, re.DOTALL)
    if not match:
        return {}
    data: dict[str, str] = {}
    for line in match.group(1).splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or ":" not in stripped:
            continue
        key, value = stripped.split(":", 1)
        data[key.strip()] = value.strip().strip('"').strip("'")
    return data


def validate_index() -> list[str]:
    errors: list[str] = []
    if not INDEX_FILE.exists():
        return ["Missing floors/INDEX.md"]

    content = INDEX_FILE.read_text(encoding="utf-8")
    found_floors = {int(m) for m in re.findall(r"^\|\s*(\d{3})\s*\|", content, re.MULTILINE)}
    expected_floors = set(range(1, 101))
    missing = sorted(expected_floors - found_floors)
    if missing:
        errors.append(f"floors/INDEX.md is missing floor entries: {missing[:10]} (total {len(missing)})")
    return errors


def validate_floor_dirs() -> tuple[list[str], int]:
    errors: list[str] = []
    valid_count = 0

    if not FLOORS_DIR.exists():
        return ["Missing floors/ directory"], 0

    for entry in sorted(FLOORS_DIR.iterdir()):
        if not entry.is_dir():
            continue

        match = FLOOR_DIR_PATTERN.match(entry.name)
        if not match:
            errors.append(
                f"Invalid directory name '{entry.relative_to(ROOT)}': expected 'floor-001' .. 'floor-100'"
            )
            continue

        floor_num = int(match.group(1))
        if not (1 <= floor_num <= 100):
            errors.append(f"Floor number out of range (1-100): {entry.name}")
            continue

        readme = entry / "README.md"
        if not readme.exists():
            errors.append(f"Missing README.md in {entry.relative_to(ROOT)}")
            continue

        frontmatter = extract_frontmatter(readme.read_text(encoding="utf-8"))
        missing_keys = sorted(REQUIRED_FLOOR_KEYS - set(frontmatter.keys()))
        if missing_keys:
            errors.append(
                f"{readme.relative_to(ROOT)} missing required frontmatter keys: {', '.join(missing_keys)}"
            )
        elif frontmatter.get("floor") != str(floor_num):
            errors.append(
                f"{readme.relative_to(ROOT)} frontmatter floor={frontmatter.get('floor')} "
                f"does not match directory {entry.name}"
            )

        env_file = entry / "environment.yaml"
        if env_file.exists():
            env_text = env_file.read_text(encoding="utf-8")
            missing_sections = sorted(
                section for section in REQUIRED_ENV_SECTIONS if section not in env_text
            )
            if missing_sections:
                errors.append(
                    f"{env_file.relative_to(ROOT)} missing sensory sections: {', '.join(missing_sections)}"
                )

        valid_count += 1

    return errors, valid_count


def main() -> int:
    errors: list[str] = []
    errors.extend(validate_index())
    dir_errors, valid_count = validate_floor_dirs()
    errors.extend(dir_errors)

    if errors:
        print("Validation FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"Validation PASSED! Checked floors/INDEX.md (100 floors) and {valid_count} floor package(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
