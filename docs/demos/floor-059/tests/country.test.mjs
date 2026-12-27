import test from 'node:test';
import assert from 'node:assert/strict';
import { planCity, solidIn, toLocal } from '../danac-city.js';
import { DRYSTONE, ELM, ELMS, FENCES, MOUTH, OUTPOST, PATHS, ROAD_HALF, SOREN, VILLAGE, onPath, outsideBoxes, outsideCircles } from '../danac-outside.js';
import { drift, groundHeight } from '../danac-land.js';
import { BED } from '../danac-nap.js';

const city = planCity(), solid = solidIn([...city.houses, ...city.fixed, ...city.props, ...city.walls, ...outsideBoxes()], [...outsideCircles(), { ...OUTPOST, r: 4.1 }]);
const along = (line, each) => line.slice(1).forEach((b, i) => { const a = line[i]; for (let k = 0; k < 1; k += 0.1) each(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); });

test('every road has a width and is free over its whole breadth', () => {
  assert.equal(PATHS.length, ROAD_HALF.length);
  PATHS.forEach((line, n) => along(line, (x, z) => assert.ok(!solid(x, z, Math.min(1, ROAD_HALF[n])), `road ${n} at ${x.toFixed(1)}, ${z.toFixed(1)}`)));
});
test('level inside the walls, downs outside, and nowhere on a road steeper than one in three', () => {
  for (let x = -70; x <= 130; x += 5) for (let z = -90; z <= 30; z += 5) assert.ok(Math.abs(groundHeight(x, z)) < 1e-9, `${x}, ${z}`);
  const h = []; for (let x = -20; x <= 130; x += 5) for (let z = 60; z <= 130; z += 5) h.push(groundHeight(x, z));
  assert.ok(Math.max(...h) - Math.min(...h) > 6, 'hills'); assert.ok(Math.min(...h) > -3);
  for (const line of PATHS) line.slice(1).forEach((b, i) => { const a = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 0.1) assert.ok(Math.abs(groundHeight(...b) - groundHeight(...a)) / d < 0.34, `${a}`); });
});
test('no step in the ground', () => { for (let x = -180; x <= 180; x += 3) for (let z = -85; z <= 180; z += 3) assert.ok(Math.abs(groundHeight(x + 0.5, z) - groundHeight(x, z)) < 0.4 && Math.abs(groundHeight(x, z + 0.5) - groundHeight(x, z)) < 0.4, `${x}, ${z}`); });
test('houses, church, mills and elm stand on level ground', () => {
  for (const b of outsideBoxes().filter((q) => q.d > 5)) for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = b.x + s * b.w / 2, z = b.z + t * b.d / 2; assert.ok(Math.abs(groundHeight(x, z) - groundHeight(b.x, b.z)) < 0.5, `${b.x}, ${b.z}`); }
  for (const [x, z] of VILLAGE.mills) assert.ok(Math.abs(groundHeight(x + 5, z) - groundHeight(x, z)) < 0.3);
});
test('nothing stands in anything else, nor where people stand or lie', () => {
  const houses = outsideBoxes().filter((q) => q.d > 5), circles = outsideCircles();
  houses.forEach((a, i) => houses.forEach((b, k) => { if (k > i) for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const c = Math.cos(a.rot), s = Math.sin(a.rot), lx = u * a.w / 2, lz = v * a.d / 2, [px, pz] = toLocal(b, a.x + lx * c + lz * s, a.z - lx * s + lz * c); assert.ok(Math.abs(px) > b.w / 2 || Math.abs(pz) > b.d / 2, `${i} in ${k}`); } }));
  for (const c of circles) assert.ok(!solidIn(outsideBoxes(), [])(c.x, c.z, c.r * 0.9), `circle ${c.x}, ${c.z}`);
  for (const [x, z] of [[BED.x, BED.z], [11, 84.9], [SOREN.x, SOREN.z], [6, 80], [-64, 70], [MOUTH.x, MOUTH.z]]) assert.ok(!solid(x, z, 0.4), `${x}, ${z}`);
});
test('the Quiet Elm is the largest of many, with a wall behind it and fences on the road', () => {
  assert.deepEqual(ELMS[0], [ELM.x, ELM.z, 1]); assert.ok(ELMS.length >= 12); for (const [x, z] of ELMS) assert.ok(!onPath(x, z, 0.8), `${x}, ${z}`);
  const d = Math.min(...DRYSTONE[0].map(([x, z]) => Math.hypot(x - ELM.x, z - ELM.z))); assert.ok(d > 7 && d < 18);
  for (const line of FENCES) { assert.ok(line.length > 6); for (const [x, z] of line) assert.ok(!onPath(x, z, 0.3), `${x}, ${z}`); }
  for (let x = -90; x < 130; x += 7) for (let z = 34; z < 130; z += 7) assert.ok(drift(x, z) >= 0 && drift(x, z) <= 1);
});
test('only the three gabled houses stand close together; everything else is scattered in ones and twos', () => {
  const all = [...VILLAGE.houses, [VILLAGE.church.x, VILLAGE.church.z], [VILLAGE.factory.x, VILLAGE.factory.z]], near = (a, d) => all.filter((b) => b !== a && Math.hypot(a[0] - b[0], a[1] - b[1]) < d).length;
  for (const a of all) assert.ok(near(a, 22) <= (a[3] === 'row' ? 2 : 1), `${a[0]}, ${a[1]}`);
});
