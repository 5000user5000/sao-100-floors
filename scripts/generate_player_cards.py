#!/usr/bin/env python3
"""
Generates 5-Tier Rarity NerveGear / Aincrad SVG Player Cards (plus an auto-synced
Cardinal Council mosaic banner: docs/cards/core-council.svg) from docs/builders.json:
  1. FOUNDER      (waterdolphinkiller)        — Obsidian Iron, Champagne Gold Filigree, Ruby Crest (#000)
  2. COUNCIL      (Active/Emeritus/Steward)   — Brushed Titanium × Ice-Blue-Gold, Octagonal Cardinal Crest
                                                (stacks Amber Gold LA Star when la_bonuses > 0)
  3. LAST_ATTACK  (la_bonuses > 0)            — Forged Bronze-Gold, Amber Gold Double Frame, Conqueror Crest
  4. KEEPER       (floors or pioneer_floors)  — Celestial Slate, Starlight Silver-Cyan Frame
  5. PIONEER      (default)                   — Matte Wrought Iron, Brushed Steel Hairline Frame
"""

from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILDERS_FILE = ROOT / "docs" / "builders.json"
CARDS_DIR = ROOT / "docs" / "cards"
COUNCIL_MOSAIC_FILE = CARDS_DIR / "core-council.svg"

FOUNDER_HANDLE = "waterdolphinkiller"
TIER_ORDER = {"founder": 0, "council": 1, "last_attack": 2, "keeper": 3, "pioneer": 4}

THEMES = {
    "founder": {
        "bg0": "#07080B",
        "bg1": "#111015",
        "bg2": "#1B1517",
        "accent0": "#C9A96E",
        "accent1": "#F2DCAC",
        "secondary": "#C93349",
        "border": "#C9A96E",
        "border_opacity": "0.82",
        "header_text": "ARCHITECT OF AINCRAD  //  FOUNDER EDITION",
        "header_color": "#E8CE96",
        "tier_badge": "SOVEREIGN FOUNDER",
        "tier_bg": "#2B1016",
        "tier_stroke": "#D94B5F",
        "tier_fg": "#F8B4BE",
        "lv_bg": "#211A0E",
        "lv_stroke": "#D8B676",
        "lv_fg": "#F5DFB0",
        "label_fg": "#D5C5A3",
        "track_bg": "#191614",
        "track_stroke": "#4B3D26",
        "footer_tag": "AINCRAD SOVEREIGN · 000",
    },
    # 鈦灰 × 冰藍金 (Brushed Titanium × Ice-Blue-Gold): crisper & brighter metallic border
    # than KEEPER deep-navy cyan and PIONEER matte iron, distinct from FOUNDER black-gold-ruby.
    "council": {
        "bg0": "#0B1017",
        "bg1": "#131C28",
        "bg2": "#1C2838",
        "accent0": "#7DD3FC",
        "accent1": "#E6D5A8",
        "secondary": "#CBD5E1",
        "border": "#CBD5E1",
        "border_opacity": "0.86",
        "header_text": "CARDINAL COUNCIL  //  CORE MAINTAINER",
        "header_color": "#E6D5A8",
        "tier_badge": "CORE MAINTAINER",
        "tier_bg": "#162436",
        "tier_stroke": "#E6D5A8",
        "tier_fg": "#F0F6FC",
        "lv_bg": "#152030",
        "lv_stroke": "#93C5FD",
        "lv_fg": "#E6F4FE",
        "label_fg": "#C6D8E8",
        "track_bg": "#121A24",
        "track_stroke": "#3C526B",
        "footer_tag": "CARDINAL COUNCIL · TITANIUM",
    },
    "last_attack": {
        "bg0": "#0C0A07",
        "bg1": "#17120B",
        "bg2": "#22190D",
        "accent0": "#D97706",
        "accent1": "#FDE68A",
        "secondary": "#F59E0B",
        "border": "#EAB308",
        "border_opacity": "0.75",
        "header_text": "LAST ATTACK BONUS  //  FLOOR CONQUEROR",
        "header_color": "#FDE68A",
        "tier_badge": "LA CONQUEROR",
        "tier_bg": "#2A1F0B",
        "tier_stroke": "#F59E0B",
        "tier_fg": "#FEF08A",
        "lv_bg": "#231909",
        "lv_stroke": "#D97706",
        "lv_fg": "#FDE68A",
        "label_fg": "#E2CBA0",
        "track_bg": "#1B150C",
        "track_stroke": "#543E1A",
        "footer_tag": "LAST ATTACK · GOLD TIER",
    },
    "keeper": {
        "bg0": "#08101C",
        "bg1": "#0D1A2E",
        "bg2": "#132742",
        "accent0": "#38BDF8",
        "accent1": "#BAE6FD",
        "secondary": "#7DD3FC",
        "border": "#60A5FA",
        "border_opacity": "0.62",
        "header_text": "AINCRAD FLOOR KEEPER  //  TERRITORY CUSTODIAN",
        "header_color": "#7DD3FC",
        "tier_badge": "FLOOR KEEPER",
        "tier_bg": "#0F2942",
        "tier_stroke": "#38BDF8",
        "tier_fg": "#BAE6FD",
        "lv_bg": "#0E233A",
        "lv_stroke": "#60A5FA",
        "lv_fg": "#93C5FD",
        "label_fg": "#9FD8F0",
        "track_bg": "#122136",
        "track_stroke": "#284B70",
        "footer_tag": "FLOOR KEEPER · SILVER-CYAN",
    },
    "pioneer": {
        "bg0": "#0B0D11",
        "bg1": "#12151C",
        "bg2": "#191E28",
        "accent0": "#64748B",
        "accent1": "#CBD5E1",
        "secondary": "#94A3B8",
        "border": "#64748B",
        "border_opacity": "0.52",
        "header_text": "FRONTLINE PIONEER  //  MONUMENT OF BUILDERS",
        "header_color": "#CBD5E1",
        "tier_badge": "PIONEER",
        "tier_bg": "#181E29",
        "tier_stroke": "#64748B",
        "tier_fg": "#E2E8F0",
        "lv_bg": "#151A24",
        "lv_stroke": "#64748B",
        "lv_fg": "#CBD5E1",
        "label_fg": "#94A3B8",
        "track_bg": "#131720",
        "track_stroke": "#334155",
        "footer_tag": "FRONTLINE · IRON TIER",
    },
}


