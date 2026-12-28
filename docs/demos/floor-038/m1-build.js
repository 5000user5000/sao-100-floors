// AI-assisted（Claude Code）· 第 38 層 M1 空間白盒：幾何建置。全部程序生成、依材質合批，不載入模型與貼圖。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  R, G, W, lerp, ss, rnd, fbm, toG, fromG, toW, fromW, height, biome, BRIDGE, TIERS, RIVER, EPATH, WPATH,
  W_PATH_HW, E_PATH_HW, E_Y, TERRACE, TERRACE_AB, COLS, pathD, SPRING_S, massifY, EXT, ENTRY_DB, ENTRY20,
} from './m1-world.js';

// 暖白環境反光：受光地表與谷壁反射回建築陰面的間接光（強度由主程式每幀依太陽設定）。
// 只加在間接漫射項，直射與陰影圖不變；頂面少、立面多、底面略減，保留層退明暗。
export const BOUNCE = { value: new THREE.Vector3(0.4, 0.37, 0.32) };
function withBounce(mat, k, extra) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBounce = BOUNCE;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBounce;')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        { float bny = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          irradiance += uBounce * ${k.toFixed(2)} * (bny > 0.0 ? 0.7 - 0.3 * bny : 0.7 + 0.1 * bny); }`);
    if (extra) extra(sh);
  };
  mat.customProgramCacheKey = () => `bounce${k}`;
  return mat;
}

const C = (hex) => new THREE.Color(hex);
const IVORY = C('#d8d0bc'), IVORY_D = C('#c6bda6'), IVORY_L = C('#e2dbc9'), OCHRE = C('#c2a368'), DOOR = C('#8d8371'), BOSS = C('#6a6154'), SEAM = C('#4c463c');
const PAVE = C('#d3c9ae'), DIRT = C('#c8b991');

// 頂點累加器：每面自帶法線與顏色（非索引），最後合成單一幾何
class Acc {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(x0, x1, y0, y1, z0, z1, col, M) {
    const v = new THREE.Vector3(), P = (x, y, z) => { v.set(x, y, z); if (M) v.applyMatrix4(M); return [v.x, v.y, v.z]; };
    const a = P(x0, y0, z0), b = P(x1, y0, z0), c = P(x1, y1, z0), d = P(x0, y1, z0), e = P(x0, y0, z1), f = P(x1, y0, z1), g = P(x1, y1, z1), h = P(x0, y1, z1);
    this.quad(b, c, g, f, col); this.quad(a, e, h, d, col); this.quad(d, h, g, c, col);
    this.quad(a, b, f, e, col); this.quad(e, f, g, h, col); this.quad(a, d, c, b, col);
  }
  geo(g, M, col) {
    const q = g.index ? g.toNonIndexed() : g;
    if (M) q.applyMatrix4(M);
    const p = q.attributes.position.array, nn = q.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { this.p.push(p[i], p[i + 1], p[i + 2]); this.n.push(nn[i], nn[i + 1], nn[i + 2]); this.c.push(col.r, col.g, col.b); }
  }
  get tris() { return this.p.length / 9; }
  mesh(mat, cat, cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast; m.receiveShadow = true; m.userData.cat = cat;
    return m;
  }
}
const T3 = (x, n, y) => [x, y, -n];
const shade = (col, k) => col.clone().multiplyScalar(k);
// 折線各點的左手方向（沿行進方向，地圖上逆時針 90°）
function lefts(pts) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tn = b[1] - a[1], l = Math.hypot(tx, tn) || 1;
    return [-tn / l, tx / l];
  });
}

