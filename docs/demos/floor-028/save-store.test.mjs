// 第 028 層存檔一致性回歸測試。AI-assisted (Codex)。
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOODS_KEY, loadGoods, loadSave, restSave } from './save-store.js';
import { createQuests } from './quests.js';

test('逆鬃寫入失敗時保留原任務，重試成功後才一起完成', () => {
  const data = new Map();
  let full = false;
  const storage = {
    getItem: key => data.get(key),
    setItem(key, value) {
      if (full && key === GOODS_KEY) throw new Error('quota');
      data.set(key, value);
    }
  };
  const goods = loadGoods(storage);
  const quests = createQuests();
  const rest = now => restSave({ ...goods, quest: quests.serialize() }, storage, now);
  quests.emit('talk:torg');
  assert.ok(rest(1).ok);
  const before = loadSave(storage);
  goods.craft.crafted = true;
  const world = { crafted: true, landmarks: { waystone: {}, hunters: {}, den: {} } };
  quests.update(world);
  quests.update(world);
  assert.ok(quests.done('blade'));

  full = true;
  assert.equal(rest(2).ok, false);
  assert.deepEqual(loadSave(storage), before);
  assert.equal(loadGoods(storage).craft.crafted, false);
  full = false;
  assert.ok(rest(3).ok);
  assert.ok(createQuests({ saved: loadSave(storage).quest }).done('blade'));
  assert.ok(loadGoods(storage).craft.crafted);
});

test('導覽錄影不讀寫玩家的背包、寄物箱與任務', async t => {
  const reads = [], writes = [];
  for (const [key, value] of Object.entries({
    location: { search: '?record=tour&autoplay' },
    localStorage: { getItem: k => { reads.push(k); }, setItem: k => writes.push(k) }
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key]; });
  }
  const tour = await import('./save-store.js?tour-test');
  const goods = tour.loadGoods();
  goods.craft.inv.iron = 4;
  assert.ok(tour.restSave({ ...goods, quest: { s: { inn: 2 } } }).ok);
  assert.deepEqual(reads, []);
  assert.deepEqual(writes, []);
  assert.equal(tour.loadGoods().craft.inv.iron, 4);
  assert.equal(tour.loadSave().quest.s.inn, 2);
});
