#!/usr/bin/env python3
"""Offline tests for scripts/sync_builders.py author discovery and builder-profiles.json overrides."""

import json
import os
import sys
import tempfile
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
        for field in (
            "level", "stats", "titles", "floors", "la_bonuses", "exp_percent", "handle",
            "maintainer_status", "steward_domains", "steward_confirmed", "council_role",
            "pioneer_floors", "rfcs", "badges", "ledger",
        ):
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


class CouncilAndAntiDemotionTests(unittest.TestCase):
    def _write_fixture_repo(self, tmp: Path) -> dict[str, Path]:
        floors_dir = tmp / "floors"
        rfcs_dir = tmp / "rfcs"
        docs_dir = tmp / "docs"
        floors_dir.mkdir(parents=True)
        rfcs_dir.mkdir(parents=True)
        docs_dir.mkdir(parents=True)

        maintainers_md = tmp / "MAINTAINERS.md"
        maintainers_md.write_text(
            """# Maintainers

## 一、核心維護者（Active Maintainers）

| GitHub 帳號 | 倉庫權限 | 狀態 | 備註 |
| :--- | :---: | :---: | :--- |
| `@waterdolphinkiller` | `admin` | `Active` | Founder |
| `@jeffery0103` | `write` | `Active` | Core |
| `@HentaiP` | `write` | `Active` | Core |
| `@OldGuard` | `write` | `Emeritus` | Retired |

## 二、領域代表（Domain Stewards／領域維護者）

| 領域／子系統 | 主要範疇 | 領域代表 | 狀態 |
| :--- | :--- | :--- | :---: |
| **共用天空與存檔** | `docs/shared/sky/` | `@jeffery0103` | 已確認 |
| **客製化系統** | `HCS` | `@rg147258` | 已確認 |
| **待確認領域** | `misc` | `@pendingdev` | 待本人確認 |
| **各單一樓層** | `floors/` | 依 `INDEX.md` | 自動對照 |

## 三、明確排除對象（自動化帳號與 AI 審查代理）

- **自動化／機器人帳號**：例如 `Cardinal-git`、`github-actions[bot]` 等。
""",
            encoding="utf-8",
        )

        # Released pioneer floors (community-open, pioneer_draft: @jeffery0103)
        for fn in (21, 80, 94):
            fdir = floors_dir / f"floor-{fn:03d}"
            fdir.mkdir()
            (fdir / "README.md").write_text(
                '---\nstatus: "draft"\nfloor_keeper: "community-open"\npioneer_draft: "@jeffery0103"\n---\n',
                encoding="utf-8",
            )
            (fdir / "boss.md").write_text("# boss\n", encoding="utf-8")
            (fdir / "environment.yaml").write_text("wind: 3\n", encoding="utf-8")

        # Active floor kept by someone else who is NOT in council
        f51 = floors_dir / "floor-051"
        f51.mkdir()
        (f51 / "README.md").write_text(
            '---\nstatus: "draft"\nfloor_keeper: "@builder51"\npioneer_draft: "@pioneeronly"\n---\n',
            encoding="utf-8",
        )
        (f51 / "boss.md").write_text("# boss\n", encoding="utf-8")

        # RFCs: template (skip), YAML with inline comment, markdown bullet author
        (rfcs_dir / "0000-template.md").write_text(
            '---\nrfc_id: "RFC-0000"\nauthor: "@your-github-handle"\n---\n',
            encoding="utf-8",
        )
        (rfcs_dir / "0002-cardinal.md").write_text(
            '---\nrfc_id: "RFC-0002"\nauthor: "@HentaiP"\n---\n',
            encoding="utf-8",
        )
        (rfcs_dir / "0003-curve.md").write_text(
            '# RFC-0003\n\n- **提案人**：`@Complexcattt-1105`\n',
            encoding="utf-8",
        )
        (rfcs_dir / "0010-stats.md").write_text(
            '---\nrfc_id: "RFC-0010" # inline comment\nauthor: "@jeffery0103"\n---\n',
            encoding="utf-8",
        )

        # Ledger summary.json (includes a bot that must be excluded)
        ledger_path = tmp / "summary.json"
        ledger_path.write_text(
            json.dumps({
                "schema": "sao-ledger-summary-v2",
                "authors": {
                    "lun": {"login": "Lun8211", "isGitHub": True, "role": "维护"},
                    "hp": {"login": "HentaiP", "isGitHub": True, "role": "评审"},
                    "bot": {"login": "Cardinal-git", "isGitHub": True, "role": "交付"},
                },
                "rankings": {
                    "0": {
                        "综合": [
                            [1, "lun", 240, [80, 40, 110, 10], 50, 2],
                            [2, "hp", 80, [20, 30, 25, 5], 18, 0],
                            [3, "bot", 999, [999, 0, 0, 0], 10, 0],
                        ]
                    }
                },
            }),
            encoding="utf-8",
        )

        builders_file = docs_dir / "builders.json"
        builders_file.write_text(
            json.dumps([
                {
                    "handle": "waterdolphinkiller",
                    "display_name": "waterdolphinkiller",
                    "level": 15,
                    "exp_percent": 75,
                    "titles": ["Beater", "World Architect"],
                    "floors": [1],
                    "la_bonuses": [],
                    "stats": {"lore": 85, "boss": 80, "map_env": 92, "audio": 70, "code": 95},
                    "quote": "Founder quote",
                },
                {
                    "handle": "HentaiP",
                    "display_name": "HentaiP",
                    "level": 3,
                    "exp_percent": 50,
                    "titles": ["Beater", "Aincrad Pioneer"],
                    "floors": [],
                    "la_bonuses": [],
                    "stats": {"lore": 65, "boss": 45, "map_env": 55, "audio": 40, "code": 60},
                    "quote": "old",
                },
            ]),
            encoding="utf-8",
        )

        profiles_file = docs_dir / "builder-profiles.json"
        profiles_file.write_text(
            json.dumps({
                "schema_version": 1,
                "profiles": {
                    "HentaiP": {"display_name": "へんたい", "quote": "メタモルフォーゼ"},
                },
            }),
            encoding="utf-8",
        )
        return {
            "root": tmp,
            "floors": floors_dir,
            "rfcs": rfcs_dir,
            "maintainers": maintainers_md,
            "builders": builders_file,
            "profiles": profiles_file,
            "ledger": ledger_path,
        }

    def test_released_pioneer_floor_never_demotes_and_preserves_profile(self):
        with tempfile.TemporaryDirectory() as td:
            fx = self._write_fixture_repo(Path(td))
            ordered, upgrades = sb.sync_builders(
                root=fx["root"],
                builders_file=fx["builders"],
                profiles_file=fx["profiles"],
                maintainers_file=fx["maintainers"],
                floors_dir=fx["floors"],
                rfcs_dir=fx["rfcs"],
                ledger_summary_path=fx["ledger"],
                pr_authors=["HentaiP", "Cardinal-git", "Lun8211"],
            )
            by_h = {b["handle"].lower(): b for b in ordered}

            # Excluded bot must never enter builders.json
            self.assertNotIn("cardinal-git", by_h)

            # @jeffery0103 released F021/F080/F094 -> stays COUNCIL, retains pioneer_floors & RFC, high level
            jef = by_h["jeffery0103"]
            self.assertEqual(sb.infer_tier(jef), "council")
            self.assertEqual(jef["floors"], [])
            self.assertEqual(jef["pioneer_floors"], [21, 80, 94])
            self.assertEqual(jef["rfcs"], ["RFC-0010"])
            self.assertGreaterEqual(jef["level"], 10)
            self.assertIn("rfc", jef["badges"])
            self.assertIn("pioneer", jef["badges"])

            # Non-council pioneer (@pioneeronly) still keeps KEEPER-tier anti-demotion protection
            pon = by_h["pioneeronly"]
            self.assertEqual(sb.infer_tier(pon), "keeper")
            self.assertEqual(pon["pioneer_floors"], [51])
            self.assertEqual(pon["floors"], [])

            # @HentaiP elevated from Lv.3 pioneer -> COUNCIL, custom display_name & quote preserved!
            hp = by_h["hentaip"]
            self.assertEqual(sb.infer_tier(hp), "council")
            self.assertEqual(hp["display_name"], "へんたい")
            self.assertEqual(hp["quote"], "メタモルフォーゼ")
            self.assertIn("RFC-0002", hp["rfcs"])
            self.assertIn("Release Steward", hp["titles"])
            self.assertIn("Vanguard Reviewer", hp["titles"])
            self.assertGreaterEqual(hp["level"], 9)

            # Upgrade detection reports HentaiP pioneer -> council
            self.assertTrue(any(u["handle"] == "HentaiP" and u["old_tier"] == "pioneer" and u["new_tier"] == "council" for u in upgrades))

            # Emeritus maintainer stays in council
            old = by_h["oldguard"]
            self.assertEqual(sb.infer_tier(old), "council")
            self.assertEqual(old["council_role"], "emeritus")

            # Confirmed steward gets council; unconfirmed steward stays pioneer
            self.assertEqual(sb.infer_tier(by_h["rg147258"]), "council")
            self.assertEqual(sb.infer_tier(by_h["pendingdev"]), "pioneer")

            # Markdown author bullet RFC parsed
            self.assertEqual(by_h["complexcattt-1105"]["rfcs"], ["RFC-0003"])

            # Sorting places founder first, then council
            self.assertEqual(ordered[0]["handle"], "waterdolphinkiller")
            self.assertEqual(sb.infer_tier(ordered[1]), "council")

    def test_update_monument_markdown_renders_council_and_icon_table(self):
        with tempfile.TemporaryDirectory() as td:
            fx = self._write_fixture_repo(Path(td))
            ordered, _ = sb.sync_builders(
                root=fx["root"],
                builders_file=fx["builders"],
                profiles_file=fx["profiles"],
                maintainers_file=fx["maintainers"],
                floors_dir=fx["floors"],
                rfcs_dir=fx["rfcs"],
                ledger_summary_path=fx["ledger"],
                pr_authors=["HentaiP"],
            )
            template = (
                "<!-- CORE_COUNCIL_START -->\n<!-- CORE_COUNCIL_END -->\n\n"
                "<!-- CONTRIBUTORS_TABLE_START -->\n"
                f"{sb.NEW_TABLE_HEADER}\n\n"
                "<!-- CONTRIBUTORS_TABLE_END -->\n"
            )
            out = sb.update_monument_markdown(template, ordered)
            self.assertIn("https://waterdolphinkiller.github.io/sao-100-floors/cards/HentaiP.svg", out)
            self.assertIn("<table>", out)
            self.assertIn("🛡️", out)
            self.assertIn("📜", out)
            self.assertIn("[@jeffery0103]", out)


if __name__ == "__main__":
    unittest.main()
