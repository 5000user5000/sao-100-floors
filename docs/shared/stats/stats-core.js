// docs/shared/stats/stats-core.js — reference implementation (pure logic, no rendering, no DOM)
// All numbers come from `rules`: docs/shared/stats/stats-rules.json, generated from
// systems/stats/stats-rules.yaml by scripts/build_stats_rules.py. Functions never mutate inputs.

export const hpMax = (L) => Math.round(250 + (L - 1) * 140 + Math.pow(L - 1, 1.52) * 5.8);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function strRequired(item, rules) {
  if (item.str_required != null) return item.str_required;
  return Math.ceil(item.weight_kg * rules.attack_speed.str_req_per_kg_per_act * (item.strata_act || 1));
}

// needs (satiety / rest, 0–100) become ordinary status effects, so floors only deal with one list
function needStatuses(needs, rules) {
  const out = [];
  for (const t of rules.needs.thresholds) if ((needs?.[t.gauge] ?? 100) < t.below) out.push(t.status);
  return out;
}

export function deriveStats({ level, str, agi, gear = [], statuses = [], needs }, rules) {
  const R = rules, A = R.attack_speed, S = R.stamina;
  const ids = [...statuses, ...needStatuses(needs, R)];
  const fx = ids.map((id) => R.status_effects.find((e) => e.id === id)).filter(Boolean);
  const mods = [...gear.map((g) => g.modifiers || {}), ...fx.map((e) => e.modifiers || {})];
  const mul = (k) => mods.reduce((m, o) => m * (o[k] ?? 1), 1);
  const add = (k) => mods.reduce((s, o) => s + (o[k] ?? 0), 0);

  const B = R.attributes;                                   // base 10/10 at Lv.1, then 3 free points per level
  const STR = B.base_str + str + add('str'), AGI = B.base_agi + agi + add('agi');
  const capacity = R.carry.base_kg + R.carry.per_str_kg * STR + add('carry_kg');
  const load = gear.reduce((s, g) => s + (g.weight_kg || 0) * (g.qty || 1), 0);
  const ratio = load / capacity;
  const tier = R.load_tiers.find((t) => ratio <= t.max_ratio) || R.load_tiers.at(-1);

  const weapon = gear.find((g) => g.slot === 'main_hand');
  let atk = 1 + A.agi_max_bonus * AGI / (AGI + A.agi_half);
  if (weapon) {
    atk *= Math.pow(A.weight_ref_kg / weapon.weight_kg, A.weight_exp);
    const req = strRequired(weapon, R);
    if (STR < req) atk *= A.under_str_floor + (1 - A.under_str_floor) * (STR / req);
  }
  atk = clamp(atk * mul('attack_speed_mult'), A.min, A.max);

  const locks = new Set([...(tier.locks || []), ...fx.flatMap((e) => e.locks || [])]);
  return {
    str: STR, agi: AGI,
    hp_max: hpMax(level) + add('hp_max_add'),
    carry_capacity_kg: +capacity.toFixed(2), load_kg: +load.toFixed(2),
    load_ratio: +ratio.toFixed(3), load_tier: tier.id,
    move_mult: tier.move_mult * mul('move_mult'),
    roll_distance_mult: tier.roll_distance_mult, iframe_mult: tier.iframe_mult,
    sp_max: Math.round(Math.min(S.max, S.base + S.per_agi * AGI + S.per_str * STR) * mul('sp_max_mult')),
    sp_regen_per_s: S.regen_per_s * tier.sp_regen_mult * mul('sp_regen_mult'),
    sp_cost_mult: tier.sp_cost_mult * mul('sp_cost_mult'),
    attack_speed_mult: +atk.toFixed(3),
    post_motion_add_ms: add('post_motion_add_ms'),
    weapon_str_required: weapon ? strRequired(weapon, R) : 0,
    locks: [...locks],
  };
}

// movement speed in m/s. mode = 'walk' | 'run' | 'sprint'.
// actual = base (rules.base_speed, or opts.base for a floor override) × d.move_mult × opts.terrain_mult.
// A locked sprint falls back to run; anything that locks 'move' (paralysis, guard break) gives 0.
export function moveSpeed(mode, d, rules, opts = {}) {
  const base = opts.base ?? rules.base_speed;
  if (!base) throw new Error('moveSpeed: rules.base_speed is not set (pass opts.base for a floor override)');
  const v = base[`${mode}_m_s`];
  if (v == null) throw new Error(`moveSpeed: unknown mode '${mode}' (walk | run | sprint)`);
  if (d.locks.includes('move')) return 0;
  const speed = mode === 'sprint' && d.locks.includes('sprint') ? base.run_m_s : v;
  return speed * d.move_mult * (opts.terrain_mult ?? 1);
}

