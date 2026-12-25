"""AI-assisted fixtures for the static ES module link check."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import tempfile
import unittest

from check_import_exports import main, parse_module, scan

FLOOR = 'docs/demos/floor-001/'
LIB = 'docs/shared/lib.js'


class LinkTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def write(self, name, text):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')

    def found(self, key='issues'):
        return [(x['kind'], x['target'], x['symbol']) for x in scan(self.root)[key]]

    def run_main(self, *args):
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(args, self.root)
        return code, out.getvalue()

    def test_missing_file_and_symbols(self):
        self.write(LIB, 'export function kept() {}')
        self.write(FLOOR + 'game.js', "import gone, {\n kept, lost as x } from '../../shared/lib.js';\n"
                                      "import './absent.js';")
        self.assertEqual(self.found(), [
            ('MISSING_DEFAULT', LIB, 'default'),
            ('MISSING_EXPORT', LIB, 'lost'),
            ('MISSING_FILE', FLOOR + 'absent.js', None)])
        self.assertEqual([x['line'] for x in scan(self.root)['issues']], [1, 1, 3])

    def test_export_forms(self):
        exports = parse_module('''
            export async function a() {} export function* b() {} export class c {}
            export const d = [1, 2], e = (x, y) => { return x, y; }, f = `${[1, 2]},no`;
            export const { g, h: i, j = k, ...l } = value, [m, [n]] = list
            let after = 1, hidden = 2;
            export let o
            export { p as q, r }; export * as ns from './x.js'; export default s;
        ''').exports
        self.assertEqual(exports, {*'abcdefgijlmnoqr', 'ns', 'default'})

    def test_star_reexports(self):
        self.write('docs/shared/deep.js', 'export const deep = 1; export default 2;')
        self.write(LIB, "export * from './deep.js'; export * as ns from './deep.js';"
                        "export { nope } from './deep.js';")
        self.write(FLOOR + 'game.js', "import bad, { deep, ns } from '../../shared/lib.js';")
        self.assertEqual(self.found(), [
            ('MISSING_DEFAULT', LIB, 'default'),
            ('MISSING_EXPORT', 'docs/shared/deep.js', 'nope')])

    def test_star_cycle_depth_and_external_are_not_guessed(self):
        self.write('docs/shared/a.js', "export * from './b.js';")
        self.write('docs/shared/b.js', "export * from './a.js';")
        for i in range(7):
            self.write(f'docs/shared/s{i}.js', f"export * from './s{i + 1}.js';")
        self.write('docs/shared/s7.js', 'export const far = 1;')
        self.write('docs/shared/cdn.js', "export * from 'https://example.com/x.js';")
        self.write('docs/shared/common.js', 'module.exports = { y: 1 };')
        self.write(FLOOR + 'game.js', '''
            import { cycle } from '../../shared/a.js'; import { far } from '../../shared/s0.js';
            import { x } from '../../shared/cdn.js'; import { y } from '../../shared/common.js';''')
        self.assertEqual(self.found(), [('MISSING_EXPORT', 'docs/shared/a.js', 'cycle')])
        self.assertEqual({x[2] for x in self.found('unresolved')}, {'far', 'x', 'y'})

    def test_strings_comments_regex_and_templates(self):
        links = parse_module(r'''
            const url = "https://example.com"; import a from './a.js'; // import './no1.js'
            /* import './no2.js' */ const s = "import './no3.js'"; const q = /["'`/]/.test(s);
            if (s) /'/.test(s); const n = 4 / 2; const t = `// import './no4.js' ${
              await import('./b.js')} "`; obj.import('./no5.js'); import.meta.url;
            const api = { import(slot) { return slot; } };
            import { x /* , y */ } from "./c.js";
        ''').links
        self.assertEqual([x.url for x in links], ['./a.js', './b.js', './c.js'])
        self.assertEqual(links[2].names, {'x'})

    def test_dynamic_import(self):
        self.write(FLOOR + 'game.js', '''import(name); import(`./${name}.js`); import('./x' + name);
            import('./absent.js?v=1');''')
        self.assertEqual(self.found(), [('MISSING_FILE', FLOOR + 'absent.js', None)])
        self.assertEqual(scan(self.root)['skipped'], {'SKIPPED_DYNAMIC': 3})

    def test_import_map_follows_the_page(self):
        self.write(LIB, 'export const ok = 1;')
        self.write(FLOOR + 'index.html', '''<!-- <script type="module">import './no.js'</script> -->
            <script type="importmap">{"imports": {"lib": "../../shared/lib.js",
              "kit/": "../../shared/", "cdn": "https://example.com/x.js"}}</script>
            <script>import('./classic.js')</script><script type="module" src="game.js"></script>
            <script type="module">import { bad } from 'lib';</script>''')
        self.write(FLOOR + 'game.js', '''import { ok, lost } from 'lib'; import 'kit/absent.js';
            import { any } from 'cdn'; import { other } from 'unmapped';''')
        self.assertEqual(self.found(), [
            ('MISSING_FILE', 'docs/shared/absent.js', None),
            ('MISSING_EXPORT', LIB, 'lost'),
            ('MISSING_FILE', FLOOR + 'classic.js', None),
            ('MISSING_EXPORT', LIB, 'bad')])

    def test_file_names_are_case_sensitive(self):
        self.write(LIB, '')
        self.write(FLOOR + 'game.js', "import '../../shared/Lib.js';")
        self.assertEqual(self.found(), [('MISSING_FILE', 'docs/shared/Lib.js', None)])

    def test_exit_codes_and_json(self):
        self.write(FLOOR + 'game.js', "import './absent.js';")
        self.assertEqual(self.run_main()[0], 1)
        self.assertEqual(self.run_main('--warn')[0], 0)
        code, out = self.run_main('--json')
        report = json.loads(out)
        self.assertEqual((code, report['scanned'], report['count'], len(report['issues'])),
                         (1, 1, 1, 1))
        self.write(FLOOR + 'absent.js', '')
        self.assertEqual(self.run_main()[0], 0)


if __name__ == '__main__':
    unittest.main()
