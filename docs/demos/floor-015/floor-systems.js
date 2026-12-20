/**
 * SAO 100 Floors — Floor 015 Shared Systems Adapter (Pure ES Module)
 * Wraps official shared modules so both the browser engine and Node tests share the exact same logic:
 * - S16 Character stats, SP stamina & durability (../../shared/stats/{stats-core,legacy}.js)
 * - S13 Exploration & fast-travel eligibility (../../shared/exploration/exploration.js)
 * - S15 Quest log & single-claim rewards (../../shared/quest-log/quest-log.js)
 * - S17 Life skills: gathering, crafting & consumable use (../../shared/life-skills/life-skills.js)
 */

import {
  deriveStats, spend, explainAction, staminaTick, applyWear, damageMultFromDurability
} from '../../shared/stats/stats-core.js';
import { fromLegacy, LEGACY_PROFILES } from '../../shared/stats/legacy.js';
import { createExploration } from '../../shared/exploration/exploration.js';
import { defineQuests, createQuestLog } from '../../shared/quest-log/quest-log.js';
import { createLifeSkills } from '../../shared/life-skills/life-skills.js';

export const F15_WEAPON_WEIGHT_KG = Object.freeze({
  hammer: 4.8,
  sword: 1.9,
  rapier: 1.15,
  falchion: 2.35
});

/**
 * Initializes Floor 015 stats/stamina/durability controller using the official
 * `LEGACY_PROFILES.floor015` adapter (0–100% rounded to 0.1%, <25% → ×0.72, min 5%).
 * @param {object} rules Parsed JSON from `docs/shared/stats/stats-rules.json`
 */
export function createFloor15Stats(rules) {
  const L = fromLegacy(rules, LEGACY_PROFILES.floor015);
  const durabilityMax = 100;

  function buildGear({ weaponId = 'hammer', hasBoots = false, hasCoat = false, durabilityPct = 100 } = {}) {
    const wWeight = F15_WEAPON_WEIGHT_KG[weaponId] ?? 1.9;
    const gear = [{
      id: `f015-${weaponId}`,
      slot: 'main_hand',
      weight_kg: wWeight,
      strata_act: 2,
      durability_max: durabilityMax,
      durability: Math.max(0, Math.min(durabilityMax, Number(durabilityPct) || 100))
    }];
    if (hasBoots) {
      gear.push({ id: 'item-f015-hemp-cleat-boots', slot: 'boots', weight_kg: 1.1 });
    }
    if (hasCoat) {
      gear.push({ id: 'item-f015-brine-mist-coat', slot: 'armor', weight_kg: 2.6, modifiers: { hp_max_add: 60 } });
    }
    return gear;
  }

  function derive({ level = 27, weaponId = 'hammer', hasBoots = false, hasCoat = false, durabilityPct = 100, statuses = [] } = {}) {
    const gear = buildGear({ weaponId, hasBoots, hasCoat, durabilityPct });
    return L.derive({ level: Math.max(1, Math.round(level)), gear, statuses });
  }

  function createStamina(derived) {
    return { sp: derived.sp_max, delay: 0, exhausted: false, exhausted_t: 0 };
  }

  function tickStamina(stamina, dt, input, derived) {
    return L.tick(stamina, Math.max(0, dt), input, derived);
  }

  function trySpend(stamina, actionId, derived, ctx) {
    return spend(stamina, actionId, derived, L.rules, ctx);
  }

  function explain(stamina, actionId, derived, ctx) {
    return explainAction(stamina, actionId, derived, L.rules, ctx);
  }

  function wearDurabilityPct(currentPct, pctLoss) {
    const item = L.percentToItem(currentPct, durabilityMax);
    const next = L.wearPercent(item, pctLoss, 'weapon_hit', { mode: 'explore' });
    return L.itemToPercent(next);
  }

  function durabilityDamageMult(currentPct) {
    const item = L.percentToItem(currentPct, durabilityMax);
    return damageMultFromDurability(item, L.rules);
  }

  return {
    rules: L.rules,
    legacy: L,
    deriveStats,
    staminaTick,
    applyWear,
    derive,
    createStamina,
    tickStamina,
    trySpend,
    explain,
    wearDurabilityPct,
    durabilityDamageMult
  };
}

/* ============================================================================
 * S13 — EXPLORATION RECORD & FAST-TRAVEL ELIGIBILITY
 * ============================================================================ */
export const FLOOR15_HUB_ZONE = 'floor-015-brinehold';
export const FLOOR15_ZONE_MAP = Object.freeze({
  brinehold: 'floor-015-brinehold',
  saltledge: 'floor-015-cliffline-walk',
  cliffline: 'floor-015-cliffline-walk',
  anchorpost: 'floor-015-sunken-sluice',
  crustflat: 'floor-015-crustflat',
  rivet_hollow: 'floor-015-crustflat',
  quench_vault: 'floor-015-crustflat',
  fen: 'floor-015-brine-mist-fen',
  labyrinth: 'floor-015-sunken-sluice'
});

