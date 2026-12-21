"""AI-assisted synthetic fixtures. No observations from this file enter the report."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from integration_adoption import apply_evidence, build, recommend, render

ENTRY = 'docs/demos/floor-001/index.html'
API = 'docs/shared/ui/menu.js'
EXAMPLE = 'docs/shared/ui/example-floor-001.js'


def system(*files):
    return dict(trigger='測試', kind='可用', sources=list(files),
                exports={p: ['open'] for p in files if p.endswith('.js')})


class AdoptionTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.write('floors/INDEX.md', '| 001 | test |\n| 002 | test |')
        self.write(ENTRY, """<a href="./mobile/">go</a>
            <script>import('../../shared/ui/example-floor-001.js')</script>
            <link rel="stylesheet" href="../../shared/ui/style.css">""")
        self.write('docs/demos/floor-001/mobile/index.html', '<script src="../app.js"></script>')
        self.write('docs/demos/floor-001/app.js', "import {open} from '../../shared/ui/menu.js?v=2'")
        self.write(API, 'export function open() {}')
        self.write(EXAMPLE, 'export function open() {}')
        self.write('docs/shared/ui/style.css', 'body{}')
        self.entries = {'S99': system(API), 'S98': system(EXAMPLE, 'docs/shared/ui/style.css'),
                        'S97': system('docs/shared/extra.js'), 'S96': system('spec.md'), 'X01': {}}
        self.report = build(self.root, self.entries, 'sha')
        self.row = self.report['floors']['001']
        self.cells = self.row['checks']

    def write(self, path, text):
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding='utf-8')

    def evidence(self, **overrides):
        check = dict(entry=ENTRY, status='PASS', method='直接共用', ids=['S99'], source=API,
                     evidence_kind='隔離執行', location='app.js:1', expected='visible',
                     observed='visible', evidence=['record.json'])
        check.update(overrides)
        return {'floor': '001', 'target_sha': 'sha', 'checks': [check]}

    def test_trace_and_exclusions(self):
        self.assertEqual(self.cells['S99']['level'], 'L2')
        self.assertEqual(self.cells['S99']['paths'][0][0], ENTRY)
        self.assertEqual(self.cells['S99']['paths'][0][-1], API)
        self.assertEqual(len(self.cells['S99']['paths'][0]), 4)
        self.assertEqual(self.cells['S98']['state'], '樣式待查')
        self.assertEqual(self.cells['S97']['state'], '待查')
        self.assertEqual(self.cells['S96']['state'], '契約待查')
        self.assertNotIn('X01', self.cells)
        self.assertEqual(self.report['floors']['002']['checks'], {})

    def test_build_hint_and_module_test_are_not_runtime(self):
        self.write('floors/floor-001/build.js', "import '../../docs/shared/extra.js'")
        report = build(self.root, self.entries, 'sha', {'docs/shared/extra.js': {'passed': 3}})
        cell = report['floors']['001']['checks']['S97']
        self.assertEqual(report['systems']['S97']['level'], 'L1')
        self.assertEqual(cell['state'], '打包待查')
        self.assertIsNone(cell['level'])

    def test_incomplete_suite_never_grants_l1(self):
        report = build(self.root, self.entries, 'sha', {'docs/shared/ui/': {'warning': 'skipped'}})
        self.assertEqual(report['systems']['S99']['level'], 'L0')
        self.assertIn('skipped', report['warnings'])

    def test_missing_module_is_never_counted(self):
        self.write(ENTRY, '<script src="../../shared/extra.js"></script>')
        report = build(self.root, self.entries, 'sha')
        self.assertIsNone(report['floors']['001']['checks']['S97']['level'])
        self.assertIn('extra.js', report['warnings'][0])

    def test_no_evidence_promotion(self):
        for overrides in (dict(evidence_kind='靜態'), dict(evidence=[]), dict(observed=None),
                          dict(entry='elsewhere'), dict(source=EXAMPLE), dict(regression={})):
            with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                apply_evidence(build(self.root, self.entries, 'sha'), [self.evidence(**overrides)])
        for sha in ('old', None):
            with self.assertRaises(ValueError):
                apply_evidence(build(self.root, self.entries, sha), [self.evidence()])

    def test_runtime_and_regression(self):
        for level, extra in [('L3', {}), ('L4', {'regression': {'reentry': 'log:3'}})]:
            report = build(self.root, self.entries, 'sha')
            apply_evidence(report, [self.evidence(**extra)])
            self.assertEqual(report['floors']['001']['checks']['S99']['level'], level)
            with self.assertRaises(ValueError):
                apply_evidence(report, [self.evidence()])

    def test_custom_and_scope(self):
        apply_evidence(self.report, [self.evidence(ids=['S97'], method='自訂'),
                                     self.evidence(ids=['S96'], status='N/A')])
        self.assertEqual(self.cells['S97']['state'], '自訂等價')
        self.assertIsNone(self.cells['S97']['level'])
        self.assertEqual(self.cells['S96']['state'], '不適用')

    def test_gap_requires_explicit_review_and_failure_wins(self):
        gap = self.evidence(ids=['S97'], method='未接', status='PENDING',
                            applicable=True, compatible=True, equivalent=False)
        apply_evidence(self.report, [gap])
        self.assertIn('S97 試接', recommend(self.row, self.report['systems']))
        apply_evidence(self.report, [self.evidence(status='FAIL', observed='hidden')])
        for row in self.report['floors'].values():
            row['next'] = recommend(row, self.report['systems'])
        self.assertIn('S99 先重現', render(self.report))
        self.assertIn('失效', render(self.report))

    def test_no_gap_from_absence_or_contradictory_static_path(self):
        apply_evidence(self.report, [self.evidence(ids=['S97'], method='未接', status='PENDING')])
        self.assertEqual(self.cells['S97']['state'], '未接')
        with self.assertRaises(ValueError):
            apply_evidence(self.report, [self.evidence(method='未接', status='PENDING')])


if __name__ == '__main__':
    unittest.main()
