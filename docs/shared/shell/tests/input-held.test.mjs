// 輸入服務：樓層的 dispatch 出錯之後，「按住」的東西會怎樣。
// 用真的共用桌面輸入和真的觸控橋接器，不用替身；時間和計時器是手動走的，不開瀏覽器。
// 這裡有兩類測試：
// - 樓層沒有給 reset 時的訊息和文件（先紅後綠）；
// - 出錯之後的按住和長按：釘住現在的行為，文件寫的要和這裡驗到的一樣。
// 只用 Node 內建的測試，不連網路。

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInputService } from '../services/input.js';
import { createActionBridge } from '../../aincrad-hud/action-bridge.js';

const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(join(here, '..', 'INTERFACE.md'), 'utf8').replace(/\r\n/g, '\n');

class FakeElement {}

// 最小的事件目標：記下監聽，fire 時依序呼叫
function makeTarget() {
  const map = new Map();
  return {
    addEventListener(type, fn, options) {
      (map.get(type) ?? map.set(type, []).get(type)).push({ fn, signal: options?.signal });
    },
    fire(type, event = {}) {
      for (const l of [...(map.get(type) ?? [])]) if (!l.signal?.aborted) l.fn(event);
      return event;
    },
  };
}

// 一個會記下自己收到什麼的樓層。按住類的動作（start、hold）記成按住，stop 放開，reset 全清，
// 和一般樓層的寫法一樣。respond 決定每個動作的回傳值，沒給就全部受理
function heldFloor({ withReset = true, respond = () => 'accepted' } = {}) {
  const log = [];
  const resets = [];
  const held = new Set();
  const hooks = {
    floor: 80,
    dispatch(e) {
      log.push(`${e.id}:${e.phase}`);
      if (e.phase === 'start' || e.phase === 'hold') held.add(e.id);
      if (e.phase === 'stop') held.delete(e.id);
      return respond(e);
    },
  };
  if (withReset) hooks.reset = (why) => { resets.push(why); held.clear(); };
  return { hooks, log, resets, held };
}

function setupHeld(t, hooks, { touch, sameWindow = false } = {}) {
  const time = { now: 1000 };
  t.mock.method(performance, 'now', () => time.now);

  // 桌面輸入用的頁面：計時器照手動的時鐘走
  const win = makeTarget();
  const page = makeTarget();
  const canvas = makeTarget();
  Object.assign(page, { defaultView: win, activeElement: canvas, hasFocus: () => true, hidden: false, pointerLockElement: null, body: {} });
  canvas.ownerDocument = page;

  // 主程式自己看的頁面。真的瀏覽器裡它和畫布所在的頁面是同一個（sameWindow），
  // 視窗失焦、分頁藏起來、放開鎖定，主程式和共用桌面輸入兩邊都會收到；其餘測試分開放，各看各的
  const topWin = sameWindow ? win : makeTarget();
  const topDoc = sameWindow ? page : makeTarget();
  Object.assign(topDoc, { visibilityState: 'visible', querySelector: () => null });
  if (!sameWindow) Object.assign(topDoc, { hidden: false, pointerLockElement: null, hasFocus: () => true });
  topWin.document = topDoc;
  const saved = { document: globalThis.document, window: globalThis.window, Element: globalThis.Element };
  Object.assign(globalThis, { document: topDoc, window: topWin, Element: FakeElement });
  t.after(() => Object.assign(globalThis, saved));
  const timers = new Map();
  let seq = 0;
  win.setTimeout = (fn, ms) => { timers.set(++seq, { at: time.now + ms, fn }); return seq; };
  win.clearTimeout = (id) => { timers.delete(id); };
  const advanceTo = (ms) => {
    for (;;) {
      const due = [...timers].filter(([, v]) => v.at <= ms).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]);
      time.now = Math.max(time.now, due[1].at);
      due[1].fn();
    }
    time.now = ms;
  };

  const errors = [];
  const warnings = [];
  const log = { info() {}, warn: (...a) => warnings.push(a), error: (...a) => errors.push(a) };
  const input = createInputService({
    log, escMode: 'rfc0004', onSystemMenu() {}, touch: touch ?? { setActive() {}, dispose() {}, attach: () => Object.assign(() => {}, { tick() {} }) },
  });
  const unbind = input.bindCanvas(canvas, hooks);
  t.after(() => { try { unbind(); } catch { /* 已經解除 */ } });
  input.setOwner('scene');

  const keyEvent = (code, extra) => ({
    code, repeat: false, isComposing: false, keyCode: 0, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false,
    defaultPrevented: false, target: null, composedPath: () => [], preventDefault() { this.defaultPrevented = true; }, ...extra,
  });
  return {
    errors, warnings, advanceTo, input,
    press: (code, extra) => win.fire('keydown', keyEvent(code, extra)),
    release: (code, extra) => win.fire('keyup', keyEvent(code, extra)),
    blur: () => win.fire('blur'),
    compose: () => win.fire('compositionstart', {}),
    hide: () => { page.hidden = true; page.visibilityState = 'hidden'; page.fire('visibilitychange'); },
    lock: () => { page.pointerLockElement = canvas; page.fire('pointerlockchange'); },
    unlock: () => { page.pointerLockElement = null; page.fire('pointerlockchange'); },
    look: (dx = 3, dy = 0) => canvas.fire('mousemove', { movementX: dx, movementY: dy, ctrlKey: false, metaKey: false, altKey: false }),
  };
}