export function toFloor15SubZone(localZoneId) {
  return FLOOR15_ZONE_MAP[localZoneId] || FLOOR15_HUB_ZONE;
}

export function createFloor15Exploration({ storage = undefined, readOnly = false } = {}) {
  const exp = createExploration({ storage, readOnly });
  exp.enterFloor(15, FLOOR15_HUB_ZONE);
  return {
    raw: exp,
    visitLocal(localZoneId) {
      return exp.visit(15, toFloor15SubZone(localZoneId));
    },
    walkRoute(fromLocal, toLocal) {
      const a = toFloor15SubZone(fromLocal);
      const b = toFloor15SubZone(toLocal);
      if (a === b) return false;
      const route = a < b ? `${a}--${b}` : `${b}--${a}`;
      return exp.walk(15, route);
    },
    chartFjord() {
      exp.chart(15, ['floor-015-crustflat', 'floor-015-cliffline-walk', 'floor-015-brine-mist-fen']);
      return exp.flush();
    },
    levelForLocal(localZoneId) {
      return exp.level(15, toFloor15SubZone(localZoneId));
    },
    canTravelToLocal(localZoneId) {
      return exp.canTravel(15, toFloor15SubZone(localZoneId));
    },
    known() {
      return exp.known(15);
    }
  };
}

/* ============================================================================
 * S15 — QUEST LOG & CROSS-TAB SAFE SINGLE-CLAIM REWARDS
 * ============================================================================ */
export const FLOOR15_QUEST_DEFS = defineQuests([
  {
    floor: 15,
    id: 'salt_convoy',
    title: '潮間帶鹽隊護航',
    steps: [{ id: 'accept' }, { id: 'resolve-route' }, { id: 'report' }],
    reward: { id: 'reward_f015_salt_convoy', col: 1800 }
  },
  {
    floor: 15,
    id: 'bell_listener',
    title: '盲眼測潮人與青銅共鳴管',
    steps: [{ id: 'accept' }, { id: 'plant-pipes' }, { id: 'report' }],
    reward: { id: 'item-f015-tide-gauge-dial', col: 1200 }
  },
  {
    floor: 15,
    id: 'quench_seal',
    title: '退潮底谷的鍛造鐵印',
    steps: [{ id: 'accept' }, { id: 'rub-stele' }, { id: 'report' }],
    reward: { id: 'reward_f015_quench_seal', col: 1200 }
  },
  {
    floor: 15,
    id: 'before_the_bell',
    title: '鐘響之前・沉潮海閘',
    steps: [{ id: 'accept' }, { id: 'unlock-winches' }, { id: 'clear-boss', needs: ['flag_f015_boss_cleared'] }],
    reward: { id: 'item-f015-tide-cleaver-falchion', col: 3000 }
  },
  {
    floor: 15,
    id: 'tide_niche_keeper',
    title: '避潮石龕巡查員（洛緹）',
    steps: [{ id: 'accept' }, { id: 'inspect-niches' }, { id: 'report' }],
    reward: { id: 'item-f015-hemp-cleat-boots', col: 1400 }
  }
]);

export function createFloor15QuestLog({ flags = () => undefined, storage = undefined, memoryOnly = false, readOnly = false } = {}) {
  return createQuestLog({
    quests: FLOOR15_QUEST_DEFS,
    flags,
    storage,
    memoryOnly,
    readOnly
  });
}

/* ============================================================================
 * S17 — LIFE SKILLS (ORE GATHERING, BRINE CRAFTING & CONSUMABLE USE)
 * ============================================================================ */
export function createFloor15LifeSkills({
  onEffect = () => {},
  now = () => Date.now(),
  hour = () => 12
} = {}) {
  return createLifeSkills({
    now,
    hour,
    nodes: [
      { id: 'ore_0', item: 'weathered_steel_ore', respawnMs: 30000, durationMs: 1600, xp: 10 },
      { id: 'ore_1', item: 'weathered_steel_ore', respawnMs: 30000, durationMs: 1600, xp: 10 },
      { id: 'ore_2', item: 'weathered_steel_ore', respawnMs: 30000, durationMs: 1600, xp: 10 }
    ],
    recipes: [
      {
        id: 'craft_anti_rust_oil',
        kind: 'brew',
        inputs: { salt_shell_shard: 1, weathered_steel_ore: 1 },
        output: { item: 'item-f015-salt-bath-oil', amount: 1 },
        xp: 12
      },
      {
        id: 'craft_hemp_cleat_boots',
        kind: 'forge',
        inputs: { weathered_steel_ore: 2, osprey_tendon: 1 },
        output: { item: 'item-f015-hemp-cleat-boots', amount: 1 },
        xp: 20
      }
    ],
    effects: {
      'item-f015-smoked-fjord-fillet': { hpAdd: 380, filletBuffMin: 45 },
      'item-f015-salt-bath-oil': { oilBuff: true, durabilityAdd: 15 }
    },
    onEffect
  });
}
