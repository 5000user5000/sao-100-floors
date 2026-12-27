// AI-assisted（Claude Code）· 第 38 層 M1 空間白盒：世界數學（不依賴 three）。
// 世界座標：x 東、n 北、y 上，1 單位 = 1 m，零點 = 西南寬河段常水面。three 內為 (x, y, −n)。
// 地形是 A2 自建解析函式（不讀舊 heightmap／map.yaml）。所有數值為白盒試值。
export const R = 3150, EYE = 1.62, D2R = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
// 擴充點（預設全部關閉；M1 不註冊，行為不變）。延伸頁（m2 起）在載入 m1.js 之前填入：
// height(x,n,h)→h、tint(x,n,h,c)→c、refine(cx,cn)→地形格細分數、noTree(x,n)→bool、segs[名稱]={inside,walkY}，其餘見 m1.js。
export const EXT = { height: null, tint: null, refine: null, noTree: null, segs: {} };

// ---- 雜訊
function hash(i, j) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const rnd = hash;
export function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export function fbm(x, y) {
  return 0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 17, y * 2.1 - 9) + 0.15 * vnoise(x * 4.3 - 5, y * 4.3 + 31);
}

// ---- 兩個局部座標框
// 東段峽谷：原點 G0（峽谷口），s 沿橋軸朝主殿（方位 50°），d 為南岸方向（右手，正值＝古道側）。
const GH = 50 * D2R;
export const G = { x0: 1000, n0: 480, ax: Math.sin(GH), an: Math.cos(GH), px: Math.cos(GH), pn: -Math.sin(GH), L: 1400, heading: 50 };
export const toG = (x, n) => { const ex = x - G.x0, en = n - G.n0; return [ex * G.ax + en * G.an, ex * G.px + en * G.pn]; };
export const fromG = (s, d) => [G.x0 + s * G.ax + d * G.px, G.n0 + s * G.an + d * G.pn];
// 西段林口：原點 V（林口眼位），a 沿預設視線（方位 80°），b 為右手。
const WH = 80 * D2R;
export const W = { x0: -1900, n0: 500, fx: Math.sin(WH), fn: Math.cos(WH), rx: Math.cos(WH), rn: -Math.sin(WH), heading: 80, y: 152 };
export const toW = (x, n) => { const ex = x - W.x0, en = n - W.n0; return [ex * W.fx + en * W.fn, ex * W.rx + en * W.rn]; };
export const fromW = (a, b) => [W.x0 + a * W.fx + b * W.rx, W.n0 + a * W.fn + b * W.rn];

// ---- 折線工具
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return p1.map((_, i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}
export function spline(pts, sub) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) out.push(cr(p0, p1, p2, p3, k / sub));
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}
export function makePoly(pts) {
  const C = 8, chunks = [];
  for (let i = 0; i < pts.length - 1; i += C) {
    const j = Math.min(pts.length - 1, i + C);
    let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9;
    for (let k = i; k <= j; k++) { x0 = Math.min(x0, pts[k][0]); x1 = Math.max(x1, pts[k][0]); n0 = Math.min(n0, pts[k][1]); n1 = Math.max(n1, pts[k][1]); }
    chunks.push([i, j, x0, x1, n0, n1]);
  }
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return {
    pts, len, total: len[len.length - 1],
    query(x, n, maxD) {
      let best = maxD * maxD, bi = -1, bt = 0;
      for (const c of chunks) {
        const dx = Math.max(c[2] - x, 0, x - c[3]), dn = Math.max(c[4] - n, 0, n - c[5]);
        if (dx * dx + dn * dn >= best) continue;
        for (let k = c[0]; k < c[1]; k++) {
          const p = pts[k], q = pts[k + 1], vx = q[0] - p[0], vn = q[1] - p[1], L2 = vx * vx + vn * vn;
          let t = L2 > 0 ? ((x - p[0]) * vx + (n - p[1]) * vn) / L2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = p[0] + vx * t - x, en = p[1] + vn * t - n, dd = ex * ex + en * en;
          if (dd < best) { best = dd; bi = k; bt = t; }
        }
      }
      return bi < 0 ? null : { d: Math.sqrt(best), i: bi, t: bt };
    },
    at(q, c) { return lerp(pts[q.i][c], pts[q.i + 1][c], q.t); },
  };
}

