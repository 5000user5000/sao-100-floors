// Type declarations for stats-core.js (hand-written; the JS module stays plain ES2020).
// Editors and TypeScript pick this file up automatically when importing './stats-core.js'.
// tests/types-sync.test.mjs checks that every export here exists in the module and vice versa.

/** Action IDs used by stamina costs and locks. Key bindings live in RFC-0004 (#317). */
export type ActionId =
  | 'sprint' | 'dodge' | 'backstep' | 'jump' | 'attack' | 'heavy_attack' | 'skill'
  | 'guard' | 'just_parry' | 'climb' | 'item' | 'crystal' | 'voice' | 'move';

/** One-off actions with a fixed SP cost: the only ids actionCost() and spend() take (others throw).
 *  sprint and climb drain per second through staminaTick(); move, item, crystal and voice cost no SP. */
export type SpendActionId = 'attack' | 'heavy_attack' | 'skill' | 'guard' | 'just_parry' | 'dodge' | 'backstep' | 'jump';

export type MoveMode = 'walk' | 'run' | 'sprint';

/** Tower-wide reference base speeds in m/s (optional section; #315 decision 2.0 / 4.5 / 6.5). */
export interface BaseSpeed {
  walk_m_s: number;
  run_m_s: number;
  sprint_m_s: number;
}

export type Slot = 'main_hand' | 'off_hand' | 'coat_armor' | 'boots' | 'accessory' | 'pack';
export type ZeroPolicy = 'broken_repairable' | 'shatter';
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'LastAttackBonus';

/** Multipliers (`*_mult`, default 1) and additions (default 0) from gear or status effects. */
export interface Modifiers {
  move_mult?: number;
  attack_speed_mult?: number;
  sp_max_mult?: number;
  sp_regen_mult?: number;
  sp_cost_mult?: number;
  str?: number;
  agi?: number;
  carry_kg?: number;
  hp_max_add?: number;
  post_motion_add_ms?: number;
  [key: string]: number | undefined;
}

/** Item stat fields, as in floors/floor-XXX/items/*.md frontmatter ($defs/item_stats). */
export interface Item {
  item_id?: string;
  slot?: Slot;
  weapon_class?: string;
  damage_type?: 'slash' | 'thrust' | 'blunt';
  strata_act?: number;
  weight_kg: number;
  /** Real durability, taken literally. Never 0; never "infinite" (use indestructible). */
  durability_max?: number;
  /** Current durability (runtime state, not in frontmatter). Defaults to durability_max. */
  durability?: number;
  /** Runtime state set by applyWear() at 0 durability. */
  broken?: boolean;
  shattered?: boolean;
  /** Used by repairItem() for the cost. */
  base_price_col?: number;
  indestructible?: boolean;
  /** Reserved; its scale belongs to the separate damage RFC. */
  atk?: number;
  str_required?: number;
  balance?: 'front' | 'center' | 'rear';
  guard_damage_mult?: number;
  rarity?: Rarity;
  /** Maximum enhancement attempts (success and failure both count). No default. */
  enhance_slots?: number;
  modifiers?: Modifiers;
  /** Stack size when carried (pack items). Default 1. */
  qty?: number;
  [key: string]: unknown;
}

export interface LoadTier {
  id: string;
  max_ratio: number;
  move_mult: number;
  roll_distance_mult: number;
  iframe_mult: number;
  sp_cost_mult: number;
  sp_regen_mult: number;
  locks?: ActionId[];
}

export interface StatusEffect {
  id: string;
  modifiers?: Modifiers;
  locks?: ActionId[];
  [key: string]: unknown;
}

export interface StaminaCosts {
  sprint_per_s: number;
  /** Recommended 0 (free sprint out of combat). Required: the module throws if it is missing. */
  sprint_out_of_combat_per_s?: number;
  dodge: number;
  backstep: number;
  jump: number;
  attack_base: number;
  attack_per_kg: number;
  /** Heavy attack: heavy_attack_base + heavy_attack_per_kg × weapon kg (#315: 8 + 2.5 × kg). */
  heavy_attack_base: number;
  heavy_attack_per_kg: number;
  skill_base: number;
  skill_per_hit: number;
  guard_base: number;
  guard_dmg_scale: number;
  shield_mult: number;
  guard_hold_regen_mult: number;
  just_parry_refund: number;
  /** Per second while climbing (no regen); #315: about 4–5. */
  climb_per_s: number;
  /** Per second while holding still on a wall. */
  climb_hold_per_s: number;
}

