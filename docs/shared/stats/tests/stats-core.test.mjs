// node:test suite for stats-core.js. Run from the repository root: node --test "docs/shared/stats/tests/*.test.mjs"
// Rules come from ../stats-rules.json, generated from systems/stats/stats-rules.yaml.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../stats-core.js';

const R = JSON.parse(fs.readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

const ironSword = { slot: 'main_hand', weight_kg: 1.4, strata_act: 1 };
const galecleaver = { slot: 'main_hand', weight_kg: 1.45, strata_act: 8, durability_max: 1180 };
const hammer = { slot: 'main_hand', weight_kg: 3.10, strata_act: 8, durability_max: 1120 };
const cloak = { slot: 'coat_armor', weight_kg: 1.6 };
const plate = { slot: 'coat_armor', weight_kg: 4.2 };
const towerShield = { slot: 'off_hand', weight_kg: 5.5 };
const potions = { slot: 'pack', weight_kg: 0.3, qty: 20 };
const fresh = (d) => ({ sp: d.sp_max, delay: 0, exhausted: false, exhausted_t: 0 });
const tick = (st, seconds, input, d, rules = R) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) st = S.staminaTick(st, 1 / 60, input, d, rules);
  return st;
};

describe('hpMax', () => {
  test('matches the CORE_MECHANICS anchors (#444: Vol 1 Lv.1 342, Vol 2 Lv.78 14,500)', () => {
    assert.equal(S.hpMax(1), 342);
    assert.equal(S.hpMax(15), 2459);
    assert.equal(S.hpMax(50), 8782);
    assert.equal(S.hpMax(75), 13864);
    assert.equal(S.hpMax(78), 14500);
    assert.equal(S.hpMax(100), 19312);
  });
});

describe('deriveStats', () => {
  test('Lv.1 starter: base 10/10, medium load, no under-STR penalty', () => {
    const d = S.deriveStats({ level: 1, gear: [ironSword, { slot: 'coat_armor', weight_kg: 2.4 }, potions] }, R);
    assert.equal(d.str, 10);
    assert.equal(d.agi, 10);
    assert.equal(d.hp_max, 342);
    assert.equal(d.carry_capacity_kg, 21.5);
    assert.equal(d.load_kg, 9.8);
    assert.equal(d.load_tier, 'medium');
    assert.equal(d.sp_max, 103);
    assert.equal(d.weapon_str_required, 9);
    near(d.attack_speed_mult, 0.988, 1e-3);
  });

  test('STR and AGI grow automatically with level; free points are refused (#444)', () => {
    const d = S.deriveStats({ level: 100 }, R);
    assert.equal(d.str, 10 + Math.floor(R.attributes.str_per_level * 99));
    assert.equal(d.agi, 10 + Math.floor(R.attributes.agi_per_level * 99));
    assert.equal(S.deriveStats({ level: 2 }, R).str, 11);                    // floor(1.5) = 1
    assert.equal(S.deriveStats({ level: 3 }, R).str, 13);
    assert.throws(() => S.deriveStats({ level: 10, str: 27, agi: 0 }, R), /free STR\/AGI points/);
  });

  test('Lv.100 with the F80 Galecleaver', () => {
    const d = S.deriveStats({ level: 100, gear: [galecleaver, cloak, potions] }, R);
    assert.equal(d.str, 158);
    assert.equal(d.carry_capacity_kg, 43.7);
    assert.equal(d.load_tier, 'light');
    assert.equal(d.sp_max, 147);
    assert.equal(d.weapon_str_required, 70);
    near(d.attack_speed_mult, 1.111, 1e-3);
    assert.deepEqual(d.locks, []);
  });

  test('a hammer above the STR requirement slows attacks', () => {
    const d = S.deriveStats({ level: 60, gear: [hammer, plate, towerShield, potions] }, R);
    assert.equal(d.load_tier, 'medium');
    assert.ok(d.str < d.weapon_str_required);
    assert.equal(d.weapon_str_required, 149);
    near(d.attack_speed_mult, 0.846, 1e-3);
  });

  test('attack speed stays inside [min, max]', () => {
    const fast = S.deriveStats({ level: 135, gear: [{ slot: 'main_hand', weight_kg: 0.2, strata_act: 1 }] }, R);
    const slow = S.deriveStats({ level: 1, gear: [{ slot: 'main_hand', weight_kg: 20, strata_act: 10 }] }, R);
    assert.equal(fast.attack_speed_mult, R.attack_speed.max);
    assert.equal(slow.attack_speed_mult, R.attack_speed.min);
  });

  test('statuses and needs stack: F80 hypothermia + hunger', () => {
    const d = S.deriveStats({ level: 100, gear: [galecleaver, cloak],
      statuses: ['f080_hypothermia'], needs: { satiety: 25, rest: 80 } }, R);
    near(d.sp_regen_per_s, 30 * 0.65 * 0.8);
    assert.equal(d.post_motion_add_ms, 150);
    const t = S.skillTiming({ pre_motion_ms: 220, post_motion_delay_ms: 620 }, d, R);
    assert.equal(t.pre_motion_ms, 198);
    assert.equal(t.post_motion_delay_ms, 708);
  });

  test('over_cap locks sprint, dodge and backstep', () => {
    const d = S.deriveStats({ level: 1, gear: [{ slot: 'pack', weight_kg: 30 }] }, R);
    assert.equal(d.load_tier, 'over_cap');
    for (const a of ['sprint', 'dodge', 'backstep']) assert.ok(d.locks.includes(a), a);
  });

  test('does not mutate its inputs', () => {
    const input = { level: 50, gear: [clone(galecleaver)], statuses: ['f080_hypothermia'], needs: { satiety: 5, rest: 5 } };
    const before = clone(input);
    S.deriveStats(input, R);
    assert.deepEqual(input, before);
  });
});