// ---- 地形：40 m 粗格鋪全層，林口 4 m、峽谷 8 m 局部加密；加密區邊緣對齊粗格邊避免裂縫
function terrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (sh) => { // 陡坡上的水平層岩色帶
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float strata;\nvarying float vStrata;\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrata = strata;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vStrata;\nvarying vec3 vWp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sy = vWp.y + 7.0 * sin(vWp.x * 0.011) + 6.0 * sin(vWp.z * 0.014);
        float sb = fract(sy / 24.0);
        float band = 0.80 + 0.20 * smoothstep(0.0, 0.10, sb) - 0.09 * step(0.55, sb) * (1.0 - step(0.70, sb));
        diffuseColor.rgb *= mix(1.0, band, clamp(vStrata, 0.0, 1.0));`);
  };
  return m;
}
// 主殿山腹的懸出段：高度場做不出屋頂上方的岩體，這裡補一塊實心岩殼併入峽谷地形批次（同材質、同配色與層岩，不增 draw call）。
// 剖面逐欄（沿 d）：屋頂內的底面 → 山牆上緣後方的岩壁正面（u≈−31…−35，退在山花與翼牆正面之後）→ 沿 massifY 的頂面接回後方山體；
// 兩翼外側的正面向下延伸到谷壁以下，把翼牆與峽谷壁之間補滿。
function addTempleRock(B) {
  const U0 = -30, U1 = 96, KF = 12, KT = 10, NR = KF + KT + 2, col = new THREE.Color(), ds = [-313.8, 313.8];
  for (let d = -396; d <= 372; d += 12) ds.push(d);
  ds.sort((a, b) => a - b);
  const base = B.p.length / 3, last = ds.length - 1;
  const put = (u, d, y, slope) => {
    const [x, n] = fromG(G.L + u, d), bc = biome(x, n, y, slope);
    col.setRGB(bc[0], bc[1], bc[2], THREE.SRGBColorSpace);
    B.p.push(x, y, -n); B.c.push(col.r, col.g, col.b); B.s.push(bc[3]);
  };
  ds.forEach((d, j) => {
    const ad = Math.abs(d), sink = j === 0 || j === last ? 9 : 0;
    // 底緣：殿寬內埋在屋頂斜面下 4 m；兩翼外側埋到谷壁地表下 30 m
    const yB = ad <= 313 ? 640 + 86 * (1 - ad / 316) : Math.min(640, height(...fromG(G.L + U0 - 6, d)) - 30);
    const yT = Math.max(yB + 1, massifY(...fromG(G.L + U0, d)) + 2.5 - sink);
    const uF = (y) => U0 - 0.5 - 5 * fbm(d / 30 + 3.7, y / 24); // 岩面凹凸
    put(U1, d, yB, 2);
    for (let k = 0; k <= KF; k++) { const y = lerp(yB, yT, k / KF); put(uF(y), d, y, 2); }
    const uC = uF(yT);
    for (let m = 1; m <= KT; m++) {
      const u = lerp(uC, U1, m / KT), [x, n] = fromG(G.L + u, d), y = massifY(x, n);
      put(u, d, m === KT ? y - 8 : y + 2.5 - sink, Math.hypot(massifY(x + 4, n) - y, massifY(x, n + 4) - y) / 4);
    }
  });
  for (let j = 0; j < last; j++) for (let i = 0; i < NR - 1; i++) {
    const a = base + j * NR + i, b = a + NR, c = a + 1, d = b + 1;
    B.i.push(a, b, c, b, d, c); // 與地形同向：底面朝下、正面朝谷、頂面朝上
  }
}
function buildTerrain() {
  const CS = 40, X0 = -3160, N = 158, N1 = N + 1;
  const subs = new Uint8Array(N * N);
  for (let cj = 0; cj < N; cj++) for (let ci = 0; ci < N; ci++) {
    const cx = X0 + (ci + 0.5) * CS, cn = X0 + (cj + 0.5) * CS;
    if (Math.hypot(cx, cn) > R) continue;
    const [a, b] = toW(cx, cn), [s, d] = toG(cx, cn);
    subs[cj * N + ci] = a > -260 && a < 340 && b > -230 && b < 200 ? 10 : s > 420 && s < 1640 && d > -460 && d < 470 ? 5
      : cx > -1600 && cx < 460 && RIVER.query(cx, cn, 200) ? 5 : 1; // 林口看得到的平原河灣：8 m 河岸
    if (EXT.refine) subs[cj * N + ci] = Math.max(subs[cj * N + ci], EXT.refine(cx, cn) || 0); // 擴充點：延伸頁的局部加密（1／5／10）
  }
  const subOf = (ci, cj) => (ci < 0 || cj < 0 || ci >= N || cj >= N ? 0 : subs[cj * N + ci]);
  const corner = new Float32Array(N1 * N1).fill(NaN);
  const cornerH = (i, j) => {
    i = i < 0 ? 0 : i > N ? N : i; j = j < 0 ? 0 : j > N ? N : j;
    const k = j * N1 + i;
    if (Number.isNaN(corner[k])) corner[k] = height(X0 + i * CS, X0 + j * CS);
    return corner[k];
  };
  const bins = { 1: { p: [], c: [], s: [], i: [] }, 5: { p: [], c: [], s: [], i: [] }, 10: { p: [], c: [], s: [], i: [] } };
  const col = new THREE.Color();
  for (let cj = 0; cj < N; cj++) for (let ci = 0; ci < N; ci++) {
    const n = subs[cj * N + ci];
    if (!n) continue;
    const B = bins[n], n1 = n + 1, step = CS / n, H = new Float64Array(n1 * n1);
    const cw = subOf(ci - 1, cj) <= 1, ce = subOf(ci + 1, cj) <= 1, cs = subOf(ci, cj - 1) <= 1, cn = subOf(ci, cj + 1) <= 1;
    for (let q = 0; q <= n; q++) for (let p = 0; p <= n; p++) {
      let h;
      if ((p === 0 || p === n) && (q === 0 || q === n)) h = cornerH(ci + (p ? 1 : 0), cj + (q ? 1 : 0));
      else if ((p === 0 && cw) || (p === n && ce)) h = lerp(cornerH(ci + (p ? 1 : 0), cj), cornerH(ci + (p ? 1 : 0), cj + 1), q / n);
      else if ((q === 0 && cs) || (q === n && cn)) h = lerp(cornerH(ci, cj + (q ? 1 : 0)), cornerH(ci + 1, cj + (q ? 1 : 0)), p / n);
      else h = height(X0 + (ci + p / n) * CS, X0 + (cj + q / n) * CS);
      H[q * n1 + p] = h;
    }
    const base = B.p.length / 3;
    for (let q = 0; q <= n; q++) for (let p = 0; p <= n; p++) {
      const x = X0 + (ci + p / n) * CS, nn = X0 + (cj + q / n) * CS, h = H[q * n1 + p];
      let gx, gn;
      if (n === 1) {
        const i = ci + p, j = cj + q;
        gx = (cornerH(i + 1, j) - cornerH(i - 1, j)) / (2 * CS); gn = (cornerH(i, j + 1) - cornerH(i, j - 1)) / (2 * CS);
      } else {
        const p0 = Math.max(0, p - 1), p1 = Math.min(n, p + 1), q0 = Math.max(0, q - 1), q1 = Math.min(n, q + 1);
        gx = (H[q * n1 + p1] - H[q * n1 + p0]) / ((p1 - p0) * step); gn = (H[q1 * n1 + p] - H[q0 * n1 + p]) / ((q1 - q0) * step);
      }
      const bc = biome(x, nn, h, Math.hypot(gx, gn));
      col.setRGB(bc[0], bc[1], bc[2], THREE.SRGBColorSpace);
      B.p.push(x, h, -nn); B.c.push(col.r, col.g, col.b); B.s.push(bc[3]);
    }
    for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) {
      const a = base + q * n1 + p, b = a + 1, c = a + n1, d = c + 1;
      B.i.push(a, b, c, b, d, c);
    }
  }
  addTempleRock(bins[5]);
  const mat = terrainMaterial(), out = [];
  for (const B of Object.values(bins)) {
    if (!B.i.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
    g.setAttribute('strata', new THREE.Float32BufferAttribute(B.s, 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(B.i), 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true; m.userData.cat = 'terrain';
    out.push(m);
  }
  return out;
}

// ---- 河面
function buildWater() {
  const acc = new Acc(), P = RIVER.pts, L = lefts(P), col = new THREE.Color();
  // 水面比河槽寬 88 m、兩緣埋進緩岸：水線由地形決定，不再有懸空的直邊
  const MARGIN = 88, edge = (i, k) => { const hw = (P[i][3] + MARGIN) * k; return T3(P[i][0] + L[i][0] * hw, P[i][1] + L[i][1] * hw, P[i][2]); };
  for (let i = 0; i < P.length - 1; i++) {
    if (Math.hypot(P[i][0], P[i][1]) > R + 40) break;
    col.setRGB(0.23, 0.58, 0.56, THREE.SRGBColorSpace).multiplyScalar(0.97 + 0.04 * rnd(i, 7));
    acc.quad(edge(i, 1), edge(i, -1), edge(i + 1, -1), edge(i + 1, 1), col);
  }
  { // 水源：湧泉池的圓頭（上游端半圓），同樣埋進岸坡
    const hx = P[0][0] - P[1][0], hn = P[0][1] - P[1][1], hl = Math.hypot(hx, hn), rad = P[0][3] + MARGIN;
    const f = (j) => { const th = (j / 10 - 0.5) * Math.PI, c = (Math.cos(th) * rad) / hl, s = Math.sin(th) * rad; return T3(P[0][0] + hx * c + L[0][0] * s, P[0][1] + hn * c + L[0][1] * s, P[0][2]); };
    col.setRGB(0.23, 0.58, 0.56, THREE.SRGBColorSpace);
    for (let j = 0; j < 10; j++) acc.tri(T3(P[0][0], P[0][1], P[0][2]), f(j), f(j + 1), col);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
  const m = acc.mesh(mat, 'water', false);
  m.geometry.attributes.normal.array.forEach((_, i, arr) => { if (i % 3 === 1) { arr[i - 1] = 0; arr[i] = 1; arr[i + 1] = 0; } });
  return m;
}

// ---- 巨橋：沿同一條中線掃出四層退縮的梯形船腹
function buildBridge(mat) {
  const acc = new Acc(), P = BRIDGE.pts, len = BRIDGE.len;
  const section = (x, n, tx, tn, T) => {
    const l = Math.hypot(tx, tn) || 1, lx = -tn / l, ln = tx / l;
    return {
      TL: T3(x + (lx * T.w1) / 2, n + (ln * T.w1) / 2, T.y1), TR: T3(x - (lx * T.w1) / 2, n - (ln * T.w1) / 2, T.y1),
      BL: T3(x + (lx * T.w0) / 2, n + (ln * T.w0) / 2, T.y0), BR: T3(x - (lx * T.w0) / 2, n - (ln * T.w0) / 2, T.y0),
      at: (sd, off, y) => T3(x + lx * sd * off, n + ln * sd * off, y),
    };
  };
  const CORN = shade(IVORY_L, 1.02), CORN_D = shade(IVORY_D, 0.82);
  TIERS.forEach((T, ti) => {
    const cut = BRIDGE.total - T.trim, secs = [];
    for (let i = 0; i < P.length; i++) {
      if (i > 0 && len[i] >= cut) {
        const t = (cut - len[i - 1]) / (len[i] - len[i - 1]);
        secs.push(section(lerp(P[i - 1][0], P[i][0], t), lerp(P[i - 1][1], P[i][1], t), P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], T));
        break;
      }
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      secs.push(section(P[i][0], P[i][1], b[0] - a[0], b[1] - a[1], T));
    }
    for (let i = 0; i < secs.length - 1; i++) {
      const A = secs[i], B = secs[i + 1];
      const c = shade(IVORY, (0.95 + 0.07 * rnd(i, ti * 13 + 1)) * (i % 7 === 0 ? 0.9 : 1)); // 模數接縫
      acc.quad(A.TL, A.BL, B.BL, B.TL, c); acc.quad(A.TR, B.TR, B.BR, A.BR, c);
      acc.quad(A.BL, A.BR, B.BR, B.BL, shade(c, 0.95));
      if (ti === 0) acc.quad(A.TL, B.TL, B.TR, A.TR, shade(IVORY_L, 0.98));
      // 每層頂緣一道外挑 2.2 m、高 5 m 的水平線腳（亮面＋底面陰線）
      const o1 = T.w1 / 2 + 2.2, o0 = T.w1 / 2 - 0.8;
      for (const sd of [1, -1]) {
        acc.quad(A.at(sd, o1, T.y1), A.at(sd, o1, T.y1 - 5), B.at(sd, o1, T.y1 - 5), B.at(sd, o1, T.y1), CORN);
        acc.quad(A.at(sd, o0, T.y1 - 5), A.at(sd, o1, T.y1 - 5), B.at(sd, o1, T.y1 - 5), B.at(sd, o0, T.y1 - 5), CORN_D);
        if (ti === 0) acc.quad(A.at(sd, o0, T.y1 + 0.05), A.at(sd, o1, T.y1), B.at(sd, o1, T.y1), B.at(sd, o0, T.y1 + 0.05), CORN);
      }
    }
    const s0 = secs[0], s1 = secs[secs.length - 1];
    acc.quad(s0.TL, s0.TR, s0.BR, s0.BL, IVORY_D); acc.quad(s1.TL, s1.BL, s1.BR, s1.TR, IVORY_D);
  });
  // 尺度線索（白盒示意，不定美術）：每 72 m 一對 12 m 寬、64 m 高的豎向石肋與肋頂墩，隔站在下兩層加一道小肋
  const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  let seg = 1;
  for (let L0 = 50, k = 0; L0 < BRIDGE.total - 135; L0 += 72, k++) {
    while (len[seg] < L0) seg++;
    const a = P[seg - 1], b = P[seg], t = (L0 - len[seg - 1]) / (len[seg] - len[seg - 1]), x = lerp(a[0], b[0], t), n = lerp(a[1], b[1], t);
    if (Math.hypot(x, n) > R + 300) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tn = (b[1] - a[1]) / l;
    M.makeBasis(new THREE.Vector3(tx, 0, -tn), UP, new THREE.Vector3(tn, 0, tx)).setPosition(x, 0, -n);
    for (const sd of [1, -1]) {
      const z = (z0, z1) => (sd > 0 ? [z0, z1] : [-z1, -z0]);
      acc.box(-6, 6, 404, 467, ...z(51, 64.5), IVORY_L, M);
      acc.box(-8, 8, 464, 475, ...z(57, 66.5), IVORY, M);
      if (k % 2 === 0) acc.box(-4, 4, 338, 403, ...z(21, 45.5), IVORY, M);
    }
  }
  return acc.mesh(mat, 'bridge');
}

// ---- 巨鏈與局部雲：鏈節向上以著色器淡出（600 → 715 m），沒有任何固定點幾何
function buildChains() {
  const P = BRIDGE.pts, len = BRIDGE.len, links = [], puffs = [];
  const link = new THREE.TorusGeometry(15, 3.4, 6, 12).scale(1, 1.6, 1), puff = new THREE.IcosahedronGeometry(1, 1);
  let seg = 1, st = 0;
  for (let L0 = 260; L0 < BRIDGE.total; L0 += 420, st++) {
    while (len[seg] < L0) seg++;
    const t = (L0 - len[seg - 1]) / (len[seg] - len[seg - 1]), a = P[seg - 1], b = P[seg];
    const x = lerp(a[0], b[0], t), n = lerp(a[1], b[1], t), tx = b[0] - a[0], tn = b[1] - a[1], l = Math.hypot(tx, tn);
    if (toG(x, n)[0] > G.L - 260 || Math.hypot(x, n) > R + 200) continue;
    const lx = -tn / l, ln = tx / l, yaw = Math.atan2(tx, tn);
    for (const side of [-56, 56]) for (let k = 0; k < 8; k++) {
      links.push(link.clone().rotateY(-yaw + (k % 2 ? Math.PI / 2 : 0)).translate(x + lx * side, 497 + 36 * k, -(n + ln * side)));
    }
    // 雲：每個鏈頂各有兩團小雲確實包住淡出段，其餘沿橋向與橫向大幅錯落、大小懸殊，相鄰站連成不規則雲帶
    const ux = tx / l, un = tn / l;
    const cloud = (al, la, y, sx, sy, sz, seed) => {
      const g = puff.clone(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), q = 0.7 + 0.65 * fbm(vx * 1.7 + seed * 3.1, vy * 1.7 + vz * 1.3 - seed);
        p.setXYZ(i, vx * q, vy * q * (vy < 0 ? 0.5 : 1), vz * q); // 底平頂凸、輪廓不規則
      }
      puffs.push(g.scale(sx, sy, sz).rotateY(seed * 2.4).translate(x + ux * al + lx * la, y, -(n + un * al + ln * la)));
    };
    for (const side of [-56, 56]) for (let k = 0; k < 2; k++) {
      const r1 = rnd(st + 11, k + side), r2 = rnd(st + 23, k + side), r3 = rnd(st + 37, k + side);
      cloud((r1 - 0.5) * 70, side + (r2 - 0.5) * 40, 672 + 34 * r3, 62 + 50 * r2, 24 + 16 * r1, 62 + 50 * r3, st * 5 + k + side);
    }
    const sparse = rnd(st, 5) < 0.3, cnt = sparse ? 2 : 4 + Math.floor(6 * rnd(st, 91));
    for (let k = 0; k < cnt; k++) {
      const r1 = rnd(st, k), r2 = rnd(st + 31, k), r3 = rnd(st + 67, k), r4 = rnd(st + 131, k), big = r4 > 0.72;
      cloud((r1 - 0.5) * 460, (r2 - 0.5) * (big ? 200 : 330), 662 + 86 * r3 * r3 + (big ? 0 : 30 * r4),
        big ? 170 + 110 * r2 : 55 + 70 * r4, big ? 30 + 18 * r3 : 16 + 16 * r1, big ? 120 + 80 * r1 : 50 + 60 * r3, st * 7 + k + 0.37);
    }
  }
  const chainMat = new THREE.MeshLambertMaterial({ color: '#a39c8e', transparent: true });
  chainMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat ca = 1.0 - smoothstep(600.0, 715.0, vWy);\nif (ca < 0.02) discard;\ngl_FragColor.a *= ca;');
  };
  const chains = new THREE.Mesh(mergeGeometries(links), chainMat);
  chains.userData.cat = 'chain'; chains.renderOrder = 2;
  const clouds = new THREE.Mesh(mergeGeometries(puffs), new THREE.MeshBasicMaterial({ color: '#f4f6f8', transparent: true, opacity: 0.4, depthWrite: false }));
  clouds.userData.cat = 'cloud'; clouds.renderOrder = 1;
  return [chains, clouds];
}

// ---- 主殿阿特拉斯：局部座標 (u 沿橋軸, y, d 南向)，嵌入山腹
function buildTemple(mat) {
  const acc = new Acc(), F = fromG(G.L, 0);
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(G.ax, 0, -G.an), new THREE.Vector3(0, 1, 0), new THREE.Vector3(G.px, 0, -G.pn)).setPosition(F[0], 0, -F[1]);
  const bx = (x0, x1, y0, y1, z0, z1, c) => acc.box(x0, x1, y0, y1, z0, z1, c, M);
  bx(-36, 80, 95, 235, -290, 290, IVORY_D); // 一樓基座
  for (let i = 0; i < 26; i++) bx(-260 + i * 8.615, -260 + (i + 1) * 8.615 + 0.05, 95, 110 + 5 * i, -55, 55, i % 2 ? IVORY : IVORY_L); // 天階（示意）
  // 階前碼頭平台（高出泉池 4 m）與正面泉口：河由此發源，天階不再直接落水
  bx(-294, -256, 92, 109, -96, 96, IVORY_D); bx(-294.6, -290, 109, 110.2, -96, 96, IVORY_L);
  bx(-296, -293.5, 98, 108, -12, 12, IVORY_L); bx(-296.6, -294, 98, 106.6, -8.5, 8.5, SEAM);
  bx(70, 82, 235, 640, -290, 290, IVORY_D); // 殿身正牆（背後是山體）
  for (const s of [-1, 1]) bx(-36, 82, 95, 640, Math.min(s * 288, s * 312), Math.max(s * 288, s * 312), IVORY); // 兩翼貼岩
  bx(-30, 70, 304, 318, -288, 288, IVORY_L); // 二樓樓板
  bx(-30, 70, 452, 470, -288, 288, IVORY_L); // 三樓樓板（平接橋面）
  for (const c of COLS) {
    acc.geo(new THREE.CylinderGeometry(23, c.r, 353, 24, 1, true).translate(0, 235 + 176.5, c.d), M, IVORY);
    acc.geo(new THREE.CylinderGeometry(c.r + 4, c.r + 4, 8, 24).translate(0, 239, c.d), M, IVORY_D);
    acc.geo(new THREE.CylinderGeometry(34, 23, 12, 24).translate(0, 594, c.d), M, IVORY_L);
  }
  bx(-36, 82, 600, 640, -312, 312, IVORY); // 橫楣
  bx(-42, 82, 634, 644, -318, 318, IVORY_L); // 簷口
  const v = new THREE.Vector3(), tp = (u, y, d) => { v.set(u, y, d).applyMatrix4(M); return [v.x, v.y, v.z]; };
  const a0 = tp(-38, 644, -316), b0 = tp(-38, 644, 316), c0 = tp(-38, 730, 0), a1 = tp(110, 644, -316), b1 = tp(110, 644, 316), c1 = tp(110, 730, 0);
  acc.tri(a0, b0, c0, IVORY_D); acc.quad(a0, c0, c1, a1, IVORY_L); acc.quad(c0, b0, b1, c1, IVORY_L); // 三角長山牆
  const t0 = tp(-39, 652, -262), t1 = tp(-39, 652, 262), t2 = tp(-39, 720, 0);
  acc.tri(t0, t1, t2, OCHRE); // 山花內凹面（色塊示意）
  // 三扇不同的門：一樓下層廳口、二樓 Boss 門、三樓橋頭巨門
  bx(66, 70, 235, 292, -34, 34, IVORY_L); bx(64.5, 70, 235, 284, -27, 27, DOOR);
  bx(63, 70, 318, 416, -40, 40, IVORY_L); bx(61.5, 70, 318, 406, -31, 31, BOSS); bx(61, 70, 318, 406, -0.6, 0.6, SEAM);
  bx(62, 70, 470, 600, -52, 52, IVORY_L); bx(60.5, 70, 470, 586, -42, 42, DOOR); bx(60, 70, 470, 586, -0.8, 0.8, SEAM);
  for (const s of [-1, 1]) bx(58, 70, 470, 600, Math.min(s * 52, s * 62), Math.max(s * 52, s * 62), IVORY_D);
  return acc.mesh(mat, 'temple');
}

// ---- 東段古道與前庭（獨立支撐面，崖側有擋土牆面）
function buildEastPath(mat) {
  const acc = new Acc(), P = EPATH.pts.filter((p) => p[3] <= 1260), L = lefts(P);
  const at = (i, off, y) => T3(P[i][0] + L[i][0] * off, P[i][1] + L[i][1] * off, y);
  for (let i = 0; i < P.length - 1; i++) {
    const c = shade(PAVE, 0.96 + 0.06 * rnd(i, 3));
    acc.quad(at(i, E_PATH_HW, E_Y), at(i, -E_PATH_HW, E_Y), at(i + 1, -E_PATH_HW, E_Y), at(i + 1, E_PATH_HW, E_Y), c);
    acc.quad(at(i, E_PATH_HW - 0.7, E_Y + 0.02), at(i, E_PATH_HW, E_Y + 0.02), at(i + 1, E_PATH_HW, E_Y + 0.02), at(i + 1, E_PATH_HW - 0.7, E_Y + 0.02), IVORY_L); // 崖緣石
    acc.quad(at(i, E_PATH_HW, E_Y), at(i + 1, E_PATH_HW, E_Y), at(i + 1, E_PATH_HW + 3, E_Y - 18), at(i, E_PATH_HW + 3, E_Y - 18), OCHRE);
  }
  const g = (s, d, y) => T3(...fromG(s, d), y), dE = pathD(1260) - E_PATH_HW, s1 = G.L - 30;
  acc.quad(g(1260, dE, E_Y), g(1260, 300, E_Y), g(s1, 300, E_Y), g(s1, dE, E_Y), PAVE);
  acc.quad(g(1260, dE, E_Y), g(s1, dE, E_Y), g(s1, dE - 3, E_Y - 18), g(1260, dE - 3, E_Y - 18), OCHRE);
  return acc.mesh(mat, 'path');
}

// ---- 西段：石門、林徑、林口平台
function buildWest(mat) {
  const acc = new Acc(), P = WPATH.pts, L = lefts(P);
  const at = (i, off) => T3(P[i][0] + L[i][0] * off, P[i][1] + L[i][1] * off, P[i][2] + 0.25);
  for (let i = 0; i < P.length - 1; i++) acc.quad(at(i, W_PATH_HW), at(i, -W_PATH_HW), at(i + 1, -W_PATH_HW), at(i + 1, W_PATH_HW), shade(DIRT, 0.95 + 0.08 * rnd(i, 5)));
  const tc = TERRACE.c;
  for (let k = 0; k < 20; k++) {
    const a0 = (k / 20) * Math.PI * 2, a1 = ((k + 1) / 20) * Math.PI * 2;
    acc.tri(T3(tc[0], tc[1], W.y + 0.25), T3(tc[0] + Math.cos(a0) * TERRACE.r, tc[1] + Math.sin(a0) * TERRACE.r, W.y + 0.25), T3(tc[0] + Math.cos(a1) * TERRACE.r, tc[1] + Math.sin(a1) * TERRACE.r, W.y + 0.25), DIRT);
  }
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(W.fx, 0, -W.fn), new THREE.Vector3(0, 1, 0), new THREE.Vector3(W.rx, 0, -W.rn)).setPosition(W.x0, 0, -W.n0);
  if (ENTRY20) { // 短入口（&art=17&land=20）：整組石門剛體搬到新起點——原座標 (a −172, b 20, 高 160) 對到 ENTRY20.p／y，門面朝出門方向；高度跟著新路面
    const E = ENTRY20, X = new THREE.Vector3(E.f[0], 0, -E.f[1]), Z = new THREE.Vector3(E.r[0], 0, -E.r[1]);
    M.makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(E.p[0] + 172 * X.x - 20 * Z.x, E.y - 160, -E.p[1] + 172 * X.z - 20 * Z.z);
  }
  const bx = (x0, x1, y0, y1, z0, z1, c) => acc.box(x0, x1, y0, y1, z0 + ENTRY_DB, z1 + ENTRY_DB, c, M); // 石門整組跟著 ENTRY_DB 橫移（只在 &art=17 非 0）
  if (ENTRY20) bx(-184.5, -175.5, 154, 177, 9, 31, IVORY_D); // 短入口的門牆收窄、略矮：四角與頂面都埋在岩嘴平頂之內，只露出門面
  else bx(-186, -175.5, 154, 179, 5, 35, IVORY_D); // 嵌入岩體的門牆
  bx(-176.5, -171.5, 157, 171.5, 12.6, 15.6, IVORY); bx(-176.5, -171.5, 157, 171.5, 24.4, 27.4, IVORY); // 門柱
  bx(-177.5, -170.5, 171.5, 174.8, 11.4, 28.6, IVORY_L); // 門楣
  bx(-175.6, -174.6, 157, 171.5, 15.6, 24.4, DOOR); bx(-175.7, -174.5, 157, 171.5, 19.9, 20.1, SEAM); // 闔上的厚石門
  return acc.mesh(mat, 'path');
}
// 林徑巨石：彎道外側一組擋住石門直視的大石，另有兩處路旁石（皆在可走路面 2.3 m 之外）
function buildRocks(mat) {
  const acc = new Acc(), col = C('#b3a688');
  for (const [a, b, rx, ry, rz, sd] of [[-106, -9.5, 7, 10, 6, 1], [-113, -15, 5.5, 7.5, 5, 2], [-97, -11, 4, 4.5, 4.5, 3], [-146, 31, 4, 5, 3.5, 4], [-52, 23, 3.5, 4, 4, 5]]) {
    const [x, n] = fromW(a, b), g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), q = 0.78 + 0.45 * fbm(vx * 1.9 + sd * 7, vy * 1.9 + vz * 1.4);
      p.setXYZ(i, vx * q, vy * q, vz * q);
    }
    g.computeVertexNormals();
    acc.geo(g.scale(rx, ry, rz).translate(x, height(x, n) + ry * 0.3, -n), null, shade(col, 0.9 + 0.04 * sd));
  }
  return acc.mesh(mat, 'terrain');
}

// ---- 樹：三種低模、InstancedMesh 分批；樹根沉入地面、隨機高寬傾斜與色偏
function colored(g, hex) {
  const q = g.index ? g.toNonIndexed() : g, c = C(hex), arr = new Float32Array(q.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  q.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return q;
}
const GREEN_A = '#3f7d4c', GREEN_B = '#4c8d55', GREEN_C = '#356f47', BARK = '#9c8568';
function treeGeos() {
  const broad = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.32, 0.5, 11, 5, 1, true).translate(0, 5.5, 0), BARK),
    colored(new THREE.IcosahedronGeometry(5.2, 1).scale(1, 0.72, 1).translate(0, 14.5, 0), GREEN_A),
    colored(new THREE.IcosahedronGeometry(3.4, 0).translate(2.6, 12.4, 1.2), GREEN_B),
    colored(new THREE.IcosahedronGeometry(3.0, 0).translate(-2.4, 13.2, -1.8), GREEN_C),
  ]);
  const cypress = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.25, 0.35, 3, 5, 1, true).translate(0, 1.5, 0), BARK),
    colored(new THREE.ConeGeometry(2.1, 13, 6).translate(0, 9, 0), GREEN_C),
    colored(new THREE.ConeGeometry(2.7, 7, 6).translate(0, 5.5, 0), GREEN_A),
  ]);
  const far = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.5, 0.7, 5, 4, 1, true).translate(0, 2.5, 0), BARK),
    colored(new THREE.IcosahedronGeometry(7, 0).scale(1, 0.8, 1).translate(0, 9, 0), GREEN_A),
  ]);
  return { broad, cypress, far };
}
function instanced(geo, mat, list, cast) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y - 0.6, -t.n); o.rotation.set(t.tilt * Math.cos(t.ry * 7), t.ry, t.tilt * Math.sin(t.ry * 7)); o.scale.set(t.s * t.w, t.s, t.s * t.w); o.updateMatrix();
    m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(t.v * t.warm, t.v, t.v * (2 - t.warm) * 0.96));
  });
  m.computeBoundingSphere();
  m.castShadow = cast; m.receiveShadow = true; m.userData.cat = 'tree';
  return m;
}
function slopeAt(x, n, h) { return Math.hypot(height(x + 2, n) - h, height(x, n + 2) - h) / 2; }
function buildTrees() {
  const geos = treeGeos(), mat = withBounce(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 0.22);
  const out = [], lists = { wb: [], wc: [], eb: [], ec: [] }, far = new Map();
  const mk = (x, n, h, i, j, s0, s1) => ({ x, n, y: h, s: lerp(s0, s1, rnd(i + 11, j + 5)), w: 0.85 + 0.35 * rnd(i + 3, j + 19), ry: rnd(i + 23, j + 2) * 6.283, tilt: (rnd(i + 5, j + 41) - 0.5) * 0.12, v: 0.82 + 0.3 * rnd(i + 47, j + 7), warm: 0.94 + 0.14 * rnd(i + 9, j + 61) });
  const eyeY = W.y + 1.62;
  // 西段近景林：林下密、林口視野淨空、岩壁不長樹
  for (let ia = -256, i = 0; ia < 336; ia += 8, i++) for (let ib = -226, j = 0; ib < 196; ib += 8, j++) {
    const a = ia + (rnd(i, j) - 0.5) * 7, b = ib + (rnd(j + 91, i) - 0.5) * 7, [x, n] = fromW(a, b);
    if (WPATH.query(x, n, 3.9) || Math.hypot(a - TERRACE_AB[0], b - TERRACE_AB[1]) < TERRACE.r + 2.5) continue;
    if (EXT.noTree && EXT.noTree(x, n)) continue;
    const h = height(x, n), t = 0.5 * a + 0.866 * b;
    if (slopeAt(x, n, h) > 0.85) continue;
    if (rnd(i + 77, j + 13) > (t < 4 ? 0.9 : 0.5)) continue;
    const tr = mk(x, n, h, i, j, 0.85, 1.4), cyp = rnd(i + 201, j) < 0.14;
    // 不擋林口的平原與河：正前與右側谷地清到俯角 14° 以下（樹梢只留在畫面底緣），左側維持 7.4°
    if (a > -4 && b > -60 && h + 18.5 * tr.s > eyeY - (b > -15 ? 0.25 : 0.13) * Math.hypot(a, b) - 1.5) continue;
    (cyp ? lists.wc : lists.wb).push(tr);
  }
  // 東段：朝主殿越走越稀，谷底與岩棚零星綠意
  for (let is = 430, i = 0; is < 1630; is += 21, i++) for (let id = -450, j = 0; id < 460; id += 21, j++) {
    const s = is + (rnd(i + 300, j) - 0.5) * 18, d = id + (rnd(j + 400, i) - 0.5) * 18, u = s - G.L, [x, n] = fromG(s, d);
    if (u > -70 && u < 100 && Math.abs(d) < 335) continue;
    if (Math.abs(d - pathD(s)) < 6.5 || (s > 1250 && d > 158 && d < 306 && u < -15) || (u > -305 && u < -30 && Math.abs(d) < 104)) continue;
    const rq = RIVER.query(x, n, 130);
    if (rq && rq.d < RIVER.at(rq, 3) + 96) continue; // 水線之外才長樹
    const h = height(x, n), wall = d < -250; // 北岸壁面的緩階上容許疏落小樹
    if (slopeAt(x, n, h) > (wall ? 1.3 : 0.7) || rnd(i + 500, j + 3) > 0.6 - 0.38 * ss((s - 500) / 900)) continue;
    const cyp = rnd(i + 601, j) < 0.45, k = wall ? 0.75 : 1;
    (cyp ? lists.ec : lists.eb).push(mk(x, n, h, i + 900, j, (cyp ? 0.7 : 0.45) * k, (cyp ? 1.25 : 0.85) * k));
  }
  // 遠景：全層山林，4×4 分區以便視錐剔除
  for (let ix = -R, i = 0; ix < R; ix += 46, i++) for (let iy = -R, j = 0; iy < R; iy += 46, j++) {
    const x = ix + (rnd(i + 700, j) - 0.5) * 40, n = iy + (rnd(j + 800, i) - 0.5) * 40;
    if (Math.hypot(x, n) > R - 30) continue;
    const [a, b] = toW(x, n), [s, d] = toG(x, n);
    if ((a > -262 && a < 342 && b > -232 && b < 202) || (s > 424 && s < 1636 && d > -456 && d < 466)) continue;
    const rq = RIVER.query(x, n, 140);
    if (rq && rq.d < RIVER.at(rq, 3) + 68) continue;
    if (EXT.noTree && EXT.noTree(x, n)) continue;
    const h = height(x, n);
    if (slopeAt(x, n, h) > 0.75) continue;
    const dry = ss((s + 200) / 900) * (1 - ss((Math.abs(d) - 900) / 300));
    const dens = h > 600 ? 0.12 : h > 70 ? 0.55 * (1 - 0.55 * dry) : fbm(x / 260, n / 260) > 0.6 ? 0.45 : 0.07;
    if (rnd(i + 900, j + 17) > dens) continue;
    const key = Math.min(3, Math.floor((x + R) / (R / 2))) * 4 + Math.min(3, Math.floor((n + R) / (R / 2)));
    if (!far.has(key)) far.set(key, []);
    far.get(key).push(mk(x, n, h, i + 1500, j, 1.0, 1.9));
  }
  if (lists.wb.length) out.push(instanced(geos.broad, mat, lists.wb, true));
  if (lists.wc.length) out.push(instanced(geos.cypress, mat, lists.wc, true));
  if (lists.eb.length) out.push(instanced(geos.broad, mat, lists.eb, true));
  if (lists.ec.length) out.push(instanced(geos.cypress, mat, lists.ec, true));
  let farCount = 0;
  for (const l of far.values()) { out.push(instanced(geos.far, mat, l, false)); farCount += l.length; }
  // 林口框景：左右各一株手擺的高樹，枝葉只壓畫面上角
  const parts = [], eye = (az, D, el) => { const r = (az * Math.PI) / 180, [x, n] = fromW(D * Math.cos(r), D * Math.sin(r)); return new THREE.Vector3(x, eyeY + D * Math.tan((el * Math.PI) / 180), -n); };
  const limb = (p0, p1, r0, r1) => {
    const dir = new THREE.Vector3().subVectors(p1, p0), len = dir.length(), g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, true).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate(p0.x, p0.y, p0.z);
    return colored(g, BARK);
  };
  const frame = (baseAz, baseD, blobs) => {
    const [bx, bn] = fromW(baseD * Math.cos((baseAz * Math.PI) / 180), baseD * Math.sin((baseAz * Math.PI) / 180));
    const base = new THREE.Vector3(bx, height(bx, bn) - 0.8, -bn), cs = blobs.map((b) => eye(b[0], b[2], b[1]));
    const fork = cs.reduce((acc2, c) => acc2.add(c), new THREE.Vector3()).multiplyScalar(1 / cs.length).lerp(base, 0.45);
    parts.push(limb(base, fork, 0.75, 0.45));
    blobs.forEach((b, k) => {
      parts.push(limb(fork, cs[k], 0.4, 0.14));
      parts.push(colored(new THREE.IcosahedronGeometry(b[3], 1).scale(1, 0.74, 1).translate(cs[k].x, cs[k].y, cs[k].z), [GREEN_A, GREEN_B, GREEN_C][k % 3]));
    });
  };
  frame(-56, 11, [[-50, 34, 12, 4.2], [-42, 37, 11.5, 3.2], [-60, 30, 12, 4.6], [-48, 46, 13, 4.8], [-70, 40, 12, 5]]);
  // 右樹的樹幹移到畫面外（方位 54°），只留枝葉壓右上角，不再有一根直幹擋住河灣
  frame(54, 12, [[50, 34, 12, 4.0], [42, 40, 12, 3.0], [60, 30, 12, 4.6], [47, 47, 13, 4.6], [68, 40, 12, 5]]);
  const GREENS = [GREEN_A, GREEN_B, GREEN_C];
  const blob = (x, y, n, r, k, sy, det) => parts.push(colored(new THREE.IcosahedronGeometry(r, det).scale(1, sy, 1).translate(x, y, -n), GREENS[((k % 3) + 3) % 3]));
  const WP = WPATH.pts, WL = lefts(WP);
  // 石門林下隧道：林徑前 100 m 上方連續樹冠（底緣高出路面約 6 m），兩側高幹支撐；過彎後逐漸疏開透光
  for (let i = 0; i < 10; i++) for (let f = 0; f < 2; f++) {
    const st = i * 2 + f;
    if (ENTRY20 && st % 4) continue; // 短入口：前 16 點約 1 m 一點（原本約 10 m），隧道樹冠抽稀，免得同一處疊二十排
    const x = lerp(WP[i][0], WP[i + 1][0], f / 2), n = lerp(WP[i][1], WP[i + 1][1], f / 2), y = lerp(WP[i][2], WP[i + 1][2], f / 2);
    const thin = ss((i - 6) / 4), offs = i < 4 ? [-11, -5.5, 0, 5.5, 11] : [-5.5, 0, 5.5];
    offs.forEach((off, j) => {
      if (rnd(st + 3, j + 40) < 0.55 * thin) return;
      const o = off + (rnd(st, j + 20) - 0.5) * 2, cx = x + WL[i][0] * o, cn = n + WL[i][1] * o;
      const cy = y + 9.3 + 1.6 * rnd(st + 9, j + 30) + Math.abs(off) * 0.12;
      blob(cx, cy, cn, 5.4 + 1.2 * rnd(st + 5, j + 60), st + j, 0.62, 1);
      if (Math.abs(off) === 5.5 && st % 3 === 0) parts.push(limb(new THREE.Vector3(cx, height(cx, cn) - 0.6, -cn), new THREE.Vector3(cx, cy, -cn), 0.5, 0.28));
    });
  }
  // 路旁低灌叢（全程）與林口前最後一道垂葉簾：穿過及肩的枝葉後視野才打開
  for (let i = 1; i < 20; i++) for (const sd of [-1, 1]) {
    const o = sd * (3.1 + 0.8 * rnd(i, sd + 80)), x = WP[i][0] + WL[i][0] * o, n = WP[i][1] + WL[i][1] * o, r = 0.7 + 0.45 * rnd(i, sd + 83);
    if (rnd(i, sd + 86) < 0.75) blob(x, height(x, n) + r * 0.35, n, r, i + sd, 0.8, 0);
    if (i >= 15) { const lr = 1.5 + 0.6 * rnd(i, sd + 89); blob(x, WP[i][2] + 2.1 + lr * 0.7 + 0.5 * rnd(i, sd + 92), n, lr, i + sd + 1, 0.7, 1); } // 葉底高出路面 2.1–2.6 m
  }
  // 林口腳邊：平台前緣外的矮灌叢與草叢。右前（河谷方向）壓在平台高度以下，左側較高
  const tuft = new THREE.ConeGeometry(0.22, 1, 4);
  for (let k = 0; k < 24; k++) {
    const az = -78 + k * 5 + (rnd(k, 71) - 0.5) * 4, r = (az * Math.PI) / 180, D = (az > 24 ? 7.2 : 5.9) + 2.6 * rnd(k, 72);
    const [x, n] = fromW(D * Math.cos(r), D * Math.sin(r)), ht = az < -10 ? 0.9 + 0.9 * rnd(k, 73) : 0.45 + 0.4 * rnd(k, 73);
    blob(x, height(x, n) + ht * 0.4, n, ht * 0.85, k, 0.75, 0);
  }
  for (let k = 0; k < 40; k++) {
    const az = -88 + 100 * rnd(k, 75), r = (az * Math.PI) / 180, D = 4.7 + 1.9 * rnd(k, 76), [x, n] = fromW(D * Math.cos(r), D * Math.sin(r)), ht = 0.5 + 0.45 * rnd(k, 77);
    parts.push(colored(tuft.clone().scale(1, ht, 1).translate(x, height(x, n) + ht * 0.45, -n), GREENS[k % 3]));
  }
  const fm = new THREE.Mesh(mergeGeometries(parts), mat);
  fm.castShadow = true; fm.receiveShadow = true; fm.userData.cat = 'tree';
  out.push(fm);
  return { meshes: out, count: lists.wb.length + lists.wc.length + lists.eb.length + lists.ec.length + farCount };
}

// 分段建置，呼叫端在每段之間讓畫面更新載入文字
export const BUILD_STEPS = [
  ['A2 低模地形', (ctx) => ctx.add(...buildTerrain())],
  ['河面與巨橋', (ctx) => ctx.add(buildWater(), buildBridge(ctx.stone), ...buildChains())],
  ['主殿、古道與石門', (ctx) => ctx.add(buildTemple(ctx.stone), buildEastPath(ctx.stone), buildWest(ctx.stone), buildRocks(ctx.stone))],
  ['山林', (ctx) => { const t = buildTrees(); ctx.add(...t.meshes); ctx.stats.trees = t.count; }],
];
export function makeContext(group) {
  return {
    stats: { trees: 0 },
    bounce: BOUNCE,
    stone: withBounce(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 1),
    add: (...ms) => ms.forEach((m) => group.add(m)),
  };
}
export { SPRING_S };
// 延伸頁共用的建置工具（只匯出，不改 M1 行為）
export { Acc, T3, shade, lefts, withBounce, terrainMaterial };
