// 掉格的原因（core/why.mjs）：三種情況分得出來，畫完的時間量得準
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWhy } from '../core/why.mjs';

// 假的時鐘與顯示卡：一格要畫 draw 毫秒；hold 是瀏覽器被佔住到第幾毫秒，這段時間計時器不會響
function rig() {
  let t = 0,
    jobs = [],
    hold = 0;
  const gl = {
      SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, SIGNALED: 3, draw: 8, open: 0,
      fenceSync() {
        gl.open++;
        return { end: t + gl.draw };
      },
      deleteSync: () => gl.open--,
      flush() {},
      getSyncParameter: f => (t >= f.end ? 3 : 4),
    },
    why = createWhy(gl, { now: () => t, later: (f, ms) => jobs.push([t + ms, f]) });
  // 走到第 to 毫秒，中間該響的計時器照順序響
  const go = to => {
    for (;;) {
      jobs.sort((a, b) => a[0] - b[0]);
      const due = Math.max(jobs[0]?.[0] ?? Infinity, hold);
      if (due > to) break;
      t = Math.max(t, due);
      jobs.shift()[1]();
    }
    t = to;
  };
  return {
    gl,
    why,
    go,
    block: ms => (hold = t + ms),
    get t() {
      return t;
    },
  };
}

test('顯示卡來不及、瀏覽器在忙、都不是，三種分得出來', () => {
  const r = rig();
  // 一格畫了 22 毫秒
  r.gl.draw = 22;
  r.why.sent('甲');
  r.go(r.t + 33);
  assert.equal(r.why.slow(1), 0);
  // 輪到它畫的時候已經晚了 30 毫秒
  r.go(r.t + 60);
  for (let i = 0; i < 3; i++) {
    r.gl.draw = 8;
    r.why.sent('甲', i === 2 ? 30 : 0);
    r.go(r.t + 17);
  }
  assert.equal(r.why.slow(2), 1);
  r.go(r.t + 60);
  // 8 毫秒就畫完，但瀏覽器被佔住 20 毫秒；以及佔住到下一格都還沒響
  r.gl.draw = 8;
  for (const ms of [20, 40]) {
    r.why.sent('甲');
    r.block(ms);
    r.go(r.t + 33);
    assert.equal(r.why.slow(3), 1, `${ms}`);
    r.go(r.t + 60);
  }
  // 佔住的是前一格，掉格晚一格才看得到
  r.why.sent('甲');
  r.block(40);
  r.go(r.t + 45);
  r.why.sent('甲');
  r.go(r.t + 2);
  assert.equal(r.why.slow(4), 1);
  // 兩邊都準時：往前三格都沒事
  for (let i = 0; i < 3; i++) {
    r.go(r.t + 60);
    r.why.sent('甲');
  }
  r.go(r.t + 33);
  assert.equal(r.why.slow(12), 2);
  assert.match(r.why.text(), /顯示卡來不及 1、瀏覽器在忙 4、都不是 1/);
  assert.match(r.why.text(), /每 5 秒掉幾格：5 0 1/);
});
test('一格多久畫完：每一段分開算，誤差兩毫秒以內；記號用完就還', () => {
  const r = rig();
  for (const [stage, ms] of [
    ['輕', 7],
    ['重', 15],
  ]) {
    r.gl.draw = ms;
    for (let i = 0; i < 90; i++) {
      r.why.sent(stage);
      r.go(r.t + 17);
    }
  }
  r.go(r.t + 80);
  const [, light, heavy] = r.why.text().match(/輕 (\d+)／\d+、重 (\d+)／\d+/);
  assert.ok(Math.abs(light - 7) <= 2 && Math.abs(heavy - 15) <= 2, `${light} ${heavy}`);
  assert.equal(r.gl.open, 0);
  r.why.reset();
  assert.match(r.why.text(), /顯示卡來不及 0、瀏覽器在忙 0、都不是 0/);
});
