// AI-assisted（Claude Code）· 第 38 層 M21 觀景石台 A v0.3（floors/floor-038/M21_VISTA_LOOKOUT_03.md，層主 2026-12-23 確認構圖）：世界數學（不依賴 three，Node 可直接載入）。
// 內容：谷底淺潭、左側雙層台地（主體＋前右低岩階）、右側草台（往右漸低）、遠方白色三跨巨拱（四墩、斷裂兩端、少量殘柱）。
// 座標：O＝A 台心朝谷側 5.5 m 的眼位（m2road 里程 148、側向 −23）；D 軸朝谷側（−a.r），K 軸朝畫面右方（a.t）。世界座標 (x, n)＝O＋D·Dv＋K·Kv。
// 只由 m21-world.js 在 road=21 時掛進 EXT.height；尺寸為建模參考，與設計檔不同處寫在 M21_REPORT.md 第七步。
import * as W1 from './m1-world.js';
import * as M11 from './m11-world.js';

const { ss, lerp, clamp, fbm } = W1;
// 網址帶 vista=0 時整段停用（前後對照用：地形、細格片、巨拱、樹群都不建）
const QSV = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search) : null;
export const ON = !(QSV && QSV.get('vista') === '0');
export const VISTA = { at: 148, o: -17.5, eyeOut: -5.5 }; // A 台心（里程、側向）與主視角眼位（再往谷側 5.5 m）
const S0 = M11.at(VISTA.at);
export const O = M11.off(S0, VISTA.o + VISTA.eyeOut);
export const Dv = [-S0.r[0], -S0.r[1]], Kv = [S0.t[0], S0.t[1]];
export const loc = (x, n) => { const dx = x - O[0], dn = n - O[1]; return [dx * Dv[0] + dn * Dv[1], dx * Kv[0] + dn * Kv[1]]; };
export const xn = (d, k) => [O[0] + Dv[0] * d + Kv[0] * k, O[1] + Dv[1] * d + Kv[1] * k];

// ---- 谷底淺潭：橫寬約 48 m、前後約 30 m（岸線，外圍淺岸再漸回原地表）；水面 +10.5 m，潭心水深約 1.6 m
export const POND = { d: 185, k: 0, hd: 17, hk: 27, y: 10.5, depth: 1.6 };
const pondR = (d, k, x, n) => Math.hypot((k - POND.k) / POND.hk, (d - POND.d) / POND.hd) + 0.1 * (fbm(x / 16 + 3, n / 16 - 5) - 0.5) + 0.05 * (fbm(x / 5, n / 5) - 0.5);
// 岸邊零星岩塊（世界端決定，外觀與碰撞共用）：[x, n, 半徑, 高出地面]
export const POND_ROCKS = [[0.3, 0.93, 1.8, 1.2], [0.95, 0.9, 1.2, 0.8], [1.4, 0.97, 2.4, 1.6], [2.6, 0.88, 1.0, 0.6], [3.4, 0.95, 1.6, 1.1], [4.3, 0.9, 1.3, 0.7], [5.4, 0.96, 2.0, 1.4], [5.75, 0.83, 0.9, 0.5]].map(([a, r, rad, h]) => { const p = xn(POND.d + Math.sin(a) * POND.hd * r, POND.k + Math.cos(a) * POND.hk * r); return { x: p[0], n: p[1], r: rad, h }; });

