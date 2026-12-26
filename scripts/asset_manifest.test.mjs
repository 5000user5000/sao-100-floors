import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAME, addFiles, changedEntries, changesTable, checkFolder, checkMirror, duplicatePaths, fetchFiles, findManifests, manifestsAt, mergeManifests, nameHints, nameProblems, notOnMain, prefixOf, resolveConflict } from './asset_manifest.mjs';

const info = { revision: 'b'.repeat(40), license: 'CC0-1.0', author: 'test' };
const MIRROR = ['https://x.test/{revision}/{path}'];

function floor(t) {
  const root = mkdtempSync(join(tmpdir(), 'asset-manifest-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const folder = join(root, 'docs/demos/floor-000');
  mkdirSync(join(folder, 'models'), { recursive: true });
  writeFileSync(join(folder, 'models/b.glb'), 'bbb');
  writeFileSync(join(folder, 'models/a.glb'), 'aa');
  return folder;
}

test('--add writes sorted entries that pass --check and keeps earlier files', t => {
  const folder = floor(t);
  addFiles(folder, ['models/b.glb'], info);
  addFiles(folder, ['models/a.glb'], info);
  const saved = JSON.parse(readFileSync(join(folder, NAME), 'utf8'));
  assert.equal(saved.prefix, 'floor-000/');
  assert.deepEqual(Object.keys(saved.files), ['models/a.glb', 'models/b.glb']);
  assert.equal(saved.files['models/a.glb'].bytes, 2);
  assert.deepEqual(checkFolder(folder, []), []);
});

test('--check reports edited files, and moved files only when no mirror is set', t => {
  const folder = floor(t);
  addFiles(folder, ['models/a.glb', 'models/b.glb'], info);
  writeFileSync(join(folder, 'models/a.glb'), 'changed');
  rmSync(join(folder, 'models/b.glb'));
  assert.equal(checkFolder(folder, []).length, 2);
  assert.match(checkFolder(folder, MIRROR).join(), /^models\/a\.glb：與主倉/);
});

test('the mirror must hold the same bytes at the pinned commit', async t => {
  const manifest = addFiles(floor(t), ['models/a.glb'], info);
  const { sha256 } = manifest.files['models/a.glb'];
  const linked = value => async () => new Response(null, { status: 302, headers: { 'x-linked-etag': `"${value}"` } });
  const plain = (status, body) => async (_, options) => new Response(options?.method === 'HEAD' ? null : body, { status });
  const run = fetch => checkMirror(manifest, MIRROR, fetch).then(({ problems, warnings }) => [problems.length, warnings.length]);
  assert.deepEqual(await run(linked(sha256)), [0, 0]);
  assert.deepEqual(await run(linked('0'.repeat(64))), [1, 0]);
  assert.deepEqual(await run(plain(200, 'aa')), [0, 0]);
  assert.deepEqual(await run(plain(200, 'other')), [1, 0]);
  assert.deepEqual(await run(plain(404)), [1, 0]);
  assert.deepEqual(await run(plain(503)), [0, 1]);
  assert.deepEqual(await run(async () => { throw new TypeError('offline'); }), [0, 1]);
});

const HF = 'https://huggingface.co/datasets/org/repo/resolve/{revision}/{path}';

test('the revision must be in the history of main, across pages', async t => {
  const other = Array.from({ length: 1000 }, (_, i) => ({ id: i.toString(16).padStart(40, '0') }));
  const pages = last => async url => {
    assert.match(url, /^https:\/\/huggingface\.co\/api\/datasets\/org\/repo\/commits\/main\?/);
    return Response.json(new URL(url).searchParams.get('p') === '0' ? other : last);
  };
  const stray = 'e'.repeat(40);
  assert.deepEqual(await notOnMain([info.revision, stray, info.revision], HF, pages([{ id: info.revision }])), [stray]);
  assert.deepEqual(await notOnMain([info.revision], HF, pages([])), [info.revision]);
  assert.deepEqual(await notOnMain([info.revision], MIRROR[0], () => assert.fail('不該連線')), []);

  const manifest = addFiles(floor(t), ['models/a.glb'], info);
  const linked = new Response(null, { status: 302, headers: { 'x-linked-etag': `"${manifest.files['models/a.glb'].sha256}"` } });
  const run = commits => checkMirror(manifest, [HF], async url => (url.includes('/api/') ? commits() : linked));
  assert.match((await run(() => Response.json([]))).problems.join(), /不在資產倉的 main 上/);
  const down = await run(() => new Response(null, { status: 503 }));
  assert.deepEqual([down.problems.length, down.warnings.length], [0, 1]);
});

test('updating one file leaves the others pinned, even after they changed or vanished on main', async t => {
  const folder = floor(t), later = 'c'.repeat(40), path = name => `floor-000/models/${name}.glb`;
  const commits = { [info.revision]: { [path('a')]: 'aa', [path('b')]: 'bbb' }, [later]: { [path('a')]: 'new' } };
  const repo = async (url, options) => {
    if (url.includes('/api/')) return Response.json(Object.keys(commits).map(id => ({ id })));
    const [, revision, file] = /resolve\/([^/]+)\/(.+)$/.exec(url), data = commits[revision][file];
    return new Response(options?.method === 'HEAD' ? null : data, { status: data ? 200 : 404 });
  };
  addFiles(folder, ['models/a.glb', 'models/b.glb'], info);
  rmSync(join(folder, 'models/b.glb'));
  writeFileSync(join(folder, 'models/a.glb'), 'new');
  const { files } = addFiles(folder, ['models/a.glb'], { ...info, revision: later });
  assert.deepEqual([files['models/a.glb'].revision, files['models/b.glb'].revision], [later, info.revision]);
  assert.deepEqual(checkFolder(folder, [HF]), []);
  assert.deepEqual(await checkMirror({ prefix: 'floor-000/', files }, [HF], repo), { problems: [], warnings: [] });
});

test('the asset path mirrors the folder below docs, for floors and shared assets', t => {
  const folder = floor(t), docs = join(folder, '../..'), shared = join(docs, 'shared/models');
  mkdirSync(join(shared, 'npcs'), { recursive: true });
  writeFileSync(join(shared, 'npcs/a.glb'), 'aa');
  assert.equal(addFiles(shared, ['npcs/a.glb'], info).prefix, 'shared/models/');
  assert.equal(addFiles(folder, ['models/a.glb'], info).prefix, 'floor-000/');
  assert.deepEqual(findManifests(docs), [folder, shared].sort());
  assert.throws(() => prefixOf(join(docs, '../elsewhere')), /docs/);
  writeFileSync(join(shared, NAME), readFileSync(join(folder, NAME)));
  assert.match(checkFolder(shared).join(), /prefix 必須是 shared\/models\//);
});

test('names that break on some systems are refused; style is only a hint', t => {
  const folder = floor(t), add = name => {
    writeFileSync(join(folder, 'models', name), 'x');
    return () => addFiles(folder, [`models/${name}`], info);
  };
  assert.throws(add('螃蟹.glb'), /只能用英文/);
  assert.throws(add('big crab.glb'), /只能用英文/);
  assert.throws(add(`${'x'.repeat(150)}.glb`), /160/);
  assert.throws(() => readFileSync(join(folder, NAME)));
  add('K02_final-v2.glb')();
  const saved = JSON.parse(readFileSync(join(folder, NAME), 'utf8'));
  saved.files['models/k02_FINAL-v2.glb'] = saved.files['models/K02_final-v2.glb'];
  writeFileSync(join(folder, NAME), JSON.stringify(saved));
  assert.match(checkFolder(folder, MIRROR).join(), /只差大小寫/);
  assert.equal(nameHints(['models/K02_final-v2.glb']).length, 2);
  assert.deepEqual(nameHints(['models/tide-guard-phase2-low.glb', 'models/cable_cage_old.glb', 'textures/renewal.webp']), []);
});

test('a second asset with the same name does not replace someone else\'s', t => {
  const folder = floor(t), castle = 'models/castle.glb', write = text => writeFileSync(join(folder, castle), text);
  const add = options => addFiles(folder, [castle], { ...info, author: '甲', ...options }).files[castle];
  write('first');
  add();
  write('first, improved');
  const { sha256 } = add();
  write('another castle');
  assert.throws(() => add({ author: '乙' }), /已登記，作者 甲 → 乙/);
  assert.equal(JSON.parse(readFileSync(join(folder, NAME), 'utf8')).files[castle].sha256, sha256);
  assert.equal(add({ author: '甲、乙', replace: true }).author, '甲、乙');
});

test('--add refuses a manifest copied from another floor or without a prefix, and leaves it as it was', t => {
  const folder = floor(t);
  for (const prefix of ['floor-001/', undefined]) {
    const before = JSON.stringify({ schema_version: 1, prefix, files: {} });
    writeFileSync(join(folder, NAME), before);
    assert.throws(() => addFiles(folder, ['models/a.glb'], info), /prefix 必須是 floor-000\//);
    assert.equal(readFileSync(join(folder, NAME), 'utf8'), before);
  }
  assert.deepEqual(nameProblems({ files: { [`${'x'.repeat(152)}.glb`]: {} } }), []);
});

test('the prefix is right when other folders are also called docs', () => {
  assert.equal(prefixOf('/home/me/docs/repo/docs/demos/floor-015'), 'floor-015/');
  assert.equal(prefixOf('/repo/docs/shared/docs/models'), 'shared/docs/models/');
  assert.equal(prefixOf('/repo/docs/creature-library'), 'creature-library/');
});

test('name hints also work for Windows paths', t => {
  const folder = floor(t);
  writeFileSync(join(folder, 'models/final.glb'), 'x');
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('./asset_manifest.mjs', import.meta.url)), '--add', folder, '--revision', info.revision, '--license', 'x', '--author', 'y', 'models\\final.glb'], { encoding: 'utf8' });
  assert.match(output, /models\/final\.glb：檔名不必寫版本/);
});

test('--fetch restores missing files, never overwrites, waits when limited, and leaves nothing half written', async t => {
  const folder = floor(t);
  addFiles(folder, ['models/a.glb', 'models/b.glb'], info);
  writeFileSync(join(folder, 'models/a.glb'), 'edited');
  rmSync(join(folder, 'models/b.glb'));
  const bad = await fetchFiles(folder, MIRROR, async () => new Response('xxx'));
  assert.deepEqual([bad.fetched.length, bad.failed.length], [0, 1]);
  assert.deepEqual(readdirSync(join(folder, 'models')), ['a.glb']);

  const waits = [], replies = [new Response(null, { status: 429, headers: { ratelimit: '"resolvers";r=0;t=9' } }), new Response('bbb')];
  const good = await fetchFiles(folder, MIRROR, async () => replies.shift(), async seconds => { waits.push(seconds); });
  assert.deepEqual([good.fetched, good.edited, waits], [['models/b.glb'], ['models/a.glb'], [10]]);
  assert.equal(readFileSync(join(folder, 'models/a.glb'), 'utf8'), 'edited');
  assert.equal(readFileSync(join(folder, 'models/b.glb'), 'utf8'), 'bbb');
});

test('missing licence or a branch name is refused and nothing is written', t => {
  const folder = floor(t);
  assert.throws(() => addFiles(folder, ['models/a.glb'], { ...info, license: undefined }), /license/);
  assert.throws(() => addFiles(folder, ['models/a.glb'], { ...info, revision: 'main' }), /revision/);
  assert.throws(() => readFileSync(join(folder, NAME)));
});

test('the same file does not change author or licence without --replace', t => {
  const folder = floor(t), add = options => addFiles(folder, ['models/a.glb'], { ...info, license: 'CC-BY-4.0', author: '甲', ...options }).files['models/a.glb'];
  add();
  const before = readFileSync(join(folder, NAME), 'utf8');
  assert.throws(() => add({ author: '乙' }), /作者 甲 → 乙.*--replace/s);
  assert.throws(() => add({ license: 'CC0-1.0' }), /授權 CC-BY-4\.0 → CC0-1\.0/);
  assert.throws(() => add({ license: 'CC0-1.0', author: '乙' }), /作者 .*授權 /);
  assert.equal(readFileSync(join(folder, NAME), 'utf8'), before);
  add({ note: '小蝦', revision: 'c'.repeat(40) });
  assert.equal(add({ license: 'CC0-1.0', replace: true }).license, 'CC0-1.0');
});

test('a parent and a child folder cannot both register one path', t => {
  const folder = floor(t), models = join(folder, 'models');
  addFiles(folder, ['models/a.glb'], info);
  addFiles(models, ['b.glb'], info);
  assert.deepEqual(duplicatePaths([folder, models]), []);
  addFiles(models, ['a.glb'], { ...info, author: 'other' });
  assert.deepEqual([checkFolder(folder), checkFolder(models)], [[], []]);
  const [found, ...more] = duplicatePaths([folder, models]);
  assert.equal(more.length, 0);
  assert.equal(found.folder, models);
  assert.match(found.problem, /^a\.glb：.*floor-000\/models\/a\.glb/);
  const saved = JSON.parse(readFileSync(join(models, NAME), 'utf8'));
  saved.files = { 'A.glb': saved.files['a.glb'] };
  writeFileSync(join(models, NAME), JSON.stringify(saved));
  assert.equal(duplicatePaths([folder, models]).length, 1);
  writeFileSync(join(models, NAME), '{');
  assert.deepEqual(duplicatePaths([folder, models]), []);
});

test('changes between two sets of manifests list content, author, licence and removals, not additions', () => {
  const entry = options => ({ ...info, bytes: 1, sha256: '1'.repeat(64), ...options });
  const at = (prefix, files) => ({ prefix, files });
  const before = [at('floor-000/', { 'a.glb': entry(), 'b.glb': entry(), 'models/c.glb': entry(), 'd.glb': entry() })];
  const after = [at('floor-000/', { 'a.glb': entry({ sha256: '2'.repeat(64), author: '乙|<b>' }), 'b.glb': entry({ revision: 'c'.repeat(40), note: 'x' }), 'new.glb': entry() }),
    at('floor-000/models/', { 'c.glb': entry({ license: 'MIT' }) })];
  const changes = changedEntries(before, after);
  assert.deepEqual(changes.rows.map(({ path, field }) => [path, field]), [['floor-000/a.glb', 'sha256'], ['floor-000/a.glb', 'author'], ['floor-000/d.glb', 'removed'], ['floor-000/models/c.glb', 'license']]);
  assert.equal(changes.added, 1);
  const table = changesTable(changes);
  assert.match(table, /1111111 → 2222222/);
  assert.doesNotMatch(table, /乙\||<b>/);
  assert.match(changesTable(changedEntries(before, before)), /沒有/);
});

test('--changes reads the manifests of an earlier commit', t => {
  const folder = floor(t), root = join(folder, '../../..'), git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t.test', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' });
  addFiles(folder, ['models/a.glb'], info);
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'x');
  addFiles(folder, ['models/a.glb'], { ...info, license: 'MIT', replace: true });
  const [before] = manifestsAt('HEAD', root);
  assert.equal(before.files['models/a.glb'].license, info.license);
  assert.deepEqual(changedEntries([before], [JSON.parse(readFileSync(join(folder, NAME), 'utf8'))]).rows, [{ path: 'floor-000/models/a.glb', field: 'license', from: info.license, to: 'MIT' }]);
});

