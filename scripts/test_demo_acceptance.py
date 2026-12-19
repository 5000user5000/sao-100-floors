import unittest

from demo_acceptance import ConfigError, compare, load_config, markdown, view_url

BASE = {"demo": "docs/demos/floor-xxx/index.html", "views": [{"name": "gate"}]}


class ConfigTest(unittest.TestCase):
    def test_view_budget_overrides_device_budget(self):
        cfg = load_config({**BASE, "budgets": {"phone": {"triangles": 50000, "draw_calls": 100}},
                           "views": [{"name": "gate", "budgets": {"phone": {"triangles": 60000}}}]})
        self.assertEqual(cfg["views"][0]["budgets"]["phone"], {"triangles": 60000, "draw_calls": 100})
        self.assertEqual(cfg["views"][0]["budgets"]["desktop"], {})

    def test_default_devices(self):
        cfg = load_config(BASE)
        self.assertTrue(cfg["devices"]["phone"]["touch"])
        self.assertFalse(cfg["devices"]["desktop"]["touch"])

    def test_demo_override(self):
        self.assertEqual(load_config(BASE, "docs\\demos\\a\\index.html")["demo"], "docs/demos/a/index.html")

    def test_rejects(self):
        bad = [
            {**BASE, "demo": "x.js"},
            {**BASE, "views": []},
            {**BASE, "views": [{"name": "a"}, {"name": "a"}]},
            {**BASE, "views": [{"name": "a b"}]},
            {**BASE, "budgets": {"phone": {"fps": 30}}},
            {**BASE, "budgets": {"phone": {"triangles": -1}}},
            {**BASE, "budgets": {"watch": {"triangles": 1}}},
            {**BASE, "views": [{"name": "a", "camera": {"position": [1, 2]}}]},
            {**BASE, "views": [{"name": "a", "devices": ["tv"]}]},
        ]
        for data in bad:
            with self.assertRaises(ConfigError, msg=data):
                load_config(data)


class CompareTest(unittest.TestCase):
    def test_pass_and_fail(self):
        self.assertEqual(compare({"triangles": 50000}, {"triangles": 50000}), [])
        self.assertEqual(compare({"triangles": 50001}, {"triangles": 50000}), ["triangles 50001 > 50000"])

    def test_missing_measurement_fails(self):
        self.assertEqual(compare({}, {"draw_calls": 10}), ["draw_calls not measured"])

    def test_url_and_report(self):
        self.assertEqual(view_url("http://h/i.html", {"query": "?t=1"}), "http://h/i.html?t=1")
        self.assertEqual(view_url("http://h/i.html", {}), "http://h/i.html")
        text = markdown({"demo": "d", "ok": False, "errors": ["boom"], "results": [
            {"view": "v", "device": "phone", "measured": {"triangles": 3}, "problems": ["x"]}]})
        self.assertIn("FAIL", text)
        self.assertIn("| v | phone | - | 3 |", text)


if __name__ == "__main__":
    unittest.main()
