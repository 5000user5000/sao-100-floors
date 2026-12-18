#!/usr/bin/env python3
"""Tests for the floor-001 demonstration converter (stdlib unittest + PyYAML).

The tests that run the Seed audit need The Seed SDK: set SEED_SDK to a checkout that holds sdk/python. Without it they
are skipped, and everything else still runs.
"""

import contextlib
import hashlib
import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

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
            'README.md frontmatter: recommended_level: must be a level range like "1-10"',
            "README.md: no opening line (a line starting with `>`; the Seed sends it in the first request)",
            "README.md: no places (a `## ` heading with 空間／地圖／Map／Layout and `- **地點**` bullets under it)",
            "environment.yaml: climate.humidity_percent: must be a number",
            "npcs/a.md: no frontmatter (--- lines); expected character_id/name_zh and a persona yaml block",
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
                         ["environment.yaml: climate.weather_cycle[].probability: must be hundredths above 0 that add up to 1"])

    def test_duplicate_yaml_key_is_refused(self):
        d = write_floor(self.floors)
        with open(d / "environment.yaml", "a", encoding="utf-8") as f:
            f.write("zone_name: 另一個名字\n")
        self.assertEqual(cf.read_floor(d).differences, ["environment.yaml: does not parse (ConstructorError)"])

    def test_environment_that_is_not_a_mapping(self):
        d = write_floor(self.floors)
        (d / "environment.yaml").write_text("- a\n- b\n", encoding="utf-8")
        self.assertEqual(cf.read_floor(d).differences, ["environment.yaml: the file: must be a mapping"])

    def test_floor_numbers_must_agree(self):
        floor = cf.read_floor(write_floor(self.floors, name="floor-002"))
        self.assertEqual(floor.differences, ["floor: README.md and environment.yaml must both say floor: 2"])

    def test_missing_files_and_links(self):
        d = write_floor(self.floors)
        (d / "environment.yaml").unlink()
        (d / "boss.md").unlink()
        (d / "boss.md").symlink_to(d / "audio.md")
        self.assertEqual(cf.read_floor(d).differences,
                         ["boss.md: a link (this converter reads no links)", "environment.yaml: missing"])

    def test_refused_floor_alone_writes_nothing(self):
        write_floor(self.floors, extra={"quests/q.md": "x"})
        code, text = run("--floors", str(self.floors), "--out", str(self.out), "--no-audit")
        self.assertEqual(code, 1)
        self.assertIn("✗ floor-001: not converted", text)
        self.assertIn("quests/q.md: no frontmatter", text)
        self.assertFalse(self.out.exists())

    def test_refused_floor_leaves_no_partial_zone(self):
        write_floor(self.floors)
        env = dict(ENV, floor=3)
        write_floor(self.floors, name="floor-003", meta=dict(README_META, floor=3), env=env, extra={"npcs/a.md": "x"})
        code, text = run("--floors", str(self.floors), "--only", "floor-001", "floor-003", "--out", str(self.out),
                         "--no-audit")
        self.assertEqual(code, 1, text)
        self.assertTrue((self.out / "zones/floor-001/environment.yaml").is_file())
        self.assertFalse((self.out / "zones/floor-003").exists())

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
    - "知道石橋鎮的路"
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
    - "不知道地下迷宮的秘密"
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
        self.assertIn("environment.yaml: climate.base_temp_c.day: missing", text)
        self.assertIn("Seed requires atmosphere.temperature_c", text)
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
        self.assertIn("npc_id: char-f001-guide", card_text)
        self.assertIn("name: 向導", card_text)
        self.assertIn("aliases:", card_text)
        self.assertIn("appears_when:", card_text)
        self.assertIn("flag_test_done", card_text)
        self.assertIn("does_not_know:", card_text)
        self.assertIn("不知道地下迷宮的秘密", card_text)
        self.assertIn("boundaries:", card_text)
        quest_text = (self.out / "zones/floor-001/quests/quest-test.md").read_text(encoding="utf-8")
        self.assertIn("quest_id: quest-f001-test", quest_text)
        self.assertIn("type: main_story", quest_text)
        self.assertIn("world_flag.flag_test_done = true", quest_text)
        self.assertNotIn("human_curator", quest_text.split("---")[1])
        manifest = yaml.safe_load((self.out / "zones/floor-001/cardinal-extras.yaml").read_text(encoding="utf-8"))
        npc_extra = manifest["extra_fields"]["npcs/npc-guide.md"]
        self.assertEqual(npc_extra["persona"]["dialogue_hooks"], ["往這邊。"])
        self.assertEqual(npc_extra["frontmatter"]["human_curator"], "@keeper")
        self.assertIn("human_curator", manifest["extra_fields"]["quests/quest-test.md"]["frontmatter"])

    def test_npc_without_knowledge_limits_or_boundaries_is_refused(self):
        lines = NPC_SRC.splitlines()
        keep = []
        skip = False
        for line in lines:
            if line.startswith("  boundaries:"):
                skip = True
                continue
            if skip and line.startswith("    - "):
                continue
            if skip and not line.startswith("    - "):
                skip = False
            keep.append(line)
        bad = "\n".join(keep)
        write_floor(self.floors, extra={"npcs/npc-guide.md": bad, "quests/quest-test.md": QUEST_SRC})
        floor = cf.read_floor(self.floors / "floor-001")
        self.assertTrue(any("does_not_know" in d and "Seed requires" in d for d in floor.differences),
                        floor.differences)

    def test_quest_without_world_flags_is_refused(self):
        bad = QUEST_SRC.replace('world_flags_set:\n  - "flag_test_done"\n', '')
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
class TestFloor003Acceptance(Base):
    def test_floor_001_and_003_pass_the_strict_audit(self):
        code, text = run("--only", "floor-001", "floor-003", "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        self.assertIn("Seed audit (strict): passed", text)
        self.assertIn("## ✓ zones/floor-001", text)
        self.assertIn("## ✓ zones/floor-003", text)
        zone = self.out / "zones/floor-003"
        self.assertEqual(len(list((zone / "npcs").glob("*.md"))), 4)
        self.assertEqual(len(list((zone / "quests").glob("*.md"))), 4)
        self.assertEqual((zone / "design-spec.yaml").read_bytes(),
                         (REPO / "floors/floor-003/design-spec.yaml").read_bytes())
        self.assertTrue((zone / "cardinal-extras.yaml").is_file())
        kizmel = (zone / "npcs/npc-kizmel.md").read_text(encoding="utf-8")
        self.assertIn("appears_when:", kizmel)
        self.assertIn("flag_f003_elfwar_side_dark", kizmel)

    def test_floor_003_preview_and_first_request_load(self):
        code, text = run("--only", "floor-003", "--out", str(self.out), "--seed-sdk", SEED_SDK)
        self.assertEqual(code, 0, text)
        srcs = sorted(str(p) for p in Path(SEED_SDK, "sdk", "python").glob("*/src"))
        envvars = dict(os.environ, PYTHONPATH=os.pathsep.join(srcs))
        done = subprocess.run([sys.executable, "-m", "theseed.cli", "preview", "zones/floor-003"], cwd=self.out,
                              env=envvars, capture_output=True, text=True, encoding="utf-8", timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("第 3 層：迷霧森林與巨樹之城茲姆福特", done.stdout)
        self.assertIn("瑪蒂達", done.stdout)
        self.assertIn("霧裡的鈴聲", done.stdout)


if __name__ == "__main__":
    unittest.main()