// ---- 一、樓層沒有給 reset ----

const NO_RESET_NOTE = '這一層沒有給 reset，按住的狀態清不掉；有按住類動作的樓層要實作 reset';
const WITH_RESET_NOTE = '已請樓層清掉按住的狀態（reset）';
const THROWN = '[shell] 樓層的輸入處理（dispatch）在處理 第 80 層的 move.forward（start） 時出錯，只影響這一下，之後照常；';
const BAD_VALUE = '[shell] 樓層的輸入處理（dispatch）在處理 第 80 層的 move.forward（start） 時回傳了不認得的值（undefined），當成沒有處理；';
const BAD_VALUE_TAIL = '。請回傳 accepted、rejected 或 unsupported';

for (const [name, withReset] of [['沒有給 reset', undefined], ['reset 不是函式', '不是函式']]) {
  test(`樓層${name}：dispatch 丟錯時，訊息說清楚按住的狀態清不掉，不再說已請樓層清掉`, (t) => {
    const hooks = { floor: 80, dispatch() { throw new Error('壞了'); } };
    if (withReset !== undefined) hooks.reset = withReset;
    const s = setupHeld(t, hooks);
    s.press('KeyW');
    assert.equal(s.errors.length, 1);
    assert.equal(s.errors[0][0], `${THROWN}${NO_RESET_NOTE}`);
  });

  test(`樓層${name}：dispatch 回傳不認得的值時，訊息說清楚按住的狀態清不掉，不再說已請樓層清掉`, (t) => {
    const hooks = { floor: 80, dispatch() { return undefined; } };
    if (withReset !== undefined) hooks.reset = withReset;
    const s = setupHeld(t, hooks);
    s.press('KeyW');
    assert.equal(s.errors.length, 1);
    assert.equal(s.errors[0][0], `${BAD_VALUE}${NO_RESET_NOTE}${BAD_VALUE_TAIL}`);
  });
}

test('樓層有給 reset：dispatch 丟錯的訊息逐字不變，reset 收到 dispatch-error', (t) => {
  const f = heldFloor({ respond: () => { throw new Error('壞了'); } });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  assert.equal(s.errors[0][0], `${THROWN}${WITH_RESET_NOTE}`);
  assert.deepEqual(f.resets, ['dispatch-error']);
});

test('樓層有給 reset：dispatch 回傳不認得的值的訊息逐字不變，reset 收到 dispatch-error', (t) => {
  const f = heldFloor({ respond: () => undefined });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  assert.equal(s.errors[0][0], `${BAD_VALUE}${WITH_RESET_NOTE}${BAD_VALUE_TAIL}`);
  assert.deepEqual(f.resets, ['dispatch-error']);
});

