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

test('第 24 層範例：照順序完成，不能跳過步驟', () => {
  const log = createQuestLog({ quests, storage: memory() });
  assert.equal(log.state(...Q), 'unknown');
  assert.equal(log.accept(...Q).ok, true);
  assert.equal(log.advance(...Q, 'deliver-harbor').ok, false);   // 跳過取件
  for (const step of ['accept-at-board', 'mark-nails', 'deliver-harbor']) assert.equal(log.advance(...Q, step).ok, true, step);
  assert.equal(log.state(...Q), 'ready');
});

test('中途重開能繼續，交貨後重進只顯示已領獎、不重複領獎', () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage });
  a.accept(...Q);
  a.advance(...Q, 'accept-at-board');
  const b = createQuestLog({ quests, storage });               // 重開
  assert.equal(b.next(...Q).id, 'mark-nails');
  b.advance(...Q, 'mark-nails');
  b.advance(...Q, 'deliver-harbor');
  assert.equal(b.claim(...Q).id, 'item_f024_board_copy_shoelace');
  assert.equal(b.claim(...Q), null);                            // 連按
  const c = createQuestLog({ quests, storage });               // 重進
  assert.equal(c.state(...Q), 'done');
  assert.equal(c.claim(...Q), null);
  assert.deepEqual(c.entries().map(e => e.state), ['done']);
});

test('兩個分頁交錯：舊分頁不會把已領獎蓋回未領', () => {
  const storage = memory();
  const a = createQuestLog({ quests, storage }), b = createQuestLog({ quests, storage });
  a.accept(...Q); for (const s of ['accept-at-board', 'mark-nails', 'deliver-harbor']) a.advance(...Q, s);
  assert.ok(a.claim(...Q));
  b.accept(...Q);                                               // b 的記憶體裡還是未接
  assert.equal(createQuestLog({ quests, storage }).state(...Q), 'done');
});

test('寫入失敗時不給獎勵，下次仍可領', () => {
  const storage = memory();
  const log = createQuestLog({ quests, storage });
  log.accept(...Q); for (const s of ['accept-at-board', 'mark-nails', 'deliver-harbor']) log.advance(...Q, s);
  storage.setItem = () => { throw new Error('quota'); };
  assert.equal(log.claim(...Q), null);
  assert.equal(log.state(...Q), 'ready');
  assert.ok(log.warning);
});

test('不同樓層的同名任務不衝突', () => {
  const both = defineQuests([
    { floor: 24, id: 'lost-net', title: '補網', steps: [{ id: 'find' }] },
    { floor: 25, id: 'lost-net', title: '另一張網', steps: [{ id: 'find' }, { id: 'return' }] },
  ]);
  const log = createQuestLog({ quests: both, storage: memory() });
  log.accept(24, 'lost-net'); log.advance(24, 'lost-net', 'find');
  assert.equal(log.state(24, 'lost-net'), 'ready');
  assert.equal(log.state(25, 'lost-net'), 'unknown');
  assert.throws(() => defineQuests([{ floor: 24, id: 'x', steps: [{ id: 'a' }] }, { floor: 24, id: 'x', steps: [{ id: 'a' }] }]));
});

test('跨層任務：甲層接、乙層取件、甲層交貨；缺跨層旗標時列出待確認欄位', () => {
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
  log.accept(10, 'caravan-seed');
  assert.equal(log.entries()[0].next.floor, 11);                // 換層後知道去哪
  assert.deepEqual(log.unknownFlags(10, 'caravan-seed'), ['flag_f010_caravan_seed_to_f011']);
  assert.deepEqual(log.advance(10, 'caravan-seed', 'pick-up'), { ok: false, missing: ['flag_f010_caravan_seed_to_f011'] });
  world.flag_f010_caravan_seed_to_f011 = true;
  assert.equal(log.advance(10, 'caravan-seed', 'pick-up').ok, true);
  assert.equal(log.advance(10, 'caravan-seed', 'deliver').ok, true);
  assert.deepEqual(log.claim(10, 'caravan-seed'), { id: 'col_500' });
  assert.deepEqual(log.unknownFlags(10, 'caravan-seed'), []);
});

test('前置旗標未成立不能接；毀損存檔保留原值；readOnly 不寫', () => {
  const gated = defineQuests([{ floor: 24, id: 'after-duel', requires: ['flag_f024_duel_won'], steps: [{ id: 'talk' }] }]);
  const log = createQuestLog({ quests: gated, storage: null, flags: f => (f === 'flag_f024_duel_won' ? false : undefined) });
  assert.deepEqual(log.accept(24, 'after-duel'), { ok: false, missing: [] });
  const raw = '{broken';
  const bad = memory({ [STORAGE_KEY]: raw });
  const b = createQuestLog({ quests, storage: bad });
  assert.equal(b.status, 'unusable');
  b.accept(...Q);
  assert.equal(bad.data.get(STORAGE_KEY), raw);
  const ro = memory();
  createQuestLog({ quests, storage: ro, readOnly: true }).accept(...Q);
  assert.equal(ro.writes.length, 0);
});