// cost of one action, before checking locks
export function actionCost(action, d, rules, ctx = {}) {
  const C = rules.stamina.costs;
  const base = {
    dodge: C.dodge, backstep: C.backstep, jump: C.jump,
    attack: C.attack_base + C.attack_per_kg * (ctx.weapon_kg || 0),
    skill: C.skill_base + C.skill_per_hit * (ctx.hits || 1),
    guard: C.guard_base + C.guard_dmg_scale * (ctx.raw_damage || 0) / d.hp_max * (ctx.shield ? C.shield_mult : 1),
    just_parry: -C.just_parry_refund,
  }[action];
  return base * (base > 0 ? d.sp_cost_mult : 1);
}

// returns { ok, state }. Any action may start while sp > 0, even if it costs more than is left:
// the last roll still happens, then the character is exhausted (a guard at 0 SP is a Guard Break).
export function spend(state, action, d, rules, ctx = {}) {
  // while exhausted, only the actions the `exhausted` status locks are refused (sprint, dodge, backstep, skill)
  const exLocks = state.exhausted ? (rules.status_effects.find((e) => e.id === 'exhausted')?.locks ?? []) : [];
  if (d.locks.includes(action) || exLocks.includes(action)) return { ok: false, state };
  const cost = actionCost(action, d, rules, ctx);
  if (state.sp <= 0 && action !== 'guard') return { ok: false, state };
  if (rules.stamina.require_full_cost && action !== 'guard' && cost > state.sp) return { ok: false, state };
  const sp = clamp(state.sp - cost, 0, d.sp_max);
  const S = rules.stamina;
  const next = { ...state, sp, delay: cost > 0 ? S.regen_delay_s : state.delay };
  if (sp <= 0 && S.exhaustion !== false) Object.assign(next, { exhausted: true, exhausted_t: S.exhausted_s, delay: S.exhausted_regen_delay_s,
                                     guard_break: action === 'guard' });
  return { ok: true, state: next };
}

// sprint drain per second. Out of combat there is deliberately no default (open question in the RFC):
// set costs.sprint_out_of_combat_per_s (0 = free sprint) or pass input.sprint_out_of_combat_per_s.
function sprintRate(input, rules) {
  if (input.in_combat ?? true) return rules.stamina.costs.sprint_per_s;
  const r = input.sprint_out_of_combat_per_s ?? rules.stamina.costs.sprint_out_of_combat_per_s;
  if (r == null) throw new Error('staminaTick: sprint_out_of_combat_per_s is not set (open question; 0 = free)');
  return r;
}

// called every frame; input = { sprinting, guarding, in_combat (default true) }
export function staminaTick(state, dt, input, d, rules) {
  const S = rules.stamina;
  let { sp, delay, exhausted, exhausted_t } = state;
  const sprinting = input.sprinting && !exhausted && !d.locks.includes('sprint');
  const rate = sprinting ? sprintRate(input, rules) : 0;
  if (rate > 0) { sp -= rate * d.sp_cost_mult * dt; delay = S.regen_delay_s; }
  else if (delay > 0) delay = Math.max(0, delay - dt);
  else sp += d.sp_regen_per_s * (input.guarding ? S.costs.guard_hold_regen_mult : 1) * dt;
  sp = clamp(sp, 0, d.sp_max);
  if (sp <= 0 && !exhausted && S.exhaustion !== false) { exhausted = true; exhausted_t = S.exhausted_s; delay = S.exhausted_regen_delay_s; }
  if (exhausted) {
    exhausted_t = Math.max(0, exhausted_t - dt);
    if (exhausted_t === 0 && sp >= S.exhausted_recover_ratio * d.sp_max) exhausted = false;
  }
  return { ...state, sp, delay, exhausted, exhausted_t, sprinting, guard_break: false };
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

// durability wear; event = { kind, resisted, heavy, env_mult }
// zero_policy has no default on purpose (open question): pass opts.zero_policy or set rules.durability.zero_policy.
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
  const policy = opts.zero_policy ?? rules.durability.zero_policy;
  if (policy === 'shatter') return { ...item, durability: 0, shattered: true };   // closer to canon (weapons broken in Vol 1 Ch 7); a general zero-durability rule is unverified
  if (policy === 'broken_repairable') return { ...item, durability: 0, broken: true };
  throw new Error('applyWear: durability reached 0 but zero_policy is not set (broken_repairable | shatter)');
}

export function damageMultFromDurability(item, rules) {
  if (!item || item.indestructible || !item.durability_max) return 1;
  const r = (item.durability ?? item.durability_max) / item.durability_max;
  return r === 0 ? 0 : r < rules.durability.low_ratio ? rules.durability.low_damage_mult : 1;
}

// Arms Blast (OSS): wear dealt to an enemy weapon by one qualifying hit, or 0 if it does not qualify
export function armsBlastWear(hit, rules) {
  const B = rules.arms_blast;
  if (B.normal_attacks_only && hit.is_skill) return 0;
  if (Math.abs(hit.angle_deg) > B.angle_deg || hit.timing_ms > B.window_ms) return 0;
  return Math.round(B.base_wear * clamp(hit.my_weapon_kg / hit.enemy_weapon_kg, B.weight_ratio_min, B.weight_ratio_max));
}
