// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層平原城區規劃稿 v0.4 產生器（v0.3 的實作整理版）。human_reviewed: false
// v0.5（M30）：排屋的算法與亂數一字未改，先重現 v0.4 並與 M24_CITY_PLAN_04.lots.json 逐字比對，再套用「門前拓寬」一段（8、12 號，見 PATCH05）；不同就中止。
// 用法：node M24_CITY_PLAN_05.gen.mjs <層主的規劃板草稿.json>  → 同資料夾輸出 M24_CITY_PLAN_05.svg、M24_CITY_PLAN_05.lots.json，並寫出遊戲讀的 docs/demos/floor-038/m26-data.js
// 街道骨架、分區、廣場、水的位置沿用 v0.3（種子 2438）。改的是「排屋方法」：每一段街面先取一條直線，整排房屋沿直線排滿，寬度分攤到剛好填滿，
// 所以連棟真的共牆、沒有畸零縫；不再逐棟跟著街道的小彎轉向。逐項偏離寫在 CHANGES（也會寫進 lots.json）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const draft = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let seed = 2438; const R = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R();

export const CHANGES = [
  '南街（東西兩段）往北移 3 m：v0.3 的南側長屋有一半壓在城牆量體上（牆內緣 u 3.6）。',
  '城牆內巷、東城牆內巷往城內移 4.5–5 m（v ±235.5）：同樣原因（牆內緣 |v| 246.4）。',
  '洞前橫街往南移 3 m：北側要留得下一排屋又不碰到洞口。',
  '東巷二由 v −86…−88 移到 v −76.4：v0.3 直接穿過 8 號建築。',
  '新增 14 號（大型公會會館乙，層主追加）：東區公園正對面，隔市場街面向公園，有門前空地。另標記三棟一般房屋為小型公會據點。',
  '重要建築 1–13 依層主 2026-12-26 追加指示放大（大 30×22、中大 24×18、中 20×14），吞併相鄰的一般地塊與路邊草帶。都留在原街區並面向街道；1 號移到東二街東側、9 號移到市場街南側（v0.3 的位置壓在街上）；7、11 號改成面向主道，6、7、11 號有門前空地。',
  '富人區由五棟宅邸改成三棟宅邸＋一棟 15 號特殊建物（層主追加，劇情用）：15 號合併西側兩棟宅邸的用地，前有圍牆庭院。東北側宅邸往西移 4 m 讓開井亭小廣場；三棟宅邸都面向中央庭園。',
  '明渠位置貼到街邊並讓出 1.3 m 步道，房屋退到步道後；渠遇到街道一律走暗渠。',
  '城門廣場東緣、市場廣場外緣各補一圈面向廣場的店屋。',
];

// ---------------------------------------------------------------- 草稿分區
const CELL = 4, COLS = 125, ROWS = 63, Z = new Uint8Array(COLS * ROWS);
draft.rows.forEach((o, r) => { let c = 0; for (const [k, n] of o) { for (let i = 0; i < n; i++) Z[r * COLS + c + i] = k; c += n; } });
const M13R = [166, 229, 134, 230]; // 工坊街（已認可，整塊保留）
const zoneE = (u, v) => { if (Math.hypot(u - 124, v - 60) < 36 || (u > 104 && u < 128 && v < 60) || (u > 56 && u < 116 && Math.abs((v - 34) - (u - 62) * 0.42) < 12)) return 7; const du = Math.max(M13R[0] - u, 0, u - M13R[1]), dv = Math.max(M13R[2] - v, 0, v - M13R[3]); if (Math.hypot(du, dv) < 26 || (u > 126 && u < 160 && Math.abs((v - 72) - (u - 130) * 3.3) < 14)) return 8; if (v > 232 || u < 12 || u > 240) return 5; return 0; };
const zone = (u, v) => { if (v > 16.5) return zoneE(u, v); if (u < 12 || u > 240 || v < -237) return 5; const c = Math.floor((v + 250) / CELL), r = Math.floor(u / CELL); return c < 0 || c >= COLS || r < 0 || r >= ROWS || v > -16.5 ? 0 : Z[r * COLS + c]; };
const rectsOf = (z) => { const s = new Uint8Array(COLS * ROWS), out = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < 59; c++) { if (Z[r * COLS + c] !== z || s[r * COLS + c]) continue; let c1 = c; while (c1 + 1 < 59 && Z[r * COLS + c1 + 1] === z && !s[r * COLS + c1 + 1]) c1++; let r1 = r; for (;;) { let ok = r1 + 1 < ROWS; for (let x = c; x <= c1 && ok; x++) if (Z[(r1 + 1) * COLS + x] !== z || s[(r1 + 1) * COLS + x]) ok = false; if (!ok) break; r1++; } for (let y = r; y <= r1; y++) for (let x = c; x <= c1; x++) s[y * COLS + x] = 1; out.push([r * 4, r1 * 4 + 4, -250 + c * 4, -250 + c1 * 4 + 4]); } return out; };
const VE = 12.3; // 主道建築線（主道半寬 8 m＋綠帶 4 m）

