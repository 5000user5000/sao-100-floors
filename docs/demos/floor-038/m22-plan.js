// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M22 城外規劃的唯一資料檔（不依賴 three，Node 可載入）。human_reviewed: false
// 第 1 段是層主核可的 v0.3（floors/floor-038/M22_OUTSKIRTS_PLAN_03.gen.mjs）的資料邏輯：座標、種子 38（田塊與建物）、亂數取用順序都照搬，樹存種子 3803 的結果，
//   m22-verify 會拿它和 m22-plan-03.svg（定案稿 M22_OUTSKIRTS_PLAN_03.svg 的副本） 逐點比對。要改規劃請先改定案稿。
// 第 2 段起把圖上的記號變成可以走進去的東西：建物的大小與朝向、田界、樹位、擺設、碰撞。圖上的建物是點，實際有長寬，所以會就近挪開道路（位移記在 b.moved）。
import { buildRules } from './m21-rules.js';

export const BOX = [-3010, -1500, -1010, 300]; // 規劃範圍（x0, x1, n0, n1）
export const TYPES = ['veg', 'orch', 'vine', 'wheat', 'hay', 'past', 'fallow', 'wood'];
export const TNAME = { veg: '菜圃', orch: '果園', vine: '葡萄架', wheat: '麥田', hay: '牧草地', past: '牧場', fallow: '休耕地', wood: '薪炭林' };
export const LANE_HW = { 1: 1.7, 2: 1.4, 3: 1.1 };
const TAU = Math.PI * 2;
const stream = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const smooth = (P, k = 6) => { if (P.length < 3) return P; const out = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3), 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); } } out.push(P[P.length - 1]); return out; };
const dSeg = (p, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l)); return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy); };
const dPoly = (p, P) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) m = Math.min(m, dSeg(p, P[i], P[i + 1])); return m; };
export const inPoly = (x, n, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > n) !== (P[j][1] > n) && x < (P[j][0] - P[i][0]) * (n - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

const LANES0 = [
  ['城南農路', 1, [[-2558, -229], [-2572, -300], [-2600, -390], [-2590, -480], [-2640, -570], [-2700, -650], [-2760, -760], [-2800, -860]]],
  ['西丘腳林道', 2, [[-2600, -390], [-2655, -405], [-2690, -455], [-2700, -500]]],
  ['', 2, [[-2590, -480], [-2525, -528], [-2460, -600], [-2425, -700], [-2390, -800], [-2380, -880]]],
  ['', 3, [[-2640, -570], [-2580, -610], [-2540, -680], [-2545, -760]]],
  ['', 3, [[-2700, -650], [-2790, -640], [-2870, -670], [-2930, -720]]],
  ['中農路', 1, [[-2440, -265], [-2432, -330], [-2400, -400], [-2412, -480], [-2362, -560], [-2330, -650], [-2272, -740], [-2240, -805]]],
  ['', 2, [[-2400, -400], [-2330, -412], [-2262, -440], [-2205, -432], [-2150, -470]]],
  ['', 3, [[-2412, -480], [-2470, -500], [-2500, -470]]],
  ['', 3, [[-2330, -650], [-2260, -640], [-2200, -670], [-2150, -650]]],
  ['果園小路', 2, [[-2316, -276], [-2332, -232], [-2355, -195], [-2370, -150]]],
  ['岔口南路', 1, [[-2100, -330], [-2112, -400], [-2082, -470], [-2100, -560], [-2052, -640], [-2020, -715]]],
  ['', 2, [[-2082, -470], [-2005, -482], [-1935, -520], [-1885, -580]]],
  ['', 3, [[-2100, -560], [-2160, -575], [-2200, -560]]],
  ['東坡林道', 2, [[-1928, -239], [-1962, -182], [-2000, -122], [-2022, -66]]],
  ['', 3, [[-1773, -121], [-1722, -182], [-1668, -236]]],
  ['葡萄坡小路', 2, [[-2416, -162], [-2402, -110], [-2372, -62], [-2332, -22], [-2302, 36]]],
  ['牆外菜圃路', 2, [[-2496, -52], [-2462, -8], [-2422, 50], [-2386, 104]]],
  ['', 3, [[-2372, -62], [-2420, -40], [-2440, -12]]],
  ['驛馬場路', 2, [[-2590, -117], [-2625, -140], [-2660, -175], [-2672, -225]]],
];
export const ST = { c: [-2552, -84], paddock: [[-2640, -122], [-2602, -98], [-2586, -142], [-2624, -166]], ring: [-2652, -196], ringR: [24, 15] };
export const FORE = { c: [-2512, -48], r: 26 };
const CYP = [[-2538, -128], [-2541, -118], [-2536, -108], [-2504, -92], [-2507, -82], [-2534, -58], [-2538, -48], [-2535, -38], [-2541, -30], [-2500, -40]];
const SHRINE = [-2548, -162], PILE = [-2676, -118];
const DITCH = [[-2262, 48], [-2292, -45], [-2368, -141], [-2392, -268], [-2372, -360], [-2300, -470], [-2302, -600], [-2290, -740]];

// 小樹林與單樹：定案稿以種子 3803 產生的結果直接存成數字。產生器沒有載入 m21-world，遊戲裡的山嘴地形和它略有不同，重跑會少 1 棵、移動 1 片，所以存結果而不存算式。
const GROVES = [[-1907.23,75.64,69.84,[[-1818.9,75.64],[-1818.38,93.96],[-1845.5,103.5],[-1869.98,105.83],[-1885.27,109.41],[-1900.02,110.87],[-1914.29,110.15],[-1933.51,116.06],[-1964.85,122.35],[-1987.65,111.94],[-1976.15,89.86],[-1948.91,75.64],[-1943.12,68.24],[-1954.87,54.14],[-1955.13,36.83],[-1939.29,26.36],[-1918.53,20.5],[-1895.8,19.77],[-1879.52,33],[-1879.72,53.34],[-1878.29,62.57],[-1851.43,64.13]]],[-2578.82,-806.11,59.59,[[-2549.39,-806.11],[-2557.23,-796.88],[-2553.07,-782.02],[-2546.55,-751.88],[-2554.73,-729.3],[-2572.07,-737.74],[-2583.32,-760.57],[-2589.87,-770.87],[-2598.92,-772.33],[-2607.72,-779.06],[-2615.63,-790.37],[-2626.42,-806.11],[-2631.14,-828.48],[-2617.88,-842.66],[-2597,-836.66],[-2586.73,-831.33],[-2583.04,-848.76],[-2572.36,-871.6],[-2557.88,-872.91],[-2548.48,-857.12],[-2542.92,-839.72],[-2541.72,-821.99]]],[-2115.45,-243.42,68.64,[[-2037.9,-243.42],[-2054.85,-226.58],[-2072.78,-217.47],[-2084.94,-210.11],[-2097.9,-207.06],[-2109.79,-206.23],[-2122.81,-194.9],[-2146.31,-179.45],[-2169.02,-184.91],[-2167.74,-211.61],[-2150.8,-233.59],[-2147.99,-243.41],[-2160.47,-255.92],[-2165.39,-273.78],[-2157.04,-288.82],[-2143.64,-301.81],[-2125.47,-309.33],[-2107.16,-298.01],[-2100.59,-274.21],[-2096.93,-263.64],[-2075.14,-267.93],[-2045.18,-262.95]]],[-2897.73,-909.7,58.86,[[-2851.69,-909.7],[-2863.73,-900.81],[-2872.66,-895.36],[-2869.58,-880.79],[-2870.36,-856.35],[-2887.37,-845.58],[-2905.7,-860.33],[-2912.83,-880.27],[-2919.19,-887.65],[-2931.53,-890.36],[-2941.72,-898.2],[-2949.02,-909.69],[-2957.12,-925.21],[-2954.54,-942.19],[-2933.33,-946.26],[-2910.8,-935.15],[-2901.23,-931.33],[-2891.86,-946.08],[-2872.41,-959.07],[-2855.46,-953.13],[-2849.65,-937.21],[-2848.34,-922.61]]],[-2860.34,-613.02,43.25,[[-2841.47,-613.02],[-2831.26,-604.33],[-2821.5,-587.62],[-2828.36,-575.45],[-2844.81,-578.41],[-2856.55,-586.22],[-2863.89,-587.82],[-2871.6,-587.91],[-2879,-591.09],[-2888.92,-594.32],[-2902.89,-600.3],[-2908.35,-613.01],[-2895.43,-623.5],[-2877.77,-624.42],[-2872.15,-626.89],[-2872.59,-640.33],[-2866.07,-653.6],[-2854.38,-655.19],[-2843.83,-649.83],[-2835.21,-642.54],[-2832.66,-631.13],[-2838.72,-619.48]]]];
const TREES = [[-2385.29,-725.95],[-2375.38,24.76],[-2596.77,-923.99],[-2790.29,-126.89],[-1799.88,-888.64],[-1646.85,151.02],[-2796.63,-766.62],[-2279.49,-586.16],[-1805.88,-7.04],[-1617.51,-41.24],[-2520.54,-601.64],[-2510.05,-600.58],[-2779.31,-519.96],[-2167.16,-554.39],[-2265.33,-413.43],[-2490.79,-202.98],[-2478.25,-198.26],[-2477.9,-362.48],[-2490.02,-534.91],[-2480.53,-537.95],[-2549.68,-265.82],[-2942.86,-610.28],[-2893.7,-795.53],[-2645.63,-236.59],[-2321.9,-713.61],[-2309.98,-718.35],[-1970.51,-198.16],[-2697.37,-757.52],[-2223.54,121.41],[-2527.23,-318.91],[-2311.35,-150.15],[-2302.04,-146.2],[-2633.45,-687.63],[-2623.92,-684.95],[-1869.17,-411.63],[-1747.97,-27.98],[-2355.45,175.41],[-1658.9,46.92],[-2295.74,-337.34],[-2068.16,-80.18],[-2058.88,-81.75],[-2503.36,-112.91],[-2194.24,21.4],[-2180.22,18.83],[-1708.44,-883.08],[-2712.2,-202.87],[-2701.46,-202.52]];

// ================================================================ 1. v0.3 的田塊、建物、樹（照搬）
export function plan03({ W1, W2, M8 }) {
  const gy = W2.solidY, fc = W2.fromC, g = fc(0, 0), RV = W2.RV, toC = (x, n) => { const dx = x - W2.C.x0, dn = n - W2.C.n0; return [dx * W2.C.ux + dn * W2.C.un, dx * W2.C.vx + dn * W2.C.vn]; };
  const inCity = (x, n) => { const [u, v] = toC(x, n); return u > -6 && u < 560 && Math.abs(v) < 262; };
  const rnd = stream(38), road = W2.M2PATH; let iRV = 0, b0 = 1e9; road.pts.forEach((p, i) => { const d = Math.hypot(p[0] - RV[0], p[1] - RV[1]); if (d < b0) { b0 = d; iRV = i; } });
  const mainR = road.pts.slice(iRV).map((p) => [p[0], p[1]]), EX = ['e1', 'e2', 'e13', 'e12', 'e11'].map((k) => M8.ROUTE[k].pts.map((p) => [p[0], p[1]]));
  const LANES = LANES0.map(([name, lv, P]) => { let Q = smooth(P); const k = Q.findIndex((p) => gy(p[0], p[1]) < 10.5); if (k > 0) Q = Q.slice(0, Math.max(2, k - 1)); return { name, lv, P: Q }; });
  const MILL = LANES.find((l) => l.name === '中農路').P.slice(-1)[0], ALLR = [mainR, ...EX, ...LANES.map((l) => l.P)], ST0 = [-2578, -92];
  const pick = (w) => { let t = 0; for (const k in w) t += w[k]; let r = rnd() * t; for (const k in w) { r -= w[k]; if (r <= 0) return k; } };
  const plots = [], bld = [];
  const ok = (c, r) => { if (c[0] < -2980 || c[0] > -1560 || c[1] > 280 || c[1] < -980) return false; if (inCity(c[0], c[1])) return false;
    for (const q of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const h = gy(c[0] + q[0], c[1] + q[1]); if (h < 9 || h > 70) return false; }
    for (const p of plots) if (Math.hypot(p.c[0] - c[0], p.c[1] - c[1]) < (p.r + r) * 0.92) return false;
    return !(Math.hypot(c[0] - ST0[0], c[1] - ST0[1]) < 70 || Math.hypot(c[0] + 2625, c[1] + 172) < 62 || Math.hypot(c[0] + 2512, c[1] + 48) < 48); };
  LANES.forEach((L, li) => { let acc = 0, next = 14 + rnd() * 10, side = rnd() < 0.5 ? 1 : -1;
    for (let i = 1; i < L.P.length; i++) { const a = L.P[i - 1], b = L.P[i], sl = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += sl; if (acc < next) continue; acc = 0;
      const d = Math.hypot(b[0] - g[0], b[1] - g[1]), dens = Math.max(0.18, Math.min(1, 1.18 - d / 820));
      next = (17 + rnd() * 14) / Math.max(0.42, dens); if (rnd() > dens + 0.12) { side = -side; continue; }
      for (const sd of (rnd() < dens * 0.85 ? [side, -side] : [side])) {
        const near = d < 330, mid = d < 640, w = (near ? 20 : mid ? 28 : 38) + rnd() * (near ? 14 : 20), hh = (near ? 15 : mid ? 20 : 28) + rnd() * (near ? 10 : 14);
        const tx = (b[0] - a[0]) / sl, tn = (b[1] - a[1]) / sl, nx = -tn * sd, nn = tx * sd, off = hh / 2 + 5 + rnd() * 5, c = [b[0] + nx * off, b[1] + nn * off], r = Math.hypot(w, hh) / 2 * 0.86;
        if (!ok(c, r)) continue; let bad = false; for (const R of ALLR) { if (R === L.P) continue; if (dPoly(c, R) < hh / 2 + 5) { bad = true; break; } } if (bad) continue;
        const h = gy(c[0], c[1]); let type;
        if (h > 19) type = d < 470 ? pick({ vine: 5, orch: 2, wood: 1 }) : pick({ wood: 6, past: 1.5, hay: 1 });
        else if (L.name.includes('林道')) type = pick({ wood: 5, hay: 1, past: 1 });
        else if (near) type = pick({ veg: 4, orch: 3, wheat: 1.5, hay: 0.8, past: 0.7 });
        else if (mid) type = pick({ wheat: 4, orch: 2, hay: 1.6, past: 1.8, fallow: 1.2, veg: 1 });
        else type = pick({ past: 4, wheat: 2, fallow: 2.4, hay: 1.4, wood: 1.2 });
        const sk = (rnd() - 0.5) * 0.22, cs = Math.cos(sk), sn = Math.sin(sk), ax = tx * cs - tn * sn, an = tx * sn + tn * cs, bx = -an, bn = ax;
        const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c[0] + ax * u * w / 2 * (0.92 + rnd() * 0.16) + bx * v * hh / 2, c[1] + an * u * w / 2 + bn * v * hh / 2 * (0.92 + rnd() * 0.16)]);
        plots.push({ c, r, type, P, d, ax: [ax, an], lane: li });
        if (rnd() < Math.max(0.22, Math.min(0.8, 0.86 - d / 1150)) && type !== 'fallow') { const k = rnd() < 0.5 ? -1 : 1, bp = [b[0] + nx * (4 + rnd() * 3) + tx * k * (w / 2 - 6), b[1] + nn * (4 + rnd() * 3) + tn * k * (w / 2 - 6)];
          const ind = { veg: '農', orch: '農', vine: '工', wheat: '農', hay: '牧', past: '牧', wood: '林' }[type], o = { t: [tx, tn], out: [nx, nn] }; bld.push({ p: bp, ind, type, d, ...o }); if (rnd() < Math.max(0, 0.5 - d / 900)) bld.push({ p: [bp[0] + tx * 9, bp[1] + tn * 9], ind: rnd() < 0.6 ? ind : '農', type, d, ...o, second: true }); }
      } side = -side; } });
  const HAM = [['城南聚落', [-2478, -306], [['農', -10, 0], ['農', 6, 8], ['工', 14, -6], ['農', -2, -14], ['牧', -18, -12], ['工', 22, 8]]], ['岔口聚落', [-2100, -330], [['工', -14, 10], ['工', 10, 12], ['農', 16, -8], ['牧', -10, -14]]], ['河畔', [MILL[0] - 6, MILL[1] + 10], [['工', 0, 0], ['農', -16, 10], ['林', 12, 12]]]];
  for (const [ham, c, L] of HAM) L.forEach(([ind, dx, dn], k) => bld.push({ p: [c[0] + dx, c[1] + dn], ind, ham, hk: k, d: Math.hypot(c[0] - g[0], c[1] - g[1]) }));
  { const hit = (c) => Math.hypot(c[0] - ST.c[0], c[1] - ST.c[1]) < 34 || Math.hypot(c[0] + 2613, c[1] + 132) < 40 || Math.hypot(c[0] - ST.ring[0], c[1] - ST.ring[1]) < 30;
    for (let i = plots.length - 1; i >= 0; i--) if (hit(plots[i].c)) plots.splice(i, 1); for (let i = bld.length - 1; i >= 0; i--) if (hit(bld[i].p)) bld.splice(i, 1); }
  const groves = GROVES.map(([x, n, r, P]) => ({ c: [x, n], r, P })), trees = TREES;
  let rb = W1.RIVER.pts[0], bd = 1e9; for (const p of W1.RIVER.pts) { const d = Math.hypot(p[0] + 2300, p[1] + 830); if (d < bd) { bd = d; rb = p; } }
  return { lanes: LANES, plots, bld, groves, trees, ditch: smooth([...DITCH, rb]), mainR, EX, MILL, gate: g, inCity, toC };
}

