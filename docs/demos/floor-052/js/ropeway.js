// 橫越峽谷的索道：兩座站、兩座塔架撐著一條主索，車廂用吊臂掛在滑輪上。
// 起步、煞車和側風會讓車廂像單擺一樣晃；車重把所在那一段主索壓彎，車走到哪彎到哪
import * as THREE from 'three';
import { clamp, lerp, TAU } from './util.js';
import { Kit, mat4 } from './build.js';
import { lantern, IR, IR2, ST } from './city.js';
import { CABLE } from './world.js';
const X = CABLE.x, H = 12.2, LEN = 9.5, G = 9.81, SEG = 96;
// 主索的支點 [z, 高度]，由南站到北站
const PT = [[52.5, 18.4], [-10, 25.2], [-79, 26.6], [-102.5, 21.4]];
export const DOCK = { s: 46.3, n: -97.4 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), A = V(), B = V(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S = V();
export class Ropeway {
  constructor(W) {
    this.W = W; this.z = DOCK.s; this.v = 0; this.rx = this.vx = this.rz = this.vz = 0; this.load = 1; this.ready = false; this.spin = 0; const col = W.col, k = new Kit();
    // 塔架：兩腳跨開，車廂從中間過，頂上的鞍座托著主索
    for (const [z, y] of PT.slice(1, 3)) {
      const g = [-1, 1].map(s => W.ground(X + s * 4.6, z)); [-1, 1].forEach((s, i) => { const x = X + s * 4.6, b = g[i]; k.box('stone', 2, 2.4, 2.4, mat4(x, b + .5, z), ST); for (const q of [-1, 1]) k.beam('iron', [x, b + 1.4, z + q * .9], [X + s * 3.5, y + 1.5, z + q * .35], .42, .42, IR2); for (let t = .18; t < .95; t += .19) { const px = lerp(x, X + s * 3.5, t), py = lerp(b + 1.4, y + 1.5, t), w = lerp(.9, .35, t); k.beam('iron', [px, py, z - w], [px, py, z + w], .16, .2, IR); } col.circle(x, z, 1.25, 24); });
      k.box('iron', 7.9, .7, 1.1, mat4(X, y + 1.7, z), IR2); for (const s of [-1, 1]) k.beam('iron', [X + s * 3.4, y - 1.4, z], [X + s * 1.4, y + 1.5, z], .24, .28, IR); k.box('iron', .34, 1.5, .5, mat4(X - .42, y + .7, z), IR); k.box('iron', .5, .22, 2.6, mat4(X, y - .02, z), '#8d929d'); lantern(k, X + 3.0, y + .4, z, 1.6); W.halo.push([X + 3.0, y + .4, z, 1.6]);
    }
    k.box('iron', 1.1, .5, 3.4, mat4(X, PT[0][1] - 1.75, PT[0][0]), IR2); k.box('iron', 1.1, .5, 3.4, mat4(X, PT[3][1] - 1.75, PT[3][0]), IR2); W.g.add(k.build(W.mats, { still: true }));
    // 主索：每段一根細柱，車經過時重新擺
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .075, 1, 6, 1, true), W.mats.iron, SEG); this.rope.castShadow = true; this.rope.frustumCulled = false; this.rope.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.rope.instanceColor == null) for (let i = 0; i < SEG; i++) this.rope.setColorAt(i, new THREE.Color('#fff')); this.rope.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.rope.geometry.attributes.position.count * 3).fill(.32), 3)); W.g.add(this.rope);
    // 車廂：原點在主索上，往下掛，轉動就是以滑輪為支點
    const c = new Kit(); c.at(mat4(0, -H, 0), c => {
      c.box('iron', 3.6, .18, 3.6, mat4(0, .09, 0), '#777a83'); for (let i = 0; i < 9; i++) c.box('wood', .37, .05, 3.4, mat4(-1.6 + i * .4, .205, 0), i % 2 ? '#8d755d' : '#a3886a'); for (const a of [-1.7, 1.7]) for (const b of [-1.7, 1.7]) c.box('iron', .18, 3.5, .18, mat4(a, 1.85, b), IR2);
      for (const s of [-1.7, 1.7]) { c.box('iron', 3.6, .2, .2, mat4(0, 3.6, s), IR); c.box('iron', .2, .2, 3.6, mat4(s, 3.6, 0), IR); for (const y of [.62, 1.08]) { c.box('iron', .08, .08, 3.4, mat4(s, y, 0), IR); c.box('iron', 3.4, .08, .08, mat4(0, y, s), IR); } } c.box('slate', 4, .1, 4, mat4(0, 3.78, 0), '#7d8490');
      for (const a of [-1.7, 1.7]) for (const b of [-1.7, 1.7]) c.beam('iron', [a, 3.7, b], [0, 5.5, 0], .12, .14, IR2); c.cyl('brass', .26, .26, .5, mat4(0, 5.55, 0, Math.PI / 2), '#c9a35c', 12); lantern(c, 1.2, 3.35, 1.2, 1.1);
      c.beam('iron', [0, 5.6, 0], [.42, 7, 0], .26, .32, IR2); c.beam('iron', [.42, 6.9, 0], [.42, H - .1, 0], .24, .34, IR2); c.box('iron', .55, .3, .34, mat4(.22, H + .16, 0), IR2);
    }); this.car = c.build(W.mats); W.g.add(this.car);
    const t = new Kit(); t.box('iron', .16, .34, 2.1, mat4(.20, .30, 0), IR2); t.box('iron', .16, .34, 2.1, mat4(-.20, .30, 0), IR2); this.truck = t.build(W.mats); W.g.add(this.truck); this.wheels = [-.72, .72].map(z => { const w = new Kit(); w.cyl('brass', .24, .24, .16, mat4(0, 0, 0, 0, 0, Math.PI / 2), '#c9a35c', 14); w.box('iron', .18, .08, .40, null, IR2); const m = w.build(W.mats); m.userData.z = z; W.g.add(m); return m; });
    this.cols = { s: col.box(X, DOCK.s, 3.8, 3.8, 0, 4, 6), n: col.box(X, DOCK.n, 3.8, 3.8, 0, 4, 9) }; this.set();
  }
  // 沒有車的時候主索的高度，加上車重壓下去的量
  ropeY(z, car = this.z) {
    z = clamp(z, PT[3][0], PT[0][0]); let i = 0; while (i < 2 && z < PT[i + 1][0]) i++; const [z0, y0] = PT[i], [z1, y1] = PT[i + 1], L = z0 - z1, u = (z0 - z) / L; let y = lerp(y0, y1, u) - L * .055 * u * (1 - u);
    if (car <= z0 && car > z1) { const c = (z0 - car) / L; y -= this.load * L * .085 * c * (1 - c) * (u < c ? u / Math.max(c, .01) : (1 - u) / Math.max(1 - c, .01)); } return y;
  }
  set() {
    const z = this.z, y = this.ropeY(z), s = (this.ropeY(z - .7) - this.ropeY(z + .7)) / 1.4; this.car.position.set(X, y, z); this.car.rotation.set(this.rx, 0, this.rz, 'XYZ'); this.truck.position.set(X, y, z); this.truck.rotation.x = Math.atan(s); for (const w of this.wheels) { const q = w.userData.z; w.position.set(X, y + .26 - q * s, z + q); w.rotation.x = this.spin; }
    for (let i = 0; i < SEG; i++) { const a = lerp(PT[0][0], PT[3][0], i / SEG), b = lerp(PT[0][0], PT[3][0], (i + 1) / SEG); A.set(X, this.ropeY(a), a); B.set(X, this.ropeY(b), b); S.subVectors(B, A); const L = S.length(); Q.setFromUnitVectors(UP, S.normalize()); M4.compose(A.add(B).multiplyScalar(.5), Q, S.set(1, L * 1.01, 1)); this.rope.setMatrixAt(i, M4); } this.rope.instanceMatrix.needsUpdate = true;
    this.cols.s.on = Math.abs(z - DOCK.s) < .5; this.cols.n.on = Math.abs(z - DOCK.n) < .5;
  }
  // 車廂地板上的一點換成世界座標
  seat(x, z, out) { this.car.updateMatrixWorld(true); return out.set(x, -H + .235, z).applyMatrix4(this.car.matrixWorld); }
  // 主索速度 v 由外面給，加速度和陣風推動單擺
  step(dt, v = 0) {
    const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n, a = dt > 0 ? (v - this.v) / dt : 0, W = this.W, g = W.gust * 1.5, br = Math.sin(W.su.uT.value * .8) * .05 + .05, px = this.ropeY(this.z - 1.5) - this.ropeY(this.z + 1.5);
    for (let i = 0; i < n; i++) { this.vx += (-(G / LEN) * Math.sin(this.rx) + (a - (g + br) * W.windDir.y) / LEN * Math.cos(this.rx) - .85 * this.vx) * h; this.vz += (-(G / LEN) * Math.sin(this.rz) + (g + br) * W.windDir.x / LEN * Math.cos(this.rz) - .50 * this.vz) * h; this.rx += this.vx * h; this.rz += this.vz * h; }
    this.v = v; this.z += v * dt; this.spin += v * dt / .24; if (this.sl != null && Math.abs(px - this.sl) > .12) { this.vx += clamp(px - this.sl, -.4, .4) * .10 * Math.sign(v || 1); } this.sl = px; this.set();
  }
  // 起步加速、中段等速、進站減速。回傳 t 秒時的速度
  static speed(t, T, D, ramp = 8.5) { const vm = D / (T - ramp), e = k => k * k * (3 - 2 * k); return vm * (t < ramp ? e(t / ramp) : t > T - ramp ? e(clamp((T - t) / ramp)) : 1); }
}
