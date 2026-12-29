// 街上的人：扛糧袋的腳夫、逛攤的居民。用碰撞格找路，不會穿牆；玩家靠近會停下來讓路
import * as THREE from 'three';
import { Human } from './rig.js';
import { figure } from './dust.js';
import { clamp, damp, dampA, wrapA, rng } from './util.js';
const X0 = -62, Z0 = 62, W0 = 124, H0 = 116; // 主城範圍，一格一公尺
const SPOT = [[-27.6, 91.6], [-27.6, 106.6], [27.4, 90.5], [27.4, 104.4], [27.4, 111.4], [-27.8, 78.4], [-9, 156], [9.5, 156], [-28, 145], [28, 146], [-12.4, 143.2], [-14, 126.5], [-7, 90], [8, 102], [2, 170], [-48, 122.4], [48, 126.4], [-40, 99], [40, 96.4], [-14, 72], [15, 74], [17, 136], [-5, 118]];
const LOAD = [[-20.6, 103.5], [-20.6, 79], [19, 86]], DOOR = [[-34.2, 84], [34.0, 88], [33.8, 113], [-27.5, 150.5], [27.5, 151.5], [-34, 108.5]];
export class Crowd {
  constructor(G) {
    this.G = G; const W = G.W, low = G.q.low, r = this.r = rng(8123), C = W.col, q = new THREE.Vector3(); this.L = []; const M = this.M = new Uint8Array(W0 * H0);
    for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) { const x = X0 + i + .5, z = Z0 + j + .5, y = W.ground(x, z); q.set(x, y, z); C.resolve(q, .62, y); M[j * W0 + i] = Math.hypot(q.x - x, q.z - z) > .03 || Math.abs(y - 6) > .5 || Math.hypot(x, z - 96) < 3.4 || Math.hypot(x, z - 145) < 6.6 ? 1 : 0; }
    const kinds = [['marta', '#ffffff', 'carry'], ['nilo', '#d8c4a4', 'carry'], ['sig', '#d5d9c8', 'walk'], ['osla', '#c9b48e', 'walk'], ['marta', '#c2cbe0', 'walk'], ['nilo', '#a9b79a', 'carry'], ['sig', '#e6c8b0', 'carry'], ['osla', '#b7c4cf', 'walk'], ['nilo', '#cf9f8a', 'walk'], ['marta', '#d9d3b0', 'carry']].slice(0, low ? 4 : 10);
    kinds.forEach(([k, tint, job], i) => { const h = new Human(G.A.glb[k], { style: k === 'nilo' ? 'yandi' : k === 'osla' ? 'sig' : k, scale: .95 + r() * .09 }), m = h.mesh.material.clone(); m.userData = {}; m.color.set(tint); figure(m); h.mesh.material = m; const fm = h.y.faceMesh; if (fm) fm.material.color.set(tint); W.g.add(h.root); const w = { h, job, i, p: h.root.position, yaw: r() * 6, v: 0, wait: r() * 4, path: null, sack: null, acc: 0, load: false, sp: (job === 'carry' ? 1.12 : 1.25) * (.92 + r() * .16), n: i }; const s = this.near(...SPOT[(i * 5 + 2) % SPOT.length]); w.p.set(s[0], W.floorY(s[0], s[1]), s[1]); this.L.push(w); });
  }
  id(x, z) { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W0 || j >= H0 ? -1 : j * W0 + i; }
  free(x, z) { const k = this.id(x, z); return k >= 0 && !this.M[k]; }
  near(x, z) { if (this.free(x, z)) return [x, z]; for (let r = 1; r < 9; r++) for (let a = 0; a < 16; a++) { const X = x + Math.sin(a / 16 * 6.283) * r, Z = z + Math.cos(a / 16 * 6.283) * r; if (this.free(X, Z)) return [X, Z]; } return [x, z]; }
  clear(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .4); for (let i = 0; i <= n; i++) if (!this.free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; }
  // 廣度優先找路，再把看得到的轉折拉直
  route(a, b) {
    a = this.near(...a); b = this.near(...b); if (this.clear(a, b)) return [b]; const s = this.id(...a), t = this.id(...b), F = this.F ||= new Int32Array(W0 * H0), Q = this.Q ||= new Int32Array(W0 * H0); if (s < 0 || t < 0) return null; F.fill(-1); let h = 0, e = 0; Q[e++] = t; F[t] = t;
    while (h < e && F[s] < 0) { const k = Q[h++], i = k % W0, j = (k / W0) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + dx, z = j + dz, n = z * W0 + x; if (x < 0 || z < 0 || x >= W0 || z >= H0 || F[n] >= 0 || this.M[n] || dx && dz && (this.M[j * W0 + x] || this.M[z * W0 + i])) continue; F[n] = k; Q[e++] = n; } }
    if (F[s] < 0) return null; const P = [a]; for (let k = s; k !== t;) { k = F[k]; P.push([X0 + k % W0 + .5, Z0 + ((k / W0) | 0) + .5]); } P.push(b); const R = []; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !this.clear(P[i], P[j])) j--; R.push(P[j]); i = j; } return R;
  }
  next(w) { const r = this.r; let d; if (w.job === 'carry') { d = w.load ? DOOR[(r() * DOOR.length) | 0] : LOAD[(r() * LOAD.length) | 0]; } else d = SPOT[(r() * SPOT.length) | 0]; w.goal = d; w.path = this.route([w.p.x, w.p.z], [d[0] + r() - .5, d[1] + r() - .5]); w.k = 0; if (!w.path) w.wait = 2; }
  arrive(w) { const r = this.r, G = this.G; w.path = null; if (w.job !== 'carry') { w.wait = 4 + r() * 9; return; } if (w.load) { const m = w.h.letGo(); m && m.removeFromParent(); w.load = false; w.wait = 2.5 + r() * 2; } else { const m = w.m ||= G.sacks.mesh(w.i); m.position.set(0, .2, .5); m.rotation.set(0, 0, 0); w.h.carryAt(m, true); w.load = true; w.wait = 1.5; } }
  update(dt) {
    this.f = (this.f || 0) + 1; const G = this.G, W = G.W, P = G.p.p, far = G.q.low ? 62 : 110; for (const w of this.L) {
      const p = w.p, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz); w.h.root.visible = d < far; w.h.y.lod(G.q.low || d > 13); w.h.y.cast(!G.q.low && d < W.shR); if (d > far) continue; w.acc += dt; if (d > 34 && (this.f + w.i) % (d > 60 ? 3 : 2)) continue; const t = Math.min(.1, w.acc); w.acc = 0;
      let sp = 0, a = w.yaw; const ahead = d < 1.6 && Math.abs(P.y - p.y) < 2 && (dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) > .2 * d; w.bl = ahead ? (w.bl || 0) + t : Math.max(0, (w.bl || 0) - t * .4); const block = ahead && w.bl < 1.4; if (w.wait > 0) w.wait -= t; else if (!w.path) this.next(w); else { const q = w.path[w.k], ex = q[0] - p.x, ez = q[1] - p.z, e = Math.hypot(ex, ez); a = Math.atan2(ex, ez); if (e < .55) { if (++w.k >= w.path.length) this.arrive(w); } else if (!block) { sp = w.sp; if (ahead) a += 1.2; } }
      if (sp) for (const o of this.L) if (o !== w) { const ox = o.p.x - p.x, oz = o.p.z - p.z, e = Math.hypot(ox, oz); if (e < 1.7 && ox * Math.sin(a) + oz * Math.cos(a) > 0) { a += .75; sp *= .8; break; } }
      if (d < .75) { p.x -= dx / (d || 1) * (.75 - d); p.z -= dz / (d || 1) * (.75 - d); }
      w.v = damp(w.v, sp, 6, t); w.yaw = dampA(w.yaw, a, 5, t); const ox = p.x, oz = p.z; p.x += Math.sin(w.yaw) * w.v * t; p.z += Math.cos(w.yaw) * w.v * t; W.col.resolve(p, .34, p.y); p.y = damp(p.y, W.floorY(p.x, p.z, p.y), 14, t);
      if (sp && Math.hypot(p.x - ox, p.z - oz) < sp * t * .25) { w.stk = (w.stk || 0) + t; if (w.stk > 1.4) { w.stk = 0; w.path = null; } } else w.stk = 0;
      w.h.root.rotation.y = w.yaw; w.h.look = damp(w.h.look, d < 5 ? clamp(wrapA(Math.atan2(dx, dz) - w.yaw), -1, 1) : 0, 4, t); w.h.update(t, w.v, 0);
    }
  }
}
