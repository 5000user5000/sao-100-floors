// AI-assisted（Claude Code），經 jeffery0103 校閱。
// 單件裝備的編號（uid）、耐久上限（durability_max），以及不認得的欄位要原樣保留。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openSave, memoryAdapter as tempAdapter, createDefault, validate, itemsByTab, gearIssues, ITEM_UID_NOTICE, SLOT, LEGACY_KEY, EXPORT_KEY } from '../save.js';

const memoryAdapter = (map) => ({ ...tempAdapter(map), durable: true });
const YES = { confirmed: true };
const X = 'blade-f080-test';
const GEAR = { category: 'equipment', durability: 100 };
const at = (floor, adapter, rest = {}) => openSave({ floor, adapter, legacy: null, channel: null, dev: false, ...rest });
const stored = (adapter) => JSON.parse(adapter.map.get(SLOT));
const bag = (adapter) => stored(adapter).inventory.items;
const seeded = (items = [], equipped = {}) => {
  const doc = createDefault(80);
  doc.inventory.items = structuredClone(items);
  Object.assign(doc.inventory.equipped, equipped);
  const adapter = memoryAdapter(new Map([[SLOT, JSON.stringify(doc)]]));
  return { adapter, s: at(80, adapter) };
};
// 回呼裡的 assert 失敗會被 patch 轉成 rejected，一定要在外面確認 ok
const ok = async (s, fn) => {
  const r = await s.patch(fn);
  assert.equal(r.ok, true, r.reason);
  return r;
};
const refused = async (s, adapter, fn, re) => {
  const before = adapter.map.get(SLOT);
  const r = await s.patch(fn);
  assert.deepEqual([r.ok, r.status], [false, 'rejected']);
  assert.match(r.reason, re);
  assert.equal(adapter.map.get(SLOT), before, '一個位元組都不寫');
};
const file = (text) => ({ size: text.length, text: async () => text });

// ---------- 編號由存檔模組產生 ----------
test('addItem：單件裝備帶耐久、上限、強化或個別外觀時自動給編號並回傳；其他照舊疊加、沒有編號', async () => {
  const { adapter, s } = seeded();
  const r = await ok(s, (w) => [
    w.addItem(X, 1, GEAR), w.addItem(X, 1, GEAR), w.addItem(X, 1, { category: 'equipment', enhance_level: 0 }), w.addItem(X, 1, { category: 'equipment', durability_max: 90 }),
    w.addItem(X, 1, { category: 'equipment', x_skin: { color: 'red' } }), w.addItem(X, 1, { category: 'equipment', x_skin: { color: 'red' } }),
    w.addItem(X, 1, { category: 'equipment' }), w.addItem(X, 1, { category: 'equipment' }), w.addItem(X, 3, GEAR), w.addItem('ore', 1, { category: 'material', durability: 5, x_dye: 'a' }), w.addItem('misc', 1, { durability: 5 }),
  ]);
  const ids = r.value.slice(0, 6);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length >= 16 && id.length <= 80), String(ids));
  assert.equal(new Set(ids).size, 6);
  assert.deepEqual(r.value.slice(6), [null, null, null, null, null]);
  const items = bag(adapter);
  assert.deepEqual(items.map((it) => it.uid), [...ids, undefined, undefined, undefined, undefined]);
  assert.deepEqual(items.map((it) => it.qty), [1, 1, 1, 1, 1, 1, 2, 3, 1, 1]);
});

const withCrypto = async (value, fn) => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { value, configurable: true });
  try { return await fn(); } finally { Object.defineProperty(globalThis, 'crypto', had); }
};
test('編號：沒有 randomUUID 時改用 getRandomValues；兩個都沒有就回報失敗，整筆不寫', async () => {
  const { adapter, s } = seeded();
  const real = globalThis.crypto;
  await withCrypto({ getRandomValues: (a) => real.getRandomValues(a) }, () => ok(s, (w) => { for (let i = 0; i < 200; i++) w.addItem(X, 1, GEAR); }));
  const ids = bag(adapter).map((it) => it.uid);
  assert.equal(new Set(ids).size, 200);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length >= 16 && id.length <= 80));
  await withCrypto(undefined, () => refused(s, adapter, (w) => { w.addCol(5); w.addItem(X, 1, GEAR); }, /random/));
});

test('編號：抽到已經用過的就重抽；一直重複就整筆不寫', async () => {
  const taken = [{ item_id: X, qty: 1, category: 'equipment', durability: 1, uid: 'a' }, { item_id: 'ore', qty: 2, category: 'material', uid: 'b' }];
  const { adapter, s } = seeded(taken);
  await ok(s, (w) => w.addCol(1));
  const list = ['a', 'b', 'c', 'c', 'd'];
  const r = await withCrypto({ randomUUID: () => list.shift() }, () => ok(s, (w) => [w.addItem(X, 1, GEAR), w.addItem(X, 1, GEAR)]));
  assert.deepEqual(r.value, ['c', 'd']);
  await withCrypto({ randomUUID: () => 'a' }, () => refused(s, adapter, (w) => { w.addCol(5); w.addItem(X, 1, GEAR); }, /unique uid/));
});

// 兩個分頁共用同一份主檔、抽到同一個號：第二筆在交易裡看得到第一筆，會重抽
test('編號：兩個分頁抽到同一個號時，後寫的那一筆重抽', async () => {
  const { adapter, s } = seeded();
  const other = at(15, adapter), n = { a: 0 };
  await ok(s, (w) => w.addCol(1)); // 先存一次：存檔識別碼也會抽亂數
  await other.load();
  const r = await withCrypto({ randomUUID: () => ['same', 'same', 'next'][n.a++] }, () => Promise.all([ok(s, (w) => w.addItem(X, 1, GEAR)), ok(other, (w) => w.addItem(X, 1, GEAR))]));
  assert.deepEqual(r.map((x) => x.value).sort(), ['next', 'same']);
  assert.equal(new Set(bag(adapter).map((it) => it.uid)).size, 2);
});

