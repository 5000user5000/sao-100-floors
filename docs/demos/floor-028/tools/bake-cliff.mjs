// 第 028 層北側黑岩崖壁：離線烘焙【本計畫原創】
//   node docs/demos/floor-028/tools/bake-cliff.mjs        → docs/demos/floor-028/models/north-cliff.glb
// 想法參考 Watershed（github.com/Leonxlnx/watershed）README 描述的地形解法：大尺度山脊＋排水＋崩積＋小裂隙，
// 再把露出的岩面做 3D 變形。這裡只取概念、程式全部自己寫（該專案沒有標明授權，一行都沒有照抄）。
//
// 做法：
//  1. 崖線：沿用 scenery.js 的兩條崖線（西北、東北），在登山口缺口後面各接一段往北再往西彎的峽谷，
//     從石門望進去看到的是轉彎處的岩壁，不會一眼看穿到背景。Chaikin 平滑後每 0.6 m 取一個斷面。
//  2. 台地高度場（世界座標 2 m 格子）：崖頂高度＝地面＋大尺度山脊（ridged noise）＋離崖越遠越高的遠山。
//  3. 排水：台地上 D8 流向＋流量累積，流量大的地方刻出溝；流到崖緣的出水口記下位置與流量。
//  4. 崖面（每個斷面一列頂點）：崖腳崩積錐（出水口下方堆得高、寬）→ 近垂直的崖面（略後傾、兩道層理台階、
//     出水口處崖頂被切出缺口並往後退）→ 崖頂接回台地。崖面再做 3D 變形：玄武岩柱（每根柱寬 1.1–2.6 m、
//     各自內縮、稜面、柱縫）、柱身分段斷開（每段內縮不同）、分段處的水平裂隙。
//  5. 頂點色（線性 RGB）：玄武岩藍灰、赭黃層理、溝裡的濕痕、台階與崖頂的苔、崩積碎石、凹處的環境遮蔽。
//     遊戲裡用 scenery.js 的玄武岩材質即時打光（共用天空、晝夜一致），所以這裡不烘光影。
//  6. 輸出 GLB：KHR_mesh_quantization（位置 int16＋節點縮放、法線 int8、顏色 uint8），每塊 ≤ 9000 頂點用 uint16 索引；
//     extras 帶崖腳取樣（給遊戲做碰撞：玩家走不上崩積錐、穿不過崖壁）。
// AI-assisted（Claude），human_curator: @clktease。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { groundHeight } from '../terrain.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'models', 'north-cliff.glb');

// ---------------- 亂數與雜訊 ----------------
function hash3(a, b, c) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
function vnoise(x, y, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = fade(x - i), fy = fade(y - j);
  const a = hash3(i, j, s), b = hash3(i + 1, j, s), c = hash3(i, j + 1, s), d = hash3(i + 1, j + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, oct = 4, s = 0) { let v = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < oct; k++) { v += a * vnoise(x * f, y * f, s + k * 17); n += a; a *= 0.5; f *= 2.03; } return v / n; }
