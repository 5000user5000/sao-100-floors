"""Check item frontmatter in floors/*/items/*.md against the shared stats schema.

Warnings only: by default this script always exits 0, so it never blocks a floor PR.
It prints what the shared stats RFC (Issue #315) would ask an author to look at, so
floor owners can decide for themselves. Use --strict to exit 1 when there are warnings
(for local use, or once the community agrees to enforce the rules).

Checks (codes are stable, so they can be filtered or silenced later):
  S001  frontmatter does not match systems/stats/stats.schema.json $defs/item_stats
  S002  durability_max is 0 or 1 on a material / consumable / tool: read literally,
        1 means "breaks on the first wear"; leave it out or set indestructible: true
  S003  equipment (category weapon / armor / accessory) without durability_max
        and not indestructible
  S004  old field names (weight, durability, weapon_type) instead of
        weight_kg, durability_max, weapon_class
  S005  enhance_slots > 0 on something that is not equipment
Files without item_id and weight_kg (one file listing many items) are reported as
catalogs and skipped.

Usage (from the repository root):
  python -m pip install -r systems/stats/requirements.txt
  python scripts/validate_item_stats.py            # warnings, exit 0
  python scripts/validate_item_stats.py --strict   # exit 1 if any warning
  python scripts/validate_item_stats.py --json     # machine-readable report
On GitHub Actions the warnings are also printed as ::warning annotations.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT / "systems" / "stats" / "stats.schema.json"

EQUIPMENT = {"weapon", "armor", "accessory"}
OLD_NAMES = {"weight": "weight_kg", "durability": "durability_max", "weapon_type": "weapon_class"}
FRONTMATTER = re.compile(r"^﻿?---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", re.S)


def item_validator(schema: dict) -> Draft202012Validator:
    sub = dict(schema["$defs"]["item_stats"])
    sub["$defs"] = schema["$defs"]
    return Draft202012Validator(sub)


def item_files(root: Path) -> list[Path]:
    return sorted(p for p in root.glob("floors/*/items/*.md") if p.name.lower() != "readme.md")


def check_item(fm: dict, validator: Draft202012Validator) -> list[tuple[str, str]]:
    """Return (code, message) warnings for one item's frontmatter."""
    out: list[tuple[str, str]] = []
    category = str(fm.get("category") or "").strip().lower()
    equipment = category in EQUIPMENT or fm.get("slot") not in (None, "pack")
    dur = fm.get("durability_max")
    renamed = {new for old, new in OLD_NAMES.items() if old in fm and new not in fm}
    for err in sorted(validator.iter_errors(fm), key=lambda e: list(map(str, e.absolute_path))):
        where = "/".join(map(str, err.absolute_path)) or "(root)"
        # one warning per problem: S002 / S004 below already explain these two schema errors
        if where == "durability_max" and dur in (0, 1) and not equipment:
            continue
        if err.validator == "required" and any(f"'{n}'" in err.message for n in renamed):
            continue
        out.append(("S001", f"{where}: {err.message}"))
    if dur in (0, 1) and not equipment:
        out.append(("S002", f"durability_max: {dur} on a {category or 'non-equipment item'}; "
                            "leave it out, or set indestructible: true if it must never break"))
    if equipment and dur is None and not fm.get("indestructible") and "durability" not in fm:
        out.append(("S003", f"{category or fm.get('slot')} without durability_max (or indestructible: true)"))
    for old, new in OLD_NAMES.items():
        if old in fm and new not in fm:
            out.append(("S004", f"'{old}' looks like '{new}' (shared stats field name)"))
    slots = fm.get("enhance_slots")
    if isinstance(slots, int) and slots > 0 and not equipment and category:
        out.append(("S005", f"enhance_slots: {slots} on a {category}"))
    return out


def check_file(path: Path, validator: Draft202012Validator) -> dict:
    text = path.read_text(encoding="utf-8")
    m = FRONTMATTER.match(text)
    if not m:
        return {"status": "no_frontmatter", "warnings": []}
    try:
        fm = yaml.safe_load(m.group(1)) or {}
    except yaml.YAMLError as exc:
        return {"status": "yaml_error", "warnings": [("S001", f"YAML: {str(exc).splitlines()[0]}")]}
    if not isinstance(fm, dict):
        return {"status": "yaml_error", "warnings": [("S001", "frontmatter is not a mapping")]}
    if "item_id" not in fm and "weight_kg" not in fm and "weight" not in fm:
        return {"status": "catalog", "warnings": []}
    return {"status": "item", "warnings": check_item(fm, validator)}


def run(root: Path, schema: dict) -> dict:
    validator = item_validator(schema)
    files = {}
    for path in item_files(root):
        files[path.relative_to(root).as_posix()] = check_file(path, validator)
    return files


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--strict", action="store_true", help="exit 1 if there is any warning")
    ap.add_argument("--json", action="store_true", help="print the report as JSON")
    ap.add_argument("--root", type=Path, default=ROOT, help=argparse.SUPPRESS)
    args = ap.parse_args(argv)

    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    files = run(args.root, schema)
    items = {p: r for p, r in files.items() if r["status"] == "item"}
    warned = {p: r for p, r in files.items() if r["warnings"]}
    total = sum(len(r["warnings"]) for r in files.values())

    if args.json:
        print(json.dumps({p: {"status": r["status"], "warnings": [{"code": c, "message": m} for c, m in r["warnings"]]}
                          for p, r in files.items()}, ensure_ascii=False, indent=1))
    else:
        gha = os.environ.get("GITHUB_ACTIONS") == "true"
        for path, r in warned.items():
            for code, msg in r["warnings"]:
                print(f"[WARN] {path}: {code} {msg}")
                if gha:
                    print(f"::warning file={path},title=item stats {code}::{msg}")
        catalogs = [p for p, r in files.items() if r["status"] == "catalog"]
        for p in catalogs:
            print(f"[INFO] {p}: catalog file (no per-item fields), skipped")
        print(f"item stats: {len(items)} item files, {len(items) - sum(1 for p in items if p in warned)} clean, "
              f"{total} warning(s) in {len(warned)} file(s); {len(catalogs)} catalog file(s) skipped"
              + ("" if args.strict else " (warnings only, not blocking)"))
    return 1 if args.strict and total else 0


if __name__ == "__main__":
    sys.exit(main())
