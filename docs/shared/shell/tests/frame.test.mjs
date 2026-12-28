// 主程式唯一的畫面更新迴圈。requestAnimationFrame 用假的，時間由測試給。

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameService } from '../services/frame.js';

// page：給 true 就假造一個有 visibilitychange 的 document（要在建立服務之前裝好）
function setup(t, { page = false } = {}) {
  const pending = new Map(); // id → callback
  const cancelled = [];
  let nextId = 0;
  const saved = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    document: globalThis.document,
  };
  globalThis.requestAnimationFrame = (fn) => { nextId += 1; pending.set(nextId, fn); return nextId; };
  globalThis.cancelAnimationFrame = (id) => { cancelled.push(id); pending.delete(id); };
  t.after(() => {
    Object.assign(globalThis, saved);
    if (saved.document === undefined) delete globalThis.document;
  });
  const listeners = new Set();
  const doc = {
    hidden: false,
    addEventListener(type, fn) { if (type === 'visibilitychange') listeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'visibilitychange') listeners.delete(fn); },
  };
  if (page) globalThis.document = doc;
  // 分頁被切走或切回來：改 hidden，再通知
  const setHidden = (hidden) => { doc.hidden = hidden; for (const fn of [...listeners]) fn({ type: 'visibilitychange' }); };

  const errors = [];
  const frame = createFrameService({ log: { error: (...a) => errors.push(a) } });
  // 走一幀：把已排的回呼用時間 ms 叫一次
  const step = (ms) => {
    const due = [...pending.values()];
    pending.clear();
    for (const fn of due) fn(ms);
  };
  return { frame, pending, cancelled, errors, step, setHidden, listeners };
}

test('第一幀 dt 是 0，之後是秒，上限 0.05', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt, time) => seen.push([dt, time]));
  step(1000);
  step(1016);
  step(6000);
  assert.deepEqual(seen.map(([, time]) => time), [1000, 1016, 6000]);
  assert.equal(seen[0][0], 0);
  assert.ok(Math.abs(seen[1][0] - 0.016) < 1e-9, `dt=${seen[1][0]}`);
  assert.equal(seen[2][0], 0.05);
});

test('dt 的上限是 0.05：50 毫秒以內照實給，超過一律 0.05', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1040);
  step(1090);
  step(1141);
  step(1500);
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[1] - 0.04) < 1e-9, `dt=${seen[1]}`);
  assert.ok(Math.abs(seen[2] - 0.05) < 1e-9, `dt=${seen[2]}`);
  assert.equal(seen[3], 0.05);
  assert.equal(seen[4], 0.05);
  assert.ok(seen.every((dt) => dt <= 0.05));
});

test('分頁切回來（通知先到）：切回來後的第一幀 dt 是 0；再下一幀照常', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  setHidden(true);
  setHidden(false);
  step(30000);
  step(30016);
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[1] - 0.016) < 1e-9, `dt=${seen[1]}`);
  assert.equal(seen[2], 0, '切回來後的第一幀');
  assert.ok(Math.abs(seen[3] - 0.016) < 1e-9, `dt=${seen[3]}`);
});

test('瀏覽器先送出一幀才通知切回來（隔很久）：那一幀只給上限 0.05，通知之後的第一幀是 0，之後照常', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  setHidden(true);
  step(30000);
  setHidden(false);
  step(30016);
  step(30032);
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[1] - 0.016) < 1e-9, `dt=${seen[1]}`);
  assert.equal(seen[2], 0.05, '通知之前先到的那一幀只給上限');
  assert.equal(seen[3], 0, '通知之後的第一幀');
  assert.ok(Math.abs(seen[4] - 0.016) < 1e-9, `dt=${seen[4]}`);
  assert.ok(seen.every((dt) => dt <= 0.05));
});

test('通知之前先到的幀照常算：隱藏很短時，那一幀是實際經過的時間', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000); step(1016); setHidden(true); step(1046); setHidden(false); step(1062); step(1078);
  assert.ok(Math.abs(seen[2] - 0.03) < 1e-9, `dt=${seen[2]}`);
  assert.equal(seen[3], 0, '通知之後的第一幀');
  assert.ok(Math.abs(seen[4] - 0.016) < 1e-9, `dt=${seen[4]}`);
});

test('通知之前先到兩幀：兩幀都照常算，0 出現在通知之後的第一幀', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000); step(1016); setHidden(true); step(30000); step(30016); setHidden(false); step(30032); step(30048);
  assert.equal(seen[2], 0.05);
  assert.ok(Math.abs(seen[3] - 0.016) < 1e-9, `dt=${seen[3]}`);
  assert.equal(seen[4], 0, '通知之後的第一幀');
  assert.ok(Math.abs(seen[5] - 0.016) < 1e-9, `dt=${seen[5]}`);
});

test('分頁切走（hidden 變 true）不重新起算；只有切回來才算', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  setHidden(true);
  step(1016);
  assert.ok(Math.abs(seen[1] - 0.016) < 1e-9, `dt=${seen[1]}`);
});