/** docs/shared/stats/stats-rules.json (built from systems/stats/stats-rules.yaml). */
export interface StatsRules {
  version: string | number;
  attributes: { base_str: number; base_agi: number; str_per_level: number; agi_per_level: number; level_cap: number; [k: string]: unknown };
  /** min_kg: floor for the total capacity after gear and statuses. */
  carry: { base_kg: number; per_str_kg: number; min_kg: number; [k: string]: unknown };
  /** Optional; moveSpeed() throws when it is missing and no override is passed. */
  base_speed?: BaseSpeed;
  /** Dodge invulnerability: base_s × tier iframe_mult, at least min_s while dodging is allowed. */
  dodge_iframe?: { base_s: number; min_s: number };
  load_tiers: LoadTier[];
  attack_speed: {
    agi_max_bonus: number; agi_half: number; weight_ref_kg: number; weight_exp: number;
    str_req_per_kg_per_act: number; under_str_floor: number; min: number; max: number; post_motion_floor_ms: number;
  };
  stamina: {
    base: number; per_agi: number; per_str: number; max: number;
    regen_per_s: number; regen_delay_s: number;
    exhausted_regen_delay_s: number; exhausted_s: number; exhausted_recover_ratio: number;
    /** Legacy gate: refuse an action when SP < its cost (default false). */
    require_full_cost?: boolean;
    /** false = SP can hit 0 without the exhausted state (legacy floors). Default true. */
    exhaustion?: boolean;
    costs: StaminaCosts;
  };
  needs: { thresholds: { gauge: 'satiety' | 'rest'; below: number; status: string }[]; [k: string]: unknown };
  durability: {
    wear: {
      weapon_hit: number; resisted_mult: number; weapon_guard: number; weapon_guard_heavy: number;
      shield_guard: number; shield_guard_heavy: number; armor_hit: number;
    };
    low_ratio: number;
    low_damage_mult: number;
    /** Overrides zero_policy_by_mode for every mode. */
    zero_policy?: ZeroPolicy;
    /** Mode used when applyWear() gets no opts.mode (#315: 'explore'). */
    default_mode?: string;
    /** #315: { explore: 'broken_repairable', ironman: 'shatter' }. */
    zero_policy_by_mode?: Record<string, ZeroPolicy>;
    broken_repair_max_loss_ratio?: number;
    repair_col_ratio?: number;
    [k: string]: unknown;
  };
  arms_blast: {
    window_ms: number; angle_deg: number; base_wear: number;
    weight_ratio_min: number; weight_ratio_max: number; normal_attacks_only: boolean;
    /** Extra angle for frame-rate differences in web 3D. */
    angle_tolerance_deg?: number;
    /** Only weapons marked breakable (or a boss weapon-break mechanic) can be hit. */
    breakable_only?: boolean;
  };
  /** #315: normal gear +10, special pieces up to 15; rarity only suggests an enhance_slots range. */
  enhance?: { level_cap: number; level_cap_special: number; slots_guide?: Partial<Record<'Common' | 'Uncommon' | 'Rare' | 'LastAttackBonus', [number, number]>> };
  status_effects: StatusEffect[];
  [k: string]: unknown;
}

export interface CharacterInput {
  level: number;
  /** STR and AGI grow automatically with the level (no free points, #444). Passing str/agi throws. */
  gear?: Item[];
  /** Status effect IDs from rules.status_effects. */
  statuses?: string[];
  /** 0–100 gauges; below the rule thresholds they add hungry / starving / drowsy / worn_out. */
  needs?: { satiety?: number; rest?: number };
}

export interface DerivedStats {
  str: number;
  agi: number;
  hp_max: number;
  carry_capacity_kg: number;
  load_kg: number;
  load_ratio: number;
  load_tier: string;
  move_mult: number;
  roll_distance_mult: number;
  iframe_mult: number;
  /** Dodge invulnerability in seconds; present when rules.dodge_iframe is set (0 when dodging is locked). */
  iframe_s?: number;
  sp_max: number;
  sp_regen_per_s: number;
  sp_cost_mult: number;
  attack_speed_mult: number;
  post_motion_add_ms: number;
  weapon_str_required: number;
  locks: ActionId[];
  /** Who locks each action: 'load:<tier id>' or a status id (e.g. 'exhausted', 'guard_break'). */
  lock_sources?: Partial<Record<ActionId, string[]>>;
}

export interface StaminaState {
  sp: number;
  /** Seconds left before regen starts. */
  delay: number;
  exhausted: boolean;
  exhausted_t: number;
  sprinting?: boolean;
  /** What staminaTick allowed this frame; false while climbing input is given means: slide down. */
  climbing?: ClimbMode | false;
  guard_break?: boolean;
}

export type ClimbMode = 'move' | 'hold';

/** Only the fields an action uses are checked; a bad value throws (weight and damage: finite, >= 0; hits: integer >= 1). */
export interface ActionContext {
  weapon_kg?: number;
  hits?: number;
  raw_damage?: number;
  shield?: boolean;
}

/** Context for explainAction(): ActionContext plus what sprint and climb need for cost_per_s. */
export interface ActionCheckContext extends ActionContext {
  in_combat?: boolean;
  sprint_out_of_combat_per_s?: number;
  climbing?: ClimbMode;
}

export type ActionRefusal = 'locked' | 'exhausted' | 'no_sp' | 'not_enough_sp';