test('addItem：放回背包時沿用原本的編號；背包已經有同一個編號就整筆不寫', async () => {
  const { adapter, s } = seeded();
  await ok(s, (w) => w.addItem(X, 1, { ...GEAR, durability: 80, durability_max: 90, enhance_level: 10, crafted_by: 'A', x_skin: { color: 'red' } }));
  const [before] = bag(adapter);
  await ok(s, (w) => {
    const { item_id, qty, key_item, ...rest } = w.get().inventory.items[0];
    assert.deepEqual(w.removeByUid(before.uid), before, '回傳移除的整筆資料');
    assert.equal(w.addItem(item_id, qty, rest), before.uid);
  });
  assert.deepEqual(bag(adapter), [before]);
  await refused(s, adapter, (w) => { w.addCol(5); w.addItem(X, 1, { ...GEAR, uid: before.uid }); }, /uid/);
});

test('addItem：編號和耐久上限的格式、數量、分類不對時整筆不寫', async () => {
  const { adapter, s } = seeded();
  await ok(s, (w) => w.addCol(1));
  for (const uid of ['', '  ', 5, null, undefined, 'x'.repeat(81)]) await refused(s, adapter, (w) => w.addItem(X, 1, { ...GEAR, uid }), /uid/);
  for (const durability_max of [0, -1, 98.8, '90', null]) await refused(s, adapter, (w) => w.addItem(X, 1, { ...GEAR, durability_max }), /durability_max/);
  await refused(s, adapter, (w) => w.addItem(X, 1, { ...GEAR, durability_max: 99 }), /durability_max/); // 耐久 100 超過上限 99
  await refused(s, adapter, (w) => w.addItem(X, 2, { ...GEAR, uid: 'a' }), /uid/);
  await refused(s, adapter, (w) => w.addItem(X, 1, { uid: 'a', durability: 1 }), /uid/);
  await refused(s, adapter, (w) => w.addItem(X, 1, { category: 'material', uid: 'a' }), /uid/);
});

test('addItem：不把別件併進有編號或有耐久上限的那一格', async () => {
  const { adapter, s } = seeded();
  await ok(s, (w) => {
    for (const extra of [{ uid: 'a' }, { uid: 'b' }, {}, { durability_max: 9 }, {}]) w.addItem(X, 1, { category: 'equipment', ...extra });
    w.addItem('ore', 2, { category: 'material', durability_max: 9 });
    w.addItem('ore', 2, { category: 'material' });
  });
  assert.deepEqual(bag(adapter).map((it) => [it.item_id, it.qty]), [[X, 1], [X, 1], [X, 2], [X, 1], ['ore', 2], ['ore', 2]]);
  assert.deepEqual(bag(adapter).slice(0, 2).map((it) => it.uid), ['a', 'b']);
});

// 舊版模組只看 durability、enhance_level 決定能不能疊；有編號或上限的格子一定要帶其中一個
test('還開著舊版模組的分頁不會把別件疊上來：有編號或上限的裝備一定帶耐久或強化等級，已有的強化不改', async () => {
  const { adapter, s } = seeded([{ item_id: X, qty: 1, category: 'equipment', key_item: false }]);
  await ok(s, (w) => {
    w.ensureUid(0, w.get().inventory.items);
    w.addItem(X, 1, { category: 'equipment', uid: 'a' });
    w.addItem(X, 1, { category: 'equipment', durability_max: 9 });
    w.addItem(X, 1, { category: 'equipment', x_skin: 'red' });
    w.addItem(X, 1, { category: 'equipment', uid: 'ten', enhance_level: 10 });
    w.addItem('ore', 2, { category: 'material', durability_max: 9 });
  });
  assert.deepEqual(bag(adapter).map((it) => it.enhance_level), [0, 0, 0, 0, 10, undefined]);
});

// ---------- 讀寫之間不變 ----------
test('編號在讀取、換層、存檔、匯出、匯入之間都不變', async () => {
  const { adapter, s } = seeded();
  const { value: uid, doc } = await ok(s, (w) => w.addItem(X, 1, { ...GEAR, durability: 80, durability_max: 90 }));
  assert.equal(typeof uid, 'string');
  const same = (d, label) => assert.deepEqual(d.inventory.items.map((it) => [it.uid, it.durability_max]), [[uid, 90]], label);
  same(doc, 'patch 的結果'); same((await s.load()).doc, '重讀');
  const next = at(81, adapter);
  same((await next.load()).doc, '換層');
  await ok(next, (w) => { w.enterFloor(); w.addCol(5); w.equip('main_hand', X); });
  same(stored(adapter), '別層存檔');
  const text = await next.exportJSON();
  const other = memoryAdapter(), o = at(10, other);
  for (let i = 0; i < 2; i++) assert.equal((await o.importFile(file(text), YES)).ok, true);
  same(stored(other), '匯入兩次'); same((await at(15, other).load()).doc, '匯入後換層');
});

test('存檔途中儲存裝置出錯：回呼不重跑，記憶體裡是同一個編號', async () => {
  const { adapter } = seeded();
  let runs = 0;
  const broken = { ...adapter, update: async (fn, ...keys) => { await adapter.read(SLOT).then((raw) => fn(raw, ...keys.slice(1).map(() => null))); throw new Error('commit failed'); } };
  const s = at(80, broken, { onStorageIssue() {} });
  const r = await s.patch((w) => { runs++; return w.addItem(X, 1, GEAR); });
  assert.deepEqual([r.ok, runs, typeof r.value], [true, 1, 'string'], r.reason);
  assert.equal((await s.load()).doc.inventory.items[0].uid, r.value);
});

test('舊存檔沒有這兩欄：照常讀寫，不自動補', async () => {
  const old = [{ item_id: X, qty: 1, category: 'equipment', durability: 7, enhance_level: 3, key_item: false }, { item_id: X, qty: 2 }];
  const { adapter, s } = seeded(old);
  assert.deepEqual((await s.load()).doc.inventory.items, old);
  await ok(s, (w) => { w.enterFloor(); w.addCol(1); });
  assert.deepEqual(bag(adapter), old);
});

