// Floor 068 · MIT · AI-assisted
// The models on loan are still there and still fit. Changes on other floors are imitated in memory. See models.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { borrowed, check, listed, record } from './models.mjs';
import { createAssets, manifestProblems } from '../../docs/shared/assets/assets.js';
// After models.mjs, which teaches Node the page's import map.
const { plain } = await import('../../docs/demos/floor-068/standin.js'), { shelf } = await import('../../docs/demos/floor-068/props.js');

const { lenders } = await import('../../docs/demos/floor-068/files.js'), { stuff } = await import('../../docs/demos/floor-068/level/stuff.js');

const root = fileURLToPath(new URL('../../', import.meta.url)), barrel = borrowed().barrel, also = borrowed().crate_open, fetched = new Map();
const real = path => fetched.get(path) ?? (existsSync(root + path) ? readFileSync(root + path) : null);
// Some tests take these two apart. If their floor has moved them out of the repository, download them as the game would.
for (const path of [barrel, also]) if (!real(path)) {
  const floor = path.split('/').slice(0, 3).join('/') + '/', store = createAssets({ base: 'http://localhost/', manifest: JSON.parse(real(floor + 'asset-manifest.json')), localFirst: false });
  fetched.set(path, Buffer.from(await store.bytes(path.slice(floor.length))));
}
const told = list => list.map(x => `${x.name} ${x.kind}`);
// Look at the barrel alone, with one file changed on the way.
const alone = (path, change) => { const { models } = record(); return check({ read: p => p === path ? change(real(p)) : real(p), wanted: { barrel }, list: { barrel: models.barrel } }); };
const rewrite = (data, change) => { const long = data.readUInt32LE(12), text = change(data.subarray(20, 20 + long).toString()); assert.equal(Buffer.byteLength(text), long); return Buffer.concat([data.subarray(0, 20), Buffer.from(text), data.subarray(20 + long)]); };

test('every borrowed model is there, can be read, and fits its light index', t => {
  const { errors, warnings, count } = check(); assert.deepEqual(errors, []); assert.equal(count, Object.keys(record().models).length);
  for (const w of warnings) t.diagnostic(`${w.name}: ${w.text}`); // Another floor may repaint its own things. That is news, not a fault.
});
test('a new coat of paint is reported and breaks nothing', () => {
  const { errors, warnings } = alone(barrel, d => {
    const out = Buffer.from(d), long = d.readUInt32LE(12), doc = JSON.parse(d.subarray(20, 20 + long)), { byteOffset = 0, byteLength } = doc.bufferViews[doc.images[0].bufferView]; out[28 + long + byteOffset + (byteLength >> 1)] ^= 1; return out;
  });
  assert.deepEqual(errors, []); assert.deepEqual(told(warnings), ['barrel changed']); assert.match(warnings[0].text, /shape is the same/);
});
// The barrel is not on disk. `change` edits what its floor's list says about it.
const outside = change => {
  const file = 'models/props/f090_barrel_single.glb', book = 'docs/demos/floor-090/asset-manifest.json', { models } = record();
  return check({ read: p => { if (p === barrel) return null; if (p !== book) return real(p); const list = JSON.parse(real(p)); change(list.files, file); return Buffer.from(JSON.stringify(list)); }, wanted: { barrel }, list: { barrel: models.barrel } });
};
test('a model kept outside the repository is known by its floor’s list', () => {
  const { errors, warnings } = outside(() => {}); assert.deepEqual([...errors, ...warnings], []);
  const newer = outside((files, file) => { files[file].sha256 = '0'.repeat(64); }); assert.deepEqual(told(newer.errors), ['barrel version']); assert.match(newer.errors[0].text, /--fetch docs\/demos\/floor-090,/);
});
test('the lists of the floors that lend to us can be read, and every picture on our walls is there or listed', () => {
  for (const floor of lenders) assert.deepEqual(manifestProblems(JSON.parse(real(`docs/demos/${floor}asset-manifest.json`))), [], floor);
  for (const [name, { from = {} }] of Object.entries(stuff)) for (const url of Object.values(from)) { const path = url.replace('../', 'docs/demos/'); assert.ok(existsSync(root + path) || listed(path), `${name}: ${path}`); }
});
test('a model that is gone is named', () => { const { errors } = outside((files, file) => { delete files[file]; }); assert.deepEqual(told(errors), ['barrel missing']); assert.match(errors[0].text, /f090_barrel_single\.glb is gone/); });
test('a model that only moved is found again', () => {
  // Only what is on disk can be found again, so take any model that is.
  const { models } = record(), [name, path] = Object.entries(borrowed()).find(([, p]) => existsSync(root + p)), old = 'docs/old/' + name + '.glb';
  const { errors } = check({ read: p => p === old ? null : real(p), wanted: { [name]: old }, list: { [name]: models[name] }, book: {} }); assert.equal(errors[0].text, `${old} is gone, now at ${path}`);
});
test('another shape breaks the light index, and says so', () => { const { errors, warnings } = alone(barrel, () => real(also)); assert.deepEqual(told(errors), ['barrel lod']); assert.match(errors[0].text, /4169 points, was 3073/); assert.match(warnings[0].text, /shape changed/); });
test('a format this floor cannot read is named', () => { const { errors } = alone(barrel, d => rewrite(d, s => s.replaceAll('KHR_texture_basisu', 'KHR_texture_future'))); assert.deepEqual(told(errors), ['barrel format']); assert.match(errors[0].text, /KHR_texture_future/); });
test('a file cut short is named', () => assert.deepEqual(told(alone(barrel, d => d.subarray(0, 9000)).errors), ['barrel broken']));
test('a light index that is gone or damaged is named', () => {
  const idx = 'docs/demos/floor-068/lod/barrel.idx';
  assert.deepEqual(told(alone(idx, () => null).errors), ['barrel lod']); assert.deepEqual(told(alone(idx, d => Buffer.alloc(d.length, 7)).errors), ['barrel lod']);
});
test('the same points in another order are not taken for the same model', () => {
  const book = JSON.parse(real('docs/demos/floor-068/lod/lod.json')); book.barrel.parts[0][6] ^= 1;
  const { errors } = check({ wanted: { barrel }, list: { barrel: record().models.barrel }, book }); assert.match(errors[0].text, /in another order/);
});
test('everything on the shelf has a plain shape to fall back on', () => assert.deepEqual(Object.keys(plain).sort(), Object.keys(shelf).sort()));