// ---------------------------------------------------------------- 道路
const smooth = (P, k = 6) => { if (P.length < 3) return P.map((p) => p.slice()); const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } } out.push(P[P.length - 1].slice()); return out; };
const ST = [
  ['主道', 1, 8, [[0, 0], [250, 0]]],
  ['南街', 2, 3.2, [[15, -246], [14, -200], [16, -150], [13.5, -102], [15, -60], [15, -34]]],
  ['宅邸南街', 2, 3.2, [[63, -246], [65, -198], [62.5, -150], [65, -102], [63, -56], [64, -12]]],
  ['井亭街', 2, 3.2, [[117, -198], [114.5, -150], [117, -118], [115, -100], [116.5, -56], [115, -12]]],
  ['中街', 2, 2.6, [[157, -246], [159, -221], [156.5, -198], [159, -150], [157, -102], [158.5, -58], [157, -12]]],
  ['水岸街', 2, 3.2, [[199, -246], [201, -198], [198.5, -150], [201, -102], [199, -56], [200, -12]]],
  ['洞前橫街', 2, 3.2, [[237, -186], [235.5, -150], [238, -102], [236, -60], [237, -18]]],
  ['西一街', 2, 3.2, [[12, -198], [38, -200], [64, -197], [90, -199], [116, -197.5], [138, -199.5], [156, -198]]],
  ['西一街北段', 2, 2.6, [[158, -221], [178, -219], [199, -221]]],
  ['西二街', 2, 3.2, [[116, -149], [137, -151], [158, -149], [180, -151.5], [199, -150]]],
  ['西三街', 2, 3.2, [[13, -102], [38, -104], [64, -101.5], [90, -103], [116, -100], [137, -102], [158, -100.5], [180, -103], [200, -102]]],
  ['引水道街', 2, 2.6, [[203, -199], [180, -182], [158, -166.5], [137, -151], [118, -137.5]]],
  ['城牆內巷', 3, 1.6, [[17, -235.5], [60, -236], [110, -235.5], [155, -236], [197, -235.5]]],
  ['南區後巷西', 3, 1.6, [[38.5, -234], [37, -202]]], ['南區後巷中', 3, 1.6, [[38, -195], [39.5, -150], [37, -106]]],
  ['南區橫巷', 3, 1.6, [[18, -150], [38, -149], [61, -151]]],
  ['西北小巷', 3, 1.6, [[121, -234], [119.5, -201]]],
  ['東巷一', 3, 1.6, [[67, -57], [90, -59], [113, -57]]], ['東巷二', 3, 1.6, [[119, -76.2], [137, -76.6], [155, -76.2]]],
  ['東巷三', 3, 1.6, [[160.5, -56], [180, -58], [197, -56]]], ['東巷四', 3, 1.6, [[203, -59], [220, -57], [234, -59]]],
  ['西二街北巷', 3, 1.6, [[202, -150], [220, -151.5], [233, -150]]], ['西三街北巷', 3, 1.6, [[203, -102], [220, -100.5], [235, -102]]],
  // ---- 東半邊
  ['南街東段', 2, 3.2, [[15, 34], [14, 60], [16, 104], [13.5, 152], [15, 200], [15, 246]]],
  ['東橫街', 2, 3.2, [[64, 12], [63, 56], [65, 104], [62.5, 152], [65, 200], [63, 246]]],
  ['市場街', 2, 3.2, [[115, 12], [117, 40], [123, 60], [117, 104], [115, 152], [117, 200], [115, 246]]],
  ['中街東段', 2, 2.6, [[157, 12], [158.5, 56], [157, 104], [159, 152], [157, 200], [158, 246]]],
  ['水岸街東段', 2, 3.2, [[200, 12], [199, 56], [201, 104], [200, 128]]],
  ['洞前橫街東段', 2, 3.2, [[237, 18], [236, 60], [238, 104], [236.5, 150], [237, 176], [236, 212]]],
  ['東一街', 2, 3.2, [[13, 56], [38, 58], [64, 55.5], [90, 57], [124, 60], [158, 57], [180, 58.5], [200, 56], [220, 57.5], [236, 56]]],
  ['東二街', 2, 3.2, [[13, 104], [38, 102], [64, 104.5], [90, 102.5], [116, 104], [137, 102], [158, 104], [180, 102], [200, 104], [220, 102.5], [237, 104]]],
  ['東三街', 2, 3.2, [[13, 152], [38, 150], [64, 152.5], [90, 150.5], [116, 152], [137, 150], [157, 152]]],
  ['東四街', 2, 2.6, [[13, 200], [38, 202], [64, 199.5], [90, 201], [116, 199], [137, 201], [157, 200]]],
  ['車馬斜街', 2, 2.6, [[62, 36], [80, 45], [98, 52], [112, 56.5]]],
  ['工匠斜街', 2, 2.6, [[130, 72], [140, 100], [149, 130], [156, 160]]],
  ['工坊西巷', 3, 1.8, [[160, 129.5], [180, 130.5], [200, 129], [220, 130.5], [235, 129.5]]],
  ['工坊南口', 3, 1.8, [[158.5, 175.5], [167, 175.5]], 'none'], ['工坊北口', 3, 1.8, [[228, 175.5], [236.5, 175.5]], 'none'],
  ['東城牆內巷', 3, 1.6, [[17, 235.5], [60, 236], [110, 235.5], [156, 236]]], ['工坊東巷', 3, 1.6, [[160, 235], [200, 236], [233, 235]]],
  ['東南後巷一', 3, 1.6, [[38, 62], [39, 99]]], ['東南後巷二', 3, 1.6, [[38, 108], [37, 147]]], ['東南後巷三', 3, 1.6, [[38, 156], [39, 196]]], ['東南後巷四', 3, 1.6, [[38, 204], [37, 232]]],
].map(([name, rank, hw, P, side = 'both']) => ({ name, rank, hw, P: smooth(P), side }));
const byName = (n) => ST.find((s) => s.name === n);
const offsetLine = (P, d) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]; });
const f2 = (x) => Math.round(x * 100) / 100, f3 = (x) => Math.round(x * 1000) / 1000;

// 明渠（取代高架引水道）：中線；寬＝內淨 1.1 m＋兩側石壁各 0.35 m。遇到街道的地方由遊戲端自動改成暗渠
const CHW = 0.9;
const CANAL = [
  { n: '水渠斜街明渠', P: [[215, -208.5], [208.5, -205.6], ...offsetLine(byName('引水道街').P, 3.7).slice(2, -1)] },
  { n: '第二蓄水池進水渠', P: [[61, -107.6], [52, -108], [46.5, -103], [43.5, -96], [42, -88], [42, -83.4]] },
  { n: '市場明渠', P: offsetLine(byName('市場街').P, -4.35).filter((p) => p[1] > 13.5 && p[1] < 43.2) },
  { n: '東區公園進水渠', P: [[119.8, 146], [119.9, 153.5], [110.4, 159], [104, 165], [101.2, 170]] },
];
// 水池：[u0, u1, v0, v1]、水面高（世界 y，由遊戲端依 cityFloor 決定低側）、角的斜切
const POOLS = [
  { id: 'main', n: '主蓄水池', r: [216, 235.4, -234, -202], cut: 0 },
  { id: 'second', n: '第二蓄水池', r: [20, 48, -82, -42], cut: 3 },
  { id: 'park', n: '東區公園水池', r: [80, 100, 164, 188], cut: 6 },
  { id: 'pocket', n: '街區小公園水池', r: [132, 140, -54, -46], cut: 2 },
];
const SQ = [{ id: 'well', n: '井亭小廣場', c: [115, -100], rad: 13 }, { id: 'shade', n: '樹蔭小廣場', c: [200, -150], rad: 9 }, { id: 'fore', n: '洞前廣場', c: [234, 0], rad: 20 }, { id: 'market', n: '市場廣場', c: [124, 60], rad: 17 }, { id: 'works', n: '工坊前小廣場', c: [200, 124], rad: 8 }];
const GATE = [5, 61, -33, 33];
const EGREEN = [{ n: '東區公園', r: [68.5, 111.5, 156, 196] }, { n: '東區小綠地（北）', r: [170, 188, 70, 90] }, { n: '東區小綠地（南）', r: [20, 32, 114, 140] }];
const RICH = { r: [69, 112, -193.5, -106.5], garden: [72, 97, -168, -132], basin: [84.5, -150, 5], court: [69, 81.8, -193.5, -172.1] };

