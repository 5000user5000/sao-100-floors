#!/usr/bin/env python3
"""Tests for the Cardinal floor converter (stdlib unittest + PyYAML).

The tests that run the Seed audit or load the SDK World need The Seed SDK: set SEED_SDK to a checkout that holds
sdk/python (the converter's tests also look for a pinned copy under systems/cardinal/). Without it they are skipped,
and everything else still runs.
"""

import contextlib
import hashlib
import io
import json
import os
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import convert_floors as cf  # noqa: E402

REPO = HERE.parents[1]
SEED_SDK = os.environ.get("SEED_SDK")
if not SEED_SDK:                       # the pinned copy below systems/cardinal/, when it is there
    _found = cf.find_seed_sdk(None, {}, Path(__file__).resolve().parent)
    SEED_SDK = str(_found) if _found else None
NEEDS_SDK = unittest.skipUnless(SEED_SDK and cf.sdk_has_pack(Path(SEED_SDK)),
                                "SEED_SDK is not set to The Seed checkout (holding sdk/python): Seed audit not run")

README_META = {
    "floor": 1, "name_zh": "第 1 層：測試層", "name_en": "Floor 1: Test Floor", "status": "draft",
    "floor_keeper": "@keeper", "canon_anchor": False, "diameter_km": 4.5, "recommended_level": "2-6",
    "biome": "測試草原", "ai_assisted": False, "ai_role": "無",
}
README_BODY = """
# 第 1 層：測試層

> 風從石橋下吹上來，帶著麵包香。

## 1. 空間結構與地圖拓撲（Map & Spatial Layout）

- **石橋鎮（Stone Bridge）**
  - 河上的小鎮。
- **北方草原**：開闊的草地。

## 2. 其他

- **不是地點**：這一段不是地圖。
"""
ENV = {
    "floor": 1, "zone_id": "floor-001-test", "zone_name": "測試區", "human_curator": "@keeper", "ai_assisted": False,
    "physics": {"gravity_m_s2": 9.80665, "atmospheric_pressure_kpa": 100.5, "air_density_kg_m3": 1.2},
    "climate": {
        "base_temp_c": {"day": 20.0, "night": 10.0},
        "humidity_percent": 60,
        "wind": {"dominant_direction": "NW", "speed_m_s_range": [2.0, 5.0], "gust_character": "涼爽的陣風"},
        "weather_cycle": [{"state": "clear", "probability": 0.5}, {"state": "rain", "probability": 0.25},
                          {"state": "mist", "probability": 0.25}],
    },
    "lighting": {"sky_dome_ceiling_height_m": 400, "sunlight_kelvin_noon": 5600, "sunset_kelvin": 2900,
                 "night_ambient_source": "星幕", "steel_castle_visibility": "看得見上層"},
    "sensory_details": {
        "olfactory_scents": [{"source": "麵包坊", "intensity": 0.6, "note": "黑麥麵包香"},
                             {"source": "河岸", "intensity": 0.3, "note": "濕泥味"}],
        "tactile_surfaces": [{"material": "石板", "friction": 0.7, "temperature_feel": "微溫",
                              "footstep_feedback": "清脆"}],
        "soundscape_layers": {"ambient_bed": "市集人聲", "midground_events": ["打鐵聲", "鐘聲"],
                              "spatial_acoustics": "廣場開闊"},
    },
}
MANIFEST = {"schema": "the-seed/world-pack/v1", "world_id": "test-world", "display_name": "Test World",
            "engine_repo": "https://example.invalid/engine", "ruleset": {"magic_system": "none", "currency_name": "Col"},
            "topology": {"type": "vertical_tower", "total_zones": 100}}


def write_floor(floors: Path, name="floor-001", meta=None, body=README_BODY, env=None, extra=None):
    d = floors / name
    d.mkdir(parents=True)
    (d / "README.md").write_text("---\n" + yaml.safe_dump(meta or README_META, allow_unicode=True, sort_keys=False)
                                 + "---\n" + body, encoding="utf-8")
    (d / "environment.yaml").write_text(yaml.safe_dump(env or ENV, allow_unicode=True, sort_keys=False),
                                        encoding="utf-8")
    (d / "boss.md").write_text("# Boss\n", encoding="utf-8")
    (d / "audio.md").write_text("# Audio\n", encoding="utf-8")
    (d / "images").mkdir()
    for rel, text in (extra or {}).items():
        p = d / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
    return d


def make_repo(root: Path, manifest=None) -> Path:
    floors = root / "floors"
    floors.mkdir(parents=True)
    (root / "world-pack.yaml").write_text(yaml.safe_dump(manifest or MANIFEST, allow_unicode=True), encoding="utf-8")
    return floors


def run(*argv):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = cf.main(list(argv))
        except SystemExit as e:          # argparse usage errors
            code = e.code
    return code, out.getvalue() + err.getvalue()


def tree(root: Path) -> dict:
    return {str(p.relative_to(root)): p.read_bytes() for p in sorted(root.rglob("*")) if p.is_file()}


def digest(root: Path) -> str:
    h = hashlib.sha256()
    for rel, data in tree(root).items():
        h.update(rel.encode() + b"\0" + data + b"\0")
    return h.hexdigest()


def env_of(out: Path, floor="floor-001") -> dict:
    return yaml.safe_load((out / "zones" / floor / "environment.yaml").read_text(encoding="utf-8"))


def readme_of(out: Path, floor="floor-001") -> tuple[dict, str]:
    front, body = cf.split_frontmatter((out / "zones" / floor / "README.md").read_text(encoding="utf-8"))
    return yaml.safe_load(front), body


def clone(value):
    return yaml.safe_load(yaml.safe_dump(value))


def card_of(path: Path) -> dict:
    blocks = cf.split_yaml_blocks(path.read_text(encoding="utf-8"))
    assert len(blocks) == 1, blocks
    return yaml.safe_load(blocks[0])


def quest_of(path: Path) -> tuple[dict, str]:
    front, body = cf.split_frontmatter(path.read_text(encoding="utf-8"))
    return yaml.safe_load(front), body


def extras_of(out: Path, floor="floor-001") -> dict:
    return yaml.safe_load((out / "zones" / floor / "cardinal-extras.yaml").read_text(encoding="utf-8"))


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        self.floors = make_repo(self.root / "repo")
        self.out = self.root / "out"

    def tearDown(self):
        self._tmp.cleanup()


class TestReferenceFloor(unittest.TestCase):
    def test_floor_001_has_the_reference_shape(self):
        floor = cf.read_floor(REPO / "floors" / "floor-001")
        self.assertEqual(floor.differences, [])


