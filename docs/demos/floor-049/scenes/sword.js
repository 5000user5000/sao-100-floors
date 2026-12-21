// Owner: valley-floor builder. The first-person sword (built from three.js primitives, no model file) and the pure rules of the swing and of the
// spider that hunts you on foot. Nothing here is lit by the setting files: every number below is a stage choice for game feel, except where it says it is read.
// Ground rules (spawn distance = spec.night.detectM, the 4 s judgement = SPIDER_EVERY_S) stay in features/valley.js and the yaml.
export const SWING = {windup: 0.14, strike: 0.14, recover: 0.3, lock: 0.12};   // seconds; a click inside windup+strike+recover+lock is ignored (no spam)
export const SWING_TOTAL = SWING.windup + SWING.strike + SWING.recover + SWING.lock;
export const REACH = 1.6, ARC = 1.2;     // metres from the eye (about a 1 m blade plus the arm), half-angle in radians (~70 deg) of the fan in front of you
export const SPIDER_R = 1.0, SPIDER_SPEED = 2.4, GRAB_DIST = 1.3, GRAB_DELAY = 0.5, DEATH_S = 1;   // body radius m, crawl m/s, it grabs this close after this long, death animation s
export const LOSE_TRACK_S = 1.2;         // standing still / lantern lit: the spider stops, then gives up after this long

/** 'windup' | 'strike' | 'recover' | null for a swing that has run t seconds. */
export function swingPhase(t){
  if (t < SWING.windup) return 'windup';
  if (t < SWING.windup + SWING.strike) return 'strike';
  return t < SWING.windup + SWING.strike + SWING.recover ? 'recover' : null;
}

/** Pure. Is a spider at (sx,sz) inside the fan of a player at (px,pz) facing `heading` (radians from +x toward +z)? */
export function swingHits(px, pz, heading, sx, sz){
  const dx = sx - px, dz = sz - pz, d = Math.hypot(dx, dz);
  if (d > REACH + SPIDER_R) return false;
  if (d <= SPIDER_R) return true;   // on top of you: any swing connects
  let a = Math.atan2(dz, dx) - heading; a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) <= ARC;
}

/** A new spider at `dist` metres, in front of the player (bearing varies with n). */
export function spawnSpider(px, pz, heading, dist, n){
  const a = heading + (((n * 0.618) % 1) - 0.5) * 1.2;
  return {x: px + Math.cos(a) * dist, z: pz + Math.sin(a) * dist, hold: 0, idle: 0, dead: 0, counted: false};
}

/** Pure-ish. Advance a spider by dt real seconds. hunting = the grab rule still holds (dark, night, foot section, you moving).
 *  Returns 'grab' (it got you), 'gone' (lost track / death animation over) or null. */
export function stepSpider(sp, px, pz, hunting, dt){
  if (sp.dead > 0){ sp.dead -= dt; return sp.dead <= 0 ? 'gone' : null; }
  if (!hunting){ sp.idle += dt; sp.hold = 0; return sp.idle >= LOSE_TRACK_S ? 'gone' : null; }
  sp.idle = 0;
  const dx = px - sp.x, dz = pz - sp.z, d = Math.hypot(dx, dz);
  if (d > GRAB_DIST){ const s = Math.min(SPIDER_SPEED * dt, d - GRAB_DIST); sp.x += dx / d * s; sp.z += dz / d * s; return null; }
  sp.hold += dt;
  return sp.hold >= GRAB_DELAY ? 'grab' : null;
}

// rest -> windup (cocked high on the right) -> strike (across to the left) -> recover (back to rest). {x,y,z} offset from the eye, {rx,ry,rz} euler
const K = {
  rest:   {x: 0.66, y: -0.5,  z: -0.7,  rx: -1.1, ry: 0.1, rz: 0.12},
  windup: {x: 0.42, y: -0.26, z: -0.5,  rx: -0.6, ry: 0.5,  rz: -0.7},
  strike: {x: -0.12, y: -0.42, z: -0.8, rx: -1.45, ry: -0.4, rz: 1.5}
};
const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };

/** Pure. The sword's pose t seconds into a swing (t = null: resting). */
export function swordPose(t){
  if (t == null) return K.rest;
  const ph = swingPhase(t);
  if (ph === 'windup') return mix(K.rest, K.windup, ease(t / SWING.windup));
  if (ph === 'strike') return mix(K.windup, K.strike, (t - SWING.windup) / SWING.strike);   // linear: a clean, fast cut
  if (ph === 'recover') return mix(K.strike, K.rest, ease((t - SWING.windup - SWING.strike) / SWING.recover));
  return K.rest;
}

/** A one-handed straight sword, ~1 m: blade, fuller, tip, guard, grip, pommel. `root` has its origin at the hand and points the blade along +y. */
export function buildSword(THREE){
  const root = new THREE.Group(); root.scale.setScalar(0.75);   // a 0.75 scale keeps a ~1 m sword from filling the view at arm's length
  // cold grey steel and dark brass, unlit materials whose brightness tintSword sets each frame: the lantern's point light sits 0.5 m away and would blow a lit material out to white
  const mat = hex => { const m = new THREE.MeshBasicMaterial({color: hex, fog: false}); m.userData.base = new THREE.Color(hex); return m; };
  const steel = mat(0x8c96a2), dark = mat(0x3a3e45), gold = mat(0x8a7a55);
  steel.vertexColors = true;
  root.userData.mats = [steel, dark, gold];
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.frustumCulled = false; root.add(m); return m; };
  // blade: a flat diamond section (a centre ridge, two bevels), 0.07 wide on 0.84 long (1/12). Vertex colours make the left bevel dark and the right one light, so it reads as steel turning in the light
  const bevel = g => { g.scale(1, 1, 0.2); const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++){ const x = p.getX(i), v = x < -0.001 ? 0.45 : x > 0.001 ? 1 : 0.75; c.set([v, v, v], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  add(bevel(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 4, 1, true)), steel, 0.55);
  add(bevel(new THREE.ConeGeometry(0.035, 0.12, 4, 1, true)), steel, 0.97);
  add(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8), dark, 0.09);                 // grip
  add(new THREE.SphereGeometry(0.036, 8, 6), gold, -0.01);                           // pommel
  add(new THREE.BoxGeometry(0.3, 0.032, 0.055), gold, 0.195);                        // guard
  return root;
}

/** Set how bright the sword reads: k 0..1 (night with the lantern out is low), warm 0..1 pulls it toward the lantern's amber. */
export function tintSword(root, k, warm){
  for (const m of root.userData.mats) m.color.copy(m.userData.base).multiplyScalar(k).multiply({r: 1 + 0.25 * warm, g: 1, b: 1 - 0.25 * warm});
}
