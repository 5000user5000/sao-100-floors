#!/usr/bin/env python3
"""
Generates NerveGear / SAO-style translucent SVG Player Cards for every builder
listed in docs/builders.json. Output is saved to docs/cards/<handle>.svg so
contributors can embed their live card directly in their GitHub Profile README.
"""

from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILDERS_FILE = ROOT / "docs" / "builders.json"
CARDS_DIR = ROOT / "docs" / "cards"


def render_bar(label: str, value: int, x: int, y: int, width: int = 165) -> str:
    clamped = max(0, min(100, int(value)))
    fill_w = int(round(width * clamped / 100.0))
    return f"""
  <text x="{x}" y="{y}" fill="#9FD8F0" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="600">{html.escape(label)}</text>
  <rect x="{x + 68}" y="{y - 8}" width="{width}" height="7" rx="2" fill="#16253A" stroke="#2D5578" stroke-width="0.8"/>
  <rect x="{x + 68}" y="{y - 8}" width="{fill_w}" height="7" rx="2" fill="url(#barGrad)"/>
  <text x="{x + 68 + width + 8}" y="{y}" fill="#E6F7FF" font-family="Consolas, monospace" font-size="10">{clamped}</text>"""


def generate_card(builder: dict) -> str:
    handle = html.escape(str(builder["handle"]))
    level = int(builder.get("level", 1))
    exp_pct = max(0, min(100, int(builder.get("exp_percent", 20))))
    titles = "  ·  ".join(html.escape(t) for t in builder.get("titles", ["Pioneer"]))
    floors = builder.get("floors", [])
    floors_text = ", ".join(f"F{int(f):03d}" for f in floors) if floors else "Global"
    la_count = len(builder.get("la_bonuses", []))
    quote = html.escape(str(builder.get("quote", "Link Start!")))
    stats = builder.get("stats", {})

    exp_w = int(round(200 * exp_pct / 100.0))
    bars = "".join([
        render_bar("LORE", stats.get("lore", 30), 275, 76),
        render_bar("BOSS", stats.get("boss", 20), 275, 98),
        render_bar("MAP/ENV", stats.get("map_env", 30), 275, 120),
        render_bar("AUDIO", stats.get("audio", 15), 275, 142),
        render_bar("CODE", stats.get("code", 25), 275, 164),
    ])

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="560" height="210" viewBox="0 0 560 210" role="img" aria-label="SAO 100 Floors Player Card for {handle}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#091322"/>
      <stop offset="60%" stop-color="#0E1D33"/>
      <stop offset="100%" stop-color="#132946"/>
    </linearGradient>
    <linearGradient id="barGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#7DD3FC"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#FDE68A"/>
    </linearGradient>
  </defs>

  <rect x="1" y="1" width="558" height="208" rx="10" fill="url(#bgGrad)" stroke="#38BDF8" stroke-opacity="0.55" stroke-width="1.5"/>
  <rect x="1" y="1" width="7" height="208" rx="3" fill="url(#barGrad)"/>

  <!-- Header -->
  <text x="24" y="28" fill="#5CE1FF" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" letter-spacing="1.6">SAO 100 FLOORS // MONUMENT OF BUILDERS</text>
  <line x1="24" y1="38" x2="536" y2="38" stroke="#38BDF8" stroke-opacity="0.28" stroke-width="1"/>

  <!-- Left Identity Column -->
  <text x="24" y="68" fill="#F8FAFC" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700">@{handle}</text>
  <rect x="24" y="78" width="66" height="20" rx="4" fill="#12304D" stroke="#38BDF8" stroke-width="0.9"/>
  <text x="57" y="92" text-anchor="middle" fill="#7DD3FC" font-family="Consolas, monospace" font-size="11" font-weight="700">Lv. {level:02d}</text>

  <rect x="98" y="78" width="126" height="20" rx="4" fill="#2A1F0B" stroke="#F59E0B" stroke-width="0.9"/>
  <text x="161" y="92" text-anchor="middle" fill="#FDE68A" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700">LA BONUS × {la_count}</text>

  <text x="24" y="118" fill="#BAE6FD" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600">{titles}</text>

  <text x="24" y="140" fill="#94A3B8" font-family="Segoe UI, Arial, sans-serif" font-size="10">FLOORS: <tspan fill="#E2E8F0" font-weight="600">{floors_text}</tspan></text>

  <!-- EXP Bar -->
  <text x="24" y="160" fill="#7DD3FC" font-family="Consolas, monospace" font-size="9.5">NEXT LV EXP</text>
  <rect x="24" y="166" width="200" height="6" rx="3" fill="#16253A"/>
  <rect x="24" y="166" width="{exp_w}" height="6" rx="3" fill="url(#goldGrad)"/>

  <!-- Quote -->
  <text x="24" y="193" fill="#94A3B8" font-family="Microsoft JhengHei UI, Segoe UI, sans-serif" font-size="10.5">“{quote}”</text>

  <!-- Divider -->
  <line x1="254" y1="52" x2="254" y2="188" stroke="#38BDF8" stroke-opacity="0.2" stroke-width="1"/>

  <!-- Right Skill Matrix -->
  <text x="275" y="57" fill="#5CE1FF" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" letter-spacing="1.2">BUILDER SKILL PROFICIENCY</text>{bars}

  <text x="536" y="193" text-anchor="end" fill="#475569" font-family="Consolas, monospace" font-size="9.5">CC BY-SA 4.0 · LINK START</text>
</svg>
"""


def main() -> int:
    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    builders = json.loads(BUILDERS_FILE.read_text(encoding="utf-8"))
    for builder in builders:
        svg = generate_card(builder)
        out = CARDS_DIR / f"{builder['handle']}.svg"
        out.write_text(svg, encoding="utf-8")
        print(f"Generated {out.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
