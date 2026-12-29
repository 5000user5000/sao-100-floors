#!/usr/bin/env python3
"""
Self-service Player Card Profile updater driven by GitHub Issue Form submissions.

Zero-dependency (stdlib only). Reads the authenticated issue author from
`--author` / `ISSUE_AUTHOR` (never trusting any handle typed inside the issue
body) and parses the structured GitHub Issue Form sections for `display_name`
and `quote`, then validates and updates `docs/builder-profiles.json` using the
exact same guardrails as `scripts/sync_builders.py`.

Usage:
  python scripts/apply_profile_issue.py --author alice --body-file issue.md --write --output-json result.json
  ISSUE_AUTHOR=alice ISSUE_BODY="..." python scripts/apply_profile_issue.py --write --output-json result.json
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import sync_builders as sb  # noqa: E402

RESET_SENTINEL = "RESET"
NO_RESPONSE_SENTINELS = frozenset({"_no response_", "no response"})
SECTION_HEADER_RE = re.compile(r"^###[ \t]+(.+?)[ \t]*$")
CHECKED_BOX_RE = re.compile(r"^\s*[-*+]\s*\[[xX]\]\s+\S", re.MULTILINE)


def _normalize_section_value(raw: str) -> str | None:
    """Strip leading/trailing blank lines; return None for empty or GitHub's '_No response_'."""
    normalized = raw.replace("\r\n", "\n").replace("\r", "\n")
    lines = normalized.split("\n")
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    if not lines:
        return None
    joined = "\n".join(lines)
    if joined.strip().lower() in NO_RESPONSE_SENTINELS:
        return None
    return joined


def parse_profile_issue_body(body: str) -> dict[str, Any]:
    """Parse GitHub Issue Form markdown sections into {display_name, quote, confirmed}."""
    normalized = (body or "").replace("\r\n", "\n").replace("\r", "\n")
    sections: dict[str, list[str]] = {}
    current_key: str | None = None

    for line in normalized.split("\n"):
        m = SECTION_HEADER_RE.match(line)
        if m:
            heading = m.group(1).strip()
            heading_lower = heading.lower()
            if "display_name" in heading_lower or "卡面暱稱" in heading or "昵称" in heading:
                current_key = "display_name"
            elif "quote" in heading_lower or "台詞" in heading or "台词" in heading:
                current_key = "quote"
            elif "規則確認" in heading or "规则确认" in heading or "confirm" in heading_lower:
                current_key = "confirm"
            else:
                current_key = None
            if current_key is not None and current_key not in sections:
                sections[current_key] = []
            continue
        if current_key is not None:
            sections[current_key].append(line)

    display_name = _normalize_section_value("\n".join(sections.get("display_name", [])))
    quote = _normalize_section_value("\n".join(sections.get("quote", [])))
    confirm_raw = "\n".join(sections.get("confirm", []))
    confirmed = bool(CHECKED_BOX_RE.search(confirm_raw))

    return {
        "display_name": display_name,
        "quote": quote,
        "confirmed": confirmed,
        "has_template_sections": bool(sections),
    }


def validate_author(raw_author: str) -> str:
    """Validate authenticated GitHub issue author handle (blocks bots & invalid handles)."""
    author = (raw_author or "").strip()
    if (
        not author
        or author != raw_author
        or author.startswith("@")
        or author.endswith("[bot]")
        or not sb.HANDLE_RE.fullmatch("@" + author)
        or author.lower() in ("your-github-handle", "community-starter")
    ):
        raise ValueError(f"不支援的 GitHub 帳號：{raw_author!r}（僅限真人 GitHub 帳號申請）")
    return author


def collect_known_builders(
    builders_file: Path = sb.BUILDERS_FILE,
    floors_dir: Path = sb.FLOORS_DIR,
    profiles_data: dict[str, Any] | None = None,
) -> dict[str, dict[str, Any]]:
    """Collect known builder handles from builders.json, floors/*/README.md, and existing profiles."""
    by_handle: dict[str, dict[str, Any]] = {}

    if builders_file.exists():
        for rec in json.loads(builders_file.read_text(encoding="utf-8")):
            handle = str(rec.get("handle") or "").strip()
            if handle:
                by_handle[handle.lower()] = dict(rec)

    if floors_dir.exists():
        for entry in sorted(floors_dir.iterdir()):
            if not entry.is_dir() or not sb.FLOOR_DIR_RE.match(entry.name):
                continue
            readme = entry / "README.md"
            if not readme.exists():
                continue
            fm = sb.extract_frontmatter(readme.read_text(encoding="utf-8"))
            handle = sb.clean_handle(fm.get("floor_keeper", ""))
            if handle and handle.lower() not in by_handle:
                by_handle[handle.lower()] = {"handle": handle, "display_name": handle}

    if isinstance(profiles_data, dict) and isinstance(profiles_data.get("profiles"), dict):
        for raw_handle in profiles_data["profiles"]:
            h = str(raw_handle).strip()
            if h and h.lower() not in by_handle:
                by_handle[h.lower()] = {"handle": h, "display_name": h}

    return by_handle


