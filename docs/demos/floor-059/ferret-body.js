// The wind-glider ferret's body, made here from nothing but numbers: one skin over 26 bones, and a gliding membrane between wrist and ankle.
// Long and low, 2.4 m with its tail; faces +z, stands on y = 0. The way of making a skin is that of wolf-body.js. Movement: ferret-gait.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REST as R, SIZE, SPINE, TAIL, axes, createGait } from './ferret-gait.js';
import { P, distance, furMaterial, skin } from './wolf-body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
// Every bone lies free in the body and is laid along its two joints; [name, from, to, which way its upper side looks]
const flip = (p, q) => [p[0] * q, p[1], p[2]], minus = (a, b) => a.map((x, i) => x - b[i]);
const BONES = [...SPINE.slice(0, 7).map((n, i) => { const d = minus(R[SPINE[i + 1]], R[n]); return [n, R[n], d, axes(Math.atan2(d[1], d[2])).u]; }), ...TAIL.slice(0, 5).map((n, i) => [n, R[n], minus(R[TAIL[i + 1]], R[n]), [0, 1, 0]]),
  ...[['L', 1], ['R', -1]].flatMap(([side, q]) => [['arm', 'fore', [0.25, 0.1, -1]], ['fore', 'hand', [0.25, 0.1, -1]], ['hand', 'finger', [0, 1, 0]], ['thigh', 'shank', [0.35, 0.25, 1]], ['shank', 'foot', [0.35, 0.25, 1]], ['foot', 'toe', [0, 1, 0]], ['ear', 'eartip', [0, 0, 1]]].map(([a, b, up]) => [a + side, flip(R[a], q), flip(minus(R[b], R[a]), q), flip(up, q)]))];
const INDEX = Object.fromEntries(BONES.map(([n], i) => [n, i])), PAIRED = /^(arm|fore|hand|thigh|shank|foot|ear)$/, X = V(), Y = V(), Z = V();
/** Axes with z along d and y towards r. */
const basis = (m, d, r) => { Z.set(...d).normalize(); X.set(...r).cross(Z).normalize(); Y.crossVectors(Z, X); return m.makeBasis(X, Y, Z); };
const HOME = BONES.map(([, p, d, r]) => basis(new THREE.Matrix4(), d, r).setPosition(...p).invert());
const FLESH = [
  P('hips', [0, 0.222, -0.37], [0, 0.236, -0.2], 0.083, 0.08, 0.95), P('loin', [0, 0.24, -0.17], [0, 0.246, -0.06], 0.079, 0.077, 0.95), P('mid', [0, 0.246, -0.03], [0, 0.24, 0.09], 0.077, 0.081, 0.95), P('chest', [0, 0.235, 0.12], [0, 0.24, 0.22], 0.084, 0.086, 0.92), P('neck', [0, 0.262, 0.25], [0, 0.308, 0.33], 0.077, 0.071, 0.95), P('nape', [0, 0.31, 0.34], [0, 0.345, 0.41], 0.07, 0.067, 0.95),
  P('head', [0, 0.355, 0.43], [0, 0.36, 0.49], 0.076, 0.066, 1.02, 0.04), P('head', [0, 0.345, 0.5], [0, 0.332, 0.585], 0.044, 0.024, 1, 0.04), P('head', [0.03, 0.335, 0.47], [0.02, 0.33, 0.54], 0.036, 0.024, 1, 0.03), P('head', [0, 0.338, 0.6], [0, 0.337, 0.606], 0.013, 0.011, 1.2, 0.01),
  P('ear', [0.052, 0.41, 0.43], [0.076, 0.45, 0.42], 0.031, 0.027, 1, 0.016), // round ears
  P('arm', [0.062, 0.21, 0.2], [0.093, 0.12, 0.14], 0.05, 0.034, 0.9, 0.05), P('fore', [0.095, 0.115, 0.135], [0.1, 0.045, 0.188], 0.033, 0.025, 1, 0.03), P('hand', [0.101, 0.03, 0.2], [0.104, 0.021, 0.255], 0.027, 0.02, 1.2, 0.02),
  P('thigh', [0.058, 0.21, -0.32], [0.106, 0.125, -0.24], 0.066, 0.043, 0.85, 0.05), P('shank', [0.108, 0.12, -0.235], [0.108, 0.05, -0.315], 0.038, 0.025, 1, 0.03), P('foot', [0.108, 0.034, -0.322], [0.112, 0.02, -0.25], 0.025, 0.021, 1.2, 0.02),
  P('tail0', [0, 0.234, -0.41], [0, 0.232, -0.52], 0.049, 0.054, 1.15, 0.05), P('tail1', [0, 0.232, -0.53], [0, 0.226, -0.66], 0.054, 0.061, 1.2, 0.05), P('tail2', [0, 0.225, -0.67], [0, 0.216, -0.8], 0.061, 0.063, 1.25, 0.05), P('tail3', [0, 0.215, -0.81], [0, 0.206, -0.93], 0.063, 0.052, 1.25, 0.05), P('tail4', [0, 0.205, -0.94], [0, 0.198, -1.05], 0.052, 0.012, 1.2, 0.05)
];
function hold(x, y, z) {
  const by = new Map(), ax = Math.abs(x); let least = 9;
  for (const p of FLESH) { const d = distance(p, ax, y, z), b = PAIRED.test(p.b) ? p.b + (x < 0 ? 'R' : 'L') : p.b; if (d < (by.get(b) ?? 9)) by.set(b, d); least = Math.min(least, d); }
  const best = [...by].map(([b, d]) => [INDEX[b], Math.exp(-(d - least) / (PAIRED.test(b.slice(0, -1)) ? 0.018 : 0.03))]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, q) => s + q[1], 0); while (best.length < 4) best.push([0, 0]); return best.map(([b, w]) => [b, w / sum]);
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
  for (const k of [1, -1]) { const e = V(k * 0.048, 0.378, 0.527); list.push(dress(new THREE.SphereGeometry(0.0165, 16, 12).translate(e.x, e.y, e.z), () => on('head'), (c, q) => c.set(q.clone().sub(e).normalize().dot(V(k * 0.6, 0.55, 0.58)) > 0.965 ? 0xffffff : 0x0c0806), 0)); for (const [b, z] of [['hand', 0.275], ['foot', -0.23]]) for (const o of [-0.016, 0, 0.016]) list.push(dress(new THREE.ConeGeometry(0.004, 0.026, 4).rotateX(Math.PI / 2 + 0.4).translate(k * 0.104 + o, 0.014, z), () => on(b + (k > 0 ? 'L' : 'R')), (c) => c.copy(TONE.nose), 0)); }
  const geometry = mergeGeometries(list); geometry.computeBoundingSphere();
  const web = new THREE.BufferGeometry(), col = [], index = [], c = new THREE.Color(); for (let s = 0; s < 2; s++) for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) { const u = i / ROWS, v = j / COLS; c.set(0xd58a3c).lerp(TONE.dark, v > 0.9 ? 0.75 : 0.55 * ease(2 * Math.abs(Math.sin(u * 9.4)) - 1.2) * v).lerp(TONE.pale, 0.35 * (1 - v)); c.toArray(col, col.length); if (i < ROWS && j < COLS) { const a = s * (ROWS + 1) * (COLS + 1) + i * (COLS + 1) + j, b = a + COLS + 1; index.push(a, b, a + 1, a + 1, b, b + 1); } }
  web.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); web.setIndex(index);
  return { geometry, fur: furMaterial(), web, hide: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x5a2c0c, emissiveIntensity: 0.35 }) };
}

