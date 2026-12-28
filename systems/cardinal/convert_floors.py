#!/usr/bin/env python3
"""SAO floor converter: sao-100-floors floors -> zones of a The Seed world pack.

    python systems/cardinal/convert_floors.py --out DIR [--only floor-001 ...] [--floors floors] [--seed-sdk PATH]

The converter reads the seed-era floor shape (README.md, environment.yaml, optional boss.md/audio.md) and the
per-floor NPC and quest folders (npcs/*.md, quests/*.md). A floor too large for one zone may split itself: every
directory floors/<floor>/areas/<area>/ has the same shape and becomes a zone of its own, zones/<floor>-<area>.
Extra files are copied unchanged and extra fields are kept in zones/<zone>/cardinal-extras.yaml as a nested tree, unless the source would hit a path the Seed loader
reads (world-pack.yaml, environment.yaml, personas/, zones/). It never guesses missing knowledge limits, appearance
conditions or mutually exclusive branches; missing Seed-required data is listed and the floor is refused.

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

Needs Python 3.11+ and PyYAML. Reads floors/ and world-pack.yaml; writes only to --out and private temporary/backup siblings in the parent of --out.
"""

from __future__ import annotations

import argparse
import copy
import errno
import math
import os
import re
import shutil
import stat
import sys
import tempfile
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

import yaml
from yaml.events import AliasEvent
from yaml.nodes import MappingNode, ScalarNode, SequenceNode

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
HAVE_DIR_FD = (hasattr(os, "O_DIRECTORY") and hasattr(os, "O_NOFOLLOW")
               and hasattr(os, "supports_dir_fd") and hasattr(os, "supports_fd")
               and os.open in os.supports_dir_fd and os.stat in os.supports_dir_fd
               and os.listdir in os.supports_fd)
OPEN_FILE_FLAGS = (os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
                   | getattr(os, "O_NOCTTY", 0))
OPEN_DIR_FLAGS = (os.O_RDONLY | getattr(os, "O_DIRECTORY", 0) | getattr(os, "O_NOFOLLOW", 0)
                  | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOCTTY", 0))
MARKER = ".cardinal-converter"
MARKER_TEXT = "created by systems/cardinal/convert_floors.py; --force may delete everything in this directory\n"
SEED_NAME = re.compile(r"[A-Za-z][A-Za-z0-9_\-]{0,63}\Z")
FLOOR_DIR = re.compile(r"floor-(\d{3})\Z")
MAP_HEADING = re.compile(r"空間|地圖|地形|拓撲|地標|Map|Layout|Spatial")   # what the Seed runtime reads places from
PLACE_BULLET = re.compile(r"\s*[-*] \*\*[^*]+\*\*")
YAML_BLOCK = re.compile(r"^```yaml[ \t]*\n(.*?)\n```[ \t]*$", re.S | re.M)
FLAG_SET = re.compile(r"(?<![A-Za-z0-9_.])world_flag\.([A-Za-z][A-Za-z0-9_\-]{0,63})\s*=\s*true\b")
QUEST_TYPE_MAP = {
    "main_story": "main_story", "side_story": "side_story",
    "dynamic_ecology": "dynamic_ecology", "hidden_chain": "hidden_chain",
    "main": "main_story", "side": "side_story",
    "主線": "main_story", "主線任務": "main_story", "主線戰役": "main_story",
    "支線": "side_story", "支線任務": "side_story", "公會衝突": "side_story",
    "日常任務": "side_story", "隱藏事件": "hidden_chain",
}
SEED_REQUIRED = "[Seed required]"
SOURCE_CONTRACT = "[source contract]"
CONVERTER_LIMIT = "[converter limit]"
# Paths the Seed loader interprets at a zone or pack level. Preserved files must never land here.
RESERVED_FILE_NAMES_ANY_DEPTH = ("world-pack.yaml", "environment.yaml")
RESERVED_ROOT_FILE_NAMES = ("readme.md", "cardinal-extras.yaml")
RESERVED_TOP_DIRS = ("personas", "zones")
RESERVED_CASE_ONLY_DIRS = ("npcs", "quests")


def canonical_path(rel: str) -> str:
    return "/".join(part.casefold() for part in rel.split("/"))


# --------------------------------------------------------------------------------------------------------------------
# The reference shape: what floors/floor-001 has. Extra fields are preserved and listed, not refused.
# --------------------------------------------------------------------------------------------------------------------

def is_text(v) -> bool:
    return isinstance(v, str) and v.strip() != ""


def is_number(v) -> bool:
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return False
    try:
        return math.isfinite(v)
    except OverflowError:                  # an int too large for a float is not a usable number
        return False


def is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def is_bool(v) -> bool:
    return isinstance(v, bool)


def is_level_range(v) -> bool:           # "1-10" (ASCII digits only, bounded length)
    m = re.fullmatch(r"([0-9]{1,9})-([0-9]{1,9})", v) if isinstance(v, str) else None
    return bool(m) and int(m.group(1)) <= int(m.group(2))


def is_quest_level_range(v) -> bool:     # "17-21": both ends as a quest's one level is written, 1 to 999
    return is_level_range(v) and all(re.fullmatch(r"[1-9][0-9]{0,2}", end) for end in v.split("-"))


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

# Seed quest flag_rules subfields: allowed only directly under flag_rules.<flag-name>.
RULE_SUBFIELDS = frozenset({"requires_flags", "excludes_flags", "phases", "npc_present", "trigger"})

# Quest semantic fields: only frontmatter may define them; a body YAML block's top-level key in this set is refused.
QUEST_BODY_RESERVED_KEYS = frozenset({
    "quest_id", "title", "title_zh", "name_zh", "name", "type", "quest_type", "zone_id",
    "recommended_level", "repeatable", "prerequisites", "flag_rules", "world_flags_set",
    "requires_flags", "excludes_flags", "phases", "npc_present", "trigger",
})
# At any depth in a quest body YAML block, only flag-semantic keys are refused; other task fields are top-level only.
BODY_RECURSIVE_RESERVED_KEYS = frozenset({"flag_rules", "world_flags_set"}) | RULE_SUBFIELDS

REQUIRED_FILES = ("README.md", "environment.yaml")
PASSTHROUGH = ("boss.md", "audio.md")          # copied unchanged; the Seed runtime does not read them
IGNORED_DIRS = ("images",)                     # reference art for humans; not copied
AREAS_DIR = "areas"                            # further zones of one floor; read by read_floors(), not copied
AREA_NAME = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*\Z")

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


def extra_tree(value, shape):
    """Return the part of `value` that has no slot in the reference `shape`, keeping the original nested tree.

    A whole extra key is copied (including any nested mapping/list) under its literal key, so a top-level key such
    as "climate.bar" cannot collide with a nested climate.bar. List items keep their positions as {}/extra mappings.
    Returns None when there is nothing extra.
    """
    if isinstance(shape, dict):
        if not isinstance(value, dict):
            return None
        out = {}
        for key, sub in value.items():
            if key not in shape:
                out[key] = sub
            else:
                nested = extra_tree(sub, shape[key])
                if nested is not None:
                    out[key] = nested
        return out or None
    if isinstance(shape, ListOf):
        if not isinstance(value, list):
            return None
        items = []
        any_extra = False
        for item in value:
            nested = extra_tree(item, shape.item)
            items.append({} if nested is None else nested)
            any_extra = any_extra or nested is not None
        return items if any_extra else None
    return None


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
    extras: list[str] = field(default_factory=list)              # human-readable preserved-extras lines
    notes: list[str] = field(default_factory=list)               # for the author to look at; printed, in no file
    extra_fields: dict[str, dict] = field(default_factory=dict)  # source relative path -> extra field values
    preserved: dict[str, bytes] = field(default_factory=dict)    # source extra files copied unchanged
    generated_npcs: dict[str, bytes] = field(default_factory=dict)
    generated_quests: dict[str, bytes] = field(default_factory=dict)
    source_paths: dict[str, str] = field(default_factory=dict)
    quest_declared_flags: dict[str, set[str]] = field(default_factory=dict)  # rel -> author-declared flags
    parent: str | None = None                  # the floor's directory name when this is one of its areas
    env_read: bool = False                     # environment.yaml is there and is a mapping


# Same pattern and newline normalisation as the Seed loader (theseed.pack.loader): CRLF first, then a lone CR.
FRONT_RE = re.compile(r"\A---[ \t]*\n(?:(.*?)\n)??---[ \t]*(?:\n|\Z)", re.S)


def normalize_newlines(text: str) -> str:
    return text.replace("\r\n", "\n").replace("\r", "\n")


def split_frontmatter(text: str) -> tuple[str | None, str]:
    text = normalize_newlines(text)
    m = FRONT_RE.match(text)
    if not m:
        return None, text
    return m.group(1) or "", text[m.end():]


def _read_fd(fd: int) -> bytes:
    chunks = []
    while True:
        chunk = os.read(fd, 65536)
        if not chunk:
            return b"".join(chunks)
        chunks.append(chunk)


def _open_read_beneath(path: Path) -> int:
    """Open a regular candidate by name beneath its opened parent descriptor where the platform supports it."""
    if HAVE_DIR_FD:
        parent_fd = os.open(path.parent, OPEN_DIR_FLAGS)
        try:
            return os.open(path.name, OPEN_FILE_FLAGS, dir_fd=parent_fd)
        finally:
            os.close(parent_fd)
    # Fallback for platforms without descriptor-relative calls. O_NOFOLLOW may also be absent there: check the
    # candidate with lstat before and after opening and refuse any symlink, or any substitution between the checks.
    bad_reparse = _first_reparse_point(path)
    if bad_reparse:
        raise OSError(errno.ELOOP, f"reparse point/junction refused: {bad_reparse}")
    before = os.lstat(path)
    if stat.S_ISLNK(before.st_mode):
        raise OSError(errno.ELOOP, f"symlink refused (no O_NOFOLLOW): {path}")
    fd = os.open(path, OPEN_FILE_FLAGS)
    try:
        opened = os.fstat(fd)
        after = os.lstat(path)
        if stat.S_ISLNK(after.st_mode) or (after.st_dev, after.st_ino) != (opened.st_dev, opened.st_ino) \
                or (before.st_dev, before.st_ino) != (opened.st_dev, opened.st_ino):
            raise OSError(errno.ELOOP, f"symlink refused (source changed while opening): {path}")
    except BaseException:
        os.close(fd)
        raise
    return fd


def read_text(path: Path) -> str:
    fd = _open_read_beneath(path)
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            raise ValueError("must be a regular file")
        return _read_fd(fd).decode("utf-8-sig")
    finally:
        os.close(fd)


def read_bytes_safe(path: Path, rel: str, diff: list[str]) -> bytes | None:
    try:
        fd = _open_read_beneath(path)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return None
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            diff.append(f"{CONVERTER_LIMIT} {rel}: must be a regular file, not a link or special file")
            return None
        return _read_fd(fd)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return None
    finally:
        os.close(fd)


YAML_TAG_PREFIX = "tag:yaml.org,2002:"


class StrictLoader(yaml.SafeLoader):
    """safe_load for JSON-compatible YAML only: standard values/keys, no non-standard tags or malformed integers."""

    def __init__(self, stream):
        super().__init__(stream)
        self.alias_use_marks: dict[int, list] = {}
        self.mapping_key_marks: dict[tuple[int, int], list] = {}

    def compose_node(self, parent, index):
        event = self.peek_event()
        tag = getattr(event, "tag", None)
        if tag is not None:
            raise yaml.composer.ComposerError(
                None, None, f"explicit YAML tag {tag!r} is not accepted; use plain core scalars or quoted strings",
                event.start_mark)
        is_alias = isinstance(event, AliasEvent)
        if is_alias:
            if isinstance(parent, MappingNode):
                role = "key" if index is None else "value"
            elif isinstance(parent, SequenceNode):
                role = "sequence"
            else:
                role = "root"
        node = super().compose_node(parent, index)
        if is_alias:
            self.alias_use_marks.setdefault(id(node), []).append((role, event.start_mark, id(parent)))
        if isinstance(parent, MappingNode) and index is None:
            self.mapping_key_marks.setdefault((id(parent), id(node)), []).append(event.start_mark)
        return node

    def get_single_data(self):
        node = self.get_single_node()
        if node is not None:
            _validate_json_yaml_node(self, node, set())
            return self.construct_document(node)
        return None

    def construct_object(self, node, deep=False):
        try:
            return super().construct_object(node, deep=deep)
        except (yaml.YAMLError, RecursionError, MemoryError):
            raise
        except Exception as e:
            raise yaml.constructor.ConstructorError(None, None, str(e), node.start_mark) from None

    def construct_scalar(self, node):
        if not isinstance(node, ScalarNode):
            raise yaml.constructor.ConstructorError(
                None, None, "explicit scalar tag on a non-scalar node", node.start_mark)
        return super().construct_scalar(node)

    def construct_yaml_bool(self, node):
        value = self.construct_scalar(node)
        if value not in ("true", "false"):
            raise ValueError("boolean must be true or false")
        return value == "true"

    def construct_yaml_null(self, node):
        value = self.construct_scalar(node)
        if value not in ("null", "~", ""):
            raise ValueError("null must be null, ~, or empty")
        return None

    def construct_yaml_int(self, node):
        value = self.construct_scalar(node).strip()
        if not re.fullmatch(r"[-+]?(?:0|[1-9][0-9]*)", value):
            raise ValueError("integer must be decimal without leading zero or other bases")
        return super().construct_yaml_int(node)

    def construct_yaml_float(self, node):
        value = self.construct_scalar(node).strip()
        if not re.fullmatch(r"[-+]?(?:(?:[0-9]+\.[0-9]*|\.[0-9]+)(?:[eE][-+]?[0-9]+)?|"
                            r"[0-9]+[eE][-+]?[0-9]+)", value):
            raise ValueError("float must be decimal or exponent form")
        result = super().construct_yaml_float(node)
        if not math.isfinite(result):
            raise ValueError("float must be finite")
        return result

    def construct_mapping(self, node, deep=False):
        seen = set()
        occurrences: dict[int, int] = {}
        for key_node, _ in node.value:
            key = self.construct_object(key_node, deep=deep)
            occurrence = occurrences.get(id(key_node), 0)
            occurrences[id(key_node)] = occurrence + 1
            if key in seen:
                marks = self.mapping_key_marks.get((id(node), id(key_node)), [])
                mark = marks[occurrence] if occurrence < len(marks) else key_node.start_mark
                raise yaml.constructor.ConstructorError(None, None, f"duplicate key {key!r}", mark)
            seen.add(key)
        return super().construct_mapping(node, deep=deep)


StrictLoader.add_constructor("tag:yaml.org,2002:bool", StrictLoader.construct_yaml_bool)
StrictLoader.add_constructor("tag:yaml.org,2002:null", StrictLoader.construct_yaml_null)
StrictLoader.add_constructor("tag:yaml.org,2002:int", StrictLoader.construct_yaml_int)
StrictLoader.add_constructor("tag:yaml.org,2002:float", StrictLoader.construct_yaml_float)

# Custom YAML 1.2-core-only implicit resolver. Any other unquoted scalar is checked against PyYAML's default
# YAML 1.1 implicit rules before being accepted as a string; explicit tags are refused at compose time.
def _add_yaml_implicit(tag: str, pattern: str, chars, flags=0) -> None:
    regexp = re.compile(pattern, flags)
    for ch in chars:
        StrictLoader.yaml_implicit_resolvers.setdefault(ch, []).append((tag, regexp))


StrictLoader.yaml_implicit_resolvers = {}
_add_yaml_implicit(YAML_TAG_PREFIX + "null", r"^(?:~|null|)$", ["~", "n", ""])
_add_yaml_implicit(YAML_TAG_PREFIX + "bool", r"^(?:true|false)$", ["t", "f"])
_add_yaml_implicit(YAML_TAG_PREFIX + "int", r"^[-+]?(?:0|[1-9][0-9]*)$", "-+0123456789")
_add_yaml_implicit(YAML_TAG_PREFIX + "float",
                   r"^(?:[-+]?(?:[0-9]+\.[0-9]*(?:[eE][-+]?[0-9]+)?|[0-9]+[eE][-+]?[0-9]+)"
                   r"|\.[0-9]+(?:[eE][-+]?[0-9]+)?)$",
                   "-+.0123456789")
_DEFAULT_YAML_RESOLVERS = yaml.resolver.Resolver.yaml_implicit_resolvers


def _default_yaml_resolver_tag(value: str) -> str | None:
    """The tag PyYAML's stock (YAML 1.1) resolver would assign to a plain scalar, or None for a plain string."""
    candidates = _DEFAULT_YAML_RESOLVERS.get(value[0] if value else "", []) + _DEFAULT_YAML_RESOLVERS.get(None, [])
    for tag, regexp in candidates:
        if regexp.match(value):
            return tag
    return None


_NUMERIC_LOOKING_CHARS = frozenset("0123456789_.eE+-:xXoObB,−＋－")
_NUMERIC_SIGNS = "+-−＋－"


def _is_nd(ch: str) -> bool:
    return unicodedata.category(ch) == "Nd"


def _looks_numeric_plain(value: str) -> bool:
    """True for a numeric-looking plain scalar that is not a valid core integer or float.

    Covers decimal and base spellings, any Unicode Nd digits, leading signs and comma/Unicode-minus variants;
    level ranges such as 2-6 are the established README recommended_level spelling and stay strings.
    """
    if is_level_range(value):
        return False
    if not value or not any(_is_nd(ch) for ch in value):
        return False
    rest = value
    while rest and rest[0] in _NUMERIC_SIGNS:
        rest = rest[1:]
    if rest and _is_nd(rest[0]):
        return True
    if value[0] in ".+-−＋－" and len(rest) > 1 and rest[0] == "." and _is_nd(rest[1]):
        return True
    return all(_is_nd(ch) or ch in _NUMERIC_LOOKING_CHARS for ch in value)


def _validate_json_yaml_node(loader, node, seen: set[int]) -> None:
    """Check every composed node for JSON-compatible values, keys and strings using its source mark."""
    ident = id(node)
    if ident in seen:
        return
    seen.add(ident)
    if isinstance(node, ScalarNode):
        try:
            node.value.encode("utf-8")
        except UnicodeEncodeError:
            raise yaml.constructor.ConstructorError(
                None, None, "string is not valid UTF-8", node.start_mark) from None
        if node.tag == YAML_TAG_PREFIX + "str" and getattr(node, "style", None) is None:
            default_tag = _default_yaml_resolver_tag(node.value)
            preview = repr(node.value)
            if len(preview) > 60:
                preview = preview[:57] + "...'"
            if _looks_numeric_plain(node.value):
                raise yaml.constructor.ConstructorError(
                    None, None, f"quote it to use as a string (若要字串請加引號); unquoted scalar {preview} looks numeric "
                    f"but is not a valid core decimal integer or float", node.start_mark)
            if default_tag is not None and default_tag != YAML_TAG_PREFIX + "str":
                raise yaml.constructor.ConstructorError(
                    None, None, f"quote it to use as a string (若要字串請加引號); unquoted scalar {preview} "
                    f"would be parsed as {default_tag} by YAML 1.1", node.start_mark)
        if node.tag == YAML_TAG_PREFIX + "float":
            try:
                value = loader.construct_yaml_float(node)
            except Exception as e:
                raise yaml.constructor.ConstructorError(None, None, str(e), node.start_mark) from None
            if not math.isfinite(value):
                raise yaml.constructor.ConstructorError(None, None, "float must be finite", node.start_mark)
    elif isinstance(node, SequenceNode):
        for child in node.value:
            _validate_json_yaml_node(loader, child, seen)
    elif isinstance(node, MappingNode):
        for key_node, value_node in node.value:
            if not isinstance(key_node, ScalarNode) or key_node.tag != YAML_TAG_PREFIX + "str":
                raise yaml.constructor.ConstructorError(
                    None, None, "mapping keys must be strings", key_node.start_mark)
            _validate_json_yaml_node(loader, key_node, seen)
            _validate_json_yaml_node(loader, value_node, seen)


def load_yaml(text: str):
    return yaml.load(text, Loader=StrictLoader)


def _yaml_error_line(diag: str, default: int | None = None) -> int | None:
    match = re.search(r" at line ([0-9]+)\b", diag or "")
    return int(match.group(1)) if match else default


def _line_from_mark(text: str, mark, first_line: int = 1) -> int:
    """Convert a PyYAML mark (or character position) to a source line using the original text's `\n` count."""
    index = mark if isinstance(mark, int) else getattr(mark, "index", None)
    if isinstance(index, int) and index >= 0:
        return first_line + text[:min(index, len(text))].count("\n")
    return first_line + (getattr(mark, "line", 0) or 0)


def parse_yaml_diag(text: str, first_line: int = 1):
    """One parsing boundary for untrusted input: parse errors or unsafe alias graphs become (None, reason).

    Parser-provided marks are preserved as an absolute `at line N` (the caller passes the line number of `text`'s
    first line); structural alias/depth problems have no parser mark and use the caller's fallback.
    """
    try:
        data = load_yaml(text)
    except Exception as e:          # PyYAML tags can raise AttributeError/IndexError/ValueError/TypeError too
        name = type(e).__name__
        mark = getattr(e, "problem_mark", None) or getattr(e, "context_mark", None)
        problem = getattr(e, "problem", None)
        detail = ""
        if problem:
            detail = ": " + str(problem).splitlines()[0][:200]
        if mark is not None:
            return None, f"{name} at line {_line_from_mark(text, mark, first_line)}{detail}"
        position = getattr(e, "position", None)
        if isinstance(position, int):
            return None, f"{name} at line {_line_from_mark(text, position, first_line)}{detail}"
        return None, f"{name}{detail}"
    problem = _yaml_structure_problem(data)
    if problem:
        return None, f"structure: {problem}"
    return data, None


# A block opens with ```yaml or ~~~yaml and closes with the same three marks.
NPC_FENCE_OPEN = re.compile(r"^(```|~~~)yaml[ \t]*$")
NPC_FENCE_CLOSE = {mark: re.compile(rf"^{mark}[ \t]*$") for mark in ("```", "~~~")}
ANY_FENCE = re.compile(r"`{3,}|~{3,}")


def split_yaml_blocks(body: str):
    """Read only column-0 ```yaml (or ~~~yaml) blocks; empty blocks are valid and consume only their own closing fence.

    Used for generated cards/tests; NPC conversion additionally rejects comments, misplaced markers and nesting.
    """
    blocks = []
    buf = None
    mark = ""
    for line in normalize_newlines(body).split("\n"):
        if buf is None:
            opened = NPC_FENCE_OPEN.fullmatch(line)
            if opened:
                buf, mark = [], opened.group(1)
            continue
        if NPC_FENCE_CLOSE[mark].fullmatch(line):
            blocks.append("\n".join(buf))
            buf = None
        else:
            buf.append(line)
    return blocks


def _raw_body_yaml_blocks(body: str, rel: str, line_offset: int, errors: list[str], subject: str):
    """Column-0-only yaml fences for `subject`; no comment/fence context is interpreted: suspicious text refuses."""
    if subject == "NPC":
        match = re.search(r"<[^\s]", body)
        if match:
            line = line_offset + body[:match.start()].count("\n") + 1
            kind = "HTML comment" if body.startswith("<!--", match.start()) else "raw HTML tag"
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: NPC body contains a {kind}; refusing the file "
                          "(move settings to a column-0 ```yaml block or ~~~yaml block)")
            return None
    elif "<!--" in body:
        line = line_offset + body[:body.index("<!--")].count("\n") + 1
        errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: {subject} body contains an HTML comment; refusing the file "
                      "(use structured frontmatter or a column-0 ```yaml block or ~~~yaml block)")
        return None
    blocks = []
    buf = None
    mark = ""
    start_line = 0
    for index, line in enumerate(normalize_newlines(body).split("\n"), 1):
        if buf is None:
            opened = NPC_FENCE_OPEN.fullmatch(line)
            if opened:
                buf, mark = [], opened.group(1)
                start_line = index
                continue
            if ANY_FENCE.search(line):
                errors.append(f"{SOURCE_CONTRACT} {rel}:{line_offset + index}: {subject} fence marker must be at "
                              "column 0 as a ```yaml or ~~~yaml block opener; refusing the file")
                return None
            continue
        if NPC_FENCE_CLOSE[mark].fullmatch(line):
            blocks.append((line_offset + start_line + 1, "\n".join(buf)))
            buf = None
            continue
        if ANY_FENCE.search(line):
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line_offset + index}: nested or misplaced fence marker inside "
                          f"a {mark}yaml block in {subject} body; refusing the file")
            return None
        buf.append(line)
    if buf is not None:
        errors.append(f"{SOURCE_CONTRACT} {rel}:{line_offset + start_line}: unclosed {mark}yaml block in {subject} "
                      "body; refusing the file")
        return None
    return blocks


