// ai_assisted: true · human_reviewed: false
// 手機輕量載入：縮圖尺寸、簡化版居民、外圈幾何精簡、當掉後的保險。
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url: 'data:text/javascript,export class ImageBitmapLoader{};export class TextureLoader{}', shortCircuit: true } : next(s, c)) });
const { LITE, fitted, npcUrl, createCrashGuard } = await import('./phone-lite.js');
const { dropFinest } = await import('./disc/pack.js');

test('desktop stays on the full set; phone textures keep their proportions', () => {
  assert.equal(LITE, false);
  assert.deepEqual(fitted(2048, 1024), [512, 256]);
  assert.equal(fitted(512, 512), null);
  assert.deepEqual(fitted(4096, 2), [512, 1]);
});

test('light residents exist on disk, and only phones get them', () => {
  const src = readFileSync(new URL('./npc-core.js', import.meta.url), 'utf8') + readFileSync(new URL('./world-fill.js', import.meta.url), 'utf8');
  const names = [...new Set([...src.matchAll(/(npc_[a-z_]+)\.glb/g)].map((m) => m[1]))], full = names.map((n) => `../../shared/models/npcs/${n}.glb`);
  let light = 0;
  for (const url of full) {
    assert.equal(npcUrl(url, false), url);
    const got = npcUrl(url, true);
    if (got !== url) { light++; assert.ok(existsSync(new URL(got, import.meta.url)), got); }
  }
  assert.equal(light, 5);
});

test('dropping the finest level keeps every model, its shape and its indices', () => {
  // two vertices per item; value = item number, so a wrong copy shows
  const item = (label, lod, k) => ({ label, cls: 'kit', lod, v0: k * 2, nv: 2, i0: k * 3, ni: 3, off: [k, 0, 0], sc: 1, ext: [1, 1, 1] });
  const items = [item('a', 0, 0), item('a', 1, 1), item('b', 0, 2), item('a', 2, 3)], fill = (T, w) => T.from({ length: items.length * 2 * w }, (_, i) => Math.floor(i / (2 * w)));
  const pack = { url: 'u', items, views: [fill(Uint16Array, 4), fill(Int8Array, 4), fill(Uint16Array, 2), fill(Uint8Array, 4), fill(Uint8Array, 4), Uint32Array.from([0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0])] };
  const out = dropFinest(pack);
  assert.deepEqual(out.items.map((m) => [m.label, m.lod, m.v0, m.i0]), [['a', 1, 0, 0], ['b', 0, 2, 3], ['a', 2, 4, 6]]);
  assert.deepEqual([...out.views[2]], [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
  assert.deepEqual([...out.views[5]], [1, 0, 1, 0, 0, 1, 1, 1, 0]);
  assert.equal(out.url, 'u');
});

test('a page killed while loading skips the outer disc once reopened; a normal exit does not', () => {
  const kv = new Map(), storage = { getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => kv.set(k, v), removeItem: (k) => kv.delete(k) }, on = {};
  const page = { hidden: false, addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; } }, open = (lite = true) => createCrashGuard({ lite, storage, page });
  const a = open(); assert.equal(a.skip, false); a.begin();
  assert.equal(open(false).skip, false); // desktop ignores it
  page.hidden = true; on.visibilitychange(); assert.equal(open().skip, false); // killed in the background
  page.hidden = false; on.visibilitychange();
  assert.equal(open().skip, true); assert.equal(open().skip, true); // stays off in this tab
  kv.clear(); const b = open(); b.begin(); b.end(); assert.equal(open().skip, false);
});