test('樓層沒有給 reset：先記成按住才漏回傳，放開 W 之後主程式不補送 stop，按住的記號還在（釘住現況）', (t) => {
  const f = heldFloor({ withReset: false, respond: (e) => (e.id === 'move.forward' && e.phase === 'start' ? undefined : 'accepted') });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  assert.ok(f.held.has('move.forward'), '樓層已經先記成按住');
  s.release('KeyW');
  assert.deepEqual(f.log, ['move.forward:start'], '共用輸入以為這個動作沒開始，放開時不送 stop；主程式也不替樓層補');
  assert.ok(f.held.has('move.forward'), '沒有人清，樓層還記著按住');
  assert.equal(s.errors.length, 1);
});

test('樓層沒有給 reset：開選單時沒有任何東西通知它（釘住現況）', (t) => {
  const f = heldFloor({ withReset: false });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  s.input.setOwner('menu');
  s.release('KeyW');
  assert.deepEqual(f.log, ['move.forward:start'], '開選單之後放開的鍵不會送給樓層，樓層又沒有 reset，按住的記號沒人清');
  assert.ok(f.held.has('move.forward'));
});

test('記錄現況：沒有 reset，W 的 start 已受理、D 的 start 漏回傳：正常放開 W 仍收到 stop，只有 D 的記號留著', (t) => {
  const f = heldFloor({ withReset: false, respond: (e) => (e.id === 'move.right' && e.phase === 'start' ? undefined : 'accepted') });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  s.press('KeyD');
  assert.deepEqual(f.resets, []);
  s.release('KeyW');
  s.release('KeyD');
  assert.deepEqual(f.log, ['move.forward:start', 'move.right:start', 'move.forward:stop'], 'D 沒被受理，放開 D 不送 stop');
  assert.deepEqual([...f.held], ['move.right'], '只有 D 的記號殘留，W 已經收到 stop');
});

// 視窗失焦、分頁藏起來、放開滑鼠鎖定：有給 reset 的樓層收到 reset，沒有 stop；沒給的什麼都收不到。
// 下面記錄的次數是這個測試搭法（桌面、沒有觸控介面、單次合成事件）下的結果，不是固定的承諾：
// 兩種搭法：只有共用桌面輸入在聽（各清一次），和主程式的頁面跟畫布同一個視窗
// （主程式自己的監聽清掉所有掛著的畫布，共用輸入自己的監聽又清一次，所以這裡 reset 收到兩次）。
// 真的瀏覽器裡再開著觸控介面時，觸控介面也會聽失焦和隱藏，次數更多
const WINDOW_EVENTS = [
  ['視窗失焦', 'blur', ['blur'], ['blur', 'blur']],
  ['分頁藏起來', 'hide', ['hidden'], ['hidden', 'hidden']],
  ['放開滑鼠鎖定', 'unlock', ['unlock'], ['pointer-unlock', 'unlock']],
];

for (const [name, event, once, twice] of WINDOW_EVENTS) {
  for (const [setup, sameWindow, expected] of [['記錄：只有共用桌面輸入在聽', false, once], ['記錄：主程式的頁面和畫布同一個視窗、沒有觸控介面，次數不是固定的', true, twice]]) {
    test(`${name}（${setup}）：樓層有給 reset，收到 ${expected.join('、')}，沒有 stop，按住的記號清掉`, (t) => {
      const f = heldFloor();
      const s = setupHeld(t, f.hooks, { sameWindow });
      if (event === 'unlock') s.lock();
      s.press('KeyW');
      s[event]();
      assert.deepEqual(f.resets, expected);
      assert.deepEqual(f.log, ['move.forward:start'], '沒有 stop');
      assert.equal(f.held.size, 0);
      s.release('KeyW');
      assert.deepEqual(f.log, ['move.forward:start'], '共用輸入已經清掉自己記的，放開時也不送 stop');
      assert.deepEqual(s.errors, []);
    });

    test(`${name}（${setup}）：樓層沒有給 reset，什麼都收不到，按住的記號還在（釘住現況）`, (t) => {
      const f = heldFloor({ withReset: false });
      const s = setupHeld(t, f.hooks, { sameWindow });
      if (event === 'unlock') s.lock();
      s.press('KeyW');
      s[event]();
      s.release('KeyW');
      assert.deepEqual(f.log, ['move.forward:start'], '沒有 reset、沒有 stop');
      assert.deepEqual(f.resets, []);
      assert.ok(f.held.has('move.forward'), '沒有人清，樓層還記著按住');
      assert.deepEqual(s.errors, []);
    });
  }
}

