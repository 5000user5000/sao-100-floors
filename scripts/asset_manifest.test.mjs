import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NAME, addFiles, checkFolder, checkMirror } from './asset_manifest.mjs';

const info = { revision: 'b'.repeat(40), license: 'CC0-1.0', author: 'test' };
const MIRROR = ['https://x.test/{revision}/{path}'];

function floor(t) {
  const root = mkdtempSync(join(tmpdir(), 'asset-manifest-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const folder = join(root, 'floor-000');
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

test('missing licence or a branch name is refused and nothing is written', t => {
  const folder = floor(t);
  assert.throws(() => addFiles(folder, ['models/a.glb'], { ...info, license: undefined }), /license/);
  assert.throws(() => addFiles(folder, ['models/a.glb'], { ...info, revision: 'main' }), /revision/);
  assert.throws(() => readFileSync(join(folder, NAME)));
});
