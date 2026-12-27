// AI-assisted（Claude Code，claude-fable-5-2）· 第 38 層平原城區規劃稿 v0.3（整個平原）產生器。human_reviewed: false
// 用法：node M24_CITY_PLAN_03.gen.mjs <層主的規劃板草稿.json> <現況資料 plan.json（可省略）>  → 同資料夾輸出 M24_CITY_PLAN_03.svg（東半邊沒有草稿，分區由本檔 zoneE 決定；引水道改成地面水渠）
// 做法：層主草稿的格子當「分區圖」（哪裡是住宅、長屋、商店、公共空間、綠地、水、重要建築），道路照草稿的網格重畫成略帶彎折的線，
//       房子一律「沿街面連續排」（先主道、再街、再巷），街區中間剩下的地是後院，不是空地。固定種子 2438，可重出。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const draft = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const cur = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : null;
let seed = 2438; const R = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * R();

// ---------------------------------------------------------------- 草稿分區
const CELL = 4, COLS = 125, ROWS = 63, Z = new Uint8Array(COLS * ROWS);
draft.rows.forEach((o, r) => { let c = 0; for (const [k, n] of o) { for (let i = 0; i < n; i++) Z[r * COLS + c + i] = k; c += n; } });
const M13R = [166, 229, 134, 230]; // 工坊街（已認可，整塊保留）
const zoneE = (u, v) => { if (Math.hypot(u - 124, v - 60) < 36 || (u > 104 && u < 128 && v < 60) || (u > 56 && u < 116 && Math.abs((v - 34) - (u - 62) * 0.42) < 12)) return 7; const du = Math.max(M13R[0] - u, 0, u - M13R[1]), dv = Math.max(M13R[2] - v, 0, v - M13R[3]); if (Math.hypot(du, dv) < 26 || (u > 126 && u < 160 && Math.abs((v - 72) - (u - 130) * 3.3) < 14)) return 8; if (v > 236 || u < 9 || u > 243) return 5; return 0; };
const zone = (u, v) => { if (v > 16.5) return zoneE(u, v); const c = Math.floor((v + 250) / CELL), r = Math.floor(u / CELL); return c < 0 || c >= COLS || r < 0 || r >= ROWS || v > -16.5 ? 0 : Z[r * COLS + c]; };
const VE = 12.3; // 主道建築線（主道半寬 8 m＋綠帶 4 m）

