// node --test "docs/shared/aincrad-hud/tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActionBridge } from '../action-bridge.js';

// 測試用 adapter：記錄每次派送，依規則回傳結果。
function setup(rule = () => 'accepted', opt) {
  const log = [], resets = [];
  const bridge = createActionBridge({
    dispatch:e => { log.push(e); return rule(e); },
    reset:r => resets.push(r),
  }, opt);
  const ids = () => log.map(e => `${e.id}:${e.phase}`);
  return { bridge, log, resets, ids };
}

test('搖桿八向：右上送 forward＋right，放開送 stop', () => {
  const { bridge, ids } = setup();
  bridge.send({ type:'touchstart', pointerId:1, role:'stick', x:.7, y:-.7, time:0 });
  bridge.send({ type:'touchend', pointerId:1, time:10 });
  assert.deepEqual(ids(), ['move.forward:start', 'move.right:start', 'move.forward:stop', 'move.right:stop']);
});

test('搖桿死區內不送任何移動', () => {
  const { bridge, log } = setup();
  bridge.send({ type:'touchstart', pointerId:1, role:'stick', x:.1, y:.05, time:0 });
  assert.equal(log.length, 0);
});

test('觸控與 W 鍵同時推前進：只送一次 start，兩個都放開才 stop', () => {
  const { bridge, ids } = setup();
  bridge.send({ type:'touchstart', pointerId:1, role:'stick', x:0, y:-1, time:0 });
  bridge.send({ type:'keydown', code:'KeyW', time:1 });
  bridge.send({ type:'touchend', pointerId:1, time:2 });
  assert.deepEqual(ids(), ['move.forward:start']);
  bridge.send({ type:'keyup', code:'KeyW', time:3 });
  assert.deepEqual(ids(), ['move.forward:start', 'move.forward:stop']);
});

test('被拒絕的 start 不會補送 stop', () => {
  const { bridge, ids } = setup(e => (e.phase === 'start' ? 'rejected' : 'accepted'));
  bridge.send({ type:'touchstart', pointerId:1, role:'stick', x:0, y:-1, time:0 });
  bridge.send({ type:'touchend', pointerId:1, time:5 });
  assert.deepEqual(ids(), ['move.forward:start']);
});

test('閃避 B 方案：按下即 tap，按滿 180 ms 送 hold，放開送 stop', () => {
  const { bridge, ids } = setup();
  bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  bridge.send({ type:'tick', time:100 });
  bridge.send({ type:'tick', time:200 });
  bridge.send({ type:'touchend', pointerId:2, time:400 });
  assert.deepEqual(ids(), ['move.sprint:tap', 'move.sprint:hold', 'move.sprint:stop']);
});

test('閃避 A 方案：短按放開才 tap；長按只有 hold／stop', () => {
  const a = setup(undefined, { scheme:'a' });
  a.bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  a.bridge.send({ type:'touchend', pointerId:2, time:90 });
  assert.deepEqual(a.ids(), ['move.sprint:tap']);
  const b = setup(undefined, { scheme:'a' });
  b.bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  b.bridge.send({ type:'tick', time:190 });
  b.bridge.send({ type:'touchend', pointerId:2, time:300 });
  assert.deepEqual(b.ids(), ['move.sprint:hold', 'move.sprint:stop']);
});

test('放開事件晚到：時間戳已過門檻時先補 hold 再 stop', () => {
  const { bridge, ids } = setup(undefined, { scheme:'a' });
  bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  bridge.send({ type:'touchend', pointerId:2, time:250 });
  assert.deepEqual(ids(), ['move.sprint:hold', 'move.sprint:stop']);
});

test('grace：在 grace 內的 tick 不送 hold', () => {
  const { bridge, ids } = setup(undefined, { scheme:'a' });
  bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  bridge.send({ type:'tick', time:200, grace:50 });
  assert.deepEqual(ids(), []);
  bridge.send({ type:'tick', time:231, grace:50 });
  assert.deepEqual(ids(), ['move.sprint:hold']);
});

test('閃避鍵滑出：作廢，不送 tap（A 方案）', () => {
  const { bridge, ids } = setup(undefined, { scheme:'a' });
  bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  bridge.send({ type:'touchmove', pointerId:2, inside:false, time:30 });
  bridge.send({ type:'touchend', pointerId:2, time:60 });
  assert.deepEqual(ids(), []);
});

test('跳躍：觸控與 Space 共用 start／stop；滑出不中斷', () => {
  const { bridge, ids } = setup();
  bridge.send({ type:'touchstart', pointerId:3, role:'jump', time:0 });
  bridge.send({ type:'keydown', code:'Space', time:5 });
  bridge.send({ type:'touchmove', pointerId:3, inside:false, time:6 });
  bridge.send({ type:'touchend', pointerId:3, time:10 });
  assert.deepEqual(ids(), ['move.jump:start']);
  bridge.send({ type:'keyup', code:'Space', time:20 });
  assert.deepEqual(ids(), ['move.jump:start', 'move.jump:stop']);
});

