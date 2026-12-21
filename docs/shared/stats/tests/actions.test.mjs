// node:test suite for the action checks: which action ids spend() takes, explainAction()/canAct(),
// what each status locks, guard break timing from duration_s, and the frame that empties SP.
// Run from the repository root: node --test "docs/shared/stats/tests/*.test.mjs"
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../stats-core.js';

const R = JSON.parse(fs.readFileSync(new URL('../stats-rules.json', import.meta.url), 'utf8'));
const SCHEMA = JSON.parse(fs.readFileSync(new URL('../../../../systems/stats/stats.schema.json', import.meta.url), 'utf8'));
const SCHEMA_ACTIONS = SCHEMA.$defs.action.enum;
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const fresh = (d, sp = d.sp_max) => ({ sp, delay: 0, exhausted: false, exhausted_t: 0 });
const lv1 = (gear = [], statuses = []) => S.deriveStats({ level: 1, gear, statuses }, R);

describe('action ids', () => {
  test('ACTION_IDS is exactly the schema action list; SPEND_ACTIONS is a subset', () => {
    assert.deepEqual([...S.ACTION_IDS].sort(), [...SCHEMA_ACTIONS].sort());
    for (const a of S.SPEND_ACTIONS) assert.ok(SCHEMA_ACTIONS.includes(a), a);
  });

  test('every schema action: spend() either refuses it by throwing or leaves a finite SP', () => {
    const d = lv1();
    for (const id of SCHEMA_ACTIONS) {
      const st = fresh(d, 50);
      if (S.SPEND_ACTIONS.includes(id)) {
        const r = S.spend(st, id, d, R, { weapon_kg: 1.4, hits: 2, raw_damage: 20 });
        assert.equal(r.ok, true, id);
        assert.ok(Number.isFinite(r.state.sp), id);
        assert.ok(Number.isFinite(S.actionCost(id, d, R)), id);
      } else {
        assert.throws(() => S.spend(st, id, d, R), /unsupported action/, id);
        assert.throws(() => S.actionCost(id, d, R), /unsupported action/, id);
      }
    }
  });

  test('a later frame never turns SP into NaN after a refused action', () => {
    const d = lv1();
    let st = fresh(d, 50);
    for (const id of ['move', 'sprint', 'climb', 'item', 'crystal', 'voice']) assert.throws(() => S.spend(st, id, d, R));
    st = S.staminaTick(st, 1 / 60, {}, d, R);
    assert.ok(Number.isFinite(st.sp));
    assert.throws(() => S.staminaTick({ ...st, sp: NaN }, 1 / 60, {}, d, R), /finite/);
  });

  test('a non-finite cost throws instead of being written to SP', () => {
    const d = lv1();
    assert.throws(() => S.spend(fresh(d), 'attack', d, R, { weapon_kg: Infinity }), /finite/);
    assert.throws(() => S.spend(fresh(d), 'guard', { ...d, hp_max: 0 }, R, { raw_damage: 10 }), /finite/);
  });

  test('explainAction takes every schema id and throws on unknown ones', () => {
    const d = lv1();
    for (const id of SCHEMA_ACTIONS) assert.equal(typeof S.explainAction(fresh(d), id, d, R).ok, 'boolean', id);
    assert.throws(() => S.explainAction(fresh(d), 'teleport', d, R), /unknown action/);
  });
});

describe('explainAction / canAct', () => {
  const d = lv1();

  test('reports cost and the SP left, the same numbers spend() writes', () => {
    const st = fresh(d, 50);
    const e = S.explainAction(st, 'dodge', d, R);
    const r = S.spend(st, 'dodge', d, R);
    assert.equal(e.ok, true);
    assert.equal(e.reason, null);
    near(e.cost, 20 * d.sp_cost_mult);
    near(e.sp_after, r.state.sp);
    assert.equal(S.canAct(st, 'dodge', d, R), true);
  });

  test('reasons: locked, exhausted, no_sp, not_enough_sp', () => {
    assert.equal(S.explainAction(fresh(d), 'dodge', { ...d, locks: ['dodge'] }, R).reason, 'locked');
    const ex = { ...fresh(d, 20), exhausted: true, exhausted_t: 1 };
    assert.equal(S.explainAction(ex, 'dodge', d, R).reason, 'exhausted');
    assert.equal(S.explainAction(ex, 'attack', d, R, { weapon_kg: 1 }).ok, true);
    assert.equal(S.explainAction(fresh(d, 0), 'jump', d, R).reason, 'no_sp');
    const strict = { ...R, stamina: { ...R.stamina, require_full_cost: true } };
    const e = S.explainAction(fresh(d, 5), 'dodge', d, strict);
    assert.equal(e.reason, 'not_enough_sp');
    near(e.cost, 20 * d.sp_cost_mult);
  });

  test('a guard that empties SP is flagged as a guard break before it happens', () => {
    const e = S.explainAction(fresh(d, 2), 'guard', d, R, { raw_damage: d.hp_max });
    assert.equal(e.ok, true);
    assert.equal(e.guard_break, true);
    assert.equal(S.spend(fresh(d, 2), 'guard', d, R, { raw_damage: d.hp_max }).state.guard_break, true);
  });

  test('sprint and climb report a per-second cost; at 0 SP (exhaustion on) they wait for exhaustion to end', () => {
    near(S.explainAction(fresh(d), 'sprint', d, R).cost_per_s, R.stamina.costs.sprint_per_s * d.sp_cost_mult);
    assert.equal(S.explainAction(fresh(d), 'sprint', d, R, { in_combat: false }).cost_per_s, 0);
    near(S.explainAction(fresh(d), 'climb', d, R, { climbing: 'hold' }).cost_per_s, R.stamina.costs.climb_hold_per_s * d.sp_cost_mult);
    assert.equal(S.explainAction(fresh(d, 0), 'climb', d, R).reason, 'exhausted');
    assert.equal(S.explainAction(fresh(d, 0), 'sprint', d, R, { in_combat: false }).reason, 'exhausted');   // even a free sprint
    assert.equal(S.explainAction(fresh(d, 0.5), 'sprint', d, R, { in_combat: false }).ok, true);
  });

  test('move, item, crystal and voice only check locks', () => {
    for (const a of ['move', 'item', 'crystal', 'voice']) {
      const e = S.explainAction(fresh(d, 0), a, d, R);
      assert.equal(e.ok, true, a);
      assert.equal(e.cost, null, a);
    }
  });
});

