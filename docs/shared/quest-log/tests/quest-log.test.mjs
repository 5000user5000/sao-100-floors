// node --test docs/shared/quest-log/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuestLog, defineQuests, STORAGE_KEY } from '../quest-log.js';
import { floor024Quests } from '../example-floor-024.js';

function memory(initial = {}) {
  const data = new Map(Object.entries(initial)), writes = [];
  return { data, writes, getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => { writes.push(k); data.set(k, String(v)); } };
}
const quests = defineQuests(floor024Quests);
const Q = [24, 'board-shoelace'];

test('第 24 層範例：照順序完成，不能跳過步驟', async () => {
  const log = createQuestLog({ quests, storage: memory() });
  assert.equal(log.state(...Q), 'unknown');
  assert.equal((await log.accept(...Q)).ok, true);
  assert.equal((await log.advance(...Q, 'deliver-harbor')).ok, false);   // 跳過取件
  for (const step of ['accept-at-board', 'mark-nails', 'deliver-harbor']) assert.equal((await log.advance(...Q, step)).ok, true, step);
  assert.equal(log.state(...Q), 'ready');
});

test('中途重開能繼續，交貨後重進只顯示已領獎、不重複領獎', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage });
  await a.accept(...Q);
  await a.advance(...Q, 'accept-at-board');
  const b = createQuestLog({ quests, storage });               // 重開
  assert.equal(b.next(...Q).id, 'mark-nails');
  await b.advance(...Q, 'mark-nails');
  await b.advance(...Q, 'deliver-harbor');
  assert.equal((await b.claim(...Q)).id, 'item_f024_board_copy_shoelace');
  assert.equal(await b.claim(...Q), null);                            // 連按
  const c = createQuestLog({ quests, storage });               // 重進
  assert.equal(c.state(...Q), 'done');
  assert.equal(await c.claim(...Q), null);
  assert.deepEqual(c.entries().map(e => e.state), ['done']);
});

test('兩個分頁交錯：舊分頁不會把已領獎蓋回未領', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage }), b = createQuestLog({ quests, storage });
  await a.accept(...Q); for (const s of ['accept-at-board', 'mark-nails', 'deliver-harbor']) await a.advance(...Q, s);
  assert.ok(await a.claim(...Q));
  await b.accept(...Q);                                               // b 的記憶體裡還是未接
  assert.equal(createQuestLog({ quests, storage }).state(...Q), 'done');
});

test('寫入失敗時不給獎勵，下次仍可領', async () => {
  const storage = memory();
  const log = createQuestLog({ quests, storage });
  await log.accept(...Q); for (const s of ['accept-at-board', 'mark-nails', 'deliver-harbor']) await log.advance(...Q, s);
  storage.setItem = () => { throw new Error('quota'); };
  assert.equal(await log.claim(...Q), null);
  assert.equal(log.state(...Q), 'ready');
  assert.ok(log.warning);
});

test('不同樓層的同名任務不衝突', async () => {
  const both = defineQuests([
    { floor: 24, id: 'lost-net', title: '補網', steps: [{ id: 'find' }] },
    { floor: 25, id: 'lost-net', title: '另一張網', steps: [{ id: 'find' }, { id: 'return' }] },
  ]);
  const log = createQuestLog({ quests: both, storage: memory() });
  await log.accept(24, 'lost-net'); await log.advance(24, 'lost-net', 'find');
  assert.equal(log.state(24, 'lost-net'), 'ready');
  assert.equal(log.state(25, 'lost-net'), 'unknown');
  assert.throws(() => defineQuests([{ floor: 24, id: 'x', steps: [{ id: 'a' }] }, { floor: 24, id: 'x', steps: [{ id: 'a' }] }]));
});

