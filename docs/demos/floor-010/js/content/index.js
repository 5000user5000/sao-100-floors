/**
 * Floor 10 content — integration entry.
 *
 *   import { initFloor10Content, updateFloor10Content, i18n } from './js/content/index.js';
 *   const content = initFloor10Content({ THREE, scene, player, hud, audio, ... });
 *   // each frame:
 *   updateFloor10Content(dt, { player: { x, z }, input: { interactPressed, attackPressed, switchPressed } });
 *
 * ctx (all optional): THREE | T, scene, camera, document, player / state, getPlayerPosition(),
 *   models{} | loadModel(id), createGroundWarn (S43 factory), audio.play(name), hud{toast,dialog,showClear},
 *   damagePlayer(amount, info), setFlag(name, value), setTimeScale(s), onContentEvent(type, payload),
 *   locale, env{weather,hour}, bossAutoStart, combatTuning, bossTuning.
 * state (per frame, optional): player{x,z}|{px,pz}, hour, weather, zone, noise, iframeT, paused,
 *   input{interactPressed, attackPressed, switchPressed, feintPressed, parryPressed}.
 */

import { i18n, t, setLocale, getLocale } from './i18n.js';
import { createEnvController, ENV_SPEC, zoneAt } from './env-rules.js';
import { createNpcSystem, NPC_DEFS, getNpcById } from './npcs.js';
import { createQuestSystem, QUEST_DEFS, WORLD_OBJECTS } from './quests.js';
import { createCombatSystem, MONSTER_DEFS, ALLOWED_MONSTER_MODELS } from './combat.js';
import { createBossSystem, BOSS_SPEC } from './boss.js';
import { createEmitter, playerPos, forwardToCtx, notify } from './util.js';

let current = null;

export function initFloor10Content(ctx = {}) {
  if (current) { try { current.dispose(); } catch (err) { console.error('[floor10 content] previous dispose failed', err); } }
  if (ctx.locale) setLocale(ctx.locale);
  const events = createEmitter();
  const deps = {};

  const env = createEnvController(ctx, deps);
  const quests = createQuestSystem(ctx, deps);
  deps.quests = quests;
  deps.env = env;
  const npcs = createNpcSystem(ctx, deps);
  quests.attachNpcs(npcs);
  npcs.attachQuests(quests);
  const combat = createCombatSystem(ctx, deps);
  const boss = createBossSystem(ctx, deps);

  const relay = (source) => source.events.on('*', ({ type, payload }) => {
    events.emit(type, payload);
    forwardToCtx(ctx, type, payload);
  });
  [env, quests, npcs, combat, boss].forEach(relay);

  // combat kills → quest progress
  combat.on('monsterDefeated', (info) => {
    quests.onKill(info);
  });

  // quest flags → environment / boss arena modifiers
  quests.on('flag', ({ flag, value }) => {
    env.setFlags({ [flag]: value });
    if (flag === 'flag_f010_caravan_seed_to_f011' && value) quests.applyWorldChange('main_supply_early', { flag });
  });
  quests.on('questUpdate', ({ id, step, branch }) => {
    if (id === 'main' && step === 'S2B_forced_breakthrough' && branch === 'B') combat.triggerAmbush('armored_warrior');
  });
  quests.on('worldChange', ({ change }) => {
    notify(ctx, t('ui.worldChanged', { change }), 'world');
    npcs.refreshPlacements();
  });
  boss.on('clear', () => { npcs.refreshPlacements(); });

  // locale changes → labels refresh lazily through t(); emit for HUD
  const offLocale = i18n.onLocaleChange((next, prev) => {
    events.emit('localeChange', { locale: next, prev });
    forwardToCtx(ctx, 'localeChange', { locale: next, prev });
  });

  let lastModifiers = env.getActiveModifiers({});
  let lastInteract = false;

  function handleInteraction(state) {
    const pressed = !!(state?.input?.interactPressed || state?.interactPressed);
    const edge = pressed && !lastInteract;
    lastInteract = pressed;
    if (!edge && !state?.interact) return null;
    const p = playerPos(ctx, state);
    const npcHit = npcs.findNearest(p);
    const objHit = quests.nearestObject(p);
    if (npcHit && (!objHit || npcHit.distance <= objHit.distance + 0.4)) return npcs.interact(npcHit.id);
    if (objHit) return quests.interactObject(objHit.id, state?.interactOptions || {});
    return null;
  }

  function update(dt, state = {}) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    const carrying = quests.isCarryingChild();
    lastModifiers = env.update(dt, { ...state, carrying }) || lastModifiers;
    const s = { ...state, modifiers: lastModifiers };
    quests.update(dt, s);
    npcs.update(dt, s);
    combat.update(dt, s);
    boss.update(dt, s);
    const interaction = handleInteraction(state);
    return { modifiers: lastModifiers, interaction };
  }

  function getSnapshot() {
    return {
      locale: getLocale(),
      env: env.snapshot(),
      modifiers: lastModifiers,
      npcs: npcs.snapshot(),
      quests: quests.snapshot(),
      combat: combat.snapshot(),
      boss: boss.snapshot(),
    };
  }

  const handle = {
    i18n, env, npcs, quests, combat, boss, events,
    ready: Promise.allSettled([boss.ready, npcs.ready]),
    on: events.on,
    update,
    interact: (state = {}) => handleInteraction({ ...state, interact: true }),
    getSnapshot,
    dispose() {
      offLocale();
      [boss, combat, npcs, quests, env].forEach(s => { try { s.dispose?.(); } catch (err) { console.error('[floor10 content] dispose failed', err); } });
      events.clear();
      if (current === handle) current = null;
    },
  };
  current = handle;
  try { ctx.onContentReady?.(handle); } catch (err) { console.error('[floor10 content] onContentReady failed', err); }
  return handle;
}

export function updateFloor10Content(dt, state = {}) {
  return current ? current.update(dt, state) : null;
}

export function getFloor10Content() { return current; }

export {
  i18n, t,
  ENV_SPEC, zoneAt,
  NPC_DEFS, getNpcById,
  QUEST_DEFS, WORLD_OBJECTS,
  MONSTER_DEFS, ALLOWED_MONSTER_MODELS,
  BOSS_SPEC,
  createEnvController, createNpcSystem, createQuestSystem, createCombatSystem, createBossSystem,
};

/**
 * Core bridge compatibility (js/core/contentBridge.js looks for initContent / default function,
 * updateContent, onSave, onLoad).
 */
export const initContent = initFloor10Content;
export function updateContent(dt, state = {}) { return updateFloor10Content(dt, state); }
export function onSave() { return current ? { version: 1, quests: current.quests.serialize(), locale: getLocale() } : null; }
export function onLoad(data) {
  if (!current || !data) return false;
  if (data.locale) setLocale(data.locale);
  if (data.quests) current.quests.restore(data.quests);
  current.npcs.refreshPlacements();
  return true;
}

export default initFloor10Content;