describe('status locks', () => {
  const lockedIn = (status) => {
    const d = lv1([], [status]);
    return S.ACTION_IDS.filter((a) => !S.canAct(fresh(d, 50), a, d, R));
  };

  test('guard_break locks every action except voice (talking)', () => {
    assert.deepEqual(lockedIn('guard_break').sort(), S.ACTION_IDS.filter((a) => a !== 'voice').sort());
  });

  test('paralysis locks everything but voice, including jump and just_parry', () => {
    assert.deepEqual(lockedIn('paralysis').sort(), S.ACTION_IDS.filter((a) => a !== 'voice').sort());
  });

  test('fear_stun: no moving, jumping, sprinting or attacking; guard and just_parry still work', () => {
    const locked = lockedIn('fear_stun');
    for (const a of ['move', 'jump', 'sprint', 'attack', 'heavy_attack', 'skill', 'dodge', 'backstep', 'climb']) assert.ok(locked.includes(a), a);
    for (const a of ['guard', 'just_parry', 'item', 'crystal', 'voice']) assert.ok(!locked.includes(a), a);
  });

  test('just_parry follows guard even when a floor status only lists guard', () => {
    const d = { ...lv1(), locks: ['guard'] };
    assert.equal(S.spend(fresh(d, 50), 'just_parry', d, R).ok, false);
  });

  test('holding sprint during fear_stun costs no SP', () => {
    const d = lv1([], ['fear_stun']);
    let st = fresh(d, 50);
    for (let i = 0; i < 60; i++) st = S.staminaTick(st, 1 / 60, { sprinting: true }, d, R);
    assert.equal(st.sprinting, false);
    assert.ok(st.sp >= 50);
    assert.equal(S.moveSpeed('sprint', d, R), 0);
  });
});

// The floor-side status timer from docs/shared/stats/README.md ("破防與狀態計時"), kept identical here.
function makeStatusTimers(rules) {
  const until = new Map();          // status id -> clock time it ends
  let now = 0;
  return {
    start(id) {
      const fx = rules.status_effects.find((e) => e.id === id);
      if (!fx || fx.duration_s == null) return;              // exhausted and needs are not timed here
      if (fx.stacking === 'ignore' && until.has(id)) return;
      until.set(id, now + fx.duration_s);
    },
    tick(dt) {
      now += dt;
      for (const [id, t] of until) if (now >= t - 1e-9) until.delete(id);
    },
    ids: () => [...until.keys()],
  };
}

describe('guard break timing (floor timer driven by duration_s)', () => {
  const level = 1, gear = [];
  // one frame as the README shows it
  function frame(world, dt, input, guard) {
    if (guard) {
      const r = S.spend(world.st, 'guard', world.d, R, guard);
      if (r.ok) { world.st = r.state; if (world.st.guard_break) world.timers.start('guard_break'); }
    }
    world.timers.tick(dt);
    world.st = S.staminaTick(world.st, dt, input, world.d, R);
    const statuses = [...world.timers.ids(), ...(world.st.exhausted ? ['exhausted'] : [])];
    world.d = S.deriveStats({ level, gear, statuses }, R);
  }
  const start = () => {
    const d = S.deriveStats({ level, gear }, R);
    const world = { st: fresh(d, 3), d, timers: makeStatusTimers(R) };
    frame(world, 0, {}, { raw_damage: d.hp_max });          // the guard that breaks, at t = 0
    return world;
  };
  const allowed = (w) => S.ACTION_IDS.filter((a) => S.canAct(w.st, a, w.d, R));

  test('duration comes from the rules (1.1 s)', () => {
    assert.equal(R.status_effects.find((e) => e.id === 'guard_break').duration_s, 1.1);
  });

  test('t = 0: everything but voice is locked, and exhaustion slows movement', () => {
    const w = start();
    assert.equal(w.st.guard_break, false);                   // the event flag is cleared by the next staminaTick ...
    assert.ok(w.timers.ids().includes('guard_break'));        // ... but the timer caught it the same frame
    assert.deepEqual(allowed(w), ['voice']);
    assert.ok(w.d.locks.includes('jump') && w.d.locks.includes('just_parry'));
    assert.equal(S.spend(w.st, 'just_parry', w.d, R).ok, false);
  });

  test('t = 1.09 s: still locked', () => {
    const w = start();
    for (let i = 0; i < 109; i++) frame(w, 0.01, {});
    assert.ok(w.timers.ids().includes('guard_break'));
    assert.deepEqual(allowed(w), ['voice']);
  });

  test('t = 1.1 s: guard break ends; the exhausted limits still apply', () => {
    const w = start();
    for (let i = 0; i < 110; i++) frame(w, 0.01, {});
    assert.ok(!w.timers.ids().includes('guard_break'));
    assert.equal(w.st.exhausted, true);
    assert.ok(w.d.locks.includes('dodge'));                   // from the exhausted status
    const ok = allowed(w);
    for (const a of ['move', 'guard', 'item', 'crystal', 'voice']) assert.ok(ok.includes(a), a);
    for (const a of ['dodge', 'backstep', 'skill', 'sprint', 'climb']) assert.ok(!ok.includes(a), a);
    near(S.moveSpeed('run', w.d, R), R.base_speed.run_m_s * 0.8);
  });

  test('a second guard break while one is running does not restart it (stacking: ignore)', () => {
    const w = start();
    for (let i = 0; i < 50; i++) frame(w, 0.01, {});
    w.timers.start('guard_break');
    for (let i = 0; i < 60; i++) frame(w, 0.01, {});
    assert.ok(!w.timers.ids().includes('guard_break'));
  });
});