export interface ActionCheck {
  ok: boolean;
  action: ActionId;
  /** null when ok. 'locked' = gear load or a status locks it (guard also locks just_parry). */
  reason: ActionRefusal | null;
  /** SP cost for one-off actions (negative = refund); null for the others. */
  cost: number | null;
  /** Per-second drain for sprint and climb only. */
  cost_per_s?: number;
  sp_before: number;
  /** SP that spend() would leave; null when refused or not a one-off action. */
  sp_after: number | null;
  /** This guard empties SP and becomes a Guard Break. */
  guard_break: boolean;
  /** When refused by a lock: its sources ('load:<tier id>', status ids, 'exhausted' when exhaustion also blocks,
   *  or 'locks' when d has no or empty lock_sources). d.locks alone decides what is locked. */
  locked_by?: string[];
}

export interface StaminaInput {
  sprinting?: boolean;
  guarding?: boolean;
  /** Default true. */
  in_combat?: boolean;
  /** Overrides rules.stamina.costs.sprint_out_of_combat_per_s. */
  sprint_out_of_combat_per_s?: number;
  /** Climbing a steep wall or ladder ('move') or holding still on it ('hold'). */
  climbing?: ClimbMode | false;
}

export interface SkillTimingInput {
  pre_motion_ms: number;
  post_motion_delay_ms: number;
}

export interface WearEvent {
  kind: 'weapon_hit' | 'weapon_guard' | 'shield_guard' | 'armor_hit';
  resisted?: boolean;
  heavy?: boolean;
  env_mult?: number;
}

export interface ArmsBlastHit {
  is_skill?: boolean;
  angle_deg: number;
  timing_ms: number;
  my_weapon_kg: number;
  enemy_weapon_kg: number;
  /** Required when rules.arms_blast.breakable_only is true. */
  enemy_weapon_breakable?: boolean;
}

/** CORE_MECHANICS HP formula (#444): round(342 + (L−1)×128.356 + (L−1)^1.52×5.8). */
export declare const ACTION_IDS: readonly ActionId[];
export declare const SPEND_ACTIONS: readonly SpendActionId[];
export declare function hpMax(level: number): number;
export declare function strRequired(item: Pick<Item, 'weight_kg' | 'strata_act' | 'str_required'>, rules: StatsRules): number;
export declare function deriveStats(input: CharacterInput, rules: StatsRules): DerivedStats;
/** base × move_mult × terrain_mult; a locked sprint falls back to run; a 'move' lock gives 0. */
export declare function moveSpeed(mode: MoveMode, d: Pick<DerivedStats, 'move_mult' | 'locks'>, rules: StatsRules,
  opts?: { terrain_mult?: number; base?: BaseSpeed }): number;
export declare function actionCost(action: SpendActionId, d: DerivedStats, rules: StatsRules, ctx?: ActionContext): number;
/** The same check spend() uses, for the HUD: whether, why not, cost and SP left. Throws on unknown ids. */
export declare function explainAction(state: StaminaState, action: ActionId, d: DerivedStats, rules: StatsRules,
  ctx?: ActionCheckContext): ActionCheck;
export declare function canAct(state: StaminaState, action: ActionId, d: DerivedStats, rules: StatsRules,
  ctx?: ActionCheckContext): boolean;
export declare function spend(state: StaminaState, action: SpendActionId, d: DerivedStats, rules: StatsRules,
  ctx?: ActionContext): { ok: boolean; state: StaminaState };
/** dt in seconds: finite and >= 0 (0 is allowed), else it throws. Large dt is not capped here. */
export declare function staminaTick(state: StaminaState, dt: number, input: StaminaInput, d: DerivedStats,
  rules: StatsRules): StaminaState;
export declare function skillTiming(skill: SkillTimingInput, d: Pick<DerivedStats, 'attack_speed_mult' | 'post_motion_add_ms'>,
  rules: StatsRules): { attack_speed_mult: number; pre_motion_ms: number; post_motion_delay_ms: number };
/** opts.zero_policy, else rules.durability.zero_policy, else the mode's policy (default mode 'explore'); throws if none. */
export declare function zeroPolicy(rules: StatsRules, opts?: { mode?: string; zero_policy?: ZeroPolicy }): ZeroPolicy;
/** At 0: broken (explore) or shattered (ironman), see zeroPolicy(). */
export declare function applyWear<T extends Item>(item: T, event: WearEvent, rules: StatsRules,
  opts?: { mode?: string; zero_policy?: ZeroPolicy }): T;
/** Smith repair to full; a broken item loses broken_repair_max_loss_ratio of durability_max for good. Shattered items are returned as is. */
export declare function repairItem<T extends Item>(item: T, rules: StatsRules): { item: T; cost_col: number };
export declare function damageMultFromDurability(item: Item | null | undefined, rules: StatsRules): number;
export declare function armsBlastWear(hit: ArmsBlastHit, rules: StatsRules): number;
