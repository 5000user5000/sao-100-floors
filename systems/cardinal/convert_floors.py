#!/usr/bin/env python3
"""SAO floor converter: sao-100-floors floors -> zones of a The Seed world pack.

    python systems/cardinal/convert_floors.py --out DIR [--only floor-001 ...] [--floors floors] [--seed-sdk PATH]

The converter reads the seed-era floor shape (README.md, environment.yaml, optional boss.md/audio.md) and the
per-floor NPC and quest folders (npcs/*.md, quests/*.md). Fields and files that floor-001 did not have are kept
alongside the converted zone and listed: unknown files are copied unchanged, unknown fields go into
zones/<zone>/cardinal-extras.yaml, and the CLI lists both. Only content the Seed actually requires is refused;
when that content is missing the converter lists what is missing and writes nothing for that floor.

Where to change what:
    REFERENCE_README / REFERENCE_ENV ... the floor-001 shape (used only to tell extra fields from mapped ones)
    make_world_pack() .................. <out>/world-pack.yaml
    make_zone_readme() ................. <out>/zones/<floor>/README.md
    make_environment() ................. <out>/zones/<floor>/environment.yaml
    convert_npc() / convert_quest() .... <out>/zones/<floor>/npcs/*.md, quests/*.md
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
YAML_BLOCK = re.compile(r"^```yaml\n(.*?)\n```[ \t]*$", re.S | re.M)
FLAG_SET = re.compile(r"(?<![A-Za-z0-9_.])world_flag\.([A-Za-z][A-Za-z0-9_\-]{0,63})\s*=\s*true\b")
SEED_QUEST_TYPES = ("main_story", "side_story", "dynamic_ecology", "hidden_chain")


# --------------------------------------------------------------------------------------------------------------------
# The reference shape: what floors/floor-001 has. Extra fields are preserved and listed, not refused.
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
IGNORED_DIRS = ("images",)                     # art for humans; not copied (listed in the README? no: reference art)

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
SEED_PHASES = {pid for pid, _, _ in SEED_DEFAULT_DAY}
STANDARD_GRAVITY = 9.80665


def compare_shape(value, shape, path: str, out: list[str]) -> None:
    """Append one line per difference between `value` and the reference `shape` (kept for compatibility)."""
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


def collect_extras(value, shape, path: str, out: dict) -> None:
    """Collect every key in `value` that the floor-001 reference shape does not have, by dotted path."""
    if isinstance(shape, dict) and isinstance(value, dict):
        for key, sub in value.items():
            where = f"{path}.{key}" if path else str(key)
            if key not in shape:
                out[where] = sub
            else:
                collect_extras(sub, shape[key], where, out)
    elif isinstance(shape, ListOf) and isinstance(value, list):
        for i, item in enumerate(value):
            collect_extras(item, shape.item, f"{path}[{i}]", out)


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
    # -- A2 additions ---------------------------------------------------------------------------------------------
    extras: list[str] = field(default_factory=list)              # human-readable preserved-extras lines
    extra_fields: dict[str, dict] = field(default_factory=dict)  # source relative path -> extra field values
    preserved: dict[str, bytes] = field(default_factory=dict)    # source extra files copied unchanged
    generated_npcs: dict[str, bytes] = field(default_factory=dict)
    generated_quests: dict[str, bytes] = field(default_factory=dict)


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
        return                                    # validation already said what is wrong
    cents = [round(w["probability"] * 100) for w in cycle]
    if any(abs(w["probability"] * 100 - c) > 1e-6 or c <= 0 for w, c in zip(cycle, cents)) or sum(cents) != 100:
        out.append("environment.yaml: climate.weather_cycle[].probability: must be hundredths above 0 that add up to 1")
    states = [w.get("state") for w in cycle]
    if len(set(states)) != len(states):
        out.append("environment.yaml: climate.weather_cycle[].state: each state once")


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


def _mapping(value, path: str, out: list[str]) -> dict:
    if value is None:
        return {}
    if not isinstance(value, dict):
        out.append(f"environment.yaml: {path}: must be a mapping")
        return {}
    return value


def _text_field(mapping: dict, key: str, path: str, out: list[str], required: bool = False,
                why: str = "") -> None:
    if key not in mapping:
        if required:
            out.append(f"environment.yaml: {path}.{key}: missing" + (f" ({why})" if why else ""))
        return
    if not is_text(mapping[key]):
        out.append(f"environment.yaml: {path}.{key}: must be text")


def _num_field(mapping: dict, key: str, path: str, out: list[str], required: bool = False,
               why: str = "") -> None:
    if key not in mapping:
        if required:
            out.append(f"environment.yaml: {path}.{key}: missing" + (f" ({why})" if why else ""))
        return
    if not is_number(mapping[key]):
        out.append(f"environment.yaml: {path}.{key}: must be a number")


def validate_readme_meta(meta: dict, out: list[str]) -> None:
    """Check only fields the converter maps to the Seed README; unknown fields are preserved as extras."""
    checks = {"floor": is_int, "name_zh": is_text, "name_en": is_text, "status": is_text,
              "floor_keeper": is_text, "canon_anchor": is_bool, "diameter_km": is_number,
              "recommended_level": is_level_range, "biome": is_text, "ai_assisted": is_bool, "ai_role": is_text}
    for key, check in checks.items():
        if key not in meta:
            continue
        if not check(meta[key]):
            if key == "recommended_level":
                out.append('README.md frontmatter: recommended_level: must be a level range like "1-10"')
            else:
                out.append(f"README.md frontmatter: {key}: must be {TYPE_NAMES[check]}")


def validate_environment(env: dict, out: list[str]) -> None:
    """Check the fields the converter needs for the Seed sensory bus; extra fields become extras, not errors."""
    def e(message: str) -> None:
        out.append(f"environment.yaml: {message}")

    if "floor" in env and not is_int(env["floor"]):
        e("floor: must be an integer")
    if "zone_id" in env and not is_seed_name(env["zone_id"]):
        e("zone_id: must be a name ([A-Za-z][A-Za-z0-9_-]*, at most 64)")
    if "zone_name" in env and not is_text(env["zone_name"]):
        e("zone_name: must be text")

    physics = _mapping(env.get("physics"), "physics", out)
    _num_field(physics, "gravity_m_s2", "physics", out)
    _num_field(physics, "atmospheric_pressure_kpa", "physics", out)

    climate = _mapping(env.get("climate"), "climate", out)
    base = _mapping(climate.get("base_temp_c"), "climate.base_temp_c", out)
    if "day" not in base:
        e("climate.base_temp_c.day: missing (Seed requires atmosphere.temperature_c)")
    elif not is_number(base["day"]):
        e("climate.base_temp_c.day: must be a number")
    _num_field(base, "night", "climate.base_temp_c", out)
    _num_field(climate, "humidity_percent", "climate", out)

    wind = _mapping(climate.get("wind"), "climate.wind", out)
    _text_field(wind, "dominant_direction", "climate.wind", out)
    if "speed_m_s_range" in wind and not is_number_pair(wind["speed_m_s_range"]):
        e("climate.wind.speed_m_s_range: must be a pair of numbers [low, high]")
    _text_field(wind, "gust_character", "climate.wind", out)

    cycle = climate.get("weather_cycle")
    if "weather_cycle" in climate:
        if not isinstance(cycle, list) or not cycle:
            e("climate.weather_cycle: must be a non-empty list")
        else:
            shape_ok = True
            for i, w in enumerate(cycle):
                if not isinstance(w, dict):
                    e(f"climate.weather_cycle[{i}]: must be a mapping")
                    shape_ok = False
                    continue
                if not is_text(w.get("state")):
                    e(f"climate.weather_cycle[{i}].state: must be text")
                    shape_ok = False
                if not is_number(w.get("probability")):
                    e(f"climate.weather_cycle[{i}].probability: must be a number")
                    shape_ok = False
            if shape_ok:
                check_weather(env, out)

    senses = _mapping(env.get("sensory_details"), "sensory_details", out)
    sound = _mapping(senses.get("soundscape_layers"), "sensory_details.soundscape_layers", out)
    _text_field(sound, "ambient_bed", "sensory_details.soundscape_layers", out)
    if "midground_events" in sound:
        mid = sound["midground_events"]
        if not isinstance(mid, list):
            e("sensory_details.soundscape_layers.midground_events: must be a list")
        else:
            for i, item in enumerate(mid):
                if not is_text(item):
                    e(f"sensory_details.soundscape_layers.midground_events[{i}]: must be text")
    _text_field(sound, "spatial_acoustics", "sensory_details.soundscape_layers", out)
    layers = []
    if is_text(sound.get("ambient_bed")):
        layers.append(sound["ambient_bed"])
    if isinstance(sound.get("midground_events"), list):
        layers.extend(x for x in sound["midground_events"] if is_text(x))
    if not layers:
        e("sensory_details.soundscape_layers: missing or empty (Seed requires hearing.layers)")

    surfaces = senses.get("tactile_surfaces")
    if not isinstance(surfaces, list) or not surfaces:
        e("sensory_details.tactile_surfaces: missing or empty (Seed requires touch.ground_materials)")
    else:
        for i, s in enumerate(surfaces):
            if not isinstance(s, dict):
                e(f"sensory_details.tactile_surfaces[{i}]: must be a mapping")
                continue
            _text_field(s, "material", f"sensory_details.tactile_surfaces[{i}]", out, required=True)
            _num_field(s, "friction", f"sensory_details.tactile_surfaces[{i}]", out)
            _text_field(s, "temperature_feel", f"sensory_details.tactile_surfaces[{i}]", out)
            _text_field(s, "footstep_feedback", f"sensory_details.tactile_surfaces[{i}]", out)

    scents = senses.get("olfactory_scents")
    if not isinstance(scents, list) or not scents:
        e("sensory_details.olfactory_scents: missing or empty (Seed requires smell.primary_notes)")
    else:
        for i, s in enumerate(scents):
            if not isinstance(s, dict):
                e(f"sensory_details.olfactory_scents[{i}]: must be a mapping")
                continue
            _text_field(s, "source", f"sensory_details.olfactory_scents[{i}]", out, required=True)
            _text_field(s, "note", f"sensory_details.olfactory_scents[{i}]", out, required=True)


def _add_extras(floor: Floor, rel: str, extra: dict) -> None:
    if not extra:
        return
    floor.extra_fields[rel] = extra

    def names(value, prefix=""):
        for key, sub in value.items():
            where = f"{prefix}.{key}" if prefix else str(key)
            if isinstance(sub, dict) and sub and not isinstance(sub, (list, yaml.YAMLObject)):
                yield from names(sub, where)
            else:
                yield where

    floor.extras.append(f"{rel}: extra fields preserved in cardinal-extras.yaml: {', '.join(names(extra))}")


def _preserve_path(entry: Path, rel: str, floor: Floor) -> None:
    """Copy one unknown file or directory tree unchanged, refusing links; list every copied file."""
    if entry.is_symlink():
        floor.differences.append(f"{rel}: a link (this converter reads no links)")
        return
    if entry.is_file():
        floor.preserved[rel] = entry.read_bytes()
        floor.extras.append(f"{rel}: copied unchanged")
        return
    if not entry.is_dir():
        floor.differences.append(f"{rel}: not a regular file or directory")
        return
    for dirpath, dirnames, filenames in os.walk(entry, followlinks=False, topdown=True):
        base = Path(dirpath)
        for name in list(dirnames):
            p = base / name
            if p.is_symlink():
                floor.differences.append(f"{rel}/{path_relative(base, entry)}/{name}: a link (this converter reads no links)")
                dirnames.remove(name)
        for name in sorted(filenames):
            p = base / name
            sub = path_relative(base, entry)
            r = f"{rel}/{sub}/{name}" if sub else f"{rel}/{name}"
            if p.is_symlink():
                floor.differences.append(f"{r}: a link (this converter reads no links)")
            elif p.is_file():
                floor.preserved[r] = p.read_bytes()
                floor.extras.append(f"{r}: copied unchanged")
            elif not p.is_dir():
                floor.differences.append(f"{r}: not a regular file or directory")


def path_relative(base: Path, root: Path) -> str:
    rel = base.relative_to(root)
    return "" if str(rel) == "." else rel.as_posix()


def read_floor(path: Path) -> Floor:
    """Read one floor; `differences` holds only blocking errors. Extra files/fields go to `extras`."""
    floor = Floor(name=path.name, path=path)
    diff = floor.differences
    m = FLOOR_DIR.match(path.name)
    if not m:
        diff.append(f"{path.name}: the directory name must be floor-NNN")
    if path.is_symlink() or not path.is_dir():
        diff.append(f"{path.name}: must be a directory, not a link")
        return floor

    npc_paths: list[Path] = []
    quest_paths: list[Path] = []
    for entry in sorted(path.iterdir(), key=lambda p: p.name):
        rel = entry.name
        if entry.is_symlink():
            diff.append(f"{rel}: a link (this converter reads no links)")
            continue
        if rel in IGNORED_DIRS:
            if not entry.is_dir():
                diff.append(f"{rel}: must be a directory")
            continue
        if rel in ("npcs", "quests"):
            if not entry.is_dir():
                diff.append(f"{rel}: must be a directory")
                continue
            for child in sorted(entry.iterdir(), key=lambda p: p.name):
                crel = f"{rel}/{child.name}"
                if child.is_symlink():
                    diff.append(f"{crel}: a link (this converter reads no links)")
                elif child.is_file() and child.suffix == ".md":
                    (npc_paths if rel == "npcs" else quest_paths).append(child)
                elif child.is_file():
                    floor.preserved[crel] = child.read_bytes()
                    floor.extras.append(f"{crel}: copied unchanged")
                elif child.is_dir():
                    _preserve_path(child, crel, floor)
                else:
                    diff.append(f"{crel}: not a regular file or directory")
            continue
        if rel in REQUIRED_FILES or rel in PASSTHROUGH:
            if not entry.is_file():
                diff.append(f"{rel}: must be a regular file")
            continue
        _preserve_path(entry, rel, floor)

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
                meta = load_yaml(front)
                if meta is None:
                    meta = {}
                if not isinstance(meta, dict):
                    diff.append("README.md frontmatter: must be a mapping")
                    meta = {}
                floor.meta = meta
                sub: list[str] = []
                validate_readme_meta(meta, sub)
                diff.extend(sub)
                extra = {}
                collect_extras(meta, REFERENCE_README, "", extra)
                _add_extras(floor, "README.md", extra)
            check_readme_body(floor.body, diff)
        except (ValueError, UnicodeDecodeError, yaml.YAMLError) as e:
            diff.append(f"README.md: does not parse ({type(e).__name__})")

    env = path / "environment.yaml"
    if env.is_file() and not env.is_symlink():
        try:
            env_data = load_yaml(read_text(env))
            if env_data is None:
                env_data = {}
            if not isinstance(env_data, dict):
                diff.append("environment.yaml: the file: must be a mapping")
            else:
                floor.env = env_data
                sub = []
                validate_environment(env_data, sub)
                diff.extend(sub)
                extra = {}
                collect_extras(env_data, REFERENCE_ENV, "", extra)
                _add_extras(floor, "environment.yaml", extra)
        except (ValueError, UnicodeDecodeError, yaml.YAMLError) as e:
            diff.append(f"environment.yaml: does not parse ({type(e).__name__})")

    if m:
        number = int(m.group(1))
        wrong = ((floor.meta.get("floor") is not None and floor.meta.get("floor") != number)
                 or (floor.env.get("floor") is not None and floor.env.get("floor") != number))
        if wrong:
            diff.append(f"floor: README.md and environment.yaml must both say floor: {number}")

    for npc in npc_paths:
        errors: list[str] = []
        data = convert_npc(floor, npc, errors)
        if errors:
            diff.extend(errors)
        elif data is not None:
            floor.generated_npcs[f"npcs/{npc.name}"] = data
    for quest in quest_paths:
        errors = []
        data = convert_quest(floor, quest, errors)
        if errors:
            diff.extend(errors)
        elif data is not None:
            floor.generated_quests[f"quests/{quest.name}"] = data

    for name in PASSTHROUGH:
        p = path / name
        if p.is_file() and not p.is_symlink():
            floor.passthrough[name] = p.read_bytes()
    return floor


# --------------------------------------------------------------------------------------------------------------------
# Converting NPC cards and quests
# --------------------------------------------------------------------------------------------------------------------

def _text_list(value) -> list[str]:
    """Normalize a list (or a mapping of lists/strings) of text into a flat list of non-empty strings."""
    if isinstance(value, list):
        return [x for x in value if is_text(x)]
    if isinstance(value, str):
        return [value] if is_text(value) else []
    if isinstance(value, dict):
        out = []
        for k, v in value.items():
            if isinstance(v, list):
                out.extend(x for x in v if is_text(x))
            elif is_text(v):
                out.append(f"{k}: {v}" if isinstance(k, str) else v)
        return out
    return []


def _negative_boundaries(boundaries: list[str]) -> list[str]:
    keys = ("不知道", "不得", "不會", "不能", "無法", "未", "不使", "不主", "不賒", "不承", "不洩")
    return [x for x in boundaries if x.startswith("不") or any(k in x for k in keys)]


def convert_npc(floor: Floor, path: Path, errors: list[str]) -> bytes | None:
    """Turn a floor npcs/*.md dossier (frontmatter + one ```yaml persona block) into a Seed NPC card."""
    rel = f"npcs/{path.name}"
    try:
        text = read_text(path)
    except (OSError, ValueError, UnicodeDecodeError) as e:
        errors.append(f"{rel}: cannot be read ({type(e).__name__})")
        return None
    front, body = split_frontmatter(text)
    if front is None:
        errors.append(f"{rel}: no frontmatter (--- lines); expected character_id/name_zh and a persona yaml block")
        return None
    try:
        meta = load_yaml(front) or {}
    except yaml.YAMLError as e:
        errors.append(f"{rel}: frontmatter does not parse ({type(e).__name__})")
        return None
    if not isinstance(meta, dict):
        errors.append(f"{rel}: frontmatter must be a mapping")
        return None
    raw_blocks = YAML_BLOCK.findall(body.replace("\r\n", "\n").replace("\r", "\n"))
    if not raw_blocks:
        errors.append(f"{rel}: must contain a ```yaml block with persona (found 0 yaml blocks)")
        return None
    candidates = []
    parse_error = None
    for raw_block in raw_blocks:
        try:
            parsed = load_yaml(raw_block) or {}
        except yaml.YAMLError as e:
            parse_error = type(e).__name__
            continue
        if isinstance(parsed, dict) and isinstance(parsed.get("persona"), dict):
            candidates.append(parsed)
    if not candidates:
        if parse_error:
            errors.append(f"{rel}: yaml block does not parse ({parse_error})")
        else:
            errors.append(f"{rel}: no yaml block holds a persona mapping (found {len(raw_blocks)} yaml blocks)")
        return None
    if len(candidates) > 1:
        errors.append(f"{rel}: more than one yaml block holds a persona mapping ({len(candidates)})")
        return None
    block = candidates[0]
    persona_src = block["persona"]

    npc_id = meta.get("character_id") if meta.get("character_id") is not None else meta.get("npc_id")
    if npc_id is None:
        errors.append(f"{rel}: npc_id/character_id is missing (Seed requires npc_id)")
    elif not is_seed_name(npc_id):
        errors.append(f"{rel}: npc_id/character_id must be a name ([A-Za-z][A-Za-z0-9_-]*, at most 64)")
    name = meta.get("name_zh") if meta.get("name_zh") is not None else meta.get("name")
    if not is_text(name):
        errors.append(f"{rel}: name_zh/name is missing (Seed requires name)")
    role = meta.get("role") if meta.get("role") is not None else block.get("role")

    speech = persona_src.get("speech_style")
    if not is_text(speech):
        errors.append(f"{rel}: persona.speech_style is missing (Seed requires it)")

    ks = persona_src.get("knowledge_scope")
    knows: list[str] = []
    does_not: list[str] = []
    if isinstance(ks, dict):
        knows = _text_list(ks.get("knows"))
        does_not = _text_list(ks.get("does_not_know"))
        for k in ks:
            if k not in ("knows", "does_not_know"):
                # kept as an extra field below
                pass
    elif isinstance(ks, list):
        knows = _text_list(ks)
    elif ks is not None:
        errors.append(f"{rel}: persona.knowledge_scope must be a list or {knows, does_not_know} mapping")
    if not knows:
        errors.append(f"{rel}: persona.knowledge_scope.knows is missing or empty (Seed requires it)")
    boundaries = _text_list(persona_src.get("boundaries"))
    if not does_not:
        for key in ("does_not_know", "knowledge_boundaries", "knowledge_boundary", "unknown_scope"):
            does_not = _text_list(persona_src.get(key))
            if does_not:
                break
    if not does_not:
        does_not = _negative_boundaries(boundaries)
    if not does_not:
        # The floor's stated boundaries are the closest existing content for the Seed knowledge limit; use them
        # verbatim (they are already author-written) rather than inventing new lines.
        does_not = list(boundaries)
    if not does_not:
        errors.append(f"{rel}: persona.knowledge_scope.does_not_know is missing and the floor states no boundaries "
                      "(Seed requires a non-empty list; add content to the source card)")

    routine_src = persona_src.get("daily_routine")
    routine: dict[str, str] = {}
    unmapped_routine: dict = {}
    if not isinstance(routine_src, dict) or not routine_src:
        errors.append(f"{rel}: persona.daily_routine is missing (Seed requires a non-empty mapping of phase -> text)")
    else:
        for phase, doing in routine_src.items():
            if not isinstance(phase, str) or phase not in SEED_PHASES:
                unmapped_routine[str(phase)] = doing
            elif not is_text(doing):
                errors.append(f"{rel}: persona.daily_routine.{phase} must be text")
            else:
                routine[phase] = doing
        if not routine:
            errors.append(f"{rel}: persona.daily_routine has no entry for a phase of this zone "
                          f"({', '.join(sorted(SEED_PHASES))})")

    values = _text_list(persona_src.get("values")) if "values" in persona_src else []

    aliases = _text_list(meta.get("aliases")) if "aliases" in meta else []
    name_en = meta.get("name_en")
    if is_text(name_en) and name_en.strip() != (name.strip() if isinstance(name, str) else "") and name_en not in aliases:
        aliases.append(name_en)

    appears_when = None
    for source in (meta.get("appears_when"), persona_src.get("appears_when"), block.get("appears_when")):
        if isinstance(source, dict) and isinstance(source.get("requires_flags"), list):
            flags = _text_list(source["requires_flags"])
            if flags and all(is_seed_name(f) for f in flags):
                appears_when = {"requires_flags": flags}
                break
    if appears_when is None:
        # An explicit "only when ...（flag_x）" boundary is the floor's stated appearance condition; move it to
        # the field the engine reads (the boundary text stays in boundaries as the author wrote it).
        for boundary in boundaries:
            if "只在" in boundary:
                found = list(dict.fromkeys(re.findall(r"(?<![A-Za-z0-9_-])(flag_[A-Za-z0-9_-]{1,55})(?![A-Za-z0-9_-])",
                                                     boundary)))
                if found:
                    appears_when = {"requires_flags": found}
                    break

    extra: dict = {}
    used_fm = {"character_id", "npc_id", "name_zh", "name", "name_en", "role", "is_ai_npc", "height_m",
               "aliases", "appears_when"}
    fm_extra = {k: v for k, v in meta.items() if k not in used_fm}
    if fm_extra:
        extra["frontmatter"] = fm_extra
    block_extra = {k: v for k, v in block.items() if k != "persona"}
    if block_extra:
        extra["yaml_block"] = block_extra
    used_persona = {"speech_style", "knowledge_scope", "does_not_know", "knowledge_boundaries",
                    "knowledge_boundary", "unknown_scope", "values", "daily_routine", "boundaries",
                    "appears_when"}
    persona_extra = {k: v for k, v in persona_src.items() if k not in used_persona}
    if isinstance(ks, dict):
        ks_extra = {k: v for k, v in ks.items() if k not in ("knows", "does_not_know")}
        if ks_extra:
            persona_extra["knowledge_scope"] = ks_extra
    if unmapped_routine:
        persona_extra["daily_routine_unmapped"] = unmapped_routine
    if persona_extra:
        extra["persona"] = persona_extra
    _add_extras(floor, rel, extra)

    if errors:
        return None
    card: dict = {"npc_id": npc_id, "name": name}
    if is_text(role):
        card["role"] = role
    if isinstance(meta.get("is_ai_npc"), bool):
        card["is_ai_npc"] = meta["is_ai_npc"]
    if is_number(meta.get("height_m")):
        card["height_m"] = meta["height_m"]
    if aliases:
        card["aliases"] = aliases
    if appears_when:
        card["appears_when"] = appears_when
    persona_out: dict = {"speech_style": speech,
                         "knowledge_scope": {"knows": knows, "does_not_know": does_not}}
    if values:
        persona_out["values"] = values
    persona_out["daily_routine"] = routine
    if boundaries:
        persona_out["boundaries"] = boundaries
    card["persona"] = persona_out
    note = generated_note(f"floors/{floor.name}/{rel}")
    return ("<!-- " + note + " -->\n```yaml\n" + dump_yaml(card) + "```\n").encode()


def map_quest_type(value) -> str | None:
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip()
    if raw in SEED_QUEST_TYPES:
        return raw
    if "主線" in raw or raw.startswith("main"):
        return "main_story"
    if "支線" in raw or "公會" in raw or raw.startswith("side"):
        return "side_story"
    if "動態" in raw or "生態" in raw or raw.startswith("dynamic"):
        return "dynamic_ecology"
    if "隱藏" in raw or raw.startswith("hidden"):
        return "hidden_chain"
    return None


def convert_quest(floor: Floor, path: Path, errors: list[str]) -> bytes | None:
    """Turn a floor quests/*.md (frontmatter + body) into a Seed quest file."""
    rel = f"quests/{path.name}"
    try:
        text = read_text(path)
    except (OSError, ValueError, UnicodeDecodeError) as e:
        errors.append(f"{rel}: cannot be read ({type(e).__name__})")
        return None
    front, body = split_frontmatter(text)
    if front is None:
        errors.append(f"{rel}: no frontmatter (Seed quests need frontmatter)")
        return None
    try:
        meta = load_yaml(front) or {}
    except yaml.YAMLError as e:
        errors.append(f"{rel}: frontmatter does not parse ({type(e).__name__})")
        return None
    if not isinstance(meta, dict):
        errors.append(f"{rel}: frontmatter must be a mapping")
        return None

    out_meta: dict = {}
    qid = meta.get("quest_id")
    if is_text(qid):
        out_meta["quest_id"] = qid
    title = next((meta[k] for k in ("title_zh", "title", "name_zh", "name") if is_text(meta.get(k))), None)
    if title:
        out_meta["title"] = title
    type_raw = meta.get("quest_type") if meta.get("quest_type") is not None else meta.get("type")
    mapped_type = map_quest_type(type_raw)
    if mapped_type:
        out_meta["type"] = mapped_type
    env_zone = floor.env.get("zone_id") if isinstance(floor.env, dict) else None
    if is_text(env_zone):
        out_meta["zone_id"] = env_zone
    raw_level = meta.get("recommended_level")
    if is_int(raw_level) and raw_level >= 0:
        out_meta["recommended_level"] = raw_level
    elif isinstance(raw_level, str) and raw_level.strip().isdigit():
        out_meta["recommended_level"] = int(raw_level.strip())
    if isinstance(meta.get("repeatable"), bool):
        out_meta["repeatable"] = meta["repeatable"]
    if "prerequisites" in meta:
        prereq = meta["prerequisites"]
        if isinstance(prereq, list) and all(is_text(x) for x in prereq):
            out_meta["prerequisites"] = prereq
        else:
            errors.append(f"{rel}: prerequisites must be a list of text")
    if "flag_rules" in meta:
        if isinstance(meta["flag_rules"], dict):
            out_meta["flag_rules"] = meta["flag_rules"]
        else:
            errors.append(f"{rel}: flag_rules must be a mapping")

    world_flags_raw = meta.get("world_flags_set")
    flags: list[str] = []
    if isinstance(world_flags_raw, list):
        flags = [x for x in world_flags_raw if is_text(x)]
    elif isinstance(world_flags_raw, dict):
        flags = [x for x in world_flags_raw if isinstance(x, str)]
    elif world_flags_raw is not None:
        errors.append(f"{rel}: world_flags_set must be a list of flag names")
    for flag in flags:
        if not is_seed_name(flag):
            errors.append(f"{rel}: world_flags_set: invalid flag name {flag!r}")
    flags = [f for f in flags if is_seed_name(f)]
    existing_in_body = set(FLAG_SET.findall(body))
    if not flags and not existing_in_body:
        errors.append(f"{rel}: declares no world flags (world_flags_set is missing or empty; "
                      "Seed requires at least one)")

    extra: dict = {}
    used = {"quest_id", "title_zh", "title", "name_zh", "name", "quest_type", "type", "prerequisites",
            "world_flags_set", "recommended_level", "repeatable", "flag_rules"}
    fm_extra = {k: v for k, v in meta.items() if k not in used}
    if mapped_type is None and type_raw is not None:
        fm_extra["quest_type (unmapped)"] = type_raw
    if "recommended_level" in meta and "recommended_level" not in out_meta:
        fm_extra["recommended_level (unmapped)"] = meta["recommended_level"]
    if fm_extra:
        extra["frontmatter"] = fm_extra
    _add_extras(floor, rel, extra)

    if errors:
        return None

    new_flags = [f for f in dict.fromkeys(flags) if f not in existing_in_body]
    body_out = body
    if new_flags:
        sep = "\n\n" if not body_out.endswith("\n\n") else ""
        if body_out and not body_out.endswith("\n"):
            sep = "\n\n"
        body_out += (sep + "## 世界旗標（由 world_flags_set 轉換）\n\n"
                     + "\n".join(f"world_flag.{f} = true" for f in new_flags) + "\n")
    note = generated_note(f"floors/{floor.name}/{rel}")
    out = "---\n" + dump_yaml(out_meta) + "---\n\n<!-- " + note + " -->\n" + body_out
    return out.encode()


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
    meta = {}
    if is_text(floor.env.get("zone_id")):
        meta["zone_id"] = floor.env["zone_id"]
    if is_text(floor.meta.get("name_zh")):
        meta["name"] = floor.meta["name_zh"]
    if is_text(floor.meta.get("name_en")):
        meta["en_name"] = floor.meta["name_en"]
    if is_level_range(floor.meta.get("recommended_level")):
        low, high = (int(x) for x in floor.meta["recommended_level"].split("-"))
        meta["recommended_level"] = [low, high]
    if is_text(floor.meta.get("status")):
        meta["status"] = floor.meta["status"]
    if is_text(floor.meta.get("floor_keeper")):
        meta["maintainers"] = [floor.meta["floor_keeper"]]
    return ("---\n" + dump_yaml(meta) + "---\n\n<!-- " + generated_note(f"floors/{floor.name}/README.md") + " -->\n"
            + floor.body)


def make_environment(floor: Floor) -> dict:
    """<out>/zones/<floor>/environment.yaml: the Seed sensory bus."""
    env = floor.env
    climate, physics = env.get("climate", {}), env.get("physics", {})
    senses = env.get("sensory_details", {})
    sound = senses.get("soundscape_layers", {})
    base = climate.get("base_temp_c", {})
    day, night = base.get("day"), base.get("night")
    wind = climate.get("wind", {})
    out: dict = {"schema": "the-seed/sensory-bus/v1"}
    if is_text(env.get("zone_id")):
        out["zone_id"] = env["zone_id"]
    if is_text(env.get("zone_name")):
        out["zone_name"] = env["zone_name"]
    if is_number(floor.meta.get("diameter_km")):
        out["diameter_km"] = floor.meta["diameter_km"]
    if is_number(physics.get("gravity_m_s2")):
        out["gravity_g"] = round(physics["gravity_m_s2"] / STANDARD_GRAVITY, 3)

    atmosphere: dict = {"temperature_c": day}
    if is_number(climate.get("humidity_percent")):
        atmosphere["humidity_pct"] = climate["humidity_percent"]
    if is_number(physics.get("atmospheric_pressure_kpa")):
        atmosphere["barometric_hpa"] = round(physics["atmospheric_pressure_kpa"] * 10, 1)
    if is_number_pair(wind.get("speed_m_s_range")):
        low, high = wind["speed_m_s_range"]
        atmosphere["wind_speed_ms"] = round((low + high) / 2, 2)
    if is_text(wind.get("dominant_direction")):
        atmosphere["wind_direction"] = wind["dominant_direction"]
    cycle = climate.get("weather_cycle")
    if isinstance(cycle, list) and cycle and all(isinstance(w, dict) and is_number(w.get("probability"))
                                                 for w in cycle):
        cents = [round(w["probability"] * 100) for w in cycle]
        step = math.gcd(*cents)
        atmosphere["weather_cycle"] = [w["state"] for w, c in zip(cycle, cents) for _ in range(c // step)]
    out["atmosphere"] = atmosphere

    layers = []
    if is_text(sound.get("ambient_bed")):
        layers.append(sound["ambient_bed"])
    if isinstance(sound.get("midground_events"), list):
        layers.extend(x for x in sound["midground_events"] if is_text(x))
    hearing: dict = {}
    if is_text(sound.get("spatial_acoustics")):
        hearing["acoustic_profile"] = sound["spatial_acoustics"]
    hearing["layers"] = layers
    out["hearing"] = hearing

    ground = []
    for s in senses.get("tactile_surfaces", []):
        if not isinstance(s, dict) or not is_text(s.get("material")):
            continue
        material = s["material"]
        head = f"{material}（摩擦係數 {s['friction']}）" if is_number(s.get("friction")) else material
        details = [x for x in (s.get("temperature_feel"), s.get("footstep_feedback")) if is_text(x)]
        ground.append(head + ("：" + "；".join(details) if details else ""))
    touch: dict = {"ground_materials": ground}
    if is_text(wind.get("gust_character")):
        touch["air_feel"] = wind["gust_character"]
    out["touch"] = touch

    notes = []
    for s in senses.get("olfactory_scents", []):
        if isinstance(s, dict) and is_text(s.get("source")) and is_text(s.get("note")):
            notes.append(f"{s['source']}：{s['note']}")
    out["smell"] = {"primary_notes": notes}

    if is_number(day) and is_number(night):
        out["cycles"] = [{
            "id": "day",
            "phases": [{"id": pid, "name": name, "duration_min": minutes,
                        "temp_c_range": {"morning": [night, day], "afternoon": [day, day],
                                         "evening": [day, night], "night": [night, night]}[pid]}
                       for pid, name, minutes in SEED_DEFAULT_DAY],
        }]
    return out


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
        for rel, data in floor.generated_npcs.items():
            files[f"{zone}/{rel}"] = data
        for rel, data in floor.generated_quests.items():
            files[f"{zone}/{rel}"] = data
        for rel, data in floor.preserved.items():
            files[f"{zone}/{rel}"] = data
        if floor.extra_fields or floor.preserved:
            extra = {
                "source_floor": floor.name,
                "preserved_files": sorted(floor.preserved),
                "extra_fields": {k: floor.extra_fields[k] for k in sorted(floor.extra_fields)},
            }
            files[f"{zone}/cardinal-extras.yaml"] = (
                "# " + generated_note(f"floors/{floor.name}") + "。未被 Seed 讀取的檔案與欄位，原樣保留。\n"
                + dump_yaml(extra)).encode()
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
    ap = argparse.ArgumentParser(description="SAO floors -> a Seed world pack (NPC cards, quests and extras preserved).")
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

    print("SAO floor converter (The Seed zone format; extras preserved and listed)")
    floors = [read_floor(floors_dir / name) for name in dict.fromkeys(args.only)]
    good = [f for f in floors if not f.differences]
    for f in floors:
        if f.differences:
            print(f"\n✗ {f.name}: not converted — missing or unusable Seed content:")
            for d in f.differences:
                print(f"    - {d}")
            if f.extras:
                print(f"  preserved extras ({len(f.extras)}; not written because the floor was refused):")
                for extra in f.extras:
                    print(f"    - {extra}")
        else:
            print(f"\n✓ {f.name}: converted -> zones/{f.name}")
            if f.extras:
                print(f"  preserved extras ({len(f.extras)}; see zones/{f.name}/cardinal-extras.yaml):")
                for extra in f.extras:
                    print(f"    - {extra}")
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