test('跳躍被拒絕（在空中）：放開不送 stop', () => {
  const { bridge, ids } = setup(e => (e.id === 'move.jump' ? 'rejected' : 'accepted'));
  bridge.send({ type:'touchstart', pointerId:3, role:'jump', time:0 });
  bridge.send({ type:'touchend', pointerId:3, time:10 });
  assert.deepEqual(ids(), ['move.jump:start']);
});

test('互動：放開才送 fire，附目標；滑出就作廢', () => {
  const ok = setup();
  ok.bridge.send({ type:'touchstart', pointerId:4, role:'interact', target:'ladder', time:0 });
  ok.bridge.send({ type:'touchend', pointerId:4, time:50 });
  assert.equal(ok.log.length, 1);
  assert.equal(ok.log[0].id, 'world.interact');
  assert.equal(ok.log[0].target, 'ladder');
  const out = setup();
  out.bridge.send({ type:'touchstart', pointerId:4, role:'interact', target:'ladder', time:0 });
  out.bridge.send({ type:'touchmove', pointerId:4, inside:false, time:20 });
  out.bridge.send({ type:'touchend', pointerId:4, time:50 });
  assert.equal(out.log.length, 0);
});

test('Esc 送 ui.back；fire 與 phase 原樣轉送', () => {
  const { bridge, log } = setup();
  bridge.send({ type:'keydown', code:'Escape', time:0 });
  bridge.send({ type:'fire', id:'party.select', detail:{ slot:2, member:'p2' }, time:1 });
  bridge.send({ type:'phase', id:'ui.wheel', phase:'stop', detail:{ select:null }, time:2 });
  assert.deepEqual(log.map(e => [e.id, e.phase]), [['ui.back', 'fire'], ['party.select', 'fire'], ['ui.wheel', 'stop']]);
  assert.equal(log[1].slot, 2);
  assert.equal(log[2].select, null);
});

test('reset：清空所有來源、不送 stop，交給 adapter.reset', () => {
  const { bridge, ids, resets } = setup();
  bridge.send({ type:'touchstart', pointerId:1, role:'stick', x:0, y:-1, time:0 });
  bridge.send({ type:'touchstart', pointerId:3, role:'jump', time:0 });
  bridge.send({ type:'reset', reason:'blur', time:5 });
  bridge.send({ type:'touchend', pointerId:1, time:6 });
  bridge.send({ type:'touchend', pointerId:3, time:6 });
  assert.deepEqual(ids(), ['move.forward:start', 'move.jump:start']);
  assert.deepEqual(resets, ['blur']);
  assert.deepEqual(bridge.activeMoves(), []);
});

test('adapter 丟例外或回傳未知值：分別當成 rejected／unsupported', () => {
  const results = [];
  const bridge = createActionBridge({
    dispatch:e => { if (e.id === 'boom') throw new Error('x'); return 'maybe'; },
    reset() {},
  });
  bridge.onDispatch((_, r) => results.push(r));
  const err = console.error; console.error = () => {};
  try {
    bridge.send({ type:'fire', id:'boom', time:0 });
    bridge.send({ type:'fire', id:'other', time:0 });
  } finally { console.error = err; }
  assert.deepEqual(results, ['rejected', 'unsupported']);
});

test('hold 分開記錄判定門檻、grace 與實際送出時間', () => {
  const { bridge, log } = setup();
  bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  bridge.send({ type:'tick', time:210, grace:20 });
  const hold = log.find(e => e.phase === 'hold');
  assert.deepEqual([hold.thresholdMs, hold.graceMs, hold.heldMs], [180, 20, 210]);
});

test('只有鍵盤 Shift 按著時，觸控延遲再高也不延後 hold', () => {
  const { bridge, ids } = setup(undefined, { scheme:'a' });
  bridge.send({ type:'keydown', code:'ShiftLeft', time:0 });
  bridge.send({ type:'tick', time:181, grace:150 });
  assert.deepEqual(ids(), ['move.sprint:hold']);
  // 觸控與 Shift 一起按著時仍等 grace（觸控的放開事件可能晚到）
  const both = setup(undefined, { scheme:'a' });
  both.bridge.send({ type:'touchstart', pointerId:2, role:'sprint', time:0 });
  both.bridge.send({ type:'keydown', code:'ShiftLeft', time:1 });
  both.bridge.send({ type:'tick', time:181, grace:150 });
  assert.deepEqual(both.ids(), []);
});