def detect_tier(builder: dict) -> str:
    handle = str(builder.get("handle", "")).lower()
    if handle == FOUNDER_HANDLE:
        return "founder"
    m_status = str(builder.get("maintainer_status") or "").lower()
    if m_status in ("active", "emeritus"):
        return "council"
    if builder.get("steward_confirmed") and builder.get("steward_domains"):
        return "council"
    if builder.get("la_bonuses"):
        return "last_attack"
    if builder.get("floors") or builder.get("pioneer_floors"):
        return "keeper"
    return "pioneer"


LEFT_COL_W = 224  # x=24 .. divider 256, keep 8px gutter
CJK_FONT = "'Noto Sans TC','PingFang TC','Microsoft JhengHei UI','Microsoft JhengHei','Heiti TC','Noto Sans CJK TC',sans-serif"


def est_text_w(text: str, size: float, weight: int = 600) -> float:
    """Conservative width estimate: CJK full-width, latin ~0.56em (bold 0.60, capitals 0.72)."""
    w = 0.0
    for ch in text:
        if ord(ch) >= 0x2E80:
            w += size
        elif ch == " ":
            w += size * 0.30
        else:
            bold_w = 0.72 if ch.isupper() else 0.60
            w += size * (bold_w if weight >= 700 else 0.56)
    return w


def fit_handle(text: str, size: float = 21) -> float:
    """Font size that keeps a long @handle inside the left column (GitHub allows 39 characters)."""
    width = est_text_w(text, size, weight=700)
    return size if width <= LEFT_COL_W else round(size * LEFT_COL_W / width, 1)


def fit_pill_text(text: str, max_w: float = 122.0, base_size: float = 9.6) -> float:
    """Shrink badge pill font cleanly so multi-floor labels never overflow the 136px pill."""
    width = est_text_w(text, base_size, weight=700)
    if width <= max_w:
        return base_size
    return max(7.2, round(base_size * max_w / width, 1))