// ---- 巨橋（同一條中線，西端越界、東端接主殿三樓）
export const BRIDGE_Y0 = 335, BRIDGE_Y1 = 470;
// 分層退縮的梯形船腹：w0 底寬、w1 頂寬；trim＝距中線末端（s = L+70）提前收止的長度
export const TIERS = [
  { y0: 440, y1: 470, w0: 112, w1: 120, trim: 100 },
  { y0: 405, y1: 440, w0: 92, w1: 104, trim: 140 },
  { y0: 370, y1: 405, w0: 70, w1: 84, trim: 180 },
  { y0: 335, y1: 370, w0: 44, w1: 60, trim: 220 },
];
export const BRIDGE = makePoly(spline([
  [-3900, 1160], [-3000, 1110], [-2400, 1050], [-1800, 930], [-1200, 800], [-200, 560], [450, 455], [850, 440],
  fromG(150, 0), fromG(400, 0), fromG(700, 0), fromG(1000, 0), fromG(1300, 0), fromG(G.L + 70, 0),
], 14));
export function bridgeHalfW(y) {
  for (const t of TIERS) if (y >= t.y0 && y <= t.y1) return lerp(t.w0, t.w1, (y - t.y0) / (t.y1 - t.y0)) / 2;
  return 0;
}

// ---- 厄利達諾斯河（[x, n, 水面, 半寬]）
export const wlS = (s) => (s <= 0 ? 45 : s < 900 ? 45 + (40 * s) / 900 : s < 1060 ? 85 + (20 * (s - 900)) / 160 : 105);
// 河心蜿蜒；接近天階時收回橋軸，水源池正對階前碼頭
export const rc = (s) => (80 * Math.sin(s / 150) - 20) * ss(s / 200) * (1 - ss((s - 1000) / 90));
export const SPRING_S = 1090; // 湧泉池（天階前碼頭下的泉口）
const riverPts = [];
for (let s = SPRING_S; s > 0; s -= 30) { const [x, n] = fromG(s, rc(s)); riverPts.push([x, n, wlS(s), 16]); }
// 平原段：加寬，並有一段朝林口縱向流來的長河灣（林口右前 16–21°、700–1650 m），再向右繞出畫面
spline([
  [1000, 480, 45, 18], [640, 250, 24, 22], [330, 330, 10, 30], [0, 60, 6, 40], [-280, 300, 4, 48], [-600, 400, 2, 54],
  [-900, 300, 1, 58], [-1200, 370, 0, 60], [-1380, 170, 0, 58], [-1330, -120, 0, 52], [-1560, -300, -1, 48],
  [-1850, -640, -3, 45], [-2250, -900, -5, 45], [-2750, -1450, -8, 45], [-3050, -1800, -8, 45],
], 8).forEach((p) => riverPts.push(p));
export const RIVER = makePoly(riverPts);