// ---- 一的文件 ----
const docLine = (start) => doc.split('\n').find((line) => line.startsWith(start)) ?? '';

test('文件：reset 表格列的必填欄整格是「有按住類動作就要給」（不是「否」，也不是別的意思）', () => {
  const row = docLine('| `reset(why)`');
  assert.notEqual(row, '', '找得到 reset 那一列');
  const cells = row.split('|').map((c) => c.trim());
  assert.equal(cells[3], '有按住類動作就要給');
});

const HELD_PARA_START = '- `dispatch`、`reset`、`present`、`getInteractTarget` 丟出錯誤';

test('文件：有按住類動作的樓層要實作可重複呼叫的 reset；只有樓層被重設時，共用輸入仍保留原狀態', () => {
  const para = docLine(HELD_PARA_START);
  assert.notEqual(para, '');
  assert.ok(para.includes('`phase` 是 `start` 或 `hold`'), '說明按住類動作是 start 和 hold');
  assert.ok(para.includes('要實作可重複呼叫的 `reset`'));
  assert.ok(para.includes('共用輸入仍保留原狀態'));
});

test('文件：沒給 reset 時樓層記下的按住狀態可能殘留，主程式不補送 stop', () => {
  const para = docLine(HELD_PARA_START);
  assert.ok(para.includes('樓層自行記下的按住狀態可能殘留'));
  assert.ok(para.includes('主程式不補送 `stop`'));
});

// ---- 二、出錯之後的長按（鍵鼠） ----

const failsOnW = (e) => (e.id === 'move.forward' && e.phase === 'start' ? undefined : 'accepted');

test('鍵鼠：按住 Shift 不到門檻就出錯、樓層被 reset：到了門檻樓層仍收到 hold，放開收到 stop', (t) => {
  const f = heldFloor({ respond: failsOnW });
  const s = setupHeld(t, f.hooks);
  s.press('ShiftLeft');
  s.advanceTo(1050);
  s.press('KeyW');
  assert.deepEqual(f.resets, ['dispatch-error']);
  assert.equal(s.errors.length, 1);
  s.advanceTo(1200);
  assert.deepEqual(f.log, ['move.forward:start', 'move.sprint:hold'], '共用輸入自己記著 Shift 在計時，reset 沒有清它');
  s.advanceTo(1300);
  s.release('ShiftLeft');
  assert.deepEqual(f.log, ['move.forward:start', 'move.sprint:hold', 'move.sprint:stop']);
  assert.equal(f.held.size, 0, '樓層受理了 hold，放開時也收到 stop，不會卡住');
});

test('鍵鼠：同樣的情況，出錯的是 camera.look 丟錯：結果一樣', (t) => {
  const f = heldFloor({ respond: (e) => { if (e.id === 'camera.look') throw new Error('轉視角壞了'); return 'accepted'; } });
  const s = setupHeld(t, f.hooks);
  s.press('ShiftLeft');
  s.advanceTo(1050);
  s.look();
  assert.deepEqual(f.resets, ['dispatch-error']);
  s.advanceTo(1200);
  s.release('ShiftLeft');
  assert.deepEqual(f.log, ['camera.look:fire', 'move.sprint:hold', 'move.sprint:stop']);
});

test('鍵鼠：樓層沒有受理那一下 hold：放開時不送 stop', (t) => {
  const f = heldFloor({ respond: (e) => (e.phase === 'hold' ? 'rejected' : failsOnW(e)) });
  const s = setupHeld(t, f.hooks);
  s.press('ShiftLeft');
  s.advanceTo(1050);
  s.press('KeyW');
  s.advanceTo(1200);
  s.release('ShiftLeft');
  assert.deepEqual(f.log, ['move.forward:start', 'move.sprint:hold']);
});

