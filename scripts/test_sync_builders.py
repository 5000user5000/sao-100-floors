#!/usr/bin/env python3
"""Offline tests for scripts/sync_builders.py author discovery and builder-profiles.json overrides."""

import os
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sync_builders as sb  # noqa: E402


class MergedAuthorTests(unittest.TestCase):
    def test_order_dedup_and_bots(self):
        env = {"MERGED_PR_AUTHORS": "alice,Bob,alice,dependabot[bot],,@carol", "MERGED_PR_AUTHOR": "bob"}
        with mock.patch.dict(os.environ, env, clear=True):
            self.assertEqual(sb.merged_pr_authors(), ["alice", "Bob", "carol"])

    def test_no_env_adds_nothing(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual(sb.merged_pr_authors(), [])

    def test_beater_only_for_first_50_and_keepers_untouched(self):
        keeper = {"handle": "keeper", "titles": ["Beater", "Floor 001 Keeper"], "floors": [1]}
        by_handle = {"keeper": keeper}
        authors = ["keeper"] + [f"user{i}" for i in range(60)]
        sb.add_pr_authors(by_handle, authors)
        self.assertIs(by_handle["keeper"], keeper)
        self.assertIn("Beater", by_handle["user48"]["titles"])      # rank 49
        self.assertNotIn("Beater", by_handle["user49"]["titles"])   # rank 50
        self.assertEqual(len(by_handle), 61)


class BuilderProfileTests(unittest.TestCase):
    def test_repo_builder_profiles_file_is_valid(self):
        self.assertTrue(sb.PROFILES_FILE.is_file(), "docs/builder-profiles.json must exist")
        profiles = sb.load_builder_profiles(sb.PROFILES_FILE)
        self.assertIsInstance(profiles, dict)

    def test_valid_profiles_and_cjk_normalization(self):
        data = {
            "schema_version": 1,
            "profiles": {
                "billcheng749": {
                    "display_name": "  SmileBear  ",
                    "quote": "第 51 層鐵幕鷹架 — 未完工的維修夾層。",
                },
                "Alice-01": {
                    "display_name": "星塵劍士 Alice",
                },
            },
        }
        parsed = sb.validate_builder_profiles(data)
        self.assertEqual(
            parsed,
            {
                "billcheng749": {
                    "display_name": "SmileBear",
                    "quote": "第 51 層鐵幕鷹架 — 未完工的維修夾層。",
                },
                "alice-01": {
                    "display_name": "星塵劍士 Alice",
                },
            },
        )

    def test_rejects_bad_schema_and_unknown_top_keys(self):
        for bad in (
            [],
            {"schema_version": 2, "profiles": {}},
            {"schema_version": True, "profiles": {}},
            {"schema_version": 1, "profiles": {}, "extra": 1},
            {"schema_version": 1, "profiles": []},
        ):
            with self.assertRaises(ValueError):
                sb.validate_builder_profiles(bad)

    def test_rejects_disallowed_merit_fields(self):
        for field in ("level", "stats", "titles", "floors", "la_bonuses", "exp_percent", "handle"):
            data = {"schema_version": 1, "profiles": {"alice": {"display_name": "Alice", field: 99}}}
            with self.assertRaises(ValueError):
                sb.validate_builder_profiles(data)

    def test_rejects_invalid_handles_and_case_duplicates(self):
        for bad_handle in ("@alice", "alice[bot]", "your-github-handle", "community-starter", "-alice", "bad handle"):
            with self.assertRaises(ValueError):
                sb.validate_builder_profiles({"schema_version": 1, "profiles": {bad_handle: {"display_name": "OK"}}})
        with self.assertRaises(ValueError):
            sb.validate_builder_profiles({
                "schema_version": 1,
                "profiles": {
                    "Alice": {"display_name": "Name A"},
                    "alice": {"display_name": "Name B"},
                },
            })

    def test_rejects_empty_profile_and_invalid_strings(self):
        cases = [
            {"alice": {}},
            {"alice": {"display_name": "   "}},
            {"alice": {"display_name": "@otheruser"}},
            {"alice": {"display_name": "A" * (sb.DISPLAY_NAME_MAX_LEN + 1)}},
            {"alice": {"display_name": "Line1\nLine2"}},
            {"alice": {"display_name": "Spoof\u202eName"}},
            {"alice": {"display_name": "Cardinal   System"}},
            {"alice": {"display_name": "Founder"}},
            {"alice": {"quote": ""}},
            {"alice": {"quote": "語" * (sb.QUOTE_MAX_LEN + 1)}},
            {"alice": {"quote": "bad\tquote"}},
        ]
        for profiles in cases:
            with self.assertRaises(ValueError, msg=f"Expected rejection for {profiles}"):
                sb.validate_builder_profiles({"schema_version": 1, "profiles": profiles})

    def test_apply_profiles_updates_only_presentation_fields(self):
        by_handle = {
            "billcheng749": {
                "handle": "billcheng749",
                "display_name": "billcheng749",
                "level": 7,
                "titles": ["Beater", "Floor 051 Keeper"],
                "floors": [51],
                "stats": {"lore": 78, "code": 35},
                "quote": "old quote",
            },
        }
        sb.add_pr_authors(by_handle, ["contributor1"])
        profiles = sb.validate_builder_profiles({
            "schema_version": 1,
            "profiles": {
                "BillCheng749": {"display_name": "SmileBear"},
                "contributor1": {"display_name": "黑鐵鍛冶師", "quote": "打磨每一行程式碼。"},
                "not-yet-merged": {"display_name": "Ghost"},
            },
        })
        sb.apply_builder_profiles(by_handle, profiles)

        self.assertEqual(by_handle["billcheng749"]["display_name"], "SmileBear")
        self.assertEqual(by_handle["billcheng749"]["quote"], "old quote")
        self.assertEqual(by_handle["billcheng749"]["level"], 7)
        self.assertEqual(by_handle["billcheng749"]["stats"]["code"], 35)

        self.assertEqual(by_handle["contributor1"]["display_name"], "黑鐵鍛冶師")
        self.assertEqual(by_handle["contributor1"]["quote"], "打磨每一行程式碼。")
        self.assertNotIn("not-yet-merged", by_handle)

    def test_apply_profiles_allows_own_casing_but_blocks_impersonating_other_handle(self):
        by_handle = {
            "alice": {"handle": "alice", "display_name": "alice"},
            "bob": {"handle": "bob", "display_name": "bob"},
        }
        own_case = sb.validate_builder_profiles({"schema_version": 1, "profiles": {"alice": {"display_name": "Alice"}}})
        sb.apply_builder_profiles(by_handle, own_case)
        self.assertEqual(by_handle["alice"]["display_name"], "Alice")

        impersonate = sb.validate_builder_profiles({"schema_version": 1, "profiles": {"bob": {"display_name": "Alice"}}})
        with self.assertRaises(ValueError):
            sb.apply_builder_profiles(by_handle, impersonate)


if __name__ == "__main__":
    unittest.main()
