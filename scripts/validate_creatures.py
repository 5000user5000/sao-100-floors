"""ACL v0.1. AI-assisted draft, human-reviewed."""
import argparse
import json
import math
import re
import unicodedata
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parents[1] / "systems/creatures"
EXAMPLE = HERE / "examples/test_ruin_sentinel.json"
MANIFEST = HERE.parents[1] / "assets/models/manifest.yaml"
SCHEMA = json.loads((HERE / "creature.schema.json").read_text(encoding="utf-8"))
Draft202012Validator.check_schema(SCHEMA)
VALIDATOR = Draft202012Validator(SCHEMA)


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
    return value


def read(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=distinct,
                      parse_float=finite, parse_constant=finite)


def allowed_floors(model):
    spans = model.get("floors_usable")
    field = f"manifest {model['id']}.floors_usable"
    if not isinstance(spans, list) or not spans:
        raise ValueError(f"{field}: expected a nonempty list")
    floors = set()
    for span in spans:
        match = re.fullmatch(r"([0-9]{3})(?:-([0-9]{3}))?", str(span))
        if not isinstance(span, str) or not match:
            raise ValueError(f"{field}: expected 001 or 001-100, got {span!r}")
        low, high = match.groups()
        if not 1 <= int(low) <= int(high or low) <= 100:
            raise ValueError(f"{field}: invalid range {span}")
        floors.update(range(int(low), int(high or low) + 1))
    return floors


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
    "return": ("arrive",),
    "flee": ("timeout", "lose_target"),
}


def validate(data, models):
    error = next(VALIDATOR.iter_errors(data), None)
    if error:
        raise ValueError(f"{error.json_path}: {error.message}")

    for key in ("name_zh", "name_en"):
        if key in data and not any(unicodedata.category(c)[0] in "LN" for c in data[key]):
            raise ValueError(f"{key}: expected visible letters or digits")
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
    if len(matches) != 1:
        raise ValueError(f"model_id: expected one manifest entry for {model_id}")
    if matches[0].get("role") not in {"minion", "creature", "wildlife"}:
        raise ValueError(f"model_id: unsupported role for {model_id}")
    floors = allowed_floors(matches[0])
    for i, habitat in enumerate(data["habitats"]):
        if habitat["floor"] not in floors:
            raise ValueError(f"habitats[{i}].floor: outside {model_id} floors_usable")


def check_files(paths, models):
    seen = set()
    for path in paths:
        try:
            data = read(path)
            validate(data, models)
        except ValueError as exc:
            raise ValueError(f"{path}: {exc}") from exc
        key = data["creature_id"], data["creature_version"]
        if key in seen:
            raise ValueError(f"{path}: duplicate creature {key}")
        if path.name != key[0] + ".json":
            raise ValueError(f"{path}: expected {key[0]}.json")
        seen.add(key)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("files", type=Path, nargs="*", default=[EXAMPLE])
    parser.add_argument("--manifest", type=Path, default=MANIFEST)
    args = parser.parse_args()
    try:
        manifest = yaml.safe_load(args.manifest.read_text(encoding="utf-8"))
        check_files(args.files, manifest["characters_and_monsters"])
    except (OSError, ValueError, yaml.YAMLError, KeyError, TypeError, AttributeError) as exc:
        parser.error(str(exc))
    print("OK", *args.files)


if __name__ == "__main__":
    main()