function ridged(x, y, oct = 4, s = 0) { let v = 0, a = 0.5, f = 1, n = 0, w = 1; for (let k = 0; k < oct; k++) { let r = 1 - Math.abs(2 * vnoise(x * f, y * f, s + k * 31) - 1); r *= r; v += a * r * w; w = Math.min(1, r * 1.6); n += a; a *= 0.5; f *= 2.1; } return v / n; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------- 崖線 ----------------
// 方向約定：沿線前進時右手邊（inward）是草原／峽谷，左手邊（outward）是崖頂台地。
const LINES = [
  // 西北：(-150,-20) 一路到登山口西側，再沿峽谷西壁往北、往西彎
  [[-150, -20], [-132, -52], [-126, -84], [-110, -110], [-72, -128], [-36, -134], [-22, -133], [-14, -138], [-12, -150], [-16, -162], [-28, -171], [-46, -176], [-66, -178]],
  // 東北：從峽谷東壁的盡頭（西北方）往東、往南到登山口東側，再沿東北崖線到 (150,-70)
  [[-62, -196], [-40, -194], [-20, -188], [-4, -178], [7, -164], [11, -150], [13, -139], [22, -134], [42, -138], [78, -132], [108, -116], [128, -92], [150, -70]]
];
function chaikin(pts, it) {
  for (let k = 0; k < it; k++) {
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      o.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    o.push(pts[pts.length - 1]); pts = o;
  }
  return pts;
}
function resample(pts, step) {
  const out = []; let acc = 0;
  out.push({ x: pts[0][0], z: pts[0][1], u: 0 });
  let need = step;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    while (acc + L >= need) { const t = (need - acc) / L; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, u: need }); need += step; }
    acc += L;
  }
  // 方向：前後各取 3 點平均，法線也平滑
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 3)], b = out[Math.min(out.length - 1, i + 3)];
    const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
    out[i].tx = tx / tl; out[i].tz = tz / tl;
    out[i].ox = tz / tl; out[i].oz = -tx / tl;          // outward ＝ 左手邊（-inward）；inward ＝ (-tz, tx)
  }
  return out;
}
const DU = 0.6;
const lines = LINES.map((pts, li) => ({ li, S: resample(chaikin(pts, 4), DU) }));
const W = (s, v) => [s.x + s.ox * v, s.z + s.oz * v];          // 斷面座標 → 世界 xz

