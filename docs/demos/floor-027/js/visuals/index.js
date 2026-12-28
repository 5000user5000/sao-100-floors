/**
 * Floor 27 visuals entry — unified mount point for js/core/.
 *
 *   import { initFloor27Visuals, updateFloor27Visuals } from './visuals/index.js';
 *   const visuals = await initFloor27Visuals({ THREE, scene, camera, renderer, player });
 *   // each frame:
 *   updateFloor27Visuals(dt, state);   // or visuals.update(dt, state)
 *
 * Three.js resolution: ctx.THREE (preferred; js/core/main.js does
 * `import * as THREE from 'three'`), else dynamic import('three') which resolves
 * through floor-027/index.html's importmap to ../floor-041/three.module.min.js.
 * The modules themselves never import 'three', so they stay path-agnostic.
 */

import * as PBR from './snow-cobble-pbr.js';
import * as VFX from './combat-vfx.js';
import * as HUD from './sao-hud.js';

export * from './snow-cobble-pbr.js';
export * from './combat-vfx.js';
export * from './sao-hud.js';

let active = null;

async function resolveThree(ctx) {
  if (ctx && ctx.THREE && ctx.THREE.Scene) return ctx.THREE;
  if (ctx && ctx.three && ctx.three.Scene) return ctx.three;
  try {
    const mod = await import('three');
    return mod;
  } catch (err) {
    throw new Error('initFloor27Visuals: Three.js not available. Pass ctx.THREE (floor-027 importmap specifier "three"). ' + (err && err.message));
  }
}

function playerFrom(state, ctx) {
  return (state && (state.player || state.hero)) || ctx.player || null;
}

/**
 * Mount the Floor 27 visuals.
 * @param {object} ctx see VISUALS_CONTRACT.md
 * @returns {Promise<object>} handle
 */
export async function initFloor27Visuals(ctx = {}) {
  if (active && !ctx.allowMultiple) { try { active.dispose(); } catch (err) { console.error('[floor027] visuals dispose failed', err); } }
  const THREE = await resolveThree(ctx);
  const flags = Object.assign({ pbr: true, vfx: true, hud: true }, ctx.modules || {});
  // Respect the default snow scenery: when the page runs with ?snow=0 the rig stays subtle.
  let snowOn = ctx.snow;
  if (snowOn == null && typeof location !== 'undefined') {
    try { snowOn = new URLSearchParams(location.search).get('snow') !== '0'; } catch (err) { console.error('[floor027] snow query parse failed', err); snowOn = true; }
  }
  const pbrCtx = Object.assign({}, ctx, { pbr: Object.assign({}, ctx.pbr || {}) });
  if (snowOn === false) {
    pbrCtx.pbr.cobble = Object.assign({ snowAmount: 0 }, pbrCtx.pbr.cobble || {});
    pbrCtx.pbr.roof = Object.assign({ coverage: 0 }, pbrCtx.pbr.roof || {});
  }

  const pbr = flags.pbr !== false && ctx.scene ? PBR.createSnowPbrRig(THREE, pbrCtx) : null;
  // Authored seamless 1024² PBR sets: snow cobble on the terrain, frost rock on corridor / arena stone.
  if (pbr && pbr.materials && pbr.materials.snowCobble) {
    const sets = await PBR.loadSeamlessPbrSets(THREE);
    PBR.applySeamlessSnowCobble(pbr.materials.snowCobble, sets);
    pbr.frostRockMeshes = PBR.applyFrostRockTo(THREE, ctx.scene, sets);
    pbr.seamlessSets = sets;
  }
  const vfx = flags.vfx !== false && ctx.scene ? VFX.createCombatVfx(THREE, ctx) : null;
  const hud = flags.hud !== false && typeof document !== 'undefined' ? HUD.createSaoHud(ctx) : null;
  if (vfx && ctx.lang) vfx.setLang(ctx.lang);

  let disposed = false;
  const handle = {
    THREE, pbr, vfx, hud, snow: snowOn !== false,
    update(dt, state = {}) {
      if (disposed) return;
      const s = state || {};
      if (pbr) pbr.update(dt, s);
      if (vfx) {
        const scale = s.timeScale ?? 1;
        vfx.update((dt || 0) * scale);
        if (Array.isArray(s.events)) for (const ev of s.events) handleEvent(ev);
      }
      if (hud) hud.update(dt, s.hud ? Object.assign({}, s, s.hud) : s);
    },
    setLang(l) { if (vfx) vfx.setLang(l); if (hud) hud.setLang(l); },
    setLamps(lamps) { if (pbr) pbr.setLamps(lamps); },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (pbr) pbr.dispose();
      if (vfx) vfx.dispose();
      if (hud) hud.dispose();
      if (active === handle) active = null;
    },
  };

  /** Optional: feed combat.js events ({type, ...payload}) straight into VFX. */
  function handleEvent(ev) {
    if (!vfx || !ev) return;
    const at = ev.position || ev.at || (ev.x != null ? { x: ev.x, y: ev.y ?? 1, z: ev.z } : null);
    switch (ev.type) {
      case 'hit':
        if (at) { vfx.damageNumber(at, ev.damage ?? ev.dmg ?? 0, { crit: !!ev.crit, heavy: !!ev.heavy, kind: ev.kind }); vfx.hitSpark(at, { heavy: !!ev.heavy || !!ev.crit }); }
        break;
      case 'playerHurt':
        if (at) vfx.damageNumber(at, ev.damage ?? 0, { kind: 'hurt' });
        break;
      case 'parried':
      case 'block':
        if (at) { vfx.damageNumber(at, ev.damage ?? 0, { kind: 'block' }); vfx.hitSpark(at, { heavy: true, count: 22 }); }
        break;
      case 'switch':
        vfx.skillCallout({ zh: 'Switch!', en: 'Switch!' }, at || ev.player, { life: 1.1 });
        if (at) vfx.slashTrail({ position: at, color: '#ffd27a', radius: 2.1, life: 0.24 });
        break;
      case 'dodge':
        if (at) vfx.slashTrail({ position: at, color: 'pale', radius: 1.2, arc: Math.PI * 0.5, life: 0.14 });
        break;
      case 'heal':
        if (at) vfx.damageNumber(at, ev.amount ?? ev.damage ?? 0, { kind: 'heal' });
        break;
      case 'skill':
        vfx.slashTrail(Object.assign({ position: at }, ev.trail || {}));
        if (ev.name) vfx.skillCallout(ev.name, at || ev.player);
        break;
      case 'kill':
        if (at) vfx.polygonShatter(at, { exp: ev.exp, col: ev.col, target: ev.target });
        break;
      case 'telegraph':
        if (ev.area) { const tg = vfx.telegraph(ev.area, { duration: ev.windup }); ev.handle = tg; }
        break;
      case 'bossDefeated':
      case 'bossClear':
        vfx.bossSettlement(at || { x: 174, y: 2.2, z: 0 }, ev);
        break;
      default:
        break;
    }
  }
  handle.handleEvent = handleEvent;
  handle.playerFrom = (state) => playerFrom(state, ctx);

  active = handle;
  return handle;
}

/** Frame update for the active instance created by initFloor27Visuals. */
export function updateFloor27Visuals(dt, state = {}) {
  if (active) active.update(dt, state);
}

export function getFloor27Visuals() { return active; }

export function disposeFloor27Visuals() { if (active) active.dispose(); }

export default initFloor27Visuals;
