import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildIndex } from './asset_index.mjs';
import { addFiles } from './asset_manifest.mjs';
import { searchAssets } from '../docs/shared/assets/asset-search.js';

function tower(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'asset-index-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === 'string' ? text : JSON.stringify(text));
  }
  return root;
}
const paths = items => items.map(({ path }) => path);

test('files in the repo and moved files are both listed, with the facts already on record', t => {
  const root = tower(t, {
    'docs/floors-data.json': [{ folder: 'floor-002', name: '紅牛高原', keeper: '@a' }],
    'docs/demos/floor-002/models/stone_bridge.glb': 'xx',
    'docs/demos/floor-002/models/moved.glb': 'yyy',
    'docs/demos/floor-002/CREDITS.md': '-',
    'docs/shared/models/npc.glb': 'z',
    'docs/shared/models/previews/npc.webp': 'z',
    'docs/shared/models/manifest.json': { models: [{ id: 'npc', name_zh: '騎士', path: 'docs/shared/models/npc.glb', license: 'CC BY-SA 4.0' }] },
    'docs/creature-library/registry/registry.json': { assets: [{ asset_id: 'n1', name: '別名', author: 'tas', license: '待核對', sources: [{ path: 'shared/models/npc.glb' }] }] },
    'assets/models/manifest.yaml': 'a:\n  - id: bridge\n    name: "石橋"\n    path: "docs/demos/floor-002/models/stone_bridge.glb"\n    license: "CC0"\n',
  });
  const folder = join(root, 'docs/demos/floor-002');
  addFiles(folder, ['models/moved.glb'], { revision: 'b'.repeat(40), license: 'CC0-1.0', author: 'me', note: '會搬走的' });
  rmSync(join(folder, 'models/moved.glb'));
  const { floors, items } = buildIndex(root), [moved, bridge, npc] = items;
  assert.deepEqual(paths(items), ['floor-002/models/moved.glb', 'floor-002/models/stone_bridge.glb', 'shared/models/npc.glb']);
  assert.match(moved.external, /\/resolve\/b{40}\/floor-002\/models\/moved\.glb$/);
  assert.deepEqual([moved.bytes, moved.author, moved.note], [3, 'me', '會搬走的']);
  assert.deepEqual([bridge.id, bridge.name, bridge.license, bridge.author], ['bridge', '石橋', 'CC0', undefined]);
  assert.deepEqual([npc.name, npc.author, npc.license], ['騎士', 'tas', 'CC BY-SA 4.0']);
  assert.deepEqual(floors['floor-002'], { name: '紅牛高原', keeper: '@a', credits: ['docs/demos/floor-002/CREDITS.md'] });
});

test('other floors that use a file are found by path, by unique name, or as a folder; the owner is not listed', t => {
  const { items } = buildIndex(tower(t, {
    'docs/demos/floor-001/textures/a.webp': 'x', 'docs/demos/floor-001/textures/b.webp': 'x', 'docs/demos/floor-001/same.glb': 'x', 'docs/demos/floor-004/same.glb': 'x',
    'docs/demos/floor-001/main.js': "load('./textures/b.webp')",
    'docs/demos/floor-002/main.js': "load('../floor-001/textures/a.webp'); load('./same.glb')",
    'docs/demos/floor-003/main.js': "load('../floor-001/textures/' + name); load(base + 'a.webp')",
  }));
  const of = path => items.find(item => item.path === path);
  assert.deepEqual([of('floor-001/textures/a.webp').used, of('floor-001/textures/a.webp').maybe], [['floor-002', 'floor-003'], undefined]);
  assert.deepEqual([of('floor-001/textures/b.webp').used, of('floor-001/textures/b.webp').maybe], [undefined, ['floor-003']]);
  assert.equal(of('floor-001/same.glb').used, undefined);
});

test('formats nobody has used yet still show up, code does not', t => {
  const files = ['splats/plaza.splat', 'video/opening.mp4', 'fonts/a.woff2', 'sky/dawn.exr', 'main.js', 'LICENSE', 'notes.md'];
  const { items } = buildIndex(tower(t, Object.fromEntries(files.map(file => [`docs/demos/floor-077/${file}`, 'x']))));
  assert.deepEqual(items.map(({ path, kind }) => [path.split('/').pop(), kind]), [['a.woff2', 'font'], ['dawn.exr', 'image'], ['plaza.splat', 'data'], ['opening.mp4', 'video']]);
});

test('search accepts Chinese for English file names and combines words and filters', () => {
  const items = [{ path: 'floor-001/models/stone_bridge.glb', kind: 'model' }, { path: 'floor-002/bridge.webp', kind: 'image', author: 'a', license: 'b' }, { path: 'floor-002/crab.glb', kind: 'model' }];
  assert.deepEqual(paths(searchAssets(items, { query: '桥' })), [items[0].path, items[1].path]);
  for (const query of ['石 橋', '石橋', '石桥']) assert.deepEqual(paths(searchAssets(items, { query })), [items[0].path]);
  assert.deepEqual(paths(searchAssets([{ path: 'floor-010/models/castle.glb' }, { path: 'floor-090/models/castle.glb' }], { query: '城堡' })).length, 2);
  assert.deepEqual(paths(searchAssets(items, { query: 'CRAB', area: 'floor-002' })), [items[2].path]);
  assert.deepEqual(paths(searchAssets(items, { missing: true, kind: 'model' })), [items[0].path, items[2].path]);
  assert.equal(searchAssets(items, { query: '沒有這個' }).length, 0);
});
