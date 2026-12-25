"""AI-assisted static ES module link check. Never execute floor code or fetch URLs.

Scan docs/demos and docs/shared for literal imports and re-exports, then check that
the target file exists and really exports the requested names.

Limits:
- Paths are checked in the repository tree, not on the deployed site. Absolute, CDN
  and unmapped bare specifiers are skipped. Import map "scopes" are not read.
- Dynamic import() is checked for file existence only, and only for plain string
  literals. Variables and template strings are counted as SKIPPED_DYNAMIC.
- CommonJS exports are not parsed. "export * from" is followed at most 5 levels.
  A name that may come from either, or from an external "export *", is listed as
  unresolved and never as an issue.
- Function signatures, unused local export names and runtime behaviour are not checked.
"""
import argparse
from bisect import bisect_right
from collections import defaultdict, namedtuple
from functools import lru_cache
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import posixpath
import re
import sys
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
TARGETS = ('docs/demos', 'docs/shared')
STAR_DEPTH = 5

# Strings and comments share one pattern, so "https://..." is never cut as a comment.
TOKEN = re.compile(r"""
    (?P<space>\s+ | //[^\n]* | /\*.*?\*/) |
    (?P<string>"(?:\\.|[^"\\\n])*" | '(?:\\.|[^'\\\n])*') |
    (?P<number>0[xXoObB][\w]+ | (?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?) |
    (?P<word>[\w$]+) |
    (?P<punct>=> | \.\.\. | \+\+ | -- | .)
""", re.S | re.X)
REGEX = re.compile(r'/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\[\n])+/[a-z]*')
TEMPLATE = re.compile(r'(?:\\.|\$(?!\{)|[^`\\$])*(?P<end>`|\$\{|\Z)', re.S)
BEFORE_REGEX = {'return', 'typeof', 'case', 'in', 'of', 'do', 'else', 'void', 'delete',
                'throw', 'new', 'instanceof', 'await', 'yield'}
OPEN, CLOSE = {'(', '[', '{'}, {')', ']', '}'}

Token = namedtuple('Token', 'kind text pos newline')
# names: requested exports. dynamic: import(). literal: False means it cannot be resolved.
Link = namedtuple('Link', 'url names dynamic literal line')
Module = namedtuple('Module', 'links exports stars commonjs')


def tokenize(code):
    tokens, stack = [], []
    pos, newline, after_condition = 0, False, False

    def template(start):
        """Consume template text and return the next code position."""
        match = TEMPLATE.match(code, start)
        if match['end'] == '${':
            stack.append('`')
        else:
            tokens.append(Token('template', '', start, False))
        return match.end()

    while pos < len(code):
        char, last = code[pos], tokens[-1] if tokens else None
        if char == '`':
            tokens.append(Token('punct', '`', pos, newline))
            pos, newline = template(pos + 1), False
            continue
        if char == '}' and stack and stack[-1] == '`':
            stack.pop()
            tokens.append(Token('punct', ',', pos, newline))
            pos, newline = template(pos + 1), False
            continue
        if char == '/' and code[pos + 1:pos + 2] not in ('/', '*'):
            allowed = (last is None or
                       last.kind == 'word' and last.text in BEFORE_REGEX or
                       last.kind == 'punct' and last.text not in (')', ']', '}', '++', '--') or
                       last.text == ')' and after_condition)
            match = REGEX.match(code, pos) if allowed else None
            if match:
                tokens.append(Token('regex', '', pos, newline))
                pos, newline = match.end(), False
                continue
        match = TOKEN.match(code, pos)
        kind, text = match.lastgroup, match.group()
        if kind == 'space':
            newline = newline or '\n' in text
        else:
            if kind == 'punct' and text in OPEN:
                stack.append('if' if text == '(' and last and
                             last.text in ('if', 'while', 'for', 'with') else text)
            elif kind == 'punct' and text in CLOSE and stack:
                after_condition = stack.pop() == 'if'
            tokens.append(Token(kind, text, pos, newline))
            newline = False
        pos = match.end()
    return tokens