test('分頁切回來時沒有訂閱：之後第一次訂閱的第一幀仍然是 0，不出錯', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  assert.doesNotThrow(() => { setHidden(true); setHidden(false); });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(5000);
  step(5016);
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[1] - 0.016) < 1e-9);
});

test('切回來之後不影響其他行為：丟錯的訂閱照樣被移除、解除之後不再排下一幀', (t) => {
  const { frame, step, setHidden, pending, errors } = setup(t, { page: true });
  let good = 0;
  frame.onFrame(() => { throw new Error('壞了'); });
  const off = frame.onFrame(() => { good += 1; });
  step(1000);
  setHidden(true);
  setHidden(false);
  step(2000);
  assert.equal(good, 2);
  assert.equal(errors.length, 1);
  off();
  assert.equal(pending.size, 0);
});

test('頁面沒有 document（或沒有事件介面）：照常運作', (t) => {
  const { frame, step } = setup(t);
  assert.equal(typeof globalThis.document, 'undefined');
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  assert.equal(seen.length, 2);
  globalThis.document = {}; // 沒有 addEventListener
  assert.doesNotThrow(() => createFrameService({ log: { error() {} } }));
});

test('沒有訂閱不排下一幀；最後一個解除後取消已排的那一幀', (t) => {
  const { frame, pending, cancelled } = setup(t);
  assert.equal(pending.size, 0);
  const offA = frame.onFrame(() => {});
  const offB = frame.onFrame(() => {});
  assert.equal(pending.size, 1);
  assert.equal(frame.size, 2);
  offA();
  assert.equal(pending.size, 1);
  assert.deepEqual(cancelled, []);
  offB();
  assert.equal(pending.size, 0);
  assert.equal(cancelled.length, 1);
  assert.equal(frame.size, 0);
});

test('訂閱者在自己的幀裡解除：不再排下一幀', (t) => {
  const { frame, pending, step } = setup(t);
  const off = frame.onFrame(() => off());
  step(1000);
  assert.equal(pending.size, 0);
});

test('一個訂閱者丟錯會被移除，其他照樣收到', (t) => {
  const { frame, step, errors, pending } = setup(t);
  let bad = 0;
  let good = 0;
  frame.onFrame(() => { bad += 1; throw new Error('訂閱者壞了'); });
  frame.onFrame(() => { good += 1; });
  step(1000);
  step(1016);
  assert.equal(bad, 1);
  assert.equal(good, 2);
  assert.equal(errors.length, 1);
  assert.equal(frame.size, 1);
  assert.equal(pending.size, 1);
});

test('唯一的訂閱者丟錯：迴圈停下來', (t) => {
  const { frame, step, pending } = setup(t);
  frame.onFrame(() => { throw new Error('訂閱者壞了'); });
  step(1000);
  assert.equal(frame.size, 0);
  assert.equal(pending.size, 0);
});

test('全部解除後重新訂閱：第一幀 dt 又從 0 開始', (t) => {
  const { frame, step } = setup(t);
  const off = frame.onFrame(() => {});
  step(1000);
  step(1016);
  off();
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(9000);
  assert.deepEqual(seen, [0]);
});

test('在幀回呼裡訂閱：仍然只排一個下一幀，每幀各叫一次', (t) => {
  const { frame, pending, step } = setup(t);
  const dts = [];
  let added = 0;
  frame.onFrame((dt) => {
    dts.push(dt);
    if (dts.length === 1) frame.onFrame(() => { added += 1; });
  });
  step(1000);
  assert.equal(pending.size, 1);
  step(1016);
  assert.equal(pending.size, 1);
  assert.equal(dts.length, 2);
  assert.ok(Math.abs(dts[1] - 0.016) < 1e-9, `dt=${dts[1]}`);
  assert.equal(added, 1);
});

test('在幀回呼裡解除自己再訂閱新的：仍然只排一個下一幀', (t) => {
  const { frame, pending, step } = setup(t);
  const off = frame.onFrame(() => { off(); frame.onFrame(() => {}); });
  step(1000);
  assert.equal(pending.size, 1);
  assert.equal(frame.size, 1);
});

test('在幀回呼裡解除別人：被解除的這一幀不再被叫，之後也不會', (t) => {
  const { frame, pending, step, errors } = setup(t);
  let other = 0;
  let offOther;
  frame.onFrame(() => offOther());
  offOther = frame.onFrame(() => { other += 1; });
  step(1000);
  step(1016);
  assert.equal(other, 0);
  assert.equal(errors.length, 0);
  assert.equal(pending.size, 1);
});

// ── 時間戳的邊界：交給訂閱者的 dt 一律是 0 到 0.05 之間的有限數字 ──

const inRange = (dt) => Number.isFinite(dt) && dt >= 0 && dt <= 0.05;