// ================================================================ 2. 變成可以走進去的東西
// 建物型錄：l＝沿正面長、d＝進深、h＝簷高、r＝屋頂升高；open＝沒有牆的棚（只有柱與存放物擋人）。全部是既有石牆／灰泥／屋瓦／木料素材拼的測試外觀。
export const CAT = {
  farm: { name: '農舍', l: 8.4, d: 6.2, h: 3.1, r: 1.7, body: 'plaster' }, farm2: { name: '農舍（帶閣樓）', l: 7.2, d: 5.8, h: 4.3, r: 1.7, body: 'plaster' }, barn: { name: '穀倉', l: 8.2, d: 6.2, h: 3.6, r: 2.1, body: 'stone' }, shed: { name: '工具棚', l: 4.8, d: 3.6, h: 2.3, r: 0.8, body: 'wood', lean: true },
  herd: { name: '牧人小屋', l: 5.8, d: 4.6, h: 2.5, r: 1.4, body: 'stone' }, hay: { name: '草料棚', l: 6.4, d: 4.6, h: 2.9, r: 1.5, open: true, fill: 'hay' }, byre: { name: '畜舍', l: 8.4, d: 5, h: 2.5, r: 1.3, body: 'stone', front: 'stall' },
  hut: { name: '伐木工寮', l: 6, d: 4.8, h: 2.6, r: 1.6, body: 'wood' }, timber: { name: '木料棚', l: 7, d: 4.2, h: 2.8, r: 1.1, open: true, fill: 'logs' }, kiln: { name: '炭窯', l: 5, d: 5, h: 2.5, r: 0, body: 'dome' },
  press: { name: '榨油坊', l: 8.4, d: 6.4, h: 3.5, r: 1.9, body: 'stone' }, winery: { name: '釀酒坊', l: 8, d: 6, h: 3.5, r: 1.8, body: 'plaster' }, smithy: { name: '鐵匠鋪', l: 7.6, d: 5.8, h: 3, r: 1.7, body: 'stone', front: 'stall', forge: true }, mill: { name: '河畔磨坊', l: 8.2, d: 6.6, h: 4.8, r: 2, body: 'stone', wheel: true },
  inn: { name: '車馬店', l: 10.5, d: 7, h: 5.8, r: 2, body: 'plaster', floors: 2 }, tea: { name: '茶棚', l: 6.4, d: 4.4, h: 2.7, r: 1.1, open: true, fill: 'tables' },
  stable: { name: '馬廄長屋', l: 17, d: 6.6, h: 3.1, r: 1.9, body: 'stone', front: 'stall' }, cart: { name: '馬車棚', l: 8.6, d: 5.6, h: 3, r: 1.4, open: true, fill: 'cart' }, wait: { name: '候車亭', l: 5.2, d: 3.8, h: 2.7, r: 1.2, open: true, fill: 'bench' }, office: { name: '驛站小屋', l: 6, d: 5, h: 3, r: 1.6, body: 'plaster' },
};
export const obb = (c, t, l, d) => ({ c, t, l, d });
export const locB = (b, x, n) => { const e = x - b.c[0], m = n - b.c[1]; return [e * b.t[0] + m * b.t[1], -e * b.t[1] + m * b.t[0]]; };
export const cornersB = (b, pad = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const a = u * (b.l / 2 + pad), q = v * (b.d / 2 + pad); return [b.c[0] + b.t[0] * a - b.t[1] * q, b.c[1] + b.t[1] * a + b.t[0] * q]; });
export const distB = (b, x, n) => { const [a, q] = locB(b, x, n); return Math.hypot(Math.max(0, Math.abs(a) - b.l / 2), Math.max(0, Math.abs(q) - b.d / 2)); };
const satB = (A, B, gap) => { for (const t of [A.t, [-A.t[1], A.t[0]], B.t, [-B.t[1], B.t[0]]]) { const pr = (b) => { const s = cornersB(b).map((p) => p[0] * t[0] + p[1] * t[1]); return [Math.min(...s), Math.max(...s)]; }, a = pr(A), b = pr(B); if (a[1] + gap < b[0] || b[1] + gap < a[0]) return false; } return true; }; // true＝相碰

