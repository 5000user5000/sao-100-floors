import test from 'node:test';
import assert from 'node:assert/strict';
import { MILLS, MILL_THREE, planCity, solidIn, toLocal } from '../danac-city.js';
import { ROAD } from '../road-rules.js';
import { MILL_FACING, OUTPOST, onPath, outsideBoxes, outsideCircles } from '../danac-outside.js';

const city = planCity(), inWalls = ([x, z]) => x > -74 && x < 134 && z < 32 && z > -94;
test('twelve windmills: the third alone in the town, the others outside its walls', () => {
  assert.equal(MILLS.length, 12); assert.deepEqual(MILLS[1], [...MILL_THREE, true]);
  MILLS.forEach((m, i) => assert.equal(inWalls(m), i === 1, `${i}`)); assert.equal(MILLS.filter((m) => m[2]).length, 1);
  MILLS.forEach((m, i) => MILLS.forEach((n, k) => { if (k > i) assert.ok(Math.hypot(m[0] - n[0], m[1] - n[1]) > 20, `${i} and ${k}`); }));
  for (const m of MILLS) assert.ok(!onPath(m[0], m[1], 5));
});
test('the four mills to be mended can be walked up to', () => { // 0, 5, 8, 10: JOBS in danac-repair.js
  const solid = solidIn([...city.houses, ...city.fixed, ...city.props, ...city.walls, ...outsideBoxes()], [...outsideCircles(), { ...OUTPOST, r: 4.1 }]);
  for (const i of [0, 5, 8, 10]) { const [x, z] = MILLS[i], fx = x + 6 * Math.sin(MILL_FACING), fz = z + 6 * Math.cos(MILL_FACING); assert.ok(fx > -90 && /* further west only the way into the canyon is open */ fx < 129.5 && fz < 129.5 && fz > -94, `${i}`); assert.ok(!solid(fx, fz, 0.5), `${i} at ${fx}, ${fz}`); }
});
test('no house under the great sails, over the lever, Andy or the people of the streets', () => {
  const houses = [...city.houses, ...city.fixed], hit = (x, z, pad) => houses.findIndex((b) => { const [a, c] = toLocal(b, x, z); return Math.abs(a) < b.w / 2 + pad && Math.abs(c) < b.d / 2 + pad; });
  for (let x = -15; x <= 15; x++) assert.equal(hit(MILL_THREE[0] + x, MILL_THREE[1] + 6.2, 0.5), -1);
  for (const [x, z] of [[-24.2, -33.2], [-19.5, -25.5], [47, -32.4], [57, -21.7], [47, 6.6], [59.4, -8.4], [5.6, 27.4], [-9.2, 14.6], [78.5, -21.8], [-31, -53]]) assert.equal(hit(x, z, 0.4), -1, `${x}, ${z}`);
  assert.ok(houses.length > 91, `${houses.length}`); console.log('houses', houses.length);
});
test('no windmill near the high road to the spire, which is drawn on another page', () => {
  const line = ROAD.path ?? ROAD.line; assert.ok(line.length > 1);
  for (const [x, z] of MILLS) for (let i = 1; i < line.length; i++) for (let k = 0; k <= 1; k += 0.1) { const [a, b] = [line[i - 1], line[i]]; assert.ok(Math.hypot(a[0] + (b[0] - a[0]) * k - x, a[1] + (b[1] - a[1]) * k - z) > 40, `${x}, ${z}`); }
});
