#!/usr/bin/env python3
"""
Floor-claim consistency checker for the SAO 100 Floors repository.

Zero-dependency (stdlib only), same style as scripts/validate_floors.py.
Report-only: it never closes, relabels or edits issues. With --comment it
may post ONE explanatory comment on the issue that triggered the run.

Checks (rules quoted from CONTRIBUTING.md):
  1. Duplicate open claims for the same floor
     （「尊重既有認領：若某層已有玩家開 Issue 認領……請優先等原認領者落地骨架」）
  2. New claims on floors that INDEX.md already assigns to another keeper
  3. Per-user concurrent claim cap
     （「同時認領上限：每位層主同時進行中的未完樓層以最多 3 層為原則」）
  4. Single-person claims on floor 100
     （「第 100 層保留為全社群共創層（不單人獨佔認領）」）
  5. INDEX.md drift: floor still shows ⬜ 待認領 although an open claim exists
  6. Claim issues whose floor number could not be parsed

Usage:
  python scripts/check_floor_claims.py                      # live GitHub API
  python scripts/check_floor_claims.py --issues-json f.json # offline
  python scripts/check_floor_claims.py --summary out.md     # write Markdown report
  python scripts/check_floor_claims.py --issue 130 --comment  # CI: comment on one issue

Environment: GITHUB_TOKEN (optional locally, required for --comment),
GITHUB_REPOSITORY (default waterdolphinkiller/sao-100-floors).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX_FILE = ROOT / "floors" / "INDEX.md"
DEFAULT_REPO = "waterdolphinkiller/sao-100-floors"
CLAIM_LABEL = "floor-claim"
CLAIM_CAP = 3
COMMUNITY_FLOORS = {100}
COMMENT_MARKER = "<!-- floor-claim-check -->"

TITLE_CLAIM_RE = re.compile(r"\[Floor Claim\]|認領第\s*\d")
FORM_FIELD_RE = re.compile(r"###\s*想認領的樓層編號[^\n]*\n+\s*(?:第\s*)?0*(\d{1,3})")
FLOOR_NUM_RES = [
    re.compile(r"第\s*0*(\d{1,3})\s*層"),
    re.compile(r"\bFloor\s*0*(\d{1,3})\b", re.IGNORECASE),
]
INDEX_ROW_RE = re.compile(r"^\|\s*(\d{3})\s*\|(.*)$")


@dataclass
class Claim:
    number: int
    user: str
    title: str
    created_at: str
    floor: int | None
    source: str  # form / title / body / none


@dataclass
class IndexRow:
    floor: int
    status: str
    keeper: str  # "" when none


@dataclass
class Report:
    findings: dict[str, list[str]] = field(default_factory=lambda: defaultdict(list))
    issue_notes: dict[int, list[str]] = field(default_factory=lambda: defaultdict(list))

    def add(self, section: str, text: str, issues: list[int]) -> None:
        self.findings[section].append(text)
        for n in issues:
            self.issue_notes[n].append(text)


# ---------------------------------------------------------------- data access

def api_get_all(repo: str, token: str | None) -> list[dict]:
    items: list[dict] = []
    page = 1
    while True:
        url = f"https://api.github.com/repos/{repo}/issues?state=all&per_page=100&page={page}"
        req = urllib.request.Request(url, headers=_headers(token))
        with urllib.request.urlopen(req, timeout=30) as resp:
            batch = json.load(resp)
        if not batch:
            return items
        items.extend(batch)
        page += 1


def _headers(token: str | None) -> dict[str, str]:
    h = {"Accept": "application/vnd.github+json", "User-Agent": "sao-floor-claim-check"}
    if token:
        h["Authorization"] = f"Bearer {token}"
    return h


def post_comment(repo: str, token: str, issue: int, body: str) -> None:
    url = f"https://api.github.com/repos/{repo}/issues/{issue}/comments"
    # Skip if we already commented on this issue (idempotent on edits/reruns).
    req = urllib.request.Request(url + "?per_page=100", headers=_headers(token))
    with urllib.request.urlopen(req, timeout=30) as resp:
        if any(COMMENT_MARKER in (c.get("body") or "") for c in json.load(resp)):
            print(f"#{issue}: check comment already present, skipping")
            return
    data = json.dumps({"body": body}).encode()
    req = urllib.request.Request(url, data=data, method="POST", headers=_headers(token))
    urllib.request.urlopen(req, timeout=30).close()


# ---------------------------------------------------------------- parsing

def is_claim(issue: dict) -> bool:
    if "pull_request" in issue:
        return False
    labels = {lb.get("name") for lb in issue.get("labels", [])}
    return CLAIM_LABEL in labels or bool(TITLE_CLAIM_RE.search(issue.get("title", "")))


def parse_floor(title: str, body: str) -> tuple[int | None, str]:
    m = FORM_FIELD_RE.search(body)
    if m:
        return _valid(int(m.group(1))), "form"
    for text, src in ((title, "title"), (body[:600], "body")):
        for rx in FLOOR_NUM_RES:
            m = rx.search(text)
            if m:
                return _valid(int(m.group(1))), src
    return None, "none"


def _valid(n: int) -> int | None:
    return n if 1 <= n <= 100 else None


def load_claims(issues: list[dict]) -> list[Claim]:
    claims = []
    for it in issues:
        if it.get("state") != "open" or not is_claim(it):
            continue
        floor, src = parse_floor(it.get("title", ""), it.get("body") or "")
        claims.append(Claim(it["number"], it["user"]["login"], it.get("title", ""),
                            it["created_at"], floor, src))
    return sorted(claims, key=lambda c: (c.created_at, c.number))


def load_index(path: Path) -> dict[int, IndexRow]:
    rows: dict[int, IndexRow] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = INDEX_ROW_RE.match(line)
        if not m:
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 6:
            continue
        status = cells[4]
        keeper = cells[5]
        # Floors marked 🤝 開放認領共創 have pioneer drafts preserved for reference,
        # but are explicitly open for a new Floor Keeper to claim cleanly.
        if status.startswith("🤝") or "開放認領" in status:
            keeper = ""
        else:
            keeper = keeper.lstrip("@") if keeper.startswith("@") else ""
        rows[int(cells[0])] = IndexRow(int(cells[0]), status, keeper)
    return rows


# ---------------------------------------------------------------- checks

def run_checks(claims: list[Claim], index: dict[int, IndexRow]) -> Report:
    rep = Report()
    by_floor: dict[int, list[Claim]] = defaultdict(list)
    for c in claims:
        if c.floor is None:
            rep.add("unparsed", f"#{c.number} @{c.user}「{c.title}」讀不到樓層編號", [c.number])
        else:
            by_floor[c.floor].append(c)

    for floor, cs in sorted(by_floor.items()):
        row = index.get(floor)
        keeper = row.keeper if row else ""

        # 4. community floor
        if floor in COMMUNITY_FLOORS:
            for c in cs:
                rep.add("community", f"第 {floor:03d} 層是全社群共創層，#{c.number} @{c.user} 為單人認領", [c.number])

        # 1. duplicates among open claims (distinct users)
        users = []
        for c in cs:
            if c.user not in users:
                users.append(c.user)
        if len(users) > 1 and not keeper:
            first = cs[0]
            later = [c for c in cs if c.user != first.user]
            desc = "、".join(f"#{c.number} @{c.user}" for c in later)
            rep.add("duplicate",
                    f"第 {floor:03d} 層：最早認領為 #{first.number} @{first.user}（{first.created_at[:10]}），後續還有 {desc}",
                    [c.number for c in cs])
        same_user_dupes = [c for c in cs if sum(x.user == c.user for x in cs) > 1]
        if same_user_dupes:
            nums = sorted({c.number for c in same_user_dupes})
            rep.add("self_duplicate", f"第 {floor:03d} 層：同一人重複開了認領 issue " +
                    "、".join(f"#{n}" for n in nums), nums)

        # 2. claims against an INDEX keeper
        if keeper:
            for c in cs:
                if c.user.lower() != keeper.lower():
                    rep.add("keeper_conflict",
                            f"第 {floor:03d} 層在 INDEX 已登記層主 @{keeper}（{row.status}），#{c.number} @{c.user} 又認領",
                            [c.number])

        # 5. INDEX drift
        if row and row.status.startswith("⬜") and not keeper:
            nums = "、".join(f"#{c.number}" for c in cs)
            rep.add("index_drift", f"第 {floor:03d} 層 INDEX 仍是「{row.status}」，但已有 open 認領 {nums}", [])

    # 3. per-user cap: open claims + INDEX keeper floors that are not complete
    active: dict[str, set[int]] = defaultdict(set)
    first_issue: dict[tuple[str, int], int] = {}
    for c in claims:
        if c.floor is None or c.floor in COMMUNITY_FLOORS:
            continue
        row = index.get(c.floor)
        if row and row.status.startswith("🟢"):
            continue
        active[c.user.lower()].add(c.floor)
        first_issue.setdefault((c.user.lower(), c.floor), c.number)
    for row in index.values():
        if row.keeper and not row.status.startswith("🟢") and row.floor not in COMMUNITY_FLOORS:
            active[row.keeper.lower()].add(row.floor)
    merged: dict[str, set[int]] = defaultdict(set)
    for row in index.values():
        if row.keeper:
            merged[row.keeper.lower()].add(row.floor)
    for user, floors in sorted(active.items(), key=lambda kv: -len(kv[1])):
        if len(floors) > CLAIM_CAP:
            fl = "、".join(f"{f:03d}" for f in sorted(floors))
            pending = sorted(floors - merged[user])
            nums = [n for (u, f), n in first_issue.items() if u == user and f in pending]
            rep.add("cap",
                    f"@{user} 同時進行中 {len(floors)} 層（上限 {CLAIM_CAP}）：{fl}；"
                    f"其中 {len(pending)} 層只有認領、尚無合併內容"
                    + (f"（{'、'.join(f'{f:03d}' for f in pending)}）" if pending else ""),
                    nums)
    return rep


# ---------------------------------------------------------------- output

SECTIONS = [
    ("duplicate", "🔁 同層多人認領"),
    ("keeper_conflict", "🏰 認領已有層主的樓層"),
    ("cap", "📦 超過同時認領上限"),
    ("community", "👑 第 100 層單人認領"),
    ("self_duplicate", "📄 同一人重複開 issue"),
    ("index_drift", "🗺️ INDEX.md 狀態未同步"),
    ("unparsed", "❓ 讀不到樓層編號"),
]


def render_summary(rep: Report, n_claims: int) -> str:
    out = ["# 🏰 樓層認領一致性報告", "",
           f"掃描 open 認領 issue：{n_claims} 件。本報告僅供維護者參考，不會自動關閉或改標籤。", ""]
    if not rep.findings:
        out.append("✅ 沒有發現衝突。")
    for key, title in SECTIONS:
        items = rep.findings.get(key)
        if items:
            out += [f"## {title}（{len(items)}）", ""] + [f"- {t}" for t in items] + [""]
    return "\n".join(out)


def render_comment(notes: list[str]) -> str:
    lines = [COMMENT_MARKER, "### 🧭 [SYSTEM] 樓層認領檢查", "",
             "自動檢查發現這則認領可能需要協調：", ""]
    lines += [f"- {t}" for t in notes]
    lines += ["",
              "依 [`CONTRIBUTING.md`](../blob/main/CONTRIBUTING.md) 的認領節奏：已有認領的樓層請先等原認領者落地骨架，"
              "再以 Tier 2 相容擴寫共同協作；每人同時進行中的未完樓層以 3 層為原則；第 100 層為全社群共創層。",
              "",
              "> 這是自動提示，不代表認領被拒絕；最後由維護者判斷。"]
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    ap.add_argument("--issues-json", type=Path, help="offline issues dump (GitHub API format)")
    ap.add_argument("--index", type=Path, default=INDEX_FILE)
    ap.add_argument("--summary", type=Path, help="write Markdown report here")
    ap.add_argument("--issue", type=int, help="only report/comment for this issue number")
    ap.add_argument("--comment", action="store_true", help="post a comment on --issue if it has findings")
    ap.add_argument("--json", action="store_true", help="print findings as JSON")
    args = ap.parse_args()

    repo = os.environ.get("GITHUB_REPOSITORY", DEFAULT_REPO)
    token = os.environ.get("GITHUB_TOKEN")
    issues = (json.loads(args.issues_json.read_text(encoding="utf-8"))
              if args.issues_json else api_get_all(repo, token))
    claims = load_claims(issues)
    rep = run_checks(claims, load_index(args.index))
    summary = render_summary(rep, len(claims))

    if args.summary:
        args.summary.write_text(summary + "\n", encoding="utf-8")
    if args.json:
        print(json.dumps({"findings": rep.findings,
                          "issues": {str(k): v for k, v in rep.issue_notes.items()}},
                         ensure_ascii=False, indent=2))
    elif args.issue is None:
        print(summary)

    if args.issue is not None:
        notes = rep.issue_notes.get(args.issue, [])
        print(f"#{args.issue}: {len(notes)} finding(s)")
        for t in notes:
            print(f"  - {t}")
        if notes and args.comment:
            if not token:
                print("GITHUB_TOKEN is required for --comment", file=sys.stderr)
                return 2
            post_comment(repo, token, args.issue, render_comment(notes))
    return 0  # report-only: never fail CI


if __name__ == "__main__":
    sys.exit(main())
