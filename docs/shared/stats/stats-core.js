// docs/shared/stats/stats-core.js — reference implementation (pure logic, no rendering, no DOM)
// All numbers come from `rules`: docs/shared/stats/stats-rules.json, generated from
// systems/stats/stats-rules.yaml by scripts/build_stats_rules.py. Functions never mutate inputs.

// Every action id in stats.schema.json $defs/action (shared with the key-binding RFC).
export const ACTION_IDS = Object.freeze(['move', 'sprint', 'dodge', 'backstep', 'jump', 'attack', 'heavy_attack', 'skill',
  'guard', 'just_parry', 'climb', 'item', 'crystal', 'voice']);
// One-off actions with a fixed SP cost: actionCost() and spend() take only these.
// sprint and climb drain per second through staminaTick(); move, item, crystal and voice cost no SP.
export const SPEND_ACTIONS = Object.freeze(['attack', 'heavy_attack', 'skill', 'guard', 'just_parry', 'dodge', 'backstep', 'jump']);

export const hpMax = (L) => Math.round(342 + (L - 1) * 128.356 + Math.pow(L - 1, 1.52) * 5.8);   // CORE_MECHANICS §2 (#444)
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// Weights are counted in whole grams, so a sum never depends on the order of the gear list and a tier boundary is exact.
// Compare in kg so multiplication cannot move a value just below a half gram onto it.
// Beyond the range where whole + 0.5 is representable, use the scaled value directly.
const grams = (kg) => {
  const scaled = kg * 1000;
  const whole = Math.floor(scaled);
  if (!Number.isFinite(scaled) || Math.abs(whole) >= 2 ** 52) return Math.round(scaled);
  return kg >= (whole + 0.5) / 1000 ? whole + 1 : whole;
};
// a weight used as a divisor (weapon factor, Arms Blast ratio) is at least 1 g, so a 0 kg item never divides by zero
const MIN_DIVISOR_KG = 0.001;

export function strRequired(item, rules) {
  if (item.str_required != null) return item.str_required;
  // in whole numbers (grams x thousandths of the coefficient), then rounded up: 1.6 kg x 6 x 5 is exactly 48, where
  // the float product 48.00000000000001 would round up to 49 and charge a character who meets it the under-STR penalty
  const k = rules.attack_speed.str_req_per_kg_per_act;
  const scaled = k * 1000;
  const whole = Math.floor(scaled);
  // Compare in the original units to avoid rounding the scaled value twice.
  const kMilli = Number.isFinite(scaled) && Math.abs(whole) < 2 ** 52
    ? whole + (k >= (whole + 0.5) / 1000 ? 1 : 0)
    : Math.round(scaled);
  const n = grams(item.weight_kg) * kMilli * (item.strata_act || 1);   // STR x 1,000,000
  return Math.floor((n + 999999) / 1000000);
}

// needs (satiety / rest, 0–100) become ordinary status effects, so floors only deal with one list
function needStatuses(needs, rules) {
  const out = [];
  for (const t of rules.needs.thresholds) if ((needs?.[t.gauge] ?? 100) < t.below) out.push(t.status);
  return out;
}

