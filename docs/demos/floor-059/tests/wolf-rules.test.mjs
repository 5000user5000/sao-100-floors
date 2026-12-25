import test from 'node:test';
import assert from 'node:assert/strict';
import { WAY, createWay, wayCell } from '../wolf-rules.js';

const dt = 1 / 30, R = (r) => WAY.z0 + (r + 0.5) * WAY.cell, C = (c) => WAY.x0 + (c + 0.5) * WAY.cell;
/** Walks a plan: [x, z, speed], ['wait', s], ['whistle', i]. */
function play(pack, plan) {
  const p = { x: plan[0][0], z: plan[0][1], speed: 0 }; let hunts = 0;
  const tick = (speed) => { p.speed = speed; const e = pack.update(dt, p); if (e === 'hunt') hunts++; return e === 'caught'; };
  for (const q of plan.slice(1)) {
    if (q[0] === 'wait') { for (let s = 0; s < q[1]; s += dt) if (tick(0)) return { ok: false, hunts }; continue; }
    if (q[0] === 'whistle') { pack.whistle(...WAY.whistles[q[1]].at); continue; }
    const v = q[2] ?? 8.8; while (Math.hypot(q[0] - p.x, q[1] - p.z) > 0.3) { const d = Math.hypot(q[0] - p.x, q[1] - p.z), s = Math.min(d, v * dt); p.x += (q[0] - p.x) / d * s; p.z += (q[1] - p.z) / d * s; if (tick(v)) return { ok: false, hunts }; }
  }
  return { ok: true, hunts };
}
const side = (c, v) => [[0, R(15.5), v], [0, R(8.5), v], [C(c), R(8.5), v], [C(c), R(1.5), v], [0, R(1.5), v], [0, R(0), v]];

test('patrol way: neither running nor walking gets one past the guard, whenever one starts', () => {
  for (const c of [0.5, 12.5]) for (const v of [8.8, 4.8]) for (let wait = 0; wait < 90; wait += 6) assert.equal(play(createWay(), [WAY.start, ['wait', wait], ...side(c, v)]).ok, false, `${c} ${v} ${wait}`);
});
test('patrol way: whistle, hide in the niche, then run', () => {
  const r = play(createWay(), [WAY.start, [0, R(15.5), 4.8], [C(0.5), R(15.5), 4.8], [-20.5, 75.9, 4.8], ['whistle', 1], [C(0.5), R(15.5)], [C(6), R(15.5)], [C(6), R(12)], [C(5), R(12)], ['wait', 8], [0, R(12)], [0, R(8.5)], [C(12.5), R(8.5)], [C(12.5), R(1.5)], [0, R(1.5)], [0, R(0)]]);
  assert.equal(r.ok, true);
});
test('a niche hides one from every wolf, and wolves never enter one or a wall', () => {
  const pack = createWay(), p = { x: C(5), z: R(12), speed: 8.8 }; pack.whistle(0, R(12));
  for (let k = 0; k < 60 / dt; k++) { assert.notEqual(pack.update(dt, p), 'hunt'); for (const w of pack.wolves) assert.equal(wayCell(w.x, w.z), '.', `${w.x} ${w.z}`); }
});
test('a gust hides footsteps; the wind carries scent only downwind', () => {
  const near = (dx) => { const pack = createWay(), w = pack.wolves[1]; for (const o of pack.wolves) if (o !== w) { o.x = 0; o.z = R(15.5); } w.x = 0; w.z = R(8.5); w.yaw = Math.PI / 2 * Math.sign(-dx); pack.update(dt, { x: dx, z: R(8.5), speed: 0 }); return w.why; };
  assert.equal(near(-12), 'scent'); assert.equal(near(12), ''); // wind there blows east; the wolf looks away both times
});
test('every wolf keeps walking its whole round', () => {
  for (const id of [0, 1, 2]) {
    const pack = createWay(), rounds = pack.wolves[id].post.length, seen = new Set(); if (rounds < 2) continue;
    for (let k = 0; k < 150 / dt; k++) { pack.update(dt, { x: 0, z: 900, speed: 0 }); seen.add(pack.wolves[id].leg); } assert.equal(seen.size, rounds, `wolf ${id}`);
  }
});
