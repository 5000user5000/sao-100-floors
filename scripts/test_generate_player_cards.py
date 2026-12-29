#!/usr/bin/env python3
"""Offline unit tests for scripts/generate_player_cards.py (no files are written)."""

import json
import re
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate_player_cards as gpc  # noqa: E402


class PlayerCardTests(unittest.TestCase):
    def test_detect_tier(self):
        self.assertEqual(gpc.detect_tier({"handle": "WaterDolphinKiller"}), "founder")
        self.assertEqual(gpc.detect_tier({"handle": "mod", "maintainer_status": "active", "floors": []}), "council")
        self.assertEqual(gpc.detect_tier({"handle": "ret", "maintainer_status": "emeritus", "floors": []}), "council")
        self.assertEqual(gpc.detect_tier({"handle": "st", "steward_confirmed": True, "steward_domains": ["HCS"]}), "council")
        self.assertEqual(gpc.detect_tier({"handle": "st2", "steward_confirmed": False, "steward_domains": ["HCS"]}), "pioneer")
        self.assertEqual(gpc.detect_tier({"handle": "alice", "la_bonuses": [1], "floors": [1]}), "last_attack")
        self.assertEqual(gpc.detect_tier({"handle": "alice", "la_bonuses": [], "floors": [51]}), "keeper")
        self.assertEqual(gpc.detect_tier({"handle": "alice", "la_bonuses": [], "floors": [], "pioneer_floors": [21, 80]}), "keeper")
        self.assertEqual(gpc.detect_tier({"handle": "alice", "la_bonuses": [], "floors": []}), "pioneer")

    def test_council_card_titanium_ice_blue_gold_and_la_overlay(self):
        builder = {
            "handle": "Lun8211",
            "level": 22,
            "exp_percent": 70,
            "maintainer_status": "active",
            "titles": ["Beater", "Floor 015 Keeper", "Core Maintainer", "Release Steward"],
            "floors": [15],
            "la_bonuses": [15],
            "rfcs": ["RFC-0002"],
            "stats": {"lore": 82, "boss": 85, "map_env": 90, "audio": 76, "code": 95},
            "quote": "第 15 層開拓層主 — 共同築起鋼鐵之城。",
        }
        svg = gpc.generate_card(builder)
        self.assertIn("CARDINAL COUNCIL  //  CORE MAINTAINER", svg)
        self.assertIn("#E6D5A8", svg)  # ice-gold accent
        self.assertIn("#7DD3FC", svg)  # ice-blue accent
        self.assertIn("#CBD5E1", svg)  # brushed titanium border
        self.assertIn("#FDE68A", svg)  # LA gold star overlay
        self.assertIn("CORE MAINTAINER · LA×1", svg)
        self.assertIn("RFC×1", svg)
        root = ET.fromstring(svg)
        self.assertTrue(root.tag.endswith("svg"))

    def test_pioneer_only_floor_card_renders_clean_badge(self):
        builder = {
            "handle": "pioneerdev",
            "level": 10,
            "exp_percent": 60,
            "titles": ["Beater", "Floor Pioneer"],
            "floors": [],
            "pioneer_floors": [21, 80, 94],
            "la_bonuses": [],
            "stats": {"lore": 78, "boss": 70, "map_env": 80, "audio": 60, "code": 82},
        }
        svg = gpc.generate_card(builder)
        self.assertIn("F021+2 PIONEER", svg)
        self.assertIn("PIONEER: ", svg)
        self.assertIn("F021, F080, F094", svg)
        root = ET.fromstring(svg)
        self.assertTrue(root.tag.endswith("svg"))

    def test_council_mosaic_has_unique_gradient_ids(self):
        builders = [
            {"handle": "waterdolphinkiller", "level": 18, "titles": ["World Architect"], "floors": [1], "stats": {}},
            {"handle": "HentaiP", "display_name": "へんたい", "level": 14, "maintainer_status": "active", "titles": ["Core Maintainer"], "floors": [], "stats": {}},
            {"handle": "Lun8211", "level": 20, "maintainer_status": "active", "titles": ["Core Maintainer"], "floors": [15], "stats": {}},
            {"handle": "casual", "level": 3, "titles": ["Aincrad Pioneer"], "floors": [], "stats": {}},
        ]
        mosaic = gpc.generate_council_mosaic(builders)
        self.assertIsNotNone(mosaic)
        assert mosaic is not None
        self.assertIn("waterdolphinkiller", mosaic)
        self.assertIn("HentaiP", mosaic)
        self.assertIn("Lun8211", mosaic)
        self.assertNotIn("casual", mosaic)
        ids = re.findall(r'\bid="([^"]+)"', mosaic)
        self.assertEqual(len(ids), len(set(ids)), f"Duplicate SVG IDs found in mosaic: {ids}")
        root = ET.fromstring(mosaic)
        self.assertTrue(root.tag.endswith("svg"))

    def test_fit_handle_keeps_short_names_and_shrinks_long_names(self):
        self.assertEqual(gpc.fit_handle("@alice"), 21)
        long_name = "@" + "A" * 39
        size = gpc.fit_handle(long_name)
        self.assertLess(size, 21)
        self.assertLessEqual(gpc.est_text_w(long_name, size, weight=700), gpc.LEFT_COL_W + 0.6)

    def test_fit_titles_normal_wrapping(self):
        lines, size = gpc.fit_titles(["Beater", "Floor 051 Keeper", "Bard of Aincrad"])
        self.assertGreaterEqual(len(lines), 1)
        self.assertLessEqual(len(lines), 2)
        for line in lines:
            self.assertLessEqual(gpc.est_text_w(line, size), gpc.LEFT_COL_W)

    def test_fit_titles_single_overlong_title_has_no_orphan_ellipsis(self):
        overlong = "Supercalifragilisticexpialidocious Aincrad Sovereign Floor Architect Supreme"
        lines, size = gpc.fit_titles([overlong])
        self.assertEqual(size, 8.4)
        self.assertEqual(len(lines), 1, "Single overlong title must stay on 1 line with no orphan second line")
        self.assertTrue(lines[0].endswith("…"))
        self.assertLessEqual(gpc.est_text_w(lines[0], size), gpc.LEFT_COL_W)

    def test_fit_titles_multi_title_clamps_overlong_first_line_without_spurious_ellipsis_on_second(self):
        overlong_first = "Extremely Long Unbreakable First Title That Exceeds The Left Column Width By A Lot"
        lines, size = gpc.fit_titles([overlong_first, "Beater"])
        self.assertEqual(size, 8.4)
        self.assertEqual(len(lines), 2)
        self.assertTrue(lines[0].endswith("…"))
        self.assertEqual(lines[1], "Beater")
        for line in lines:
            self.assertLessEqual(gpc.est_text_w(line, size), gpc.LEFT_COL_W)

    def test_fit_titles_many_titles_truncates_second_line_cleanly(self):
        titles = [f"Legendary Aincrad Title Number {i}" for i in range(1, 7)]
        lines, size = gpc.fit_titles(titles)
        self.assertEqual(len(lines), 2)
        self.assertTrue(lines[1].endswith("…"))
        self.assertFalse(lines[1].endswith(" ·…"))
        for line in lines:
            self.assertLessEqual(gpc.est_text_w(line, size), gpc.LEFT_COL_W)

    def test_fit_titles_empty_list_falls_back_gracefully(self):
        lines, size = gpc.fit_titles([])
        self.assertEqual(lines, ["Pioneer"])
        self.assertEqual(size, 10.2)

    def test_generate_card_custom_display_name_renders_two_lines_with_handle_anchor(self):
        for custom_name in ("SmileBear", "星塵劍士 Alice"):
            builder = {
                "handle": "billcheng749",
                "display_name": custom_name,
                "level": 7,
                "exp_percent": 65,
                "titles": ["Beater", "Floor 051 Keeper"],
                "floors": [51],
                "la_bonuses": [],
                "stats": {"lore": 78, "boss": 82, "map_env": 88, "audio": 76, "code": 35},
                "quote": "第 51 層開拓層主 — 共同築起鋼鐵之城。",
            }
            svg = gpc.generate_card(builder)
            self.assertIn(f'aria-label="SAO 100 Floors KEEPER Player Card for {custom_name} (@billcheng749)"', svg)
            self.assertIn(f'y="63"', svg)
            self.assertIn(f'>{custom_name}</text>', svg)
            self.assertIn(gpc.CJK_FONT, svg)
            self.assertIn('y="77" fill="#8E939E" font-family="Consolas, monospace"', svg)
            self.assertIn('>@billcheng749</text>', svg)
            self.assertNotIn('y="72"', svg)
            root = ET.fromstring(svg)
            self.assertTrue(root.tag.endswith("svg"))

    def test_generate_card_default_or_same_case_display_name_stays_single_line(self):
        for dn in (None, "", "   ", "billcheng749", "BillCheng749"):
            builder = {
                "handle": "billcheng749",
                "level": 7,
                "exp_percent": 65,
                "titles": ["Beater", "Floor 051 Keeper"],
                "floors": [51],
                "la_bonuses": [],
                "stats": {"lore": 78, "boss": 82, "map_env": 88, "audio": 76, "code": 35},
            }
            if dn is not None:
                builder["display_name"] = dn
            svg = gpc.generate_card(builder)
            self.assertIn('aria-label="SAO 100 Floors KEEPER Player Card for billcheng749"', svg)
            self.assertIn('y="72"', svg)
            self.assertIn('>@billcheng749</text>', svg)
            self.assertNotIn('y="63"', svg)
            self.assertNotIn('y="77"', svg)
            root = ET.fromstring(svg)
            self.assertTrue(root.tag.endswith("svg"))

    def test_generate_card_produces_valid_svg_and_escapes_html(self):
        builder = {
            "handle": 'evil<script>"&',
            "display_name": '<b>Smile</b> & "Bear"',
            "level": 9,
            "exp_percent": 150,
            "titles": ["<b>Bold</b>", "A & B"],
            "floors": [51],
            "la_bonuses": [],
            "stats": {"lore": 120, "boss": -5, "map_env": 50, "audio": 40, "code": 35},
            "quote": 'Say "hi" & <run>',
        }
        svg = gpc.generate_card(builder)
        self.assertNotIn("<script>", svg)
        self.assertNotIn("<b>", svg)
        self.assertIn("&lt;script&gt;", svg)
        self.assertIn("&lt;b&gt;Smile&lt;/b&gt;", svg)
        self.assertIn("&amp;", svg)
        root = ET.fromstring(svg)
        self.assertTrue(root.tag.endswith("svg"))

    def test_all_checked_in_builders_render_valid_svg(self):
        builders = json.loads(gpc.BUILDERS_FILE.read_text(encoding="utf-8"))
        self.assertGreater(len(builders), 0)
        for builder in builders:
            svg = gpc.generate_card(builder)
            root = ET.fromstring(svg)
            self.assertEqual(root.attrib.get("width"), "560")
            self.assertEqual(root.attrib.get("height"), "220")


if __name__ == "__main__":
    unittest.main()
