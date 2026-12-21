"""AI-assisted adoption report. Static by default. See systems/integration/README.md."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re
import subprocess

from integration_impact import scan
from validate_integration import ROOT, catalog


def module_tests():
    """Explicit opt-in. Only these pure Node suites, never browser/demo entry points."""
    results = {}
    for directory in ('exploration', 'quest-log', 'stats'):
        prefix = f'docs/shared/{directory}/'
        files = sorted(str(p.relative_to(ROOT)) for p in (ROOT / prefix / 'tests').glob('*.test.mjs'))
        if not files:
            results[prefix] = {'warning': f'No tests in {prefix}tests'}
            continue
        cmd = ['node', '--test', '--test-reporter=tap', *files]
        try:
            run = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as error:
            results[prefix] = {'command': cmd, 'warning': str(error)}
            continue
        counts = dict(re.findall(r'^# (tests|pass) (\d+)$', run.stdout, re.M))
        if run.returncode or not int(counts.get('pass', 0)) or counts['pass'] != counts.get('tests'):
            results[prefix] = {'command': cmd, 'warning': f'{prefix} tests failed or incomplete'}
            continue
        results[prefix] = {'command': cmd, 'passed': int(counts['pass'])}
    return results


def runtime(path):
    # Only declared APIs, excluding examples, tooling, tests and declarations.
    p = Path(path)
    return (p.suffix in {'.js', '.mjs', '.ts'} and not path.endswith('.d.ts')
            and not {'tests', 'examples', 'tools', 'synth'}.intersection(p.parts)
            and not re.match(r'^(demo|example|cli)([.-]|$)', p.name))


def build(root, entries, sha, suites=None):
    traces = {}
    impact = scan(root, entries, traces=traces)
    floors = re.findall(r'^\|\s*(\d{3})\s*\|', (root / 'floors/INDEX.md').read_text(encoding='utf-8'), re.M)
    if not floors or len(set(floors)) != len(floors) or not set(traces).issubset(floors):
        raise ValueError('Check floor IDs against floors/INDEX.md')
    systems = {}
    impact['warnings'].extend(v['warning'] for v in (suites or {}).values() if 'warning' in v)
    for key, row in sorted(entries.items()):
        if not key.startswith('S'):
            continue
        apis = sorted(p for p in row['exports'] if runtime(p))
        tests = [v for prefix, v in (suites or {}).items() if any(p.startswith(prefix) for p in apis)]
        systems[key] = dict(trigger=row['trigger'], kind=row['kind'], modules=apis,
                            level='L1' if tests and all(t.get('passed') for t in tests) else 'L0', tests=tests)
    hints = defaultdict(list)
    for target, sources in impact['source_hints'].items():
        for src in sources:
            hints[src.split('/')[1][-3:], target].append(src)
    rows = {}
    for floor in sorted(floors):
        entry = f'docs/demos/floor-{floor}/index.html'
        record = rows[floor] = {'entry': entry if floor in traces else None, 'checks': {}}
        if floor not in traces:
            continue
        paths = traces[floor]
        for key, system in systems.items():
            chains = [paths[p] for p in system['modules'] if p in paths]
            styles = [p for p in entries[key]['sources'] if p.endswith('.css') and p in paths]
            bundled = {p: hints[floor, p] for p in entries[key]['sources'] if (floor, p) in hints}
            state = ('引用' if chains else '打包待查' if bundled else '樣式待查' if styles
                     else '契約待查' if not system['modules'] else '待查')
            record['checks'][key] = dict(state=state, level='L2' if chains else None,
                                         paths=chains, styles=styles, source_hints=bundled)
    return dict(target_sha=sha, systems=systems, floors=rows, warnings=impact['warnings'],
                entry_count=impact['entry_count'], cross_checks=sorted(k for k in entries if k.startswith('X')))


def apply_evidence(report, documents):
    """Only explicit, same-revision §6 observations can change a runtime conclusion."""
    for doc in documents:
        floor = doc['floor']
        row = report['floors'][floor]
        if not report['target_sha'] or doc['target_sha'] != report['target_sha']:
            raise ValueError(f'{floor}: stale revision or dirty checkout')
        for check in doc['checks']:
            if not isinstance(check['ids'], list) or not check['ids']:
                raise ValueError(f'{floor}: missing system IDs')
            if all(k in report['cross_checks'] for k in check['ids']):
                continue
            if not row['entry'] or check['entry'] != row['entry']:
                raise ValueError(f'{floor}: wrong entry')
            if check['status'] == 'PENDING' and check.get('method') != '未接':
                continue
            refs = check['evidence']
            if (not isinstance(refs, list) or not refs or not all(isinstance(r, str) and r.strip() for r in refs)
                    or not all(str(check.get(k) or '').strip() for k in ('expected', 'observed', 'location'))):
                raise ValueError(f'{floor}: missing evidence')
            method, status = check['method'], check['status']
            if check['evidence_kind'] not in ('靜態', '隔離執行', '真人'):
                raise ValueError(f'{floor}: unknown evidence kind')
            if status == 'N/A':
                state = '不適用'
            elif status == 'FAIL':
                state = '失效'
            elif status == 'PENDING' and method == '未接':
                state = ('可試接' if check.get('applicable') is True and check.get('equivalent') is False
                         and check.get('compatible') is True else '未接')
            elif status == 'PASS' and method in ('直接共用', '轉接', '自訂'):
                if check['evidence_kind'] not in ('隔離執行', '真人'):
                    raise ValueError(f'{floor}: runtime observation required')
                state = '自訂等價' if method == '自訂' else '已驗'
            else:
                raise ValueError(f'{floor}: invalid status or method')
            for key in check['ids']:
                if key in report['cross_checks']:
                    continue
                cell = row['checks'][key]
                if 'observation' in cell or (state in ('可試接', '未接') and cell['paths']):
                    raise ValueError(f'{floor} {key}: conflicting observations')
                system = report['systems'][key]
                if state == '可試接' and (not system['modules'] or system['kind'] in ('草案', '淘汰')
                                      or cell['source_hints'] or any('warning' in t for t in system['tests'])):
                    raise ValueError(f'{floor} {key}: confirm module availability and build first')
                if state == '已驗':
                    if check['source'] not in system['modules']:
                        raise ValueError(f'{floor} {key}: unknown module')
                    regression = check.get('regression')
                    if regression is not None and (not isinstance(regression, dict) or not regression
                            or not all(isinstance(k, str) and k.strip() and isinstance(v, str) and v.strip()
                                       for k, v in regression.items())):
                        raise ValueError(f'{floor} {key}: invalid regression references')
                    cell['level'] = 'L4' if regression else 'L3'
                cell.update(state=state, observation=check)


def recommend(row, systems):
    if not row['entry']:
        return '未找到主入口，先核對簽出與交付範圍'
    for state, action in [('失效', '先重現與修復'), ('可試接', '試接並驗證'),
                          ('未接', '確認適用性、相容性及等價實作'),
                          ('打包待查', '核對建置產物'), ('樣式待查', '核對功能或自訂替代'),
                          ('引用', '從入口實測'), ('待查', '先查適用性與等價實作')]:
        for key, cell in row['checks'].items():
            if cell['state'] == state and systems[key]['kind'] not in ('草案', '淘汰'):
                return f'{key} {action}'
    return '核對其餘契約與跨系統檢查'


def render(report):
    rows = report['floors']
    keys = list(report['systems'])
    referenced = [sum(bool(c['paths']) for c in row['checks'].values()) for row in rows.values()]
    lines = ['## 全塔共用系統採用清單', '',
             f"版本 `{report['target_sha'] or '本機有變更'}` · {len(rows)} 層 · {report['entry_count']} 個主入口",
             '', f"{sum(bool(n) for n in referenced)} 層有靜態引用，共 {sum(referenced)} 組樓層與系統配對。"
             "零筆實測表示這份報告沒有該證據。", '', 'L0 登記 · L1 模組測試 · L2 靜態引用 · L3 入口實測 · L4 回歸。各欄證據分開計數，同層可重疊。',
             '', '|系統|何時查|模組|L2 層數|L3 層數|L4 層數|待查打包|', '|---|---|---|---:|---:|---:|---:|']
    for key, system in report['systems'].items():
        cells = [r['checks'][key] for r in rows.values() if r['entry']]
        module = '測試待查' if any('warning' in t for t in system['tests']) else system['level']
        trigger = system['trigger'].replace('<', '&lt;').replace('>', '&gt;')
        lines.append(f"|{key}|{trigger}|{module}|{sum(bool(c['paths']) for c in cells)}|"
                     f"{sum(c['level'] in ('L3','L4') for c in cells)}|{sum(c['level']=='L4' for c in cells)}|"
                     f"{sum(bool(c['source_hints']) for c in cells)}|")
    lines += ['', '空白表示待查，規表示契約，包表示打包線索，樣表示只有樣式。未找到引用仍需查自訂實作。',
              '', '|層|' + '|'.join(keys) + '|優先核對|', '|' + '---|' * (len(keys) + 2)]
    labels = {'待查': '', '契約待查': '規', '打包待查': '包', '樣式待查': '樣'}
    for floor, row in rows.items():
        if row['entry']:
            cells = []
            for c in row['checks'].values():
                label = c['level'] if c['state'] in ('引用', '已驗') else labels.get(c['state'], c['state'])
                cells.append(label + ('+包' if c['source_hints'] and label != '包' else ''))
            lines.append(f"|{floor}|" + '|'.join(cells) + f"|{row['next']}|")
    lines += ['', '未找到主入口的樓層（未評估）', '',
              '、'.join(f for f, r in rows.items() if not r['entry']) or '無', '',
              f"掃描提醒 {len(report['warnings'])} 筆。完整路徑及證據見 JSON。"]
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--test-modules', action='store_true', help='Run selected Node unit tests')
    parser.add_argument('--evidence', type=Path, action='append', default=[])
    parser.add_argument('--json', action='store_true')
    parser.add_argument('--output', type=Path, help='Also write JSON to a new file')
    args = parser.parse_args()

    def git(*cmd):
        return subprocess.check_output(['git', *cmd], cwd=ROOT, text=True).strip()
    try:
        sha = None if git('status', '--porcelain', '--untracked-files=normal') else git('rev-parse', 'HEAD')
        report = build(ROOT, catalog(ROOT), sha, module_tests() if args.test_modules else {})
        apply_evidence(report, [json.loads(p.read_text(encoding='utf-8')) for p in args.evidence])
        for row in report['floors'].values():
            row['next'] = recommend(row, report['systems'])
        payload = json.dumps(report, ensure_ascii=False, indent=2)
        if args.output:
            with args.output.open('x', encoding='utf-8') as out:
                print(payload, file=out)
        print(payload if args.json else render(report))
    except (AttributeError, KeyError, ValueError, OSError, TypeError, subprocess.SubprocessError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