// ---------------------------------------------------------------- 道路（[名稱, 等級, 半寬, 控制點 [u,v], 可排屋的側別]）
const smooth = (P, k = 6) => { if (P.length < 3) return P.map((p) => p.slice()); const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } } out.push(P[P.length - 1].slice()); return out; };
const ST = [
  ['主道', 1, 8, [[0, 0], [250, 0]], 'both'],
  ['南街', 2, 3.2, [[12, -246], [11, -200], [13, -150], [10.5, -102], [12, -60], [12, -34]], 'both'],
  ['宅邸南街', 2, 3.2, [[63, -246], [65, -198], [62.5, -150], [65, -102], [63, -56], [64, -12]], 'both'],
  ['井亭街', 2, 3.2, [[117, -198], [114.5, -150], [117, -118], [115, -100], [116.5, -56], [115, -12]], 'both'],
  ['中街', 2, 2.6, [[157, -246], [159, -221], [156.5, -198], [159, -150], [157, -102], [158.5, -58], [157, -12]], 'both'],
  ['水岸街', 2, 3.2, [[199, -246], [201, -198], [198.5, -150], [201, -102], [199, -56], [200, -12]], 'both'],
  ['洞前橫街', 2, 3.2, [[240, -186], [238.5, -150], [241, -102], [239, -60], [240, -24]], 'both'],
  ['西一街', 2, 3.2, [[9, -198], [38, -200], [64, -197], [90, -199], [116, -197.5], [138, -199.5], [156, -198]], 'both'],
  ['西一街北段', 2, 2.6, [[158, -221], [178, -219], [199, -221]], 'both'],
  ['西二街', 2, 3.2, [[116, -149], [137, -151], [158, -149], [180, -151.5], [199, -150]], 'both'],
  ['西三街', 2, 3.2, [[10, -102], [38, -104], [64, -101.5], [90, -103], [116, -100], [137, -102], [158, -100.5], [180, -103], [200, -102]], 'both'],
  ['引水道街', 2, 2.6, [[203, -199], [180, -182], [158, -166.5], [137, -151], [118, -137.5]], 'both'],
  ['城牆內巷', 3, 1.6, [[14, -239.5], [60, -240.5], [110, -239.5], [155, -240.5], [197, -239.5]], 'both'],
  ['南區後巷西', 3, 1.6, [[38.5, -237], [37, -202]], 'both'], ['南區後巷中', 3, 1.6, [[38, -195], [39.5, -150], [37, -106]], 'both'],
  ['南區橫巷', 3, 1.6, [[15, -150], [38, -149], [61, -151]], 'both'],
  ['西北小巷', 3, 1.6, [[121, -237], [119.5, -201]], 'both'],
  ['東巷一', 3, 1.6, [[67, -57], [90, -59], [113, -57]], 'both'], ['東巷二', 3, 1.6, [[119, -86], [137, -88], [155, -86]], 'both'],
  ['東巷三', 3, 1.6, [[160.5, -56], [180, -58], [197, -56]], 'both'], ['東巷四', 3, 1.6, [[203, -59], [220, -57], [237, -59]], 'both'],
  ['西二街北巷', 3, 1.6, [[202, -150], [220, -151.5], [236, -150]], 'both'], ['西三街北巷', 3, 1.6, [[203, -102], [220, -100.5], [238, -102]], 'both'],
  // ---- 東半邊
  ['南街東段', 2, 3.2, [[12, 34], [11, 60], [13, 104], [10.5, 152], [12, 200], [12, 246]], 'both'],
  ['東橫街', 2, 3.2, [[64, 12], [63, 56], [65, 104], [62.5, 152], [65, 200], [63, 246]], 'both'],
  ['市場街', 2, 3.2, [[115, 12], [117, 40], [123, 60], [117, 104], [115, 152], [117, 200], [115, 246]], 'both'],
  ['中街東段', 2, 2.6, [[157, 12], [158.5, 56], [157, 104], [159, 152], [157, 200], [158, 246]], 'both'],
  ['水岸街東段', 2, 3.2, [[200, 12], [199, 56], [201, 104], [200, 128]], 'both'],
  ['洞前橫街東段', 2, 3.2, [[240, 24], [239, 60], [241, 104], [239.5, 150], [240, 176], [239, 212]], 'both'],
  ['東一街', 2, 3.2, [[10, 56], [38, 58], [64, 55.5], [90, 57], [124, 60], [158, 57], [180, 58.5], [200, 56], [220, 57.5], [239, 56]], 'both'],
  ['東二街', 2, 3.2, [[10, 104], [38, 102], [64, 104.5], [90, 102.5], [116, 104], [137, 102], [158, 104], [180, 102], [200, 104], [220, 102.5], [240, 104]], 'both'],
  ['東三街', 2, 3.2, [[10, 152], [38, 150], [64, 152.5], [90, 150.5], [116, 152], [137, 150], [157, 152]], 'both'],
  ['東四街', 2, 2.6, [[10, 200], [38, 202], [64, 199.5], [90, 201], [116, 199], [137, 201], [157, 200]], 'both'],
  ['車馬斜街', 2, 2.6, [[62, 36], [80, 45], [98, 52], [112, 56.5]], 'both'],
  ['工匠斜街', 2, 2.6, [[130, 72], [140, 100], [149, 130], [156, 160]], 'both'],
  ['工坊西巷', 3, 1.8, [[160, 129.5], [180, 130.5], [200, 129], [220, 130.5], [238, 129.5]], 'both'],
  ['工坊南口', 3, 1.8, [[158.5, 175.5], [166, 175.5]], 'none'], ['工坊北口', 3, 1.8, [[229, 175.5], [239.5, 175.5]], 'none'],
  ['東城牆內巷', 3, 1.6, [[14, 239.5], [60, 240.5], [110, 239.5], [156, 240.5]], 'both'], ['工坊東巷', 3, 1.6, [[160, 235], [200, 236], [236, 235]], 'both'],
  ['東南後巷一', 3, 1.6, [[38, 62], [39, 99]], 'both'], ['東南後巷二', 3, 1.6, [[38, 108], [37, 147]], 'both'], ['東南後巷三', 3, 1.6, [[38, 156], [39, 196]], 'both'], ['東南後巷四', 3, 1.6, [[38, 204], [37, 236]], 'both'],
].map(([name, rank, hw, P, side]) => ({ name, rank, hw, P: smooth(P), side }));
// 水渠（取代高架引水道）：[是否露天, 折線]。露天段貼著路邊，其餘走暗渠
const CANAL = [[true, [[206, -204], [180, -186], [158, -170.5], [137, -155], [119, -142]]], [false, [[119, -142], [119.5, -106], [100, -107], [64, -105.5]]], [true, [[64, -105.5], [50, -106.5], [44, -98], [42, -88]]], [false, [[119.5, -106], [120, -60], [119, -14], [119, 14]]], [true, [[119, 14], [121, 40], [128, 52]]], [false, [[100, -107], [92, -150], [86.5, -151]]], [false, [[128, 52], [121, 80], [119.5, 150]]], [true, [[119.5, 150], [113, 160], [101, 166]]]];
const SQ = [{ n: '井亭小廣場', c: [115, -100], rad: 13 }, { n: '樹蔭小廣場', c: [200, -150], rad: 9 }, { n: '洞前廣場', c: [234, 0], rad: 20 }, { n: '市場廣場', c: [124, 60], rad: 17 }, { n: '工坊前小廣場', c: [200, 124], rad: 8 }];