def _truncate_line(text: str, size: float) -> str:
    """Truncate a single line with an ellipsis only when it exceeds LEFT_COL_W."""
    if est_text_w(text, size) <= LEFT_COL_W:
        return text
    out = text
    while out and est_text_w(out + "…", size) > LEFT_COL_W:
        out = out[:-1]
    return out.rstrip(" ·") + "…"


def fit_titles(titles_list: list[str]) -> tuple[list[str], float]:
    """Wrap titles into <=2 lines inside the left column, shrinking font if needed."""
    cleaned = [str(t) for t in titles_list if str(t).strip()]
    if not cleaned:
        return ["Pioneer"], 10.2
    for size in (10.2, 9.6, 9.0, 8.4):
        lines, cur = [], ""
        for t in cleaned:
            cand = f"{cur}  ·  {t}" if cur else t
            if est_text_w(cand, size) <= LEFT_COL_W:
                cur = cand
            else:
                if cur:
                    lines.append(cur)
                cur = t
        if cur:
            lines.append(cur)
        if len(lines) <= 2 and all(est_text_w(l, size) <= LEFT_COL_W for l in lines):
            return lines, size
    # Last resort at 8.4pt: greedily pack line 1 and line 2 cleanly (never leave a short token orphaned).
    line1_parts: list[str] = []
    idx = 0
    while idx < len(cleaned):
        cand = "  ·  ".join(line1_parts + [cleaned[idx]])
        if est_text_w(cand, 8.4) <= LEFT_COL_W:
            line1_parts.append(cleaned[idx])
            idx += 1
        else:
            break
    if not line1_parts:
        first = _truncate_line(cleaned[0], 8.4)
        idx = 1
    else:
        first = "  ·  ".join(line1_parts)
    if idx >= len(cleaned):
        return [first], 8.4
    second = _truncate_line("  ·  ".join(cleaned[idx:]), 8.4)
    return [first, second], 8.4


def render_bar(label: str, value: int, x: int, y: int, theme: dict, bar_grad_id: str, width: int = 162) -> str:
    clamped = max(0, min(100, int(value)))
    fill_w = int(round(width * clamped / 100.0))
    return f"""
  <text x="{x}" y="{y}" fill="{theme['label_fg']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="600" letter-spacing="0.6">{html.escape(label)}</text>
  <rect x="{x + 68}" y="{y - 8}" width="{width}" height="7" rx="2" fill="{theme['track_bg']}" stroke="{theme['track_stroke']}" stroke-width="0.8"/>
  <rect x="{x + 68}" y="{y - 8}" width="{fill_w}" height="7" rx="2" fill="url(#{bar_grad_id})"/>
  <text x="{x + 68 + width + 8}" y="{y}" fill="#F3EFE6" font-family="Consolas, monospace" font-size="10">{clamped}</text>"""


def founder_ornaments() -> str:
    """Delicate Aincrad architectural silhouette watermark & champagne-gold corner filigree for Founder."""
    return """
  <!-- Subtle Architectural Aincrad Citadel Watermark -->
  <g opacity="0.09" stroke="#E8CE96" fill="none" stroke-width="0.9">
    <circle cx="435" cy="110" r="76"/>
    <circle cx="435" cy="110" r="56" stroke-dasharray="3 3"/>
    <line x1="435" y1="22" x2="435" y2="198"/>
    <polygon points="435,34 452,72 474,114 488,134 382,134 396,114 418,72"/>
    <polygon points="388,134 482,134 435,176"/>
    <line x1="398" y1="114" x2="472" y2="114"/>
    <line x1="414" y1="86" x2="456" y2="86"/>
  </g>
  <!-- Double Ornamental Inner Frame & Corner Filigree -->
  <rect x="6" y="6" width="548" height="208" rx="8" fill="none" stroke="#C9A96E" stroke-opacity="0.32" stroke-width="0.9"/>
  <path d="M12 24 L12 12 L24 12 M536 12 L548 12 L548 24 M12 196 L12 208 L24 208 M536 208 L548 208 L548 196" fill="none" stroke="#F2DCAC" stroke-width="1.4"/>
  <!-- Sovereign Ruby Diamond Emblem -->
  <g transform="translate(534, 27)">
    <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)" fill="#2B1016" stroke="#F2DCAC" stroke-width="1"/>
    <rect x="-3.2" y="-3.2" width="6.4" height="6.4" transform="rotate(45)" fill="#D94B5F"/>
  </g>"""