test('--fetch updates a file that is still an earlier registered version, but keeps real edits', async t => {
  const folder = floor(t), git = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@t.test', ...args], { stdio: 'ignore' });
  git('init', '-q');
  addFiles(folder, ['models/a.glb', 'models/b.glb'], info);
  git('add', NAME); git('commit', '-qm', '1');
  writeFileSync(join(folder, 'models/a.glb'), 'newer');
  addFiles(folder, ['models/a.glb'], info);
  git('add', NAME); git('commit', '-qm', '2');
  writeFileSync(join(folder, 'models/a.glb'), 'aa'); // 舊版
  writeFileSync(join(folder, 'models/b.glb'), 'my edit');
  const result = await fetchFiles(folder, MIRROR, async () => new Response('newer'));
  assert.deepEqual([result.updated, result.edited, result.fetched], [['models/a.glb'], ['models/b.glb'], []]);
  assert.equal(readFileSync(join(folder, 'models/a.glb'), 'utf8'), 'newer');
  assert.equal(readFileSync(join(folder, 'models/b.glb'), 'utf8'), 'my edit');
});

test('--fetch keeps a file replaced by a copy of another registered file', async t => {
  const folder = floor(t), git = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@t.test', ...args], { stdio: 'ignore' });
  git('init', '-q');
  writeFileSync(join(folder, 'models/b.glb'), 'bbb');
  addFiles(folder, ['models/a.glb', 'models/b.glb'], info);
  git('add', NAME); git('commit', '-qm', '1');
  writeFileSync(join(folder, 'models/a.glb'), 'bbb');
  const result = await fetchFiles(folder, MIRROR, async () => assert.fail('should not download'));
  assert.deepEqual([result.edited, result.updated], [['models/a.glb'], []]);
  assert.equal(readFileSync(join(folder, 'models/a.glb'), 'utf8'), 'bbb');
});