// ---- 可走路面
export const pathD = (s) => 300 - 130 * ss((s - 950) / 330); // 東段古道中線到橋軸的距離
export const E_PATH_HW = 3.75, E_Y = 318;
const ePts = [];
for (let s = 480; s <= 1372; s += 12) { const [x, n] = fromG(s, pathD(s)); ePts.push([x, n, E_Y, s]); }
export const EPATH = makePoly(ePts);
// 西段林徑：[a, b, 路面高]，石門 → 林口 → 下山起點
// ENTRY_DB：只在 &art=17（M17–M20 共用）把石門與林徑第一段往山側平移（b 減 7 m；Node 與其他頁＝0，原樣）。
// 石門起點、門後岩體、門牆（m1-build）、石門視點與地標（m3-world）同步平移；高度與坡度不變。
// ENTRY20（M20 入口修正 2）：只在 &art=17&land=20 把石門搬到林口平台前約 38 m（真實的短路線，不是傳送）；此時 ENTRY_DB＝0（第一段整段換掉）。
// 點數與林口點的索引（25）都不變：索引 16 起（林口前約 22 m 的原曲線、葉簾、平台、下山口）逐點相同；索引 0–15 改成一段 15 m 的左彎，
// 起點在原曲線左側（山壁側），石門朝右前方，背後的岩體是左前方巨岩壁伸出的一道岩嘴（離下山路 50 m 以上）。其餘網址與 Node＝null，路線原樣。
const QS17 = (() => { try { return new URLSearchParams((globalThis.location && globalThis.location.search) || ''); } catch (e) { return null; } })();
export const ENTRY20 = QS17 && QS17.get('art') === '17' && QS17.get('land') === '20' ? {} : null;
export const ENTRY_DB = !ENTRY20 && QS17 && QS17.get('art') === '17' ? -7 : 0;
const wXY = ([a, b, y]) => [...fromW(a, b), y];
const wPts = spline([
  [-172, 20, 160], [-120, 2, 158], [-70, 14, 156], [-28, 2, 153.5], [-6, 0, 152.2], [0, 0, 152], [1.2, 5, 151.8], [0, 11, 151], [-40, 40, 146.5], [-85, 72, 142.5],
].map(wXY), 5);
if (ENTRY_DB) { // 只換第一跨的 5 個點（點數不變）：終點 [-120, 2] 的位置與切線同原曲線（C1 相接），其後各點逐一相同；高度同原式
  const e = [[-172, 28, 160], [-172, 20 + ENTRY_DB, 160], [-120, 2, 158], [-70, 14 + ENTRY_DB, 156]].map(wXY);
  for (let k = 0; k < 5; k++) wPts[k] = cr(e[0], e[1], e[2], e[3], k / 5);
}
if (ENTRY20) { // Hermite 曲線：S（石門前）→ Q（原曲線索引 16），Q 的位置與切線方向同原曲線；高度由 Q 順原坡度（約 6%）往回抬
  const Q = wPts[16].slice(), [qa, qb] = toW(Q[0], Q[1]), tq = [wPts[17][0] - wPts[15][0], wPts[17][1] - wPts[15][1]], lq = Math.hypot(tq[0], tq[1]) || 1;
  const f0 = [(W.fx + W.rx) * Math.SQRT1_2, (W.fn + W.rn) * Math.SQRT1_2], K = 15; // 出門方向：林口軸向右偏 45°
  const S = [...fromW(qa - 13, qb - 7.5), Q[2] + 0.95], m0 = [f0[0] * K, f0[1] * K, -0.9], m1 = [(tq[0] / lq) * K, (tq[1] / lq) * K, -0.9];
  for (let k = 0; k < 16; k++) { const t = k / 16, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2; wPts[k] = [0, 1, 2].map((c) => h00 * S[c] + h10 * m0[c] + h01 * Q[c] + h11 * m1[c]); }
  const c0 = [S[0] - 16 * f0[0], S[1] - 16 * f0[1]], [ca] = toW(c0[0], c0[1]), c1 = fromW(ca - 2, -52), vpP = wPts[7].slice(0, 2);
  Object.assign(ENTRY20, {
    p: [S[0], S[1]], y: S[2], f: f0, r: [f0[1], -f0[0]], // 起點、路面高、出門方向與右手方向（世界 x／n）
    seg: [c0[0], c0[1], c1[0], c1[1]], R: 32, H: 20, // 門後岩嘴：自門後 16 m 伸向巨岩壁腳的膠囊形，頂面高出門前路面約 20 m
    vp: vpP, brg: (Math.atan2(wPts[14][0] - vpP[0], wPts[14][1] - vpP[1]) / D2R + 360) % 360, // 石門視點與地標：門前約 7 m 的路面
  });
}
export const WPATH = makePoly(wPts);
export const W_PATH_HW = 2.2;
export const TERRACE = { c: fromW(-1, 0), r: 5.5 }; // 前緣距林口眼位 4.5 m
export const TERRACE_AB = [-1, 0];
export const COLS = [-235, -105, 105, 235].map((d) => ({ d, c: fromG(G.L, d), r: 26 })); // 四根巨柱
const E_RECTS = [
  [1262, G.L - 28, 167.2, 296], // 前庭
  [G.L - 28, G.L + 62, -286, 286], // 二樓柱廊
];
export function inside(seg, x, n) {
  if (EXT.segs[seg]) return EXT.segs[seg].inside(x, n);
  if (seg === 'west') {
    if (WPATH.query(x, n, 2.3)) return true;
    return Math.hypot(x - TERRACE.c[0], n - TERRACE.c[1]) <= TERRACE.r;
  }
  for (const c of COLS) if (Math.hypot(x - c.c[0], n - c.c[1]) < c.r + 0.8) return false;
  const [s, d] = toG(x, n);
  for (const r of E_RECTS) if (s >= r[0] && s <= r[1] && d >= r[2] && d <= r[3]) return true;
  return !!EPATH.query(x, n, 3.4);
}
export const walkY = (seg, x, n) => (EXT.segs[seg] ? EXT.segs[seg].walkY(x, n) : seg === 'west' ? height(x, n) + 0.25 : E_Y);
// 同一套碰撞給手動行走、自走與 QA：出界就沿邊滑動，滑不動就停。
export function tryMove(seg, x, n, dx, dn) {
  if (inside(seg, x + dx, n + dn)) return [x + dx, n + dn];
  for (const ang of [0.5, -0.5, 1.0, -1.0, 1.4, -1.4]) {
    const c = Math.cos(ang), s = Math.sin(ang), ex = (dx * c - dn * s) * c, en = (dx * s + dn * c) * c;
    if (inside(seg, x + ex, n + en)) return [x + ex, n + en];
  }
  return [x, n];
}