def _first_reserved_quest_key(raw_block: str, block_line: int, quest_id=None):
    """Report a quest field key in a body YAML block within the normal depth/node limits.

    Top-level mapping keys use the full quest-field set; nested mappings/sequences only refuse flag-semantic keys.
    A top-level `quest_id` that only repeats the frontmatter's says nothing new and is let through.
    """
    loader = StrictLoader(raw_block)
    nodes = 0

    def walk(node, depth, stack):
        nonlocal nodes
        if depth > MAX_EXTRAS_DEPTH:
            return None
        nodes += 1
        if nodes > MAX_EXTRAS_NODES or id(node) in stack:
            return None
        stack.add(id(node))
        try:
            if isinstance(node, MappingNode):
                reserved_keys = QUEST_BODY_RESERVED_KEYS if depth == 0 else BODY_RECURSIVE_RESERVED_KEYS
                for key_node, value_node in node.value:
                    if depth == 0 and isinstance(key_node, ScalarNode) and key_node.value == "quest_id" \
                            and isinstance(value_node, ScalarNode) and is_text(quest_id) \
                            and value_node.tag == YAML_TAG_PREFIX + "str" and value_node.value == quest_id:
                        continue
                    if isinstance(key_node, ScalarNode) and key_node.value in reserved_keys:
                        marks = loader.mapping_key_marks.get((id(node), id(key_node)), [])
                        mark = marks[0] if marks else key_node.start_mark
                        return key_node.value, _line_from_mark(raw_block, mark, block_line)
                    found = walk(value_node, depth + 1, stack)
                    if found is not None:
                        return found
            elif isinstance(node, SequenceNode):
                for item in node.value:
                    found = walk(item, depth + 1, stack)
                    if found is not None:
                        return found
            return None
        finally:
            stack.remove(id(node))

    try:
        root = loader.get_single_node()
        return walk(root, 0, set()) if root is not None else None
    except Exception:
        return None
    finally:
        loader.dispose()


def _first_misplaced_rule_subfield(raw_front: str, first_line: int = 2):
    """Report a Seed flag-rule subfield anywhere except flag_rules.<flag>.<field>, with its source line."""
    loader = StrictLoader(raw_front)

    def walk(node, path, stack):
        if id(node) in stack:
            return None
        stack.add(id(node))
        try:
            if isinstance(node, MappingNode):
                for key_node, value_node in node.value:
                    key = key_node.value if isinstance(key_node, ScalarNode) else None
                    under_flag_rules = bool(path) and path[0] == "flag_rules" and len(path) in (1, 2)
                    if key in RULE_SUBFIELDS and not under_flag_rules:
                        marks = loader.mapping_key_marks.get((id(node), id(key_node)), [])
                        mark = marks[0] if marks else key_node.start_mark
                        return key, _line_from_mark(raw_front, mark, first_line)
                    found = walk(value_node, path + (key if key is not None else "<key>",), stack)
                    if found is not None:
                        return found
            elif isinstance(node, SequenceNode):
                for item in node.value:
                    found = walk(item, path + ("<sequence>",), stack)
                    if found is not None:
                        return found
            return None
        finally:
            stack.remove(id(node))

    try:
        root = loader.get_single_node()
        return walk(root, (), set()) if root is not None else None
    except Exception:
        return None
    finally:
        loader.dispose()


def _validate_quest_body(body: str, rel: str, line_offset: int, errors: list[str], quest_id=None) -> bool:
    blocks = _raw_body_yaml_blocks(body, rel, line_offset, errors, "quest")
    if blocks is None:
        return False
    for block_no, (block_line, raw_block) in enumerate(blocks, 1):
        parsed, error = parse_yaml_diag(raw_block, block_line)
        if error:
            line = _yaml_error_line(error, block_line)
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: yaml block {block_no} does not parse ({error}); "
                          "refusing the file")
            return False
        if parsed is not None:
            reserved = _first_reserved_quest_key(raw_block, block_line, quest_id)
            if reserved is not None:
                key, line = reserved
                if key in RULE_SUBFIELDS:
                    hint = f"move it under flag_rules.<flag-name>.{key} in frontmatter"
                else:
                    hint = "move it to frontmatter"
                errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: quest body YAML block defines quest field "
                              f"{key!r}; {hint}")
                return False
    return True


def check_weather(env: dict, out: list[str]) -> None:
    """The Seed draws each 30-minute weather uniformly from its list, so probabilities become repeat counts: they must
    be hundredths that add up to 1."""
    climate = env.get("climate") if isinstance(env, dict) else None
    cycle = climate.get("weather_cycle") if isinstance(climate, dict) else None
    if not isinstance(cycle, list) or not all(isinstance(w, dict) and is_number(w.get("probability")) for w in cycle):
        return                                    # validation already said what is wrong
    probabilities = [w["probability"] for w in cycle]
    if any(p <= 0 or p > 1 for p in probabilities):
        out.append(f"{CONVERTER_LIMIT} environment.yaml: climate.weather_cycle[].probability: "
                   "must be hundredths above 0 that add up to 1")
        return
    cents = [round(p * 100) for p in probabilities]
    if any(abs(w["probability"] * 100 - c) > 1e-6 or c <= 0 for w, c in zip(cycle, cents)) or sum(cents) != 100:
        out.append(f"{CONVERTER_LIMIT} environment.yaml: climate.weather_cycle[].probability: "
                   "must be hundredths above 0 that add up to 1")
    states = [w.get("state") for w in cycle]
    if len(set(states)) != len(states):
        out.append(f"{CONVERTER_LIMIT} environment.yaml: climate.weather_cycle[].state: each state once")


def check_readme_body(body: str, out: list[str]) -> None:
    lines = body.splitlines()
    if not any(line.startswith(">") for line in lines):
        out.append(f"{SOURCE_CONTRACT} README.md: no opening line (a line starting with `>`; "
                   "the floor-001 reference contract expects one)")
    in_map, places = False, 0
    for line in lines:
        if line.startswith("## "):
            in_map = bool(MAP_HEADING.search(line))
        elif in_map and PLACE_BULLET.match(line):
            places += 1
    if not places:
        out.append(f"{SOURCE_CONTRACT} README.md: no places (a `## ` heading with "
                   "空間／地圖／Map／Layout and `- **地點**` bullets under it)")


# As the Seed's own `extract_places` reads them (theseed.world.state; a test holds the two together). It gives the first of a
# name alone, so it cannot say which are written twice.
SEED_PLACE = re.compile(r"^(\s*)[-*]\s+\*\*([^*]+)\*\*")
SEED_MAP_HEADING = re.compile(MAP_HEADING.pattern, re.I)


def seed_places(body: str) -> list[tuple[str, int]]:
    """(name, line) of every bullet the Seed takes for a place, repeated ones too."""
    found, in_map = [], False
    for number, line in enumerate(body.splitlines(), 1):
        if line.startswith("## "):
            in_map = bool(SEED_MAP_HEADING.search(line))
        elif in_map and (place := SEED_PLACE.match(line)):
            name = re.split(r"[（(／/]", place[2].split("：")[-1].strip())[0].strip(" ）)")
            if len(name) >= 2:
                found.append((name, number))
    return found


def repeated_places(body: str) -> list[str]:
    """A note for each place written more than once (`石橋鎮`, `石橋鎮（Stone Bridge）`): the Seed looks up the first of a name
    alone, and its audit does not say so."""
    lines: dict[str, list[int]] = {}
    for name, number in seed_places(body):
        lines.setdefault(name, []).append(number)
    return [f"README.md: the place {name!r} is written {len(at)} times (lines {', '.join(map(str, at))} below the frontmatter): "
            "the Seed keeps the first alone; give the others names of their own" for name, at in lines.items() if len(at) > 1]


def _mapping(value, path: str, out: list[str]) -> dict:
    if value is None:
        return {}
    if not isinstance(value, dict):
        out.append(f"{SOURCE_CONTRACT} environment.yaml: {path}: must be a mapping")
        return {}
    return value


def _text_field(mapping: dict, key: str, path: str, out: list[str], required: bool = False,
                why: str = "") -> None:
    if key not in mapping:
        if required:
            out.append(f"{SOURCE_CONTRACT} environment.yaml: {path}.{key}: missing" + (f" ({why})" if why else ""))
        return
    if not is_text(mapping[key]):
        out.append(f"{SOURCE_CONTRACT} environment.yaml: {path}.{key}: must be text")


def _num_field(mapping: dict, key: str, path: str, out: list[str], required: bool = False,
               why: str = "") -> None:
    if key not in mapping:
        if required:
            out.append(f"{SOURCE_CONTRACT} environment.yaml: {path}.{key}: missing" + (f" ({why})" if why else ""))
        return
    if not is_number(mapping[key]):
        out.append(f"{SOURCE_CONTRACT} environment.yaml: {path}.{key}: must be a number")


def normalize_environment(data: dict) -> dict:
    """Treat a null optional mapping block as absent, once, for validation and generation alike."""
    env = copy.deepcopy(data)
    for path in (("physics",), ("climate",), ("climate", "base_temp_c"), ("climate", "wind"),
                 ("sensory_details",), ("sensory_details", "soundscape_layers")):
        parent = env
        for key in path[:-1]:
            parent = parent.get(key) if isinstance(parent, dict) else None
            if not isinstance(parent, dict):
                parent = None
                break
        if isinstance(parent, dict) and parent.get(path[-1]) is None and path[-1] in parent:
            parent.pop(path[-1])
    return env


def validate_readme_meta(meta: dict, out: list[str]) -> None:
    """Check only fields the converter maps to the Seed README; unknown fields are preserved as extras."""
    checks = {"floor": is_int, "name_zh": is_text, "name_en": is_text, "status": is_text,
              "floor_keeper": is_text, "diameter_km": is_number, "recommended_level": is_level_range}
    for key, check in checks.items():
        if key not in meta:
            continue
        if not check(meta[key]):
            if key == "recommended_level":
                out.append(f'{SOURCE_CONTRACT} README.md frontmatter: recommended_level: '
                           'must be a level range like "1-10"')
            else:
                out.append(f"{SOURCE_CONTRACT} README.md frontmatter: {key}: must be {TYPE_NAMES[check]}")


def validate_environment(env: dict, out: list[str]) -> None:
    """Check the fields the converter needs for the Seed sensory bus; extra fields become extras, not errors."""
    def e(message: str) -> None:
        out.append(f"{SOURCE_CONTRACT} environment.yaml: {message}")

    def required(message: str) -> None:
        out.append(f"{SEED_REQUIRED} environment.yaml: {message}")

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
        required("climate.base_temp_c.day: missing (needed for Seed atmosphere.temperature_c)")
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
        required("sensory_details.soundscape_layers: missing or empty (needed for Seed hearing.layers)")

    surfaces = senses.get("tactile_surfaces")
    if not isinstance(surfaces, list) or not surfaces:
        required("sensory_details.tactile_surfaces: missing or empty (needed for Seed touch.ground_materials)")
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
        required("sensory_details.olfactory_scents: missing or empty (needed for Seed smell.primary_notes)")
    else:
        for i, s in enumerate(scents):
            if not isinstance(s, dict):
                e(f"sensory_details.olfactory_scents[{i}]: must be a mapping")
                continue
            _text_field(s, "source", f"sensory_details.olfactory_scents[{i}]", out, required=True)
            _text_field(s, "note", f"sensory_details.olfactory_scents[{i}]", out, required=True)


MAX_EXTRAS_DEPTH = 64
MAX_EXTRAS_NODES = 100000


