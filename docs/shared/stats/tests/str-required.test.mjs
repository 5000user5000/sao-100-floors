// The default STR requirement ceil(weight_kg x 6 x strata_act) is computed in whole numbers, so float error
// (1.6 x 6 x 5 = 48.00000000000001) never adds a point and charges a character who meets it the under-STR penalty.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../stats-core.js';

const R = JSON.parse(readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const K = R.attack_speed.str_req_per_kg_per_act;
const kgOf = (g) => Number(`${Math.floor(g / 1000)}.${String(g % 1000).padStart(3, '0')}`);

describe('default STR requirement: exact, never one point too many', () => {
  test('5th act: 1.599 / 1.600 / 1.601 kg need 48 / 48 / 49', () => {
    assert.deepEqual([1.599, 1.6, 1.601].map((w) => S.strRequired({ slot: 'main_hand', weight_kg: w, strata_act: 5 }, R)), [48, 48, 49]);
  });

  test('every weight 0-30 kg (1 g steps) in acts 1-10 matches the integer ceiling', () => {
    assert.ok(Number.isInteger(K));
    for (let act = 1; act <= 10; act++) {
      for (let g = 0; g <= 30000; g++) {
        const want = Math.floor((g * K * act + 999) / 1000);
        const got = S.strRequired({ slot: 'main_hand', weight_kg: kgOf(g), strata_act: act }, R);
        if (got !== want) assert.fail(`${kgOf(g)} kg, act ${act}: ${got}, want ${want}`);
      }
    }
  });

  test('an explicit str_required always wins', () => {
    assert.equal(S.strRequired({ slot: 'main_hand', weight_kg: 1.6, strata_act: 5, str_required: 47 }, R), 47);
    assert.equal(S.strRequired({ slot: 'main_hand', weight_kg: 1.6, strata_act: 5, str_required: 0 }, R), 0);
  });

  test('Lv.26 (STR 48) with a 1.6 kg 5th-act blade: no under-STR penalty, same as str_required 48', () => {
    const blade = { slot: 'main_hand', weight_kg: 1.6, strata_act: 5, durability_max: 100, modifiers: { str: 1 } };
    const auto = S.deriveStats({ level: 26, gear: [blade] }, R);
    const set = S.deriveStats({ level: 26, gear: [{ ...blade, str_required: 48 }] }, R);
    assert.equal(auto.weapon_str_required, 48);
    assert.equal(auto.attack_speed_mult, set.attack_speed_mult);
  });

  test('RFC examples keep their numbers', () => {
    assert.equal(S.strRequired({ weight_kg: 1.45, strata_act: 8 }, R), 70);
    assert.equal(S.strRequired({ weight_kg: 3.10, strata_act: 8 }, R), 149);
  });
});

test('coefficient rounds to the nearest thousandth before computing STR', () => {
  const withK = (k) => ({ ...R, attack_speed: { ...R.attack_speed, str_req_per_kg_per_act: k } });
  const required = (k, weight_kg) => S.strRequired({ weight_kg, strata_act: 1 }, withK(k));
  assert.deepEqual([6.000499999999, 6.0005, 6.000500000001].map((k) => required(k, 1)), [6, 7, 7]);
  assert.equal(required(0.5005, 2), 2);
});
