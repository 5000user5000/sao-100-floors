"""Check the floor integration guide without importing any game code."""
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GUIDE = Path("systems/integration/README.md")


def catalog(root):
    text = (root / GUIDE).read_text(encoding="utf-8")
    rows, sources = {}, set()
    sections = re.findall(r"^### (S[0-9]{2,})[^\n]*\n(.*?)(?=^##|\Z)", text, re.M | re.S)
    details = [key for key, body in sections if body.strip()]
    for line in text.splitlines():
        if not line.startswith(("|S", "|X")):
            continue
        fields = [v.strip() for v in line.strip("|").split("|")]
        key = fields[0].split()[0]
        if not re.fullmatch("[SX][0-9]{2,}", key) or key in rows or not all(fields):
            raise ValueError(f"Invalid or duplicate ID/empty field: {line}")
        if key.startswith("X"):
            _, trigger = fields[0].split(maxsplit=1)
            _, check = fields
            rows[key] = dict(trigger=trigger, check=check)
            continue
        _, trigger, kind, paths = fields
        if set(kind.split("+")) - {"現行", "可用", "原型", "草案", "淘汰"}:
            raise ValueError(f"{key}: unknown status {kind}")
        for path in paths.split():
            if Path(path).is_absolute() or ".." in Path(path).parts or not (root / path).is_file():
                raise ValueError(f"{key}: missing or invalid source {path}")
            sources.add(path)
        rows[key] = dict(trigger=trigger, kind=kind, sources=paths.split())
    expected = {k for k in rows if k.startswith("S")}
    if not expected or not rows.keys() - expected or sorted(expected) != sorted(details):
        raise ValueError(f"Check S/X tables and unique S headings: {sorted(expected)} vs {details}")
    for key, body in sections:
        if not body.strip():
            raise ValueError(f"{key}: missing integration instructions")
        rows[key]["check"] = body.strip()
    shared = root / "docs/shared"
    missing = {p.relative_to(root).as_posix() for p in shared.rglob("*")
               if p.is_file() and p.suffix in {".js", ".mjs", ".ts", ".css"}} - sources
    if missing:
        raise ValueError(f"Register in {GUIDE}: {sorted(missing)}")
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    try:
        entries = catalog(ROOT)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(entries, ensure_ascii=False, indent=2) if args.json
          else f"Validated {len(entries)} integration entries in {GUIDE}")