// ---------------------------------------------------------------- 佔用格（0.5 m）
const G = 0.5, NU = 504, NV = 1000, OCC = new Uint8Array(NU * NV); // 1 路 2 公共／綠／水 3 固定物 4 房屋 5 界外
const gi = (u, v) => { const a = Math.floor(u / G), b = Math.floor((v + 250) / G); return a < 0 || a >= NU || b < 0 || b >= NV ? -1 : a * NV + b; };
const segD = (u, v, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / l)); return Math.hypot(u - a[0] - t * x, v - a[1] - t * y); };
const stampLine = (P, hw, val) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; for (let u = Math.min(a[0], b[0]) - hw; u <= Math.max(a[0], b[0]) + hw; u += G) for (let v = Math.min(a[1], b[1]) - hw; v <= Math.max(a[1], b[1]) + hw; v += G) if (segD(u, v, a, b) <= hw) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = val; } } };
for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) { const u = a * G + G / 2, v = b * G - 250 + G / 2, z = zone(u, v); let o = 0; if (u < 0.6 || u > 249.4 || Math.abs(v) > 249.4 || Math.abs(v) < VE || (u > 236 && v < -198) || (u > 238 && v > 218)) o = 5; else if (v > 16 && u >= M13R[0] && u <= M13R[1] && v >= M13R[2] && v <= M13R[3]) o = 3; else if (v > 16) o = 0; else if (z === 10 || z === 11 || z === 12) o = 2; else if (z === 6 || z === 9) o = 3; OCC[a * NV + b] = o; }
for (const s of ST) stampLine(s.P, s.hw + 0.25, 1);
for (const q of SQ) for (let u = q.c[0] - q.rad; u <= q.c[0] + q.rad; u += G) for (let v = q.c[1] - q.rad; v <= q.c[1] + q.rad; v += G) if (Math.hypot(u - q.c[0], v - q.c[1]) <= q.rad) { const k = gi(u, v); if (k >= 0 && OCC[k] !== 5) OCC[k] = 2; }
for (let u = 5; u <= 62; u += G) for (let v = -34; v <= 34; v += G) { const k = gi(u, v); if (k >= 0 && OCC[k] !== 5) OCC[k] = 2; } // 城門廣場
// 東半邊的公共綠地（層主 2026-12-26 指定：10 號右側、13 號上方的街區做公園與水池；另加兩塊小綠地）
const EGREEN = [{ n: '東區公園', r: [68.5, 111.5, 156, 196], pond: [80, 100, 164, 188] }, { n: '小綠地', r: [170, 188, 70, 90] }, { n: '小綠地', r: [20, 32, 114, 140] }];
for (const e of EGREEN) for (let u = e.r[0]; u <= e.r[1]; u += G) for (let v = e.r[2]; v <= e.r[3]; v += G) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = 2; }
const rectPts = (L, shrink = 0) => { const [cu, cv] = L.c, [tu, tv] = L.t, w = L.w / 2 - shrink, d = L.d / 2 - shrink, out = []; for (let a = -w; a <= w + 1e-6; a += 0.45) for (let b = -d; b <= d + 1e-6; b += 0.45) out.push([cu + a * tu - b * tv, cv + a * tv + b * tu]); return out; };
const free = (L, allow3 = false) => { for (const [u, v] of rectPts(L, 0.3)) { const k = gi(u, v); if (k < 0) return false; const o = OCC[k]; if (o && !(allow3 && o === 3)) return false; } return true; };
const stamp = (L, val = 4) => { for (const [u, v] of rectPts(L, 0.15)) { const k = gi(u, v); if (k >= 0) OCC[k] = val; } };