// ---------------------------------------------------------------- 佔用格（0.5 m）：只擋房屋
const G = 0.5, NU = 504, NV = 1000, OCC = new Uint8Array(NU * NV); // 1 路 2 公共／綠／水 3 固定物 4 房屋 5 界外 6 後院
const gi = (u, v) => { const a = Math.floor(u / G), b = Math.floor((v + 250) / G); return a < 0 || a >= NU || b < 0 || b >= NV ? -1 : a * NV + b; };
const segD = (u, v, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / l)); return Math.hypot(u - a[0] - t * x, v - a[1] - t * y); };
const lineD = (u, v, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) m = Math.min(m, segD(u, v, P[i - 1], P[i])); return m; };
const stampLine = (P, hw, val, over = false) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; for (let u = Math.min(a[0], b[0]) - hw; u <= Math.max(a[0], b[0]) + hw; u += G) for (let v = Math.min(a[1], b[1]) - hw; v <= Math.max(a[1], b[1]) + hw; v += G) if (segD(u, v, a, b) <= hw) { const k = gi(u, v); if (k >= 0 && (over || !OCC[k])) OCC[k] = val; } } };
const UMIN = 4.1, UMAX = 247.4, VMAX = 245.9;
for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) { const u = a * G + G / 2, v = b * G - 250 + G / 2, z = v > 16.5 ? 0 : v > -16.5 ? 0 : Z[Math.floor(u / CELL) * COLS + Math.floor((v + 250) / CELL)]; let o = 0; if (u < UMIN || u > UMAX || Math.abs(v) > VMAX || Math.abs(v) < VE || (u > 233 && v < -196) || (u > 235 && v > 216)) o = 5; else if (v > 16 && u >= M13R[0] && u <= M13R[1] && v >= M13R[2] && v <= M13R[3]) o = 3; else if (z === 10 || z === 11 || z === 12) o = 2; OCC[a * NV + b] = o; }
for (let u = RICH.r[0]; u <= RICH.r[1]; u += G) for (let v = RICH.r[2]; v <= RICH.r[3]; v += G) OCC[gi(u, v)] = 0; // 富人區由本檔自排，不看草稿的格子
for (const s of ST) stampLine(s.P, s.hw + 0.25, 1);
for (const c of CANAL) stampLine(c.P, 2.15, 2);
for (const q of SQ) for (let u = q.c[0] - q.rad; u <= q.c[0] + q.rad; u += G) for (let v = q.c[1] - q.rad; v <= q.c[1] + q.rad; v += G) if (Math.hypot(u - q.c[0], v - q.c[1]) <= q.rad + 0.2) { const k = gi(u, v); if (k >= 0 && OCC[k] !== 5) OCC[k] = 2; }
for (let u = 4; u <= 61.4; u += G) for (let v = -33.4; v <= 33.4; v += G) { const k = gi(u, v); if (k >= 0 && OCC[k] !== 5) OCC[k] = 2; }
for (const e of EGREEN) for (let u = e.r[0]; u <= e.r[1]; u += G) for (let v = e.r[2]; v <= e.r[3]; v += G) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = 2; }

// ---------------------------------------------------------------- 地塊工具。局部框：t＝沿正面；背向街道＝(−t1, t0)；正面在 −b 側（和 m24-plan 相同）
const back = (L) => [-L.t[1], L.t[0]];
const rectPts = (L, shrink = 0) => { const [cu, cv] = L.c, [tu, tv] = L.t, w = L.w / 2 - shrink, d = L.d / 2 - shrink, out = [], nw = Math.max(1, Math.ceil((2 * w) / 0.45)), nd = Math.max(1, Math.ceil((2 * d) / 0.45)); for (let i = 0; i <= nw; i++) for (let j = 0; j <= nd; j++) { const a = -w + (2 * w * i) / nw, b = -d + (2 * d * j) / nd; out.push([cu + a * tu - b * tv, cv + a * tv + b * tu]); } return out; };
const corners = (L, grow = 0) => { const [cu, cv] = L.c, [tu, tv] = L.t, w = L.w / 2 + grow, d = L.d / 2 + grow; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [cu + a * tu - b * tv, cv + a * tv + b * tu]); };
const localD = (L, u, v) => { const x = u - L.c[0], y = v - L.c[1], a = Math.abs(x * L.t[0] + y * L.t[1]) - L.w / 2, b = Math.abs(-x * L.t[1] + y * L.t[0]) - L.d / 2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)); };
const sat = (A, B, gap) => { for (const t of [A.t, B.t]) for (const ax of [t, [-t[1], t[0]]]) { const pr = (L) => [L.c[0] * ax[0] + L.c[1] * ax[1], (Math.abs(L.t[0] * ax[0] + L.t[1] * ax[1]) * L.w + Math.abs(-L.t[1] * ax[0] + L.t[0] * ax[1]) * L.d) / 2], [c0, r0] = pr(A), [c1, r1] = pr(B); if (Math.abs(c0 - c1) >= r0 + r1 + gap) return false; } return true; };
const resample = (P, st) => { const out = [P[0].slice()]; let carry = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = st - carry; while (d <= l) { out.push([a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]); d += st; } carry = l - (d - st); } return out; };
for (const s of ST) s.R = resample(s.P, 0.5);
const lots = [], why = {}, BLOCK = [M13R, GATE, ...POOLS.map((q) => [q.r[0] - 0.8, q.r[1] + 0.8, q.r[2] - 0.8, q.r[3] + 0.8])].map((r) => ({ c: [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2], t: [1, 0], w: r[1] - r[0], d: r[3] - r[2] }));
function free(L, run) { // 不撞屋、不壓路與公共空間、不出界；同一排的鄰棟可共牆
  for (const [u, v] of corners(L)) if (u < UMIN - 0.05 || u > UMAX + 0.05 || Math.abs(v) > VMAX + 0.05) return false;
  for (const [u, v] of rectPts(L, 0.32)) { const k = gi(u, v); if (k < 0 || (OCC[k] && OCC[k] !== 6)) return false; }
  const r = Math.hypot(L.w, L.d) / 2;
  for (const q of SQ) if (localD(L, q.c[0], q.c[1]) < q.rad + 0.05) return false; for (const q of BLOCK) if (sat(L, q, 0.05)) return false;
  for (const s of ST) { const hw = s.rank === 1 ? VE - 0.02 : s.hw + 0.25; for (const p of s.R) if (Math.abs(p[0] - L.c[0]) < r + hw && Math.abs(p[1] - L.c[1]) < r + hw && localD(L, p[0], p[1]) < hw) return false; }
  for (const O of lots) if (Math.hypot(O.c[0] - L.c[0], O.c[1] - L.c[1]) < r + Math.hypot(O.w, O.d) / 2 + 0.5 && sat(L, O, O.run === run ? -0.004 : 0.03)) return false;
  return true;
}
const stamp = (L, val = 4) => { for (const [u, v] of rectPts(L, 0.1)) { const k = gi(u, v); if (k >= 0 && OCC[k] !== 5) OCC[k] = val; } };
const facing = (c, f, w, d, o) => ({ c, t: [-f[1], f[0]], w, d, ...o }); // f＝正面朝向（單位向量）；w＝沿正面