def _yaml_structure_problem(value) -> str | None:
    """Reject recursive/shared YAML aliases and excessive nesting before any caller walks or serialises a value.

    The Seed loader refuses anchors and aliases outright; the converter must not expand a small alias graph into a
    huge tree while listing extras, walking appears_when paths, or serialising with the alias-free dumper.
    """
    seen: set[int] = set()
    active: set[int] = set()
    nodes = 0

    def walk(node, depth: int) -> str | None:
        nonlocal nodes
        if depth > MAX_EXTRAS_DEPTH:
            return "nesting deeper than the converter limit"
        nodes += 1
        if nodes > MAX_EXTRAS_NODES:
            return "more nodes than the converter limit"
        if not isinstance(node, (dict, list)):
            if node is None or isinstance(node, (str, int, float, bool)):
                return None
            return "a non-JSON YAML value type"
        ident = id(node)
        if ident in active:
            return "a cyclic YAML alias"
        if ident in seen:
            return "a shared YAML alias (a repeated mapping/list reference)"
        seen.add(ident)
        active.add(ident)
        try:
            children = node.values() if isinstance(node, dict) else node
            for child in children:
                problem = walk(child, depth + 1)
                if problem:
                    return problem
        finally:
            active.discard(ident)
        return None

    return walk(value, 0)


def _add_extras(floor: Floor, rel: str, extra: dict) -> None:
    if not extra:
        return
    problem = _yaml_structure_problem(extra)
    if problem:
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: extra fields contain {problem}; refused")
        return
    floor.extra_fields[rel] = extra

    def names(value, prefix=""):
        if isinstance(value, dict):
            for key, sub in value.items():
                where = f"{prefix}.{key}" if prefix else str(key)
                if isinstance(sub, dict) and sub:
                    yield from names(sub, where)
                else:
                    yield where
        elif isinstance(value, list):
            yield prefix or "list"

    floor.extras.append(f"{rel}: extra fields preserved in cardinal-extras.yaml: {', '.join(names(extra))}")


def _read_fd_preserved(fd: int, rel: str, diff: list[str]) -> bytes | None:
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            diff.append(f"{CONVERTER_LIMIT} {rel}: must be a regular file, not a link or special file")
            return None
        return _read_fd(fd)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return None


def _walk_dir_fd(dir_fd: int, rel: str, floor: Floor) -> None:
    """Walk extra files through the opened directory descriptor, refusing links and reporting read errors."""
    try:
        names = sorted(os.listdir(dir_fd))
    except OSError as e:
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: cannot be listed ({e.strerror or type(e).__name__})")
        return
    for name in names:
        if not _utf8_name_ok(name):
            floor.differences.append(f"{CONVERTER_LIMIT} {ascii(rel + '/' + name)}: filename is not valid UTF-8; "
                                     "floor refused")
            continue
        child = f"{rel}/{name}"
        try:
            st = os.stat(name, dir_fd=dir_fd, follow_symlinks=False)
        except OSError as e:
            floor.differences.append(f"{CONVERTER_LIMIT} {child}: cannot be inspected ({e.strerror or type(e).__name__})")
            continue
        if stat.S_ISLNK(st.st_mode):
            floor.differences.append(f"{CONVERTER_LIMIT} {child}: a link (this converter reads no links)")
            continue
        if stat.S_ISDIR(st.st_mode):
            try:
                child_fd = os.open(name, OPEN_DIR_FLAGS, dir_fd=dir_fd)
            except OSError as e:
                floor.differences.append(f"{CONVERTER_LIMIT} {child}: cannot be read ({e.strerror or type(e).__name__})")
                continue
            try:
                _walk_dir_fd(child_fd, child, floor)
            finally:
                os.close(child_fd)
        elif stat.S_ISREG(st.st_mode):
            try:
                file_fd = os.open(name, OPEN_FILE_FLAGS, dir_fd=dir_fd)
            except OSError as e:
                floor.differences.append(f"{CONVERTER_LIMIT} {child}: cannot be read ({e.strerror or type(e).__name__})")
                continue
            try:
                data = _read_fd_preserved(file_fd, child, floor.differences)
            finally:
                os.close(file_fd)
            if data is not None:
                floor.preserved[child] = data
                floor.extras.append(f"{child}: copied unchanged")
        else:
            floor.differences.append(f"{CONVERTER_LIMIT} {child}: not a regular file or directory")


def _walk_dir_path(entry: Path, rel: str, floor: Floor) -> None:
    """Path-based fallback used only where descriptor-relative calls are unavailable."""
    try:
        with os.scandir(entry) as it:
            entries = sorted(it, key=lambda e: e.name)
    except OSError as e:
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: cannot be listed ({e.strerror or type(e).__name__})")
        return
    for item in entries:
        if not _utf8_name_ok(item.name):
            floor.differences.append(f"{CONVERTER_LIMIT} {ascii(rel + '/' + item.name)}: filename is not valid UTF-8; "
                                     "floor refused")
            continue
        child = f"{rel}/{item.name}"
        try:
            if item.is_symlink():
                floor.differences.append(f"{CONVERTER_LIMIT} {child}: a link (this converter reads no links)")
            elif _is_reparse_point(Path(item.path)):
                floor.differences.append(
                    f"{CONVERTER_LIMIT} {child}: a reparse point/junction (this converter reads no links)")
            elif item.is_dir(follow_symlinks=False):
                _walk_dir_path(Path(item.path), child, floor)
            elif item.is_file(follow_symlinks=False):
                data = read_bytes_safe(Path(item.path), child, floor.differences)
                if data is not None:
                    floor.preserved[child] = data
                    floor.extras.append(f"{child}: copied unchanged")
            else:
                floor.differences.append(f"{CONVERTER_LIMIT} {child}: not a regular file or directory")
        except OSError as e:
            floor.differences.append(f"{CONVERTER_LIMIT} {child}: cannot be inspected ({e.strerror or type(e).__name__})")


def _preserve_path(entry: Path, rel: str, floor: Floor) -> None:
    """Copy one unknown file or directory tree unchanged, refusing links; report every read error by relative path."""
    if not _utf8_name_ok(entry.name):
        floor.differences.append(f"{CONVERTER_LIMIT} {ascii(rel)}: filename is not valid UTF-8; floor refused")
        return
    try:
        st = os.lstat(entry)
    except OSError as e:
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: cannot be inspected ({e.strerror or type(e).__name__})")
        return
    if _stat_is_reparse_point(st):
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: a reparse point/junction (this converter reads no links)")
        return
    if stat.S_ISLNK(st.st_mode):
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: a link (this converter reads no links)")
        return
    if stat.S_ISREG(st.st_mode):
        data = read_bytes_safe(entry, rel, floor.differences)
        if data is not None:
            floor.preserved[rel] = data
            floor.extras.append(f"{rel}: copied unchanged")
        return
    if not stat.S_ISDIR(st.st_mode):
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: not a regular file or directory")
        return
    if not HAVE_DIR_FD:
        _walk_dir_path(entry, rel, floor)
        return
    try:
        dir_fd = os.open(entry, OPEN_DIR_FLAGS)
    except OSError as e:
        floor.differences.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return
    try:
        _walk_dir_fd(dir_fd, rel, floor)
    finally:
        os.close(dir_fd)


def _check_reserved_output(rel: str) -> str | None:
    parts = rel.split("/")
    folded = [part.casefold() for part in parts]
    for part, low in zip(parts, folded):
        if low in RESERVED_FILE_NAMES_ANY_DEPTH:
            return f"would be read by the Seed loader as {part} (reserved file name, any depth, case-insensitive)"
    if folded[0] in RESERVED_ROOT_FILE_NAMES:
        return f"would collide with the reserved root file {parts[0]} (case-insensitive)"
    if folded[0] in RESERVED_TOP_DIRS:
        return f"would land in the Seed-reserved directory {parts[0]}/ (case-insensitive)"
    if folded[0] in RESERVED_CASE_ONLY_DIRS and parts[0] != folded[0]:
        return f"would be a case alias of the Seed-read directory {folded[0]}/"
    return None


def _check_floor_output(floor: Floor) -> None:
    diff = floor.differences
    for rel in sorted(floor.preserved):
        reason = _check_reserved_output(rel)
        if reason:
            diff.append(f"{CONVERTER_LIMIT} {rel}: {reason}; floor refused")
    paths: dict[str, tuple[str, str]] = {}   # canonical path -> (original path, origin)

    def add(rel: str, origin: str) -> None:
        key = canonical_path(rel)
        if key in paths:
            other, other_origin = paths[key]
            diff.append(f"{CONVERTER_LIMIT} {rel}: duplicate output path ({other_origin} / {origin}) "
                        "after case-insensitive normalization; floor refused")
        else:
            paths[key] = (rel, origin)

    add("README.md", "converted README.md")
    add("environment.yaml", "converted environment.yaml")
    for name in sorted(floor.passthrough):
        add(name, f"copied {name}")
    for rel in sorted(floor.generated_npcs):
        add(rel, f"converted {rel}")
    for rel in sorted(floor.generated_quests):
        add(rel, f"converted {rel}")
    for rel in sorted(floor.preserved):
        add(rel, f"preserved {rel}")
    if floor.extra_fields or floor.preserved or floor.source_paths:
        add("cardinal-extras.yaml", "generated cardinal-extras.yaml")
    for key in sorted(paths):
        rel, _origin = paths[key]
        parts = key.split("/")
        for i in range(1, len(parts)):
            parent = "/".join(parts[:i])
            if parent in paths:
                diff.append(f"{CONVERTER_LIMIT} {rel}: output path conflicts with file "
                            f"{paths[parent][0]}; floor refused")
                break


def _card_file_kind(name: str) -> str:
    """Return 'card' for a filename Seed's Path(name).suffix scanner would load, 'invalid' for .md-like bad names."""
    if not name.casefold().endswith(".md"):
        return "extra"
    p = Path(name)
    if p.suffix != ".md" or not p.stem or p.stem in (".", "..") or p.stem.startswith("."):
        return "invalid"
    return "card"


def _read_all_at(parent_fd: int, name: str, rel: str, diff: list[str]) -> bytes | None:
    try:
        fd = os.open(name, OPEN_FILE_FLAGS, dir_fd=parent_fd)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return None
    try:
        st = os.fstat(fd)
        if not stat.S_ISREG(st.st_mode):
            diff.append(f"{CONVERTER_LIMIT} {rel}: must be a regular file, not a link or special file")
            return None
        return _read_fd(fd)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
        return None
    finally:
        os.close(fd)


def _utf8_name_ok(name: str) -> bool:
    try:
        name.encode("utf-8")
    except UnicodeEncodeError:
        return False
    return True


def _decode_source(raw: bytes, rel: str, diff: list[str]) -> str | None:
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        diff.append(f"{SOURCE_CONTRACT} {rel}: cannot be decoded (UnicodeDecodeError)")
        return None


def _stat_is_reparse_point(st) -> bool:
    """Windows reparse point (junction/symlink) attribute; only platforms that expose st_file_attributes."""
    if not hasattr(st, "st_file_attributes"):
        return False
    return bool(st.st_file_attributes & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0))


def _is_reparse_point(path: Path) -> bool:
    try:
        return _stat_is_reparse_point(os.lstat(path))
    except OSError:
        return False


def _first_reparse_point(path: Path) -> str | None:
    """First component of `path` that is a Windows reparse point (checked with lstat on every component)."""
    p = Path(os.path.abspath(str(path)))
    cur = Path(p.anchor) if p.anchor else Path()
    for part in p.parts[1:]:
        cur = cur / part
        try:
            st = os.lstat(cur)
        except OSError:
            return None
        if _stat_is_reparse_point(st):
            return str(cur)
    return None


def _first_symlink_ancestor(path: Path) -> str | None:
    p = Path(os.path.abspath(str(path)))
    cur = Path(p.anchor) if p.anchor else Path()
    for part in p.parts[1:]:
        cur = cur / part
        try:
            if cur.is_symlink():
                return str(cur)
        except OSError:
            return str(cur)
    return None


def _scan_floor_fd(path: Path, floor: Floor, root: Path, rel_parts: list[str]) -> dict:
    """Read the floor tree from one opened floor descriptor; every nested open is descriptor-relative."""
    diff = floor.differences
    scan = {"readme": None, "env": None, "npcs": [], "quests": [], "passthrough": {}, "present": set(),
            "areas": False}
    try:
        root_fd = os.open(root, OPEN_DIR_FLAGS)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {path.name}: cannot be opened ({e.strerror or type(e).__name__})")
        return scan
    cur_fd = root_fd
    opened: list[int] = []
    try:
        try:
            for part in rel_parts[:-1]:
                next_fd = os.open(part, OPEN_DIR_FLAGS, dir_fd=cur_fd)
                opened.append(next_fd)
                cur_fd = next_fd
            if rel_parts:
                floor_fd = os.open(rel_parts[-1], OPEN_DIR_FLAGS, dir_fd=cur_fd)
            else:
                floor_fd = os.open(".", OPEN_DIR_FLAGS, dir_fd=cur_fd)
        except OSError as e:
            diff.append(f"{CONVERTER_LIMIT} {path.name}: cannot be opened ({e.strerror or type(e).__name__})")
            return scan
    finally:
        for fd in reversed(opened):
            os.close(fd)
        os.close(root_fd)
    try:
        try:
            names = sorted(os.listdir(floor_fd))
        except OSError as e:
            diff.append(f"{CONVERTER_LIMIT} {path.name}: cannot be listed ({e.strerror or type(e).__name__})")
            return scan
        for name in names:
            rel = name
            scan["present"].add(name)
            if not _utf8_name_ok(name):
                diff.append(f"{CONVERTER_LIMIT} {ascii(name)}: filename is not valid UTF-8; floor refused")
                continue
            try:
                st = os.stat(name, dir_fd=floor_fd, follow_symlinks=False)
            except OSError as e:
                diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be inspected ({e.strerror or type(e).__name__})")
                continue
            if stat.S_ISLNK(st.st_mode):
                diff.append(f"{CONVERTER_LIMIT} {rel}: a link (this converter reads no links)")
                continue
            if name in IGNORED_DIRS or name == AREAS_DIR:
                if not stat.S_ISDIR(st.st_mode):
                    diff.append(f"{SOURCE_CONTRACT} {rel}: must be a directory")
                elif name == AREAS_DIR:
                    scan["areas"] = True
                continue
            if name in ("npcs", "quests"):
                if not stat.S_ISDIR(st.st_mode):
                    diff.append(f"{SOURCE_CONTRACT} {rel}: must be a directory")
                    continue
                try:
                    child_fd = os.open(name, OPEN_DIR_FLAGS, dir_fd=floor_fd)
                except OSError as e:
                    diff.append(f"{CONVERTER_LIMIT} {rel}/: cannot be read ({e.strerror or type(e).__name__})")
                    continue
                try:
                    try:
                        child_names = sorted(os.listdir(child_fd))
                    except OSError as e:
                        diff.append(f"{CONVERTER_LIMIT} {rel}/: cannot be listed ({e.strerror or type(e).__name__})")
                        continue
                    for cname in child_names:
                        crel = f"{rel}/{cname}"
                        if not _utf8_name_ok(cname):
                            diff.append(f"{CONVERTER_LIMIT} {ascii(crel)}: filename is not valid UTF-8; floor refused")
                            continue
                        try:
                            cst = os.stat(cname, dir_fd=child_fd, follow_symlinks=False)
                        except OSError as e:
                            diff.append(f"{CONVERTER_LIMIT} {crel}: cannot be inspected "
                                        f"({e.strerror or type(e).__name__})")
                            continue
                        if stat.S_ISLNK(cst.st_mode):
                            diff.append(f"{CONVERTER_LIMIT} {crel}: a link (this converter reads no links)")
                        elif stat.S_ISDIR(cst.st_mode):
                            if cname.casefold().endswith(".md"):
                                diff.append(f"{CONVERTER_LIMIT} {crel}: a directory with a .md name; Seed would "
                                            "treat it as a card candidate; floor refused")
                                continue
                            try:
                                grand_fd = os.open(cname, OPEN_DIR_FLAGS, dir_fd=child_fd)
                            except OSError as e:
                                diff.append(f"{CONVERTER_LIMIT} {crel}: cannot be read "
                                            f"({e.strerror or type(e).__name__})")
                                continue
                            try:
                                _walk_dir_fd(grand_fd, crel, floor)
                            finally:
                                os.close(grand_fd)
                        elif stat.S_ISREG(cst.st_mode):
                            kind = _card_file_kind(cname)
                            if kind == "invalid":
                                diff.append(f"{CONVERTER_LIMIT} {crel}: not a valid Seed card filename "
                                            "(visible stem and exact .md suffix required); floor refused")
                                continue
                            raw = _read_all_at(child_fd, cname, crel, diff)
                            if raw is None:
                                continue
                            if kind == "card":
                                text = _decode_source(raw, crel, diff)
                                if text is not None:
                                    scan["npcs" if rel == "npcs" else "quests"].append(
                                        (path / rel / cname, text))
                            else:
                                floor.preserved[crel] = raw
                                floor.extras.append(f"{crel}: copied unchanged")
                        else:
                            diff.append(f"{CONVERTER_LIMIT} {crel}: not a regular file or directory")
                finally:
                    os.close(child_fd)
                continue
            if name in REQUIRED_FILES or name in PASSTHROUGH:
                if not stat.S_ISREG(st.st_mode):
                    diff.append(f"{SOURCE_CONTRACT} {rel}: must be a regular file")
                    continue
                raw = _read_all_at(floor_fd, name, rel, diff)
                if raw is None:
                    continue
                if name in PASSTHROUGH:
                    scan["passthrough"][name] = raw
                else:
                    text = _decode_source(raw, rel, diff)
                    if text is not None:
                        scan["readme" if name == "README.md" else "env"] = text
                continue
            if stat.S_ISDIR(st.st_mode):
                try:
                    child_fd = os.open(name, OPEN_DIR_FLAGS, dir_fd=floor_fd)
                except OSError as e:
                    diff.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({e.strerror or type(e).__name__})")
                    continue
                try:
                    _walk_dir_fd(child_fd, rel, floor)
                finally:
                    os.close(child_fd)
            elif stat.S_ISREG(st.st_mode):
                raw = _read_all_at(floor_fd, name, rel, diff)
                if raw is not None:
                    floor.preserved[rel] = raw
                    floor.extras.append(f"{rel}: copied unchanged")
            else:
                diff.append(f"{CONVERTER_LIMIT} {rel}: not a regular file or directory")
        for name in REQUIRED_FILES:
            if name not in scan["present"]:
                tag = SEED_REQUIRED if name == "environment.yaml" else SOURCE_CONTRACT
                diff.append(f"{tag} {name}: missing")
    finally:
        os.close(floor_fd)
    return scan


