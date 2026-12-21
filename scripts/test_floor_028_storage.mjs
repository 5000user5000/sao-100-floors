// 第 028 層存檔回歸測試（node scripts/test_floor_028_storage.mjs）：
// 寄物箱存取與旅店休息在 localStorage 寫入失敗時不能遺失／複製素材，也不能謊稱已存檔。
// 用替身 localStorage（可指定某個鍵寫入時丟 QuotaExceededError），每個情境都「重新載入」（重讀儲存）後再核對數量。
import assert from 'node:assert/strict';
import {
  GOODS_KEY, LEGACY_CRAFT_KEY, LEGACY_STASH_KEY, SAVE_KEY,
  loadGoods, saveGoods, commitTransfer, commitBarter, commitWear, loadSave, restSave, restMessage, REST_OK, REST_FAIL
} from '../docs/demos/floor-028/save-store.js';

class FakeStorage {
  constructor(init = {}) { this.m = new Map(Object.entries(init)); this.fail = new Set(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    if (this.fail.has(k) || this.fail.has('*')) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    this.m.set(k, String(v));
  }
  removeItem(k) { this.m.delete(k); }
}

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', n, '-', name); };
const total = (g, k = 'hide') => g.craft.inv[k] + g.stash[k];

/** 背包 1 份血狼硬皮、箱子 0 份（舊版兩筆存檔，和 review 重現的初始狀態相同）。 */
const legacyStart = () => new FakeStorage({
  [LEGACY_CRAFT_KEY]: JSON.stringify({ inv: { hide: 1, fang: 0, iron: 0, resin: 0 }, crafted: false, equipped: false }),
  [LEGACY_STASH_KEY]: JSON.stringify({ hide: 0, fang: 0, iron: 0, resin: 0 })
});
/** 同樣的數量，但已是新格式（一筆）。 */
const goodsStart = (inv = 1, box = 0) => {
  const ls = new FakeStorage();
  assert.ok(saveGoods({ inv: { hide: inv, fang: 0, iron: 0, resin: 0 }, crafted: false, equipped: false }, { hide: box, fang: 0, iron: 0, resin: 0 }, ls));
  return ls;
};

// ---- 寄物箱：成功路徑（存入、取出各一次，重新載入後只移動一次） ----
for (const [label, start] of [['舊版存檔', legacyStart], ['新格式', () => goodsStart()]]) {
  test(`存入成功（${label}）：重載後背包 0、箱子 1`, () => {
    const ls = start(); const g = loadGoods(ls);
    const r = commitTransfer(g.craft, g.stash, 'in', 'hide', 1, ls);
    assert.deepEqual(r, { ok: true, moved: 1 });
    assert.equal(g.craft.inv.hide, 0); assert.equal(g.stash.hide, 1);
    const back = loadGoods(ls);
    assert.equal(back.craft.inv.hide, 0); assert.equal(back.stash.hide, 1); assert.equal(total(back), 1);
    assert.equal(back.migrated, false);
  });
}
test('取出成功：重載後背包 1、箱子 0', () => {
  const ls = goodsStart(0, 1); const g = loadGoods(ls);
  assert.equal(commitTransfer(g.craft, g.stash, 'out', 'hide', 1, ls).ok, true);
  const back = loadGoods(ls);
  assert.equal(back.craft.inv.hide, 1); assert.equal(back.stash.hide, 0);
});
test('全存／全取：數量正確、重複按不會多移', () => {
  const ls = goodsStart(5, 2); const g = loadGoods(ls);
  assert.equal(commitTransfer(g.craft, g.stash, 'in', 'hide', 'all', ls).moved, 5);
  assert.equal(commitTransfer(g.craft, g.stash, 'in', 'hide', 'all', ls).reason, 'empty');
  let back = loadGoods(ls); assert.equal(back.craft.inv.hide, 0); assert.equal(back.stash.hide, 7);
  assert.equal(commitTransfer(g.craft, g.stash, 'out', 'hide', 'all', ls).moved, 7);
  back = loadGoods(ls); assert.equal(back.craft.inv.hide, 7); assert.equal(back.stash.hide, 0);
});

// ---- 寄物箱：寫入失敗（每個相關的鍵、兩個方向），兩邊都維持操作前數量，重試後總量仍為 1 ----
const failKeys = [GOODS_KEY, LEGACY_CRAFT_KEY, LEGACY_STASH_KEY, '*'];
for (const dir of ['in', 'out']) {
  for (const key of failKeys) {
    for (const [label, start] of [['舊版存檔', legacyStart], ['新格式', () => goodsStart()]]) {
      test(`${dir === 'in' ? '存入' : '取出'}時 ${key} 寫入失敗（${label}）`, () => {
        let ls = start();
        if (dir === 'out') {                              // 先把那 1 份放進箱子（可寫時），再測取出
          const g0 = loadGoods(ls); assert.equal(commitTransfer(g0.craft, g0.stash, 'in', 'hide', 1, ls).ok, true);
        }
        const before = loadGoods(ls);
        const g = loadGoods(ls);
        ls.fail.add(key);
        const r = commitTransfer(g.craft, g.stash, dir, 'hide', 1, ls);
        const touchesGoods = key === GOODS_KEY || key === '*';
        if (touchesGoods) {
          assert.deepEqual(r, { ok: false, moved: 0, reason: 'write' });
          assert.equal(g.craft.inv.hide, before.craft.inv.hide, '記憶體裡的背包不變');
          assert.equal(g.stash.hide, before.stash.hide, '記憶體裡的箱子不變');
        } else {
          assert.equal(r.ok, true, '舊版的鍵已不再寫入，寫不進去不影響');
        }
        const after = loadGoods(ls);                     // 重新載入
        if (touchesGoods) {
          assert.equal(after.craft.inv.hide, before.craft.inv.hide);
          assert.equal(after.stash.hide, before.stash.hide);
        }
        assert.equal(total(after), 1, '重載後總量仍為 1（不遺失、不複製）');
        ls.fail.clear();                                 // 恢復可寫後重試
        const g2 = loadGoods(ls);
        if (touchesGoods) assert.equal(commitTransfer(g2.craft, g2.stash, dir, 'hide', 1, ls).ok, true);
        assert.equal(total(loadGoods(ls)), 1, '重試後總量仍為 1');
      });
    }
  }
}

test('舊版存檔遷移：素材、逆鬃與箱內物品都保留', () => {
  const ls = new FakeStorage({
    [LEGACY_CRAFT_KEY]: JSON.stringify({ inv: { hide: 3, fang: 2, iron: 1, resin: 0 }, crafted: true, equipped: true }),
    [LEGACY_STASH_KEY]: JSON.stringify({ hide: 4, fang: 0, iron: 0, resin: 2 })
  });
  const g = loadGoods(ls);
  assert.equal(g.migrated, true);
  assert.deepEqual(g.craft, { inv: { hide: 3, fang: 2, iron: 1, resin: 0 }, crafted: true, equipped: true, gear: { owned: [], worn: [] } });
  assert.deepEqual(g.stash, { hide: 4, fang: 0, iron: 0, resin: 2 });
  assert.ok(saveGoods(g.craft, g.stash, ls));
  const back = loadGoods(ls);
  assert.equal(back.migrated, false);
  assert.deepEqual(back.craft, g.craft); assert.deepEqual(back.stash, g.stash);
});

// ---- 旅店休息 ----
const quest0 = { done: ['inn'], step: { weather: 1 } };
const quest1 = { done: ['inn', 'weather'], step: { scout: 2 } };
for (const key of [SAVE_KEY, GOODS_KEY, '*']) {
  test(`休息時 ${key} 寫入失敗：不顯示「已記錄」，舊存檔照樣讀得到`, () => {
    const ls = goodsStart(2, 0);
    assert.ok(restSave({ ...loadGoods(ls), quest: quest0 }, ls, 1000).ok);       // 先有一份舊存檔
    ls.fail.add(key);
    const g = loadGoods(ls); g.craft.inv.hide = 3;
    const r = restSave({ ...g, quest: quest1 }, ls, 2000);
    assert.equal(r.ok, false);
    const [msg, kind] = restMessage(r);
    assert.equal(msg, REST_FAIL); assert.equal(kind, 'warn');
    assert.ok(!msg.includes('已記錄'));
    const old = loadSave(ls);                          // 重新載入：舊進度仍可讀
    if (key === SAVE_KEY || key === '*') { assert.deepEqual(old.quest, quest0); assert.equal(old.savedAt, 1000); }
    assert.equal(old.at, 'inn');
    // 恢復可寫後再睡一次：任務與出生點（旅店）都正確保存
    ls.fail.clear();
    const r2 = restSave({ ...g, quest: quest1 }, ls, 3000);
    assert.equal(r2.ok, true);
    assert.deepEqual(restMessage(r2), [REST_OK, '']);
    const s = loadSave(ls);
    assert.equal(s.at, 'inn'); assert.deepEqual(s.quest, quest1); assert.equal(s.savedAt, 3000);
    assert.equal(loadGoods(ls).craft.inv.hide, 3);
  });
}
test('休息成功：顯示已記錄，重載後任務與出生點正確', () => {
  const ls = new FakeStorage();
  const r = restSave({ ...loadGoods(ls), quest: quest1 }, ls, 42);
  assert.deepEqual(r, { ok: true, goods: true, save: true });
  assert.equal(restMessage(r)[0], REST_OK);
  assert.deepEqual(loadSave(ls), { v: 1, at: 'inn', savedAt: 42, quest: quest1 });
});
test('沒有存檔或存檔損毀：loadSave 回傳 null、loadGoods 回傳空背包', () => {
  const ls = new FakeStorage({ [SAVE_KEY]: '{bad json', [GOODS_KEY]: 'nope' });
  assert.equal(loadSave(ls), null);
  assert.equal(total(loadGoods(ls)), 0);
});

test('黑鋼甲冑以物易物：素材夠才換、扣素材、穿上，重載後仍在', () => {
  const ls = new FakeStorage();
  const g = loadGoods(ls); g.craft.inv.hide = 4; saveGoods(g.craft, g.stash, ls);
  assert.deepEqual(commitBarter(g.craft, g.stash, 'cuirass', ls), { ok: false, reason: 'short' });
  assert.deepEqual(commitBarter(g.craft, g.stash, 'mantle', ls), { ok: true });
  assert.deepEqual(commitBarter(g.craft, g.stash, 'mantle', ls), { ok: false, reason: 'owned' });
  const r = loadGoods(ls);
  assert.equal(r.craft.inv.hide, 1); assert.deepEqual(r.craft.gear, { owned: ['mantle'], worn: ['mantle'] });
  assert.deepEqual(commitWear(r.craft, r.stash, 'mantle', false, ls), { ok: true });
  assert.deepEqual(loadGoods(ls).craft.gear.worn, []);
});
test('以物易物寫入失敗：素材不扣、防具不給', () => {
  const ls = new FakeStorage();
  const g = loadGoods(ls); g.craft.inv.hide = 3; saveGoods(g.craft, g.stash, ls);
  ls.fail.add('*');
  assert.deepEqual(commitBarter(g.craft, g.stash, 'mantle', ls), { ok: false, reason: 'write' });
  assert.equal(g.craft.inv.hide, 3); assert.deepEqual(g.craft.gear.owned, []);
  ls.fail.clear();
  assert.equal(loadGoods(ls).craft.inv.hide, 3);
});
test('存檔裡的防具清單被竄改：不認得的丟掉、沒擁有的不能穿', () => {
  const ls = new FakeStorage({ [GOODS_KEY]: JSON.stringify({ v: 2, craft: { inv: {}, gear: { owned: ['mantle', 'laser', 'mantle'], worn: ['cuirass', 'mantle'] } }, stash: {} }) });
  assert.deepEqual(loadGoods(ls).craft.gear, { owned: ['mantle'], worn: ['mantle'] });
});

console.log(`\n${n} tests passed`);