test('鍵鼠：hold 已經開始（受理了）才出錯：reset 之後放開 Shift，樓層仍收到 stop', (t) => {
  const f = heldFloor({ respond: failsOnW });
  const s = setupHeld(t, f.hooks);
  s.press('ShiftLeft');
  s.advanceTo(1200);
  s.press('KeyW');
  assert.deepEqual(f.resets, ['dispatch-error']);
  s.advanceTo(1300);
  s.release('ShiftLeft');
  assert.deepEqual(f.log, ['move.sprint:hold', 'move.forward:start', 'move.sprint:stop']);
});

test('鍵鼠：已經開始的按住（W 的 start 受理了）：出錯、reset 之後還按著，樓層不會再收到 start，放開收到一個 stop', (t) => {
  const f = heldFloor({ respond: (e) => (e.id === 'move.right' && e.phase === 'start' ? undefined : 'accepted') });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  s.advanceTo(1050);
  s.press('KeyD');
  assert.deepEqual(f.resets, ['dispatch-error']);
  s.advanceTo(1100);
  s.press('KeyW', { repeat: true });
  s.press('KeyW');
  assert.deepEqual(f.log, ['move.forward:start', 'move.right:start'], '鍵盤重複的按下、沒標重複的按下都不會再送 start');
  s.advanceTo(1200);
  s.release('KeyW');
  s.release('KeyD');
  assert.deepEqual(f.log, ['move.forward:start', 'move.right:start', 'move.forward:stop'], 'D 的 start 沒被受理，所以放開 D 不送 stop');
});

// ---- 二、出錯之後的長按（觸控，真的橋接器） ----

function setupTouchHeld(t, respond) {
  let adapter;
  const touch = {
    setActive() {}, dispose() {},
    attach(a) { adapter = a; return Object.assign(() => {}, { tick() {} }); },
  };
  const f = heldFloor({ respond });
  const s = setupHeld(t, f.hooks, { touch });
  // 照觸控服務的做法：橋接器的 adapter 就是主程式交給觸控服務的 dispatch 和 reset，閃避用方案 a
  const bridge = createActionBridge({ dispatch: (e) => adapter.dispatch(e), reset: (why) => adapter.reset(why) }, { scheme: 'a' });
  return { f, s, bridge };
}

test('觸控：手指按著衝刺鍵不到門檻就出錯、樓層被 reset：下一幀的 tick 到了門檻仍送 hold，放開收到 stop', (t) => {
  const { f, s, bridge } = setupTouchHeld(t, failsOnW);
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'sprint', time: 1000 });
  s.advanceTo(1050);
  bridge.send({ type: 'touchstart', pointerId: 2, role: 'stick', x: 0, y: -1, time: 1050 });
  assert.deepEqual(f.resets, ['dispatch-error']);
  assert.equal(s.errors.length, 1);
  bridge.send({ type: 'tick', time: 1200 });
  assert.deepEqual(f.log, ['move.forward:start', 'move.sprint:hold'], '手指還按著，到了門檻就送，不是等放開才補');
  bridge.send({ type: 'touchend', pointerId: 1, time: 1300 });
  assert.deepEqual(f.log, ['move.forward:start', 'move.sprint:hold', 'move.sprint:stop']);
  assert.equal(f.held.size, 0);
});

test('觸控：搖桿推著、start 已受理，別的動作出錯、樓層被 reset：同方向再推不會再送 start，放開送一個 stop', (t) => {
  const { f, s, bridge } = setupTouchHeld(t, (e) => (e.id === 'combat.attack' ? undefined : 'accepted'));
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'stick', x: 0, y: -1, time: 1000 });
  s.advanceTo(1050);
  bridge.send({ type: 'fire', id: 'combat.attack', time: 1050 });
  assert.deepEqual(f.resets, ['dispatch-error']);
  bridge.send({ type: 'touchmove', pointerId: 1, x: 0, y: -0.9, time: 1100 });
  bridge.send({ type: 'touchend', pointerId: 1, time: 1200 });
  assert.deepEqual(f.log, ['move.forward:start', 'combat.attack:fire', 'move.forward:stop']);
});