export function deriveStats(input, rules) {
  if ('str' in input || 'agi' in input) throw new Error('deriveStats: there are no free STR/AGI points (#444); they grow with level. Use gear or status modifiers for bonuses.');
  const { level, gear = [], statuses = [], needs } = input;
  const R = rules, A = R.attack_speed, S = R.stamina;
  const ids = [...statuses, ...needStatuses(needs, R)];
  const fx = ids.map((id) => R.status_effects.find((e) => e.id === id)).filter(Boolean);
  // Broken or shattered gear gives no stat or skill bonus (#315 decision 2); its weight still counts below.
  const working = gear.filter((g) => !g.broken && !g.shattered);
  const mods = [...working.map((g) => g.modifiers || {}), ...fx.map((e) => e.modifiers || {})];
  const mul = (k) => mods.reduce((m, o) => m * (o[k] ?? 1), 1);
  const add = (k) => mods.reduce((s, o) => s + (o[k] ?? 0), 0);
  // STR / AGI bonuses (thousandths of a point) and carry_kg (grams) are summed as whole numbers, so the order of the
  // gear list can never change a total: 0.10 + 2.05 + 2.15 kg is 4,300 g in any order.
  const addFixed = (k, per) => mods.reduce((s, o) => {
    const x = o[k] ?? 0, scaled = x * per, whole = Math.floor(scaled);
    // Compare in original units to avoid rounding up to a half during multiplication.
    if (!Number.isFinite(scaled) || Math.abs(whole) >= 2 ** 52) return s + Math.round(scaled);
    return s + (x >= (whole + 0.5) / per ? whole + 1 : whole);
  }, 0);

  const B = R.attributes;                                   // grows automatically with level (#444), no free points
  // Totals are clamped where they are made, so no mix of gear, statuses or breakage can produce an impossible value
  // (negative HP or capacity, a cost multiplier that refunds, a ratio that is not a number).
  const strMilli = Math.max(0, (B.base_str + Math.floor(B.str_per_level * (level - 1))) * 1000 + addFixed('str', 1000));
  const STR = strMilli / 1000;
  const AGI = Math.max(0, (B.base_agi + Math.floor(B.agi_per_level * (level - 1))) * 1000 + addFixed('agi', 1000)) / 1000;
  // capacity never drops below carry.min_kg (rounded up to a whole gram): a lower capacity can only raise the load ratio,
  // never unlock dodge or sprint
  // the raw capacity is an exact whole number of milligrams (g per STR x thousandths of STR), rounded half-up once
  const capMg = (grams(R.carry.base_kg) + addFixed('carry_kg', 1000)) * 1000 + grams(R.carry.per_str_kg) * strMilli;
  const capG = Math.max(Math.ceil(R.carry.min_kg * 1000 - 1e-9), 1, Math.floor((capMg + 500) / 1000));
  const loadG = gear.reduce((s, g) => s + grams(Math.max(0, g.weight_kg || 0)) * (g.qty || 1), 0);
  // exact boundary: load <= max_ratio x capacity, with a tolerance far below one gram for the float product
  const tier = R.load_tiers.find((t) => loadG <= t.max_ratio * capG + 1e-6) || R.load_tiers.at(-1);
  const capacity = capG / 1000, load = loadG / 1000, ratio = loadG / capG;

  // a broken or shattered main-hand weapon no longer sets attack speed (it counts as bare-handed), but still weighs
  const weapon = working.find((g) => g.slot === 'main_hand');
  let atk = 1 + A.agi_max_bonus * AGI / (AGI + A.agi_half);
  if (weapon) {
    atk *= Math.pow(A.weight_ref_kg / Math.max(MIN_DIVISOR_KG, weapon.weight_kg || 0), A.weight_exp);
    const req = strRequired(weapon, R);
    if (STR < req) atk *= A.under_str_floor + (1 - A.under_str_floor) * (STR / req);
  }
  atk = clamp(atk * mul('attack_speed_mult'), A.min, A.max);

  const locks = new Set([...(tier.locks || []), ...fx.flatMap((e) => e.locks || [])]);
  // who locks what: 'load:<tier id>' or a status id, so explainAction() can tell "exhausted" from other locks
  const lock_sources = {};
  const addSources = (ids, src) => { for (const a of ids || []) lock_sources[a] = [...new Set([...(lock_sources[a] || []), src])]; };
  addSources(tier.locks, `load:${tier.id}`);
  for (const e of fx) addSources(e.locks, e.id);
  // dodge invulnerability: base x tier mult, but at least min_s while dodging is still allowed
  const I = R.dodge_iframe;
  const iframe_s = !I ? undefined
    : locks.has('dodge') || tier.iframe_mult === 0 ? 0
    : +Math.max(I.min_s, I.base_s * tier.iframe_mult).toFixed(3);
  const out = {
    str: STR, agi: AGI,
    hp_max: Math.max(1, Math.round(hpMax(level) + add('hp_max_add'))),   // a whole number, at least 1
    carry_capacity_kg: capacity, load_kg: load,   // whole grams, so never rounded below carry.min_kg
    load_ratio: +ratio.toFixed(3), load_tier: tier.id,
    move_mult: Math.max(0, tier.move_mult * mul('move_mult')),
    roll_distance_mult: tier.roll_distance_mult, iframe_mult: tier.iframe_mult,
    ...(iframe_s === undefined ? {} : { iframe_s }),
    sp_max: Math.max(1, Math.round(Math.min(S.max, S.base + S.per_agi * AGI + S.per_str * STR) * mul('sp_max_mult'))),
    sp_regen_per_s: Math.max(0, S.regen_per_s * tier.sp_regen_mult * mul('sp_regen_mult')),
    sp_cost_mult: Math.max(0, spCostProduct(tier.sp_cost_mult, mods)),   // never below 0: a cost must not turn into a refund
    attack_speed_mult: +atk.toFixed(3),
    post_motion_add_ms: add('post_motion_add_ms'),
    weapon_str_required: weapon ? strRequired(weapon, R) : 0,
    locks: [...locks],
    lock_sources,
  };
  // Totals get the floors above. If a value is still not finite (a NaN or Infinity input, or finite modifiers so large
  // that a product overflows), refuse the output and name the field.
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`deriveStats: ${k} = ${v} (a weight or modifier is not finite, or so large that a total overflows)`);
  }
  return out;
}

