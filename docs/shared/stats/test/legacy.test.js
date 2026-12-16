// fromLegacy(): existing demos can adopt the shared module without changing their numbers.
// Each test re-implements the old demo logic (cited by file) and checks the adapter matches it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../stats-core.js';
import { fromLegacy, withRules, LEGACY_PROFILES } from '../legacy.js';

const R = JSON.parse(fs.readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const sword = { slot: 'main_hand', weight_kg: 1.4, strata_act: 1 };

describe('withRules', () => {
  test('deep-merges without touching the original', () => {
    const before = JSON.stringify(R);
    const r = withRules(R, { stamina: { costs: { dodge: 99 } } });
    assert.equal(r.stamina.costs.dodge, 99);
    assert.equal(r.stamina.costs.backstep, R.stamina.costs.backstep);
    assert.equal(JSON.stringify(R), before);
  });
});

describe('floor 001: fixed 1000 HP (docs/demos/floor-001/game.js)', () => {
  const L = fromLegacy(R, LEGACY_PROFILES.floor001);

  test('HP stays 1000 at any level; everything else is the shared rule', () => {
    for (const level of [1, 10, 50]) {
      const d = L.derive({ level, str: 3 * (level - 1), agi: 0, gear: [sword] });
      const shared = S.deriveStats({ level, str: 3 * (level - 1), agi: 0, gear: [sword] }, R);
      assert.equal(d.hp_max, 1000);
      assert.equal(d.sp_max, shared.sp_max);
      assert.equal(d.attack_speed_mult, shared.attack_speed_mult);
    }
  });

  test('dropping the field adopts the shared HP formula', () => {
    const d = fromLegacy(R, {}).derive({ level: 10, str: 27, agi: 0 });
    assert.equal(d.hp_max, S.hpMax(10));
  });
});

describe('floor 015: durability as 0–100 % (docs/demos/floor-015/world-engine.js)', () => {
  const L = fromLegacy(R, LEGACY_PROFILES.floor015);
  // old code: durability -= salty ? 1.45 : 0.45; clamp at 5; toFixed(1); damage ×0.72 below 25
  const oldWear = (pct, salty) => Math.max(5, +(pct - (salty ? 1.45 : 0.45)).toFixed(1));
  const oldMult = (pct) => (pct < 25 ? 0.72 : 1);

  test('percent ⇄ points round-trip on a real item (durability_max 680)', () => {
    const it = L.percentToItem(62.5, 680);
    assert.equal(it.durability, 425);
    assert.equal(L.itemToPercent(it), 62.5);
  });

  test('same percentage after 40 salty hits and 80 normal hits', () => {
    let pct = 100, item = L.percentToItem(100, 680);
    for (let i = 0; i < 40; i++) { pct = oldWear(pct, true); item = L.wearPercent(item, 1.45); }
    near(L.itemToPercent(item), pct, 0.05);
    for (let i = 0; i < 80; i++) { pct = oldWear(pct, false); item = L.wearPercent(item, 0.45); }
    near(L.itemToPercent(item), pct, 0.05);
  });

  test('never drops below 5 %, so no zero policy is needed', () => {
    let item = L.percentToItem(6, 680);
    for (let i = 0; i < 10; i++) item = L.wearPercent(item, 1.45);
    assert.equal(L.itemToPercent(item), 5);
    assert.equal(item.broken, undefined);
    assert.equal(item.shattered, undefined);
  });

  test('indestructible items are untouched; reaching 0 without a floor uses the zero policy', () => {
    const key = { item_id: 'key', indestructible: true };
    assert.deepEqual(L.wearPercent(key, 50), key);
    const noFloor = fromLegacy(R, { durability: { percent_decimals: 1 } });
    const it = noFloor.percentToItem(1, 680);
    assert.equal(noFloor.wearPercent(it, 1.45).broken, true);                     // explore mode by default (#315)
    assert.equal(noFloor.wearPercent(it, 1.45, 'weapon_hit', { zero_policy: 'shatter' }).shattered, true);
  });

  test('same damage multiplier (0.72 below 25 %)', () => {
    for (const pct of [100, 40, 25, 24.9, 10, 5]) {
      assert.equal(S.damageMultFromDurability(L.percentToItem(pct, 680), L.rules), oldMult(pct), `at ${pct}%`);
    }
  });

  test('without the profile the shared values apply (0.75)', () => {
    assert.equal(S.damageMultFromDurability({ durability_max: 680, durability: 100 }, R), R.durability.low_damage_mult);
  });
});

describe('floor 056: own stamina bar (docs/demos/floor-056/js/systems/combat.js)', () => {
  const L = fromLegacy(R, LEGACY_PROFILES.floor056);
  // old code: maxStamina 100; air dash costs 20 and is refused below 20; stamDelay = 0.82 after a
  // dash; grounded → stamDelay = 0; regen 38/s grounded, 7/s airborne; ground sprint is free
  function oldStep(P, dt, grounded) {
    if (grounded) P.stamDelay = 0;
    if (P.stamDelay > 0) P.stamDelay -= dt;
    else if (P.stamina < 100) P.stamina = Math.min(100, P.stamina + dt * (grounded ? 38 : 7));
  }
  const oldDash = (P) => { if (P.stamina < 20) return false; P.stamina -= 20; P.stamDelay = 0.82; return true; };

  const d = L.derive({ level: 30, str: 40, agi: 47, gear: [sword, { slot: 'pack', weight_kg: 0.3, qty: 20 }] });

  test('fixed max, regen and cost regardless of attributes and load', () => {
    assert.equal(d.sp_max, 100);
    assert.equal(d.sp_regen_per_s, 38);
    assert.equal(S.actionCost('dodge', d, L.rules) * d.sp_cost_mult, 20);
  });

  test('a dash–glide–land script gives the same stamina every frame', () => {
    const P = { stamina: 100, stamDelay: 0 };
    let st = { sp: 100, delay: 0, exhausted: false, exhausted_t: 0 };
    const dt = 1 / 60;
    // 6 dashes in the air spaced 0.3 s apart (the 6th is refused), glide 2 s, land, sprint 3 s
    const plan = [];
    for (let k = 0; k < 6; k++) { plan.push({ dash: true, grounded: false }); for (let i = 0; i < 17; i++) plan.push({ grounded: false }); }
    for (let i = 0; i < 120; i++) plan.push({ grounded: false });
    for (let i = 0; i < 180; i++) plan.push({ grounded: true, sprinting: true });
    for (const f of plan) {
      if (f.dash) {
        const okOld = oldDash(P);
        const r = S.spend(st, 'dodge', d, L.rules);
        assert.equal(r.ok, okOld);
        st = r.state;
      }
      oldStep(P, dt, f.grounded);
      st = L.tick(st, dt, { grounded: f.grounded, sprinting: f.sprinting, in_combat: true }, d);
      near(st.sp, P.stamina, 1e-6);
      assert.equal(st.exhausted, false);
    }
    assert.equal(P.stamina, 100);
  });

  test('without the profile the shared rules apply (exhaustion, 30/s regen)', () => {
    const shared = S.deriveStats({ level: 30, str: 40, agi: 47, gear: [sword] }, R);
    assert.notEqual(shared.sp_max, 100);
    assert.equal(shared.sp_regen_per_s, R.stamina.regen_per_s);
  });
});

describe('base_speed in a legacy profile', () => {
  test("a floor's own base speeds replace the shared ones without touching the original rules", () => {
    const own = { walk_m_s: 1.4, run_m_s: 5.0, sprint_m_s: 7.0 };   // example numbers, not a real floor's
    const L = fromLegacy(R, { base_speed: own });
    const d = L.derive({ level: 1, str: 0, agi: 0, gear: [] });
    assert.equal(S.moveSpeed('run', d, L.rules), 5.0 * d.move_mult);
    assert.equal(S.moveSpeed('run', d, R), 4.5 * d.move_mult);
    assert.deepEqual(R.base_speed, { walk_m_s: 2.0, run_m_s: 4.5, sprint_m_s: 6.5 });
  });

  test('keys left out come from the shared values, but the result must stay in order', () => {
    const L = fromLegacy(R, { base_speed: { walk_m_s: 1.4 } });
    assert.deepEqual(L.rules.base_speed, { walk_m_s: 1.4, run_m_s: 4.5, sprint_m_s: 6.5 });
    // a floor whose only fast speed is 8.5 must say what sprint is, or sprint would be slower than run
    assert.throws(() => fromLegacy(R, { base_speed: { walk_m_s: 4.2, run_m_s: 8.5 } }), /walk <= run <= sprint/);
    const ok = fromLegacy(R, { base_speed: { walk_m_s: 4.2, run_m_s: 8.5, sprint_m_s: 8.5 } });
    assert.equal(ok.rules.base_speed.sprint_m_s, 8.5);
  });
});