// ---------------------------------------------------------------- 重要建築 1–13（編號沿用 v0.3）與富人區五棟
const U1 = [1, 0], D1 = [-1, 0], RT = [0, 1], LF = [0, -1];
// 層主 2026-12-26 追加：用地先佔大，未來做成可進入的大型設施。大＝6、7、11（30×22，另有前庭）；中大＝1、2、5、8、9、10、12（24×18）；中＝3、4、13（20×14）
const NAMED = [[1, [221.3, 116.2], LF, 23.6, 18], [2, [213.9, -122], D1, 24, 18], [3, [188, -168.3], U1, 20, 14], [4, [182, -113.5], RT, 20, 14], [5, [177, -136], LF, 24, 18], [6, [137.3, -122.3], U1, 30, 22], [7, [139.4, 29.3], LF, 29, 22], [8, [140.2, -87.6], RT, 24, 18], [9, [104.6, 87.2], U1, 23.4, 18], [10, [86, 116.8], LF, 24, 18], [11, [84, -29.3], RT, 30, 22], [12, [82, -70.1], RT, 24, 18], [13, [52.3, 178], U1, 20, 14], [14, [137.3, 176], D1, 30, 22], [15, [95.3, -182.4], D1, 20, 27]]; // 15＝富人區西角的特殊建物（合併兩棟宅邸，前面有圍牆庭院，門開在宅邸南街）； 14＝層主追加的大型公會會館（乙）：東區公園正對面，隔市場街面向公園
const USE = { 1: '工匠公會', 2: '禮拜堂＋鐘塔', 3: '大旅館', 4: '診療所', 5: '小型學校', 6: '大型公會會館（甲）', 7: '行政中心', 8: '大酒館', 9: '商人公會', 10: '驛站車馬行', 11: '冒險者公會', 12: '浴場', 13: '集貨倉庫', 14: '大型公會會館（乙）', 15: '特殊建物（劇情用，用途未定）' }; // 層主 2026-12-26 暫定，只是標籤
const FORE = [{ no: 6, r: [148, 154.2, -137, -107] }, { no: 7, r: [124.9, 153.9, 8.1, 18.3] }, { no: 11, r: [69, 99, -18.3, -8.1] }, { no: 14, r: [120, 126.3, 161, 191] }]; // 門前空地
const bad = []; const place = (L) => { if (L.type === 'named') for (const [u, v] of rectPts(L, 0)) { const k = gi(u, v); if (k >= 0 && OCC[k] === 2 && !CANAL.some((c) => lineD(u, v, c.P) < 2.15) && !EGREEN.some((e) => u > e.r[0] && u < e.r[1] && v > e.r[2] && v < e.r[3])) OCC[k] = 0; } if (!free(L)) bad.push(`${L.type}${L.no || L.tag}`); lots.push(L); stamp(L, 3); }; // 草稿格子裡的路邊草帶可以讓給重要建築；公園、廣場、水不行
for (const [no, c, f, w, d] of NAMED) place(facing(c, f, w, d, { type: 'named', no, use: USE[no], run: -no }));
for (const q of FORE) for (let u = q.r[0]; u <= q.r[1]; u += G) for (let v = q.r[2]; v <= q.r[3]; v += G) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = 2; }
for (const [c, f, w, d, tag] of [[[81, -119], LF, 15, 18, '宅邸'], [[105, -122], D1, 18, 11, '宅邸'], [[105, -150], D1, 30, 11, '大宅']]) place(facing(c, f, w, d, { type: 'villa', tag, run: -99 }));
for (let u = RICH.r[0]; u <= RICH.r[1]; u += G) for (let v = RICH.r[2]; v <= RICH.r[3]; v += G) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = 3; }
if (bad.length) console.log('⚠ 指定建築壓到東西：', bad.join('、'));