test('讀取時不檢查這兩欄：以前有人用過同名欄位，存檔照樣打得開、存得回去、原樣保留', async () => {
  const odd = [{ item_id: X, qty: 1, category: 'equipment', uid: 7, durability_max: 'full' }, { item_id: 'ore', qty: 5, category: 'material', uid: 'a' }, { item_id: 'gem', qty: 5, category: 'material', uid: 'a' }];
  const { adapter, s } = seeded(odd);
  assert.deepEqual(validate(stored(adapter)), []);
  assert.equal((await s.load()).status, 'ok');
  await ok(s, (w) => { w.addCol(1); w.addItem(X, 1, { category: 'equipment' }); });
  assert.deepEqual(bag(adapter).slice(0, 3), odd);
  assert.equal(bag(adapter)[3].qty, 1, '不疊到有舊欄位的那一格');
  await refused(s, adapter, (w) => w.ensureUid(0, w.get().inventory.items), /uid/);
  assert.deepEqual(gearIssues(stored(adapter)), [{ index: 0, item_id: X, uid: 7, problem: 'invalid' }], '材料的同名欄位不當成編號');
  // 沒有編號問題的那兩格照樣能匯入
  const doc = stored(adapter), other = memoryAdapter();
  doc.inventory.items.splice(0, 1);
  assert.equal((await at(10, other).importFile(file(JSON.stringify(doc)), YES)).ok, true);
  assert.deepEqual(bag(other).slice(0, 2), odd.slice(1));
});

// ---------- 替舊裝備補編號 ----------
test('ensureUid：補一次，之後都回同一個；疊著的分一件出來；其他欄位整件保留；不猜耐久上限', async () => {
  const look = { color: 'red', parts: [{ slot: 'hilt', morph: 0.5 }] };
  const { adapter, s } = seeded([
    { item_id: X, qty: 1, category: 'equipment', durability: 7, x_note: 'keep' },
    { item_id: X, qty: 3, category: 'equipment', crafted_by: 'A', x_skin: look },
    { item_id: X, qty: 1, category: 'equipment', enhance_level: 10, x_skin: look },
  ]);
  const picked = (await s.load()).doc.inventory.items; // 畫面上選的那幾件
  const { value: [a, b, c] } = await ok(s, (w) => picked.map((_, i) => w.ensureUid(i, i ? w.get().inventory.items : picked)));
  assert.equal(new Set([a, b, c]).size, 3);
  assert.deepEqual(bag(adapter), [
    { item_id: X, qty: 1, category: 'equipment', durability: 7, x_note: 'keep', uid: a },
    { item_id: X, qty: 2, category: 'equipment', crafted_by: 'A', x_skin: look },
    { item_id: X, qty: 1, category: 'equipment', enhance_level: 10, x_skin: look, uid: c },
    { item_id: X, qty: 1, category: 'equipment', crafted_by: 'A', x_skin: look, uid: b, enhance_level: 0 },
  ]);
  const now = (await s.load()).doc.inventory.items;
  assert.deepEqual((await ok(s, (w) => [w.ensureUid(0, now), w.ensureUid(3, now)])).value, [a, b]);
});

test('ensureUid：選好之後背包變了（別的分頁移走、改過或先補了編號），整筆不寫，不會補到別把', async () => {
  const gear = (extra) => ({ item_id: X, qty: 1, category: 'equipment', durability: 5, ...extra });
  const change = [(w) => w.removeItemAt(0, { item_id: X }), (w) => w.ensureUid(0, w.get().inventory.items), (w) => { w.updateItem(w.ensureUid(0, w.get().inventory.items), { durability: 4 }); }];
  for (const other of change) {
    const { adapter, s } = seeded([gear({ crafted_by: 'A' }), gear({ crafted_by: 'B' })]);
    const picked = (await s.load()).doc.inventory.items;
    await ok(at(15, adapter), other);
    await refused(s, adapter, (w) => { w.addCol(5); w.ensureUid(0, picked); }, /changed/);
  }
  // 欄位順序不同不算變了
  const { s } = seeded([gear({ x: { a: 1, b: 2 } })]);
  assert.equal(typeof (await ok(s, (w) => w.ensureUid(0, [{ x: { b: 2, a: 1 }, durability: 5, category: 'equipment', qty: 1, item_id: X }]))).value, 'string');
});

test('ensureUid：不是裝備、沒有分類的舊資料、參數不對，整筆不寫', async () => {
  const { adapter, s } = seeded([{ item_id: X, qty: 1 }, { item_id: 'ore', qty: 1, category: 'material' }]);
  await refused(s, adapter, (w) => w.ensureUid(0, w.get().inventory.items), /not equipment/);
  await refused(s, adapter, (w) => w.ensureUid(1, w.get().inventory.items), /not equipment/);
  await refused(s, adapter, (w) => w.ensureUid(9, w.get().inventory.items), /index/);
  await refused(s, adapter, (w) => w.ensureUid(-1, w.get().inventory.items), /index/);
  await refused(s, adapter, (w) => w.ensureUid(0), /inventory/);
  await refused(s, adapter, (w) => w.ensureUid(0, w.get().inventory.items[0]), /inventory/); // 只給那一件不夠
  await refused(s, adapter, (w) => w.ensureUid(0, [{ item_id: X, qty: 1, category: 'equipment' }]), /changed/); // 不是當時的背包
});

test('ensureUid：兩把完全一樣的劍，選好的那一把被移走後，不會補到另一把；和背包無關的存檔不影響', async () => {
  const twin = piece({ x_skin: { parts: [1] } });
  const { adapter, s } = seeded([twin, twin]);
  const picked = (await s.load()).doc.inventory.items;
  const sell = (w) => { w.addCol(100); w.removeByUid(w.ensureUid(0, picked)); };
  await ok(at(15, adapter), (w) => { w.addCol(1); w.enterFloor({ scene: 'market' }); });
  await ok(at(15, adapter), sell);
  await refused(s, adapter, sell, /changed/); // 同一個舊畫面再賣一次
  assert.deepEqual([bag(adapter), stored(adapter).player.col], [[twin], 101]);
});