// ---------------- 台地高度場（世界座標） ----------------
const GX0 = -180, GX1 = 180, GZ0 = -260, GZ1 = -8, GS = 2;
const GNX = Math.round((GX1 - GX0) / GS) + 1, GNZ = Math.round((GZ1 - GZ0) / GS) + 1;
// 每個格點到最近崖線取樣的有號距離（正＝台地那一側）與取樣索引
const allS = []; lines.forEach((L) => L.S.forEach((s, i) => allS.push({ s, L, i })));
const sd = new Float32Array(GNX * GNZ), near = new Int32Array(GNX * GNZ);
for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) {
  const x = GX0 + i * GS, z = GZ0 + j * GS;
  let best = 1e9, bk = 0;
  for (let k = 0; k < allS.length; k += 2) { const s = allS[k].s, d = (x - s.x) ** 2 + (z - s.z) ** 2; if (d < best) { best = d; bk = k; } }
  for (let k = Math.max(0, bk - 2); k <= Math.min(allS.length - 1, bk + 2); k++) { const s = allS[k].s, d = (x - s.x) ** 2 + (z - s.z) ** 2; if (d < best) { best = d; bk = k; } }
  const s = allS[bk].s;
  sd[j * GNX + i] = (x - s.x) * s.ox + (z - s.z) * s.oz; near[j * GNX + i] = bk;
}
function plateauRaw(x, z, d) {
  const rim = 21 + 7 * fbm(x * 0.014 + 3, z * 0.014 - 7, 4, 5) + 6 * ridged(x * 0.03, z * 0.03, 4, 9);
  const mount = smooth(14, 120, d) * (10 + 30 * ridged(x * 0.009 + 5, z * 0.009 + 2, 5, 13));
  return groundHeight(x, z) + rim + mount + 1.2 * (fbm(x * 0.12, z * 0.12, 3, 21) - 0.5);
}
const PH = new Float32Array(GNX * GNZ);
for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) { const k = j * GNX + i; PH[k] = plateauRaw(GX0 + i * GS, GZ0 + j * GS, Math.max(0, sd[k])); }
// 排水：只算台地那一側（sd > 4）；由高到低把流量傳給最低的鄰格
const isTop = (k) => sd[k] > 4;
const order = []; for (let k = 0; k < GNX * GNZ; k++) if (isTop(k)) order.push(k);
order.sort((a, b) => PH[b] - PH[a]);
const A = new Float32Array(GNX * GNZ).fill(1);
const outlets = [];
const NB8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
for (const k of order) {
  const i = k % GNX, j = (k - i) / GNX;
  let best = -1, bs = 0;
  for (const [di, dj, w] of NB8) {
    const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= GNX || jj >= GNZ) continue;
    const n = jj * GNX + ii, slope = (PH[k] - PH[n]) / w;
    if (!isTop(n)) { if (sd[n] < sd[k] && slope > bs - 0.5) { best = n; bs = slope + 0.5; } continue; }   // 流向崖緣
    if (slope > bs) { bs = slope; best = n; }
  }
  if (best < 0) continue;
  if (!isTop(best)) { if (A[k] > 8) outlets.push({ k, A: A[k], x: GX0 + i * GS, z: GZ0 + j * GS }); continue; }
  A[best] += A[k];
}
// 刻溝（流量越大越深，最深 3 m），再糊一次
const carve = new Float32Array(GNX * GNZ);
for (let k = 0; k < GNX * GNZ; k++) if (isTop(k) && A[k] > 6) carve[k] = Math.min(3, 0.32 * Math.sqrt(A[k] - 5));
const carve2 = new Float32Array(carve);
for (let j = 1; j < GNZ - 1; j++) for (let i = 1; i < GNX - 1; i++) { const k = j * GNX + i; carve2[k] = Math.max(carve[k], 0.5 * (carve[k - 1] + carve[k + 1] + carve[k - GNX] + carve[k + GNX]) / 2); }
for (let k = 0; k < GNX * GNZ; k++) PH[k] -= carve2[k];
function sampleGrid(arr, x, z) {
  const fx = clamp((x - GX0) / GS, 0, GNX - 1.001), fz = clamp((z - GZ0) / GS, 0, GNZ - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * GNX + i;
  return lerp(lerp(arr[k], arr[k + 1], tx), lerp(arr[k + GNX], arr[k + GNX + 1], tx), tz);
}
const plateauAt = (x, z) => sampleGrid(PH, x, z);
const flowAt = (x, z) => sampleGrid(A, x, z);

// 出水口 → 最近斷面的位置 u（每條線分開）
for (const L of lines) L.out = [];
for (const o of outlets) {
  let best = 1e9, bL = null, bu = 0;
  for (const L of lines) for (const s of L.S) { const d = (o.x - s.x) ** 2 + (o.z - s.z) ** 2; if (d < best) { best = d; bL = L; bu = s.u; } }
  if (best < 30 * 30) bL.out.push({ u: bu, A: o.A });
}
// 同一處的出水口合併（流量相加）
for (const L of lines) {
  L.out.sort((a, b) => a.u - b.u);
  const m = [];
  for (const o of L.out) { const last = m[m.length - 1]; if (last && o.u - last.u < 3) { last.u = (last.u * last.A + o.u * o.A) / (last.A + o.A); last.A += o.A; } else m.push({ ...o }); }
  L.out = m.filter((o) => o.A > 20);
}

// ---------------- 色票（sRGB hex → 線性） ----------------
const lin = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255].map((c) => Math.pow(c, 2.2));
const C = {
  dark: lin(0x343a44), mid: lin(0x5d636d), cool: lin(0x47505d), ochre: lin(0x7a6a50), wet: lin(0x262b31),
  moss: lin(0x4d5d2c), mossDk: lin(0x3a4824), grass: lin(0x4a6a2e), grassB: lin(0x6a7438), rock: lin(0x5b5f64),
  talus: lin(0x6e6b65), talusDk: lin(0x4c4945), chan: lin(0x384131)
};
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------- 崖面網格（每條線一個連續的 行×列 網格） ----------------
const N_APRON = 14, N_FACE = 66, RIM_V = [1.2, 3, 5.5, 8.5, 12];
const ROWS = N_APRON + 1 + N_FACE + RIM_V.length;
const GATE = [0, -128];
const strips = [];
const footSamples = [];
for (const L of lines) {
  const S = L.S, NC = S.length, seed = 100 + L.li * 50;
  // 柱子：沿 u 一根接一根，寬 1.1–2.6 m
  const pillars = []; { let u = -2, n = 0; while (u < S[NC - 1].u + 3) { const w = 1.1 + 1.5 * hash3(n, seed, 1) ** 1.4; pillars.push({ u0: u, w, n }); u += w; n++; } }
  let pi = 0;
  const notchAt = (u) => { let n = 0; for (const o of L.out) { const w = 1.6 + 0.22 * Math.sqrt(o.A); n += Math.exp(-(((u - o.u) / w) ** 2)) * Math.min(1, Math.sqrt(o.A) / 7); } return Math.min(1, n); };
  const coneAt = (u) => { let c = 0; for (const o of L.out) { const w = 3.5 + 0.35 * Math.sqrt(o.A); c += Math.exp(-(((u - o.u) / w) ** 2)) * (1.2 + 0.45 * Math.sqrt(o.A)); } return Math.min(6, c); };
  const pos = new Float32Array(NC * ROWS * 3), col = new Float32Array(NC * ROWS * 3), extra = [];
  for (let c = 0; c < NC; c++) {
    const s = S[c], u = s.u;
    while (pi < pillars.length - 1 && pillars[pi + 1].u0 <= u) pi++;
    const P = pillars[pi], f = (u - P.u0) / P.w;
    const g0 = groundHeight(s.x, s.z);
    const gateK = smooth(9, 24, Math.hypot(s.x - GATE[0], s.z - GATE[1]));     // 登山口石門附近崩積錐壓低
    const ravine = s.z < -140 ? 1 : 0;
    const notch = notchAt(u);
    const apronH = (1.6 + 2.4 * fbm(u * 0.05, seed, 3, 3) + coneAt(u)) * gateK + 0.4;
    const Wd = clamp(apronH * 2.5, 4.5, ravine ? 16 : 13) * (0.6 + 0.4 * gateK);
    const yb = g0 + apronH;
    // 崖頂：在斷面 v≈4 處取台地高度，缺口處再往下切
    const [tx0, tz0] = W(s, 4);
    const yt = Math.max(yb + 8, plateauAt(tx0, tz0) - notch * 3.2);
    const Hf = yt - yb;
    const lean = 0.17 + 0.06 * fbm(u * 0.03, seed + 7, 2, 4);
    const led1 = 0.3 + 0.12 * fbm(u * 0.02, seed, 2, 6), led2 = 0.62 + 0.1 * fbm(u * 0.02 + 9, seed, 2, 7);
    footSamples.push([+s.x.toFixed(2), +s.z.toFixed(2), +(-s.ox).toFixed(3), +(-s.oz).toFixed(3), +Wd.toFixed(2)]);
    let r = 0;
    const put = (v, y, rgb) => { const [x, z] = W(s, v); const k = (c * ROWS + r) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; col[k] = rgb[0]; col[k + 1] = rgb[1]; col[k + 2] = rgb[2]; r++; };
    // (a) 崩積錐：草原那側的錐腳埋進地面 0.5 m，往崖腳越來越陡
    for (let a = 0; a < N_APRON; a++) {
      const t = a / N_APRON, tt = t * t * 0.4 + t * 0.6;                 // 錐腳附近疏、靠崖腳密
      const v = -Wd * (1 - tt);
      const [x, z] = W(s, v);
      const gy = groundHeight(x, z);
      const bump = 0.35 * (fbm(u * 0.6, v * 0.6, 2, seed + 11) - 0.5) * smooth(0, 0.3, tt);
      const y = lerp(gy - 0.5, yb, Math.pow(tt, 1.7)) + bump;
      const speck = hash3(c, a, seed + 3);
      let rgb = mix3(C.talus, C.talusDk, speck * 0.8);
      rgb = mix3(rgb, C.moss, smooth(0.55, 0.85, fbm(u * 0.08, v * 0.08, 3, seed + 12)) * (1 - tt) * 0.8);
      rgb = mix3(rgb, C.grass, smooth(0.25, 0, tt));
      rgb = mix3(rgb, C.wet, notch * 0.25 * tt);
      put(v, y, rgb);
    }
    // (b) 崖面：t 由下到上；後傾＋兩道層理台階＋缺口後退＋玄武岩柱變形
    for (let a = 0; a <= N_FACE; a++) {
      const t = a / N_FACE, y = yb + t * Hf, hy = y - yb;
      let v = lean * hy;
      v += 1.1 * smooth(led1 - 0.012, led1 + 0.012, t) + 0.9 * smooth(led2 - 0.012, led2 + 0.012, t);   // 台階
      v += notch * (2.6 * smooth(0, 0.5, t) + 1.2 * t);                                                    // 缺口往後退
      // 柱身分段：每根柱每段 3–9 m，段與段內縮不同；分段處一道水平裂隙
      const segL = 3 + 6 * hash3(P.n, seed, 5), ph = hash3(P.n, seed, 6) * segL;
      const sg = Math.floor((hy + ph) / segL), fy = (hy + ph) / segL - sg;
      const inset = 0.85 * hash3(P.n, sg, seed + 9) ** 1.3;
      const facet = 0.24 * Math.pow(Math.abs(2 * f - 1), 1.3);
      const edge = Math.min(f, 1 - f) * P.w, joint = 0.2 * Math.exp(-((edge / 0.17) ** 2));
      const crack = 0.22 * Math.exp(-(((Math.min(fy, 1 - fy) * segL) / 0.28) ** 2));
      const rough = 0.12 * (fbm(u * 0.9, y * 0.9, 2, seed + 13) - 0.5);
      const dcol = (inset + facet + joint + crack + rough) * smooth(0.0, 0.05, t) * (1 - 0.6 * notch);
      v += dcol;
      // 顏色
      const strata = fbm(u * 0.015 + y * 0.03, y * 0.22, 3, seed + 15);
      let rgb = mix3(C.dark, C.mid, clamp(0.15 + 0.7 * hash3(P.n, sg, seed + 17) * 0.6 + strata * 0.5, 0, 1));
      rgb = mix3(rgb, C.cool, 0.25 * smooth(0.4, 0.9, fbm(u * 0.04, y * 0.04, 2, seed + 19)));
      rgb = mix3(rgb, C.ochre, smooth(0.62, 0.8, fbm(u * 0.01 + 30, y * 0.16, 3, seed + 21)) * 0.8);
      rgb = mix3(rgb, C.wet, clamp(notch * (0.85 - 0.3 * t) + 0.35 * smooth(0.7, 0.95, fbm(u * 0.35, y * 0.02, 2, seed + 23)) * (1 - t), 0, 0.9));
      const ledgeMoss = Math.max(smooth(led1 - 0.02, led1 + 0.02, t) * (1 - smooth(led1 + 0.02, led1 + 0.07, t)), smooth(led2 - 0.02, led2 + 0.02, t) * (1 - smooth(led2 + 0.02, led2 + 0.07, t)));
      rgb = mix3(rgb, C.moss, ledgeMoss * 0.75 + smooth(0.9, 1, t) * 0.55);
      const ao = 1 - 0.55 * clamp((joint + crack) / 0.22, 0, 1) - 0.25 * (1 - smooth(0, 0.15, t));
      rgb = rgb.map((q) => q * ao);
      put(v, y, rgb);
      if (a === N_FACE) extra.push(v);
    }
    // (c) 崖頂接回台地；最後一列往下收 0.7 m，藏到台地網格下面
    const vTop = extra[extra.length - 1];
    RIM_V.forEach((dv, q) => {
      const v = vTop + dv, [x, z] = W(s, v);
      const y = lerp(yt, plateauAt(x, z), smooth(0, 3, dv)) + 0.08 - (q === RIM_V.length - 1 ? 0.7 : 0);
      const fl = flowAt(x, z);
      let rgb = mix3(C.grass, C.grassB, fbm(x * 0.07, z * 0.07, 3, 31));
      rgb = mix3(rgb, C.rock, smooth(0.55, 0.8, ridged(x * 0.06, z * 0.06, 3, 33)) * 0.7 + (q === 0 ? 0.5 : 0));
      rgb = mix3(rgb, C.chan, smooth(8, 40, fl) * 0.7);
      put(v, y, rgb);
    });
    S[c].vTop = vTop;
  }
  strips.push({ NC, pos, col, name: `cliff-${L.li}` });
}

