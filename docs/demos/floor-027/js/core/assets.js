// Model loading for Floor 27.
// - Protagonist: docs/shared/models/players/hero_kirito.glb (+ _low.glb) via shared rig loader.
// - Floor models: docs/demos/floor-027/models/MANIFEST.json (written by the models worker).
import * as THREE from 'three';
import { getSmartGltfLoader, loadModelFromUrl } from '../../../../shared/models/rig-loader.js';
import { getTerrainHeight } from './zones.js';

const SHARED_PLAYERS = new URL('../../../../shared/models/players/', import.meta.url);
const MODELS_BASE = new URL('../../models/', import.meta.url);

export const MANIFEST_URL = new URL('MANIFEST.json', MODELS_BASE).href;

export const HERO_SPEC = Object.freeze({
  id: 'hero_kirito',
  fullUrl: new URL('hero_kirito.glb', SHARED_PLAYERS).href,
  lowUrl: new URL('hero_kirito_low.glb', SHARED_PLAYERS).href,
  height: 1.74,
});

// Existing CC BY 4.0 models already in docs/demos/floor-027/models/ (vinish.dev).
export const BUILTIN_MODELS = Object.freeze({
  watchtower: { file: 'vinish-watchtower.glb', landmark: 'watchtower' },
  bridge:     { file: 'vinish-arched-garden-bridge.glb', landmark: 'bridge0' },
  pavilion:   { file: 'vinish-temple-bell-pavilion.glb', landmark: 'plazaBell' },
});

function prep(obj, castShadow = true) {
  obj.traverse(c => {
    if (c.isMesh) {
      c.castShadow = castShadow;
      c.receiveShadow = true;
    }
  });
  return obj;
}

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse(c => {
    if (c.isMesh) {
      c.geometry?.dispose?.();
    }
  });
}

function loadGltf(url) {
  const loader = getSmartGltfLoader();
  return new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
}

/**
 * Load hero_kirito. On lowPower/phone loads ONLY _low.glb to stay well inside mobile budgets.
 * On desktop loads full + low and allows switching LOD by camera distance.
 */
export async function loadHero({ lowPower = false } = {}) {
  const lowRes = await loadModelFromUrl(HERO_SPEC.lowUrl, { targetHeight: HERO_SPEC.height, role: 'player' });
  const fullRes = lowPower ? null : await loadModelFromUrl(HERO_SPEC.fullUrl, { targetHeight: HERO_SPEC.height, role: 'player' });
  const low = lowRes?.scene ?? lowRes?.root ?? (lowRes?.isObject3D ? lowRes : null);
  const full = fullRes?.scene ?? fullRes?.root ?? (fullRes?.isObject3D ? fullRes : null);
  if (!full && !low) return null;

  const group = new THREE.Group();
  group.name = HERO_SPEC.id;
  if (full) { full.name = 'hero_full'; prep(full, true); group.add(full); }
  if (low)  { low.name = 'hero_low'; prep(low, !lowPower); group.add(low); }

  let useLow = lowPower || !full;
  const apply = () => {
    if (full) full.visible = !useLow;
    if (low) low.visible = useLow || !full;
  };
  apply();

  return {
    group,
    full,
    low,
    setLod(preferLow) {
      if (lowPower) return;
      const next = !!preferLow && !!low;
      if (next !== useLow) { useLow = next; apply(); }
    },
  };
}

function normaliseManifest(raw) {
  const list = Array.isArray(raw) ? raw : (raw?.models ?? raw?.assets ?? []);
  return list.filter(Boolean).map(e => ({
    id: e.id ?? e.name ?? e.file,
    file: e.file ?? e.path ?? e.url,
    // MANIFEST.json stores metadata under "low" and the filename under "low_file".
    lowFile: e.low_file ?? (typeof e.low === 'string' ? e.low : null) ?? e.low_detail ?? null,
    scale: e.scale ?? 1,
    offset: e.offset ?? [0, 0, 0],
    rotation: e.rotation ?? [0, 0, 0],
    upAxis: e.upAxis ?? e.up ?? 'Y',
    collide: e.collide ?? false,
    placements: Array.isArray(e.placements) ? e.placements : [],
    landmark: e.landmark ?? null,
    placeholder: e.placeholder ?? null,
  }));
}

async function fetchManifest() {
  const res = await fetch(MANIFEST_URL, { cache: 'no-cache' });
  if (res.status === 404) return { missing: true, entries: [] };
  if (!res.ok) throw new Error('MANIFEST.json HTTP ' + res.status);
  const type = res.headers.get('content-type') || '';
  const text = await res.text();
  if (/text\/html/i.test(type) || /^\s*</.test(text)) return { missing: true, entries: [] };
  return { missing: false, entries: normaliseManifest(JSON.parse(text)) };
}

