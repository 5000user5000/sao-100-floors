// node --test docs/shared/exploration/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createExploration, STORAGE_KEY } from '../exploration.js';

// 隔離的記憶體儲存區，不碰真實玩家資料。
function memory(initial = {}) {
  const data = new Map(Object.entries(initial)), writes = [];
  return { data, writes, getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => { writes.push(k); data.set(k, String(v)); } };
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

test('readOnly 只讀不寫，重複紀錄不重寫', () => {
  const storage = memory();
  const map = createExploration({ storage, readOnly: true });
  map.visit(F, HUB);
  assert.equal(storage.writes.length, 0);
  const live = createExploration({ storage });
  live.visit(F, HUB);
  live.visit(F, HUB);
  assert.equal(storage.writes.length, 1);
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
