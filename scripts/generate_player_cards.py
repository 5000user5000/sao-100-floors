#!/usr/bin/env python3
"""
Generates 4-Tier Rarity NerveGear / Aincrad SVG Player Cards for every builder
listed in docs/builders.json:
  1. FOUNDER      (waterdolphinkiller) — Obsidian Iron, Double Champagne Gold Filigree, Ruby Crest, Aincrad Watermark
  2. LAST_ATTACK  (la_bonuses > 0)     — Forged Bronze-Gold, Amber Gold Double Frame, Conqueror Crest
  3. KEEPER       (floors > 0)         — Celestial Slate, Starlight Silver-Cyan Frame, Floor Custodian Tag
  4. PIONEER      (default)            — Matte Wrought Iron, Brushed Steel Hairline Frame
"""

from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILDERS_FILE = ROOT / "docs" / "builders.json"
CARDS_DIR = ROOT / "docs" / "cards"

FOUNDER_HANDLE = "waterdolphinkiller"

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
    if builder.get("la_bonuses"):
        return "last_attack"
    if builder.get("floors"):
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
    # Last resort at 8.4pt: clamp each line to LEFT_COL_W without producing an orphan ellipsis line.
    if len(cleaned) == 1:
        return [_truncate_line(cleaned[0], 8.4)], 8.4
    first = _truncate_line(cleaned[0], 8.4)
    second = _truncate_line("  ·  ".join(cleaned[1:]), 8.4)
    return [first, second], 8.4


def render_bar(label: str, value: int, x: int, y: int, theme: dict, width: int = 162) -> str:
    clamped = max(0, min(100, int(value)))
    fill_w = int(round(width * clamped / 100.0))
    return f"""
  <text x="{x}" y="{y}" fill="{theme['label_fg']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="600" letter-spacing="0.6">{html.escape(label)}</text>
  <rect x="{x + 68}" y="{y - 8}" width="{width}" height="7" rx="2" fill="{theme['track_bg']}" stroke="{theme['track_stroke']}" stroke-width="0.8"/>
  <rect x="{x + 68}" y="{y - 8}" width="{fill_w}" height="7" rx="2" fill="url(#barGrad)"/>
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


def tier_ornaments(tier: str, theme: dict) -> str:
    if tier == "founder":
        return founder_ornaments()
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


def generate_card(builder: dict) -> str:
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
    floors = builder.get("floors", [])
    floors_text = ", ".join(f"F{int(f):03d}" for f in floors) if floors else "Global"
    la_count = len(builder.get("la_bonuses", []))
    quote = html.escape(str(builder.get("quote", "Link Start!")))
    stats = builder.get("stats", {})

    if tier == "keeper" and floors:
        tier_badge_text = "·".join(f"F{int(f):03d}" for f in floors) + " KEEPER"
    elif tier == "last_attack":
        tier_badge_text = f"LA BONUS × {la_count}"
    else:
        tier_badge_text = theme["tier_badge"]

    exp_w = int(round(202 * exp_pct / 100.0))
    bars = "".join([
        render_bar("LORE", stats.get("lore", 30), 278, 82, theme),
        render_bar("BOSS", stats.get("boss", 20), 278, 104, theme),
        render_bar("MAP/ENV", stats.get("map_env", 30), 278, 126, theme),
        render_bar("AUDIO", stats.get("audio", 15), 278, 148, theme),
        render_bar("CODE", stats.get("code", 25), 278, 170, theme),
    ])

    ornaments = tier_ornaments(tier, theme)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="560" height="220" viewBox="0 0 560 220" role="img" aria-label="SAO 100 Floors {tier.upper()} Player Card for {aria_subject}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{theme['bg0']}"/>
      <stop offset="55%" stop-color="{theme['bg1']}"/>
      <stop offset="100%" stop-color="{theme['bg2']}"/>
    </linearGradient>
    <linearGradient id="barGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{theme['accent0']}"/>
      <stop offset="100%" stop-color="{theme['accent1']}"/>
    </linearGradient>
    <linearGradient id="expGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{theme['accent0']}"/>
      <stop offset="70%" stop-color="{theme['accent1']}"/>
      <stop offset="100%" stop-color="{theme['secondary']}"/>
    </linearGradient>
  </defs>

  <rect x="1.5" y="1.5" width="557" height="217" rx="10" fill="url(#bgGrad)" stroke="{theme['border']}" stroke-opacity="{theme['border_opacity']}" stroke-width="1.5"/>
  <rect x="1.5" y="1.5" width="6" height="217" rx="3" fill="url(#barGrad)"/>{ornaments}

  <!-- Header -->
  <text x="24" y="31" fill="{theme['header_color']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="700" letter-spacing="1.7">{theme['header_text']}</text>
  <line x1="24" y1="42" x2="516" y2="42" stroke="{theme['border']}" stroke-opacity="0.28" stroke-width="1"/>

  <!-- Left Identity Column -->
  {identity_svg}

  <rect x="24" y="83" width="64" height="20" rx="4" fill="{theme['lv_bg']}" stroke="{theme['lv_stroke']}" stroke-width="0.9"/>
  <text x="56" y="97" text-anchor="middle" fill="{theme['lv_fg']}" font-family="Consolas, monospace" font-size="11" font-weight="700">Lv. {level:02d}</text>

  <rect x="96" y="83" width="136" height="20" rx="4" fill="{theme['tier_bg']}" stroke="{theme['tier_stroke']}" stroke-width="0.9"/>
  <text x="164" y="96.5" text-anchor="middle" fill="{theme['tier_fg']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.6" font-weight="700" letter-spacing="0.6">{html.escape(tier_badge_text)}</text>

  {titles_svg}

  <text x="24" y="{floors_y}" fill="#8E939E" font-family="Segoe UI, Arial, sans-serif" font-size="10">FLOORS: <tspan fill="#F3EFE6" font-weight="600">{floors_text}</tspan></text>

  <!-- EXP Bar -->
  <text x="24" y="166" fill="{theme['header_color']}" font-family="Consolas, monospace" font-size="9.2" letter-spacing="0.8">NEXT LV EXP</text>
  <rect x="24" y="172" width="202" height="6" rx="3" fill="{theme['track_bg']}" stroke="{theme['track_stroke']}" stroke-width="0.6"/>
  <rect x="24" y="172" width="{exp_w}" height="6" rx="3" fill="url(#expGrad)"/>

  <!-- Quote -->
  <text x="24" y="200" fill="#A6A096" font-family="{CJK_FONT}" font-size="10.2">“{quote}”</text>

  <!-- Divider -->
  <line x1="256" y1="56" x2="256" y2="196" stroke="{theme['border']}" stroke-opacity="0.22" stroke-width="1"/>

  <!-- Right Skill Matrix -->
  <text x="278" y="61" fill="{theme['header_color']}" font-family="Segoe UI, Arial, sans-serif" font-size="9.8" font-weight="700" letter-spacing="1.2">BUILDER SKILL PROFICIENCY</text>{bars}

  <text x="536" y="200" text-anchor="end" fill="#6F7480" font-family="Consolas, monospace" font-size="9.2" letter-spacing="0.6">{theme['footer_tag']}</text>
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
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
