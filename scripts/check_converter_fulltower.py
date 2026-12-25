"""AI-assisted full-tower check for the Cardinal floor converter. Read-only on floors/.

Convert every floors/floor-NNN/ on its own into a temporary directory with
systems/cardinal/convert_floors.py (strict Seed audit always on; --no-audit is never
passed), then convert each passing floor a second time and compare the two outputs
byte for byte.

Exit codes (warn-first):
- default: 0 after printing the report, even when floors are refused;
- --strict: 1 when any floor is refused, errors or is not idempotent;
- --baseline FILE: 1 only for refusal keys (floor + reason) missing from FILE;
  combined with --strict, both apply (known refusals still fail under --strict);
- 2 on usage errors (unknown floor, no floors found, missing or unreadable
  baseline file, missing Seed SDK).

Limits:
- Reasons are the converter's own messages with digits folded to "N", so a moved
  line number does not count as a new reason. A reworded message does.
- Only the converter and the Seed strict audit judge a floor; nothing here
  checks lore, balance or the playable demos.
"""
import argparse
import contextlib
import io
import json
from pathlib import Path
import re
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
CARDINAL = ROOT / 'systems' / 'cardinal'
FLOOR_NAME = re.compile(r'^floor-\d{3}$')
DIGITS = re.compile(r'\d+')


def load_converter():
    if str(CARDINAL) not in sys.path:
        sys.path.insert(0, str(CARDINAL))
    import convert_floors
    return convert_floors


def reason_key(line):
    """A converter message without its numbers (line, column, counts)."""
    return DIGITS.sub('N', line.strip())


def run_converter(cf, floors_dir, name, out, sdk):
    argv = ['--floors', str(floors_dir), '--only', name, '--out', str(out), '--seed-sdk', str(sdk)]
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        try:
            code = cf.main(argv)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 2
        except Exception as e:  # e.g. a malformed world-pack.yaml: keep the true cause
            code = 2
            print(f'error: {type(e).__name__}: {e}', file=buf)
    return code, buf.getvalue()


def refusal_reasons(text):
    """'- ...' lines under the refusal header, else the audit or error lines."""
    reasons, inside = [], False
    for line in text.splitlines():
        if line.startswith('✗ '):
            inside = True
        elif inside and line.startswith('    - '):
            reasons.append(line[6:])
        elif line.startswith('  preserved extras'):
            inside = False
    if reasons:
        return reasons
    if 'Seed audit (strict): FAILED' in text:
        tail = text.split('Seed audit (strict): FAILED', 1)[1]
        lines = [x.strip() for x in tail.splitlines() if x.strip() and not x.startswith('Output not replaced')]
        return ['seed audit: ' + x for x in lines] or ['seed audit failed']
    errors = [x for x in text.splitlines() if x.startswith('error:')]
    if errors:
        return errors
    # Fall back to the converter's own lines (e.g. an unknown world-pack.yaml
    # field) instead of hiding the true cause behind a generic message.
    lines = [x.strip() for x in text.splitlines()
             if x.strip() and not x.startswith('  preserved extras')
             and not x.startswith('Output not replaced')]
    flagged = [x for x in lines if any(k in x.lower() for k in
               ('world-pack', 'unknown', 'invalid', 'failed', 'refused'))]
    return flagged or lines[-5:] or ['converter exited without a reason']


def snapshot(root):
    return {p.relative_to(root).as_posix(): p.read_bytes() for p in sorted(root.rglob('*')) if p.is_file()}


def check_floor(cf, floors_dir, name, sdk, work):
    first, second = work / f'{name}-a', work / f'{name}-b'
    code, text = run_converter(cf, floors_dir, name, first, sdk)
    if code != 0:
        status = 'refused' if code == 1 else 'error'
        reasons = refusal_reasons(text)
        return {'floor': name, 'status': status, 'exit': code, 'reasons': reasons,
                'reason_keys': sorted({reason_key(r) for r in reasons}), 'idempotent': None}
    code2, text2 = run_converter(cf, floors_dir, name, second, sdk)
    a = snapshot(first)
    b = snapshot(second) if code2 == 0 else {}
    diff = sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k))
    result = {'floor': name, 'status': 'pass', 'exit': 0, 'reasons': [], 'reason_keys': [],
              'files': len(a), 'idempotent': code2 == 0 and not diff}
    if code2 != 0:
        result['idempotence_detail'] = refusal_reasons(text2)
    elif diff:
        result['idempotence_detail'] = diff[:20]
    return result