describe('staminaTick: the frame that empties SP', () => {
  const d = lv1();
  for (const [name, input, key] of [['climbing', { climbing: 'move' }, 'climbing'], ['holding on', { climbing: 'hold' }, 'climbing'],
    ['sprinting', { sprinting: true }, 'sprinting']]) {
    test(`${name} stops on that same frame`, () => {
      const next = S.staminaTick({ ...fresh(d), sp: 0.01 }, 1 / 60, input, d, R);
      assert.equal(next.sp, 0);
      assert.equal(next.exhausted, true);
      assert.equal(next[key], false);
    });
  }

  test('one frame earlier it is still allowed', () => {
    const next = S.staminaTick({ ...fresh(d), sp: 5 }, 1 / 60, { climbing: 'move' }, d, R);
    assert.equal(next.climbing, 'move');
  });

  test('exhaustion: false keeps the old behaviour (no exhaustion, climbing continues at 0 SP)', () => {
    const noEx = { ...R, stamina: { ...R.stamina, exhaustion: false } };
    const next = S.staminaTick({ ...fresh(d), sp: 0.01 }, 1 / 60, { climbing: 'move' }, d, noEx);
    assert.equal(next.sp, 0);
    assert.equal(next.exhausted, false);
    assert.equal(next.climbing, 'move');
  });
});

describe('broken main-hand weapon', () => {
  const sword = { slot: 'main_hand', weight_kg: 0.5, durability: 1, durability_max: 10, modifiers: { attack_speed_mult: 1.1 } };
  const bare = lv1();

  test('broken: weight still counts, attack speed is bare-handed, like the same item in the pack', () => {
    const item = S.applyWear(sword, { kind: 'weapon_hit' }, R, { mode: 'explore' });
    assert.equal(item.broken, true);
    const hand = lv1([item]), pack = lv1([{ ...item, slot: 'pack' }]);
    assert.equal(hand.load_kg, 0.5);
    assert.equal(hand.load_kg, pack.load_kg);
    assert.equal(hand.attack_speed_mult, pack.attack_speed_mult);
    assert.equal(hand.attack_speed_mult, bare.attack_speed_mult);
    assert.equal(hand.weapon_str_required, 0);
  });

  test('shattered (ironman): same as broken while the floor still keeps it in the gear list', () => {
    const item = S.applyWear(sword, { kind: 'weapon_hit' }, R, { mode: 'ironman' });
    assert.equal(item.shattered, true);
    const hand = lv1([item]);
    assert.equal(hand.load_kg, 0.5);
    assert.equal(hand.attack_speed_mult, bare.attack_speed_mult);
  });

  test('repaired: the weapon sets attack speed again', () => {
    const whole = lv1([sword]);
    const broken = S.applyWear(sword, { kind: 'weapon_hit' }, R, { mode: 'explore' });
    const { item } = S.repairItem(broken, R);
    assert.equal(item.broken, undefined);
    const fixed = lv1([item]);
    assert.equal(fixed.attack_speed_mult, whole.attack_speed_mult);
    assert.ok(fixed.attack_speed_mult > bare.attack_speed_mult);
    assert.equal(fixed.weapon_str_required, whole.weapon_str_required);
  });
});

describe('preview contract at 0 SP (explainAction agrees with what spend / staminaTick then do)', () => {
  // exhaustion on: SP 0 normally comes with exhausted; exhaustion off (legacy floors): SP 0, never exhausted
  const modes = [
    ['exhaustion on, exhausted', R, { sp: 0, delay: 0, exhausted: true, exhausted_t: 2 }],
    ['exhaustion on, not yet flagged', R, { sp: 0, delay: 0, exhausted: false, exhausted_t: 0 }],
    ['exhaustion off', { ...R, stamina: { ...R.stamina, exhaustion: false } }, { sp: 0, delay: 0, exhausted: false, exhausted_t: 0 }],
  ];
  const ctx = { weapon_kg: 1.4, hits: 2, raw_damage: 20 };
  for (const [name, rules, st] of modes) {
    const d = S.deriveStats({ level: 1 }, rules);
    for (const a of S.ACTION_IDS) {
      test(`${name}: ${a}`, () => {
        const e = S.explainAction(st, a, d, rules, { ...ctx, climbing: 'move' });
        if (S.SPEND_ACTIONS.includes(a)) {
          assert.equal(S.spend(st, a, d, rules, ctx).ok, e.ok);
          if (a !== 'guard') assert.equal(e.ok, false);                       // a paid action never starts at 0 SP
          else assert.equal(e.ok, true);                                      // a guard at 0 SP is a Guard Break
        } else if (a === 'sprint' || a === 'climb') {
          const input = a === 'sprint' ? { sprinting: true } : { climbing: 'move' };
          const next = S.staminaTick(st, 1 / 60, input, d, rules);
          assert.equal(Boolean(a === 'sprint' ? next.sprinting : next.climbing), e.ok);
        } else {
          assert.equal(e.ok, true);                                           // move, item, crystal, voice cost nothing
        }
      });
    }
  }

  test('reason at 0 SP while exhausted: exhausted for what the exhausted status locks, no_sp for other paid actions', () => {
    const [, rules, st] = modes[0];
    const d = S.deriveStats({ level: 1 }, rules);
    for (const a of ['dodge', 'backstep', 'skill', 'sprint', 'climb']) assert.equal(S.explainAction(st, a, d, rules).reason, 'exhausted', a);
    for (const a of ['attack', 'heavy_attack', 'jump', 'just_parry']) assert.equal(S.explainAction(st, a, d, rules, ctx).reason, 'no_sp', a);
  });
});

