// 第 52 層的核心規則：秤。指針永遠指向重的那一邊；放對重量，路才會平
import * as THREE from 'three';
import { clamp, rng, TAU } from './util.js';
import { Kit, mat4, sackGeo, LOD } from './build.js';
import { kernels } from './dust.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Swarm } from '../../floor-029/vendor/smooth/still.js';
// 一根秤桿的物理：n 是指針（-1 左重、+1 右重）
export class Beam {
  constructor({ L = 0, R = 0, cap = 3, k = 7, c = 2.6 } = {}) { Object.assign(this, { L, R, cap, k, c, n: 0, v: 0, extra: 0 }); this.n = this.want; this.tick = Math.round(this.n * 9); }
  get want() { return clamp((this.R - this.L + this.extra) / this.cap, -1, 1); }
  get even() { return Math.abs(this.R - this.L) < .01; }
  get level() { return Math.abs(this.want) < .1 && Math.abs(this.n) < .12; }
  update(dt, snd, pos) { this.v += ((this.want - this.n) * this.k - this.v * this.c) * dt; this.n = clamp(this.n + this.v * dt, -1.08, 1.08); const t = Math.round(this.n * 9); if (t !== this.tick) { this.tick = t; snd && snd.play('pawl', pos, .55); } }
}
export const chainTo = (k, a, b, s = .3, col = '#8b8f98') => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), n = Math.max(1, Math.round(L / (s * 1.3))), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), g = new THREE.TorusGeometry(.42, .15, 3, LOD.low ? 4 : 6).scale(1, 1.75, 1); for (let i = 0; i < n; i++) k.add('iron', g.clone(), new THREE.Matrix4().compose(A.clone().lerp(B, (i + .5) / n), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i % 2) * Math.PI / 2)), new THREE.Vector3(s, s, s)), col); };
// 糧斗：上寬下窄的木斗，包鐵箍。原點在斗口中心
export function hopper(k, r = 1, { h = r * 1.35, col = '#9b7b57', open = true, fill = null } = {}) { const r1 = r * .52, N = 8; for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU, w0 = 2 * r * Math.tan(Math.PI / N), w1 = 2 * r1 * Math.tan(Math.PI / N), g = new THREE.BufferGeometry(), c = Math.cos(a), s = Math.sin(a), t = r * .075, P = (rr, w, y) => [c * rr - s * w, y, s * rr + c * w], q = [P(r, -w0 / 2, 0), P(r, w0 / 2, 0), P(r1, w1 / 2, -h), P(r1, -w1 / 2, -h), P(r - t, -w0 / 2, 0), P(r - t, w0 / 2, 0), P(r1 - t, w1 / 2, -h), P(r1 - t, -w1 / 2, -h)], v = []; for (const [x, y, z, u] of [[0, 1, 2, 3], [5, 4, 7, 6], [4, 5, 1, 0]]) v.push(...q[x], ...q[y], ...q[z], ...q[x], ...q[z], ...q[u]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); k.add('wood2', g, null, i % 2 ? col : '#86694a'); k.beam('iron', P(r * 1.02, w0 / 2, .02), P(r1 * 1.04, w1 / 2, -h), r * .05, r * .05, '#8a8d95'); }
  for (const f of [0, .48, .98]) { const rr = (r + (r1 - r) * f) * 1.075; k.add('iron', new THREE.TorusGeometry(rr, r * .045, 4, N, TAU).rotateX(Math.PI / 2).rotateY(Math.PI / 8 * 0), mat4(0, -h * f, 0), '#80838b'); } k.cyl('iron', r1 * .98, r1 * .98, r * .08, mat4(0, -h, 0), '#6d7078', 8); if (fill != null) k.add('grain', new THREE.CircleGeometry(r * .9, 10).rotateX(-Math.PI / 2), mat4(0, -h * (1 - fill), 0), '#c89a4e'); }
