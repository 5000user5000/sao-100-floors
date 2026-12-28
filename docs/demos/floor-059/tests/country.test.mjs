import test from 'node:test';
import assert from 'node:assert/strict';
import { planCity, solidIn, toLocal } from '../danac-city.js';
import { DRYSTONE, ELM, ELMS, FENCES, MOUTH, OPEN, OUTPOST, PATHS, ROAD_HALF, ROCK, SOREN, VILLAGE, inField, keepIn, onPath, outsideBoxes, outsideCircles } from '../danac-outside.js';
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
  const h = []; for (let x = -20; x <= 165; x += 5) for (let z = 60; z <= 330; z += 5) h.push(groundHeight(x, z));
  assert.ok(Math.max(...h) - Math.min(...h) > 6, 'hills'); assert.ok(Math.min(...h) > -3);
  for (const line of PATHS) line.slice(1).forEach((b, i) => { const a = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 0.1) assert.ok(Math.abs(groundHeight(...b) - groundHeight(...a)) / d < 0.34, `${a}`); });
});
test('no step in the ground', () => { for (let x = -180; x <= 180; x += 3) for (let z = -85; z <= 370; z += 3) assert.ok(Math.abs(groundHeight(x + 0.5, z) - groundHeight(x, z)) < 0.4 && Math.abs(groundHeight(x, z + 0.5) - groundHeight(x, z)) < 0.4, `${x}, ${z}`); });
test('houses, church, mills and elm stand on level ground', () => {
  for (const b of outsideBoxes().filter((q) => q.d > 5)) for (const s of [-1, 1]) for (const t of [-1, 1]) { const x = b.x + s * b.w / 2, z = b.z + t * b.d / 2; assert.ok(Math.abs(groundHeight(x, z) - groundHeight(b.x, b.z)) < 0.5, `${b.x}, ${b.z}`); }
  for (const [x, z] of VILLAGE.mills) assert.ok(Math.abs(groundHeight(x + 5, z) - groundHeight(x, z)) < 0.3);
});
test('nothing stands in anything else, nor where people stand or lie', () => {
  const houses = outsideBoxes().filter((q) => q.d > 5), circles = outsideCircles();
  houses.forEach((a, i) => houses.forEach((b, k) => { if (k > i) for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const c = Math.cos(a.rot), s = Math.sin(a.rot), lx = u * a.w / 2, lz = v * a.d / 2, [px, pz] = toLocal(b, a.x + lx * c + lz * s, a.z - lx * s + lz * c); assert.ok(Math.abs(px) > b.w / 2 || Math.abs(pz) > b.d / 2, `${i} in ${k}`); } }));
  for (const c of circles) assert.ok(!solidIn(outsideBoxes(), [])(c.x, c.z, c.r * 0.9), `circle ${c.x}, ${c.z}`);
  for (const [x, z] of [[BED.x, BED.z], [11, 244.9], [SOREN.x, SOREN.z], [6, 240], [-64, 230], [162, 66.8], [MOUTH.x, MOUTH.z]]) assert.ok(!solid(x, z, 0.4), `${x}, ${z}`);
});
test('the Quiet Elm is the largest of many, with a wall behind it and fences on the road', () => {
  assert.deepEqual(ELMS[0], [ELM.x, ELM.z, 1]); assert.ok(ELMS.length >= 12); for (const [x, z] of ELMS) assert.ok(!onPath(x, z, 0.8), `${x}, ${z}`);
  const d = Math.min(...DRYSTONE[0].map(([x, z]) => Math.hypot(x - ELM.x, z - ELM.z))); assert.ok(d > 7 && d < 18);
  for (const line of FENCES) { assert.ok(line.length > 6); for (const [x, z] of line) assert.ok(!onPath(x, z, 0.3), `${x}, ${z}`); }
  for (let x = -150; x < 170; x += 7) for (let z = 34; z < 335; z += 7) assert.ok(drift(x, z) >= 0 && drift(x, z) <= 1);
});
test('only the three gabled houses stand close together; everything else is scattered in ones and twos', () => {
  const all = [...VILLAGE.houses, [VILLAGE.church.x, VILLAGE.church.z], [VILLAGE.factory.x, VILLAGE.factory.z]], near = (a, d) => all.filter((b) => b !== a && Math.hypot(a[0] - b[0], a[1] - b[1]) < d).length;
  for (const a of all) assert.ok(near(a, 22) <= (a[3] === 'row' ? 2 : 1), `${a[0]}, ${a[1]}`);
});
// Asked for by the floor's owner: buildings spread evenly over at least 26 % of the ground that is no safe zone, and the elm well away from the town
const SITES = [...VILLAGE.houses.map(([x, z]) => [x, z]), [VILLAGE.church.x, VILLAGE.church.z], [VILLAGE.factory.x, VILLAGE.factory.z], ...VILLAGE.mills];
test('buildings in at least 26 % of the open ground, in squares of 40 m, and in every part of the plain', () => {
  const cells = new Map(), key = (x, z) => `${Math.floor((x + 150) / 40)},${Math.floor((z + 90) / 40)}`;
  for (const r of OPEN) for (let x = r.x0 + 1; x < r.x1; x += 2) for (let z = r.z0 + 1; z < r.z1; z += 2) { const p = { x, z }; keepIn(p, x, z, () => 0); if (p.x === x && p.z === z) cells.set(key(x, z), (cells.get(key(x, z)) ?? 0) + 4); }
  const all = [...cells.values()].reduce((a, b) => a + b, 0), used = new Set(SITES.map(([x, z]) => key(x, z))), built = [...used].reduce((a, k) => a + (cells.get(k) ?? 0), 0);
  console.log(`open ground ${all} m2, squares with a building ${(100 * built / all).toFixed(1)} %`); assert.ok(built / all >= 0.26);
  for (const x0 of [-150, -43, 63]) for (const z0 of [38, 124]) assert.ok(SITES.filter(([x, z]) => x >= x0 && x < x0 + 107 && z >= z0 && z < z0 + 86).length >= 2, `${x0}, ${z0}`);
});
test('no building crowds the walls, and one passes many on the way to the elm', () => {
  for (const [x, z] of SITES) assert.ok(Math.max(-78 - x, z - 36) >= 30, `${x}, ${z}`);
  assert.ok(ELM.z - 36 >= 200); const line = PATHS[0].filter(([, z]) => z < ELM.z), seen = SITES.filter(([x, z]) => line.some(([a, b]) => Math.hypot(a - x, b - z) < 60)); assert.ok(seen.length >= 8, `${seen.length}`);
  assert.ok(Math.max(...SITES.filter(([x]) => Math.abs(x) < 60).map(([, z]) => z)) < ELM.z - 25, 'open meadow round the elm'); assert.ok(ELMS.filter(([, z]) => z > ELM.z + 45).length >= 14, 'the forest behind it');
});
test('one stays on the plain, out of the rock and off the ground behind the walls', () => {
  const go = (x, z, x0 = x, z0 = z) => { const p = { x, z }; keepIn(p, x0, z0, () => 5); return [p.x, p.z]; };
  assert.deepEqual(go(500, 500), [170, 335]); assert.deepEqual(go(150, 41, 150, 43), [150, 42]); assert.deepEqual(go(131, 0, 130, 0), [130, 0]);
  assert.deepEqual(go(-120, ROCK + 2, -120, ROCK - 1), [-120, ROCK]); assert.deepEqual(go(-92, 210, -90, 210), [-91, 210]); assert.deepEqual(go(-93, MOUTH.z), [-93, MOUTH.z]); assert.deepEqual(go(-120, 0), [-120, 0]);
});
test('every farm has a field and a barn; no road, house, mill, elm, wall or barn stands in the wheat', () => {
  const farms = VILLAGE.houses.filter(([, , , kind]) => kind === 'cottage'); assert.ok(VILLAGE.fields.length >= 6 && VILLAGE.barns.length >= 6);
  for (const [x, z] of farms) { assert.ok(VILLAGE.fields.some(([a, b]) => Math.hypot(a - x, b - z) < 42), `field of ${x}, ${z}`); assert.ok(VILLAGE.barns.some(([a, b]) => Math.hypot(a - x, b - z) < 34), `barn of ${x}, ${z}`); }
  for (const [fx, fz, rot, w, d] of VILLAGE.fields) for (let a = -w / 2; a <= w / 2; a += 1) for (let b = -d / 2; b <= d / 2; b += 1) { const x = fx + a * Math.cos(rot) + b * Math.sin(rot), z = fz - a * Math.sin(rot) + b * Math.cos(rot), at = `${x.toFixed(0)}, ${z.toFixed(0)}`; assert.ok(inField(x, z, 0.01), at); assert.ok(!onPath(x, z, 0.8), `road ${at}`); assert.ok(!solid(x, z, 0.5), `solid ${at}`); assert.ok(x < OPEN[0].x1 && x > OPEN[0].x0 && z > 40 && z < 293 && !(x < -86 && z > ROCK - 8), at); }
  for (const [x, z] of VILLAGE.barns) { assert.ok(z - 36 >= 30 || x < -108, `${x}, ${z}`); assert.ok(!VILLAGE.houses.some(([a, b]) => Math.hypot(a - x, b - z) < 14)); }
});