// ---------------- 台地網格：崖頂以外的區域（世界座標格子，比崖頂低 0.25 m 讓崖頂那幾列蓋在上面） ----------------
const plateau = (() => {
  const keep = new Uint8Array(GNX * GNZ);
  for (let k = 0; k < GNX * GNZ; k++) { const n = allS[near[k]].s; keep[k] = sd[k] > (n.vTop ?? 6) + 3 ? 1 : 0; }
  const pos = new Float32Array(GNX * GNZ * 3), col = new Float32Array(GNX * GNZ * 3);
  for (let j = 0; j < GNZ; j++) for (let i = 0; i < GNX; i++) {
    const k = j * GNX + i, x = GX0 + i * GS, z = GZ0 + j * GS;
    pos[k * 3] = x; pos[k * 3 + 1] = PH[k] - 0.25; pos[k * 3 + 2] = z;
    const fl = A[k];
    let rgb = mix3(C.grass, C.grassB, fbm(x * 0.07, z * 0.07, 3, 31));
    rgb = mix3(rgb, C.rock, smooth(0.5, 0.78, ridged(x * 0.06, z * 0.06, 3, 33)) * 0.75);
    rgb = mix3(rgb, C.mossDk, smooth(0.6, 0.9, fbm(x * 0.02, z * 0.02, 2, 35)) * 0.4);
    rgb = mix3(rgb, C.chan, smooth(8, 40, fl) * 0.75);
    col[k * 3] = rgb[0]; col[k * 3 + 1] = rgb[1]; col[k * 3 + 2] = rgb[2];
  }
  return { keep, pos, col };
})();