/** One ferret. update(dt, want): as the step of ferret-gait.js; it moves on the spot, the caller moves `root`. */
export function createFerretBody(seed = 0) {
  made ??= make(); const root = new THREE.Group(), inner = new THREE.Group(); inner.scale.setScalar(SIZE); root.add(inner);
  const bones = BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; b.matrixAutoUpdate = false; inner.add(b); return b; }), body = new THREE.SkinnedMesh(made.geometry, made.fur); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; inner.add(body); inner.updateMatrixWorld(true); body.bind(new THREE.Skeleton(bones), body.matrixWorld); // at rest every bone is the identity
  const net = made.web.clone(), at = new THREE.BufferAttribute(new Float32Array(2 * (ROWS + 1) * (COLS + 1) * 3), 3); net.setAttribute('position', at); const web = new THREE.Mesh(net, made.hide); web.castShadow = true; web.frustumCulled = false; web.visible = false; inner.add(web);
  const gait = createGait(seed), long = new THREE.Matrix4(), on = (b, q, x, y, z) => V(x * q, y, z).applyMatrix4(bones[INDEX[b]].matrix), a = V(), b = V(), m1 = V(), m2 = V(); let t = seed * 3.7;
  return {
    root, web, gait,
    update(dt, want) {
      t += dt; const pose = gait.step(dt, want); bones.forEach((bone, i) => { const { p, d, r, k } = pose.bones[bone.name]; basis(bone.matrix, d, r).setPosition(...p); if (k !== 1) bone.matrix.multiply(long.makeScale(1, 1, k)); bone.matrix.multiply(HOME[i]); bone.matrixWorldNeedsUpdate = true; });
      const h = 0.2 * SIZE; inner.rotation.z = pose.spin; inner.position.set(h * Math.sin(pose.spin), h * (1 - Math.cos(pose.spin)) + 0.3 * Math.sin(Math.min(1, pose.spin / 6.2832) * Math.PI), 0); // head over heels, if it has hit a tree
      const open = pose.wing; web.visible = open > 0.05; if (!web.visible) return; const full = ease(open * 1.5); let i = 0;
      for (const [s, q] of [['L', 1], ['R', -1]]) {
        const wrist = on('hand' + s, q, 0.104, 0.028, 0.2), ankle = on('foot' + s, q, 0.112, 0.034, -0.32), A = on('chest', q, 0.06, 0.225, 0.2), M = on('mid', q, 0.06, 0.235, -0.03), B = on('hips', q, 0.06, 0.215, -0.33);
        for (let r = 0; r <= ROWS; r++) for (let m = 0; m <= COLS; m++) {
          const u = r / ROWS, v = m / COLS, flap = 0.5 + 0.5 * pose.fly; a.copy(m1.lerpVectors(A, M, u)).lerp(m2.lerpVectors(M, B, u), u); b.lerpVectors(wrist, ankle, u).lerp(a, 0.15 * Math.sin(Math.PI * u) + (1 - full) * 0.6); a.lerp(b, v); // the outer edge is drawn in between wrist and ankle
          at.setXYZ(i++, a.x, a.y + 0.06 * pose.fly * Math.sin(Math.PI * u) * Math.sin(Math.PI * v * 0.8) + 0.011 * flap * open * (Math.sin(t * 34 - u * 8 - v * 3) + 0.6 * Math.sin(t * 21 + u * 5)) * v * Math.sin(Math.PI * u), a.z); // filled by the wind, its edge fluttering
        }
      }
      at.needsUpdate = true; net.computeVertexNormals();
    }
  };
}
