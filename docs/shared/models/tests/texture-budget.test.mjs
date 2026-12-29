import test from 'node:test';
import assert from 'node:assert/strict';
import { shrink, limitTextures, shareTextures } from '../texture-budget.js';

const picture = (size, extra = {}) => ({ isTexture: true, source: { data: { width: size, height: size } }, get image() { return this.source.data; }, ...extra });
const model = (...materials) => ({ traverse(run) { for (const material of materials) run({ material }); } });
globalThis.createImageBitmap = async (image, o) => ({ width: o.resizeWidth, height: o.resizeHeight });

test('big pictures shrink to the cap, relief maps to half of it, small ones stay', async () => {
  const m = { map: picture(1024), normalMap: picture(1024), emissiveMap: picture(256) };
  await shrink(model(m), 512);
  assert.deepEqual([m.map, m.normalMap, m.emissiveMap].map(t => t.image.width), [512, 256, 256]);
  assert.equal(m.map.source.needsUpdate, true);
  assert.equal(m.emissiveMap.source.needsUpdate, undefined);
});

test('the loader shrinks only the files on the list, and is patched once', async () => {
  let loads = 0;
  const loader = { async loadAsync() { loads++; return { scene: model({ map: picture(1024) }) }; } };
  let scene;
  const read = async url => { scene = null; const g = await limitTextures(loader, u => /npc/.test(u) ? 512 : 0).loadAsync(url); g.scene.traverse(o => { scene = o.material.map.image.width; }); return scene; };
  assert.equal(await read('npc_a.glb'), 512);
  assert.equal(await read('hero.glb'), 1024);
  assert.equal(loads, 2);
});

test('files with the same picture end up with one texture', () => {
  const a = { name: 'main', map: picture(1024) }, b = { name: 'main', map: picture(1024) }, c = { name: 'other', map: picture(1024) };
  assert.equal(shareTextures([model(a), model(b, c)], (m, slot) => m.name === 'main' && slot), 1);
  assert.equal(b.map, a.map);
  assert.notEqual(c.map, a.map);
});