// ---- 地形
const RIDGES = [ // [ax, an, bx, bn, 高, 影響半寬]
  [-2900, 1750, -700, 1550, 700, 650], // 西北主稜（橋北）
  [-2750, 330, -2080, 560, 340, 430], // 林口所在的山
  [-2080, 560, -2060, 250, 230, 220], // 遮主城的山嘴
  [-2900, -300, -2300, 150, 200, 300], // 湖西支稜
  [560, 1025, 1699, 1980, 690, 620], // 峽谷北岸（西端後退，林口看橋多留一段天空）
  [1597, 2, 2631, 870, 650, 620], // 峽谷南岸
  [2256, 1535, 2256, 1535, 795, 700], // 主峰
  [2700, -300, 2300, -1500, 420, 500],
  [-400, 1900, 600, 2300, 560, 600],
];
function segDist(x, n, r) {
  const vx = r[2] - r[0], vn = r[3] - r[1], L2 = vx * vx + vn * vn;
  let t = L2 > 0 ? ((x - r[0]) * vx + (n - r[1]) * vn) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(r[0] + vx * t - x, r[1] + vn * t - n);
}
const plain = (x, n) => 12 + 42 * ss(x / 1000) + (fbm(x / 300, n / 300) - 0.5) * 5;
// 平滑取大：兩面相交處留 k 尺度的崖錐，避免山腳在網格上出現鋸齒折線
const smax = (a, b, k) => { const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1); return lerp(b, a, h) + k * h * (1 - h); };

