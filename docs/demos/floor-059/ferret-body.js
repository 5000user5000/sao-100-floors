// The wind-glider ferret's body, made here from nothing but numbers: one skin over 17 bones, and a gliding membrane between wrist and ankle.
// Long and low, 2.5 m with its tail; faces +z, stands on y = 0. The way of making a skin is that of wolf-body.js. Behaviour: ferret-rules.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P, distance, furMaterial, skin } from './wolf-body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const SIZE = 1.5;
const BONES = [['hips', null, 0, 0.23, -0.3], ['spine', 'hips', 0, 0.245, -0.08], ['chest', 'spine', 0, 0.235, 0.14], ['neck', 'chest', 0, 0.27, 0.27], ['head', 'neck', 0, 0.35, 0.43],
  ...['L', 'R'].flatMap((s) => { const k = s === 'L' ? 1 : -1; return [['arm' + s, 'chest', 0.075 * k, 0.21, 0.2], ['fore' + s, 'arm' + s, 0.1 * k, 0.11, 0.17], ['thigh' + s, 'hips', 0.075 * k, 0.22, -0.3], ['shank' + s, 'thigh' + s, 0.11 * k, 0.12, -0.25]]; }),
  ['tail0', 'hips', 0, 0.24, -0.42], ['tail1', 'tail0', 0, 0.23, -0.6], ['tail2', 'tail1', 0, 0.21, -0.8], ['tail3', 'tail2', 0, 0.2, -0.98]].map(([name, parent, x, y, z]) => ({ name, parent, p: V(x, y, z) }));
const INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i])), PAIRED = /^(arm|fore|thigh|shank)$/;
const FLESH = [
  P('hips', [0, 0.225, -0.36], [0, 0.235, -0.2], 0.086, 0.08, 0.95), P('spine', [0, 0.24, -0.2], [0, 0.245, 0.04], 0.078, 0.078, 0.95), P('chest', [0, 0.235, 0.04], [0, 0.235, 0.22], 0.084, 0.09, 0.92), P('neck', [0, 0.26, 0.24], [0, 0.34, 0.4], 0.085, 0.068, 0.95),
  P('head', [0, 0.355, 0.43], [0, 0.36, 0.49], 0.076, 0.066, 1.02, 0.04), P('head', [0, 0.345, 0.5], [0, 0.332, 0.585], 0.044, 0.024, 1, 0.04), P('head', [0.03, 0.335, 0.47], [0.02, 0.33, 0.54], 0.036, 0.024, 1, 0.03), P('head', [0, 0.338, 0.6], [0, 0.337, 0.606], 0.013, 0.011, 1.2, 0.01),
  P('head', [0.05, 0.408, 0.43], [0.074, 0.447, 0.42], 0.032, 0.027, 1, 0.016), // round ears
  P('arm', [0.065, 0.21, 0.2], [0.098, 0.11, 0.17], 0.052, 0.036, 0.9, 0.05), P('fore', [0.1, 0.11, 0.17], [0.102, 0.035, 0.2], 0.033, 0.027, 1, 0.025), P('fore', [0.102, 0.026, 0.2], [0.104, 0.02, 0.255], 0.027, 0.02, 1.2, 0.02),
  P('thigh', [0.06, 0.21, -0.32], [0.108, 0.12, -0.25], 0.068, 0.043, 0.85, 0.05), P('shank', [0.11, 0.12, -0.25], [0.11, 0.035, -0.32], 0.037, 0.026, 1, 0.025), P('shank', [0.11, 0.026, -0.32], [0.112, 0.02, -0.25], 0.026, 0.02, 1.2, 0.02),
  P('tail0', [0, 0.235, -0.42], [0, 0.23, -0.6], 0.05, 0.056, 1.15, 0.05), P('tail1', [0, 0.23, -0.6], [0, 0.21, -0.8], 0.058, 0.064, 1.25, 0.05), P('tail2', [0, 0.21, -0.8], [0, 0.2, -0.96], 0.064, 0.05, 1.25, 0.05), P('tail3', [0, 0.2, -0.96], [0, 0.195, -1.05], 0.05, 0.012, 1.2, 0.05)
];
function hold(x, y, z) {
  const by = new Map(), ax = Math.abs(x); let least = 9;
  for (const p of FLESH) { const d = distance(p, ax, y, z), b = PAIRED.test(p.b) ? p.b + (x < 0 ? 'R' : 'L') : p.b; if (d < (by.get(b) ?? 9)) by.set(b, d); least = Math.min(least, d); }
  const best = [...by].map(([b, d]) => [INDEX[b], Math.exp(-(d - least) / 0.022)]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, q) => s + q[1], 0); while (best.length < 4) best.push([0, 0]); return best.map(([b, w]) => [b, w / sum]);
}
const TONE = Object.fromEntries(Object.entries({ back: 0x6b4a25, side: 0xb08a4c, pale: 0xeadfbe, dark: 0x2b1c12, nose: 0x120c0a }).map(([k, v]) => [k, new THREE.Color(v)]));
function coat(c, q, n) {
  const w = Math.sin(q.x * 40 + q.z * 13) * Math.sin(q.y * 37 - q.z * 19) * 0.5, ax = Math.abs(q.x);
  c.copy(TONE.side).lerp(TONE.back, ease((n.y - 0.35) * 1.5 + 0.4 * w)).lerp(TONE.pale, ease(-n.y * 1.5 - 0.1 + 0.3 * w));
  if (q.z > -0.42) c.lerp(TONE.dark, 0.85 * ease((0.03 - ax) / 0.018 + 0.3 * w) * ease(n.y * 2 - 0.6) * ease((0.4 - q.z) / 0.06)); // a dark line down the back
  if (q.z < -0.5) for (const at of [-0.62, -0.76, -0.9]) c.lerp(TONE.dark, 0.7 * ease(1.4 - Math.abs(q.z - at) / 0.032)); if (q.z < -0.97) c.copy(TONE.dark); // a ringed tail
  if (q.y < 0.1 && q.z > -0.4) c.lerp(TONE.dark, ease((0.1 - q.y) / 0.05));
  if (q.z > 0.36 && q.y > 0.29) { // the face: pale, with a dark mask over the eyes
    c.lerp(TONE.pale, 0.85 * ease((q.z - 0.4) / 0.05) * ease((0.4 - q.y) / 0.03)); c.lerp(TONE.dark, 0.95 * ease(1.9 - Math.hypot((ax - 0.05) * 0.7, (q.y - 0.375) * 1.5, (q.z - 0.525) * 0.7) / 0.022)); if (ax > 0.042 && q.y > 0.425) c.copy(n.z > 0.35 ? TONE.dark : TONE.pale); if (q.z > 0.602) c.copy(TONE.nose);
  }
}
function dress(g, holdAt, colorAt, fur) {
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3), rest = new Float32Array(n * 4), c = new THREE.Color(), q = V(), m = V();
  for (let i = 0; i < n; i++) { q.fromBufferAttribute(g.attributes.position, i); m.fromBufferAttribute(g.attributes.normal, i); holdAt(q).forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w; }); colorAt(c, q, m); c.toArray(col, i * 3); rest.set([q.x, q.y + 1, q.z, fur], i * 4); } // +1: the shader lays the hair along the body only above the wolf's knee
  g.deleteAttribute('uv'); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rest', new THREE.BufferAttribute(rest, 4)); return g.index ? g.toNonIndexed() : g;
}
const ROWS = 8, COLS = 5; // of the membrane, on each side
let made = null;
function make() {
  const list = [dress(skin(FLESH, [-0.22, -0.02, -1.1], [0.22, 0.48, 0.66], 0.0175), (q) => hold(q.x, q.y, q.z), coat, 0.8)], on = (b) => [[INDEX[b], 1], [0, 0], [0, 0], [0, 0]];
  for (const k of [1, -1]) { const e = V(k * 0.048, 0.378, 0.527); list.push(dress(new THREE.SphereGeometry(0.0165, 16, 12).translate(e.x, e.y, e.z), () => on('head'), (c, q) => c.set(q.clone().sub(e).normalize().dot(V(k * 0.6, 0.55, 0.58)) > 0.965 ? 0xffffff : 0x0c0806), 0)); for (const [b, z] of [['fore', 0.275], ['shank', -0.23]]) for (const o of [-0.016, 0, 0.016]) list.push(dress(new THREE.ConeGeometry(0.004, 0.026, 4).rotateX(Math.PI / 2 + 0.4).translate(k * 0.104 + o, 0.014, z), () => on(b + (k > 0 ? 'L' : 'R')), (c) => c.copy(TONE.nose), 0)); }
  const geometry = mergeGeometries(list); geometry.computeBoundingSphere();
  const web = new THREE.BufferGeometry(), col = [], index = [], c = new THREE.Color(); for (let s = 0; s < 2; s++) for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) { const u = i / ROWS, v = j / COLS; c.set(0xd58a3c).lerp(TONE.dark, v > 0.9 ? 0.75 : 0.55 * ease(2 * Math.abs(Math.sin(u * 9.4)) - 1.2) * v).lerp(TONE.pale, 0.35 * (1 - v)); c.toArray(col, col.length); if (i < ROWS && j < COLS) { const a = s * (ROWS + 1) * (COLS + 1) + i * (COLS + 1) + j, b = a + COLS + 1; index.push(a, b, a + 1, a + 1, b, b + 1); } }
  web.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); web.setIndex(index);
  return { geometry, fur: furMaterial(), web, hide: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x5a2c0c, emissiveIntensity: 0.35 }) };
}