describe('bad inputs never refund or poison SP', () => {
  const d = lv1();
  const st = Object.freeze(fresh(d, 50));
  for (const [a, c] of [['attack', { weapon_kg: -10 }], ['heavy_attack', { weapon_kg: NaN }], ['skill', { hits: -5 }], ['skill', { hits: 0 }],
    ['skill', { hits: 1.5 }], ['guard', { raw_damage: -10000 }], ['guard', { raw_damage: Infinity }]]) {
    test(`${a} ${JSON.stringify(c)} throws and leaves the state alone`, () => {
      assert.throws(() => S.spend(st, a, d, R, c), /ctx\./);
      assert.throws(() => S.explainAction(st, a, d, R, c), /ctx\./);
      assert.equal(st.sp, 50);
    });
  }

  test('omitted fields keep their defaults; just parry still refunds 10', () => {
    near(S.spend(st, 'attack', d, R).state.sp, 50 - 2 * d.sp_cost_mult);
    near(S.spend(st, 'skill', d, R).state.sp, 50 - 9 * d.sp_cost_mult);
    near(S.spend(st, 'just_parry', d, R).state.sp, 60);
    assert.equal(S.spend(st, 'attack', d, R, { weapon_kg: 0 }).ok, true);
  });

  test('staminaTick: dt must be finite and >= 0; 0 is a paused frame', () => {
    for (const dt of [NaN, -1, Infinity, -Infinity]) assert.throws(() => S.staminaTick(st, dt, { sprinting: true }, d, R), /dt/, String(dt));
    assert.equal(S.staminaTick(st, 0, { sprinting: true }, d, R).sp, 50);
    near(S.staminaTick(st, 1 / 60, { sprinting: true }, d, R).sp, 50 - 8 * d.sp_cost_mult / 60);
  });

  test('a large dt is not capped but stays in range', () => {
    const next = S.staminaTick(st, 3600, { sprinting: true }, d, R);
    assert.equal(next.sp, 0);
    assert.equal(next.exhausted, true);
    const rested = S.staminaTick({ ...st, sp: 1 }, 3600, {}, d, R);
    assert.ok(rested.sp <= d.sp_max && Number.isFinite(rested.sp));
  });
});

describe('sprint rate overrides are checked in one place', () => {
  const d = lv1();
  const st = Object.freeze(fresh(d, 50));
  for (const rate of [-1, NaN, Infinity, -Infinity]) {
    for (const dt of [0, 1 / 60]) {
      test(`out-of-combat rate ${rate}, dt ${dt.toFixed(3)}: preview and tick both throw`, () => {
        const input = { sprinting: true, in_combat: false, sprint_out_of_combat_per_s: rate };
        assert.throws(() => S.staminaTick(st, dt, input, d, R), /sprint rate/);
        assert.throws(() => S.explainAction(st, 'sprint', d, R, input), /sprint rate/);
        assert.throws(() => S.canAct(st, 'sprint', d, R, input), /sprint rate/);
      });
    }
  }
  for (const rate of [0, 8]) {
    for (const dt of [0, 1 / 60]) {
      test(`out-of-combat rate ${rate}, dt ${dt.toFixed(3)}: allowed, SP stays finite`, () => {
        const input = { sprinting: true, in_combat: false, sprint_out_of_combat_per_s: rate };
        const next = S.staminaTick(st, dt, input, d, R);
        assert.ok(Number.isFinite(next.sp));
        assert.equal(next.sprinting, true);
        assert.equal(S.explainAction(st, 'sprint', d, R, input).ok, true);
        near(S.explainAction(st, 'sprint', d, R, input).cost_per_s, rate * d.sp_cost_mult);
        if (rate === 8) near(next.sp, 50 - 8 * d.sp_cost_mult * dt);
      });
    }
  }
  test('a bad out-of-combat override is ignored in combat, and still checked when sprint is blocked', () => {
    const bad = { sprinting: true, in_combat: true, sprint_out_of_combat_per_s: NaN };
    assert.ok(Number.isFinite(S.staminaTick(st, 1 / 60, bad, d, R).sp));
    const locked = lv1([], ['paralysis']);
    assert.throws(() => S.staminaTick(st, 1 / 60, { ...bad, in_combat: false }, locked, R), /sprint rate/);
  });
});

describe('SP 0 not yet marked exhausted (new character, loaded save, SP set from outside)', () => {
  const noEx = { ...R, stamina: { ...R.stamina, exhaustion: false } };
  for (const [mode, rules] of [['exhaustion on', R], ['exhaustion off', noEx]]) {
    const d = S.deriveStats({ level: 1 }, rules);
    for (const in_combat of [true, false]) for (const delay of [0, 0.5]) for (const dt of [0, 1 / 60]) {
      for (const [a, input] of [['sprint', { sprinting: true }], ['climb', { climbing: 'move' }], ['climb', { climbing: 'hold' }]]) {
        const label = `${mode}, ${in_combat ? 'combat' : 'no combat'}, delay ${delay}, dt ${dt.toFixed(3)}: ${a} ${input.climbing ?? ''}`;
        test(label, () => {
          const st = { sp: 0, delay, exhausted: false, exhausted_t: 0 };
          const ctx = { in_combat, climbing: input.climbing };
          const e = S.explainAction(st, a, d, rules, ctx);
          const next = S.staminaTick(st, dt, { ...input, in_combat }, d, rules);
          assert.equal(Boolean(a === 'sprint' ? next.sprinting : next.climbing), e.ok);
          if (mode === 'exhaustion on') {
            assert.equal(e.reason, 'exhausted');
            assert.equal(next.exhausted, true);
          }
        });
      }
    }
  }
  test('a little SP left: the preview says it can start, the frame that empties it stops it', () => {
    const d = lv1();
    const st = { sp: 0.01, delay: 0, exhausted: false, exhausted_t: 0 };
    assert.equal(S.explainAction(st, 'climb', d, R).ok, true);
    assert.equal(S.staminaTick(st, 1 / 60, { climbing: 'move' }, d, R).climbing, false);
  });
});