// ---- 台地：圓角矩形岸線（D／K 局部座標的距離場，單位公尺）＋不規則化＋分層岩階與崖腳堆積
// H：抬升；bands：[岩壁落到幾成高, 岩階寬 m]，寬度沿崖線起伏（有些段落岩階消失，不成整圈垂直岩牆）；talus：崖腳堆積坡長；taper：沿 K 漸低
export const MESAS = [
  { id: 'left', d: 283, k: -125, hd: 27, hk: 52, rc: 16, H: 56, bands: [[0.64, 5], [0.34, 4]], talus: 30, seed: 1 },
  { id: 'shelf', d: 252, k: -78, hd: 17, hk: 30, rc: 10, H: 27, bands: [[0.55, 3]], talus: 22, seed: 2 }, // 左台前右的較低岩階，與主體共用坡腳
  { id: 'right', d: 352, k: 162, hd: 40, hk: 78, rc: 22, H: 34, bands: [[0.58, 4]], talus: 24, seed: 3, taper: [0.15, 0.62] }, // 往右（+K）漸低到約四成
];
// 自側後方上台的緩坡（背對主視角）：[台頂端 D, K] → [坡腳 D, K]，半寬 w。左台是貼著背面崖腳、沿 K 下降的斜坡道（從 A 看被台身擋住，離 e2 路心 ≥ 30 m）
export const RAMPS = [
  { of: 'left', a: [303, -160], b: [333, -62], w: 4.5 },
  { of: 'right', a: [374, 234], b: [402, 330], w: 7 },
];
function sdRect(d, k, M) { // 圓角矩形的有號距離（外為正）
  const qx = Math.abs(d - M.d) - (M.hd - M.rc), qy = Math.abs(k - M.k) - (M.hk - M.rc);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - M.rc;
}
function mesaH(M, k, x, n) { // 台頂高（相對原地表）：大尺度起伏＋沿 K 漸低，避免等高平頂
  const t = M.taper ? 1 - (1 - M.taper[1]) * ss((k - M.k + M.hk * (1 - 2 * M.taper[0])) / (M.hk * 1.6)) : 1;
  return M.H * t + 4.5 * (fbm(x / 47 + M.seed * 7, n / 47 - M.seed * 3) - 0.5) + 1.6 * (fbm(x / 13, n / 13) - 0.5);
}
function prof(sd, H, M, x, n) { // 崖線外移 sd 公尺處的抬升
  if (sd < 0) return H - 2.2 * ss((sd + 7) / 7); // 崖肩微圓
  let top = H - 2.2, s = 0;
  const vary = (j) => clamp(0.15 + 1.5 * fbm(x / 31 + j * 11 + M.seed, n / 31 - j * 5), 0, 1.6);
  for (let j = 0; j < M.bands.length; j++) {
    const f = (M.bands[j][0] + 0.06 * (fbm(x / 57 + j, n / 57 - M.seed) - 0.5)) * H, run = Math.max(0.5, (top - f) / 5.5);
    if (sd < s + run) return lerp(top, f, (sd - s) / run);
    s += run; top = f;
    const w = M.bands[j][1] * vary(j);
    if (sd < s + w) return top - 0.9 * ((sd - s) / Math.max(w, 0.01)) - 0.4 * (fbm(x / 4, n / 4) - 0.5);
    s += w; top -= 0.9;
  }
  const fT = 0.2 * H, run = Math.max(0.5, (top - fT) / 5.5);
  if (sd < s + run) return lerp(top, fT, (sd - s) / run);
  const t = (sd - s - run) / M.talus;
  return t < 1 ? fT * (1 - t) * (1 - t) * (1 + 0.25 * (fbm(x / 9 + 4, n / 9) - 0.5)) : 0;
}
const BYID = Object.fromEntries(MESAS.map((M) => [M.id, M]));
function rampAt(R, d, k, lift) { // 坡道帶內（|側距| < w）的抬升直接取坡道縱斷面（切進崖面成一條斜坡道），帶外 7 m 漸回原塑形
  const ax = R.b[0] - R.a[0], ak = R.b[1] - R.a[1], L2 = ax * ax + ak * ak, t = ((d - R.a[0]) * ax + (k - R.a[1]) * ak) / L2;
  if (t < -0.12 || t > 1.12) return lift;
  const lat = Math.abs((d - R.a[0]) * ak - (k - R.a[1]) * ax) / Math.sqrt(L2); if (lat > R.w + 7) return lift;
  const M = BYID[R.of], h0 = R.h0 ?? (R.h0 = mesaH(M, R.a[1], ...xn(R.a[0], R.a[1])) - 1.5), tc = clamp(t, 0, 1);
  const y = Math.max(0, h0 * (1 - 0.15 * ss(tc) - 0.85 * tc));
  const w = (1 - ss((lat - R.w) / 7)) * (1 - ss((t - 1) / 0.12)) * (1 - ss((-t) / 0.12));
  return lerp(lift, y, w);
}
// 道路保護：e2（西南岔口—北岸岔口）路心 12 m 內不抬，26 m 起才全抬（路基、路肩與邊坡交給 M8）
let E2 = null;
export function setRoads(e2poly) { E2 = e2poly; }
const BB = (() => { const c = [[140, -290], [140, 390], [480, -290], [480, 390]].map(([d, k]) => xn(d, k)); return [Math.min(...c.map((p) => p[0])), Math.max(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[1]))]; })();
export function vistaY(x, n, m) {
  if (!ON) return m;
  if (x < BB[0] || x > BB[1] || n < BB[2] || n > BB[3]) return m;
  const [d, k] = loc(x, n);
  if (d < 140 || d > 480 || k < -290 || k > 390) return m;
  let lift = 0;
  for (const M of MESAS) {
    const sd0 = sdRect(d, k, M); if (sd0 > 95) continue;
    const sd = sd0 + 8 * (fbm(x / 52 + M.seed, n / 52 - M.seed) - 0.5) + 3 * (fbm(x / 12 - M.seed, n / 12) - 0.5);
    lift = Math.max(lift, prof(sd, mesaH(M, k, x, n), M, x, n));
  }
  for (const R of RAMPS) lift = rampAt(R, d, k, lift);
  if (lift > 0 && E2) { const q = E2.query(x, n, 28); if (q) lift *= ss((q.d - 12) / 14); }
  m += lift;
  const pr = pondR(d, k, x, n);
  if (pr < 1.45) m = Math.min(m, lerp(POND.y - POND.depth, POND.y + 0.65, ss((pr - 0.42) / 0.68)) + 0.15 * (fbm(x / 6, n / 6) - 0.5) * ss((pr - 0.5) / 0.3));
  return m;
}
// 細格地表片的範圍（D／K 局部矩形，m21-build 以 2.5 m 格重建、m3 遠近地表在框內挖空）：掃出所有被塑形的點（以平原 +11 m 代入），
// 依潭／左台／右台分組取外框再外擴 12 m，框邊恆落在未塑形的原地表上；重疊的框合併（避免兩張細格疊在一起閃面）
export const PATCHES = !ON ? [] : (() => {
  const box = { pond: [1e9, -1e9, 1e9, -1e9], left: [1e9, -1e9, 1e9, -1e9], right: [1e9, -1e9, 1e9, -1e9] }, saved = E2;
  E2 = null; // 道路保護只會讓抬升變少，掃描時不套（外框只會更大）
  for (let d = 140; d <= 480; d += 3) for (let k = -290; k <= 390; k += 3) {
    const p = xn(d, k); if (Math.abs(vistaY(p[0], p[1], 11) - 11) < 0.02) continue;
    const b = d < 228 && Math.abs(k) < 60 ? box.pond : k < 20 ? box.left : box.right;
    b[0] = Math.min(b[0], d); b[1] = Math.max(b[1], d); b[2] = Math.min(b[2], k); b[3] = Math.max(b[3], k);
  }
  E2 = saved;
  let out = Object.entries(box).filter(([, b]) => b[0] < 1e9).map(([id, b]) => ({ id, d0: b[0] - 12, d1: b[1] + 12, k0: b[2] - 12, k1: b[3] + 12 }));
  for (let merged = true; merged;) { merged = false;
    for (let i = 0; i < out.length && !merged; i++) for (let j = i + 1; j < out.length && !merged; j++) { const a = out[i], c = out[j];
      if (a.d0 < c.d1 && c.d0 < a.d1 && a.k0 < c.k1 && c.k0 < a.k1) { out[i] = { id: `${a.id}+${c.id}`, d0: Math.min(a.d0, c.d0), d1: Math.max(a.d1, c.d1), k0: Math.min(a.k0, c.k0), k1: Math.max(a.k1, c.k1) }; out.splice(j, 1); merged = true; } } }
  return out;
})();