// ---------------------------------------------------------------- 沿街排屋：街面 → 直線段 → 分型 → 填滿
const TYPES = { main: { w: 8.2, j: 0.05, d: [12.5, 11, 9.5, 8] }, shop: { w: 7, j: 0.1, d: [11.5, 10, 8.5, 7] }, row: { w: 5.6, j: 0, d: [9.5, 8.4, 7.4, 6.4] }, work: { w: 11, j: 0.08, d: [12, 10.5, 9, 7.5] }, house: { w: 8, j: 0.14, d: [10, 9, 8, 7, 6.2] }, lane: { w: 6.5, j: 0.12, d: [8, 7, 6] } };
const cumOf = (P) => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; };
const atOf = (P, cum) => (s) => { let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const a = P[i - 1], b = P[i], l = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / l; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], t: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; };
let runId = 0; const runs = [];
function frontage(s, sg, setb) { // 一條街的一側；setb＝正面離路緣（渠邊、綠帶後的第二選擇是 4.3 m）
  const cum = cumOf(s.P), len = cum[cum.length - 1], at = atOf(s.P, cum), nOf = (t) => [-t[1] * sg, t[0] * sg], ST2 = 0.5, n = Math.floor(len / ST2), av = [];
  const off0 = s.hw + setb, ty = (q, nn) => { if (s.type) return s.type; if (s.rank === 1) return 'main'; const z = zone(q.p[0] + nn[0] * (off0 + 6), q.p[1] + nn[1] * (off0 + 6)); return z === 5 ? 'row' : z === 7 ? 'shop' : z === 8 ? 'work' : s.rank === 3 ? 'lane' : 'house'; };
  for (let i = 0; i <= n; i++) { const q = at(i * ST2), nn = nOf(q.t); let ok = true; for (const e of [0.6, 2, 3.5, 5, 5.8]) { const k = gi(q.p[0] + nn[0] * (off0 + e), q.p[1] + nn[1] * (off0 + e)); if (k < 0 || (OCC[k] && OCC[k] !== 6)) ok = false; } av.push(ok); }
  for (let i = 0; i <= n;) { if (!av[i]) { i++; continue; } let j = i; while (j < n && av[j + 1]) j++; if ((j - i) * ST2 >= 3.5) segs(Math.max(0, i * ST2 - 0.5), Math.min(len, j * ST2 + 0.5)); i = j + 1; }
  function segs(a, b) { // 直線偏離街道超過 0.7 m 就對半切
    const A = at(a).p, B = at(b).p, l = Math.hypot(B[0] - A[0], B[1] - A[1]), t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], nn = nOf(t); let hi = -9, lo = 9; for (let x = a; x <= b; x += 1) { const p = at(x).p, e = (p[0] - A[0]) * nn[0] + (p[1] - A[1]) * nn[1]; hi = Math.max(hi, e); lo = Math.min(lo, e); }
    if (hi - lo > (s.dev || 0.7) && b - a > 15) { const m = (a + b) / 2; segs(a, m); segs(m, b); return; }
    const o = [A[0] + nn[0] * (hi + off0), A[1] + nn[1] * (hi + off0)], P = (x, d) => [o[0] + t[0] * x + nn[0] * d, o[1] + t[1] * x + nn[1] * d], id = runId++; let c0 = 0, c1 = l; const tt = sg > 0 ? t : [-t[0], -t[1]]; // 局部框的 t 要讓背向街道＝nn
    const mk = (x0, w, d, type) => ({ c: P(x0 + w / 2, d / 2), t: tt, w, d, type, run: id, st: s.name });
    while (c0 < l - 4 && !free(mk(c0, 1, 5.6, 'house'), id)) c0 += 0.05; while (c1 > c0 + 4 && !free(mk(c1 - 1, 1, 5.6, 'house'), id)) c1 -= 0.05; if (c1 - c0 < 4.2) return;
    const parts = []; for (let x = c0; x < c1; x += 3) { const q = at(a + ((x + 1.5) / l) * (b - a)), y = ty(q, nn), p = parts[parts.length - 1]; if (p && (p.type === y || x - p.x0 < 11)) p.x1 = Math.min(c1, x + 3); else parts.push({ type: y, x0: x, x1: Math.min(c1, x + 3) }); } if (parts.length > 1 && parts[parts.length - 1].x1 - parts[parts.length - 1].x0 < 9) { const p = parts.pop(); parts[parts.length - 1].x1 = p.x1; }
    parts[parts.length - 1].x1 = c1; let k = 0; const run = { id, st: s.name, a: P(c0, 0), b: P(c1, 0), n: 0, miss: 0 };
    for (const p of parts) { const T = TYPES[p.type], L = p.x1 - p.x0, m = Math.max(1, Math.round(L / T.w)), W = Array.from({ length: m }, () => 1 + rr(-T.j, T.j)), sum = W.reduce((x, y) => x + y, 0); let x = p.x0; const plan = W.map((w) => { const e = { x, w: (w / sum) * L }; x += e.w; return e; });
      const fit = (e) => { for (const d of T.d) if (free(mk(e.x, e.w, d, p.type), id)) return d; for (const d of [5.6, 5]) if (free(mk(e.x, e.w, d, p.type), id)) return d; return 0; };
      const ds = plan.map(fit), best = p.type === 'main' || p.type === 'row' ? T.d.find((d) => ds.filter((q) => q >= d).length >= ds.length * 0.7) || 0 : 0; // 主道與長屋：整排同一個進深
      plan.forEach((e, i) => { let d = ds[i]; if (!d) { run.miss += e.w; return; } if (best && d >= best) d = best; else if (p.type === 'house' || p.type === 'lane') { const c = T.d.filter((q) => q <= d); d = c.length > 1 && R() < 0.4 ? c[1] : c[0] || d; } const Lt = mk(e.x, e.w, d, p.type); Lt.k = k++; Lt.x = e.x; Lt.mk = mk; lots.push(Lt); stamp(Lt); run.n++; }); }
    // 補滿：放不下的那幾段先找得下的最寬一棟，再把剩下的小縫併給鄰棟
    const mine = () => lots.filter((L) => L.run === id).sort((x, y) => x.x - y.x), type = parts[0].type, T = TYPES[type];
    for (let g = 0, tries = 0; tries < 8; tries++) { const M = mine(), E = [{ x: c0, w: 0 }, ...M, { x: c1, w: 0 }]; let hit = false; for (let i = 1; i < E.length && !hit; i++) { const x0 = E[i - 1].x + E[i - 1].w, x1 = E[i].x; if (x1 - x0 < 4) continue; for (let w = Math.min(x1 - x0, T.w * 1.2); w >= 4 && !hit; w -= 0.5) for (let x = x0; x + w <= x1 + 1e-6 && !hit; x += 0.25) for (const d of [...T.d, 5.6, 5]) { const L = mk(x, w, d, type); if (free(L, id)) { L.x = x; L.mk = mk; lots.push(L); stamp(L); run.n++; hit = true; break; } } } void g; if (!hit) break; }
    for (const pass of [0, 1]) { const M = mine(), E = [...M]; for (let i = 0; i <= E.length; i++) { const a0 = i ? E[i - 1].x + E[i - 1].w : c0, b0 = i < E.length ? E[i].x : c1, w = b0 - a0; if (w < 0.02 || w > 3.6) continue; for (const [L, x] of i && i < E.length ? (pass ? [[E[i], a0], [E[i - 1], E[i - 1].x]] : [[E[i - 1], E[i - 1].x], [E[i], a0]]) : i ? [[E[i - 1], E[i - 1].x]] : [[E[i], a0]]) { if (L.w + w > 13) continue; const at0 = lots.indexOf(L); lots.splice(at0, 1); stamp(L, 0); const N = [L.d, ...TYPES[L.type].d, 5.6, 5].filter((d) => d <= L.d).map((d) => mk(x, L.w + w, d, L.type)).find((q) => free(q, id)); lots.splice(at0, 0, L); if (!N) stamp(L); if (N) { Object.assign(L, { c: N.c, w: N.w, d: N.d, x }); stamp(L); break; } } } }
    { const M = mine(); run.miss = c1 - c0 - M.reduce((x, L) => x + L.w, 0); }
    runs.push(run); }
}
const ring = (q, n, skew = 0) => { const P = []; for (let i = 0; i <= n; i++) P.push([q.c[0] + (q.rad + 0.1) * Math.cos((i / n) * 6.28319 + skew), q.c[1] + (q.rad + 0.1) * Math.sin((i / n) * 6.28319 + skew)]); return P; };
frontage(ST[0], 1, VE - 8); frontage(ST[0], -1, VE - 8);
frontage({ name: '城門廣場東緣', rank: 2, hw: 0, P: [[17.5, 33.4], [61, 33.4]], type: 'shop' }, 1, 0.5);
frontage({ name: '市場廣場外緣', rank: 2, hw: 0, P: ring(SQ[3], 48), type: 'shop', dev: 3.2 }, -1, 0.5); // 每段弧取一條直線：店面整齊，不隨圓轉向
for (const rank of [2, 3]) for (const setb of [0.35, 4.3]) for (const s of ST) if (s.rank === rank && s.side !== 'none') for (const sg of [1, -1]) frontage(s, sg, setb);
for (const s of ST) if (s.rank > 1 && s.side !== 'none') for (const sg of [1, -1]) frontage(s, sg, 0.35); // 再走一次：前後兩段直線交界剩下的空位

