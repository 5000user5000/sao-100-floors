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


if __name__ == "__main__":
    unittest.main()