describe('deriveStats: broken gear (#315 decision 2)', () => {
  const ring = { slot: 'accessory', weight_kg: 0.5, durability_max: 100, durability: 1, modifiers: { str: 40, hp_max_add: 500, sp_max_mult: 1.2 } };
  const base = { level: 60, gear: [galecleaver, cloak] };

  test('a broken or shattered item gives no stat bonus, but its weight still counts', () => {
    const without = S.deriveStats(base, R);
    const whole = S.deriveStats({ ...base, gear: [...base.gear, ring] }, R);
    assert.equal(whole.str, without.str + 40);
    assert.ok(whole.hp_max > without.hp_max && whole.sp_max > without.sp_max);

    const broken = S.applyWear(ring, { kind: 'weapon_hit' }, R);            // explore mode: broken
    assert.equal(broken.broken, true);
    for (const item of [broken, { ...ring, durability: 0, shattered: true }]) {
      const d = S.deriveStats({ ...base, gear: [...base.gear, item] }, R);
      assert.deepEqual([d.str, d.hp_max, d.sp_max], [without.str, without.hp_max, without.sp_max]);
      near(d.load_kg, without.load_kg + 0.5, 1e-9);
    }
  });

  test('a broken main-hand weapon no longer sets attack speed (bare-handed), but still weighs', () => {
    const sword = { ...galecleaver, modifiers: { attack_speed_mult: 1.1 } };
    const ok = S.deriveStats({ ...base, gear: [sword, cloak] }, R);
    const br = S.deriveStats({ ...base, gear: [{ ...sword, broken: true }, cloak] }, R);
    const none = S.deriveStats({ ...base, gear: [cloak] }, R);
    assert.equal(br.attack_speed_mult, none.attack_speed_mult);
    assert.equal(br.weapon_str_required, 0);
    assert.equal(br.load_kg, ok.load_kg);
  });
});

describe('moveSpeed', () => {
  const light = S.deriveStats({ level: 1, gear: [ironSword] }, R);
  test('proposal in #315: walk 2.0 / run 4.5 / sprint 6.5 m/s at move_mult 1', () => {
    assert.equal(light.move_mult, 1);
    assert.equal(S.moveSpeed('walk', light, R), 2.0);
    assert.equal(S.moveSpeed('run', light, R), 4.5);
    assert.equal(S.moveSpeed('sprint', light, R), 6.5);
  });
  test('actual = base × move_mult × terrain factor', () => {
    const heavy = S.deriveStats({ level: 1, gear: [ironSword, plate, towerShield, potions] }, R);
    assert.equal(heavy.load_tier, 'heavy');
    assert.ok(heavy.move_mult < 1);
    near(S.moveSpeed('run', heavy, R, { terrain_mult: 0.8 }), 4.5 * heavy.move_mult * 0.8);
  });
  test('a locked sprint falls back to run; a move lock gives 0', () => {
    const over = { ...light, locks: ['sprint'] };
    assert.equal(S.moveSpeed('sprint', over, R), 4.5);
    const para = S.deriveStats({ level: 1, gear: [ironSword], statuses: ['paralysis'] }, R);
    assert.equal(S.moveSpeed('run', para, R), 0);
  });
  test('a floor override replaces the base; no base at all throws', () => {
    assert.equal(S.moveSpeed('run', light, R, { base: { walk_m_s: 1.4, run_m_s: 5.0, sprint_m_s: 7.0 } }), 5.0);
    const { base_speed, ...bare } = R;
    assert.throws(() => S.moveSpeed('run', light, bare), /base_speed/);
    assert.throws(() => S.moveSpeed('jog', light, R), /unknown mode/);
  });
});