// Multiply the shortest decimal representations, then round the product once
// to Number. This keeps the load, gear and status factors independent of order.
function spCostProduct(tierFactor, mods) {
  const factors = [];
  for (const mod of mods) {
    const factor = +(mod.sp_cost_mult ?? 1);
    if (factor !== 1) factors.push(factor);
  }
  const loadFactor = +tierFactor;
  if (factors.length === 0) return loadFactor;

  // Preserve the existing NaN/Infinity handling, including a zero times Infinity.
  if (!Number.isFinite(loadFactor) || factors.some((factor) => !Number.isFinite(factor))) {
    return loadFactor * factors.reduce((product, factor) => product * factor, 1);
  }
  if (loadFactor !== 1) factors.push(loadFactor);
  if (factors.length === 1) return factors[0];
  if (factors.includes(0)) return 0;

  let coefficient = 1n;
  let exponent = 0;
  for (const factor of factors) {
    const [mantissa, power = '0'] = factor.toString().split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    coefficient *= BigInt(whole + fraction);
    exponent += Number(power) - fraction.length;
  }
  return Number(coefficient + 'e' + exponent);
}

// a hand-built d must still carry the fields every check reads
function checkDerived(d, fn) {
  if (!d || !Array.isArray(d.locks)) throw new Error(`${fn}: d.locks is missing (pass the result of deriveStats())`);
}

// movement speed in m/s. mode = 'walk' | 'run' | 'sprint'.
// actual = base (rules.base_speed, or opts.base for a floor override) × d.move_mult × opts.terrain_mult.
// A locked sprint falls back to run; anything that locks 'move' (paralysis, guard break) gives 0.
export function moveSpeed(mode, d, rules, opts = {}) {
  checkDerived(d, 'moveSpeed');
  const base = opts.base ?? rules.base_speed;
  if (!base) throw new Error('moveSpeed: rules.base_speed is not set (pass opts.base for a floor override)');
  const v = base[`${mode}_m_s`];
  if (v == null) throw new Error(`moveSpeed: unknown mode '${mode}' (walk | run | sprint)`);
  if (d.locks.includes('move')) return 0;
  const speed = mode === 'sprint' && d.locks.includes('sprint') ? base.run_m_s : v;
  return speed * d.move_mult * (opts.terrain_mult ?? 1);
}