def council_ornaments(has_la: bool = False) -> str:
    """Brushed titanium double hairline, ice-gold corner brackets, Cardinal ring lattice watermark & crest."""
    emblem = (
        # Stacked LA Amber Gold Star emblem inside octagonal titanium mount
        """
  <g transform="translate(534, 27)">
    <polygon points="0,-8.5 6,-6 8.5,0 6,6 0,8.5 -6,6 -8.5,0 -6,-6" fill="#162436" stroke="#FDE68A" stroke-width="1.1"/>
    <polygon points="0,-5.5 1.8,-1.8 5.5,0 1.8,1.8 0,5.5 -1.8,1.8 -5.5,0 -1.8,-1.8" fill="#FDE68A"/>
  </g>"""
        if has_la
        else """
  <g transform="translate(534, 27)">
    <polygon points="0,-8 5.7,-5.7 8,0 5.7,5.7 0,8 -5.7,5.7 -8,0 -5.7,-5.7" fill="#142233" stroke="#E6D5A8" stroke-width="1"/>
    <rect x="-3.2" y="-3.2" width="6.4" height="6.4" transform="rotate(45)" fill="#7DD3FC"/>
  </g>"""
    )
    return f"""
  <!-- Subtle Cardinal Lattice Ring Watermark -->
  <g opacity="0.085" stroke="#BAE6FD" fill="none" stroke-width="0.9">
    <circle cx="436" cy="110" r="74"/>
    <circle cx="436" cy="110" r="54" stroke="#E6D5A8" stroke-dasharray="4 3"/>
    <polygon points="436,42 484,62 504,110 484,158 436,178 388,158 368,110 388,62"/>
    <line x1="436" y1="30" x2="436" y2="190"/>
    <line x1="356" y1="110" x2="516" y2="110"/>
  </g>
  <!-- Ice-Gold Inner Frame & Titanium-Cyan Corner Brackets -->
  <rect x="6" y="6" width="548" height="208" rx="8" fill="none" stroke="#E6D5A8" stroke-opacity="0.40" stroke-width="0.9"/>
  <path d="M12 26 L12 12 L26 12 M534 12 L548 12 L548 26 M12 194 L12 208 L26 208 M534 208 L548 208 L548 194" fill="none" stroke="#E6D5A8" stroke-width="1.3"/>
  <path d="M18 12 L34 12 M526 12 L542 12 M18 208 L34 208 M526 208 L542 208" fill="none" stroke="#7DD3FC" stroke-opacity="0.8" stroke-width="1.2"/>
  <!-- Octagonal Cardinal Crest -->{emblem}"""


def tier_ornaments(tier: str, theme: dict, has_la: bool = False) -> str:
    if tier == "founder":
        return founder_ornaments()
    if tier == "council":
        return council_ornaments(has_la=has_la)
    if tier == "last_attack":
        return f"""
  <rect x="6" y="6" width="548" height="208" rx="8" fill="none" stroke="{theme['accent1']}" stroke-opacity="0.28" stroke-width="0.9"/>
  <g transform="translate(534, 27)">
    <polygon points="0,-8 2.5,-2.5 8,0 2.5,2.5 0,8 -2.5,2.5 -8,0 -2.5,-2.5" fill="#FDE68A"/>
  </g>"""
    if tier == "keeper":
        return f"""
  <path d="M10 22 L10 10 L22 10 M538 10 L550 10 L550 22 M10 198 L10 210 L22 210 M538 210 L550 210 L550 198" fill="none" stroke="{theme['accent1']}" stroke-opacity="0.5" stroke-width="1.2"/>
  <g transform="translate(534, 27)">
    <rect x="-5.5" y="-5.5" width="11" height="11" transform="rotate(45)" fill="#0F2942" stroke="#7DD3FC" stroke-width="1"/>
  </g>"""
    return """
  <g transform="translate(534, 27)">
    <circle cx="0" cy="0" r="4" fill="none" stroke="#94A3B8" stroke-width="1.1"/>
  </g>"""


def _format_floor_list(nums: list[int], max_show: int = 3) -> str:
    if not nums:
        return ""
    head = ", ".join(f"F{int(f):03d}" for f in nums[:max_show])
    if len(nums) > max_show:
        return f"{head} +{len(nums) - max_show}"
    return head


