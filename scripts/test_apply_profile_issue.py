#!/usr/bin/env python3
"""Offline unit tests for scripts/apply_profile_issue.py (all writes go to temp dirs)."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import apply_profile_issue as api  # noqa: E402
import sync_builders as sb  # noqa: E402


def make_issue_body(
    display_name: str = "_No response_",
    quote: str = "_No response_",
    confirmed: bool = True,
) -> str:
    box = "X" if confirmed else " "
    return (
        "### 新卡面暱稱（display_name，選填）\n\n"
        f"{display_name}\n\n"
        "### 個人卡底台詞（quote，選填）\n\n"
        f"{quote}\n\n"
        "### 規則確認\n\n"
        f"- [{box}] 我確認此設定僅用於我本人的狀態卡，遵守防冒名規範且不含不當內容。\n"
    )


class ApplyProfileIssueTests(unittest.TestCase):
    def _setup_fixture(self, tmpdir: Path, profiles: dict | None = None) -> tuple[Path, Path, Path]:
        profiles_file = tmpdir / "builder-profiles.json"
        profiles_file.write_text(
            json.dumps(
                {
                    "schema_version": 1,
                    "profiles": profiles if profiles is not None else {
                        "billcheng749": {"display_name": "SmileBear"},
                    },
                },
                ensure_ascii=False,
                indent=2,
            ) + "\n",
            encoding="utf-8",
        )
        builders_file = tmpdir / "builders.json"
        builders_file.write_text(
            json.dumps(
                [
                    {"handle": "waterdolphinkiller", "display_name": "waterdolphinkiller"},
                    {"handle": "alice-01", "display_name": "alice-01"},
                ],
                ensure_ascii=False,
                indent=2,
            ) + "\n",
            encoding="utf-8",
        )
        floors_dir = tmpdir / "floors"
        f51 = floors_dir / "floor-051"
        f51.mkdir(parents=True)
        (f51 / "README.md").write_text(
            '---\nfloor: 51\nfloor_keeper: "SmileBear (@billcheng749)"\n---\n# Floor 51\n',
            encoding="utf-8",
        )
        return profiles_file, builders_file, floors_dir

    def test_creates_new_profile_and_preserves_other_entries(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))
            body = make_issue_body(display_name="  星塵劍士 Alice  ", quote="守護第 12 層的微光。")
            res = api.apply_profile_request(
                author="alice-01",
                body=body,
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
            )
            self.assertEqual(res["status"], "updated")
            self.assertEqual(res["branch"], "card-profile/alice-01")
            self.assertTrue(res["is_known_builder"])
            saved = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(
                saved["profiles"],
                {
                    "billcheng749": {"display_name": "SmileBear"},
                    "alice-01": {
                        "display_name": "星塵劍士 Alice",
                        "quote": "守護第 12 層的微光。",
                    },
                },
            )
            sb.validate_builder_profiles(saved)

    def test_partial_update_keeps_existing_other_field_and_canonicalizes_case(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(
                Path(td),
                profiles={"BillCheng749": {"display_name": "SmileBear"}},
            )
            body = make_issue_body(display_name="_No response_", quote="未完工的維修夾層。")
            res = api.apply_profile_request(
                author="billcheng749",
                body=body,
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
            )
            self.assertEqual(res["status"], "updated")
            saved = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(list(saved["profiles"].keys()), ["billcheng749"])
            self.assertEqual(
                saved["profiles"]["billcheng749"],
                {"display_name": "SmileBear", "quote": "未完工的維修夾層。"},
            )

    def test_reset_single_field_and_reset_all_removes_empty_profile(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(
                Path(td),
                profiles={
                    "billcheng749": {"display_name": "SmileBear", "quote": "舊台詞"},
                },
            )
            res1 = api.apply_profile_request(
                author="billcheng749",
                body=make_issue_body(display_name="_No response_", quote="reset"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
            )
            self.assertEqual(res1["status"], "updated")
            saved1 = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(saved1["profiles"], {"billcheng749": {"display_name": "SmileBear"}})

            res2 = api.apply_profile_request(
                author="billcheng749",
                body=make_issue_body(display_name="RESET", quote="_No response_"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
            )
            self.assertEqual(res2["status"], "updated")
            saved2 = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(saved2["profiles"], {})
            sb.validate_builder_profiles(saved2)

    def test_no_change_returns_no_change_without_mutating_file(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))
            before = profiles_file.read_text(encoding="utf-8")
            res = api.apply_profile_request(
                author="billcheng749",
                body=make_issue_body(display_name="SmileBear", quote="_No response_"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
            )
            self.assertEqual(res["status"], "no_change")
            self.assertEqual(profiles_file.read_text(encoding="utf-8"), before)

    def test_rejects_empty_fields_missing_confirmation_and_bots(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))

            res_blank = api.apply_profile_request(
                author="alice-01",
                body=make_issue_body(),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
            )
            self.assertEqual(res_blank["status"], "error")

            res_unconfirmed = api.apply_profile_request(
                author="alice-01",
                body=make_issue_body(display_name="Alice", confirmed=False),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
            )
            self.assertEqual(res_unconfirmed["status"], "error")

            res_bot = api.apply_profile_request(
                author="github-actions[bot]",
                body=make_issue_body(display_name="BotName"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
            )
            self.assertEqual(res_bot["status"], "error")

    def test_enforces_guardrails_reserved_names_bidi_multiline_and_impersonation(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))
            bad_cases = [
                make_issue_body(display_name="@alice-01"),
                make_issue_body(display_name="Cardinal System"),
                make_issue_body(display_name="Founder"),
                make_issue_body(display_name="A" * (sb.DISPLAY_NAME_MAX_LEN + 1)),
                make_issue_body(display_name="Line1\nLine2"),
                make_issue_body(display_name="Spoof\u202eName"),
                make_issue_body(display_name="billcheng749"),  # impersonates floor-051 keeper
                make_issue_body(display_name="WaterDolphinKiller"),  # impersonates builders.json handle
                make_issue_body(quote="語" * (sb.QUOTE_MAX_LEN + 1)),
                make_issue_body(quote="Line1\nLine2"),
            ]
            for body in bad_cases:
                res = api.apply_profile_request(
                    author="alice-01",
                    body=body,
                    profiles_file=profiles_file,
                    builders_file=builders_file,
                    floors_dir=floors_dir,
                    write=True,
                )
                self.assertEqual(res["status"], "error", f"Expected error for:\n{body}")

            # Ensure file was never corrupted by rejected requests.
            saved = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(saved["profiles"], {"billcheng749": {"display_name": "SmileBear"}})

    def test_require_contributor_blocks_non_contributors_and_allows_merged_pr_authors(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))
            before = profiles_file.read_text(encoding="utf-8")

            # Unknown account blocked when require_contributor=True (no file mutation).
            res_blocked = api.apply_profile_request(
                author="random-spammer",
                body=make_issue_body(display_name="Spammer"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
                require_contributor=True,
                has_merged_pr=False,
            )
            self.assertEqual(res_blocked["status"], "not_eligible")
            self.assertFalse(res_blocked["is_known_builder"])
            self.assertEqual(profiles_file.read_text(encoding="utf-8"), before)

            # Non-floor contributor with a verified merged PR is allowed.
            res_merged = api.apply_profile_request(
                author="pr-contributor-42",
                body=make_issue_body(display_name="翻譯拓荒者"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
                require_contributor=True,
                has_merged_pr=True,
            )
            self.assertEqual(res_merged["status"], "updated")
            self.assertTrue(res_merged["is_known_builder"])
            saved = json.loads(profiles_file.read_text(encoding="utf-8"))
            self.assertEqual(saved["profiles"]["pr-contributor-42"]["display_name"], "翻譯拓荒者")

    def test_unknown_future_contributor_is_allowed_when_gate_disabled(self):
        with tempfile.TemporaryDirectory() as td:
            profiles_file, builders_file, floors_dir = self._setup_fixture(Path(td))
            res = api.apply_profile_request(
                author="newcomer-99",
                body=make_issue_body(display_name="新進劍士"),
                profiles_file=profiles_file,
                builders_file=builders_file,
                floors_dir=floors_dir,
                write=True,
                require_contributor=False,
            )
            self.assertEqual(res["status"], "updated")
            self.assertFalse(res["is_known_builder"])

    def test_cli_writes_output_json_and_exit_code(self):
        with tempfile.TemporaryDirectory() as td:
            tdir = Path(td)
            profiles_file, builders_file, floors_dir = self._setup_fixture(tdir)
            body_file = tdir / "issue.md"
            out_json = tdir / "result.json"
            body_file.write_text(make_issue_body(display_name="SwordArtAlice"), encoding="utf-8")

            rc = api.main([
                "--author", "alice-01",
                "--body-file", str(body_file),
                "--profiles", str(profiles_file),
                "--builders", str(builders_file),
                "--floors-dir", str(floors_dir),
                "--write",
                "--output-json", str(out_json),
            ])
            self.assertEqual(rc, 0)
            res = json.loads(out_json.read_text(encoding="utf-8"))
            self.assertEqual(res["status"], "updated")
            self.assertEqual(res["current"]["display_name"], "SwordArtAlice")

    def test_issue_template_file_exists_and_contains_expected_headers(self):
        template = sb.ROOT / ".github" / "ISSUE_TEMPLATE" / "player-card-profile.yml"
        self.assertTrue(template.is_file(), "player-card-profile.yml template must exist")
        text = template.read_text(encoding="utf-8")
        self.assertIn("display_name", text)
        self.assertIn("quote", text)
        self.assertIn("規則確認", text)


if __name__ == "__main__":
    unittest.main()
