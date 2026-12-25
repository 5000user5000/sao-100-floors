import test from 'node:test';
import assert from 'node:assert/strict';
import { STREETS, planCity, solidIn } from '../danac-city.js';
import { planWays } from '../danac-ways.js';

const city = planCity(), solid = solidIn([...city.houses, ...city.fixed, ...city.props, ...city.walls], [{ x: 0, z: 0, r: 5 }]);
const plan = () => planWays({ area: { x0: -72, x1: 130, z0: -88, z1: 46 }, solid, open: (x, z) => Math.hypot(x, z) < 27 || city.onPaving(x, z), doors: city.houses.map((h) => [h.x + Math.sin(h.rot) * (h.d / 2 + 1.4), h.z + Math.cos(h.rot) * (h.d / 2 + 1.4)]), hubs: [[17, 6], [-15, 10], [-10, -15], [12, -17], [0, 40], [-66, 6]], count: 42 });
const ways = plan();

test('the town gets all its ways, and the same ones each time', () => { assert.equal(ways.length, 42); assert.deepEqual(plan(), ways); });
test('no way runs into a house or a cart', () => { for (const way of ways) way.forEach((p, i) => { const q = way[(i + 1) % way.length]; for (let k = 0; k <= 1; k += 0.25) assert.ok(!solid(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 0.4), `${p}`); }); });
test('people use the width of a street instead of its middle line', () => {
  for (const id of ['鐵軸磨坊街', '北大道', '西門道', '南門道']) {
    const s = STREETS.find((q) => q.id === id), L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), ux = (s.b[0] - s.a[0]) / L, uz = (s.b[1] - s.a[1]) / L, across = [];
    for (const [x, z] of ways.flat()) { const along = (x - s.a[0]) * ux + (z - s.a[1]) * uz, q = (x - s.a[0]) * uz - (z - s.a[1]) * ux; if (along > (id === '南門道' ? 20 : 28) && along < L - 3 && Math.abs(q) < s.w / 2) across.push(q); }
    const middle = across.filter((q) => Math.abs(q) < 0.6).length / across.length; assert.ok(across.length > 20, `${id}: used`); assert.ok(middle < 0.35, `${id}: ${middle.toFixed(2)} in the middle`);
  }
});
test('most streets are walked', () => { const used = STREETS.filter((s) => ways.flat().some(([x, z]) => { const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), t = ((x - s.a[0]) * (s.b[0] - s.a[0]) + (z - s.a[1]) * (s.b[1] - s.a[1])) / L / L; return t > 0.3 && t < 0.7 && Math.abs((x - s.a[0]) * (s.b[1] - s.a[1]) - (z - s.a[1]) * (s.b[0] - s.a[0])) / L < s.w / 2; })); assert.ok(used.length >= 14, `${used.length} of ${STREETS.length}`); });