def _friendly_validation_error(err: ValueError) -> str:
    msg = str(err)
    if "control or invisible BiDi" in msg:
        return f"欄位包含換行、控制字元或隱藏控制字元，請改為單行純文字（詳細：{msg}）。"
    if "must not start with '@'" in msg:
        return "新卡面暱稱不可包含 `@` 開頭前綴（系統會自動在下方小字保留 `@你的帳號`）。"
    if "exceeds" in msg and "display_name" in msg:
        return f"新卡面暱稱超過上限 {sb.DISPLAY_NAME_MAX_LEN} 字元，請縮短後重試（詳細：{msg}）。"
    if "exceeds" in msg and "quote" in msg:
        return f"個人卡底台詞超過上限 {sb.QUOTE_MAX_LEN} 字元，請縮短後重試（詳細：{msg}）。"
    if "reserved system title" in msg:
        return f"新卡面暱稱使用了官方／系統保留稱謂，請換一個名稱（詳細：{msg}）。"
    if "matches another registered builder's GitHub handle" in msg:
        return f"新卡面暱稱與其他已登記貢獻者的 GitHub 帳號撞名，請改用其他暱稱（詳細：{msg}）。"
    if "cannot be blank" in msg:
        return f"欄位不可只填空白字元；若不想修改請留空，要恢復預設請填入 `{RESET_SENTINEL}`。"
    return msg


