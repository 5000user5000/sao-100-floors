// docs/shared/stats/legacy.js — adapters that let an existing floor adopt the shared module
// step by step while keeping its own numbers. Pure logic; never mutates inputs.
//
// A floor describes what it already does in a "legacy profile"; fromLegacy() returns rules and
// helpers that reproduce those numbers through the shared functions. To adopt a shared rule later,
// delete that field from the profile — nothing else in the floor has to change.

import { deriveStats, staminaTick, applyWear } from './stats-core.js';

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Deep-merge `patch` into a copy of `rules` (arrays and scalars are replaced). */
export function withRules(rules, patch = {}) {
  const out = { ...rules };
  for (const [k, v] of Object.entries(patch)) out[k] = isObj(v) && isObj(rules[k]) ? withRules(rules[k], v) : v;
  return out;
}

/**
 * profile = {
 *   hp_max,                       // fixed HP max (e.g. a demo that always has 1000 HP)
 *   base_speed: { walk_m_s, run_m_s, sprint_m_s },  // the floor's own base speeds (state the reason in the floor docs);
 *                                 // keys left out come from the shared values, and the result must keep walk <= run <= sprint
 *   durability: { low_ratio, low_damage_mult, min_ratio, percent_decimals },  // percent_decimals: round the % like the old code
 *   stamina: {
 *     sp_max, regen_per_s, regen_delay_s,  // fixed values instead of the attribute formulas
 *     airborne_regen_per_s,               // regen while not grounded
 *     delay_resets_on_ground,             // landing starts regen at once
 *     costs,                              // per-action costs (merged into rules.stamina.costs)
 *     fixed_costs,                        // ignore load-tier / status cost multipliers
 *     require_full_cost, exhaustion,      // gate like the old code: refuse when SP < cost, no exhaustion
 *   },
 * }
 */
export function fromLegacy(rules, profile = {}) {
  const st = profile.stamina || {};
  const du = profile.durability || {};
  const patched = withRules(rules, {
    ...(profile.base_speed ? { base_speed: profile.base_speed } : {}),
    durability: pick(du, ['low_ratio', 'low_damage_mult']),
    stamina: {
      ...pick(st, ['regen_delay_s', 'require_full_cost', 'exhaustion']),
      ...(st.costs ? { costs: st.costs } : {}),
    },
  });
  if (profile.base_speed) {
    const b = patched.base_speed;
    if (!(b.walk_m_s <= b.run_m_s && b.run_m_s <= b.sprint_m_s)) {
      throw new Error(`fromLegacy: base_speed must keep walk <= run <= sprint after filling missing keys from the shared values (got ${b.walk_m_s} / ${b.run_m_s} / ${b.sprint_m_s}); set the missing keys in the profile`);
    }
  }

  function adjust(d) {
    const o = { ...d };
    if (profile.hp_max != null) o.hp_max = profile.hp_max;
    if (st.sp_max != null) o.sp_max = st.sp_max;
    if (st.regen_per_s != null) o.sp_regen_per_s = st.regen_per_s;
    if (st.fixed_costs) o.sp_cost_mult = 1;
    return o;
  }

  return {
    rules: patched,
    /** deriveStats() with the legacy overrides applied. */
    derive: (input) => adjust(deriveStats(input, patched)),
    /** Apply the overrides to an already derived object. */
    adjust,
    /** staminaTick() plus the legacy airborne regen and landing reset. input.grounded defaults to true. */
    tick(state, dt, input, d) {
      const grounded = input.grounded ?? true;
      const s = st.delay_resets_on_ground && grounded ? { ...state, delay: 0 } : state;
      const dd = !grounded && st.airborne_regen_per_s != null ? { ...d, sp_regen_per_s: st.airborne_regen_per_s } : d;
      return staminaTick(s, dt, input, dd, patched);
    },
    /** Durability helpers for floors that store durability as 0–100 %. */
    percentToItem: (pct, durability_max) => ({ durability_max, durability: (pct / 100) * durability_max }),
    itemToPercent: (item) => (100 * (item.durability ?? item.durability_max)) / item.durability_max,
    /** Wear an item by a percentage of its max, through applyWear(); never below du.min_ratio. */
    wearPercent(item, pct, kind = 'weapon_hit', opts = {}) {
      if (item.indestructible || !item.durability_max) return item;
      const W = patched.durability.wear;
      const base = { weapon_hit: W.weapon_hit, armor_hit: W.armor_hit, weapon_guard: W.weapon_guard, shield_guard: W.shield_guard }[kind];
      const max = item.durability_max;
      const nd = du.percent_decimals;
      const round = (x) => (nd == null ? x : +x.toFixed(nd));
      // do the subtraction in % exactly like the old code, then convert back to points
      const curPct = round((100 * (item.durability ?? max)) / max);
      const nextPct = Math.max(100 * (du.min_ratio ?? 0), round(curPct - pct));
      if (nextPct > 0) return { ...item, durability: (nextPct / 100) * max };
      // reaching 0 goes through applyWear() so the zero policy applies
      return applyWear(item, { kind, env_mult: ((curPct / 100) * max) / base }, patched, opts);
    },
  };
}

function pick(o, keys) {
  const out = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

// Ready-made profiles for the demos that predate the shared module (numbers copied from their code).
export const LEGACY_PROFILES = {
  // docs/demos/floor-001/game.js: player { hp: 1000, hpMax: 1000 }
  floor001: { hp_max: 1000 },
  // docs/demos/floor-015/world-engine.js: durability 0–100 % rounded to 0.1, < 25 → damage ×0.72, never below 5 %
  floor015: { durability: { low_ratio: 0.25, low_damage_mult: 0.72, min_ratio: 0.05, percent_decimals: 1 } },
  // docs/demos/floor-056/js/: maxStamina 100, air dash 20 (refused below 20), regen 38/s on the
  // ground and 7/s in the air after 0.82 s, landing restarts regen, ground sprint free, no exhaustion
  floor056: {
    stamina: {
      sp_max: 100, regen_per_s: 38, airborne_regen_per_s: 7, regen_delay_s: 0.82,
      delay_resets_on_ground: true, fixed_costs: true, require_full_cost: true, exhaustion: false,
      costs: { dodge: 20, sprint_per_s: 0, sprint_out_of_combat_per_s: 0 },
    },
  },
};
