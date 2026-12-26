import test from 'node:test';
import assert from 'node:assert/strict';
import { REST, createGait, gaitAt } from '../wolf-gait.js';

const SPEEDS = [0.6, 1, 2.2, 3.84, 5, 6.4, 9.7];
test('a foot on the ground does not slide, at any speed of the rules', () => {
  for (const v of SPEEDS.slice(1)) { const g = createGait(), dt = 1 / 240; let far = 0, was = null; for (let i = 0; i < 1500; i++) { const { feet } = g.step(dt, { speed: v }); if (was) feet.forEach((f, k) => { if (f.down && was[k].down && Math.abs(f.z - was[k].z) < 0.3) far = Math.max(far, Math.abs(f.z - was[k].z + v * dt) / (v * dt)); }); was = feet; } assert.ok(far < 0.02, `${v} m/s slides ${far}`); }
});
test('the legs are long enough for their steps, and no paw goes below the ground', () => {
  for (const v of [0, ...SPEEDS]) for (const pose of [{}, { snarl: 1 }, { low: 1 }]) { const g = createGait(1); let miss = 0, low = 1; for (let i = 0; i < 600; i++) for (const f of g.step(1 / 60, { speed: v, ...pose }).feet) { miss = Math.max(miss, f.miss); low = Math.min(low, f.y); } assert.ok(miss < 0.035, `${v} ${JSON.stringify(pose)} misses by ${miss}`); assert.ok(low >= REST.paw.y - 1e-9); }
});
test('at least two feet stand while it walks; a gallop has a moment without any', () => {
  const least = (v) => { const g = createGait(); let n = 4; for (let i = 0; i < 900; i++) n = Math.min(n, g.step(1 / 120, { speed: v }).feet.filter((f) => f.down).length); return n; };
  assert.ok(least(1) >= 2); assert.equal(least(9.7), 0); assert.ok(gaitAt(9.7).run === 1 && gaitAt(2.2).run === 0);
});
test('poses change without a jump', () => { const g = createGait(); let was = null, most = 0; for (let i = 0; i < 900; i++) { const v = i < 200 ? 0 : i < 400 ? (i - 200) * 0.0485 : i < 600 ? 9.7 : Math.max(0, 9.7 - (i - 600) * 0.06), { at } = g.step(1 / 60, { speed: v, snarl: i > 700 ? 1 : 0, leap: i > 800 ? 1 : 0 }); if (was) for (const k in at) most = Math.max(most, Math.abs(Math.atan2(Math.sin(at[k] - was[k]), Math.cos(at[k] - was[k])))); was = at; } assert.ok(most < 0.75, `${most}`); });