def _scan_floor_path(path: Path, floor: Floor) -> dict:
    """Path-based fallback for platforms without descriptor-relative calls."""
    diff = floor.differences
    scan = {"readme": None, "env": None, "npcs": [], "quests": [], "passthrough": {}, "present": set(),
            "areas": False}
    bad_reparse = _first_reparse_point(path)
    if bad_reparse:
        diff.append(f"{CONVERTER_LIMIT} {path.name}: reparse point/junction in source path {bad_reparse}")
        return scan
    try:
        top_entries = sorted(path.iterdir(), key=lambda p: p.name)
    except OSError as e:
        diff.append(f"{CONVERTER_LIMIT} {path.name}: cannot be listed ({e.strerror or type(e).__name__})")
        return scan
    for entry in top_entries:
        rel = entry.name
        scan["present"].add(rel)
        if not _utf8_name_ok(rel):
            diff.append(f"{CONVERTER_LIMIT} {ascii(rel)}: filename is not valid UTF-8; floor refused")
            continue
        if entry.is_symlink():
            diff.append(f"{CONVERTER_LIMIT} {rel}: a link (this converter reads no links)")
            continue
        if _is_reparse_point(entry):
            diff.append(f"{CONVERTER_LIMIT} {rel}: a reparse point/junction (this converter reads no links)")
            continue
        if rel in IGNORED_DIRS or rel == AREAS_DIR:
            if not entry.is_dir():
                diff.append(f"{SOURCE_CONTRACT} {rel}: must be a directory")
            elif rel == AREAS_DIR:
                scan["areas"] = True
            continue
        if rel in ("npcs", "quests"):
            if not entry.is_dir():
                diff.append(f"{SOURCE_CONTRACT} {rel}: must be a directory")
                continue
            try:
                children = sorted(entry.iterdir(), key=lambda p: p.name)
            except OSError as e:
                diff.append(f"{CONVERTER_LIMIT} {rel}/: cannot be listed ({e.strerror or type(e).__name__})")
                continue
            for child in children:
                crel = f"{rel}/{child.name}"
                if not _utf8_name_ok(child.name):
                    diff.append(f"{CONVERTER_LIMIT} {ascii(crel)}: filename is not valid UTF-8; floor refused")
                    continue
                if child.is_symlink():
                    diff.append(f"{CONVERTER_LIMIT} {crel}: a link (this converter reads no links)")
                elif _is_reparse_point(child):
                    diff.append(f"{CONVERTER_LIMIT} {crel}: a reparse point/junction (this converter reads no links)")
                elif child.is_dir():
                    if child.name.casefold().endswith(".md"):
                        diff.append(f"{CONVERTER_LIMIT} {crel}: a directory with a .md name; Seed would treat it "
                                    "as a card candidate; floor refused")
                    else:
                        _preserve_path(child, crel, floor)
                elif child.is_file():
                    kind = _card_file_kind(child.name)
                    if kind == "invalid":
                        diff.append(f"{CONVERTER_LIMIT} {crel}: not a valid Seed card filename "
                                    "(visible stem and exact .md suffix required); floor refused")
                        continue
                    raw = read_bytes_safe(child, crel, diff)
                    if raw is None:
                        continue
                    if kind == "card":
                        text = _decode_source(raw, crel, diff)
                        if text is not None:
                            scan["npcs" if rel == "npcs" else "quests"].append((child, text))
                    else:
                        floor.preserved[crel] = raw
                        floor.extras.append(f"{crel}: copied unchanged")
                else:
                    diff.append(f"{CONVERTER_LIMIT} {crel}: not a regular file or directory")
            continue
        if rel in REQUIRED_FILES or rel in PASSTHROUGH:
            if not entry.is_file():
                diff.append(f"{SOURCE_CONTRACT} {rel}: must be a regular file")
                continue
            raw = read_bytes_safe(entry, rel, diff)
            if raw is None:
                continue
            if rel in PASSTHROUGH:
                scan["passthrough"][rel] = raw
            else:
                text = _decode_source(raw, rel, diff)
                if text is not None:
                    scan["readme" if rel == "README.md" else "env"] = text
            continue
        _preserve_path(entry, rel, floor)
    for name in REQUIRED_FILES:
        if not (path / name).exists():
            tag = SEED_REQUIRED if name == "environment.yaml" else SOURCE_CONTRACT
            diff.append(f"{tag} {name}: missing")
    return scan


def read_floors(path: Path, root: Path) -> list[Floor]:
    """A floor and its areas (floors/<floor>/areas/<area>/), each a zone of its own."""
    floors = [read_floor(path, root=root)]
    areas = path / AREAS_DIR
    # What the floor's own reading refuses (a link on the way, a floor outside the root) is not looked into either. This is no
    # guard against somebody who changes the directories while they are read (CONVERSION.md, section 5): each area's files are
    # opened beneath the root, link by link refused, as a floor's are, but a name put here meanwhile may be listed.
    try:
        if ".." in areas.parts or not areas.is_relative_to(root) or _first_symlink_ancestor(areas) \
                or _first_reparse_point(areas) or not areas.is_dir():
            return floors
        entries = sorted(areas.iterdir(), key=lambda p: p.name)
    except OSError as e:
        floors[0].differences.append(f"{CONVERTER_LIMIT} {AREAS_DIR}/: cannot be listed ({e.strerror or type(e).__name__})")
        return floors
    for entry in entries:
        wrong = _area_problem(entry, path.name)
        if wrong:
            floors[0].differences.append(f"{wrong[0]} {AREAS_DIR}/{ascii(entry.name)}: {wrong[1]}")
        else:
            floors.append(read_floor(entry, root=root, parent=path.name))
    if not any(floor.differences for floor in floors):
        _note_area_order(floors)
    return floors


def _area_problem(entry: Path, parent: str) -> tuple[str, str] | None:
    """(whose rule, what is wrong) of one name in areas/."""
    try:
        mode = entry.lstat().st_mode
        if stat.S_ISLNK(mode):
            return CONVERTER_LIMIT, "a link (this converter reads no links)"
        if _is_reparse_point(entry):
            return CONVERTER_LIMIT, "a reparse point/junction (this converter reads no links)"
    except OSError as e:
        return CONVERTER_LIMIT, f"cannot be inspected ({e.strerror or type(e).__name__})"
    if not stat.S_ISDIR(mode):
        return SOURCE_CONTRACT, "must be a directory"
    if not AREA_NAME.match(entry.name):
        return SOURCE_CONTRACT, ("an area's name begins with a lower-case letter and goes on with lower-case letters, digits "
                                 "and single hyphens (w01-gate, not 01-gate)")
    if not is_seed_name(f"{parent}-{entry.name}"):
        return SEED_REQUIRED, (f"the zone id {parent}-<area> has at most 64 characters, so an area's name has at most "
                               f"{63 - len(parent)}; this one has {len(entry.name)}")
    return None


def _note_area_order(floors: list[Floor]) -> None:
    """The Seed lists zones by the letters of their directories: w10 comes before w2. Said only where numbers written
    equally long would change the order (`a-gate` and `a1-gate` stay as they are)."""
    width = max((len(digits) for floor in floors[1:] for digits in re.findall(r"[0-9]+", floor.path.name)), default=0)

    def padded(floor: Floor) -> tuple[str, str]:
        return re.sub(r"[0-9]+", lambda digits: digits[0].zfill(width), floor.path.name), floor.path.name

    by_letters = sorted(floors[1:], key=lambda floor: floor.path.name)
    if by_letters != sorted(floors[1:], key=padded):
        floors[0].notes.append("areas: listed by their directories in this order: "
                                + ", ".join(floor.path.name for floor in by_letters)
                                + "; to have them by number, write the numbers equally long (w02, w10)")


def refuse_shared_ids(floors: list[Floor]) -> None:
    """A zone id is one zone's alone: a save goes by it, and zones that state none are all the same zone to it. An older
    Seed's audit does not say so."""
    first: dict[str | None, Floor] = {}
    for floor in floors:
        if not floor.env_read:
            continue                                    # (refused already: there is no file to state one)
        zone_id = floor.env.get("zone_id")
        if zone_id is not None and not isinstance(zone_id, str) or first.setdefault(zone_id, floor) is floor:
            continue                                    # (what is no text was refused where it was read)
        if zone_id is not None:
            floor.differences.append(f"{SOURCE_CONTRACT} environment.yaml: zone_id {ascii(zone_id)} is already that of "
                                     f"{source_of(first[zone_id])}")
        else:
            floor.differences.append(f"{SEED_REQUIRED} environment.yaml: zone_id is missing, as it is in "
                                     f"{source_of(first[None])}: a save could not tell the two apart; give each its own")


def read_floor(path: Path, root: Path | None = None, parent: str | None = None) -> Floor:
    """Read one floor; `differences` holds only blocking errors. Extra files/fields go to `extras`.

    `parent` is the floor directory's name when `path` is one of its areas."""
    floor = Floor(name=f"{parent}-{path.name}" if parent else path.name, path=path, parent=parent)
    diff = floor.differences
    m = FLOOR_DIR.match(parent or path.name)
    if not m:
        diff.append(f"{SOURCE_CONTRACT} {path.name}: the directory name must be floor-NNN")
    root = Path(root) if root is not None else path.parent
    if ".." in path.parts or ".." in root.parts:
        diff.append(f"{SOURCE_CONTRACT} {path.name}: source path must not contain '..' or escape the trusted root")
        return floor
    bad_ancestor = _first_symlink_ancestor(root) or _first_symlink_ancestor(path)
    if bad_ancestor:
        diff.append(f"{CONVERTER_LIMIT} {path.name}: symlink in source path ancestor {bad_ancestor}")
        return floor
    bad_reparse = _first_reparse_point(root) or _first_reparse_point(path)
    if bad_reparse:
        diff.append(f"{CONVERTER_LIMIT} {path.name}: reparse point/junction in source path ancestor {bad_reparse}")
        return floor
    if path.is_symlink() or not path.is_dir():
        diff.append(f"{SOURCE_CONTRACT} {path.name}: must be a directory, not a link")
        return floor
    try:
        rel_parts = list(path.relative_to(root).parts)
    except ValueError:
        diff.append(f"{SOURCE_CONTRACT} {path.name}: is outside the trusted floors root {root}")
        return floor

    scan = _scan_floor_fd(path, floor, root, rel_parts) if HAVE_DIR_FD else _scan_floor_path(path, floor)
    floor.passthrough.update(scan["passthrough"])

    if scan["readme"] is not None:
        try:
            front, floor.body = split_frontmatter(scan["readme"])
        except ValueError as e:
            diff.append(f"{SOURCE_CONTRACT} README.md: cannot be read ({type(e).__name__})")
        else:
            if front is None:
                diff.append(f"{SOURCE_CONTRACT} README.md: no frontmatter (--- lines)")
            else:
                meta, parse_error = parse_yaml_diag(front, 2)
                if parse_error:
                    line = _yaml_error_line(parse_error, 2)
                    diff.append(f"{SOURCE_CONTRACT} README.md:{line}: does not parse ({parse_error})")
                else:
                    if meta is None:
                        meta = {}
                    if not isinstance(meta, dict):
                        diff.append(f"{SOURCE_CONTRACT} README.md frontmatter: must be a mapping")
                        meta = {}
                    floor.meta = meta
                    sub: list[str] = []
                    validate_readme_meta(meta, sub)
                    diff.extend(sub)
                    extra = extra_tree(meta, REFERENCE_README) or {}
                    _add_extras(floor, "README.md", extra)
            check_readme_body(floor.body, diff)
            floor.notes += repeated_places(floor.body)

    if scan["env"] is not None:
        env_data, parse_error = parse_yaml_diag(scan["env"])
        if parse_error:
            line = _yaml_error_line(parse_error, 1)
            diff.append(f"{SOURCE_CONTRACT} environment.yaml:{line}: does not parse ({parse_error})")
        else:
            if env_data is None:
                env_data = {}
            if not isinstance(env_data, dict):
                diff.append(f"{SOURCE_CONTRACT} environment.yaml: the file: must be a mapping")
            else:
                env_data = normalize_environment(env_data)
                floor.env, floor.env_read = env_data, True
                sub = []
                validate_environment(env_data, sub)
                diff.extend(sub)
                extra = extra_tree(env_data, REFERENCE_ENV) or {}
                _add_extras(floor, "environment.yaml", extra)

    env_zone = floor.env.get("zone_id") if isinstance(floor.env, dict) else None
    if parent and scan["areas"]:
        diff.append(f"{SOURCE_CONTRACT} {AREAS_DIR}/: an area has no areas of its own; put them beside it")
    if parent and floor.env_read and env_zone != floor.name:
        diff.append(f"{SOURCE_CONTRACT} environment.yaml: zone_id must be {floor.name!r} (the floor and the area's name)")
    if "zone_id" in floor.meta:
        rz = floor.meta.get("zone_id")
        if not is_text(rz):
            diff.append(f"{SOURCE_CONTRACT} README.md frontmatter: zone_id: must be text")
        elif not is_text(env_zone):
            diff.append(f"{SEED_REQUIRED} environment.yaml: zone_id is missing when README.md states zone_id "
                        "(Seed requires both to be equal)")
        elif rz != env_zone:
            diff.append(f"{SOURCE_CONTRACT} README.md frontmatter: zone_id {rz!r} does not match "
                        f"environment.yaml zone_id {env_zone!r}; source conflict, refusing to rewrite")

    if m:
        number = int(m.group(1))
        wrong = ((floor.meta.get("floor") is not None and floor.meta.get("floor") != number)
                 or (floor.env.get("floor") is not None and floor.env.get("floor") != number))
        if wrong:
            diff.append(f"{SOURCE_CONTRACT} floor: README.md and environment.yaml must both say floor: {number}")

    for npc, text in scan["npcs"]:
        errors: list[str] = []
        data = convert_npc(floor, npc, errors, text=text)
        if errors:
            diff.extend(errors)
        elif data is not None:
            floor.generated_npcs[f"npcs/{npc.name}"] = data
    for quest, text in scan["quests"]:
        errors = []
        data = convert_quest(floor, quest, errors, text=text)
        if errors:
            diff.extend(errors)
        elif data is not None:
            floor.generated_quests[f"quests/{quest.name}"] = data

    _check_floor_output(floor)
    return floor


# --------------------------------------------------------------------------------------------------------------------
# Converting NPC cards and quests
# --------------------------------------------------------------------------------------------------------------------

def _explicit_text_list(value, rel: str, label: str, errors: list[str]) -> list[str] | None:
    if not isinstance(value, list) or not value or not all(is_text(x) for x in value):
        errors.append(f"{SOURCE_CONTRACT} {rel}: {label} must be a non-empty list of text")
        return None
    return list(value)


def _appears_when_paths(value, path: tuple[str, ...] = ()):
    """Yield the paths of every `appears_when` key in a parsed YAML value."""
    if isinstance(value, dict):
        for key, sub in value.items():
            child = path + (str(key),)
            if key == "appears_when":
                yield child
            yield from _appears_when_paths(sub, child)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            yield from _appears_when_paths(item, path + (f"[{index}]",))


def _normalized_appears_when(raw) -> dict | None:
    if not isinstance(raw, dict) or set(raw) - {"requires_flags"} or "requires_flags" not in raw \
            or not isinstance(raw.get("requires_flags"), list) \
            or not all(is_seed_name(f) for f in raw.get("requires_flags", [])):
        return None
    return {"requires_flags": list(raw["requires_flags"])}


# The keys convert_npc() reads: of the frontmatter, and of the persona.
CARD_FRONTMATTER_KEYS = frozenset({"character_id", "npc_id", "name_zh", "name", "name_en", "role", "is_ai_npc", "height_m",
                                   "aliases", "appears_when"})
PERSONA_KEYS = frozenset({"speech_style", "knowledge_scope", "does_not_know", "knowledge_boundaries", "knowledge_boundary",
                          "unknown_scope", "values", "daily_routine", "boundaries", "appears_when"})
# What makes a file in npcs/ a card: any of them, at the top of its frontmatter or of a yaml block. Without one it is a
# document about the residents (a common timetable, for example).
CARD_TOP_KEYS = CARD_FRONTMATTER_KEYS | PERSONA_KEYS | {"persona", "knowledge_tiers", "deepening"}
# What only a card says, however deep it is written: `appears_when` too, since a condition that is only kept would hold nobody back.
CARD_KEYS = frozenset({"persona", "speech_style", "knowledge_scope", "appears_when"})


def has_card_key(value) -> bool:
    """Whether one of CARD_KEYS is written anywhere in a parsed value."""
    left = [value]
    while left:
        value = left.pop()
        if isinstance(value, dict):
            if CARD_KEYS.intersection(value):
                return True
            left += value.values()
        elif isinstance(value, list):
            left += value
    return False


def is_npc_document(meta: dict, body: str) -> bool:
    """Judged by the keys as they are parsed. What cannot be read for certain (a fence out of place, a block that does not
    parse) is no document: it goes on as a card, and is refused with the reason."""
    if not meta or CARD_TOP_KEYS.intersection(meta):
        return False
    blocks = _raw_body_yaml_blocks(body, "", 0, [], "NPC")
    if blocks is None:
        return False
    if has_card_key(meta):
        return False
    for _, raw in blocks:
        parsed, error = parse_yaml_diag(raw)
        if error or isinstance(parsed, dict) and CARD_TOP_KEYS.intersection(parsed) or has_card_key(parsed):
            return False
    return True