test('--resolve joins both sides of a manifest conflict and stops only for the same file', t => {
  const of = files => ({ schema_version: 1, prefix: 'floor-000/', files });
  assert.deepEqual(mergeManifests(of({ a: 1, b: 1, c: 1 }), of({ a: 2, b: 1, c: 1, mine: 1 }), of({ a: 1, c: 3, theirs: 1 })), { manifest: of({ a: 2, c: 3, mine: 1, theirs: 1 }), conflicts: [] });
  assert.deepEqual(mergeManifests(of({ a: 1, b: 1 }), of({ a: 2, b: 2 }), of({ a: 3 })).conflicts, ['a', 'b']);
  assert.deepEqual(mergeManifests(null, of({ a: 1 }), of({ a: 1, b: 1 })), { manifest: of({ a: 1, b: 1 }), conflicts: [] });

  const folder = floor(t), git = (...args) => execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@t.test', ...args], { stdio: 'ignore' });
  const side = (name, text) => { writeFileSync(join(folder, 'models', name), text); addFiles(folder, [`models/${name}`], info); git('add', NAME); git('commit', '-qm', name); };
  git('init', '-q', '-b', 'main');
  assert.throws(() => resolveConflict(folder), /沒有合併衝突/);
  side('m.glb', 'base');
  git('switch', '-qc', 'theirs'); side('n1.glb', '1');
  git('switch', '-q', 'main'); side('n2.glb', '2');
  assert.throws(() => git('merge', 'theirs'));
  assert.deepEqual(Object.keys(resolveConflict(folder).files), ['models/m.glb', 'models/n1.glb', 'models/n2.glb']);
  assert.deepEqual(checkFolder(folder, MIRROR), []);
});