// ---------------------------------------------------------------- 重要建築（草稿紅色塊→逐塊外框）與富人區（自訂）
const lots = [], named = [];
{ const seen = new Uint8Array(COLS * ROWS); for (let r = 0; r < ROWS; r++) for (let c = 0; c < 59; c++) { if (Z[r * COLS + c] !== 9 || seen[r * COLS + c]) continue; let c0 = c, c1 = c, r0 = r, r1 = r; const st = [[c, r]]; seen[r * COLS + c] = 1; while (st.length) { const [x, y] = st.pop(); c0 = Math.min(c0, x); c1 = Math.max(c1, x); r0 = Math.min(r0, y); r1 = Math.max(r1, y); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < 59 && Y >= 0 && Y < ROWS && Z[Y * COLS + X] === 9 && !seen[Y * COLS + X]) { seen[Y * COLS + X] = 1; st.push([X, Y]); } } }
  named.push({ c: [(r0 + r1 + 1) * 2, -250 + (c0 + c1 + 1) * 2], t: [0, 1], w: (c1 - c0 + 1) * 4 - 2.4, d: (r1 - r0 + 1) * 4 - 2.4, type: 'named' }); } }
for (const [u, v, w, d] of [[141, 26, 12, 20], [124, 88, 16, 14], [86, 124, 18, 13], [212, 100, 12, 20], [40, 178, 13, 16]]) named.push({ c: [u, v], t: [0, 1], w, d, type: 'named' }); // 東半邊預留的重要建築位置
named.sort((a, b) => b.c[0] - a.c[0] || a.c[1] - b.c[1]); named.forEach((L, i) => { L.no = i + 1; lots.push(L); });
// 富人區：井亭街、宅邸南街、西一街、西三街之間。中央庭園＋噴水池，四棟宅邸＋一棟大宅，引水道從東側庭園上方跨過
const RICH = { u0: 68, u1: 112, v0: -194, v1: -106, garden: [72, 97, -168, -132] };
const villa = (cu, cv, w, d, tag) => ({ c: [cu, cv], t: [0, 1], w, d, type: 'villa', tag });
const VILLAS = [villa(81, -181, 18, 15, '宅邸'), villa(81, -119, 18, 15, '宅邸'), villa(104.5, -182, 20, 12, '宅邸'), villa(104.5, -118, 20, 12, '宅邸'), villa(105, -150, 30, 11, '大宅')];
for (const L of VILLAS) lots.push(L);
for (const L of lots) stamp(L, 3);
for (let u = RICH.u0; u <= RICH.u1; u += G) for (let v = RICH.v0; v <= RICH.v1; v += G) { const k = gi(u, v); if (k >= 0 && !OCC[k]) OCC[k] = 3; } // 宅邸庭園不排一般屋

