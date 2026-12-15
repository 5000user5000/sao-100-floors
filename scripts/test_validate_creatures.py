"""AI-assisted tests for the ACL draft. Human-reviewed."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import yaml

from validate_creatures import EXAMPLE, catalog_files, check_files, MANIFEST, read, validate


class CreatureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = yaml.safe_load(MANIFEST.read_text(encoding="utf-8"))["characters_and_monsters"]

    def test_registered_model(self):
        data = read(EXAMPLE)
        validate(data, self.models)
        data["habitats"].append({"floor": 10, "zone": "field"})
        validate(data, self.models)

    def test_pending_model(self):
        data = read(EXAMPLE)
        data.update(model_id=None, drops=[], habitats=[{"floor": 100, "zone": "field"}])
        validate(data, self.models)

    def test_required(self):
        for key in ("ai_assisted", "schema_version", "creature_id", "creature_version", "name_zh",
                    "body", "base_hp", "magic_allowed", "behavior", "drops", "habitats", "model_id"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                data = read(EXAMPLE)
                del data[key]
                validate(data, self.models)

    def test_invalid(self):
        cases = [
            ("schema_version", "0.2"), ("creature_version", "1"),
            ("creature_id", "bad id"), ("name_zh", " "),
            ("body.height_m", 0), ("base_hp", -1), ("magic_allowed", True),
            ("behavior.initial", "missing"), ("behavior.states.patrol.action", "cast"),
            ("behavior.states.patrol.on.spell", "alert"),
            ("behavior.states.alert.on.see_target", "missing"),
            ("behavior.states.patrol.on", {}, "unreachable"),
            ("drops.0.chance", 1.1), ("drops.0.count", 0),
            ("habitats", []), ("habitats.0.floor", 0), ("habitats.0.floor", 101),
            ("habitats.0.floor", 11), ("model_id", "missing"),
            ("model_id", "local.glb"), ("spawn_policy", {})
        ]
        for path, value, *expected in cases:
            with self.subTest(path=path, value=value):
                data = read(EXAMPLE)
                obj = data
                *parts, last = path.split(".")
                for part in parts:
                    obj = obj[int(part) if part.isdigit() else part]
                obj[last] = value
                with self.assertRaisesRegex(ValueError, expected[0] if expected else last):
                    validate(data, self.models)

    def test_roles(self):
        for role in ("player", "ally", "boss"):
            data = read(EXAMPLE)
            data["model_id"] = next(m["id"] for m in self.models if m["role"] == role)
            with self.subTest(role=role), self.assertRaisesRegex(ValueError, "unsupported role"):
                validate(data, self.models)

    def test_ranges(self):
        data = read(EXAMPLE)
        model = next(m for m in self.models if m["id"] == data["model_id"]).copy()
        for spans in (["001", "boss-reference"], "001", ["010-002"], [], [1], ["000"], ["101"], None):
            model["floors_usable"] = spans
            with self.subTest(spans=spans), self.assertRaisesRegex(ValueError, "floors_usable"):
                validate(data, [model])
        del model["floors_usable"]
        with self.assertRaisesRegex(ValueError, "floors_usable"):
            validate(data, [model])

    def test_exits(self):
        for action, event in (("chase", "lose_target"), ("watch", "timeout"),
                              ("return", "arrive"), ("flee", "timeout")):
            data = read(EXAMPLE)
            state = data["behavior"]["states"]["pursuit"]
            state.update(action=action, on={})
            with self.subTest(action=action), self.assertRaisesRegex(ValueError, event):
                validate(data, self.models)
            state["on"][event] = "patrol"
            validate(data, self.models)
        data = read(EXAMPLE)
        data["behavior"]["states"]["alert"]["on"]["timeout"] = "pursuit"
        data["behavior"]["states"]["pursuit"]["on"]["lose_target"] = "alert"
        with self.assertRaisesRegex(ValueError, "no path back"):
            validate(data, self.models)
        data = read(EXAMPLE)
        data["behavior"]["initial"] = "pursuit"
        with self.assertRaisesRegex(ValueError, "behavior.initial"):
            validate(data, self.models)

    def test_daily(self):
        data = read(EXAMPLE)
        data.update(name_en="Test sentinel", ai_assisted=False)
        data.pop("ai_role")
        data.update(base_hp=80.0)
        data["habitats"][0]["floor"] = 1.0
        data["drops"] = [dict(item_id=k, chance=0.9, count=1) for k in "abc"]
        states = data["behavior"]["states"]
        states["patrol"] = dict(action="forage", on=dict(damaged="escape", hear_noise="alert"))
        states["escape"] = dict(action="flee", on=dict(timeout="sleep"))
        states["sleep"] = dict(action="rest", on=dict(timeout="patrol"))
        validate(data, self.models)

    def test_data(self):
        data = read(EXAMPLE)
        for key, value in (("base_hp", 10**30), ("name_zh", chr(8203)),
                           ("drops", data["drops"] * 2), ("creature_id", "abc\n")):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                validate({**data, key: value}, self.models)

    def test_escape_after_losing_target(self):
        data = read(EXAMPLE)
        state = data["behavior"]["states"]["pursuit"]
        state.update(action="flee", on={"lose_target": "patrol"})
        validate(data, self.models)
        state["on"]["lose_target"] = "pursuit"
        with self.assertRaisesRegex(ValueError, "timeout or lose_target"):
            validate(data, self.models)

    def test_second_file_error(self):
        with tempfile.TemporaryDirectory() as folder:
            second = Path(folder) / "second.json"
            data = dict(read(EXAMPLE), creature_id="second", base_hp=0)
            second.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, r"second\.json: .*base_hp"):
                check_files([EXAMPLE, second], self.models)

    def test_files(self):
        with self.assertRaisesRegex(ValueError, "duplicate creature"):
            check_files([EXAMPLE, EXAMPLE], self.models)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "wrong.json"
            path.write_bytes(EXAMPLE.read_bytes())
            with self.assertRaisesRegex(ValueError, r"expected test_ruin_sentinel\.json"):
                check_files([path], self.models)

    def test_physical_attack(self):
        data = read(EXAMPLE)
        states = data["behavior"]["states"]
        states["pursuit"]["on"]["arrive"] = "strike"
        states["strike"] = {"action": "attack", "on": {"timeout": "patrol"}}
        validate(data, self.models)
        states["strike"]["on"] = {"timeout": "strike", "lose_target": "patrol"}
        with self.assertRaisesRegex(ValueError, "timeout"):
            validate(data, self.models)

    def test_alternative_measurements(self):
        data = read(EXAMPLE)
        data["body"] = {"plan": "quadruped", "length_m": 0.48}
        validate(data, self.models)
        data["body"] = {"plan": "other", "wingspan_m": 0.075}
        validate(data, self.models)
        data["body"] = {"plan": "other"}
        with self.assertRaisesRegex(ValueError, "body"):
            validate(data, self.models)

    def test_descriptive_ecology(self):
        data = read(EXAMPLE)
        data.update(description="沿林緣覓食", ecology={"group": "昆蟲", "movement": ["fly"],
                    "activity": ["晨間"], "diet": "花蜜", "social": "獨行", "habits": "背風休息"})
        validate(data, self.models)
        for bad in [dict(movement=["teleport"]), dict(activity=[]), dict(habits=" "), {}]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "ecology"):
                validate(dict(data, ecology=bad), self.models)

    def test_credit_requires_attribution(self):
        data = read(EXAMPLE)
        credit = {"authors": ["@writer", "@editor"], "source": "floors/floor-032/monsters.md#L446",
                  "license": "CC-BY-SA-4.0"}
        validate(dict(data, credit=credit), self.models)
        for key in credit:
            partial = credit.copy()
            del partial[key]
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                validate(dict(data, credit=partial), self.models)
        for bad in [dict(authors=[]), dict(authors=["abc", "abc"]), dict(source=" "),
                    dict(license="unknown"), dict(license="local-preview"), dict(license="All rights reserved")]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, "credit"):
                validate(dict(data, credit={**credit, **bad}), self.models)

    def test_curator_required_for_review(self):
        data = read(EXAMPLE)
        data.pop("human_curator", None)
        data["human_reviewed"] = True
        with self.assertRaisesRegex(ValueError, "human_curator"):
            validate(data, self.models)
        data["human_reviewed"] = False
        validate(data, self.models)

    def test_bounded_ids(self):
        for key, value in [("creature_id", "a"*5000), ("creature_version", "1."+"2"*65+".0")]:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                validate({**read(EXAMPLE), key: value}, self.models)
        validate(dict(read(EXAMPLE), creature_id="a"*64), self.models)

    def test_drop_count_safe_for_readers(self):
        data = read(EXAMPLE)
        data["drops"][0]["count"] = 9007199254740991
        validate(data, self.models)
        for count in [9007199254740992, 10**30]:
            data["drops"][0]["count"] = count
            with self.subTest(count=count), self.assertRaisesRegex(ValueError, "count"):
                validate(data, self.models)

    def test_no_undocumented_roles(self):
        data = read(EXAMPLE)
        for role in ("wildlife", "creature", "npc"):
            model = dict(id=data["model_id"], role=role, floors_usable=["001"])
            with self.subTest(role=role), self.assertRaisesRegex(ValueError, "unsupported role"):
                validate(data, [model])

    def test_invisible_identity(self):
        for blank in ["\u200b", "\u3164", "\uffa0", "\u115f\u1160", "\u2800", " \u200d"]:
            for key in ("name_zh", "name_en", "human_curator"):
                with self.subTest(blank=repr(blank), key=key), self.assertRaisesRegex(ValueError, key):
                    validate({**read(EXAMPLE), key: blank}, self.models)
        data = read(EXAMPLE)
        data["credit"] = {"authors": ["\u3164"], "source": "original", "license": "CC0-1.0"}
        with self.assertRaisesRegex(ValueError, "authors"):
            validate(data, self.models)

    def test_bad_document_depth(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "nested.json"
            path.write_text("[" * 2000 + "]" * 2000, encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "nested.json: .*deep"):
                check_files([path], self.models)

    def test_all_batch_errors(self):
        with tempfile.TemporaryDirectory() as folder:
            first, last = (Path(folder) / name for name in ("bad.json", "last.json"))
            first.write_text("{", encoding="utf-8")
            last.write_text(json.dumps(dict(read(EXAMPLE), base_hp=-1)), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, r"(?s)bad\.json: .*last\.json: .*base_hp"):
                check_files([first, last], self.models)

    def test_version_directory(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            files = []
            for version in ("0.1.0", "0.1.1"):
                path = root / "records" / version / EXAMPLE.name
                path.parent.mkdir(parents=True)
                credit = dict(authors=["Test Author"], source="original", license="CC-BY-SA-4.0")
                data = dict(read(EXAMPLE), creature_version=version, credit=credit)
                path.write_text(json.dumps(data), encoding="utf-8")
                files.append(path)
            try:
                check_files(files, self.models, root=root)
            except ValueError as exc:
                self.fail(f"Two distinct versions must coexist: {exc}")
            files[1].write_text(files[0].read_text(encoding="utf-8"), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "records/0.1.0/"):
                check_files(files[1:], self.models, root=root)

    def test_default_catalog_includes_new_records(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            version = root / "records" / "1.0.0" / "mouse.json"
            version.parent.mkdir(parents=True)
            version.write_text("{}", encoding="utf-8")
            (root / "creature.schema.json").write_text("{}", encoding="utf-8")
            self.assertEqual(catalog_files(root), [version])
            with self.assertRaisesRegex(ValueError, "mouse.json"):
                check_files(catalog_files(root), self.models, root=root)

    def test_rejects_invalid_manifest(self):
        with tempfile.TemporaryDirectory() as folder:
            manifest = Path(folder) / "broken.yaml"
            manifest.write_text("characters_and_monsters: null", encoding="utf-8")
            result = subprocess.run([sys.executable, "-B", str(Path(__file__).with_name("validate_creatures.py")),
                                     "--manifest", str(manifest)], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("broken.yaml", result.stderr)
            self.assertIn("characters_and_monsters", result.stderr)
            self.assertNotIn("Traceback", result.stderr)

    def test_records_need_credit(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / "records" / "0.1.0" / EXAMPLE.name
            path.parent.mkdir(parents=True)
            data = read(EXAMPLE)
            data.pop("credit", None)
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "credit"):
                check_files([path], self.models, root=root)

    def test_text_bounded(self):
        for key in ("name_zh", "name_en", "human_curator", "ai_role", "description"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                validate({**read(EXAMPLE), key: "X" * 513}, self.models)

    def test_no_precision_loss_at_bounds(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / EXAMPLE.name
            for raw in ["1.00000000000000001", "9007199254740990.9"]:
                data = read(EXAMPLE)
                data["drops"][0]["count"] = "COUNT"
                path.write_text(json.dumps(data).replace('"COUNT"', raw), encoding="utf-8")
                with self.subTest(raw=raw), self.assertRaisesRegex(ValueError, "count"):
                    check_files([path], self.models)

    def test_finite_measurements(self):
        for key in ("length_m", "height_m", "wingspan_m"):
            for value in (0, -1, 10**400):
                body = {"plan": "other", key: value}
                with self.subTest(key=key, value=value), self.assertRaisesRegex(ValueError, key):
                    validate(dict(read(EXAMPLE), body=body), self.models)

    def test_no_unpaired_surrogate(self):
        with self.assertRaisesRegex(ValueError, "name_zh"):
            validate(dict(read(EXAMPLE), name_zh="兔\ud800"), self.models)

    def test_no_placeholder_credits(self):
        for key, value in (("authors", [" Pending "]), ("authors", ["待確認"]), ("source", "TBD")):
            credit = dict(authors=["@writer"], source="original", license="CC-BY-SA-4.0")
            credit[key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "credit"):
                validate(dict(read(EXAMPLE), credit=credit), self.models)

    def test_nested_invalid_model_yields_file_error(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / EXAMPLE.name
            raw = json.dumps(dict(read(EXAMPLE), model_id="MODEL"))
            for n in range(950, 1001):
                nested = "[" * n + "0" + "]" * n
                path.write_text(raw.replace('"MODEL"', nested), encoding="utf-8")
                with self.subTest(n=n), self.assertRaisesRegex(ValueError, EXAMPLE.name):
                    check_files([path], self.models)

    def test_rejects_underflow(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / EXAMPLE.name
            data = read(EXAMPLE)
            data["body"]["height_m"] = "HEIGHT"
            path.write_text(json.dumps(data).replace('"HEIGHT"', "1e-9999"), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "underflow"):
                check_files([path], self.models)

    def test_rejects_duplicate_keys(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / EXAMPLE.name
            path.write_text('{"body":{"plan":"biped","plan":"other"}}', encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "duplicate key: plan"):
                check_files([path], self.models)

    def test_non_finite_tokens(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / EXAMPLE.name
            for number in ("NaN", "Infinity", "-Infinity", "1e9999"):
                path.write_text('{"x":' + number + '}', encoding="utf-8")
                with self.subTest(number=number), self.assertRaisesRegex(ValueError, "non-finite"):
                    read(path)

    def test_duplicate_model_reference(self):
        with self.assertRaisesRegex(ValueError, "one manifest entry"):
            validate(read(EXAMPLE), self.models * 2)

    def test_duplicate_habitat(self):
        data = read(EXAMPLE)
        data["habitats"] *= 2
        with self.assertRaisesRegex(ValueError, "habitats"):
            validate(data, self.models)

    def test_valid_version_syntax(self):
        for version in ("v1.0.0", "01.0.0", "1.1", "1.0.0\n", "latest", "0.2.0-rc"):
            with self.subTest(version=version), self.assertRaisesRegex(ValueError, "creature_version"):
                validate(dict(read(EXAMPLE), creature_version=version), self.models)

    def test_pending_model_still_checks_behavior(self):
        data = dict(read(EXAMPLE), model_id=None)
        data["behavior"]["states"]["patrol"]["on"]["timeout"] = "nowhere"
        with self.assertRaisesRegex(ValueError, "unknown state nowhere"):
            validate(data, self.models)

    def test_no_self_approval_or_scene_settings(self):
        for key in ("approved", "allowRedistribution", "spawn_count", "respawn_s", "level"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                validate({**read(EXAMPLE), key: True}, self.models)

    def test_attack_not_initial(self):
        data = read(EXAMPLE)
        data["behavior"]["states"]["patrol"]["action"] = "attack"
        with self.assertRaisesRegex(ValueError, "behavior.initial"):
            validate(data, self.models)

    def test_same_event_cannot_retain_pursuit(self):
        data = read(EXAMPLE)
        data["behavior"]["states"]["pursuit"]["on"] = {"lose_target": "pursuit", "timeout": "patrol"}
        with self.assertRaisesRegex(ValueError, "lose_target"):
            validate(data, self.models)

    def test_fields_cannot_replace_approval(self):
        data = dict(read(EXAMPLE), human_reviewed=False, model_id=None)
        validate(data, self.models)
        data["credit"] = dict(authors=["Author"], source="original", license="CC0-1.0", approved=True)
        with self.assertRaisesRegex(ValueError, "approved"):
            validate(data, self.models)

    def test_optional_ecology_does_not_change_state_machine(self):
        data = dict(read(EXAMPLE), ecology={"habits": "聽見動靜即返回"})
        del data["behavior"]
        with self.assertRaisesRegex(ValueError, "behavior"):
            validate(data, self.models)

    def test_standalone_example_can_be_renamed(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "new_species.json"
            data = dict(read(EXAMPLE), creature_id="new_species", human_reviewed=False, model_id=None)
            path.write_text(json.dumps(data), encoding="utf-8")
            check_files([path], self.models)

    def test_boolean_is_not_a_number(self):
        for change in (dict(base_hp=True), dict(body=dict(plan="other", length_m=True)),
                       dict(habitats=[{"floor": True, "zone": "field"}])):
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate({**read(EXAMPLE), **change}, self.models)

    def test_all_habitats_match_model(self):
        data = read(EXAMPLE)
        data["habitats"].append({"floor": 32, "zone": "field"})
        with self.assertRaisesRegex(ValueError, r"habitats\[1\].floor"):
            validate(data, self.models)

    def test_records_cannot_link_around_credit(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / "records" / "0.1.0" / EXAMPLE.name
            path.parent.mkdir(parents=True)
            try:
                path.symlink_to(EXAMPLE)
            except OSError as exc:
                self.skipTest(f"symlink creation unavailable: {exc}")
            with self.assertRaisesRegex(ValueError, "symbolic link"):
                check_files([path], self.models, root=root)

    def test_no_linked_catalog_folder(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            try:
                (root / "records").symlink_to(EXAMPLE.parent, target_is_directory=True)
            except OSError as exc:
                self.skipTest(f"symlink creation unavailable: {exc}")
            with self.assertRaisesRegex(ValueError, "symbolic link"):
                catalog_files(root)

    def test_reviewer_is_not_placeholder(self):
        for person in ("待確認", "TBD", "@example", "unknown"):
            data = dict(read(EXAMPLE), human_reviewed=True, human_curator=person)
            with self.subTest(person=person), self.assertRaisesRegex(ValueError, "human_curator"):
                validate(data, self.models)
        credit = dict(authors=["@example"], source="original", license="CC-BY-SA-4.0")
        with self.assertRaisesRegex(ValueError, "authors"):
            validate(dict(read(EXAMPLE), credit=credit), self.models)

    def test_name_without_controls(self):
        for value in ["泥\0兔", "兔\u001b[0m", "兔\n狼"]:
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "name_zh"):
                validate(dict(read(EXAMPLE), name_zh=value), self.models)

    def test_version_message(self):
        with self.assertRaisesRegex(ValueError, r"creature_version: .*1\.0\.0"):
            validate(dict(read(EXAMPLE), creature_version="latest"), self.models)

    def test_in_memory_nonfinite(self):
        for value in (float("nan"), float("inf"), float("-inf")):
            for field in ("body", "drops"):
                data = read(EXAMPLE)
                data["body"]["length_m"] = value if field == "body" else 1
                if field == "drops":
                    data["drops"][0]["chance"] = value
                with self.subTest(field=field, value=value), self.assertRaisesRegex(ValueError, field):
                    validate(data, self.models)

    def test_floor_limit_without_model(self):
        data = dict(read(EXAMPLE), model_id=None)
        data["habitats"][0]["floor"] = 101
        with self.assertRaisesRegex(ValueError, "floor"):
            validate(data, self.models)

    def test_zero_drop_chance(self):
        data = read(EXAMPLE)
        data["drops"][0]["chance"] = 0
        with self.assertRaisesRegex(ValueError, "chance"):
            validate(data, self.models)

    def test_id_starts_with_letter(self):
        with self.assertRaisesRegex(ValueError, "creature_id"):
            validate(dict(read(EXAMPLE), creature_id="1hare"), self.models)

    def test_drop_requires_count(self):
        data = read(EXAMPLE)
        del data["drops"][0]["count"]
        with self.assertRaisesRegex(ValueError, "count"):
            validate(data, self.models)

    def test_unknown_habitat_zone(self):
        data = read(EXAMPLE)
        data["habitats"][0]["zone"] = "town"
        with self.assertRaisesRegex(ValueError, "zone"):
            validate(data, self.models)

    def test_unknown_event_with_valid_target(self):
        data = read(EXAMPLE)
        data["behavior"]["states"]["patrol"]["on"]["spell_hit"] = "alert"
        with self.assertRaisesRegex(ValueError, "spell_hit"):
            validate(data, self.models)

    def test_unknown_body_plan(self):
        data = read(EXAMPLE)
        data["body"]["plan"] = "unsupported"
        with self.assertRaisesRegex(ValueError, "plan"):
            validate(data, self.models)

    def test_ecology_control_character(self):
        data = dict(read(EXAMPLE), ecology={"habits": "溪邊\0覓食"})
        with self.assertRaisesRegex(ValueError, r"ecology\.habits"):
            validate(data, self.models)

    def test_description_control_character(self):
        with self.assertRaisesRegex(ValueError, "description"):
            validate(dict(read(EXAMPLE), description="風\0林"), self.models)

    def test_manifest_requires_string_even_for_floor_100(self):
        data = dict(read(EXAMPLE), habitats=[{"floor": 100, "zone": "field"}])
        model = dict(id=data["model_id"], role="minion", floors_usable=["100"])
        validate(data, [model])
        with self.assertRaisesRegex(ValueError, "floors_usable"):
            validate(data, [dict(model, floors_usable=[100])])

    def test_default_scan_needs_example(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for src in (Path(__file__).with_name("validate_creatures.py"), MANIFEST,
                        EXAMPLE.parents[1] / "creature.schema.json"):
                dest = root / src.resolve().relative_to(Path(__file__).resolve().parents[1])
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(src.read_bytes())
            result = subprocess.run([sys.executable, "-B", "scripts/validate_creatures.py"],
                                    cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertIn("missing example", result.stderr)

    def test_scan_includes_uppercase_extension(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "bad.JSON"
            path.write_text("{}", encoding="utf-8")
            self.assertIn(path, catalog_files(path.parent))

    def test_manifest_rejects_entry_without_id(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "broken.yaml"
            path.write_text("characters_and_monsters: [{role: minion}]", encoding="utf-8")
            result = subprocess.run([sys.executable, "-B", str(Path(__file__).with_name("validate_creatures.py")),
                                     "--manifest", str(path)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertIn("characters_and_monsters", result.stderr)
            self.assertIn("broken.yaml", result.stderr)

    def test_placeholder_credits_and_curators(self):
        for label in (" TODO ", "N/A", "example", "請填投稿者"):
            with self.subTest(label=label):
                with self.assertRaisesRegex(ValueError, "human_curator"):
                    validate(dict(read(EXAMPLE), human_reviewed=True, human_curator=label), self.models)
                credit = dict(authors=[label], source="original", license="CC0-1.0")
                with self.assertRaisesRegex(ValueError, "authors"):
                    validate(dict(read(EXAMPLE), credit=credit), self.models)

    def test_bidi_controls_without_rejecting_rtl_letters(self):
        validate(dict(read(EXAMPLE), name_en="أرنب"), self.models)
        for mark in ("\u202e", "\u202d", "\u2066", "\u2069", "\u200f"):
            with self.subTest(mark=repr(mark)), self.assertRaisesRegex(ValueError, "name_zh"):
                validate(dict(read(EXAMPLE), name_zh="兔" + mark), self.models)


if __name__ == "__main__":
    unittest.main()