// ---- 白色三跨巨拱（遠方高原）：四墩中心 D 2100，K 850／1024／1198／1372；柱心距 174 m、墩左右 38 m × 前後 44 m；主檐頂 +398 m
// 拱：淨跨 136 m（半圓、半徑 68 m）、拱腳 +282、拱頂內弧 +350、拱券厚 18 m、檐部 +368–398（含挑出 3 m 的頂檐）。e9 自中央拱洞穿過（淨寬 136 m）。
export const ARC = { d: 2100, ks: [850, 1024, 1198, 1372], pw: 38, pd: 44, ad: 40, spring: 282, rad: 68, ring: 18, ent0: 368, top: 398, broken: 24 };
// 殘柱（兩端各兩三根，斷在不同高度）：[K, D 偏移, 半寬, 頂高]
export const RELICS = [[796, 14, 6, 228], [768, 42, 5, 196], [1428, -6, 6, 262], [1466, 22, 5, 214], [1497, 4, 4.5, 176]];
export function pierBase(groundY) { // 各墩腳的地面取樣（最低、最高），供分階基座與碰撞
  return ARC.ks.map((k) => { let lo = 1e9, hi = -1e9; for (let dd = -ARC.pd / 2 - 8; dd <= ARC.pd / 2 + 8; dd += 2) for (let kk = -ARC.pw / 2 - 8; kk <= ARC.pw / 2 + 8; kk += 2) { const p = xn(ARC.d + dd, k + kk), g = groundY(p[0], p[1]); lo = Math.min(lo, g); hi = Math.max(hi, g); } return { k, lo, hi }; });
}
const ABB = (() => { const c = [[ARC.d - 80, 700], [ARC.d + 80, 700], [ARC.d - 80, 1540], [ARC.d + 80, 1540]].map(([d, k]) => xn(d, k)); return [Math.min(...c.map((p) => p[0])), Math.max(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[1]))]; })();
const PBB = [Math.min(...POND_ROCKS.map((r) => r.x)) - 3, Math.max(...POND_ROCKS.map((r) => r.x)) + 3, Math.min(...POND_ROCKS.map((r) => r.n)) - 3, Math.max(...POND_ROCKS.map((r) => r.n)) + 3];
export function vistaSolid(x, n) {
  if (!ON) return false;
  if (x > ABB[0] && x < ABB[1] && n > ABB[2] && n < ABB[3]) {
    const [d, k] = loc(x, n), dd = Math.abs(d - ARC.d);
    if (dd < ARC.pd / 2 + 6) for (const kc of ARC.ks) if (Math.abs(k - kc) < ARC.pw / 2 + 6) return true; // 墩身＋基座
    for (const [kc, od, hw] of RELICS) if (Math.abs(k - kc) < hw && Math.abs(d - ARC.d - od) < hw) return true;
    return false;
  }
  if (x < PBB[0] || x > PBB[1] || n < PBB[2] || n > PBB[3]) return false;
  for (const r of POND_ROCKS) if (r.r > 1.1 && Math.hypot(x - r.x, n - r.n) < r.r * 0.8) return true;
  return false;
}

