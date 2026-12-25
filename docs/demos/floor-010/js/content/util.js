/**
 * Floor 10 content — shared helpers (internal).
 * THREE access, ctx normalization, tiny event bus, procedural mesh helpers.
 * Everything degrades gracefully when ctx fields are missing.
 */

export function resolveTHREE(ctx) {
  return ctx?.THREE || ctx?.T || globalThis.THREE || null;
}

export function resolveScene(ctx) {
  return ctx?.scene || ctx?.world?.scene || null;
}

/** Normalize player position from many possible shapes: {x,z}, {px,pz}, Vector3, ctx.getPlayerPosition(). */
export function playerPos(ctx, state) {
  const cand = [
    state?.player?.position, state?.player, state?.position,
    state && (state.px !== undefined) ? state : null,
    ctx?.player?.position, ctx?.player,
    ctx?.state?.player, ctx?.state, ctx?.S,
  ];
  if (typeof ctx?.getPlayerPosition === 'function') {
    try { const p = ctx.getPlayerPosition(); if (p) cand.unshift(p); } catch (err) { console.error('[floor10] getPlayerPosition failed', err); }
  }
  for (const c of cand) {
    if (!c) continue;
    const x = c.x ?? c.px;
    const z = c.z ?? c.pz;
    if (Number.isFinite(x) && Number.isFinite(z)) return { x, z, y: Number.isFinite(c.y) ? c.y : 0 };
  }
  return { x: 0, z: 44, y: 0 };
}

export function dist2(a, b) {
  return Math.hypot((a.x ?? 0) - (b.x ?? 0), (a.z ?? 0) - (b.z ?? 0));
}

export function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

export function createEmitter() {
  const map = new Map();
  return {
    on(type, cb) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(cb);
      return () => map.get(type)?.delete(cb);
    },
    off(type, cb) { map.get(type)?.delete(cb); },
    emit(type, payload) {
      const set = map.get(type);
      if (set) for (const cb of [...set]) { try { cb(payload); } catch (e) { console.warn('[floor10] listener error', type, e); } }
      const any = map.get('*');
      if (any && type !== '*') for (const cb of [...any]) { try { cb({ type, payload }); } catch (err) { console.error('[floor10] listener error', type, err); } }
    },
    clear() { map.clear(); },
  };
}

/** Forward an event to optional ctx hooks: ctx.onContentEvent(type, payload) and ctx.events.emit. */
export function forwardToCtx(ctx, type, payload) {
  try { ctx?.onContentEvent?.(type, payload); } catch (e) { console.warn('[floor10] ctx.onContentEvent failed', e); }
  try { ctx?.events?.emit?.(type, payload); } catch (err) { console.error('[floor10] ctx.events.emit failed', err); }
}

export function playSound(ctx, name, opts) {
  try {
    if (typeof ctx?.audio?.play === 'function') return ctx.audio.play(name, opts);
    if (typeof ctx?.playSound === 'function') return ctx.playSound(name, opts);
    if (typeof ctx?.sfx === 'function') return ctx.sfx(name, opts);
  } catch (err) { console.error('[floor10] audio play failed', err); }
  return undefined;
}

export function notify(ctx, text, kind = 'info') {
  try {
    if (typeof ctx?.hud?.toast === 'function') return ctx.hud.toast(text, kind);
    if (typeof ctx?.hud?.message === 'function') return ctx.hud.message(text, kind);
    if (typeof ctx?.msg === 'function') return ctx.msg(text, kind);
    if (typeof ctx?.ui?.msg === 'function') return ctx.ui.msg(text, kind);
  } catch (err) { console.error('[floor10] HUD notify failed', err); }
  return undefined;
}

export function getDocument(ctx) {
  return ctx?.document || (typeof document !== 'undefined' ? document : null);
}

// ---------- procedural mesh helpers (only used when THREE + scene exist) ----------

export function mat(THREE, color, opts = {}) {
  const params = { color, ...opts };
  if (THREE.MeshStandardMaterial) return new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.05, ...params });
  if (THREE.MeshLambertMaterial) return new THREE.MeshLambertMaterial(params);
  return new THREE.MeshBasicMaterial(params);
}

export function mesh(THREE, geometry, material, name) {
  const m = new THREE.Mesh(geometry, material);
  if (name) m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function disposeObject(obj) {
  if (!obj) return;
  obj.traverse?.(o => {
    o.geometry?.dispose?.();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); }
  });
  obj.parent?.remove?.(obj);
}

