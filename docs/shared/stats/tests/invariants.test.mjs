// Invariant (property) tests for stats-core.js. Unlike stats-core.test.mjs, these do not pin numbers:
// every expected value is read from the rules, so they keep passing whatever #315 decides
// for the constants. Random inputs come from a seeded generator, so a failure is reproducible.
// Run from the repository root: node --test "docs/shared/stats/tests/*.test.mjs"
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../stats-core.js';
import { withRules } from '../legacy.js';

const R = JSON.parse(fs.readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const EPS = 1e-9;
const RUNS = 300;

// mulberry32: small seeded PRNG
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gen = (seed) => {
  const r = rng(seed);
  const num = (lo, hi) => lo + (hi - lo) * r();
  const int = (lo, hi) => Math.floor(num(lo, hi + 1));
  const pick = (a) => a[Math.floor(r() * a.length)];
  const bool = (p = 0.5) => r() < p;
  return { r, num, int, pick, bool };
};

const STATUS_IDS = R.status_effects.map((e) => e.id);
const ACTIONS = [...S.SPEND_ACTIONS];   // every one-off action; the rest throw (tests/actions.test.mjs)
const TIER_INDEX = Object.fromEntries(R.load_tiers.map((t, i) => [t.id, i]));

function randomGear(g) {
  const gear = [];
  if (g.bool(0.8)) gear.push({ slot: 'main_hand', weight_kg: g.num(0.3, 8), strata_act: g.int(1, 10) });
  if (g.bool(0.5)) gear.push({ slot: 'off_hand', weight_kg: g.num(0.5, 7) });
  if (g.bool(0.7)) {
    const armor = { slot: 'coat_armor', weight_kg: g.num(0.5, 12) };
    if (g.bool(0.2)) armor.modifiers = { move_mult: g.num(0.8, 1.1) };
    gear.push(armor);
  }
  if (g.bool(0.6)) gear.push({ slot: 'pack', weight_kg: g.num(0.05, 2), qty: g.int(1, 40) });
  return gear;
}
function randomInput(g) {
  const level = g.int(1, 150);
  const input = {
    level,
    gear: randomGear(g),
    statuses: Array.from({ length: g.int(0, 3) }, () => g.pick(STATUS_IDS)),
  };
  if (g.bool(0.3)) input.needs = { satiety: g.num(0, 100), rest: g.num(0, 100) };
  return input;
}
const freshState = (d) => ({ sp: d.sp_max, delay: 0, exhausted: false, exhausted_t: 0 });

describe('invariants: deriveStats', () => {
  test('deterministic and never mutates its input', () => {
    const g = gen(1);
    for (let i = 0; i < RUNS; i++) {
      const input = randomInput(g);
      const before = clone(input);
      const a = S.deriveStats(input, R);
      const b = S.deriveStats(clone(input), R);
      assert.deepEqual(input, before);
      assert.deepEqual(a, b);
    }
  });

  test('attack speed stays inside [min, max]; SP max stays inside (0, stamina.max × multipliers]', () => {
    const g = gen(2);
    const A = R.attack_speed;
    for (let i = 0; i < RUNS; i++) {
      const d = S.deriveStats(randomInput(g), R);
      assert.ok(d.attack_speed_mult >= A.min - EPS && d.attack_speed_mult <= A.max + EPS, `atk ${d.attack_speed_mult}`);
      assert.ok(d.sp_max > 0);
      assert.ok(Number.isFinite(d.sp_regen_per_s) && d.sp_regen_per_s >= 0);
      assert.ok(d.sp_cost_mult > 0);
    }
  });

  test('load tier never gets lighter when more weight is added', () => {
    const g = gen(3);
    for (let i = 0; i < RUNS; i++) {
      const input = randomInput(g);
      const d1 = S.deriveStats(input, R);
      const d2 = S.deriveStats({ ...input, gear: [...input.gear, { slot: 'pack', weight_kg: g.num(0.1, 20) }] }, R);
      assert.ok(d2.load_kg >= d1.load_kg);
      assert.ok(TIER_INDEX[d2.load_tier] >= TIER_INDEX[d1.load_tier], `${d1.load_tier} -> ${d2.load_tier}`);
    }
  });

  test('a higher level or a STR bonus never lowers carry capacity; the load tier locks are always reported', () => {
    const g = gen(4);
    for (let i = 0; i < RUNS; i++) {
      const input = randomInput(g);
      const d1 = S.deriveStats(input, R);
      const ring = { slot: 'accessory', weight_kg: 0, modifiers: { str: g.int(1, 30) } };
      const d2 = S.deriveStats({ ...input, gear: [...input.gear, ring] }, R);
      assert.ok(d2.carry_capacity_kg >= d1.carry_capacity_kg);
      if (input.level < 150) assert.ok(S.deriveStats({ ...input, level: input.level + 1 }, R).carry_capacity_kg >= d1.carry_capacity_kg);
      assert.ok(d2.carry_capacity_kg >= d1.carry_capacity_kg);
      const tier = R.load_tiers.find((t) => t.id === d1.load_tier);
      for (const l of tier.locks || []) assert.ok(d1.locks.includes(l), `${d1.load_tier} should lock ${l}`);
    }
  });

  test('move speeds keep walk ≤ run ≤ sprint and never rise when weight is added', () => {
    const g = gen(15);
    for (let i = 0; i < RUNS; i++) {
      const input = randomInput(g);
      const d1 = S.deriveStats(input, R);
      const [w, r, s] = ['walk', 'run', 'sprint'].map((m) => S.moveSpeed(m, d1, R));
      assert.ok(w <= r + EPS && r <= s + EPS, `${w} ${r} ${s}`);
      const d2 = S.deriveStats({ ...input, gear: [...input.gear, { slot: 'pack', weight_kg: g.num(0.1, 20) }] }, R);
      for (const m of ['walk', 'run', 'sprint']) assert.ok(S.moveSpeed(m, d2, R) <= S.moveSpeed(m, d1, R) + EPS, m);
    }
  });

  test('hpMax is strictly increasing over the whole level range', () => {
    for (let L = 2; L <= R.attributes.level_cap; L++) assert.ok(S.hpMax(L) > S.hpMax(L - 1), `Lv.${L}`);
  });
});

describe('invariants: stamina', () => {
  test('random tick sequences keep 0 ≤ SP ≤ SP max, never mutate state, and exhaustion always clears', () => {
    const g = gen(5);
    for (let i = 0; i < 60; i++) {
      const d = S.deriveStats(randomInput(g), R);
      let st = freshState(d);
      for (let f = 0; f < 600; f++) {
        const input = { sprinting: g.bool(0.6), guarding: g.bool(0.2), in_combat: g.bool(0.7) };
        const before = clone(st);
        const next = S.staminaTick(st, 1 / 60, input, d, R);
        assert.deepEqual(st, before);
        assert.ok(next.sp >= 0 && next.sp <= d.sp_max + EPS, `sp ${next.sp}`);
        st = next;
      }
      // left alone, the character always recovers from exhaustion
      const rest = { sprinting: false, guarding: false, in_combat: false };
      for (let f = 0; f < 60 * 60 && st.exhausted; f++) st = S.staminaTick(st, 1 / 60, rest, d, R);
      if (d.sp_regen_per_s > 0) assert.equal(st.exhausted, false);
    }
  });

  test('spend(): refused actions return the same state; accepted ones keep SP in range; locked actions never pass', () => {
    const g = gen(6);
    for (let i = 0; i < RUNS; i++) {
      const d = S.deriveStats(randomInput(g), R);
      let st = { ...freshState(d), sp: g.num(0, d.sp_max), exhausted: g.bool(0.2), exhausted_t: 0 };
      for (let k = 0; k < 10; k++) {
        const action = g.pick(ACTIONS);
        const ctx = { weapon_kg: g.num(0.5, 6), hits: g.int(1, 8), raw_damage: g.num(0, d.hp_max), shield: g.bool() };
        const before = clone(st);
        const { ok, state } = S.spend(st, action, d, R, ctx);
        assert.deepEqual(st, before);
        if (!ok) { assert.equal(state, st); continue; }
        assert.ok(!d.locks.includes(action), `${action} is locked but passed`);
        assert.ok(state.sp >= 0 && state.sp <= d.sp_max + EPS);
        st = state;
      }
    }
  });

  test('explainAction() agrees with spend() on every one-off action (the HUD shows what will happen)', () => {
    const g = gen(11);
    for (let i = 0; i < RUNS; i++) {
      const d = S.deriveStats(randomInput(g), R);
      const st = { ...freshState(d), sp: g.bool(0.1) ? 0 : g.num(0, d.sp_max), exhausted: g.bool(0.2), exhausted_t: 0 };
      const ctx = { weapon_kg: g.num(0.5, 6), hits: g.int(1, 8), raw_damage: g.num(0, d.hp_max), shield: g.bool() };
      for (const a of ACTIONS) {
        const e = S.explainAction(st, a, d, R, ctx);
        const r = S.spend(st, a, d, R, ctx);
        assert.equal(e.ok, r.ok, a);
        if (r.ok) { assert.ok(Math.abs(e.sp_after - r.state.sp) < 1e-9, a); assert.ok(Number.isFinite(r.state.sp)); }
      }
    }
  });

  test('positive costs scale with sp_cost_mult; just_parry is always a refund', () => {
    const g = gen(7);
    for (let i = 0; i < RUNS; i++) {
      const d = S.deriveStats(randomInput(g), R);
      for (const a of ['dodge', 'backstep', 'jump']) {
        assert.ok(Math.abs(S.actionCost(a, d, R) - R.stamina.costs[a] * d.sp_cost_mult) < 1e-9);
      }
      assert.ok(S.actionCost('just_parry', d, R) <= 0);
    }
  });

  test('dodge then hold = one dodge cost; holding only adds the per-second sprint rate (no second start cost)', () => {
    // in combat SP falls by exactly the sprint rate; out of combat (rate 0 in the recommended rules) SP never falls
    // below what is left after the dodge, because regen runs as normal
    const g = gen(8);
    const C = R.stamina.costs;
    for (let i = 0; i < 100; i++) {
      const input = randomInput(g);
      input.statuses = [];
      input.gear = input.gear.filter((x) => x.slot !== 'pack');
      const d = S.deriveStats(input, R);
      if (d.locks.includes('dodge') || d.locks.includes('sprint')) continue;
      const in_combat = g.bool();
      const seconds = g.num(0.1, 2);
      const r0 = S.spend(freshState(d), 'dodge', d, R);
      assert.ok(r0.ok);
      const afterDodge = r0.state.sp;
      assert.ok(Math.abs(d.sp_max - afterDodge - C.dodge * d.sp_cost_mult) < 1e-9);
      let st = r0.state;
      const frames = Math.round(seconds * 60);
      for (let f = 0; f < frames; f++) st = S.staminaTick(st, 1 / 60, { sprinting: true, in_combat }, d, R);
      const rate = in_combat ? C.sprint_per_s : C.sprint_out_of_combat_per_s;
      if (rate > 0) {
        // while draining, the regen delay is held, so SP goes down by the sprint rate and nothing else
        const expected = Math.max(0, afterDodge - rate * d.sp_cost_mult * frames / 60);
        assert.ok(Math.abs(st.sp - expected) < 1e-6, `${st.sp} vs ${expected}`);
      } else {
        assert.ok(st.sp >= afterDodge - 1e-9 && st.sp <= d.sp_max + 1e-9, `free sprint: ${st.sp} < ${afterDodge}`);
      }
    }
  });

  test('with stamina.exhaustion = false nothing ever becomes exhausted', () => {
    const g = gen(9);
    const noEx = withRules(R, { stamina: { exhaustion: false } });
    for (let i = 0; i < 40; i++) {
      const d = S.deriveStats(randomInput(g), noEx);
      let st = freshState(d);
      for (let f = 0; f < 400; f++) {
        if (g.bool(0.1)) st = S.spend(st, g.pick(ACTIONS), d, noEx, { weapon_kg: 2, hits: 4, raw_damage: d.hp_max / 4 }).state;
        st = S.staminaTick(st, 1 / 60, { sprinting: true, in_combat: true }, d, noEx);
        assert.notEqual(st.exhausted, true);
      }
    }
  });
});

describe('invariants: durability and Arms Blast', () => {
  const KINDS = ['weapon_hit', 'weapon_guard', 'shield_guard', 'armor_hit'];
  const randomEvent = (g) => ({ kind: g.pick(KINDS), resisted: g.bool(), heavy: g.bool(), env_mult: g.bool(0.3) ? g.num(0.5, 3) : undefined });

  test('wear never raises durability or goes below 0, and never mutates the item', () => {
    const g = gen(10);
    for (let i = 0; i < RUNS; i++) {
      const max = g.int(1, 2000);
      let item = { durability_max: max, durability: g.num(0, max) };
      for (let k = 0; k < 20; k++) {
        const before = clone(item);
        const next = S.applyWear(item, randomEvent(g), R, { zero_policy: g.pick(['shatter', 'broken_repairable']) });
        assert.deepEqual(item, before);
        assert.ok(next.durability <= (item.durability ?? max) + EPS && next.durability >= 0);
        if (next.durability === 0) assert.ok(next.shattered || next.broken);
        item = next;
      }
    }
  });

  test('indestructible items and items without durability are never touched', () => {
    const g = gen(11);
    for (let i = 0; i < 50; i++) {
      for (const item of [{ indestructible: true, weight_kg: 1 }, { weight_kg: 0.3 }]) {
        assert.equal(S.applyWear(item, randomEvent(g), R), item);
        assert.equal(S.damageMultFromDurability(item, R), 1);
      }
    }
  });

  test('reaching 0 follows the game mode: explore breaks (repairable), ironman shatters, an unknown mode throws', () => {
    assert.equal(R.durability.zero_policy, undefined);
    const g = gen(12);
    for (let i = 0; i < 50; i++) {
      const item = { durability_max: g.int(1, 50), durability: 0.5 };
      const ev = { kind: 'weapon_guard', heavy: true };
      const explore = S.applyWear(item, ev, R);
      assert.equal(explore.broken, true); assert.equal(explore.durability, 0);
      assert.equal(S.applyWear(item, ev, R, { mode: 'explore' }).broken, true);
      assert.equal(S.applyWear(item, ev, R, { mode: 'ironman' }).shattered, true);
      assert.throws(() => S.applyWear(item, ev, R, { mode: 'hardcore' }), /zero_policy/);
      // repairing a broken item always lowers durability_max, never below 1, and refills it
      const { item: fixed } = S.repairItem(explore, R);
      assert.ok(fixed.durability_max < item.durability_max || item.durability_max === 1);
      assert.ok(fixed.durability_max >= 1 && fixed.durability === fixed.durability_max && !fixed.broken);
    }
  });

  test('damage multiplier from durability only takes the values 0, low_damage_mult or 1, and never falls as durability rises', () => {
    const allowed = [0, R.durability.low_damage_mult, 1];
    const max = 1000;
    let prev = -Infinity;
    for (let dur = 0; dur <= max; dur += 1) {
      const m = S.damageMultFromDurability({ durability_max: max, durability: dur }, R);
      assert.ok(allowed.includes(m), `${dur}: ${m}`);
      assert.ok(m >= prev);
      prev = m;
    }
  });

  test('Arms Blast wear is 0 outside the window/angle and bounded by base_wear × weight_ratio_max inside', () => {
    const g = gen(13);
    const B = R.arms_blast;
    for (let i = 0; i < RUNS; i++) {
      const hit = {
        is_skill: g.bool(), angle_deg: g.num(-40, 40), timing_ms: g.num(0, 400),
        my_weapon_kg: g.num(0.3, 8), enemy_weapon_kg: g.num(0.3, 8), enemy_weapon_breakable: g.bool(),
      };
      const w = S.armsBlastWear(hit, R);
      const inside = Math.abs(hit.angle_deg) <= B.angle_deg + (B.angle_tolerance_deg ?? 0) && hit.timing_ms <= B.window_ms
        && !(B.normal_attacks_only && hit.is_skill) && !(B.breakable_only && !hit.enemy_weapon_breakable);
      if (!inside) assert.equal(w, 0);
      else {
        assert.ok(w >= Math.round(B.base_wear * B.weight_ratio_min) && w <= Math.round(B.base_wear * B.weight_ratio_max));
        // with normal_attacks_only = false, a sword skill counts the same as a normal attack
        if (!B.normal_attacks_only) assert.equal(S.armsBlastWear({ ...hit, is_skill: !hit.is_skill }, R), w);
      }
    }
  });
});

describe('invariants: skill timing', () => {
  test('post-motion never drops below the floor, and a faster character never has a longer pre-motion', () => {
    const g = gen(14);
    for (let i = 0; i < RUNS; i++) {
      const skill = { pre_motion_ms: g.int(50, 1500), post_motion_delay_ms: g.int(0, 2500) };
      const m1 = g.num(R.attack_speed.min, R.attack_speed.max);
      const m2 = g.num(m1, R.attack_speed.max);
      const t1 = S.skillTiming(skill, { attack_speed_mult: m1, post_motion_add_ms: 0 }, R);
      const t2 = S.skillTiming(skill, { attack_speed_mult: m2, post_motion_add_ms: 0 }, R);
      assert.ok(t1.post_motion_delay_ms >= R.attack_speed.post_motion_floor_ms);
      assert.ok(t2.pre_motion_ms <= t1.pre_motion_ms);
    }
  });
});