class TestAreas(Base):
    """One floor, several zones: floors/<floor>/areas/<area>/."""

    def setUp(self):
        super().setUp()
        write_floor(self.floors)
        self.area = self.add("green-hills", extra={"npcs/npc-guide.md": NPC_SRC, "quests/quest-test.md": QUEST_SRC})

    def add(self, name, **more):
        return write_floor(self.floors / "floor-001" / "areas", name=name,
                           env={**ENV, "zone_id": f"floor-001-{name}"}, **more)

    def convert(self):
        return run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")

    def test_an_area_becomes_its_own_zone_and_is_not_copied_into_the_floor(self):
        code, text = self.convert()
        self.assertEqual(code, 0, text)
        zone = self.out / "zones" / "floor-001-green-hills"
        self.assertEqual(env_of(self.out, "floor-001-green-hills")["zone_id"], "floor-001-green-hills")
        self.assertEqual(quest_of(zone / "quests/quest-test.md")[0]["zone_id"], "floor-001-green-hills")
        self.assertFalse((self.out / "zones" / "floor-001" / "areas").exists())

    def test_every_generated_file_names_the_file_it_came_from(self):
        self.convert()
        zone = self.out / "zones" / "floor-001-green-hills"
        for rel in ("README.md", "environment.yaml", "npcs/npc-guide.md"):
            self.assertIn(f"從 floors/floor-001/areas/green-hills/{rel} 產生", (zone / rel).read_text(encoding="utf-8"))
        for rel, source in extras_of(self.out, "floor-001-green-hills")["source_paths"].items():
            self.assertTrue((self.root / "repo" / source).is_file(), (rel, source))

    def test_a_bad_area_refuses_everything(self):
        (self.area / "environment.yaml").unlink()
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("floor-001-green-hills", text)
        self.assertFalse(self.out.exists())

    def test_the_zone_id_is_the_floor_and_the_name_of_the_area(self):
        write_floor(self.floors / "floor-001" / "areas", name="lake", env={**ENV, "zone_id": "floor-001-green-hills"})
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("zone_id must be 'floor-001-lake'", text)

    def test_an_area_name_is_checked_and_a_link_is_not_followed(self):
        areas = self.floors / "floor-001" / "areas"
        for name in ("Bad Name", "01-gate"):
            (areas / name).mkdir()
            code, text = self.convert()
            self.assertEqual(code, 1)
            self.assertIn(f"areas/'{name}': an area's name begins with a lower-case letter", text)
            (areas / name).rmdir()
        for name, target in (("linked", self.area), ("broken", areas / "nowhere")):
            (areas / name).symlink_to(target)
            code, text = self.convert()
            self.assertEqual(code, 1)
            self.assertIn(f"areas/'{name}': a link (this converter reads no links)", text)
            (areas / name).unlink()
        (areas / "notes").write_text("筆記\n", encoding="utf-8")
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("areas/'notes': must be a directory", text)

    def test_the_longest_name_an_area_may_have(self):
        longest = self.add("a" * 54)
        self.assertEqual(self.convert()[0], 0)
        longest.rename(longest.with_name("a" * 55))
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("has at most 54; this one has 55", text)
        self.assertNotIn("environment.yaml", text)

    def test_one_area_that_cannot_be_inspected_is_named(self):
        real = Path.lstat

        def lstat(path):
            if path == self.area:
                raise PermissionError(13, "Permission denied")
            return real(path)

        with mock.patch.object(cf, "_first_symlink_ancestor", lambda path: None), mock.patch.object(Path, "lstat", lstat):
            code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("areas/'green-hills': cannot be inspected (Permission denied)", text)

    def test_one_fault_is_said_once(self):
        files = [self.area / "environment.yaml", self.add("lake") / "environment.yaml"]
        right = [f.read_bytes() for f in files]
        for f in files:
            f.write_text("zone_id: [\n", encoding="utf-8")
        text = self.convert()[1]
        self.assertEqual(text.count("environment.yaml:"), 2, text)              # each: does not parse
        for f in files:
            f.unlink()
        self.assertEqual([d for f in self.read() for d in f.differences], ["[Seed required] environment.yaml: missing"] * 2)
        for f, data in zip(files, right):
            f.write_bytes(data)
        (self.area / "areas").write_text("筆記\n", encoding="utf-8")
        self.assertEqual([d for f in self.read() for d in f.differences], ["[source contract] areas: must be a directory"])

    def read(self):
        floors = cf.read_floors(self.floors / "floor-001", self.floors)
        cf.refuse_shared_ids(floors)
        return floors

    def test_a_zone_says_where_it_comes_from_whatever_the_directory_is_called(self):
        self.assertEqual([cf.source_of(f) for f in self.read()], ["floors/floor-001", "floors/floor-001/areas/green-hills"])
        self.assertEqual(cf.source_of(cf.read_floor(write_floor(self.floors, name="odd-name"))), "floors/odd-name")

    def test_numbers_that_sort_wrongly_are_pointed_out(self):
        self.add("w2-river")
        self.assertNotIn("in this order", self.convert()[1])
        self.add("w10-rim")
        self.out = self.root / "again"
        code, text = self.convert()
        self.assertEqual(code, 0, text)
        self.assertIn("  notes (1; only said here):\n    - areas: listed by their directories in this order: "
                      "green-hills, w10-rim, w2-river;", text)
        self.assertNotIn("preserved extras", text.split("notes (1", 1)[0])      # there is no such file for this floor
        self.assertFalse((self.out / "zones/floor-001/cardinal-extras.yaml").exists())

    def test_only_an_order_that_longer_numbers_would_change_is_pointed_out(self):
        for names, said in ((("a-gate", "a1-gate"), False), (("a-gate", "a01-gate", "a10-gate"), False), (("a1", "a1-gate", "ab"), False),
                            (("w02", "w10"), False), (("w2", "w10"), True), (("a-gate", "a2-gate", "a10-gate"), True),
                            (("w1-b2", "w1-b10"), True)):
            for order in (names, names[::-1]):
                floors = [cf.Floor(name="floor-001", path=Path("floor-001"))]
                floors += [cf.Floor(name=f"floor-001-{name}", path=Path(name), parent="floor-001") for name in order]
                cf._note_area_order(floors)
                self.assertEqual(bool(floors[0].notes), said, order)

    def test_two_zones_that_state_no_id_are_one_to_a_save(self):
        bare = {key: value for key, value in ENV.items() if key != "zone_id"}
        for name in ("floor-002", "floor-003"):
            write_floor(self.floors, name=name, env={**bare, "floor": int(name[-1])}, meta={**README_META, "floor": int(name[-1])})
        only = ["--floors", str(self.floors), "--out", str(self.out), "--no-audit", "--only"]
        code, text = run(*only, "floor-002", "floor-003")
        self.assertEqual(code, 1)
        self.assertIn("✗ floor-003", text)
        self.assertIn("zone_id is missing, as it is in floors/floor-002", text)
        self.assertEqual(run(*only, "floor-002", "floor-001")[0], 0)          # one that states none can be told from the others

    def test_two_places_of_one_name_are_pointed_out(self):
        readme = self.area / "README.md"
        self.assertNotIn("is written", self.convert()[1])
        readme.write_text(readme.read_text(encoding="utf-8").replace("- **北方草原**", "- **石橋鎮**：另一段。\n- **北方草原**"), encoding="utf-8")
        self.out = self.root / "again"
        code, text = self.convert()
        self.assertEqual(code, 0, text)
        self.assertRegex(text, r"the place '石橋鎮' is written 2 times \(lines \d+, \d+ below the frontmatter\)")

    @NEEDS_SDK
    def test_places_are_read_as_the_seed_reads_them(self):
        later_seed = 42                    # it reads places with a Markdown parser, which is not compared here; anything else fails
        code = ("import sys, json; sys.path[:0] = json.loads(sys.argv[1])\n"
                f"import importlib.util; importlib.util.find_spec('theseed.pack.places') and sys.exit({later_seed})\n"
                "from theseed.world.state import extract_places\n"
                "print(json.dumps([list(extract_places(body)) for body in json.load(sys.stdin)]))")
        paths = [str(p) for p in Path(SEED_SDK).glob("sdk/python/*/src")]
        odd = ("## 空間\n\n- **石橋鎮（Stone Bridge）**\n-  **石橋鎮**：第二筆\n*\t**渡口／碼頭**\n  - **主城：鐘樓**\n- **塔**：一個字\n"
               "- 沒有粗體\n## 其他\n- **不是地點**\n## map\n- **小寫的標題**\n")
        bodies = [odd] + [cf.split_frontmatter(p.read_text(encoding="utf-8-sig"))[1] for p in sorted((REPO / "floors").glob("floor-*/README.md"))]
        done = subprocess.run([sys.executable, "-c", code, json.dumps(paths)], input=json.dumps(bodies), capture_output=True, text=True, check=False)
        if done.returncode == later_seed:
            self.skipTest("this Seed SDK reads places elsewhere")
        self.assertEqual(done.returncode, 0, done.stderr)
        for body, names in zip(bodies, json.loads(done.stdout)):
            self.assertEqual(list(dict.fromkeys(name for name, _ in cf.seed_places(body))), names)
        self.assertEqual([name for name, _ in cf.seed_places(odd)], ["石橋鎮", "石橋鎮", "渡口", "鐘樓", "小寫的標題"])

    def test_a_zone_id_is_one_zones_alone(self):
        env = {**ENV, "zone_id": "floor-001-green-hills"}
        (self.floors / "floor-001" / "environment.yaml").write_text(yaml.safe_dump(env, allow_unicode=True), encoding="utf-8")
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("zone_id 'floor-001-green-hills' is already that of floors/floor-001", text)

    def test_an_area_within_an_area_is_refused_and_not_passed_over(self):
        (self.area / "areas").mkdir()
        (self.area / "areas" / "notes.md").write_text("筆記\n", encoding="utf-8")
        code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("an area has no areas of its own", text)

    def test_nothing_is_looked_for_behind_a_link(self):
        outside = write_floor(self.root / "outside", name="floor-002")
        (outside / "areas" / "Secret Name").mkdir(parents=True)
        (self.floors / "floor-002").symlink_to(outside)
        code, text = run("--floors", str(self.floors), "--only", "floor-002", "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertNotIn("Secret", text)

    @unittest.skipIf(not hasattr(os, "geteuid") or os.geteuid() == 0, "root reads every directory")
    def test_a_directory_that_cannot_be_listed_is_a_message(self):
        areas = self.floors / "floor-001" / "areas"
        areas.chmod(0o300)
        try:
            code, text = self.convert()
        finally:
            areas.chmod(0o755)
        self.assertEqual(code, 1)
        self.assertIn("areas/: cannot be listed", text)

    def test_a_directory_that_cannot_even_be_looked_at_is_a_message(self):
        """Python 3.11 lets a PermissionError of `is_dir` through."""
        real = Path.is_dir

        def is_dir(path, **more):
            if path.name == "areas":
                raise PermissionError(13, "Permission denied")
            return real(path, **more)

        with mock.patch.object(Path, "is_dir", is_dir):
            code, text = self.convert()
        self.assertEqual(code, 1)
        self.assertIn("areas/: cannot be listed (Permission denied)", text)

    def test_a_wrong_zone_id_is_said_and_stops_nothing_else(self):
        for wrong in ("²", "9" * 5000):
            (self.area / "environment.yaml").write_text(yaml.safe_dump({**ENV, "zone_id": wrong}, allow_unicode=True), encoding="utf-8")
            code, text = self.convert()
            self.assertEqual(code, 1)
            self.assertIn("zone_id must be 'floor-001-green-hills'", text)

    @NEEDS_SDK
    def test_a_floor_with_an_area_passes_the_strict_audit(self):
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        self.assertIn("## ✓ zones/floor-001-green-hills", text)


class TestMapping(Base):
    def setUp(self):
        super().setUp()
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        self.env = env_of(self.out)

    def test_files_written(self):
        self.assertEqual(sorted(tree(self.out)), [cf.MARKER, "world-pack.yaml", "zones/floor-001/README.md",
                                                  "zones/floor-001/audio.md", "zones/floor-001/boss.md",
                                                  "zones/floor-001/environment.yaml"])

    def test_world_pack_keeps_seed_keys_and_drops_engine_repo(self):
        pack = yaml.safe_load((self.out / "world-pack.yaml").read_text(encoding="utf-8"))
        expected = dict(MANIFEST)
        del expected["engine_repo"]
        self.assertEqual(pack, expected)

    def test_readme_frontmatter(self):
        meta, _ = readme_of(self.out)
        self.assertEqual(meta, {"zone_id": "floor-001-test", "name": "第 1 層：測試層", "en_name": "Floor 1: Test Floor",
                                "recommended_level": [2, 6], "status": "draft", "maintainers": ["@keeper"]})

    def test_readme_body_unchanged_after_a_note(self):
        _, body = readme_of(self.out)
        self.assertTrue(body.startswith("\n<!-- "))
        self.assertTrue(body.endswith(README_BODY))

    def test_passthrough_files_copied_unchanged(self):
        self.assertEqual((self.out / "zones/floor-001/boss.md").read_text(encoding="utf-8"), "# Boss\n")
        self.assertEqual((self.out / "zones/floor-001/audio.md").read_text(encoding="utf-8"), "# Audio\n")

    def test_identity_and_scale(self):
        e = self.env
        self.assertEqual((e["schema"], e["zone_id"], e["zone_name"]),
                         ("the-seed/sensory-bus/v1", "floor-001-test", "測試區"))
        self.assertEqual(e["diameter_km"], 4.5)
        self.assertEqual(e["gravity_g"], 1.0)

    def test_atmosphere(self):
        a = self.env["atmosphere"]
        self.assertEqual(a["temperature_c"], 20.0)
        self.assertEqual(a["humidity_pct"], 60)
        self.assertEqual(a["barometric_hpa"], 1005.0)
        self.assertEqual(a["wind_speed_ms"], 3.5)
        self.assertEqual(a["wind_direction"], "NW")

    def test_weather_probabilities_become_repeats(self):
        self.assertEqual(self.env["atmosphere"]["weather_cycle"], ["clear", "clear", "rain", "mist"])

    def test_hearing(self):
        self.assertEqual(self.env["hearing"], {"acoustic_profile": "廣場開闊", "layers": ["市集人聲", "打鐵聲", "鐘聲"]})

    def test_touch(self):
        self.assertEqual(self.env["touch"], {"ground_materials": ["石板（摩擦係數 0.7）：微溫；清脆"], "air_feel": "涼爽的陣風"})

    def test_smell(self):
        self.assertEqual(self.env["smell"], {"primary_notes": ["麵包坊：黑麥麵包香", "河岸：濕泥味"]})

    def test_cycles_are_the_seed_default_day_with_the_floor_temperatures(self):
        phases = self.env["cycles"][0]["phases"]
        self.assertEqual([(p["id"], p["name"], p["duration_min"]) for p in phases],
                         [("morning", "上午", 360), ("afternoon", "下午", 300), ("evening", "傍晚", 180),
                          ("night", "夜晚", 600)])
        self.assertEqual([p["temp_c_range"] for p in phases], [[10.0, 20.0], [20.0, 20.0], [20.0, 10.0], [10.0, 10.0]])

    def test_no_sao_only_keys_and_no_yaml_aliases(self):
        self.assertEqual(sorted(self.env), sorted(["schema", "zone_id", "zone_name", "diameter_km", "gravity_g",
                                                   "atmosphere", "hearing", "touch", "smell", "cycles"]))
        for p in self.out.rglob("*.yaml"):
            text = p.read_text(encoding="utf-8")
            self.assertNotIn("&id", text)
            self.assertNotIn("*id", text)


class TestRefusal(Base):
    def test_differences_are_listed(self):
        env = yaml.safe_load(yaml.safe_dump(ENV))
        env["tide_system"] = {"phases": []}
        del env["sensory_details"]["soundscape_layers"]["ambient_bed"]
        env["climate"]["humidity_percent"] = "humid"
        meta = dict(README_META, recommended_level="ten", human_curator="@x")
        floor = cf.read_floor(write_floor(self.floors, meta=meta, env=env, body="# 沒有開場\n",
                                          extra={"npcs/a.md": "x", "map.yaml": "x: 1"}))
        # Only real missing/unusable Seed content is an error; extras are preserved and listed separately.
        self.assertEqual(floor.differences, [
            '[source contract] README.md frontmatter: recommended_level: must be a level range like "1-10"',
            "[source contract] README.md: no opening line (a line starting with `>`; "
            "the floor-001 reference contract expects one)",
            "[source contract] README.md: no places (a `## ` heading with 空間／地圖／Map／Layout and "
            "`- **地點**` bullets under it)",
            "[source contract] environment.yaml: climate.humidity_percent: must be a number",
            "[source contract] npcs/a.md: no frontmatter (--- lines); expected character_id/name_zh and a persona yaml block; "
            "a document about the residents needs a frontmatter that is not empty, with its heading as `title` and not `name` "
            "(CONVERSION.md, section 1)",
        ])
        self.assertIn("map.yaml: copied unchanged", floor.extras)
        self.assertIn("README.md: extra fields preserved in cardinal-extras.yaml: human_curator", floor.extras)
        self.assertIn("environment.yaml: extra fields preserved in cardinal-extras.yaml: tide_system.phases",
                      floor.extras)

    def test_weather_must_be_hundredths_adding_up_to_one(self):
        env = yaml.safe_load(yaml.safe_dump(ENV))
        env["climate"]["weather_cycle"] = [{"state": "clear", "probability": 0.333}, {"state": "rain", "probability": 0.5}]
        floor = cf.read_floor(write_floor(self.floors, env=env))
        self.assertEqual(floor.differences,
                         ["[converter limit] environment.yaml: climate.weather_cycle[].probability: "
                          "must be hundredths above 0 that add up to 1"])

    def test_duplicate_yaml_key_is_refused(self):
        d = write_floor(self.floors)
        with open(d / "environment.yaml", "a", encoding="utf-8") as f:
            f.write("zone_name: 另一個名字\n")
        diffs = cf.read_floor(d).differences
        self.assertEqual(len(diffs), 1)
        self.assertIn("[source contract] environment.yaml:", diffs[0])
        self.assertIn("does not parse (ConstructorError at line ", diffs[0])

    def test_environment_that_is_not_a_mapping(self):
        d = write_floor(self.floors)
        (d / "environment.yaml").write_text("- a\n- b\n", encoding="utf-8")
        self.assertEqual(cf.read_floor(d).differences,
                         ["[source contract] environment.yaml: the file: must be a mapping"])

    def test_floor_numbers_must_agree(self):
        floor = cf.read_floor(write_floor(self.floors, name="floor-002"))
        self.assertEqual(floor.differences,
                         ["[source contract] floor: README.md and environment.yaml must both say floor: 2"])

    def test_missing_files_and_links(self):
        d = write_floor(self.floors)
        (d / "environment.yaml").unlink()
        (d / "boss.md").unlink()
        (d / "boss.md").symlink_to(d / "audio.md")
        self.assertEqual(cf.read_floor(d).differences,
                         ["[converter limit] boss.md: a link (this converter reads no links)", "[Seed required] environment.yaml: missing"])

    def test_refused_floor_alone_writes_nothing(self):
        write_floor(self.floors, extra={"quests/q.md": "x"})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("✗ floor-001: not converted", text)
        self.assertIn("quests/q.md: no frontmatter", text)
        self.assertFalse(self.out.exists())

    def test_any_refused_floor_leaves_no_partial_output(self):
        write_floor(self.floors)
        env = dict(ENV, floor=3)
        write_floor(self.floors, name="floor-003", meta=dict(README_META, floor=3), env=env, extra={"npcs/a.md": "x"})
        code, text = run("--floors", str(self.floors), "--only", "floor-001", "floor-003", "--out", str(self.out),
                         "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_unknown_manifest_key_writes_nothing(self):
        floors = make_repo(self.root / "repo2", manifest=dict(MANIFEST, galaxy="x"))
        write_floor(floors)
        code, text = run("--floors", str(floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("galaxy", text)
        self.assertFalse(self.out.exists())


class TestOutputSafety(Base):
    def setUp(self):
        super().setUp()
        write_floor(self.floors)
        self.args = ["--floors", str(self.floors), "--out", str(self.out), "--no-audit"]

    def test_non_empty_out_needs_force(self):
        self.out.mkdir()
        (self.out / "keep.txt").write_text("mine", encoding="utf-8")
        code, text = run(*self.args)
        self.assertEqual(code, 2)
        self.assertIn("not empty", text)
        self.assertEqual(tree(self.out), {"keep.txt": b"mine"})

    def test_force_without_marker_touches_nothing(self):
        self.out.mkdir()
        (self.out / "keep.txt").write_text("mine", encoding="utf-8")
        code, text = run(*self.args, "--force")
        self.assertEqual(code, 2)
        self.assertIn(cf.MARKER, text)
        self.assertEqual(tree(self.out), {"keep.txt": b"mine"})

    def test_force_with_marker_replaces_the_earlier_output(self):
        self.assertEqual(run(*self.args)[0], 0)
        (self.out / "stale.txt").write_text("old", encoding="utf-8")
        code, _ = run(*self.args, "--force")
        self.assertEqual(code, 0)
        self.assertNotIn("stale.txt", tree(self.out))
        self.assertIn("zones/floor-001/environment.yaml", tree(self.out))

    def test_out_with_missing_parents_is_created(self):
        out = self.root / "new" / "pack"
        self.assertEqual(run("--floors", str(self.floors), "--out", str(out), "--no-audit")[0], 0)
        self.assertTrue((out / cf.MARKER).is_file())

    def test_empty_existing_out_is_fine(self):
        self.out.mkdir()
        self.assertEqual(run(*self.args)[0], 0)

    def test_symlink_inside_out_is_refused(self):
        self.assertEqual(run(*self.args)[0], 0)
        outside = self.root / "outside"
        outside.mkdir()
        (outside / "precious.txt").write_text("keep", encoding="utf-8")
        (self.out / "zones" / "link").symlink_to(outside)
        code, text = run(*self.args, "--force")
        self.assertEqual(code, 2)
        self.assertIn("symbolic link", text)
        self.assertEqual((outside / "precious.txt").read_text(encoding="utf-8"), "keep")
        self.assertTrue((self.out / "zones" / "link").is_symlink())

    def test_out_that_is_a_symlink_is_refused(self):
        target = self.root / "target"
        target.mkdir()
        link = self.root / "outlink"
        link.symlink_to(target)
        code, text = run("--floors", str(self.floors), "--out", str(link), "--no-audit")
        self.assertEqual(code, 2)
        self.assertEqual(list(target.iterdir()), [])

    def test_out_inside_floors_is_refused(self):
        before = digest(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.floors / "floor-001" / "seed"), "--no-audit")
        self.assertEqual(code, 2)
        self.assertIn("overlaps the floors directory", text)
        self.assertEqual(digest(self.floors), before)

    def test_floors_are_never_modified(self):
        before = digest(self.floors)
        self.assertEqual(run(*self.args)[0], 0)
        self.assertEqual(digest(self.floors), before)


class TestDeterminism(Base):
    def test_same_input_same_bytes(self):
        write_floor(self.floors)
        a, b = self.root / "a", self.root / "b"
        self.assertEqual(run("--floors", str(self.floors), "--out", str(a), "--no-audit")[0], 0)
        self.assertEqual(run("--floors", str(self.floors), "--out", str(b), "--no-audit")[0], 0)
        self.assertEqual(tree(a), tree(b))

    def test_floor_001_same_bytes(self):
        a, b = self.root / "a", self.root / "b"
        self.assertEqual(run("--out", str(a), "--no-audit")[0], 0)
        self.assertEqual(run("--out", str(b), "--no-audit")[0], 0)
        self.assertEqual(tree(a), tree(b))


class TestUsage(Base):
    def test_bad_floor_name(self):
        self.assertEqual(run("--only", "../x", "--out", str(self.out), "--no-audit")[0], 2)

    def test_missing_out(self):
        self.assertEqual(run("--no-audit")[0], 2)

    def test_no_sdk_is_a_usage_error(self):
        code, text = run("--out", str(self.out), "--seed-sdk", str(self.root / "nowhere"))
        self.assertEqual(code, 2)
        self.assertIn("SEED_SDK", text)
        self.assertFalse(self.out.exists())

    def test_sdk_lookup_order(self):
        def sdk(name):
            p = self.root / name
            (p / "sdk/python/theseed-pack/src").mkdir(parents=True)
            return p
        cli, env, mirror_parent = sdk("cli"), sdk("env"), self.root / "cardinal"
        mirror_parent.mkdir()
        (mirror_parent / "notes").mkdir()
        mirrored = sdk("cardinal/the-seed")
        self.assertEqual(cf.find_seed_sdk(str(cli), {"SEED_SDK": str(env)}, mirror_parent), cli)
        self.assertEqual(cf.find_seed_sdk(None, {"SEED_SDK": str(env)}, mirror_parent), env)
        self.assertEqual(cf.find_seed_sdk(None, {}, mirror_parent), mirrored)
        self.assertIsNone(cf.find_seed_sdk(None, {}, self.root / "cli"))
        self.assertIsNone(cf.find_seed_sdk(str(self.root / "nowhere"), {}, mirror_parent))


@NEEDS_SDK
class TestSeedAudit(Base):
    def test_floor_001_converts_and_passes_the_strict_audit(self):
        code, text = run("--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        self.assertIn("Seed audit (strict): passed", text)
        self.assertIn("✓ zones/floor-001", text)

    def test_the_audit_is_the_judge(self):
        env = dict(ENV, zone_name="\u200b")       # text to this converter, but nothing visible: the Seed refuses it
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 1, text)
        self.assertIn("Seed audit (strict): FAILED", text)

    def test_first_request_of_floor_001(self):
        self.assertEqual(run("--out", str(self.out), "--seed-sdk", SEED_SDK)[0], 0)
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        envvars = dict(os.environ, PYTHONPATH=os.pathsep.join(srcs))
        done = subprocess.run([sys.executable, "-m", "theseed.cli", "preview", "zones/floor-001"], cwd=self.out,
                              env=envvars, capture_output=True, text=True, encoding="utf-8", timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr)
        floor = cf.read_floor(REPO / "floors" / "floor-001")
        opening = next(line for line in floor.body.splitlines() if line.startswith(">")).lstrip("> ").strip()
        self.assertIn(opening, done.stdout)
        self.assertIn(floor.meta["name_zh"], done.stdout)
        self.assertIn("【本區地點】", done.stdout)
        self.assertIn(floor.env["climate"]["wind"]["dominant_direction"], done.stdout)



NPC_SRC = '''---
character_id: "char-f001-guide"
name_zh: "向導"
name_en: "Guide"
role: "測試向導"
is_ai_npc: true
home_floor: 1
ai_assisted: true
human_curator: "@keeper"
---

# 向導

```yaml
persona:
  speech_style: "簡短、務實"
  knowledge_scope:
    knows:
      - "知道石橋鎮的路"
    does_not_know:
      - "不知道地下迷宮的秘密"
  values:
    - "先確認再帶路"
  daily_routine:
    morning: "在橋頭等客人"
    afternoon: "帶人過橋"
    evening: "收拾路標"
  dialogue_hooks:
    - "往這邊。"
  boundaries:
    - "只在玩家完成測試委託（flag_test_done）時出現"
    - "不主動提起過去"
```
'''

QUEST_SRC = '''---
quest_id: "quest-f001-test"
floor: 1
title_zh: "測試的委託"
quest_type: "主線戰役"
prerequisites:
  - "向導對話"
world_flags_set:
  - "flag_test_done"
human_curator: "@keeper"
---

# 測試

寫入 `flag_test_done`。

world_flag.flag_test_done = true
'''


class TestExtras(Base):
    def test_extra_files_and_fields_are_preserved_and_listed(self):
        meta = dict(README_META, custom_meta="keep")
        env = yaml.safe_load(yaml.safe_dump(ENV))
        env["tide_system"] = {"phases": []}
        write_floor(self.floors, meta=meta, env=env,
                    extra={"map.yaml": "name: map\n", "rumors/note.md": "rumor\n"})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertIn("preserved extras", text)
        self.assertIn("map.yaml: copied unchanged", text)
        self.assertIn("custom_meta", text)
        self.assertEqual((self.out / "zones/floor-001/map.yaml").read_text(encoding="utf-8"), "name: map\n")
        self.assertEqual((self.out / "zones/floor-001/rumors/note.md").read_text(encoding="utf-8"), "rumor\n")
        manifest = yaml.safe_load((self.out / "zones/floor-001/cardinal-extras.yaml").read_text(encoding="utf-8"))
        self.assertIn("map.yaml", manifest["preserved_files"])
        self.assertIn("rumors/note.md", manifest["preserved_files"])
        self.assertEqual(manifest["extra_fields"]["README.md"]["custom_meta"], "keep")
        self.assertEqual(manifest["extra_fields"]["environment.yaml"]["tide_system"], {"phases": []})

    def test_missing_seed_required_content_is_listed_and_nothing_written(self):
        env = yaml.safe_load(yaml.safe_dump(ENV))
        del env["climate"]["base_temp_c"]["day"]
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("[Seed required] environment.yaml: climate.base_temp_c.day: missing", text)
        self.assertIn("Seed atmosphere.temperature_c", text)
        self.assertFalse(self.out.exists())

    def test_minimal_environment_with_only_seed_required_content_converts(self):
        env = {
            "climate": {"base_temp_c": {"day": 12.0}},
            "sensory_details": {
                "tactile_surfaces": [{"material": "石地"}],
                "olfactory_scents": [{"source": "河邊", "note": "水氣"}],
                "soundscape_layers": {"midground_events": ["水聲"]},
            },
        }
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        e = env_of(self.out)
        self.assertEqual(e["atmosphere"]["temperature_c"], 12.0)
        self.assertEqual(e["hearing"]["layers"], ["水聲"])
        self.assertEqual(e["touch"]["ground_materials"], ["石地"])
        self.assertEqual(e["smell"]["primary_notes"], ["河邊：水氣"])
        self.assertNotIn("cycles", e)


class TestNpcAndQuest(Base):
    def test_npc_card_and_quest_are_converted(self):
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card_text = (self.out / "zones/floor-001/npcs/npc-guide.md").read_text(encoding="utf-8")
        blocks = cf.YAML_BLOCK.findall(card_text)
        self.assertEqual(len(blocks), 1)
        card = yaml.safe_load(blocks[0])
        self.assertEqual(card["npc_id"], "char-f001-guide")
        self.assertEqual(card["name"], "向導")
        self.assertEqual(card["aliases"], ["Guide"])
        # A "只在...flag" boundary is not an engine gate; only structured appears_when may become one.
        self.assertNotIn("appears_when", card)
        self.assertEqual(card["persona"]["knowledge_scope"]["knows"], ["知道石橋鎮的路"])
        self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], ["不知道地下迷宮的秘密"])
        self.assertEqual(card["persona"]["boundaries"], [
            "只在玩家完成測試委託（flag_test_done）時出現",
            "不主動提起過去",
        ])
        quest_text = (self.out / "zones/floor-001/quests/quest-test.md").read_text(encoding="utf-8")
        qfront, qbody = cf.split_frontmatter(quest_text)
        qmeta = yaml.safe_load(qfront)
        self.assertEqual(qmeta["quest_id"], "quest-f001-test")
        self.assertEqual(qmeta["title"], "測試的委託")
        self.assertEqual(qmeta["type"], "main_story")
        self.assertEqual(qmeta["prerequisites"], ["向導對話"])
        self.assertIn("world_flag.flag_test_done = true", qbody)
        self.assertNotIn("human_curator", qmeta)
        manifest = yaml.safe_load((self.out / "zones/floor-001/cardinal-extras.yaml").read_text(encoding="utf-8"))
        npc_extra = manifest["extra_fields"]["npcs/npc-guide.md"]
        self.assertEqual(npc_extra["persona"]["dialogue_hooks"], ["往這邊。"])
        self.assertEqual(npc_extra["frontmatter"]["human_curator"], "@keeper")
        self.assertIn("human_curator", manifest["extra_fields"]["quests/quest-test.md"]["frontmatter"])

    def test_npc_without_structured_knowledge_limits_is_refused(self):
        bad = NPC_SRC.replace('''    does_not_know:
      - "不知道地下迷宮的秘密"
''', '')
        write_floor(self.floors, extra={"npcs/npc-guide.md": bad, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("does_not_know" in d and "[Seed required]" in d for d in floor.differences),
                        floor.differences)

    def test_quest_without_world_flags_is_refused(self):
        bad = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
        bad = bad.replace('\nworld_flag.flag_test_done = true\n', '\n')
        write_floor(self.floors, extra={"quests/quest-test.md": bad})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("declares no world flags", text)
        self.assertFalse(self.out.exists())

    def test_guild_conflict_quest_type_maps_to_side_story(self):
        quest = QUEST_SRC.replace('quest_type: "主線戰役"', 'quest_type: "公會衝突"')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        self.assertEqual(run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")[0], 0)
        self.assertIn("type: side_story",
                      (self.out / "zones/floor-001/quests/quest-test.md").read_text(encoding="utf-8"))

    @NEEDS_SDK
    def test_npc_and_quest_pass_the_strict_audit(self):
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        self.assertIn("Seed audit (strict): passed", text)


@NEEDS_SDK
class TestAcceptance(Base):
    def test_floor_001_and_002_pass_the_strict_audit(self):
        code, text = run("--only", "floor-001", "floor-002", "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        self.assertIn("Seed audit (strict): passed", text)
        self.assertIn("## ✓ zones/floor-001", text)
        self.assertIn("## ✓ zones/floor-002", text)
        zone = self.out / "zones/floor-002"
        self.assertTrue((zone / "README.md").is_file())
        self.assertTrue((zone / "environment.yaml").is_file())

    def test_floor_002_preview_loads(self):
        code, text = run("--only", "floor-002", "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        envvars = dict(os.environ, PYTHONPATH=os.pathsep.join(srcs))
        done = subprocess.run([sys.executable, "-m", "theseed.cli", "preview", "zones/floor-002"], cwd=self.out,
                              env=envvars, capture_output=True, text=True, encoding="utf-8", timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("第 2 層", done.stdout)

    def test_floor_without_structured_does_not_know_is_refused(self):
        # A fixture floor, not a real one: real floors get fixed by their keepers, and that must not break this test.
        npc = NPC_SRC.replace('''    does_not_know:
      - "不知道地下迷宮的秘密"
''', '')
        self.assertNotEqual(npc, NPC_SRC)
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("knowledge_scope.does_not_know", text)
        self.assertIn("[Seed required]", text)
        self.assertFalse(self.out.exists())


class TestStrictContentRules(Base):
    def test_structured_does_not_know_is_required(self):
        npc = NPC_SRC.replace('''    does_not_know:
      - "不知道地下迷宮的秘密"
''', '')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("[Seed required]", joined)
        self.assertIn("NPC 沒有結構化 knowledge_scope.does_not_know", joined)

    def test_boundary_ignorance_sentence_is_not_inferred(self):
        npc = NPC_SRC.replace('''    does_not_know:
      - "不知道地下迷宮的秘密"
''', '').replace('  boundaries:\n', '  boundaries:\n    - "不知道地下迷宮的秘密"\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("knowledge_scope.does_not_know" in d and "[Seed required]" in d
                            for d in floor.differences), floor.differences)

    def test_old_knowledge_list_alone_does_not_supply_does_not_know(self):
        npc = NPC_SRC.replace('''  knowledge_scope:
    knows:
      - "知道石橋鎮的路"
    does_not_know:
      - "不知道地下迷宮的秘密"
''', '''  knowledge_scope:
    - "知道石橋鎮的路"
    - "不知道黑森林的秘密"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("knowledge_scope.does_not_know" in d and "[Seed required]" in d
                            for d in floor.differences), floor.differences)

    def test_old_knowledge_list_is_not_filtered_when_structured_dnk_exists(self):
        npc = NPC_SRC.replace('''  knowledge_scope:
    knows:
      - "知道石橋鎮的路"
    does_not_know:
      - "不知道地下迷宮的秘密"
''', '''  knowledge_scope:
    - "知道石橋鎮的路"
    - "不知道黑森林的秘密"
  does_not_know:
    - "不知道地下迷宮的秘密"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["persona"]["knowledge_scope"]["knows"],
                         ["知道石橋鎮的路", "不知道黑森林的秘密"])
        self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], ["不知道地下迷宮的秘密"])

    def test_top_level_explicit_does_not_know_is_accepted(self):
        npc = NPC_SRC.replace('''  knowledge_scope:
    knows:
      - "知道石橋鎮的路"
    does_not_know:
      - "不知道地下迷宮的秘密"
''', '''  knowledge_scope:
    - "知道石橋鎮的路"
  does_not_know:
    - "沒有情報來源"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], ["沒有情報來源"])

    def test_structured_synonym_unknown_scope_is_accepted(self):
        npc = NPC_SRC.replace('''    does_not_know:
      - "不知道地下迷宮的秘密"
''', '').replace('  values:\n', '  unknown_scope:\n    - "不知道地下迷宮的秘密"\n  values:\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], ["不知道地下迷宮的秘密"])


class TestStructuredAppearsWhen(Base):
    def test_boundary_only_condition_remains_text_and_never_becomes_a_gate(self):
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertNotIn("appears_when", card)
        self.assertIn("只在玩家完成測試委託（flag_test_done）時出現", card["persona"]["boundaries"])

    def test_structured_appears_when_is_preserved(self):
        npc = NPC_SRC.replace('role: "測試向導"\n', 'role: "測試向導"\nappears_when:\n  requires_flags: ["flag_test_done"]\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["appears_when"], {"requires_flags": ["flag_test_done"]})

    def test_invalid_appears_when_is_refused_not_dropped(self):
        for i, bad in enumerate(('appears_when: "always"\n',
                                 'appears_when:\n  requires_flags: ["not a name"]\n',
                                 'appears_when:\n  requires_flags: "flag_test_done"\n')):
            with self.subTest(bad=bad):
                root = self.root / f"appears-{i}"
                floors = make_repo(root)
                npc = NPC_SRC.replace('role: "測試向導"\n', 'role: "測試向導"\n' + bad)
                write_floor(floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
                floor = cf.read_floor(floors / "floor-001")
                self.assertTrue(any("appears_when" in d and "[source contract]" in d for d in floor.differences),
                                (bad, floor.differences))


class TestReservedExtraPaths(Base):
    def test_seed_reserved_paths_are_refused(self):
        cases = {
            "world-pack.yaml": "ruleset:\n  magic_system: custom\n",
            "nested/environment.yaml": "zone_name: hidden\n",
            "personas/extra.md": "persona_id: x\n",
            "zones/extra/note.txt": "x\n",
        }
        for i, (rel, content) in enumerate(cases.items()):
            with self.subTest(rel=rel):
                root = self.root / f"reserved-{i}"
                floors = make_repo(root)
                write_floor(floors, extra={rel: content})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(rel, joined)
                self.assertIn("reserved", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_source_cardinal_extras_yaml_is_a_collision(self):
        write_floor(self.floors, extra={"cardinal-extras.yaml": "original: keep\n"})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("cardinal-extras.yaml", joined)
        self.assertIn("reserved", joined)

    def test_dotted_top_level_extra_does_not_collide_with_nested_extra(self):
        env = clone(ENV)
        env["climate.bar"] = "top-level"
        env["climate"]["bar"] = {"x": 1}
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        extra = extras_of(self.out)["extra_fields"]["environment.yaml"]
        self.assertEqual(extra["climate.bar"], "top-level")
        self.assertEqual(extra["climate"]["bar"], {"x": 1})


class TestWorldFlagMapping(Base):
    def test_false_mapping_is_refused(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                  'world_flags_set:\n  flag_test_done: false\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("mappings are not accepted", text)
        self.assertFalse(self.out.exists())

    def test_non_string_flag_items_are_refused(self):
        for i, item in enumerate(("123", "{name: flag_test_done}", "true")):
            with self.subTest(item=item):
                quest = QUEST_SRC.replace('  - "flag_test_done"\n', f"  - {item}\n")
                root = self.root / f"item-{i}"
                floors = make_repo(root)
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                self.assertTrue(any("world_flags_set[0] must be a text flag name" in d
                                    for d in floor.differences), floor.differences)

    def test_world_flags_set_already_in_flag_rules_is_not_duplicated_in_body(self):
        quest = QUEST_SRC.replace(
            'world_flags_set:\n  - "flag_test_done"\n',
            'world_flags_set:\n  - "flag_test_done"\nflag_rules:\n  flag_test_done: {}\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, body = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertIn("flag_test_done", meta["flag_rules"])
        self.assertEqual(body.count("world_flag.flag_test_done = true"), 1)
        self.assertNotIn("世界旗標（由 world_flags_set 轉換）", body)

    def test_declaration_source_matrix(self):
        body_only = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
        body_only = body_only.replace('寫入 `flag_test_done`。', 'world_flag.flag_test_done = true\n')
        rule_only = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                      'flag_rules:\n  flag_test_done: {}\n')
        none = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
        none = none.replace('\nworld_flag.flag_test_done = true\n', '\n')
        cases = {
            "list": (QUEST_SRC, 0),
            "body": (body_only, 1),
            "flag_rules": (rule_only, 0),
            "none": (none, 1),
        }
        for i, (name, (quest, expected)) in enumerate(cases.items()):
            with self.subTest(name=name):
                root = self.root / f"flagcase-{i}"
                floors = make_repo(root)
                write_floor(floors, extra={"quests/quest-test.md": quest})
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, expected, (name, text))
                if expected == 0:
                    meta, body = quest_of(root / "out/zones/floor-001/quests/quest-test.md")
                    self.assertTrue("flag_test_done" in meta.get("flag_rules", {})
                                    or "world_flag.flag_test_done = true" in body)
                else:
                    self.assertIn("declares no world flags", text)


class TestQuestConflicts(Base):
    def test_matching_zone_id_is_kept(self):
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"\n',
                                  'quest_id: "quest-f001-test"\nzone_id: "floor-001-test"\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, _ = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["zone_id"], "floor-001-test")

    def test_conflicting_quest_zone_id_is_refused(self):
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"\n',
                                  'quest_id: "quest-f001-test"\nzone_id: "another-zone"\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("zone_id" in d and "does not match" in d and "[source contract]" in d
                            for d in floor.differences), floor.differences)

    def test_conflicting_readme_zone_id_is_refused(self):
        meta = dict(README_META, zone_id="another-zone")
        floor = cf.read_floor(write_floor(self.floors, meta=meta))
        self.assertTrue(any("zone_id" in d and "does not match" in d for d in floor.differences),
                        floor.differences)

    def test_ambiguous_quest_type_is_omitted_and_kept_in_extras(self):
        quest = QUEST_SRC.replace('quest_type: "主線戰役"', 'quest_type: "主線前置 / 支線"')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, _ = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertNotIn("type", meta)
        extra = extras_of(self.out)["extra_fields"]["quests/quest-test.md"]["frontmatter"]
        self.assertEqual(extra["quest_type"], "主線前置 / 支線")


class TestYamlBlockPreservation(Base):
    def test_non_persona_yaml_block_is_preserved_but_broken_block_refuses_file(self):
        blocks = ("\n\n```yaml\ndaily_routine_engine:\n  evaluation: stack\n```\n\n"
                  "```yaml\nbroken: [unclosed\n```\n")
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC + blocks,
                                        "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("npcs/npc-guide.md:", joined)
        self.assertIn("yaml block 3 does not parse", joined)
        self.assertIn("refusing the file", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())


class TestNullNormalization(Base):
    def test_null_optional_mappings_are_treated_as_absent(self):
        env = clone(ENV)
        env["physics"] = None
        env["climate"]["wind"] = None
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        out_env = env_of(self.out)
        self.assertNotIn("gravity_g", out_env)
        self.assertNotIn("wind_speed_ms", out_env["atmosphere"])
        self.assertNotIn("air_feel", out_env["touch"])

    def test_null_required_climate_is_refused_without_crash(self):
        env = clone(ENV)
        env["climate"] = None
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("[Seed required]", text)
        self.assertNotIn("Traceback", text)
        self.assertFalse(self.out.exists())


class TestPathSafety(Base):
    def test_nested_symlink_is_refused_with_relative_path(self):
        d = write_floor(self.floors)
        (d / "extra" / "nested").mkdir(parents=True)
        (d / "extra" / "nested" / "link").symlink_to(d / "audio.md")
        floor = cf.read_floor(d)
        self.assertTrue(any("extra/nested/link: a link" in x for x in floor.differences), floor.differences)

    def test_broken_symlink_is_refused(self):
        d = write_floor(self.floors)
        (d / "extra").mkdir()
        (d / "extra" / "broken").symlink_to(d / "does-not-exist")
        floor = cf.read_floor(d)
        self.assertTrue(any("extra/broken: a link" in x for x in floor.differences), floor.differences)

    def test_unreadable_extra_file_is_reported_not_ignored(self):
        if os.geteuid() == 0:
            self.skipTest("root can read mode 000")
        d = write_floor(self.floors)
        (d / "extra").mkdir()
        locked = d / "extra" / "locked.txt"
        locked.write_text("secret", encoding="utf-8")
        locked.chmod(0)
        try:
            floor = cf.read_floor(d)
        finally:
            locked.chmod(0o644)
        self.assertTrue(any("extra/locked.txt: cannot be read" in x for x in floor.differences),
                        floor.differences)


class TestTransactional(Base):
    @NEEDS_SDK
    def test_strict_audit_failure_preserves_existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        before = digest(self.out)
        npc_dir = self.floors / "floor-001" / "npcs"
        npc_dir.mkdir()
        (npc_dir / "a.md").write_text(NPC_SRC, encoding="utf-8")
        (npc_dir / "b.md").write_text(NPC_SRC, encoding="utf-8")
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 1, text)
        self.assertIn("Seed audit (strict): FAILED", text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_refused_floor_preserves_existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        before = digest(self.out)
        (self.floors / "floor-001" / "npcs").mkdir()
        (self.floors / "floor-001" / "npcs" / "bad.md").write_text("no frontmatter\n", encoding="utf-8")
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertEqual(digest(self.out), before)

    def test_write_error_leaves_existing_output_and_cleans_temp(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        before = digest(self.out)
        from unittest import mock
        with mock.patch.object(cf, "write_file", side_effect=OSError("simulated write failure")):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])


@NEEDS_SDK
class TestSdkLoad(Base):
    def _load(self, out: Path, floor="floor-001"):
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        for s in srcs:
            if s not in sys.path:
                sys.path.insert(0, s)
        from theseed.fs import PackRoot
        from theseed.pack import load_zone
        from theseed.world import World, speakable
        with PackRoot.open(str(out)) as root:
            zone = load_zone(root, f"zones/{floor}")
        return zone, World(zone), speakable

    def test_floor_002_loads_with_world_rules(self):
        code, text = run("--only", "floor-002", "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        zone, world, speakable = self._load(self.out, "floor-002")
        self.assertEqual(zone.world["ruleset"]["magic_system"], "none")
        self.assertIsInstance(zone.npcs, (list, tuple, dict))  # count varies as the floor keeper adds NPCs

    def test_boundary_only_npc_stays_speakable_and_structured_gate_works(self):
        npc_gated = NPC_SRC.replace('character_id: "char-f001-guide"', 'character_id: "char-f001-gated"')
        npc_gated = npc_gated.replace('name_zh: "向導"', 'name_zh: "守門"')
        npc_gated = npc_gated.replace('name_en: "Guide"', 'name_en: "Gatekeeper"')
        npc_gated = npc_gated.replace('role: "測試向導"\n',
                                      'role: "守門人"\nappears_when:\n  requires_flags: ["flag_test_done"]\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "npcs/npc-gated.md": npc_gated,
                                        "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        zone, world, speakable = self._load(self.out)
        names = {n.name for n in speakable(world)}
        self.assertIn("向導", names)
        self.assertNotIn("守門", names)
        world.flags.add("flag_test_done")
        self.assertIn("守門", {n.name for n in speakable(world)})

    def test_flag_rules_only_quest_loads_with_rule(self):
        rule_only = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                      'flag_rules:\n  flag_test_done: {}\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "quests/quest-test.md": rule_only})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        zone, world, _ = self._load(self.out)
        self.assertIn("flag_test_done", world.allowed_flags)
        self.assertIn("flag_test_done", world.rules)

    def test_structured_excludes_flags_is_kept_and_loaded(self):
        quest = QUEST_SRC.replace(
            'world_flags_set:\n  - "flag_test_done"\n',
            'world_flags_set:\n  - "flag_test_done"\n  - "flag_other"\n'
            'flag_rules:\n  flag_test_done:\n    excludes_flags: ["flag_other"]\n')
        quest = quest.replace('world_flag.flag_test_done = true',
                              'world_flag.flag_test_done = true\nworld_flag.flag_other = true')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        meta, _ = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"]["flag_test_done"]["excludes_flags"], ["flag_other"])
        zone, world, _ = self._load(self.out)
        self.assertIn(frozenset(("flag_test_done", "flag_other")), world.exclusive)

    def test_world_pack_cannot_be_overridden_by_floor_extra(self):
        case_root = self.root / "override"
        floors = make_repo(case_root)
        extra_manifest = "schema: the-seed/world-pack/v1\nruleset:\n  magic_system: custom\n"
        write_floor(floors, extra={"world-pack.yaml": extra_manifest})
        code, text = run("--floors", str(floors), "--out", str(case_root / "out"), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse((case_root / "out").exists())


class TestRound2ReservedCaseAndCollision(Base):
    def test_mixed_case_reserved_paths_are_refused(self):
        cases = {
            "WORLD-PACK.YAML": "ruleset:\n  magic_system: custom\n",
            "a/b/WORLD-PACK.YAML": "ruleset:\n  magic_system: custom\n",
            "Personas/extra.md": "persona_id: x\n",
            "NESTED/ENVIRONMENT.YAML": "zone_name: hidden\n",
            "NPCS/note.md": "x\n",
            "Quests/note.md": "x\n",
            "readme.md": "x\n",
        }
        for i, (rel, content) in enumerate(cases.items()):
            with self.subTest(rel=rel):
                root = self.root / f"case-{i}"
                floors = make_repo(root)
                write_floor(floors, extra={rel: content})
                floor = cf.read_floor(floors / "floor-001")
                self.assertTrue(any(rel in d and ("reserved" in d or "case alias" in d)
                                    for d in floor.differences), (rel, floor.differences))
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_case_insensitive_output_collision_is_refused(self):
        write_floor(self.floors, extra={"Foo.txt": "A", "foo.txt": "B"})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("duplicate output path" in d for d in floor.differences), floor.differences)

    def test_output_alias_with_dotdot_is_refused_and_existing_dir_unchanged(self):
        write_floor(self.floors)
        existing = self.root / "existing"
        existing.mkdir()
        (existing / "keep.txt").write_text("mine", encoding="utf-8")
        before = digest(existing)
        alias = self.root / "absent" / ".." / "existing"
        code, text = run("--floors", str(self.floors), "--out", str(alias), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("..", text)
        self.assertEqual(digest(existing), before)
        self.assertFalse((self.root / "absent").exists())

    def test_replace_out_refuses_newly_appeared_unvalidated_directory(self):
        write_floor(self.floors)
        temp = self.root / "temp-pack"
        temp.mkdir()
        (temp / "new.txt").write_text("new", encoding="utf-8")
        out = self.root / "appeared"
        out.mkdir()
        (out / "keep.txt").write_text("old", encoding="utf-8")
        before = digest(out)
        with self.assertRaises(cf.UnsafeOutput):
            cf.replace_out(temp, out, None)
        self.assertEqual(digest(out), before)


class TestRound2TaskFilenameAndExtraCollision(Base):
    @NEEDS_SDK
    def test_quest_filename_cannot_inject_world_flag(self):
        write_floor(self.floors, extra={
            "npcs/npc-guide.md": NPC_SRC,
            "quests/world_flag.bonus=true.md": QUEST_SRC,
        })
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        for s in srcs:
            if s not in sys.path:
                sys.path.insert(0, s)
        from theseed.fs import PackRoot
        from theseed.pack import load_zone
        from theseed.world import World
        with PackRoot.open(str(self.out)) as root:
            zone = load_zone(root, "zones/floor-001")
        world = World(zone)
        self.assertEqual(world.allowed_flags, {"flag_test_done"})
        quest_text = (self.out / "zones/floor-001/quests/world_flag.bonus=true.md").read_text(encoding="utf-8")
        self.assertNotIn("world_flag.bonus", quest_text)
        manifest = extras_of(self.out)
        self.assertIn("quests/world_flag.bonus=true.md", manifest["source_paths"])

    def test_npc_derived_extras_do_not_overwrite_author_keys_or_collapse_keys(self):
        npc = NPC_SRC.replace('''  daily_routine:
    morning: "在橋頭等客人"
    afternoon: "帶人過橋"
    evening: "收拾路標"
''', '''  daily_routine_unmapped: "作者原始欄位"
  daily_routine:
    morning: "在橋頭等客人"
    noon: "午餐"
    "1": "字串下午"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        manifest = extras_of(self.out)
        persona_extra = manifest["extra_fields"]["npcs/npc-guide.md"]["persona"]
        self.assertEqual(persona_extra["daily_routine_unmapped"], "作者原始欄位")
        entries = manifest["extra_fields"]["npcs/npc-guide.md"]["unmapped"]["persona.daily_routine"]
        self.assertEqual([e["key"] for e in entries], ["noon", "1"])
        self.assertEqual([e["value"] for e in entries], ["午餐", "字串下午"])
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["persona"]["daily_routine"], {"morning": "在橋頭等客人"})


class TestRound2YamlAndReadme(Base):
    def test_fence_trailing_whitespace_is_recognized(self):
        base = NPC_SRC.replace("```yaml\n", "```yaml   \n", 1)
        extra_block = "\n\n```yaml  \nnote_block: 1\n```\n"
        write_floor(self.floors, extra={"npcs/npc-guide.md": base + extra_block,
                                        "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertEqual(floor.differences, [])
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        manifest = extras_of(self.out)
        saved = manifest["extra_fields"]["npcs/npc-guide.md"]["yaml_blocks"]
        self.assertEqual(saved[0]["block"], 2)
        self.assertIn("note_block", saved[0]["raw"])

    def test_other_yaml_construction_errors_refuse_the_file(self):
        extra_block = ("\n\n```yaml\nbad: !!int nope\n```\n"
                       "\n\n```yaml\n? [a, b]\n: value\n```\n")
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC + extra_block,
                                        "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("npcs/npc-guide.md:", joined)
        self.assertIn("yaml block 2 does not parse", joined)
        self.assertIn("refusing the file", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_broken_persona_block_is_refused(self):
        npc = NPC_SRC.replace("```yaml\npersona:", "```yaml\nbad: !!int nope\npersona:")
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("yaml block" in d and "does not parse" in d for d in floor.differences),
                        floor.differences)

    def test_missing_readme_is_source_contract_not_seed_required(self):
        d = write_floor(self.floors)
        (d / "README.md").unlink()
        floor = cf.read_floor(d)
        self.assertIn("[source contract] README.md: missing", floor.differences)

    def test_invalid_height_and_repeatable_are_refused(self):
        npc = NPC_SRC.replace('role: "測試向導"\n', 'role: "測試向導"\nheight_m: "tall"\n')
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"\n',
                                  'quest_id: "quest-f001-test"\nrepeatable: "sometimes"\n')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("height_m must be a number", joined)
        self.assertIn("repeatable must be true or false", joined)


class TestRound2PathTypes(Base):
    def test_special_file_is_refused(self):
        d = write_floor(self.floors)
        (d / "extra").mkdir()
        fifo = d / "extra" / "pipe"
        os.mkfifo(fifo)
        floor = cf.read_floor(d)
        self.assertTrue(any("extra/pipe: not a regular file or directory" in x for x in floor.differences),
                        floor.differences)

    def test_unreadable_extra_directory_is_reported(self):
        if os.geteuid() == 0:
            self.skipTest("root can read mode 000")
        d = write_floor(self.floors)
        locked = d / "extra" / "locked"
        locked.mkdir(parents=True)
        (locked / "inside.txt").write_text("x", encoding="utf-8")
        locked.chmod(0)
        try:
            floor = cf.read_floor(d)
        finally:
            locked.chmod(0o755)
        self.assertTrue(any("extra/locked" in x and ("cannot be read" in x or "cannot be listed" in x)
                            for x in floor.differences), floor.differences)


class TestRound2TransactionFailures(Base):
    def _setup_existing(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_first_rename_failure_keeps_old_output(self):
        before = self._setup_existing()
        from unittest import mock
        with mock.patch.object(cf.os, "replace", side_effect=OSError("simulated rename failure")):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("could not move existing output aside", text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_second_rename_failure_rolls_back_old_output(self):
        before = self._setup_existing()
        from unittest import mock
        real_replace = os.replace
        calls = {"n": 0}

        def flaky(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 2:
                raise OSError("simulated second rename failure")
            return real_replace(*args, **kwargs)

        with mock.patch.object(cf.os, "replace", side_effect=flaky):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("old output restored", text)
        self.assertEqual(digest(self.out), before)
        self.assertGreaterEqual(calls["n"], 3)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_rollback_failure_reports_backup_location(self):
        before = self._setup_existing()
        from unittest import mock
        real_replace = os.replace
        calls = {"n": 0}

        def flaky(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 1:
                return real_replace(*args, **kwargs)
            raise OSError(f"simulated rename failure {calls['n']}")

        with mock.patch.object(cf.os, "replace", side_effect=flaky):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("safe restore failed", text)
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(len(backups), 1, text)
        self.assertEqual(digest(backups[0]), before)
        self.assertIn(str(backups[0]), text)

    def test_cleanup_failure_reports_new_output_active_and_backup(self):
        before = self._setup_existing()
        from unittest import mock

        with mock.patch.object(cf, "_delete_tree_fd", side_effect=OSError("simulated cleanup failure")):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertIn("new output is active", text)
        self.assertIn("backup", text)
        self.assertNotEqual(digest(self.out), before)
        self.assertTrue((self.out / "zones/floor-001/extra.txt").is_file())
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(len(backups), 1, text)
        self.assertIn(str(backups[0]), text)


class TestRound3OutputRace(Base):
    def test_target_swapped_after_final_validation_is_not_deleted(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        before = digest(self.out)
        saved = self.root / "saved-old"
        from unittest import mock
        real_revalidate = cf.revalidate_out
        calls = {"n": 0}

        def revalidate_then_swap(out, expected, floors_dir, force):
            real_revalidate(out, expected, floors_dir, force)
            calls["n"] += 1
            if calls["n"] == 2:
                out.rename(saved)
                out.mkdir()
                (out / "keep.txt").write_text("untouched", encoding="utf-8")

        with mock.patch.object(cf, "revalidate_out", side_effect=revalidate_then_swap):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertNotEqual(code, 0, text)
        self.assertEqual(digest(saved), before)
        self.assertEqual((self.out / "keep.txt").read_text(encoding="utf-8"), "untouched")

    def test_same_inode_added_file_after_final_validation_is_preserved(self):
        write_floor(self.floors)
        self.out.mkdir()
        from unittest import mock
        real_revalidate = cf.revalidate_out
        calls = {"n": 0}

        def revalidate_then_add(out, expected, floors_dir, force):
            real_revalidate(out, expected, floors_dir, force)
            calls["n"] += 1
            if calls["n"] == 2:
                (out / "keep.txt").write_text("added later", encoding="utf-8")

        with mock.patch.object(cf, "revalidate_out", side_effect=revalidate_then_add):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertNotEqual(code, 0, text)
        self.assertEqual((self.out / "keep.txt").read_text(encoding="utf-8"), "added later")

    def test_moved_object_marker_mismatch_restores_old_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        before = digest(self.out)
        from unittest import mock
        with mock.patch.object(cf, "_fd_marker", return_value=False):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertNotEqual(code, 0, text)
        self.assertIn("post-move verification failed", text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])


class TestRound3YamlAndPaths(Base):
    def test_yaml_tag_construction_errors_refuse_the_file(self):
        blocks = ("\n\n```yaml\nbad: !!timestamp abc\n```\n"
                  "\n\n```yaml\nbad: !!int ''\n```\n"
                  "\n\n```yaml\nbad: !!float ''\n```\n")
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC + blocks,
                                        "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("npcs/npc-guide.md:", joined)
        self.assertIn("yaml block 2 does not parse", joined)
        self.assertIn("refusing the file", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_empty_yaml_fence_before_and_between_blocks(self):
        npc = NPC_SRC.replace("\n```yaml\n", "\n```yaml\n```\n\n```yaml\n", 1)
        npc += "\n```yaml\n```\n\n```yaml\nnote: 1\n```\n"
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertEqual(floor.differences, [])
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        saved = extras_of(self.out)["extra_fields"]["npcs/npc-guide.md"]["yaml_blocks"]
        self.assertEqual([r["block"] for r in saved], [1, 3, 4])
        self.assertEqual(saved[0]["raw"], "")
        self.assertEqual(saved[1]["raw"], "")
        self.assertIn("note: 1", saved[2]["raw"])

    def test_manifest_fifo_is_refused_without_blocking(self):
        write_floor(self.floors)
        manifest = self.floors.parent / "world-pack.yaml"
        manifest.unlink()
        os.mkfifo(manifest)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertFalse(self.out.exists())

    def test_read_text_rejects_symlink_swap_after_file_creation(self):
        path = self.root / "source.txt"
        path.write_text("real", encoding="utf-8")
        target = self.root / "target.txt"
        target.write_text("other", encoding="utf-8")
        path.unlink()
        path.symlink_to(target)
        with self.assertRaises(OSError):
            cf.read_text(path)

    def test_path_fallback_without_dir_fd_still_converts(self):
        from unittest import mock
        write_floor(self.floors, extra={"map.yaml": "name: map\n"})
        with mock.patch.object(cf, "HAVE_DIR_FD", False):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertEqual((self.out / "zones/floor-001/map.yaml").read_text(encoding="utf-8"), "name: map\n")


class TestRound3ExplicitFields(Base):
    def _check_refused(self, name, extra):
        root = self.root / name
        floors = make_repo(root)
        write_floor(floors, extra=extra)
        floor = cf.read_floor(floors / "floor-001")
        self.assertTrue(floor.differences, (name, floor.differences))
        code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse((root / "out").exists())
        return floor.differences

    def test_quest_id_wrong_type_is_refused(self):
        bad = QUEST_SRC.replace('quest_id: "quest-f001-test"', 'quest_id: [123]')
        diffs = self._check_refused("quest-id-type", {"quests/quest-test.md": bad})
        self.assertTrue(any("quest_id must be text" in d for d in diffs), diffs)

    def test_name_en_wrong_type_is_refused(self):
        bad = NPC_SRC.replace('name_en: "Guide"', 'name_en: [abc]')
        diffs = self._check_refused("name-en-type", {"npcs/npc-guide.md": bad, "quests/quest-test.md": QUEST_SRC})
        self.assertTrue(any("name_en must be text" in d for d in diffs), diffs)

    def test_recommended_level_non_ascii_digit_is_refused(self):
        bad = QUEST_SRC.replace('quest_id: "quest-f001-test"',
                                'quest_id: "quest-f001-test"\nrecommended_level: "²"')
        diffs = self._check_refused("level-superscript", {"quests/quest-test.md": bad})
        self.assertTrue(any("recommended_level must be an ASCII integer" in d for d in diffs), diffs)

    def test_flag_rules_non_string_key_is_refused_at_yaml_parse(self):
        bad = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                'flag_rules:\n  flag_test_done:\n    1: a\n    foo: b\n')
        root = self.root / "flag-key-types"
        floors = make_repo(root)
        write_floor(floors, extra={"quests/quest-test.md": bad})
        floor = cf.read_floor(floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("mapping keys must be strings", joined)
        self.assertIn("quests/quest-test.md:", joined)


class TestRound3CaseAndAssertions(Base):
    def test_reserved_case_variants_and_tight_assertions(self):
        cases = {
            "WORLD-PACK.YAML": "ruleset:\n  magic_system: custom\n",
            "Personas/extra.md": "persona_id: x\n",
            "ZONES/extra.txt": "x\n",
            "CARDINAL-EXTRAS.YAML": "x\n",
        }
        for i, (rel, content) in enumerate(cases.items()):
            with self.subTest(rel=rel):
                root = self.root / f"case3-{i}"
                floors = make_repo(root)
                write_floor(floors, extra={rel: content})
                floor = cf.read_floor(floors / "floor-001")
                self.assertTrue(any(rel in d and ("reserved" in d or "case alias" in d)
                                    for d in floor.differences), (rel, floor.differences))

    def test_case_variant_file_directory_collision_is_refused(self):
        write_floor(self.floors, extra={"Foo": "file", "foo/bar.txt": "nested"})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("output path conflicts" in d or "duplicate output path" in d
                            for d in floor.differences), floor.differences)


class TestRound4BackupCleanup(Base):
    def _setup_existing(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_backup_swapped_after_verification_is_left_untouched(self):
        before = self._setup_existing()
        from unittest import mock
        real_cleanup = cf.PackTransaction._remove_backup_safely
        saved = self.root / "saved-old"

        def swap_then_cleanup(self, backup_fp):
            self.backup_path.rename(saved)
            self.backup_path.mkdir(mode=0o700)
            (self.backup_path / "keep.txt").write_text("untouched", encoding="utf-8")
            return real_cleanup(self, backup_fp)

        with mock.patch.object(cf.PackTransaction, "_remove_backup_safely", swap_then_cleanup):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertIn("new output is active", text)
        self.assertEqual(digest(saved), before)
        keep = list(self.root.glob(".cardinal-txn-*/old/keep.txt"))
        self.assertEqual(len(keep), 1, text)
        self.assertEqual(keep[0].read_text(encoding="utf-8"), "untouched")

    def test_backup_added_file_after_verification_is_left_untouched(self):
        before = self._setup_existing()
        from unittest import mock
        real_cleanup = cf.PackTransaction._remove_backup_safely

        def add_then_cleanup(self, backup_fp):
            (self.backup_path / "keep.txt").write_text("added", encoding="utf-8")
            return real_cleanup(self, backup_fp)

        with mock.patch.object(cf.PackTransaction, "_remove_backup_safely", add_then_cleanup):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force", "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertIn("backup contents changed", text)
        self.assertNotEqual(digest(self.out), before)
        keep = list(self.root.glob(".cardinal-txn-*/old/keep.txt"))
        self.assertEqual(len(keep), 1, text)
        self.assertEqual(keep[0].read_text(encoding="utf-8"), "added")


@NEEDS_SDK
class TestRound4AuditStaging(Base):
    def test_temp_swapped_after_audit_refuses_commit(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        before = digest(self.out)
        from unittest import mock
        real_audit = cf.seed_audit

        def audit_then_swap(path, sdk, *args, **kwargs):
            code, report = real_audit(path, sdk, *args, **kwargs)
            p = Path(path)
            p.rename(p.parent / "original-pack")
            p.mkdir(mode=0o700)
            (p / "other.txt").write_text("stranger", encoding="utf-8")
            return code, report

        with mock.patch.object(cf, "seed_audit", side_effect=audit_then_swap):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--force",
                             "--seed-sdk", SEED_SDK)
        self.assertNotEqual(code, 0, text)
        self.assertNotIn("Seed audit (strict): passed", text)
        self.assertEqual(digest(self.out), before)
        strangers = list(self.root.glob(".cardinal-txn-*/pack/other.txt"))
        self.assertEqual(len(strangers), 1, text)
        self.assertEqual(strangers[0].read_text(encoding="utf-8"), "stranger")


class TestRound4M7M9AndBoundaries(Base):
    def test_read_floor_rejects_symlink_in_source_root(self):
        write_floor(self.floors)
        link = self.root / "floors-link"
        link.symlink_to(self.floors)
        floor = cf.read_floor(link / "floor-001", root=link)
        self.assertTrue(any("symlink in source path ancestor" in d for d in floor.differences),
                        floor.differences)

    def test_open_floor_descriptor_survives_path_replacement(self):
        d = write_floor(self.floors, extra={"map.yaml": "old extra\n"})
        moved = self.root / "moved-floor"
        from unittest import mock
        real_listdir = os.listdir
        swapped = {"done": False}

        def swap_after_open(fd):
            if not swapped["done"] and isinstance(fd, int):
                swapped["done"] = True
                d.rename(moved)
                d.mkdir()
                (d / "new.txt").write_text("new", encoding="utf-8")
            return real_listdir(fd)

        with mock.patch.object(cf.os, "listdir", side_effect=swap_after_open):
            floor = cf.read_floor(self.floors / "floor-001")
        self.assertEqual(floor.differences, [])
        self.assertIn("map.yaml", floor.preserved)

    def test_readme_level_rejects_fullwidth_digits(self):
        meta = dict(README_META, recommended_level="１-１０")
        floor = cf.read_floor(write_floor(self.floors, meta=meta))
        self.assertTrue(any("recommended_level" in d or "quote it" in d for d in floor.differences),
                        floor.differences)

    def test_huge_recommended_level_string_is_refused_without_valueerror(self):
        huge = "9" * 4500
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"',
                                  'quest_id: "quest-f001-test"\nrecommended_level: "' + huge + '"')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("recommended_level must be an ASCII integer" in d for d in floor.differences),
                        floor.differences)

    def test_valid_quest_type_and_wrong_type_type_field_is_refused(self):
        quest = QUEST_SRC.replace('quest_type: "主線戰役"', 'quest_type: "主線戰役"\ntype: [wrong]')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("type must be text" in d for d in floor.differences), floor.differences)

    def test_boundaries_mapping_shape_is_refused(self):
        npc = NPC_SRC.replace('''  boundaries:
    - "只在玩家完成測試委託（flag_test_done）時出現"
    - "不主動提起過去"
''', '''  boundaries:
    will_not:
      - "交出名冊"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("persona.boundaries must be a list of text" in d for d in floor.differences),
                        floor.differences)


class TestRound5SmallFixes(Base):
    def test_recommended_level_unquoted_ten_digits_is_refused(self):
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"',
                                  'quest_id: "quest-f001-test"\nrecommended_level: 1234567890')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("recommended_level must be an ASCII integer" in d for d in floor.differences),
                        floor.differences)

    def test_quest_type_and_type_conflict_is_refused(self):
        quest = QUEST_SRC.replace('quest_type: "主線戰役"',
                                  'quest_type: "主線戰役"\ntype: "side_story"')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("conflicts with type" in d for d in floor.differences), floor.differences)

    def test_read_floor_rejects_dotdot_path_escaping_root(self):
        write_floor(self.floors)
        outside = self.root / "outside"
        outside.mkdir()
        escaped = self.floors / ".." / "outside"
        floor = cf.read_floor(escaped, root=self.floors)
        self.assertTrue(any("must not contain '..'" in d for d in floor.differences), floor.differences)

    def test_cli_only_dotdot_has_clear_message(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--only", "../floor-001", "--out", str(self.out),
                         "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("must not contain '..'", text)


class TestRound6FilenameValuesAndNumbers(Base):
    def test_invalid_card_markdown_filenames_are_refused(self):
        for folder in ("npcs", "quests"):
            for name in (".md", "..md", "a.MD"):
                with self.subTest(folder=folder, name=name):
                    root = self.root / f"badname-{folder}-{abs(hash(name))}"
                    floors = make_repo(root)
                    extra = {f"{folder}/{name}": "content"}
                    if folder == "quests":
                        extra["npcs/npc-guide.md"] = NPC_SRC
                    else:
                        extra["quests/quest-test.md"] = QUEST_SRC
                    write_floor(floors, extra=extra)
                    floor = cf.read_floor(floors / "floor-001")
                    self.assertTrue(any("not a valid Seed card filename" in d for d in floor.differences),
                                    (folder, name, floor.differences))
                    self.assertNotIn(f"{folder}/{name}", floor.preserved)

    def test_npc_values_mapping_is_refused(self):
        npc = NPC_SRC.replace('''  values:
    - "先確認再帶路"
''', '''  values:
    反對:
      - "欺騙新手"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("persona.values must be a list of text or text" in d for d in floor.differences),
                        floor.differences)

    def test_npc_values_single_string_is_accepted(self):
        npc = NPC_SRC.replace('''  values:
    - "先確認再帶路"
''', '''  values: "先確認再帶路"
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["persona"]["values"], ["先確認再帶路"])

    def test_unquoted_leading_zero_recommended_level_is_refused(self):
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"',
                                  'quest_id: "quest-f001-test"\nrecommended_level: 0123456701')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("does not parse" in d or "recommended_level" in d for d in floor.differences),
                        floor.differences)


class TestRound7ExplicitScalarTags(Base):
    def test_str_tag_wrapping_mapping_for_values_is_refused(self):
        npc = NPC_SRC.replace('''  values:
    - "先確認再帶路"
''', '''  values: !!str {=: 誠實, 反對: [欺騙新手]}
''')
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(floor.differences, floor.differences)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_str_tag_wrapping_mapping_for_flag_list_is_refused(self):
        quest = QUEST_SRC.replace('''world_flags_set:
  - "flag_test_done"
''', '''world_flags_set:
  - !!str {=: flag_bonus, flag_bonus: false}
''')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(floor.differences, floor.differences)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_non_ascii_explicit_int_tag_is_refused(self):
        quest = QUEST_SRC.replace('quest_id: "quest-f001-test"',
                                  'quest_id: "quest-f001-test"\nrecommended_level: !!int 0１２')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(floor.differences, floor.differences)

    def test_floors_path_with_symlink_ancestor_rejected_before_manifest_read(self):
        link = self.root / "floors-link"
        link.symlink_to(self.floors)
        code, text = run("--floors", str(link), "--out", str(self.out / "x"), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("symlink ancestor", text)


class TestRound8FrontmatterAndFallback(Base):
    _load = TestSdkLoad._load

    @staticmethod
    def _injected_quest(separator):
        return ("---\n"
                f"# note{separator}---\n"
                "# world_flag.bonus = true\n"
                "world_flags_set: [done, gated]\n"
                "flag_rules: {gated: {requires_flags: [done]}}\n"
                "---\n"
                "world_flag.done = true\n"
                "world_flag.gated = true\n")

    @staticmethod
    def _declared(text):
        front, body = cf.split_frontmatter(text)
        meta, err = cf.parse_yaml_diag(front)
        assert not err, err
        meta = meta or {}
        flags = (set(meta.get("world_flags_set") or []) | set(cf.FLAG_SET.findall(body))
                 | set((meta.get("flag_rules") or {}).keys()))
        return flags, meta.get("flag_rules") or {}

    def test_line_separator_in_frontmatter_keeps_rules_and_adds_no_flag(self):
        for separator in ("\u2028", "\u0085"):
            with self.subTest(separator=ord(separator)):
                root = self.root / str(ord(separator))
                floors = make_repo(root / "repo")
                out = root / "out"
                write_floor(floors, extra={"quests/quest-test.md": self._injected_quest(separator)})
                code, text = run("--floors", str(floors), "--out", str(out), "--no-audit")
                self.assertEqual(code, 0, text)
                out_text = (out / "zones/floor-001/quests/quest-test.md").read_text(encoding="utf-8")
                self.assertNotIn("bonus", out_text)
                source_flags, source_rules = self._declared(self._injected_quest(separator))
                out_flags, out_rules = self._declared(out_text)
                self.assertEqual(source_flags, {"done", "gated"})
                self.assertEqual(out_flags, source_flags)
                self.assertEqual(source_rules, {"gated": {"requires_flags": ["done"]}})
                self.assertEqual(out_rules, {"gated": {"requires_flags": ["done"]}, "done": {}})

    def test_newline_normalization_matches_seed_loader(self):
        front, body = cf.split_frontmatter("---\r\nquest_id: q\r\n---\r\nline1\r\nline2\r")
        self.assertEqual(front, "quest_id: q")       # like Seed's FRONT_RE group: the newline before --- is not included
        self.assertEqual(body, "line1\nline2\n")
        blocks = cf.split_yaml_blocks(
            "a\r\n```yaml\r\npersona:\n  speech_style: \"a\u2028b\"\r\n```\r\n")
        self.assertEqual(blocks, ['persona:\n  speech_style: "a\u2028b"'])

    def test_no_nofollow_fallback_refuses_symlinked_manifest(self):
        real = self.root / "real-world-pack.yaml"
        real.write_text(yaml.safe_dump(MANIFEST, allow_unicode=True), encoding="utf-8")
        manifest = self.root / "repo" / "world-pack.yaml"
        manifest.unlink()
        manifest.symlink_to(real)
        flags = os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOCTTY", 0)
        with mock.patch.object(cf, "HAVE_DIR_FD", False), mock.patch.object(cf, "OPEN_FILE_FLAGS", flags):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("symlink refused", text)
        self.assertIn("world-pack.yaml", text)
        self.assertFalse(self.out.exists())

    def test_no_nofollow_fallback_refuses_other_source_file_symlinks(self):
        write_floor(self.floors)
        target = self.root / "real-readme.md"
        target.write_text("# real\n", encoding="utf-8")
        link = self.floors / "floor-001" / "README.md"
        link.unlink()
        link.symlink_to(target)
        flags = os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOCTTY", 0)
        diff = []
        with mock.patch.object(cf, "HAVE_DIR_FD", False), mock.patch.object(cf, "OPEN_FILE_FLAGS", flags):
            data = cf.read_bytes_safe(link, "README.md", diff)
        self.assertIsNone(data)
        self.assertTrue(any("symlink refused" in line for line in diff), diff)

    def test_huge_integer_is_rejected_not_an_overflow(self):
        self.assertFalse(cf.is_number(10 ** 400))
        env = yaml.safe_load(yaml.safe_dump(ENV))
        env["physics"]["gravity_m_s2"] = 10 ** 400
        write_floor(self.floors, env=env)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)          # refused diagnostic, never OverflowError
        self.assertIn("gravity_m_s2", text)
        self.assertIn("must be a number", text)

    def test_extras_nel_keys_are_reversible_on_reload(self):
        write_floor(self.floors)
        meta = dict(README_META, **{"a\u0085b": "nel-key", "a b": "space-key", "nested": {"k\u0085": "nel"}})
        (self.floors / "floor-001" / "README.md").write_text(
            "---\n" + json.dumps(meta, ensure_ascii=True, indent=2) + "\n---\n" + README_BODY, encoding="utf-8")
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        loaded = yaml.safe_load((self.out / "zones/floor-001/cardinal-extras.yaml").read_text(encoding="utf-8"))
        extra = loaded["extra_fields"]["README.md"]
        self.assertEqual(extra["a\u0085b"], "nel-key")
        self.assertEqual(extra["a b"], "space-key")
        self.assertEqual(extra["nested"]["k\u0085"], "nel")


class TestRound10JunctionProbabilityCycle(Base):
    def test_windows_junction_in_fallback_is_refused(self):
        d = write_floor(self.floors)
        notes = d / "notes"
        notes.mkdir()
        (notes / "outside.txt").write_text("outside source root\n", encoding="utf-8")
        flag = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
        real_lstat = os.lstat
        target = os.path.abspath(str(notes))

        def fake_lstat(path, *args, **kwargs):
            result = real_lstat(path, *args, **kwargs)
            if os.path.abspath(os.fspath(path)) == target:
                return mock.Mock(st_mode=result.st_mode, st_file_attributes=flag)
            return result

        with mock.patch.object(cf, "HAVE_DIR_FD", False), \
                mock.patch.object(cf.os, "lstat", side_effect=fake_lstat):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("notes: a reparse point/junction", text)
        self.assertNotIn("outside.txt", text)
        self.assertFalse(self.out.exists())

    def test_huge_finite_probability_is_refused_without_crashing(self):
        env = yaml.safe_load(yaml.safe_dump(ENV))
        env["climate"]["weather_cycle"] = [{"state": "clear", "probability": 1.0e308}]
        write_floor(self.floors, env=env)
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("probability" in d for d in floor.differences), floor.differences)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertNotIn("Traceback", text)

    def test_cyclic_yaml_alias_in_extras_is_refused(self):
        d = write_floor(self.floors)
        meta_text = yaml.safe_dump(README_META, allow_unicode=True, sort_keys=False).rstrip("\n")
        (d / "README.md").write_text(
            "---\n" + meta_text + "\ncyclic: &loop\n  self: *loop\n---\n" + README_BODY,
            encoding="utf-8")
        floor = cf.read_floor(d)
        self.assertTrue(any("cyclic YAML alias" in x for x in floor.differences), floor.differences)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("cyclic YAML alias", text)
        self.assertNotIn("RecursionError", text)


class TestRound11SolReview(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    @NEEDS_SDK
    def test_audit_refuses_different_staging_inode(self):
        write_floor(self.floors)
        real_snapshot = cf.PackTransaction.snapshot_staging
        swapped = {"done": False}

        def snapshot_then_swap(txn):
            real_snapshot(txn)
            if not swapped["done"]:
                swapped["done"] = True
                txn.staging_path.rename(txn.root / "pack-original")
                txn.staging_path.mkdir(mode=0o700)

        with mock.patch.object(cf.PackTransaction, "snapshot_staging", new=snapshot_then_swap):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 2, text)
        self.assertIn("Seed audit opened a different directory", text)
        self.assertFalse(self.out.exists())

    def test_body_only_flag_with_comment_or_fence_marker_is_refused_with_source_line(self):
        cases = {
            "comment": "<!-- world_flag.bonus = true -->",
            "code": "```text\nworld_flag.bonus = true\n```",
        }
        for name, snippet in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
                quest = quest.replace('\nworld_flag.flag_test_done = true\n', '\n')
                quest = quest.replace("寫入 `flag_test_done`。", snippet)
                write_floor(floors, extra={"quests/quest-test.md": quest})
                line = next(i for i, text_line in enumerate(quest.splitlines(), 1)
                            if "<!--" in text_line or "```" in text_line)
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(f"quests/quest-test.md:{line}:", joined)
                self.assertTrue("quest body contains an HTML comment" in joined
                                or "quest fence marker must be at column 0" in joined, joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_outer_code_fence_yaml_example_is_refused(self):
        example = ("````markdown\n"
                   "```yaml\n"
                   "persona:\n"
                   "  speech_style: \"範例不應生效\"\n"
                   "  knowledge_scope: {knows: [\"x\"], does_not_know: [\"y\"]}\n"
                   "  daily_routine: {morning: \"x\"}\n"
                   "```\n"
                   "````\n\n")
        npc = NPC_SRC.replace("# 向導\n\n", "# 向導\n\n" + example, 1)
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("npcs/npc-guide.md:", joined)
        self.assertIn("fence marker must be at column 0", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_standalone_yaml_block_appears_when_is_converted(self):
        npc = NPC_SRC + "\n```yaml\nappears_when:\n  requires_flags: [\"flag_test_done\"]\n```\n"
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc, "quests/quest-test.md": QUEST_SRC})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        card = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        self.assertEqual(card["appears_when"], {"requires_flags": ["flag_test_done"]})

    def test_appears_when_invalid_position_and_conflict_are_refused(self):
        nested = NPC_SRC + "\n```yaml\nnotes:\n  appears_when:\n    requires_flags: [\"flag_test_done\"]\n```\n"
        conflict = NPC_SRC + ("\n```yaml\nappears_when:\n  requires_flags: [\"flag_test_done\"]\n```\n"
                              "\n```yaml\nappears_when:\n  requires_flags: [\"flag_other\"]\n```\n")
        for name, npc, needle in (("nested", nested, "only valid at the top level"),
                                  ("conflict", conflict, "appears_when fields disagree")):
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertIn(needle, text)
                self.assertFalse((root / "out").exists())

    def test_npc_markdown_body_is_preserved_in_extras(self):
        npc = NPC_SRC.replace("# 向導\n", "# 向導\n\n## 背景故事\n\n被遺忘的敘事段落。\n", 1)
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        extra = extras_of(self.out)["extra_fields"]["npcs/npc-guide.md"]
        self.assertIn("被遺忘的敘事段落", extra["markdown_body"])
        self.assertIn("## 背景故事", extra["markdown_body"])
        self.assertIn("markdown_body", text)

    def test_shared_yaml_alias_in_extras_is_refused_without_expansion(self):
        meta_text = yaml.safe_dump(README_META, allow_unicode=True, sort_keys=False).rstrip("\n")
        d = write_floor(self.floors)
        (d / "README.md").write_text(
            "---\n" + meta_text + "\nshared: &s [a, b]\ncopy_one: *s\ncopy_two: *s\n---\n" + README_BODY,
            encoding="utf-8")
        floor = cf.read_floor(d)
        joined = "\n".join(floor.differences)
        self.assertIn("shared YAML alias", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertNotIn("RecursionError", text)
        self.assertFalse(self.out.exists())

    def test_symlink_ancestor_of_out_is_refused_before_any_write(self):
        write_floor(self.floors)
        real = self.root / "real-output-parent"
        real.mkdir()
        link = self.root / "output-link"
        link.symlink_to(real)
        code, text = run("--floors", str(self.floors), "--out", str(link / "out"), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("symlink ancestor", text)
        self.assertFalse((real / "out").exists())
        self.assertEqual(list(real.glob(".cardinal-txn-*")), [])

    def test_pack_transaction_constructor_failure_cleans_created_directory(self):
        with mock.patch.object(cf.os, "open", side_effect=OSError("simulated open failure")):
            with self.assertRaises(OSError):
                cf.PackTransaction(self.root)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_keyboard_interrupt_after_old_move_restores_output(self):
        before = self._existing_output()
        real_replace = os.replace
        calls = {"n": 0}

        def interrupt_install(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 2:
                raise KeyboardInterrupt()
            return real_replace(*args, **kwargs)

        with mock.patch.object(cf.os, "replace", side_effect=interrupt_install):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_keyboard_interrupt_restore_failure_reports_backup_location(self):
        before = self._existing_output()
        real_replace = os.replace
        calls = {"n": 0}

        def interrupt_then_fail_restore(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 2:
                raise KeyboardInterrupt()
            if calls["n"] == 3:
                raise OSError("simulated restore failure")
            return real_replace(*args, **kwargs)

        with mock.patch.object(cf.os, "replace", side_effect=interrupt_then_fail_restore):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 2, text)
        self.assertTrue(backups, text)
        self.assertIn("safe restore failed", text)
        self.assertIn(str(backups[0]), text)
        self.assertEqual(digest(backups[0]), before)
        self.assertFalse(self.out.exists())

    def test_non_string_manifest_key_is_refused_at_yaml_parse(self):
        manifest = dict(MANIFEST)
        manifest[1] = "non-string-key"
        (self.floors.parent / "world-pack.yaml").write_text(
            yaml.safe_dump(manifest, allow_unicode=True), encoding="utf-8")
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("mapping keys must be strings", text)
        self.assertFalse(self.out.exists())


class TestRound12RawPolicy(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_quest_body_flags_must_be_subset_of_structured_set(self):
        superset = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                     'world_flags_set:\n  - "flag_test_done"\n  - "flag_extra"\n')
        extra = QUEST_SRC.replace("world_flag.flag_test_done = true",
                                  "world_flag.flag_test_done = true\nworld_flag.flag_extra = true")
        with self.subTest(kind="superset"):
            root = self.root / "superset"
            floors = make_repo(root / "repo")
            write_floor(floors, extra={"quests/quest-test.md": superset})
            code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
            self.assertEqual(code, 0, text)
            meta, _ = quest_of(root / "out/zones/floor-001/quests/quest-test.md")
            self.assertEqual(set(meta["flag_rules"]), {"flag_test_done", "flag_extra"})
        with self.subTest(kind="extra"):
            root = self.root / "extra"
            floors = make_repo(root / "repo")
            write_floor(floors, extra={"quests/quest-test.md": extra})
            code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
            self.assertEqual(code, 1, text)
            self.assertIn("quests/quest-test.md:", text)
            self.assertIn("is not declared in structured world_flags_set/flag_rules", text)
            self.assertFalse((root / "out").exists())

    def test_quest_body_only_flags_are_refused_when_any_comment_or_fence_marker_exists(self):
        snippets = {
            "html_comment": "\n<!-- note -->\n",
            "quote_fence": "\n> ```text\n> example\n> ```\n",
            "indented_fence": "\n  ~~~yaml\n  example: 1\n  ~~~\n",
            "list_fence": "\n- ```yaml\n  example: 1\n  ```\n",
            "numbered_fence": "\n1. ```yaml\n   example: 1\n   ```\n",
        }
        for name, addition in snippets.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '') + addition
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("quests/quest-test.md:", joined)
                self.assertTrue("quest body contains an HTML comment" in joined
                                or "quest fence marker must be at column 0" in joined, joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_npc_comment_and_misplaced_or_nested_fences_are_refused(self):
        cases = {
            "comment": NPC_SRC.replace("# 向導\n\n", "# 向導\n\n<!-- hidden:\n", 1),
            "indented_fence": NPC_SRC.replace("```yaml\n", "  ```yaml\n", 1),
            "quote_fence": NPC_SRC.replace("```yaml\n", "> ```yaml\n", 1),
            "nested_fence": NPC_SRC + "\n```yaml\nnote: 1\n```yaml\nx: 2\n```\n",
            "unclosed_fence": NPC_SRC + "\n```yaml\nnote: 1\n",
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md:", joined)
                self.assertTrue("refusing the file" in joined, joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_npc_duplicate_key_in_appears_when_block_refuses_file(self):
        npc = NPC_SRC + ("\n```yaml\nappears_when:\n  requires_flags: [\"flag_test_done\"]\n"
                         "appears_when:\n  requires_flags: [\"flag_other\"]\n```\n")
        write_floor(self.floors, extra={"npcs/npc-guide.md": npc})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn("npcs/npc-guide.md:", joined)
        self.assertIn("yaml block 2 does not parse", joined)
        self.assertIn("refusing the file", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_npc_cyclic_alias_is_refused_before_traversal(self):
        cases = {
            "block": NPC_SRC + "\n```yaml\nloop: &x\n  self: *x\n```\n",
            "frontmatter": NPC_SRC.replace('role: "測試向導"\n', 'role: "測試向導"\nloop: &x\n  self: *x\n'),
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md", joined)
                self.assertIn("cyclic YAML alias", joined)
                self.assertNotIn("RecursionError", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertNotIn("RecursionError", text)
                self.assertFalse((root / "out").exists())

    def test_first_rename_completed_then_interrupt_restores_old_output(self):
        before = self._existing_output()
        real_replace = os.replace
        calls = {"n": 0}

        def rename_then_interrupt(*args, **kwargs):
            calls["n"] += 1
            result = real_replace(*args, **kwargs)
            if calls["n"] == 1:
                raise KeyboardInterrupt()
            return result

        with mock.patch.object(cf.os, "replace", side_effect=rename_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_second_rename_completed_then_interrupt_reports_active_output_and_backup(self):
        before = self._existing_output()
        real_replace = os.replace
        calls = {"n": 0}

        def rename_then_interrupt(*args, **kwargs):
            calls["n"] += 1
            result = real_replace(*args, **kwargs)
            if calls["n"] == 2:
                raise KeyboardInterrupt()
            return result

        with mock.patch.object(cf.os, "replace", side_effect=rename_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 2, text)
        self.assertIn("new output is active at", text)
        self.assertTrue(backups, text)
        self.assertIn(str(backups[0]), text)
        self.assertEqual(digest(backups[0]), before)
        self.assertNotEqual(digest(self.out), before)

    def test_pack_transaction_second_open_failure_cleans_up(self):
        real_open = os.open
        calls = {"n": 0}

        def fail_third_open(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 3:
                raise OSError(24, "Too many open files")
            return real_open(*args, **kwargs)

        with mock.patch.object(cf.os, "open", side_effect=fail_third_open):
            with self.assertRaises(OSError):
                cf.PackTransaction(self.root)
        self.assertEqual(calls["n"], 3)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    @NEEDS_SDK
    def test_md_named_directory_is_refused_before_audit_too(self):
        d = write_floor(self.floors)
        (d / "quests" / "notes.md").mkdir(parents=True)
        (d / "quests" / "notes.md" / "child.txt").write_text("x\n", encoding="utf-8")
        code, text = run("--floors", str(self.floors), "--out", str(self.out),
                         "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 1, text)
        self.assertIn("quests/notes.md: a directory with a .md name", text)
        self.assertFalse(self.out.exists())

    def test_pack_transaction_cleanup_failure_reports_leftover(self):
        real_open = os.open
        real_rmdir = os.rmdir
        calls = {"n": 0}

        def fail_third_open(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 3:
                raise OSError(24, "Too many open files")
            return real_open(*args, **kwargs)

        def fail_pack_rmdir(path, *args, **kwargs):
            if os.fspath(path) == "pack":
                raise OSError(13, "simulated rmdir failure")
            return real_rmdir(path, *args, **kwargs)

        err = io.StringIO()
        with mock.patch.object(cf.os, "open", side_effect=fail_third_open), \
                mock.patch.object(cf.os, "rmdir", side_effect=fail_pack_rmdir), \
                contextlib.redirect_stderr(err):
            with self.assertRaises(OSError):
                cf.PackTransaction(self.root)
        self.assertIn("left at", err.getvalue())
        self.assertTrue(list(self.root.glob(".cardinal-txn-*")), err.getvalue())

    def test_md_named_directory_directly_under_quests_or_npcs_is_refused(self):
        for folder in ("quests", "npcs"):
            with self.subTest(folder=folder):
                root = self.root / folder
                floors = make_repo(root / "repo")
                d = write_floor(floors)
                (d / folder / "notes.md").mkdir(parents=True)
                (d / folder / "notes.md" / "child.txt").write_text("x\n", encoding="utf-8")
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertIn(f"{folder}/notes.md: a directory with a .md name", text)
                self.assertFalse((root / "out").exists())


class TestRound13StructuredOnlyFlags(Base):
    _load = TestSdkLoad._load

    @staticmethod
    def _without_body_assignment():
        return QUEST_SRC.replace("\nworld_flag.flag_test_done = true\n", "\n")

    @NEEDS_SDK
    def test_structured_only_quest_is_accepted_and_seed_flags_match(self):
        write_floor(self.floors, extra={"quests/quest-test.md": self._without_body_assignment()})
        code, text = run("--floors", str(self.floors), "--out", str(self.out),
                         "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        meta, body = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"], {"flag_test_done": {}})
        self.assertNotIn("world_flag.flag_test_done", body)
        zone, world, _ = self._load(self.out)
        self.assertEqual({f for quest in zone.quests for f in quest.flags}, {"flag_test_done"})
        self.assertIn("flag_test_done", world.allowed_flags)

    def test_structured_only_merges_existing_flag_rules_without_overwriting(self):
        quest = self._without_body_assignment().replace(
            'world_flags_set:\n  - "flag_test_done"\n',
            'world_flags_set:\n  - "flag_test_done"\n  - "flag_extra"\n'
            'flag_rules:\n  flag_extra: {requires_flags: [flag_test_done]}\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, body = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"], {"flag_extra": {"requires_flags": ["flag_test_done"]},
                                              "flag_test_done": {}})
        self.assertNotIn("world_flag.flag_test_done", body)

    def test_world_flags_set_true_mapping_is_accepted_false_or_non_boolean_refused(self):
        base = self._without_body_assignment()
        good = base.replace('world_flags_set:\n  - "flag_test_done"\n',
                            'world_flags_set:\n  flag_test_done: true\n')
        write_floor(self.floors, extra={"quests/quest-test.md": good})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, body = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"], {"flag_test_done": {}})
        self.assertNotIn("world_flag.flag_test_done", body)
        for name, value in (("false", "false"), ("text", '"yes"')):
            with self.subTest(value=name):
                root = self.root / f"flag-mapping-{name}"
                floors = make_repo(root / "repo")
                quest = base.replace('world_flags_set:\n  - "flag_test_done"\n',
                                     f'world_flags_set:\n  flag_test_done: {value}\n')
                write_floor(floors, extra={"quests/quest-test.md": quest})
                c, t = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(c, 1, t)
                self.assertIn("must be true", t)
                self.assertFalse((root / "out").exists())


class TestRound14SolReview(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_structured_match_but_body_ambiguity_still_refuses(self):
        cases = {
            "comment": (QUEST_SRC + "\n<!-- world_flag.flag_test_done = true -->\n",
                        "quest body contains an HTML comment"),
            "quoted_fence": (QUEST_SRC + "\n> ```yaml\n> world_flag.flag_test_done = true\n> ```\n",
                             "quest fence marker must be at column 0"),
            "broken_yaml": (QUEST_SRC + "\n```yaml\nbad: !!int nope\n```\n",
                            "yaml block 1 does not parse"),
        }
        for name, (quest, needle) in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("quests/quest-test.md:", joined)
                self.assertIn(needle, joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_yaml_nonstandard_collection_tags_are_refused(self):
        cases = {
            "omap_appears_when": NPC_SRC + ("\n```yaml\n!!omap\n"
                                            "- appears_when:\n"
                                            "    requires_flags: [\"flag_test_done\"]\n```\n"),
            "pairs_cycle": NPC_SRC + "\n```yaml\nbad: !!pairs\n- &loop [*loop]\n```\n",
            "set_tag": NPC_SRC + "\n```yaml\n!!set\n? a\n? b\n```\n",
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md:", joined)
                self.assertIn("does not parse", joined)
                self.assertIn("YAML tag", joined)
                self.assertNotIn("RecursionError", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertNotIn("RecursionError", text)
                self.assertFalse((root / "out").exists())

    def test_first_install_rename_then_interrupt_reports_new_output(self):
        write_floor(self.floors)
        real_replace = os.replace
        calls = {"n": 0}

        def rename_then_interrupt(*args, **kwargs):
            calls["n"] += 1
            result = real_replace(*args, **kwargs)
            if calls["n"] == 1:
                raise KeyboardInterrupt()
            return result

        with mock.patch.object(cf.os, "replace", side_effect=rename_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("new output is active at", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertTrue(self.out.is_dir())
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_backup_cleanup_interrupt_reports_active_output_and_partial_backup(self):
        before = self._existing_output()
        real_delete = cf._delete_tree_fd

        def delete_then_interrupt(fd):
            real_delete(fd)
            raise KeyboardInterrupt()

        with mock.patch.object(cf, "_delete_tree_fd", side_effect=delete_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 2, text)
        self.assertIn("new output is active at", text)
        self.assertIn("backup may be partially removed", text)
        self.assertTrue(backups, text)
        self.assertIn(str(backups[0]), text)
        self.assertNotEqual(digest(self.out), before)

    def test_structured_flag_absent_from_body_is_declared_via_flag_rules(self):
        quest = QUEST_SRC.replace('title_zh: "測試的委託"', 'title_zh: "關於 flag_extra 的測試"')
        quest = quest.replace('world_flags_set:\n  - "flag_test_done"\n',
                              'world_flags_set:\n  - "flag_test_done"\n  - "flag_extra"\n')
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        meta, body = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(set(meta["flag_rules"]), {"flag_test_done", "flag_extra"})
        self.assertNotIn("world_flag.flag_extra", body)

    def test_yaml_parse_error_keeps_parser_line(self):
        quest = QUEST_SRC + "\n```yaml\nfirst: 1\nfirst: 2\n```\n"
        expected = max(i for i, line in enumerate(quest.splitlines(), 1) if line == "first: 2")
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{expected}:", joined)
        self.assertIn(f"at line {expected}", joined)
        self.assertIn("duplicate key", joined)

    def test_non_utf8_npc_filename_is_refused_with_escaping(self):
        d = write_floor(self.floors)
        directory = d / "npcs"
        directory.mkdir()
        raw = os.fsencode(str(directory)) + b"/npc-\xff.md"
        fd = os.open(raw, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
        try:
            os.write(fd, b"# invalid name\n")
        finally:
            os.close(fd)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("not valid UTF-8", text)
        self.assertIn("\\udcff", text)
        self.assertFalse(self.out.exists())


class TestRound15JsonYamlAndCommitState(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_body_flag_without_structured_flags_is_refused_at_body_line(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
        quest = quest.replace("\nworld_flag.flag_test_done = true\n", "\n")
        quest = quest.replace("寫入 `flag_test_done`。",
                              "```yaml\nnote: world_flag.flag_test_done = true\n```")
        body_line = next(i for i, line in enumerate(quest.splitlines(), 1)
                         if "world_flag.flag_test_done = true" in line)
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{body_line}:", joined)
        self.assertIn("quest has no structured world_flags_set/flag_rules", joined)
        self.assertIn("add world_flags_set", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_json_incompatible_yaml_values_are_refused_with_node_position(self):
        cases = {
            "nan": ("value: .nan", "quote it"),
            "overflow": ("value: 1.0e+999", "float must be finite"),
            "integer_key": ("1: value", "mapping keys must be strings"),
            "surrogate": ('value: "\\ud800"', "string is not valid UTF-8"),
        }
        for name, (block, needle) in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                npc = NPC_SRC + f"\n```yaml\n{block}\n```\n"
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md:", joined)
                self.assertIn(needle, joined)
                self.assertIn("at line ", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_transaction_root_rmdir_interrupt_reports_active_output_and_removed_backup(self):
        before = self._existing_output()
        real_rmdir = os.rmdir

        def rmdir_then_interrupt(path, *args, **kwargs):
            result = real_rmdir(path, *args, **kwargs)
            if isinstance(path, str) and path.startswith(".cardinal-txn-"):
                raise KeyboardInterrupt()
            return result

        with mock.patch.object(cf.os, "rmdir", side_effect=rmdir_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn("new output is active at", text)
        self.assertIn("old-output backup was removed", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertNotEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_yaml_error_line_uses_original_newline_positions(self):
        data, error = cf.parse_yaml_diag("a: 1\u2028b: 2\nb: 3\n")
        self.assertIsNone(data)
        self.assertIn("at line 2", error)

    def test_declaration_line_uses_alias_use_position_not_rule_value_alias(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                  'flag_alias: &f "flag_extra"\nworld_flags_set:\n'
                                  '  - "flag_test_done"\n  - *f\n')
        front, _ = cf.split_frontmatter(quest)
        alias_line = next(i for i, line in enumerate(quest.splitlines(), 1) if line.strip() == "- *f")
        anchor_line = next(i for i, line in enumerate(quest.splitlines(), 1) if "flag_alias" in line)
        self.assertEqual(cf._flag_declaration_line(front, "flag_extra", True), alias_line)
        self.assertNotEqual(alias_line, anchor_line)

        rules_quest = ('---\n'
                       'quest_id: "q"\n'
                       'flag_rules:\n'
                       '  &r flag_extra:\n'
                       '    trigger: *r\n'
                       '---\n')
        rules_front, _ = cf.split_frontmatter(rules_quest)
        key_line = next(i for i, line in enumerate(rules_quest.splitlines(), 1)
                        if line.strip().startswith("&r flag_extra:"))
        value_alias_line = next(i for i, line in enumerate(rules_quest.splitlines(), 1)
                                if line.strip() == "trigger: *r")
        self.assertEqual(cf._flag_declaration_line(rules_front, "flag_extra", False), key_line)
        self.assertNotEqual(key_line, value_alias_line)


class TestRound16StructuredOnlyFlags(Base):
    def _import_builtin_print(self):
        import builtins
        return builtins.print

    def _run_with_print_interrupt(self, marker, *argv):
        real_print = self._import_builtin_print()

        def interrupt_print(*args, **kwargs):
            if args and marker in str(args[0]):
                raise KeyboardInterrupt()
            return real_print(*args, **kwargs)

        with mock.patch.object(cf, "print", side_effect=interrupt_print, create=True):
            return run(*argv)

    def test_body_declaration_without_structured_flags_is_refused_at_body_line(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
        quest = quest.replace("\nworld_flag.flag_test_done = true\n", "\n")
        quest = quest.replace("寫入 `flag_test_done`。", "範例：world_flag.flag_test_done = true")
        body_line = next(i for i, line in enumerate(quest.splitlines(), 1)
                         if "world_flag.flag_test_done = true" in line)
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{body_line}:", joined)
        self.assertIn("has no structured world_flags_set/flag_rules", joined)
        self.assertIn("add world_flags_set", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())

    def test_empty_structured_fields_cannot_be_overridden_by_body_flags(self):
        for name, decl in (("empty_list", 'world_flags_set: []\n'), ("empty_rules", 'flag_rules: {}\n')):
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', decl)
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("quests/quest-test.md:", joined)
                self.assertIn("is not declared in structured world_flags_set/flag_rules", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_html_pre_code_and_details_wrapping_persona_or_appears_when_are_refused(self):
        cases = {
            "pre_persona": NPC_SRC.replace("```yaml\npersona:", "<pre>\n```yaml\npersona:", 1) + "\n</pre>\n",
            "code_persona": NPC_SRC.replace("```yaml\npersona:", "<code>\n```yaml\npersona:", 1)
                            + "\n</code>\n",
            "details_appears": NPC_SRC + ("\n<details>\n```yaml\nappears_when:\n"
                                          "  requires_flags: [\"flag_test_done\"]\n```\n</details>\n"),
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md:", joined)
                self.assertIn("raw HTML tag", joined)
                self.assertIn("column-0 ```yaml block", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_commit_return_then_interrupt_during_no_audit_summary(self):
        write_floor(self.floors)
        code, text = self._run_with_print_interrupt("Seed audit: not run",
                                                    "--floors", str(self.floors), "--out", str(self.out),
                                                    "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("there is no old-output backup", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertTrue(self.out.is_dir())

    @NEEDS_SDK
    def test_commit_return_then_interrupt_during_audit_summary(self):
        write_floor(self.floors)
        code, text = self._run_with_print_interrupt("Seed audit (strict): passed",
                                                    "--floors", str(self.floors), "--out", str(self.out),
                                                    "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("there is no old-output backup", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertTrue(self.out.is_dir())


class TestRound17YamlCoreAndState(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_npc_processing_instruction_tags_wrapping_persona_or_appears_when_are_refused(self):
        cases = {
            "pi_persona": NPC_SRC.replace("```yaml\npersona:",
                                          "<?xml version=\"1.0\"?>\n```yaml\npersona:", 1),
            "pi_appears": NPC_SRC + ("\n<?php\n```yaml\nappears_when:\n"
                                     "  requires_flags: [\"flag_test_done\"]\n```\n?>\n"),
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn("npcs/npc-guide.md:", joined)
                self.assertIn("raw HTML tag", joined)
                self.assertIn("column-0 ```yaml block", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_yaml_core_boolean_spelling_is_required_even_with_yaml12_directive(self):
        for value in ("yes", "on", "True", "FALSE"):
            with self.subTest(value=value):
                root = self.root / f"front-{value}"
                floors = make_repo(root / "repo")
                quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                          f'world_flags_set:\n  flag_test_done: {value}\n')
                write_floor(floors, extra={"quests/quest-test.md": quest})
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertIn("would be parsed as tag:yaml.org,2002:bool", text)
                self.assertIn("quote it", text)
                self.assertIn("at line ", text)
                self.assertFalse((root / "out").exists())
        root = self.root / "yaml12"
        floors = make_repo(root / "repo")
        quest = QUEST_SRC + ("\n```yaml\n%YAML 1.2\n---\nworld_flags_set:\n"
                             "  flag_test_done: yes\n```\n")
        write_floor(floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertIn("would be parsed as tag:yaml.org,2002:bool", text)
        self.assertIn("quote it", text)
        self.assertFalse((root / "out").exists())

    def test_yaml_core_schema_rejects_legacy_numeric_and_null_spellings(self):
        bad = {
            "hex": "x: 0x10", "old_octal": "x: 0123",
            "sexagesimal": "x: 1:20", "inf": "x: .inf", "nan": "x: .nan",
            "upper_null": "x: Null", "explicit_bool": "x: !!bool yes",
            "explicit_int": "x: !!int 0x10", "explicit_float": "x: !!float .inf",
        }
        for name, text in bad.items():
            with self.subTest(bad=name):
                data, error = cf.parse_yaml_diag(text)
                self.assertIsNone(data, name)
                self.assertIn("at line 1", error)
        good = {
            "true": "x: true", "false": "x: false", "null": "x: null", "tilde": "x: ~",
            "empty": "x:", "zero": "x: 0", "int": "x: -12", "float": "x: 1.5",
            "exp": "x: 1e3", "point_float": "x: .5",
        }
        for name, text in good.items():
            with self.subTest(good=name):
                data, error = cf.parse_yaml_diag(text)
                self.assertIsNone(error, (name, error))
                self.assertIn("x", data)

    def test_commit_just_returned_then_interrupt_reads_transaction_state(self):
        before = self._existing_output()
        real_commit = cf.PackTransaction.commit

        def commit_then_interrupt(transaction, *args, **kwargs):
            result = real_commit(transaction, *args, **kwargs)
            raise KeyboardInterrupt()

        with mock.patch.object(cf.PackTransaction, "commit", new=commit_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("old-output backup was removed", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertNotEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_commit_just_returned_then_interrupt_first_install(self):
        write_floor(self.floors)
        real_commit = cf.PackTransaction.commit

        def commit_then_interrupt(transaction, *args, **kwargs):
            result = real_commit(transaction, *args, **kwargs)
            raise KeyboardInterrupt()

        with mock.patch.object(cf.PackTransaction, "commit", new=commit_then_interrupt):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("there is no old-output backup", text)
        self.assertTrue(self.out.is_dir())

    def test_duplicate_flag_key_via_alias_reports_alias_use_line(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                  'flag_rules:\n  &f flag_extra: {}\n  *f: {}\n')
        alias_line = next(i for i, line in enumerate(quest.splitlines(), 1) if line.strip().startswith("*f:"))
        anchor_line = next(i for i, line in enumerate(quest.splitlines(), 1) if "&f flag_extra" in line)
        self.assertNotEqual(alias_line, anchor_line)
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{alias_line}:", joined)
        self.assertIn(f"duplicate key 'flag_extra'", joined)
        self.assertIn("at line ", joined)


class TestRound18ExplicitTagsAndStepInterrupts(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_all_explicit_yaml_tags_are_refused(self):
        samples = {
            "non_specific": 'x: ! "true"',
            "str": "x: !!str hello",
            "bool": "x: !!bool true",
            "int": "x: !!int 1",
            "local": "x: !foo bar",
        }
        for name, text in samples.items():
            with self.subTest(kind=name):
                data, error = cf.parse_yaml_diag(text)
                self.assertIsNone(data, name)
                self.assertIn("explicit YAML tag", error)
                self.assertIn("at line 1", error)

    def test_legacy_plain_scalars_refused_in_flag_and_npc_does_not_know_entries(self):
        cases = {
            "non_specific_tag": '! "true"',
            "underscore_float": "1_0.0",
            "trailing_underscore_float": "1.0_0",
            "mixed_underscore_float": "1_.2e+3",
            "timestamp": "2026-12-19",
            "merge": "<<",
        }
        for index, (name, value) in enumerate(cases.items()):
            with self.subTest(kind=name):
                root = self.root / f"case-{index}-{name}"
                floors = make_repo(root / "repo")
                quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                          f'world_flags_set:\n  flag_test_done: {value}\n')
                write_floor(floors, extra={"quests/quest-test.md": quest})
                c, t = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(c, 1, (name, t))
                self.assertIn("explicit YAML tag" if value.startswith("!") else "quote it", t)
                self.assertIn("at line ", t)
                root2 = self.root / f"npc-{index}-{name}"
                floors2 = make_repo(root2 / "repo")
                npc = NPC_SRC.replace('      - "不知道地下迷宮的秘密"', f"      - {value}")
                write_floor(floors2, extra={"npcs/npc-guide.md": npc})
                c2, t2 = run("--floors", str(floors2), "--out", str(root2 / "out"), "--no-audit")
                self.assertEqual(c2, 1, (name, t2))
                if value.startswith("!"):
                    expected_npc = "explicit YAML tag"
                elif name == "merge":
                    expected_npc = "raw HTML tag"
                else:
                    expected_npc = "quote it"
                self.assertIn(expected_npc, t2)
                if name == "merge":
                    self.assertIn("npcs/npc-guide.md:", t2)
                else:
                    self.assertIn("at line ", t2)

    def test_quoted_legacy_scalars_are_accepted_as_strings(self):
        for index, value in enumerate(("1_0.0", "1.0_0", "1_.2e+3", "2026-12-19")):
            with self.subTest(value=value):
                root = self.root / f"quoted-{index}"
                floors = make_repo(root / "repo")
                npc = NPC_SRC.replace('      - "不知道地下迷宮的秘密"', f'      - "{value}"')
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                c, t = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(c, 0, (value, t))
                card = card_of(root / "out/zones/floor-001/npcs/npc-guide.md")
                self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], [value])
        parsed, error = cf.parse_yaml_diag('x: "<<"')
        self.assertIsNone(error)
        self.assertEqual(parsed, {"x": "<<"})
        root = self.root / "quoted-flag"
        floors = make_repo(root / "repo")
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                  'flag_rules:\n  "true": {}\n')
        quest = quest.replace("\nworld_flag.flag_test_done = true\n", "\n")
        write_floor(floors, extra={"quests/quest-test.md": quest})
        c, t = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
        self.assertEqual(c, 0, t)
        meta, _ = quest_of(root / "out/zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"], {"true": {}})

    def test_rename_before_state_update_interrupt_recovers_from_inode(self):
        before = self._existing_output()

        def interrupt_mark(transaction, out, had_backup, status=None):
            raise KeyboardInterrupt()

        with mock.patch.object(cf.PackTransaction, "_mark_installed", new=interrupt_mark):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("old-output backup remains at", text)
        self.assertNotIn("unchanged or restored", text)
        self.assertNotEqual(digest(self.out), before)
        self.assertTrue(backups, text)
        self.assertEqual(digest(backups[0]), before)

    def test_backup_status_update_interrupt_reports_removed_backup(self):
        before = self._existing_output()

        def interrupt_status(transaction, status):
            raise KeyboardInterrupt()

        with mock.patch.object(cf.PackTransaction, "_update_backup_status", new=interrupt_status):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        self.assertEqual(code, 130, text)
        self.assertIn("new output is active at", text)
        self.assertIn("old-output backup was removed", text)
        self.assertNotEqual(digest(self.out), before)
        self.assertEqual(list(self.root.glob(".cardinal-txn-*")), [])

    def test_duplicate_key_multiple_aliases_reports_first_duplicate_line(self):
        quest = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n',
                                  'flag_rules:\n  &f flag_extra: {}\n  *f: {}\n  *f: {}\n')
        alias_lines = [i for i, line in enumerate(quest.splitlines(), 1) if line.strip().startswith("*f:")]
        self.assertEqual(len(alias_lines), 2)
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{alias_lines[0]}:", joined)
        self.assertNotIn(f"quests/quest-test.md:{alias_lines[1]}:", joined)


class TestRound19QuestBodyFieldsAndRecovery(Base):
    def _existing_output(self):
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        return digest(self.out)

    def test_quest_body_yaml_top_level_semantic_fields_are_refused_with_line(self):
        blocks = {
            "flag_rules": "flag_rules:\n  flag_extra:\n    requires_flags: [flag_test_done]",
            "world_flags_set": "world_flags_set: [flag_extra]",
            "requires_flags": "requires_flags: [flag_test_done]",
            "type": "type: side_story",
        }
        for name, block in blocks.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                quest = QUEST_SRC + "\n```yaml\n" + block + "\n```\n"
                key_line = next(i for i, line in enumerate(quest.splitlines(), 1)
                                if i > len(QUEST_SRC.splitlines()) and line.strip().startswith(f"{name}:"))
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(f"quests/quest-test.md:{key_line}:", joined)
                self.assertIn(f"quest body YAML block defines quest field '{name}'", joined)
                if name == "requires_flags":
                    self.assertIn("move it under flag_rules.<flag-name>.requires_flags", joined)
                else:
                    self.assertIn("move it to frontmatter", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_quest_body_yaml_without_reserved_top_level_keys_is_allowed(self):
        quest = QUEST_SRC + "\n```yaml\nnotes:\n  heading: \"note\"\n  items: [a, b]\n```\n"
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)

    def test_npc_raw_html_tag_inside_and_outside_yaml_fence_is_refused(self):
        cases = {
            "inside_fence": NPC_SRC.replace('- "不知道地下迷宮的秘密"', '- "<未知>"'),
            "outside_fence": NPC_SRC.replace("# 向導\n\n", "# 向導\n\n<details>背景</details>\n\n", 1),
        }
        for name, npc in cases.items():
            with self.subTest(kind=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                target = "<未知>" if name == "inside_fence" else "<details>"
                line = next(i for i, l in enumerate(npc.splitlines(), 1) if target in l)
                write_floor(floors, extra={"npcs/npc-guide.md": npc})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(f"npcs/npc-guide.md:{line}:", joined)
                self.assertIn("raw HTML tag", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_interrupt_during_restore_reports_backup_path(self):
        before = self._existing_output()
        real_replace = os.replace
        calls = {"n": 0}

        def interrupt_restore(*args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 2:
                raise KeyboardInterrupt()
            return real_replace(*args, **kwargs)

        with mock.patch.object(cf, "_fd_marker", return_value=False), \
                mock.patch.object(cf.os, "replace", side_effect=interrupt_restore):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 130, text)
        self.assertTrue(backups, text)
        self.assertIn("old output remains at backup", text)
        self.assertIn(str(backups[0]), text)
        self.assertNotIn("unchanged or restored", text)
        self.assertFalse(self.out.exists())
        self.assertEqual(digest(backups[0]), before)

    def test_long_legacy_scalar_diagnostic_keeps_quote_hint_before_limited_preview(self):
        value = "0x" + "f" * 500
        data, error = cf.parse_yaml_diag(f"x: {value}\n")
        self.assertIsNone(data)
        self.assertIn("若要字串請加引號", error)
        self.assertIn("quote it", error)
        self.assertIn("unquoted scalar", error)
        self.assertLess(error.index("若要字串請加引號"), error.index("unquoted scalar"))
        self.assertIn("...", error)
        self.assertLess(len(error), 400)


class TestRound20RuleFieldsAndNumericScalars(Base):
    def test_misplaced_rule_subfields_are_refused_with_flag_rules_target(self):
        values = {"requires_flags": "  - flag_test_done", "excludes_flags": "  - flag_other",
                  "phases": "  - morning", "npc_present": "  - npc-guide", "trigger": "  \"條件\""}
        cases = []
        for key, value in values.items():
            quest = QUEST_SRC.replace("prerequisites:\n", f"{key}:\n{value}\nprerequisites:\n", 1)
            cases.append((key, quest, key))
        cases.append(("nested", QUEST_SRC.replace(
            "prerequisites:\n", "custom:\n  requires_flags: [flag_test_done]\nprerequisites:\n", 1),
            "requires_flags"))
        for name, quest, key in cases:
            with self.subTest(case=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                line = next(i for i, l in enumerate(quest.splitlines(), 1) if l.strip().startswith(f"{key}:"))
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(f"quests/quest-test.md:{line}: quest frontmatter defines rule field '{key}'", joined)
                self.assertIn(f"move it under flag_rules.<flag-name>.{key}", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def _rewritten_rule_quest(self):
        quest = QUEST_SRC.replace(
            'world_flags_set:\n  - "flag_test_done"\n',
            'world_flags_set:\n  - "flag_test_done"\n  - "flag_other"\n'
            'flag_rules:\n  flag_test_done:\n    requires_flags: ["flag_other"]\n')
        return quest.replace("world_flag.flag_test_done = true\n",
                             "world_flag.flag_test_done = true\nworld_flag.flag_other = true\n")

    @NEEDS_SDK
    def test_rule_rewritten_under_flag_rules_is_accepted_and_loaded_by_seed(self):
        write_floor(self.floors, extra={"quests/quest-test.md": self._rewritten_rule_quest()})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        meta, _ = quest_of(self.out / "zones/floor-001/quests/quest-test.md")
        self.assertEqual(meta["flag_rules"]["flag_test_done"]["requires_flags"], ["flag_other"])
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        for src in srcs:
            if src not in sys.path:
                sys.path.insert(0, src)
        from theseed.fs import PackRoot
        from theseed.pack import load_zone
        from theseed.world import World
        with PackRoot.open(str(self.out)) as root:
            zone = load_zone(root, "zones/floor-001")
        world = World(zone)
        self.assertEqual(world.rules["flag_test_done"]["requires_flags"], ["flag_other"])

    def test_numeric_looking_plain_scalars_must_match_core_spellings(self):
        for value in ("08", "09", "007", "1e", "+.5", "1__0"):
            with self.subTest(value=value):
                data, error = cf.parse_yaml_diag(f"v: {value}\n")
                self.assertIsNone(data)
                self.assertIn("若要字串請加引號", error)
                self.assertIn("quote it", error)
                parsed, quote_error = cf.parse_yaml_diag(f'v: "{value}"\n')
                self.assertIsNone(quote_error)
                self.assertEqual(parsed, {"v": value})
        for value, expected in (("0", 0), ("8", 8), ("-12", -12), ("1.5", 1.5), ("1e3", 1000.0), ("true", True)):
            with self.subTest(valid=value):
                parsed, error = cf.parse_yaml_diag(f"v: {value}\n")
                self.assertIsNone(error)
                self.assertEqual(parsed, {"v": expected})

    def test_interrupt_status_keeps_backup_path_and_error_when_inode_check_fails(self):
        import errno
        txn = cf.PackTransaction(self.root, create_staging=False)
        try:
            txn._commit_context = (self.out, True, (12345, 67890))
            txn._commit_state = None
            real_stat = os.stat

            def eio_on_backup(path, *args, **kwargs):
                if path == "old":
                    raise OSError(errno.EIO, "Input/output error")
                return real_stat(path, *args, **kwargs)

            with mock.patch.object(cf.os, "stat", side_effect=eio_on_backup):
                status = txn.interrupt_status()
            self.assertIn("cannot be verified", status)
            self.assertIn(str(txn.backup_path), status)
            self.assertIn("Input/output error", status)
            self.assertNotIn("both missing", status)
        finally:
            txn._close_fds()


class TestRound21NestedQuestFieldsNumericAndInodeErrors(Base):
    def test_nested_body_yaml_quest_fields_are_refused_with_key_line(self):
        base_lines = len(QUEST_SRC.splitlines())
        cases = {
            "mapping": ("notes:\n  requires_flags: [flag_test_done]", "requires_flags", True),
            "sequence": ("notes:\n  - excludes_flags: [flag_other]", "excludes_flags", True),
            "root_sequence": ("- phases: [morning]", "phases", True),
            "nested_field": ("notes:\n  inner:\n    world_flags_set: [flag_extra]", "world_flags_set", False),
        }
        for name, (block, key, is_rule) in cases.items():
            with self.subTest(case=name):
                root = self.root / name
                floors = make_repo(root / "repo")
                quest = QUEST_SRC + "\n```yaml\n" + block + "\n```\n"
                line = next(i for i, l in enumerate(quest.splitlines(), 1)
                            if i > base_lines and f"{key}:" in l)
                write_floor(floors, extra={"quests/quest-test.md": quest})
                floor = cf.read_floor(floors / "floor-001")
                joined = "\n".join(floor.differences)
                self.assertIn(f"quests/quest-test.md:{line}: quest body YAML block defines quest field '{key}'",
                              joined)
                if is_rule:
                    self.assertIn(f"move it under flag_rules.<flag-name>.{key} in frontmatter", joined)
                else:
                    self.assertIn("move it to frontmatter", joined)
                code, text = run("--floors", str(floors), "--out", str(root / "out"), "--no-audit")
                self.assertEqual(code, 1, text)
                self.assertFalse((root / "out").exists())

    def test_numeric_variants_are_refused_and_quoted_values_are_strings(self):
        for value in ("1,000", "１２３", "1e−3", "١٢٣", "−12"):
            with self.subTest(value=value):
                data, error = cf.parse_yaml_diag(f"v: {value}\n")
                self.assertIsNone(data)
                self.assertIn("若要字串請加引號", error)
                self.assertIn("quote it", error)
                parsed, quote_error = cf.parse_yaml_diag(f'v: "{value}"\n')
                self.assertIsNone(quote_error)
                self.assertEqual(parsed, {"v": value})
        parsed, error = cf.parse_yaml_diag("v: 1e3\n")
        self.assertIsNone(error)
        self.assertEqual(parsed, {"v": 1000.0})

    def test_first_install_inode_query_eio_is_not_reported_as_not_created(self):
        import errno
        write_floor(self.floors)
        state = {"after_rename": False}
        real_stat = os.stat

        def interrupt_mark(transaction, out, had_backup, status=None):
            state["after_rename"] = True
            raise KeyboardInterrupt()

        def eio_after_rename(path, *args, **kwargs):
            if state["after_rename"] and path == self.out.name and kwargs.get("dir_fd") is not None:
                raise OSError(errno.EIO, "Input/output error")
            return real_stat(path, *args, **kwargs)

        with mock.patch.object(cf.PackTransaction, "_mark_installed", new=interrupt_mark), \
                mock.patch.object(cf.os, "stat", side_effect=eio_after_rename):
            code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 2, text)
        self.assertIn(str(self.out), text)
        self.assertIn("cannot be verified", text)
        self.assertIn("Input/output error", text)
        self.assertNotIn("was not created", text)

    def test_backup_cleanup_final_stat_eio_is_not_success(self):
        import errno
        write_floor(self.floors)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        (self.floors / "floor-001" / "extra.txt").write_text("new content\n", encoding="utf-8")
        real_stat = os.stat
        calls = {"old": 0}

        def eio_on_final_old_stat(path, *args, **kwargs):
            if path == "old" and kwargs.get("dir_fd") is not None:
                calls["old"] += 1
                if calls["old"] == 3:
                    raise OSError(errno.EIO, "Input/output error")
            return real_stat(path, *args, **kwargs)

        with mock.patch.object(cf.os, "stat", side_effect=eio_on_final_old_stat):
            code, text = run("--floors", str(self.floors), "--out", str(self.out),
                             "--force", "--no-audit")
        backups = list(self.root.glob(".cardinal-txn-*/old"))
        self.assertEqual(code, 0, text)
        self.assertTrue(backups, text)
        self.assertIn("warning:", text)
        self.assertIn("cannot be verified", text)
        self.assertIn(str(backups[0]), text)
        self.assertIn("Input/output error", text)
        self.assertNotIn("old-output backup was removed", text)


class TestRound22NarrowRecursiveBodyCheck(Base):
    def test_nested_general_task_fields_are_accepted(self):
        block = ("quest_state_machine:\n"
                 "  quest_id: \"quest-f024-late-rivets\"\n"
                 "  zone_id: \"floor-001-test\"\n"
                 "  recommended_level: 5\n"
                 "  prerequisites: [\"向導對話\"]\n"
                 "  states:\n"
                 "    - {id: \"S0\", type: \"side_story\", title: \"開始\"}\n"
                 "persona:\n"
                 "  name_zh: \"奧托\"\n")
        quest = QUEST_SRC + "\n```yaml\n" + block + "```\n"
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertEqual(floor.differences, [])
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)

    def test_nested_rule_subfield_is_still_refused(self):
        quest = QUEST_SRC + ("\n```yaml\nnotes:\n  requires_flags: [flag_test_done]\n```\n")
        base_lines = len(QUEST_SRC.splitlines())
        line = next(i for i, l in enumerate(quest.splitlines(), 1)
                    if i > base_lines and "requires_flags:" in l)
        write_floor(self.floors, extra={"quests/quest-test.md": quest})
        floor = cf.read_floor(self.floors / "floor-001")
        joined = "\n".join(floor.differences)
        self.assertIn(f"quests/quest-test.md:{line}: quest body YAML block defines quest field 'requires_flags'",
                      joined)
        self.assertIn("move it under flag_rules.<flag-name>.requires_flags in frontmatter", joined)
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertFalse(self.out.exists())


@unittest.skipUnless(cf.HAVE_DIR_FD, "no directory descriptors here")
class TestListingADescriptor(Base):
    def test_a_directory_is_listed_from_its_start_wherever_the_descriptor_stands(self):
        """The staging descriptor is listed more than once; a listing that began where the last stopped would be empty."""
        (self.root / "d").mkdir()
        for name in "abc":
            (self.root / "d" / name).touch()
        fd = os.open(self.root / "d", os.O_RDONLY | os.O_DIRECTORY)
        try:
            with os.scandir(fd) as shares_the_position:             # (going back to the start only when it is closed)
                next(shares_the_position)
                self.assertNotEqual(os.lseek(fd, 0, os.SEEK_CUR), 0)
                self.assertEqual(cf._list_dir_fd(fd), ["a", "b", "c"])
        finally:
            os.close(fd)


class TestTildeFences(Base):
    """~~~yaml is the same fence as ```yaml, in cards and in quests."""

    def test_a_card_and_a_quest_body_with_tilde_fences(self):
        card = NPC_SRC.replace("```", "~~~")
        self.assertIn("~~~yaml", card)
        quest = QUEST_SRC + "\n~~~yaml\nstate_machine: {start: S0}\n~~~\n"
        write_floor(self.floors, extra={"npcs/npc-guide.md": card, "quests/quest-test.md": quest})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        with_tildes = card_of(self.out / "zones/floor-001/npcs/npc-guide.md")
        (self.floors / "floor-001/npcs/npc-guide.md").write_text(NPC_SRC, encoding="utf-8")
        run("--floors", str(self.floors), "--out", str(self.root / "b"), "--no-audit")
        self.assertEqual(with_tildes, card_of(self.root / "b/zones/floor-001/npcs/npc-guide.md"))

    def test_the_marks_must_match_and_the_rules_inside_a_block_still_hold(self):
        cases = {
            "other_mark": ("npcs/npc-guide.md", NPC_SRC.replace("```yaml", "~~~yaml"),
                           "nested or misplaced fence marker inside a ~~~yaml block"),
            "unclosed": ("quests/quest-test.md", QUEST_SRC + "\n~~~yaml\na: 1\n", "unclosed ~~~yaml block"),
            "unclosed_backticks": ("quests/quest-test.md", QUEST_SRC + "\n```yaml\na: 1\n", "unclosed ```yaml block"),
            "not_yaml": ("quests/quest-test.md", QUEST_SRC + "\n~~~text\na\n~~~\n",
                         "must be at column 0 as a ```yaml or ~~~yaml block opener"),
            "no_block": ("npcs/npc-guide.md", "---\nname_zh: 向導\n---\n", "must contain a ```yaml or ~~~yaml block"),
            "rule_field": ("quests/quest-test.md", QUEST_SRC + "\n~~~yaml\nx: {requires_flags: [a]}\n~~~\n",
                           "quest body YAML block defines quest field 'requires_flags'"),
        }
        for name, (rel, source, message) in cases.items():
            with self.subTest(kind=name):
                floors = make_repo(self.root / name / "repo")
                write_floor(floors, extra={rel: source})
                self.assertIn(message, "\n".join(cf.read_floor(floors / "floor-001").differences))


class TestNpcDocuments(Base):
    """A file in npcs/ that is about the residents and is not one of them."""

    TIMETABLE = "---\nfloor: 1\ndoc_id: \"schedules\"\n---\n\n# 日程表\n\n| 時段 | 位置 |\n|---|---|\n| 早上 | 橋頭 |\n"

    def test_a_timetable_is_kept_and_is_no_card(self):
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "npcs/schedules.md": self.TIMETABLE})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 0, text)
        self.assertIn("npcs/schedules.md: not an NPC card", text)
        self.assertEqual([p.name for p in (self.out / "zones/floor-001/npcs").iterdir()], ["npc-guide.md"])
        kept = extras_of(self.out)["extra_fields"]["npcs/schedules.md"]
        self.assertEqual(kept["frontmatter"], {"floor": 1, "doc_id": "schedules"})
        self.assertIn("| 早上 | 橋頭 |", kept["markdown_body"])

    def test_a_key_that_only_ends_alike_is_none_of_a_cards(self):
        text = self.TIMETABLE + "\n```yaml\ngroup-persona: {members: 4}\nnote: \"persona: 見各人的卡\"\n```\n"
        write_floor(self.floors, extra={"npcs/npc-guide.md": NPC_SRC, "npcs/schedules.md": text})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertEqual(floor.differences, [])
        self.assertEqual(list(floor.generated_npcs), ["npcs/npc-guide.md"])

    def test_a_card_that_lost_something_is_still_refused(self):
        cases = {
            "only_a_name": "---\nname_zh: \"向導\"\n---\n\n# 向導\n",
            "only_a_role": "---\nrole: \"向導\"\n---\n\n# 向導\n",
            "only_a_persona": "---\nfloor: 1\n---\n\n```yaml\npersona:\n  speech_style: \"短\"\n```\n",
            "a_persona_in_braces": "---\nfloor: 1\n---\n\n```yaml\n{persona: {speech_style: \"短\"}}\n```\n",
            "a_persona_spelt_out": "---\nfloor: 1\n---\n\n```yaml\n\"pers\\u006fna\": {speech_style: \"短\"}\n```\n",
            "a_persona_further_in": "---\nfloor: 1\n---\n\n```yaml\npeople: [{persona: {values: [\"快\"]}}]\n```\n",
            "a_role_in_a_block": "---\nfloor: 1\n---\n\n```yaml\nrole: \"向導\"\n```\n",
            "a_misspelt_persona": "---\nfloor: 1\n---\n\n```yaml\npersoan: {values: [\"快\"]}\ndaily_routine: {morning: \"橋頭\"}\n```\n",
            "a_synonym_without_its_persona": "---\nfloor: 1\n---\n\n```yaml\nknowledge_boundaries: [\"地下迷宮\"]\n```\n",
            "a_synonym_in_the_frontmatter": "---\nfloor: 1\nunknown_scope: [\"地下迷宮\"]\n---\n\n# 向導\n",
            "values_under_a_misspelt_persona": "---\nfloor: 1\n---\n\n# 商店老闆\n\n```yaml\npersoan: {}\nvalues: [誠信]\nboundaries: [不賒帳]\n```\n",
            "boundaries_in_the_frontmatter": "---\nfloor: 1\nboundaries: [不賒帳]\n---\n\n# 商店老闆\n",
            "a_persona_without_its_key": "---\nfloor: 1\n---\n\n```yaml\nspeech_style: \"短\"\n```\n",
            "a_block_that_does_not_parse": "---\nfloor: 1\n---\n\n```yaml\npersona: [\n```\n",
            "a_block_in_a_quote": "---\nfloor: 1\n---\n\n> ```yaml\n> persona: {speech_style: \"短\"}\n> ```\n",
            "no_frontmatter": "# 日程表\n",
        }
        for name, source in cases.items():
            with self.subTest(kind=name):
                floors = make_repo(self.root / name / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": source})
                floor = cf.read_floor(floors / "floor-001")
                self.assertTrue(floor.differences)
                self.assertTrue(all("npcs/npc-guide.md:" in said for said in floor.differences), floor.differences)
                self.assertNotIn("kept as a document", "\n".join(floor.extras))

    def test_every_key_a_card_is_read_by_makes_it_one(self):
        """At the top of the frontmatter or of a block; a timetable may well list names and routines further in."""
        keys = ("character_id", "npc_id", "name_zh", "name", "name_en", "role", "is_ai_npc", "aliases", "height_m", "appears_when", "persona",
                "speech_style", "knowledge_scope", "daily_routine", "does_not_know", "knowledge_boundaries", "knowledge_boundary", "unknown_scope",
                "values", "boundaries", "knowledge_tiers", "deepening")
        self.assertEqual(cf.CARD_TOP_KEYS, set(keys))
        for key in keys:
            self.assertFalse(cf.is_npc_document({"floor": 1, key: "x"}, "# 日程表\n"), key)
            self.assertFalse(cf.is_npc_document({"floor": 1}, f"```yaml\n{key}: x\n```\n"), key)
        listed = "```yaml\nresidents:\n- {name_zh: 向導, role: 帶路, daily_routine: {morning: 橋頭}}\n```\n"
        self.assertTrue(cf.is_npc_document({"floor": 1}, listed))

    def test_a_condition_further_in_is_not_kept_as_a_document(self):
        """Nobody would be held back by it: refused, as it is in a card."""
        for name, text in (("block", self.TIMETABLE + "\n```yaml\nnotes: {appears_when: {requires_flags: [gate_open]}}\n```\n"),
                           ("frontmatter", self.TIMETABLE.replace("floor: 1\n", "floor: 1\nnotes: [{appears_when: {requires_flags: [gate_open]}}]\n"))):
            with self.subTest(where=name):
                floors = make_repo(self.root / name / "repo")
                write_floor(floors, extra={"npcs/npc-guide.md": NPC_SRC, "npcs/schedules.md": text})
                floor = cf.read_floor(floors / "floor-001")
                (said,) = floor.differences
                self.assertIn("npcs/schedules.md: ", said)
                where = "a block" if name == "block" else "its frontmatter, however deep"
                self.assertIn(f"a document about the residents has no key of a card in {where}", said)
                self.assertNotIn("kept as a document", "\n".join(floor.extras))

    def test_a_document_is_told_to_call_its_heading_title(self):
        named = self.TIMETABLE.replace("floor: 1\n", "floor: 1\nname: 日程表\n")
        table = "\n```yaml\nmorning: 橋頭\n```\n"
        hint = "a document about the residents gives its heading as `title`, not `name`"
        for name, text, reason in (("no_block", named, "found 0 yaml blocks"), ("no_persona", named + table, "no yaml block holds a persona"),
                                   ("unread", named + "\n離橋<5m\n", "raw HTML tag"),
                                   ("no_frontmatter", "# 日程表\n", "no frontmatter"), ("empty_frontmatter", "---\n---\n# 日程表\n", "found 0 yaml blocks")):
            with self.subTest(kind=name):
                (said,) = self.refusals(name, text)
                self.assertIn("npcs/schedules.md:", said)
                self.assertIn(reason, said)
                self.assertIn("needs a frontmatter that is not empty, with its heading as `title`" if name.endswith("frontmatter") else hint, said)
        in_block = self.TIMETABLE + "\n```yaml\nname: 日程表\n%s```\n"
        (said,) = self.refusals("name_in_a_block", in_block % "")
        self.assertIn(hint + " (", said)                       # and nothing else is wrong with it
        (said,) = self.refusals("name_and_more", in_block % "role: 帶路\n")
        self.assertIn(hint + ", and has no key of a card in a block (", said)
        self.assertEqual(self.refusals("title", named.replace("name:", "title:") + table), [])
        for name, text in (("card", "---\nname_zh: 向導\nname: 向導\n---\n"), ("card_unread", NPC_SRC + "\n離橋<5m\n")):
            (said,) = self.refusals(name, text)
            self.assertNotIn("a document about the residents", said)

    def refusals(self, name, text):
        floors = make_repo(self.root / name / "repo")
        write_floor(floors, extra={"npcs/npc-guide.md": NPC_SRC, "npcs/schedules.md": text})
        return cf.read_floor(floors / "floor-001").differences

    def test_a_document_that_cannot_be_read_is_told_it_goes_by_a_cards_rules(self):
        for name, text, told in (("document", self.TIMETABLE + "\n離橋<5m\n", True), ("card", NPC_SRC + "\n離橋<5m\n", False)):
            floors = make_repo(self.root / name / "repo")
            write_floor(floors, extra={"npcs/a.md": text})
            (said,) = cf.read_floor(floors / "floor-001").differences
            self.assertIn("raw HTML tag", said)
            self.assertEqual("a document about the residents" in said, told)


class TestCardInParts(Base):
    """One card, its persona written in two blocks; and what an NPC does not know, given as `unaware`."""

    FIRST = """---
character_id: "char-f001-guide"
name_zh: "向導"
---

```yaml
persona:
  speech_style: "簡短"
  knowledge_scope: ["石橋鎮的路"]
  daily_routine: {morning: "在橋頭"}
```
"""
    TIERS = 'knows_well: [{scope: own_floor, topics: [roads]}], unaware: [real_world, "地下迷宮"]'

    def card(self, source, name="a"):
        floors = make_repo(self.root / name / "repo")
        write_floor(floors, extra={"npcs/npc-guide.md": source})
        floor = cf.read_floor(floors / "floor-001")
        return floor, (yaml.safe_load(cf.split_yaml_blocks(floor.generated_npcs["npcs/npc-guide.md"].decode())[0])
                       if floor.generated_npcs else None)

    def second(self, inner):
        return self.FIRST + "\n```yaml\npersona:\n" + inner + "\n```\n"

    def test_a_later_block_adds_what_the_first_lacks(self):
        floor, card = self.card(self.second(
            '  daily_routine: {evaluation: package_stack, evening: "收路標"}\n  knowledge_boundary: {' + self.TIERS + "}"))
        self.assertEqual(floor.differences, [])
        self.assertEqual(card["persona"]["daily_routine"], {"morning": "在橋頭", "evening": "收路標"})
        self.assertEqual(card["persona"]["knowledge_scope"],
                         {"knows": ["石橋鎮的路"], "does_not_know": ["real_world", "地下迷宮"]})
        extra = floor.extra_fields["npcs/npc-guide.md"]
        self.assertEqual(extra["persona"]["knowledge_boundary"],
                         {"knows_well": [{"scope": "own_floor", "topics": ["roads"]}], "unaware": ["real_world", "地下迷宮"]})
        self.assertEqual(extra["unmapped"]["persona.daily_routine"], [{"key": "evaluation", "value": "package_stack"}])

    def test_blocks_that_disagree_are_refused_and_said_where(self):
        for inner, where in (('  daily_routine: {morning: "在家"}', "persona.daily_routine.morning"),
                             ('  speech_style: "囉嗦"', "persona.speech_style")):
            floor, card = self.card(self.second(inner), where)
            self.assertIsNone(card)
            self.assertIn(f"yaml blocks 1, 2 disagree on {where}", "\n".join(floor.differences))

    def test_only_the_blocks_that_disagree_are_named(self):
        parts = ['  values: ["快"]', '  boundaries: ["不進塔"]', '  values: ["慢"]']
        source = self.FIRST + "".join(f"\n```yaml\npersona:\n{part}\n```\n" for part in parts)
        self.assertIn("yaml blocks 2, 4 disagree on persona.values;", "\n".join(self.card(source)[0].differences))

    def test_blocks_are_compared_with_their_types_all_the_way_down(self):
        traits = self.FIRST.replace("persona:\n", "persona:\n  traits: [{weight: true}]\n")
        for name, second, clash in (("same", "[{weight: true}]", False), ("other_type", "[{weight: 1}]", True)):
            floor, _ = self.card(traits + "\n```yaml\npersona:\n  traits: " + second + "\nknowledge_boundary: {" + self.TIERS + "}\n```\n", name)
            self.assertEqual(len(floor.differences), int(clash), floor.differences)
            self.assertEqual("disagree on persona.traits" in "\n".join(floor.differences), clash, floor.differences)

    def test_a_wrong_unaware_is_refused_though_another_field_says_it(self):
        in_persona = NPC_SRC.replace("  values:", "  knowledge_boundary: {unaware: %s}\n  values:", 1)
        block = NPC_SRC + "\n```yaml\n%s\n```\n"
        for where, source in (("persona.knowledge_boundary", in_persona),
                              ("knowledge_boundary", block % "knowledge_boundary: {unaware: %s}"),
                              ("knowledge_tiers", block % "knowledge_tiers: {unaware: %s}"),
                              ("deepening.knowledge_boundary", block % "deepening: {knowledge_boundary: {unaware: %s}}")):
            for number, wrong in enumerate(("false", "[]")):
                floor, _ = self.card(source % wrong, f"{where}{number}")
                self.assertEqual([d.split(": ", 1)[1] for d in floor.differences], [f"{where}.unaware must be a non-empty list of text"])
            self.assertEqual(self.card(source % "[real_world]", where)[0].differences, [])

    def test_unaware_is_read_where_floors_write_it(self):
        for name, inner in (("own", "knowledge_boundary: {%s}"), ("tiers", "knowledge_tiers: {%s}"),
                            ("deepening", "deepening: {knowledge_boundary: {%s}}")):
            floor, card = self.card(self.FIRST + "\n```yaml\n" + inner % self.TIERS + "\n```\n", name)
            self.assertEqual(floor.differences, [])
            self.assertEqual(card["persona"]["knowledge_scope"]["does_not_know"], ["real_world", "地下迷宮"])

    def test_what_the_author_wrote_as_does_not_know_comes_first(self):
        source = NPC_SRC + "\n```yaml\nknowledge_boundary: {" + self.TIERS + "}\n```\n"
        self.assertEqual(self.card(source)[1]["persona"]["knowledge_scope"]["does_not_know"], ["不知道地下迷宮的秘密"])

    def test_unaware_is_never_taken_from_elsewhere_or_guessed(self):
        for name, block in (("other_place", "notes: {unaware: [real_world]}"),
                            ("empty", "knowledge_boundary: {unaware: []}"),
                            ("not_a_list", 'knowledge_boundary: {unaware: "real_world"}'),
                            ("only_known", "knowledge_boundary: {knows_well: [roads]}")):
            floor, card = self.card(self.FIRST + "\n```yaml\n" + block + "\n```\n", name)
            self.assertIsNone(card, name)
            self.assertIn("does_not_know", "\n".join(floor.differences))


class TestQuestLevelRangeAndRepeatedId(Base):
    def quest(self, name, source):
        floors = make_repo(self.root / name / "repo")
        write_floor(floors, extra={"quests/quest-test.md": source})
        return cf.read_floor(floors / "floor-001")

    def test_a_range_of_levels_is_kept_and_no_level_is_chosen(self):
        floor = self.quest("range", QUEST_SRC.replace("floor: 1\n", 'floor: 1\nrecommended_level: "17-21"\n'))
        self.assertEqual(floor.differences, [])
        meta = yaml.safe_load(cf.split_frontmatter(floor.generated_quests["quests/quest-test.md"].decode())[0])
        self.assertNotIn("recommended_level", meta)
        self.assertEqual(floor.extra_fields["quests/quest-test.md"]["frontmatter"]["recommended_level"], "17-21")

    def test_what_is_no_range_is_still_refused(self):
        self.assertEqual(self.quest("widest", QUEST_SRC.replace("floor: 1\n", 'floor: 1\nrecommended_level: "1-999"\n')).differences, [])
        for number, value in enumerate(('"21-17"', '"0-0"', '"0-5"', '"01-05"', '"1-05"', '"1-1000"', '"1000-999999999"', '"17~21"', '"Lv.17"', "[17, 21]", "0")):
            floor = self.quest(f"bad{number}", QUEST_SRC.replace("floor: 1\n", f"floor: 1\nrecommended_level: {value}\n"))
            self.assertIn("recommended_level must be", "\n".join(floor.differences), value)

    def test_the_body_may_repeat_the_quest_id_and_not_change_it(self):
        block = '\n```yaml\nquest_id: "%s"\nquest_state_machine: {initial_state: S0}\n```\n'
        self.assertEqual(self.quest("same", QUEST_SRC + block % "quest-f001-test").differences, [])
        self.assertIn("defines quest field 'quest_id'",
                      "\n".join(self.quest("other", QUEST_SRC + block % "quest-f001-other").differences))
        source = QUEST_SRC.replace('"quest-f001-test"', '"true"') + "\n```yaml\nquest_id: true\n```\n"
        self.assertIn("defines quest field 'quest_id'", "\n".join(self.quest("type", source).differences))


if __name__ == "__main__":
    unittest.main()
