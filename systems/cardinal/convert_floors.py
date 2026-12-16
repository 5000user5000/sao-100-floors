#!/usr/bin/env python3
"""Floor-001 demonstration converter: one sao-100-floors floor -> one zone of a The Seed world pack.

    python systems/cardinal/convert_floors.py --out DIR [--only floor-001 ...] [--floors floors] [--seed-sdk PATH]

This converter knows exactly one floor shape: the one floors/floor-001 has (README.md, environment.yaml, boss.md,
audio.md, images/). A floor whose files have that shape is converted; any other floor is refused with the list of what
differs, and nothing of it is written. It does not try to understand other floors. Each floor converts itself: its
author aligns the floor to this shape, or copies this file and changes it (see CONVERSION.md next to it).

Where to change what, when you copy it:
    REFERENCE_README / REFERENCE_ENV ... the shape a floor must have (check_floor compares against them)
    make_world_pack() .................. <out>/world-pack.yaml
    make_zone_readme() ................. <out>/zones/<floor>/README.md
    make_environment() ................. <out>/zones/<floor>/environment.yaml
    PASSTHROUGH ........................ files copied unchanged (the Seed runtime does not read them)

The judge is the Seed SDK's strict audit (`seed audit --strict`), run on the written pack. The SDK is found through
--seed-sdk PATH, else the SEED_SDK environment variable, else a copy under systems/cardinal/<any>/ that holds
sdk/python/theseed-pack/src. Exit: 0 every floor converted and the audit passed; 1 a floor was refused or the audit
failed; 2 usage error (bad arguments, unsafe --out, no SDK).

Needs Python 3.11+ and PyYAML. Reads floors/ and world-pack.yaml; never writes outside --out.
"""

from __future__ import annotations

import argparse
import math
import os
import re
import shutil
import sys
from dataclasses import dataclass, field
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
MARKER = ".cardinal-converter"
MARKER_TEXT = "created by systems/cardinal/convert_floors.py; --force may delete everything in this directory\n"
SEED_NAME = re.compile(r"[A-Za-z][A-Za-z0-9_\-]{0,63}\Z")
FLOOR_DIR = re.compile(r"floor-(\d{3})\Z")
MAP_HEADING = re.compile(r"空間|地圖|地形|拓撲|地標|Map|Layout|Spatial")   # what the Seed runtime reads places from
PLACE_BULLET = re.compile(r"\s*[-*] \*\*[^*]+\*\*")


# --------------------------------------------------------------------------------------------------------------------
# The reference shape: what floors/floor-001 has. A floor converts only when it has exactly these keys and types.
# --------------------------------------------------------------------------------------------------------------------

def is_text(v) -> bool:
    return isinstance(v, str) and v.strip() != ""