describe('spend', () => {
  const d = S.deriveStats({ level: 22, gear: [ironSword] }, R);

  test('costs follow the rules table and the load tier multiplier', () => {
    assert.equal(d.load_tier, 'light');
    const r = S.spend(fresh(d), 'dodge', d, R);
    assert.ok(r.ok);
    near(r.state.sp, d.sp_max - 20 * 0.85);
    near(S.actionCost('backstep', d, R), 12 * 0.85);
    near(S.actionCost('skill', d, R, { hits: 4 }), (6 + 3 * 4) * 0.85);
    assert.equal(r.state.delay, R.stamina.regen_delay_s);
  });

  test('the last dodge still happens, then exhaustion', () => {
    let st = fresh(d), n = 0;
    while (!st.exhausted) { const r = S.spend(st, 'dodge', d, R); assert.ok(r.ok); st = r.state; n++; }
    assert.equal(n, 7);
    assert.equal(st.sp, 0);
    assert.equal(st.exhausted_t, R.stamina.exhausted_s);
  });

  test('while exhausted only the exhausted locks are refused', () => {
    const st = { ...fresh(d), sp: 20, exhausted: true, exhausted_t: 1 };
    for (const a of ['dodge', 'backstep', 'skill']) assert.equal(S.spend(st, a, d, R).ok, false, a);
    assert.equal(S.spend(st, 'attack', d, R, { weapon_kg: 1.4 }).ok, true);
    assert.equal(S.spend(st, 'guard', d, R, { raw_damage: 10 }).ok, true);
  });

  test('guarding at 0 SP is a Guard Break', () => {
    const r = S.spend({ ...fresh(d), sp: 5 }, 'guard', d, R, { raw_damage: d.hp_max * 0.5 });
    assert.ok(r.ok);
    assert.equal(r.state.guard_break, true);
    assert.equal(r.state.exhausted, true);
  });

  test('just parry refunds SP and never goes over the max', () => {
    near(S.spend({ ...fresh(d), sp: 50 }, 'just_parry', d, R).state.sp, 60);
    assert.equal(S.spend(fresh(d), 'just_parry', d, R).state.sp, d.sp_max);
  });

  test('locked actions are refused and state is unchanged', () => {
    const locked = { ...d, locks: ['dodge'] };
    const st = fresh(d);
    const r = S.spend(st, 'dodge', locked, R);
    assert.equal(r.ok, false);
    assert.equal(r.state, st);
  });
});

