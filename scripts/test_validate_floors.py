#!/usr/bin/env python3
"""Unit tests for validate_floors.py (stdlib unittest, no external dependencies)."""

import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import validate_floors as vf  # noqa: E402

PROGRESSION_SAMPLE = """\
version: "1.0"
strata_bands:
  - act: 1
    floors: [1, 10]
    player_level_range: [1, 22]
    boss_hp_bars: [4, 4]
    recommended_raid_size: [24, 48]
  - act: 3
    floors: [21, 30]
    player_level_range: [34, 48]
    boss_hp_bars: [5, 6]
    recommended_raid_size: [30, 48]
"""


def _make_floor_readme(
    floor: int,
    *,
    status: str = "draft",
    diameter_km: float = 7.6,
    recommended_level: str = "39-43",
) -> str:
    return f"""\
---
floor: {floor}
name_zh: "第 {floor} 層"
name_en: "Floor {floor}"
status: "{status}"
floor_keeper: "@Complexcattt-1105"
canon_anchor: true
diameter_km: {diameter_km}
recommended_level: "{recommended_level}"
biome: "黑石要塞"
ai_assisted: true
ai_role: "結構補全"
---
# Floor {floor}
"""


def _make_boss_md(floor: int, *, hp_bars: int = 6, raid_size: int = 48) -> str:
    return f"""\
---
floor: {floor}
boss_id: "boss-floor-{floor:03d}"
name_zh: "鐵壁暴君"
name_en: "Ironclad Tyrant"
hp_bars: {hp_bars}
archetype: "蒸汽機關巨像"
recommended_raid_size: {raid_size}
weaknesses: ["打擊"]
last_attack_bonus: "大徽章盾"
ai_assisted: true
---
# Boss
"""


def _make_env_yaml(
    floor: int,
    *,
    zone_id: str | None = None,
    humidity: int = 75,
    probs: tuple[float, float] = (0.7, 0.3),
) -> str:
    zid = zone_id if zone_id is not None else f"floor-{floor:03d}-main-town"
    return f"""\
floor: {floor}
zone_id: "{zid}"
zone_name: "主城區"
human_curator: "@Complexcattt-1105"
ai_assisted: true

physics:
  gravity_m_s2: 9.81

climate:
  humidity_percent: {humidity}
  weather_cycle:
    - state: "clear"
      probability: {probs[0]}
    - state: "rain"
      probability: {probs[1]}

lighting:
  sky_dome_ceiling_height_m: 340

sensory_details:
  olfactory_scents: []
"""


def _base_index_rows() -> dict[int, dict[str, str]]:
    return {
        n: {
            "name": f"Floor {n}",
            "type": "✨ 自由原創",
            "diameter": "8.0 km",
            "status": "⬜ 待認領",
            "keeper": "—",
            "link": "—",
        }
        for n in range(1, 101)
    }


class FrontmatterTests(unittest.TestCase):
    def test_extract_frontmatter_strips_comments_and_quotes(self):
        md = '---\nfloor: 25\nname_zh: "第 25 層"\nstatus: draft # inline comment\n---\n# Title\n'
        fm = vf.extract_frontmatter(md)
        self.assertEqual(fm["floor"], "25")
        self.assertEqual(fm["status"], "draft")

    def test_extract_frontmatter_missing_delimiters_returns_empty(self):
        self.assertEqual(vf.extract_frontmatter("# No frontmatter\nfloor: 1\n"), {})


class IndexValidationTests(unittest.TestCase):
    def test_valid_100_floors_passes(self):
        self.assertEqual(vf.validate_index(_base_index_rows()), [])

    def test_missing_floor_fails(self):
        rows = _base_index_rows()
        del rows[42]
        errs = vf.validate_index(rows)
        self.assertTrue(any("missing floor entries" in e for e in errs))

    def test_floor_100_cannot_be_exclusively_claimed(self):
        rows = _base_index_rows()
        rows[100]["status"] = "🟡 建設中"
        rows[100]["keeper"] = "@someone"
        errs = vf.validate_index(rows)
        self.assertTrue(any("floor 100" in e for e in errs))

    def test_keeper_cap_enforced(self):
        rows = _base_index_rows()
        for f in (11, 12, 13, 14):
            rows[f]["status"] = "🟡 建設中"
            rows[f]["keeper"] = "@busy-builder"
        errs = vf.validate_index(rows)
        self.assertTrue(any("exceeding the constitutional cap of 3" in e for e in errs))