test('ensureUid：已經有編號的，背包別處變了也認得出來；那一把不在了就整筆不寫', async () => {
  const { adapter, s } = seeded([piece({ uid: 'a' }), piece({ uid: 'b' })]);
  const picked = (await s.load()).doc.inventory.items;
  await ok(at(15, adapter), (w) => { w.removeByUid('a'); w.updateItem('b', { durability: 1 }); });
  assert.equal((await ok(s, (w) => w.ensureUid(1, picked))).value, 'b');
  await refused(s, adapter, (w) => { w.addCol(5); w.ensureUid(0, picked); }, /not found/);
});

// ---------- 用編號修改、移除 ----------
test('ensureUid：比對的是背包內容。拿走一把又放回一樣的，舊畫面仍然能用，但每次只動一把', async () => {
  const { adapter, s } = seeded([{ item_id: X, category: 'equipment', key_item: false, qty: 2 }]);
  const shown = (await s.load()).doc.inventory.items;
  await ok(s, (w) => w.removeItem(X));
  await ok(s, (w) => w.addItem(X, 1, { category: 'equipment' }));
  await ok(s, (w) => { w.addCol(20); w.removeByUid(w.ensureUid(0, shown)); });
  assert.deepEqual(bag(adapter), [{ ...shown[0], qty: 1 }]);
  await refused(s, adapter, (w) => { w.addCol(20); w.removeByUid(w.ensureUid(0, shown)); }, /changed/);
  assert.equal(stored(adapter).player.col, 20);
});

test('ensureUid：選的是劍，同一個編號後來給了頭盔，不會賣到頭盔', async () => {
  const { adapter, s } = seeded([piece({ uid: 'z' })]);
  const shown = (await s.load()).doc.inventory.items;
  await ok(s, (w) => { w.removeByUid('z'); w.addItem('helm', 1, { ...GEAR, uid: 'z' }); });
  await refused(s, adapter, (w) => { w.addCol(5); w.removeByUid(w.ensureUid(0, shown)); }, /changed/);
  assert.deepEqual(bag(adapter).map((it) => it.item_id), ['helm']);
});

test('updateItem：只改指定那一把的三個欄位；找不到、其他欄位、不合法的值整筆不寫', async () => {
  const { adapter, s } = seeded();
  const { value: [a, b] } = await ok(s, (w) => [w.addItem(X, 1, { ...GEAR, x_skin: 'red' }), w.addItem(X, 1, GEAR)]);
  const [first, second] = bag(adapter);
  assert.equal((await ok(s, (w) => w.updateItem(b, { durability: 80, durability_max: 90, enhance_level: 2 }))).value, true);
  assert.deepEqual(bag(adapter), [first, { ...second, durability: 80, durability_max: 90, enhance_level: 2 }]);
  await refused(s, adapter, (w) => { w.addCol(5); w.updateItem('gone', { durability: 1 }); }, /uid not found/); // 前面加的錢也不留
  for (const fields of [{ durability: 91 }, { durability_max: 79 }, { durability: 9, durability_max: 8 }]) await refused(s, adapter, (w) => w.updateItem(b, fields), /durability_max/);
  for (const [bad, re] of [[{ durability: 98.8 }, /durability/], [{ durability: -1 }, /durability/], [{ durability_max: 0 }, /durability_max/], [{ enhance_level: 16 }, /enhance_level/], [{ durability: undefined }, /durability/], [{ qty: 2 }, /qty/], [{ uid: 'z' }, /uid/], [null, /object/]])
    await refused(s, adapter, (w) => w.updateItem(a, bad), re);
  for (const uid of [undefined, null, '', 5]) await refused(s, adapter, (w) => w.updateItem(uid, { durability: 1 }), /uid/);
});

test('updateItem：原本就有的怪上限、超過上限的耐久不改，也不擋無關的更新', async () => {
  const old = [{ item_id: X, qty: 1, category: 'equipment', durability: 90, durability_max: 40, uid: 'a' }, { item_id: X, qty: 1, category: 'equipment', durability: 90, durability_max: 'full', uid: 'b' }];
  const { adapter, s } = seeded(old);
  await ok(s, (w) => { w.updateItem('a', { enhance_level: 1 }); w.updateItem('b', { durability: 89 }); });
  assert.deepEqual(bag(adapter), [{ ...old[0], enhance_level: 1 }, { ...old[1], durability: 89 }]);
});

test('removeByUid：只移除那一把；最後一把移除時卸下；劇情裝備擋下', async () => {
  const { adapter, s } = seeded();
  const { value: [a, b] } = await ok(s, (w) => [w.addItem(X, 1, { ...GEAR, enhance_level: 10 }), w.addItem(X, 1, GEAR)]);
  await ok(s, (w) => { assert.equal(w.equip('main_hand', X), true); assert.equal(w.removeByUid(a).enhance_level, 10); });
  await refused(s, adapter, (w) => { w.addCol(5); w.removeByUid(a); }, /uid not found/);
  assert.deepEqual([bag(adapter).map((it) => it.uid), stored(adapter).inventory.equipped.main_hand], [[b], X]);
  await ok(s, (w) => assert.equal(w.removeByUid(b).uid, b));
  assert.deepEqual([bag(adapter), stored(adapter).inventory.equipped.main_hand], [[], null]);
  const { value: key } = await ok(s, (w) => { w.addKeyItem({ item_id: 'story', category: 'equipment', durability: 5, durability_max: 9 }); return w.ensureUid(0, w.get().inventory.items); });
  assert.equal(typeof key, 'string');
  await ok(s, (w) => assert.equal(w.updateItem(key, { durability: 4 }), true));
  assert.deepEqual([bag(adapter)[0].durability, bag(adapter)[0].durability_max, bag(adapter)[0].key_item], [4, 9, true]);
  await refused(s, adapter, (w) => w.removeByUid(key), /key item/);
  await refused(s, adapter, (w) => w.addItem('story', 1, { category: 'equipment', uid: 'z' }), /key item/);
  await refused(s, adapter, (w) => w.removeByUid(undefined), /uid/);
  await refused(s, adapter, (w) => w.addKeyItem({ item_id: 'story2', category: 'equipment', durability_max: 0 }), /durability_max/);
  await refused(s, adapter, (w) => w.addKeyItem({ item_id: 'story2', category: 'equipment', durability: 10, durability_max: 9 }), /durability_max/);
});