export function dialFace(k, R = 1) { // 秤面：中央綠區、兩側刻度
  k.cyl('iron', R * 1.12, R * 1.12, R * .14, mat4(0, 0, -R * .08, Math.PI / 2), '#7d8088', 28); k.cyl('plain', R, R, R * .04, mat4(0, 0, R * .01, Math.PI / 2), '#e6dcc2', 28); for (let i = -9; i <= 9; i++) { const a = i / 9 * 1.15, L = i % 3 ? .10 : .18; k.box('plain', R * (i % 3 ? .022 : .04), R * L, .02, mat4(Math.sin(a) * R * .80, Math.cos(a) * R * .80, R * .045, 0, 0, -a), '#2a2320'); } for (let i = -2; i <= 2; i++) { const a = i * .055; k.box('glow', R * .062, R * .10, .02, mat4(Math.sin(a) * R * .62, Math.cos(a) * R * .62, R * .05, 0, 0, -a), '#4fae7c'); } k.cyl('iron', R * .10, R * .10, R * .16, mat4(0, 0, R * .08, Math.PI / 2), '#55585f', 12); }
export function needleMesh(mats, R = 1) { const k = new Kit(); k.box('plain', R * .05, R * .86, R * .035, mat4(0, R * .36, 0), '#c0392b'); k.box('plain', R * .14, R * .14, R * .035, mat4(0, R * .70, 0, 0, 0, Math.PI / 4), '#c0392b'); k.cyl('iron', R * .085, R * .085, R * .06, mat4(0, 0, 0, Math.PI / 2), '#4a4d55', 10); return k.build(mats); }
// 天平：立柱、秤桿、兩個糧斗、秤面。set(n) 讓整座跟著指針動
export function scaleRig(mats, { A = 3, H = 4, drop = 2.2, r = .9, dial = .9, post = true, swing = .22, fillL = null, fillR = null, dz = 0 } = {}) {
  const g = new THREE.Group(), k = new Kit(), s = A / 3; if (post) { for (const x of [-.32, .32]) k.beam('iron', [x * s, 0, 0], [x * .4 * s, H + .3 * s, 0], .20 * s, .26 * s, '#7c7f88'); for (let i = 1; i < 4; i++) k.box('iron', .62 * s * (1 - i * .16), .10 * s, .20 * s, mat4(0, H * i / 4, 0), '#6b6e76'); k.box('stone', 1.9 * s, .34 * s, 1.3 * s, mat4(0, .12 * s, 0), '#a29a8f'); } if (dial) { k.at(mat4(0, H * (post ? .60 : 1), .26 * s + dz), k => dialFace(k, dial)); } g.add(k.build(mats));
  const bk = new Kit(); bk.beam('iron', [-A, 0, 0], [0, .16 * s, 0], .16 * s, .22 * s, '#8b8e97'); bk.beam('iron', [A, 0, 0], [0, .16 * s, 0], .16 * s, .22 * s, '#8b8e97'); bk.beam('iron', [-A * .92, -.02, 0], [0, -.26 * s, 0], .07 * s, .10 * s, '#73767e'); bk.beam('iron', [A * .92, -.02, 0], [0, -.26 * s, 0], .07 * s, .10 * s, '#73767e'); bk.cyl('brass', .24 * s, .24 * s, .5 * s, mat4(0, 0, 0, Math.PI / 2), '#c9a35c', 14); for (const x of [-A, A]) bk.cyl('brass', .13 * s, .13 * s, .34 * s, mat4(x, 0, 0, Math.PI / 2), '#c9a35c', 10); const beam = bk.build(mats); beam.position.y = H; g.add(beam);
  const mk = f => { const b = new Kit(); for (const a of [.785, 2.356, 3.927, 5.498]) chainTo(b, [0, 0, 0], [Math.cos(a) * r * .96, -drop, Math.sin(a) * r * .96], .10 * Math.max(1, r)); b.at(mat4(0, -drop, 0), b => hopper(b, r, { fill: f })); const m = b.build(mats); g.add(m); return m; }; const L = mk(fillL), R = mk(fillR); let nd = null; if (dial) { nd = needleMesh(mats, dial); nd.position.set(0, H * (post ? .60 : 1), .26 * s + dz + dial * .12); g.add(nd); }
  const rig = { g, beam, bl: L, br: R, nd, A, H, drop, r, n: 0, set(n) { this.n = n; const a = n * swing; beam.rotation.z = -a; const c = Math.cos(a) * A, y = Math.sin(a) * A; L.position.set(-c, H + y, 0); R.position.set(c, H - y, 0); if (nd) nd.rotation.z = -clamp(n, -1.08, 1.08) * 1.15; }, rim(side) { return (side < 0 ? L : R).position.y - drop; } }; rig.set(0); return rig;
}
// 糧袋：落地、扛著、在斗裡
export class Sacks {
  constructor(G) { this.G = G; this.L = []; this.geo = [1, 2, 3].map(sackGeo); this.mat = kernels(G.W.noise, true, { color: '#b89a68' }); this.tie = new THREE.MeshStandardMaterial({ color: '#6e2b22', roughness: .9 }); this.tg = new THREE.TorusGeometry(.085, .022, 5, 10); this.ng = new THREE.ConeGeometry(.10, .16, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, .50); this.tg.translate(0, 0, .43);
    this.swarm = new Swarm(G.scene, [...this.geo.map(g => ({ geometry: mergeGeometries([g, this.ng]), material: this.mat })), { geometry: this.tg, material: this.tie }], 72); }
  // 只給座標，畫的時候跟其他糧袋集中成四次
  mesh(i = 0) { return this.swarm.add(new THREE.Group(), [i % 3, 3]); }
  add(x, z, place, { y = null, tag = '', yaw = null } = {}) { const s = { x, z, place, tag, m: this.mesh(this.L.length), st: 'ground', home: [x, z], i: this.L.length }; this.L.push(s); this.parent(place).add(s.m); s.yaw = yaw ?? (x * 7 + z * 3) % 6; this.ground(s, x, z, y); return s; }
  parent(pl) { const G = this.G; return pl === 'field' ? G.W.g : G.halls[pl].g; }
  ground(s, x, z, y = null) { s.st = 'ground'; s.x = x; s.z = z; s.y = y ?? this.G.envs[s.place].floorY(x, z); s.m.position.set(x, s.y + .19, z); s.m.quaternion.identity(); s.m.rotation.set(0, s.yaw, 0); s.m.scale.setScalar(1); s.m.visible = true; }
  clear(tag) { this.L = this.L.filter(s => { if (s.tag !== tag) return true; s.m.removeFromParent(); this.swarm.drop(s.m); return false; }); }
  home(s) { s.m.removeFromParent(); this.parent(s.place).add(s.m); this.ground(s, s.home[0], s.home[1]); }
  mv(s, place) { s.place = place; }
  // 放進斗：obj 是會動的群組，slot 決定疊放位置
  into(s, obj, slot, base, r = .5) { s.st = 'in'; s.m.removeFromParent(); obj.add(s.m); const a = slot * 2.1, d = slot ? r * .34 : 0; s.m.position.set(Math.cos(a) * d, base + .2 + Math.floor(slot / 3) * .3 + slot * .05, Math.sin(a) * d); s.m.rotation.set(.1 * slot, a, .15); s.m.scale.setScalar(1); }
  drop(s, p, yaw) { s.m.removeFromParent(); this.parent(s.place).add(s.m); s.yaw = yaw; this.ground(s, p.x, p.z); }
  near(p, r = 1.9) { let b = null, d = r; for (const s of this.L) if (s.st === 'ground' && s.place === this.G.place && Math.abs(s.y - p.y) < 1.6) { const e = Math.hypot(s.x - p.x, s.z - p.z); if (e < d) { d = e; b = s; } } return b; }
}