def unquote_js(token):
    return re.sub(r'\\(.)', r'\1', token.text[1:-1]) if token.kind == 'string' else token.text


def parse_module(code, first_line=1):
    tokens = tokenize(code)
    end = Token('end', '', len(code), True)
    breaks = [m.start() for m in re.finditer('\n', code)]
    links, exports, stars = [], set(), []

    def at(i):
        return tokens[i] if i < len(tokens) else end

    def add(token, url, names=(), dynamic=False, literal=True):
        line = first_line + bisect_right(breaks, token.pos)
        links.append(Link(url, frozenset(names), dynamic, literal, line))

    def braces(i):
        """Read { a as b, c } from the opening brace. Return pairs and next index."""
        pairs, item, i = [], [], i + 1
        while at(i).kind != 'end':
            if at(i).text in (',', '}') and at(i).kind == 'punct':
                if item:
                    pairs.append((unquote_js(item[0]), unquote_js(item[-1])))
                item = []
                if at(i).text == '}':
                    return pairs, i + 1
            else:
                item.append(at(i))
            i += 1
        return pairs, i

    def source(i):
        return at(i + 1) if at(i).text == 'from' and at(i + 1).kind == 'string' else None

    def is_method(i):
        """Tell { import(slot) { ... } } from a dynamic import() call."""
        depth = 0
        while at(i).kind != 'end':
            if at(i).kind == 'punct':
                depth += (at(i).text in OPEN) - (at(i).text in CLOSE)
                if depth == 0:
                    return at(i + 1).text == '{' and not at(i + 1).newline
            i += 1
        return False

    def binding(i):
        """Collect names from an identifier or destructuring pattern."""
        if at(i).kind == 'word':
            exports.add(at(i).text)
            return i + 1
        depth = 0
        skip = None  # Depth at which a default value or computed key is being skipped.
        while at(i).kind != 'end':
            token = at(i)
            if token.kind == 'punct' and token.text in OPEN:
                depth += 1
            elif token.kind == 'punct' and token.text in CLOSE:
                depth -= 1
                if skip is not None and depth < skip:
                    skip = None
                if depth == 0:
                    return i + 1
            elif token.text == ',' and depth == skip:
                skip = None
            elif skip is None and token.text == '=':
                skip = depth
            elif skip is None and token.kind == 'word' and at(i + 1).text != ':':
                exports.add(token.text)
            i += 1
        return i

    def declaration(i):
        """Read every declarator in: export const a = 1, { b } = value"""
        while True:
            i = binding(i)
            depth = 0
            while True:
                token, last = at(i), at(i - 1)
                ended = last.kind != 'punct' or last.text in CLOSE | {'`'}
                if token.kind == 'end' or depth == 0 and (
                        token.text in (';', '}') and token.kind == 'punct' or
                        token.newline and ended and token.kind != 'punct' and
                        token.text not in ('in', 'instanceof')):
                    return
                if token.kind == 'punct':
                    # Template parts use a synthetic comma, so skip whole templates.
                    if token.text == '`':
                        i = template_end(i)
                        continue
                    depth += (token.text in OPEN) - (token.text in CLOSE)
                    if token.text == ',' and depth == 0:
                        break
                i += 1
            i += 1

    def template_end(i):
        level = 0
        while at(i).kind != 'end':
            if at(i).text == '`' and at(i).kind == 'punct':
                level += 1
            elif at(i).kind == 'template':
                level -= 1
                if level == 0:
                    return i + 1
            i += 1
        return i

    for i, token in enumerate(tokens):
        if token.kind != 'word' or token.text not in ('import', 'export'):
            continue
        if i and tokens[i - 1].kind == 'punct' and tokens[i - 1].text == '.':
            continue
        after = at(i + 1)
        if token.text == 'import':
            if after.kind == 'string':
                add(token, unquote_js(after))
            elif after.text == '(' and after.kind == 'punct':
                if is_method(i + 1):
                    continue
                literal = at(i + 2).kind == 'string' and at(i + 3).text in (')', ',')
                add(token, unquote_js(at(i + 2)) if literal else '', (), True, literal)
            else:
                names, j = set(), i + 1
                if after.kind == 'word' and source(i + 2) or at(i + 2).text == ',':
                    names.add('default')
                    j = i + 3 if at(i + 2).text == ',' else i + 2
                if at(j).text == '{':
                    pairs, j = braces(j)
                    names.update(old for old, _ in pairs)
                elif at(j).text == '*':
                    j += 3
                if source(j):
                    add(token, unquote_js(source(j)), names)
        elif after.text == '{':
            pairs, j = braces(i + 1)
            exports.update(new for _, new in pairs)
            if source(j):
                add(token, unquote_js(source(j)), {old for old, _ in pairs})
        elif after.text == '*':
            if at(i + 2).text == 'as':
                exports.add(unquote_js(at(i + 3)))
                target = source(i + 4)
            else:
                target = source(i + 2)
                if target:
                    stars.append(unquote_js(target))
            if target:
                add(token, unquote_js(target))
        elif after.text == 'default':
            exports.add('default')
        elif after.text in ('const', 'let', 'var'):
            declaration(i + 2)
        elif after.text in ('function', 'class', 'async'):
            j = i + 2 + (after.text == 'async')
            j += at(j).text == '*'
            exports.add(at(j).text)

    commonjs = not exports and not stars and any(
        a.text == 'module' and b.text == '.' and c.text == 'exports' or
        a.text == 'exports' and b.text == '.'
        for a, b, c in zip(tokens, tokens[1:], tokens[2:]))
    return Module(links, frozenset(exports), tuple(stars), commonjs)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.sources, self.mapping = [], [], {}
        self.script, self.body, self.line = None, [], 1

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            attrs = dict(attrs)
            self.script = (attrs.get('type') or '').strip().lower()
            self.body, self.line = [], None
            if attrs.get('src'):
                self.sources.append(attrs['src'])
                self.script = None

    def handle_data(self, data):
        if self.script is not None:
            self.line = self.line or self.getpos()[0]
            self.body.append(data)

    def handle_endtag(self, tag):
        if tag != 'script' or self.script is None:
            return
        body = ''.join(self.body)
        if self.script == 'importmap':
            try:
                mapping = json.loads(body)['imports']
                self.mapping.update({k: v for k, v in mapping.items() if isinstance(v, str)})
            except (ValueError, TypeError, KeyError, AttributeError):
                pass
        elif self.script in ('', 'module', 'text/javascript', 'application/javascript'):
            links = parse_module(body, self.line or 1).links
            # Classic scripts can use import(), but not static import.
            self.links += [x for x in links if x.dynamic or self.script == 'module']
        self.script = None


