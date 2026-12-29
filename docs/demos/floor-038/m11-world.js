// AI-assisted（Claude Code）· 第 38 層 M11 林口→初見 的節奏占位：世界數學（不依賴 three，可在 Node 直接載入）。
// 完全沿用 M8 的 m2road 實走路線（林口→下山路→山嘴→初見），不改路線、不改地形，只在路旁放可替換的白盒占位量體：
// 0–150 m 不放任何東西（保留林口見巨橋）；150–350 m 三段短林帶；350–550 m 一處山肩（谷側）與一段約 30 m、谷側敞開的岩簷；
// 山嘴之後不放（保留過彎同時看見平原城與洞內城）。沿途沒有新玩法；量體只有樹幹、岩壁與山肩有碰撞，路面全寬保持可走。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';
import * as M8 from './m8-world.js';

const { rnd, lerp } = W1;
const R = M8.ROUTE.m2road, PTS = R.pts; // [x, n, 地面高, 自林口起的里程]
export const I_RV = PTS.reduce((b, p, i) => (Math.hypot(p[0] - W2.RV[0], p[1] - W2.RV[1]) < Math.hypot(PTS[b][0] - W2.RV[0], PTS[b][1] - W2.RV[1]) ? i : b), 0);
export const S_RV = PTS[I_RV][3]; // 林口到初見點的圖上里程（約 716 m）
export function at(d) { // 里程 d 處的路心、切線與右手法線
  let i = 1;
  while (i < PTS.length - 1 && PTS[i][3] < d) i++;
  const a = PTS[i - 1], b = PTS[i], t = Math.min(1, Math.max(0, (d - a[3]) / (b[3] - a[3] || 1))), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tn = (b[1] - a[1]) / l;
  return { d, p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], t: [tx, tn], r: [tn, -tx] };
}
export const off = (o, s) => [o.p[0] + o.r[0] * s, o.p[1] + o.r[1] * s];
const hill = (d) => { const o = at(d); return M8.groundY(...off(o, 10)) >= M8.groundY(...off(o, -10)) ? 1 : -1; }; // 靠山側（右手為 +1）

