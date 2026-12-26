import test from 'node:test';
import assert from 'node:assert/strict';
import { ROAD, ROCKS, createRoad, gustAt, onRoad, roadSafe } from '../road-rules.js';

const dt = 1 / 30;
/** Walks a plan: [x, z, speed], ['wait', s]. */
function play(pack, plan) {
  const p = { x: plan[0][0], z: plan[0][1], speed: 0 }; let hunts = 0;
  const tick = (speed) => { p.speed = speed; const e = pack.update(dt, p); if (e === 'hunt') hunts++; return e === 'caught'; };
  for (const q of plan.slice(1)) {
    if (q[0] === 'wait') { for (let s = 0; s < q[1]; s += dt) if (tick(0)) return { ok: false, hunts }; continue; }
    const v = q[2] ?? 8.8; while (Math.hypot(q[0] - p.x, q[1] - p.z) > 0.3) { const d = Math.hypot(q[0] - p.x, q[1] - p.z), s = Math.min(d, v * dt); p.x += (q[0] - p.x) / d * s; p.z += (q[1] - p.z) / d * s; if (tick(v)) return { ok: false, hunts }; }
  }
  return { ok: true, hunts };
}
test('road: no rock on the way, huts beside it, a gust comes round', () => {
  assert.ok(ROAD.length > 240 && ROAD.length < 300); for (const r of ROCKS) assert.ok(onRoad(r.x, r.z).d > 4);
  for (const h of ROAD.huts) assert.ok(roadSafe(h.x, h.z) && onRoad(h.x, h.z).d < ROAD.half - 5);
  assert.deepEqual([1, 8, 10].map((t) => gustAt(t).phase), ['calm', 'warn', 'blow']);
});
test('road: running straight through mostly fails; from hut to hut there is a way', () => {
  let ok = 0; for (let wait = 0; wait < 40; wait += 4) if (play(createRoad(), [ROAD.path[0], ['wait', wait], ...ROAD.path.slice(1), ROAD.door]).ok) ok++; assert.ok(ok <= 4, `${ok} of 10`);
  const legs = [[[170, -80], [204, -104], [206, -118], [203, -119], [203, -124]], [[203, -119], [209, -122], [214, -142], [196, -176], [196, -186], [190, -185], [190, -190]], [[190, -185], [197, -186], [208, -212], [240, -221], [250, -205], [250, -210]], [[250, -205], [256, -207], [258, -222], [288, -235], ROAD.door]];
  let plan = [ROAD.path[0]]; for (const leg of legs) { let next = null; for (let wait = 0; wait < 60 && !next; wait += 4) for (const v of [8.8, 4.8]) { const q = [...plan, ['wait', wait], ...leg.map((a) => [...a, v])]; if (play(createRoad(), q).ok) { next = q; break; } } assert.ok(next, 'a way for this leg'); plan = next; }
});
test('every wolf keeps walking its whole round', () => {
  for (const id of [0, 1, 2]) {
    const pack = createRoad(), rounds = pack.wolves[id].post.length, seen = new Set(); if (rounds < 2) continue;
    for (let k = 0; k < 150 / dt; k++) { pack.update(dt, { x: 0, z: 900, speed: 0 }); seen.add(pack.wolves[id].leg); } assert.equal(seen.size, rounds, `wolf ${id}`);
  }
});