test('記錄現況：Shift 的長按門檻是 180 毫秒：179 毫秒還沒有 hold，180 毫秒有', (t) => {
  const f = heldFloor();
  const s = setupHeld(t, f.hooks);
  s.press('ShiftLeft');
  s.advanceTo(1179);
  assert.deepEqual(f.log, [], '179 毫秒還沒有 hold');
  s.advanceTo(1180);
  assert.deepEqual(f.log, ['move.sprint:hold'], '180 毫秒有');
  s.release('ShiftLeft');
  assert.deepEqual(f.log, ['move.sprint:hold', 'move.sprint:stop']);
});

// 觸控介面每一幀送 tick，帶著它量到的事件送達延遲（寬限）。手指可能早就放開，只是放開事件還沒送到，所以門檻要多等這段時間
for (const grace of [0, 50, 150]) {
  test(`記錄現況：觸控衝刺鍵按著，寬限 ${grace} 毫秒：${180 + grace - 1} 毫秒還沒有 hold，${180 + grace} 毫秒才送，放開收到 stop`, (t) => {
    const { f, bridge } = setupTouchHeld(t, () => 'accepted');
    bridge.send({ type: 'touchstart', pointerId: 1, role: 'sprint', time: 1000 });
    bridge.send({ type: 'tick', time: 1000 + 180 + grace - 1, grace });
    assert.deepEqual(f.log, [], '門檻加寬限還沒到，沒有 hold');
    bridge.send({ type: 'tick', time: 1000 + 180 + grace, grace });
    assert.deepEqual(f.log, ['move.sprint:hold']);
    bridge.send({ type: 'touchend', pointerId: 1, time: 1500 });
    assert.deepEqual(f.log, ['move.sprint:hold', 'move.sprint:stop']);
  });
}

test('記錄現況：觸控衝刺鍵按著、寬限 50 毫秒，沒等到 tick 就在 190 毫秒放開：放開時補送 hold，接著 stop', (t) => {
  const { f, bridge } = setupTouchHeld(t, () => 'accepted');
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'sprint', time: 1000 });
  bridge.send({ type: 'tick', time: 1180, grace: 50 });
  assert.deepEqual(f.log, []);
  bridge.send({ type: 'touchend', pointerId: 1, time: 1190 });
  assert.deepEqual(f.log, ['move.sprint:hold', 'move.sprint:stop']);
});

// ---- 二的文件 ----

test('記錄現況：觸控的衝刺鍵長按受理之後被取消（touchcancel）：仍收到 stop，沒有 cancelled 欄位', (t) => {
  const seen = [];
  const { bridge } = setupTouchHeld(t, (e) => { seen.push([e.id, e.phase, 'cancelled' in e]); return 'accepted'; });
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'sprint', time: 1000 });
  bridge.send({ type: 'tick', time: 1300, grace: 50 });
  bridge.send({ type: 'touchcancel', pointerId: 1, time: 1310 });
  assert.deepEqual(seen, [['move.sprint', 'hold', false], ['move.sprint', 'stop', false]]);
});

test('記錄現況（沒有觸控介面時）：已受理的動作放開時送 stop；正常放開的 cancelled 是 false，被取消的（放開時按著 Meta）是 true', (t) => {
  const seen = [];
  const f = heldFloor({ respond: (e) => { seen.push([e.id, e.phase, e.cancelled]); return 'accepted'; } });
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  s.release('KeyW');
  s.press('KeyW');
  s.release('KeyW', { metaKey: true });
  assert.deepEqual(seen.filter(([, phase]) => phase === 'stop'), [['move.forward', 'stop', false], ['move.forward', 'stop', true]]);
});

test('記錄現況：先收到 compositionstart（整體重設），之後放開 W：沒有 stop', (t) => {
  const f = heldFloor();
  const s = setupHeld(t, f.hooks);
  s.press('KeyW');
  s.compose();
  s.release('KeyW', { isComposing: true });
  assert.deepEqual(f.log, ['move.forward:start']);
  assert.ok(f.resets.length > 0, '樓層收到重設');
});