/** Low-poly Japanese figure: hakama, kimono sleeves, obi, head and hair. */
export function makeHumanoid(THREE, { robe = 0x33415e, skin = 0xe8c4a0, hair = 0x222222, height = 1.7, hat = null, child = false } = {}) {
  const g = new THREE.Group();
  const h = child ? height * 0.72 : height;
  const robeMat = mat(THREE, robe);
  const darkMat = mat(THREE, 0x2a2420);
  for (const sx of [-1, 1]) {
    const leg = mesh(THREE, new THREE.CylinderGeometry(h * 0.042, h * 0.05, h * 0.36, 6), darkMat, 'leg');
    leg.position.set(sx * h * 0.065, h * 0.18, 0);
    g.add(leg);
  }
  const hakama = mesh(THREE, new THREE.CylinderGeometry(h * 0.15, h * 0.21, h * 0.32, 8), robeMat, 'hakama');
  hakama.position.y = h * 0.4;
  const torso = mesh(THREE, new THREE.CylinderGeometry(h * 0.125, h * 0.15, h * 0.28, 8), robeMat, 'torso');
  torso.position.y = h * 0.66;
  for (const sx of [-1, 1]) {
    const sleeve = mesh(THREE, new THREE.CylinderGeometry(h * 0.045, h * 0.062, h * 0.26, 6), robeMat, 'sleeve');
    sleeve.position.set(sx * h * 0.175, h * 0.64, 0.01);
    sleeve.rotation.z = sx * 0.42;
    g.add(sleeve);
  }
  const obi = mesh(THREE, new THREE.CylinderGeometry(h * 0.158, h * 0.158, h * 0.055, 8), mat(THREE, 0xc4a15a), 'obi');
  obi.position.y = h * 0.53;
  const head = mesh(THREE, new THREE.SphereGeometry(h * 0.115, 10, 8), mat(THREE, skin), 'head');
  head.position.y = h * 0.86;
  const hairM = mesh(THREE, new THREE.SphereGeometry(h * 0.122, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(THREE, hair), 'hair');
  hairM.position.y = h * 0.875;
  g.add(hakama, torso, obi, head, hairM);
  if (hat === 'kasa') {
    const k = mesh(THREE, new THREE.ConeGeometry(h * 0.28, h * 0.13, 12), mat(THREE, 0x8a7a4a), 'kasa');
    k.position.y = h * 0.98;
    g.add(k);
  }
  g.userData.procedural = true;
  g.userData.height = h;
  return g;
}

/** Floating marker (quest "!" / interact diamond) above an object. */
export function makeMarker(THREE, color = 0xffd45a, y = 2.4) {
  const m = mesh(THREE, new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }), 'marker');
  m.position.y = y;
  m.castShadow = false;
  return m;
}

export function makeLantern(THREE, lit = false) {
  const g = new THREE.Group();
  const base = mesh(THREE, new THREE.CylinderGeometry(0.22, 0.28, 0.25, 8), mat(THREE, 0x6d6a63), 'lantern-base');
  base.position.y = 0.12;
  const post = mesh(THREE, new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8), mat(THREE, 0x7a776f), 'lantern-post');
  post.position.y = 0.7;
  const box = mesh(THREE, new THREE.BoxGeometry(0.36, 0.34, 0.36),
    new THREE.MeshStandardMaterial({ color: lit ? 0xffd28a : 0x8d8a80, emissive: lit ? 0xffa640 : 0x000000, emissiveIntensity: lit ? 1.2 : 0 }), 'lantern-box');
  box.position.y = 1.3;
  const roof = mesh(THREE, new THREE.ConeGeometry(0.36, 0.22, 4), mat(THREE, 0x5d5a52), 'lantern-roof');
  roof.position.y = 1.58;
  roof.rotation.y = Math.PI / 4;
  g.add(base, post, box, roof);
  g.userData.lightBox = box;
  return g;
}

export function setLanternLit(lantern, lit) {
  const box = lantern?.userData?.lightBox;
  if (!box?.material) return;
  if (box.material.emissive) box.material.emissive.setHex(lit ? 0xffa640 : 0x000000);
  box.material.emissiveIntensity = lit ? 1.2 : 0;
  box.material.color?.setHex(lit ? 0xffd28a : 0x8d8a80);
}

