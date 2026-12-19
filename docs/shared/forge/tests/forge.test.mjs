import test from 'node:test';
import assert from 'node:assert/strict';
import { createForge } from '../forge.js';

function inv(initial = {}) {
  let items = { ...initial };
  return {
    count: (id) => items[id] || 0,
    add(id, n = 1) { items[id] = (items[id] || 0) + n; },
    remove(id, n = 1) { if ((items[id] || 0) < n) return false; items[id] -= n; if (!items[id]) delete items[id]; return true; },
    toJSON: () => ({ ...items }),
  };
}
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
const recipes = [
  { id: 'ingot', inputs: { ore: 2 }, fee: 5, output: { item: 'ingot' } },
  { id: 'sword', inputs: { ingot: 1 }, output: { equipment: { base: 'sword', maxDurability: 100 } } },
  { id: 'relic', inputs: { 'story-key': 1 }, output: { item: 'x' } },
];
function setup(opts = {}) {
  const inventory = inv({ ore: 4, col: 1000, ingot: 3, 'story-key': 1, stone: 10, ...opts.items });
  const forge = createForge({ recipes, inventory, rng: opts.rng || seq(0.5), now: () => 0,
    protectedItems: ['story-key'],
    enhance: { rates: [0.9, 0.5, 0.1], cost: () => ({ inputs: { stone: 1 }, fee: 10 }), failWear: 5, ...opts.enhance },
    repair: { costPerPoint: 2, brokenMultiplier: 1.5 } });
  return { forge, inventory };
}

test('製作只扣一次材料與費用，重送同一 opId 不重複', () => {
  const { forge, inventory } = setup();
  assert.equal(forge.craft('ingot', { opId: 'a' }).ok, true);
  const again = forge.craft('ingot', { opId: 'a' });
  assert.equal(again.duplicate, true);
  assert.equal(inventory.count('ore'), 2);
  assert.equal(inventory.count('col'), 995);
  assert.equal(inventory.count('ingot'), 4);
});

test('缺料整筆拒絕，背包不變；劇情保護物品不能當耗材', () => {
  const { forge, inventory } = setup({ items: { ore: 1 } });
  const before = inventory.toJSON();
  const r = forge.craft('ingot');
  assert.equal(r.reason, 'missing');
  assert.deepEqual(inventory.toJSON(), before);
  assert.equal(forge.craft('relic').reason, 'protected');
  assert.equal(inventory.count('story-key'), 1);
});

test('裝備帶流水號與製作者簽名，並有紀錄', () => {
  const { forge } = setup();
  const a = forge.craft('sword', { maker: 'Lisbeth' });
  const b = forge.craft('sword', { maker: 'Lisbeth' });
  assert.equal(a.equipment.maker, 'Lisbeth');
  assert.notEqual(a.uid, b.uid);
  assert.equal(b.equipment.serial, a.equipment.serial + 1);
  assert.equal(forge.history().filter((h) => h.type === 'craft').length, 2);
});

test('強化成功與失敗依成功率；預設失敗不降級、扣材料與耐久', () => {
  const { forge, inventory } = setup({ rng: seq(0.1, 0.8) });
  const { uid } = forge.craft('sword');
  const ok = forge.enhance(uid);
  assert.equal(ok.success, true); assert.equal(ok.level, 1);
  const bad = forge.enhance(uid);
  assert.equal(bad.success, false); assert.equal(bad.level, 1);
  assert.equal(forge.get(uid).durability, 95);
  assert.equal(inventory.count('stone'), 8);
  assert.equal(forge.canEquip(uid).ok, true);
});

test('失敗處理可改成降級或碎裂', () => {
  const d = setup({ rng: seq(0.1, 0.99), enhance: { onFail: 'downgrade' } });
  const u1 = d.forge.craft('sword').uid;
  d.forge.enhance(u1); assert.equal(d.forge.enhance(u1).level, 0);
  const s = setup({ rng: seq(0.99), enhance: { onFail: 'shatter' } });
  const u2 = s.forge.craft('sword').uid;
  s.forge.enhance(u2);
  assert.equal(s.forge.canEquip(u2).reason, 'unknown');
  assert.equal(s.forge.list().length, 0);
});

test('超過最高等級拒絕且不扣材料', () => {
  const { forge, inventory } = setup({ rng: seq(0) });
  const { uid } = forge.craft('sword');
  forge.enhance(uid); forge.enhance(uid); forge.enhance(uid);
  const stone = inventory.count('stone');
  assert.equal(forge.enhance(uid).reason, 'max-level');
  assert.equal(inventory.count('stone'), stone);
});

test('耐久歸零為損壞，不能裝備、不能強化，修理費乘倍率', () => {
  const { forge, inventory } = setup();
  const { uid } = forge.craft('sword');
  forge.damage(uid, 40);
  assert.equal(forge.repairCost(uid), 80);
  forge.damage(uid, 999);
  assert.equal(forge.get(uid).broken, true);
  assert.equal(forge.canEquip(uid).reason, 'broken');
  assert.equal(forge.enhance(uid).reason, 'broken');
  assert.equal(forge.repairCost(uid), 300);
  const col = inventory.count('col');
  assert.equal(forge.repair(uid).ok, true);
  assert.equal(inventory.count('col'), col - 300);
  assert.equal(forge.canEquip(uid).ok, true);
  assert.equal(forge.repair(uid).reason, 'not-damaged');
});

test('讀檔後重送已結算的 opId 不重複產出；版本不符拒絕', () => {
  const a = setup();
  a.forge.craft('sword', { opId: 'c1' });
  const save = JSON.parse(JSON.stringify(a.forge.toJSON()));
  const b = setup();
  assert.equal(b.forge.load(save).ok, true);
  const ingot = b.inventory.count('ingot');
  assert.equal(b.forge.craft('sword', { opId: 'c1' }).duplicate, true);
  assert.equal(b.inventory.count('ingot'), ingot);
  assert.equal(b.forge.list().length, 1);
  assert.equal(b.forge.craft('sword').equipment.serial, 2);
  assert.equal(b.forge.load({ version: 99 }).reason, 'version');
});
