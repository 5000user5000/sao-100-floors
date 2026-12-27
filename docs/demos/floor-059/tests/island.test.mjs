import test from 'node:test';
import assert from 'node:assert/strict';
import { COLUMN, ISLE, RUIN, START, STONES, TOP, TREES, WALK, WAY, hold, offWay, share, topHeight } from '../island-rules.js';
import { createTravel } from '../../../shared/travel/travel.js';

const between = (line, use) => line.forEach((a, i) => { const b = line[i + 1]; if (b) for (let k = 0; k < 1; k += 0.05) use(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); });
test('the path leads from the upper stone to the ruin and can be walked', () => {
  assert.ok(Math.hypot(WAY[0][0] - STONES[1].arrive[0], WAY[0][1] - STONES[1].arrive[1]) < 5); assert.ok(Math.hypot(WAY.at(-1)[0] - RUIN.x, WAY.at(-1)[1] - RUIN.z) < 1);
  between(WAY, (x, z) => { for (const [dx, dz] of [[1, 0], [0, 1]]) assert.ok(Math.abs(topHeight(x + dx, z + dz) - topHeight(x, z)) < 0.5, `${x}, ${z}`); });
});
test('no tree stands in the path, the ruin or at the stone', () => { assert.ok(TREES.length > 180); for (const t of TREES) { assert.ok(offWay(t.x, t.z) > 3); assert.ok(Math.hypot(t.x - RUIN.x, t.z - RUIN.z) > RUIN.r + 2); assert.ok(Math.hypot(t.x - STONES[1].stone[0], t.z - STONES[1].stone[1]) > 5); } });
test('nobody walks over the rim or into the column', () => {
  for (let a = 0; a < 6.3; a += 0.1) { const p = { x: ISLE.x + Math.cos(a) * 200, z: ISLE.z + Math.sin(a) * 200 }; hold(p, true); assert.ok(share(p.x, p.z) < WALK + 0.001); assert.ok(topHeight(p.x, p.z) > ISLE.H * 0.99);
    for (const r of [1, 90]) { const q = { x: COLUMN.x + Math.cos(a) * r, z: COLUMN.z + Math.sin(a) * r }; hold(q, false); const d = Math.hypot(q.x - COLUMN.x, q.z - COLUMN.z); assert.ok(d > COLUMN.r - 0.01 && d < COLUMN.out + 0.01); } }
  for (const s of [STONES[1].stone, STONES[1].arrive, ...WAY]) assert.ok(share(...s) < WALK); for (const s of [STONES[0].stone, STONES[0].arrive, START]) { const d = Math.hypot(s[0] - COLUMN.x, s[1] - COLUMN.z); assert.ok(d > COLUMN.r + 1 && d < COLUMN.out); }
});
test('the top has no steps: it falls towards the rim', () => { for (let i = 1; i < TOP.length; i++) { assert.ok(TOP[i][0] < TOP[i - 1][0]); assert.ok(TOP[i][1] > TOP[i - 1][1]); } });
test('the stones carry one up and down again', () => {
  let p = [...STONES[0].arrive]; const t = createTravel({ stones: STONES, at: () => p, move: (s) => { p = [...s.arrive]; } });
  return [['top', 1], ['foot', 0]].reduce((then, [id, k]) => then.then(async () => { assert.equal(t.board(id), ''); assert.notEqual(t.board(id), ''); for (let i = 0; i < 60; i++) { t.step(1 / 30); await null; await null; } assert.equal(t.moving, false); assert.deepEqual(p, STONES[k].arrive); }), Promise.resolve());
});