test('跨層任務：甲層接、乙層取件、甲層交貨；缺跨層旗標時列出待確認欄位', async () => {
  const cross = defineQuests([{
    floor: 10, id: 'caravan-seed', title: '商隊的種子',
    steps: [
      { id: 'pick-up', floor: 11, needs: ['flag_f010_caravan_seed_to_f011'] },
      { id: 'deliver', floor: 10 },
    ],
    reward: { id: 'col_500' },
  }]);
  const world = {};
  const log = createQuestLog({ quests: cross, storage: memory(), flags: f => world[f] });
  await log.accept(10, 'caravan-seed');
  assert.equal(log.entries()[0].next.floor, 11);                // 換層後知道去哪
  assert.deepEqual(log.unknownFlags(10, 'caravan-seed'), ['flag_f010_caravan_seed_to_f011']);
  assert.deepEqual(await log.advance(10, 'caravan-seed', 'pick-up'), { ok: false, missing: ['flag_f010_caravan_seed_to_f011'] });
  world.flag_f010_caravan_seed_to_f011 = true;
  assert.equal((await log.advance(10, 'caravan-seed', 'pick-up')).ok, true);
  assert.equal((await log.advance(10, 'caravan-seed', 'deliver')).ok, true);
  assert.deepEqual(await log.claim(10, 'caravan-seed'), { id: 'col_500' });
  assert.deepEqual(log.unknownFlags(10, 'caravan-seed'), []);
});

test('前置旗標未成立不能接；毀損存檔保留原值；readOnly 不寫', async () => {
  const gated = defineQuests([{ floor: 24, id: 'after-duel', requires: ['flag_f024_duel_won'], steps: [{ id: 'talk' }] }]);
  const log = createQuestLog({ quests: gated, memoryOnly: true, flags: f => (f === 'flag_f024_duel_won' ? false : undefined) });
  assert.deepEqual(await log.accept(24, 'after-duel'), { ok: false, missing: [] });
  const raw = '{broken';
  const bad = memory({ [STORAGE_KEY]: raw });
  const b = createQuestLog({ quests, storage: bad });
  assert.equal(b.status, 'unusable');
  await b.accept(...Q);
  assert.equal(bad.data.get(STORAGE_KEY), raw);
  const ro = memory();
  await createQuestLog({ quests, storage: ro, readOnly: true }).accept(...Q);
  assert.equal(ro.writes.length, 0);
});

const finish = async log => { await log.accept(...Q); for (const s of ['accept-at-board', 'mark-nails', 'deliver-harbor']) await log.advance(...Q, s); };

test('兩個實例先後領取：只有一份獎勵，另一方 null，重開仍為 done', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage });
  await finish(a);
  const b = createQuestLog({ quests, storage });               // 兩邊都讀到 ready
  assert.equal(b.state(...Q), 'ready');
  assert.ok(await a.claim(...Q));
  assert.equal(await b.claim(...Q), null);
  assert.equal(b.state(...Q), 'done');
  assert.equal(createQuestLog({ quests, storage }).state(...Q), 'done');
});

test('兩個實例交錯競爭：同時領取只有一方成功', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage });
  await finish(a);
  const b = createQuestLog({ quests, storage });
  const results = await Promise.all([a.claim(...Q), b.claim(...Q), a.claim(...Q), b.claim(...Q)]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(results.filter(r => r === null).length, 3);
  assert.equal(createQuestLog({ quests, storage }).state(...Q), 'done');
});

test('交錯競爭（互斥區段內讓出執行權）仍只有一份獎勵', async () => {
  const storage = memory();
  let chain = Promise.resolve();
  const lock = (name, fn) => { const run = chain.then(async () => { await new Promise(r => setTimeout(r, 1)); return fn(); }); chain = run.catch(() => {}); return run; };
  const a = createQuestLog({ quests, storage, lock });
  await finish(a);
  const b = createQuestLog({ quests, storage, lock });
  const [ra, rb] = await Promise.all([b.claim(...Q), a.claim(...Q)]);
  assert.equal([ra, rb].filter(Boolean).length, 1);
});

for (const [name, raw] of [['損壞 JSON', '{broken'], ['未知版本', JSON.stringify({ version: 99, quests: {} })], ['quests 為陣列', JSON.stringify({ version: 1, quests: [] })]]) {
  test(`正常模式下${name}：保留原值、警告、不發獎`, async () => {
    const storage = memory({ [STORAGE_KEY]: raw });
    const log = createQuestLog({ quests, storage });
    assert.equal(log.status, 'unusable');
    await finish(log);
    assert.equal(await log.claim(...Q), null);
    assert.ok(log.warning);
    assert.equal(storage.data.get(STORAGE_KEY), raw);
    assert.equal(storage.writes.length, 0);
  });
}