def is_number(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def is_bool(v) -> bool:
    return isinstance(v, bool)


def is_level_range(v) -> bool:           # "1-10"
    m = re.fullmatch(r"(\d+)-(\d+)", v) if isinstance(v, str) else None
    return bool(m) and int(m.group(1)) <= int(m.group(2))


def is_seed_name(v) -> bool:
    return isinstance(v, str) and bool(SEED_NAME.match(v))


def is_number_pair(v) -> bool:           # [low, high]
    return isinstance(v, list) and len(v) == 2 and all(is_number(x) for x in v) and v[0] <= v[1]


@dataclass(frozen=True)
class ListOf:
    """A non-empty list whose items all have the shape `item`."""
    item: object


TYPE_NAMES = {is_text: "text", is_number: "a number", is_int: "an integer", is_bool: "true or false",
              is_level_range: 'a level range like "1-10"', is_seed_name: "a name ([A-Za-z][A-Za-z0-9_-]*, at most 64)",
              is_number_pair: "a pair of numbers [low, high]"}

REFERENCE_README = {             # floors/floor-001/README.md frontmatter
    "floor": is_int, "name_zh": is_text, "name_en": is_text, "status": is_text, "floor_keeper": is_text,
    "canon_anchor": is_bool, "diameter_km": is_number, "recommended_level": is_level_range, "biome": is_text,
    "ai_assisted": is_bool, "ai_role": is_text,
}

REFERENCE_ENV = {                # floors/floor-001/environment.yaml
    "floor": is_int, "zone_id": is_seed_name, "zone_name": is_text, "human_curator": is_text, "ai_assisted": is_bool,
    "physics": {"gravity_m_s2": is_number, "atmospheric_pressure_kpa": is_number, "air_density_kg_m3": is_number},
    "climate": {
        "base_temp_c": {"day": is_number, "night": is_number},
        "humidity_percent": is_number,
        "wind": {"dominant_direction": is_text, "speed_m_s_range": is_number_pair, "gust_character": is_text},
        "weather_cycle": ListOf({"state": is_text, "probability": is_number}),
    },
    "lighting": {"sky_dome_ceiling_height_m": is_number, "sunlight_kelvin_noon": is_number, "sunset_kelvin": is_number,
                 "night_ambient_source": is_text, "steel_castle_visibility": is_text},
    "sensory_details": {
        "olfactory_scents": ListOf({"source": is_text, "intensity": is_number, "note": is_text}),
        "tactile_surfaces": ListOf({"material": is_text, "friction": is_number, "temperature_feel": is_text,
                                    "footstep_feedback": is_text}),
        "soundscape_layers": {"ambient_bed": is_text, "midground_events": ListOf(is_text), "spatial_acoustics": is_text},
    },
}

REQUIRED_FILES = ("README.md", "environment.yaml")
PASSTHROUGH = ("boss.md", "audio.md")          # copied unchanged; the Seed runtime does not read them
IGNORED_DIRS = ("images",)                     # art for humans; not copied

# world-pack.yaml keys the Seed manifest accepts; everything else must be listed in DROPPED_MANIFEST_KEYS.
SEED_MANIFEST = {
    "schema": None, "world_id": None, "display_name": None, "version": None, "license_content": None,
    "license_code": None, "non_commercial": None,
    "topology": {"type": None, "total_zones": None, "scale_unit": None},
    "ruleset": {"combat_model": None, "magic_system": None, "permadeath_mode": None, "currency_name": None,
                "skill_proficiency_cap": None},
    "nexus_compatibility": {"accepts_inbound_avatars": None, "exports_outbound_avatars": None,
                            "conversion_profile": None, "strip_world_exclusive_items": None,
                            "preserve_skill_proficiency_ratio": None},
}
DROPPED_MANIFEST_KEYS = {"engine_repo"}       # no Seed field; stays in the sao manifest

# The Seed's default day (kernel/runtime README, "Cycles"): ids, names, minutes. Only the temperatures come from the floor.
SEED_DEFAULT_DAY = (("morning", "上午", 360), ("afternoon", "下午", 300), ("evening", "傍晚", 180), ("night", "夜晚", 600))
STANDARD_GRAVITY = 9.80665


def compare_shape(value, shape, path: str, out: list[str]) -> None:
    """Append one line per difference between `value` and the reference `shape`."""
    if isinstance(shape, dict):
        if not isinstance(value, dict):
            out.append(f"{path or 'the file'}: must be a mapping")
            return
        for key, sub in shape.items():
            where = f"{path}.{key}" if path else key
            if key not in value:
                out.append(f"{where}: missing")
            else:
                compare_shape(value[key], sub, where, out)
        for key in value:
            if key not in shape:
                where = f"{path}.{key}" if path else str(key)
                out.append(f"{where}: not in the reference format (this converter does not read it)")
    elif isinstance(shape, ListOf):
        if not isinstance(value, list) or not value:
            out.append(f"{path}: must be a non-empty list")
            return
        for i, item in enumerate(value):
            compare_shape(item, shape.item, f"{path}[{i}]", out)
    elif not shape(value):
        out.append(f"{path}: must be {TYPE_NAMES[shape]}")


# --------------------------------------------------------------------------------------------------------------------
# Reading a floor
# --------------------------------------------------------------------------------------------------------------------

@dataclass
class Floor:
    name: str                                  # the directory name, e.g. "floor-001"
    path: Path
    meta: dict = field(default_factory=dict)   # README.md frontmatter
    body: str = ""                             # README.md after the frontmatter
    env: dict = field(default_factory=dict)    # environment.yaml
    passthrough: dict[str, bytes] = field(default_factory=dict)
    differences: list[str] = field(default_factory=list)


def split_frontmatter(text: str) -> tuple[str | None, str]:
    lines = text.splitlines(keepends=True)
    if not lines or lines[0].rstrip("\r\n") != "---":
        return None, text
    for i in range(1, len(lines)):
        if lines[i].rstrip("\r\n") == "---":
            return "".join(lines[1:i]), "".join(lines[i + 1:])
    return None, text


def read_text(path: Path) -> str:
    if path.is_symlink() or not path.is_file():
        raise ValueError("must be a regular file, not a link")
    return path.read_bytes().decode("utf-8-sig")


class StrictLoader(yaml.SafeLoader):
    """safe_load that refuses a key written twice (plain safe_load keeps the last one without a word)."""

    def construct_mapping(self, node, deep=False):
        seen = set()
        for key_node, _ in node.value:
            key = self.construct_object(key_node, deep=deep)
            if key in seen:
                raise yaml.constructor.ConstructorError(None, None, f"duplicate key {key!r}", key_node.start_mark)
            seen.add(key)
        return super().construct_mapping(node, deep=deep)


def load_yaml(text: str):
    return yaml.load(text, Loader=StrictLoader)


def check_weather(env: dict, out: list[str]) -> None:
    """The Seed draws each 30-minute weather uniformly from its list, so probabilities become repeat counts: they must
    be hundredths that add up to 1."""
    climate = env.get("climate") if isinstance(env, dict) else None
    cycle = climate.get("weather_cycle") if isinstance(climate, dict) else None
    if not isinstance(cycle, list) or not all(isinstance(w, dict) and is_number(w.get("probability")) for w in cycle):
        return                                    # compare_shape already said what is wrong
    cents = [round(w["probability"] * 100) for w in cycle]
    if any(abs(w["probability"] * 100 - c) > 1e-6 or c <= 0 for w, c in zip(cycle, cents)) or sum(cents) != 100:
        out.append("climate.weather_cycle[].probability: must be hundredths above 0 that add up to 1")
    states = [w.get("state") for w in cycle]
    if len(set(states)) != len(states):
        out.append("climate.weather_cycle[].state: each state once")


def check_readme_body(body: str, out: list[str]) -> None:
    lines = body.splitlines()
    if not any(line.startswith(">") for line in lines):
        out.append("README.md: no opening line (a line starting with `>`; the Seed sends it in the first request)")
    in_map, places = False, 0
    for line in lines:
        if line.startswith("## "):
            in_map = bool(MAP_HEADING.search(line))
        elif in_map and PLACE_BULLET.match(line):
            places += 1
    if not places:
        out.append("README.md: no places (a `## ` heading with 空間／地圖／Map／Layout and `- **地點**` bullets under it)")


def read_floor(path: Path) -> Floor:
    """Read one floor and compare it with the reference shape; `differences` is empty when it can be converted."""
    floor = Floor(name=path.name, path=path)
    diff = floor.differences
    m = FLOOR_DIR.match(path.name)
    if not m:
        diff.append(f"{path.name}: the directory name must be floor-NNN")
    if path.is_symlink() or not path.is_dir():
        diff.append(f"{path.name}: must be a directory, not a link")
        return floor
    known = set(REQUIRED_FILES) | set(PASSTHROUGH) | set(IGNORED_DIRS)
    for entry in sorted(path.iterdir(), key=lambda p: p.name):
        if entry.is_symlink():
            diff.append(f"{entry.name}: a link (this converter reads no links)")
        elif entry.name not in known:
            kind = "directory" if entry.is_dir() else "file"
            diff.append(f"{entry.name}: a {kind} the reference floor does not have (this converter does not read it)")
        elif entry.name in IGNORED_DIRS and not entry.is_dir():
            diff.append(f"{entry.name}: must be a directory")
        elif entry.name not in IGNORED_DIRS and not entry.is_file():
            diff.append(f"{entry.name}: must be a regular file")
    for name in REQUIRED_FILES:
        if not (path / name).exists():
            diff.append(f"{name}: missing")

    readme = path / "README.md"
    if readme.is_file() and not readme.is_symlink():
        try:
            front, floor.body = split_frontmatter(read_text(readme))
            if front is None:
                diff.append("README.md: no frontmatter (--- lines)")
            else:
                floor.meta = load_yaml(front) or {}
                sub: list[str] = []
                compare_shape(floor.meta, REFERENCE_README, "", sub)
                diff.extend(f"README.md frontmatter: {d}" for d in sub)
            check_readme_body(floor.body, diff)
        except (ValueError, UnicodeDecodeError, yaml.YAMLError) as e:
            diff.append(f"README.md: does not parse ({type(e).__name__})")

    env = path / "environment.yaml"
    if env.is_file() and not env.is_symlink():
        try:
            floor.env = load_yaml(read_text(env)) or {}
            sub = []
            compare_shape(floor.env, REFERENCE_ENV, "", sub)
            check_weather(floor.env, sub)
            diff.extend(f"environment.yaml: {d}" for d in sub)
        except (ValueError, UnicodeDecodeError, yaml.YAMLError) as e:
            diff.append(f"environment.yaml: does not parse ({type(e).__name__})")

    if m and not diff:
        number = int(m.group(1))
        if floor.meta.get("floor") != number or floor.env.get("floor") != number:
            diff.append(f"floor: README.md and environment.yaml must both say floor: {number}")
    for name in PASSTHROUGH:
        p = path / name
        if p.is_file() and not p.is_symlink():
            floor.passthrough[name] = p.read_bytes()
    return floor


# --------------------------------------------------------------------------------------------------------------------
# The Seed files: one function per file produced.
# --------------------------------------------------------------------------------------------------------------------

def generated_note(source: str) -> str:
    return f"由 systems/cardinal/convert_floors.py 從 {source} 產生；要修改請改原檔，不要改這裡。"


def copy_known(value: dict, spec: dict, path: str, dropped: list[str]) -> dict:
    out = {}
    for key, sub in value.items():
        where = f"{path}.{key}" if path else key
        if key not in spec:
            dropped.append(where)
        elif isinstance(sub, dict) and isinstance(spec[key], dict):
            out[key] = copy_known(sub, spec[key], where, dropped)
        else:
            out[key] = sub
    return out


def make_world_pack(manifest: dict) -> tuple[dict, list[str]]:
    """<out>/world-pack.yaml: the sao world-pack.yaml, minus keys the Seed manifest does not have. Returns the
    manifest and the keys that are neither Seed keys nor listed in DROPPED_MANIFEST_KEYS (an error)."""
    dropped: list[str] = []
    pack = copy_known(manifest, SEED_MANIFEST, "", dropped)
    return pack, [k for k in dropped if k not in DROPPED_MANIFEST_KEYS]


def make_zone_readme(floor: Floor) -> str:
    """<out>/zones/<floor>/README.md: Seed zone frontmatter + the sao README body unchanged."""
    low, high = (int(x) for x in floor.meta["recommended_level"].split("-"))
    meta = {
        "zone_id": floor.env["zone_id"],                  # must equal environment.yaml's (Seed cross-file rule)
        "name": floor.meta["name_zh"],
        "en_name": floor.meta["name_en"],
        "recommended_level": [low, high],
        "status": floor.meta["status"],
        "maintainers": [floor.meta["floor_keeper"]],
    }
    return ("---\n" + dump_yaml(meta) + "---\n\n<!-- " + generated_note(f"floors/{floor.name}/README.md") + " -->\n"
            + floor.body)


def make_environment(floor: Floor) -> dict:
    """<out>/zones/<floor>/environment.yaml: the Seed sensory bus."""
    env = floor.env
    climate, physics = env["climate"], env["physics"]
    senses = env["sensory_details"]
    sound = senses["soundscape_layers"]
    day, night = climate["base_temp_c"]["day"], climate["base_temp_c"]["night"]
    low, high = climate["wind"]["speed_m_s_range"]
    cents = [round(w["probability"] * 100) for w in climate["weather_cycle"]]
    step = math.gcd(*cents)
    weather = [w["state"] for w, c in zip(climate["weather_cycle"], cents) for _ in range(c // step)]
    return {
        "schema": "the-seed/sensory-bus/v1",
        "zone_id": env["zone_id"],
        "zone_name": env["zone_name"],
        "diameter_km": floor.meta["diameter_km"],
        "gravity_g": round(physics["gravity_m_s2"] / STANDARD_GRAVITY, 3),
        "atmosphere": {
            "temperature_c": day,                       # required by the Seed; the cycle below sets the actual curve
            "humidity_pct": climate["humidity_percent"],
            "barometric_hpa": round(physics["atmospheric_pressure_kpa"] * 10, 1),
            "wind_speed_ms": round((low + high) / 2, 2),
            "wind_direction": climate["wind"]["dominant_direction"],
            "weather_cycle": weather,
        },
        "hearing": {
            "acoustic_profile": sound["spatial_acoustics"],
            "layers": [sound["ambient_bed"], *sound["midground_events"]],
        },
        "touch": {
            "ground_materials": [f"{s['material']}（摩擦係數 {s['friction']}）：{s['temperature_feel']}；{s['footstep_feedback']}"
                                 for s in senses["tactile_surfaces"]],
            "air_feel": climate["wind"]["gust_character"],
        },
        "smell": {
            "primary_notes": [f"{s['source']}：{s['note']}" for s in senses["olfactory_scents"]],
        },
        "cycles": [{
            "id": "day",
            "phases": [{"id": pid, "name": name, "duration_min": minutes,
                        "temp_c_range": {"morning": [night, day], "afternoon": [day, day],
                                         "evening": [day, night], "night": [night, night]}[pid]}
                       for pid, name, minutes in SEED_DEFAULT_DAY],
        }],
    }


# --------------------------------------------------------------------------------------------------------------------
# Writing, safely
# --------------------------------------------------------------------------------------------------------------------

class NoAliasDumper(yaml.SafeDumper):
    def ignore_aliases(self, data):           # the Seed refuses YAML anchors and aliases
        return True


def dump_yaml(data) -> str:
    return yaml.dump(data, Dumper=NoAliasDumper, allow_unicode=True, sort_keys=False, default_flow_style=False,
                     width=100000)


class UnsafeOutput(Exception):
    pass


def prepare_out(out: Path, floors_dir: Path, force: bool) -> None:
    """Refuse an --out that is a link, holds a link, lies inside floors/, or is not empty and was not made by us."""
    if out.is_symlink():
        raise UnsafeOutput(f"{out} is a symbolic link")
    resolved, floors_resolved = out.resolve(), floors_dir.resolve()
    if resolved == floors_resolved or floors_resolved in resolved.parents or resolved in floors_resolved.parents:
        raise UnsafeOutput(f"{out} overlaps the floors directory {floors_dir}")
    if not out.exists():
        return
    if not out.is_dir():
        raise UnsafeOutput(f"{out} exists and is not a directory")
    for dirpath, dirnames, filenames in os.walk(out, followlinks=False):
        for name in dirnames + filenames:
            if os.path.islink(os.path.join(dirpath, name)):
                raise UnsafeOutput(f"{os.path.join(dirpath, name)} is a symbolic link; refusing to touch {out}")
    entries = list(out.iterdir())
    if not entries:
        return
    marker = out / MARKER
    if not force:
        raise UnsafeOutput(f"{out} is not empty (use --force to replace an earlier output of this converter)")
    if not (marker.is_file() and not marker.is_symlink()):
        raise UnsafeOutput(f"{out} is not empty and was not created by this converter (no {MARKER}); not touching it")
    for entry in entries:
        if entry.is_dir() and not entry.is_symlink():
            shutil.rmtree(entry)
        else:
            entry.unlink()


def write_file(out: Path, rel: str, data: bytes) -> None:
    """Create one new file below `out`, following no link on the way."""
    target = out.joinpath(*rel.split("/"))
    for parent in reversed(target.relative_to(out).parents):
        d = out / parent
        if d.is_symlink():
            raise UnsafeOutput(f"{d} is a symbolic link")
        d.mkdir(exist_ok=True)
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o644)
    with os.fdopen(fd, "wb") as f:
        f.write(data)


def build_files(manifest: dict, floors: list[Floor]) -> dict[str, bytes]:
    """Every output file (relative path -> bytes), for the floors that convert. Same input, same bytes."""
    files: dict[str, bytes] = {MARKER: MARKER_TEXT.encode()}
    pack, _ = make_world_pack(manifest)
    files["world-pack.yaml"] = ("# " + generated_note("world-pack.yaml") + "\n" + dump_yaml(pack)).encode()
    for floor in floors:
        zone = f"zones/{floor.name}"
        files[f"{zone}/README.md"] = make_zone_readme(floor).encode()
        files[f"{zone}/environment.yaml"] = ("# " + generated_note(f"floors/{floor.name}/environment.yaml") + "\n"
                                             + dump_yaml(make_environment(floor))).encode()
        for name, data in floor.passthrough.items():
            files[f"{zone}/{name}"] = data
    return files


# --------------------------------------------------------------------------------------------------------------------
# The judge: the Seed SDK's strict audit
# --------------------------------------------------------------------------------------------------------------------

def sdk_has_pack(path: Path) -> bool:
    return (path / "sdk" / "python" / "theseed-pack" / "src").is_dir()


def find_seed_sdk(cli_path: str | None, environ=os.environ, mirror_parent: Path = HERE) -> Path | None:
    """--seed-sdk, else SEED_SDK, else the first directory below systems/cardinal/ that holds the SDK."""
    for given in (cli_path, environ.get("SEED_SDK")):
        if given:
            return Path(given) if sdk_has_pack(Path(given)) else None
    for child in sorted(mirror_parent.iterdir(), key=lambda p: p.name):
        if child.is_dir() and not child.is_symlink() and sdk_has_pack(child):
            return child
    return None


def seed_audit(out: Path, sdk: Path):
    """Run the SDK's strict audit on the pack in `out`; returns (code, text)."""
    for src in sorted((sdk / "sdk" / "python").glob("*/src")):
        if str(src) not in sys.path:
            sys.path.insert(0, str(src))
    from theseed.fs import PackRoot
    from theseed.pack import audit
    with PackRoot.open(str(out)) as root:
        report = audit(root, strict=True)
    return report.code, report.text


# --------------------------------------------------------------------------------------------------------------------
# Command line
# --------------------------------------------------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Floor-001 demonstration converter: sao floors -> a Seed world pack.")
    ap.add_argument("--floors", default=str(REPO / "floors"), help="the floors directory (default: the repo's)")
    ap.add_argument("--only", nargs="+", default=["floor-001"], metavar="FLOOR",
                    help="floors to convert (default: floor-001)")
    ap.add_argument("--out", required=True, help="output directory (new, empty, or an earlier output with --force)")
    ap.add_argument("--force", action="store_true", help="replace an earlier output of this converter")
    ap.add_argument("--seed-sdk", help="The Seed checkout holding sdk/python (default: $SEED_SDK, then a copy here)")
    ap.add_argument("--no-audit", action="store_true", help="write the pack without running the Seed audit")
    args = ap.parse_args(argv)

    floors_dir, out = Path(args.floors), Path(args.out)
    sdk = None
    if not args.no_audit:
        sdk = find_seed_sdk(args.seed_sdk)
        if sdk is None:
            print("error: The Seed SDK not found: pass --seed-sdk PATH or set SEED_SDK (or use --no-audit)",
                  file=sys.stderr)
            return 2
    for name in args.only:
        if not FLOOR_DIR.match(name):
            print(f"error: {name!r} is not a floor directory name (floor-NNN)", file=sys.stderr)
            return 2
    manifest_path = floors_dir.parent / "world-pack.yaml"
    try:
        manifest = load_yaml(read_text(manifest_path))
    except (OSError, ValueError, UnicodeDecodeError, yaml.YAMLError) as e:
        print(f"error: {manifest_path} cannot be read ({type(e).__name__})", file=sys.stderr)
        return 2
    if not isinstance(manifest, dict):
        print(f"error: {manifest_path} is not a mapping", file=sys.stderr)
        return 2
    _, unknown = make_world_pack(manifest)
    if unknown:
        print(f"world-pack.yaml: keys not in the reference format: {', '.join(unknown)}; nothing written")
        return 1

    print("Floor-001 demonstration converter (each floor converts itself: see systems/cardinal/CONVERSION.md)")
    floors = [read_floor(floors_dir / name) for name in dict.fromkeys(args.only)]
    good = [f for f in floors if not f.differences]
    for f in floors:
        if f.differences:
            print(f"\n✗ {f.name}: not converted — differs from the floor-001 reference format:")
            for d in f.differences:
                print(f"    - {d}")
        else:
            print(f"\n✓ {f.name}: converted -> zones/{f.name}")
    if not good:
        print("\nNo floor converted; nothing written.")
        return 1

    try:
        prepare_out(out, floors_dir, args.force)
        out.mkdir(parents=True, exist_ok=True)
        for rel, data in build_files(manifest, good).items():
            write_file(out, rel, data)
    except (UnsafeOutput, OSError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2

    code = 0 if len(good) == len(floors) else 1
    if sdk is None:
        print("\nSeed audit: not run (--no-audit); `seed audit --strict` is the judge.")
        return code
    audit_code, text = seed_audit(out, sdk)
    print(f"\nSeed audit (strict): {'passed' if audit_code == 0 else 'FAILED'}\n")
    print(text.rstrip())
    return code if audit_code == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