test('removeItem：有沒有編號不影響順序，照舊先扣強化低的、同級從後面扣、沒標記的舊資料最後扣', async () => {
  const gear = (extra) => ({ item_id: X, qty: 1, category: 'equipment', durability: 100, key_item: false, ...extra });
  const left = async (items) => {
    const { adapter, s } = seeded(items);
    await ok(s, (w) => assert.equal(w.removeItem(X, 1), true));
    return bag(adapter);
  };
  const plain = gear(), a = gear({ uid: 'a' }), a10 = gear({ uid: 'c', enhance_level: 10 }), plain10 = gear({ enhance_level: 10 }), old = { item_id: X, qty: 1 };
  for (const items of [[plain10, a], [a, plain10]]) assert.deepEqual(await left(items), [plain10]);
  for (const items of [[plain, a10], [a10, plain]]) assert.deepEqual(await left(items), [a10]);
  assert.deepEqual([await left([plain, a]), await left([a, plain])], [[plain], [a]]);
  assert.deepEqual(await left([old, a10]), [old]);
});

// ---------- 編號重複 ----------
const piece = (extra) => ({ item_id: X, qty: 1, category: 'equipment', durability: 1, ...extra });
test('存檔裡編號重複或一號多件（手改的檔案）：照常開啟、存檔、匯出；那幾件暫停用編號操作，也不替它們換號', async () => {
  const dup = [piece({ uid: 'a' }), piece({ item_id: 'other', uid: 'a' }), piece({ uid: 'b', qty: 2 }), piece({ uid: 'c' })];
  const { adapter, s } = seeded(dup);
  assert.equal((await s.load()).status, 'ok');
  for (const uid of ['a', 'b']) for (const fn of [(w) => w.updateItem(uid, { durability: 9 }), (w) => w.removeByUid(uid), (w) => { const items = w.get().inventory.items, i = items.findIndex((it) => it.uid === uid); w.ensureUid(i, items); }])
    await refused(s, adapter, (w) => { w.addCol(5); fn(w); }, /uid/);
  await refused(s, adapter, (w) => w.addItem(X, 1, { ...GEAR, uid: 'b' }), /uid/);
  await ok(s, (w) => { w.addCol(1); w.updateItem('c', { durability: 9 }); });
  assert.deepEqual(bag(adapter), [...dup.slice(0, 3), { ...dup[3], durability: 9 }]);
  assert.deepEqual(JSON.parse(await s.exportJSON()).inventory.items, bag(adapter));
});

test('匯入的檔案分不出是哪一件：importFile 和 replace 都不換掉主檔，並列出位置', async () => {
  const cases = [
    [[piece({ uid: 'a' }), piece({ uid: 'b' }), piece({ uid: 'a', name_zh: '測試劍' })], [{ index: 0, item_id: X, uid: 'a', problem: 'duplicate' }, { index: 2, item_id: X, name_zh: '測試劍', uid: 'a', problem: 'duplicate' }]],
    [[piece({ uid: 'a' }), piece({ item_id: 'other', uid: 'a' })], [{ index: 0, item_id: X, uid: 'a', problem: 'duplicate' }, { index: 1, item_id: 'other', uid: 'a', problem: 'duplicate' }]],
    [[piece({ uid: 'a', qty: 2 })], [{ index: 0, item_id: X, uid: 'a', problem: 'quantity' }]],
    [[piece({ uid: 7 })], [{ index: 0, item_id: X, uid: 7, problem: 'invalid' }]],
    [[{ item_id: X, qty: 1, uid: 'a' }, piece({ uid: 'a' })], [{ index: 0, item_id: X, uid: 'a', problem: 'duplicate' }, { index: 1, item_id: X, uid: 'a', problem: 'duplicate' }]], // 沒有分類的舊資料
  ];
  for (const [items, want] of cases) {
    const doc = createDefault(80), { adapter, s } = seeded([piece({ uid: 'mine' })]);
    doc.inventory.items = items;
    const text = JSON.stringify(doc), before = [...adapter.map];
    for (const run of [() => s.importFile(file(text), YES), () => s.replace(text, YES)])
      assert.deepEqual(await run(), { ok: false, status: 'unusable', reason: 'item-uid', items: want, notice: ITEM_UID_NOTICE });
    assert.deepEqual([...adapter.map], before, '主檔、換檔序號、隔離區都沒有動');
    assert.equal((await s.patch((w) => w.addCol(1))).ok, true, '原本的進度可以繼續存');
  }
  assert.ok(ITEM_UID_NOTICE.zh && ITEM_UID_NOTICE.en);
});

test('匯入：只檢查檔案本身，和現在主檔同號不算重複；正常備份保留原編號，重複匯入也只有一件', async () => {
  const { adapter, s } = seeded([piece({ uid: 'a' })], { main_hand: X });
  const text = await s.exportJSON();
  for (let i = 0; i < 2; i++) assert.equal((await s.importFile(file(text), YES)).ok, true);
  assert.deepEqual(bag(adapter), [piece({ uid: 'a' })]);
  assert.equal(stored(adapter).inventory.equipped.main_hand, X, '裝備欄的引用不算另一件');
});

