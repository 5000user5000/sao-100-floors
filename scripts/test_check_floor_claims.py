#!/usr/bin/env python3
"""Unit tests for check_floor_claims.py (stdlib unittest, no network)."""

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_floor_claims as cfc  # noqa: E402

INDEX = """\
| 樓層 | 名稱 | 類型 | 直徑 | 狀態 | 層主 | 目錄 |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| 004 | 水都 | ⭐ 原著錨點 | 9.7 km | ⬜ 待認領 | — | — |
| 020 | 太陽平原 | ✨ 自由原創 | 8.1 km | 🟢 已完工 | @keeper | [`floor-020/`](./floor-020/) |
| 030 | 自由 | ✨ 自由原創 | 7.1 km | ⬜ 待認領 | — | — |
| 100 | 紅玉宮 | ⭐ 原著錨點 | 0.3 km | ⬜ 待認領 | — | — |
"""


def issue(n, user, title, body="", created="2026-12-13T00:00:00Z", labels=("floor-claim",), state="open"):
    return {"number": n, "user": {"login": user}, "title": title, "body": body,
            "created_at": created, "labels": [{"name": x} for x in labels], "state": state}


class ParseTests(unittest.TestCase):
    def test_form_field_wins(self):
        self.assertEqual(cfc.parse_floor("麻法無邊", "### 想認領的樓層編號（1–100）\n\n020\n"), (20, "form"))

    def test_title_variants(self):
        for t in ("[Floor Claim] 認領第 011 層：", "🏰認領第 76層：", "[Floor Claim] 認領第 9 層："):
            self.assertIsNotNone(cfc.parse_floor(t, "")[0], t)

    def test_body_fallback_and_range(self):
        self.assertEqual(cfc.parse_floor("星辉垂钓", "**第 30 層：星垂鏡湖鎮**")[0], 30)
        self.assertIsNone(cfc.parse_floor("認領第 101 層", "")[0])

    def test_pr_and_submission_not_claims(self):
        self.assertFalse(cfc.is_claim({**issue(1, "a", "[Floor Claim] x"), "pull_request": {}}))
        self.assertFalse(cfc.is_claim(issue(2, "a", "🏰 [Floor 083] 骨架（認領 Issue #123）", labels=())))


class CheckTests(unittest.TestCase):
    def run_checks(self, issues):
        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as f:
            f.write(INDEX)
        return cfc.run_checks(cfc.load_claims(issues), cfc.load_index(Path(f.name)))

    def test_duplicate_first_come(self):
        rep = self.run_checks([
            issue(13, "early", "[Floor Claim] 認領第 004 層", created="2026-12-13T01:00:00Z"),
            issue(64, "late", "[Floor Claim] 認領第 004 層", created="2026-12-13T05:00:00Z"),
        ])
        self.assertIn("最早認領為 #13 @early", rep.findings["duplicate"][0])
        self.assertTrue(rep.issue_notes[64])

    def test_keeper_conflict_not_duplicate(self):
        rep = self.run_checks([
            issue(19, "other", "x", "### 想認領的樓層編號（1–100）\n\n20", created="2026-12-13T00:00:00Z"),
            issue(20, "keeper", "[Floor Claim] 認領第 020 層", created="2026-12-13T00:01:00Z"),
        ])
        self.assertNotIn("duplicate", rep.findings)
        self.assertEqual(len(rep.findings["keeper_conflict"]), 1)
        self.assertNotIn(20, rep.issue_notes)

    def test_cap_and_community(self):
        rep = self.run_checks([issue(i, "busy", f"[Floor Claim] 認領第 {f:03d} 層")
                               for i, f in enumerate([4, 30, 41, 42, 100], start=1)])
        self.assertIn("同時進行中 4 層", rep.findings["cap"][0])
        self.assertEqual(len(rep.findings["community"]), 1)

    def test_closed_claims_ignored(self):
        rep = self.run_checks([
            issue(1, "a", "[Floor Claim] 認領第 004 層"),
            issue(2, "b", "[Floor Claim] 認領第 004 層", state="closed"),
        ])
        self.assertNotIn("duplicate", rep.findings)


if __name__ == "__main__":
    unittest.main()
