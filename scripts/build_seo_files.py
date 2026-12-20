#!/usr/bin/env python3
"""
Zero-dependency CI SEO & GEO synchronization for SAO 100 Floors.
Runs during GitHub Pages builds (after build_site_data.py and sync_builders.py) to:
  1. Regenerate docs/sitemap.xml covering all languages, 28+ playable floor demos,
     shared developer labs, and real per-file Git commit dates (<lastmod>).
  2. Inject live static fallback metrics, JSON-LD dateModified, <noscript> floor index,
     and full playable demo directory links into docs/index.html, docs/en/index.html,
     and docs/ja/index.html so non-JS search and AI crawlers see current progress.
  3. Regenerate spec-compliant docs/llms.txt (v2.1) and docs/llms-full.txt (UTF-8, no BOM).
"""

from __future__ import annotations

import html
import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
BASE_URL = "https://waterdolphinkiller.github.io/sao-100-floors"
DEMOS_DIR = DOCS / "demos"
SHARED_DIR = DOCS / "shared"

PROTOTYPE_2D_FLOORS = {11, 49}
EXCLUDED_HTML_RELS = {
    "404.html",
    "demos/floor-041/blockout.html",
    "shared/aincrad-hud/tests/harness.html",
}


def git_lastmod(rel_path: Path | str, fallback: str) -> str:
    """Return genuine YYYY-MM-DD last-modified date from git log, or fallback."""
    try:
        res = subprocess.run(
            ["git", "log", "-1", "--format=%cs", "--", str(rel_path)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        out = res.stdout.strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", out):
            return out
    except Exception:
        pass
    return fallback


def head_commit_date() -> str:
    try:
        res = subprocess.run(
            ["git", "log", "-1", "--format=%cs"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        out = res.stdout.strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", out):
            return out
    except Exception:
        pass
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def rel_to_url_path(rel_posix: str) -> str:
    if rel_posix == "index.html":
        return "/"
    if rel_posix.endswith("/index.html"):
        return "/" + rel_posix[: -len("index.html")]
    return "/" + rel_posix


def load_leaderboard_meta() -> dict | None:
    meta_path = DOCS / "leaderboard" / "meta.json"
    if not meta_path.is_file():
        return None
    try:
        data = json.loads(meta_path.read_text(encoding="utf-8"))
        if isinstance(data, dict) and data.get("contentLastMod"):
            return data
    except Exception:
        return None
    return None


def build_sitemap(today: str, lb_meta: dict | None = None) -> int:
    entries: list[tuple[str, str, str, str, bool]] = []
    seen_urls: set[str] = set()

    # Core multilingual observatory portals (with xhtml:link hreflang triad)
    portals = [
        ("index.html", "/", "1.0", "daily"),
        ("en/index.html", "/en/", "0.95", "daily"),
        ("ja/index.html", "/ja/", "0.95", "daily"),
    ]
    for file_rel, url_path, prio, freq in portals:
        if (DOCS / file_rel).is_file():
            loc = f"{BASE_URL}{url_path}"
            seen_urls.add(loc)
            entries.append((loc, git_lastmod(Path("docs") / file_rel, today), freq, prio, True))

    # Shared showcase & catalog pages
    shared_pages = [
        ("shared/models/index.html", "0.85", "weekly"),
        ("shared/avatar/index.html", "0.80", "weekly"),
        ("shared/aincrad-hud/index.html", "0.75", "weekly"),
        ("shared/aincrad-ui/index.html", "0.75", "weekly"),
        ("shared/link-start-demo.html", "0.70", "monthly"),
        ("demos/sky-lab/index.html", "0.80", "weekly"),
    ]
    for file_rel, prio, freq in shared_pages:
        if (DOCS / file_rel).is_file():
            loc = f"{BASE_URL}{rel_to_url_path(file_rel)}"
            if loc not in seen_urls:
                seen_urls.add(loc)
                entries.append((loc, git_lastmod(Path("docs") / file_rel, today), freq, prio, False))

    # Contributor Leaderboard, scoring guide, and weekly snapshot archives
    lb_lastmod = (lb_meta or {}).get("contentLastMod") or today
    if (DOCS / "leaderboard" / "index.html").is_file():
        loc = f"{BASE_URL}/leaderboard/"
        seen_urls.add(loc)
        entries.append((loc, lb_lastmod, "weekly", "0.90", False))
    if (DOCS / "leaderboard" / "scoring.html").is_file():
        loc = f"{BASE_URL}/leaderboard/scoring.html"
        seen_urls.add(loc)
        entries.append((loc, git_lastmod("tools/ledger/scoring.html", lb_lastmod), "monthly", "0.75", False))
    if (DOCS / "leaderboard" / "weekly" / "index.html").is_file():
        loc = f"{BASE_URL}/leaderboard/weekly/"
        seen_urls.add(loc)
        entries.append((loc, lb_lastmod, "weekly", "0.70", False))
    for w in (lb_meta or {}).get("weeklyWeeks", []):
        week_id = w.get("week", "")
        week_date = w.get("date", lb_lastmod)
        if re.fullmatch(r"\d{4}-W\d{2}", week_id) and (DOCS / "leaderboard" / "weekly" / week_id / "index.html").is_file():
            loc = f"{BASE_URL}/leaderboard/weekly/{week_id}/"
            if loc not in seen_urls:
                seen_urls.add(loc)
                entries.append((loc, week_date, "yearly", "0.65", False))

    # All playable floor demos and subpages
    if DEMOS_DIR.is_dir():
        for html_file in sorted(DEMOS_DIR.rglob("*.html")):
            rel_posix = html_file.relative_to(DOCS).as_posix()
            if rel_posix in EXCLUDED_HTML_RELS or "/tests/" in rel_posix:
                continue
            loc = f"{BASE_URL}{rel_to_url_path(rel_posix)}"
            if loc in seen_urls:
                continue
            seen_urls.add(loc)
            if html_file.name == "index.html" and html_file.parent.parent == DEMOS_DIR:
                prio = "0.85"
            elif html_file.name in ("boss.html", "3d.html", "showcase.html"):
                prio = "0.80"
            else:
                prio = "0.70"
            entries.append((loc, git_lastmod(Path("docs") / rel_posix, today), "weekly", prio, False))

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ]
    for loc, lastmod, freq, prio, has_hreflang in entries:
        lines.append("  <url>")
        lines.append(f"    <loc>{html.escape(loc)}</loc>")
        if has_hreflang:
            lines.append(f'    <xhtml:link rel="alternate" hreflang="zh-Hant" href="{BASE_URL}/" />')
            lines.append(f'    <xhtml:link rel="alternate" hreflang="en" href="{BASE_URL}/en/" />')
            lines.append(f'    <xhtml:link rel="alternate" hreflang="ja" href="{BASE_URL}/ja/" />')
            lines.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{BASE_URL}/" />')
        lines.append(f"    <lastmod>{lastmod}</lastmod>")
        lines.append(f"    <changefreq>{freq}</changefreq>")
        lines.append(f"    <priority>{prio}</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")

    (DOCS / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return len(entries)


def replace_marker(text: str, name: str, inner: str) -> str:
    pattern = re.compile(
        rf"(<!-- {re.escape(name)}_START -->).*?(<!-- {re.escape(name)}_END -->)",
        re.DOTALL,
    )
    return pattern.sub(lambda m: f"{m.group(1)}{inner}{m.group(2)}", text)


def sync_homepage_static_seo(
    floors: list[dict],
    builders: list[dict],
    today: str,
) -> list[str]:
    lit_count = sum(1 for f in floors if f.get("status") != "open")
    open_upper = sum(1 for f in floors if 76 <= f["floor"] <= 99 and f.get("status") == "open")
    builders_count = len(builders)

    lit_str = f"{lit_count:02d} / 100"
    upper_str = str(open_upper)
    builders_str = f"{builders_count:02d}"

    updated: list[str] = []
    targets = [
        ("index.html", "./", "zh"),
        ("en/index.html", "../", "en"),
        ("ja/index.html", "../", "ja"),
    ]

    for rel_file, base_rel, lang in targets:
        path = DOCS / rel_file
        if not path.is_file():
            continue
        txt = path.read_text(encoding="utf-8")
        txt = replace_marker(txt, "SEO_STAT_LIT", lit_str)
        txt = replace_marker(txt, "SEO_STAT_UPPER", upper_str)
        txt = replace_marker(txt, "SEO_STAT_BUILDERS", builders_str)
        txt = re.sub(
            r'("dateModified"\s*:\s*")\d{4}-\d{2}-\d{2}(")',
            rf'\g<1>{today}\g<2>',
            txt,
        )

        # Build concise <noscript> list of all illuminated floors & demos for non-JS bots
        list_items: list[str] = []
        for f in floors:
            if f.get("status") == "open":
                continue
            pad = f"{f['floor']:03d}"
            title = html.escape(f.get("name_en") or f.get("name", "")) if lang == "en" else html.escape(f.get("name", ""))
            has_demo = bool(f.get("has_demo")) or (DEMOS_DIR / f"floor-{pad}" / "index.html").is_file()
            if has_demo:
                href = f"{base_rel}demos/floor-{pad}/"
                tag = "3D" if f.get("demo_kind", "3d") == "3d" else "2D"
                list_items.append(f'                  <li><a href="{href}">Floor {pad} {title} ({tag})</a></li>')
            elif f.get("folder"):
                href = f"https://github.com/waterdolphinkiller/sao-100-floors/tree/main/floors/{f['folder']}"
                list_items.append(f'                  <li><a href="{href}">Floor {pad} {title}</a></li>')

        noscript_block = "\n                <ul>\n" + "\n".join(list_items) + "\n                </ul>\n                "
        txt = replace_marker(txt, "SEO_NOSCRIPT_FLOORS", noscript_block)
        path.write_text(txt, encoding="utf-8")
        updated.append(rel_file)

    return updated


def build_llms_files(floors: list[dict], builders: list[dict], today: str, lb_meta: dict | None = None) -> None:
    lit_floors = [f for f in floors if f.get("status") != "open"]
    demo_floors = [
        f for f in floors
        if f.get("has_demo") or (DEMOS_DIR / f"floor-{f['floor']:03d}" / "index.html").is_file()
    ]
    n_2d = sum(1 for f in demo_floors if f["floor"] in PROTOTYPE_2D_FLOORS)
    n_3d = len(demo_floors) - n_2d
    floor_dirs_count = sum(
        1 for d in (ROOT / "floors").iterdir()
        if d.is_dir() and re.match(r"^floor-\d{3}$", d.name)
    )

    llms_lines = [
        "# SAO 100 Floors — 刀劍神域 100 層開源共創計畫",
        "",
        f"> An unofficial, strictly non-commercial, open-source fan worldbuilding archive (The Seed World-Pack #001) crafting all 100 floors of the Floating Castle of Steel (Aincrad). Currently live ({today}): {len(lit_floors)}/100 floors illuminated, {floor_dirs_count} floor dossiers built, {len(demo_floors)} instant browser-playable worlds ({n_3d} WebGL/WebGPU 3D + {n_2d} data-driven 2D), 61 shared 3D PBR assets, and {len(builders)} Monument Builders under CC BY-SA 4.0 and MIT.",
        "",
        "## Core Observatory & Multilingual Portals",
        "",
        f"- [SAO 100 Floors 3D Observatory (Traditional Chinese)]({BASE_URL}/): Interactive Three.js Aincrad 3D observatory, 28 playable demo showcase, 100-floor atlas, and Monument of Builders.",
        f"- [SAO 100 Floors 3D Observatory (English)]({BASE_URL}/en/): Full English edition of the 3D observatory, playable floor directory, governance policy, and contribution portal.",
        f"- [SAO 100 Floors 3D Observatory (Japanese / 日本語)]({BASE_URL}/ja/): Japanese edition covering the uncharted Floors 76–99 co-creation frontier and 28 live browser builds.",
        f"- [Markdown Companion (ZH / EN / JA)]({BASE_URL}/index.md): Text-first Markdown summaries at `/index.md`, `/en/index.md`, and `/ja/index.md`.",
        f"- [Full Single-File AI Context Pack (llms-full.txt)]({BASE_URL}/llms-full.txt): Complete 100-floor progress table, playable demo URLs, and architecture digest.",
        "- [GitHub Repository (Primary Source)](https://github.com/waterdolphinkiller/sao-100-floors): Open-source repository hosting all floor dossiers, templates, validators, and pull requests.",
        "- [The Seed Companion Engine](https://github.com/waterdolphinkiller/the-seed): Decoupled open-source virtual world core powering World-Pack #001.",
        "",
        f"## Live Browser-Playable Worlds ({len(demo_floors)} Floors)",
        "",
    ]

    for f in demo_floors:
        pad = f"{f['floor']:03d}"
        kind = "2D Data-Driven Prototype" if f["floor"] in PROTOTYPE_2D_FLOORS else "3D WebGL/WebGPU"
        raw_en = f.get("name_en") or f.get("name", "")
        en_name = re.sub(r"^Floor\s+\d+\s*[:：—\-]\s*", "", raw_en, flags=re.IGNORECASE).strip() or raw_en
        keeper = f.get("keeper") or "Community"
        biome = f.get("biome") or "Structured Aincrad floor environment & boss mechanics"
        llms_lines.append(
            f"- [Floor {pad}: {en_name} ({kind})]({BASE_URL}/demos/floor-{pad}/): Keeper {keeper}. {biome}"
        )

    llms_lines.extend([
        "",
        "## Shared Tower Labs & 3D Asset Library",
        "",
        f"- [Shared 3D PBR Model Web Catalog (40 Cross-Floor + 21 F001 Assets)]({BASE_URL}/shared/models/): Visual catalog and `.glb` downloads (`CC BY-SA 4.0`, Meshopt + 1K WebP PBR).",
        f"- [Kirito Multi-Form 3D Avatar Lab v2.0.0 (71 Motion Clips)]({BASE_URL}/shared/avatar/): Cross-floor 46-bone rig, 8 weapons, Paladin shield, and Hitstop/ACAL inspector.",
        f"- [Sky Lab — Shared Aincrad Sky v0.3]({BASE_URL}/demos/sky-lab/): JST tower clock, solar/lunar phases, transformed BSC5 star catalog, and per-floor sky JSON presets.",
        f"- [Shared System Menu UI]({BASE_URL}/shared/aincrad-ui/): Zero-dependency native SAO menu (`menu.js` + 19 SVG icons).",
        f"- [Touch HUD Lab (RFC-0004)]({BASE_URL}/shared/aincrad-hud/): Dual-thumb mobile touch HUD (`aincrad-hud`) and unified `action-bridge.js`.",
        f"- [Shared LINK START Login Sequence]({BASE_URL}/shared/link-start-demo.html): Drop-in 3-line NerveGear calibration & player login overlay.",
        "",
        "## Worldbuilding, Governance & AI Integration Specs",
        "",
        "- [AI Floor Shared-System Integration Guide (PR #424)](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/systems/integration/README.md): Read the current S and X tables for shared modules and cross-system checks. Run python3 scripts/validate_integration.py --json for the catalog.",
        "- [Aincrad Gold Standard (AAA Game Completion Spec)](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/AINCRAD_GOLD_STANDARD.md): 5-tier craft ladder and 8 engineering pillars separating Spec Complete from True Playable 3D Gold.",
        "- [Unified 3D Art Direction & PBR Bible](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/ART_DIRECTION_BIBLE.md): Locks 1m world scale and Stylized Photorealistic Anime 3D across all 100 floors.",
        "- [2026–2027 Web 3D Engine & VFX Manual](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/TECH_STACK_AND_ENGINE_MANUAL.md): Three.js WebGPU/TSL, Rapier3D, Contact AO, and floor streaming manual.",
        "- [Complete Game Architecture Map](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/ARCHITECTURE.md): Separation between shared `systems/` and per-floor `floors/floor-XXX/`.",
        "- [100-Floor Master Index](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/floors/INDEX.md): Complete tracking registry from Floor 001 (10.0 km) to Floor 100 Ruby Palace (1.0 km).",
        "- [10 Vertical Strata Master Bible](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/lore/STRATA_BIBLE.md): 10-Act climate/steel visibility progression and 20:50:30 pacing model.",
        "- [Global Progression & Material Curve](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/systems/progression-curve.yaml): Unified F01–F100 level bands, Boss HP bars, and Col economy.",
        "- [Creature Spec & Versioned ACL Catalog](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/systems/creature-catalog/README.md): Versioned creature/module dependency resolution across floors.",
        "- [World Charter & Lore Edit Policy](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/lore/CONFLICT_AND_EDIT_POLICY.md): Core magic-free laws and 4-tier conflict governance + `rumors/`.",
        "- [World-Pack Manifest (The Seed)](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/world-pack.yaml): Machine-readable Seed Nexus compatibility declaration.",
        "- [Monument of Builders & Rewards](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/docs/REWARDS.md): Floor Keeper ownership, Last Attack Bonus, and SVG Player Cards.",
    ])

    if (DOCS / "leaderboard" / "index.html").is_file() or lb_meta:
        algo = (lb_meta or {}).get("algorithm", "v1.1 · 共同作品先計分")
        active_n = (lb_meta or {}).get("activeContributors", len(builders))
        merged_n = (lb_meta or {}).get("mergedPrs", 0)
        covered_n = (lb_meta or {}).get("floorsCovered", len(lit_floors))
        lb_lines = [
            "",
            "## Contributor Leaderboard & Verifiable Ledger",
            "",
            f"- [Contributor Leaderboard ({algo})]({BASE_URL}/leaderboard/): Live static-prerendered contribution rankings across delivery, review, maintenance, and help ({active_n} active accounts, {merged_n} merged PRs, {covered_n} floors covered) with Top 10 GitHub profile links and weekly snapshots. Does not modify Player Cards or Floor Keeper rights.",
            f"- [Leaderboard Markdown Companion]({BASE_URL}/leaderboard/index.md): Lightweight Markdown table of current rankings, Top 10 builders (including ties), and weekly archive links.",
            f"- [Scoring Rules & Weights (v1.1)]({BASE_URL}/leaderboard/scoring.html): Exact weights, team-first delivery settlement, daily caps, repeat decay, and override review workflow.",
            f"- [Weekly Contribution Snapshot Archives]({BASE_URL}/leaderboard/weekly/): Immutable ISO-week snapshots tracking rank deltas and project velocity over time.",
        ]
        llms_lines.extend(lb_lines)

    (DOCS / "llms.txt").write_text("\n".join(llms_lines) + "\n", encoding="utf-8")

    # Build llms-full.txt with structured floor registry & full links
    full_lines = list(llms_lines)
    full_lines.extend([
        "",
        "---",
        "",
        f"## Built & Illuminated Floors Registry ({len(lit_floors)} Illuminated / {floor_dirs_count} Directories)",
        "",
        "| Floor | Name | English Name | Diameter | Status | Keeper | Playable Demo |",
        "| :---: | :--- | :--- | :---: | :---: | :--- | :--- |",
    ])
    for f in lit_floors:
        pad = f"{f['floor']:03d}"
        name_zh = f.get("name", "").replace("|", "/")
        name_en = (f.get("name_en") or "").replace("|", "/")
        keeper = (f.get("keeper") or "Community").replace("|", "/")
        demo_link = (
            f"{BASE_URL}/demos/floor-{pad}/"
            if (f.get("has_demo") or (DEMOS_DIR / f"floor-{pad}" / "index.html").is_file())
            else "—"
        )
        full_lines.append(
            f"| {pad} | {name_zh} | {name_en} | {f['diameter_km']:.2f} km | {f['status']} | {keeper} | {demo_link} |"
        )

    full_lines.extend([
        "",
        f"## Monument of Builders Summary ({len(builders)} Contributors)",
        "",
        "Handles: " + ", ".join(f"@{b['handle']}" for b in builders),
    ])

    if lb_meta and lb_meta.get("top10"):
        full_lines.extend([
            "",
            f"## Leaderboard Top 10 Snapshot ({lb_meta.get('contentLastMod', today)}, {lb_meta.get('algorithm', 'v1.1')})",
            "",
            "| Rank | Account | Total | Role | GitHub |",
            "| :---: | :--- | ---: | :--- | :--- |",
        ])
        for row in lb_meta["top10"]:
            gh = row.get("githubUrl") or "—"
            full_lines.append(
                f"| #{row.get('rank')} | {row.get('name')} | {row.get('total')} | {row.get('role', '')} | {gh} |"
            )

    (DOCS / "llms-full.txt").write_text("\n".join(full_lines) + "\n", encoding="utf-8")


def main() -> int:
    floors = json.loads((DOCS / "floors-data.json").read_text(encoding="utf-8"))
    builders = json.loads((DOCS / "builders.json").read_text(encoding="utf-8"))
    today = head_commit_date()
    lb_meta = load_leaderboard_meta()

    url_count = build_sitemap(today, lb_meta)
    synced_pages = sync_homepage_static_seo(floors, builders, today)
    build_llms_files(floors, builders, today, lb_meta)

    print(
        f"SEO/GEO sync complete (date={today}): "
        f"{url_count} URLs in docs/sitemap.xml, "
        f"updated static metrics in {synced_pages}, "
        f"regenerated docs/llms.txt & docs/llms-full.txt."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