def _floor_badge_text(nums: list[int], suffix: str) -> str:
    if not nums:
        return suffix
    if len(nums) <= 2:
        return "·".join(f"F{int(f):03d}" for f in nums) + f" {suffix}"
    return f"F{int(nums[0]):03d}+{len(nums) - 1} {suffix}"


def _council_meta(builder: dict, la_count: int) -> tuple[str, str, str]:
    """Return (header_text, tier_badge_text, footer_tag) for a COUNCIL card."""
    m_status = str(builder.get("maintainer_status") or "").lower()
    if m_status == "emeritus":
        hdr = "CARDINAL COUNCIL  //  EMERITUS MAINTAINER"
        badge = "EMERITUS COUNCIL"
        footer = "EMERITUS · TITANIUM"
    elif m_status == "active":
        hdr = "CARDINAL COUNCIL  //  CORE MAINTAINER"
        badge = "CORE MAINTAINER"
        footer = "CARDINAL COUNCIL · TITANIUM"
    else:
        hdr = "CARDINAL COUNCIL  //  DOMAIN STEWARD"
        badge = "DOMAIN STEWARD"
        footer = "DOMAIN STEWARD · TITANIUM"
    if la_count > 0:
        badge = f"{badge} · LA×{la_count}"
    return hdr, badge, footer


