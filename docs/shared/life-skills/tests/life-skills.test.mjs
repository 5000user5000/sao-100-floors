import test from 'node:test';
import assert from 'node:assert/strict';
import { createLifeSkills, createInventory, createRecipes } from '../life-skills.js';

function setup(extra = {}) {
  let t = 0, h = 12;
  const events = [];
  const ls = createLifeSkills({
    now: () => t, hour: () => h,
    nodes: [
      { id: 'bush', item: 'berry', amount: 1, respawnMs: 60000, durationMs: 2000, xp: 2 },
      { id: 'moonflower', item: 'petal', durationMs: 1000, hours: [20, 4] },
    ],
    recipes: [{ id: 'soup', kind: 'brew', inputs: { berry: 2 }, output: { item: 'fruit-soup' }, xp: 3,
      quality: (lv) => (lv >= 2 ? 'good' : 'normal') }],
    effects: { 'fruit-soup': { status: 'well_fed', duration_s: 60 } },
    onEffect: (e) => events.push(e),
    ...extra,
  });
  return { ls, events, tick: (ms) => { t += ms; }, setHour: (x) => { h = x; } };
}

function gatherOnce(s, id = 'bush') {
  assert.equal(s.ls.gather.start(id).ok, true);
  s.tick(2000);
  return s.ls.gather.complete();
}

test('#413 兩份野果煮一碗果湯，使用只扣一碗、只發一次效果', () => {
  const s = setup();
  gatherOnce(s); s.tick(60000); gatherOnce(s);
  assert.equal(s.ls.inventory.count('berry'), 2);
  const r = s.ls.recipes.craft('soup');
  assert.deepEqual([r.ok, r.item, r.amount, r.quality], [true, 'fruit-soup', 1, 'normal']);
  assert.equal(s.ls.inventory.count('berry'), 0);
  s.ls.inventory.add('fruit-soup', 1);
  assert.equal(s.ls.use.use('fruit-soup').ok, true);
  assert.equal(s.ls.inventory.count('fruit-soup'), 1);
  assert.equal(s.events.length, 1);
  assert.deepEqual(s.events[0].effect, { status: 'well_fed', duration_s: 60 });
});

test('#413 取消讀條不加熟練度、不給物品、不進冷卻', () => {
  const s = setup();
  s.ls.gather.start('bush'); s.tick(1000);
  assert.ok(s.ls.gather.progress() > 0.4);
  assert.equal(s.ls.gather.cancel(), true);
  assert.equal(s.ls.proficiency.xp('gather'), 0);
  assert.equal(s.ls.inventory.count('berry'), 0);
  assert.equal(s.ls.gather.status('bush'), 'ready');
  assert.equal(s.ls.gather.complete().ok, false);
});

test('#413 讀檔不重複套用效果，重送同一 useId 被拒', () => {
  const s = setup();
  s.ls.inventory.add('fruit-soup', 1);
  const { event } = s.ls.use.use('fruit-soup');
  const saved = JSON.parse(JSON.stringify(s.ls.toJSON()));
  const s2 = setup();
  assert.equal(s2.ls.load(saved), true);
  assert.equal(s2.events.length, 0);
  assert.equal(s2.ls.use.wasApplied(event.useId), true);
  s2.ls.inventory.add('fruit-soup', 1);
  assert.equal(s2.ls.use.use('fruit-soup', event.useId).reason, 'duplicate');
  assert.equal(s2.ls.inventory.count('fruit-soup'), 1);
  const next = s2.ls.use.use('fruit-soup');
  assert.equal(next.ok, true);
  assert.notEqual(next.event.useId, event.useId);
});

test('材料不足整筆拒絕、不扣料', () => {
  const s = setup();
  s.ls.inventory.add('berry', 1);
  const r = s.ls.recipes.craft('soup');
  assert.equal(r.reason, 'missing');
  assert.deepEqual(r.missing, [{ item: 'berry', need: 2, have: 1 }]);
  assert.equal(s.ls.inventory.count('berry'), 1);
  assert.equal(s.ls.proficiency.xp('brew'), 0);
});

test('多種材料缺一樣也不扣其他', () => {
  const inv = createInventory({ a: 5 });
  const r = createRecipes({ recipes: [{ id: 'x', inputs: { a: 1, b: 1 }, output: { item: 'y' } }], inventory: inv });
  assert.equal(r.craft('x').ok, false);
  assert.equal(inv.count('a'), 5);
});

test('重生時間與存讀冷卻', () => {
  const s = setup();
  gatherOnce(s);
  assert.equal(s.ls.gather.status('bush'), 'respawning');
  assert.equal(s.ls.gather.start('bush').reason, 'respawning');
  const saved = s.ls.toJSON();
  s.tick(59999);
  assert.equal(s.ls.gather.status('bush'), 'respawning');
  s.tick(1);
  assert.equal(s.ls.gather.status('bush'), 'ready');
  const s2 = setup(); s2.ls.load(saved);
  assert.equal(s2.ls.gather.status('bush'), 'respawning');
});

test('時段限定，跨午夜', () => {
  const s = setup();
  assert.equal(s.ls.gather.status('moonflower'), 'closed');
  s.setHour(23); assert.equal(s.ls.gather.status('moonflower'), 'ready');
  s.setHour(3); assert.equal(s.ls.gather.status('moonflower'), 'ready');
  s.setHour(4); assert.equal(s.ls.gather.start('moonflower').reason, 'closed');
});

test('讀條未完成不能領、忙碌中不能開新讀條', () => {
  const s = setup();
  s.ls.gather.start('bush');
  assert.equal(s.ls.gather.start('bush').reason, 'busy');
  s.tick(1999);
  assert.equal(s.ls.gather.complete().reason, 'not-done');
});

test('熟練度按種類分開，等級與品質', () => {
  const s = setup();
  gatherOnce(s);
  assert.equal(s.ls.proficiency.xp('gather'), 2);
  assert.equal(s.ls.proficiency.xp('brew'), 0);
  for (let i = 0; i < 4; i++) { s.ls.inventory.add('berry', 2); s.ls.recipes.craft('soup'); }
  assert.equal(s.ls.proficiency.xp('brew'), 12);
  assert.equal(s.ls.proficiency.level('brew'), 2);
  assert.equal(s.ls.proficiency.level('gather'), 1);
  s.ls.inventory.add('berry', 2);
  assert.equal(s.ls.recipes.craft('soup').quality, 'good');
});

test('不可使用或沒有庫存時不發事件；未知版本讀檔不改動', () => {
  const s = setup();
  assert.equal(s.ls.use.use('berry').reason, 'not-usable');
  assert.equal(s.ls.use.use('fruit-soup').reason, 'none-left');
  assert.equal(s.events.length, 0);
  s.ls.inventory.add('berry', 3);
  assert.equal(s.ls.load({ v: 99 }), false);
  assert.equal(s.ls.inventory.count('berry'), 3);
});
