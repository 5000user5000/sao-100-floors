"""Tests for scripts/build_stats_rules.py. Run: python scripts/test_build_stats_rules.py -v"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_stats_rules as b  # noqa: E402


class BuildStatsRulesTest(unittest.TestCase):
    def test_committed_json_is_up_to_date(self):
        self.assertEqual(b.main(["--check"]), 0, "run: python scripts/build_stats_rules.py")

    def test_hash_ignores_line_endings(self):
        self.assertEqual(b.source_sha256(b"a: 1\nb: 2\n"), b.source_sha256(b"a: 1\r\nb: 2\r\n"))

    def test_json_carries_yaml_hash_and_data(self):
        out = json.loads(b.render())
        self.assertEqual(out["_source"]["sha256"], b.source_sha256(b.YAML_PATH.read_bytes()))
        self.assertEqual(out["schema"], "sao-100-floors/stats-rules/v1")
        self.assertIs(out["magic_allowed"], False)

    def test_schema_errors_are_reported(self):
        text = b.YAML_PATH.read_text(encoding="utf-8").replace("magic_allowed: false", "magic_allowed: true")
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "stats-rules.yaml"
            bad.write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError) as ctx:
                b.render(bad)
            self.assertIn("magic_allowed", str(ctx.exception))

    def test_zero_policy_has_no_default(self):
        out = json.loads(b.render())
        self.assertNotIn("zero_policy", out["durability"])

    def test_recommended_sprint_rule(self):
        costs = json.loads(b.render())["stamina"]["costs"]
        self.assertEqual(costs["sprint_out_of_combat_per_s"], 0)
        self.assertEqual(costs["sprint_per_s"], 8)

    def test_base_speed_proposal(self):
        speed = json.loads(b.render())["base_speed"]
        self.assertEqual(speed, {"walk_m_s": 2.0, "run_m_s": 4.5, "sprint_m_s": 6.5})

    def test_base_speed_is_optional_but_ordered(self):
        schema = json.loads(b.SCHEMA_PATH.read_text(encoding="utf-8"))
        data = yaml.safe_load(b.YAML_PATH.read_text(encoding="utf-8"))
        without = {k: v for k, v in data.items() if k != "base_speed"}
        self.assertEqual(b.validate(without, schema), [])
        self.assertEqual(b.check_rules(without), [])
        swapped = {**data, "base_speed": {"walk_m_s": 2.0, "run_m_s": 7.0, "sprint_m_s": 6.5}}
        self.assertEqual(b.validate(swapped, schema), [])
        self.assertTrue(b.check_rules(swapped))
        text = b.YAML_PATH.read_text(encoding="utf-8").replace("run_m_s: 4.5", "run_m_s: 9.0")
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "stats-rules.yaml"
            bad.write_text(text, encoding="utf-8")
            with self.assertRaises(ValueError) as ctx:
                b.render(bad)
            self.assertIn("base_speed", str(ctx.exception))

    def test_owner_decisions_2026_12_16(self):
        """#315 decisions (issuecomment-7774541346) are written into the rules file."""
        data = yaml.safe_load(b.YAML_PATH.read_text(encoding="utf-8"))
        # 1, 5: HP formula follows CORE_MECHANICS_SPEC (#444); no free points, STR/AGI grow with level
        self.assertEqual(data["hp"]["formula"], "round(342 + (L - 1) * 128.356 + (L - 1)^1.52 * 5.8)")
        self.assertNotIn("points_per_level", data["attributes"])
        self.assertGreater(data["attributes"]["str_per_level"], 0)
        self.assertGreater(data["attributes"]["agi_per_level"], 0)
        self.assertEqual(data["attributes"]["stats"], ["str", "agi"])
        # 2: durability zero by game mode, explore is the default
        dur = data["durability"]
        self.assertEqual(dur["default_mode"], "explore")
        self.assertEqual(dur["zero_policy_by_mode"], {"explore": "broken_repairable", "ironman": "shatter"})
        self.assertEqual(dur["broken_repair_max_loss_ratio"], 0.10)
        self.assertNotIn("zero_policy", dur)
        # 3, 4: heavy attack 8 + 2.5 x kg; climbing about 4-5 SP/s
        c = data["stamina"]["costs"]
        self.assertEqual((c["heavy_attack_base"], c["heavy_attack_per_kg"]), (8, 2.5))
        self.assertTrue(4 <= c["climb_per_s"] <= 5)
        self.assertLess(c["climb_hold_per_s"], c["climb_per_s"])
        # 6: overloaded cannot dodge; heavy gear keeps 0.20-0.33 s of invulnerability
        tiers = {t["id"]: t for t in data["load_tiers"]}
        self.assertIn("dodge", tiers["overloaded"]["locks"])
        heavy_s = max(data["dodge_iframe"]["min_s"], data["dodge_iframe"]["base_s"] * tiers["heavy"]["iframe_mult"])
        self.assertTrue(0.20 <= heavy_s <= 0.33)
        self.assertAlmostEqual(data["dodge_iframe"]["base_s"] * tiers["light"]["iframe_mult"], 0.33)
        # 7: Arms Blast from normal attacks and sword skills, breakable weapons only
        ab = data["arms_blast"]
        self.assertFalse(ab["normal_attacks_only"])
        self.assertTrue(ab["breakable_only"])
        # 8: +10 for normal gear, 15 kept for special pieces
        self.assertEqual((data["enhance"]["level_cap"], data["enhance"]["level_cap_special"]), (10, 15))
        # 10, 11: sprint 8/s in combat, free out of combat; base speeds 2.0 / 4.5 / 6.5
        self.assertEqual((c["sprint_per_s"], c["sprint_out_of_combat_per_s"]), (8, 0))
        self.assertEqual(data["base_speed"], {"walk_m_s": 2.0, "run_m_s": 4.5, "sprint_m_s": 6.5})

    def test_new_sections_are_checked(self):
        data = yaml.safe_load(b.YAML_PATH.read_text(encoding="utf-8"))
        bad = {**data, "durability": {**data["durability"], "default_mode": "hardcore"}}
        self.assertTrue(any("default_mode" in p for p in b.check_rules(bad)))
        bad = {**data, "enhance": {**data["enhance"], "level_cap": 15, "level_cap_special": 10}}
        self.assertTrue(any("level_cap" in p for p in b.check_rules(bad)))
        bad = {**data, "dodge_iframe": {"base_s": 0.1, "min_s": 0.2}}
        self.assertTrue(any("dodge_iframe" in p for p in b.check_rules(bad)))


if __name__ == "__main__":
    unittest.main()