// 小型公會據點（層主追加）：在一般住宅／店舖裡標三棟，尺寸不變
[['西區', [116, -205]], ['東區', [112, 204]], ['城門附近', [36, 40]]].forEach(([area, p], i) => { const L = lots.filter((q) => (q.type === 'shop' || q.type === 'house') && q.w >= 6.6 && q.d >= 8 && !q.post).sort((a, b) => Math.hypot(a.c[0] - p[0], a.c[1] - p[1]) - Math.hypot(b.c[0] - p[0], b.c[1] - p[1]))[0]; L.post = i + 1; L.tag = '小型公會據點'; L.area = area; console.log(`小型公會據點 ${i + 1}（${area}）：${L.type} u ${L.c[0].toFixed(1)} v ${L.c[1].toFixed(1)}，${L.w.toFixed(1)}×${L.d}，${L.st}`); });

// ---------------------------------------------------------------- 斷口統計：同一側街面兩棟之間
const gapsOf = () => { let all = 0, odd = 0; const list = []; for (const s of ST) { if (s.side === 'none') continue; const cum = cumOf(s.P), at = atOf(s.P, cum), len = cum[cum.length - 1]; for (const sg of [1, -1]) { let st = null, last = null; const M = []; for (let x = 0; x <= len; x += 0.25) { const q = at(x), n = [-q.t[1] * sg, q.t[0] * sg]; let house = false, open = false; for (const e of [1.2, 2.4, 3.6, 5, 6, 7]) { const o = s.hw + (s.rank === 1 ? VE - 8 : 0.3) + e, k = gi(q.p[0] + n[0] * o, q.p[1] + n[1] * o); if (k >= 0) { const c = OCC[k]; if (c === 4 || (c === 3 && lots.some((L) => localD(L, q.p[0] + n[0] * o, q.p[1] + n[1] * o) < 0.2))) house = true; else if (c === 1 || c === 2 || c === 3 || c === 5) open = true; } else open = true; } M.push(house ? 'h' : open ? 'o' : '.'); } let i = 0; while (i < M.length && M[i] !== 'h') i++; for (; i < M.length;) { while (i < M.length && M[i] === 'h') i++; const a = i; while (i < M.length && M[i] !== 'h') i++; if (i >= M.length) break; all++; const m = M.slice(a, i), w = m.length * 0.25; if (m.filter((c) => c === '.').length * 0.25 > 0.3 && !m.includes('o')) { odd++; list.push(`${s.name} ${sg > 0 ? '+' : '−'} ${at(a * 0.25).p.map((c) => c.toFixed(0)).join('/')} ${w.toFixed(1)} m`); } } void st; void last; } } return { all, odd, list }; };
const gp = gapsOf();
const oldDef = (() => { let n = 0; for (const s of ST) for (const sg of [1, -1]) { const M = lots.filter((L) => L.st === s.name).map((L) => { let b = 1e9, at = 0, sd = 0; for (let i = 1; i < s.R.length; i++) { const p = s.R[i], e = Math.hypot(p[0] - L.c[0], p[1] - L.c[1]); if (e < b) { b = e; at = i * 0.5; const q = s.R[i - 1]; sd = Math.sign(-(p[1] - q[1]) * (L.c[0] - p[0]) + (p[0] - q[0]) * (L.c[1] - p[1])); } } return [at, L, sd]; }).filter((e) => e[2] === sg).sort((a, b) => a[0] - b[0]); for (let i = 1; i < M.length; i++) if (M[i][0] - M[i - 1][0] - (M[i][1].w + M[i - 1][1].w) / 2 > 0.8) n++; } return n; })(); // 近似 v0.3 的算法（同側前後兩棟之間有空就算，路口也算；取樣 0.5 m，所以門檻放在 0.8 m）

// ---------------------------------------------------------------- 後院：每棟往屋後延伸到碰到東西（最多 9 m），兩側界牆
const yards = []; for (const pass of [4.5, 9]) lots.forEach((L, i) => { if (L.type === 'named' || L.type === 'villa' || L.st === '主道' && false) return; const b = back(L), Y = L.yd || 0; let D = Y; for (let x = Y + 0.5; x <= pass; x += 0.5) { let ok = true; for (let a = -L.w / 2 + 0.3; a <= L.w / 2 - 0.29 && ok; a += 0.5) { const o = L.d / 2 + x, k = gi(L.c[0] + L.t[0] * a + b[0] * o, L.c[1] + L.t[1] * a + b[1] * o); if (k < 0 || (OCC[k] && !(OCC[k] === 6 && false))) ok = false; } if (!ok) break; D = x; } if (D > Y) { const c = L.d / 2 + (Y + D) / 2; stamp({ c: [L.c[0] + b[0] * c, L.c[1] + b[1] * c], t: L.t, w: L.w, d: D - Y }, 6); L.yd = D; } void i; });
lots.forEach((L, i) => { if (L.yd >= 1.5) { const at = (a) => { const b = back(L), o = L.d / 2 + L.yd * 0.6, p = [L.c[0] + L.t[0] * a + b[0] * o, L.c[1] + L.t[1] * a + b[1] * o], k = gi(...p); return k < 0 ? 0 : OCC[k]; }; yards.push({ i, D: L.yd, side: [at(-L.w / 2 - 0.6) === 6 ? 0 : 1, 1] }); } });