def document_hint(meta: dict | None, blocks: list | None = ()) -> str:
    """What to add to a refusal when the file may be a document about the residents (nothing for what is surely a card).
    `blocks`: its yaml blocks as they are parsed; None when the body could not be read."""
    if not meta:
        return ("; a document about the residents needs a frontmatter that is not empty, with its heading as `title` "
                "and not `name` (CONVERSION.md, section 1)")
    if CARD_TOP_KEYS.intersection(meta) - {"name"}:
        return ""
    tops = [block for block in blocks or () if isinstance(block, dict)]
    advice = []
    if "name" in meta or any("name" in block for block in tops):
        advice.append("gives its heading as `title`, not `name`")
    if blocks is None:
        advice.append("is read by the same rules")
    if has_card_key(meta):
        advice.append("has no key of a card in its frontmatter, however deep")
    if any(CARD_TOP_KEYS.intersection(block) - {"name"} for block in tops) or any(map(has_card_key, blocks or ())):
        advice.append("has no key of a card in a block")
    return f"; a document about the residents {', and '.join(advice)} (CONVERSION.md, section 1)" if advice else ""


def same_value(a, b) -> bool:
    """Equal, and of the same types all the way down (`true` is not 1)."""
    if type(a) is not type(b):
        return False
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same_value(a[key], b[key]) for key in a)
    if isinstance(a, list):
        return len(a) == len(b) and all(map(same_value, a, b))
    return a == b


def merge_blocks(first: dict, later: dict, where: tuple[str, ...] = ()) -> tuple[dict, list[str]]:
    """`first` with what only `later` has, and the paths both give with different values (nothing is chosen there)."""
    out, clashes = dict(first), []
    for key, value in later.items():
        if key not in out:
            out[key] = value
        elif isinstance(out[key], dict) and isinstance(value, dict):
            out[key], inner = merge_blocks(out[key], value, where + (str(key),))
            clashes += inner
        elif not same_value(out[key], value):
            clashes.append(".".join(where + (str(key),)))
    return out, clashes


def unaware_lists(persona: dict, blocks: list) -> list[tuple[str, object]]:
    """(where, value) of every `unaware` list of a card: the third of the three tiers of knowledge (`knows_well`,
    `heard_of`, `unaware`) that floors write in the persona, in a block of its own or under `deepening`."""
    places = [("persona.knowledge_boundary", persona.get("knowledge_boundary"))]
    for block in blocks:
        if isinstance(block, dict):
            deeper = block.get("deepening")
            places += [("knowledge_boundary", block.get("knowledge_boundary")),
                       ("knowledge_tiers", block.get("knowledge_tiers")),
                       ("deepening.knowledge_boundary", deeper.get("knowledge_boundary") if isinstance(deeper, dict) else None)]
    return [(f"{where}.unaware", tiers["unaware"]) for where, tiers in places
            if isinstance(tiers, dict) and "unaware" in tiers]


def convert_npc(floor: Floor, path: Path, errors: list[str], text: str | None = None) -> bytes | None:
    """Turn a floor npcs/*.md dossier (frontmatter + ```yaml persona block) into a Seed NPC card. A document that is not
    a card is kept in the extras and gives None without an error (the Seed reads every npcs/*.md as a card)."""
    rel = f"npcs/{path.name}"
    if text is None:
        try:
            text = read_text(path)
        except (OSError, ValueError, UnicodeDecodeError) as e:
            detail = e.strerror if isinstance(e, OSError) and e.strerror else (str(e) or type(e).__name__)
            errors.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({detail})")
            return None
    normalized_text = normalize_newlines(text)
    front, body = split_frontmatter(normalized_text)
    if front is None:
        errors.append(f"{SOURCE_CONTRACT} {rel}: no frontmatter (--- lines); "
                      "expected character_id/name_zh and a persona yaml block" + document_hint(None))
        return None
    body_line_offset = normalized_text[:len(normalized_text) - len(body)].count("\n")
    meta, parse_error = parse_yaml_diag(front, 2)
    if parse_error:
        line = _yaml_error_line(parse_error, 2)
        errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: frontmatter does not parse ({parse_error})")
        return None
    if meta is None:
        meta = {}
    if not isinstance(meta, dict):
        errors.append(f"{SOURCE_CONTRACT} {rel}: frontmatter must be a mapping")
        return None
    if is_npc_document(meta, body):
        floor.extras.append(f"{rel}: not an NPC card (no id, no name, no persona); kept as a document")
        _add_extras(floor, rel, {"frontmatter": meta, "markdown_body": body})
        return None

    raw_blocks = _raw_body_yaml_blocks(body, rel, body_line_offset, errors, "NPC")
    if raw_blocks is None:
        errors[-1] += document_hint(meta, None)
        return None
    if not raw_blocks:
        errors.append(f"{CONVERTER_LIMIT} {rel}: must contain a ```yaml or ~~~yaml block with persona (found 0 yaml blocks)"
                      + document_hint(meta))
        return None
    candidates = []
    other_blocks = []
    parsed_blocks: dict[int, object] = {}
    for block_no, (block_line, raw_block) in enumerate(raw_blocks, 1):
        parsed, block_parse_error = parse_yaml_diag(raw_block, block_line)
        if block_parse_error:
            line = _yaml_error_line(block_parse_error, block_line)
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: yaml block {block_no} does not parse "
                          f"({block_parse_error}); refusing the file")
            return None
        parsed_blocks[block_no] = parsed
        if isinstance(parsed, dict) and isinstance(parsed.get("persona"), dict):
            candidates.append((block_no, parsed, raw_block))
        else:
            other_blocks.append({"block": block_no, "raw": raw_block})
    if not candidates:
        errors.append(f"{CONVERTER_LIMIT} {rel}: no yaml block holds a persona mapping "
                      f"(found {len(raw_blocks)} yaml blocks)"
                      + document_hint(meta, list(parsed_blocks.values())))
        return None
    persona_blocks = {no for no, _, _ in candidates}
    block = candidates[0][1]
    for index, (block_no, later, _) in enumerate(candidates[1:], 1):
        # a card written in parts: a later block adds what the earlier ones lack
        block, clashes = merge_blocks(block, later)
        if clashes:
            against = [no for no, earlier, _ in candidates[:index] if merge_blocks(earlier, later)[1]]
            errors.append(f"{SOURCE_CONTRACT} {rel}: yaml blocks {', '.join(map(str, against + [block_no]))} disagree "
                          f"on {', '.join(clashes)}; refusing to choose one")
            return None
    persona_src = block["persona"]

    if meta.get("character_id") is not None and meta.get("npc_id") is not None \
            and meta.get("character_id") != meta.get("npc_id"):
        errors.append(f"{SOURCE_CONTRACT} {rel}: character_id and npc_id disagree; refusing to choose one")
    npc_id = meta.get("character_id") if meta.get("character_id") is not None else meta.get("npc_id")
    if npc_id is None:
        errors.append(f"{SEED_REQUIRED} {rel}: npc_id/character_id is missing (Seed requires npc_id)")
    elif not is_seed_name(npc_id):
        errors.append(f"{SEED_REQUIRED} {rel}: npc_id/character_id must be a name "
                      "([A-Za-z][A-Za-z0-9_-]*, at most 64)")
    name = meta.get("name_zh") if meta.get("name_zh") is not None else meta.get("name")
    if not is_text(name):
        errors.append(f"{SEED_REQUIRED} {rel}: name_zh/name is missing (Seed requires name)")
    role = meta.get("role") if meta.get("role") is not None else block.get("role")
    if role is not None and not is_text(role):
        errors.append(f"{SOURCE_CONTRACT} {rel}: role must be text")
    if "is_ai_npc" in meta and not isinstance(meta.get("is_ai_npc"), bool):
        errors.append(f"{SOURCE_CONTRACT} {rel}: is_ai_npc must be true or false")
    if "height_m" in meta and not is_number(meta.get("height_m")):
        errors.append(f"{SOURCE_CONTRACT} {rel}: height_m must be a number")
    if "name_en" in meta and not is_text(meta.get("name_en")):
        errors.append(f"{SOURCE_CONTRACT} {rel}: name_en must be text")

    speech = persona_src.get("speech_style")
    if not is_text(speech):
        errors.append(f"{SEED_REQUIRED} {rel}: persona.speech_style is missing (Seed requires it)")

    ks = persona_src.get("knowledge_scope")
    knows: list[str] = []
    does_not: list[str] = []
    structured_does_not: list[tuple[str, list[str]]] = []
    if isinstance(ks, dict):
        if "knows" in ks:
            explicit_knows = _explicit_text_list(ks.get("knows"), rel, "persona.knowledge_scope.knows", errors)
            knows = explicit_knows or []
        else:
            errors.append(f"{SEED_REQUIRED} {rel}: persona.knowledge_scope.knows is missing (Seed requires it)")
        if "does_not_know" in ks:
            values = _explicit_text_list(ks.get("does_not_know"), rel,
                                         "persona.knowledge_scope.does_not_know", errors)
            if values:
                structured_does_not.append(("knowledge_scope.does_not_know", values))
    elif isinstance(ks, list):
        if ks and all(is_text(x) for x in ks):
            # This is the author's positive knowledge list; never infer does_not_know from it.
            knows = list(ks)
        else:
            errors.append(f"{SOURCE_CONTRACT} {rel}: persona.knowledge_scope list must contain only text")
    elif ks is not None:
        errors.append(f"{SOURCE_CONTRACT} {rel}: persona.knowledge_scope must be a list or "
                      "{knows, does_not_know} mapping")
    if not knows:
        errors.append(f"{SEED_REQUIRED} {rel}: persona.knowledge_scope.knows is missing or empty "
                      "(Seed requires it)")

    for key in ("does_not_know", "knowledge_boundaries", "knowledge_boundary", "unknown_scope"):
        if key == "knowledge_boundary" and isinstance(persona_src.get(key), dict):
            continue                            # tiers of knowledge, not a list: see unaware_lists
        if key in persona_src:
            values = _explicit_text_list(persona_src.get(key), rel, f"persona.{key}", errors)
            if values:
                structured_does_not.append((f"persona.{key}", values))
    # every `unaware` is checked, and used only where the author wrote no does_not_know
    unaware = [(where, _explicit_text_list(raw, rel, where, errors))
               for where, raw in unaware_lists(persona_src, list(parsed_blocks.values()))]
    if not structured_does_not:
        structured_does_not += [(where, values) for where, values in unaware if values]
    if structured_does_not:
        _, first_values = structured_does_not[0]
        if any(values != first_values for _, values in structured_does_not[1:]):
            errors.append(f"{SOURCE_CONTRACT} {rel}: structured does_not_know fields disagree; "
                          "refusing to choose one")
        else:
            does_not = first_values
    else:
        errors.append(f"{SEED_REQUIRED} {rel}: NPC 沒有結構化 knowledge_scope.does_not_know；"
                      "請層主在新格式的 NPC 卡加上這個欄位")

    boundaries: list[str] = []
    if "boundaries" in persona_src:
        raw_boundaries = persona_src.get("boundaries")
        if isinstance(raw_boundaries, list) and all(is_text(x) for x in raw_boundaries):
            boundaries = list(raw_boundaries)
        elif raw_boundaries is not None:
            errors.append(f"{SOURCE_CONTRACT} {rel}: persona.boundaries must be a list of text; "
                          "mapping/structured shapes cannot be converted losslessly")

    routine_src = persona_src.get("daily_routine")
    routine: dict[str, str] = {}
    unmapped_routine: list[dict] = []
    if not isinstance(routine_src, dict) or not routine_src:
        errors.append(f"{SEED_REQUIRED} {rel}: persona.daily_routine is missing "
                      "(Seed requires a non-empty mapping of phase -> text)")
    else:
        for phase, doing in routine_src.items():
            if not isinstance(phase, str) or phase not in SEED_PHASES:
                unmapped_routine.append({"key": phase, "value": doing})
            elif not is_text(doing):
                errors.append(f"{SOURCE_CONTRACT} {rel}: persona.daily_routine.{phase} must be text")
            else:
                routine[phase] = doing
        if not routine:
            errors.append(f"{CONVERTER_LIMIT} {rel}: persona.daily_routine has no entry for a phase of this zone "
                          f"({', '.join(sorted(SEED_PHASES))})")

    values: list[str] = []
    if "values" in persona_src:
        raw_values = persona_src.get("values")
        if isinstance(raw_values, list) and all(is_text(x) for x in raw_values):
            values = list(raw_values)
        elif isinstance(raw_values, str) and is_text(raw_values):
            values = [raw_values]
        else:
            errors.append(f"{SOURCE_CONTRACT} {rel}: persona.values must be a list of text or text; "
                          "mapping/other shapes cannot be converted losslessly")

    aliases: list[str] = []
    if "aliases" in meta:
        if isinstance(meta["aliases"], list) and all(is_text(x) for x in meta["aliases"]):
            aliases = list(meta["aliases"])
        else:
            errors.append(f"{SOURCE_CONTRACT} {rel}: aliases must be a list of text")
    name_en = meta.get("name_en")
    if is_text(name_en) and name_en.strip() != (name.strip() if isinstance(name, str) else "") \
            and name_en not in aliases:
        aliases.append(name_en)

    appears_when = None
    appears_entries: list[tuple[str, object]] = []
    appears_invalid = []
    if "appears_when" in meta:
        appears_entries.append(("frontmatter", meta["appears_when"]))
    for path in _appears_when_paths(meta):
        if path != ("appears_when",):
            appears_invalid.append(("frontmatter", path))
    for no, parsed in parsed_blocks.items():
        label = "yaml_block" if persona_blocks == {no} else f"yaml_block {no}"
        if isinstance(parsed, dict) and "appears_when" in parsed:
            appears_entries.append((label, parsed["appears_when"]))
        allowed = {("appears_when",)}
        if no in persona_blocks:
            allowed.add(("persona", "appears_when"))
            if "appears_when" in parsed["persona"]:
                appears_entries.append(("persona", parsed["persona"]["appears_when"]))
        for path in _appears_when_paths(parsed):
            if path not in allowed:
                appears_invalid.append((label, path))
    for label, path in appears_invalid:
        errors.append(f"{SOURCE_CONTRACT} {rel}: appears_when is only valid at the top level of the frontmatter, "
                      f"the persona block, or a standalone YAML block; found nested at "
                      f"{label}:{'.'.join(path)}")
    appears_sources: list[tuple[str, dict]] = []
    for label, raw_aw in appears_entries:
        normalized = _normalized_appears_when(raw_aw)
        if normalized is None:
            errors.append(f"{SOURCE_CONTRACT} {rel}: {label}.appears_when must be "
                          "{requires_flags: [flag names]}; refusing to drop an invalid explicit condition")
            continue
        appears_sources.append((label, normalized))
    if appears_sources:
        if any(src != appears_sources[0][1] for _, src in appears_sources[1:]):
            errors.append(f"{SOURCE_CONTRACT} {rel}: appears_when fields disagree "
                          f"({', '.join(label for label, _ in appears_sources)}); refusing to choose one")
        else:
            appears_when = appears_sources[0][1]

    extra: dict = {}
    fm_extra = {k: v for k, v in meta.items() if k not in CARD_FRONTMATTER_KEYS}
    if fm_extra:
        extra["frontmatter"] = fm_extra
    block_extra = {k: v for k, v in block.items() if k != "persona"}
    if block_extra:
        extra["yaml_block"] = block_extra
    persona_extra = {k: v for k, v in persona_src.items() if k not in PERSONA_KEYS}
    if isinstance(persona_src.get("knowledge_boundary"), dict):
        persona_extra["knowledge_boundary"] = persona_src["knowledge_boundary"]
    if isinstance(ks, dict):
        ks_extra = {k: v for k, v in ks.items() if k not in ("knows", "does_not_know")}
        if ks_extra:
            persona_extra["knowledge_scope"] = ks_extra
    if persona_extra:
        extra["persona"] = persona_extra
    if unmapped_routine:
        # Converter-owned section outside the author's field namespace; a list keeps the original key/value
        # types (so an integer 1 and the string "1" cannot collide).
        extra.setdefault("unmapped", {})["persona.daily_routine"] = unmapped_routine
    if other_blocks:
        extra["yaml_blocks"] = other_blocks
    if body:
        extra["markdown_body"] = body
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
    if appears_when is not None:
        card["appears_when"] = appears_when
    persona_out: dict = {"speech_style": speech,
                         "knowledge_scope": {"knows": knows, "does_not_know": does_not}}
    if values:
        persona_out["values"] = values
    persona_out["daily_routine"] = routine
    if boundaries:
        persona_out["boundaries"] = boundaries
    card["persona"] = persona_out
    floor.source_paths[rel] = f"{source_of(floor)}/{rel}"
    note = generated_note(f"{source_of(floor)}/{rel}")
    return ("<!-- " + note + " -->\n```yaml\n" + dump_yaml(card) + "```\n").encode()


def map_quest_type(value) -> str | None:
    if not isinstance(value, str):
        return None
    return QUEST_TYPE_MAP.get(value.strip())


def _validate_flag_rules(value, rel: str, errors: list[str]) -> list[str]:
    if not isinstance(value, dict):
        errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules must be a mapping of flag name -> rule")
        return []
    flags = []
    allowed = RULE_SUBFIELDS
    for name, rule in value.items():
        if not is_seed_name(name):
            errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules key {name!r} is not a valid flag name")
        else:
            flags.append(name)
        if not isinstance(rule, dict):
            errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules.{name}: must be a mapping")
            continue
        unknown = sorted(set(rule) - allowed, key=str)
        if unknown:
            errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules.{name}: unknown keys {', '.join(map(str, unknown))}")
        for key in ("requires_flags", "excludes_flags", "phases", "npc_present"):
            if key in rule:
                if not isinstance(rule[key], list) or not all(is_text(x) for x in rule[key]):
                    errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules.{name}.{key}: must be a list of text")
                elif key in ("requires_flags", "excludes_flags") and not all(is_seed_name(x) for x in rule[key]):
                    errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules.{name}.{key}: must contain flag names")
        if "trigger" in rule and not is_text(rule["trigger"]):
            errors.append(f"{SOURCE_CONTRACT} {rel}: flag_rules.{name}.trigger: must be text")
    return flags


