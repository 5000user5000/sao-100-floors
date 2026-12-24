// node --test docs/shared/exploration/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createExploration, STORAGE_KEY } from '../exploration.js';

// 隔離的記憶體儲存區，不碰真實玩家資料。
function memory(initial = {}) {
  const data = new Map(Object.entries(initial)), writes = [];
  return {
    data, writes,
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem: (k, v) => { writes.push(k); data.set(k, String(v)); },
  };
}
const F = 24, HUB = 'panareze';

test('首次進入只亮主城', () => {
  const map = createExploration({ storage: memory() });
  map.enterFloor(F, HUB);
  assert.equal(map.level(F, HUB), 'visited');
  for (const zone of ['dawn-harbor', 'reed-shore', 'labyrinth-depths']) assert.equal(map.level(F, zone), 'hidden');
  assert.deepEqual(map.known(F), { visited: [HUB], walked: [], charted: [] });
});

test('探索一條路再買鄰區地圖，重開後兩區都保留，迷宮深處仍隱藏', () => {
  const storage = memory();
  const a = createExploration({ storage });
  a.enterFloor(F, HUB);
  a.walk(F, 'panareze--dawn-harbor');
  a.visit(F, 'dawn-harbor');
  a.chart(F, ['reed-shore', 'labyrinth-entrance']);
  const b = createExploration({ storage });
  assert.equal(b.status, 'ok');
  assert.equal(b.level(F, 'dawn-harbor'), 'visited');
  assert.equal(b.level(F, 'reed-shore'), 'charted');
  assert.equal(b.walked(F, 'panareze--dawn-harbor'), true);
  assert.equal(b.level(F, 'labyrinth-depths'), 'hidden');
});

test('看過地圖後再親自走到，等級升為親自到訪，兩筆都保留', () => {
  const map = createExploration({ storage: memory() });
  map.chart(F, ['reed-shore']);
  map.visit(F, 'reed-shore');
  assert.equal(map.level(F, 'reed-shore'), 'visited');
  assert.deepEqual(map.known(F).charted, ['reed-shore']);
});

test('不同樓層的同名區域不會一起解鎖', () => {
  const map = createExploration({ storage: memory() });
  map.visit(24, 'town');
  map.chart(24, ['forest']);
  assert.equal(map.level(25, 'town'), 'hidden');
  assert.equal(map.level(25, 'forest'), 'hidden');
  assert.equal(map.canTravel(25, 'town'), false);
});

test('快捷傳送只認親自到訪，不認買圖', () => {
  const map = createExploration({ storage: memory() });
  map.enterFloor(F, HUB);
  map.chart(F, ['reed-shore']);
  assert.equal(map.canTravel(F, HUB), true);
  assert.equal(map.canTravel(F, 'reed-shore'), false);
});

test('兩個分頁交錯寫入時取聯集，不互相覆蓋', () => {
  const storage = memory();
  const a = createExploration({ storage }), b = createExploration({ storage });
  a.visit(F, 'dawn-harbor');
  b.visit(F, 'reed-shore');
  const c = createExploration({ storage });
  assert.equal(c.level(F, 'dawn-harbor'), 'visited');
  assert.equal(c.level(F, 'reed-shore'), 'visited');
});

test('毀損或未知版本的紀錄保留原值，不覆寫', () => {
  for (const raw of ['{oops', JSON.stringify({ version: 9, floors: {} })]) {
    const storage = memory({ [STORAGE_KEY]: raw });
    const map = createExploration({ storage });
    assert.equal(map.status, 'unusable');
    assert.ok(map.warning);
    map.visit(F, HUB);
    assert.equal(map.level(F, HUB), 'visited');
    assert.equal(storage.data.get(STORAGE_KEY), raw);
    assert.equal(storage.writes.length, 0);
  }
});

test('交錯寫入：A 讀完快照後 B 搶先寫入，第三個實例仍看得到兩區與傳送資格', () => {
  const storage = memory();
  const a = createExploration({ storage });           // A 先讀到空白
  const b = createExploration({ storage });
  // 在 A 寫入的過程中插入 B 的完整寫入，模擬另一分頁搶在讀寫之間。
  const setItem = storage.setItem;
  let injected = false;
  storage.setItem = (k, v) => {
    if (!injected) { injected = true; storage.setItem = setItem; b.visit(F, 'b'); }
    setItem(k, v);
  };
  a.visit(F, 'a');
  assert.equal(injected, true);
  const c = createExploration({ storage });
  assert.equal(c.status, 'ok');
  assert.equal(c.level(F, 'a'), 'visited');
  assert.equal(c.level(F, 'b'), 'visited');
  assert.equal(c.canTravel(F, 'a'), true);
  assert.equal(c.canTravel(F, 'b'), true);
});

test('結構損壞判為 unusable，保留原值，後續操作不覆寫', () => {
  const P = STORAGE_KEY + '/';
  const cases = [
    { [STORAGE_KEY]: '{"version":1,"floors":{"024":["port"]}}' },
    { [STORAGE_KEY]: '[1]' },
    { [STORAGE_KEY]: '{"version":1}', [P + '000/visited/a']: '1' },
    { [STORAGE_KEY]: '{"version":1}', [P + '101/visited/a']: '1' },
    { [STORAGE_KEY]: '{"version":1}', [P + '24/visited/a']: '1' },
    { [STORAGE_KEY]: '{"version":1}', [P + '024/flown/a']: '1' },
    { [STORAGE_KEY]: '{"version":1}', [P + '024/visited/Bad Id']: '1' },
    { [STORAGE_KEY]: '{"version":1}', [P + '024/visited/a']: '["port"]' },
    { [STORAGE_KEY]: 'null' },
  ];
  for (const initial of cases) {
    const storage = memory(initial);
    const before = new Map(storage.data);
    const map = createExploration({ storage });
    assert.equal(map.status, 'unusable', JSON.stringify(initial));
    map.visit(25, 'town');
    map.chart(24, ['port']);
    map.walk(24, 'road');
    assert.equal(storage.writes.length, 0);
    assert.deepEqual(storage.data, before);
  }
});