/** Clone a GLB scene and rebind skinned meshes onto the cloned skeleton. */
export function cloneSkinned(THREE, src) {
  if (!src) return null;
  let hasSkin = false;
  src.traverse((o) => { if (o.isSkinnedMesh) hasSkin = true; });
  if (!hasSkin) return src.clone(true);
  const map = new Map();
  const dst = src.clone(true);
  const walk = (a, b) => {
    map.set(a, b);
    a.children.forEach((c, i) => walk(c, b.children[i]));
  };
  walk(src, dst);
  src.traverse((o) => {
    if (!o.isSkinnedMesh || !o.skeleton) return;
    const cloned = map.get(o);
    if (!cloned) return;
    const bones = o.skeleton.bones.map((bone) => map.get(bone)).filter(Boolean);
    if (bones.length !== o.skeleton.bones.length) return;
    cloned.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses), o.bindMatrix);
  });
  return dst;
}

/** Ground a skinned figure using posed mesh bounds, then fall back to Box3. */
export function groundSkinned(THREE, obj) {
  if (!THREE?.Box3 || !obj) return obj;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let usedSkin = false;
  obj.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.skeleton?.update?.();
    o.computeBoundingBox?.();
    if (!o.boundingBox) return;
    const posed = o.boundingBox.clone().applyMatrix4(o.matrixWorld);
    box.union(posed);
    usedSkin = true;
  });
  if (!usedSkin || !Number.isFinite(box.min.y)) {
    const fallback = new THREE.Box3().setFromObject(obj);
    if (Number.isFinite(fallback.min.y)) obj.position.y -= fallback.min.y;
    return obj;
  }
  obj.position.y -= box.min.y;
  return obj;
}

/** Try to obtain a model from ctx: ctx.models[id] / ctx.assets[id] / ctx.loadModel(id). Returns a clone or null. */
export async function tryGetModel(ctx, id) {
  if (!id) return null;
  const THREE = resolveTHREE(ctx);
  const clone = (o) => {
    if (!o) return null;
    const src = o.scene || o;
    try { return cloneSkinned(THREE, src); } catch (err) { console.error('[floor10] model clone failed', err); return null; }
  };
  const bag = ctx?.models || ctx?.assets || ctx?.sharedModels;
  if (bag) {
    const hit = bag[id] || (typeof bag.get === 'function' ? bag.get(id) : null);
    const c = clone(hit);
    if (c) return c;
  }
  if (typeof ctx?.loadModel === 'function') {
    try { return clone(await ctx.loadModel(id)); } catch (err) { console.error('[floor10] ctx.loadModel failed', id, err); return null; }
  }
  return null;
}

/** Normalize a loaded model to a target height and put its feet on y=0 (bounding-box normalization). */
export function normalizeModel(THREE, obj, targetHeight) {
  if (!THREE?.Box3 || !obj) return obj;
  try {
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y > 1e-4 && targetHeight) {
      const s = targetHeight / size.y;
      obj.scale.multiplyScalar(s);
    }
    const box2 = new THREE.Box3().setFromObject(obj);
    const c = new THREE.Vector3();
    box2.getCenter(c);
    obj.position.x -= c.x;
    obj.position.z -= c.z;
    obj.position.y -= box2.min.y;
  } catch (err) { console.error('[floor10] normalizeModel failed', err); }
  return obj;
}

const floorModelCache = new Map();

/** Load a Floor 10 local GLB (meshopt) and return a grounded clone. Failures are logged. */
export async function loadFloorModel(ctx, file, targetHeight) {
  const THREE = resolveTHREE(ctx);
  if (!THREE || !file) return null;
  const url = file.startsWith('models/') || file.startsWith('./') ? file.replace(/^\.\//, '') : ('models/' + file);
  try {
    if (!floorModelCache.has(url)) {
      floorModelCache.set(url, (async () => {
        const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
          import('../../vendor/loaders/GLTFLoader.js'),
          import('../../vendor/libs/meshopt_decoder.module.js'),
        ]);
        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.loadAsync('./' + url);
        if (!gltf?.scene) throw new Error('empty gltf scene: ' + url);
        return gltf.scene;
      })());
    }
    const scene = await floorModelCache.get(url);
    const clone = cloneSkinned(THREE, scene);
    clone.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.frustumCulled = !o.isSkinnedMesh;
      }
    });
    normalizeModel(THREE, clone, targetHeight);
    return groundSkinned(THREE, clone);
  } catch (err) {
    floorModelCache.delete(url);
    console.error('[floor10] local model load failed:', url, err);
    return null;
  }
}
