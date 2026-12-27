import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildIndex, checkDeletedAssets, formatDeletedReport } from './asset_index.mjs';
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

test('odd file names do not break the index', t => {
  const { items } = buildIndex(tower(t, {
    'docs/demos/floor-001/data(1/navmesh': 'x', 'docs/demos/floor-001/a.c++': 'x', 'docs/demos/floor-001/b.[': 'x', 'docs/demos/floor-001/c.glb': 'x',
    'docs/demos/floor-002/main.js': "load('c.glb')",
  }));
  assert.equal(items.length, 4);
  assert.deepEqual(items.find(({ path }) => path.endsWith('c.glb')).used, ['floor-002']);
  assert.deepEqual(buildIndex(tower(t, { 'docs/demos/floor-001/navmesh': 'x', 'docs/demos/floor-002/main.js': 'x' })).items[0].kind, 'data');
});

test('floors that use the creature library are listed, even when the file name is not unique', t => {
  const { items } = buildIndex(tower(t, {
    'docs/creature-library/models/boar/mesh.glb': 'x', 'docs/creature-library/models/boar/other.glb': 'x', 'docs/demos/floor-001/mesh.glb': 'x',
    'docs/demos/floor-002/main.js': "load('../../creature-library/models/boar/mesh.glb')", 'docs/demos/floor-003/main.js': "load('../../creature-library/models/boar/' + name)",
  }));
  const mesh = items.find(({ path }) => path === 'creature-library/models/boar/mesh.glb');
  assert.deepEqual([mesh.used, mesh.maybe], [['floor-002'], ['floor-003']]);
});

test('the root folder can be given in any form', t => {
  const root = tower(t, { 'docs/demos/floor-001/a.glb': 'x' }), start = process.cwd();
  process.chdir(root);
  try {
    for (const form of ['.', './', `${root}/`, `${root}/docs/..`]) assert.deepEqual(paths(buildIndex(form).items), ['floor-001/a.glb'], form);
  } finally { process.chdir(start); } // Windows 不能刪除目前所在的資料夾，要先離開。
});

test('formats nobody has used yet still show up, code does not', t => {
  const files = ['splats/plaza.splat', 'video/opening.mp4', 'fonts/a.woff2', 'sky/dawn.exr', 'main.js', 'LICENSE', 'notes.md'];
  const { items } = buildIndex(tower(t, Object.fromEntries(files.map(file => [`docs/demos/floor-077/${file}`, 'x']))));
  assert.deepEqual(items.map(({ path, kind }) => [path.split('/').pop(), kind]), [['a.woff2', 'font'], ['dawn.exr', 'image'], ['plaza.splat', 'data'], ['opening.mp4', 'video']]);
});

test('Chinese search does not confuse short words, and floors can be typed', () => {
  const find = (query, ...list) => paths(searchAssets(list.map(path => ({ path, kind: 'model' })), { query }));
  assert.deepEqual(find('风', 'floor-001/window.glb', 'floor-001/wind_01.ogg'), ['floor-001/wind_01.ogg']);
  assert.deepEqual(find('雨', 'floor-001/terrain.glb', 'floor-001/rain-loop.ogg'), ['floor-001/rain-loop.ogg']);
  assert.deepEqual(find('金屬', 'floor-001/environment.glb', 'floor-001/iron_gate.glb'), ['floor-001/iron_gate.glb']);
  assert.deepEqual(find('地板', 'floor-015/sky.hdr', 'floor-015/floor15_sky.hdr', 'floor-015/wood_floor.webp'), ['floor-015/wood_floor.webp']);
  for (const query of ['第15层', '第 15 層', '15層', 'F015', 'f15', 'floor-015']) assert.deepEqual(find(query, 'floor-015/a.glb', 'floor-001/a.glb', 'floor-115/a.glb'), ['floor-015/a.glb'], query);
  assert.deepEqual(find('第15層螃蟹', 'floor-015/crab.glb', 'floor-015/a.glb', 'floor-001/crab.glb'), ['floor-015/crab.glb']);
  for (const [query, name] of Object.entries({ 房子: 'house', 石头: 'rock', 木头: 'wood', 桌子: 'table', 箱子: 'crates', 骑士: 'knight', 头像: 'portraits', 脚步声: 'footstep', 图标: 'icons', 盔甲: 'armor' })) {
    assert.equal(find(query, `floor-001/${name}/01.webp`).length, 1, query);
  }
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

test('checkDeletedAssets warns on cross-floor references, distinguishes externalized files, and ignores non-assets', t => {
  const root = tower(t, {
    'docs/demos/floor-090/models/bell.glb': 'x',
    'docs/demos/floor-068/main.js': "load('../floor-090/models/bell.glb'); load('../floor-090/models/local_only.glb'); load('./same.glb')",
    'docs/demos/floor-068/same.glb': 'x',
    'docs/demos/floor-090/main.js': "load('./models/self_only.glb')",
  });
  addFiles(join(root, 'docs/demos/floor-090'), ['models/bell.glb'], { revision: 'a'.repeat(40), license: 'CC-BY-SA-4.0', author: 'tommykm' });
  rmSync(join(root, 'docs/demos/floor-090/models/bell.glb'));

  const warnings = checkDeletedAssets(root, [
    'docs/demos/floor-090/models/bell.glb',
    'docs/demos/floor-090/models/local_only.glb',
    'docs/demos/floor-090/models/self_only.glb',
    'docs/demos/floor-090/same.glb',
    'docs/demos/floor-090/README.md',
    'docs/demos/floor-090/previews/bell.webp',
  ]);
  assert.deepEqual(warnings, [
    { path: 'floor-090/models/bell.glb', external: true, used: ['floor-068'], maybe: [] },
    { path: 'floor-090/models/local_only.glb', external: false, used: ['floor-068'], maybe: [] },
  ]);
  const md = formatDeletedReport(warnings);
  assert.match(md, /已外置/);
  assert.match(md, /未外置/);
  assert.match(md, /floor-068/);
  assert.match(formatDeletedReport([]), /未發現其他樓層靜態引用/);
});
