"""AI-assisted fixtures for the full-tower converter check (needs The Seed SDK copy)."""
from contextlib import redirect_stderr, redirect_stdout
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

import yaml

import check_converter_fulltower as ft

sys.path.insert(0, str(ft.CARDINAL))
import test_convert_floors as tc  # noqa: E402  fixture writers shared with the converter tests

cf = ft.load_converter()
SDK = cf.find_seed_sdk(None)
NEEDS_SDK = unittest.skipUnless(SDK, 'The Seed SDK not found: full-tower check not run')


REFUSE = {'zones/extra/note.txt': 'x\n'}   # a Seed-reserved path: the converter must refuse the floor


@NEEDS_SDK
class FullTowerTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.floors = tc.make_repo(self.root)

    def add(self, name='floor-001', **kw):
        n = int(name[-3:])
        env = dict(tc.ENV, floor=n, zone_id=f'{name}-test')
        meta = kw.pop('meta', dict(tc.README_META, floor=n))
        return tc.write_floor(self.floors, name, meta=meta, env=env, **kw)

    def run_main(self, *args):
        out = io.StringIO()
        with redirect_stdout(out), redirect_stderr(out):
            code = ft.main(['--floors', str(self.floors), *args], self.root)
        return code, out.getvalue()

    def report(self, *args):
        path = self.root / 'report.json'
        code, text = self.run_main('--json', str(path), *args)
        return code, json.loads(path.read_text(encoding='utf-8')), text

    def test_passing_floor_is_idempotent(self):
        self.add()
        code, rep, _ = self.report('--strict')
        self.assertEqual(code, 0)
        self.assertEqual((rep['total'], rep['pass'], rep['refused']), (1, 1, []))
        self.assertIs(rep['results'][0]['idempotent'], True)

    def test_refused_floor_warns_by_default_and_fails_strict(self):
        self.add()
        self.add('floor-002', extra=REFUSE)
        code, rep, text = self.report()
        self.assertEqual(code, 0)
        self.assertEqual(rep['refused'], ['floor-002'])
        reasons = rep['results'][1]['reasons']
        self.assertTrue(any('zones/extra/note.txt' in r for r in reasons), reasons)
        self.assertIn('refused: 002', text)
        self.assertEqual(self.run_main('--strict')[0], 1)
        self.assertEqual(self.run_main('--floor', '1', '--strict')[0], 0)

    def test_reserved_path_is_refused(self):
        self.add(extra={'personas/extra.md': 'persona_id: x\n'})
        _, rep, _ = self.report()
        self.assertEqual(rep['refused'], ['floor-001'])
        self.assertTrue(any('personas/extra.md' in r and 'reserved' in r for r in rep['results'][0]['reasons']))

    def test_images_skipped_and_extras_kept(self):
        d = self.add(extra={'notes/design.md': '# keep me\n'})
        (d / 'images' / 'art.png').write_bytes(b'\x89PNG')
        out = self.root / 'one'
        code, _ = ft.run_converter(cf, self.floors, 'floor-001', out, SDK)
        self.assertEqual(code, 0)
        files = ft.snapshot(out)
        self.assertFalse([k for k in files if '/images/' in k or k.endswith('art.png')], sorted(files))
        extras = yaml.safe_load(files['zones/floor-001/cardinal-extras.yaml'])
        self.assertIn('notes/design.md', json.dumps(extras, ensure_ascii=False))
        self.assertIs(self.report()[1]['results'][0]['idempotent'], True)

    def test_nondeterministic_output_is_caught(self):
        self.add()
        real, calls = ft.run_converter, []

        def drifting(cf_, floors_dir, name, out, sdk):
            code, text = real(cf_, floors_dir, name, out, sdk)
            calls.append(out)
            if len(calls) % 2 == 0:
                (out / 'zones' / name / 'README.md').write_text('drift\n', encoding='utf-8')
            return code, text
        ft.run_converter = drifting
        self.addCleanup(setattr, ft, 'run_converter', real)
        code, rep, _ = self.report()
        self.assertEqual(code, 0)
        self.assertEqual(rep['not_idempotent'], ['floor-001'])
        self.assertEqual(self.run_main('--strict')[0], 1)

    def test_baseline_flags_only_new_reasons(self):
        self.add('floor-002', extra=REFUSE)
        base = self.root / 'base.json'
        self.assertEqual(self.run_main('--json', str(base))[0], 0)
        self.assertEqual(self.run_main('--baseline', str(base))[0], 0)
        self.add('floor-003', extra=REFUSE)
        code, text = self.run_main('--baseline', str(base))
        self.assertEqual(code, 1)
        self.assertIn('NEW floor-003', text)
        self.assertNotIn('NEW floor-002', text)

    def test_unknown_floor_is_usage_error(self):
        self.assertEqual(self.run_main('--floor', '999')[0], 2)

    def test_empty_floors_dir_is_usage_error_not_pass(self):
        code, text = self.run_main('--strict')
        self.assertEqual(code, 2)
        self.assertIn('no floors found', text)

    def test_missing_baseline_is_usage_error(self):
        self.add()
        code, text = self.run_main('--baseline', str(self.root / 'nope.json'))
        self.assertEqual(code, 2)
        self.assertIn('cannot read baseline', text)

    def test_strict_still_applies_with_baseline(self):
        self.add('floor-002', extra=REFUSE)
        base = self.root / 'base.json'
        self.assertEqual(self.run_main('--json', str(base))[0], 0)
        self.assertEqual(self.run_main('--baseline', str(base))[0], 0)
        self.assertEqual(self.run_main('--baseline', str(base), '--strict')[0], 1)

    def test_unknown_world_pack_field_shows_true_cause(self):
        text = 'world-pack.yaml: unknown field "bogus"\n'
        self.assertEqual(ft.refusal_reasons(text), ['world-pack.yaml: unknown field "bogus"'])

    def test_reason_key_ignores_numbers(self):
        self.assertEqual(ft.reason_key('a.md line 12: x'), ft.reason_key('a.md line 40: x'))


if __name__ == '__main__':
    unittest.main()
