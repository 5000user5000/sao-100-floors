"""AI-assisted tests for the ACL draft. Human-reviewed."""
import unittest

import yaml

from validate_creatures import EXAMPLE, check_files, MANIFEST, read, validate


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
        for key in read(EXAMPLE).keys() - {"ai_role", "human_curator", "human_reviewed"}:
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
        from unittest.mock import patch
        first = read(EXAMPLE)
        second = dict(first, creature_id="second", base_hp=0)
        with patch("validate_creatures.read", side_effect=[first, second]):
            with self.assertRaisesRegex(ValueError, r"second\.json: .*base_hp"):
                check_files([EXAMPLE, EXAMPLE.with_name("second.json")], self.models)

    def test_files(self):
        from unittest.mock import patch
        with self.assertRaisesRegex(ValueError, "duplicate creature"):
            check_files([EXAMPLE, EXAMPLE], self.models)
        with patch("validate_creatures.read", return_value=read(EXAMPLE)):
            with self.assertRaisesRegex(ValueError, "expected test_ruin_sentinel"):
                check_files([EXAMPLE.with_name("wrong.json")], self.models)


if __name__ == "__main__":
    unittest.main()