def generate_card(builder: dict, id_prefix: str = "") -> str:
    tier = detect_tier(builder)
    theme = THEMES[tier]
    raw_handle = str(builder["handle"])
    handle = html.escape(raw_handle)
    handle_size = fit_handle(f"@{raw_handle}")
    display_name = str(builder.get("display_name") or "").strip()
    custom_name = display_name if display_name and display_name.lower() != raw_handle.lower() else ""
    if custom_name:
        name_esc = html.escape(custom_name)
        name_size = fit_handle(custom_name, size=19)
        sub_size = fit_handle(f"@{raw_handle}", size=9.8)
        aria_subject = f"{name_esc} (@{handle})"
        identity_svg = (
            f'<text x="24" y="63" fill="#F6F2EA" font-family="Segoe UI, Arial, {CJK_FONT}" font-size="{name_size}" font-weight="700">{name_esc}</text>\n'
            f'  <text x="24" y="77" fill="#8E939E" font-family="Consolas, monospace" font-size="{sub_size}">@{handle}</text>'
        )
    else:
        aria_subject = handle
        identity_svg = (
            f'<text x="24" y="72" fill="#F6F2EA" font-family="Segoe UI, Arial, sans-serif" font-size="{handle_size}" font-weight="700">@{handle}</text>'
        )

    level = int(builder.get("level", 1))
    exp_pct = max(0, min(100, int(builder.get("exp_percent", 20))))
    title_lines, title_size = fit_titles([str(t) for t in builder.get("titles", ["Pioneer"])])
    titles_svg = "".join(
        f'<text x="24" y="{118 + i * 13}" fill="{theme["label_fg"]}" font-family="Segoe UI, Arial, sans-serif" font-size="{title_size}" font-weight="600">{html.escape(line)}</text>'
        for i, line in enumerate(title_lines)
    )
    floors_y = 118 + len(title_lines) * 13 + 9
    floors = list(builder.get("floors") or [])
    pioneer_floors = list(builder.get("pioneer_floors") or [])
    rfcs = list(builder.get("rfcs") or [])
    la_count = len(builder.get("la_bonuses") or [])

    if floors:
        scope_label = "FLOORS: "
        scope_value = _format_floor_list(floors, max_show=3)
    elif pioneer_floors:
        scope_label = "PIONEER: "
        scope_value = _format_floor_list(pioneer_floors, max_show=3)
    elif rfcs:
        scope_label = "SCOPE: "
        scope_value = f"Global · RFC×{len(rfcs)}"
    else:
        scope_label = "FLOORS: "
        scope_value = "Global"
    if (floors or pioneer_floors) and rfcs and len(scope_value) <= 18:
        scope_value = f"{scope_value} · RFC×{len(rfcs)}"

    quote = html.escape(str(builder.get("quote", "Link Start!")))
    stats = builder.get("stats") or {}

    header_text = theme["header_text"]
    footer_tag = theme["footer_tag"]
    if tier == "council":
        header_text, tier_badge_text, footer_tag = _council_meta(builder, la_count)
    elif tier == "keeper" and floors:
        tier_badge_text = _floor_badge_text(floors, "KEEPER")
    elif tier == "keeper" and pioneer_floors:
        tier_badge_text = _floor_badge_text(pioneer_floors, "PIONEER")
    elif tier == "last_attack":
        tier_badge_text = f"LA BONUS × {la_count}"
    else:
        tier_badge_text = theme["tier_badge"]

    badge_font_size = fit_pill_text(tier_badge_text)
    bg_id = f"{id_prefix}bgGrad"
    bar_id = f"{id_prefix}barGrad"
    exp_id = f"{id_prefix}expGrad"

    exp_w = int(round(202 * exp_pct / 100.0))
    bars = "".join([
        render_bar("LORE", stats.get("lore", 30), 278, 82, theme, bar_id),
        render_bar("BOSS", stats.get("boss", 20), 278, 104, theme, bar_id),
        render_bar("MAP/ENV", stats.get("map_env", 30), 278, 126, theme, bar_id),
        render_bar("AUDIO", stats.get("audio", 15), 278, 148, theme, bar_id),
        render_bar("CODE", stats.get("code", 25), 278, 170, theme, bar_id),
    ])

    ornaments = tier_ornaments(tier, theme, has_la=la_count > 0)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="560" height="220" viewBox="0 0 560 220" role="img" aria-label="SAO 100 Floors {tier.upper()} Player Card for {aria_subject}">
  <defs>
    <linearGradient id="{bg_id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{theme['bg0']}"/>
      <stop offset="55%" stop-color="{theme['bg1']}"/>
      <stop offset="100%" stop-color="{theme['bg2']}"/>
    </linearGradient>
    <linearGradient id="{bar_id}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{theme['accent0']}"/>
      <stop offset="100%" stop-color="{theme['accent1']}"/>
    </linearGradient>
    <linearGradient id="{exp_id}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{theme['accent0']}"/>
      <stop offset="70%" stop-color="{theme['accent1']}"/>
      <stop offset="100%" stop-color="{theme['secondary']}"/>
    </linearGradient>
  </defs>

  <rect x="1.5" y="1.5" width="557" height="217" rx="10" fill="url(#{bg_id})" stroke="{theme['border']}" stroke-opacity="{theme['border_opacity']}" stroke-width="1.5"/>
  <rect x="1.5" y="1.5" width="6" height="217" rx="3" fill="url(#{bar_id})"/>{ornaments}

  <!-- Header -->
  <text x="24" y="31" fill="{theme['header_color']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="700" letter-spacing="1.7">{html.escape(header_text)}</text>
  <line x1="24" y1="42" x2="516" y2="42" stroke="{theme['border']}" stroke-opacity="0.28" stroke-width="1"/>

  <!-- Left Identity Column -->
  {identity_svg}

  <rect x="24" y="83" width="64" height="20" rx="4" fill="{theme['lv_bg']}" stroke="{theme['lv_stroke']}" stroke-width="0.9"/>
  <text x="56" y="97" text-anchor="middle" fill="{theme['lv_fg']}" font-family="Consolas, monospace" font-size="11" font-weight="700">Lv. {level:02d}</text>

  <rect x="96" y="83" width="136" height="20" rx="4" fill="{theme['tier_bg']}" stroke="{theme['tier_stroke']}" stroke-width="0.9"/>
  <text x="164" y="96.5" text-anchor="middle" fill="{theme['tier_fg']}" font-family="Segoe UI, Arial, sans-serif" font-size="{badge_font_size}" font-weight="700" letter-spacing="0.5">{html.escape(tier_badge_text)}</text>

  {titles_svg}

  <text x="24" y="{floors_y}" fill="#8E939E" font-family="Segoe UI, Arial, sans-serif" font-size="10">{html.escape(scope_label)}<tspan fill="#F3EFE6" font-weight="600">{html.escape(scope_value)}</tspan></text>

  <!-- EXP Bar -->
  <text x="24" y="166" fill="{theme['header_color']}" font-family="Consolas, monospace" font-size="9.2" letter-spacing="0.8">NEXT LV EXP</text>
  <rect x="24" y="172" width="202" height="6" rx="3" fill="{theme['track_bg']}" stroke="{theme['track_stroke']}" stroke-width="0.6"/>
  <rect x="24" y="172" width="{exp_w}" height="6" rx="3" fill="url(#{exp_id})"/>

  <!-- Quote -->
  <text x="24" y="200" fill="#A6A096" font-family="{CJK_FONT}" font-size="10.2">“{quote}”</text>

  <!-- Divider -->
  <line x1="256" y1="56" x2="256" y2="196" stroke="{theme['border']}" stroke-opacity="0.22" stroke-width="1"/>

  <!-- Right Skill Matrix -->
  <text x="278" y="61" fill="{theme['header_color']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="700" letter-spacing="1.2">BUILDER SKILL PROFICIENCY</text>{bars}

  <text x="536" y="200" text-anchor="end" fill="#6F7480" font-family="Consolas, monospace" font-size="9.2" letter-spacing="0.6">{html.escape(footer_tag)}</text>
