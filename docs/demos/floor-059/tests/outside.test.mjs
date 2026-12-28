import test from 'node:test';
import assert from 'node:assert/strict';
import { planCity, solidIn } from '../danac-city.js';
import { ELM, MOUTH, OUTPOST, PATHS, SOREN, VEIN } from '../danac-outside.js';
import { CANYON, placeAt } from '../canyon-rules.js';

const city = planCity(), solid = solidIn([...city.houses, ...city.fixed, ...city.props, ...city.walls], [{ x: ELM.x, z: ELM.z, r: 1.25 }, { ...OUTPOST, r: 4.1 }]);
test('outpost, Soren, vein and canyon lie outside the walls, on the side of the elm', () => { for (const q of [OUTPOST, SOREN, VEIN, MOUTH]) assert.ok(q.z > 36, 'south of the south wall'); for (let s = 0; s <= CANYON.length; s += 5) { const q = placeAt(s); assert.ok(q.x < -78 && q.z > 36, `${s}`); } });
test('nothing stands in the footpaths', () => { for (const line of PATHS) line.forEach((a, i) => { const b = line[i + 1]; if (b) for (let k = 0; k <= 1; k += 0.1) assert.ok(!solid(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0.5), `${a}`); }); });
test('the high road leaves the south gate and passes the elm; the others join it, the west gate and the canyon', () => {
  const far = (q, line) => Math.min(...line.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1]))), [road, west, lane] = PATHS;
  assert.ok(far([0, 36], road) < 1); assert.ok(far([ELM.x, ELM.z], road) < 8); assert.ok(far(west[0], road) < 1.5); assert.ok(far([MOUTH.x, MOUTH.z], west) < 5); assert.ok(far([-74, 4], lane) < 1); assert.ok(far(lane.at(-1), west) < 2);
});