def scan(root, targets=TARGETS):
    root = Path(root).resolve()

    @lru_cache(None)
    def listing(folder):
        try:
            return frozenset(os.listdir(root / folder))
        except OSError:
            return frozenset()

    @lru_cache(None)
    def exists(path):
        """Case-sensitive on every platform, like GitHub Pages."""
        parts = path.split('/')
        return (all(part in listing('/'.join(parts[:i])) for i, part in enumerate(parts)) and
                (root / path).is_file())

    def locate(base, url, page=None):
        """Return a repository path, or None when the URL is external or unmapped."""
        if page and not url.startswith(('./', '../')):
            mapping = pages[page].mapping
            for key in sorted(mapping, key=len, reverse=True):
                if key == url or key.endswith('/') and url.startswith(key):
                    base, url = page, mapping[key] + url[len(key):]
                    break
        if not url.startswith(('./', '../')):
            return None
        path = unquote(re.split('[?#]', url)[0])
        path = posixpath.normpath(posixpath.join(posixpath.dirname(base), path))
        return None if path.startswith('..') else path

    @lru_cache(None)
    def module(path):
        return parse_module((root / path).read_text(encoding='utf-8-sig', errors='replace'))

    def exported(path, page, depth=0, trail=()):
        """Return known names and whether the list is complete."""
        info = module(path)
        names, complete = set(info.exports), not info.commonjs
        for url in info.stars:
            target = locate(path, url, page)
            if target in trail + (path,):
                continue
            if target is None or depth >= STAR_DEPTH or not exists(target):
                complete = False
                continue
            found, known = exported(target, page, depth + 1, trail + (path,))
            names |= found - {'default'}
            complete = complete and known
        return names, complete

    files = sorted(p.relative_to(root).as_posix() for folder in targets
                   for p in (root / folder).rglob('*')
                   if p.suffix in ('.js', '.mjs', '.html') and p.is_file())
    pages, links = {}, {}
    for path in files:
        if path.endswith('.html'):
            page = Page()
            page.feed((root / path).read_text(encoding='utf-8-sig', errors='replace'))
            page.close()
            pages[path], links[path] = page, page.links
        else:
            links[path] = module(path).links

    # An import map belongs to a page, so find which pages load each module.
    owners = defaultdict(set)
    for page, info in pages.items():
        if not info.mapping:
            continue
        todo = [locate(page, './' + s if ':' not in s and s[0] not in './' else s)
                for s in info.sources]
        todo.append(page)
        while todo:
            path = todo.pop()
            if path not in links or page in owners[path]:
                continue
            owners[path].add(page)
            todo += [locate(path, x.url, page) for x in links[path] if x.literal]

    issues, unresolved, skipped = set(), set(), 0
    checked = 0
    for path in files:
        for link in links[path]:
            if not link.literal:
                skipped += 1
                continue
            hit = False
            for page in sorted(owners[path]) or [None]:
                target = locate(path, link.url, page)
                if target is None:
                    continue
                hit = True
                if not exists(target):
                    issues.add(('MISSING_FILE', path, link.line, target, ''))
                elif link.names and target.endswith(('.js', '.mjs')):
                    names, complete = exported(target, page)
                    for name in link.names - names:
                        kind = 'MISSING_DEFAULT' if name == 'default' else 'MISSING_EXPORT'
                        (issues if complete else unresolved).add(
                            (kind, path, link.line, target, name))
            checked += hit

    def rows(found):
        keys = ('kind', 'source', 'line', 'target', 'symbol')
        return [dict(zip(keys, (*row[:4], row[4] or None)))
                for row in sorted(found, key=lambda r: r[1:] + r[:1])]

    return {'scanned': len(files), 'checked_links': checked, 'count': len(issues),
            'issues': rows(issues), 'unresolved': rows(unresolved),
            'skipped': {'SKIPPED_DYNAMIC': skipped}}


def main(argv=None, root=ROOT):
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--warn', action='store_true', help='always exit 0')
    parser.add_argument('--json', action='store_true', help='print a JSON report')
    args = parser.parse_args(argv)
    report = scan(root)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"Scanned {report['scanned']} files, checked {report['checked_links']} "
              f"local links: {report['count']} issue(s), "
              f"{len(report['unresolved'])} unresolved")
        for label, found in (('', report['issues']), ('UNRESOLVED ', report['unresolved'])):
            for x in found:
                name = f"#{x['symbol']}" if x['symbol'] else ''
                print(f"{label}[{x['kind']}] {x['source']}:{x['line']} -> {x['target']}{name}")
        if not report['scanned']:
            print('No files found. Check sparse checkout.')
    return 1 if report['count'] and not args.warn else 0


if __name__ == '__main__':
    sys.exit(main())