describe('staminaTick', () => {
  const d = S.deriveStats({ level: 22, gear: [ironSword] }, R);

  test('in-combat sprint drains per second; regen waits for the delay', () => {
    let st = tick(fresh(d), 3, { sprinting: true, in_combat: true }, d);
    near(st.sp, d.sp_max - 8 * 0.85 * 3, 1e-6);
    const after = st.sp;
    st = tick(st, 0.5, {}, d);
    near(st.sp, after);                       // still inside the 0.8 s delay
    st = tick(st, 1, {}, d);
    assert.ok(st.sp > after);
  });

  test('in_combat defaults to true', () => {
    const a = tick(fresh(d), 1, { sprinting: true }, d);
    const b = tick(fresh(d), 1, { sprinting: true, in_combat: true }, d);
    near(a.sp, b.sp);
  });

  test('recommended rule: out-of-combat sprint is free and keeps regenerating', () => {
    assert.equal(R.stamina.costs.sprint_out_of_combat_per_s, 0);
    const half = { ...fresh(d), sp: 50 };
    const a = tick(half, 2, { sprinting: true, in_combat: false }, d);
    near(a.sp, 50 + d.sp_regen_per_s * 2, 0.6);
  });

  test('alternative rule (8/s out of combat) drains like combat', () => {
    const rulesB = clone(R); rulesB.stamina.costs.sprint_out_of_combat_per_s = 8;
    const b = tick(fresh(d), 3, { sprinting: true, in_combat: false }, d, rulesB);
    near(b.sp, d.sp_max - 8 * 0.85 * 3, 1e-6);
  });

  test('rules without the out-of-combat value throw instead of guessing', () => {
    const bare = clone(R); delete bare.stamina.costs.sprint_out_of_combat_per_s;
    assert.throws(() => S.staminaTick(fresh(d), 1 / 60, { sprinting: true, in_combat: false }, d, bare), /sprint_out_of_combat_per_s/);
  });

  test('dodge then hold: one dodge cost, no extra start cost, then sprint per second', () => {
    const r = S.spend(fresh(d), 'dodge', d, R);
    assert.ok(r.ok);
    const afterDodge = r.state.sp;
    near(afterDodge, d.sp_max - 20 * 0.85, 1e-9);
    const inCombat = tick(r.state, 2, { sprinting: true, in_combat: true }, d);
    near(inCombat.sp, afterDodge - 8 * 0.85 * 2, 1e-6);
    const outOfCombat = tick(r.state, 0.5, { sprinting: true, in_combat: false }, d);
    near(outOfCombat.sp, afterDodge, 1e-9);        // still inside the regen delay, nothing extra charged
  });

  test('exhaustion: no sprint, lasts at least exhausted_s and until 30% SP', () => {
    let st = { sp: 0, delay: R.stamina.exhausted_regen_delay_s, exhausted: true, exhausted_t: R.stamina.exhausted_s };
    st = tick(st, 1, { sprinting: true }, d);
    assert.equal(st.sprinting, false);
    assert.equal(st.exhausted, true);
    st = tick(st, 3, {}, d);
    assert.ok(st.sp >= 0.3 * d.sp_max);
    assert.equal(st.exhausted, false);
  });

  const refillTime = (st, rules = R) => { let t = 0; while (st.sp < d.sp_max && t < 20) { st = S.staminaTick(st, 1 / 60, {}, d, rules); t += 1 / 60; } return t; };

  test('refill at Lv.22: ~3.7 s from 0 with no delay, ~5.3 s after exhaustion', () => {
    // the bare regen rate: with exhaustion on, SP 0 always means exhausted, so measure it with exhaustion off
    const noEx = { ...R, stamina: { ...R.stamina, exhaustion: false } };
    near(refillTime({ ...fresh(d), sp: 0 }, noEx), 112 / 30, 0.02);
    // with exhaustion on, an unsynced SP 0 state refills like an exhausted one
    near(refillTime({ ...fresh(d), sp: 0 }), 1.6 + 112 / 30, 0.02);
    const ex = { sp: 0, delay: R.stamina.exhausted_regen_delay_s, exhausted: true, exhausted_t: R.stamina.exhausted_s };
    near(refillTime(ex), 1.6 + 112 / 30, 0.02);
  });

  test('holding a guard slows regen', () => {
    const half = { ...fresh(d), sp: 50 };
    const open = tick(half, 1, {}, d), guarded = tick(half, 1, { guarding: true }, d);
    assert.ok(guarded.sp < open.sp);
  });
});