// ---------------------------------------------------------------- 統計
const cnt = {}; for (const L of lots) cnt[L.type] = (cnt[L.type] || 0) + 1;
let land = 0; const ar = [0, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < NU * NV; k++) { const o = OCC[k]; if (o === 5) continue; land++; ar[o]++; }
const pct = (x) => Math.round((x / land) * 100), row = lots.filter((L) => L.type === 'row'), miss = runs.reduce((a, r) => a + r.miss, 0);
console.log('棟數', lots.length, JSON.stringify(cnt), '排數', runs.length, '填不滿的街面', miss.toFixed(1), 'm');
console.log(`臨街斷口：全部 ${gp.all}（含路口、廣場、綠地）、說不出原因的 ${gp.odd}；照 v0.3 的算法 ${oldDef}（v0.3 是 151）`); console.log(gp.list.slice(0, 40).join('\n'));
console.log(`面積比：房屋 ${pct(ar[4])}%、道路 ${pct(ar[1])}%、公共空間與綠地水面 ${pct(ar[2])}%、有界牆的後院 ${pct(ar[6])}%、其餘（街區共用地、宅邸庭園、工坊街）${pct(ar[0] + ar[3])}%`); void row; void why;

// ---------------------------------------------------------------- 輸出資料
const inRich = (r) => r[0] >= 64 && r[1] <= 116 && r[2] >= -196 && r[3] <= -100, green = [...rectsOf(11).filter((r) => !inRich(r)).map((r) => ({ r })), ...EGREEN.map((e) => ({ n: e.n, r: e.r }))], pub = rectsOf(10).filter((r) => !inRich(r));
const packed = () => ({ human_reviewed: false, version: '0.4', note: '規劃稿 v0.4 的地塊（城軸 u,v；t＝沿正面方向，正面朝 (t1, −t0)；w 面寬、d 進深）。由 M24_CITY_PLAN_04.gen.mjs 產生，請勿手改。', changes: CHANGES, main: { hw: 8, ve: VE }, m13: M13R, gate: GATE, rich: RICH, streets: ST.map((s) => ({ name: s.name, rank: s.rank, hw: s.hw, P: s.P.map((p) => p.map(f2)) })), squares: SQ, canal: CANAL.map((c) => ({ n: c.n, hw: CHW, P: c.P.map((p) => p.map(f2)) })), pools: POOLS, green, pub: [...pub, ...FORE.map((q) => q.r)], fore: FORE,
  lots: lots.map((L) => ({ c: L.c.map(f3), t: L.t.map((x) => Math.round(x * 1e6) / 1e6), w: f3(L.w), d: f3(L.d), type: L.type, run: L.run, st: L.st, no: L.no, use: L.use, tag: L.tag, post: L.post, area: L.area })), yards: yards.map((y) => ({ i: y.i, D: y.D, s: y.side })) });
if (JSON.stringify(packed()) !== fs.readFileSync(path.join(HERE, 'M24_CITY_PLAN_04.lots.json'), 'utf8')) { console.log('⚠ 重現不出 v0.4，中止（草稿或算法被改過）'); process.exit(1); }
// ---------------------------------------------------------------- PATCH05：8 號（大酒館）與 12 號（浴場）門前淨空至少 8 m。只動下面列出的地塊，棟數、編號、順序、街道都不變
const FRONT = [{ no: 8, r: [128.4, 143.3, -78.4, -66.2] }, { no: 12, r: [66.5, 70.1, -85, -61.4] }]; { const at = (c) => lots.findIndex((L) => Math.hypot(L.c[0] - c[0], L.c[1] - c[1]) < 0.1), edit = (i, o) => { stamp(lots[i], 0); Object.assign(lots[i], o); }, n12 = lots.findIndex((L) => L.no === 12), row = at([71.135, -82.375]), yd = (i, D) => { const y = yards.find((q) => q.i === i); if (D) y.D = D; };
  edit(n12, { c: [79.2, -73.2], t: facing([0, 0], D1, 1, 1, {}).t, w: 24, d: 18 }); // 12 號原地轉 90 度：正面由東巷一改朝宅邸南街，隔街是第二蓄水池的綠帶
  edit(row, { c: [91.2, -64.8], t: facing([0, 0], RT, 1, 1, {}).t, w: 5.7, d: 7, type: 'lane', run: 9001, st: '東巷一' }); yd(row, 6); // 擋到 12 號新正面的長屋一戶，移到 12 號東側空出來的巷口，改成巷內小屋
  yd(at([85.943, -94.725]), 4.5); for (const i of [n12, row]) { const L = lots[i]; for (const O of lots) if (O !== L && sat(L, O, 0.03)) { console.log('⚠ PATCH05 重疊', L.no || L.type, O.type, O.c); process.exit(1); } stamp(L, i === n12 ? 3 : 4); } // 西三街一戶的後院縮 0.5 m
  CHANGES.push('（v0.5）8 號門前隔東巷二的公共鋪面併成一塊門前廣場（15 × 12 m）；12 號原地轉向，正面改朝宅邸南街。為此長屋一戶移到東巷一、改為巷內小屋，另一戶後院縮 0.5 m。'); }
cnt.row--; cnt.lane++;
const data = { ...packed(), version: '0.5', note: packed().note.replace('v0.4', 'v0.5').replace('PLAN_04', 'PLAN_05'), changes: CHANGES, front: FRONT }; data.pub = [...data.pub, ...FRONT.map((q) => q.r)];
{ const A = JSON.parse(fs.readFileSync(path.join(HERE, 'M24_CITY_PLAN_04.lots.json'), 'utf8')), B = JSON.parse(JSON.stringify(data)); for (const k of Object.keys(B)) if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) { const l = Array.isArray(B[k]) && A[k] ? B[k].map((x, i) => (JSON.stringify(x) !== JSON.stringify(A[k][i]) ? `${i}：${JSON.stringify(A[k][i]) || '（新增）'} → ${JSON.stringify(x)}` : null)).filter(Boolean) : ['']; console.log(`和 v0.4 不同：${k} ${l.length} 處`); if (k === 'lots' || k === 'yards' || k === 'pub') console.log(`  ${l.join('\n  ')}`); } }
fs.writeFileSync(path.join(HERE, 'M24_CITY_PLAN_05.lots.json'), JSON.stringify(data));
fs.writeFileSync(path.join(HERE, '../../docs/demos/floor-038/m26-data.js'), `// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M26 平原城區資料。human_reviewed: false\n// 由 floors/floor-038/M24_CITY_PLAN_05.gen.mjs 產生，請勿手改；改規劃請改產生器後重出。\nexport const DATA = ${JSON.stringify(data)};\n`);