export function makeOut(D) {
  const { W1, W2, M8 } = D, B3 = plan03(D), { fbm } = W1, t0 = Date.now(), { gate, toC } = B3;
  const hm = new Map(), H4 = (i, j) => { const k = i * 100003 + j; let v = hm.get(k); if (v === undefined) hm.set(k, (v = W2.solidY(i * 4, j * 4))); return v; };
  const surf = (x, n) => { const i = Math.floor(x / 4), j = Math.floor(n / 4), u = x / 4 - i, v = n / 4 - j, a = H4(i, j), b = H4(i + 1, j), c = H4(i, j + 1), e = H4(i + 1, j + 1); return u >= v ? a + (b - a) * u + (e - b) * v : a + (c - a) * v + (e - c) * u; }; // 與 4 m 近景地表片同一組三角形（m21-ground 的 near）
  const slope = (x, n) => Math.hypot(surf(x + 1, n) - surf(x - 1, n), surf(x, n + 1) - surf(x, n - 1)) / 2;

  // ---------------------------------------------------------------- 2a. 路：農路＋接上的既有支線；離路緣的距離（負＝路面內）
  const lanes = B3.lanes.map((l, i) => ({ id: `o22-${i}`, name: l.name || '農路支線', lv: l.lv, hw: LANE_HW[l.lv], P: l.P.slice() }));
  { const L = lanes[13]; L.P.pop(); } // 東坡林道末端 4 m 坡度超過可走上限，縮短一點
  { const L = lanes[9], e = L.P[L.P.length - 1]; let m = 1e9, q = null; for (const p of B3.mainR) { const d = Math.hypot(p[0] - e[0], p[1] - e[1]); if (d < m) { m = d; q = p; } } if (m > 1) L.P.push(q); } // 果園小路上端接到主路路心
  lanes.push({ id: 'o22-19', name: '農路支線', lv: 3, hw: LANE_HW[3], P: [lanes[10].P[lanes[10].P.length - 1], lanes[12].P[0]], link: true }); // 圖上這條支線和岔口南路斷開 46 m（主幹被水線截短），補一段接上
  const roads = [{ id: 'main', hw: 3.4, P: W2.M2PATH.pts.filter((p) => p[0] < -1960 && p[1] < 60 || p[0] < -2300).map((p) => [p[0], p[1]]) }, ...['e1', 'e2', 'e13'].map((id) => ({ id, hw: 2.5, P: M8.ROUTE[id].pts.map((p) => [p[0], p[1]]), old: true })), ...lanes];
  const RC = 12, rh = new Map(); for (const r of roads) for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], b = r.P[i], s = [a, b, r]; for (let x = Math.floor((Math.min(a[0], b[0]) - 12) / RC); x <= Math.floor((Math.max(a[0], b[0]) + 12) / RC); x++) for (let n = Math.floor((Math.min(a[1], b[1]) - 12) / RC); n <= Math.floor((Math.max(a[1], b[1]) + 12) / RC); n++) { const k = x * 4096 + n; let l = rh.get(k); if (!l) rh.set(k, (l = [])); l.push(s); } }
  const roadSD = (x, n, f = null) => { const l = rh.get(Math.floor(x / RC) * 4096 + Math.floor(n / RC)); let m = 12, r = null; if (l) for (const s of l) { if (f && !f(s[2])) continue; const d = dSeg([x, n], s[0], s[1]) - s[2].hw; if (d < m) { m = d; r = s[2]; } } return f === undefined ? m : (roadSD.r = r, m); };
  // 陡段石階：地表坡度超過步行上限的農路段落，鋪一條沿路心高度走的石階（樓板）
  const steps = []; for (const L of lanes) { const S = []; let acc = 0; for (let i = 1; i < L.P.length; i++) { const a = L.P[i - 1], b = L.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(l / 0.5)); for (let j = 0; j < k; j++) { const x = a[0] + (b[0] - a[0]) * j / k, n = a[1] + (b[1] - a[1]) * j / k; S.push([x, n, W2.solidY(x, n), acc + l * j / k]); } acc += l; }
    let i0 = -1, last = -1; const cut = (a, b) => { a = Math.max(0, a - 8); b = Math.min(S.length - 1, b + 8); steps.push({ lane: L, hw: L.hw, s0: S[a][3], s1: S[b][3], pts: S.slice(a, b + 1).map((p) => [p[0], p[1], p[2] + 0.1]) }); };
    S.forEach((p, i) => { if (Math.max(M8.slopeAt(p[0], p[1]), ...[-0.8, 0.8].flatMap((o) => [M8.slopeAt(p[0] + o, p[1]), M8.slopeAt(p[0], p[1] + o)])) > 0.62) { if (i0 < 0) i0 = i; else if (i - last > 24) { cut(i0, last); i0 = i; } last = i; } }); if (i0 >= 0) cut(i0, last); }

  // ---------------------------------------------------------------- 2b. 引水渠：主路山脊以北的走線是往上坡 35 m，水流不過去；從主路南側的石砌集水池起，順坡到河
  const dt = []; { const Q = B3.ditch; let i0 = Q.findIndex((p) => dPoly(p, B3.mainR) < 12); while (i0 < Q.length && (Q[i0][1] > -200 || dPoly(Q[i0], B3.mainR) < 9)) i0++; for (let i = i0; i < Q.length - 1; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(l / 2.5); for (let j = 0; j < k; j++) dt.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
    let e = dt.findIndex((p) => M8.waterDepth(p[0], p[1], surf(p[0], p[1])) > 0.05); if (e > 0) dt.length = e; for (const p of dt) p[2] = Math.max(surf(p[0], p[1]), surf(p[0] + 0.7, p[1]), surf(p[0] - 0.7, p[1]), surf(p[0], p[1] + 0.7), surf(p[0], p[1] - 0.7)) + 0.07; let m = -1e9; for (let i = dt.length - 1; i >= 0; i--) { m = Math.max(m, dt[i][2]); dt[i][2] = m + (dt.length - i) * 0.0006; } } // 水面只降不升：平地上微微架高
  const ditchD = (x, n) => { let m = 99; for (let i = 1; i < dt.length; i += 1) { if (Math.abs(dt[i][0] - x) > 14 || Math.abs(dt[i][1] - n) > 14) continue; m = Math.min(m, dSeg([x, n], dt[i - 1], dt[i])); } return m; };
  dt.forEach((p, i) => { p[3] = roadSD(p[0], p[1]) > 1.0 && !(i % 15 === 9) ? 1 : 0; }); // 0＝加蓋石板可跨過（路口，以及平地上每 37 m 一處）

  // ---------------------------------------------------------------- 2c. 建物：照圖上的點就近找放得下的位置
  const bld = [], R1 = stream(2201);
  const fits = (b, o = {}) => { const cs = cornersB(b), N = []; for (let e = 0; e < 4; e++) { const p = cs[e], q = cs[(e + 1) % 4], k = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])); for (let j = 0; j < k; j++) N.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); } N.push(b.c);
    let lo = 1e9, hi = -1e9; for (const [x, n] of N) { const s = roadSD(x, n), rd = roadSD.r; if (s < (rd && rd.id === 'main' ? 2.2 : 0.8)) return false; const [u, v] = toC(x, n); if (u > -9 && u < 560 && Math.abs(v) < 262) return false; if (Math.hypot(x - FORE.c[0], n - FORE.c[1]) < FORE.r - 1.5) return false; if (M8.waterDepth(x, n, surf(x, n)) > -0.4) return false; if (inPoly(x, n, ST.paddock) || Math.hypot((x - ST.ring[0]) / (ST.ringR[0] + 1.5), (n - ST.ring[1]) / (ST.ringR[1] + 1.5)) < 1) return false; const y = surf(x, n); lo = Math.min(lo, y); hi = Math.max(hi, y); if (M8.solidAt(x, n)) return false; }
    if (hi - lo > (o.drop || 1.9) || ditchD(b.c[0], b.c[1]) < b.l / 2 + 1.8) return false; for (const p of ST.paddock) if (distB(b, p[0], p[1]) < 1) return false; return !bld.some((q) => satB(q, b, o.gap ?? 1.3)); };
  const place = (o, key, angs) => { const C = CAT[key]; for (let q = 0; q < 2600; q++) { const rr = 0.42 * Math.sqrt(q) * 1.0, a = q * 2.39996, c = [o.p[0] + Math.cos(a) * rr, o.p[1] + Math.sin(a) * rr]; for (const t of angs(c)) { const b = { c, t, l: C.l, d: C.d }; if (fits(b, { drop: q > 900 ? 2.8 : 1.9 })) { const cs = [...cornersB(b), b.c].map((p) => surf(p[0], p[1])); bld.push(Object.assign(b, { key, name: C.name, ind: o.ind, d0: o.d, ham: o.ham || (o.st ? '驛馬場' : null), lo: Math.min(...cs), hi: Math.max(...cs), g: cs[4], moved: +rr.toFixed(1), src: o.p, i: bld.length, seed: 31 + bld.length * 17 })); return b; } } } missing.push([key, o.p]); return null; }, missing = [];
  const facing = (t) => { const l = Math.hypot(t[0], t[1]); return [t[0] / l, t[1] / l]; };
  const toRoad = (c) => { roadSD(c[0], c[1]); let best = null, m = 1e9; for (const r of roads) for (let i = 1; i < r.P.length; i++) { const d = dSeg(c, r.P[i - 1], r.P[i]); if (d < m) { m = d; best = [r.P[i - 1], r.P[i]]; } } const t = facing([best[1][0] - best[0][0], best[1][1] - best[0][1]]), s = (c[0] - best[0][0]) * -t[1] + (c[1] - best[0][1]) * t[0]; return s > 0 ? t : [-t[0], -t[1]]; }; // 局部 −b 側＝正面，朝向最近的路
  // 驛馬場先放（位置最擠）
  [['stable', 0, 0], ['cart', 10, -16], ['hay', -14, -14], ['wait', 14, 12], ['office', -22, 6]].forEach(([key, dx, dn], k) => { const A = facing([FORE.c[0] - ST.c[0], FORE.c[1] - ST.c[1]]); place({ p: [ST.c[0] + dx, ST.c[1] + dn], ind: '驛', st: true, d: Math.hypot(ST.c[0] - gate[0], ST.c[1] - gate[1]) }, key, (c) => (k ? [toRoad(c), [-A[1], A[0]], A, [-A[0], -A[1]], [A[1], -A[0]]] : [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, 1.57].flatMap((a) => { const s = Math.sin(a), q = Math.cos(a), t = [A[0] * q - A[1] * s, A[0] * s + A[1] * q]; return [t, [-t[0], -t[1]]]; }))); });
  { const HK = { 城南聚落: ['farm', 'farm2', 'press', 'barn', 'byre', 'smithy'], 岔口聚落: ['tea', 'inn', 'smithy', 'byre'], 河畔: ['mill', 'hut', 'timber'] }, cyc = {}, nx = (k, L) => { cyc[k] = (cyc[k] || 0) + 1; return L[(cyc[k] - 1) % L.length]; };
    for (const o of [...B3.bld].sort((a, b) => (b.ham ? 1 : 0) - (a.ham ? 1 : 0))) { const key = o.ham ? HK[o.ham][o.hk] : o.second ? nx('2' + o.ind, { 農: ['shed', 'barn', 'shed'], 牧: ['hay', 'shed'], 林: ['timber', 'kiln'], 工: ['shed'] }[o.ind]) : nx(o.ind, { 農: ['farm', 'barn', 'farm2', 'shed', 'farm'], 牧: ['herd', 'byre', 'hay'], 林: ['hut', 'kiln', 'timber'], 工: ['winery', 'press'] }[o.ind]);
      place(o, key, o.t ? () => { const s = o.out[0] * -o.t[1] + o.out[1] * o.t[0]; return [s > 0 ? o.t : [-o.t[0], -o.t[1]]]; } : (c) => { const t = toRoad(c); return [t, [-t[1], t[0]], [t[1], -t[0]]]; }); } }
  const nearB = (x, n, r) => bld.some((b) => Math.abs(b.c[0] - x) < 14 + r && Math.abs(b.c[1] - n) < 14 + r && distB(b, x, n) < r);
  const plots = B3.plots.map((p, i) => ({ ...p, i, ang: Math.atan2(p.ax[1], p.ax[0]), tone: 0 })); for (const p of plots) p.tone = R1();
  const plotAt = (x, n) => { for (const p of plots) if (Math.abs(p.c[0] - x) < 48 && Math.abs(p.c[1] - n) < 48 && inPoly(x, n, p.P)) return p; return null; };
  const edgeD = (p, x, n) => { let m = 1e9; for (let e = 0; e < 4; e++) m = Math.min(m, dSeg([x, n], p.P[e], p.P[(e + 1) % 4])); return m; };

  // ---------------------------------------------------------------- 2d. 田界：矮牆（規則套件）、木柵、編籬、樹籬、土埂。同一條邊上有連續也有間隔
  const walls = [], piles = [], fences = [], hedges = [], segs = [], gates = [];
  const free = (x, n, pad) => roadSD(x, n) > pad && !nearB(x, n, 0.7) && ditchD(x, n) > 1.4;
  const wallRun = (a, b, t, seed, gap = null) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (d) => ({ p: [a[0] + tt[0] * d, a[1] + tt[1] * d], t: tt }), zones = [{ a: -99, b: 0.2, side: 0 }, { a: L - 0.2, b: L + 99, side: 0 }]; if (gap) zones.push({ a: gap[0], b: gap[1], side: 0 });
    let z = null; for (let d = 0; d <= L; d += 0.4) { const p = at(d).p, bad = !free(p[0], p[1], 0.9); if (bad) { if (z) z.b = d + 0.5; else zones.push((z = { a: d - 0.5, b: d + 0.5, side: 0 })); } else z = null; }
    const K = buildRules({ at, zones }, { seed, origin: -4, from: 0, to: L, end: L, curve: [[0, t], [99, t]], side: { '-1': { k: 0, o: 0 }, 1: { k: 1, o: 0 } }, wall: { len: [1.6, 2.0, 2.4], half: 0.3, run: [2, 9], space: [9, 3.2], breach: [1.7, 2.9], breachP: 0.4, blankP: 0.15, blank: [5, 9], drift: 0, minRun: 3 }, slab: { step: [99, 99], n: [1, 1], oMax: 1, from: 1e9 }, kerb: { step: [99, 99], n: [1, 1], o: 1, len: 0.8, from: 1e9 } });
    for (const it of K.items) if (it.side === 1) { if (it.type === 'wall') walls.push(it); else if (it.kind === 'pile') piles.push({ p: it.p, yaw: it.yaw, sc: it.sc, tone: it.tone }); } for (const s of K.segs) if (s.side === 1) segs.push({ a: s.a, b: s.b, r: 0.3, k: 'wall' }); };
  // 木柵與編籬：一根根柱子，跨距不等；fall＝缺桿（仍擋人）、skip＝整跨不見（走得過去）
  const fenceRun = (a, b, kind, R, o = {}) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d) => [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]; let d = 0, prev = null, left = 3 + Math.floor(R() * 8);
    while (d < L - 0.5) { const w = Math.min(L - d, kind === 'wattle' ? 1.8 + 0.5 * R() : 2.1 + 0.8 * R()), e = L - d - w < 1 ? L : d + w, p = at(d), q = at(e), inGap = o.gap && e > o.gap[0] && d < o.gap[1]; let ok = !inGap; for (let s = 0; s <= 1 && ok; s += 0.25) ok = free(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, 0.7); left--; if (o.gaps && left < 0) { if (R() < o.gaps) ok = false; left = 3 + Math.floor(R() * 9); }
      if (ok) { const f = { kind, a: p, b: q, first: !prev, miss: R() < 0.12 ? 1 + Math.floor(R() * 2) : 0, s: R(), sag: (R() - 0.5) * 0.1 }; fences.push(f); segs.push({ a: p, b: q, r: 0.16, k: kind }); prev = f; } else prev = null; d = e; } };
  const hedgeRun = (a, b, R) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = 1 + 3 * R(); while (d < L - 1) { const n = 2 + Math.floor(R() * 7); for (let i = 0; i < n && d < L - 0.6; i++) { const p = [a[0] + (b[0] - a[0]) * d / L + (R() - 0.5) * 0.7, a[1] + (b[1] - a[1]) * d / L + (R() - 0.5) * 0.7]; if (free(p[0], p[1], 0.8)) hedges.push([p[0], p[1], 0.75 + 0.55 * R()]); d += 0.95 + 0.5 * R(); } d += 1.5 + 5 * R(); } };
  const pickW = (R, W) => { let s = 0; for (const k in W) s += W[k]; let u = R() * s; for (const k in W) { u -= W[k]; if (u <= 0) return k; } };
  const STYLE = { veg: [{ wall: 5, wattle: 4 }, { wattle: 3, balk: 4, wall: 1.5 }, { balk: 3, hedge: 3 }], orch: [{ wall: 6, fence: 2 }, { wall: 2, hedge: 3, balk: 3 }, { hedge: 3, wall: 2 }], vine: [{ wall: 8, fence: 1 }, { balk: 4, wall: 2 }, { wall: 4, balk: 2 }], wheat: [{ balk: 4, fence: 2, wall: 2.5 }, { balk: 6, hedge: 1.5 }, { hedge: 4, balk: 3 }], hay: [{ fence: 4, balk: 2 }, { balk: 4, hedge: 1.5 }, { balk: 3, hedge: 2 }], past: [{ rail: 1 }, { rail: 1 }, { rail: 5, wall: 3 }], fallow: [{ wall: 3, balk: 4 }, { balk: 1 }, { hedge: 2, balk: 2 }], wood: [{ fence: 2, balk: 3 }, { balk: 1 }, { balk: 1 }] };
  for (const p of plots) { const R = stream(5100 + p.i * 7), LP = lanes[p.lane].P, mid = (e) => [(p.P[e][0] + p.P[(e + 1) % 4][0]) / 2, (p.P[e][1] + p.P[(e + 1) % 4][1]) / 2], e0 = dPoly(mid(0), LP) < dPoly(mid(2), LP) ? 0 : 2, t = p.d < 330 ? 0.9 : p.d < 640 ? 0.66 : 0.42; p.edge = [];
    for (let k = 0; k < 4; k++) { const e = (e0 + k) % 4, a = p.P[e], b = p.P[(e + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), st = pickW(R, STYLE[p.type][k === 0 ? 0 : k === 2 ? 2 : 1]); p.edge[e] = st; let gap = null;
      if (k === 0) { let g0 = L * (0.35 + 0.3 * R()); let far = -1; for (let q = 0; q < 14; q++) { const s = L * (0.12 + 0.76 * ((q * 0.618 + 0.3) % 1)), c = [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L], m = Math.min(2.6, ...bld.map((k) => distB(k, c[0], c[1]))); if (m > far + 0.01) { far = m; g0 = s; } } gap = [g0 - 1.7, g0 + 1.7]; p.gate = [a[0] + (b[0] - a[0]) * g0 / L, a[1] + (b[1] - a[1]) * g0 / L]; if (st !== 'balk') gates.push({ p: p.gate, t: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], w: 3.4, kind: st }); }
      if (st === 'wall') wallRun(a, b, t, 300 + p.i * 4 + k, gap); else if (st === 'fence') fenceRun(a, b, 'fence', R, { gap, gaps: 0.7 }); else if (st === 'rail') fenceRun(a, b, 'fence', R, { gap, gaps: p.d > 640 ? 0.3 : 0.12 }); else if (st === 'wattle') fenceRun(a, b, 'wattle', R, { gap, gaps: 0.55 }); else if (st === 'hedge') hedgeRun(a, b, R); } }
  // 驛馬場：圍場四面木柵、調馬圈一圈木柵；農路穿過的地方留門
  { const R = stream(2222), Q = ST.paddock; for (let e = 0; e < 4; e++) fenceRun(Q[e], Q[(e + 1) % 4], 'fence', R); const N = 26, P = Array.from({ length: N }, (_, i) => [ST.ring[0] + Math.cos(i / N * TAU) * ST.ringR[0], ST.ring[1] + Math.sin(i / N * TAU) * ST.ringR[1]]); for (let i = 0; i < N; i++) fenceRun(P[i], P[(i + 1) % N], 'fence', R); }

  // ---------------------------------------------------------------- 2e. 樹
  const trees = [], R3 = stream(3811), TK = { oakRound: 0.36, oakWide: 0.42, oakTall: 0.33, beech: 0.34, spruce: 0.24, cypress: 0.15 };
  const tree = (kind, x, n, h, src, o = {}) => { const cr = h * TK[kind]; if (roadSD(x, n) < (o.rd ?? 1.2) || nearB(x, n, o.b ?? 1.6) || ditchD(x, n) < 1.3 || M8.waterDepth(x, n, surf(x, n)) > -0.5 || slope(x, n) > 0.95) return null; const [u, v] = toC(x, n); if (u > -6 && u < 540 && Math.abs(v) < 258) return null; if (src !== 'cyp' && Math.hypot(x - FORE.c[0], n - FORE.c[1]) < FORE.r) return null; if (o.gap && trees.some((t) => Math.abs(t.x - x) < o.gap && Math.hypot(t.x - x, t.n - n) < o.gap)) return null; const t = { kind, x, n, h, cr, src, yaw: R3() * TAU, tone: R3(), r: kind === 'cypress' ? 0.3 : 0.34 }; trees.push(t); return t; };
  let cypMoved = 0; for (const [x, n] of CYP) { let p = [x, n]; for (let q = 0; q < 200; q++) { const rr = 0.4 * Math.sqrt(q), a = q * 2.4; p = [x + Math.cos(a) * rr, n + Math.sin(a) * rr]; if (tree('cypress', p[0], p[1], 6.6 + 3.4 * R3(), 'cyp', { rd: 0.9, b: 0.9, gap: 1.6 })) { if (rr > 0.5) cypMoved++; break; } } }
  B3.trees.forEach(([x, n], i) => { const r = R3(), h = 6.4 + 3 * R3(); for (let q = 0; q < 60; q++) { const rr = 0.5 * Math.sqrt(q), a = q * 2.4; if (tree(r < 0.42 ? 'oakWide' : r < 0.75 ? 'oakRound' : r < 0.9 ? 'oakTall' : 'beech', x + Math.cos(a) * rr, n + Math.sin(a) * rr, h, 'single', { rd: 1.6, b: 2 })) break; } void i; });
  for (const p of plots) if (p.type === 'orch' || p.type === 'wood') { const orch = p.type === 'orch', S = orch ? 6.4 : 5.2, [ax, an] = p.ax, W = 34; for (let a = -W; a <= W; a += S) for (let b = -W; b <= W; b += S) { const j = orch ? 0.7 : 2.6, u = a + (R3() - 0.5) * j, v = b + (R3() - 0.5) * j, x = p.c[0] + ax * u - an * v, n = p.c[1] + an * u + ax * v, r = R3(); if (plotAt(x, n) !== p || edgeD(p, x, n) < 1.8 || r < 0.08) continue; if (Math.hypot(x - p.gate[0], n - p.gate[1]) < 3) continue; if (orch) tree(r < 0.8 ? 'oakRound' : 'oakWide', x, n, 3.9 + 1.3 * R3(), 'orch', { b: 2.2 }); else tree(r < 0.5 ? 'beech' : r < 0.75 ? 'spruce' : 'oakTall', x, n, r < 0.3 ? 3.2 + 1.5 * R3() : 6 + 3.2 * R3(), 'wood', { b: 2 }); } }
  const groves = B3.groves; groves.forEach((G, gi) => { const area = Math.abs(G.P.reduce((s, p, i) => { const q = G.P[(i + 1) % G.P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2), N = Math.min(74, Math.round(area / 92)); let made = 0; for (let k = 0; k < 2400 && made < N; k++) { const x = G.c[0] + (R3() - 0.5) * 2.6 * G.r, n = G.c[1] + (R3() - 0.5) * 2.6 * G.r; if (!inPoly(x, n, G.P) || fbm(x / 16 + gi * 9, n / 16) < 0.40) continue; const cf = fbm(x / 34 + 50, n / 34 - gi * 7) > 0.56, r = R3(); if (tree(cf ? 'spruce' : r < 0.5 ? 'beech' : r < 0.8 ? 'oakTall' : 'oakWide', x, n, (cf ? 8 : 7) + 4.5 * R3(), 'grove', { gap: 4.4, rd: 2 })) made++; } G.n = made; });

  // ---------------------------------------------------------------- 2f. 擺設：無人的攤棚、拴馬樁、告示牌、水槽、推車、草垛、石料堆、小祠（沒有生物）
  const props = [], put = (kind, x, n, t, r, o = {}) => { props.push({ kind, x, n, t, r, ...o }); return props[props.length - 1]; }, dirTo = (x, n, c) => facing([-(c[1] - n), c[0] - x]);
  { const C = FORE.c, ring = (a, r) => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r], ok = (p, r) => roadSD(p[0], p[1]) > r + 0.7 && !nearB(p[0], p[1], r + 0.4) && !trees.some((t) => Math.hypot(t.x - p[0], t.n - p[1]) < r + 0.5) && !props.some((q) => Math.hypot(q.x - p[0], q.n - p[1]) < r + q.r + 0.9) && toC(p[0], p[1])[0] < -16;
    for (const [kind, r, a0, rr] of [['stall', 1.7, 0.2, 18], ['stall', 1.7, 5.7, 17], ['board', 0.8, 1.3, 15], ['trough', 1.3, 3.5, 17], ['hitch', 1.7, 3.9, 20], ['hitch', 1.7, 3.1, 19], ['cartp', 1.8, 4.6, 19], ['crates', 0.9, 0.55, 19], ['crates', 0.9, 5.3, 20]]) for (let q = 0; q < 160; q++) { const p = ring(a0 + (q % 2 ? -1 : 1) * 0.06 * q / 2, rr + 1.6 * Math.sin(q)); if (ok(p, r)) { put(kind, p[0], p[1], dirTo(p[0], p[1], C), r, { s: q }); break; } }
    // 馬廄前：拴馬樁、水槽；圍場與調馬圈各一座水槽
    const S = bld.find((b) => b.key === 'stable'); if (S) for (const [kind, a, r] of [['trough', -5.2, 1.3], ['hitch', 0, 1.7], ['hitch', 5.4, 1.7]]) for (const b of [-6.2, -5.4, -7, 6.2]) { const p = [S.c[0] + S.t[0] * a - S.t[1] * b, S.c[1] + S.t[1] * a + S.t[0] * b]; if (ok(p, r)) { put(kind, p[0], p[1], S.t, r, { s: 3 }); break; } }
    for (const c of [[-2606, -122], [-2662, -190], [-2621, -154]]) for (let q = 0; q < 80; q++) { const p = [c[0] + 0.5 * Math.sqrt(q) * Math.cos(q * 2.4), c[1] + 0.5 * Math.sqrt(q) * Math.sin(q * 2.4)]; if (ok(p, 1.4) && !segs.some((s) => dSeg(p, s.a, s.b) < 1.8)) { put(c[0] === -2621 ? 'bales' : 'trough', p[0], p[1], [0.83, 0.55], 1.3, { s: 5 }); break; } }
    for (let q = 0; q < 200; q++) { const p = [SHRINE[0] + 0.5 * Math.sqrt(q) * Math.cos(q * 2.4), SHRINE[1] + 0.5 * Math.sqrt(q) * Math.sin(q * 2.4)]; if (ok(p, 1)) { put('shrine', p[0], p[1], toRoad(p), 0.9, {}); break; } }
    for (let q = 0; q < 4000; q++) { const p = [PILE[0] + 0.7 * Math.sqrt(q) * Math.cos(q * 2.4), PILE[1] + 0.7 * Math.sqrt(q) * Math.sin(q * 2.4)]; if (ok(p, 4)) { put('stones', p[0], p[1], facing([0.7, 0.7]), 3.6, {}); break; } } }
  { const R = stream(7711); for (const p of plots) { const K = { hay: ['stack', 3], wheat: ['sheaf', 5], past: ['trough', 1], fallow: ['cartp', p.i % 2], veg: ['crates', p.i % 3 ? 0 : 1] }[p.type]; if (!K) continue; for (let k = 0, m = 0; k < 40 && m < K[1]; k++) { const x = p.c[0] + (R() - 0.5) * 34, n = p.c[1] + (R() - 0.5) * 34, r = K[0] === 'stack' ? 1.5 : K[0] === 'sheaf' ? 0.5 : K[0] === 'crates' ? 0.9 : 1.6; if (plotAt(x, n) !== p || edgeD(p, x, n) < r + 1.2 || nearB(x, n, r + 1) || roadSD(x, n) < r + 1 || Math.hypot(x - p.gate[0], n - p.gate[1]) < r + 2.6 || props.some((q) => Math.hypot(q.x - x, q.n - n) < q.r + r + 1.5) || ditchD(x, n) < r + 1.2) continue; put(K[0], x, n, facing([Math.cos(R() * TAU), Math.sin(R() * TAU)]), r, { s: k }); m++; } } }

  // ---------------------------------------------------------------- 2g. 碰撞：8 m 格
  const shapes = []; for (const s of segs) shapes.push({ t: 0, ...s, bb: [Math.min(s.a[0], s.b[0]) - s.r, Math.max(s.a[0], s.b[0]) + s.r, Math.min(s.a[1], s.b[1]) - s.r, Math.max(s.a[1], s.b[1]) + s.r] });
  const circ = (x, n, r, k) => shapes.push({ t: 1, x, n, r, k, bb: [x - r, x + r, n - r, n + r] }), rect = (c, t, l, d, k) => { const b = { c, t, l, d }, q = cornersB(b); shapes.push({ t: 2, b, k, bb: [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))] }); };
  for (const t of trees) circ(t.x, t.n, t.r, 'tree'); for (const q of piles) circ(q.p[0], q.p[1], 0.6 * q.sc, 'pile');
  for (const b of bld) { const C = CAT[b.key]; if (b.key === 'kiln') circ(b.c[0], b.c[1], 2.5, 'house'); else if (!C.open) rect(b.c, b.t, C.l + 0.3, C.d + 0.3, 'house'); else { for (const p of cornersB({ ...b, l: C.l - 0.5, d: C.d - 0.5 })) circ(p[0], p[1], 0.22, 'post'); const F = { hay: [C.l - 1.2, C.d * 0.62, 0.55], logs: [C.l - 1, C.d * 0.62, 0.5], tables: [0, 0, 0], cart: [3.6, 2, 0], bench: [C.l - 1.2, 0.6, 1.3] }[C.fill]; if (F[0]) rect([b.c[0] - b.t[1] * F[2], b.c[1] + b.t[0] * F[2]], b.t, F[0], F[1], 'fill'); if (C.fill === 'tables') for (const a of [-1.6, 1.6]) circ(b.c[0] + b.t[0] * a, b.c[1] + b.t[1] * a, 0.55, 'fill'); if (C.fill === 'cart') void 0; } }
  for (const q of props) if (['stall', 'trough', 'hitch', 'board', 'cartp'].includes(q.kind)) { const [l, d] = { stall: [3, 1.2], trough: [2.3, 0.8], hitch: [3, 0.25], board: [1.5, 0.25], cartp: [2.8, 1.5] }[q.kind]; rect([q.x, q.n], q.t, l, d, q.kind); } else circ(q.x, q.n, q.kind === 'sheaf' ? 0.35 : q.r * 0.85, q.kind);
  for (let i = 1; i < dt.length; i++) { const a = dt[i - 1], b = dt[i]; if (a[3] && b[3] && Math.max(a[2] - surf(a[0], a[1]), b[2] - surf(b[0], b[1])) > 0.32) shapes.push({ t: 0, a, b, r: 0.55, k: 'ditch', bb: [Math.min(a[0], b[0]) - 0.55, Math.max(a[0], b[0]) + 0.55, Math.min(a[1], b[1]) - 0.55, Math.max(a[1], b[1]) + 0.55] }); }
  const G = new Map(); for (const s of shapes) for (let a = Math.floor(s.bb[0] / 8); a <= Math.floor(s.bb[1] / 8); a++) for (let b = Math.floor(s.bb[2] / 8); b <= Math.floor(s.bb[3] / 8); b++) { const k = a * 4096 + b; let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(s); }
  const hit = (x, n) => { if (x < BOX[0] || x > BOX[1] || n < BOX[2] || n > BOX[3]) return null; const l = G.get(Math.floor(x / 8) * 4096 + Math.floor(n / 8)); if (l) for (const s of l) { if (x < s.bb[0] || x > s.bb[1] || n < s.bb[2] || n > s.bb[3]) continue; if (s.t === 0 ? dSeg([x, n], s.a, s.b) < s.r : s.t === 1 ? (x - s.x) ** 2 + (n - s.n) ** 2 < s.r * s.r : (() => { const [a, q] = locB(s.b, x, n); return Math.abs(a) < s.b.l / 2 && Math.abs(q) < s.b.d / 2; })()) return s; } return null; };

  const kinds = {}; for (const b of bld) kinds[b.name] = (kinds[b.name] || 0) + 1;
  return { v03: B3, lanes, roads, steps, ditch: dt, plots, bld, missing, walls, piles, fences, hedges, segs, gates, trees, groves, props, shapes, surf, slope, roadSD, ditchD, nearB, plotAt, edgeD, hit, cypMoved, gate,
    stat: { plots: plots.length, buildings: bld.length, kinds, lanes: 19, link: 1, steps: steps.map((s) => +(s.s1 - s.s0).toFixed(0)), walls: walls.length, piles: piles.length, fences: fences.length, hedges: hedges.length, trees: trees.length, bySrc: trees.reduce((a, t) => { a[t.src] = (a[t.src] || 0) + 1; return a; }, {}), groves: groves.map((q) => q.n), props: props.length, ditch: dt.length, shapes: shapes.length, moved: +Math.max(...bld.map((b) => b.moved)).toFixed(1), ms: Date.now() - t0 } };
}
