// Weights are decimal numbers rounded half-up to whole grams, so a float error such as
// 0.5005 * 1000 = 500.49999999999994 never moves an item, or a load tier, by a gram.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../stats-core.js';

const R = JSON.parse(readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const pack = (weight_kg) => ({ slot: 'pack', weight_kg });
const load = (level, kgs) => S.deriveStats({ level, gear: kgs.map(pack) }, R);
// a weight given as tenths of a gram, written the way an item file would write it
const kgOf = (tenths) => Number(`${Math.floor(tenths / 10000)}.${String(tenths % 10000).padStart(4, '0')}`);

describe('weights are rounded half-up to whole grams, free of float error', () => {
  test('one 19.3505 kg item and 0.5005 + 18.85 kg give the same load and tier', () => {
    const one = load(1, [19.3505]), two = load(1, [0.5005, 18.85]);
    assert.equal(one.load_kg, 19.351);
    assert.equal(two.load_kg, 19.351);
    assert.equal(two.load_tier, one.load_tier);
    assert.equal(S.canAct({ sp: 50, delay: 0, exhausted: false, exhausted_t: 0 }, 'dodge', two, R),
      S.canAct({ sp: 50, delay: 0, exhausted: false, exhausted_t: 0 }, 'dodge', one, R));
  });

  test('every weight 0-30 kg in 0.1 g steps: the gram count matches exact decimal rounding', () => {
    for (let t = 0; t <= 300000; t++) {
      const want = Math.floor((t + 5) / 10) / 1000;   // half-up on the decimal value, in integers
      const got = load(135, [kgOf(t)]).load_kg;
      if (got !== want) assert.fail(`${kgOf(t)} kg -> ${got}, want ${want}`);
    }
  });

  test('a half-gram item plus whole-gram items: same load as one item of the decimal sum', () => {
    for (let t = 5; t <= 50000; t += 10) {            // x.xxx5 kg, every half gram up to 5 kg
      for (const whole of [1, 18.85, 0.001, 7.25]) {
        const sum = Number((kgOf(t) + whole).toFixed(4));
        assert.equal(load(135, [kgOf(t), whole]).load_kg, load(135, [sum]).load_kg, `${kgOf(t)} + ${whole}`);
      }
    }
  });

  test('load_ratio is display-only: 19.349, 19.350 and 19.351 kg all show 0.900, tiers differ', () => {
    const d = [19.349, 19.35, 19.351].map((w) => load(1, [w]));
    assert.equal(d[0].carry_capacity_kg, 21.5);
    assert.deepEqual(d.map((x) => x.load_ratio), [0.9, 0.9, 0.9]);
    assert.deepEqual(d.map((x) => x.load_tier), ['heavy', 'heavy', 'overloaded']);
  });
});

test('values on either side of a half gram retain their load tier', () => {
  const cases = [
    [0.5005, 0.501],
    [19.35049999999, 19.350],
    [19.3505, 19.351],
    [19.35050000001, 19.351],
    [12345.00049999, 12345],
    [0e-20, 0],
  ];
  for (const [kg, expected] of cases) assert.equal(load(1, [kg]).load_kg, expected, String(kg));
  // Adjacent representable doubles around the boundary.
  const f = new Float64Array([19.3505]);
  const bits = new BigUint64Array(f.buffer);
  bits[0] -= 1n;
  const below = f[0];
  bits[0] += 2n;
  const above = f[0];
  assert.equal(load(1, [below]).load_kg, 19.350);
  assert.equal(load(1, [below]).load_tier, 'heavy');
  assert.equal(load(1, [19.35049999999]).load_tier, 'heavy');
  assert.equal(load(1, [19.3505]).load_tier, 'overloaded');
  assert.equal(load(1, [above]).load_tier, 'overloaded');
});
