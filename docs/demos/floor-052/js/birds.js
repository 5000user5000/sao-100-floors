// 灰雀：啄地上的黑麥，靠近就飛往下一處。玩家跟著牠們走
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth, rng, TAU } from './util.js';
function geo() {
  const P = [], put = (g, c, w = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n), q = new THREE.Color(c); for (let i = 0; i < n; i++) { a.set([q.r, q.g, q.b], i * 3); b[i] = w; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('w', new THREE.BufferAttribute(b, 1)); P.push(g); };
  put(new THREE.SphereGeometry(.075, 8, 6).scale(1, .92, 1.45).rotateX(-.25).translate(0, .10, 0), '#8f9296'); put(new THREE.SphereGeometry(.052, 7, 5).translate(0, .185, .085), '#6e7278'); put(new THREE.SphereGeometry(.05, 7, 5).scale(1, .7, 1.2).translate(0, .075, .045), '#d8d2c4'); put(new THREE.ConeGeometry(.016, .05, 4).rotateX(Math.PI / 2).translate(0, .18, .150), '#c9a24e'); put(new THREE.BoxGeometry(.055, .012, .14).rotateX(.25).translate(0, .125, -.165), '#54585e'); for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(.005, .005, .06, 3).translate(s * .025, .02, .01), '#a8773f'); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .06, 0, 0, -.09, s * .13, 0, .02, s * .13, 0, .02, 0, 0, -.09, s * .20, 0, -.07], 3)); g.computeVertexNormals(); put(g, '#5d6167', s); } return mergeGeometries(P);
}
export class Birds {
  constructor(scene, floorY, n = 16) {
    this.n = n; this.floorY = floorY; const g = geo(), r = rng(4); this.fl = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('fl', this.fl); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }); this.uT = { value: 0 };
    m.onBeforeCompile = s => { s.uniforms.uT = this.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float w; attribute vec2 fl; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif(abs(w)>.5){ float o=fl.x; float a=mix(-1.25,sin(uT*34.+fl.y)*.95,o); float l=abs(transformed.x); transformed.x=w*(.062+l*cos(a)); transformed.y=.125+l*sin(a); }'); };
    this.m = new THREE.InstancedMesh(g, m, n); this.m.castShadow = true; this.m.frustumCulled = false; scene.add(this.m); this.o = new THREE.Object3D(); this.b = Array.from({ length: n }, (_, i) => ({ a: r() * TAU, d: .5 + Math.sqrt(r()) * 2.2, h: r() * TAU, p: r() * 9, x: 0, y: 0, z: 0, t: 1, dl: r() * .5, fx: 0, fy: 0, fz: 0, tx: 0, ty: 0, tz: 0 })); this.at = { x: 0, z: 0 }; this.on = false; this.m.visible = false; this.t = 0;
  }
  place(x, z) { this.on = true; this.m.visible = true; this.at = { x, z }; for (const b of this.b) { b.x = b.tx = x + Math.cos(b.a) * b.d; b.z = b.tz = z + Math.sin(b.a) * b.d; b.y = b.ty = this.floorY(b.x, b.z); b.t = 1; } }
  fly(x, z, up = 0) { this.at = { x, z }; for (const b of this.b) { b.fx = b.x; b.fy = b.y; b.fz = b.z; b.tx = x + Math.cos(b.a) * b.d * (up ? 9 : 1); b.tz = z + Math.sin(b.a) * b.d * (up ? 9 : 1); b.ty = up ? up : this.floorY(b.tx, b.tz); b.t = -b.dl; b.D = 1.6 + Math.hypot(b.tx - b.x, b.tz - b.z) / 11; } this.up = up; }
  get moving() { return this.b.some(b => b.t < 1); }
  hide() { this.on = false; this.m.visible = false; }
  update(dt) {
    if (!this.on) return; this.uT.value += dt; this.t += dt; const O = this.o; let i = 0; for (const b of this.b) { let open = 0, pit = 0, yaw = b.h; if (b.t < 1) { b.t += dt / (b.D || 2); const k = clamp(b.t), e = smooth(0, 1, k); b.x = b.fx + (b.tx - b.fx) * e; b.z = b.fz + (b.tz - b.fz) * e; b.y = b.fy + (b.ty - b.fy) * e + Math.sin(k * Math.PI) * (3.4 + b.dl * 4) + Math.sin(this.t * 6 + b.p) * .12 * Math.sin(k * Math.PI); if (b.t > 0) { open = 1; yaw = Math.atan2(b.tx - b.fx, b.tz - b.fz); pit = -.5 * Math.cos(k * Math.PI); b.h = yaw; } } else { if (this.up) { open = 1; b.y -= 0; } const c = (this.t * .9 + b.p) % 3.2; if (c < 1.4) pit = Math.max(0, Math.sin(c * 13)) * .85; else if (c > 2.7 && c < 2.95) { b.y = b.ty + Math.sin((c - 2.7) / .25 * Math.PI) * .10; b.h += dt * 3; } else b.y = b.ty; }
      O.position.set(b.x, b.y, b.z); O.rotation.set(pit, yaw, 0, 'YXZ'); O.scale.setScalar(1.25); O.updateMatrix(); this.m.setMatrixAt(i, O.matrix); this.fl.setXY(i, open, b.p); i++; } this.m.instanceMatrix.needsUpdate = true; this.fl.needsUpdate = true;
  }
}
