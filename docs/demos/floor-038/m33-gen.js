// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M33 鋪面石紋：八種地面用的排石樣式（計算沿用 m29-gen 的 generate）。human_reviewed: false
// 純資料與排石，不碰 Three.js。和牆面石紋的差別：塊與塊同高（走得過去）、縫淺、明暗差更小；貼圖一格 4–6 公尺，多帶一個「石面高低」頻道給土與草填縫用。
// 舊鋪面（floor-001 的 cobble、castle_stone）的塊約 28×30 與 28×12 公分；這裡最小的也在 30 公分以上。
import { courses, rubble } from './m29-gen.js';

// 扇形拱紋：每排石塊沿著一段段圓弧排，弧寬 Z/n、拱高 rise；相鄰兩排的直縫錯開半塊
function fans(R, Z, { n = 2, rise = 0.36, h = 0.3, m = 7 }) {
  const W = Z / n, K = Math.round(Z / h), H = Z / K, out = [], y = (x) => rise * (1 - (2 * x / W - 1) ** 2);
  for (let k = 0; k < K; k++) for (let a = 0; a < n; a++) { const odd = k % 2, X = [0]; for (let i = odd ? 0.5 : 1; i < m; i++) X.push(((i + 0.16 * (R() - 0.5)) / m) * W); X.push(W); for (let i = 1; i < X.length; i++) { const p = X[i - 1], q = X[i], o = a * W, b = k * H; out.push([[o + p, b + y(p)], [o + q, b + y(q)], [o + q, b + H + y(q)], [o + p, b + H + y(p)]]); } }
  return out;
}
// 大小混鋪：在 M×M 的格子上放 1–3 格的方塊，大的先放
function mixed(R, Z, { M = 14 }) {
  const c = Z / M, G = new Uint8Array(M * M), out = [], sizes = [[3, 2, 0.13], [2, 3, 0.13], [2, 2, 0.36], [2, 1, 0.5], [1, 2, 0.5], [1, 1, 1]];
  const fit = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (G[((y + j) % M) * M + ((x + i) % M)]) return false; return true; };
  for (const [w, h, k] of sizes) { const L = []; for (let i = 0; i < M * M; i++) L.push([R(), i]); L.sort((a, b) => a[0] - b[0]); let left = Math.ceil((M * M * k) / (w * h)); for (const [, i] of L) { const x = i % M, y = Math.floor(i / M); if (!left && w * h > 1) break; if (!fit(x, y, w, h)) continue; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) G[((y + b) % M) * M + ((x + a) % M)] = 1; out.push([[x * c, y * c], [(x + w) * c, y * c], [(x + w) * c, (y + h) * c], [x * c, (y + h) * c]]); left--; } }
  return out;
}

// 欄位意義同 m29-gen 的 STYLES；size＝平均塊體（報告與樣本圖用的說明）
const P = (o) => ({ mask: true, tile: 6, round: 0.012, bevel: 0.022, warp: 0.004, rough: 0.0022, proud: 0.0012, vary: 0.045, mott: 0.045, fine: 0.022, ao: 0.05, mr: 0.0015, pal: ['#c9bfa8', '#c4b9a0', '#cec5b0'], mortar: '#a4987f', ...o, rough: (o.rough || 0.0022) * 2, fine: 0.048, depth: (o.depth || 0.006) * 1.5, vary: (o.vary || 0.045) * 1.25 }); // 走近看要有石面的顆粒：細粒在遠看時會被縮圖平均掉，不增加閃爍
export const PAVES = [
  P({ id: 'P1', name: '大石板', seed: 311, lay: (R, Z) => courses(R, Z, { h: [0.78, 1.05], w: [0.95, 1.6] }), gap: 0.009, depth: 0.006, vary: 0.04, note: '接近方形的大板，縫細，最安靜' }),
  P({ id: 'P2', name: '長條石板錯縫', seed: 322, lay: (R, Z) => courses(R, Z, { h: [0.44, 0.54], w: [1.1, 1.9] }), gap: 0.01, depth: 0.007, vary: 0.05, note: '長板橫鋪、直縫錯開，有行進方向' }),
  P({ id: 'P3', name: '方塊石', tile: 5, seed: 333, lay: (R, Z) => courses(R, Z, { h: [0.33, 0.39], w: [0.34, 0.5], wob: 0.05 }), gap: 0.017, depth: 0.009, round: 0.03, bevel: 0.04, warp: 0.008, rough: 0.003, proud: 0.002, vary: 0.05, note: '一排排的方塊，角略磨圓' }),
  P({ id: 'P4', name: '扇形拱紋小石', tile: 5, seed: 344, lay: (R, Z) => fans(R, Z, { n: 2, rise: 0.36, h: 0.31, m: 7 }), gap: 0.015, depth: 0.008, round: 0.026, bevel: 0.035, warp: 0.006, rough: 0.0026, proud: 0.0016, vary: 0.045, note: '沿圓弧排的小方石，較講究' }),
  P({ id: 'P5', name: '大卵石', tile: 5, seed: 355, lay: (R, Z) => rubble(R, Z, { r: [0.12, 0.22], asp: 1.12, pack: 0.87, big: 0.3 }), gap: 0.022, depth: 0.014, round: 0.07, bevel: 0.1, warp: 0.006, rough: 0.002, proud: 0.002, vary: 0.05, mott: 0.035, ao: 0.09, pal: ['#c4baa5', '#bdb29b', '#cac1ae', '#beb6a6'], mortar: '#a89d86', note: '磨圓的扁石，鄉村感' }),
  P({ id: 'P6', name: '亂形石板', seed: 366, lay: (R, Z) => rubble(R, Z, { r: [0.27, 0.56], asp: 1.05, pack: 0.86, big: 0.35 }), gap: 0.022, depth: 0.007, round: 0.035, bevel: 0.03, warp: 0.014, rough: 0.0034, proud: 0.0016, vary: 0.05, note: '不規則大片石板拼鋪' }),
  P({ id: 'P7', name: '大小混鋪方石板', seed: 377, lay: (R, Z) => mixed(R, Z, { M: 14 }), gap: 0.01, depth: 0.006, vary: 0.045, note: '一到三格的方板交錯，沒有通縫' }),
  P({ id: 'P8', name: '古道多角塊石', tile: 5, seed: 388, lay: (R, Z) => rubble(R, Z, { r: [0.2, 0.36], asp: 1.0, pack: 0.88, big: 0.4 }), gap: 0.024, depth: 0.012, round: 0.05, bevel: 0.07, warp: 0.014, rough: 0.0038, proud: 0.0025, vary: 0.055, mott: 0.05, ao: 0.08, pal: ['#c2b8a2', '#bbb098', '#c9bfab'], mortar: '#a4977e', note: '羅馬古道式的厚塊石，邊角磨圓' }),
];
