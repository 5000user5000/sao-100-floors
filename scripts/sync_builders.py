#!/usr/bin/env python3
"""
Zero-manual Monument of Builders & Player Card Auto-Sync.

Single Source of Truth inputs (all additive and offline-safe when optional inputs are absent):
  - MAINTAINERS.md                -> Active/Emeritus maintainers, Domain Stewards, excluded bot accounts
  - floors/floor-*/README.md      -> Active floor_keeper ownership & permanent pioneer_draft credit
  - rfcs/*.md                     -> Authored RFCs (YAML frontmatter or markdown bullet format)
  - LEDGER_SUMMARY_PATH (optional)-> tools/ledger summary.json (reviews, merges, triage, help; bots excluded)
  - MERGED_PR_AUTHORS (optional)  -> Merged PR authors in first-merge order (from Pages workflow)
  - docs/builder-profiles.json    -> Self-service display_name / quote overrides ONLY (merit fields rejected)

Regenerates docs/builders.json and MONUMENT_OF_BUILDERS.md (Core Council showcase + icon-annotated table).
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FLOORS_DIR = ROOT / "floors"
RFCS_DIR = ROOT / "rfcs"
MAINTAINERS_FILE = ROOT / "MAINTAINERS.md"
BUILDERS_FILE = ROOT / "docs" / "builders.json"
PROFILES_FILE = ROOT / "docs" / "builder-profiles.json"
MONUMENT_FILE = ROOT / "MONUMENT_OF_BUILDERS.md"
PAGES_BASE_URL = "https://waterdolphinkiller.github.io/sao-100-floors"
REPO_URL = "https://github.com/waterdolphinkiller/sao-100-floors"

FOUNDER_HANDLE = "waterdolphinkiller"
FLOOR_DIR_RE = re.compile(r"^floor-(\d{3})$")
HANDLE_RE = re.compile(r"@([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)")
ALL_HANDLES_RE = re.compile(r"@([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)")
RFC_ID_RE = re.compile(r"(RFC-\d{4})", re.IGNORECASE)
RFC_FILE_NUM_RE = re.compile(r"^(\d{4})-")
RFC_MD_AUTHOR_RE = re.compile(r"^\s*[-*]\s*\*\*(?:提案人|Author|作者)\*\*\s*[：:]\s*(.+)$", re.IGNORECASE)

PROFILE_SCHEMA_VERSION = 1
PROFILE_ALLOWED_FIELDS = frozenset({"display_name", "quote"})
DISPLAY_NAME_MAX_LEN = 32
QUOTE_MAX_LEN = 60
BIDI_OR_CONTROL_RE = re.compile(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
RESERVED_DISPLAY_NAMES = frozenset({
    "admin",
    "administrator",
    "bot",
    "cardinal",
    "cardinal system",
    "founder",
    "game master",
    "gm",
    "maintainer",
    "moderator",
    "official",
    "root",
    "sovereign founder",
    "system",
    "system notice",
})

EXCLUDED_PLACEHOLDERS = frozenset({"your-github-handle", "community-starter", "community-open"})
DEFAULT_EXCLUDED_BOTS = frozenset({"github-actions[bot]", "dependabot[bot]", "cardinal-git"})
BEATER_LIMIT = 50  # docs/REWARDS.md: 封測者 (Beater) = the first 50 contributors with a merged PR

# Mirrors tools/ledger/publish.mjs LANE_KEYS ordering inside compactRankings rows.
LEDGER_LANE_KEYS = ("交付", "评审", "维护", "互助")

# all-contributors style compact role badges for Monument & website roster.
BADGE_ICONS = (
    ("founder", "👑", "創始"),
    ("maintainer", "🛡️", "核心維護"),
    ("emeritus", "🕊️", "榮譽維護"),
    ("steward", "🧭", "領域代表"),
    ("la", "🏆", "LA 終結"),
    ("rfc", "📜", "RFC 提案"),
    ("maintain", "🔧", "合併維護"),
    ("review", "👀", "審查評審"),
    ("help", "🤝", "社群互助"),
    ("code", "💻", "3D/程式"),
    ("audio", "🎵", "音訊聲景"),
    ("keeper", "🏰", "現任層主"),
    ("pioneer", "🌱", "樓層先驅"),
)
BADGE_ICON_MAP = {k: icon for k, icon, _ in BADGE_ICONS}

COUNCIL_START_MARKER = "<!-- CORE_COUNCIL_START -->"
COUNCIL_END_MARKER = "<!-- CORE_COUNCIL_END -->"
TABLE_START_MARKER = "<!-- CONTRIBUTORS_TABLE_START -->"
TABLE_END_MARKER = "<!-- CONTRIBUTORS_TABLE_END -->"
LEGACY_TABLE_HEADER = "| 玩家 ID | 稱號 / 徽章 | 等級 | 貢獻樓層與模組 | 個人狀態卡 |\n| :--- | :--- | :---: | :--- | :--- |"
NEW_TABLE_HEADER = "| 玩家 ID | 貢獻角色 | 稱號 / 徽章 | 等級 | 貢獻樓層與領域 | 個人狀態卡 |\n| :--- | :---: | :--- | :---: | :--- | :--- |"


def _strip_yaml_comment(raw: str) -> str:
    """Strip unquoted trailing YAML comments (# ...) while preserving quoted values."""
    in_quote: str | None = None
    for i, ch in enumerate(raw):
        if ch in ('"', "'") and (i == 0 or raw[i - 1] != "\\"):
            if in_quote == ch:
                in_quote = None
            elif in_quote is None:
                in_quote = ch
        elif ch == "#" and in_quote is None:
            return raw[:i].strip()
    return raw.strip()


def extract_frontmatter(text: str) -> dict[str, str]:
    match = re.match(r"^---\r?\n(.*?)\r?\n---", text, re.DOTALL)
    if not match:
        return {}
    data: dict[str, str] = {}
    for line in match.group(1).splitlines():
        s = line.strip()
        if not s or s.startswith("#") or ":" not in s:
            continue
        k, v = s.split(":", 1)
        data[k.strip()] = _strip_yaml_comment(v).strip().strip('"').strip("'")
    return data


def clean_handle(raw: str) -> str | None:
    if not raw:
        return None
    m = HANDLE_RE.search(raw)
    if m:
        h = m.group(1)
        if h.lower() in EXCLUDED_PLACEHOLDERS:
            return None
        return h
    return None


def extract_handles(raw: str) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for h in ALL_HANDLES_RE.findall(raw or ""):
        hl = h.lower()
        if hl in EXCLUDED_PLACEHOLDERS or hl.endswith("[bot]") or hl in seen:
            continue
        seen.add(hl)
        out.append(h)
    return out


def _split_md_row(line: str) -> list[str]:
    stripped = line.strip()
    if not stripped.startswith("|") or not stripped.endswith("|"):
        return []
    return [cell.strip() for cell in stripped[1:-1].split("|")]


def _is_md_separator(cells: list[str]) -> bool:
    return bool(cells) and all(re.fullmatch(r":?-{3,}:?", c) for c in cells)


def _strip_md(text: str) -> str:
    return re.sub(r"[`*]", "", text or "").strip()


def parse_maintainers(path: Path = MAINTAINERS_FILE) -> dict:
    """Parse MAINTAINERS.md as the single source of truth for roles, domains, and excluded bots.

    Returns:
      {
        "maintainers": {handle_lower: {"handle": str, "status": "active"|"emeritus", "permission": str, "note": str}},
        "stewards": {handle_lower: {"handle": str, "domains": list[str], "confirmed": bool}},
        "excluded": set[str],
      }
    """
    result = {
        "maintainers": {},
        "stewards": {},
        "excluded": set(DEFAULT_EXCLUDED_BOTS),
    }
    if not path.is_file():
        return result

    text = path.read_text(encoding="utf-8", errors="replace")
    section = ""
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("## "):
            if "核心維護者" in s or "Active Maintainers" in s:
                section = "maintainers"
            elif "領域代表" in s or "Domain Stewards" in s:
                section = "stewards"
            elif "明確排除" in s or "排除對象" in s or "Excluded" in s:
                section = "excluded"
            else:
                section = ""
            continue

        if section == "excluded":
            for token in re.findall(r"`([^`]+)`", s):
                t = token.strip().lstrip("@").lower()
                if t and (t.endswith("[bot]") or re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?", t)):
                    if t not in ("approve", "human_reviewed"):
                        result["excluded"].add(t)
            continue

        cells = _split_md_row(s)
        if not cells or _is_md_separator(cells):
            continue

        if section == "maintainers" and len(cells) >= 3:
            handle = clean_handle(cells[0])
            if not handle:
                continue
            status_raw = _strip_md(cells[2]).lower()
            if status_raw not in ("active", "emeritus"):
                continue
            perm = _strip_md(cells[1]).lower()
            note = _strip_md(cells[3]) if len(cells) >= 4 else ""
            result["maintainers"][handle.lower()] = {
                "handle": handle,
                "status": status_raw,
                "permission": perm,
                "note": note,
            }
        elif section == "stewards" and len(cells) >= 4:
            status_raw = _strip_md(cells[3])
            if "自動對照" in status_raw or "自動对照" in status_raw:
                continue
            domain = _strip_md(cells[0])
            confirmed = ("已確認" in status_raw) or ("已确认" in status_raw) or ("初始登記" in status_raw) or ("初始登记" in status_raw) or ("confirmed" in status_raw.lower())
            for handle in extract_handles(cells[2]):
                key = handle.lower()
                rec = result["stewards"].setdefault(key, {"handle": handle, "domains": [], "confirmed": False})
                if domain and domain not in rec["domains"]:
                    rec["domains"].append(domain)
                if confirmed:
                    rec["confirmed"] = True

    return result


def scan_rfcs(rfcs_dir: Path = RFCS_DIR, excluded: set[str] | None = None) -> dict[str, tuple[str, list[str]]]:
    """Scan rfcs/*.md (skipping 0000-template.md) and return {handle_lower: (canonical_handle, [RFC-xxxx, ...])}."""
    excluded_set = excluded or set()
    by_author: dict[str, tuple[str, list[str]]] = {}
    if not rfcs_dir.is_dir():
        return by_author

    for path in sorted(rfcs_dir.glob("*.md")):
        if path.name.startswith("0000-"):
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        fm = extract_frontmatter(text)
        rfc_id = ""
        raw_id = fm.get("rfc_id", "")
        mid = RFC_ID_RE.search(raw_id)
        if mid:
            rfc_id = mid.group(1).upper()
        else:
            mf = RFC_FILE_NUM_RE.match(path.name)
            if mf:
                rfc_id = f"RFC-{mf.group(1)}"
        if not rfc_id:
            continue

        handles = extract_handles(fm.get("author", ""))
        if not handles:
            for line in text.splitlines()[:25]:
                mm = RFC_MD_AUTHOR_RE.match(line)
                if mm:
                    handles = extract_handles(mm.group(1))
                    if handles:
                        break
        for h in handles:
            key = h.lower()
            if key in excluded_set:
                continue
            canon, ids = by_author.setdefault(key, (h, []))
            if rfc_id not in ids:
                ids.append(rfc_id)

    for key, (canon, ids) in list(by_author.items()):
        by_author[key] = (canon, sorted(ids))
    return by_author


def load_ledger_summary(path: Path | None, excluded: set[str] | None = None) -> dict[str, dict]:
    """Load optional tools/ledger summary.json (sao-ledger-summary-v2).

    Returns {login_lower: {login, rank, total, delivery, review, maintain, help, events, ledger_role}}.
    Returns {} cleanly if path is None or does not exist.
    """
    if path is None or not path.is_file():
        return {}
    excluded_set = excluded or set()
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        return {}
    authors = data.get("authors")
    rankings = data.get("rankings")
    if not isinstance(authors, dict) or not isinstance(rankings, dict):
        return {}
    all_time = (rankings.get("0") or {}).get("综合") or []
    if not isinstance(all_time, list):
        return {}

    out: dict[str, dict] = {}
    for row in all_time:
        if not isinstance(row, list) or len(row) < 6:
            continue
        rank, author_key, total, parts, events = row[0], row[1], row[2], row[3], row[4]
        meta = authors.get(author_key)
        if not isinstance(meta, dict) or not meta.get("isGitHub"):
            continue
        login = str(meta.get("login") or "").strip().lstrip("@")
        if not login:
            continue
        key = login.lower()
        if key in excluded_set or key.endswith("[bot]"):
            continue
        if not isinstance(parts, list) or len(parts) < 4:
            parts = [0, 0, 0, 0]
        out[key] = {
            "login": login,
            "rank": int(rank) if isinstance(rank, (int, float)) else None,
            "total": round(float(total or 0), 2),
            "delivery": round(float(parts[0] or 0), 2),
            "review": round(float(parts[1] or 0), 2),
            "maintain": round(float(parts[2] or 0), 2),
            "help": round(float(parts[3] or 0), 2),
            "events": int(events or 0),
            "ledger_role": str(meta.get("role") or ""),
        }
    return out


def merged_pr_authors() -> list[str]:
    """Merged PR authors in first-merge order.

    MERGED_PR_AUTHORS: comma-separated list from the Pages workflow (oldest first).
    MERGED_PR_AUTHOR:  single author of the current merge (kept for compatibility).
    Without either variable (local runs, validate.yml) nothing is added.
    """
    raw = os.environ.get("MERGED_PR_AUTHORS", "").split(",") + [os.environ.get("MERGED_PR_AUTHOR", "")]
    out: list[str] = []
    for item in raw:
        h = item.strip().lstrip("@")
        if h and not h.endswith("[bot]") and HANDLE_RE.fullmatch("@" + h) and h.lower() not in (x.lower() for x in out):
            out.append(h)
    return out


def _default_pioneer_record(handle: str, is_beater: bool = True) -> dict:
    titles = (["Beater"] if is_beater else []) + ["Aincrad Pioneer"]
    return {
        "handle": handle,
        "display_name": handle,
        "level": 3,
        "exp_percent": 50,
        "titles": titles,
        "floors": [],
        "la_bonuses": [],
        "stats": {
            "lore": 65,
            "boss": 45,
            "map_env": 55,
            "audio": 40,
            "code": 60,
        },
        "quote": "共同建造真正飛上去的鋼鐵之城。",
    }


def add_pr_authors(
    by_handle: dict[str, dict],
    authors: list[str],
    excluded: set[str] | None = None,
) -> None:
    excluded_set = excluded or set()
    rank = 0
    for handle in authors:
        key = handle.lower()
        if key in excluded_set:
            continue
        is_beater = rank < BEATER_LIMIT
        rank += 1
        if key in by_handle:
            continue  # floor keepers / existing records keep their richer entry
        by_handle[key] = _default_pioneer_record(handle, is_beater=is_beater)


def demo_craft_bonus(floor_num: int, root: Path = ROOT) -> tuple[int, str | None, int]:
    """Compute merit-based craft bonus from real playable code in docs/demos/floor-XXX/."""
    demo_dir = root / "docs" / "demos" / f"floor-{floor_num:03d}"
    if not demo_dir.is_dir():
        return 0, None, 0
    code_lines = 0
    for f in demo_dir.rglob("*"):
        if f.is_file() and f.suffix.lower() in (".html", ".js", ".css"):
            try:
                code_lines += len(f.read_text(encoding="utf-8", errors="ignore").splitlines())
            except OSError:
                pass
    if code_lines >= 4000:
        return 8, "3D World Architect", 95
    if code_lines >= 600:
        return 4, "3D Forge Crafter", 82
    if code_lines >= 120:
        return 2, "Interactive Prototype Crafter", 68
    return 0, None, 0


def validate_builder_profiles(data: object) -> dict[str, dict[str, str]]:
    """Validate docs/builder-profiles.json and return {handle_lower: {field: value}}.

    Only allows safe presentation fields (display_name, quote); merit fields
    (level, stats, titles, floors, la_bonuses, exp_percent, role, badges, ...) are strictly rejected.
    """
    if not isinstance(data, dict):
        raise ValueError("builder-profiles.json root must be a JSON object")
    extra_top = set(data.keys()) - {"schema_version", "profiles"}
    if extra_top:
        raise ValueError(f"builder-profiles.json has unknown top-level keys: {sorted(extra_top)}")
    version = data.get("schema_version")
    if type(version) is not int or version != PROFILE_SCHEMA_VERSION:
        raise ValueError(f"builder-profiles.json schema_version must be {PROFILE_SCHEMA_VERSION}")
    raw_profiles = data.get("profiles")
    if not isinstance(raw_profiles, dict):
        raise ValueError("builder-profiles.json 'profiles' must be an object mapping GitHub handle -> profile")

    cleaned: dict[str, dict[str, str]] = {}
    for raw_handle, entry in raw_profiles.items():
        if not isinstance(raw_handle, str) or not raw_handle.strip():
            raise ValueError("builder-profiles.json handle key must be a non-empty string")
        handle = raw_handle.strip()
        if (
            handle != raw_handle
            or handle.startswith("@")
            or handle.endswith("[bot]")
            or not HANDLE_RE.fullmatch("@" + handle)
            or handle.lower() in EXCLUDED_PLACEHOLDERS
        ):
            raise ValueError(f"Invalid GitHub handle key in builder-profiles.json: {raw_handle!r}")
        key = handle.lower()
        if key in cleaned:
            raise ValueError(f"Duplicate handle (case-insensitive) in builder-profiles.json: {handle!r}")

        if not isinstance(entry, dict) or not entry:
            raise ValueError(f"Profile for @{handle} must be a non-empty object")
        bad_fields = set(entry.keys()) - PROFILE_ALLOWED_FIELDS
        if bad_fields:
            raise ValueError(
                f"Profile for @{handle} contains disallowed field(s): {sorted(bad_fields)} "
                f"(only {sorted(PROFILE_ALLOWED_FIELDS)} may be customized)"
            )

        out: dict[str, str] = {}
        if "display_name" in entry:
            raw_dn = entry["display_name"]
            if not isinstance(raw_dn, str):
                raise ValueError(f"display_name for @{handle} must be a string")
            if BIDI_OR_CONTROL_RE.search(raw_dn):
                raise ValueError(f"display_name for @{handle} cannot contain control or invisible BiDi characters")
            dn = raw_dn.strip()
            if not dn:
                raise ValueError(f"display_name for @{handle} cannot be blank")
            if dn.startswith("@"):
                raise ValueError(f"display_name for @{handle} must not start with '@'")
            if len(dn) > DISPLAY_NAME_MAX_LEN:
                raise ValueError(
                    f"display_name for @{handle} exceeds {DISPLAY_NAME_MAX_LEN} characters ({len(dn)})"
                )
            normalized_dn = " ".join(dn.lower().split())
            if normalized_dn in RESERVED_DISPLAY_NAMES:
                raise ValueError(f"display_name for @{handle} uses a reserved system title: {dn!r}")
            out["display_name"] = dn

        if "quote" in entry:
            raw_q = entry["quote"]
            if not isinstance(raw_q, str):
                raise ValueError(f"quote for @{handle} must be a string")
            if BIDI_OR_CONTROL_RE.search(raw_q):
                raise ValueError(f"quote for @{handle} cannot contain control or invisible BiDi characters")
            q = raw_q.strip()
            if not q:
                raise ValueError(f"quote for @{handle} cannot be blank")
            if len(q) > QUOTE_MAX_LEN:
                raise ValueError(f"quote for @{handle} exceeds {QUOTE_MAX_LEN} characters ({len(q)})")
            out["quote"] = q

        cleaned[key] = out
    return cleaned


def load_builder_profiles(path: Path = PROFILES_FILE) -> dict[str, dict[str, str]]:
    if not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_builder_profiles(data)


def apply_builder_profiles(by_handle: dict[str, dict], profiles: dict[str, dict[str, str]]) -> None:
    """Apply validated display_name / quote overrides onto discovered builders."""
    for key, overrides in profiles.items():
        dn = overrides.get("display_name")
        if dn is not None:
            dn_key = dn.lower()
            if dn_key in by_handle and dn_key != key:
                raise ValueError(
                    f"display_name {dn!r} for @{key} matches another registered builder's GitHub handle"
                )
        rec = by_handle.get(key)
        if rec is None:
            continue
        if dn is not None:
            rec["display_name"] = dn
        if "quote" in overrides:
            rec["quote"] = overrides["quote"]


def infer_tier(rec: dict) -> str:
    """Canonical 5-tier rarity rank used for sorting, Monument grouping, and Rank-Up detection."""
    if str(rec.get("handle", "")).lower() == FOUNDER_HANDLE:
        return "founder"
    m_status = str(rec.get("maintainer_status") or "").lower()
    if m_status in ("active", "emeritus"):
        return "council"
    if rec.get("steward_confirmed") and rec.get("steward_domains"):
        return "council"
    if rec.get("la_bonuses"):
        return "last_attack"
    if rec.get("floors") or rec.get("pioneer_floors"):
        return "keeper"
    return "pioneer"


TIER_RANK = {"founder": 0, "council": 1, "last_attack": 2, "keeper": 3, "pioneer": 4}
UPGRADE_RANK = {"pioneer": 0, "keeper": 1, "last_attack": 2, "council": 3, "founder": 4}


def _append_unique(items: list[str], value: str) -> None:
    if value and value not in items:
        items.append(value)


def _compute_badges(rec: dict) -> list[str]:
    badges: list[str] = []
    if str(rec.get("handle", "")).lower() == FOUNDER_HANDLE:
        badges.append("founder")
    m_status = str(rec.get("maintainer_status") or "").lower()
    if m_status == "active":
        badges.append("maintainer")
    elif m_status == "emeritus":
        badges.append("emeritus")
    if rec.get("steward_domains"):
        badges.append("steward")
    if rec.get("la_bonuses"):
        badges.append("la")
    if rec.get("rfcs"):
        badges.append("rfc")
    ledger = rec.get("ledger") or {}
    if float(ledger.get("maintain") or 0) >= 5:
        badges.append("maintain")
    if float(ledger.get("review") or 0) >= 10:
        badges.append("review")
    if float(ledger.get("help") or 0) >= 6:
        badges.append("help")
    titles = rec.get("titles") or []
    code_stat = int((rec.get("stats") or {}).get("code") or 0)
    if any(t in titles for t in ("3D World Architect", "3D Forge Crafter", "Interactive Prototype Crafter", "Master Smith")) or code_stat >= 68:
        badges.append("code")
    if "Bard of Aincrad" in titles:
        badges.append("audio")
    if rec.get("floors"):
        badges.append("keeper")
    if rec.get("pioneer_floors"):
        badges.append("pioneer")
    return badges


def _build_council_quote(rec: dict) -> str:
    m_status = str(rec.get("maintainer_status") or "").lower()
    domains = rec.get("steward_domains") or []
    if domains:
        return f"領域代表：{domains[0]}"[:QUOTE_MAX_LEN]
    if m_status == "active":
        return "卡迪納爾議會核心維護者 — 守護鋼鐵之城。"
    if m_status == "emeritus":
        return "艾恩葛朗特榮譽維護者 — 功勳永刻黑鐵宮。"
    return "共同建造真正飛上去的鋼鐵之城。"


def sync_builders(
    *,
    root: Path = ROOT,
    builders_file: Path = BUILDERS_FILE,
    profiles_file: Path = PROFILES_FILE,
    maintainers_file: Path = MAINTAINERS_FILE,
    floors_dir: Path = FLOORS_DIR,
    rfcs_dir: Path = RFCS_DIR,
    ledger_summary_path: Path | None = None,
    pr_authors: list[str] | None = None,
) -> tuple[list[dict], list[dict]]:
    """Run full sync and return (ordered_builders, tier_upgrades)."""
    profiles = load_builder_profiles(profiles_file)
    gov = parse_maintainers(maintainers_file)
    excluded: set[str] = gov["excluded"]
    maintainers: dict[str, dict] = gov["maintainers"]
    stewards: dict[str, dict] = gov["stewards"]
    rfcs_by_author = scan_rfcs(rfcs_dir, excluded=excluded)
    ledger_by_author = load_ledger_summary(ledger_summary_path, excluded=excluded)

    existing: list[dict] = []
    if builders_file.exists():
        existing = json.loads(builders_file.read_text(encoding="utf-8"))

    # Capture previous tier/level for Rank-Up detection before mutating records.
    prev_snapshot: dict[str, tuple[str, int]] = {}
    by_handle: dict[str, dict] = {}
    for b in existing:
        key = str(b.get("handle", "")).lower()
        if not key or key in excluded:
            continue
        prev_snapshot[key] = (infer_tier(b), int(b.get("level", 1)))
        by_handle[key] = json.loads(json.dumps(b))

    active_floors: dict[str, set[int]] = {}
    pioneer_floors_map: dict[str, set[int]] = {}
    complete_floors: dict[str, set[int]] = {}
    module_bonus_by_handle: dict[str, int] = {}
    pioneer_mod_bonus_by_handle: dict[str, int] = {}
    has_audio_by_handle: dict[str, bool] = {}

    # 1. Scan all floor packages for current keepers AND permanent pioneer_draft credits.
    if floors_dir.exists():
        for entry in sorted(floors_dir.iterdir()):
            if not entry.is_dir():
                continue
            m = FLOOR_DIR_RE.match(entry.name)
            if not m:
                continue
            floor_num = int(m.group(1))
            readme = entry / "README.md"
            if not readme.exists():
                continue
            fm = extract_frontmatter(readme.read_text(encoding="utf-8", errors="replace"))
            has_boss = (entry / "boss.md").exists()
            has_env = (entry / "environment.yaml").exists()
            has_audio = (entry / "audio.md").exists()
            mod_score = int(has_boss) + int(has_env) + int(has_audio)
            status = fm.get("status", "draft").lower()

            keeper_handle = clean_handle(fm.get("floor_keeper", ""))
            if keeper_handle and keeper_handle.lower() not in excluded:
                key = keeper_handle.lower()
                active_floors.setdefault(key, set()).add(floor_num)
                if "complete" in status:
                    complete_floors.setdefault(key, set()).add(floor_num)
                module_bonus_by_handle[key] = max(module_bonus_by_handle.get(key, 0), mod_score)
                if has_audio:
                    has_audio_by_handle[key] = True

                if key not in by_handle:
                    titles = ["Beater", f"Floor {floor_num:03d} Keeper"]
                    if has_audio:
                        titles.append("Bard of Aincrad")
                    by_handle[key] = {
                        "handle": keeper_handle,
                        "display_name": keeper_handle,
                        "level": 3 + mod_score,
                        "exp_percent": 65,
                        "titles": titles,
                        "floors": [floor_num],
                        "la_bonuses": [floor_num] if "complete" in status else [],
                        "stats": {
                            "lore": 78,
                            "boss": 82 if has_boss else 25,
                            "map_env": 88 if has_env else 55,
                            "audio": 76 if has_audio else 20,
                            "code": 35,
                        },
                        "quote": f"第 {floor_num} 層開拓層主 — 共同築起鋼鐵之城。",
                    }

            for ph in extract_handles(fm.get("pioneer_draft", "")):
                pkey = ph.lower()
                if pkey in excluded:
                    continue
                pioneer_floors_map.setdefault(pkey, set()).add(floor_num)
                pioneer_mod_bonus_by_handle[pkey] = max(pioneer_mod_bonus_by_handle.get(pkey, 0), mod_score)
                if has_audio:
                    has_audio_by_handle[pkey] = True
                if pkey not in by_handle:
                    titles = ["Beater", "Floor Pioneer"]
                    if has_audio:
                        titles.append("Bard of Aincrad")
                    by_handle[pkey] = {
                        "handle": ph,
                        "display_name": ph,
                        "level": 4 + mod_score,
                        "exp_percent": 60,
                        "titles": titles,
                        "floors": [],
                        "la_bonuses": [],
                        "stats": {
                            "lore": 74,
                            "boss": 70 if has_boss else 35,
                            "map_env": 78 if has_env else 55,
                            "audio": 72 if has_audio else 30,
                            "code": 50,
                        },
                        "quote": f"第 {floor_num} 層初稿先驅 — 共同築起鋼鐵之城。",
                    }

    # 2. Ensure governance maintainers, confirmed/listed stewards, and RFC authors always appear.
    for key, info in maintainers.items():
        if key in excluded or key in by_handle:
            continue
        rec = _default_pioneer_record(info["handle"], is_beater=True)
        rec["quote"] = _build_council_quote({"maintainer_status": info["status"]})
        by_handle[key] = rec

    for key, info in stewards.items():
        if key in excluded or key in by_handle:
            continue
        rec = _default_pioneer_record(info["handle"], is_beater=True)
        rec["quote"] = _build_council_quote({"steward_domains": info["domains"]})
        by_handle[key] = rec

    for key, (canon, _rfc_ids) in rfcs_by_author.items():
        if key in excluded or key in by_handle:
            continue
        rec = _default_pioneer_record(canon, is_beater=True)
        rec["quote"] = "RFC 系統提案者 — 共同築起鋼鐵之城。"
        by_handle[key] = rec

    # 3. Every merged PR author (code, docs, translations, quests ...) gets a card.
    authors_list = pr_authors if pr_authors is not None else merged_pr_authors()
    add_pr_authors(by_handle, authors_list, excluded=excluded)

    # 4. Compute enriched metadata, anti-demotion pioneer credit, titles, stats & level.
    for key, rec in by_handle.items():
        handle = str(rec["handle"])
        is_founder = key == FOUNDER_HANDLE
        fls = sorted(active_floors.get(key, set()))
        las = sorted(complete_floors.get(key, set()))
        pioneer_only = sorted(pioneer_floors_map.get(key, set()) - set(fls))
        user_rfcs = rfcs_by_author.get(key, (handle, []))[1]
        m_info = maintainers.get(key)
        s_info = stewards.get(key)
        ledger = ledger_by_author.get(key)

        # Clear stale governance/optional fields before re-applying from SSOT.
        for opt_k in ("maintainer_status", "steward_domains", "steward_confirmed", "council_role", "pioneer_floors", "rfcs", "ledger"):
            rec.pop(opt_k, None)

        if m_info:
            rec["maintainer_status"] = m_info["status"]
        if s_info:
            rec["steward_domains"] = list(s_info["domains"])
            rec["steward_confirmed"] = bool(s_info["confirmed"])
        if m_info and m_info["status"] == "active":
            rec["council_role"] = "maintainer"
        elif m_info and m_info["status"] == "emeritus":
            rec["council_role"] = "emeritus"
        elif s_info and s_info["confirmed"]:
            rec["council_role"] = "steward"
        if pioneer_only:
            rec["pioneer_floors"] = pioneer_only
        if user_rfcs:
            rec["rfcs"] = user_rfcs
        if ledger:
            rec["ledger"] = ledger

        stats = dict(rec.get("stats") or {"lore": 65, "boss": 45, "map_env": 55, "audio": 40, "code": 60})
        titles = list(rec.get("titles") or [])

        # Refresh Keeper/Pioneer titles cleanly without stripping hard-earned non-floor titles.
        if not is_founder:
            titles = [t for t in titles if not re.fullmatch(r"Floor \d{3} Keeper", t) and t != "Floor Pioneer"]
            if fls:
                _append_unique(titles, f"Floor {fls[0]:03d} Keeper")
            elif pioneer_only:
                _append_unique(titles, "Floor Pioneer")
            if has_audio_by_handle.get(key):
                _append_unique(titles, "Bard of Aincrad")
            if m_info and m_info["status"] == "active":
                _append_unique(titles, "Core Maintainer")
            elif m_info and m_info["status"] == "emeritus":
                _append_unique(titles, "Emeritus Maintainer")
            if s_info and s_info["confirmed"]:
                _append_unique(titles, "Domain Steward")
            if user_rfcs:
                _append_unique(titles, "RFC Architect" if len(user_rfcs) >= 2 else "RFC Author")
            if ledger and float(ledger.get("maintain") or 0) >= 15:
                _append_unique(titles, "Release Steward")
            if ledger and float(ledger.get("review") or 0) >= 15:
                _append_unique(titles, "Vanguard Reviewer")
            if titles and "Aincrad Pioneer" in titles and (fls or pioneer_only or m_info or (s_info and s_info["confirmed"]) or user_rfcs):
                titles = [t for t in titles if t != "Aincrad Pioneer"]
            if not titles:
                titles = ["Aincrad Pioneer"]

        # Real 3D demo craft bonus across owned AND pioneered floors (voluntary release never demotes!).
        best_demo_lv = 0
        best_demo_title = None
        best_code_stat = int(stats.get("code", 35))
        for fn in fls + pioneer_only:
            dlv, dtitle, dcode = demo_craft_bonus(fn, root=root)
            if dlv > best_demo_lv:
                best_demo_lv = dlv
                best_demo_title = dtitle
            if dcode > best_code_stat:
                best_code_stat = dcode
        if best_demo_title:
            _append_unique(titles, best_demo_title)

        # Boost skill proficiency bars safely (never lowering earned stats).
        if user_rfcs:
            stats["lore"] = max(int(stats.get("lore", 65)), min(96, 80 + len(user_rfcs) * 4))
        if m_info:
            stats["lore"] = max(int(stats.get("lore", 65)), 78)
            best_code_stat = max(best_code_stat, 80)
        if s_info and s_info["confirmed"]:
            stats["lore"] = max(int(stats.get("lore", 65)), 78)
        if ledger:
            if float(ledger.get("review") or 0) >= 10:
                stats["lore"] = max(int(stats.get("lore", 65)), min(96, 76 + int(ledger["review"] // 8)))
            if float(ledger.get("maintain") or 0) >= 10:
                best_code_stat = max(best_code_stat, min(96, 76 + int(ledger["maintain"] // 8)))
        stats["code"] = min(100, best_code_stat)
        rec["stats"] = stats
        rec["titles"] = titles

        # Refresh default boilerplate quote for newly elevated council members or released-floor keepers
        # (custom user overrides from docs/builder-profiles.json are applied later and always win).
        cur_quote = str(rec.get("quote") or "")
        is_stale_floor_quote = (not fls) and bool(re.fullmatch(r"第 \d+ 層開拓層主 — 共同築起鋼鐵之城。", cur_quote))
        if (
            cur_quote in ("", "共同建造真正飛上去的鋼鐵之城。", "RFC 系統提案者 — 共同築起鋼鐵之城。")
            or is_stale_floor_quote
        ):
            if rec.get("council_role"):
                rec["quote"] = _build_council_quote(rec)
            elif is_stale_floor_quote and pioneer_only:
                rec["quote"] = f"第 {pioneer_only[0]} 層初稿先驅 — 共同築起鋼鐵之城。"

        if is_founder:
            rec["floors"] = fls or [1]
            rec["la_bonuses"] = las
            founder_bonus = min(len(user_rfcs), 3) * 2 + (min(int(ledger["total"] // 40), 6) if ledger else 0)
            rec["level"] = max(15, int(rec.get("level", 15)), 15 + founder_bonus)
            rec["badges"] = _compute_badges(rec)
            continue

        rec["floors"] = fls
        rec["la_bonuses"] = las

        rfc_credit = min(len(user_rfcs), 3) * 2
        role_credit = (
            3 if (m_info and m_info["status"] == "active")
            else (2 if (m_info and m_info["status"] == "emeritus")
                  else (2 if (s_info and s_info["confirmed"]) else 0))
        )
        ledger_credit = min(int(float(ledger["total"]) // 40), 6) if ledger else 0

        if not fls and not pioneer_only and not rfc_credit and not role_credit and not ledger_credit:
            rec["level"] = max(3, min(int(rec.get("level", 3)), 6))
        else:
            incomplete_cnt = max(0, len(fls) - len(las))
            capped_incomplete = min(incomplete_cnt, 3)
            pioneer_credit = min(len(pioneer_only), 2)
            mod_bonus = max(module_bonus_by_handle.get(key, 0), pioneer_mod_bonus_by_handle.get(key, 0))
            if mod_bonus == 0 and (fls or pioneer_only):
                mod_bonus = 1
            # Merit formula (anti-spam & anti-demotion):
            # base 2 + best modules (0..3) + capped active floors (2 each, max 6)
            # + released pioneer floors (1 each, max 2) + completed LA (3 each)
            # + best 3D craft (0/2/4/8) + RFCs (2 each, max 6) + role (0..3) + ledger (0..6)
            rec["level"] = (
                2 + mod_bonus + (capped_incomplete * 2) + pioneer_credit
                + (len(las) * 3) + best_demo_lv + rfc_credit + role_credit + ledger_credit
            )

        rec["badges"] = _compute_badges(rec)

    # 5. Apply self-service presentation overrides (display_name, quote) LAST so user edits always win.
    apply_builder_profiles(by_handle, profiles)

    # 6. Deterministic sort: Founder -> Council -> Last Attack -> Keeper -> Pioneer; then level desc, handle.
    ordered = sorted(
        by_handle.values(),
        key=lambda b: (
            TIER_RANK.get(infer_tier(b), 9),
            -int(b.get("level", 1)),
            -len(b.get("floors") or []),
            str(b.get("handle", "")).lower(),
        ),
    )

    # Detect genuine upward tier transitions for non-spammy Rank-Up PR celebration.
    upgrades: list[dict] = []
    for b in ordered:
        key = str(b["handle"]).lower()
        if key not in prev_snapshot:
            continue
        old_tier, old_lv = prev_snapshot[key]
        new_tier = infer_tier(b)
        if UPGRADE_RANK.get(new_tier, 0) > UPGRADE_RANK.get(old_tier, 0):
            upgrades.append({
                "handle": b["handle"],
                "old_tier": old_tier,
                "new_tier": new_tier,
                "old_level": old_lv,
                "new_level": int(b.get("level", 1)),
                "council_role": b.get("council_role"),
            })

    return ordered, upgrades


def _format_badges_cell(rec: dict) -> str:
    badges = rec.get("badges") or _compute_badges(rec)
    icons = [BADGE_ICON_MAP[b] for b in badges if b in BADGE_ICON_MAP]
    return " ".join(icons[:6]) if icons else "⚔️"


def _format_scope_cell(rec: dict) -> str:
    parts: list[str] = []
    fls = rec.get("floors") or []
    pfls = rec.get("pioneer_floors") or []
    domains = rec.get("steward_domains") or []
    rfcs = rec.get("rfcs") or []
    if fls:
        parts.append(", ".join(f"Floor {int(x):03d}" for x in fls))
    if pfls:
        p_txt = ", ".join(f"F{int(x):03d}" for x in pfls[:3])
        if len(pfls) > 3:
            p_txt += f" +{len(pfls) - 3}"
        parts.append(f"先驅 {p_txt}")
    if domains:
        parts.append(domains[0])
    if rfcs:
        parts.append(f"RFC×{len(rfcs)}")
    return " · ".join(parts) if parts else "Global"


def _render_council_block(ordered: list[dict]) -> str:
    council = [b for b in ordered if infer_tier(b) in ("founder", "council")]
    if not council:
        return ""
    lines = [
        f"{COUNCIL_START_MARKER}",
        "> *本區由 [`MAINTAINERS.md`](./MAINTAINERS.md)、[`rfcs/`](./rfcs/)、`floors/` 先驅署名與貢獻帳本全自動同步，卡片連結指向即時 GitHub Pages（永不過期）。*",
        "",
        "<table>",
    ]
    role_labels = {
        "founder": "👑 創始建築師",
        "maintainer": "🛡️ 核心維護者",
        "emeritus": "🕊️ 榮譽維護者",
        "steward": "🧭 領域代表",
    }
    cols = 2
    for i in range(0, len(council), cols):
        lines.append("  <tr>")
        for b in council[i:i + cols]:
            h = b["handle"]
            role_key = "founder" if h.lower() == FOUNDER_HANDLE else str(b.get("council_role") or "maintainer")
            role_lbl = role_labels.get(role_key, "🛡️ 核心維護者")
            scope = _format_scope_cell(b)
            badges_str = _format_badges_cell(b)
            card_url = f"{PAGES_BASE_URL}/cards/{h}.svg"
            lines.append(
                f'    <td align="center" width="50%">'
                f'<a href="https://github.com/{h}">'
                f'<img src="{card_url}" alt="@{h} SAO Player Card" width="420" />'
                f'</a><br/>'
                f'<strong><a href="https://github.com/{h}">@{h}</a></strong> · {role_lbl} · {badges_str}<br/>'
                f'<sub>{scope}</sub>'
                f'</td>'
            )
        if len(council[i:i + cols]) < cols:
            lines.append('    <td width="50%"></td>')
        lines.append("  </tr>")
    lines.extend([
        "</table>",
        f"{COUNCIL_END_MARKER}",
    ])
    return "\n".join(lines)


def update_monument_markdown(text: str, ordered: list[dict]) -> str:
    """Update Core Council showcase block and main contributors table cleanly."""
    # 1. Core Council marker block (optional — inserted/replaced if markers exist).
    if COUNCIL_START_MARKER in text and COUNCIL_END_MARKER in text:
        s_idx = text.index(COUNCIL_START_MARKER)
        e_idx = text.index(COUNCIL_END_MARKER) + len(COUNCIL_END_MARKER)
        block = _render_council_block(ordered)
        text = text[:s_idx] + block + text[e_idx:]

    # 2. Main contributors table (supports both new marked header and legacy header).
    rows = []
    for b in ordered:
        h = b["handle"]
        role_icons = _format_badges_cell(b)
        titles = " · ".join(b.get("titles", ["Pioneer"]))
        lv = int(b.get("level", 1))
        scope = _format_scope_cell(b)
        card_url = f"{PAGES_BASE_URL}/cards/{h}.svg"
        rows.append(
            f"| [@{h}](https://github.com/{h}) | {role_icons} | {titles} | `Lv. {lv}` | {scope} | [檢視狀態卡]({card_url}) |"
        )
    new_table = NEW_TABLE_HEADER + "\n" + "\n".join(rows) + "\n\n"

    if TABLE_START_MARKER in text and TABLE_END_MARKER in text:
        s_idx = text.index(TABLE_START_MARKER) + len(TABLE_START_MARKER)
        e_idx = text.index(TABLE_END_MARKER)
        text = text[:s_idx] + "\n" + new_table + text[e_idx:]
    elif TABLE_END_MARKER in text:
        for candidate in (NEW_TABLE_HEADER, LEGACY_TABLE_HEADER):
            if candidate in text:
                s_idx = text.index(candidate)
                e_idx = text.index(TABLE_END_MARKER)
                text = text[:s_idx] + new_table + text[e_idx:]
                break
    return text


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync docs/builders.json and MONUMENT_OF_BUILDERS.md")
    parser.add_argument("--ledger", type=Path, default=None, help="Optional path to tools/ledger summary.json")
    parser.add_argument("--emit-upgrades", type=Path, default=None, help="Optional JSON output path for tier-up events")
    args = parser.parse_args()

    ledger_path = args.ledger
    if ledger_path is None:
        env_path = os.environ.get("LEDGER_SUMMARY_PATH", "").strip()
        if env_path:
            ledger_path = Path(env_path)

    ordered, upgrades = sync_builders(ledger_summary_path=ledger_path)
    BUILDERS_FILE.write_text(json.dumps(ordered, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Synced {len(ordered)} builder(s) in {BUILDERS_FILE.relative_to(ROOT)}")

    if args.emit_upgrades is not None:
        args.emit_upgrades.parent.mkdir(parents=True, exist_ok=True)
        args.emit_upgrades.write_text(json.dumps(upgrades, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Recorded {len(upgrades)} tier upgrade(s) in {args.emit_upgrades}")

    if MONUMENT_FILE.exists():
        orig = MONUMENT_FILE.read_text(encoding="utf-8")
        updated = update_monument_markdown(orig, ordered)
        MONUMENT_FILE.write_text(updated, encoding="utf-8")
        print(f"Updated {MONUMENT_FILE.relative_to(ROOT)} with {len(ordered)} builder rows.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