</svg>
"""


def _strip_outer_svg(svg: str) -> str:
    """Extract inner SVG markup so cards can be composed cleanly inside the mosaic."""
    m = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.DOTALL)
    return m.group(1) if m else ""


def generate_council_mosaic(builders: list[dict]) -> str | None:
    """Generate a single auto-synced Cardinal Council showcase SVG (2 columns, unique gradient IDs)."""
    members = sorted(
        [b for b in builders if detect_tier(b) in ("founder", "council")],
        key=lambda b: (TIER_ORDER.get(detect_tier(b), 9), -int(b.get("level", 1)), str(b.get("handle", "")).lower()),
    )
    if not members:
        return None

    cols = 2
    card_w, card_h = 560, 220
    pad_x, pad_y, gap_x, gap_y = 22, 62, 18, 16
    rows = (len(members) + cols - 1) // cols
    total_w = pad_x * 2 + cols * card_w + (cols - 1) * gap_x
    total_h = pad_y + rows * card_h + (rows - 1) * gap_y + 26

    embedded = []
    for idx, b in enumerate(members):
        r, c = divmod(idx, cols)
        x = pad_x + c * (card_w + gap_x)
        y = pad_y + r * (card_h + gap_y)
        inner = _strip_outer_svg(generate_card(b, id_prefix=f"cc{idx}_"))
        embedded.append(f'  <g transform="translate({x}, {y})">{inner}\n  </g>')

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{total_w}" height="{total_h}" viewBox="0 0 {total_w} {total_h}" role="img" aria-label="SAO 100 Floors Cardinal Council ({len(members)} members)">
  <rect x="0" y="0" width="{total_w}" height="{total_h}" rx="14" fill="#070A0F" stroke="#334155" stroke-width="1"/>
  <rect x="1" y="1" width="{total_w - 2}" height="3" rx="2" fill="#E6D5A8" opacity="0.75"/>
  <text x="{pad_x}" y="30" fill="#E6D5A8" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="2.2">CARDINAL COUNCIL  //  FOUNDER &amp; CORE MAINTAINERS</text>
  <text x="{total_w - pad_x}" y="30" text-anchor="end" fill="#94A3B8" font-family="Consolas, monospace" font-size="11">{len(members)} MEMBERS · AUTO-SYNCED</text>
  <line x1="{pad_x}" y1="44" x2="{total_w - pad_x}" y2="44" stroke="#334155" stroke-width="1"/>
{chr(10).join(embedded)}
</svg>
"""


def main() -> int:
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    builders = json.loads(BUILDERS_FILE.read_text(encoding="utf-8"))
    for builder in builders:
        tier = detect_tier(builder)
        svg = generate_card(builder)
        out = CARDS_DIR / f"{builder['handle']}.svg"
        out.write_text(svg, encoding="utf-8")
        print(f"Generated [{tier.upper()}] {out.relative_to(ROOT)}")
    mosaic = generate_council_mosaic(builders)
    if mosaic:
        COUNCIL_MOSAIC_FILE.write_text(mosaic, encoding="utf-8")
        print(f"Generated [MOSAIC] {COUNCIL_MOSAIC_FILE.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
