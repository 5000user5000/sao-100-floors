"""Contract regression tests. All mutations are in temporary fixtures."""
import tempfile
import unittest
from pathlib import Path

from validate_integration import CORE, GUIDE, REQUIRED, catalog


class CatalogTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "repo"
        self.write("spec.md", "Spec")
        for path, (_, exports) in CORE.items():
            self.write(path, "".join(f"export function {name}() {{}}\n" for name in exports) or "body {}")
        self.guide = ""
        for key in sorted(REQUIRED):
            if key.startswith("X"):
                self.guide += f"|{key} trigger|check|\n"
            else:
                paths = " ".join(p for p, (k, _) in CORE.items() if k == key)
                self.guide += f"|{key}|trigger|現行|{paths or 'spec.md'}|\n"
                self.guide += f"### {key} system\nCheck it.\n"

    def write(self, name, content):
        path = self.root / name
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(content, encoding="utf-8")

    def validate(self, text):
        self.write(GUIDE, text)
        return catalog(self.root)

    def test_baseline_and_required_ids(self):
        self.assertEqual(self.validate(self.guide).keys(), REQUIRED)
        for key in ("X09", "S12", "S15", "S16"):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, key):
                self.validate(self.guide.replace(key, key[0] + "99"))

    def test_new_system(self):
        path = "docs/shared/example.mjs"
        self.write(path, "export async function load() {}\nexport { local as attach };")
        with self.assertRaisesRegex(ValueError, "Register"):
            self.validate(self.guide)
        extra = f"|S13|trigger|原型|{path}#load,attach|\n### S13 system\nCheck it.\n"
        row = self.validate(self.guide + extra)["S13"]
        self.assertEqual(row["sources"], [path])
        self.assertEqual(row["exports"], {path: ["attach", "load"]})
        with self.assertRaisesRegex(ValueError, "missing named exports"):
            self.validate(self.guide + extra.replace("attach", "local"))

        with self.assertRaisesRegex(ValueError, "specify named exports"):
            self.validate(self.guide + extra.replace("#load,attach", ""))

    def test_demo_and_test_entries_are_not_runtime_sources(self):
        for name in ("demo.js", "demo.css", "tests/hud.browser.test.mjs"):
            self.write("docs/shared/example/" + name, "/* example */")
        self.validate(self.guide)
        for name in ("hud.js", "hud.css", "demo-helper.js", "tests/helper.js", "nested/demo.js"):
            path = "docs/shared/example/" + name
            self.write(path, "/* runtime */")
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Register"):
                self.validate(self.guide)
            (self.root / path).unlink()

    def test_feature_source(self):
        amended = self.guide.replace("|X02 trigger|check|", "|X02 trigger|read `systems/map.md`|")
        with self.assertRaisesRegex(ValueError, "systems/map.md"):
            self.validate(amended)
        self.write("systems/map.md", "Map rules")
        self.assertEqual(self.validate(amended)["X02"]["sources"], ["systems/map.md"])

    def test_misplaced_module(self):
        swapped = self.guide.replace("S01", "TMP").replace("S02", "S01").replace("TMP", "S02")
        with self.assertRaisesRegex(ValueError, "belongs to S01"):
            self.validate(swapped)

    def test_protected_imports_cannot_disappear(self):
        for path, (_, names) in CORE.items():
            original = (self.root / path).read_text(encoding="utf-8")
            for name in names:
                with self.subTest(path=path, name=name):
                    self.write(path, original.replace(f"function {name}(", "function renamed("))
                    with self.assertRaisesRegex(ValueError, name):
                        self.validate(self.guide)
                    self.write(path, original)

    def test_stale_api(self):
        self.write("docs/shared/link-start-login.js", """
// export function launchLinkStartLogin() {}
/*
export class launchLinkStartLogin {}
*/
const msg = 'export function launchLinkStartLogin() {}';
export function launch() {}
""")
        with self.assertRaisesRegex(ValueError, "launchLinkStartLogin"):
            self.validate(self.guide)

    def test_paths(self):
        self.write("empty.md", "")
        outside = self.root.parent / "external.md"
        outside.write_text("external", encoding="utf-8")
        (self.root / "outside").symlink_to(outside)
        for path in ("empty.md", "../spec.md", "a/../spec.md", "missing", "spec.md#bad",
                     "./spec.md", "outside", str(self.root / "spec.md")):
            with self.subTest(path=path), self.assertRaises(ValueError):
                self.validate(self.guide.replace("spec.md", path))


if __name__ == "__main__":
    unittest.main()