// ---------------------------------------------------------------- SVG
const K = 3, MX = 20, MY = 64, W = 500 * K + MX * 2, H = 252 * K + MY + 96, X = (v) => MX + (v + 250) * K, Y = (u) => MY + (252 - u) * K, f1 = (x) => x.toFixed(1), poly = (P) => P.map((p) => `${f1(X(p[1]))},${f1(Y(p[0]))}`).join(' '), rect = (r, fill, ex = '') => `<rect x="${f1(X(r[2]))}" y="${f1(Y(r[1]))}" width="${f1((r[3] - r[2]) * K)}" height="${f1((r[1] - r[0]) * K)}" fill="${fill}" ${ex}/>`;
const COL = { main: '#c9663a', shop: '#e0b23a', row: '#b5562f', work: '#7d7468', house: '#d98a5f', lane: '#e0a07c', named: '#c23b4a', villa: '#8e6bb0' }, o = [];
o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'Microsoft JhengHei','PingFang TC',sans-serif"><rect width="${W}" height="${H}" fill="#f3efe6"/><text x="${MX}" y="26" font-size="20" font-weight="bold" fill="#2b2a27">第 38 層｜平原城區規劃稿 v0.5（v0.4＋8、12 號門前拓寬）</text><text x="${MX}" y="48" font-size="13" fill="#6f6a60">街道、分區、廣場與水沿用 v0.3；房屋改成整排沿直線排滿、共牆。未經人工審閱。</text>`);
o.push(rect([0, 250, -250, 250], '#d9dcc0')); for (const p of [...pub, ...FORE.map((q) => q.r)]) o.push(rect(p, '#f6f1e2')); for (const g of green) o.push(rect(g.r, '#9cc777')); const plaza = FRONT.map((q) => rect(q.r, '#f6f1e2', 'stroke="#b9a77c"')); o.push(rect(RICH.r, '#cfe0b4', 'stroke="#6b5a8a" stroke-width="2" stroke-dasharray="7 4"'), rect(RICH.garden, '#9cc777', 'stroke="#f6f1e2" stroke-width="5"'));
for (const y of yards) { const L = lots[y.i], b = back(L), c = L.d / 2 + y.D / 2; o.push(`<polygon points="${poly(corners({ c: [L.c[0] + b[0] * c, L.c[1] + b[1] * c], t: L.t, w: L.w, d: y.D }))}" fill="#c3cf9a" stroke="#8b8a66" stroke-width=".5"/>`); }
for (const v of [-12, 8]) o.push(rect([61, 214, v, v + 4], '#9cc777'));
for (const s of [...ST].sort((a, b) => b.rank - a.rank)) o.push(`<polyline points="${poly(s.P)}" fill="none" stroke="${s.rank === 1 ? '#f1e7c9' : s.rank === 2 ? '#d9c9a3' : '#c4b38e'}" stroke-width="${f1(s.hw * 2 * K)}" stroke-linecap="${s.rank === 1 ? 'butt' : 'round'}" stroke-linejoin="round"/>`);
o.push(...plaza); for (const q of SQ) o.push(`<circle cx="${X(q.c[1])}" cy="${Y(q.c[0])}" r="${q.rad * K}" fill="#f6f1e2" stroke="#b9a77c"/>`); o.push(rect(GATE, '#f6f1e2', 'stroke="#b9a77c"'), rect(M13R, '#b9c0c8', 'stroke="#39424e" stroke-width="2"'), rect([236, 250, -250, -198], '#a9a294'), rect([238, 250, 218, 250], '#a9a294'));
for (const q of POOLS) o.push(rect(q.r, '#7fc4dc', `rx="${q.cut * K}" stroke="#f6f1e2" stroke-width="4"`)); o.push(`<circle cx="${X(RICH.basin[1])}" cy="${Y(RICH.basin[0])}" r="${RICH.basin[2] * K}" fill="#7fc4dc" stroke="#f6f1e2" stroke-width="3"/>`); for (const c of CANAL) o.push(`<polyline points="${poly(c.P)}" fill="none" stroke="#2a8fc0" stroke-width="${f1(1.4 * K)}"/>`);
for (const L of lots) { const b = back(L), m = [L.c[0] - b[0] * (L.d / 2 - 0.8), L.c[1] - b[1] * (L.d / 2 - 0.8)]; o.push(`<polygon points="${poly(corners(L))}" fill="${COL[L.type]}" stroke="#5a3a26" stroke-width=".7"/><circle cx="${f1(X(m[1]))}" cy="${f1(Y(m[0]))}" r="1.3" fill="#3b2618"/>`); }
for (const L of lots) if (L.no) o.push(`<circle cx="${f1(X(L.c[1]))}" cy="${f1(Y(L.c[0]))}" r="10" fill="#1f2a44" stroke="#fff" stroke-width="1.5"/><text x="${f1(X(L.c[1]))}" y="${f1(Y(L.c[0]) + 4.5)}" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">${L.no}</text>`);
let lx = MX; for (const [k, n] of [['main', '主道店屋'], ['shop', '商店'], ['row', '連棟長屋'], ['house', '住宅'], ['lane', '巷內小屋'], ['work', '工坊'], ['villa', '宅邸'], ['named', '重要建築']]) { o.push(`<rect x="${lx}" y="${Y(0) + 30}" width="18" height="14" fill="${COL[k]}" stroke="#5a3a26" stroke-width=".7"/><text x="${lx + 24}" y="${Y(0) + 42}" font-size="13" fill="#2b2a27">${n}（${cnt[k] || 0}）</text>`); lx += 60 + n.length * 13 + 40; }
o.push(`<text x="${MX}" y="${Y(0) + 68}" font-size="13" fill="#2b2a27">平原共 ${lots.length} 棟。黑點＝正面。屋後淺色塊＝有界牆的後院。面積比：房屋 ${pct(ar[4])}%、道路 ${pct(ar[1])}%、公共空間與綠地水面 ${pct(ar[2])}%、後院 ${pct(ar[6])}%。</text></svg>`);
fs.writeFileSync(path.join(HERE, 'M24_CITY_PLAN_05.svg'), o.join('\n'));