test('匯出：檔案匯不回來時，照樣下載並說明原因', async () => {
  const { s } = seeded([piece({ uid: 'a' }), piece({ uid: 'a' })]);
  const link = { click() {}, remove() {} };
  const r = await s.exportFile({ document: { createElement: () => link, body: { appendChild() {} } }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} } });
  assert.deepEqual([r.ok, r.restorable, r.reason], [true, false, 'unusable:item-uid']);
});

test('備份提醒：舊版記成能匯回的匯出，編號有問題時不算備份；只改回報，不改紀錄', async () => {
  const save = async (items) => {
    const { adapter, s } = seeded(items);
    const { digest, ...rest } = await (async () => {
      const page = { document: { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} } };
      await s.exportFile(page);
      return JSON.parse(adapter.map.get(EXPORT_KEY));
    })();
    delete rest.reason;
    adapter.map.set(EXPORT_KEY, JSON.stringify({ ...rest, digest, restorable: true }));
    const before = [...adapter.map], r = await s.backupStatus();
    assert.deepEqual([...adapter.map], before);
    return [r.exported_restorable, r.exported_reason, r.changed_since_export];
  };
  assert.deepEqual(await save([piece({ uid: 'a', qty: 2 })]), [false, 'unusable:item-uid', true]);
  assert.deepEqual(await save([piece({ uid: 'a' })]), [true, null, false]);
});

test('有編號或上限、卻沒有耐久和強化的裝備：匯入和下一次存檔時補等級 0，已有的強化不改', async () => {
  const eq = { item_id: X, qty: 1, category: 'equipment', key_item: false };
  const items = [{ ...eq, uid: 'u' }, { ...eq, durability_max: 5 }, { ...eq, uid: 'v', enhance_level: 10 }, { ...eq, uid: 'd', durability: 3 }, { ...eq, qty: 2 }, { item_id: 'ore', qty: 1, category: 'material', uid: 'm' }];
  const want = [{ ...items[0], enhance_level: 0 }, { ...items[1], enhance_level: 0 }, ...items.slice(2)];
  const { adapter, s } = seeded(items), text = await s.exportJSON();
  assert.deepEqual((await s.load()).doc.inventory.items, items, '只讀不改');
  await ok(s, (w) => w.addCol(1));
  assert.deepEqual(bag(adapter), want);
  const other = memoryAdapter();
  assert.equal((await at(10, other).importFile(file(text), YES)).ok, true);
  assert.deepEqual(bag(other), want);
});

test('沒有分類、標了 key_item: false 的舊物品：匯入和存檔時也補等級 0，其他沒分類的不動', async () => {
  const loose = { item_id: X, qty: 1, key_item: false };
  const items = [{ ...loose, uid: 'lot' }, { ...loose, uid: 37 }, { ...loose, durability_max: 5 }, { ...loose, uid: 'e', enhance_level: 3 }, loose, { item_id: X, qty: 1, uid: 'old' }];
  const want = items.map((it, i) => (i < 3 ? { ...it, enhance_level: 0 } : it));
  const { adapter, s } = seeded(items), text = await s.exportJSON();
  await ok(s, (w) => w.addCol(1));
  assert.deepEqual(bag(adapter), want);
  const other = memoryAdapter();
  assert.equal((await at(10, other).importFile(file(text), YES)).ok, true);
  assert.deepEqual(bag(other), want);
});

// ---------- 舊物品變成劇情裝備 ----------
test('addKeyItem：舊物品的編號或耐久合起來會有問題時，舊的原樣留著、另外放一件，存檔仍能匯回', async () => {
  const cases = [
    [{ uid: 37 }, {}], [{ uid: 'lot', qty: 3 }, {}, 1], [{ uid: 'a' }, {}, 2, [piece({ item_id: 'other', uid: 'a' })]],
    [{ durability: 50, enhance_level: 10 }, { durability_max: 20 }], [{ durability_max: 20 }, { durability: 50 }],
    [{ durability: 50, durability_max: 20 }, { durability_max: 25 }], [{ durability: 50, durability_max: 20 }, { durability: 40 }], // 原本就超過，改完還是超過
  ];
  for (const [fields, extra, bad = 0, rest = []] of cases) {
    const old = { item_id: X, qty: 1, ...fields }, { adapter, s } = seeded([old, ...rest]);
    const give = (w) => w.addKeyItem({ item_id: X, category: 'equipment', ...extra });
    assert.equal((await ok(s, give)).value, true);
    assert.equal((await ok(s, give)).value, false, '再領一次不會多一件');
    const items = bag(adapter), { from_floor, obtained_at_iso, ...added } = items.at(-1);
    assert.deepEqual(items.slice(0, -1), [old, ...rest]);
    assert.deepEqual(added, { item_id: X, qty: 1, category: 'equipment', key_item: true, ...extra, ...('durability_max' in extra && !('durability' in extra) ? { enhance_level: 0 } : {}) });
    assert.equal(gearIssues(stored(adapter)).length, bad, '原本就有的問題不會變多');
    await refused(s, adapter, (w) => w.removeItem(X), /key item/); // 留著的那一件也不能賣
    if (!bad) assert.equal((await s.importFile(file(await s.exportJSON()), YES)).ok, true);
  }
  // 新的數值剛好修好舊的，就合成一件；變成材料時，舊的批號不當成裝備編號
  for (const [fields, category, extra] of [[{ durability: 50, durability_max: 20 }, 'equipment', { durability_max: 60 }], [{ uid: 37 }, 'material', {}]]) {
    const { adapter, s } = seeded([{ item_id: X, qty: 1, ...fields }]);
    await ok(s, (w) => w.addKeyItem({ item_id: X, category, ...extra }));
    const [{ from_floor, obtained_at_iso, ...it }, ...more] = bag(adapter);
    assert.deepEqual([it, more], [{ item_id: X, qty: 1, ...fields, category, key_item: true, ...extra }, []]);
  }
  // 沒有問題的照舊合成同一件
  const { adapter, s } = seeded([{ item_id: X, qty: 1, uid: 'a', durability: 5, x_note: 'keep' }]);
  await ok(s, (w) => w.addKeyItem({ item_id: X, category: 'equipment', durability_max: 9 }));
  assert.deepEqual(bag(adapter).map((it) => [it.uid, it.durability, it.durability_max, it.x_note, it.key_item]), [['a', 5, 9, 'keep', true]]);
});