/** One ferret. update(dt, { speed, crouch, glide, flat }): 0…1 each but the speed (m/s); it moves on the spot, the caller moves `root`. */
export function createFerretBody(seed = 0) {
  made ??= make(); const root = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(SIZE); root.add(inner);
  const bones = BONES.map(({ name }) => { const b = new THREE.Bone(); b.name = name; return b; }), by = Object.fromEntries(bones.map((b) => [b.name, b]));
  BONES.forEach(({ parent, p }, i) => { (parent ? by[parent] : inner).add(bones[i]); bones[i].position.copy(p); if (parent) bones[i].position.sub(BONES[INDEX[parent]].p); });
  const body = new THREE.SkinnedMesh(made.geometry, made.fur); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; inner.add(body); inner.updateMatrixWorld(true); body.bind(new THREE.Skeleton(bones), body.matrixWorld);
  const net = made.web.clone(), at = new THREE.BufferAttribute(new Float32Array(2 * (ROWS + 1) * (COLS + 1) * 3), 3); net.setAttribute('position', at); const web = new THREE.Mesh(net, made.hide); web.castShadow = true; web.frustumCulled = false; web.visible = false; inner.add(web);
  const inv = new THREE.Matrix4(), tip = (b, x, y, z) => V(x, y, z).applyMatrix4(by[b].matrixWorld).applyMatrix4(inv); let phase = seed * 2.1, t = seed * 3.7, crouch = 0, glide = 0, flat = 0, go = 0;
  return {
    root, bones: by, web,
    update(dt, { speed = 0, crouch: c = 0, glide: g = 0, flat: f = 0 }) {
      const k = Math.min(1, dt * 12); t += dt; crouch += (c - crouch) * k; glide += (g - glide) * Math.min(1, dt * 18); flat += (f - flat) * k; go += (clamp(speed / 5) - go) * k; phase += dt * (speed < 0.1 ? 0 : 5 + speed * 1.9);
      const run = go * (1 - glide), bend = run * Math.sin(phase), breath = 0.012 * Math.sin(t * 2.2), wag = Math.sin(t * 17) * crouch * (1 - glide);
      by.hips.position.y = 0.23 - 0.065 * crouch * (1 - glide) - 0.08 * flat + 0.05 * run * Math.abs(Math.sin(phase * 0.5 + 0.4)); by.hips.position.x = 0.012 * wag; by.hips.rotation.set(0.2 * bend + 0.02 * crouch * (1 - glide), 0.1 * wag, 0); by.spine.rotation.x = -0.26 * bend + breath; by.chest.rotation.x = -0.12 * bend - breath - 0.02 * crouch; by.neck.rotation.x = 0.25 * bend + 0.45 * glide + 0.12 * crouch + 0.2 * flat; by.head.rotation.x = -0.12 * bend - 0.4 * glide - 0.16 * crouch;
      by.head.rotation.y = 0.35 * Math.sin(t * 0.9 + seed) * (1 - go) * (1 - crouch) * (1 - flat); // looks about
      const open = Math.max(glide, 0.42 * crouch, 0.75 * flat);
      for (const [s, q] of [['L', 1], ['R', -1]]) {
        const lag = q * 0.25, a = run * Math.sin(phase + 1.5 + lag), h = run * Math.sin(phase - 1.2 + lag), out = 1.42 * glide + 0.85 * crouch * (1 - glide) + 1.25 * flat * (1 - glide), long = 1 + 1.35 * glide + 0.6 * flat * (1 - glide) - 0.22 * crouch * (1 - glide);
        by['arm' + s].rotation.set(-0.95 * a * (1 - glide) - 0.35 * glide, 0, q * out); by['fore' + s].rotation.set(0.75 * Math.max(0, run * Math.cos(phase + 1.5 + lag)) - 0.35 * glide, 0, 0.1 * q * glide); by['thigh' + s].rotation.set(-0.95 * h * (1 - glide) + 0.45 * glide, 0, q * out); by['shank' + s].rotation.set(0.8 * Math.max(0, run * Math.cos(phase - 1.2 + lag)) + 0.35 * glide, 0, 0);
        by['arm' + s].scale.y = by['thigh' + s].scale.y = long;
      }
      for (let i = 0; i < 4; i++) by[`tail${i}`].rotation.set((i ? 0 : -0.2 * bend) + (0.12 * Math.sin(phase - i * 0.8) * run - (i ? 0.12 : 0.05) * (1 - glide) * (1 - crouch)) - 0.03 * glide, 0.16 * Math.sin(t * (crouch > 0.5 ? 9 : 2) - i * 0.7) * (1 - glide * 0.6), 0);
      inner.position.y = 0; root.updateWorldMatrix(true, true); inv.copy(inner.matrixWorld).invert();
      const low = Math.min(...['L', 'R'].flatMap((s) => [tip('fore' + s, 0, -0.106, 0.03).y, tip('fore' + s, 0, -0.106, 0.085).y, tip('shank' + s, 0, -0.116, -0.07).y, tip('shank' + s, 0, -0.116, 0).y]), tip('tail3', 0, -0.03, -0.07).y, tip('tail2', 0, -0.06, -0.1).y, tip('chest', 0, -0.09, 0.06).y); inner.position.y = Math.max(0, -low) * SIZE; // nothing sinks into the ground
      web.visible = open > 0.06; if (!web.visible) return; let i = 0;
      for (const [s, q] of [['L', 1], ['R', -1]]) {
        const wrist = tip('fore' + s, 0.002 * q, -0.075, 0.03), ankle = tip('shank' + s, 0, -0.085, -0.07), A = tip('chest', 0.062 * q, 0, 0.09), B = tip('hips', 0.062 * q, 0, -0.03), full = ease(open * 1.5), a = V(), b = V();
        for (let r = 0; r <= ROWS; r++) for (let m = 0; m <= COLS; m++) { const u = r / ROWS, v = m / COLS; a.lerpVectors(A, B, u); b.lerpVectors(wrist, ankle, u).lerp(a, 0.14 * Math.sin(Math.PI * u) + (1 - full) * 0.6); a.lerp(b, v); at.setXYZ(i++, a.x, a.y + 0.055 * glide * Math.sin(Math.PI * u) * Math.sin(Math.PI * v * 0.8) + 0.008 * open * Math.sin(t * 38 + u * 9 + v * 4) * v, a.z); }
      }
      at.needsUpdate = true; net.computeVertexNormals();
    }
  };
}
