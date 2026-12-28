// 建模工具：把幾何依材質分桶合併，附 UV、頂點色
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise, TAU, clamp } from './util.js';
import { byCell, bake } from '../../floor-029/vendor/smooth/still.js';
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
// 手機級畫質：圓的東西少分幾段、小零件不投影
export const LOD = { low: false };
const seg = n => LOD.low ? Math.max(5, Math.round(n * .62)) : n; const SMALL = new Set(['iron', 'grain', 'cloth', 'brass', 'plain']);
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
export function boxUV(g, k = .5) { // 依面向攤平，單位公尺
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); let s, t; if (b > a && b > c) { s = p.getX(i); t = p.getZ(i); } else if (a > c) { s = p.getZ(i); t = p.getY(i); } else { s = p.getX(i); t = p.getY(i); } u[i * 2] = s * k; u[i * 2 + 1] = t * k; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
// 法線和頂點色改成短整數，顯示記憶體少三分之一
function slim(g) { const n = g.attributes.normal, c = g.attributes.color, N = n.count, a = new Int8Array(N * 4), b = new Uint16Array(N * 4), q = v => Math.round(clamp(v, -1, 1) * 127), u = v => Math.round(clamp(v) * 65535); for (let i = 0; i < N; i++) { a[i * 4] = q(n.getX(i)); a[i * 4 + 1] = q(n.getY(i)); a[i * 4 + 2] = q(n.getZ(i)); b[i * 4] = u(c.getX(i)); b[i * 4 + 1] = u(c.getY(i)); b[i * 4 + 2] = u(c.getZ(i)); b[i * 4 + 3] = 65535; } const A = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, true), B = new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(b, 4), 3, 0, true); g.setAttribute('normal', A); g.setAttribute('color', B); return g; }
export class Kit {
  constructor() { this.b = {}; this.st = [new THREE.Matrix4()]; }
  get m() { return this.st[this.st.length - 1]; }
  push(m) { this.st.push(this.m.clone().multiply(m)); return this; } pop() { this.st.pop(); return this; }
  at(m, f) { this.push(m); f(this); this.pop(); return this; }
  add(bk, g, m, col = '#fff', keepUV = false) {
    if (!keepUV) g = boxUV(g); else if (g.index) g = g.toNonIndexed(); else g = g.clone();
    if (m) g.applyMatrix4(m); g.applyMatrix4(this.m); const c = new THREE.Color(col), n = g.attributes.position.count;
    if (!g.attributes.color) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    (this.b[bk] ||= []).push(g); return this;
  }
  box(bk, w, h, d, m, col) { return this.add(bk, new THREE.BoxGeometry(w, h, d), m, col); }
  cyl(bk, r0, r1, h, m, col, n = 8, open = false) { return this.add(bk, new THREE.CylinderGeometry(r1, r0, h, seg(n), 1, open), m, col); }
  // 兩點間的梁（方）或管（圓）
  beam(bk, a, b, w, d, col, round = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)); return round ? this.add(bk, new THREE.CylinderGeometry(w, w, L, seg(round)), m, col) : this.add(bk, new THREE.BoxGeometry(w, L, d), m, col); }
  // still：這一組不會動，之後會跟同材質的合成一次畫完（vendor/smooth/still.js）
  build(mats, { cast = true, receive = true, still = false } = {}) { const g = new THREE.Group(); g.userData.still = still; for (const [k, l0] of Object.entries(this.b)) { const { list: l, parts } = still ? byCell(l0) : { list: l0 }; const me = new THREE.Mesh(slim(mergeGeometries(l)), mats[k]); me.geometry.userData.parts = parts; me.castShadow = cast && k !== 'glass' && k !== 'glow' && !(LOD.low && SMALL.has(k)); me.receiveShadow = receive; me.name = k; g.add(me); l.forEach(q => q.dispose()); } this.b = {}; return g; }
}
// 軟邊的堆積物：麥堆、灰、薄雪
export function heapGeo(r, h, seed = 1, n = 18, m = 6) { if (LOD.low) { n = Math.min(n, 12); m = 4; } const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const t = j / m, a = i / n * TAU, rr = r * t * (1 + .16 * (noise(Math.cos(a) * 2 + seed * 5, Math.sin(a) * 2 + seed) - .5) * 2 * t); p.push(Math.cos(a) * rr, h * Math.pow(1 - t, 1.25) * (1 + .1 * (noise(i * .7, j + seed) - .5)) - (j === m ? .06 : 0), Math.sin(a) * rr); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// 糧袋：中段飽滿、袋口紮起
export function sackGeo(seed = 1) { const g = LOD.low ? new THREE.SphereGeometry(1, 9, 6) : new THREE.SphereGeometry(1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = Math.pow(Math.abs(x), 4) + Math.pow(Math.abs(z), 4), k = 1 / Math.pow(e + Math.pow(Math.abs(y), 4) + 1e-6, .25) * .86 + .14; x *= k; y *= k; z *= k; const n = .92 + .16 * noise(x * 2.4 + seed * 7, z * 2.4 + y * 1.7); p.setXYZ(i, x * .27 * n, y * .20 * n, z * .43 * n); } g.computeVertexNormals(); return g; }

// 岩塊烤成世界座標，跟其他不動的東西一起畫。沿用原來的矩陣和碰撞資料
export function rockCells(parent, source) { source.castShadow = source.receiveShadow = true; parent.add(bake(source)); }