def _flag_declaration_line(front_text: str, name: str, from_world_flags_set: bool) -> int | None:
    """Source line of a structured flag declaration, using YAML marks (alias uses point at the alias)."""
    loader = StrictLoader(front_text)
    try:
        root = loader.get_single_node()
        if not isinstance(root, MappingNode):
            return None

        def mark_for(node, parent, role):
            entries = loader.alias_use_marks.get(id(node), [])
            marks = [mark for mark_role, mark, _parent_id in entries if mark_role == role]
            if marks:
                start = getattr(parent.start_mark, "index", 0)
                end = getattr(parent.end_mark, "index", len(front_text))
                inside = [m for m in marks if isinstance(getattr(m, "index", None), int)
                          and start <= m.index <= end]
                if inside:
                    return inside[0]
            return node.start_mark

        wanted = "world_flags_set" if from_world_flags_set else "flag_rules"
        for key_node, value_node in root.value:
            if not isinstance(key_node, ScalarNode) or key_node.value != wanted:
                continue
            if from_world_flags_set and isinstance(value_node, SequenceNode):
                for item in value_node.value:
                    if isinstance(item, ScalarNode) and item.value == name:
                        return _line_from_mark(front_text, mark_for(item, value_node, "sequence"), 2)
            if isinstance(value_node, MappingNode):
                for item_key, _ in value_node.value:
                    if isinstance(item_key, ScalarNode) and item_key.value == name:
                        return _line_from_mark(front_text, mark_for(item_key, value_node, "key"), 2)
        return None
    except Exception:
        return None
    finally:
        loader.dispose()


def convert_quest(floor: Floor, path: Path, errors: list[str], text: str | None = None) -> bytes | None:
    """Turn a floor quests/*.md (frontmatter + body) into a Seed quest file."""
    rel = f"quests/{path.name}"
    if text is None:
        try:
            text = read_text(path)
        except (OSError, ValueError, UnicodeDecodeError) as e:
            detail = e.strerror if isinstance(e, OSError) and e.strerror else (str(e) or type(e).__name__)
            errors.append(f"{CONVERTER_LIMIT} {rel}: cannot be read ({detail})")
            return None
    normalized_text = normalize_newlines(text)
    front, body = split_frontmatter(normalized_text)
    if front is None:
        errors.append(f"{SOURCE_CONTRACT} {rel}: no frontmatter (Seed quests need frontmatter)")
        return None
    body_line_offset = normalized_text[:len(normalized_text) - len(body)].count("\n")
    meta, parse_error = parse_yaml_diag(front, 2)
    if parse_error:
        line = _yaml_error_line(parse_error, 2)
        errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: frontmatter does not parse ({parse_error})")
        return None
    if meta is None:
        meta = {}
    if not isinstance(meta, dict):
        errors.append(f"{SOURCE_CONTRACT} {rel}: frontmatter must be a mapping")
        return None
    bad_rule_field = _first_misplaced_rule_subfield(front)
    if bad_rule_field is not None:
        key, line = bad_rule_field
        errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: quest frontmatter defines rule field {key!r} outside "
                      f"flag_rules.<flag-name>; move it under flag_rules.<flag-name>.{key}")
        return None
    if not _validate_quest_body(body, rel, body_line_offset, errors, meta.get("quest_id")):
        return None

    out_meta: dict = {}
    if "quest_id" in meta:
        qid = meta.get("quest_id")
        if not is_text(qid):
            errors.append(f"{SOURCE_CONTRACT} {rel}: quest_id must be text")
        else:
            out_meta["quest_id"] = qid
    for title_key in ("title_zh", "title", "name_zh", "name"):
        if title_key in meta and not is_text(meta.get(title_key)):
            errors.append(f"{SOURCE_CONTRACT} {rel}: {title_key} must be text")
    title = next((meta[k] for k in ("title_zh", "title", "name_zh", "name") if is_text(meta.get(k))), None)
    if title:
        out_meta["title"] = title

    type_texts = {}
    for candidate in ("quest_type", "type"):
        if candidate in meta:
            if not is_text(meta.get(candidate)):
                errors.append(f"{SOURCE_CONTRACT} {rel}: {candidate} must be text")
            else:
                type_texts[candidate] = meta[candidate]
    type_key = "quest_type" if "quest_type" in meta else ("type" if "type" in meta else None)
    type_raw = meta.get(type_key) if type_key else None
    mapped_type = None
    if "quest_type" in type_texts and "type" in type_texts:
        q_mapped = map_quest_type(type_texts["quest_type"])
        t_mapped = map_quest_type(type_texts["type"])
        if q_mapped is not None and t_mapped is not None and q_mapped != t_mapped:
            errors.append(f"{SOURCE_CONTRACT} {rel}: quest_type {type_texts['quest_type']!r} conflicts with "
                          f"type {type_texts['type']!r} ({q_mapped} vs {t_mapped}); refusing to choose one")
    if type_key and is_text(type_raw):
        mapped_type = map_quest_type(type_raw)
        if mapped_type and not any("conflicts with type" in d for d in errors):
            out_meta["type"] = mapped_type

    env_zone = floor.env.get("zone_id") if isinstance(floor.env, dict) else None
    if "zone_id" in meta:
        qzone = meta.get("zone_id")
        if not is_text(qzone):
            errors.append(f"{SOURCE_CONTRACT} {rel}: zone_id must be text")
        else:
            out_meta["zone_id"] = qzone
            if not is_text(env_zone):
                errors.append(f"{SEED_REQUIRED} {rel}: environment.yaml has no zone_id but this quest states "
                              "zone_id; Seed requires the two to be equal")
            elif qzone != env_zone:
                errors.append(f"{SOURCE_CONTRACT} {rel}: zone_id {qzone!r} does not match "
                              f"environment.yaml zone_id {env_zone!r}; source conflict, refusing to rewrite")
    elif is_text(env_zone):
        out_meta["zone_id"] = env_zone

    if "recommended_level" in meta:
        raw_level = meta.get("recommended_level")
        if is_int(raw_level) and 1 <= raw_level <= 999:
            out_meta["recommended_level"] = raw_level
        elif isinstance(raw_level, str) and re.fullmatch(r"[1-9][0-9]{0,2}", raw_level.strip()):
            out_meta["recommended_level"] = int(raw_level.strip())
        elif not is_quest_level_range(raw_level):     # "17-21": the Seed's quest has one level only; kept in the extras
            errors.append(f"{SOURCE_CONTRACT} {rel}: recommended_level must be an ASCII integer between 1 and 999 "
                          'or a range like "17-21"')
    if "repeatable" in meta:
        if isinstance(meta.get("repeatable"), bool):
            out_meta["repeatable"] = meta["repeatable"]
        else:
            errors.append(f"{SOURCE_CONTRACT} {rel}: repeatable must be true or false")
    if "prerequisites" in meta:
        prereq = meta["prerequisites"]
        if isinstance(prereq, list) and all(is_text(x) for x in prereq):
            out_meta["prerequisites"] = prereq
        else:
            errors.append(f"{SOURCE_CONTRACT} {rel}: prerequisites must be a list of text")

    structured_flag_fields = "world_flags_set" in meta or "flag_rules" in meta
    rule_flags: list[str] = []
    rules_out: dict = {}
    if "flag_rules" in meta:
        rule_flags = _validate_flag_rules(meta["flag_rules"], rel, errors)
        if isinstance(meta["flag_rules"], dict):
            rules_out = dict(meta["flag_rules"])
            out_meta["flag_rules"] = rules_out

    flags: list[str] = []
    if "world_flags_set" in meta:
        raw_flags = meta.get("world_flags_set")
        if isinstance(raw_flags, dict):
            for name, value in raw_flags.items():
                if not isinstance(name, str) or not is_seed_name(name):
                    errors.append(f"{SOURCE_CONTRACT} {rel}: world_flags_set key {name!r} is not a valid flag name")
                elif value is not True:
                    errors.append(f"{SOURCE_CONTRACT} {rel}: world_flags_set.{name} must be true; "
                                  "mappings are not accepted when a value is false or non-boolean "
                                  "(such a value cannot become a true declaration)")
                else:
                    flags.append(name)
        elif not isinstance(raw_flags, list):
            errors.append(f"{SOURCE_CONTRACT} {rel}: world_flags_set must be a list of flag names "
                          "or a mapping of flag name to true")
        else:
            for i, item in enumerate(raw_flags):
                if not isinstance(item, str):
                    errors.append(f"{SOURCE_CONTRACT} {rel}: world_flags_set[{i}] must be a text flag name, "
                                  f"got {type(item).__name__}")
                elif not is_seed_name(item):
                    errors.append(f"{SOURCE_CONTRACT} {rel}: world_flags_set[{i}] is not a valid flag name: {item!r}")
                else:
                    flags.append(item)

    for flag in flags:
        rules_out.setdefault(flag, {})
    if rules_out:
        out_meta["flag_rules"] = rules_out

    structured_flags = set(flags) | set(rule_flags)
    body_matches = list(FLAG_SET.finditer(body))
    body_flags = {match.group(1) for match in body_matches}
    if not structured_flag_fields:
        if body_matches:
            first = body_matches[0]
            line = body_line_offset + body.count("\n", 0, first.start()) + 1
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: body declares world_flag.{first.group(1)} = true but "
                          "quest has no structured world_flags_set/flag_rules; add world_flags_set (structured "
                          "fields are the only accepted source of flag declarations)")
    else:
        extra_flags = body_flags - structured_flags
        if extra_flags:
            match = next(match for match in body_matches if match.group(1) in extra_flags)
            line = body_line_offset + body.count("\n", 0, match.start()) + 1
            errors.append(f"{SOURCE_CONTRACT} {rel}:{line}: raw body world_flag.{match.group(1)} = true is not "
                          f"declared in structured world_flags_set/flag_rules ({sorted(extra_flags)} extra); "
                          "body assignments may only repeat structured declarations")
    declared = structured_flags if structured_flag_fields else set()
    if not declared:
        errors.append(f"{SEED_REQUIRED} {rel}: declares no world flags (Seed requires at least one; provide a "
                      "world_flags_set list or a flag_rules key)")

    floor.source_paths[rel] = f"{source_of(floor)}/{rel}"
    extra: dict = {}
    used = {"quest_id", "title_zh", "title", "name_zh", "name", "quest_type", "type", "prerequisites",
            "world_flags_set", "recommended_level", "repeatable", "flag_rules", "zone_id"}
    fm_extra = {k: v for k, v in meta.items() if k not in used}
    if "recommended_level" in meta and "recommended_level" not in out_meta:
        fm_extra["recommended_level"] = meta["recommended_level"]
    if type_key and not mapped_type and type_raw is not None:
        fm_extra[type_key] = type_raw
    if "type" in type_texts and type_key == "quest_type":
        fm_extra["type"] = type_texts["type"]
    if "quest_type" in type_texts and type_key == "type":
        fm_extra["quest_type"] = type_texts["quest_type"]
    if fm_extra:
        extra["frontmatter"] = fm_extra
    _add_extras(floor, rel, extra)

    if errors:
        return None

    body_out = body
    # Never put the source filename in a quest's generated comment: Seed scans the whole quest body
    # (including HTML comments) for world_flag.<name> = true declarations.
    note = "由 systems/cardinal/convert_floors.py 產生；要修改請改原檔，不要改這裡。"
    out = "---\n" + dump_yaml(out_meta) + "---\n\n<!-- " + note + " -->\n" + body_out
    # Same scan the Seed loader's parse_quest performs: flag_rules keys + FLAG_SET_RE over the whole body.
    seed_flags = set((out_meta.get("flag_rules") or {}).keys()) | set(FLAG_SET.findall(body_out))
    author_declared = declared
    if seed_flags != author_declared:
        extra = sorted(seed_flags - author_declared)
        missing = sorted(author_declared - seed_flags)
        errors.append(f"{SOURCE_CONTRACT} {rel}: Seed would read world flags differently from the author's "
                      f"declarations (extra={extra}, missing={missing}); refusing to output")
        return None
    floor.quest_declared_flags[rel] = set(author_declared)
    return out.encode()


# --------------------------------------------------------------------------------------------------------------------
# The Seed files: one function per file produced.
# --------------------------------------------------------------------------------------------------------------------

def source_of(floor: Floor) -> str:
    """Where a zone comes from, for the notes in the generated files."""
    return f"floors/{floor.parent}/{AREAS_DIR}/{floor.path.name}" if floor.parent else f"floors/{floor.name}"


def generated_note(source: str) -> str:
    return f"由 systems/cardinal/convert_floors.py 從 {source} 產生；要修改請改原檔，不要改這裡。"


def copy_known(value: dict, spec: dict, path: str, dropped: list[str]) -> dict:
    out = {}
    for key, sub in value.items():
        where = f"{path}.{key}" if path else str(key)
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
    return ("---\n" + dump_yaml(meta) + "---\n\n<!-- " + generated_note(f"{source_of(floor)}/README.md") + " -->\n"
            + floor.body)


def _as_dict(value) -> dict:
    return value if isinstance(value, dict) else {}


def make_environment(floor: Floor) -> dict:
    """<out>/zones/<floor>/environment.yaml: the Seed sensory bus."""
    env = _as_dict(floor.env)
    climate, physics = _as_dict(env.get("climate")), _as_dict(env.get("physics"))
    senses = _as_dict(env.get("sensory_details"))
    sound = _as_dict(senses.get("soundscape_layers"))
    base = _as_dict(climate.get("base_temp_c"))
    day, night = base.get("day"), base.get("night")
    wind = _as_dict(climate.get("wind"))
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
    tactile = senses.get("tactile_surfaces")
    for s in tactile if isinstance(tactile, list) else []:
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
    scents = senses.get("olfactory_scents")
    for s in scents if isinstance(scents, list) else []:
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

    def represent_str(self, data):
        # PyYAML writes NEL (U+0085) plain or single-quoted, where reloading folds it to a space and can collide with
        # another key. Double quotes escape it as \N, which reloads as the original character.
        style = '"' if "\x85" in data else None
        return self.represent_scalar("tag:yaml.org,2002:str", data, style=style)


NoAliasDumper.add_representer(str, NoAliasDumper.represent_str)


def dump_yaml(data) -> str:
    return yaml.dump(data, Dumper=NoAliasDumper, allow_unicode=True, sort_keys=False, default_flow_style=False,
                     width=100000)


class UnsafeOutput(Exception):
    pass


class OutputCommitError(Exception):
    pass


@dataclass(frozen=True)
class OutTarget:
    identity: tuple[int, int]
    fingerprint: tuple
    marker: bool


def _dir_identity(path: Path) -> tuple[int, int]:
    st = os.stat(path, follow_symlinks=False)
    if not stat.S_ISDIR(st.st_mode):
        raise UnsafeOutput(f"{path} is not a directory")
    return (st.st_dev, st.st_ino)


def _tree_fingerprint(root: Path) -> tuple:
    """Cheap content/metadata snapshot used to detect files added or changed after validation."""
    items = []

    def on_error(e: OSError) -> None:
        raise e

    for dirpath, dirnames, filenames in os.walk(root, followlinks=False, onerror=on_error):
        dirnames.sort()
        filenames.sort()
        base = Path(dirpath)
        for name in dirnames + filenames:
            child = base / name
            st = os.lstat(child)
            items.append((child.relative_to(root).as_posix(), stat.S_IFMT(st.st_mode), st.st_size,
                          st.st_mtime_ns, st.st_ino))
    items.sort(key=lambda item: item[0])
    return tuple(items)


def _out_target(out: Path, entries: list) -> OutTarget:
    marker = (out / MARKER).is_file() and not (out / MARKER).is_symlink()
    return OutTarget(_dir_identity(out), _tree_fingerprint(out), marker and bool(entries))


def check_out(out: Path, floors_dir: Path, force: bool) -> OutTarget | None:
    """Refuse an --out that is a link, holds a link, lies inside floors/, or is not ours; never modifies it.
    Returns the directory snapshot to re-check before committing, or None when the path does not exist yet."""
    bad_ancestor = _first_symlink_ancestor(out.parent)
    if bad_ancestor:
        raise UnsafeOutput(f"{out}: path has a symlink ancestor {bad_ancestor}")
    if out.is_symlink():
        raise UnsafeOutput(f"{out} is a symbolic link")
    resolved, floors_resolved = out.resolve(), floors_dir.resolve()
    if resolved == floors_resolved or floors_resolved in resolved.parents or resolved in floors_resolved.parents:
        raise UnsafeOutput(f"{out} overlaps the floors directory {floors_dir}")
    if not os.path.lexists(out):
        return None
    if not out.is_dir():
        raise UnsafeOutput(f"{out} exists and is not a directory")

    def on_walk_error(e: OSError) -> None:
        raise UnsafeOutput(f"{out}: cannot be inspected ({e.strerror or type(e).__name__})")

    for dirpath, dirnames, filenames in os.walk(out, onerror=on_walk_error, followlinks=False):
        for name in dirnames + filenames:
            if os.path.islink(os.path.join(dirpath, name)):
                raise UnsafeOutput(f"{os.path.join(dirpath, name)} is a symbolic link; refusing to touch {out}")
    entries = list(out.iterdir())
    if not entries:
        return _out_target(out, entries)
    if not force:
        raise UnsafeOutput(f"{out} is not empty (use --force to replace an earlier output of this converter)")
    if not ((out / MARKER).is_file() and not (out / MARKER).is_symlink()):
        raise UnsafeOutput(f"{out} is not empty and was not created by this converter (no {MARKER}); not touching it")
    return _out_target(out, entries)


def revalidate_out(out: Path, expected: OutTarget | None, floors_dir: Path, force: bool) -> None:
    """Re-check that the output target still matches the exact snapshot validated earlier."""
    if expected is None:
        if os.path.lexists(out):
            raise UnsafeOutput(f"{out} appeared after validation; refusing to replace an unvalidated path")
        return
    if out.is_symlink() or not os.path.lexists(out):
        raise UnsafeOutput(f"{out} disappeared or became a link before replacement")
    current = check_out(out, floors_dir, force)
    if current != expected:
        raise UnsafeOutput(f"{out} changed after validation (identity, contents or marker); refusing to replace it")


def _open_parent_dir(out: Path):
    if not HAVE_DIR_FD:
        return None
    return os.open(out.parent, OPEN_DIR_FLAGS)


def _marker_in_dir(root: Path) -> bool:
    marker = root / MARKER
    return marker.is_file() and not marker.is_symlink()


def _list_dir_fd(fd: int) -> list[str]:
    """The names in an open directory as it is now.

    Some file systems (btrfs) list only what was there when the descriptor was opened; going back to the start makes
    them look again. The staging descriptor is opened while the directory is still empty."""
    os.lseek(fd, 0, os.SEEK_SET)
    return sorted(os.listdir(fd))


