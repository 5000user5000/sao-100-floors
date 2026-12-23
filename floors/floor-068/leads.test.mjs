// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';

const walk = createWalk(city);
const walker = (x, z) => ({ pos: { x, y: 19.7, z }, radius: .32, tall: 1.72, air: false, vy: 0 });

test('the north edge catches a rider knocked back at the pier ladder exit', () => {
  const body = walker(22.19, -163);
  walk.slide(body, .2, -1);
  assert.ok(!body.air && body.pos.z > -163.6);
});

for (const speed of [3.7, 5.9]) for (const fps of [20, 60]) {
  test(`pier to clerestory and back at ${speed} m/s and ${fps} Hz`, () => {
    // plan.ramp extends the walking surface 2 cm at both ends, so check the flat
    // landing beyond the slope, not the overlapping point at x=22.2.
    const body = walker(22.4, -162);
    for (const end of [15, 22.4]) {
      for (let i = 0; i < 4 * fps; i++) {
        const dx = end - body.pos.x;
        if (Math.abs(dx) < .01) break;
        walk.slide(body, Math.sign(dx) * Math.min(Math.abs(dx), speed / fps), 0);
        assert.ok(!body.air);
      }
      assert.ok(Math.abs(body.pos.x - end) < .01, 'stopped at x=' + body.pos.x);
      assert.ok(Math.abs(body.pos.y - (end === 15 ? 27.2 : 19.7)) < .01);
    }
  });
}
