"""ACL v0.1. AI-assisted model catalog revision, pending human review."""
import argparse
import json
import math
import re
import unicodedata
from decimal import Decimal
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parents[1] / "systems/creatures"
EXAMPLE = HERE / "examples/test_ruin_sentinel.json"
MANIFEST = HERE.parents[1] / "assets/models/manifest.yaml"
SCHEMA = json.loads((HERE / "creature.schema.json").read_text(encoding="utf-8"))
Draft202012Validator.check_schema(SCHEMA)
VALIDATOR = Draft202012Validator(SCHEMA)
MODEL_ID = Draft202012Validator(SCHEMA["$defs"]["id"])


def distinct(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key: {key}")
        result[key] = value
    return result


def finite(token):
    value = float(token)
    if not math.isfinite(value):
        raise ValueError(f"non-finite number: {token}")
    if value == 0:
        if re.search("[1-9]", token.lower().split("e")[0]):
            raise ValueError(f"number underflow: {token}")
        return value
    # Preserve fractions that binary floating point would round to an integer.
    if value.is_integer() and Decimal(token) != value:
        return Decimal(token)
    return value


def read(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=distinct,
                          parse_float=finite, parse_constant=finite)
    except RecursionError as exc:
        raise ValueError("JSON nested too deeply") from exc


def allowed_floors(model):
    spans = model.get("floors_usable")
    field = f"manifest {model['id']}.floors_usable"
    if not isinstance(spans, list) or not spans:
        raise ValueError(f"{field}: expected a nonempty list")
    floors = set()
    for span in spans:
        match = re.fullmatch(r"([0-9]{3})(?:-([0-9]{3}))?", str(span))
        if not isinstance(span, str) or not match:
            raise ValueError(f"{field}: expected a quoted string such as '001' or '001-100', got {span!r}")
        low, high = match.groups()
        if not 1 <= int(low) <= int(high or low) <= 100:
            raise ValueError(f"{field}: invalid range {span}")
        floors.update(range(int(low), int(high or low) + 1))
    return floors


class ManifestLoader(yaml.SafeLoader):
    """Check explicit keys before PyYAML merges mappings or overwrites duplicates."""

    def compose_mapping_node(self, anchor):
        # PyYAML flattens << before constructing nested mappings. Check
        # the original keys here, preserving legitimate inherited defaults.
        node = super().compose_mapping_node(anchor)
        strings, merges = set(), set()
        for key, _ in node.value:
            if isinstance(key, yaml.ScalarNode) and key.tag in ("tag:yaml.org,2002:str", "tag:yaml.org,2002:merge"):
                seen = merges if key.tag == "tag:yaml.org,2002:merge" else strings
                if key.value in seen:
                    raise ValueError(f"line {key.start_mark.line + 1}: duplicate key: {key.value}")
                seen.add(key.value)
        return node


def model_entries(manifest):
    """Adapt each section by its own discriminator. Never infer eligibility from the ID."""
    legacy, shared = "characters_and_monsters", "shared_3d_library_v2"
    if not isinstance(manifest, dict) or not {legacy, shared}.intersection(manifest):
        raise ValueError(f"expected {legacy} or {shared}.models")
    sections = []
    if legacy in manifest:
        sections.append((legacy, manifest[legacy], "role", "minion"))
    if shared in manifest:
        library = manifest[shared]
        if not isinstance(library, dict):
            raise ValueError(f"{shared}: expected a mapping with models")
        sections.append((f"{shared}.models", library.get("models"), "category", "monsters"))

    models = []
    locations = {}
    for source, rows, key, allowed in sections:
        if not isinstance(rows, list):
            raise ValueError(f"{source}: expected a list")
        for i, row in enumerate(rows):
            location = f"{source}[{i}]"
            if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not row["id"].strip():
                raise ValueError(f"{location}.id: expected a nonempty string")
            if not isinstance(row.get(key), str) or not row[key].strip():
                raise ValueError(f"{location}.{key}: expected a nonempty string")
            model_id = row["id"]
            if model_id in locations:
                raise ValueError(f"{location}.id: duplicate {model_id!r}, first at {locations[model_id]}.id")
            locations[model_id] = location
            role = "minion" if row[key] == allowed else None
            if role == "minion":
                if not MODEL_ID.is_valid(model_id):
                    raise ValueError(f"{location}.id: {model_id!r} is not a valid creature model_id")
                allowed_floors(row)
            models.append(dict(row, role=role) if key == "category" else row)
    return models


def reachable(start, graph):
    seen = set()
    pending = [start]
    while pending:
        name = pending.pop()
        if name not in seen:
            seen.add(name)
            pending.extend(graph[name])
    return seen


EXIT = {
    "watch": ("timeout",),
    "chase": ("lose_target",),
    "attack": ("timeout",),
    "return": ("arrive",),
    "flee": ("timeout", "lose_target"),
}


# Reject explicit direction controls, not Arabic or Hebrew text.
BIDI_CONTROLS = frozenset("\u061c\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069")
PLACEHOLDERS = {"@example", "example", "pending", "unknown", "tbd", "todo", "n/a",
                "待確認", "未定", "請填投稿者"}


def require_text(value, field):
    # Hangul fillers count as letters. NFKC also maps U+3164 and U+FFA0 to U+1160.
    if any(unicodedata.category(c) in {"Cc", "Cs"} or c in BIDI_CONTROLS for c in value):
        raise ValueError(f"{field}: control character or unpaired surrogate")
    text = unicodedata.normalize("NFKC", value)
    if field.startswith("credit.") or field == "human_curator":
        if text.strip().casefold() in PLACEHOLDERS:
            raise ValueError(f"{field}: replace placeholder attribution")
    if not any(c.isalnum() and c not in "\u115f\u1160" for c in text):
        raise ValueError(f"{field}: expected visible letters or digits")


def validate(data, models):
    error = next(VALIDATOR.iter_errors(data), None)
    if error:
        if error.json_path == "$.creature_version":
            raise ValueError("creature_version: expected three numbers, e.g. 1.0.0 (max 64 characters)")
        raise ValueError(f"{error.json_path}: {error.message}")

    # API callers can supply NaN even though the JSON reader rejects it.
    for field, value in data["body"].items():
        if isinstance(value, float) and not math.isfinite(value):
            raise ValueError(f"body.{field}: non-finite number")
    for i, row in enumerate(data["drops"]):
        if not math.isfinite(row["chance"]):
            raise ValueError(f"drops[{i}].chance: non-finite number")

    for key in ("name_zh", "name_en", "human_curator", "ai_role", "description"):
        if key in data:
            require_text(data[key], key)
    for key in ("credit", "ecology"):
        for field, value in data.get(key, {}).items():
            for part in value if isinstance(value, list) else [value]:
                require_text(part, f"{key}.{field}")
    items = [row["item_id"] for row in data["drops"]]
    if len(set(items)) != len(items):
        raise ValueError("drops: duplicate item_id")

    states = data["behavior"]["states"]
    start = data["behavior"]["initial"]
    if start not in states:
        raise ValueError(f"behavior.initial: unknown state {start}")
    for name, state in states.items():
        for event, target in state["on"].items():
            if target not in states:
                raise ValueError(f"behavior.states.{name}.on.{event}: unknown state {target}")

    forward = {name: state["on"].values() for name, state in states.items()}
    reverse = {name: [] for name in states}
    for name, targets in forward.items():
        for target in targets:
            reverse[target].append(name)
    for name in states.keys() - reachable(start, forward):
        raise ValueError(f"behavior.states.{name}: unreachable")
    if states[start]["action"] in EXIT:
        raise ValueError("behavior.initial: expected idle, walk, rest or forage")
    for name, state in states.items():
        events = EXIT.get(state["action"])
        if events and not any(state["on"].get(e, name) != name for e in events):
            raise ValueError(f"behavior.states.{name}.on: needs an exit via {' or '.join(events)}")
    for name in states.keys() - reachable(start, reverse):
        raise ValueError(f"behavior.states.{name}: no path back to initial")

    model_id = data["model_id"]
    if model_id is None:
        return
    matches = [m for m in models if m["id"] == model_id]
    if not matches:
        raise ValueError(f"model_id: {model_id} not found in characters_and_monsters or shared_3d_library_v2.models")
    if len(matches) != 1:
        raise ValueError(f"model_id: expected one manifest entry for {model_id}")
    if matches[0].get("role") != "minion":
        field = "category" if matches[0].get("role") is None and "category" in matches[0] else "role"
        raise ValueError(f"model_id: unsupported {field} {matches[0].get(field)!r} for {model_id}")
    floors = allowed_floors(matches[0])
    for i, habitat in enumerate(data["habitats"]):
        if habitat["floor"] not in floors:
            spans = ", ".join(matches[0]["floors_usable"])
            raise ValueError(f"habitats[{i}].floor: {int(habitat['floor']):03} outside "
                             f"{model_id} floors_usable [{spans}], change floor or model_id")


def check_files(paths, models, root=HERE):
    seen = set()
    problems = []
    root = root.resolve()
    for path in paths:
        try:
            if path.is_symlink():
                raise ValueError("symbolic links are not allowed")
            data = read(path)
            validate(data, models)
            key = data["creature_id"], data["creature_version"]
            if key in seen:
                raise ValueError(f"duplicate creature {key}")
            if path.name != key[0] + ".json":
                raise ValueError(f"expected {key[0]}.json")
            resolved = path.resolve()
            if resolved.is_relative_to(root):
                rel = resolved.relative_to(root)
                record = Path("records") / key[1] / path.name
                if rel not in (Path("examples") / path.name, record):
                    raise ValueError(f"expected examples/{path.name} or {record.as_posix()}")
                if rel == record and "credit" not in data:
                    raise ValueError("credit: records require authors, source and license")
            seen.add(key)
        except RecursionError:
            problems.append(f"{path}: JSON nested too deeply")
        except (OSError, ValueError) as exc:
            problems.append(f"{path}: {exc}")
    if problems:
        raise ValueError("\n".join(problems))


def catalog_files(root=HERE):
    paths = []
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError(f"{path}: symbolic links are not allowed")
        if path.suffix.lower() == ".json" and path != root / "creature.schema.json":
            paths.append(path)
    return sorted(paths)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("files", type=Path, nargs="*")
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    args = parser.parse_args()
    if not args.files:
        try:
            args.files = catalog_files()
        except ValueError as exc:
            parser.error(str(exc))
        if EXAMPLE not in args.files:
            parser.error(f"missing example: {EXAMPLE}")
    try:
        manifest = yaml.load(args.manifest.read_text(encoding="utf-8"), Loader=ManifestLoader)
        models = model_entries(manifest)
    except (OSError, ValueError, yaml.YAMLError, RecursionError) as exc:
        parser.error(f"{args.manifest}: {exc}")
    try:
        check_files(args.files, models)
    except ValueError as exc:
        parser.error(str(exc))
    print("OK", *args.files)


if __name__ == "__main__":
    main()
