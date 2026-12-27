// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { followStep } from './crowd-follow.js';

const body = (x, z) => ({ _wx: x, _wz: z, _vx: 0, _vz: 0, _side: 0, _sideT: 0 });
const open = () => true;

for (const fps of [30, 45, 60, 120]) {
  test(`${fps} FPS：跟著每秒 1.2 公尺的目標走，不折返、不超速、不超過目標`, () => {
    const m = body(0, 0), dt = 1 / fps;
    let back = 0;
    for (let i = 1; i <= fps * 8; i++) {
      const goal = i * dt * 1.2, before = m._wx;
      followStep(m, goal, 0, dt, open);
      if (m._wx < before - 1e-9) back++;
      assert.ok((m._wx - before) / dt < 1.95);
      assert.ok(m._wx <= goal + 1e-6);
    }
    assert.equal(back, 0);
    assert.ok(8 * 1.2 - m._wx < 0.45, '沒有落後太多');
  });

  test(`${fps} FPS：前面有人站著時從一側繞過去`, () => {
    const m = body(0, 0), dt = 1 / fps, R = 0.75;
    const clear = (x, z, fx, fz) => { const d = Math.hypot(x - 3, z), was = Math.hypot(fx - 3, fz); return d >= R || d > was; };
    let flips = 0, last = 0;
    for (let i = 1; i <= fps * 9; i++) {
      const z = m._wz;
      followStep(m, Math.min(6, i * dt * 1.2, m._wx + 1.1), 0, dt, clear);
      const side = Math.sign(Math.round((m._wz - z) / dt * 10));
      if (side && last && side !== last) flips++;
      if (side) last = side;
      assert.ok(Math.hypot(m._wx - 3, m._wz) > R - 0.02, '沒有穿過去');
    }
    assert.ok(m._wx > 5.5, `停在 ${m._wx.toFixed(2)}`);
    assert.ok(flips <= 4, `左右換了 ${flips} 次`);
  });
}

test('四面都被擋住時站定，不原地抖動', () => {
  const m = body(0, 0);
  for (let i = 0; i < 200; i++) followStep(m, 2, 0, 1 / 45, () => false);
  assert.deepEqual([m._wx, m._wz], [0, 0]);
});