// cost of one action, before checking locks. Only SPEND_ACTIONS: anything else throws, so SP never becomes NaN.
export function actionCost(action, d, rules, ctx = {}) {
  if (!SPEND_ACTIONS.includes(action)) {
    throw new Error(`actionCost: unsupported action '${action}' (one-off actions only: ${SPEND_ACTIONS.join(', ')}; sprint and climb drain through staminaTick)`);
  }
  const C = rules.stamina.costs;
  checkCtx(action, ctx);
  const base = {
    dodge: C.dodge, backstep: C.backstep, jump: C.jump,
    attack: C.attack_base + C.attack_per_kg * (ctx.weapon_kg || 0),
    heavy_attack: C.heavy_attack_base + C.heavy_attack_per_kg * (ctx.weapon_kg || 0),
    skill: C.skill_base + C.skill_per_hit * (ctx.hits || 1),
    guard: C.guard_base + C.guard_dmg_scale * (ctx.raw_damage || 0) / d.hp_max * (ctx.shield ? C.shield_mult : 1),
    just_parry: -C.just_parry_refund,
  }[action];
  if (action === 'guard' && !(Number.isFinite(d.hp_max) && d.hp_max > 0)) throw new Error(`actionCost: d.hp_max = ${d.hp_max} (must be a finite number > 0)`);
  const cost = base * (base > 0 ? d.sp_cost_mult : 1);
  if (!Number.isFinite(cost)) throw new Error(`actionCost: cost of '${action}' is not a finite number (check rules.stamina.costs, d and ctx)`);
  // only just_parry refunds; any other negative cost means a broken d (e.g. a hand-built negative sp_cost_mult)
  if (action !== 'just_parry' && cost < 0) throw new Error(`actionCost: cost of '${action}' is ${cost}; only just_parry may refund (check d.sp_cost_mult)`);
  return cost;
}

// validate only the ctx fields this action reads, so a bad value can never turn a cost into a refund
function checkCtx(action, ctx) {
  const bad = (k, v, why) => { throw new Error(`actionCost: ctx.${k} = ${v} for '${action}' (${why})`); };
  const nonNeg = (k) => { const v = ctx[k]; if (v != null && !(Number.isFinite(v) && v >= 0)) bad(k, v, 'must be a finite number >= 0'); };
  if (action === 'attack' || action === 'heavy_attack') nonNeg('weapon_kg');
  if (action === 'guard') nonNeg('raw_damage');
  if (action === 'skill' && ctx.hits != null && !(Number.isInteger(ctx.hits) && ctx.hits >= 1)) bad('hits', ctx.hits, 'must be an integer >= 1');
}

const exhaustedLocks = (rules) => rules.status_effects.find((e) => e.id === 'exhausted')?.locks ?? [];
// a just parry is a timed guard: whatever locks guard also locks just_parry
const lockedBy = (action, locks) => locks.includes(action) || (action === 'just_parry' && locks.includes('guard'));

// where a lock on this action comes from (also: guard locks just_parry, move locks sprint).
// d.locks decides what is locked; lock_sources only explains it. A locked action whose sources are missing or empty
// (a hand-built d) reports 'locks', so it is still refused.
function lockSources(action, d) {
  const ids = [action, ...(action === 'just_parry' ? ['guard'] : []), ...(action === 'sprint' ? ['move'] : [])];
  const out = new Set();
  for (const a of ids) {
    if (!d.locks.includes(a)) continue;
    const src = d.lock_sources?.[a];
    for (const s of Array.isArray(src) && src.length ? src : ['locks']) out.add(s);
  }
  return [...out];
}

// SP per second for sprint or climb, after sp_cost_mult; the same check for explainAction() and staminaTick().
// rate is the rules (or override) value, per_s what is actually drained; both must be finite.
function continuousCost(kind, input, d, rules) {
  const C = rules.stamina.costs;
  const rate = kind === 'climb' ? (input.climbing === 'hold' ? C.climb_hold_per_s : C.climb_per_s) : sprintRate(input, rules);
  const per_s = rate * d.sp_cost_mult;
  if (!Number.isFinite(per_s)) throw new Error(`${kind} cost per second = ${rate} x sp_cost_mult ${d.sp_cost_mult} is not a finite number`);
  return { rate, per_s };
}

// With exhaustion on, SP 0 always means exhausted. A state that says SP 0 but not exhausted (new character, a loaded
// save, SP set from outside) is treated as if it had just run out, the same way in explainAction() and staminaTick().
function syncExhaustion(state, rules) {
  const S = rules.stamina;
  if (S.exhaustion === false || state.exhausted || !(state.sp <= 0)) return state;
  return { ...state, exhausted: true, exhausted_t: S.exhausted_s, delay: S.exhausted_regen_delay_s };
}