def scan(floors_dir, sdk, only=None):
    cf = load_converter()
    names = sorted(p.name for p in floors_dir.iterdir() if p.is_dir() and FLOOR_NAME.match(p.name))
    if only:
        names = [n for n in names if n in only]
    started = time.monotonic()
    with tempfile.TemporaryDirectory(prefix='fulltower-') as tmp:
        results = [check_floor(cf, floors_dir, n, sdk, Path(tmp)) for n in names]
    return {'floors_dir': str(floors_dir), 'total': len(results),
            'pass': sum(r['status'] == 'pass' for r in results),
            'refused': [r['floor'] for r in results if r['status'] == 'refused'],
            'errors': [r['floor'] for r in results if r['status'] == 'error'],
            'not_idempotent': [r['floor'] for r in results if r['idempotent'] is False],
            'seconds': round(time.monotonic() - started, 1), 'results': results}


def new_refusals(report, baseline):
    known = {(r['floor'], k) for r in baseline.get('results', []) for k in r.get('reason_keys', [])}
    return [(r['floor'], k) for r in report['results'] for k in r['reason_keys'] if (r['floor'], k) not in known]


def print_report(report):
    print(f"{'floor':<10} {'status':<8} {'idem':<5} first reason")
    for r in report['results']:
        idem = {True: 'yes', False: 'NO', None: '-'}[r['idempotent']]
        print(f"{r['floor']:<10} {r['status']:<8} {idem:<5} {(r['reasons'] or [''])[0][:100]}")
    print(f"\ntotal {report['total']}, pass {report['pass']}, refused {len(report['refused'])}, "
          f"errors {len(report['errors'])}, not idempotent {len(report['not_idempotent'])}, "
          f"{report['seconds']} s")
    if report['refused']:
        print('refused: ' + ' '.join(n.removeprefix('floor-') for n in report['refused']))


def main(argv=None, root=ROOT):
    ap = argparse.ArgumentParser(description='Convert every floor alone with the strict Seed audit and report.')
    ap.add_argument('--floors', default=str(root / 'floors'), help="floors directory (default: the repo's)")
    ap.add_argument('--floor', action='append', metavar='NNN', help='only this floor (repeatable), e.g. 007')
    ap.add_argument('--seed-sdk', help='The Seed checkout holding sdk/python (default: as the converter finds it)')
    ap.add_argument('--json', metavar='PATH', help='also write the full report as JSON')
    ap.add_argument('--strict', action='store_true',
                    help='exit 1 on any refusal, error or idempotence failure (also applies with --baseline)')
    ap.add_argument('--baseline', metavar='JSON',
                    help='exit 1 only for refusal reasons not in this earlier report; '
                         'with --strict, known refusals still exit 1')
    args = ap.parse_args(argv)

    baseline = None
    if args.baseline:
        try:
            baseline = json.loads(Path(args.baseline).read_text(encoding='utf-8'))
        except (OSError, ValueError) as e:
            print(f'error: cannot read baseline {args.baseline}: {e}', file=sys.stderr)
            return 2
    floors_dir = Path(args.floors)
    if not floors_dir.is_dir():
        print(f'error: no such floors directory: {floors_dir}', file=sys.stderr)
        return 2
    cf = load_converter()
    sdk = cf.find_seed_sdk(args.seed_sdk)
    if sdk is None:
        print('error: The Seed SDK not found: pass --seed-sdk PATH or set SEED_SDK', file=sys.stderr)
        return 2
    only = None
    if args.floor:
        only = {f"floor-{int(x.removeprefix('floor-')):03d}" if x.removeprefix('floor-').isdigit() else x
                for x in args.floor}
        missing = sorted(n for n in only if not (floors_dir / n).is_dir())
        if missing:
            print(f"error: no such floor: {', '.join(missing)}", file=sys.stderr)
            return 2
    report = scan(floors_dir, sdk, only)
    if report['total'] == 0:
        print(f'error: no floors found under {floors_dir}', file=sys.stderr)
        return 2
    print_report(report)
    if args.json:
        Path(args.json).write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    failed = bool(report['errors'] or report['not_idempotent'])
    if baseline is not None:
        fresh = new_refusals(report, baseline)
        for floor, key in fresh:
            print(f'NEW {floor}: {key}')
        print(f'new refusal reasons vs baseline: {len(fresh)}')
        return 1 if fresh or failed or (args.strict and report['refused']) else 0
    if args.strict:
        return 1 if failed or report['refused'] else 0
    return 0


if __name__ == '__main__':
    sys.exit(main())
