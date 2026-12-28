// 看不到的地面、路、墙不送给显卡（2026-12-24 第十二批，leaf）
//   以前：主岛的地面、路、石墙分成 40 块（每块 300～500 米），只要沾到画面一点点就整块画——站在巷子里，镜头外面、山背后的也一直画（一格 132 万片三角面）。
//   现在：每一块里面再照 40 米分小格，画之前挑出「在画面里、而且没有整格躲在山后面」的小格，一次画完（WEBGL_multi_draw：一次绘制画很多段，绘制次数不变）。
//   画面一模一样：只拿掉一定看不到的。「躲在山后面」是保守算的——山拿每 12 米附近最低的高度来挡，宁可多画不会少画。
//   湖面倒影、影子、拍小图用别的镜头：照旧整块画。显卡没有 multi_draw 就整块画
import * as THREE from 'three';

const CELL = 40, HC = 12, ND = 256, NS = 76;   // 小格几米；挡视线的高度图一格几米；看几个方向、每个方向走几步（一步 HC 米）
export function cellCut({ renderer, camera, on = true }) {
  const gl = renderer && renderer.getContext ? renderer.getContext() : null, ext = on && gl && gl.getExtension ? gl.getExtension('WEBGL_multi_draw') : null, recs = [], st = { cells: 0, full: 0, drawn: 0, hidden: 0, ms: 0 };
  let cur = null, frame = -1, skip = false; const was = new Float32Array(32), pl = new Float32Array(20), M = new THREE.Matrix4(), info = renderer && renderer.info ? renderer.info.render : null;
  if (ext) { const de = gl.drawElements.bind(gl); gl.drawElements = (m, n, t, o) => { if (!cur) return de(m, n, t, o); if (cur.n) ext.multiDrawElementsWEBGL(m, cur.C, 0, t, cur.O, 0, cur.n); }; }
  // 一块几何：三角面照小格重排（顺序换了、东西一样），记下每一小格的范围和盒子
  function sort(g) {
    const I = g.index.array, P = g.attributes.position.array, B = new Map(), n = I.length;
    for (let k = 0; k < n; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, key = Math.floor((P[a] + P[b] + P[c]) / 3 / CELL) * 4096 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / CELL); let l = B.get(key); if (!l) B.set(key, (l = [])); l.push(k); }
    const J = new I.constructor(n), box = new Float32Array(B.size * 6), at = new Uint32Array(B.size + 1); let o = 0, q = 0;
    for (const key of [...B.keys()].sort((a, b) => a - b)) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (const k of B.get(key)) for (let s = 0; s < 3; s++) { const i = (J[o++] = I[k + s]) * 3, x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      box.set([x0, y0, z0, x1, y1, z1], q * 6); at[++q] = o;
    }
    I.set(J); return { box, at, m: B.size };
  }
  // 登记一个网格（顶点就是世界座标、不会动）。inner＝它的面数不算进「这个画面几片」（先画深度那几份另外算）
  function add(mesh, { inner = false } = {}) {
    if (!ext || !mesh.geometry.index) return mesh; const g = mesh.geometry, r = { ...sort(g), full: g.index.count, by: g.index.array.BYTES_PER_ELEMENT, C: null, O: null, n: 0, f: -1, sum: 0, inner }; r.C = new Int32Array(r.m); r.O = new Int32Array(r.m); recs.push(r); st.cells += r.m;
    mesh.onBeforeRender = (R, s, cam) => { if (cam !== camera || R.getContext() !== gl) return; const a = cam.projectionMatrix.elements, b = cam.matrixWorldInverse.elements; for (let i = 0; i < 16; i++) if (was[i] !== Math.fround(a[i]) || was[i + 16] !== Math.fround(b[i])) { was.set(a); was.set(b, 16); update(); break; } if (skip) return; pick(r); if (r.sum < r.full) cur = r; };
    mesh.onAfterRender = () => { if (cur !== r) return; cur = null; if (!inner && info) { info.triangles -= (r.full - r.sum) / 3; if (!r.n) info.calls--; } };
    return mesh;
  }
  // ---- 山：每 12 米一格，存附近最低的地面有多高（挡得住视线的保守高度）----
  let H = null, hx = 0, hz = 0, hw = 0, hh = 0; const S = new Float32Array(ND * NS), dx = new Float32Array(ND), dz = new Float32Array(ND), eye = new THREE.Vector3(1e9, 0, 0); for (let i = 0; i < ND; i++) { dx[i] = Math.cos((i / ND) * 2 * Math.PI); dz[i] = Math.sin((i / ND) * 2 * Math.PI); }
  function land(P) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < P.length; i += 3) { a = Math.min(a, P[i]); c = Math.max(c, P[i]); b = Math.min(b, P[i + 2]); d = Math.max(d, P[i + 2]); }
    hx = a; hz = b; hw = Math.ceil((c - a) / HC) + 1; hh = Math.ceil((d - b) / HC) + 1; const L = new Float32Array(hw * hh).fill(1e9); for (let i = 0; i < P.length; i += 3) { const k = Math.floor((P[i + 2] - hz) / HC) * hw + Math.floor((P[i] - hx) / HC); if (P[i + 1] < L[k]) L[k] = P[i + 1]; }
    H = new Float32Array(hw * hh).fill(-1e9); for (let j = 1; j < hh - 1; j++) for (let i = 1; i < hw - 1; i++) { let m = 1e9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const v = L[(j + q) * hw + i + p]; m = Math.min(m, v > 1e8 ? -1e9 : v); } H[j * hw + i] = m; }
  }
  function horizon(e) {   // 从镜头往 256 个方向走，记下「走到第几步为止，最高挡到多斜」
    eye.copy(e); for (let i = 0; i < ND; i++) { let s = -1e9; for (let k = 0; k < NS; k++) { const d = (k + 0.5) * HC, gx = Math.floor((e.x + dx[i] * d - hx) / HC), gz = Math.floor((e.z + dz[i] * d - hz) / HC); if (k > 1 && gx >= 0 && gz >= 0 && gx < hw && gz < hh) { const v = (H[gz * hw + gx] - e.y) / d; if (v > s) s = v; } S[i * NS + k] = s; } }
  }
  function hidden(x0, y1, z0, x1, z1) {   // 这一格整个躲在山后面吗
    const ex = eye.x, ez = eye.z, ax = Math.max(x0 - ex, 0, ex - x1), az = Math.max(z0 - ez, 0, ez - z1), dn = Math.hypot(ax, az); if (dn < 5 * HC) return false;
    const k = Math.min(NS - 1, Math.floor(dn / HC) - 2), df = Math.hypot(Math.max(Math.abs(x0 - ex), Math.abs(x1 - ex)), Math.max(Math.abs(z0 - ez), Math.abs(z1 - ez))), top = y1 + 1 - eye.y, need = (top > 0 ? top / dn : top / df) + 0.004;
    const c = Math.atan2((z0 + z1) / 2 - ez, (x0 + x1) / 2 - ex), h = Math.asin(Math.min(1, Math.hypot(x1 - x0, z1 - z0) / 2 / Math.max(1, Math.hypot((x0 + x1) / 2 - ex, (z0 + z1) / 2 - ez)))), a0 = Math.floor(((c - h) / (2 * Math.PI)) * ND) - 1, a1 = Math.ceil(((c + h) / (2 * Math.PI)) * ND) + 1;
    for (let a = a0; a <= a1; a++) if (S[(((a % ND) + ND) % ND) * NS + k] < need) return false; return true;
  }
  function pick(r) {
    if (r.f === frame) return; r.f = frame; const { box, at, C, O } = r; let n = 0, sum = 0, last = -2;
    for (let q = 0; q < r.m; q++) {
      const b = q * 6; let out = false; for (let p = 0; p < 20 && !out; p += 4) if (pl[p] * (pl[p] > 0 ? box[b + 3] : box[b]) + pl[p + 1] * (pl[p + 1] > 0 ? box[b + 4] : box[b + 1]) + pl[p + 2] * (pl[p + 2] > 0 ? box[b + 5] : box[b + 2]) + pl[p + 3] < 0) out = true;
      if (!out && H && hidden(box[b], box[b + 4], box[b + 2], box[b + 3], box[b + 5])) { out = true; st.hidden++; } if (out) continue;
      const c = at[q + 1] - at[q]; if (last === q - 1) C[n - 1] += c; else { C[n] = c; O[n++] = at[q] * r.by; } last = q; sum += c;
    }
    r.n = n; r.sum = sum; st.full += r.full / 3; st.drawn += sum / 3;
  }
  const pos = new THREE.Vector3();
  function update() {   // 镜头动了才叫（第一个要画的网格会发现镜头跟上次不一样）
    const t0 = performance.now(); frame++; st.full = st.drawn = st.hidden = 0; const e = M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    for (let p = 0, k = 0; p < 5; p++) { const a = p >> 1, s = p & 1 ? -1 : 1; for (let i = 0; i < 4; i++) pl[k++] = e[i * 4 + 3] + s * e[i * 4 + a]; }   // 左右、上下、近（远的那一面不用管）
    pos.setFromMatrixPosition(camera.matrixWorld); if (H && eye.distanceToSquared(pos) > 0.0004) horizon(pos); st.ms = performance.now() - t0;
  }
  return {
    add, land, recs, on: !!ext,
    probe: (k) => ({ ...(k === undefined ? 0 : ((skip = !k), 0)), ...st, meshes: recs.length, on: !!ext }),
  };
}