describe('refusal reasons once exhausted is back in statuses (as the README timer does)', () => {
  const EX = ['sprint', 'climb', 'dodge', 'backstep', 'skill'];
  const afterAttack = (gear = [], extra = []) => {
    const d0 = S.deriveStats({ level: 1, gear }, R);
    let st = S.spend({ sp: 1, delay: 0, exhausted: false, exhausted_t: 0 }, 'attack', d0, R).state;
    st = S.staminaTick(st, 1 / 60, {}, d0, R);
    assert.equal(st.exhausted, true);
    return { st, d: S.deriveStats({ level: 1, gear, statuses: [...extra, 'exhausted'] }, R) };
  };

  test('only exhausted: the reason is exhausted, with or without the status in statuses', () => {
    const { st, d } = afterAttack();
    const bare = lv1();
    for (const a of EX) {
      assert.equal(S.explainAction(st, a, d, R).reason, 'exhausted', a);
      assert.deepEqual(S.explainAction(st, a, d, R).locked_by, ['exhausted'], a);
      assert.equal(S.explainAction(st, a, bare, R).reason, 'exhausted', a);
    }
    assert.deepEqual(d.lock_sources.dodge, ['exhausted']);
  });

  test('exhausted and guard break: locked, and locked_by names both', () => {
    const { st, d } = afterAttack([], ['guard_break']);
    for (const a of EX) {
      const e = S.explainAction(st, a, d, R);
      assert.equal(e.reason, 'locked', a);
      assert.ok(e.locked_by.includes('guard_break') && e.locked_by.includes('exhausted'), a);
    }
  });

  test('exhausted and overloaded: dodge is locked by the load as well', () => {
    const anvil = { slot: 'pack', weight_kg: 21 };           // Lv.1 capacity 20 + 0.15 x 10 = 21.5 kg -> overloaded
    const { st, d } = afterAttack([anvil]);
    assert.equal(d.load_tier, 'overloaded');
    const e = S.explainAction(st, 'dodge', d, R);
    assert.equal(e.reason, 'locked');
    assert.deepEqual(e.locked_by.sort(), ['exhausted', 'load:overloaded']);
    assert.equal(S.explainAction(st, 'skill', d, R).reason, 'exhausted');   // the load does not lock sword skills
  });

  test('a hand-built d without lock_sources still works (reported as locks)', () => {
    const d = { ...lv1(), locks: ['dodge'] };
    delete d.lock_sources;
    assert.deepEqual(S.explainAction(fresh(d), 'dodge', d, R).locked_by, ['locks']);
  });
});

describe('RFC excerpt', () => {
  test('the staminaTick excerpt in RFC-0010 is the module code, word for word', () => {
    const lf = (t) => t.replace(/\r\n/g, '\n');
    const core = lf(fs.readFileSync(new URL('../stats-core.js', import.meta.url), 'utf8'));
    const rfc = lf(fs.readFileSync(new URL('../../../../rfcs/0010-character-stats-and-stamina.md', import.meta.url), 'utf8'));
    for (const name of ['checkDerived', 'syncExhaustion', 'sprintRate', 'continuousCost', 'staminaTick']) {
      const m = core.match(new RegExp(`\\n(?:export )?function ${name}\\(.*?\\n}\\n`, 's'));
      assert.ok(m, name);
      assert.ok(rfc.includes(m[0].trim()), `${name} in the RFC differs from stats-core.js`);
    }
  });
});

describe('d.locks decides; missing or empty lock_sources never let a locked action through', () => {
  const base = lv1();
  const st = Object.freeze(fresh(base, 50));
  const variants = (lock, real) => [
    ['no lock_sources', (() => { const d = { ...base, locks: [lock] }; delete d.lock_sources; return d; })()],
    ['empty sources', { ...base, locks: [lock], lock_sources: { [lock]: [] } }],
    ['real sources', { ...base, locks: [lock], lock_sources: { [lock]: [real] } }],
  ];
  // [locked id, action checked, a real source name]
  for (const [lock, action, real] of [['dodge', 'dodge', 'paralysis'], ['guard', 'just_parry', 'guard_break'],
    ['move', 'sprint', 'fear_stun'], ['climb', 'climb', 'paralysis']]) {
    for (const [name, d] of variants(lock, real)) {
      test(`${lock} locked, ${name}: ${action} is refused`, () => {
        const e = S.explainAction(st, action, d, R);
        assert.equal(e.ok, false);
        assert.equal(e.reason, 'locked');
        assert.deepEqual(e.locked_by, name === 'real sources' ? [real] : ['locks']);
        if (S.SPEND_ACTIONS.includes(action)) {
          const r = S.spend(st, action, d, R);
          assert.equal(r.ok, false);
          assert.equal(r.state.sp, 50);
        } else {
          const next = S.staminaTick(st, 1 / 60, action === 'sprint' ? { sprinting: true } : { climbing: 'move' }, d, R);
          assert.equal(action === 'sprint' ? next.sprinting : next.climbing, false);
        }
      });
    }
  }
  test('sources for an action that is not in d.locks do not lock it', () => {
    const d = { ...base, locks: [], lock_sources: { dodge: ['paralysis'] } };
    assert.equal(S.explainAction(st, 'dodge', d, R).ok, true);
  });
});

