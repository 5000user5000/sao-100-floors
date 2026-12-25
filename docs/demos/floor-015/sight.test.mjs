// S21 變透的範圍：只有細物件，會踩的東西不能列進來。
// ai_assisted: true · human_reviewed: false
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sight, THIN_PROPS, THIN_TOWN, DECK_MODULES, isDeckRail, markVertices } from './sight.js';
import { keptAt } from '../../shared/camera/see-through.js';

const props = JSON.parse(readFileSync(new URL('./disc/data/props.json', import.meta.url), 'utf8'));

test('細物件名單都是零件庫裡真有的零件，而且沒有一件可以踩上去', () => {
  for (const n of THIN_PROPS) {
    assert.ok(props[n], `零件庫沒有 ${n}`);
    assert.ok(!props[n].w, `${n} 有可走的面，變透會讓腳下破洞`);
  }
});

test('棧道只有欄杆會變透，甲板與底下的樁不會', () => {
  assert.ok(isDeckRail(1.4, 0.9) && isDeckRail(-1.4, 0.5));
  assert.ok(!isDeckRail(0.2, 0) && !isDeckRail(1.4, 0) && !isDeckRail(1.4, -3));
  assert.ok(!DECK_MODULES.has('sea_gate_fortress') && !THIN_TOWN.has('hall'));
  const g = { attributes: { position: { count: 2, getX: (i) => [0, 1.4][i], getY: (i) => [0, 1][i], getZ: () => 0 } }, setAttribute(n, a) { this.attributes[n] = a; } };
  markVertices(g, isDeckRail, class { constructor(array, size) { this.array = array; this.size = size; } });
  assert.deepEqual([...g.attributes.thin.array], [0, 1]);
});

test('鏡頭與主角之間的點挖空，旁邊和主角背後的留著', () => {
  const cam = { x: 0, y: 4, z: 9 }, hero = { x: 0, y: 1, z: 0 };
  assert.equal(keptAt(cam, hero, { x: 0, y: 2.5, z: 4.5 }, sight.options), 0);
  assert.equal(keptAt(cam, hero, { x: 3, y: 2.5, z: 4.5 }, sight.options), 1);
  assert.equal(keptAt(cam, hero, { x: 0, y: 0.8, z: -1 }, sight.options), 1);
});

test('過場與選單關掉效果：淡出後強度歸零，再開又回到 1', () => {
  const at = { x: 0, y: 0, z: 0 }, k = sight.uniforms.sightStrength;
  for (let i = 0; i < 60; i++) sight.update(at, 1 / 60, false);
  assert.equal(k.value, 0);
  for (let i = 0; i < 60; i++) sight.update(at, 1 / 60, true);
  assert.equal(k.value, 1);
});