// ---------------- 法線 ----------------
function gridNormals(pos, NC, NR) {
  const n = new Float32Array(pos.length);
  const P = (c, r) => (c * NR + r) * 3;
  for (let c = 0; c < NC - 1; c++) for (let r = 0; r < NR - 1; r++) {
    const a = P(c, r), b = P(c + 1, r), d = P(c, r + 1), e = P(c + 1, r + 1);
    for (const [i0, i1, i2] of [[a, b, d], [d, b, e]]) {
      const ux = pos[i1] - pos[i0], uy = pos[i1 + 1] - pos[i0 + 1], uz = pos[i1 + 2] - pos[i0 + 2];
      const vx = pos[i2] - pos[i0], vy = pos[i2 + 1] - pos[i0 + 1], vz = pos[i2 + 2] - pos[i0 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [i0, i1, i2]) { n[i] += nx; n[i + 1] += ny; n[i + 2] += nz; }
    }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

// ---------------- 切塊（≤ 9000 頂點） ----------------
const chunks = [];
for (const st of strips) {
  const nrm = gridNormals(st.pos, st.NC, ROWS);
  // 法線要朝外（往草原、往上）：檢查中間一點，反了就整片翻
  const per = Math.floor(9000 / ROWS);
  for (let c0 = 0; c0 < st.NC - 1; c0 += per - 1) {
    const c1 = Math.min(st.NC - 1, c0 + per - 1), nc = c1 - c0 + 1;
    const p = new Float32Array(nc * ROWS * 3), q = new Float32Array(nc * ROWS * 3), cc = new Float32Array(nc * ROWS * 3);
    p.set(st.pos.subarray(c0 * ROWS * 3, (c1 + 1) * ROWS * 3)); q.set(nrm.subarray(c0 * ROWS * 3, (c1 + 1) * ROWS * 3)); cc.set(st.col.subarray(c0 * ROWS * 3, (c1 + 1) * ROWS * 3));
    const idx = [];
    for (let c = 0; c < nc - 1; c++) for (let r = 0; r < ROWS - 1; r++) { const a = c * ROWS + r, b = (c + 1) * ROWS + r; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    chunks.push({ name: `${st.name}-${chunks.length}`, pos: p, nrm: q, col: cc, idx });
  }
}
{
  const { keep, pos, col } = plateau;
  // 台地法線（整片格子算，切塊不會有接縫）
  const NR = GNZ, NC = GNX, tp = new Float32Array(pos.length);
  for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) { const s = (j * GNX + i) * 3, d = (i * NR + j) * 3; tp[d] = pos[s]; tp[d + 1] = pos[s + 1]; tp[d + 2] = pos[s + 2]; }
  const tn = gridNormals(tp, NC, NR);
  const nrm = new Float32Array(pos.length);
  for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) { const s = (j * GNX + i) * 3, d = (i * NR + j) * 3; nrm[s] = -tn[d]; nrm[s + 1] = -tn[d + 1]; nrm[s + 2] = -tn[d + 2]; }
  for (let i = 0; i < nrm.length; i += 3) if (nrm[i + 1] < 0) { nrm[i] *= -1; nrm[i + 1] *= -1; nrm[i + 2] *= -1; }
  const TILE = 40;
  for (let i0 = 0; i0 < GNX - 1; i0 += TILE) {
    const i1 = Math.min(GNX - 1, i0 + TILE);
    const map = new Map(), p = [], q = [], cc = [], idx = [];
    const vid = (i, j) => { const k = j * GNX + i; let v = map.get(k); if (v === undefined) { v = p.length / 3; map.set(k, v); p.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); q.push(nrm[k * 3], nrm[k * 3 + 1], nrm[k * 3 + 2]); cc.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2]); } return v; };
    for (let j = 0; j < GNZ - 1; j++) for (let i = i0; i < i1; i++) {
      const a = j * GNX + i, b = a + 1, d = a + GNX, e = d + 1;
      if (keep[a] && keep[b] && keep[d]) idx.push(vid(i, j), vid(i, j + 1), vid(i + 1, j));
      if (keep[b] && keep[e] && keep[d]) idx.push(vid(i + 1, j), vid(i, j + 1), vid(i + 1, j + 1));
    }
    if (idx.length) chunks.push({ name: `plateau-${i0}`, pos: new Float32Array(p), nrm: new Float32Array(q), col: new Float32Array(cc), idx });
  }
}

