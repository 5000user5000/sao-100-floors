"""AI-assisted fixtures for static references and generated AI entry points."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import build_seo_files
from integration_impact import imports, scan
from validate_integration import ROOT

FLOOR = 'docs/demos/floor-001/'
UI = 'docs/shared/ui/menu.js'


class ImpactTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')

    def test_module_literals(self):
        code = """
        // import 'ignore.js'
        /* import('ignore.js') */
        const example = "import 'ignore.js'";
        const esc = /[&<>"']/g;
        import { a as b, c } from './ui.js?v=1';
        export { x as y } from './another.js';
        import('./lazy.js'); import(dynamic);
        """
        self.assertEqual(list(imports(code)), [
            ('./ui.js?v=1', {'a', 'c'}), ('./another.js', {'x'}), ('./lazy.js', set())])

    def test_pages_map_and_cycles(self):
        self.write(FLOOR + 'index.html', '<a href="boss.html">go</a><a href="../floor-003/skip.html">out</a>')
        self.write(FLOOR + 'boss.html', """
            <script type="importmap">{"imports":{"ui/":"../../shared/ui/"}}</script>
            <script type="module" src="./sub/game.js"></script>
            <script>link.href='../../shared/ui/menu.css';</script>
            <a href="index.html">back</a>""")
        self.write(FLOOR + 'sub/game.js', "import {show as open} from 'ui/menu.js?v=2';")
        self.write(UI, "import {privateName} from './private.js';")
        self.write('docs/shared/ui/private.js', "import './menu.js';")
        self.write('docs/shared/ui/menu.css', 'body {}')
        self.write('docs/demos/floor-002/index.html', """<script>import('../floor-001/boss.js')</script>""")
        self.write(FLOOR + 'boss.js', "import '../../shared/ui/menu.js';")
        result = scan(self.root, {'S02': {'exports': {UI: ['show']}}}, [UI, 'unknown'])
        self.assertEqual(result['entry_count'], 2)
        self.assertEqual(result['affected'], {UI: ['001', '002'], 'unknown': []})
        self.assertEqual(result['dependencies']['docs/shared/ui/menu.css'], ['001'])
        self.assertEqual(result['warnings'], [])
        self.assertIn(UI + '#show', scan(self.root, {})['warnings'][0])

    def test_bundled_sources_are_separate(self):
        self.write(FLOOR + 'index.html', '<a href="./mobile/?touch=1">mobile</a>')
        page = FLOOR + 'mobile/index.html'
        self.write(page, '<script>/* bundled */</script>')
        source = 'floors/floor-001/src/game.js'
        self.write(source, "import '../../../docs/shared/ui/menu.js';")
        report = scan(self.root, {}, [UI, page])
        self.assertEqual(report['source_hints'], {UI: [source]})
        self.assertEqual(report['affected'], {UI: [], page: ['001']})

    def test_missing_and_external(self):
        self.write(FLOOR + 'index.html', """<script src="https://example.org/lib.js"></script>
            <script>import('../../shared/gone.js')</script>""")
        report = scan(self.root, {}, ['docs/shared/gone.js'])
        self.assertEqual(report['affected']['docs/shared/gone.js'], ['001'])
        self.assertEqual(len(report['warnings']), 1)

    def test_ai_links_match_generator(self):
        def link(path):
            lines = path.read_text(encoding='utf-8').splitlines()
            return [line for line in lines if '/systems/integration/README.md' in line]
        with patch.object(build_seo_files, 'DOCS', self.root):
            build_seo_files.build_llms_files([], [], 'test')
        for name in ('llms.txt', 'llms-full.txt'):
            lines = link(self.root / name)
            self.assertEqual(len(lines), 1)
            self.assertIn('validate_integration.py --json', lines[0])
            self.assertEqual(lines, link(ROOT / 'docs' / name))


if __name__ == '__main__':
    unittest.main()