// ---- 樹群：台頂稀疏樹群＋崖腳局部林帶（避開坡道、e2 路幅、淺潭與陡坡）。以 m3 遠景錐樹的格式（中心、半徑 r、高 h）交給 m21-vista-build 追加；
// M20 開啟時會照它換掉 m3 錐樹的方式換成闊葉／針葉樹群。[x, n, y, r, h, dark]
export function vistaTrees(groundY, nearRoute) {
  if (!ON) return [];
  const out = [], S = 13;
  for (const R of PATCHES) for (let d = R.d0 + 6; d < R.d1 - 6; d += S) for (let k = R.k0 + 6; k < R.k1 - 6; k += S) {
    const jd = d + (W1.rnd(Math.round(d), Math.round(k) + 7) - 0.5) * S * 0.9, jk = k + (W1.rnd(Math.round(k), Math.round(d) - 3) - 0.5) * S * 0.9, [x, n] = xn(jd, jk);
    if (pondR(jd, jk, x, n) < 1.5) continue;
    let top = false, foot = false;
    for (const M of MESAS) { const sd = sdRect(jd, jk, M); if (sd < -10) top = true; else if (sd > 4 && sd < 4 + M.talus + 18) foot = true; }
    if (!top && !foot) continue;
    const cl = fbm(x / 58 + 11, n / 58 - 4), want = top ? 0.47 : 0.6;
    if (cl < want) continue;
    if (RAMPS.some((Rp) => { const ax = Rp.b[0] - Rp.a[0], ak = Rp.b[1] - Rp.a[1], L = Math.hypot(ax, ak), t = ((jd - Rp.a[0]) * ax + (jk - Rp.a[1]) * ak) / (L * L); return t > -0.15 && t < 1.15 && Math.abs((jd - Rp.a[0]) * ak - (jk - Rp.a[1]) * ax) / L < Rp.w + 5; })) continue;
    if (nearRoute && nearRoute(x, n, 12)) continue;
    const y = groundY(x, n), sl = Math.max(Math.abs(groundY(x + 4, n) - y), Math.abs(groundY(x, n + 4) - y), Math.abs(groundY(x - 4, n) - y), Math.abs(groundY(x, n - 4) - y)) / 4;
    if (sl > 0.55) continue;
    const r = (top ? 4.5 : 5.5) + 3 * W1.rnd(Math.round(x), Math.round(n)), h = r * (2.1 + 0.8 * W1.rnd(Math.round(n), Math.round(x) + 5));
    out.push([x, n, y, r, h, W1.rnd(Math.round(x) + 3, Math.round(n)) < 0.4]);
  }
  return out;
}