export const SEG = { bridge: [0, 150], forest: [150, 350], rock: [350, 550] };
export const BELTS = [[178, 212], [240, 272], [300, 342]]; // 三段短林帶，中間留空隙換節奏；第一段離 150 m 界線 28 m，不擋前段看橋
export const TREES = [];
for (const [d0, d1] of BELTS) for (let d = d0, i = 0; d < d1; d += 5.5, i++) for (const sd of [-1, 1]) {
  if (rnd(Math.round(d), sd + 7) < 0.2) continue;
  const o = at(d), p = off(o, sd * (5.6 + 7 * rnd(i + sd, Math.round(d0)))), q = M8.nearRoute(p[0], p[1], 12);
  if (q && q.d < 4.6) continue; // 樹幹離任何路心 ≥ 4.6 m（路面半寬 3 m）
  TREES.push({ x: p[0], n: p[1], y: M8.groundY(p[0], p[1]), r: 0.7, h: 10 + 5 * rnd(i, sd + 3), cr: 3 + 1.6 * rnd(sd + 5, i) });
}
// 岩簷：約 30 m，靠山側一道岩壁、頂板蓋過路面、谷側敞開；淨空以板底對板下最高地面計
export const EAVE = { d0: 432, d1: 462, side: hill(447), wall0: 4.8, wall1: 9, out: 4.2, clear: 4.6, thick: 2.4, st: [] };
for (let d = EAVE.d0; d <= EAVE.d1 + 0.01; d += 3) {
  const o = at(d);
  let g = -1e9;
  for (let s = -EAVE.out; s <= EAVE.wall0 + 0.01; s += 1.5) g = Math.max(g, M8.groundY(...off(o, s * EAVE.side)));
  EAVE.st.push({ ...o, yb: g + EAVE.clear });
}
// 山肩：谷側一塊壓近路緣的岩肩，短暫遮住谷側視野，過後才到岩簷的開口
export const SHOULDER = { d0: 378, d1: 404, side: -hill(391), o0: 5.2, o1: 13, h: 6 };
export const STRIPS = [{ name: '岩簷岩壁', d0: EAVE.d0, d1: EAVE.d1, side: EAVE.side, o0: EAVE.wall0, o1: EAVE.wall1 }, { name: '山肩', d0: SHOULDER.d0, d1: SHOULDER.d1, side: SHOULDER.side, o0: SHOULDER.o0, o1: SHOULDER.o1 }];
const BB = [1e9, -1e9, 1e9, -1e9];
for (const p of [...TREES.map((t) => [t.x, t.n]), ...STRIPS.flatMap((s) => [at(s.d0).p, at(s.d1).p, at((s.d0 + s.d1) / 2).p])]) { BB[0] = Math.min(BB[0], p[0] - 18); BB[1] = Math.max(BB[1], p[0] + 18); BB[2] = Math.min(BB[2], p[1] - 18); BB[3] = Math.max(BB[3], p[1] + 18); }
export function lateral(x, n) { // 相對 m2road 的里程與右手側向位移；離路 > 16 m 為 null
  const q = R.poly.query(x, n, 16);
  if (!q) return null;
  const i = Math.min(q.i, PTS.length - 2), a = PTS[i], b = PTS[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { d: R.poly.at(q, 3), o: ((x - a[0]) * (b[1] - a[1]) - (n - a[1]) * (b[0] - a[0])) / l };
}
export function solid(x, n) {
  if (x < BB[0] || x > BB[1] || n < BB[2] || n > BB[3]) return false;
  for (const t of TREES) if (Math.abs(x - t.x) < t.r && Math.hypot(x - t.x, n - t.n) < t.r) return true;
  const q = lateral(x, n);
  if (!q) return false;
  for (const s of STRIPS) if (q.d >= s.d0 && q.d <= s.d1 && q.o * s.side >= s.o0 && q.o * s.side <= s.o1) return true;
  return false;
}
export function eaveClear() { // 岩簷下可走範圍（路心 ±3 m）的最小淨空
  let min = 1e9, where = null;
  for (const s of EAVE.st) for (let o = -3; o <= 3; o += 1) { const p = off(s, o), c = s.yb - M8.groundY(p[0], p[1]); if (c < min) { min = c; where = p; } }
  return { min, where };
}
export const massNear = (d0, d1, r) => { // 里程 d0–d1 的路段周圍 r 公尺內的占位量體數
  let k = 0;
  for (let d = d0; d <= d1; d += 5) { const p = at(d).p; for (const t of TREES) if (Math.hypot(t.x - p[0], t.n - p[1]) < r) k++; for (const s of STRIPS) for (let e = s.d0; e <= s.d1; e += 5) { const c = off(at(e), s.side * (s.o0 + s.o1) / 2); if (Math.hypot(c[0] - p[0], c[1] - p[1]) < r) k++; } }
  return k;
};

const G11 = 'M11 林口→初見';
const wv = (id, name, d, el) => { const o = at(d); return { id, mode: 'walk', grp: G11, name, p: o.p, az: W2.bearingTo(o.p, at(d + 18).p), el }; };
export const VIEWS11 = [wv('a-belt', '第一段林帶前（約 165 m）', 165, 0), wv('a-shoulder', '山肩前（約 370 m）', 370, 0), wv('a-eave', '岩簷入口（約 426 m）', 426, 2), wv('a-bend', '山嘴前（初見前約 95 m）', S_RV - 95, -2)];
export const TOURS11 = [{ id: 'approach', name: 'M11 林口→短林帶→山肩→岩簷→山嘴→初見', pts: PTS.slice(0, I_RV + 1) }];
if (!M8.HOOK.solids.includes(solid)) {
  M8.HOOK.solids.push(solid);
  M8.EXTRA.views.push(...VIEWS11);
  M8.EXTRA.tours.push(...TOURS11);
}
export const NOTES = [
  '林帶、山肩與岩簷都是可替換的占位量體；位置以里程定義，路線改動時會跟著移。',
  '岩簷與山肩的確切形狀、是否改路彎曲屬下一輪；本輪不動 M2 下山路與地形。',
  '林口見巨橋與過彎見兩半城的畫面感受仍需層主審圖；QA 只驗視線與量體位置。',
];
