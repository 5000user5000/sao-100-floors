"""AI-assisted static dependency report. Never execute floor code or fetch URLs."""
import argparse
from collections import defaultdict, deque
from functools import lru_cache
from html.parser import HTMLParser
import json
import posixpath
import re
import subprocess

from validate_integration import ROOT, GUIDE, catalog

# Only literal module specifiers. Skip comments and unrelated quoted strings.
MODULE = re.compile(r"""
    //[^\n]* | /\*.*?\*/ |
    \.href\s*=\s*["'](?P<style>[^"'\n]+\.css(?:[?#][^"'\n]*)?)["'] |
    \b(?:import|export)\s*
    (?:
        (?:(?:[\w$]+\s*,\s*)?(?:\{(?P<names>[^{}]*)\}|\*\s*(?:as\s+[\w$]+)?)|[\w$]+)
        \s*from\s* | \(\s*
    )?
    ["'](?P<url>[^"'\n]+)["'] |
    "(?:\\.|[^"\\\n])*" | '(?:\\.|[^'\\\n])*' | `(?:\\.|[^`\\])*`
""", re.S | re.X)


def imports(code):
    for match in MODULE.finditer(code):
        if match['style']:
            yield match['style'], set()
        elif match['url']:
            names = re.sub(r'//[^\n]*|/\*.*?\*/', '', match['names'] or '', flags=re.S)
            yield match['url'], {n.split()[0] for n in names.split(',') if n.strip()}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.mapping = {}
        self.script = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script':
            self.script = attrs.get('type', '')
            if attrs.get('src'):
                self.refs.append((attrs['src'], set()))
        if tag == 'a' and re.search(r'(?:\.html|/)(?:[?#]|$)', attrs.get('href') or ''):
            self.refs.append((attrs['href'], set()))
        if tag == 'link' and attrs.get('href') and attrs.get('rel') in ('stylesheet', 'modulepreload'):
            self.refs.append((attrs['href'], set()))

    def handle_data(self, data):
        if self.script == 'importmap':
            try:
                mapping = json.loads(data)['imports']
            except (ValueError, TypeError, KeyError):
                return
            if isinstance(mapping, dict):
                self.mapping.update({k: v for k, v in mapping.items() if isinstance(v, str)})
        elif self.script in ('', 'module', 'text/javascript', 'application/javascript'):
            self.refs.extend(imports(data))

    def handle_endtag(self, tag):
        if tag == 'script':
            self.script = None


def source_hints(root):
    """Literal paths in floor source/build scripts may be bundled or unused."""
    hints = defaultdict(set)
    for file in (root / 'floors').glob('floor-[0-9][0-9][0-9]/**/*'):
        if file.suffix not in ('.js', '.mjs', '.ts', '.css') or not file.is_file():
            continue
        if not file.resolve().is_relative_to(root):
            continue
        text = file.read_text(encoding='utf-8')
        for path in re.findall(r"""["'](?:[./]+)?(docs/shared/[\w./-]+)["'?#]""", text):
            hints[path].add(file.relative_to(root).as_posix())
    return {p: sorted(files) for p, files in sorted(hints.items())}


def scan(root, entries, changed=(), *, traces=None):
    root = root.resolve()
    used = defaultdict(set)
    warnings = set()
    declared = defaultdict(set)
    for entry in entries.values():
        for path, names in entry.get('exports', {}).items():
            declared[path].update(names)

    @lru_cache(None)
    def read(path):
        file = root / path
        if not file.resolve().is_relative_to(root) or not file.is_file():
            return None
        if file.suffix not in ('.js', '.mjs', '.ts', '.html', '.css'):
            return [], {}
        code = file.read_text(encoding='utf-8')
        if file.suffix == '.html':
            page = Page()
            page.feed(code)
            return page.refs, page.mapping
        if file.suffix == '.css':
            return [(url, set()) for url in re.findall(
                r"""@import\s+(?:url\(\s*)?["']([^"']+)["']""", code)], {}
        return list(imports(code)), {}

    roots = sorted((root / 'docs/demos').glob('floor-[0-9][0-9][0-9]/index.html'))
    for start in roots:
        floor = start.parent.name[-3:]
        entry = start.relative_to(root).as_posix()
        todo = deque([(entry, entry, (entry,))])
        seen = set()
        while todo:
            path, page, chain = todo.popleft()
            if (path, page) in seen:
                continue
            seen.add((path, page))
            mapping = (read(page) or ([], {}))[1]
            keys = sorted(mapping, key=len, reverse=True)
            used[path].add(floor)
            result = read(path)
            if result is None:
                warnings.add(f'{floor}: missing or unsafe path {path}')
                continue
            if traces is not None:
                # Breadth-first order keeps one shortest resolved path per floor.
                traces.setdefault(floor, {}).setdefault(path, chain)
            for url, names in result[0]:
                base = path
                for key in keys:
                    if key == url or (key.endswith('/') and url.startswith(key)):
                        base, url = page, mapping[key] + url[len(key):]
                        break
                if not url.startswith(('./', '../')) and not (
                        path.endswith(('.html', '.css')) and ':' not in url and not url.startswith('/')):
                    continue
                local = re.split('[?#]', url)[0]
                if local.endswith('/'):
                    local += 'index.html'
                target = posixpath.normpath(posixpath.join(posixpath.dirname(base), local))
                if not target.startswith('docs/'):
                    continue
                if target.endswith('.html') and not target.startswith(f'docs/demos/floor-{floor}/'):
                    continue
                todo.append((target, target if target.endswith('.html') else page, chain + (target,)))
                if (path.startswith('docs/shared/') and
                        posixpath.dirname(path) == posixpath.dirname(target)):
                    continue
                if target.startswith('docs/shared/'):
                    for name in names - declared[target]:
                        warnings.add(f'{path} imports unlisted {target}#{name}')

    changes = sorted(set(changed))
    return {
        'entry_count': len(roots),
        'source_hints': source_hints(root),
        'dependencies': {p: sorted(users) for p, users in sorted(used.items())
                         if any(not p.startswith(f'docs/demos/floor-{f}/') for f in users)},
        'affected': {p: sorted(used.get(p, ())) for p in changes},
        'warnings': sorted(warnings),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths', nargs='*', help='repository-relative paths')
    parser.add_argument('--base', help='compare committed paths against this Git revision')
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args()
    if args.base:
        diff = subprocess.check_output(
            ['git', 'diff', '--name-only', '--no-renames', '-z', '--end-of-options',
             args.base, 'HEAD', '--'], cwd=ROOT)
        args.paths.extend(diff.decode().split('\0')[:-1])
    report = scan(ROOT, catalog(ROOT), args.paths)
    if args.base and str(GUIDE) not in args.paths and any(p.startswith('docs/shared/') for p in args.paths):
        report['warnings'].append('Shared changes without an integration guide update.')
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return
    print(f"Static references from {report['entry_count']} floor entries (not runtime verification)")
    if not report['entry_count']:
        print('No entries found. Check sparse checkout.')
    for warning in report['warnings']:
        print('Review:', repr(warning))
    filtered = args.paths or args.base
    for path, sources in report['source_hints'].items():
        if not filtered or path in report['affected'] or any(s in report['affected'] for s in sources):
            print('Check build references:', repr(path), repr(sources))
    for path, floors in report['affected' if filtered else 'dependencies'].items():
        if floors or not args.base:
            print(repr(path), ', '.join(floors) or 'no static reference found')


if __name__ == '__main__':
    main()