test('記錄現況：已受理的是 fire 類動作（劍技），別的動作出錯只重設樓層：放開那個鍵沒有 stop', (t) => {
  const f = heldFloor({ respond: (e) => (e.id === 'move.right' && e.phase === 'start' ? undefined : 'accepted') });
  const s = setupHeld(t, f.hooks);
  s.press('KeyE');
  s.press('KeyD');
  s.release('KeyE');
  assert.deepEqual(f.log.filter((x) => x.startsWith('combat.skill')), ['combat.skill:fire']);
});

test('文件：已受理的 start 或 hold 在放開或取消時只寫「可能」收到 stop；多個來源、整體重設都寫了；可長按的鍵仍可能送 hold', () => {
  const para = docLine(HELD_PARA_START);
  assert.ok(para.includes('只有樓層收到出錯重設時，共用輸入仍保留原狀態。已受理的按住動作之後仍可能收到 `stop`。同一動作合併多個來源時，放開其中一個未必會結束動作。整體重設時不要等 `stop` 才清理。'));
  for (const tooSure of ['都會送 `stop`', '正常結束時才會送', '一定會收到 `stop`', '一定會送 `stop`']) assert.ok(!doc.includes(tooSure), tooSure);
  assert.ok(doc.includes('已受理的 `start` 或 `hold` 在放開或取消時都可能收到 `stop`。鍵鼠直接送出的取消 `stop` 帶 `cancelled: true`，觸控介面送出的 `stop` 沒有這個欄位。`stop` 不一定代表做完，樓層不要把每一個 `stop` 都當成做完。'), '摘要沒有照寫');
  assert.ok(para.includes('仍可能送 `hold`'), '關鍵片語：仍可能送 hold');
  // 反寫成「不會送」的寫法都不行
  for (const reversed of ['不會送 `hold`', '不再送 `hold`', '不會再送 `hold`', '不可能送 `hold`']) assert.ok(!para.includes(reversed), reversed);
});

test('文件：180 毫秒只說是 Shift 的判定門檻；不對觸控講死，也沒有「要放開再按」這類太絕對的話', () => {
  const para = docLine(HELD_PARA_START);
  assert.ok(para.includes('180 毫秒是 Shift 的判定門檻'));
  for (const tooStrict of ['觸控的搖桿和衝刺鍵也一樣', '搖桿推著的方向', '要放開再按', '不會再收到 `start`']) assert.ok(!para.includes(tooStrict), tooStrict);
});

test('文件：出錯之後的長按只寫「仍可能送」，不寫成一定會送', () => {
  const para = docLine('- `dispatch`、`reset`、`present`、`getInteractTarget` 丟出錯誤');
  assert.ok(para.includes('到了門檻仍可能送 `hold`'), '例子也只寫可能：別的來源已經在長按時，不會再送一次');
  assert.ok(!para.includes('仍會送'));
  // 記錄次數不寫死：短時間內重複的會少記，但不保證剛好幾筆
  assert.ok(para.includes('主程式會減少短時間內重複記錄的錯誤訊息') && !para.includes('只記一次') && !para.includes('同一個動作的同一種錯'));
  assert.ok(para.includes('樓層有提供可呼叫的 `reset` 時，`dispatch` 出錯會請它清掉按住狀態。這次重設中再觸發的輸入錯誤不會遞迴呼叫 `reset`。'));
  assert.ok(!para.includes('另外會呼叫一次'), '沒給 reset、或正在重設中，都不會再呼叫');
});

test('文件：reset 那一列寫明同一件事可能呼叫不只一次，要寫成重複呼叫也沒問題', () => {
  const row = docLine('| `reset(why)`');
  assert.ok(row.includes('同一件事可能呼叫不只一次'), row);
  assert.ok(row.includes('視窗失焦') && row.includes('主程式和共用輸入各呼叫一次'), '舉例寫出為什麼會兩次');
  assert.ok(row.includes('重複呼叫也沒問題'), row);
});