test('時間戳倒退：那一幀 dt 是 0；之後從倒退後的那一幀起算', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt, time) => seen.push([dt, time]));
  step(1000);
  step(1016);
  step(900);
  step(916);
  step(10000);
  assert.deepEqual(seen.map(([, time]) => time), [1000, 1016, 900, 916, 10000], '第二個參數照原樣交出');
  assert.equal(seen[2][0], 0, '倒退的那一幀');
  assert.ok(Math.abs(seen[3][0] - 0.016) < 1e-9, `dt=${seen[3][0]}`);
  assert.equal(seen[4][0], 0.05);
  assert.ok(seen.every(([dt]) => inRange(dt)));
});

for (const [name, bad] of [['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity], ['不是數字', '16'], ['undefined', undefined]]) {
  test(`時間戳是 ${name}：那一幀 dt 是 0；下一幀從上一個正常的時間戳起算`, (t) => {
    const { frame, step } = setup(t);
    const seen = [];
    frame.onFrame((dt, time) => seen.push([dt, time]));
    step(1000);
    step(1016);
    step(bad);
    step(1032);
    step(5000);
    assert.equal(seen[2][0], 0, '壞時間戳的那一幀');
    assert.ok(Object.is(seen[2][1], bad), '第二個參數照原樣交出');
    assert.ok(Math.abs(seen[3][0] - 0.016) < 1e-9, `dt=${seen[3][0]}`);
    assert.equal(seen[4][0], 0.05);
    assert.ok(seen.every(([dt]) => inRange(dt)));
  });
}

test('連續兩個壞時間戳、Infinity 之後倒退：dt 仍然在 0 到 0.05 之間', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(NaN);
  step(NaN);
  step(Infinity);
  step(500);
  step(516);
  assert.ok(seen.every(inRange), `dts=${seen}`);
  assert.equal(seen[4], 0, '比上一個正常時間戳小');
  assert.ok(Math.abs(seen[5] - 0.016) < 1e-9, `dt=${seen[5]}`);
});

test('第一幀就是壞時間戳：dt 是 0，不記成上一幀；下一個正常時間戳當第一幀', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(NaN);
  step(7000);
  step(7016);
  assert.equal(seen[0], 0);
  assert.equal(seen[1], 0);
  assert.ok(Math.abs(seen[2] - 0.016) < 1e-9, `dt=${seen[2]}`);
});

test('第一幀的時間戳是 0、第二幀是 16：第二幀 dt 是 0.016', (t) => {
  const { frame, step } = setup(t);
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(0);
  step(16);
  assert.equal(seen[0], 0);
  assert.ok(Math.abs(seen[1] - 0.016) < 1e-9, `dt=${seen[1]}`);
});

test('時間戳 0 出現在切回分頁之後也一樣：下一幀照常算', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(5);
  setHidden(false);
  step(0);
  step(16);
  assert.equal(seen[1], 0, '切回來後的第一幀');
  assert.ok(Math.abs(seen[2] - 0.016) < 1e-9, `dt=${seen[2]}`);
});

test('時間戳壞掉和切回分頁的通知交錯：dt 都在 0 到 0.05 之間，通知之後的第一個正常幀是 0', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  setHidden(true);
  step(NaN);
  setHidden(false);
  step(Infinity);
  step(30000);
  step(30016);
  assert.ok(seen.every(inRange), `dts=${seen}`);
  assert.equal(seen[4], 0, '通知之後的第一個正常幀');
  assert.ok(Math.abs(seen[5] - 0.016) < 1e-9, `dt=${seen[5]}`);
});

test('全部解除後重新訂閱，第一幀是壞時間戳：dt 是 0；之後正常', (t) => {
  const { frame, step } = setup(t);
  const off = frame.onFrame(() => {});
  step(1000);
  off();
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(NaN);
  step(9000);
  step(9016);
  assert.ok(seen.every(inRange), `dts=${seen}`);
  assert.equal(seen[1], 0);
  assert.ok(Math.abs(seen[2] - 0.016) < 1e-9, `dt=${seen[2]}`);
});

test('註冊之後 document 被拿掉：切回來的通知不丟錯，仍然用註冊時的 document 判斷', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  delete globalThis.document;
  assert.doesNotThrow(() => { setHidden(true); setHidden(false); });
  step(30000);
  step(30016);
  assert.equal(seen[2], 0, '註冊時的 document 不是隱藏：照常重新起算');
  assert.ok(Math.abs(seen[3] - 0.016) < 1e-9, `dt=${seen[3]}`);
});

test('註冊之後 document 被換成別的物件：看註冊時的那一個，不看新的', (t) => {
  const { frame, step, setHidden } = setup(t, { page: true });
  const seen = [];
  frame.onFrame((dt) => seen.push(dt));
  step(1000);
  step(1016);
  globalThis.document = { hidden: true };
  setHidden(false); // 註冊時的 document 不是隱藏
  step(30000);
  assert.equal(seen[2], 0, '照註冊時的 document 重新起算');
  globalThis.document = { hidden: false };
  setHidden(true); // 註冊時的 document 是隱藏：不重新起算
  step(30016);
  assert.ok(Math.abs(seen[3] - 0.016) < 1e-9, `dt=${seen[3]}`);
});