class NpcYamlTests(unittest.TestCase):
    def test_valid_indented_persona_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            f25 = root / "floors" / "floor-025"
            npcs = f25 / "npcs"
            npcs.mkdir(parents=True)
            (npcs / "garvin.md").write_text(
                "```yaml\npersona:\n  character_id: garvin\n  name_zh: 加爾文\n```\n",
                encoding="utf-8",
            )
            with mock.patch.object(vf, "ROOT", root):
                self.assertEqual(vf.validate_npc_yaml_blocks(f25), [])

    def test_unindented_persona_subfields_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            f25 = root / "floors" / "floor-025"
            npcs = f25 / "npcs"
            npcs.mkdir(parents=True)
            (npcs / "garvin.md").write_text(
                "```yaml\npersona:\ncharacter_id: garvin\nname_zh: 加爾文\n```\n",
                encoding="utf-8",
            )
            with mock.patch.object(vf, "ROOT", root):
                errs = vf.validate_npc_yaml_blocks(f25)
            self.assertEqual(len(errs), 1)
            self.assertIn("must contain indented child fields", errs[0])

    def test_col0_leaked_persona_subkey_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            f25 = root / "floors" / "floor-025"
            npcs = f25 / "npcs"
            npcs.mkdir(parents=True)
            (npcs / "garvin.md").write_text(
                "```yaml\npersona:\n  character_id: garvin\nname_zh: 加爾文\n```\n",
                encoding="utf-8",
            )
            with mock.patch.object(vf, "ROOT", root):
                errs = vf.validate_npc_yaml_blocks(f25)
            self.assertEqual(len(errs), 1)
            self.assertIn("not indented under 'persona:'", errs[0])


class FloorDirAndEnvTests(unittest.TestCase):
    def test_valid_floor_dir_and_env_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            floors_dir = root / "floors"
            f25 = floors_dir / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25), encoding="utf-8")
            (f25 / "environment.yaml").write_text(_make_env_yaml(25), encoding="utf-8")

            rows = _base_index_rows()
            rows[25] = {
                "name": "第 25 層",
                "type": "⭐ 原著錨點",
                "diameter": "7.6 km",
                "status": "🟡 建設中",
                "keeper": "@Complexcattt-1105",
                "link": "[`floor-025/`](./floor-025/)",
            }
            with mock.patch.object(vf, "ROOT", root), mock.patch.object(vf, "FLOORS_DIR", floors_dir):
                errs, count = vf.validate_floor_dirs(rows, bands=[])
            self.assertEqual(errs, [])
            self.assertEqual(count, 1)

    def test_weather_cycle_sum_and_diameter_mismatch_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            floors_dir = root / "floors"
            f25 = floors_dir / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25, diameter_km=9.0), encoding="utf-8")
            (f25 / "environment.yaml").write_text(
                _make_env_yaml(25, zone_id="wrong-zone", probs=(0.5, 0.3)),
                encoding="utf-8",
            )

            rows = _base_index_rows()
            rows[25] = {
                "name": "第 25 層",
                "type": "⭐ 原著錨點",
                "diameter": "7.6 km",
                "status": "🟡 建設中",
                "keeper": "@Complexcattt-1105",
                "link": "[`floor-025/`](./floor-025/)",
            }
            with mock.patch.object(vf, "ROOT", root), mock.patch.object(vf, "FLOORS_DIR", floors_dir):
                errs, _ = vf.validate_floor_dirs(rows, bands=[])
            self.assertTrue(any("disagrees with floors/INDEX.md" in e for e in errs))
            self.assertTrue(any("zone_id" in e for e in errs))
            self.assertTrue(any("weather_cycle probabilities sum" in e for e in errs))


class ProgressionCurveTests(unittest.TestCase):
    def test_parse_with_and_without_pyyaml(self):
        with tempfile.TemporaryDirectory() as tmp:
            curve = Path(tmp) / "progression-curve.yaml"
            curve.write_text(PROGRESSION_SAMPLE, encoding="utf-8")

            bands_default = vf.parse_progression_curve(curve)
            self.assertEqual(len(bands_default), 2)
            self.assertEqual(bands_default[1]["floors"], (21, 30))
            self.assertEqual(bands_default[1]["boss_hp_bars"], (5, 6))

            with mock.patch.object(vf, "_pyyaml", None):
                self.assertEqual(vf.parse_progression_curve(curve), bands_default)

    def test_non_blocking_warning_by_default_and_error_in_strict_mode(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            floors_dir = root / "floors"
            f25 = floors_dir / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25, recommended_level="10-15"), encoding="utf-8")
            (f25 / "boss.md").write_text(_make_boss_md(25, hp_bars=12, raid_size=12), encoding="utf-8")

            curve = root / "progression-curve.yaml"
            curve.write_text(PROGRESSION_SAMPLE, encoding="utf-8")
            bands = vf.parse_progression_curve(curve)

            rows = _base_index_rows()
            rows[25] = {
                "name": "第 25 層",
                "type": "⭐ 原著錨點",
                "diameter": "7.6 km",
                "status": "🟡 建設中",
                "keeper": "@Complexcattt-1105",
                "link": "[`floor-025/`](./floor-025/)",
            }
            with mock.patch.object(vf, "ROOT", root), mock.patch.object(vf, "FLOORS_DIR", floors_dir):
                warnings: list[str] = []
                errs_default, _ = vf.validate_floor_dirs(rows, bands=bands, warnings=warnings)
                self.assertEqual(errs_default, [])
                self.assertEqual(len(warnings), 3)

                errs_strict, _ = vf.validate_floor_dirs(rows, bands=bands, strict_progression=True)
                self.assertEqual(len(errs_strict), 3)
                self.assertTrue(any("recommended_level" in e for e in errs_strict))
                self.assertTrue(any("hp_bars" in e for e in errs_strict))
                self.assertTrue(any("recommended_raid_size" in e for e in errs_strict))


if __name__ == "__main__":
    unittest.main()