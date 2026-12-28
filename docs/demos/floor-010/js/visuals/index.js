/**
 * Floor 10 visuals — unified entry.
 *
 *   import { initFloor10Visuals } from './js/visuals/index.js';
 *   const visuals = initFloor10Visuals({ THREE, scene, camera, renderer, hero, ... });
 *   // each frame
 *   visuals.update(dt, state);   // or updateFloor10Visuals(dt, state)
 *   visuals.dispose();          // or disposeFloor10Visuals()
 *
 * See VISUALS_CONTRACT.md for the ctx / state schema.
 * THREE is injected via ctx (THREE | T); nothing here imports 'three' directly.
 */

import {
  createFloor10Materials, createWetCobblestoneMaterial, setWetness, createLanternMaterial,
  createShojiWindowMaterial, createWoodInteriorGlowMaterial, createBambooDapple, createBambooGoboSpot,
  createHeroLightRig, applyRimLight, createPointLightPool, injectWetSheen, setWetSheenLamps,
  generateWetCobblestoneCanvases, generateBambooGoboCanvas,
} from './pbr-materials.js';
import { createCombatVfx, coversArea, TRAIL_COLOR, RIBBON_LIFE } from './combat-vfx.js';
import {
  createSaoHud, MARKER_COLORS, FLOOR10_BOUNDS, DEFAULT_CAMERA_PRESETS, DEFAULT_SKILLS,
} from './sao-hud.js';

export {
  createFloor10Materials, createWetCobblestoneMaterial, setWetness, createLanternMaterial,
  createShojiWindowMaterial, createWoodInteriorGlowMaterial, createBambooDapple, createBambooGoboSpot,
  createHeroLightRig, applyRimLight, createPointLightPool, injectWetSheen, setWetSheenLamps,
  generateWetCobblestoneCanvases, generateBambooGoboCanvas,
  createCombatVfx, coversArea, TRAIL_COLOR, RIBBON_LIFE,
  createSaoHud, MARKER_COLORS, FLOOR10_BOUNDS, DEFAULT_CAMERA_PRESETS, DEFAULT_SKILLS,
};

export const FLOOR10_VISUALS_VERSION = '1.0.0';

let current = null;

function safe(label, fn, fallback) {
  try { return fn(); } catch (e) {
    console.error('[floor10 visuals] ' + label + ' failed', e);
    return fallback;
  }
}

function heroOf(ctx) {
  return ctx?.hero || ctx?.avatar?.group || ctx?.avatar || ctx?.playerMesh || ctx?.player?.mesh || ctx?.player?.avatar?.group || null;
}

function playerFromState(state, ctx) {
  const s = state || {};
  const cands = [s.player?.position, s.player, s, ctx?.player?.position, ctx?.player?.state];
  for (const c of cands) {
    if (!c) continue;
    const x = c.x ?? c.px, z = c.z ?? c.pz;
    if (Number.isFinite(x) && Number.isFinite(z)) {
      return { x, z, y: Number.isFinite(c.y) ? c.y : 0, yaw: c.yaw ?? s.yaw ?? 0, php: c.php ?? s.php, burstT: c.burstT ?? s.burstT };
    }
  }
  return null;
}

/**
 * Initialise all visual modules. Every ctx field is optional; missing pieces are skipped.
 * Calling again disposes the previous instance.
 */
export function initFloor10Visuals(ctx = {}) {
  if (current) safe('dispose previous', () => current.dispose());
  ctx = ctx || {};
  const flags = { materials: true, vfx: true, hud: true, ...(ctx.visuals || {}) };

  const materials = flags.materials !== false
    ? safe('materials', () => createFloor10Materials(ctx, ctx.materialsOptions || {}), null)
    : null;
  const vfx = flags.vfx !== false
    ? safe('vfx', () => createCombatVfx(ctx, ctx.vfxOptions || {}), null)
    : null;
  const hud = flags.hud !== false
    ? safe('hud', () => createSaoHud(ctx, ctx.hudOptions || {}), null)
    : null;

  let disposed = false;
  let frames = 0;

  const controller = {
    version: FLOOR10_VISUALS_VERSION,
    ctx,
    materials,
    vfx,
    hud,
    get disposed() { return disposed; },

    /** Bind / rebind the hero object for the fill + rim rig (e.g. after async GLB load). */
    bindHero(obj) { return materials?.bindHero?.(obj) ?? 0; },

    update(dt = 0, state = {}) {
      if (disposed) return;
      state = state || {};
      frames++;
      const p = playerFromState(state, ctx);
      const merged = p ? { ...state, player: { ...(typeof state.player === 'object' ? state.player : {}), ...p } } : state;
      if (!merged.camera && ctx.camera) merged.camera = ctx.camera;
      // late hero binding (avatar loads asynchronously)
      if (materials?.heroRig && !materials.heroRig.hero && frames % 30 === 1) {
        const h = heroOf(ctx);
        if (h) materials.bindHero(h);
      }
      if (state.paused) return;
      safe('materials.update', () => materials?.update?.(dt, merged));
      safe('vfx.update', () => vfx?.update?.(dt, merged));
      safe('hud.update', () => hud?.update?.(dt, merged));
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      safe('materials.dispose', () => materials?.dispose?.());
      safe('vfx.dispose', () => vfx?.dispose?.());
      safe('hud.dispose', () => hud?.dispose?.());
      if (current === controller) current = null;
    },
  };

  current = controller;
  return controller;
}

export function updateFloor10Visuals(dt = 0, state = {}) {
  current?.update(dt, state);
}

export function disposeFloor10Visuals() {
  current?.dispose();
  current = null;
}

export function getFloor10Visuals() { return current; }

export const initVisuals = initFloor10Visuals;
export default initFloor10Visuals;