describe('applyWear and durability', () => {
  const blade = { durability_max: 680 };

  test('wear per event, with resisted and env multipliers', () => {
    assert.equal(S.applyWear(blade, { kind: 'weapon_hit' }, R).durability, 679);
    assert.equal(S.applyWear(blade, { kind: 'weapon_hit', resisted: true }, R).durability, 678);
    assert.equal(S.applyWear(blade, { kind: 'weapon_guard', heavy: true }, R).durability, 672);
    let w = blade;
    for (let i = 0; i < 40; i++) w = S.applyWear(w, { kind: 'weapon_hit', env_mult: 3.2 }, R);
    near(w.durability, 552, 1e-6);
  });

  test('low durability damage multiplier', () => {
    assert.equal(S.damageMultFromDurability({ durability_max: 100, durability: 30 }, R), 1);
    assert.equal(S.damageMultFromDurability({ durability_max: 100, durability: 20 }, R), R.durability.low_damage_mult);
  });

  test('zero policy: shatter', () => {
    const r = S.applyWear({ durability_max: 100, durability: 1 }, { kind: 'weapon_hit' }, R, { zero_policy: 'shatter' });
    assert.equal(r.durability, 0);
    assert.equal(r.shattered, true);
  });

  test('zero policy: broken_repairable', () => {
    const r = S.applyWear({ durability_max: 100, durability: 1 }, { kind: 'weapon_hit' }, R, { zero_policy: 'broken_repairable' });
    assert.equal(r.durability, 0);
    assert.equal(r.broken, true);
    assert.equal(r.shattered, undefined);
  });

  test('zero policy by game mode (#315): explore (default) breaks, ironman shatters', () => {
    assert.equal(R.durability.zero_policy, undefined);
    const it = { durability_max: 100, durability: 1 };
    assert.equal(S.zeroPolicy(R), 'broken_repairable');
    assert.deepEqual(S.applyWear(it, { kind: 'weapon_hit' }, R), { durability_max: 100, durability: 0, broken: true });
    assert.equal(S.applyWear(it, { kind: 'weapon_hit' }, R, { mode: 'ironman' }).shattered, true);
    assert.equal(S.applyWear(it, { kind: 'weapon_hit' }, R, { zero_policy: 'shatter' }).shattered, true);   // explicit wins
    assert.throws(() => S.applyWear(it, { kind: 'weapon_hit' }, R, { mode: 'hardcore' }), /zero_policy/);
    const bare = clone(R); delete bare.durability.zero_policy_by_mode;
    assert.throws(() => S.applyWear(it, { kind: 'weapon_hit' }, bare), /zero_policy/);
  });

  test('zero policy can also come from the rules (world pack or save mode)', () => {
    const ironman = clone(R); ironman.durability.zero_policy = 'shatter';
    assert.equal(S.applyWear({ durability_max: 100, durability: 1 }, { kind: 'weapon_hit' }, ironman).shattered, true);
  });

  test('repairItem: broken loses 10 % of durability_max for good; a worn item keeps it', () => {
    const sword = { durability_max: 680, durability: 0, broken: true, base_price_col: 16500 };
    const { item, cost_col } = S.repairItem(sword, R);
    assert.deepEqual(item, { durability_max: 612, durability: 612, base_price_col: 16500 });
    assert.equal(cost_col, Math.round(16500 * 0.15));
    assert.equal(S.repairItem(item, R).item.durability_max, 612);                   // nothing missing, nothing lost
    const worn = S.repairItem({ durability_max: 680, durability: 340, base_price_col: 16500 }, R);
    assert.deepEqual([worn.item.durability_max, worn.item.durability, worn.cost_col], [680, 680, 1238]);
    const shard = { durability_max: 680, durability: 0, shattered: true };
    assert.equal(S.repairItem(shard, R).item, shard);                              // gone for good
  });

  test('indestructible items never wear and keep full damage', () => {
    const key = { item_id: 'item-f080-lift-shaft-key', indestructible: true };
    const r = S.applyWear(key, { kind: 'weapon_hit', env_mult: 100 }, R);
    assert.deepEqual(r, key);
    assert.equal(S.damageMultFromDurability(key, R), 1);
  });

  test('items without durability_max are untouched', () => {
    const soup = { item_id: 'item-f080-hot-spice-soup', weight_kg: 0.4 };
    assert.deepEqual(S.applyWear(soup, { kind: 'armor_hit' }, R), soup);
  });

  test('Arms Blast wear and its gates', () => {
    const hit = { is_skill: false, angle_deg: 10, timing_ms: 120, my_weapon_kg: 1.45, enemy_weapon_kg: 3.0, enemy_weapon_breakable: true };
    assert.equal(S.armsBlastWear(hit, R), 60);
    assert.equal(S.armsBlastWear({ ...hit, enemy_weapon_breakable: false }, R), 0);   // breakable weapons only (#315)
    assert.equal(S.armsBlastWear({ ...hit, angle_deg: 24 }, R), 60);                // 15° + 10° tolerance for web 3D
    assert.equal(R.arms_blast.normal_attacks_only, false);
    assert.equal(S.armsBlastWear({ ...hit, is_skill: true }, R), 60);           // sword skills trigger it by default
    const strict = clone(R); strict.arms_blast.normal_attacks_only = true;
    assert.equal(S.armsBlastWear({ ...hit, is_skill: true }, strict), 0);       // a floor may restrict it
    assert.equal(S.armsBlastWear({ ...hit, angle_deg: 26 }, R), 0);
    assert.equal(S.armsBlastWear({ ...hit, timing_ms: 200 }, R), 0);
  });
});

