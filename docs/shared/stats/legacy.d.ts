// Type declarations for legacy.js (hand-written). See stats-core.d.ts for the shared types.
import type {
  StatsRules, CharacterInput, DerivedStats, StaminaState, StaminaInput, Item, StaminaCosts, WearEvent, ZeroPolicy, BaseSpeed,
} from './stats-core.js';

export interface LegacyProfile {
  /** Fixed HP max (e.g. a demo that always has 1000 HP). */
  hp_max?: number;
  /** The floor's own base speeds (state the reason in the floor docs). */
  /** Keys left out come from the shared values; the merged result must keep walk ≤ run ≤ sprint or fromLegacy throws. */
  base_speed?: Partial<BaseSpeed>;
  durability?: {
    low_ratio?: number;
    low_damage_mult?: number;
    /** Never wear below this fraction of the max (the old code's floor). */
    min_ratio?: number;
    /** Round the percentage like the old code (e.g. 1 = toFixed(1)). */
    percent_decimals?: number;
  };
  stamina?: {
    sp_max?: number;
    regen_per_s?: number;
    regen_delay_s?: number;
    /** Regen while not grounded. */
    airborne_regen_per_s?: number;
    /** Landing starts regen at once. */
    delay_resets_on_ground?: boolean;
    costs?: Partial<StaminaCosts>;
    /** Ignore load-tier and status cost multipliers. */
    fixed_costs?: boolean;
    require_full_cost?: boolean;
    exhaustion?: boolean;
  };
}

export interface LegacyAdapter {
  rules: StatsRules;
  derive(input: CharacterInput): DerivedStats;
  adjust(d: DerivedStats): DerivedStats;
  /** staminaTick() plus airborne regen and landing reset; input.grounded defaults to true. */
  tick(state: StaminaState, dt: number, input: StaminaInput & { grounded?: boolean }, d: DerivedStats): StaminaState;
  percentToItem(pct: number, durability_max: number): { durability_max: number; durability: number };
  itemToPercent(item: Pick<Item, 'durability' | 'durability_max'>): number;
  wearPercent<T extends Item>(item: T, pct: number, kind?: WearEvent['kind'], opts?: { zero_policy?: ZeroPolicy }): T;
}

/** Deep-merge `patch` into a copy of `rules` (arrays and scalars are replaced). */
export declare function withRules<T extends object>(rules: T, patch?: Record<string, unknown>): T;
export declare function fromLegacy(rules: StatsRules, profile?: LegacyProfile): LegacyAdapter;
export declare const LEGACY_PROFILES: {
  readonly floor001: LegacyProfile;
  readonly floor015: LegacyProfile;
  readonly floor056: LegacyProfile;
};