// ---------- 和領獎、換檔提示一起用 ----------
test('回呼接住裝備操作的錯誤：錢、領獎紀錄都不寫，之後還能再領；其他物品的錯誤照舊可以接住', async () => {
  const { adapter, s } = seeded([piece({ uid: 'story', key_item: true }), piece({ item_id: 'hat', uid: 'a' })]);
  const swallow = (fn) => (w) => { w.addCol(30); try { fn(w); } catch { return false; } };
  for (const [fn, re] of [
    [(w) => w.removeByUid('story'), /key item/], [(w) => w.updateItem('gone', { durability: 1 }), /not found/], [(w) => w.ensureUid(0, []), /inventory/],
    [(w) => w.addItem('hat', 1, { ...GEAR, uid: 'a' }), /uid already/], [(w) => w.addItem('hat', 0, { category: 'equipment' }), /qty/], [(w) => w.addItem('hat', 1, { category: 'equipment', durability: 9, durability_max: 5 }), /durability/],
    [(w) => w.addKeyItem({ item_id: 'k', category: 'equipment', durability_max: 0 }), /durability_max/],
    [(w) => w.claimReward('chest', () => { try { w.addItem('hat', 1, { ...GEAR, uid: 'a' }); } catch { return false; } }), /uid already/],
  ]) await refused(s, adapter, swallow(fn), re);
  assert.equal((await ok(s, (w) => w.claimReward('chest', () => w.addItem('hat', 1, GEAR)))).value, true);
  await ok(s, swallow((w) => w.addItem('herb', 0, { category: 'material' })));
  assert.equal(stored(adapter).player.col, 30);
});

test('領獎、搬移時發劇情裝備出錯被接住：不會記成領過，改好之後還能領', async () => {
  const { adapter, s } = seeded([]);
  const give = (w, extra) => { try { return w.addKeyItem({ item_id: 'k', category: 'equipment', ...extra }); } catch { return false; } };
  for (const run of [(w, fn) => w.claimReward('boss', fn), (w, fn) => w.once('old', fn)]) await refused(s, adapter, (w) => run(w, () => give(w, { qty: 1 })), /qty is not allowed/);
  assert.equal((await ok(s, (w) => w.claimReward('boss', () => give(w, {})))).value, true);
  assert.deepEqual(bag(adapter).map((it) => it.item_id), ['k']);
  await ok(s, (w) => { w.addCol(1); give(w, { qty: 1 }); }); // 不在領獎裡的參數錯誤照舊可以接住
  assert.equal(stored(adapter).player.col, 1);
});

test('材料、消耗品的參數錯誤照舊可以接住，帶耐久或強化也一樣；耐久不合格仍然整筆不寫', async () => {
  const { adapter, s } = seeded([]);
  await ok(s, (w) => {
    w.addCol(7);
    for (const extra of [{ category: 'material', enhance_level: 0 }, { category: 'consumable', durability: 1 }]) assert.throws(() => w.addItem('ore', 0, extra), /qty/);
  });
  assert.equal(stored(adapter).player.col, 7);
  await refused(s, adapter, (w) => w.claimReward('tea', () => { try { w.addItem('tea', 1, { category: 'consumable', durability: -1 }); } catch { return false; } }), /durability/);
});

test('README 的磨損範例：材料有同名欄位時，扣的是裝備', async () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const body = /const worn = (await save\.patch\(\(w\) => \{\n[\s\S]*?\n\}\));/.exec(readme)[1];
  const run = new Function('save', 'uid', `return (async () => ${body})()`);
  const { adapter, s } = seeded([{ item_id: 'ore', qty: 1, category: 'material', uid: 'x', durability: 5 }, piece({ uid: 'x', durability: 100 })]);
  assert.deepEqual([(await run(s, 'x')).value, (await run(s, 'gone')).value], [true, false]);
  assert.deepEqual(bag(adapter).map((it) => it.durability), [5, 99]);
});

test('claimReward：獎勵裝備只有一把、一個編號；編號重複時領獎紀錄也不寫', async () => {
  const { adapter, s } = seeded();
  const give = (w) => w.claimReward('quest', (x) => x.addItem(X, 1, GEAR));
  assert.deepEqual([(await ok(s, give)).value, (await ok(s, give)).value], [true, false]);
  assert.equal(bag(adapter).length, 1);
  const { uid } = bag(adapter)[0];
  await refused(s, adapter, (w) => { try { w.claimReward('chest', (x) => x.addItem(X, 1, { ...GEAR, uid })); } catch { /* 吃掉也一樣 */ } }, /uid/);
  assert.deepEqual(stored(adapter).reward_claims, { f080: ['quest'] });
});

test('onReplaced：存檔被匯入換掉後，舊分頁不能再用編號修改、移除或加裝備', async () => {
  const { adapter } = seeded();
  let told = 0;
  const old = at(80, adapter, { onReplaced: () => { told++; } });
  const { value: uid } = await ok(old, (w) => w.addItem(X, 1, GEAR));
  const other = at(15, adapter);
  assert.equal((await other.importFile(file(await other.exportJSON()), YES)).ok, true);
  const before = adapter.map.get(SLOT);
  for (const fn of [(w) => w.updateItem(uid, { durability: 1 }), (w) => w.removeByUid(uid), (w) => w.addItem(X, 1, GEAR)]) {
    const r = await old.patch(fn);
    assert.deepEqual([r.ok, r.reason], [false, 'replaced']);
  }
  assert.equal(adapter.map.get(SLOT), before);
  assert.equal(told, 1);
  assert.equal((await ok(other, (w) => w.updateItem(uid, { durability: 1 }))).value, true, '編號在匯入後仍然找得到');
});