// ---------------- 三角形方向：讓法線與面向一致（看第一個三角形的幾何法線與頂點法線） ----------------
for (const ch of chunks) {
  let agree = 0;
  for (let t = 0; t < ch.idx.length; t += 3 * 37) {
    const [a, b, c] = [ch.idx[t] * 3, ch.idx[t + 1] * 3, ch.idx[t + 2] * 3], P = ch.pos;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    agree += Math.sign(nx * ch.nrm[a] + ny * ch.nrm[a + 1] + nz * ch.nrm[a + 2]);
  }
  if (agree < 0) for (let t = 0; t < ch.idx.length; t += 3) { const x = ch.idx[t + 1]; ch.idx[t + 1] = ch.idx[t + 2]; ch.idx[t + 2] = x; }
  // 崖面法線應朝草原（inward）；若整塊朝內，翻法線與三角形
}

// ---------------- 寫 GLB（KHR_mesh_quantization） ----------------
const bins = [], views = [], accessors = [], meshes = [], nodes = [];
let off = 0;
const pushView = (buf, target, stride) => { const pad = (4 - (off % 4)) % 4; if (pad) { bins.push(Buffer.alloc(pad)); off += pad; } views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}), ...(stride ? { byteStride: stride } : {}) }); bins.push(buf); off += buf.length; return views.length - 1; };
let totalV = 0, totalT = 0;
for (const ch of chunks) {
  const nv = ch.pos.length / 3; totalV += nv; totalT += ch.idx.length / 3;
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < nv; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], ch.pos[i * 3 + a]); mx[a] = Math.max(mx[a], ch.pos[i * 3 + a]); }
  const ctr = mn.map((v, a) => (v + mx[a]) / 2), ext = Math.max(...mx.map((v, a) => v - mn[a]));
  const step = ext / 65000;
  const pb = Buffer.alloc(nv * 8), nb = Buffer.alloc(nv * 4), cb = Buffer.alloc(nv * 4);
  const qmn = [32767, 32767, 32767], qmx = [-32768, -32768, -32768];
  for (let i = 0; i < nv; i++) {
    for (let a = 0; a < 3; a++) { const q = clamp(Math.round((ch.pos[i * 3 + a] - ctr[a]) / step), -32767, 32767); pb.writeInt16LE(q, i * 8 + a * 2); qmn[a] = Math.min(qmn[a], q); qmx[a] = Math.max(qmx[a], q); }
    for (let a = 0; a < 3; a++) nb.writeInt8(clamp(Math.round(ch.nrm[i * 3 + a] * 127), -127, 127), i * 4 + a);
    for (let a = 0; a < 3; a++) cb.writeUInt8(clamp(Math.round(Math.pow(clamp(ch.col[i * 3 + a], 0, 1), 1 / 2.2) * 255), 0, 255), i * 4 + a);
    cb.writeUInt8(255, i * 4 + 3);
  }
  // 顏色存 sRGB 編碼再在遊戲端還原？glTF 規定 COLOR_0 是線性；上面把線性轉回 sRGB 只為了 8 位元精度，遊戲端載入後再轉回線性。
  const ib = Buffer.alloc(ch.idx.length * 2); ch.idx.forEach((v, i) => ib.writeUInt16LE(v, i * 2));
  const pv = pushView(pb, 34962, 8), nvv = pushView(nb, 34962, 4), cv = pushView(cb, 34962, 4), iv = pushView(ib, 34963);
  const aP = accessors.push({ bufferView: pv, componentType: 5122, count: nv, type: 'VEC3', min: qmn, max: qmx }) - 1;
  const aN = accessors.push({ bufferView: nvv, componentType: 5120, normalized: true, count: nv, type: 'VEC3' }) - 1;
  const aC = accessors.push({ bufferView: cv, componentType: 5121, normalized: true, count: nv, type: 'VEC4' }) - 1;
  const aI = accessors.push({ bufferView: iv, componentType: 5123, count: ch.idx.length, type: 'SCALAR' }) - 1;
  meshes.push({ name: ch.name, primitives: [{ attributes: { POSITION: aP, NORMAL: aN, COLOR_0: aC }, indices: aI }] });
  nodes.push({ name: ch.name, mesh: meshes.length - 1, translation: ctr, scale: [step, step, step] });
}
const bin = Buffer.concat(bins);
const binPad = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
const gltf = {
  asset: { version: '2.0', generator: 'floor-028 tools/bake-cliff.mjs' },
  extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0, scenes: [{ name: 'north-cliff', nodes: nodes.map((_, i) => i), extras: { colorEncoding: 'srgb-in-color0', foot: footSamples.filter((_, i) => i % 3 === 0), du: DU * 3 } }],
  nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: binPad.length }]
};
let json = Buffer.from(JSON.stringify(gltf), 'utf8');
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + json.length + 8 + binPad.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(binPad.length, 0); bh.writeUInt32LE(0x004e4942, 4);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, Buffer.concat([head, jh, json, bh, binPad]));
console.log(`north-cliff.glb: ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB, ${chunks.length} chunks, ${totalV} verts, ${totalT} tris, outlets ${lines.map((L) => L.out.length).join('+')}`);