// The one check that both the HUD and spend() use. action is any ACTION_IDS entry; anything else throws.
// returns { ok, action, reason, cost, sp_before, sp_after, guard_break, locked_by? }
//   reason: null | 'locked' | 'exhausted' | 'no_sp' | 'not_enough_sp' (rules.stamina.require_full_cost)
//     'exhausted' when exhaustion is the only thing in the way (from the stamina state, or the `exhausted` status put
//     back into statuses); 'locked' when the load tier or another status locks it too. locked_by lists the sources.
//   cost / sp_after: for SPEND_ACTIONS only (null otherwise); sp_after is what spend() would leave.
//   sprint and climb also report cost_per_s (ctx.in_combat, ctx.climbing 'move' | 'hold').
// It answers "can this start now". At 0 SP it matches what spend() / staminaTick() do next; a continuous action
// that starts with a little SP and empties it on this frame stops in staminaTick(), which then reports false.
export function explainAction(state, action, d, rules, ctx = {}) {
  checkDerived(d, 'explainAction');
  if (!ACTION_IDS.includes(action)) throw new Error(`explainAction: unknown action '${action}' (${ACTION_IDS.join(', ')})`);
  if (!Number.isFinite(state.sp)) throw new Error('explainAction: state.sp is not a finite number');
  const S = rules.stamina;
  const out = { ok: false, action, reason: null, cost: null, sp_before: state.sp, sp_after: null, guard_break: false };
  const fail = (reason, extra = {}) => ({ ...out, reason, ...extra });
  state = syncExhaustion(state, rules);
  const sources = lockSources(action, d);
  const others = sources.filter((s) => s !== 'exhausted');
  const exLocked = sources.includes('exhausted') || (state.exhausted && lockedBy(action, exhaustedLocks(rules)));
  if (action === 'sprint' || action === 'climb') out.cost_per_s = continuousCost(action, ctx, d, rules).per_s;
  // other locks win the reason, but locked_by still names exhaustion when it also blocks
  if (others.length) return fail('locked', { locked_by: [...new Set([...sources, ...(exLocked ? ['exhausted'] : [])])] });
  if (exLocked) return fail('exhausted', { locked_by: ['exhausted'] });
  if (!SPEND_ACTIONS.includes(action)) {
    if ((action === 'sprint' || action === 'climb') && out.cost_per_s > 0 && state.sp <= 0 && S.exhaustion !== false) return fail('no_sp');
    return { ...out, ok: true };
  }
  const cost = actionCost(action, d, rules, ctx);
  if (state.sp <= 0 && action !== 'guard') return { ...fail('no_sp'), cost };
  if (S.require_full_cost && action !== 'guard' && cost > state.sp) return { ...fail('not_enough_sp'), cost };
  const sp_after = clamp(state.sp - cost, 0, d.sp_max);
  return { ...out, ok: true, cost, sp_after, guard_break: action === 'guard' && sp_after <= 0 && S.exhaustion !== false };
}

export const canAct = (state, action, d, rules, ctx = {}) => explainAction(state, action, d, rules, ctx).ok;

// returns { ok, state }. Any action may start while sp > 0, even if it costs more than is left:
// the last roll still happens, then the character is exhausted (a guard at 0 SP is a Guard Break).
// Only SPEND_ACTIONS; anything else throws (sprint and climb go through staminaTick).
// While exhausted, only the actions the `exhausted` status locks are refused (sprint, dodge, backstep, skill, climb).
// guard_break: true marks the frame a guard emptied SP. It is a one-off event that the next staminaTick clears:
// the floor starts the guard_break status that same frame and times it from its duration_s (see README).
export function spend(state, action, d, rules, ctx = {}) {
  if (!SPEND_ACTIONS.includes(action)) {
    throw new Error(`spend: unsupported action '${action}' (one-off actions only: ${SPEND_ACTIONS.join(', ')}; sprint and climb drain through staminaTick)`);
  }
  const check = explainAction(state, action, d, rules, ctx);
  if (!check.ok) return { ok: false, state };
  const { cost, sp_after: sp } = check;
  const S = rules.stamina;
  const next = { ...state, sp, delay: cost > 0 ? S.regen_delay_s : state.delay };
  if (sp <= 0 && S.exhaustion !== false) Object.assign(next, { exhausted: true, exhausted_t: S.exhausted_s, delay: S.exhausted_regen_delay_s,
                                     guard_break: action === 'guard' });
  return { ok: true, state: next };
}