function resolveModelUrl(file) {
  if (/^(https?:)?\/\//.test(file) || file.startsWith('/')) return file;
  const clean = file.replace(/^\.?\//, '').replace(/^models\//, '');
  return new URL(clean, MODELS_BASE).href;
}

function applyTransform(obj, entry, placement = {}) {
  const s = placement.scale ?? entry.scale ?? 1;
  if (Array.isArray(s)) obj.scale.set(s[0], s[1], s[2]); else obj.scale.setScalar(s);
  const r = placement.rotation ?? entry.rotation ?? [0, 0, 0];
  obj.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0);
  if ((placement.upAxis ?? entry.upAxis) === '-Z') obj.rotateX(Math.PI / 2);
  const p = placement.position ?? [placement.x ?? 0, placement.y ?? 0, placement.z ?? 0];
  const off = placement.offset ?? entry.offset ?? [0, 0, 0];
  const y = placement.y ?? p[1];
  const ground = placement.ground !== false;
  obj.position.set(p[0] + (off[0] || 0), (ground && placement.y == null ? getTerrainHeight(p[0], p[2]) : (y || 0)) + (off[1] || 0), p[2] + (off[2] || 0));
}

/**
 * Load floor models from MANIFEST.json (using _low.glb automatically on lowPower/phone).
 * Skips loading unplaced manifest entries that are not landmarks so unused textures never bloat VRAM.
 * Always loads the 3 built-in vinish landmark GLBs when the manifest does not override them.
 */
export async function loadFloorModels({ scene, collision, onPlaced, lowPower = false } = {}) {
  const result = { manifestFound: false, loaded: {}, placed: [], missing: [], entries: [] };
  const mf = await fetchManifest();
  result.manifestFound = !mf.missing;
  const entries = mf.entries.slice();
  const hasId = new Set(entries.map(e => e.id));
  const LANDMARK_IDS = new Set(['watchtower027', 'thermometry027', 'dragon_pillar027', 'boss_pantong027']);
  for (const [id, v] of Object.entries(BUILTIN_MODELS)) {
    // Skip built-in vinish watchtower if watchtower027 is in MANIFEST.json
    if (id === 'watchtower' && hasId.has('watchtower027')) continue;
    if (!hasId.has(id)) {
      entries.push({ id, file: v.file, lowFile: null, scale: 1, offset: [0, 0, 0], rotation: [0, 0, 0], upAxis: 'Y', collide: false, placements: [], landmark: v.landmark ?? null });
    }
  }
  result.entries = entries;

  for (const entry of entries) {
    const isNeeded = entry.placements.length > 0 || !!entry.landmark || LANDMARK_IDS.has(entry.id);
    if (!isNeeded) continue;
    const chosenFile = (lowPower && entry.lowFile) ? entry.lowFile : entry.file;
    let gltf;
    try {
      gltf = await loadGltf(resolveModelUrl(chosenFile));
    } catch (err) {
      result.missing.push(entry.id);
      continue;
    }
    const template = prep(gltf.scene, !lowPower);
    result.loaded[entry.id] = template;
    for (const placement of entry.placements) {
      const obj = template.clone(true);
      applyTransform(obj, entry, placement);
      obj.name = placement.name ?? entry.id;
      obj.userData.manifestId = entry.id;
      scene.add(obj);
      result.placed.push(obj);
      if (collision && (placement.collide ?? entry.collide)) {
        const bb = new THREE.Box3().setFromObject(obj);
        if (!bb.isEmpty()) collision.addBox('glb:' + obj.name + ':' + result.placed.length, (bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, (bb.max.x - bb.min.x) / 2, (bb.max.z - bb.min.z) / 2, bb.min.y, bb.max.y - bb.min.y);
      }
      onPlaced?.(obj, entry, placement);
    }
  }
  return result;
}

/** Swap a procedural landmark for a loaded model, removing & disposing the replaced procedural mesh. */
export function replaceLandmark(landmark, template, { scale = 1, rotationY = 0 } = {}) {
  if (!landmark || !template) return null;
  const obj = template.clone(true);
  obj.position.copy(landmark.position);
  obj.rotation.y = landmark.rotation.y + rotationY;
  obj.scale.setScalar(scale);
  const parent = landmark.parent;
  if (parent) {
    parent.add(obj);
    parent.remove(landmark);
  }
  disposeObject(landmark);
  return obj;
}
