#!/usr/bin/env python3
"""
Lightweight zero-dependency validator for the SAO 100 Floors repository.
Checks:
  1. Floor directory naming (`floors/floor-001` .. `floors/floor-100`)
  2. Presence of README.md with YAML frontmatter and required keys
  3. Basic structure of environment.yaml when present
  4. Consistency of floors/INDEX.md covering all 100 floors
  5. INDEX status/type enums, diameter values, and directory-link consistency
  6. Frontmatter completeness (template keys), status enum, and value types
  7. environment.yaml identity keys, floor match, and basic numeric ranges
  8. Embedded ```yaml persona blocks inside npcs/*.md (syntax & indentation)
  9. Progression curve check against systems/progression-curve.yaml (RFC-0003:
     non-blocking [WARN] by default; --strict-progression turns warnings into errors)
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

try:
    import yaml as _pyyaml  # Optional: full YAML parsing when available
except ImportError:
    _pyyaml = None

ROOT = Path(__file__).resolve().parent.parent
FLOORS_DIR = ROOT / "floors"
INDEX_FILE = FLOORS_DIR / "INDEX.md"
PROGRESSION_FILE = ROOT / "systems" / "progression-curve.yaml"

FLOOR_DIR_PATTERN = re.compile(r"^floor-(\d{3})$")
# Keys from templates/floor-template.md; every merged floor already carries all of them.
REQUIRED_FLOOR_KEYS = {
    "floor", "name_zh", "name_en", "status", "floor_keeper", "canon_anchor",
    "diameter_km", "recommended_level", "biome", "ai_assisted", "ai_role",
}
# Status enum documented in templates/floor-template.md & AINCRAD_GOLD_STANDARD.md.
FLOOR_STATUSES = {"open", "claimed", "draft", "review", "beta3d", "complete"}
# INDEX legend values (floors/INDEX.md 五階精雕段位圖例).
INDEX_STATUSES = {
    "⬜ 待認領", "🤝 開放認領共創", "🟡 建設中", "🟡 示範樣板",
    "🔵 審核中", "🔵 規格完備", "🟣 3D 實機演進中", "🟢 已完工", "🟢 攻略級完工"
}
MAX_EXCLUSIVE_INCOMPLETE_FLOORS = 3
# Legacy grandfathering so existing contributors with 4 pre-rule floors aren't blocked on main,
# while strictly preventing any new claims beyond the cap.
LEGACY_KEEPER_CAPS = {"james941022": 4}
INDEX_TYPES = {"⭐ 原著錨點", "✨ 自由原創"}
REQUIRED_ENV_SECTIONS = {"physics:", "climate:", "lighting:", "sensory_details:"}
REQUIRED_ENV_KEYS = {"floor", "zone_id", "zone_name", "human_curator", "ai_assisted"}
PERSONA_SUBKEYS = {
    "character_id", "name_zh", "name_en", "role", "home_floor", "is_ai_npc",
    "speech_style", "knowledge_scope", "values", "daily_routine",
    "dialogue_hooks", "boundaries",
}


def _parse_int_pair(raw: str) -> tuple[int, int] | None:
    m = re.fullmatch(r"\[\s*(\d+)\s*,\s*(\d+)\s*\]", raw.strip())
    if not m:
        return None
    return int(m.group(1)), int(m.group(2))


def parse_progression_curve(path: Path | None = None) -> list[dict[str, object]]:
    """Parse strata_bands from systems/progression-curve.yaml (PyYAML or stdlib fallback)."""
    target = path or PROGRESSION_FILE
    if not target.exists():
        return []

    text = target.read_text(encoding="utf-8")
    if _pyyaml is not None:
        try:
            parsed = _pyyaml.safe_load(text)
            if isinstance(parsed, dict) and isinstance(parsed.get("strata_bands"), list):
                bands: list[dict[str, object]] = []
                for item in parsed["strata_bands"]:
                    if not isinstance(item, dict):
                        continue
                    floors = item.get("floors")
                    lvl = item.get("player_level_range")
                    hp = item.get("boss_hp_bars")
                    raid = item.get("recommended_raid_size")
                    if isinstance(floors, list) and len(floors) == 2:
                        bands.append({
                            "act": int(item.get("act", 0)),
                            "floors": (int(floors[0]), int(floors[1])),
                            "player_level_range": (int(lvl[0]), int(lvl[1])) if isinstance(lvl, list) and len(lvl) == 2 else None,
                            "boss_hp_bars": (int(hp[0]), int(hp[1])) if isinstance(hp, list) and len(hp) == 2 else None,
                            "recommended_raid_size": (int(raid[0]), int(raid[1])) if isinstance(raid, list) and len(raid) == 2 else None,
                        })
                return bands
        except Exception:
            pass

    # Pure stdlib fallback parser for strata_bands
    bands = []
    current: dict[str, object] | None = None
    in_strata = False
    for raw_line in text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("strata_bands:"):
            in_strata = True
            continue
        if in_strata and not raw_line.startswith((" ", "\t")) and ":" in stripped:
            break
        if not in_strata:
            continue

        act_match = re.match(r"^\s*-\s*act:\s*(\d+)", raw_line)
        if act_match:
            if current and "floors" in current:
                bands.append(current)
            current = {"act": int(act_match.group(1))}
            continue
        if current is None or ":" not in stripped:
            continue
        key, val = stripped.split(":", 1)
        key = key.strip()
        val = val.split(" #", 1)[0].strip()
        if key in {"floors", "player_level_range", "boss_hp_bars", "recommended_raid_size"}:
            pair = _parse_int_pair(val)
            if pair is not None:
                current[key] = pair
    if current and "floors" in current:
        bands.append(current)
    return bands


def find_stratum_band(floor_num: int, bands: list[dict[str, object]]) -> dict[str, object] | None:
    for band in bands:
        floors = band.get("floors")
        if isinstance(floors, tuple) and floors[0] <= floor_num <= floors[1]:
            return band
    return None


def validate_progression_curve(
    entry: Path,
    floor_num: int,
    frontmatter: dict[str, str],
    bands: list[dict[str, object]],
    root_dir: Path | None = None,
) -> list[str]:
    """Return progression-curve warnings for README recommended_level and boss.md stats."""
    findings: list[str] = []
    band = find_stratum_band(floor_num, bands)
    if band is None:
        return findings

    base = root_dir or ROOT
    act_num = band.get("act", "?")

    # 1. Check README.md recommended_level against Act player_level_range
    level = frontmatter.get("recommended_level", "")
    level_match = re.fullmatch(r"(\d+)\s*-\s*(\d+)", level)
    lvl_range = band.get("player_level_range")
    if level_match and isinstance(lvl_range, tuple):
        low, high = int(level_match.group(1)), int(level_match.group(2))
        if low <= high and (low < lvl_range[0] or high > lvl_range[1]):
            rel_readme = (entry / "README.md").relative_to(base)
            findings.append(
                f"{rel_readme} recommended_level '{level}' is outside Act {act_num} "
                f"progression-curve range {lvl_range[0]}-{lvl_range[1]}"
            )

    # 2. Check boss.md frontmatter when present
    boss_file = entry / "boss.md"
    if boss_file.exists():
        rel_boss = boss_file.relative_to(base)
        boss_fm = extract_frontmatter(boss_file.read_text(encoding="utf-8"))
        if boss_fm:
            if boss_fm.get("floor") not in (None, str(floor_num)):
                findings.append(
                    f"{rel_boss} frontmatter floor={boss_fm.get('floor')} "
                    f"does not match directory {entry.name}"
                )

            hp_raw = boss_fm.get("hp_bars", "")
            hp_range = band.get("boss_hp_bars")
            if hp_raw and isinstance(hp_range, tuple):
                try:
                    hp_val = int(hp_raw)
                    if not (hp_range[0] <= hp_val <= hp_range[1]):
                        findings.append(
                            f"{rel_boss} hp_bars={hp_val} is outside Act {act_num} "
                            f"progression-curve range {hp_range[0]}-{hp_range[1]}"
                        )
                except ValueError:
                    findings.append(f"{rel_boss} hp_bars must be an integer, got '{hp_raw}'")

            raid_raw = boss_fm.get("recommended_raid_size", "")
            raid_range = band.get("recommended_raid_size")
            if raid_raw and isinstance(raid_range, tuple):
                try:
                    raid_val = int(raid_raw)
                    if not (raid_range[0] <= raid_val <= raid_range[1]):
                        findings.append(
                            f"{rel_boss} recommended_raid_size={raid_val} is outside Act {act_num} "
                            f"progression-curve range {raid_range[0]}-{raid_range[1]}"
                        )
                except ValueError:
                    findings.append(
                        f"{rel_boss} recommended_raid_size must be an integer, got '{raid_raw}'"
                    )

    return findings


def validate_npc_yaml_blocks(floor_dir: Path) -> list[str]:
    """Validate embedded ```yaml blocks in floors/floor-XXX/npcs/*.md (zero-dependency + optional PyYAML)."""
    errors: list[str] = []
    npcs_dir = floor_dir / "npcs"
    if not npcs_dir.is_dir():
        return errors

    for md_file in sorted(npcs_dir.glob("*.md")):
        text = md_file.read_text(encoding="utf-8")
        rel = md_file.relative_to(ROOT)
        blocks = re.findall(r"```yaml\r?\n(.*?)\r?\n```", text, re.DOTALL)
        if not blocks:
            continue

        for idx, block in enumerate(blocks, start=1):
            lines = block.splitlines()
            # 1. Pure stdlib structural check for persona: indentation bugs
            persona_line_idx = None
            for i, raw in enumerate(lines):
                if re.match(r"^persona:\s*(?:#.*)?$", raw):
                    persona_line_idx = i
                    break
            if persona_line_idx is not None:
                # Next non-empty non-comment line must be indented under persona:
                next_nonempty = None
                for raw in lines[persona_line_idx + 1:]:
                    if raw.strip() and not raw.lstrip().startswith("#"):
                        next_nonempty = raw
                        break
                if next_nonempty is None or (len(next_nonempty) - len(next_nonempty.lstrip(" "))) == 0:
                    errors.append(
                        f"{rel} (yaml block #{idx}): 'persona:' must contain indented child fields"
                    )
                    continue
                # Ensure known persona child keys aren't accidentally unindented to column 0
                col0_leaked = []
                for raw in lines[persona_line_idx + 1:]:
                    m = re.match(r"^([a-z_]+):", raw)
                    if m and m.group(1) in PERSONA_SUBKEYS:
                        col0_leaked.append(m.group(1))
                if col0_leaked:
                    errors.append(
                        f"{rel} (yaml block #{idx}): persona sub-fields not indented under 'persona:': "
                        f"{', '.join(col0_leaked[:6])}"
                    )
                    continue

            # 2. Full YAML parse when PyYAML is available
            if _pyyaml is not None:
                try:
                    parsed = _pyyaml.safe_load(block)
                    if isinstance(parsed, dict) and "persona" in parsed and not isinstance(parsed["persona"], dict):
                        errors.append(
                            f"{rel} (yaml block #{idx}): 'persona' parsed as {type(parsed['persona']).__name__}, expected mapping"
                        )
                except Exception as exc:
                    first_line = str(exc).splitlines()[0]
                    errors.append(f"{rel} (yaml block #{idx}): invalid YAML ({first_line})")

    return errors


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
        value = value.strip()
        if not value.startswith(('"', "'")) and " #" in value:
            value = value.split(" #", 1)[0].strip()
        data[key.strip()] = value.strip('"').strip("'")
    return data


def parse_index() -> tuple[dict[int, dict[str, str]], list[str]]:
    """Parse INDEX table rows into {floor: {name, type, diameter, status, keeper, link}}."""
    errors: list[str] = []
    if not INDEX_FILE.exists():
        return {}, ["Missing floors/INDEX.md"]

    rows: dict[int, dict[str, str]] = {}
    for line in INDEX_FILE.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^\|\s*(\d{3})\s*\|(.*)\|\s*$", line)
        if not match:
            continue
        floor_num = int(match.group(1))
        cells = [c.strip() for c in match.group(2).split("|")]
        if len(cells) != 6:
            errors.append(f"floors/INDEX.md floor {floor_num:03d}: expected 6 columns, got {len(cells)}")
            continue
        if floor_num in rows:
            errors.append(f"floors/INDEX.md has duplicate entry for floor {floor_num:03d}")
            continue
        name, floor_type, diameter, status, keeper, link = cells
        rows[floor_num] = {
            "name": name, "type": floor_type, "diameter": diameter,
            "status": status, "keeper": keeper, "link": link,
        }
    return rows, errors


def validate_index(rows: dict[int, dict[str, str]]) -> list[str]:
    errors: list[str] = []
    missing = sorted(set(range(1, 101)) - set(rows))
    if missing:
        errors.append(f"floors/INDEX.md is missing floor entries: {missing[:10]} (total {len(missing)})")
    extra = sorted(set(rows) - set(range(1, 101)))
    if extra:
        errors.append(f"floors/INDEX.md has out-of-range floor entries: {extra}")

    for floor_num, row in sorted(rows.items()):
        label = f"floors/INDEX.md floor {floor_num:03d}"
        if row["status"] not in INDEX_STATUSES:
            errors.append(f"{label}: unknown status '{row['status']}' (expected one of {sorted(INDEX_STATUSES)})")
        if row["type"] not in INDEX_TYPES:
            errors.append(f"{label}: unknown type '{row['type']}' (expected one of {sorted(INDEX_TYPES)})")
        if not row["name"]:
            errors.append(f"{label}: empty name/theme cell")
        diameter = re.fullmatch(r"(\d+(?:\.\d+)?) km", row["diameter"])
        if not diameter or float(diameter.group(1)) <= 0:
            errors.append(f"{label}: diameter '{row['diameter']}' is not a positive '<number> km' value")
        if row["status"] not in {"⬜ 待認領", "🤝 開放認領共創"} and row["keeper"] in {"", "—", "-"}:
            errors.append(f"{label}: status '{row['status']}' but no floor keeper listed")
        link = re.fullmatch(r"\[`floor-(\d{3})/`\]\(\./floor-(\d{3})/\)", row["link"])
        if row["link"] not in {"—", "-"} and (not link or int(link.group(1)) != floor_num or link.group(1) != link.group(2)):
            errors.append(f"{label}: directory link '{row['link']}' does not point to ./floor-{floor_num:03d}/")

    # Enforce constitutional rules:
    # 1. Floor 100 (Ruby Palace) is reserved for community co-creation, never single-person exclusive.
    f100 = rows.get(100)
    if f100 and f100["keeper"].startswith("@"):
        errors.append(
            f"floors/INDEX.md floor 100: Ruby Palace is reserved for community co-creation and cannot be exclusively claimed by {f100['keeper']}"
        )

    # 2. Max 3 exclusive incomplete floors (🟡 / 🔵 / 🟣) per keeper.
    active_by_keeper: dict[str, list[int]] = {}
    for floor_num, row in sorted(rows.items()):
        if row["status"] in {"🟡 建設中", "🔵 審核中", "🔵 規格完備", "🟣 3D 實機演進中"} and re.fullmatch(r"@[A-Za-z0-9-]+", row["keeper"]):
            key = row["keeper"].lstrip("@").lower()
            active_by_keeper.setdefault(key, []).append(floor_num)
    for keeper_key, fls in sorted(active_by_keeper.items()):
        cap = LEGACY_KEEPER_CAPS.get(keeper_key, MAX_EXCLUSIVE_INCOMPLETE_FLOORS)
        if len(fls) > cap:
            errors.append(
                f"floors/INDEX.md: @{keeper_key} holds {len(fls)} exclusive incomplete floors ({fls}), "
                f"exceeding the constitutional cap of {cap} (complete existing floors or release excess via 🤝 開放認領共創)"
            )
    return errors


def validate_floor_dirs(
    index_rows: dict[int, dict[str, str]],
    bands: list[dict[str, object]] | None = None,
    warnings: list[str] | None = None,
    strict_progression: bool = False,
) -> tuple[list[str], int]:
    errors: list[str] = []
    valid_count = 0
    progression_bands = bands if bands is not None else parse_progression_curve()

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
        rel_readme = readme.relative_to(ROOT)
        missing_keys = sorted(REQUIRED_FLOOR_KEYS - set(frontmatter.keys()))
        if missing_keys:
            errors.append(f"{rel_readme} missing required frontmatter keys: {', '.join(missing_keys)}")
        empty_keys = sorted(k for k in REQUIRED_FLOOR_KEYS & set(frontmatter) if not frontmatter[k])
        if empty_keys:
            errors.append(f"{rel_readme} frontmatter keys must not be empty: {', '.join(empty_keys)}")
        if frontmatter.get("floor") not in (None, str(floor_num)):
            errors.append(
                f"{rel_readme} frontmatter floor={frontmatter.get('floor')} "
                f"does not match directory {entry.name}"
            )
        if "status" in frontmatter and frontmatter["status"] not in FLOOR_STATUSES:
            errors.append(
                f"{rel_readme} status '{frontmatter['status']}' not in {sorted(FLOOR_STATUSES)}"
            )
        for bool_key in ("canon_anchor", "ai_assisted"):
            if bool_key in frontmatter and frontmatter[bool_key] not in {"true", "false"}:
                errors.append(f"{rel_readme} {bool_key} must be true/false, got '{frontmatter[bool_key]}'")
        diameter_km = frontmatter.get("diameter_km", "")
        if diameter_km:
            try:
                if float(diameter_km) <= 0:
                    raise ValueError
            except ValueError:
                errors.append(f"{rel_readme} diameter_km must be a positive number, got '{diameter_km}'")
        level = frontmatter.get("recommended_level", "")
        level_match = re.fullmatch(r"(\d+)\s*-\s*(\d+)", level)
        if level and (not level_match or int(level_match.group(1)) > int(level_match.group(2))):
            errors.append(f"{rel_readme} recommended_level '{level}' is not a '<low>-<high>' range")

        # Progression curve checks (RFC-0003: non-blocking warnings unless strict_progression=True).
        if progression_bands:
            prog_findings = validate_progression_curve(entry, floor_num, frontmatter, progression_bands)
            if strict_progression:
                errors.extend(prog_findings)
            elif warnings is not None:
                warnings.extend(prog_findings)

        # Directory <-> INDEX consistency.
        row = index_rows.get(floor_num)
        if row is not None:
            if row["link"] in {"—", "-"}:
                errors.append(
                    f"floors/INDEX.md floor {floor_num:03d} has no directory link "
                    f"but {entry.relative_to(ROOT)}/ exists"
                )
            if row["status"] == "⬜ 待認領":
                errors.append(
                    f"floors/INDEX.md floor {floor_num:03d} is still 待認領 "
                    f"but {entry.relative_to(ROOT)}/ exists"
                )
            index_diameter = re.fullmatch(r"(\d+(?:\.\d+)?) km", row["diameter"])
            if index_diameter and diameter_km:
                try:
                    if abs(float(index_diameter.group(1)) - float(diameter_km)) > 0.001:
                        errors.append(
                            f"{rel_readme} diameter_km={diameter_km} disagrees with "
                            f"floors/INDEX.md '{row['diameter']}'"
                        )
                except ValueError:
                    pass  # already reported above

        env_file = entry / "environment.yaml"
        if env_file.exists():
            env_text = env_file.read_text(encoding="utf-8")
            rel_env = env_file.relative_to(ROOT)
            missing_sections = sorted(
                section for section in REQUIRED_ENV_SECTIONS if section not in env_text
            )
            if missing_sections:
                errors.append(f"{rel_env} missing sensory sections: {', '.join(missing_sections)}")

            # Top-level identity keys (zero-dependency: column-0 'key:' lines only).
            top_level: dict[str, str] = {}
            for line in env_text.splitlines():
                key_match = re.match(r"^([a-z_]+):\s*(.*)$", line)
                if key_match:
                    value = key_match.group(2).strip()
                    if not value.startswith(('"', "'")) and " #" in value:
                        value = value.split(" #", 1)[0].strip()
                    top_level[key_match.group(1)] = value.strip('"').strip("'")
            missing_env_keys = sorted(REQUIRED_ENV_KEYS - set(top_level))
            if missing_env_keys:
                errors.append(f"{rel_env} missing top-level keys: {', '.join(missing_env_keys)}")
            empty_env_keys = sorted(k for k in REQUIRED_ENV_KEYS & set(top_level) if not top_level[k])
            if empty_env_keys:
                errors.append(f"{rel_env} top-level keys must not be empty: {', '.join(empty_env_keys)}")
            if top_level.get("floor") not in (None, str(floor_num)):
                errors.append(
                    f"{rel_env} floor={top_level.get('floor')} does not match directory {entry.name}"
                )
            zone_id = top_level.get("zone_id", "")
            if zone_id and not zone_id.startswith(f"floor-{floor_num:03d}-"):
                errors.append(f"{rel_env} zone_id '{zone_id}' should start with 'floor-{floor_num:03d}-'")
            if top_level.get("ai_assisted") not in (None, "true", "false"):
                errors.append(f"{rel_env} ai_assisted must be true/false, got '{top_level['ai_assisted']}'")

            # Basic numeric ranges, wherever these keys appear.
            for humidity in re.findall(r"^\s*humidity_percent:\s*(-?\d+(?:\.\d+)?)", env_text, re.MULTILINE):
                if not 0 <= float(humidity) <= 100:
                    errors.append(f"{rel_env} humidity_percent {humidity} out of range 0-100")
            probabilities = [
                float(v) for v in re.findall(r"^\s*probability:\s*(-?\d+(?:\.\d+)?)", env_text, re.MULTILINE)
            ]
            for probability in probabilities:
                if not 0 <= probability <= 1:
                    errors.append(f"{rel_env} probability {probability} out of range 0-1")
            # weather_cycle probabilities should describe a full distribution.
            # (?:\n|$) so a final line without a trailing newline is still captured.
            cycle = re.search(
                r"^  weather_cycle:\n((?:    .*(?:\n|$)|      .*(?:\n|$))+)", env_text, re.MULTILINE
            )
            if cycle:
                cycle_probs = [
                    float(v) for v in re.findall(r"probability:\s*(-?\d+(?:\.\d+)?)", cycle.group(1))
                ]
                if cycle_probs and abs(sum(cycle_probs) - 1.0) > 0.01:
                    errors.append(
                        f"{rel_env} weather_cycle probabilities sum to {sum(cycle_probs):.2f}, expected ~1.00"
                    )

        errors.extend(validate_npc_yaml_blocks(entry))
        valid_count += 1

    for floor_num, row in sorted(index_rows.items()):
        if row["link"] not in {"—", "-"} and not (FLOORS_DIR / f"floor-{floor_num:03d}").is_dir():
            errors.append(
                f"floors/INDEX.md floor {floor_num:03d} links to ./floor-{floor_num:03d}/ "
                "but that directory does not exist"
            )

    return errors, valid_count


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate SAO 100 Floors repository specs.")
    parser.add_argument(
        "--strict-progression",
        action="store_true",
        help="Treat progression-curve mismatches as errors instead of non-blocking warnings.",
    )
    args = parser.parse_args(argv)

    index_rows, errors = parse_index()
    errors.extend(validate_index(index_rows))
    warnings: list[str] = []
    dir_errors, valid_count = validate_floor_dirs(
        index_rows,
        warnings=warnings,
        strict_progression=args.strict_progression,
    )
    errors.extend(dir_errors)

    if warnings:
        print("Progression warnings (non-blocking; see systems/progression-curve.yaml):")
        for warn in warnings:
            print(f"  [WARN] {warn}")

    if errors:
        print("Validation FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"Validation PASSED! Checked floors/INDEX.md (100 floors) and {valid_count} floor package(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