test('批次購圖有一筆不合法時整批不異動，重試合法清單只通知一次', () => {
  const storage = memory();
  const map = createExploration({ storage }), seen = [];
  map.onChange(e => seen.push(e));
  assert.throws(() => map.chart(F, ['port', 'BAD']), TypeError);
  assert.equal(map.level(F, 'port'), 'hidden');
  assert.equal(storage.writes.length, 0);
  assert.equal(seen.length, 0);
  assert.equal(map.chart(F, ['port']), true);
  assert.deepEqual(seen, [{ floor: F, kind: 'charted', ids: ['port'] }]);
  assert.equal(createExploration({ storage }).level(F, 'port'), 'charted');
});

test('readOnly 只讀不寫，重複紀錄不重寫', () => {
  const storage = memory();
  const map = createExploration({ storage, readOnly: true });
  map.visit(F, HUB);
  assert.equal(storage.writes.length, 0);
  const live = createExploration({ storage });
  live.visit(F, HUB);
  const before = storage.writes.length;
  live.visit(F, HUB);
  assert.equal(storage.writes.length, before);
});

test('只在有新增時通知，ID 與樓層會檢查', () => {
  const map = createExploration({ storage: null }), seen = [];
  const off = map.onChange(e => seen.push(e));
  map.chart(F, ['a', 'b']);
  map.chart(F, ['a']);
  off();
  map.visit(F, 'c');
  assert.deepEqual(seen, [{ floor: F, kind: 'charted', ids: ['a', 'b'] }]);
  assert.throws(() => map.visit(0, 'x'), RangeError);
  assert.throws(() => map.visit(F, 'Bad Id'), TypeError);
});

test('批次購圖中途寫入失敗：記為未存妥，恢復可寫後重試，重開讀得到兩區', () => {
  const storage = memory();
  const map = createExploration({ storage });
  const setItem = storage.setItem;
  storage.setItem = (k, v) => { if (k.endsWith('/charted/b')) throw new Error('QuotaExceededError'); setItem(k, v); };
  assert.equal(map.chart(F, ['a', 'b']), true);
  assert.equal(map.level(F, 'b'), 'charted');
  assert.equal(map.unsaved, 1);
  assert.ok(map.warning);
  assert.equal(createExploration({ storage }).level(F, 'b'), 'hidden');
  assert.equal(map.flush(), false);                    // 仍不可寫：保留待重試
  assert.equal(map.unsaved, 1);
  storage.setItem = setItem;                            // 恢復可寫
  assert.equal(map.chart(F, ['b']), false);             // 已有紀錄，但會順便補寫
  assert.equal(map.unsaved, 0);
  assert.equal(map.warning, '');
  const reopened = createExploration({ storage });
  assert.equal(reopened.level(F, 'a'), 'charted');
  assert.equal(reopened.level(F, 'b'), 'charted');
});

test('flush() 可直接重試未存妥的紀錄', () => {
  const storage = memory();
  const map = createExploration({ storage });
  const setItem = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  map.chart(F, ['a', 'b']);
  assert.equal(map.unsaved, 2);
  storage.setItem = setItem;
  assert.equal(map.flush(), true);
  assert.deepEqual(createExploration({ storage }).known(F).charted, ['a', 'b']);
});

test('localStorage 被禁用（getter 丟 SecurityError）時仍可建立，只存在記憶體並警告', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { const e = new Error('denied'); e.name = 'SecurityError'; throw e; } });
  try {
    const map = createExploration();
    assert.ok(map.warning);
    assert.equal(map.visit(F, 'a'), true);
    assert.equal(map.canTravel(F, 'a'), true);
    assert.equal(map.persistent, false);
    assert.equal(map.unsaved, 1);                       // 沒存到：不可判為已保存
    assert.equal(map.saved, false);
    assert.equal(map.flush(), false);
    assert.equal(createExploration({ storage: null }).warning, '');   // 顯式 null 不讀 localStorage
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  }
});

test('只存在記憶體或唯讀時：購圖照常生效，但不判為已保存', () => {
  for (const map of [createExploration({ storage: null }), createExploration({ storage: memory(), readOnly: true })]) {
    assert.equal(map.flush(), true);                    // 尚無新增：沒有待存
    assert.equal(map.chart(F, ['a']), true);
    assert.equal(map.level(F, 'a'), 'charted');
    assert.equal(map.persistent, false);
    assert.equal(map.unsaved, 1);
    assert.equal(map.saved, false);
    assert.equal(map.flush(), false);
  }
});

test('暫時寫入失敗後重試成功：判為已保存', () => {
  const storage = memory();
  const map = createExploration({ storage });
  const setItem = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  map.chart(F, ['a']);
  assert.equal(map.persistent, true);
  assert.equal(map.saved, false);
  assert.equal(map.flush(), false);
  storage.setItem = setItem;
  assert.equal(map.flush(), true);
  assert.equal(map.saved, true);
  assert.equal(map.unsaved, 0);
  assert.deepEqual(createExploration({ storage }).known(F).charted, ['a']);
});