def _fd_tree_fingerprint(root_fd: int) -> tuple:
    items = []

    def walk(fd: int, prefix: str) -> None:
        for name in _list_dir_fd(fd):
            st = os.stat(name, dir_fd=fd, follow_symlinks=False)
            rel = f"{prefix}{name}"
            items.append((rel, stat.S_IFMT(st.st_mode), st.st_size, st.st_mtime_ns, st.st_ino))
            if stat.S_ISDIR(st.st_mode):
                child_fd = os.open(name, OPEN_DIR_FLAGS, dir_fd=fd)
                try:
                    walk(child_fd, rel + "/")
                finally:
                    os.close(child_fd)

    walk(root_fd, "")
    items.sort(key=lambda item: item[0])
    return tuple(items)


def _fd_marker(root_fd: int) -> bool:
    try:
        st = os.stat(MARKER, dir_fd=root_fd, follow_symlinks=False)
        return stat.S_ISREG(st.st_mode)
    except OSError:
        return False


def _delete_tree_fd(fd: int) -> None:
    for name in _list_dir_fd(fd):
        st = os.stat(name, dir_fd=fd, follow_symlinks=False)
        if stat.S_ISDIR(st.st_mode):
            child_fd = os.open(name, OPEN_DIR_FLAGS, dir_fd=fd)
            try:
                _delete_tree_fd(child_fd)
            finally:
                os.close(child_fd)
            os.rmdir(name, dir_fd=fd)
        else:
            os.unlink(name, dir_fd=fd)


def _validate_out_snapshot(out: Path, expected: OutTarget | None) -> None:
    if expected is None:
        if os.path.lexists(out):
            raise UnsafeOutput(f"{out} appeared before replacement; refusing to replace an unvalidated path")
        return
    if out.is_symlink() or not os.path.lexists(out):
        raise UnsafeOutput(f"{out} is no longer the validated output directory")
    if _dir_identity(out) != expected.identity:
        raise UnsafeOutput(f"{out} changed identity before replacement")
    if _tree_fingerprint(out) != expected.fingerprint:
        raise UnsafeOutput(f"{out} contents changed before replacement; refusing to replace it")
    if expected.marker and not _marker_in_dir(out):
        raise UnsafeOutput(f"{out} lost its converter marker before replacement")


class PackTransaction:
    """A private mode-0700 transaction directory holding the staging pack and the moved old output."""

    def __init__(self, parent: Path, create_staging: bool = True):
        self.parent = parent
        self.root = Path(tempfile.mkdtemp(prefix=".cardinal-txn-", dir=parent))
        self.parent_fd = None
        self.root_fd = None
        self.staging_fd = None
        self.staging_identity = None
        self.staging_fp = None
        self.backup_fd = None
        self._commit_state = None
        self._commit_context = None
        self.staging_path = self.root / "pack"
        self.backup_path = self.root / "old"
        try:
            try:
                os.chmod(self.root, 0o700)
            except OSError:
                pass
            self.parent_fd = os.open(parent, OPEN_DIR_FLAGS) if HAVE_DIR_FD else None
            self.root_fd = os.open(self.root, OPEN_DIR_FLAGS) if HAVE_DIR_FD else None
            if create_staging:
                if HAVE_DIR_FD and self.root_fd is not None:
                    os.mkdir("pack", 0o700, dir_fd=self.root_fd)
                    self.staging_fd = os.open("pack", OPEN_DIR_FLAGS, dir_fd=self.root_fd)
                else:
                    self.staging_path.mkdir(mode=0o700)
                st = os.fstat(self.staging_fd) if self.staging_fd is not None else os.lstat(self.staging_path)
                self.staging_identity = (st.st_dev, st.st_ino)
        except BaseException:
            warning = self._cleanup_initialization()
            if warning:
                print(f"warning: {warning}", file=sys.stderr)
            raise

    def _cleanup_initialization(self) -> str | None:
        """Undo what this constructor created before failing; return where leftovers remain, if any.

        During construction the staging `pack` directory is necessarily empty, so it is removed with rmdir through
        the already-held root descriptor (never by opening it again, which may fail with EMFILE).
        """
        warnings: list[str] = []
        if self.staging_fd is not None:
            try:
                os.close(self.staging_fd)
            except OSError:
                pass
            self.staging_fd = None
        root_fd, parent_fd = self.root_fd, self.parent_fd
        if root_fd is not None:
            try:
                os.rmdir("pack", dir_fd=root_fd)
            except FileNotFoundError:
                pass
            except OSError as e:
                warnings.append(f"could not remove empty staging directory {self.staging_path} ({e}); "
                                f"left at {self.staging_path}")
            try:
                os.close(root_fd)
            except OSError:
                pass
            self.root_fd = None
            try:
                if parent_fd is not None:
                    os.rmdir(self.root.name, dir_fd=parent_fd)
                else:
                    self.root.rmdir()
            except FileNotFoundError:
                pass
            except OSError as e:
                warnings.append(f"could not remove transaction directory {self.root} ({e}); left at {self.root}")
        else:
            for path in (self.staging_path, self.root):
                try:
                    os.rmdir(path)
                except FileNotFoundError:
                    pass
                except OSError as e:
                    warnings.append(f"could not remove {path} ({e}); left at {path}")
        if parent_fd is not None:
            try:
                os.close(parent_fd)
            except OSError:
                pass
            self.parent_fd = None
        return "; ".join(warnings) if warnings else None

    def adopt_path(self, temp: Path) -> None:
        if HAVE_DIR_FD and self.root_fd is not None and temp.parent.resolve() == self.parent.resolve():
            os.replace(temp.name, "pack", src_dir_fd=self.parent_fd, dst_dir_fd=self.root_fd)
            self.staging_fd = os.open("pack", OPEN_DIR_FLAGS, dir_fd=self.root_fd)
        else:
            os.replace(temp, self.staging_path)
            if HAVE_DIR_FD and self.root_fd is not None:
                self.staging_fd = os.open("pack", OPEN_DIR_FLAGS, dir_fd=self.root_fd)
        st = os.fstat(self.staging_fd) if self.staging_fd is not None else os.lstat(self.staging_path)
        self.staging_identity = (st.st_dev, st.st_ino)

    def snapshot_staging(self) -> None:
        if HAVE_DIR_FD and self.staging_fd is not None:
            st = os.fstat(self.staging_fd)
            if (st.st_dev, st.st_ino) != self.staging_identity:
                raise UnsafeOutput("staging directory identity changed while building")
            st2 = os.stat("pack", dir_fd=self.root_fd, follow_symlinks=False)
            if not stat.S_ISDIR(st2.st_mode) or (st2.st_dev, st2.st_ino) != self.staging_identity:
                raise UnsafeOutput("staging directory was replaced before audit")
            self.staging_fp = _fd_tree_fingerprint(self.staging_fd)
        else:
            st = os.lstat(self.staging_path)
            if not stat.S_ISDIR(st.st_mode) or (st.st_dev, st.st_ino) != self.staging_identity:
                raise UnsafeOutput("staging directory was replaced before audit")
            self.staging_fp = _tree_fingerprint(self.staging_path)

    def verify_staging(self) -> None:
        if HAVE_DIR_FD and self.staging_fd is not None:
            st = os.fstat(self.staging_fd)
            if (st.st_dev, st.st_ino) != self.staging_identity:
                raise UnsafeOutput("temporary pack descriptor no longer matches the audited staging directory")
            try:
                st2 = os.stat("pack", dir_fd=self.root_fd, follow_symlinks=False)
            except OSError as e:
                raise UnsafeOutput(f"temporary pack path cannot be verified ({e.strerror or type(e).__name__})") from e
            if not stat.S_ISDIR(st2.st_mode) or (st2.st_dev, st2.st_ino) != self.staging_identity:
                raise UnsafeOutput("temporary pack was replaced after audit; refusing to commit")
            if self.staging_fp is not None and _fd_tree_fingerprint(self.staging_fd) != self.staging_fp:
                raise UnsafeOutput("temporary pack contents changed after audit; refusing to commit")
        else:
            st = os.lstat(self.staging_path)
            if not stat.S_ISDIR(st.st_mode) or (st.st_dev, st.st_ino) != self.staging_identity:
                raise UnsafeOutput("temporary pack was replaced after audit; refusing to commit")
            if self.staging_fp is not None and _tree_fingerprint(self.staging_path) != self.staging_fp:
                raise UnsafeOutput("temporary pack contents changed after audit; refusing to commit")

    def _staging_path_identity(self):
        if HAVE_DIR_FD and self.root_fd is not None:
            st = os.stat("pack", dir_fd=self.root_fd, follow_symlinks=False)
        else:
            st = os.lstat(self.staging_path)
        return (st.st_dev, st.st_ino), stat.S_ISDIR(st.st_mode)

    def _remove_known_staging(self) -> str | None:
        """Clean staging only if it is still the exact object created here; never remove a replacement."""
        try:
            identity, is_dir = self._staging_path_identity()
        except OSError as e:
            return f"staging cleanup skipped: cannot inspect temporary pack ({e.strerror or type(e).__name__})"
        if not is_dir or identity != self.staging_identity:
            return f"staging cleanup skipped: temporary pack was replaced and left at {self.staging_path}"
        if self.staging_fp is not None:
            current_fp = _fd_tree_fingerprint(self.staging_fd) if HAVE_DIR_FD and self.staging_fd is not None \
                else _tree_fingerprint(self.staging_path)
            if current_fp != self.staging_fp:
                return f"staging cleanup skipped: temporary pack contents changed and were left at {self.staging_path}"
        try:
            if HAVE_DIR_FD and self.staging_fd is not None:
                _delete_tree_fd(self.staging_fd)
                os.rmdir("pack", dir_fd=self.root_fd)
            else:
                shutil.rmtree(self.staging_path)
        except OSError as e:
            return f"staging cleanup failed: {e}; left at {self.staging_path}"
        return None

    def _remove_backup_safely(self, backup_fp: tuple) -> str | None:
        """Delete the moved old output only after re-checking the exact inode and contents at cleanup time."""
        try:
            if HAVE_DIR_FD and self.root_fd is not None:
                st, err = self._backup_stat_detail()
                if err is not None:
                    return (f"new output is active at {self._out}; backup at {self.backup_path} cannot be verified: "
                            f"{err}")
                if st is None:
                    return (f"new output is active at {self._out}; backup is missing at {self.backup_path}")
                if not stat.S_ISDIR(st.st_mode) or (st.st_dev, st.st_ino) != self._backup_identity:
                    return (f"new output is active at {self._out}; backup changed after verification and was left "
                            f"untouched at {self.backup_path}")
                if self.backup_fd is not None:
                    fst = os.fstat(self.backup_fd)
                    if (fst.st_dev, fst.st_ino) != self._backup_identity:
                        return (f"new output is active at {self._out}; backup descriptor changed and was left "
                                f"untouched at {self.backup_path}")
                    if _fd_tree_fingerprint(self.backup_fd) != backup_fp:
                        return (f"new output is active at {self._out}; backup contents changed after verification "
                                f"and were left untouched at {self.backup_path}")
                # Re-stat the path immediately before deleting via the held descriptor.
                st2, err2 = self._backup_stat_detail()
                if err2 is not None:
                    return (f"new output is active at {self._out}; backup at {self.backup_path} cannot be verified "
                            f"before cleanup: {err2}")
                if st2 is None:
                    return (f"new output is active at {self._out}; backup is missing at {self.backup_path} before "
                            f"cleanup")
                if (st2.st_dev, st2.st_ino) != self._backup_identity:
                    return (f"new output is active at {self._out}; backup path changed before cleanup and was "
                            f"left untouched at {self.backup_path}")
                _delete_tree_fd(self.backup_fd)
                st3, err3 = self._backup_stat_detail()
                if err3 is not None:
                    return (f"new output is active at {self._out}; backup cleanup at {self.backup_path} cannot be "
                            f"verified: {err3}")
                if st3 is not None and (st3.st_dev, st3.st_ino) != self._backup_identity:
                    return (f"new output is active at {self._out}; backup path was replaced during cleanup and "
                            f"the replacement was left untouched at {self.backup_path}")
                if st3 is not None:
                    os.rmdir("old", dir_fd=self.root_fd)
            else:
                st, err = self._backup_stat_detail()
                if err is not None:
                    return (f"new output is active at {self._out}; backup at {self.backup_path} cannot be verified: "
                            f"{err}")
                if st is None:
                    return (f"new output is active at {self._out}; backup is missing at {self.backup_path}")
                if not stat.S_ISDIR(st.st_mode) or (st.st_dev, st.st_ino) != self._backup_identity:
                    return (f"new output is active at {self._out}; backup changed after verification and was left "
                            f"untouched at {self.backup_path}")
                if _tree_fingerprint(self.backup_path) != backup_fp:
                    return (f"new output is active at {self._out}; backup contents changed after verification "
                            f"and were left untouched at {self.backup_path}")
                shutil.rmtree(self.backup_path)
        except OSError as e:
            return (f"new output is active at {self._out}, but the old-output backup could not be removed and "
                    f"remains at {self.backup_path}: {e}")
        return None

    def _backup_stat_detail(self):
        """Return (stat, error). Stat None with error None means confirmed absent (ENOENT)."""
        try:
            if HAVE_DIR_FD and self.root_fd is not None:
                return os.stat("old", dir_fd=self.root_fd, follow_symlinks=False), None
            return os.lstat(self.backup_path), None
        except FileNotFoundError:
            return None, None
        except OSError as e:
            return None, e

    def _out_path_identity_detail(self, out: Path):
        """Return (identity, error). Identity None with error None means confirmed absent."""
        try:
            if HAVE_DIR_FD and self.parent_fd is not None:
                st = os.stat(out.name, dir_fd=self.parent_fd, follow_symlinks=False)
            else:
                st = os.lstat(out)
        except FileNotFoundError:
            return None, None
        except OSError as e:
            return None, e
        return ((st.st_dev, st.st_ino) if stat.S_ISDIR(st.st_mode) else None), None

    def _backup_path_identity_detail(self):
        """Return (identity, error). Identity None with error None means confirmed absent."""
        st, err = self._backup_stat_detail()
        if err is not None or st is None:
            return None, err
        return ((st.st_dev, st.st_ino) if stat.S_ISDIR(st.st_mode) else None), None

    def _out_path_identity(self, out: Path):
        return self._out_path_identity_detail(out)[0]

    def _backup_path_identity(self):
        return self._backup_path_identity_detail()[0]

    @property
    def installed(self) -> bool:
        return self._commit_state is not None

    def _mark_installed(self, out: Path, had_backup: bool, status: str | None = None) -> None:
        """Atomically record installation and backup state in one tuple assignment."""
        self._commit_state = (out, had_backup, status if status is not None else
                              ("pending" if had_backup else "none"))

    def _update_backup_status(self, status: str) -> None:
        if self._commit_state is None:
            return
        out, had_backup, _ = self._commit_state
        self._commit_state = (out, had_backup, status)

    def _recover_commit_state(self):
        """After a rename, recover the actual commit state from inode identities when the state write was interrupted."""
        context = self._commit_context
        if context is None:
            return None
        out, had_backup, expected_identity = context
        if self._out_path_identity(out) != self.staging_identity:
            return None
        if not had_backup:
            self._commit_state = (out, False, "none")
            return self._commit_state
        backup_id, backup_err = self._backup_path_identity_detail()
        if backup_err is not None:
            status = f"backup cannot be verified at {self.backup_path}: {backup_err}"
        elif backup_id is None:
            status = "removed"
        elif expected_identity is not None and backup_id == expected_identity:
            status = "pending"
        else:
            status = f"backup changed at {self.backup_path}"
        self._commit_state = (out, True, status)
        return self._commit_state

    def active_output_status(self) -> str:
        state = self._commit_state or self._recover_commit_state()
        if state is None:
            return ""
        out, had_backup, status = state
        if not had_backup:
            return f"new output is active at {out}; there is no old-output backup"
        if status == "removed":
            return f"new output is active at {out}; old-output backup was removed"
        if status == "pending":
            backup_id, backup_err = self._backup_path_identity_detail()
            expected_identity = self._commit_context[2] if self._commit_context else None
            if backup_err is not None:
                return (f"new output is active at {out}; old-output backup cannot be verified at "
                        f"{self.backup_path}: {backup_err}")
            if backup_id is not None and backup_id == expected_identity:
                return f"new output is active at {out}; old-output backup remains at {self.backup_path}"
            if backup_id is None:
                return f"new output is active at {out}; old-output backup was removed"
            return f"new output is active at {out}; old-output backup is unclear at {self.backup_path}"
        return f"new output is active at {out}; old-output backup remains: {status}"

    def interrupt_status(self) -> str:
        """State after an interrupt, checking both output and backup inodes even during rollback."""
        active = self.active_output_status()
        if active:
            return active
        context = self._commit_context
        if context is None:
            return ""
        out, had_backup, expected_identity = context
        out_id, out_err = self._out_path_identity_detail(out)
        backup_id, backup_err = self._backup_path_identity_detail()
        if out_err is not None or backup_err is not None:
            parts = []
            if out_err is not None:
                parts.append(f"out={out} cannot be verified ({out_err})")
            else:
                parts.append(f"out={out} identity={out_id!r}")
            if backup_err is not None:
                parts.append(f"backup={self.backup_path} cannot be verified ({backup_err})")
            else:
                parts.append(f"backup={self.backup_path} identity={backup_id!r}")
            return "output transaction state cannot be verified; " + ", ".join(parts)
        if had_backup:
            if out_id == expected_identity:
                return f"existing output is unchanged at {out}"
            if out_id is None and backup_id == expected_identity:
                return f"old output remains at backup {self.backup_path}; {out} does not exist"
            if out_id is None and backup_id is None:
                return f"old output and backup are both missing at {out} and {self.backup_path}"
            return (f"output transaction state is incomplete; out={out} identity={out_id!r}, "
                    f"backup={self.backup_path} identity={backup_id!r}")
        if out_id is None:
            return f"{out} was not created; there is no old-output backup"
        return f"unexpected output at {out}; there is no old-output backup"

    def commit(self, out: Path, expected: OutTarget | None):
        self._out = out
        self._commit_context = (out, expected is not None, expected.identity if expected is not None else None)
        self.verify_staging()
        _validate_out_snapshot(out, expected)
        if expected is None:
            try:
                try:
                    if HAVE_DIR_FD and self.parent_fd is not None and self.root_fd is not None:
                        os.replace("pack", out.name, src_dir_fd=self.root_fd, dst_dir_fd=self.parent_fd)
                    else:
                        os.replace(self.staging_path, out)
                except OSError as e:
                    raise OutputCommitError(f"could not install new output: {e}; existing output is unchanged") from e
                self._mark_installed(out, had_backup=False)
            except BaseException as exc:
                if self.installed:
                    raise
                out_id, out_err = self._out_path_identity_detail(out)
                if out_id == self.staging_identity:
                    self._mark_installed(out, had_backup=False)
                    try:
                        self._close_success(no_backup=True)
                    except BaseException:
                        pass
                    raise OutputCommitError(
                        f"new output is active at {out}; the first-install rename completed before the interruption "
                        f"({exc}); there is no old-output backup") from exc
                if out_err is not None:
                    raise OutputCommitError(
                        f"new output at {out} cannot be verified after the first-install interruption: {out_err}; "
                        f"rename outcome is unknown ({exc})") from exc
                if out_id is not None:
                    raise OutputCommitError(
                        f"new output at {out} cannot be verified after the first-install interruption: "
                        f"path has unexpected identity {out_id!r} (staging {self.staging_identity!r}); "
                        f"rename outcome is unknown ({exc})") from exc
                detail = str(exc)
                if "could not install new output" not in detail:
                    detail = f"could not install new output: {exc}"
                raise OutputCommitError(f"{detail}; {out} was not created") from exc
            try:
                return self._close_success(no_backup=True)
            except BaseException as exc:
                raise OutputCommitError(f"new output is active at {out}; there is no old-output backup; "
                                        f"transaction cleanup was interrupted ({exc})") from exc

        backup_name = "old"
        self._backup_identity = expected.identity
        try:
            try:
                if HAVE_DIR_FD and self.parent_fd is not None and self.root_fd is not None:
                    os.replace(out.name, backup_name, src_dir_fd=self.parent_fd, dst_dir_fd=self.root_fd)
                else:
                    os.replace(out, self.backup_path)
            except OSError as e:
                raise OutputCommitError(f"could not move existing output aside: {e}") from e

            try:
                if HAVE_DIR_FD and self.root_fd is not None:
                    self.backup_fd = os.open(backup_name, OPEN_DIR_FLAGS, dir_fd=self.root_fd)
                    st = os.fstat(self.backup_fd)
                    ident = (st.st_dev, st.st_ino)
                    marker = _fd_marker(self.backup_fd)
                    fp = _fd_tree_fingerprint(self.backup_fd)
                    is_dir = stat.S_ISDIR(st.st_mode)
                else:
                    st = os.lstat(self.backup_path)
                    ident = (st.st_dev, st.st_ino)
                    marker = _marker_in_dir(self.backup_path)
                    fp = _tree_fingerprint(self.backup_path)
                    is_dir = stat.S_ISDIR(st.st_mode)
            except OSError as e:
                raise OutputCommitError(f"cannot inspect moved old output: {e}") from e
            mismatch = None
            if not is_dir or ident != expected.identity:
                mismatch = "moved object identity does not match the validated target"
            elif expected.marker and not marker:
                mismatch = "moved object lost its converter marker"
            elif fp != expected.fingerprint:
                mismatch = "moved object contents changed after validation"
            if mismatch:
                raise OutputCommitError(f"post-move verification failed ({mismatch})")

            self.verify_staging()
            try:
                if HAVE_DIR_FD and self.parent_fd is not None and self.root_fd is not None:
                    os.replace("pack", out.name, src_dir_fd=self.root_fd, dst_dir_fd=self.parent_fd)
                else:
                    os.replace(self.staging_path, out)
            except OSError as e:
                raise OutputCommitError(f"could not install new output: {e}") from e
            self._mark_installed(out, had_backup=True)
        except BaseException as exc:
            if self.installed:
                raise
            out_id, out_err = self._out_path_identity_detail(out)
            backup_id, backup_err = self._backup_path_identity_detail()
            if out_id == self.staging_identity:
                self._mark_installed(out, had_backup=True)
                raise OutputCommitError(
                    f"new output is active at {out}; old output backup remains at {self.backup_path}; "
                    f"interrupted before backup cleanup ({exc})") from exc
            if out_id == expected.identity:
                detail = str(exc)
                if f"{out} is unchanged" not in detail:
                    detail += f"; {out} is unchanged"
                raise OutputCommitError(detail) from exc
            if backup_id == expected.identity:
                self._restore_backup(out)       # converts restore failure into a backup-location error
                if isinstance(exc, KeyboardInterrupt):
                    raise
                detail = str(exc)
                if "old output restored" not in detail:
                    detail += "; old output restored"
                raise OutputCommitError(detail) from exc
            raise OutputCommitError(
                f"cannot determine transaction state after {exc}; out identity={out_id!r}, "
                f"backup identity={backup_id!r}, expected={expected.identity!r}, "
                f"staging={self.staging_identity!r}; backup path {self.backup_path}"
                + (f"; out query error: {out_err}" if out_err is not None else "")
                + (f"; backup query error: {backup_err}" if backup_err is not None else "")) from exc

        try:
            warning = self._remove_backup_safely(fp)
        except BaseException as exc:
            self._mark_installed(out, had_backup=True)
            backup_id, backup_err = self._backup_path_identity_detail()
            if backup_id is not None:
                backup_state = f"backup may be partially removed at {self.backup_path}"
                self._update_backup_status(backup_state)
            elif backup_err is not None:
                backup_state = f"backup cannot be verified at {self.backup_path}: {backup_err}"
                self._update_backup_status(backup_state)
            else:
                backup_state = f"backup was already removed (expected location {self.backup_path})"
                self._update_backup_status("removed")
            raise OutputCommitError(
                f"new output is active at {out}; old-output backup cleanup was interrupted ({exc}); {backup_state}"
            ) from exc
        self._update_backup_status("removed" if warning is None else warning)
        try:
            try:
                if HAVE_DIR_FD and self.root_fd is not None and warning is None:
                    try:
                        os.rmdir(self.root.name, dir_fd=self.parent_fd)
                    except OSError:
                        pass
                elif warning is None:
                    try:
                        self.root.rmdir()
                    except OSError:
                        pass
            finally:
                self._close_fds(keep_root=warning is not None)
        except BaseException as exc:
            backup_state = ("old-output backup was removed" if warning is None
                            else f"old-output backup remains at {self.backup_path} ({warning})")
            raise OutputCommitError(f"new output is active at {out}; {backup_state}; transaction cleanup was "
                                    f"interrupted ({exc})") from exc
        return warning

    def _restore_backup(self, out: Path) -> None:
        try:
            if HAVE_DIR_FD and self.parent_fd is not None and self.root_fd is not None:
                os.replace("old", out.name, src_dir_fd=self.root_fd, dst_dir_fd=self.parent_fd)
            else:
                os.replace(self.backup_path, out)
        except OSError as e:
            raise OutputCommitError(f"safe restore failed: {e}; the old output remains at {self.backup_path}") from e

    def _close_fds(self, keep_root: bool = False) -> None:
        for attr in ("staging_fd", "backup_fd", "root_fd", "parent_fd"):
            fd = getattr(self, attr, None)
            if fd is not None:
                try:
                    os.close(fd)
                except OSError:
                    pass
                setattr(self, attr, None)

    def _close_success(self, no_backup: bool = False) -> None:
        if no_backup:
            try:
                if HAVE_DIR_FD and self.root_fd is not None and self.parent_fd is not None:
                    try:
                        os.rmdir(self.root.name, dir_fd=self.parent_fd)
                    except OSError:
                        pass
                else:
                    try:
                        self.root.rmdir()
                    except OSError:
                        pass
            finally:
                self._close_fds()
        return None

    def cleanup_failed(self) -> str | None:
        """Clean only objects that still belong to this transaction; never delete replacements."""
        warnings = []
        if not self.installed and self.staging_identity is not None:
            warning = self._remove_known_staging()
            if warning:
                warnings.append(warning)
        try:
            if HAVE_DIR_FD and self.root_fd is not None and self.parent_fd is not None:
                os.rmdir(self.root.name, dir_fd=self.parent_fd)
            else:
                self.root.rmdir()
        except OSError:
            pass
        self._close_fds()
        return "; ".join(warnings) if warnings else None