// 東段山體頂面（未扣谷地與殿身空間）。屋頂上方懸出的岩體（m1-build）沿用同一個頂面。
function eastMass(x, n, s, d, P) {
  const u = s - G.L, ad = Math.abs(d);
  let M = 475 + (d > 0 ? 185 * ss((d - 250) / 450) : 225 * ss((-d - 250) / 250));
  const rr = Math.hypot(u - 240, d) / 700;
  if (rr < 1) { const g = 1 - rr * rr; M = Math.max(M, 400 + 395 * g * g); }
  M += (fbm(x / 170, n / 170) - 0.5) * 90 * Math.max(ss((ad - 345) / 160), ss((u - 110) / 120));
  // 主殿山腹：自山牆正面後方起整片抬高，從頂上與兩翼包住殿身（古道前望時高過山牆頂的後退視差）
  const wB = ss((u + 85) / 45) * (1 - ss((u - 120) / 230)) * (1 - ss((ad - 380) / 260));
  if (wB > 0) M = lerp(M, Math.max(M, 844 - 0.0003 * d * d - 12 * fbm(x / 60, n / 60)), wB);
  M *= 1 - 0.3 * ss((u - 350) / 450);
  const env = lerp(ss((s + 150) / 350), ss((s + 420) / 250), ss((100 - d) / 200));
  return P + (M - P) * env;
}
export function massifY(x, n) { const [s, d] = toG(x, n); return eastMass(x, n, s, d, plain(x, n)); }
function eastDesign(x, n, s, d, P) {
  const u = s - G.L, ad = Math.abs(d);
  if (u > -22 && u < 89 && ad < 314) return 95; // 主殿嵌入的山腹空間（由建築量體填滿）
  const M = eastMass(x, n, s, d, P);
  const wl = wlS(s);
  let fl = wl + 3 + 16 * ss((Math.abs(d - rc(s)) - 45) / 170);
  const head = 99 + 134 * clamp((u + 260) / 224, 0, 1); // 湧泉以上的谷頭坡（天階下方）
  if (head > fl) fl = head;
  const k = ss((u + 200) / 160), kS = lerp(2.2, 9, k), kN = lerp(2.6, 9, k);
  const dE = pathD(s) - E_PATH_HW, dM0 = dE + 19.5, dM = lerp(dM0, Math.max(dM0, 300), ss((s - 1180) / 82));
  const wn = 16 * (vnoise(s / 38, d / 26) - 0.5);
  const sw = d >= dM ? 317.4 + kS * (d - dM) : d >= dE ? 317.4 : 317.4 - 2.4 * (dE - d) + wn * ss((dE - d - 6) / 14);
  // 北岸：山腳線進退成扶壁與溝谷，壁面每約 75 m 一道可長樹的緩階；近主殿收斂回平整
  const rel = 1 - k;
  const dn = lerp(330, 300, ss((s - 1000) / 350)) + rel * (44 * (fbm(s / 190, 7.3) - 0.5) + 14 * Math.sin(s / 61));
  let e = kN * (-d - dn) + wn;
  if (e > 0) e -= 10 * Math.sin(e / 12) * ss(e / 45) * rel;
  const nw = wl + e;
  // 殿身兩翼外側（|d| ≥ 314）自柱廊線起即為整面山壁，緊貼翼牆；正面與柱廊範圍不變
  const Gv = smax(smax(fl, nw, 20), sw, 12) + 2000 * Math.max(ss((u - 55) / 34), ad >= 314 ? ss((u + 20) / 12) : 0);
  return Math.min(M, Gv);
}
function westDesign(x, n, a, b) {
  const t = 0.5 * a + 0.866 * b; // 下坡方向（東南）
  let h = t >= 2 ? 152 - 0.72 * (t - 2) : t > -10 ? 152 : t > -126 ? 152 + 0.12 * (-10 - t) : 165.92 + 0.55 * (-126 - t);
  h += (fbm(x / 40, n / 40) - 0.5) * 5;
  const cw = ss((-b - 45) / 55) * (1 - ss((a - 195) / 55)) * ss((a + 330) / 60); // 左前方巨岩壁
  if (cw > 0) h = lerp(h, Math.max(h, 152) + 150 + (fbm(x / 55, n / 55) - 0.5) * 30, cw);
  if (ENTRY20) { // 短入口：門後岩嘴（平頂、邊緣收回原地表，沒有斷階；林徑與下山路的整平在後面照做）
    const gr = segDist(x, n, ENTRY20.seg) / ENTRY20.R;
    if (gr < 1) h = lerp(h, Math.max(h, ENTRY20.y - 1 + ENTRY20.H + 3 * fbm(x / 17, n / 17)), 1 - ss((gr - 0.6) / 0.4));
  } else {
    const gr = Math.hypot(a + 188, b - 20 - ENTRY_DB) / 34; // 石門背後的岩體
    if (gr < 1) h = Math.max(h, 158 + 26 * (1 - gr * gr));
  }
  const q = WPATH.query(x, n, 14);
  if (q) h = lerp(h, WPATH.at(q, 2), 1 - ss((q.d - 4.5) / 6));
  return lerp(h, 152, 1 - ss((Math.hypot(a - TERRACE_AB[0], b - TERRACE_AB[1]) - TERRACE.r) / 5)); // 平台前緣貼近眼位，其外即落坡
}
export function height(x, n) {
  const P = plain(x, n);
  let m4 = 0;
  for (const r of RIDGES) {
    const dd = segDist(x, n, r);
    if (dd < r[5]) { const t = dd / r[5], g = 1 - t * t, v = r[4] * g * g; m4 += v * v * v * v; }
  }
  const pl = 140 * ss((-n - 1250 + 180 * Math.sin(x / 650)) / 260); // 南方高原
  m4 += pl * pl * pl * pl;
  let h = P + Math.sqrt(Math.sqrt(m4)) * (0.86 + 0.28 * fbm(x / 210, n / 210));
  const [s, d] = toG(x, n);
  const wE = ss((s + 650) / 200) * (1 - ss((s - G.L - 560) / 200)) * (1 - ss((Math.abs(d) - 800) / 250));
  if (wE > 0) h = lerp(h, eastDesign(x, n, s, d, P), wE);
  const [a, b] = toW(x, n);
  const wW = 1 - ss((Math.hypot(a, b) - 300) / 240);
  if (wW > 0) h = lerp(h, Math.max(P, westDesign(x, n, a, b)), wW);
  if (h > 270 && s < G.L - 250) { // 橋下淨空：山體不得貼近橋腹
    const q = BRIDGE.query(x, n, 400);
    if (q) { const lim = 270 + Math.max(0, q.d - 130) * 1.5; if (h > lim) h = lim; }
  }
  const rq = RIVER.query(x, n, 200);
  if (rq) { // 河槽與緩岸（緩岸讓林口的低視角看得到水面）
    const bed = RIVER.at(rq, 2) - 2.5;
    if (h > bed) h = lerp(h, bed, 1 - ss((rq.d - RIVER.at(rq, 3) - 25) / 110));
  }
  return EXT.height ? EXT.height(x, n, h) : h;
}