// ---------------------------------------------------------------- 沿街排屋
const TYPES = {
  main: { w: [7.5, 9], d: [13, 11, 9], set: [0, 0], snap: 0.5 },
  shop: { w: [6, 8], d: [12, 10, 8], set: [0, 0], snap: 0.5 },
  row: { w: [5.5, 5.5], d: [10, 8.5, 7], set: [0, 0], snap: 0.5 },
  work: { w: [10, 12], d: [12, 10], set: [0, 0.5], snap: 1 },
  house: { w: [6.5, 9.5], d: [10.5, 9, 7.5, 6.5], set: [0, 0.9], snap: 0.5 },
  lane: { w: [5.5, 7.5], d: [8, 7, 6], set: [0, 0.5], snap: 0.5 },
};
const typeAt = (s, u, v) => { if (s.rank === 1) return 'main'; const z = zone(u, v); if (z === 5) return 'row'; if (z === 7) return 'shop'; if (z === 8) return 'work'; return s.rank === 3 ? 'lane' : 'house'; };
const along = (P) => { const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { len: cum[cum.length - 1], at: (s) => { let i = 1; while (i < P.length - 1 && cum[i] < s) i++; const a = P[i - 1], b = P[i], l = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - cum[i - 1]) / l)), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], t: [x, y] }; } }; };
let gaps = 0;
for (const rank of [1, 2, 3]) for (const s of ST) {
  if (s.rank !== rank || s.side === 'none') continue; const A = along(s.P);
  for (const sg of [1, -1]) {
    if ((s.side === 'L' && sg < 0) || (s.side === 'R' && sg > 0)) continue;
    let pos = 0, prev = null, prevEnd = -99;
    const tryAt = (p0, w, T, ty, set) => { const q = A.at(p0 + w / 2), n = [-q.t[1] * sg, q.t[0] * sg]; for (const extra of [0, 4.3]) for (const d of T.d) { const off = s.hw + (s.rank === 1 ? 4.3 : 0.3) + set + extra + d / 2, L = { c: [q.p[0] + n[0] * off, q.p[1] + n[1] * off], t: q.t, w, d, type: ty, front: n.map((x) => -x), s0: p0, off }; if (free(L)) return L; } return null; };
    while (pos < A.len - 4) {
      const q0 = A.at(pos + 4), n0 = [-q0.t[1] * sg, q0.t[0] * sg], ty = typeAt(s, q0.p[0] + n0[0] * (s.hw + 6), q0.p[1] + n0[1] * (s.hw + 6)), T = TYPES[ty];
      const w0 = Math.round(rr(T.w[0], T.w[1]) / T.snap) * T.snap, set = rr(T.set[0], T.set[1]); let L = null;
      for (const w of [w0, Math.max(4.5, w0 - 1.5), 4.5]) { if (pos + w > A.len) continue; L = tryAt(pos, w, T, ty, set); if (L) break; }
      if (!L) { pos += 0.5; continue; }
      // 和上一棟之間若只差一小段，把上一棟加寬補滿（不留畸零縫）
      const gap = pos - prevEnd; if (prev && gap > 0.2 && gap < 4.4) { const w2 = prev.w + gap, q = A.at(prev.s0 + w2 / 2), n = [-q.t[1] * sg, q.t[0] * sg], E = { ...prev, c: [q.p[0] + n[0] * prev.off, q.p[1] + n[1] * prev.off], t: q.t, w: w2 }, piece = { ...E, w: gap, c: (() => { const qq = A.at(prevEnd + gap / 2); return [qq.p[0] + n[0] * prev.off, qq.p[1] + n[1] * prev.off]; })() }; if (free(piece)) { Object.assign(prev, { c: E.c, t: E.t, w: w2 }); stamp(prev); } else gaps++; } else if (prev && gap >= 4.4) gaps++;
      stamp(L); lots.push(L); prev = L; pos += L.w; prevEnd = pos;
    }
  }
}

// ---------------------------------------------------------------- 統計
const cnt = {}; for (const L of lots) cnt[L.type] = (cnt[L.type] || 0) + 1;
let land = 0, built = 0, road = 0, pub = 0; for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) { const o = OCC[a * NV + b]; if (o === 5) continue; land++; if (o === 4) built++; else if (o === 1) road++; else if (o === 2) pub++; }
const pct = (x) => Math.round(x / land * 100);
console.log('棟數', lots.length, JSON.stringify(cnt), '重要建築', named.length, '沿街中斷處', gaps);
console.log(`面積比：房屋 ${pct(built)}%、道路 ${pct(road)}%、公共空間與綠地水面 ${pct(pub)}%、後院與宅邸庭園等 ${100 - pct(built) - pct(road) - pct(pub)}%`);