def apply_profile_request(
    *,
    author: str,
    body: str,
    profiles_file: Path = sb.PROFILES_FILE,
    builders_file: Path = sb.BUILDERS_FILE,
    floors_dir: Path = sb.FLOORS_DIR,
    write: bool = False,
    require_contributor: bool = False,
    has_merged_pr: bool = False,
) -> dict[str, Any]:
    """Process a profile update Issue request and return a structured result dict."""
    try:
        clean_author = validate_author(author)
    except ValueError as err:
        return {"status": "error", "author": author, "errors": [str(err)]}

    if profiles_file.exists():
        raw_data = json.loads(profiles_file.read_text(encoding="utf-8"))
        # Ensure existing file itself is valid before mutating.
        sb.validate_builder_profiles(raw_data)
    else:
        raw_data = {"schema_version": sb.PROFILE_SCHEMA_VERSION, "profiles": {}}

    author_key = clean_author.lower()
    known_builders = collect_known_builders(
        builders_file=builders_file,
        floors_dir=floors_dir,
        profiles_data=raw_data,
    )
    is_known_builder = author_key in known_builders or bool(has_merged_pr)

    if require_contributor and not is_known_builder:
        return {
            "status": "not_eligible",
            "author": clean_author,
            "is_known_builder": False,
            "message": (
                "為防止自動開 PR 被濫用，目前自助表單僅開放給已有合併過 PR 或已認領樓層的建造者使用。"
                "等你合併第一支 PR 領到專屬狀態卡後，隨時回來編輯此 Issue（或重新填表），系統就會自動幫你建立設定 PR！"
            ),
        }

    parsed = parse_profile_issue_body(body)
    errors: list[str] = []
    if not parsed["has_template_sections"]:
        errors.append("無法解析表單欄位，請使用「🪪 自訂狀態卡暱稱與台詞」Issue 表單模板提交。")
    if not parsed["confirmed"]:
        errors.append("請先勾選「規則確認」核取方塊，確認僅修改本人狀態卡並遵守防冒名規範。")
    if parsed["display_name"] is None and parsed["quote"] is None:
        errors.append(
            f"請至少填寫「新卡面暱稱（display_name）」或「個人卡底台詞（quote）」其中一項"
            f"（若想恢復系統預設值，請在該欄輸入 `{RESET_SENTINEL}`）。"
        )
    if errors:
        return {"status": "error", "author": clean_author, "errors": errors}

    existing_profiles: dict[str, dict[str, str]] = raw_data["profiles"]

    # Locate existing entry case-insensitively (never create case duplicates).
    existing_handle_key = next(
        (k for k in existing_profiles if k.lower() == author_key),
        None,
    )
    previous_entry = dict(existing_profiles[existing_handle_key]) if existing_handle_key else {}
    new_entry = dict(previous_entry)

    changes: dict[str, dict[str, Any]] = {}
    for field in ("display_name", "quote"):
        val = parsed[field]
        if val is None:
            continue
        if val.strip().upper() == RESET_SENTINEL:
            removed = field in new_entry
            new_entry.pop(field, None)
            changes[field] = {"action": "reset", "changed": removed, "value": None}
        else:
            # Keep internal newlines intact so validate_builder_profiles rejects them;
            # strip outer spaces only when single-line (mirroring sync_builders).
            candidate = val.strip() if "\n" not in val else val
            new_entry[field] = candidate
            changes[field] = {"action": "set", "value": candidate}

    # Rebuild profiles dict preserving key order and canonicalizing the author's key.
    updated_profiles: dict[str, dict[str, str]] = {}
    inserted = False
    for k, v in existing_profiles.items():
        if k.lower() == author_key:
            if new_entry:
                updated_profiles[clean_author] = new_entry
            inserted = True
        else:
            updated_profiles[k] = dict(v)
    if not inserted and new_entry:
        updated_profiles[clean_author] = new_entry

    updated_data = {
        "schema_version": sb.PROFILE_SCHEMA_VERSION,
        "profiles": updated_profiles,
    }

    # Validate using the exact single-source-of-truth guardrails in sync_builders.py.
    try:
        validated = sb.validate_builder_profiles(updated_data)
        # Ensure cross-handle impersonation check runs even if requester isn't in builders.json yet.
        check_map = dict(known_builders)
        check_map.setdefault(author_key, {"handle": clean_author, "display_name": clean_author})
        sb.apply_builder_profiles(check_map, validated)
    except ValueError as err:
        return {
            "status": "error",
            "author": clean_author,
            "errors": [_friendly_validation_error(err)],
        }

    # Normalize stored values from validated output (trimmed, canonicalized).
    if author_key in validated:
        updated_profiles[clean_author] = dict(validated[author_key])

    final_entry = updated_profiles.get(clean_author, {})
    if previous_entry == final_entry and (existing_handle_key in (None, clean_author)):
        return {
            "status": "no_change",
            "author": clean_author,
            "branch": f"card-profile/{author_key}",
            "is_known_builder": is_known_builder,
            "previous": previous_entry,
            "current": final_entry,
            "message": "你的卡面設定已經與本次提交的內容一致，沒有需要變更的項目。",
        }

    if write:
        profiles_file.parent.mkdir(parents=True, exist_ok=True)
        profiles_file.write_text(
            json.dumps(updated_data, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    return {
        "status": "updated",
        "author": clean_author,
        "branch": f"card-profile/{author_key}",
        "is_known_builder": is_known_builder,
        "previous": previous_entry,
        "current": final_entry,
        "changes": changes,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Apply a Player Card Profile GitHub Issue form to builder-profiles.json.")
    parser.add_argument("--author", default=os.environ.get("ISSUE_AUTHOR", ""), help="Authenticated GitHub issue author login.")
    parser.add_argument("--body", default=None, help="Raw issue body markdown (defaults to ISSUE_BODY env var).")
    parser.add_argument("--body-file", type=Path, default=None, help="Read issue body markdown from UTF-8 file.")
    parser.add_argument("--profiles", type=Path, default=sb.PROFILES_FILE, help="Path to builder-profiles.json.")
    parser.add_argument("--builders", type=Path, default=sb.BUILDERS_FILE, help="Path to builders.json.")
    parser.add_argument("--floors-dir", type=Path, default=sb.FLOORS_DIR, help="Path to floors/ directory.")
    parser.add_argument("--write", action="store_true", help="Write changes to builder-profiles.json when valid.")
    parser.add_argument(
        "--require-contributor",
        action="store_true",
        help="Reject accounts with no merged PR, floor claim, or existing builder entry (anti-spam).",
    )
    parser.add_argument(
        "--has-merged-pr",
        action="store_true",
        default=os.environ.get("HAS_MERGED_PR", "").strip().lower() in ("1", "true", "yes"),
        help="Mark author as having at least one merged PR in the repository.",
    )
    parser.add_argument("--output-json", type=Path, default=None, help="Write structured JSON result to this file.")
    args = parser.parse_args(argv)

    if args.body_file is not None:
        body = args.body_file.read_text(encoding="utf-8")
    elif args.body is not None:
        body = args.body
    else:
        body = os.environ.get("ISSUE_BODY", "")

    result = apply_profile_request(
        author=args.author,
        body=body,
        profiles_file=args.profiles,
        builders_file=args.builders,
        floors_dir=args.floors_dir,
        write=args.write,
        require_contributor=args.require_contributor,
        has_merged_pr=args.has_merged_pr,
    )

    encoded = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output_json is not None:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        args.output_json.write_text(encoded + "\n", encoding="utf-8")
    print(encoded)
    return 0 if result["status"] in ("updated", "no_change", "not_eligible") else 2


if __name__ == "__main__":
    raise SystemExit(main())