// 地表配色：[r, g, b, 層岩權重]。淺暖象牙白石、碧綠山林、赭黃層岩。
const MEADOW = [0.50, 0.66, 0.40], FOREST = [0.26, 0.50, 0.33], DRY = [0.62, 0.64, 0.40];
const IVORY = [0.84, 0.80, 0.70], OCHRE = [0.78, 0.62, 0.36], SAND = [0.80, 0.75, 0.58], DUST = [0.80, 0.75, 0.62];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export function biome(x, n, h, slope) {
  const [s, d] = toG(x, n);
  const east = ss((s + 200) / 700) * (1 - ss((Math.abs(d) - 900) / 300));
  const rock = ss((slope - 0.7) / 0.5);
  const v = 0.9 + 0.2 * vnoise(x / 23, n / 23);
  let c = mix3(MEADOW, FOREST, ss((h - 50) / 110));
  c = mix3(c, DRY, 0.55 * east * ss((s - 300) / 900));
  c = mix3(c, IVORY, 0.8 * ss((h - 560) / 170));
  c = mix3(c, mix3(IVORY, OCHRE, 0.18 + 0.62 * east), rock);
  const rq = RIVER.query(x, n, 170);
  if (rq) c = mix3(c, SAND, 0.8 * (1 - ss((rq.d - RIVER.at(rq, 3) - 55) / 40))); // 沙岸落在實際水線外側
  if (s > 440 && s < G.L - 20) { // 古道岩棚
    const dE = pathD(s) - E_PATH_HW;
    if (d > dE - 1 && h > 316 && h < 319) c = mix3(c, DUST, 0.75);
  }
  const wq = WPATH.query(x, n, 8);
  if (wq) c = mix3(c, DUST, 0.6 * (1 - ss((wq.d - 3) / 5)));
  if (EXT.tint) c = EXT.tint(x, n, h, c);
  return [c[0] * v, c[1] * v, c[2] * v, rock];
}

// ---- 視點（單一世界座標；切視點只移動相機）
const vp = (id, key, name, seg, p, bearing, pitch) => ({ id, key, name, seg, x: p[0], n: p[1], bearing, pitch });
export const VIEWPOINTS = [
  vp('mouth', '1', '林口', 'west', fromW(0, 0), 80, 3),
  vp('gate', '2', '石門', 'west', ENTRY20 ? ENTRY20.vp : fromW(-164, 18 + ENTRY_DB), ENTRY20 ? ENTRY20.brg : 60, 0),
  vp('fwd', '3', '古道前望', 'east', fromG(800, 300), 32, 9), // 同一路面與眼高；退 100 m、左轉上仰，收進四柱、嵌山三層與橋接三樓
  vp('side', '4', '古道側望', 'east', fromG(900, 300), 320, 0),
  vp('down', '5', '臨崖低頭', 'east', fromG(900, 296.75), 320, -40),
  vp('join', '6', '接殿', 'east', fromG(1290, 230), 341.4, 22),
  vp('hall', '7', '二樓柱廊', 'east', fromG(G.L + 20, 170), 320, 4),
];
// 遮擋測試點（未建區域以測試點代替）
export const HIDDEN = [
  { name: '主殿山牆頂', p: [...fromG(G.L, 0), 730] },
  { name: '三樓橋頭門', p: [...fromG(G.L + 66, 0), 530] },
  { name: '橋東端', p: [...fromG(G.L - 30, 0), 455] },
  { name: '橋西端（越界處）', p: [-3150, 1120, 400] },
  { name: '主城（測試點，未建）', p: [-2380, 80, 45] },
  { name: '湖心島殿頂（測試點，未建）', p: [-2650, -150, 112] },
];