test('領獎時存檔被改成損壞內容：保留原值、警告、不發獎', async () => {
  const storage = memory();
  const log = createQuestLog({ quests, storage });
  await finish(log);
  storage.data.set(STORAGE_KEY, '{broken');
  assert.equal(await log.claim(...Q), null);
  assert.ok(log.warning);
  assert.equal(storage.data.get(STORAGE_KEY), '{broken');
});

test('寫入失敗：原存檔不變、不發獎', async () => {
  const storage = memory();
  const log = createQuestLog({ quests, storage });
  await finish(log);
  const before = storage.data.get(STORAGE_KEY);
  storage.setItem = () => { throw new Error('quota'); };
  assert.equal(await log.claim(...Q), null);
  assert.equal(storage.data.get(STORAGE_KEY), before);
  assert.ok(log.warning);
});

test('沒有 storage 且未指定 memoryOnly：不發獎；明確 memoryOnly 才在記憶體內發獎一次', async () => {
  const none = createQuestLog({ quests, storage: null });
  await finish(none);
  assert.equal(none.status, 'unusable');
  assert.equal(await none.claim(...Q), null);
  const mem = createQuestLog({ quests, memoryOnly: true });
  await finish(mem);
  assert.equal(mem.status, 'memory');
  assert.ok(await mem.claim(...Q));
  assert.equal(await mem.claim(...Q), null);
});

test('A 領獎後 B 用舊快照推進：重開仍為已領，不會再發獎', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage });
  await a.accept(...Q); await a.advance(...Q, 'accept-at-board'); await a.advance(...Q, 'mark-nails');
  const b = createQuestLog({ quests, storage });               // 舊快照：還差交貨
  await a.advance(...Q, 'deliver-harbor');
  assert.ok(await a.claim(...Q));
  assert.equal((await b.advance(...Q, 'deliver-harbor')).ok, true);
  const c = createQuestLog({ quests, storage });
  assert.equal(c.state(...Q), 'done');
  assert.equal(await b.claim(...Q), null);
  assert.equal(await c.claim(...Q), null);
});

test('接取與推進同時進行時進度只前進', async () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage }), b = createQuestLog({ quests, storage });
  await Promise.all([a.accept(...Q), b.accept(...Q)]);
  await a.advance(...Q, 'accept-at-board');
  await Promise.all([a.advance(...Q, 'mark-nails'), b.accept(...Q)]);
  assert.equal(createQuestLog({ quests, storage }).next(...Q).id, 'deliver-harbor');
});

function withThrowingLocalStorage(fn) {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let touched = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { touched++; throw new DOMException('denied', 'SecurityError'); } });
  return Promise.resolve().then(() => fn(() => touched)).finally(() => {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  });
}

test('localStorage getter 拋 SecurityError 且省略 storage：一般模式回報 unusable 並拒絕發獎', () => withThrowingLocalStorage(async () => {
  const log = createQuestLog({ quests });
  assert.equal(log.status, 'unusable');
  assert.ok(log.warning);
  await finish(log);
  assert.equal(await log.claim(...Q), null);
}));

test('localStorage getter 拋錯時 memoryOnly 完全不碰瀏覽器儲存', () => withThrowingLocalStorage(async touched => {
  const log = createQuestLog({ quests, memoryOnly: true });
  assert.equal(log.status, 'memory');
  await finish(log);
  assert.ok(await log.claim(...Q));
  assert.equal(touched(), 0);
}));

test('readOnly 優先於 memoryOnly：不發獎、不轉成已領；一般 memoryOnly 只能領一次', async () => {
  const ro = createQuestLog({ quests, storage: null, memoryOnly: true, readOnly: true });
  await finish(ro);
  assert.equal(await ro.claim(...Q), null);
  assert.notEqual(ro.state(...Q), 'done');
  assert.equal(await ro.claim(...Q), null);
  const mem = createQuestLog({ quests, storage: null, memoryOnly: true });
  await finish(mem);
  assert.ok(await mem.claim(...Q));
  assert.equal(mem.state(...Q), 'done');
  assert.equal(await mem.claim(...Q), null);
});