describe('locked_by also names exhaustion when other locks win the reason', () => {
  const anvil = { slot: 'pack', weight_kg: 21 };
  const cases = [['load:overloaded', [anvil], []], ['guard_break', [], ['guard_break']], ['fear_stun', [], ['fear_stun']]];
  for (const [src, gear, statuses] of cases) {
    const reps = {
      'exhausted only in the stamina state': [{ sp: 0, delay: 1.6, exhausted: true, exhausted_t: 2 }, statuses],
      'exhausted also in statuses': [{ sp: 0, delay: 1.6, exhausted: true, exhausted_t: 2 }, [...statuses, 'exhausted']],
      'loaded save, SP 0 not yet marked': [{ sp: 0, delay: 0, exhausted: false, exhausted_t: 0 }, statuses],
    };
    for (const [rep, [st, sts]] of Object.entries(reps)) {
      test(`${src}, ${rep}: dodge is locked by both`, () => {
        const d = S.deriveStats({ level: 1, gear, statuses: sts }, R);
        const e = S.explainAction(st, 'dodge', d, R);
        assert.equal(e.reason, 'locked');
        assert.deepEqual([...e.locked_by].sort(), [src, 'exhausted'].sort());
      });
    }
  }
  test('straight from the API: overloaded, an attack empties SP, dodge lists both', () => {
    const d = S.deriveStats({ level: 1, gear: [anvil] }, R);
    const empty = S.spend({ sp: 1, delay: 0, exhausted: false, exhausted_t: 0 }, 'attack', d, R).state;
    assert.deepEqual(S.explainAction(empty, 'dodge', d, R).locked_by.sort(), ['exhausted', 'load:overloaded']);
    assert.equal(S.explainAction(empty, 'skill', d, R).reason, 'exhausted');   // the load does not lock skills
    assert.deepEqual(S.explainAction(empty, 'skill', d, R).locked_by, ['exhausted']);
  });
});

describe('per-second cost overflow (finite rate x sp_cost_mult)', () => {
  const heavy = S.deriveStats({ level: 1, gear: [{ slot: 'pack', weight_kg: 14 }] }, R);
  const st = Object.freeze(fresh(heavy, 50));
  test('heavy load (x1.25) times Number.MAX_VALUE: preview, canAct and tick all throw', () => {
    assert.equal(heavy.load_tier, 'heavy');
    const ctx = { sprinting: true, in_combat: false, sprint_out_of_combat_per_s: Number.MAX_VALUE };
    for (const dt of [0, 1 / 60]) assert.throws(() => S.staminaTick(st, dt, ctx, heavy, R), /not a finite number/);
    assert.throws(() => S.explainAction(st, 'sprint', heavy, R, ctx), /not a finite number/);
    assert.throws(() => S.canAct(st, 'sprint', heavy, R, ctx), /not a finite number/);
  });
  test('climb with a non-finite sp_cost_mult throws too', () => {
    const d = { ...heavy, sp_cost_mult: Infinity };
    assert.throws(() => S.staminaTick(st, 0, { climbing: 'move' }, d, R), /climb cost per second/);
    assert.throws(() => S.explainAction(st, 'climb', d, R), /climb cost per second/);
  });
  test('legal rates on the heavy load still work; unused in-combat override still ignored', () => {
    for (const rate of [0, 8]) {
      const ctx = { sprinting: true, in_combat: false, sprint_out_of_combat_per_s: rate };
      near(S.explainAction(st, 'sprint', heavy, R, ctx).cost_per_s, rate * 1.25);
      near(S.staminaTick(st, 1 / 60, ctx, heavy, R).sp, rate ? 50 - rate * 1.25 / 60 : 50 + heavy.sp_regen_per_s / 60);
    }
    const inCombat = { sprinting: true, in_combat: true, sprint_out_of_combat_per_s: Number.MAX_VALUE };
    assert.ok(Number.isFinite(S.staminaTick(st, 1 / 60, inCombat, heavy, R).sp));
  });
});