describe('#315 decisions (2026-12-16): heavy attack, climbing, dodge i-frames', () => {
  const lv1 = (gear = [], statuses = []) => S.deriveStats({ level: 1, gear, statuses }, R);

  test('heavy attack costs 8 + 2.5 × weapon kg: about 11–20 SP, above a normal attack and below a dodge', () => {
    const d = lv1([ironSword]);                                  // light tier: sp_cost_mult 0.85
    const m = d.sp_cost_mult;
    near(S.actionCost('heavy_attack', d, R, { weapon_kg: 1.4 }), (8 + 2.5 * 1.4) * m);
    near(S.actionCost('heavy_attack', d, R, { weapon_kg: 4.8 }), (8 + 2.5 * 4.8) * m);
    for (const kg of [1.2, 2.0, 3.1, 4.8]) {
      const heavy = S.actionCost('heavy_attack', d, R, { weapon_kg: kg }) / m;
      assert.ok(heavy >= 11 && heavy <= 20, `${kg} kg → ${heavy}`);
      assert.ok(heavy > S.actionCost('attack', d, R, { weapon_kg: kg }) / m);
    }
    const st = S.spend(fresh(d), 'heavy_attack', d, R, { weapon_kg: 1.4 });
    assert.equal(st.ok, true);
    near(st.state.sp, d.sp_max - (8 + 2.5 * 1.4) * m);
  });

  test('climbing drains 4.5/s (holding 1/s) with no regen; exhausted on a wall means slide, not death', () => {
    const d = lv1();
    let st = tick(fresh(d), 2, { climbing: 'move' }, d);
    near(st.sp, d.sp_max - 2 * R.stamina.costs.climb_per_s * d.sp_cost_mult, 1e-6);
    assert.equal(st.climbing, 'move');
    const held = tick(fresh(d), 2, { climbing: 'hold' }, d);
    near(held.sp, d.sp_max - 2 * R.stamina.costs.climb_hold_per_s * d.sp_cost_mult, 1e-6);
    // climb until SP runs out: the module reports climbing: false (the floor slides the character down)
    st = tick(fresh(d), 60, { climbing: 'move' }, d);
    assert.equal(st.exhausted, true);
    assert.equal(st.climbing, false);
    assert.ok(st.sp >= 0);
    // paralysis locks climbing too
    assert.equal(tick(fresh(d), 0.1, { climbing: 'move' }, lv1([], ['paralysis'])).climbing, false);
  });

  test('dodge i-frames: light 0.33 s, medium 0.30 s, heavy at least 0.20 s, overloaded cannot dodge', () => {
    const light = lv1([ironSword]);
    near(light.iframe_s, 0.33);
    const medium = S.deriveStats({ level: 1, gear: [ironSword, plate, { slot: 'pack', weight_kg: 4.2 }] }, R);
    assert.equal(medium.load_tier, 'medium');
    near(medium.iframe_s, 0.30);
    const heavy = S.deriveStats({ level: 1, gear: [ironSword, plate, towerShield, potions] }, R);
    assert.equal(heavy.load_tier, 'heavy');
    assert.ok(heavy.iframe_s >= 0.20 && heavy.iframe_s <= 0.33);
    const over = S.deriveStats({ level: 1, gear: [hammer, plate, towerShield, potions, { slot: 'pack', weight_kg: 2 }] }, R);   // 19.8 / 21.5 kg
    assert.equal(over.load_tier, 'overloaded');
    assert.equal(over.iframe_s, 0);
    assert.equal(S.spend(fresh(over), 'dodge', over, R).ok, false);
    assert.equal(S.spend(fresh(over), 'backstep', over, R).ok, false);
    // a rules file without dodge_iframe leaves iframe_s out (older world packs)
    const old = clone(R); delete old.dodge_iframe;
    assert.equal('iframe_s' in S.deriveStats({ level: 1}, old), false);
  });
});
