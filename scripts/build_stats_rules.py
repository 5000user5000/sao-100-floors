"""Build docs/shared/stats/stats-rules.json from systems/stats/stats-rules.yaml.

The YAML is the only file people edit. This script:
  1. parses the YAML and validates it against systems/stats/stats.schema.json;
  2. writes the JSON that the browser module and the Node tests read, with a
     `_source` block holding the SHA-256 of the YAML (line endings normalised
     to LF, so a Windows checkout with core.autocrlf gives the same hash).

Usage (from the repository root, Python 3.11):
  python -m pip install -r systems/stats/requirements.txt
  python scripts/build_stats_rules.py           # rebuild the JSON
  python scripts/build_stats_rules.py --check   # exit 1 if the JSON is missing or out of date

The Node tests (docs/shared/stats/tests/) recompute the same hash, so they also
fail when someone edits the YAML and forgets to rebuild.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
YAML_PATH = ROOT / "systems" / "stats" / "stats-rules.yaml"
SCHEMA_PATH = ROOT / "systems" / "stats" / "stats.schema.json"
JSON_PATH = ROOT / "docs" / "shared" / "stats" / "stats-rules.json"


def source_sha256(raw: bytes) -> str:
    """SHA-256 of the YAML with CRLF/CR normalised to LF (must match the Node test)."""
    text = raw.decode("utf-8").replace("\r\n", "\n").replace("\r", "\n")
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def validate(data: object, schema: dict) -> list[str]:
    validator = Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path))
    return [f"{'/'.join(map(str, e.absolute_path)) or '(root)'}: {e.message}" for e in errors]


def check_rules(data: dict) -> list[str]:
    """Checks JSON Schema cannot express (run only after the schema passes)."""
    problems = []
    speed = data.get("base_speed")
    if speed and not speed["walk_m_s"] <= speed["run_m_s"] <= speed["sprint_m_s"]:
        problems.append("base_speed: expected walk_m_s <= run_m_s <= sprint_m_s")
    iframe = data.get("dodge_iframe")
    if iframe and iframe["min_s"] > iframe["base_s"]:
        problems.append("dodge_iframe: expected min_s <= base_s")
    dur = data["durability"]
    by_mode = dur.get("zero_policy_by_mode", {})
    if "default_mode" in dur and dur["default_mode"] not in by_mode:
        problems.append(f"durability.default_mode '{dur['default_mode']}' is not in zero_policy_by_mode")
    enh = data.get("enhance")
    if enh:
        if enh["level_cap"] > enh["level_cap_special"]:
            problems.append("enhance: expected level_cap <= level_cap_special")
        for rarity, (lo, hi) in enh.get("slots_guide", {}).items():
            if lo > hi:
                problems.append(f"enhance.slots_guide.{rarity}: expected min <= max")
    return problems


def render(yaml_path: Path = YAML_PATH, schema_path: Path = SCHEMA_PATH) -> str:
    """Return the JSON text for the given YAML, or raise ValueError listing schema errors."""
    raw = yaml_path.read_bytes()
    data = yaml.safe_load(raw.decode("utf-8"))
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    problems = validate(data, schema) or check_rules(data)
    if problems:
        raise ValueError("\n".join(problems))
    rel = yaml_path.relative_to(ROOT).as_posix() if yaml_path.is_relative_to(ROOT) else yaml_path.name
    out = {
        "_source": {
            "generated_by": "scripts/build_stats_rules.py",
            "from": rel,
            "sha256": source_sha256(raw),
            "note": "Generated file. Edit the YAML, then run: python scripts/build_stats_rules.py",
        },
        **data,
    }
    return json.dumps(out, ensure_ascii=False, indent=2) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="do not write; fail if the JSON is out of date")
    args = parser.parse_args(argv)

    try:
        text = render()
    except ValueError as exc:
        print(f"{YAML_PATH.relative_to(ROOT).as_posix()} does not match the schema:\n{exc}", file=sys.stderr)
        return 1

    if args.check:
        current = JSON_PATH.read_text(encoding="utf-8").replace("\r\n", "\n") if JSON_PATH.exists() else None
        if current != text:
            print(
                f"{JSON_PATH.relative_to(ROOT).as_posix()} is missing or out of date. "
                "Run: python scripts/build_stats_rules.py",
                file=sys.stderr,
            )
            return 1
        print("stats-rules.json is up to date.")
        return 0

    JSON_PATH.write_text(text, encoding="utf-8", newline="\n")
    print(f"Wrote {JSON_PATH.relative_to(ROOT).as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