describe('deriveStats clamps totals: gear, statuses and breakage can never make an impossible value', () => {
  const st = Object.freeze(fresh(lv1(), 50));
  const acc = (modifiers, extra = {}) => ({ slot: 'accessory', weight_kg: 1, durability_max: 100, modifiers, ...extra });
  const guardNeverRefunds = (d) => {
    for (const raw_damage of [0, 1, 10, 1000]) {
      const r = S.spend(st, 'guard', d, R, { raw_damage });
      assert.ok(r.state.sp <= 50, `guard at raw_damage ${raw_damage} gave ${r.state.sp}`);
    }
  };

  for (const [name, gear, hp] of [
    ['+0.5 HP (rounded)', [acc({ hp_max_add: 0.5 })], 343],
    ['-342 HP', [acc({ hp_max_add: -342 })], 1],
    ['-350 HP on one item', [acc({ hp_max_add: -350 })], 1],
    ['-350 HP over two items', [acc({ hp_max_add: -175 }), acc({ hp_max_add: -175 })], 1],
  ]) {
    test(`HP max: ${name} -> ${hp}, and a normal guard never refunds`, () => {
      const d = lv1(gear);
      assert.equal(d.hp_max, hp);
      assert.ok(Number.isInteger(d.hp_max));
      guardNeverRefunds(d);
      near(S.spend(st, 'just_parry', d, R).state.sp, 60);   // the designed refund stays
    });
  }

  const bag = { slot: 'pack', weight_kg: 25 };
  for (const [name, mods] of [['-21 kg', [-21]], ['-21.5 kg', [-21.5]], ['-22 kg', [-22]], ['-8, -8, -6 kg', [-8, -8, -6]]]) {
    test(`carry capacity ${name}: still over the cap, dodge and sprint stay locked, ratio finite`, () => {
      const d = lv1([...mods.map((c) => acc({ carry_kg: c })), bag]);
      assert.ok(d.carry_capacity_kg >= R.carry.min_kg);
      assert.ok(Number.isFinite(d.load_ratio));
      assert.equal(d.load_tier, 'over_cap');
      assert.equal(S.canAct(st, 'dodge', d, R), false);
      assert.equal(S.staminaTick(st, 1 / 60, { sprinting: true }, d, R).sprinting, false);
    });
  }

  test('zero capacity and nothing carried: ratio 0, light, finite', () => {
    const d = S.deriveStats({ level: 1, gear: [{ slot: 'accessory', weight_kg: 0, modifiers: { carry_kg: -21.5 } }] }, R);
    assert.equal(d.load_ratio, 0);
    assert.equal(d.load_tier, 'light');
  });

  test('a lower capacity never moves the load tier down', () => {
    const order = Object.fromEntries(R.load_tiers.map((t, i) => [t.id, i]));
    let prev = -1;
    for (let c = 30; c >= -60; c -= 0.5) {
      const tier = order[lv1([acc({ carry_kg: c }), bag]).load_tier];
      assert.ok(tier >= prev, `carry_kg ${c}`);
      prev = tier;
    }
  });

  test('through the real API: a shield bonus breaks, HP and capacity stay legal, dodge stays locked', () => {
    const ring = acc({ hp_max_add: -600, carry_kg: -38 });
    const shield = { slot: 'off_hand', weight_kg: 0, durability: 0.001, durability_max: 10, modifiers: { hp_max_add: 350, carry_kg: 21 } };
    const before = lv1([ring, shield, { slot: 'pack', weight_kg: 25 }]);
    assert.equal(before.hp_max, 92);
    const broken = S.applyWear(shield, { kind: 'shield_guard' }, R, { mode: 'explore' });
    assert.equal(broken.broken, true);
    const after = lv1([ring, broken, { slot: 'pack', weight_kg: 25 }]);
    assert.equal(after.hp_max, 1);
    assert.equal(after.carry_capacity_kg, R.carry.min_kg);
    assert.equal(after.load_tier, 'over_cap');
    assert.equal(S.canAct(st, 'dodge', after, R), false);
    guardNeverRefunds(after);
  });

  test('random gear and statuses (seeded): every output is legal', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const num = (lo, hi) => lo + (hi - lo) * rnd();
    const statusIds = R.status_effects.map((e) => e.id);
    for (let i = 0; i < 400; i++) {
      const gear = Array.from({ length: Math.floor(num(0, 5)) }, () => ({
        slot: ['accessory', 'pack', 'off_hand', 'coat_armor'][Math.floor(num(0, 4))], weight_kg: num(0, 20),
        broken: rnd() < 0.2,
        modifiers: { hp_max_add: Math.round(num(-2000, 500)), carry_kg: num(-60, 20), str: Math.round(num(-200, 50)),
          agi: Math.round(num(-200, 50)), sp_max_mult: num(0, 2), sp_cost_mult: num(0, 2), move_mult: num(0, 2) },
      }));
      const statuses = statusIds.filter(() => rnd() < 0.15);
      const d = S.deriveStats({ level: 1 + Math.floor(num(0, 100)), gear, statuses }, R);
      for (const [k, v] of Object.entries(d)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k} = ${v}`);
      assert.ok(Number.isInteger(d.hp_max) && d.hp_max >= 1);
      assert.ok(Number.isInteger(d.sp_max) && d.sp_max >= 1);
      assert.ok(d.carry_capacity_kg >= R.carry.min_kg && d.str >= 0 && d.agi >= 0);
      assert.ok(d.sp_cost_mult >= 0 && d.move_mult >= 0 && d.sp_regen_per_s >= 0);
      if (!d.locks.includes('guard')) {
        const r = S.spend({ sp: 50, delay: 0, exhausted: false, exhausted_t: 0 }, 'guard', d, R, { raw_damage: num(0, 5000) });
        assert.ok(r.state.sp <= 50);
      }
    }
  });

  test('a non-finite weight or modifier throws instead of producing NaN', () => {
    assert.throws(() => lv1([{ slot: 'pack', weight_kg: Infinity }]), /deriveStats/);
    assert.throws(() => lv1([acc({ hp_max_add: NaN })]), /deriveStats/);
  });
});

describe('hand-built derived stats', () => {
  const st = Object.freeze(fresh(lv1(), 50));
  test('without locks: a clear error, not a TypeError', () => {
    const d = { ...lv1() }; delete d.locks;
    assert.throws(() => S.explainAction(st, 'dodge', d, R), /d\.locks is missing/);
    assert.throws(() => S.spend(st, 'dodge', d, R), /d\.locks is missing/);
    assert.throws(() => S.staminaTick(st, 1 / 60, {}, d, R), /d\.locks is missing/);
    assert.throws(() => S.moveSpeed('run', d, R), /d\.locks is missing/);
  });
  test('HP max 0 or below: guard throws', () => {
    for (const hp_max of [0, -8]) assert.throws(() => S.spend(st, 'guard', { ...lv1(), hp_max }, R, { raw_damage: 10 }), /hp_max/);
  });
  test('a negative sp_cost_mult: paid actions throw instead of refunding; just parry still refunds', () => {
    const d = { ...lv1(), sp_cost_mult: -1 };
    assert.throws(() => S.spend(st, 'dodge', d, R), /only just_parry may refund/);
    near(S.spend(st, 'just_parry', d, R).state.sp, 60);
  });
});

describe('load is counted in whole grams: order never matters, tier boundaries are exact', () => {
  const pack = (weight_kg) => ({ slot: 'pack', weight_kg });
  const perms = (a) => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
  const sig = (d) => JSON.stringify([d.load_kg, d.load_tier, d.iframe_s, [...d.locks].sort()]);

  test('Lv.21, 23.4 kg of 26 kg: all 6 orders give heavy', () => {
    const results = new Set(perms([0.35, 1.05, 22]).map((g) => sig(S.deriveStats({ level: 21, gear: g.map(pack) }, R))));
    assert.equal(results.size, 1);
    assert.equal(S.deriveStats({ level: 21, gear: [0.35, 22, 1.05].map(pack) }, R).load_tier, 'heavy');
  });

  test('Lv.48, six items summing to exactly 90% (28.8 of 32 kg): all 720 orders give heavy, dodge allowed', () => {
    const items = [0.35, 1.05, 2.2, 3.3, 7.1, 14.8];
    const all = perms(items);
    assert.equal(all.length, 720);
    const results = new Set(all.map((g) => sig(S.deriveStats({ level: 48, gear: g.map(pack) }, R))));
    assert.equal(results.size, 1);
    const d = S.deriveStats({ level: 48, gear: items.map(pack) }, R);
    assert.equal(d.carry_capacity_kg, 32);
    assert.equal(d.load_tier, 'heavy');
    assert.equal(S.canAct(fresh(d), 'dodge', d, R), true);
  });

  test('Lv.12, 21.51 kg of 23.9 kg is exactly 90%: heavy, not overloaded', () => {
    const d = S.deriveStats({ level: 12, gear: [pack(21.51)] }, R);
    assert.equal(d.load_tier, 'heavy');
    assert.ok(d.iframe_s > 0);
  });

  test('every level 1-135, every boundary: exactly on it stays, 1 g over moves up, also when split over 3 items', () => {
    const order = R.load_tiers.map((t) => t.id);
    let checked = 0;
    for (let level = 1; level <= 135; level++) {
      const capG = Math.round(S.deriveStats({ level }, R).carry_capacity_kg * 1000);
      R.load_tiers.slice(0, -1).forEach((t, i) => {
        const edgeG = Math.floor(t.max_ratio * capG + 1e-6);
        for (const [g, want] of [[edgeG - 1, i], [edgeG, i], [edgeG + 1, i + 1]]) {
          const a = Math.floor(g / 3), b = Math.floor(g / 3), c = g - a - b;
          for (const gear of [[pack(g / 1000)], [pack(a / 1000), pack(b / 1000), pack(c / 1000)]]) {
            const tier = S.deriveStats({ level, gear }, R).load_tier;
            assert.ok(order.indexOf(tier) === want || (g === edgeG - 1 && order.indexOf(tier) <= want), `Lv.${level} ${g} g: ${tier}`);
            checked++;
          }
        }
      });
    }
    assert.ok(checked >= 135 * 4 * 3 * 2);
  });
});

describe('zero-weight weapons and overflow', () => {
  const zero = (modifiers = {}) => ({ slot: 'main_hand', weight_kg: 0, durability: 2, durability_max: 2, modifiers });
  test('a 0 kg main hand counts as 1 g: attack speed stays finite and in range', () => {
    for (const gear of [[zero()], [zero({ attack_speed_mult: 0 })], [zero(), { slot: 'accessory', weight_kg: 0, modifiers: { attack_speed_mult: 0 } }]]) {
      const a = lv1(gear).attack_speed_mult;
      assert.ok(a >= R.attack_speed.min && a <= R.attack_speed.max, String(a));
    }
    assert.equal(lv1([zero()]).attack_speed_mult, R.attack_speed.max);
    assert.equal(lv1([zero({ attack_speed_mult: 0 })]).attack_speed_mult, R.attack_speed.min);
  });
  test('broken and then repaired: both derive', () => {
    const broken = S.applyWear(zero({ attack_speed_mult: 0 }), { kind: 'weapon_guard', heavy: true, env_mult: 100 }, R, { mode: 'explore' });
    assert.equal(broken.broken, true);
    assert.ok(Number.isFinite(lv1([broken]).attack_speed_mult));
    const { item } = S.repairItem(broken, R);
    assert.equal(lv1([item]).attack_speed_mult, R.attack_speed.min);
  });
  test('Arms Blast with 0 kg weapons on either or both sides: a finite whole number', () => {
    const hit = { angle_deg: 0, timing_ms: 0, is_skill: false, enemy_weapon_breakable: true };
    for (const [my, en] of [[0, 0], [0, 2], [2, 0]]) {
      const w = S.armsBlastWear({ ...hit, my_weapon_kg: my, enemy_weapon_kg: en }, R);
      assert.ok(Number.isInteger(w) && w >= 0, `${my}/${en}: ${w}`);
    }
  });
  test('finite modifiers that overflow a total: a clear error that names the field', () => {
    assert.throws(() => lv1([{ slot: 'accessory', weight_kg: 0, modifiers: { sp_max_mult: 1e308 } }, { slot: 'accessory', weight_kg: 0, modifiers: { sp_max_mult: 1e308 } }]), /deriveStats: sp_max = Infinity .*overflows/);
  });
});

describe('carry.min_kg that is not 1 kg', () => {
  for (const min_kg of [0.004, 0.015, 0.125, 0.01, 1]) {
    test(`min_kg ${min_kg}: capacity is > 0 and never below min_kg`, () => {
      const rules = { ...R, carry: { ...R.carry, min_kg } };
      const d = S.deriveStats({ level: 1, gear: [{ slot: 'accessory', weight_kg: 1, modifiers: { carry_kg: -22 } }, { slot: 'pack', weight_kg: 5 }] }, rules);
      assert.ok(d.carry_capacity_kg > 0 && d.carry_capacity_kg >= min_kg, String(d.carry_capacity_kg));
      assert.ok(Number.isFinite(d.load_ratio));
      assert.equal(d.load_tier, 'over_cap');
    });
  }
});