// ---- 自走路線（與手動行走共用 inside／tryMove）
export const ROUTES = {
  west: WPATH.pts.map((p, i) => (Math.hypot(p[0] - W.x0, p[1] - W.n0) < 0.01 ? { p, hold: 3, look: [80, 3], name: '林口' } : { p, i })),
  east: [],
};
for (let s = 600; s <= 1360; s += 20) {
  ROUTES.east.push({ p: fromG(s, pathD(s)) });
  if (s === 900) {
    ROUTES.east.push({ p: fromG(900, 300), hold: 2, look: [320, 0], name: '側望' });
    ROUTES.east.push({ p: fromG(900, 296.75), hold: 3, look: [320, -40], name: '低頭' }, { p: fromG(900, 300) });
  }
}
ROUTES.east.push({ p: fromG(1385, 170) }, { p: fromG(G.L + 25, 170), name: '柱間入廊' }, { p: fromG(G.L + 25, 40), hold: 3, look: [50, 8], name: 'Boss 門前' });
export function simulateRoute(seg) {
  const route = ROUTES[seg];
  let [x, n] = route[0].p, len = 0;
  if (!inside(seg, x, n)) return { ok: false, len: 0, failAt: 0, why: '起點不在路面' };
  for (let i = 1; i < route.length; i++) {
    const [tx, tn] = route[i].p;
    let guard = Math.hypot(tx - x, tn - n) * 12 + 200;
    for (;;) {
      const dist = Math.hypot(tx - x, tn - n);
      if (dist < 0.5) break;
      if (--guard < 0) return { ok: false, len, failAt: i, why: `第 ${i} 個路點被擋住` };
      const st = Math.min(0.25, dist), [nx, nn] = tryMove(seg, x, n, ((tx - x) / dist) * st, ((tn - n) / dist) * st);
      len += Math.hypot(nx - x, nn - n); x = nx; n = nn;
    }
  }
  return { ok: true, len, failAt: -1, why: '' };
}

// ---- 視線與投影（QA 用）
// 地形遮擋：沿視線每 step 公尺取樣解析地形。
export function terrainBlocks(from, to, step = 10) {
  const dx = to[0] - from[0], dn = to[1] - from[1], dy = to[2] - from[2], L = Math.hypot(dx, dn, dy), k = Math.ceil(L / step);
  for (let i = 1; i < k; i++) {
    const t = i / k;
    if (height(from[0] + dx * t, from[1] + dn * t) > from[2] + dy * t) return L * t;
  }
  return -1;
}
// 從 p 朝太陽 dir=[x, n, y]（單位向量）回推：'bridge'｜'terrain'｜'lit'
export function shadeAt(p, dir) {
  if (dir[2] <= 0.02) return 'terrain';
  for (let yy = BRIDGE_Y0 + 3; yy < BRIDGE_Y1; yy += 6) {
    const t = (yy - p[2]) / dir[2];
    if (t <= 0) continue;
    const x = p[0] + dir[0] * t, n = p[1] + dir[1] * t, q = BRIDGE.query(x, n, 62);
    if (q && q.d <= bridgeHalfW(yy) && toG(x, n)[0] < G.L - 30) return 'bridge';
  }
  for (let t = 15; t < 1800; t += 15) {
    const y = p[2] + dir[2] * t;
    if (y > 830) break;
    if (height(p[0] + dir[0] * t, p[1] + dir[1] * t) > y) return 'terrain';
  }
  return 'lit';
}