// ---------- 不認得的欄位 ----------
// 每一層都放一個主程式不認得的外觀、客製欄位
const withUnknown = () => {
  const d = JSON.parse(readFileSync(new URL('./fixtures/aincrad-save-mixed-floors.json', import.meta.url), 'utf8'));
  const look = { preset: 'p1', parts: [{ slot: 'hair', color: '#223344', morph: 0.125 }], 備註: null };
  d.x_appearance = look;
  d.player.x_appearance = look;
  d.player.skill_slots = [{ skill_id: 'one-hand', proficiency: 3, x_style: look }];
  d.progression.x_route = look;
  d.inventory.x_wardrobe = look;
  d.inventory.equipped.x_costume = 'coat-custom';
  d.inventory.crystals.x_crystal = look;
  d.inventory.items.push({ item_id: X, qty: 1, category: 'equipment', durability: 9, durability_max: 90, uid: 'look-1', key_item: false, x_skin: look }, { item_id: 'dye', qty: 2, x_dye: look });
  d.key_items = [...(d.key_items || []), { item_id: 'charm', qty: 1, x_engraving: look }];
  d.save_meta = { ...d.save_meta, x_client: look };
  return d;
};
// 把這次允許改變的欄位拿掉再比
const rest = (doc) => {
  const d = structuredClone(doc);
  delete d.saved_at_iso;
  for (const k of ['rev', 'written_by', 'save_id', 'digest', 'legacy_digest', 'restarted_at']) delete d.save_meta[k];
  return d;
};

test('不認得的外觀、客製欄位：換層、存檔、匯出、匯入之後每一層都原樣保留', async () => {
  const doc = withUnknown();
  const a = memoryAdapter(new Map([[SLOT, JSON.stringify(doc)]]));
  const want = rest(doc);
  assert.deepEqual(rest((await at(10, a).load()).doc), want, '讀取');
  for (const floor of [10, 15, 80]) await ok(at(floor, a), (w) => w.enterFloor());
  want.progression.current_floor = 80;
  delete want.progression.resume;
  assert.deepEqual(rest(stored(a)), want, '換層');
  const text = await at(80, a).exportJSON();
  assert.deepEqual(rest(JSON.parse(text)), want, '匯出');
  const b = memoryAdapter(), s = at(15, b);
  assert.equal((await s.importFile(file(text), YES)).ok, true);
  assert.deepEqual(rest(stored(b)), want, '匯入');
  assert.deepEqual(rest((await at(10, b).load()).doc), want, '匯入後換層');
});

test('不認得的欄位：修改角色、技能、同一把裝備和其他物品時也不會掉', async () => {
  const a = memoryAdapter(new Map([[SLOT, JSON.stringify(withUnknown())]]));
  await ok(at(80, a), (w) => {
    w.setPlayer({ hp: 1 }); w.addCol(5); w.mergeSkillSlots([{ skill_id: 'one-hand', proficiency: 9 }]);
    w.updateItem('look-1', { durability: 1 }); w.equip('main_hand', X); w.addCrystals('healing', 1);
    w.addItem('dye', 1); w.removeItem('dye', 1); w.setWorld({ step: 1 });
  });
  const before = withUnknown(), after = stored(a);
  const pick = (d) => [d.x_appearance, d.player.x_appearance, d.player.skill_slots[0].x_style, d.progression.x_route, d.inventory.x_wardrobe, d.inventory.equipped.x_costume,
    d.inventory.crystals.x_crystal, d.inventory.items.find((it) => it.uid === 'look-1').x_skin, d.inventory.items.find((it) => it.x_dye)?.x_dye, d.key_items.at(-1).x_engraving, d.save_meta.x_client];
  assert.deepEqual(pick(after), pick(before));
  assert.deepEqual(itemsByTab(after).equipment.find((it) => it.uid === 'look-1').x_skin, before.x_appearance, '背包分頁也帶著');
});

test('不認得的欄位：從舊鍵匯入、鏡像回舊鍵時也保留', async () => {
  const doc = withUnknown(), m = new Map([[LEGACY_KEY, JSON.stringify(doc)]]);
  const legacy = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const a = memoryAdapter(), s = at(15, a, { legacy });
  assert.equal((await s.load()).status, 'ok');
  await ok(s, (w) => w.addCol(1));
  const want = rest(doc);
  want.player.col += 1;
  want.save_meta.migrated_from = `localStorage:${LEGACY_KEY}`;
  assert.deepEqual(rest(stored(a)), want);
  assert.equal(m.get(LEGACY_KEY), a.map.get(SLOT));
});

test('addItem：外觀不同的同名物品分開放，不會弄丟；沒有個別資料的照樣疊', async () => {
  const { adapter, s } = seeded([{ item_id: X, qty: 1, category: 'equipment', key_item: false, x_skin: 'old' }]);
  await ok(s, (w) => {
    for (const x_skin of ['red', 'blue', undefined, undefined]) w.addItem(X, 1, { category: 'equipment', ...(x_skin ? { x_skin } : {}) });
    w.addItem(X, 1, { category: 'equipment', name_zh: '測試劍' }); // 認得的欄位照舊補上
    for (const x_dye of ['red', 'blue', 'red']) w.addItem('dye', 1, { category: 'material', x_dye });
    for (const x_skin of ['red', 'blue']) w.addItem('hat', 1, { x_skin }); // 沒給分類
  });
  assert.deepEqual(bag(adapter).map((it) => [it.item_id, it.x_skin ?? it.x_dye, it.qty, it.name_zh]), [
    [X, 'old', 1, undefined], [X, 'red', 1, undefined], [X, 'blue', 1, undefined], [X, undefined, 3, '測試劍'],
    ['dye', 'red', 2, undefined], ['dye', 'blue', 1, undefined], ['hat', 'red', 1, undefined], ['hat', 'blue', 1, undefined]]);
});
