"""Tests for scripts/validate_item_stats.py (warnings-only item frontmatter check).

Run from the repository root:  python scripts/test_validate_item_stats.py -v
"""
from __future__ import annotations

import io
import json
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import validate_item_stats as V  # noqa: E402

SCHEMA = json.loads(V.SCHEMA_PATH.read_text(encoding="utf-8"))
VALIDATOR = V.item_validator(SCHEMA)

SWORD = {"item_id": "item-test-sword", "category": "weapon", "rarity": "Rare",
         "weight_kg": 1.4, "durability_max": 620, "enhance_slots": 7, "strata_act": 3}


def codes(fm: dict) -> list[str]:
    return [c for c, _ in V.check_item(fm, VALIDATOR)]


class CheckItem(unittest.TestCase):
    def test_clean_weapon(self):
        self.assertEqual(codes(SWORD), [])

    def test_durability_zero_or_one_on_material_is_one_warning(self):
        for dur in (0, 1):
            fm = {"item_id": "m", "category": "material", "weight_kg": 0.5, "durability_max": dur, "enhance_slots": 0}
            self.assertEqual(codes(fm), ["S002"], dur)

    def test_material_without_durability_is_clean(self):
        self.assertEqual(codes({"item_id": "m", "category": "material", "weight_kg": 0.5}), [])

    def test_indestructible_material_is_clean(self):
        self.assertEqual(codes({"item_id": "k", "category": "consumable", "weight_kg": 0.1, "indestructible": True}), [])

    def test_equipment_without_durability(self):
        fm = {k: v for k, v in SWORD.items() if k != "durability_max"}
        self.assertEqual(codes(fm), ["S003"])

    def test_indestructible_with_durability_is_a_schema_warning(self):
        self.assertEqual(codes({**SWORD, "indestructible": True}), ["S001"])

    def test_old_field_names(self):
        fm = {"item_id": "spear", "rarity": "LastAttackBonus", "weapon_type": "two_hand_spear",
              "weight": 3.2, "durability": 850, "enhance_slots": 8}
        self.assertEqual(sorted(codes(fm)), ["S004", "S004", "S004"])

    def test_enhance_slots_on_consumable(self):
        fm = {"item_id": "c", "category": "consumable", "weight_kg": 0.2, "enhance_slots": 3}
        self.assertEqual(codes(fm), ["S005"])

    def test_bad_rarity_is_a_schema_warning(self):
        self.assertEqual(codes({**SWORD, "rarity": "Legendary"}), ["S001"])


class Files(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        items = self.root / "floors" / "floor-099" / "items"
        items.mkdir(parents=True)
        (items / "README.md").write_text("# not an item\n", encoding="utf-8")
        (items / "sword.md").write_text("---\n" + "\n".join(f"{k}: {json.dumps(v)}" for k, v in SWORD.items())
                                        + "\n---\n\n# Sword\n", encoding="utf-8")
        (items / "ore.md").write_text("---\r\nitem_id: ore\r\ncategory: material\r\nweight_kg: 2\r\n"
                                      "durability_max: 0\r\n---\r\n", encoding="utf-8")
        (items / "catalog.md").write_text("---\nfloor: 99\nai_assisted: true\n---\n\n| a | b |\n", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def test_run_classifies_files_and_skips_readme(self):
        files = V.run(self.root, SCHEMA)
        self.assertEqual(sorted(files), ["floors/floor-099/items/catalog.md",
                                         "floors/floor-099/items/ore.md",
                                         "floors/floor-099/items/sword.md"])
        self.assertEqual(files["floors/floor-099/items/catalog.md"]["status"], "catalog")
        self.assertEqual([c for c, _ in files["floors/floor-099/items/ore.md"]["warnings"]], ["S002"])
        self.assertEqual(files["floors/floor-099/items/sword.md"]["warnings"], [])

    def test_warnings_do_not_fail_by_default_but_do_with_strict(self):
        with redirect_stdout(io.StringIO()) as out:
            self.assertEqual(V.main(["--root", str(self.root)]), 0)
        self.assertIn("1 warning(s) in 1 file(s)", out.getvalue())
        with redirect_stdout(io.StringIO()):
            self.assertEqual(V.main(["--root", str(self.root), "--strict"]), 1)

    def test_json_output(self):
        with redirect_stdout(io.StringIO()) as out:
            V.main(["--root", str(self.root), "--json"])
        report = json.loads(out.getvalue())
        self.assertEqual(report["floors/floor-099/items/ore.md"]["warnings"][0]["code"], "S002")


if __name__ == "__main__":
    unittest.main()
