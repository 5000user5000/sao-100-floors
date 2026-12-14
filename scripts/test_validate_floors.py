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


def _make_floor_readme(floor: int, level: str = "39-43", status: str = "draft") -> str:
    return f"""\
---
floor: {floor}
name_zh: "第 {floor} 層"
name_en: "Floor {floor}"
status: "{status}"
floor_keeper: "@Complexcattt-1105"
canon_anchor: true
diameter_km: 7.6
recommended_level: "{level}"
biome: "黑石要塞"
ai_assisted: true
ai_role: "結構補全"
---
# Floor {floor}
"""


def _make_boss_md(floor: int, hp_bars: int = 6, raid_size: int = 48) -> str:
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
                bands_stdlib = vf.parse_progression_curve(curve)
                self.assertEqual(bands_stdlib, bands_default)

    def test_valid_floor_025_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            curve = root / "progression-curve.yaml"
            curve.write_text(PROGRESSION_SAMPLE, encoding="utf-8")
            bands = vf.parse_progression_curve(curve)

            f25 = root / "floors" / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25, "39-43"), encoding="utf-8")
            (f25 / "boss.md").write_text(_make_boss_md(25, hp_bars=6, raid_size=48), encoding="utf-8")

            fm = vf.extract_frontmatter((f25 / "README.md").read_text(encoding="utf-8"))
            errs = vf.validate_progression_curve(f25, 25, fm, bands, root_dir=root)
            self.assertEqual(errs, [])

    def test_out_of_range_level_and_boss_stats_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            curve = root / "progression-curve.yaml"
            curve.write_text(PROGRESSION_SAMPLE, encoding="utf-8")
            bands = vf.parse_progression_curve(curve)

            f25 = root / "floors" / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25, "10-15"), encoding="utf-8")
            (f25 / "boss.md").write_text(_make_boss_md(25, hp_bars=12, raid_size=12), encoding="utf-8")

            fm = vf.extract_frontmatter((f25 / "README.md").read_text(encoding="utf-8"))
            errs = vf.validate_progression_curve(f25, 25, fm, bands, root_dir=root)
            self.assertEqual(len(errs), 3)
            self.assertIn("recommended_level", errs[0])
            self.assertIn("hp_bars", errs[1])
            self.assertIn("recommended_raid_size", errs[2])

    def test_boss_floor_mismatch_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            curve = root / "progression-curve.yaml"
            curve.write_text(PROGRESSION_SAMPLE, encoding="utf-8")
            bands = vf.parse_progression_curve(curve)

            f25 = root / "floors" / "floor-025"
            f25.mkdir(parents=True)
            (f25 / "README.md").write_text(_make_floor_readme(25, "39-43"), encoding="utf-8")
            (f25 / "boss.md").write_text(_make_boss_md(24, hp_bars=5, raid_size=36), encoding="utf-8")

            fm = vf.extract_frontmatter((f25 / "README.md").read_text(encoding="utf-8"))
            errs = vf.validate_progression_curve(f25, 25, fm, bands, root_dir=root)
            self.assertEqual(len(errs), 1)
            self.assertIn("does not match directory floor-025", errs[0])


class IndexAndNpcTests(unittest.TestCase):
    def _base_rows(self) -> dict[int, dict[str, str]]:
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

    def test_floor_100_cannot_be_exclusively_claimed(self):
        rows = self._base_rows()
        rows[100]["status"] = "🟡 建設中"
        rows[100]["keeper"] = "@someone"
        errs = vf.validate_index(rows)
        self.assertTrue(any("floor 100" in e for e in errs))

    def test_keeper_cap_enforced(self):
        rows = self._base_rows()
        for f in (11, 12, 13, 14):
            rows[f]["status"] = "🟡 建設中"
            rows[f]["keeper"] = "@busy"
        errs = vf.validate_index(rows)
        self.assertTrue(any("exceeding the constitutional cap of 3" in e for e in errs))

    def test_npc_persona_indentation_check(self):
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


if __name__ == "__main__":
    unittest.main()