// sprint drain per second. Out of combat comes from the rules (#315 decision: 0 = free sprint):
// set costs.sprint_out_of_combat_per_s (0 = free sprint) or pass input.sprint_out_of_combat_per_s.
// The one place a sprint rate is read, for explainAction() and staminaTick() alike: it must be a finite number >= 0.
// An override that is not used (out-of-combat rate while in combat) is ignored.
function sprintRate(input, rules) {
  const inCombat = input.in_combat ?? true;
  const r = inCombat ? rules.stamina.costs.sprint_per_s
    : input.sprint_out_of_combat_per_s ?? rules.stamina.costs.sprint_out_of_combat_per_s;
  if (r == null) throw new Error('staminaTick: sprint_out_of_combat_per_s is not set (#315: 0 = free)');
  if (!(Number.isFinite(r) && r >= 0)) {
    throw new Error(`sprint rate ${inCombat ? 'sprint_per_s' : 'sprint_out_of_combat_per_s'} = ${r} (must be a finite number >= 0)`);
  }
  return r;
}

// called every frame; input = { sprinting, guarding, in_combat (default true), climbing: 'move' | 'hold' }
// Climbing drains SP and stops regen. When climbing is not possible (exhausted or locked) the result has
// climbing: false: the floor then shows the grip warning and lets the character slide down (never instant death).
export function staminaTick(state, dt, input, d, rules) {
  checkDerived(d, 'staminaTick');
  const S = rules.stamina;
  let { sp, delay, exhausted, exhausted_t } = syncExhaustion(state, rules);
  if (!Number.isFinite(sp)) throw new Error('staminaTick: state.sp is not a finite number');
  // dt = 0 is allowed (paused frame). Large dt is not capped: capping after a tab switch is the floor loop's choice.
  if (!(Number.isFinite(dt) && dt >= 0)) throw new Error(`staminaTick: dt = ${dt} (must be a finite number of seconds >= 0)`);
  // validated whenever held, even when blocked this frame, so preview and tick reject the same input
  const sprintCost = input.sprinting ? continuousCost('sprint', input, d, rules) : null;
  const climbCost = input.climbing ? continuousCost('climb', input, d, rules) : null;
  const climbing = input.climbing && !exhausted && !d.locks.includes('climb') ? input.climbing : false;
  // standing still (anything that locks move, e.g. fear_stun) is not sprinting and costs no SP
  const sprinting = !climbing && input.sprinting && !exhausted && !d.locks.includes('sprint') && !d.locks.includes('move');
  const cost = climbing ? climbCost : sprinting ? sprintCost : null;
  if (cost && cost.rate > 0) { sp -= cost.per_s * dt; delay = S.regen_delay_s; }
  else if (delay > 0) delay = Math.max(0, delay - dt);
  else sp += d.sp_regen_per_s * (input.guarding ? S.costs.guard_hold_regen_mult : 1) * dt;
  sp = clamp(sp, 0, d.sp_max);
  if (!Number.isFinite(sp)) throw new Error('staminaTick: SP came out non-finite (check d.sp_max, d.sp_regen_per_s, d.sp_cost_mult)');
  if (sp <= 0 && !exhausted && S.exhaustion !== false) { exhausted = true; exhausted_t = S.exhausted_s; delay = S.exhausted_regen_delay_s; }
  if (exhausted) {
    exhausted_t = Math.max(0, exhausted_t - dt);
    if (exhausted_t === 0 && sp >= S.exhausted_recover_ratio * d.sp_max) exhausted = false;
  }
  // report what is actually allowed after this frame: the frame that empties SP already stops climbing and sprinting
  // (with exhaustion: false nothing changes, as before)
  return { ...state, sp, delay, exhausted, exhausted_t,
           sprinting: sprinting && !exhausted, climbing: exhausted ? false : climbing, guard_break: false };
}

// attack-speed interface only: scales the authored pre-motion and post-motion times by m.
// The frame data itself (hit times, hitstop, base windows) and how animations follow are
// defined by the combat spec and the animation RFC, not here.
export function skillTiming(skill, d, rules) {
  const m = d.attack_speed_mult, floor = rules.attack_speed.post_motion_floor_ms;
  const pre = skill.pre_motion_ms / m;
  const post = Math.max(floor, skill.post_motion_delay_ms / m + d.post_motion_add_ms);
  return { attack_speed_mult: m, pre_motion_ms: Math.round(pre), post_motion_delay_ms: Math.round(post) };
}