// ---------------------------------------------------------------- SVG
const K = 3, MX = 20, MY = 64, W = 500 * K + MX * 2, H = 252 * K + MY + 150;
const X = (v) => MX + (v + 250) * K, Y = (u) => MY + (252 - u) * K, f1 = (x) => x.toFixed(1);
const poly = (P) => P.map((p) => `${f1(X(p[1]))},${f1(Y(p[0]))}`).join(' ');
const corners = (L, grow = 0) => { const [cu, cv] = L.c, [tu, tv] = L.t, w = L.w / 2 + grow, d = L.d / 2 + grow; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [cu + a * tu - b * tv, cv + a * tv + b * tu]); };
const COL = { main: '#c9663a', shop: '#e0b23a', row: '#b5562f', work: '#7d7468', house: '#d98a5f', lane: '#e0a07c', named: '#c23b4a', villa: '#8e6bb0' };
const o = [];
o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="'Microsoft JhengHei','PingFang TC',sans-serif">`);
o.push(`<rect width="${W}" height="${H}" fill="#f3efe6"/>`);
o.push(`<text x="${MX}" y="26" font-size="20" font-weight="bold" fill="#2b2a27">第 38 層｜平原城區規劃稿 v0.3（整個平原）</text>`);
o.push(`<text x="${MX}" y="48" font-size="13" fill="#6f6a60">西半邊依層主規劃板草稿；東半邊由 Claude 依同一套規則先排（工坊街保留）。引水道改成水渠。未經人工審閱。</text>`);
o.push(`<rect x="${X(-250)}" y="${Y(252)}" width="${500 * K}" height="${252 * K}" fill="#dfe2c6"/>`); // 後院底色
// 分區底：公共、綠地、水
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const z = Z[r * COLS + c]; if (c > 58) continue; const col = z === 10 ? '#f6f1e2' : z === 11 ? '#9cc777' : z === 12 ? '#7fc4dc' : null; if (col) o.push(`<rect x="${X(-250 + c * 4)}" y="${Y(r * 4 + 4)}" width="${4 * K + 0.6}" height="${4 * K + 0.6}" fill="${col}"/>`); }
// 富人區庭園
o.push(`<rect x="${X(RICH.v0)}" y="${Y(RICH.u1)}" width="${(RICH.v1 - RICH.v0) * K}" height="${(RICH.u1 - RICH.u0) * K}" fill="#cfe0b4" stroke="#6b5a8a" stroke-width="2" stroke-dasharray="7 4"/>`);
{ const g = RICH.garden; o.push(`<rect x="${X(g[2])}" y="${Y(g[1])}" width="${(g[3] - g[2]) * K}" height="${(g[1] - g[0]) * K}" fill="#9cc777" stroke="#f6f1e2" stroke-width="5"/>`, `<circle cx="${X((g[2] + g[3]) / 2)}" cy="${Y((g[0] + g[1]) / 2)}" r="${5 * K}" fill="#7fc4dc" stroke="#f6f1e2" stroke-width="3"/>`, `<rect x="${X(-154)}" y="${Y(72)}" width="${8 * K}" height="${5 * K}" fill="#f6f1e2"/>`); }
for (const e of EGREEN) { o.push(`<rect x="${X(e.r[2])}" y="${Y(e.r[1])}" width="${(e.r[3] - e.r[2]) * K}" height="${(e.r[1] - e.r[0]) * K}" fill="#9cc777"/>`); if (e.pond) { const q = e.pond; o.push(`<rect x="${X(q[2] - 3)}" y="${Y(q[1] + 3)}" width="${(q[3] - q[2] + 6) * K}" height="${(q[1] - q[0] + 6) * K}" rx="12" fill="#f6f1e2"/>`, `<rect x="${X(q[2])}" y="${Y(q[1])}" width="${(q[3] - q[2]) * K}" height="${(q[1] - q[0]) * K}" rx="10" fill="#7fc4dc"/>`); } }
// 主道綠帶
for (const v of [-12, 8]) o.push(`<rect x="${X(v)}" y="${Y(250)}" width="${4 * K}" height="${(250 - 61) * K}" fill="#9cc777"/>`);
// 道路
for (const s of [...ST].sort((a, b) => b.rank - a.rank)) o.push(`<polyline points="${poly(s.P)}" fill="none" stroke="${s.rank === 1 ? '#f1e7c9' : s.rank === 2 ? '#d9c9a3' : '#c4b38e'}" stroke-width="${f1(s.hw * 2 * K)}" stroke-linecap="${s.rank === 1 ? 'butt' : 'round'}" stroke-linejoin="round"/>`);
for (const q of SQ) o.push(`<circle cx="${X(q.c[1])}" cy="${Y(q.c[0])}" r="${q.rad * K}" fill="#f6f1e2" stroke="#b9a77c"/>`);
o.push(`<rect x="${X(-33)}" y="${Y(61)}" width="${66 * K}" height="${54 * K}" fill="#f6f1e2" stroke="#b9a77c"/>`);
o.push(`<rect x="${X(M13R[2])}" y="${Y(M13R[1])}" width="${(M13R[3] - M13R[2]) * K}" height="${(M13R[1] - M13R[0]) * K}" fill="#b9c0c8" stroke="#39424e" stroke-width="2"/>`, `<rect x="${X(-250)}" y="${Y(250)}" width="${52 * K}" height="${14 * K}" fill="#a9a294"/>`, `<rect x="${X(218)}" y="${Y(250)}" width="${32 * K}" height="${12 * K}" fill="#a9a294"/>`);
// 房屋
for (const L of lots) { o.push(`<polygon points="${poly(corners(L))}" fill="${COL[L.type]}" stroke="#5a3a26" stroke-width=".7"/>`); if (L.front && L.type !== 'named') { const m = [L.c[0] + L.front[0] * (L.d / 2 - 0.7), L.c[1] + L.front[1] * (L.d / 2 - 0.7)]; o.push(`<circle cx="${f1(X(m[1]))}" cy="${f1(Y(m[0]))}" r="1.3" fill="#3b2618"/>`); } }
// 水渠
for (const [open, P] of CANAL) o.push(open ? `<polyline points="${poly(P)}" fill="none" stroke="#2a8fc0" stroke-width="5" stroke-linecap="round"/>` : `<polyline points="${poly(P)}" fill="none" stroke="#2a8fc0" stroke-width="2" stroke-dasharray="3 6" opacity=".8"/>`);
// 文字
const label = (u, v, t, size = 13, col = '#2b2a27', bg = true) => { const w = t.length * size * 1.02 + 8; return (bg ? `<rect x="${f1(X(v) - w / 2)}" y="${f1(Y(u) - size * 0.85)}" width="${f1(w)}" height="${size + 6}" rx="3" fill="rgba(255,255,255,.82)"/>` : '') + `<text x="${f1(X(v))}" y="${f1(Y(u) + size * 0.3)}" font-size="${size}" fill="${col}" text-anchor="middle">${t}</text>`; };
o.push(label(228, -218, '主蓄水池・親水廣場', 14), label(86, -151, '富人區庭園', 12), label(34, -56, '第二蓄水池', 13), label(115, -100, '井亭', 12), label(30, 0, '城門廣場', 14), label(234, 0, '洞前廣場', 13), label(150, 0, '主道 16 m＋兩側綠帶', 13), label(172, -190, '水渠斜街', 12, '#0f5f5f'), label(132, -58, '街區小公園', 12), label(124, 60, '市場', 13), label(90, 176, '東區公園・水池', 13), label(197, 182, '工坊街（已認可，保留）', 14), label(86, 40, '車馬斜街', 11, '#5b4a2a', false), label(143, 108, '工匠斜街', 11, '#5b4a2a', false));
for (const [n, u, v] of [['南街', 12, -160], ['宅邸南街', 64, -160], ['井亭街', 116, -60], ['中街', 158, -125], ['水岸街', 200, -125], ['洞前橫街', 240, -125], ['南街', 12, 130], ['東橫街', 64, 130], ['市場街', 116, 130], ['中街', 158, 80]]) o.push(label(u, v, n, 11, '#5b4a2a', false));
for (const L of named) o.push(`<circle cx="${f1(X(L.c[1]))}" cy="${f1(Y(L.c[0]))}" r="10" fill="#1f2a44" stroke="#fff" stroke-width="1.5"/><text x="${f1(X(L.c[1]))}" y="${f1(Y(L.c[0]) + 4.5)}" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">${L.no}</text>`);
o.push(`<rect x="${X(-250)}" y="${Y(252)}" width="${500 * K}" height="${252 * K}" fill="none" stroke="#5b4a2a" stroke-width="3"/>`);
o.push(`<rect x="${X(-60)}" y="${Y(252) - 4}" width="${120 * K}" height="8" fill="#5b4a2a"/><text x="${X(64)}" y="${Y(252) - 7}" font-size="12" fill="#5b4a2a">▲ 洞口（山洞區不動）</text>`);
o.push(`<rect x="${X(-5)}" y="${Y(0) - 6}" width="${10 * K}" height="12" fill="#1f2a44"/><text x="${X(0)}" y="${Y(0) + 22}" font-size="12" fill="#1f2a44" text-anchor="middle">外城門</text>`);
// 圖例與數字
const LY = Y(0) + 44; let lx = MX;
for (const [k, n] of [['main', '主道店屋（整齊、三層）'], ['shop', '商店／住商混合'], ['row', '連棟長屋'], ['house', '一般住宅'], ['lane', '巷內小屋'], ['work', '工坊'], ['villa', '富人區宅邸'], ['named', '重要建築（編號待命名）']]) { o.push(`<rect x="${lx}" y="${LY}" width="18" height="14" fill="${COL[k]}" stroke="#5a3a26" stroke-width=".7"/><text x="${lx + 24}" y="${LY + 12}" font-size="13" fill="#2b2a27">${n}（${cnt[k] || 0}）</text>`); lx += 44 + (n.length + 4) * 13.5; }
o.push(`<rect x="${MX}" y="${LY + 26}" width="18" height="14" fill="#dfe2c6" stroke="#9a9a7a"/><text x="${MX + 24}" y="${LY + 38}" font-size="13">後院／菜園（街區中間，不是空地）</text>`, `<circle cx="${MX + 300}" cy="${LY + 33}" r="2.2" fill="#3b2618"/><text x="${MX + 310}" y="${LY + 38}" font-size="13">黑點＝門朝哪條街</text>`, `<line x1="${MX + 470}" y1="${LY + 33}" x2="${MX + 520}" y2="${LY + 33}" stroke="#2a8fc0" stroke-width="5"/><text x="${MX + 528}" y="${LY + 38}" font-size="13">露天水渠</text>`, `<line x1="${MX + 620}" y1="${LY + 33}" x2="${MX + 670}" y2="${LY + 33}" stroke="#2a8fc0" stroke-width="2" stroke-dasharray="3 6"/><text x="${MX + 678}" y="${LY + 38}" font-size="13">暗渠（地面看不到）</text>`);
o.push(`<text x="${MX}" y="${LY + 66}" font-size="13" fill="#2b2a27">平原共 ${lots.length} 棟（現況 577）。面積比：房屋 ${pct(built)}%、道路 ${pct(road)}%、公共空間與綠地水面 ${pct(pub)}%、其餘為後院與宅邸庭園。比例尺：</text>`);
o.push(`<line x1="${MX + 760}" y1="${LY + 61}" x2="${MX + 760 + 50 * K}" y2="${LY + 61}" stroke="#2b2a27" stroke-width="3"/><text x="${MX + 770 + 50 * K}" y="${LY + 66}" font-size="13">50 m</text>`);
o.push('</svg>');
fs.writeFileSync(path.join(HERE, 'M24_CITY_PLAN_03.svg'), o.join('\n'));
fs.writeFileSync(path.join(HERE, 'M24_CITY_PLAN_03.lots.json'), JSON.stringify({ human_reviewed: false, note: '規劃稿 v0.3 的地塊（城軸 u,v；t＝沿街方向；w 面寬 d 進深）。尚未做進遊戲。', streets: ST.map((s) => ({ name: s.name, rank: s.rank, hw: s.hw, P: s.P.map((p) => p.map((x) => +x.toFixed(1))) })), lots: lots.map((L) => ({ c: L.c.map((x) => +x.toFixed(1)), t: L.t.map((x) => +x.toFixed(3)), w: L.w, d: L.d, type: L.type, no: L.no, tag: L.tag })) }));
