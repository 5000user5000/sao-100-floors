// STR / AGI bonuses and carry_kg are summed as whole numbers (thousandths of a point, grams) and the capacity is
// rounded once from exact milligrams, so the order of the gear list never changes the capacity or the load tier.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../stats-core.js';

const R = JSON.parse(readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const perms = (a) => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
const st = () => ({ sp: 50, delay: 0, exhausted: false, exhausted_t: 0 });
const sig = (d) => JSON.stringify(d);

// exact capacity in grams from the same inputs, in integers: 20 kg + 0.15 kg x STR + sum(carry_kg), half-up
function exactCapG(level, gear) {
  const B = R.attributes, th = (x) => Math.round(x * 1000);   // inputs here have at most 3 decimals
  const strTh = (B.base_str + Math.floor(B.str_per_level * (level - 1))) * 1000 + gear.reduce((s, g) => s + th(g.modifiers?.str ?? 0), 0);
  const mg = (th(R.carry.base_kg) + gear.reduce((s, g) => s + th(g.modifiers?.carry_kg ?? 0), 0)) * 1000 + th(R.carry.per_str_kg) * strTh;
  return Math.max(1000 * R.carry.min_kg, Math.floor((mg + 500) / 1000));
}

describe('capacity bonuses: the order of the gear list never matters', () => {
  const A = { slot: 'accessory', weight_kg: 0.24, durability_max: 50, modifiers: { carry_kg: 0.10, str: 0.15 } };
  const B = { slot: 'boots', weight_kg: 3, durability_max: 50, modifiers: { carry_kg: 2.05 } };
  const C = { slot: 'coat_armor', weight_kg: 20, durability_max: 50, modifiers: { carry_kg: 2.15 } };

  test('Lv.1, 0.10 / 2.05 / 2.15 kg and STR +0.15: 25.823 kg and heavy in all 6 orders, dodge allowed', () => {
    for (const gear of perms([A, B, C])) {
      const d = S.deriveStats({ level: 1, gear }, R);
      assert.equal(d.carry_capacity_kg, 25.823);
      assert.equal(d.load_tier, 'heavy');
      const r = S.spend(st(), 'dodge', d, R);
      assert.ok(r.ok);
      assert.equal(r.state.sp, 25);
    }
  });

  test('seeded random bonuses with 2-3 decimals: every order agrees with the exact integer capacity', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (lo, hi, dp) => Number((lo + (hi - lo) * rnd()).toFixed(dp));
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      const level = 1 + Math.floor(rnd() * 135);
      const gear = ['accessory', 'boots', 'coat_armor', 'pack'].map((slot) => ({
        slot, weight_kg: pick(0, 12, 3),
        modifiers: { carry_kg: pick(-3, 5, 2 + (rnd() < 0.5 ? 1 : 0)), str: pick(-2, 3, 2), agi: pick(-2, 3, 3) },
      }));
      const want = exactCapG(level, gear) / 1000;
      const sigs = new Set(perms(gear).map((g) => {
        const d = S.deriveStats({ level, gear: g }, R);
        assert.equal(d.carry_capacity_kg, want, `Lv.${level} ${JSON.stringify(g.map((x) => x.modifiers))}`);
        return sig(d);
      }));
      assert.equal(sigs.size, 1);
      checked += 24;
    }
    assert.equal(checked, 300 * 24);
  });

  test('bonuses round at the half in original units, including negative halves', () => {
    const cases = [
      [1.0004999999999, 1], [1.0005, 1.001],
      [-1.0005000000001, -1.001], [-1.0005, -1],
      [0.0004999999999, 0], [0.0005, 0.001],
      [-0.0005000000001, -0.001], [-0.0005, 0],
      [-0.0015, -0.001],
    ];
    for (const [value, rounded] of cases) {
      const gear = [{ slot: 'accessory', weight_kg: 0, modifiers: { str: value, agi: value } }];
      const d = S.deriveStats({ level: 1, gear }, R);
      const expected = (10000 + Math.round(rounded * 1000)) / 1000;
      assert.equal(d.str, expected, `STR ${value}`);
      assert.equal(d.agi, expected, `AGI ${value}`);
      const carry = S.deriveStats({ level: 1, gear: [
        { slot: 'accessory', weight_kg: 0, modifiers: { carry_kg: value } },
      ] }, R).carry_capacity_kg;
      assert.equal(carry, (21500 + Math.round(rounded * 1000)) / 1000, `carry_kg ${value}`);
    }
  });

  test('STR and AGI totals are exact to a thousandth', () => {
    const g = [0.1, 0.2, 0.3].map((v) => ({ slot: 'accessory', weight_kg: 0, modifiers: { str: v, agi: v } }));
    for (const gear of perms(g)) {
      const d = S.deriveStats({ level: 1, gear }, R);
      assert.equal(d.str, 10.6);
      assert.equal(d.agi, 10.6);
    }
  });
});
