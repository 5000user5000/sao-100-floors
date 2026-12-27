#!/usr/bin/env python3
"""
Autonomous AI Agent PR Gate for the SAO 100 Floors repository (Issue #936).

Zero-dependency (stdlib only), read-only enforcement gate.
Designed to run via `pull_request_target` on the trusted base branch (`main`)
with `contents: read` and `pull-requests: read` only, so an untrusted PR can
NEVER tamper with the workflow definition, `.github/autonomous-agents.json`,
or this script.

Checks:
  1. Non-registered (human) accounts:
     - Must NOT check the autonomous AI disclosure box in the PR template.
     - If PR commits include a registered autonomous AI account, prints a
       non-blocking advisory reminder in Job Summary so the human PR author
       confirms line-by-line review (does not block human Draft adoption).
  2. Registered autonomous AI accounts (`.github/autonomous-agents.json`):
     - `status == "suspended"` -> immediate hard block (even on Draft PRs).
     - Any path containing `..` segments -> hard block (even on Draft PRs).
     - Any added/modified symlink (`120000`) or submodule (`160000`) -> hard
       block (even on Draft PRs).
     - Any modified / deleted / renamed file hitting `denied_paths` (case-
       insensitive, includes rename `previous_filename`) -> hard block (even
       on Draft PRs).
     - Trial expiry (`status == "trial"` and today > `trial_expires_at`):
       warns (default) or blocks depending on `defaults.trial_expiry_mode`.
     - Ready (non-Draft) PRs additionally enforce:
       a) PR disclosure checkboxes (ignoring code fences and HTML comments):
          MUST check the autonomous-AI box and MUST NOT check "純人類原創" or
          "已由本人逐字審校".
       b) Open Ready PR cap (`max_open_ready_prs`, default 5).
       c) Medium/large or shared-module Ready PR cap (`max_open_large_ready_prs`,
          default 2, triggered when current PR is > 300 lines or touches
          `shared_module_globs`).
  3. Advisory notes (never block):
     - Reminds reviewers when a registered agent touches `floors/floor-NNN/**` or
       `docs/demos/floor-NNN/**` to verify Floor Keeper consent (or `ai_seed_draft`
       rules on unclaimed/community floors).
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import posixpath
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_PATH = ROOT / ".github" / "autonomous-agents.json"
DEFAULT_REPO = "waterdolphinkiller/sao-100-floors"
USER_AGENT = "sao-100-floors-autonomous-agent-gate/1.1"

# Match PR template checkboxes robustly (CRLF/LF, arbitrary leading spaces, -/*/+ bullets, [x]/[X]).
CHECKED_HUMAN_ORIGINAL_RE = re.compile(
    r"^\s*[-*+]\s*\[[xX]\]\s*純人類原創", re.MULTILINE
)
CHECKED_HUMAN_REVIEWED_AI_RE = re.compile(
    r"^\s*[-*+]\s*\[[xX]\]\s*使用\s*AI\s*輔助[^\n]*逐字審校", re.MULTILINE
)
CHECKED_AUTONOMOUS_AI_RE = re.compile(
    r"^\s*[-*+]\s*\[[xX]\]\s*經登記之自主\s*AI\s*帳號獨立製作", re.MULTILINE
)
FLOOR_PATH_RE = re.compile(r"^(?:floors|docs/demos)/(floor-\d{3})(?:/|$)", re.IGNORECASE)
FENCE_OPEN_RE = re.compile(r"^[ \t]{0,3}(`{3,}|~{3,})(.*)$")
SPECIAL_GIT_MODES = {"120000": "symlink", "160000": "submodule"}


def _strip_comments_and_fences(text: str) -> str:
    """
    Remove CommonMark fenced code blocks and HTML comments using a line-by-line
    state machine so `<!--\\n```\\n-->` and ```` ```\\n<!--\\n``` ```` cannot swallow
    real checkboxes rendered on GitHub.
    """
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    out_lines: list[str] = []
    fence_char = ""
    fence_len = 0
    in_comment = False

    for line in normalized.split("\n"):
        if fence_char:
            close_m = re.match(
                rf"^[ \t]{{0,3}}{re.escape(fence_char)}{{{fence_len},}}[ \t]*$", line
            )
            if close_m:
                fence_char = ""
                fence_len = 0
            continue

        if not in_comment:
            fence_m = FENCE_OPEN_RE.match(line)
            if fence_m:
                marker, info = fence_m.group(1), fence_m.group(2)
                # CommonMark: backtick fence info strings cannot contain backticks.
                if marker[0] != "`" or "`" not in info:
                    fence_char = marker[0]
                    fence_len = len(marker)
                    continue

        # Strip HTML comment spans on this line while tracking multi-line state.
        kept: list[str] = []
        pos = 0
        line_len = len(line)
        while pos < line_len:
            if in_comment:
                end = line.find("-->", pos)
                if end == -1:
                    pos = line_len
                else:
                    in_comment = False
                    pos = end + 3
            else:
                start = line.find("<!--", pos)
                if start == -1:
                    kept.append(line[pos:])
                    pos = line_len
                else:
                    kept.append(line[pos:start])
                    in_comment = True
                    pos = start + 4
        if kept:
            out_lines.append("".join(kept))

    return "\n".join(out_lines)


@dataclass
class ChangedFile:
    filename: str
    previous_filename: str | None = None
    additions: int = 0
    deletions: int = 0
    status: str = "modified"
    mode: str = ""  # "120000" (symlink), "160000" (submodule), "100644", etc.


@dataclass
class PullRequestInfo:
    number: int
    author: str
    draft: bool
    body: str
    additions: int = 0
    deletions: int = 0
    head_sha: str = ""
    files: list[ChangedFile] = field(default_factory=list)
    commit_authors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass
class GateResult:
    ok: bool
    is_autonomous_agent: bool
    agent_config: dict[str, Any] | None
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    ready_count: int = 0
    large_ready_count: int = 0
    current_is_large: bool = False
    touched_floors: list[str] = field(default_factory=list)


def has_parent_traversal(path: str) -> bool:
    parts = path.replace("\\", "/").split("/")
    return any(seg == ".." for seg in parts)


def normalize_repo_path(path: str) -> str:
    cleaned = path.replace("\\", "/").strip()
    if not cleaned:
        return ""
    norm = posixpath.normpath(cleaned)
    if norm == ".":
        return ""
    return norm.lstrip("/")


def _glob_to_regex(pattern: str) -> re.Pattern[str]:
    """
    Convert a repo-relative glob pattern supporting `*`, `?`, and `**` into a
    case-insensitive full-match regex.
    """
    pat = normalize_repo_path(pattern).casefold()
    i = 0
    n = len(pat)
    out: list[str] = ["^"]
    while i < n:
        ch = pat[i]
        if ch == "*":
            if i + 1 < n and pat[i + 1] == "*":
                if i + 2 < n and pat[i + 2] == "/":
                    # `**/` matches zero or more directories (root or any subdirectory)
                    out.append("(?:.+/)?")
                    i += 3
                else:
                    out.append(".*")
                    i += 2
            else:
                out.append("[^/]*")
                i += 1
        elif ch == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(ch))
            i += 1
    out.append("$")
    return re.compile("".join(out))


def path_matches_any(path: str, patterns: list[str]) -> str | None:
    norm = normalize_repo_path(path).casefold()
    if not norm:
        return None
    for pat in patterns:
        if _glob_to_regex(pat).match(norm):
            return pat
    return None


def _validate_int_field(container: dict[str, Any], key: str, *, min_value: int, ctx: str) -> None:
    if key not in container:
        return
    val = container[key]
    if isinstance(val, bool) or not isinstance(val, int) or val < min_value:
        raise ValueError(f"{ctx} `{key}` must be an integer >= {min_value} (got {val!r}).")


def load_config(config_path: Path) -> dict[str, Any]:
    raw = json.loads(config_path.read_text(encoding="utf-8-sig"))
    if not isinstance(raw, dict):
        raise ValueError("Config root must be a JSON object.")
    denied = raw.get("denied_paths")
    if not isinstance(denied, list) or not denied or not all(
        isinstance(p, str) and p.strip() for p in denied
    ):
        raise ValueError("Config `denied_paths` must be a non-empty list of non-empty strings.")
    if "defaults" in raw:
        defaults = raw["defaults"]
        if not isinstance(defaults, dict):
            raise ValueError("Config `defaults` must be a JSON object.")
        if "trial_expiry_mode" in defaults:
            mode = defaults["trial_expiry_mode"]
            if not isinstance(mode, str) or mode.strip().lower() not in {"warn", "block"}:
                raise ValueError(
                    f"Config `defaults.trial_expiry_mode` must be 'warn' or 'block' (got {mode!r})."
                )
        if "shared_module_globs" in defaults:
            globs = defaults["shared_module_globs"]
            if not isinstance(globs, list) or not globs or not all(
                isinstance(g, str) and g.strip() for g in globs
            ):
                raise ValueError(
                    "Config `defaults.shared_module_globs` must be a non-empty list of non-empty strings."
                )
        _validate_int_field(defaults, "max_open_ready_prs", min_value=1, ctx="Config `defaults`")
        _validate_int_field(defaults, "max_open_large_ready_prs", min_value=1, ctx="Config `defaults`")
        _validate_int_field(defaults, "large_pr_line_threshold", min_value=0, ctx="Config `defaults`")
    if not isinstance(raw.get("agents"), list):
        raise ValueError("Config `agents` must be a list.")
    for idx, entry in enumerate(raw["agents"]):
        if not isinstance(entry, dict):
            raise ValueError(f"Agent entry #{idx} must be an object.")
        for req in ("account", "operator", "status"):
            if not isinstance(entry.get(req), str) or not entry[req].strip():
                raise ValueError(f"Agent entry #{idx} missing required string `{req}`.")
        if entry["status"] not in {"trial", "active", "suspended"}:
            raise ValueError(
                f"Agent `{entry['account']}` has invalid status `{entry['status']}` "
                "(expected trial|active|suspended)."
            )
        _validate_int_field(
            entry, "max_open_ready_prs", min_value=1, ctx=f"Agent `{entry['account']}`"
        )
        _validate_int_field(
            entry, "max_open_large_ready_prs", min_value=1, ctx=f"Agent `{entry['account']}`"
        )
    return raw


def find_agent(config: dict[str, Any], login: str) -> dict[str, Any] | None:
    target = login.strip().casefold()
    if not target:
        return None
    for entry in config.get("agents") or []:
        if str(entry.get("account") or "").strip().casefold() == target:
            return entry
    return None


def is_pr_large_or_shared(
    pr: PullRequestInfo,
    *,
    line_threshold: int,
    shared_globs: list[str],
) -> bool:
    total_lines = max(0, pr.additions) + max(0, pr.deletions)
    if total_lines > line_threshold:
        return True
    for f in pr.files:
        if path_matches_any(f.filename, shared_globs):
            return True
        if f.previous_filename and path_matches_any(f.previous_filename, shared_globs):
            return True
    return False


def evaluate_pr(
    pr: PullRequestInfo,
    config: dict[str, Any],
    open_ready_prs_by_author: list[PullRequestInfo],
    *,
    today: datetime.date | None = None,
) -> GateResult:
    defaults = config.get("defaults") or {}
    denied_paths: list[str] = list(config.get("denied_paths") or [])
    shared_globs: list[str] = list(defaults.get("shared_module_globs") or ["docs/shared/**"])
    max_ready = int(defaults.get("max_open_ready_prs", 5))
    max_large_ready = int(defaults.get("max_open_large_ready_prs", 2))
    line_threshold = int(defaults.get("large_pr_line_threshold", 300))
    trial_expiry_mode = str(defaults.get("trial_expiry_mode", "warn")).strip().lower()

    agent = find_agent(config, pr.author)
    body = _strip_comments_and_fences(pr.body or "")

    # 1. Human / non-registered contributor path
    if agent is None:
        errors: list[str] = []
        notes: list[str] = []
        if CHECKED_AUTONOMOUS_AI_RE.search(body):
            errors.append(
                f"帳號 `@{pr.author}` 不在 `.github/autonomous-agents.json` 白名單中，"
                "不得勾選「經登記之自主 AI 帳號獨立製作」；請改勾一般人類原創或經本人逐字審校之 AI 協作聲明。"
            )
        agent_committers = sorted(
            {
                find_agent(config, login)["account"]
                for login in pr.commit_authors
                if find_agent(config, login) is not None
            }
        )
        if agent_committers:
            who = ", ".join(f"`@{a}`" for a in agent_committers)
            notes.append(
                f"本 PR 由一般貢獻者 `@{pr.author}` 開啟，但提交紀錄包含自主 AI 帳號（{who}）："
                "請 PR 作者確認已逐字審校全部改動並承擔一般人類 PR 責任（自主 AI 帳號亦不得直接推送至他人 PR 分支）。"
            )
        return GateResult(
            ok=not errors,
            is_autonomous_agent=False,
            agent_config=None,
            errors=errors,
            warnings=list(pr.warnings),
            notes=notes,
        )

    # Allow per-agent overrides if present
    max_ready = int(agent.get("max_open_ready_prs", max_ready))
    max_large_ready = int(agent.get("max_open_large_ready_prs", max_large_ready))

    errors = []
    warnings: list[str] = list(pr.warnings)
    notes = []

    # 2. Kill-switch status check (applies even on Draft PRs)
    status = str(agent.get("status") or "").strip().lower()
    if status == "suspended":
        errors.append(
            f"自主 AI 帳號 `@{agent['account']}` 目前在 `.github/autonomous-agents.json` "
            f"已標記為 `suspended`（已觸發一鍵熔斷），全面暫停合併。請聯絡營運者 `@{agent['operator']}` 與維護者。"
        )
    elif status == "trial":
        exp_raw = str(agent.get("trial_expires_at") or "").strip()
        if exp_raw:
            try:
                exp_date = datetime.date.fromisoformat(exp_raw)
                now_date = today or datetime.datetime.now(datetime.timezone.utc).date()
                if now_date > exp_date:
                    msg = (
                        f"自主 AI 帳號 `@{agent['account']}` 的 30 天試行期已於 `{exp_raw}` 屆滿，"
                        "請維護者進行公開複盤並更新 `.github/autonomous-agents.json` 狀態（轉 `active`、延長或 `suspended`）。"
                    )
                    if trial_expiry_mode == "block":
                        errors.append(msg)
                    else:
                        warnings.append(msg)
            except ValueError:
                warnings.append(f"`trial_expires_at` 格式無法解析：`{exp_raw}`（應為 YYYY-MM-DD）。")

    # 3. Path traversal, symlink/submodule, and hard-denied paths check (applies even on Draft PRs)
    traversal_hits: list[str] = []
    special_mode_hits: list[str] = []
    denied_hits: list[str] = []
    floors_seen: set[str] = set()

    for f in pr.files:
        for label, raw_path in (("path", f.filename), ("renamed from", f.previous_filename)):
            if not raw_path:
                continue
            if has_parent_traversal(raw_path):
                suffix = f" ({label})" if label != "path" else ""
                traversal_hits.append(f"`{raw_path}`{suffix}")
                continue
            matched = path_matches_any(raw_path, denied_paths)
            if matched:
                suffix = f" ({label})" if label != "path" else ""
                denied_hits.append(f"`{normalize_repo_path(raw_path)}`{suffix} 命中禁區 `{matched}`")
            m_floor = FLOOR_PATH_RE.match(normalize_repo_path(raw_path))
            if m_floor:
                floors_seen.add(m_floor.group(1).lower())

        if f.status != "removed" and f.mode in SPECIAL_GIT_MODES:
            kind = SPECIAL_GIT_MODES[f.mode]
            special_mode_hits.append(f"`{normalize_repo_path(f.filename)}` (git mode `{f.mode}` / {kind})")

    if traversal_hits:
        errors.append(
            "偵測到含 `..` 路徑段之異常檔案路徑，拒絕放行：\n  - " + "\n  - ".join(traversal_hits)
        )
    if special_mode_hits:
        errors.append(
            "自主 AI 帳號不得新增或修改符號連結（symlink）或子模組（submodule）：\n  - "
            + "\n  - ".join(special_mode_hits)
        )
    if denied_hits:
        errors.append(
            "自主 AI 帳號觸及絕對禁區路徑（僅能由真人維護者修改，AI 請於 Issue 提議）：\n  - "
            + "\n  - ".join(denied_hits)
        )

    touched_floors = sorted(floors_seen)
    if touched_floors:
        notes.append(
            "本 PR 觸及樓層路徑（"
            + ", ".join(f"`{fl}`" for fl in touched_floors)
            + "）：若屬已有層主樓層，合併前請確認已取得層主／`human_curator` 同意；"
            "若屬無人認領／社群共維護層，請確認標註 `human_reviewed: false` 與 `ai_seed_draft: true`。"
        )

    # 4. PR template disclosure consistency
    checked_orig = bool(CHECKED_HUMAN_ORIGINAL_RE.search(body))
    checked_reviewed_ai = bool(CHECKED_HUMAN_REVIEWED_AI_RE.search(body))
    checked_auto = bool(CHECKED_AUTONOMOUS_AI_RE.search(body))

    if checked_orig or checked_reviewed_ai:
        errors.append(
            "自主 AI 帳號不得勾選「純人類原創」或「已由本人逐字審校」（防止聲明自相矛盾）；"
            "請改勾第 3 格「經登記之自主 AI 帳號獨立製作」。"
        )
    if not checked_auto:
        msg = (
            "PR 內文尚未勾選「🤖 AI 協作聲明」第 3 格："
            "`- [x] 經登記之自主 AI 帳號獨立製作（...）`。"
        )
        if pr.draft:
            warnings.append(f"（Draft 提醒）{msg}")
        else:
            errors.append(msg)

    # 5. Tiered Open Ready PR queue cap
    current_is_large = is_pr_large_or_shared(
        pr, line_threshold=line_threshold, shared_globs=shared_globs
    )
    ready_map: dict[int, PullRequestInfo] = {}
    for other in open_ready_prs_by_author:
        if not other.draft:
            ready_map[other.number] = other
    if pr.draft:
        ready_map.pop(pr.number, None)
    else:
        ready_map[pr.number] = pr

    ready_list = sorted(ready_map.values(), key=lambda x: x.number)
    large_list = [
        p
        for p in ready_list
        if is_pr_large_or_shared(p, line_threshold=line_threshold, shared_globs=shared_globs)
    ]

    if not pr.draft:
        if len(ready_list) > max_ready:
            nums = ", ".join(f"#{p.number}" for p in ready_list)
            errors.append(
                f"同時處於 Open（非 Draft）的待審 PR 已達 {len(ready_list)} 支（上限 {max_ready} 支）：{nums}。"
                "請將等待層主確認或暫緩處理的 PR 轉為 `Draft`（不佔配額），待合併後再轉回 Ready。"
            )
        if current_is_large and len(large_list) > max_large_ready:
            nums = ", ".join(
                f"#{p.number} ({p.additions + p.deletions} 行)" for p in large_list
            )
            errors.append(
                f"本 PR 屬中大型／共用模組改動（`> {line_threshold}` 行或觸及共用模組），"
                f"目前同時 Open 的中大型 Ready PR 已達 {len(large_list)} 支（上限 {max_large_ready} 支）：{nums}。"
                "請先將部分中大型 PR 轉為 `Draft`，待現有大 PR 合併後再推進。"
            )
    else:
        notes.append("目前為 `Draft` 狀態，不計入 Ready 排隊配額；轉為 Ready 時會自動重新檢查配額與聲明勾選。")

    notes.append(
        f"審查職責分離提醒：登記營運者 `@{agent['operator']}` 不計入 Approve 亦不執行合併，"
        "請由另一位獨立 Active 真人維護者審閱最新 `head` 核准。"
    )

    return GateResult(
        ok=not errors,
        is_autonomous_agent=True,
        agent_config=agent,
        errors=errors,
        warnings=warnings,
        notes=notes,
        ready_count=len(ready_list),
        large_ready_count=len(large_list),
        current_is_large=current_is_large,
        touched_floors=touched_floors,
    )


def _github_get_json(url: str, token: str) -> tuple[Any, dict[str, str]]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": USER_AGENT,
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            return data, resp_headers
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"GitHub API HTTP {exc.code} for {url}: {detail}") from exc


def _parse_next_link(link_header: str) -> str | None:
    for part in link_header.split(","):
        if 'rel="next"' in part:
            m = re.search(r"<([^>]+)>", part)
            if m:
                return m.group(1)
    return None


def _github_get_paginated(url: str, token: str, max_pages: int = 10) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    next_url: str | None = url
    for _ in range(max_pages):
        if not next_url:
            break
        data, headers = _github_get_json(next_url, token)
        if not isinstance(data, list):
            raise RuntimeError(f"Expected list response from {next_url}")
        items.extend(data)
        next_url = _parse_next_link(headers.get("link", ""))
    if next_url:
        raise RuntimeError(
            f"Pagination limit ({max_pages} pages) exceeded for {url}; refusing to evaluate incomplete data."
        )
    return items


def fetch_head_special_modes(
    repo: str, head_sha: str, files: list[ChangedFile], token: str
) -> dict[str, str]:
    """
    Detect git mode 120000 (symlink) and 160000 (submodule) on non-removed PR files
    via read-only GitHub API without ever checking out PR content.
    """
    active_paths = [f.filename for f in files if f.status != "removed" and f.filename]
    if not head_sha or not active_paths:
        return {}

    tree_url = f"https://api.github.com/repos/{repo}/git/trees/{head_sha}?recursive=1"
    tree_data, _ = _github_get_json(tree_url, token)
    special: dict[str, str] = {}

    if not tree_data.get("truncated"):
        mode_map = {
            str(entry.get("path") or ""): str(entry.get("mode") or "")
            for entry in (tree_data.get("tree") or [])
        }
        for path in active_paths:
            mode = mode_map.get(path, "")
            if mode in SPECIAL_GIT_MODES:
                special[path] = mode
        return special

    # Fallback when the repo tree exceeds GitHub's recursive tree truncation cap:
    # inspect only the PR's changed files via Contents API.
    for path in active_paths:
        quoted = urllib.parse.quote(path, safe="/")
        content_url = f"https://api.github.com/repos/{repo}/contents/{quoted}?ref={head_sha}"
        item, _ = _github_get_json(content_url, token)
        if isinstance(item, dict):
            item_type = str(item.get("type") or "").lower()
            if item_type == "symlink":
                special[path] = "120000"
            elif item_type == "submodule":
                special[path] = "160000"
    return special


def fetch_pr_files(
    repo: str,
    pr_number: int,
    token: str,
    *,
    expected_count: int | None = None,
    head_sha: str = "",
    inspect_modes: bool = False,
) -> list[ChangedFile]:
    url = f"https://api.github.com/repos/{repo}/pulls/{pr_number}/files?per_page=100"
    raw_files = _github_get_paginated(url, token, max_pages=30)
    if expected_count is not None and len(raw_files) < expected_count:
        raise RuntimeError(
            f"PR #{pr_number} reports {expected_count} changed files, but API returned only {len(raw_files)}; "
            "refusing to evaluate denied_paths on a truncated file list."
        )
    files = [
        ChangedFile(
            filename=str(item.get("filename") or ""),
            previous_filename=(
                str(item["previous_filename"]) if item.get("previous_filename") else None
            ),
            additions=int(item.get("additions") or 0),
            deletions=int(item.get("deletions") or 0),
            status=str(item.get("status") or "modified"),
        )
        for item in raw_files
    ]
    if inspect_modes and head_sha:
        special_modes = fetch_head_special_modes(repo, head_sha, files, token)
        for f in files:
            if f.filename in special_modes:
                f.mode = special_modes[f.filename]
    return files


def fetch_pr_commit_authors(
    repo: str, pr_number: int, token: str, *, warnings: list[str] | None = None
) -> list[str]:
    url = f"https://api.github.com/repos/{repo}/pulls/{pr_number}/commits?per_page=100"
    try:
        commits = _github_get_paginated(url, token, max_pages=3)
    except RuntimeError as exc:
        msg = (
            f"無法讀取 PR #{pr_number} 的 commit 作者清單，已略過自主 AI commit 提醒（{exc}）。"
        )
        print(f"WARNING: {msg}", file=sys.stderr)
        if warnings is not None:
            warnings.append(msg)
        return []
    logins: set[str] = set()
    for c in commits:
        for field_name in ("author", "committer"):
            user = c.get(field_name)
            if isinstance(user, dict) and user.get("login"):
                logins.add(str(user["login"]))
    return sorted(logins)


def fetch_pr_detail(
    repo: str, pr_number: int, token: str, *, inspect_modes: bool = False
) -> PullRequestInfo:
    pr_url = f"https://api.github.com/repos/{repo}/pulls/{pr_number}"
    data, _ = _github_get_json(pr_url, token)
    expected_files = int(data["changed_files"]) if data.get("changed_files") is not None else None
    head_sha = str((data.get("head") or {}).get("sha") or "")
    files = fetch_pr_files(
        repo,
        pr_number,
        token,
        expected_count=expected_files,
        head_sha=head_sha,
        inspect_modes=inspect_modes,
    )
    return PullRequestInfo(
        number=int(data["number"]),
        author=str((data.get("user") or {}).get("login") or ""),
        draft=bool(data.get("draft")),
        body=str(data.get("body") or ""),
        additions=int(data.get("additions") or sum(f.additions for f in files)),
        deletions=int(data.get("deletions") or sum(f.deletions for f in files)),
        head_sha=head_sha,
        files=files,
    )


def fetch_open_ready_prs_by_author(
    repo: str, author: str, current_pr: PullRequestInfo, token: str
) -> list[PullRequestInfo]:
    url = f"https://api.github.com/repos/{repo}/pulls?state=open&per_page=100"
    open_prs = _github_get_paginated(url, token, max_pages=10)
    target = author.strip().casefold()
    results: list[PullRequestInfo] = []
    for item in open_prs:
        login = str((item.get("user") or {}).get("login") or "").strip().casefold()
        if login != target or bool(item.get("draft")):
            continue
        num = int(item["number"])
        if num == current_pr.number:
            results.append(current_pr)
        else:
            results.append(fetch_pr_detail(repo, num, token, inspect_modes=False))
    return results


def render_summary_markdown(pr: PullRequestInfo, res: GateResult, config: dict[str, Any]) -> str:
    defaults = config.get("defaults") or {}
    lines: list[str] = ["### 🤖 Autonomous AI Agent Gate"]
    if not res.is_autonomous_agent:
        status_icon = "✅ PASS" if res.ok else "❌ BLOCKED"
        lines.append(f"- **PR**: `#{pr.number}` by `@{pr.author}` (一般貢獻者帳號) · **結果**: {status_icon}")
    else:
        agent = res.agent_config or {}
        max_ready = int(agent.get("max_open_ready_prs", defaults.get("max_open_ready_prs", 5)))
        max_large = int(agent.get("max_open_large_ready_prs", defaults.get("max_open_large_ready_prs", 2)))
        status_icon = "✅ PASS" if res.ok else "❌ BLOCKED"
        lines.extend(
            [
                f"- **PR**: `#{pr.number}` by `@{pr.author}`（營運者：`@{agent.get('operator')}` · 狀態：`{agent.get('status')}`）",
                f"- **結果**: {status_icon} · **草稿**: `{pr.draft}` · **異動**: `+{pr.additions} / -{pr.deletions}`（{len(pr.files)} 檔，中大型／共用：`{res.current_is_large}`）",
                f"- **排隊配額**: Ready `{res.ready_count} / {max_ready}` · 中大型／共用 Ready `{res.large_ready_count} / {max_large}`",
            ]
        )
    if res.errors:
        lines.append("\n#### ❌ 阻擋項目")
        for err in res.errors:
            lines.append(f"- {err}")
    if res.warnings:
        lines.append("\n#### ⚠️ 提醒事項")
        for w in res.warnings:
            lines.append(f"- {w}")
    if res.notes:
        lines.append("\n#### ℹ️ 審閱備註")
        for n in res.notes:
            lines.append(f"- {n}")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check Autonomous AI Agent PR governance rules.")
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG_PATH, help="Path to autonomous-agents.json")
    parser.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", DEFAULT_REPO))
    parser.add_argument("--pr", type=int, default=None, help="PR number (alternative to --event-path)")
    parser.add_argument("--event-path", default=None, help="GitHub Actions event JSON path")
    parser.add_argument("--summary", default=None, help="Write Markdown report to file")
    args = parser.parse_args(argv)

    config = load_config(args.config)
    token = os.environ.get("GITHUB_TOKEN", "").strip()

    pr_number = args.pr
    event_pr: dict[str, Any] | None = None
    event_path = Path(args.event_path) if args.event_path and str(args.event_path).strip() else None
    summary_path = Path(args.summary) if args.summary and str(args.summary).strip() else None
    if event_path is not None and event_path.is_file():
        event = json.loads(event_path.read_text(encoding="utf-8-sig"))
        event_pr = event.get("pull_request")
        if pr_number is None and isinstance(event_pr, dict) and event_pr.get("number"):
            pr_number = int(event_pr["number"])

    if pr_number is None:
        parser.error("Provide --pr or --event-path pointing to a pull_request event payload.")

    # Fast path for non-registered (human) authors using event payload
    if isinstance(event_pr, dict):
        ev_author = str((event_pr.get("user") or {}).get("login") or "")
        if ev_author and find_agent(config, ev_author) is None:
            fetch_warnings: list[str] = []
            commit_authors = (
                fetch_pr_commit_authors(args.repo, pr_number, token, warnings=fetch_warnings)
                if token
                else []
            )
            pr_info = PullRequestInfo(
                number=pr_number,
                author=ev_author,
                draft=bool(event_pr.get("draft")),
                body=str(event_pr.get("body") or ""),
                additions=int(event_pr.get("additions") or 0),
                deletions=int(event_pr.get("deletions") or 0),
                head_sha=str((event_pr.get("head") or {}).get("sha") or ""),
                files=[],
                commit_authors=commit_authors,
                warnings=fetch_warnings,
            )
            result = evaluate_pr(pr_info, config, [])
            report = render_summary_markdown(pr_info, result, config)
            print(report)
            if summary_path is not None:
                with summary_path.open("a", encoding="utf-8") as fh:
                    fh.write(report)
            return 0 if result.ok else 1

    # Full API inspection for registered autonomous agents (or CLI --pr mode)
    pr_info = fetch_pr_detail(args.repo, pr_number, token, inspect_modes=True)
    is_agent = find_agent(config, pr_info.author) is not None
    if not is_agent and token:
        pr_info.commit_authors = fetch_pr_commit_authors(
            args.repo, pr_number, token, warnings=pr_info.warnings
        )
    open_ready = (
        fetch_open_ready_prs_by_author(args.repo, pr_info.author, pr_info, token)
        if is_agent
        else []
    )
    result = evaluate_pr(pr_info, config, open_ready)
    report = render_summary_markdown(pr_info, result, config)
    print(report)
    if summary_path is not None:
        with summary_path.open("a", encoding="utf-8") as fh:
            fh.write(report)
    return 0 if result.ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