// what happens at 0 durability: opts.zero_policy, else rules.durability.zero_policy, else the game mode's
// policy (#315: explore -> broken_repairable, ironman -> shatter; the default mode is explore).
export function zeroPolicy(rules, opts = {}) {
  const D = rules.durability;
  const mode = opts.mode ?? D.default_mode;
  const policy = opts.zero_policy ?? D.zero_policy ?? D.zero_policy_by_mode?.[mode];
  if (!policy) throw new Error(`zeroPolicy: no zero_policy for mode '${mode}' (broken_repairable | shatter)`);
  return policy;
}

// durability wear; event = { kind, resisted, heavy, env_mult }; opts = { mode, zero_policy }
export function applyWear(item, event, rules, opts = {}) {
  if (item.indestructible || !item.durability_max) return item;   // quest items, keys, story weapons; or no durability
  const W = rules.durability.wear;
  let w = { weapon_hit: W.weapon_hit * (event.resisted ? W.resisted_mult : 1),
            weapon_guard: event.heavy ? W.weapon_guard_heavy : W.weapon_guard,
            shield_guard: event.heavy ? W.shield_guard_heavy : W.shield_guard,
            armor_hit: W.armor_hit }[event.kind] ?? 0;
  w *= event.env_mult ?? 1;
  const durability = Math.max(0, (item.durability ?? item.durability_max) - w);
  if (durability > 0) return { ...item, durability };
  const policy = zeroPolicy(rules, opts);
  if (policy === 'shatter') return { ...item, durability: 0, shattered: true };   // closer to canon (weapons broken in Vol 1 Ch 7); a general zero-durability rule is unverified
  if (policy === 'broken_repairable') return { ...item, durability: 0, broken: true };
  throw new Error(`applyWear: unknown zero_policy '${policy}'`);
}

// smith repair to full. A broken item (explore mode) loses broken_repair_max_loss_ratio of its
// durability_max for good each time; returns { item, cost_col } (cost needs item.base_price_col).
export function repairItem(item, rules) {
  if (item.indestructible || !item.durability_max || item.shattered) return { item, cost_col: 0 };
  const D = rules.durability;
  const missing = 1 - (item.durability ?? item.durability_max) / item.durability_max;
  const cost_col = Math.round((item.base_price_col ?? 0) * D.repair_col_ratio * missing);
  const max = item.broken ? Math.max(1, Math.floor(item.durability_max * (1 - D.broken_repair_max_loss_ratio))) : item.durability_max;   // floor: even a small item loses at least 1
  const { broken, ...rest } = item;
  return { item: { ...rest, durability_max: max, durability: max }, cost_col };
}

export function damageMultFromDurability(item, rules) {
  if (!item || item.indestructible || !item.durability_max) return 1;
  const r = (item.durability ?? item.durability_max) / item.durability_max;
  return r === 0 ? 0 : r < rules.durability.low_ratio ? rules.durability.low_damage_mult : 1;
}

// Arms Blast (OSS): wear dealt to an enemy weapon by one qualifying hit, or 0 if it does not qualify.
// hit = { my_weapon_kg, enemy_weapon_kg, angle_deg, timing_ms, is_skill, enemy_weapon_breakable }
export function armsBlastWear(hit, rules) {
  const B = rules.arms_blast;
  if (B.normal_attacks_only && hit.is_skill) return 0;
  if (B.breakable_only && !hit.enemy_weapon_breakable) return 0;
  if (Math.abs(hit.angle_deg) > B.angle_deg + (B.angle_tolerance_deg ?? 0) || hit.timing_ms > B.window_ms) return 0;
  const ratio = Math.max(MIN_DIVISOR_KG, hit.my_weapon_kg || 0) / Math.max(MIN_DIVISOR_KG, hit.enemy_weapon_kg || 0);   // 0 kg counts as 1 g
  return Math.round(B.base_wear * clamp(ratio, B.weight_ratio_min, B.weight_ratio_max));
}