def replace_out(temp: Path, out: Path, expected: OutTarget | None):
    """Compatibility helper for callers that already built a temp pack directory."""
    _validate_out_snapshot(out, expected)
    txn = PackTransaction(out.parent, create_staging=False)
    try:
        txn.adopt_path(temp)
        txn.snapshot_staging()
        return txn.commit(out, expected)
    except Exception:
        txn.cleanup_failed()
        raise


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


def verify_pack_layout(out: Path) -> None:
    """Only the generated root manifest may exist (case-insensitively) in the temporary pack."""
    manifests = sorted(p.relative_to(out).as_posix()
                       for p in out.rglob("*") if p.name.casefold() == "world-pack.yaml")
    if manifests != ["world-pack.yaml"]:
        raise UnsafeOutput(f"generated pack has unexpected manifest paths: {manifests}; nothing replaced")


def build_files(manifest: dict, floors: list[Floor]) -> dict[str, bytes]:
    """Every output file (relative path -> bytes), for the floors that convert. Same input, same bytes."""
    files: dict[str, bytes] = {MARKER: MARKER_TEXT.encode()}
    pack, _ = make_world_pack(manifest)
    files["world-pack.yaml"] = ("# " + generated_note("world-pack.yaml") + "\n" + dump_yaml(pack)).encode()
    for floor in floors:
        zone = f"zones/{floor.name}"
        files[f"{zone}/README.md"] = make_zone_readme(floor).encode()
        files[f"{zone}/environment.yaml"] = ("# " + generated_note(f"{source_of(floor)}/environment.yaml") + "\n"
                                             + dump_yaml(make_environment(floor))).encode()
        for name, data in floor.passthrough.items():
            files[f"{zone}/{name}"] = data
        for rel, data in floor.generated_npcs.items():
            files[f"{zone}/{rel}"] = data
        for rel, data in floor.generated_quests.items():
            files[f"{zone}/{rel}"] = data
        for rel, data in floor.preserved.items():
            files[f"{zone}/{rel}"] = data
        if floor.extra_fields or floor.preserved or floor.source_paths:
            extra = {
                "source_floor": floor.name,
                "preserved_files": sorted(floor.preserved),
                "source_paths": {k: floor.source_paths[k] for k in sorted(floor.source_paths)},
                "extra_fields": {k: floor.extra_fields[k] for k in sorted(floor.extra_fields)},
            }
            files[f"{zone}/cardinal-extras.yaml"] = (
                "# " + generated_note(source_of(floor)) + " 未被 Seed 讀取的檔案與欄位，原樣保留。\n"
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


def seed_audit(out: Path, sdk: Path, expected_identity: tuple[int, int] | None = None,
               expected_quest_flags: dict[str, dict[str, set[str]]] | None = None):
    """Run the SDK's strict audit on the pack in `out`; returns (code, text).

    `expected_identity` must equal the identity of the PackRoot the audit actually opened (so the audited directory
    is the transaction's staging directory, not a replacement at the same path); the same handle is used throughout.
    `expected_quest_flags` is then compared with the flags the Seed loader reads from each quest.
    """
    for src in sorted((sdk / "sdk" / "python").glob("*/src")):
        if str(src) not in sys.path:
            sys.path.insert(0, str(src))
    from theseed.fs import PackRoot
    from theseed.pack import audit, load_zone
    with PackRoot.open(str(out)) as root:
        if expected_identity is not None and root.identity() != expected_identity:
            raise UnsafeOutput(f"Seed audit opened a different directory than the transaction staging "
                               f"({root.identity()!r} != {expected_identity!r}); refusing to audit or commit")
        report = audit(root, strict=True)
        if report.code == 0 and expected_quest_flags is not None:
            for floor_name, expected in expected_quest_flags.items():
                try:
                    zone = load_zone(root, f"zones/{floor_name}")
                except Exception as e:
                    raise UnsafeOutput(f"Seed could not reload zones/{floor_name} to verify flag declarations: {e}") from e
                actual = {f"quests/{quest.path.name}": set(quest.flags) for quest in zone.quests}
                expected_clean = {rel: set(names) for rel, names in expected.items()}
                if actual != expected_clean:
                    parts = []
                    for rel in sorted(set(actual) | set(expected_clean)):
                        got, want = actual.get(rel, set()), expected_clean.get(rel, set())
                        if got != want:
                            parts.append(f"{rel} (extra={sorted(got - want)}, missing={sorted(want - got)})")
                    raise UnsafeOutput(f"Seed flag scan in zones/{floor_name} differs from the author's "
                                       f"declarations: {'; '.join(parts)}")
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
    if any(part == ".." for part in out.parts):
        print("error: --out must not contain '..' path components", file=sys.stderr)
        return 2
    sdk = None
    if not args.no_audit:
        sdk = find_seed_sdk(args.seed_sdk)
        if sdk is None:
            print("error: The Seed SDK not found: pass --seed-sdk PATH or set SEED_SDK (or use --no-audit)",
                  file=sys.stderr)
            return 2
    for name in args.only:
        if ".." in Path(name).parts:
            print(f"error: --only path {name!r} must not contain '..' path components", file=sys.stderr)
            return 2
        if not FLOOR_DIR.match(name):
            print(f"error: {name!r} is not a floor directory name (floor-NNN)", file=sys.stderr)
            return 2
    if ".." in floors_dir.parts:
        print(f"error: --floors path {floors_dir} must not contain '..' path components", file=sys.stderr)
        return 2
    bad_source_ancestor = _first_symlink_ancestor(floors_dir)
    if bad_source_ancestor:
        print(f"error: --floors path has a symlink ancestor: {bad_source_ancestor}", file=sys.stderr)
        return 2
    bad_source_reparse = _first_reparse_point(floors_dir)
    if bad_source_reparse:
        print(f"error: --floors path has a reparse point/junction: {bad_source_reparse}", file=sys.stderr)
        return 2
    manifest_path = floors_dir.parent / "world-pack.yaml"
    try:
        manifest_text = read_text(manifest_path)
    except (OSError, ValueError, UnicodeDecodeError) as e:
        detail = e.strerror if isinstance(e, OSError) and e.strerror else (str(e) or type(e).__name__)
        print(f"error: {manifest_path} cannot be read ({detail})", file=sys.stderr)
        return 2
    manifest, manifest_parse_error = parse_yaml_diag(manifest_text)
    if manifest_parse_error:
        print(f"error: {manifest_path} cannot be parsed ({manifest_parse_error})", file=sys.stderr)
        return 2
    if not isinstance(manifest, dict):
        print(f"error: {manifest_path} is not a mapping", file=sys.stderr)
        return 2
    _, unknown = make_world_pack(manifest)
    if unknown:
        print(f"{SOURCE_CONTRACT} world-pack.yaml: keys not in the reference format: {', '.join(unknown)}; "
              "nothing written")
        return 1

    print("SAO floor converter (The Seed zone format; extras preserved and listed)")
    floors = [zone for name in dict.fromkeys(args.only) for zone in read_floors(floors_dir / name, floors_dir)]
    refuse_shared_ids(floors)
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
        if f.notes:
            print(f"  notes ({len(f.notes)}; only said here):")
            for note in f.notes:
                print(f"    - {note}")
    if len(good) != len(floors) or not good:
        print("\nNo output written: at least one requested floor was refused; existing output (if any) is unchanged.")
        return 1

    txn: PackTransaction | None = None
    try:
        try:
            out_identity = check_out(out, floors_dir, args.force)
            files = build_files(manifest, good)
            out.parent.mkdir(parents=True, exist_ok=True)
            revalidate_out(out, out_identity, floors_dir, args.force)
            txn = PackTransaction(out.parent)
            for rel, data in files.items():
                write_file(txn.staging_path, rel, data)
            verify_pack_layout(txn.staging_path)
            txn.snapshot_staging()
        except (UnsafeOutput, OSError, ValueError, KeyError, TypeError, AttributeError) as e:
            print(f"error: {e}", file=sys.stderr)
            return 2

        if sdk is None:
            revalidate_out(out, out_identity, floors_dir, args.force)
            txn.verify_staging()
            try:
                warning = txn.commit(out, out_identity)
            except OutputCommitError as e:
                print(f"error: {e}", file=sys.stderr)
                return 2
            print("\nSeed audit: not run (--no-audit); `seed audit --strict` is the judge.")
            if warning:
                print(f"warning: {warning}", file=sys.stderr)
            return 0

        expected_flags = {f.name: f.quest_declared_flags for f in good}
        audit_code, text = seed_audit(txn.staging_path, sdk, txn.staging_identity, expected_flags)
        if audit_code != 0:
            print("\nSeed audit (strict): FAILED\n")
            print(text.rstrip())
            print("\nOutput not replaced: strict audit failed; existing output (if any) is unchanged.")
            return 1
        txn.verify_staging()
        revalidate_out(out, out_identity, floors_dir, args.force)
        txn.verify_staging()
        try:
            warning = txn.commit(out, out_identity)
        except OutputCommitError as e:
            print(f"error: {e}", file=sys.stderr)
            return 2
        print("\nSeed audit (strict): passed\n")
        print(text.rstrip())
        if warning:
            print(f"warning: {warning}", file=sys.stderr)
        return 0
    except KeyboardInterrupt:
        status = txn.interrupt_status() if txn is not None else ""
        if status:
            print(f"error: interrupted; {status}", file=sys.stderr)
        else:
            print("error: interrupted before the output transaction finished", file=sys.stderr)
        return 130
    except (UnsafeOutput, OSError) as e:
        status = txn.interrupt_status() if txn is not None else ""
        if status:
            print(f"error: {e}; {status}", file=sys.stderr)
        else:
            print(f"error: {e}", file=sys.stderr)
        return 2
    finally:
        if txn is not None:
            warning = txn.cleanup_failed()
            if warning:
                print(f"warning: {warning}", file=sys.stderr)


if __name__ == "__main__":
    sys.exit(main())
