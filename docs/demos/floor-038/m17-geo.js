// AI-assisted（Claude Code）· 第 38 層 M17 石門→林口＋出林後約 100 m 的自然環境樣段：純幾何與配置（不依賴 three／DOM，Node 可直接載入驗證）。
// 介面：buildSample(D, { q }) → { buckets, solids, views, tour, map, hero, curtain, stats, surf, trail, forestF, inSample }。
// 只在 &art=17 由 m17-art.js 載入；art=16 與未帶 art 時本檔不載入（例外：m10-check.js 會匯入本檔做純幾何檢查，故 ?qa=10 與 m10-verify.mjs 也會載入，但不建網格）。全部是疊加件：地形函式、路線、既有碰撞都不動。
// 座標：世界 (x, y, −n)。W 軸＝林口座標（a 沿林道前進方向、b 向右），沿用 m1-world 的 toW／fromW。
// 地表：2 m 格網，頂點高度＝max(解析地表, 4 m 近景地表片內插)＋5 cm，且與近景地表片同一條對角線——每個三角形都落在近景片的單一三角形內，
//       所以整片恆在近景片之上 5 cm 以上（不閃面、不沉入），岩壁再加只增不減的稜脊位移。
// 材質鍵：ground（地表與岩壁皮）、solid（樹幹枝、岩石與河岸淺水帶，k＝[0 樹皮｜1 岩｜2 水, 離地高]）、leaf（樹冠葉片與葉簾）、under（草蕨灌叢草花）。
// 分區：a／b／c／d 沿小徑分段、g0–g3 地表、e 鄰坡近中景補樹（取代讓出的遠景示意錐樹）、rv 河岸。原 drape（遠景雲影薄片）已移除，見檔內說明。
export const Q17 = ['high', 'mid', 'low'];
export const LIMIT17 = { tris: 215000, meshes: 24 };
export const OUT17 = 104; // 出林後納入樣段的下山道長度（m）
export const MAP17 = { a0: -204, b0: -116, sa: 424, sb: 212, w: 512, h: 256 }; // 資料圖在 W 軸上的範圍
const TAU = 6.2831853, D2R = Math.PI / 180;

const ICO17 = (() => { // 單位二十面體 0／1／2 級（20／80／320 面）
  const t = (1 + Math.sqrt(5)) / 2, nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const out = [{ v, f }];
  for (let L = 0; L < 2; L++) {
    const nv = v.slice(), nf = [], mid = new Map(), src = v;
    const m = (a, b) => { const k = a < b ? a * 4096 + b : b * 4096 + a; let i = mid.get(k); if (i === undefined) { i = nv.length; nv.push(nrm([src[a][0] + src[b][0], src[a][1] + src[b][1], src[a][2] + src[b][2]])); mid.set(k, i); } return i; };
    for (const [a, b, c] of f) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    v = nv; f = nf; out.push({ v, f });
  }
  return out;
})();

export function buildSample(D, opt = {}) {
  const { W1, W2, M8 } = D, { lerp, clamp, ss, rnd, fbm, toW, fromW } = W1;
  const q = Q17.includes(opt.q) ? opt.q : 'high', QD = q === 'high' ? 1 : q === 'mid' ? 0.62 : 0.36;
  // M20：高畫質把「背景層」的密度降到中畫質水準（QB），離徑較遠、被閉合層擋住的林下再降一級（QU），讓出面數給石門閉合層；近徑、葉簾、林口近景仍用 QD。中／低畫質 QB＝QU＝QD，不變。
  const QB = q === 'high' ? 0.62 : QD, QU = q === 'high' ? 0.3 : QD;
  const SHORT = !!W1.ENTRY20; // M20 入口修正 2（&art=17&land=20）：石門→林口只有約 38 m。以下凡是寫死里程的地方（林窗、分區、路心透光、閉合層）都看這個旗標；其餘網址與 Node＝false，原樣
  const gY = (x, n) => M8.groundY(x, n);
  const WP =M8.ROUTE.west.pts, RP = M8.ROUTE.m2road.pts, WL = WP[WP.length - 1][3];
  const station = (pts, d) => { let i = 1; while (i < pts.length - 1 && pts[i][3] < d) i++; const a = pts[i - 1], b = pts[i], t = clamp((d - a[3]) / (b[3] - a[3] || 1), 0, 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tn = (b[1] - a[1]) / l; return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], t: [tx, tn], r: [tn, -tx] }; };
  const offP = (s, o, f = 0) => [s.p[0] + s.r[0] * o + s.t[0] * f, s.p[1] + s.r[1] * o + s.t[1] * f];
  const steep = (x, n) => Math.hypot(gY(x + 1, n) - gY(x - 1, n), gY(x, n + 1) - gY(x, n - 1)) / 2;
  const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k], unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // ---------------------------------------------------------------- 小徑中線（全程里程 s：石門 0 → 林口 WL → 出林 WL＋d）
  const TRL = [];
  for (let d = 0; d < WL; d += 2) TRL.push([...station(WP, d).p, d]);
  TRL.push([...station(WP, WL).p, WL]);
  for (let d = 2; d <= OUT17 + 40; d += 2) TRL.push([...station(RP, d).p, WL + d]);
  const NT = TRL.length - 1, TS = new Float64Array(NT * 6);
  for (let i = 0; i < NT; i++) { const a = TRL[i], b = TRL[i + 1], dx = b[0] - a[0], dn = b[1] - a[1]; TS.set([a[0], a[1], dx, dn, 1 / (dx * dx + dn * dn || 1), a[2]], i * 6); }
  const S_END = WL + OUT17;
  function trail(x, n) { // 最近點：距離 d、里程 s、側向（右為正）
    let bd = 1e18, bs = 0, side = 1;
    for (let i = 0, k = 0; i < NT; i++, k += 6) {
      const ex0 = x - TS[k], en0 = n - TS[k + 1], dx = TS[k + 2], dn = TS[k + 3];
      let t = (ex0 * dx + en0 * dn) * TS[k + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ex0 - dx * t, en = en0 - dn * t, d2 = ex * ex + en * en;
      if (d2 < bd) { bd = d2; bs = TS[k + 5] + 2 * t; side = ex * dn - en * dx >= 0 ? 1 : -1; }
    }
    return { d: Math.sqrt(bd), s: bs, side };
  }

  // ---------------------------------------------------------------- 林相遮罩（0 開闊 … 1 密林）：林道兩側成林、右緣進退不齊、林口兩翼框景、三處林窗透光
  const edgeB = (a) => 24 + 8 * Math.sin(a / 23 + 0.7) + 7 * (fbm(a / 31 + 4.2, 1.7) - 0.5);
  const CL = (SHORT ? [] : [46, 92, 136]).map((s, i) => { const p = offP(station(WP, s), i % 2 ? -2.2 : 2.4); return { ab: toW(p[0], p[1]), p, r: 6.5 + i * 0.6, s }; });
  const forestF = (a, b) => {
    const main = (1 - ss((a + 4) / 9)) * (1 - ss((b - edgeB(a)) / 10)) * ss((a + 206) / 16);
    const am = Math.max(a, 0), wl = ss((-b - 4 - 0.55 * am) / 6) * (1 - ss((a - 24) / 16)) * ss((a + 8) / 6), wr = 0.8 * ss((b - 7 - am) / 5) * (1 - ss((a - 14) / 8)) * ss((a + 8) / 6) * (1 - ss((b - 24) / 8));
    let f = Math.max(main, wl, wr);
    for (const c of CL) f *= 1 - 0.78 * (1 - ss((Math.hypot(a - c.ab[0], b - c.ab[1]) - c.r * 0.45) / (c.r * 0.75)));
    return f;
  };

  // ---------------------------------------------------------------- 地表格網高度（與 4 m 近景地表片嵌套）
  const LIFT = 0.05, K4 = new Map(), K2 = new Map(), key = (i, j) => (i + 40000) * 80000 + (j + 40000);
  const g4 = (i, j) => { const k = key(i, j); let v = K4.get(k); if (v === undefined) K4.set(k, (v = gY(i * 4, j * 4))); return v; };
  const tri = (h00, h10, h01, h11, fx, fn) => (fx >= fn ? h00 + (h10 - h00) * fx + (h11 - h10) * fn : h00 + (h01 - h00) * fn + (h11 - h01) * fx);
  const patchY = (x, n) => { const i = Math.floor(x / 4), j = Math.floor(n / 4); return tri(g4(i, j), g4(i + 1, j), g4(i, j + 1), g4(i + 1, j + 1), x / 4 - i, n / 4 - j); };
  const bump = (x, n) => { // 岩壁皮：只在陡面加稜脊（順坡扶壁）、碎稜與層階；可走的緩坡為 0，高度只增不減
    const [a, b] = toW(x, n);
    if (b > -36 || a < -170 || a > 235) return 0;
    const w = ss((steep(x, n) - 0.6) / 0.6) * ss((-b - 38) / 8);
    if (w <= 0) return 0;
    const r1 = 1 - Math.abs(2 * fbm(a / 27 + 3.1, b / 70 - 1.7) - 1), r2 = 1 - Math.abs(2 * fbm(a / 9.5 + 11, b / 26 + 5) - 1);
    const yq = gY(x, n) / 7.5 + 0.9 * fbm(a / 45 + 2, b / 45), f = yq - Math.floor(yq);
    return w * (0.25 + 4.2 * r1 * r1 + 1.3 * r2 * r2 + 1.9 * (1 - f) * (1 - f));
  };
  const L2 = (p, q2) => { const k = key(p, q2); let v = K2.get(k); if (v === undefined) { const x = p * 2, n = q2 * 2; v = Math.max(gY(x, n), patchY(x, n)) + LIFT + bump(x, n); K2.set(k, v); } return v; };
  const surf = (x, n) => { const p = Math.floor(x / 2), q2 = Math.floor(n / 2); return tri(L2(p, q2), L2(p + 1, q2), L2(p, q2 + 1), L2(p + 1, q2 + 1), x / 2 - p, n / 2 - q2); };
  const dR = (a, b, r) => Math.min(a - r[0], r[1] - a, b - r[2], r[3] - b);
  const RF = [-194, 14, -46, 44], RS = [-2, 130, -46, 82], RC = [-150, 217, -104, -38];
  const depth = (x, n) => { const [a, b] = toW(x, n); let d = Math.max(dR(a, b, RF), dR(a, b, RS), dR(a, b, RC)); if (d < 9) { const t = trail(x, n); if (t.s > WL - 5) d = Math.max(d, 42 - t.d); } return d; };
  const NEAR17 = 265; // 出林後山路兩側這個距離內（鄰坡近中景）的遠景示意錐樹也由 M17 的樹取代；林內段維持 62 m，更遠的遠林不動
  const HG17 = station(WP, WL).p, HO17 = station(RP, 100).p; // 林口點、出林 100 m 點：以水平距離直接讓出遠景錐樹（不看最近路段，避免歸到林內支段而漏隱藏）；只用於隱藏，不作碰撞或造樹依據
  const inSample = (x, n) => { const [a, b] = toW(x, n); if ((a > -212 && a < 34 && b > -74 && b < 54) || (a >= 0 && a < 142 && b > -50 && b < 92)) return true; if (Math.hypot(x - HG17[0], n - HG17[1]) < 380 || Math.hypot(x - HO17[0], n - HO17[1]) < 320) return true; const t = trail(x, n); return t.d < (t.s > WL - 10 ? NEAR17 : 62); }; // 這個範圍內的遠景示意錐樹由 M17 自己的樹取代（樣段隱藏或卸除時還原）

  // ---------------------------------------------------------------- 合批桶
  const B = new Map();
  const bk = (zone, mat) => { const k = `${zone}|${mat}`; let o = B.get(k); if (!o) B.set(k, (o = { zone, mat, p: [], n: [], c: [], uv: [], w: [], k: [], i: [] })); return o; };
  function triFix(O, i0, i1, i2) { // 依頂點法線決定繞向（實心件單面繪製）
    const P = O.p, N = O.n, a = i0 * 3, b = i1 * 3, c = i2 * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const d = (uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]);
    if (d < 0) O.i.push(i0, i2, i1); else O.i.push(i0, i1, i2);
  }
  const zoneOf = (a, s) => (a > 3 || s > WL + 5 ? 'd' : SHORT ? (a < -84 ? 'a' : 'c') : s < 62 ? 'a' : s < 124 ? 'b' : 'c'); // 短入口：整段林徑歸 c 區，門後的背景林歸 a 區

  // ---------------------------------------------------------------- 地表與岩壁皮（M17.1／M17.2 的幾何；材質混合在 m17-art 的著色器）
  { const cs = [[-204, -116], [220, -116], [220, 96], [-204, 96]].map(([a, b]) => fromW(a, b));
    let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9;
    for (const p of [...cs, ...TRL.filter((t) => t[2] > WL - 6).flatMap((t) => [[t[0] - 44, t[1] - 44], [t[0] + 44, t[1] + 44]])]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); n0 = Math.min(n0, p[1]); n1 = Math.max(n1, p[1]); }
    const P0 = Math.floor(x0 / 2), P1 = Math.ceil(x1 / 2), Q0 = Math.floor(n0 / 2), Q1 = Math.ceil(n1 / 2), vid = new Map();
    const vert = (O, zi, p, q2) => {
      const k = key(p, q2) * 4 + zi; let i = vid.get(k);
      if (i !== undefined) return i;
      const x = p * 2, n = q2 * 2, y = L2(p, q2), fx = (L2(p + 1, q2) - L2(p - 1, q2)) / 4, fn = (L2(p, q2 + 1) - L2(p, q2 - 1)) / 4, l = Math.hypot(fx, 1, fn), [, b] = toW(x, n);
      i = O.p.length / 3; O.p.push(x, y, -n); O.n.push(-fx / l, 1 / l, fn / l); O.w.push(ss(depth(x, n) / 9), bump(x, n) > 0.02 || b < -52 ? 1 : 0);
      vid.set(k, i); return i;
    };
    for (let p = P0; p < P1; p++) for (let q2 = Q0; q2 < Q1; q2++) {
      if (depth(p * 2 + 1, q2 * 2 + 1) <= 0) continue;
      const [a] = toW(p * 2 + 1, q2 * 2 + 1), zi = a < -100 ? 0 : a < -20 ? 1 : a < 70 ? 2 : 3, O = bk(`g${zi}`, 'ground');
      const v00 = vert(O, zi, p, q2), v10 = vert(O, zi, p + 1, q2), v01 = vert(O, zi, p, q2 + 1), v11 = vert(O, zi, p + 1, q2 + 1);
      O.i.push(v00, v10, v11, v00, v11, v01);
    } }

  // ---------------------------------------------------------------- 基本件：管（樹幹、枝、根、倒木）、岩塊、葉片卡
  function tube(O, pts, rad, sides, col, kind, yBase) {
    const e = O.p.length / 3, m = pts.length, dd = unit([pts[m - 1][0] - pts[0][0], pts[m - 1][1] - pts[0][1], pts[m - 1][2] - pts[0][2]]), ref = Math.abs(dd[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    for (let i = 0; i < m; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), u = unit(cross(t, ref)), v = cross(t, u);
      for (let s = 0; s < sides; s++) {
        const th = (s / sides) * TAU, c = Math.cos(th), sn = Math.sin(th), r = rad(i, th), nx = u[0] * c + v[0] * sn, ny = u[1] * c + v[1] * sn, nz = u[2] * c + v[2] * sn, cc = typeof col === 'function' ? col(i) : col;
        O.p.push(pts[i][0] + nx * r, pts[i][1] + ny * r, pts[i][2] + nz * r); O.n.push(nx, ny, nz); O.c.push(cc[0], cc[1], cc[2]); O.k.push(kind, pts[i][1] + ny * r - yBase);
      }
    }
    for (let i = 0; i < m - 1; i++) for (let s = 0; s < sides; s++) { const a = e + i * sides + s, b = e + i * sides + ((s + 1) % sides); triFix(O, a, b, b + sides); triFix(O, a, b + sides, a + sides); }
  }
  const ROCKT = [[1, 0.97, 0.9], [0.92, 0.9, 0.86], [1.06, 0.98, 0.84], [0.86, 0.86, 0.85], [1.0, 0.93, 0.8]];
  const rocksFp = [], solids = [], grounded = []; // grounded：[名稱, x, n, 最低點 y, 地表 y]（接地判準用）
  function rock(zone, x, n, R, o = {}) { // 切面岩塊：二十面體經隨機平面削切→縮放→傾斜→旋轉；平滑法線保留稜面
    const seed = o.seed || 1, lv = o.lv ?? (R[0] > 1.6 ? 2 : R[0] > 0.42 ? 1 : 0), M = ICO17[lv], O = bk(zone, 'solid'), e = O.p.length / 3, gs = o.gf || surf, gc = gs(x, n), fr = Math.max(R[0], R[2]) * 0.6;
    let g = gc; // 嵌入：以腳印內最低的地表為基準（坡上的岩塊上坡側埋入、下坡側貼地，不再懸出黑底）
    if (fr > 0.3) for (let k = 0; k < 4; k++) g = Math.min(g, gs(x + (k === 0 ? fr : k === 1 ? -fr : 0), n + (k === 2 ? fr : k === 3 ? -fr : 0)));
    const yaw = TAU * rnd(seed, 3), tilt = (o.tilt ?? 0.35) * (rnd(seed, 5) - 0.3) * 2, cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cyc = g + (o.lift ?? R[1] * 0.26), cuts = [];
    for (let k = 0; k < 5 + lv * 2; k++) { const u = 2 * rnd(seed + k, 11) - 1, ph = TAU * rnd(seed + k, 13), s = Math.sqrt(1 - u * u); cuts.push([...unit([s * Math.cos(ph), u * 0.8 + 0.1, s * Math.sin(ph)]), 0.6 + 0.32 * rnd(seed + k, 17)]); }
    const V = M.v.map((v, k) => {
      const nz = 1 + 0.16 * (rnd(seed + k * 3, 19) - 0.5), p = [v[0] * nz, v[1] * nz, v[2] * nz];
      for (const c of cuts) { const d = p[0] * c[0] + p[1] * c[1] + p[2] * c[2] - c[3]; if (d > 0) { p[0] -= c[0] * d; p[1] -= c[1] * d; p[2] -= c[2] * d; } }
      const X = p[0] * R[0], Y = p[1] * R[1], Z = p[2] * R[2], Y2 = Y * ct - Z * st, Z2 = Y * st + Z * ct;
      return [x + X * cy + Z2 * sy, cyc + Y2, -n - X * sy + Z2 * cy];
    });
    const N = V.map(() => [0, 0, 0]);
    for (const f of M.f) { const A = V[f[0]], Bv = V[f[1]], C = V[f[2]]; let nn = cross([Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]); if (nn[0] * (A[0] - x) + nn[1] * (A[1] - cyc) + nn[2] * (A[2] + n) < 0) nn = [-nn[0], -nn[1], -nn[2]]; for (const i of f) { N[i][0] += nn[0]; N[i][1] += nn[1]; N[i][2] += nn[2]; } }
    const tint = mulc(ROCKT[seed % ROCKT.length], 0.86 + 0.26 * rnd(seed, 23));
    let lo = 1e9;
    V.forEach((v, k) => { const nn = unit(N[k]), hl = v[1] - (lv ? gs(v[0], -v[2]) : gc), ao = 0.62 + 0.38 * ss((hl + 0.15) / (R[1] * 0.6 + 0.2)); lo = Math.min(lo, v[1]); O.p.push(v[0], v[1], v[2]); O.n.push(nn[0], nn[1], nn[2]); O.c.push(tint[0] * ao, tint[1] * ao, tint[2] * ao); O.k.push(1, hl); }); // 接地暗部與離地高都取頂點正下方的地表（原本取岩心，坡上整個下半發黑）
    for (const f of M.f) triFix(O, e + f[0], e + f[1], e + f[2]);
    const rr = Math.max(R[0], R[2]);
    if (rr > 0.35) { rocksFp.push([x, n, rr]); grounded.push(['岩', x, n, lo, gc]); }
    if (o.solid !== false && rr >= 0.75 && R[1] > 0.5) solids.push([x, n, rr * 0.72]);
  }
  const TILE = (t) => { const c = t % 4, r = t >> 2, pd = 0.005; return [c / 4 + pd, (c + 1) / 4 - pd, (r + 1) / 2 - pd, r / 2 + pd]; }; // [u0, u1, 基部 v, 尖端 v]（圖集 4×2 格）
  function card(O, c, ax, nr, w, l, tile, col, sn, wv, o = {}) { // 葉片卡：c 基點、ax 長軸、nr 片面法線、sn 著色法線、wv＝[基部擺幅, 尖端擺幅, 受光, 基部撥動, 尖端撥動]
    const [u0, u1, vb, vt] = TILE(tile), e = O.p.length / 3, sd = unit(cross(ax, nr)), rows = o.rows || 3, droop = o.droop || 0, fold = o.fold || 0, cb = o.cb || col, S = unit(sn), hw = w / 2;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1), bow = Math.sin(t * Math.PI) * fold, px = c[0] + ax[0] * l * t + nr[0] * bow, py = c[1] + ax[1] * l * t + nr[1] * bow - droop * t * t, pz = c[2] + ax[2] * l * t + nr[2] * bow, v = vb + (vt - vb) * t, m = Math.min(1, t * 2);
      for (const s of [-1, 1]) { O.p.push(px + sd[0] * hw * s, py + sd[1] * hw * s, pz + sd[2] * hw * s); O.n.push(S[0], S[1], S[2]); O.c.push(cb[0] + (col[0] - cb[0]) * m, cb[1] + (col[1] - cb[1]) * m, cb[2] + (col[2] - cb[2]) * m); O.uv.push(s < 0 ? u0 : u1, v); O.w.push(wv[0] + (wv[1] - wv[0]) * t, wv[2], wv[3] + (wv[4] - wv[3]) * t); }
    }
    for (let r = 0; r < rows - 1; r++) { const a = e + r * 2; O.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  function strand(O, A, L, w, yawN, col, expo, side, seed) { // 垂枝／藤：自 A 垂下 L；side≠0 時會被玩家撥開（正負＝往小徑右／左分）
    const nrep = Math.max(1, Math.round(L / 0.95)), sx = TAU * rnd(seed, 41), bend = 0.05 + 0.1 * rnd(seed, 43), sweep = (rnd(seed, 45) - 0.5) * 0.22;
    const off = (t) => [(Math.sin(sx + t * 2.6) * bend + sweep * t) * t * L, Math.cos(sx * 1.7 + t * 2.1) * bend * t * L], f = (t) => 0.04 + 0.34 * Math.pow(t, 1.5), ps = (t) => side * Math.pow(t, 1.15);
    for (let r = 0; r < nrep; r++) { // 每節略轉向、寬窄與明暗不一、末節收細：彎曲錯落的細枝，不成整齊的帶子
      const t0 = r / nrep, t1 = (r + 1) / nrep, o0 = off(t0), o1 = off(t1), c = [A[0] + o0[0], A[1] - L * t0, A[2] + o0[1]], ax = [o1[0] - o0[0], -L / nrep, o1[1] - o0[1]], al = Math.hypot(ax[0], ax[1], ax[2]);
      const ya = yawN + (rnd(seed + r, 47) - 0.5) * 1.1, nr = [Math.cos(ya), 0, Math.sin(ya)], kw = (0.7 + 0.6 * rnd(seed + r, 49)) * (r === nrep - 1 && nrep > 1 ? 0.72 : 1), kc = 0.78 + 0.4 * rnd(seed + r, 51);
      card(O, c, [ax[0] / al, ax[1] / al, ax[2] / al], nr, w * kw, al * 1.06, 2, mulc(col, kc), [nr[0] * 0.35, 0.9, nr[2] * 0.35], [f(t0), f(t1), expo, ps(t0), ps(t1)], { rows: 3, fold: (rnd(seed + r, 53) - 0.5) * 0.14 });
    }
  }

  // ---------------------------------------------------------------- 樹：近徑細模（分枝、次枝、葉叢卡）／遠徑簡模／幼樹
  const crowns = [], trunks = [], cnt = { near: 0, far: 0, young: 0 };
  const BARKS = [[0.34, 0.27, 0.2], [0.27, 0.23, 0.19], [0.42, 0.38, 0.31], [0.3, 0.24, 0.17]], LEAFT = [[0.78, 0.95, 0.62], [0.95, 1.0, 0.6], [0.66, 0.86, 0.6], [1.05, 1.0, 0.55], [0.8, 0.92, 0.7]];
  function tree(x, n, o) {
    const { h, kind, seed, lod, zone } = o, g = o.g ?? surf(x, n), sink = o.sink || 0.55, X0 = x, Z0 = -n, OS = bk(zone, 'solid'), OL = bk(zone, 'leaf'), R = (k) => rnd(seed * 7 + k, seed * 3 - k * 5), young = kind === 'young', tall = kind === 'tall';
    const r0 = young ? 0.06 + 0.05 * R(1) : clamp(h * (0.017 + 0.008 * R(1)), 0.2, 0.62), hT = h * (young ? 0.82 : tall ? 0.7 : 0.6), lx = (R(2) - 0.5) * 0.16, lz = (R(3) - 0.5) * 0.16, ph = TAU * R(4), wob = young ? 0.25 : 0.4;
    const axis = (t) => [X0 + lx * hT * t + Math.sin(t * 2.6 + ph) * wob * t, g + hT * t, Z0 + lz * hT * t + Math.cos(t * 2.1 + ph) * wob * t], rT = (t) => r0 * (1 - 0.62 * clamp(t, 0, 1));
    const ts = lod === 2 ? [-0.05, 0.45, 1] : lod ? [-0.05, 0.1, 0.5, 1] : young ? [-0.04, 0.25, 0.6, 1] : [-0.05, 0.02, 0.1, 0.3, 0.62, 1], sides = lod === 2 ? 4 : lod || young ? 5 : 8, bark = BARKS[seed % 4], fl = young ? 0 : 0.9 + 0.7 * R(5), fnb = 3 + (seed % 3), fp = TAU * R(6);
    const pts = ts.map((t) => { const p = axis(Math.max(t, 0)); if (t < 0) p[1] = g - sink; return p; });
    tube(OS, pts, (i, th) => { const t = ts[i], f = t < 0.12 ? fl * (1 - Math.max(t, 0) / 0.12) ** 2 : 0; return rT(t) * (1 + f * (0.55 + 0.45 * Math.sin(fnb * th + fp))); }, sides, (i) => mulc(bark, 0.72 + 0.28 * ss(ts[i] / 0.15)), 0, g);
    trunks.push([x, n, young ? 0.2 : r0 + 0.24, young ? 0.5 : r0 * 2.2]); grounded.push(['樹', x, n, g - sink, g]); cnt[young ? 'young' : lod ? 'far' : 'near']++;
    const top = axis(1), CR = h * (young ? 0.24 : tall ? 0.2 : 0.3), CRY = h * (young ? 0.3 : tall ? 0.33 : 0.27), CC = [top[0], g + h * (young ? 0.72 : 0.74), top[2]];
    crowns.push({ x: CC[0], y: CC[1], z: CC[2], r: CR, ry: CRY, w: young ? 0.5 : 1, mask: !!o.mask });
    const tk = 0.85 + 0.3 * R(7), tint = mulc(LEAFT[(seed * 5 + 1) % LEAFT.length], tk);
    const leafAt = (p, dir, size, j) => {
      const dx = p[0] - CC[0], dy = p[1] - CC[1], dz = p[2] - CC[2], rr = Math.hypot(dx / CR, dy / CRY, dz / CR), ol = Math.hypot(dx, dy, dz) || 1, ao = 0.5 + 0.5 * ss(rr * 0.9), c = mulc(tint, ao);
      const expo = ss((p[1] - (g + h * 0.45)) / (h * 0.3)) * (o.expo ?? 1), az = TAU * rnd(seed + j * 3, 23), tl = 0.25 + 1.1 * rnd(seed + j * 5, 29), nr = [Math.cos(az) * Math.sin(tl), Math.cos(tl), Math.sin(az) * Math.sin(tl)];
      const dn = dir[0] * nr[0] + dir[1] * nr[1] + dir[2] * nr[2], d = unit([dir[0] - nr[0] * dn, dir[1] - nr[1] * dn - 0.15, dir[2] - nr[2] * dn]);
      card(OL, [p[0] - d[0] * size * 0.35, p[1] - d[1] * size * 0.35, p[2] - d[2] * size * 0.35], d, nr, size * 0.9, size, (seed + j) % 3 === 0 ? 1 : 0, c, [(dx / ol) * 0.6, (dy / ol) * 0.6 + 0.62, (dz / ol) * 0.6], [0.03, 0.05 + size * 0.05, expo, 0, 0], { droop: size * 0.12, fold: size * 0.06, cb: mulc(c, 0.8) });
    };
    const dirOf = (az, el) => [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], along = (S, dir, len, u, j) => [S[0] + dir[0] * len * u + Math.sin(u * 3 + j) * 0.25 * u, S[1] + dir[1] * len * u - 0.1 * len * u * u, S[2] + dir[2] * len * u + Math.cos(u * 2.5 + j) * 0.25 * u];
    if (!lod && !young) {
      const nb = 5 + Math.floor(R(8) * 2.99);
      for (let j = 0; j < nb; j++) {
        const f = j / (nb - 1), tb = 0.5 + 0.5 * f, S = axis(tb), az = j * 2.4 + ph + R(10 + j), el = lerp(0.3, 1.2, f) + 0.25 * (R(20 + j) - 0.5), len = h * (tall ? 0.2 : 0.3) * (0.75 + 0.5 * R(30 + j)) * (1 - 0.25 * f), dir = dirOf(az, el), rb = rT(tb) * 0.5;
        const bp = [0, 0.33, 0.66, 1].map((u) => along(S, dir, len, u, j));
        tube(OS, bp, (i) => rb * (1 - 0.3 * i) + 0.015, 4, mulc(bark, 0.9), 0, g);
        leafAt(bp[3], dir, 1.7 + 0.9 * R(40 + j), j * 4); leafAt(bp[2], [dir[0], dir[1] * 0.5, dir[2]], 1.5 + 0.7 * R(50 + j), j * 4 + 1);
        for (let s = 0; s < 2; s++) {
          const sa = az + (s ? 1 : -1) * (0.7 + 0.5 * R(60 + j * 2 + s)), sd = dirOf(sa, el * 0.6 + 0.15), sl = len * (0.4 + 0.2 * R(70 + j * 2 + s)), b0 = bp[s ? 2 : 1], e1 = [b0[0] + sd[0] * sl, b0[1] + sd[1] * sl - 0.06 * sl, b0[2] + sd[2] * sl], md = [(b0[0] + e1[0]) / 2, (b0[1] + e1[1]) / 2 + 0.05 * sl, (b0[2] + e1[2]) / 2];
          if (o.fine && q !== 'low') tube(OS, [b0, md, e1], (i) => rb * 0.42 * (1 - 0.4 * i) + 0.012, 3, mulc(bark, 0.85), 0, g); // 次枝只給貼近小徑與林口的樹（其餘由葉叢遮住）
          leafAt(e1, sd, 1.5 + 0.8 * R(80 + j * 2 + s), j * 4 + 2 + s);
          if (R(90 + j * 2 + s) < 0.7 * QD) leafAt([md[0], md[1] + 0.2, md[2]], sd, 1.3 + 0.6 * R(95 + j + s), j * 4 + 30 + s * 7);
        }
        if (o.vine && j % 2 === 0) strand(OL, [bp[2][0], bp[2][1] - 0.1, bp[2][2]], 1.2 + 1.6 * R(140 + j), 0.5 + 0.25 * R(150 + j), TAU * R(160 + j), mulc(tint, 0.8), 0.15, 0, seed + j * 9);
      }
      for (let j = 0; j < (q === 'low' ? 6 : 10); j++) { const a2 = TAU * R(100 + j), rr = CR * 0.62 * Math.sqrt(R(110 + j)), p = [CC[0] + Math.cos(a2) * rr, CC[1] + CRY * (0.35 + 0.5 * R(120 + j)), CC[2] + Math.sin(a2) * rr]; leafAt(p, [Math.cos(a2), 0.3, Math.sin(a2)], 1.8 + 0.8 * R(130 + j), 60 + j); }
    } else if (young) {
      for (let j = 0; j < 4; j++) {
        const S = axis(0.4 + 0.18 * j), dir = dirOf(j * 2.4 + ph, 0.5 + 0.3 * R(10 + j)), len = h * 0.22 * (0.8 + 0.5 * R(20 + j)), md = along(S, dir, len, 0.5, j), e1 = along(S, dir, len, 1, j);
        tube(OS, [S, md, e1], (i) => r0 * 0.4 * (1 - 0.4 * i) + 0.008, 3, bark, 0, g);
        leafAt(e1, dir, 0.9 + 0.5 * R(30 + j), j * 3); leafAt(md, dir, 0.8 + 0.4 * R(40 + j), j * 3 + 1);
      }
      for (let j = 0; j < 4; j++) { const a2 = TAU * R(100 + j), p = [CC[0] + Math.cos(a2) * CR * 0.5, CC[1] + CRY * (R(120 + j) - 0.2) * 0.8, CC[2] + Math.sin(a2) * CR * 0.5]; leafAt(p, [Math.cos(a2), 0.4, Math.sin(a2)], 1.0 + 0.5 * R(130 + j), 20 + j); }
    } else {
      const nc = Math.round((lod === 2 ? 8 : tall ? 10 : 13) * (0.55 + 0.45 * (zone === 'd' ? QD : QB))), cs = clamp(CR / 3.9, 0.6, 1) * (lod === 2 ? 1.15 : 1); // 小樹的葉叢跟著樹冠縮小；最遠一級片數少、單片略大
      for (let j = 0; j < nc; j++) { const u = 2 * R(10 + j) - 1, a2 = TAU * R(30 + j), s = Math.sqrt(1 - u * u), rr = 0.55 + 0.45 * R(50 + j), p = [CC[0] + Math.cos(a2) * s * CR * rr, CC[1] + u * CRY * rr, CC[2] + Math.sin(a2) * s * CR * rr]; leafAt(p, [Math.cos(a2) * s, u * 0.4 + 0.2, Math.sin(a2) * s], (3.0 + 1.6 * R(70 + j)) * cs, j); }
    }
    if (!o.noSolid) solids.push([x, n, young ? 0.22 : r0 + 0.24]);
    return { g, top: g + h * 1.01, CC, CR, axis, rT, bark, tint };
  }

  // ---------------------------------------------------------------- 林下：草叢、蕨、灌叢、草花
  function grass(O, x, n, s, seed, tint, tile = 3) {
    const g = surf(x, n), a0 = TAU * rnd(seed, 3), hg = s * (0.34 + 0.3 * rnd(seed, 5)), w = s * (0.55 + 0.35 * rnd(seed, 7)), cb = [tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.5];
    for (let k = 0, nk = s > 1.3 ? 3 : 2; k < nk; k++) { const a = a0 + (k * 3.1416) / nk + 0.4 * rnd(seed, 9 + k), nr = [Math.cos(a), 0, Math.sin(a)]; card(O, [x, g - 0.06, -n], unit([0.18 * (rnd(seed + k, 11) - 0.5), 1, 0.18 * (rnd(seed + k, 13) - 0.5)]), nr, w, hg, tile, tint, [nr[0] * 0.25, 0.95, nr[2] * 0.25], [0, hg * 0.22, 0, 0, 0], { rows: 2, cb }); }
  }
  function fern(O, x, n, s, seed, tint) {
    const g = surf(x, n), nf = 5 + (seed % 2), a0 = TAU * rnd(seed, 3), cb = [tint[0] * 0.6, tint[1] * 0.6, tint[2] * 0.55];
    for (let k = 0; k < nf; k++) { const a = a0 + (k / nf) * TAU + 0.5 * rnd(seed + k, 5), el = 0.75 + 0.35 * rnd(seed + k, 7), L = s * (0.55 + 0.4 * rnd(seed + k, 9)), ca = Math.cos(a), sa = Math.sin(a), nr = [-ca * Math.sin(el), Math.cos(el), -sa * Math.sin(el)];
      card(O, [x + ca * 0.04, g - 0.03, -n + sa * 0.04], [ca * Math.cos(el), Math.sin(el), sa * Math.cos(el)], nr, L * 0.42, L, 4, tint, [nr[0] * 0.5, 0.86, nr[2] * 0.5], [0, 0.16 * L, 0, 0, 0], { rows: 3, droop: L * 0.42, fold: L * 0.05, cb }); }
  }
  function bush(O, x, n, r, seed, tint, tile = 5, g0, ncK = 1) {
    const g = g0 ?? surf(x, n), nc = Math.round((8 + 5 * rnd(seed, 3)) * ncK), C = [x, g + r * 0.5, -n];
    for (let k = 0; k < nc; k++) { const u = rnd(seed + k, 5) * 0.9 + 0.05, a = TAU * rnd(seed + k, 7), s = Math.sqrt(1 - u * u), d = [Math.cos(a) * s, u, Math.sin(a) * s], az = TAU * rnd(seed + k, 9), nr = unit(cross(d, [Math.cos(az), 0.2, Math.sin(az)])), c = mulc(tint, 0.6 + 0.45 * u);
      card(O, [C[0] + d[0] * r * 0.3, C[1] + d[1] * r * 0.3 - r * 0.25, C[2] + d[2] * r * 0.3], d, nr, r * 0.85, r * 0.95, k % 4 === 3 ? 0 : tile, c, [d[0] * 0.6, d[1] * 0.6 + 0.6, d[2] * 0.6], [0.01, 0.07, 0, 0, 0], { droop: r * 0.08, fold: r * 0.05, cb: mulc(c, 0.75) }); }
  }

  // ================================================================ 配置
  const TC = W1.TERRACE, eye = [W1.W.x0, W1.W.n0], eyeY = gY(eye[0], eye[1]) + W1.EYE;
  const inView = (a, b) => a > 2.5 && b > -0.62 * a - 3.5 && b < 0.95 * a + 6; // 林口開景視廊：這個扇形內不放高於視線的東西
  const scatter = (rect, cell, salt, fn) => { for (let i = 0, a = rect[0]; a < rect[1]; a += cell, i++) for (let j = 0, b = rect[2]; b < rect[3]; b += cell, j++) { const ja = a + cell * rnd(i * 3 + salt, j * 5 + 1), jb = b + cell * rnd(j * 7 + salt, i + 11), p = fromW(ja, jb); fn(p[0], p[1], ja, jb, i * 131 + j * 17 + salt, rnd(i + salt * 3, j * 13 + 7)); } };
  const terrD = (x, n) => Math.hypot(x - TC.c[0], n - TC.c[1]);

  // ---- 樹（M17.3）：林道兩側成林；近徑 15 m 內細模、其外簡模
  const S_CUR0 = WL - 9.6, S_CUR1 = WL - 3.6; // 葉簾段
  scatter([-198, 12, -62, 46], 5.6, 17, (x, n, a, b, seed, r) => {
    if (r > forestF(a, b) * 0.9 || inView(a, b) || steep(x, n) > 0.85 || M8.solidAt(x, n) || terrD(x, n) < TC.r + 1.6) return;
    const t = trail(x, n);
    if (t.d < (t.s > WL - 14 ? 3.4 : 2.7) || (t.s > WL && t.d < 4.4)) return;
    const young = rnd(seed, 71) < 0.26, lod = t.d < 15 ? 0 : 1;
    if (lod && rnd(seed, 73) > 0.45 + 0.55 * QB) return;
    const kind = young ? 'young' : rnd(seed, 75) < 0.35 ? 'tall' : 'oak', h = young ? 4.2 + 3.6 * rnd(seed, 77) : kind === 'tall' ? 17 + 8 * rnd(seed, 77) : 12.5 + 8.5 * rnd(seed, 77);
    tree(x, n, { h, kind, seed, lod, zone: zoneOf(a, t.s), vine: rnd(seed, 79) < 0.3, fine: t.d < 9 });
  });
  // ---- 林口兩翼與平台兩側的框景樹（M17.5）：左翼蓋住橋的近端、右翼收住河谷右緣；兩根長枝伸到視野上緣
  const hero = { eye: [eye[0], eye[1], eyeY], wing: [], mask: [] }, gateT = [];
  for (const [a, b, h, kind] of [[5.5, -7.6, 15, 'oak'], [9.6, -10.4, 18, 'oak'], [13.5, -15.8, 20, 'tall'], [7.8, -17, 16, 'oak'], [17.5, -13.4, 14, 'oak'], [22, -20.5, 19, 'tall'], [3.6, -12.6, 6, 'young'], [11, -7.6, 5.2, 'young'], [-3.2, -6.8, 17, 'oak'], [-3.6, 6.6, 16, 'oak'], [5.5, 11.5, 15, 'oak'], [9.5, 17.5, 17, 'oak'], [5.8, 16.6, 6, 'young'], [14, 22, 18, 'tall'], [9.5, 12.8, 5, 'young']]) {
    const p = fromW(a, b), t = trail(p[0], p[1]);
    if (t.d < 3.6 || steep(p[0], p[1]) > 1.1 || M8.solidAt(p[0], p[1])) continue;
    const T = tree(p[0], p[1], { h, kind, seed: Math.round(a * 7 + b * 13 + 500), lod: 0, zone: 'd', vine: kind === 'oak', fine: true });
    hero.wing.push({ a, b, top: T.top });
    if ((a === -3.2 && b === -6.8) || (a === -3.6 && b === 6.6)) gateT.push({ T, sg: b < 0 ? -1 : 1, p }); // 林口內側這兩棵兼作葉簾的門樹（粗枝由此跨過小徑）
    if ((a === 5.5 && b === -7.6) || (a === 5.5 && b === 11.5)) { // 伸進畫面上緣的長枝：枝＋葉叢＋靜態垂枝（不在可及範圍，不撥動）
      const sgn = b < 0 ? 1 : -1, S = T.axis(0.78), E = fromW(a + 3.2, b + sgn * 6.4), ey = eyeY + 5.6, O = bk('d', 'leaf'), OS = bk('d', 'solid');
      const bp = [0, 0.35, 0.7, 1].map((u) => [lerp(S[0], E[0], u), lerp(S[1], ey, u) + Math.sin(u * Math.PI) * 1.1, lerp(S[2], -E[1], u)]);
      tube(OS, bp, (i) => T.rT(0.78) * 0.5 * (1 - 0.28 * i) + 0.02, 5, mulc(T.bark, 0.9), 0, T.g);
      for (let j = 0; j < 7; j++) { const u = 0.35 + 0.65 * (j / 6), c = [lerp(S[0], E[0], u), lerp(S[1], ey, u) + Math.sin(u * Math.PI) * 1.1, lerp(S[2], -E[1], u)], az = TAU * rnd(j, a + 31), d = unit([Math.cos(az), -0.25, Math.sin(az)]);
        card(O, [c[0] - d[0] * 0.5, c[1] + 0.15, c[2] - d[2] * 0.5], d, unit([d[2] * 0.4, 0.9, -d[0] * 0.4]), 1.7, 1.9, j % 2, mulc(T.tint, 0.8), [0, 1, 0], [0.04, 0.16, 0.55, 0, 0], { droop: 0.35, fold: 0.12 });
        if (j % 2 === 0 || j === 5) strand(O, [c[0], c[1] - 0.1, c[2]], 1.1 + 1.3 * rnd(j, a + 37), 0.6, TAU * rnd(j, a + 39), mulc(T.tint, 0.78), 0.5, 0, j * 7 + 300); }
    }
  }
  // ---- 視廊下緣的坡面樹：樹梢頂到主殿與橋尾的仰角（約 5°–6°），橋身中段仍在樹梢之上；主殿與橋的兩端因此不直接露出
  for (const [th, d, elT, kind] of [[-10.5, 30, 5.9, 'oak'], [-3.5, 36, 5.6, 'oak'], [2.6, 31, 5.2, 'oak'], [-15.5, 40, 6.3, 'tall'], [6.5, 43, 4.6, 'oak']]) {
    const a = d * Math.cos(th * D2R), b = d * Math.sin(th * D2R), p = fromW(a, b), g = surf(p[0], p[1]);
    if (steep(p[0], p[1]) > 1.2 || trail(p[0], p[1]).d < 4.4) continue;
    const T = tree(p[0], p[1], { h: clamp(eyeY + d * Math.tan(elT * D2R) - g, 6, 24), kind, seed: Math.round(th * 11 + d * 3 + 900), lod: 0, zone: 'd', mask: true });
    hero.mask.push({ th, d, top: T.top, elTop: Math.atan2(T.top - eyeY, d) / D2R });
  }
  // ---- 出林後的草坡：疏落的樹與樹叢，樹梢都低於林口視線（給尺度與景深，不成林牆）
  scatter([18, 132, -42, 84], 13, 53, (x, n, a, b, seed, r) => {
    if (r > 0.34 || fbm(a / 38 + 7, b / 38 + 2) < 0.48 || steep(x, n) > 0.95 || M8.solidAt(x, n) || trail(x, n).d < 7) return;
    const h = 8 + 7 * rnd(seed, 3), g = surf(x, n), dist = Math.hypot(x - eye[0], n - eye[1]);
    if (inView(a, b) && Math.atan2(g + h - eyeY, dist) > -3 * D2R) return;
    tree(x, n, { h, kind: rnd(seed, 5) < 0.4 ? 'tall' : 'oak', seed, lod: 1, zone: 'd' });
  });
  // ---- 下山道上坡側的林緣（零星、有缺口）
  scatter([-112, -4, 22, 70], 9, 61, (x, n, a, b, seed, r) => {
    const t = trail(x, n);
    if (t.s < WL + 6 || t.d < 6.5 || t.d > 30 || r > 0.26 || forestF(a, b) > 0.5 || steep(x, n) > 0.95 || M8.solidAt(x, n)) return;
    if (gY(x, n) < gY(...station(RP, Math.min(OUT17 + 30, Math.max(0, t.s - WL))).p) - 1.5) return; // 只在上坡側，谷側保持開闊
    tree(x, n, { h: 5 + 9 * rnd(seed, 3), kind: rnd(seed, 5) < 0.45 ? 'young' : 'oak', seed, lod: t.d < 14 ? 0 : 1, zone: 'd' });
  });

  // ---- 葉簾（M17.5）：林口前最後幾步的垂枝與葉片，中央偏右留一道亮縫；玩家走近時左右分開（著色器位移），離開回彈
  const curtain = { s0: S_CUR0, s1: S_CUR1, lat: [0, 0], rects: [], n: 0, boughs: 0 };
  { // 結構：兩側門樹（四棵新植＋林口內側兩棵框景樹）各伸出一低一高兩根粗枝跨過小徑、帶分叉；垂枝掛在低枝與分叉上（長短不一、前後錯開約 9 m 深），
    // 高枝與其間的葉叢把天窗壓低（遮蔽前視點看不到橋）。全部無碰撞；低枝離地 ≥ 3.4 m，眼高 1.62 m 淨空不受影響。
    const O = bk('c', 'leaf'), OS = bk('c', 'solid'), mid = station(WP, (S_CUR0 + S_CUR1) / 2), SEAM = 0.25, tx = mid.t[0], tz = -mid.t[1], rx = mid.r[0], rz = -mid.r[1], LOWQ = q === 'low';
    curtain.lat = [mid.r[0], mid.r[1]]; curtain.p = mid.p;
    const latOf = (x, n) => (x - mid.p[0]) * mid.r[0] + (n - mid.p[1]) * mid.r[1], rot = (jt) => { const cj = Math.cos(jt), sj = Math.sin(jt); return [cj * tx - sj * tz, 0, sj * tx + cj * tz]; };
    for (const [ds, lat, h, sd] of [[-1.8, -4.7, 15.5, 11], [0.4, 4.9, 16.5, 12], [2.4, -5.7, 14.5, 13], [3.4, 6.3, 17, 14]]) {
      const p = offP(station(WP, S_CUR0 + ds), lat);
      if (M8.solidAt(p[0], p[1]) || steep(p[0], p[1]) > 1.1 || terrD(p[0], p[1]) < TC.r + 1.3) continue;
      gateT.push({ T: tree(p[0], p[1], { h, kind: 'oak', seed: 1700 + sd, lod: 0, zone: 'c', vine: true, fine: true, noSolid: true }), sg: lat < 0 ? -1 : 1, p }); // 不設碰撞（在林道可走範圍外，碰撞維持原樣）
    }
    const hang = (A, sdK, force) => { // 一條垂枝：多數垂到近地，約四分之一只到半空；中央偏右留亮縫
      const lat = latOf(A[0], -A[2]);
      if (Math.abs(lat) > 4.6 || (!force && Math.abs(lat - SEAM) < 0.15 && rnd(sdK, 77) < 0.8)) return;
      const g = surf(A[0], -A[2]), r1 = rnd(sdK, 61), r2 = rnd(sdK, 63), tipY = g + (r1 < 0.24 ? 1.2 + 1.5 * r2 : 0.12 + 0.8 * r2 * r2) + (Math.abs(lat) > 2.6 ? 0.4 : 0), L = A[1] - tipY;
      if (L < 0.9) return;
      const jt = (rnd(sdK, 65) - 0.5) * 1.5, nr = rot(jt), w = 0.46 + 0.36 * rnd(sdK, 67);
      strand(O, A, L, w, Math.atan2(nr[2], nr[0]), mulc(LEAFT[sdK % 5], 0.48 + 0.44 * rnd(sdK, 69)), 0.1, lat >= SEAM ? 1 : -1, sdK * 13 + 5);
      curtain.rects.push([A[0], -A[2], tipY, A[1], w * Math.abs(Math.cos(jt))]); curtain.n++;
    };
    const clus = (p, sdK, size, shade) => { // 葉叢：六成垂掛（面向步道前後，擋平視與仰視）、四成平展（擋正上方）
      const col = mulc(LEAFT[sdK % 5], shade * (0.8 + 0.4 * rnd(sdK, 91))), wv = [0.03, 0.14, 0.25, 0, 0], tl = sdK % 3 ? 0 : 1;
      if (rnd(sdK, 81) < 0.62) { const nr = rot((rnd(sdK, 85) - 0.5) * 1.9), d = unit([0.3 * (rnd(sdK, 87) - 0.5), -1, 0.3 * (rnd(sdK, 89) - 0.5)]); card(O, [p[0], p[1] + 0.2, p[2]], d, nr, size * 0.95, size, tl, col, [nr[0] * 0.3, 0.9, nr[2] * 0.3], wv, { fold: size * 0.1 * (rnd(sdK, 93) - 0.5), cb: mulc(col, 0.8) }); }
      else { const az = TAU * rnd(sdK, 83), d = [Math.cos(az), -0.14, Math.sin(az)]; card(O, [p[0] - d[0] * size * 0.4, p[1], p[2] - d[2] * size * 0.4], unit(d), unit([d[2] * 0.3, 0.95, -d[0] * 0.3]), size * 0.9, size, tl, col, [0, 1, 0], wv, { droop: size * 0.15, fold: size * 0.05, cb: mulc(col, 0.8) }); }
    };
    gateT.forEach((G, gi) => { for (const tier of [0, 1]) {
      const T = G.T, sg = G.sg, rr = (k) => rnd(gi * 17 + k, tier * 5 + 71), tb = tier ? 0.7 + 0.1 * rr(1) : 0.44 + 0.12 * rr(1), S = T.axis(tb), sT = trail(G.p[0], G.p[1]).s;
      const stE = station(WP, clamp(sT + (rr(2) - 0.4) * 3.4, S_CUR0 - 2.2, S_CUR1 + 1.0)), E = offP(stE, -sg * (tier ? 0.4 + 3.2 * rr(3) : 1.1 + 2.4 * rr(3))), eY = surf(E[0], E[1]) + (tier ? 6.4 + 1.6 * rr(4) : 3.75 + 0.8 * rr(4)), arch = (tier ? 1.0 : 0.65) + 0.7 * rr(5), ph = TAU * rr(6), NP = 7;
      const at = (u) => { const wv = Math.sin(u * 5 + ph) * 1.1 * u * (1 - u), x = lerp(S[0], E[0], u) + wv * tx, z = lerp(S[2], -E[1], u) + wv * tz; return [x, Math.max(lerp(S[1], eY, u) + Math.sin(Math.min(1, u * 1.15) * Math.PI) * arch, surf(x, -z) + (tier ? 5.6 : 3.4)), z]; };
      const pts = [S]; for (let i = 1; i < NP; i++) pts.push(at(i / (NP - 1)));
      const rb = T.rT(tb) * (tier ? 0.5 : 0.62);
      tube(OS, pts, (i) => rb * (1 - (0.78 * i) / (NP - 1)) + 0.025, 6, mulc(T.bark, 0.88), 0, T.g);
      curtain.boughs++;
      const tips = [];
      for (let f = 0; f < (tier ? 2 : 3); f++) { // 分叉：沿步道前後岔出、略上或略下
        const u = 0.3 + 0.24 * f + 0.1 * rr(10 + f), B0 = at(u), dS = (f + gi) % 2 ? 1 : -1, len = 1.3 + 1.6 * rr(20 + f), dy = (rr(30 + f) - 0.4) * 0.9, lz = (rr(40 + f) - 0.5) * 0.9;
        const F2 = [B0[0] + (dS * tx + lz * rx) * len, B0[1] + dy, B0[2] + (dS * tz + lz * rz) * len], F1 = [(B0[0] + F2[0]) / 2, (B0[1] + F2[1]) / 2 + 0.16 * len, (B0[2] + F2[2]) / 2];
        if (!tier) { const gm = surf(F2[0], -F2[2]) + 3.3; if (F2[1] < gm) F2[1] = gm; }
        tube(OS, [B0, F1, F2], (i) => rb * 0.34 * (1 - 0.35 * i) + 0.018, 4, mulc(T.bark, 0.85), 0, T.g);
        tips.push(F1, F2);
      }
      if (!tier) {
        const K = LOWQ ? 13 : 19;
        for (let k = 0; k < K; k++) { const u = 0.12 + (0.88 * (k + rr(50 + k))) / K, A = at(u), fa = (rr(70 + k) - 0.5) * 1.1; hang([A[0] + fa * tx, A[1] - 0.04, A[2] + fa * tz], gi * 211 + k * 7 + 3, gi === gateT.length - 1 && k % 2 === 0); }
        tips.forEach((P, k) => { hang([P[0], P[1] - 0.03, P[2]], gi * 223 + k * 11 + 901); if (k % 2) hang([P[0] + 0.35 * tx, P[1] - 0.03, P[2] + 0.35 * tz], gi * 227 + k * 13 + 977); });
        for (let k = 0; k < 5; k++) { const A = at(0.15 + 0.2 * k + 0.1 * rr(90 + k)); clus([A[0], A[1] + 0.25 + 0.5 * rr(95 + k), A[2]], gi * 31 + k + 1100, 1.5 + 0.7 * rr(100 + k), 0.62); }
      } else {
        for (let k = 0; k < 8; k++) { const A = at(0.1 + 0.125 * k + 0.08 * rr(90 + k)); clus([A[0], A[1] + 0.2 + 0.9 * rr(95 + k), A[2]], gi * 37 + k + 1200, 2.0 + 1.1 * rr(100 + k), 0.7); }
        tips.forEach((P, k) => clus([P[0], P[1] + 0.2, P[2]], gi * 41 + k + 1300, 1.8 + 0.9 * rr(110 + k), 0.7));
      }
    } });
    // 枝間與上方的葉叢：高低、疏密、大小都不齊（輪廓不成平頂），自遮蔽前視點起往林口漸密；林口視廊（a > 2.5）不放
    for (let j = 0, NC = LOWQ ? 90 : 140; j < NC; j++) {
      const st = station(WP, S_CUR0 - 5.5 + 12 * rnd(j, 201)), lat = -8.5 + 17 * rnd(j, 203), p = offP(st, lat), g = surf(p[0], p[1]), size = 1.9 + 1.5 * rnd(j, 205), u = rnd(j, 207);
      clus([p[0], g + 3.1 + size + 5.4 * u * (0.5 + 0.5 * rnd(j, 209)) + 0.12 * Math.abs(lat) + 1.4 * fbm(lat / 3.1 + 5, j * 0.37), -p[1]], j + 1400, size, 0.55 + 0.25 * u);
    }
    const OU = bk('c', 'under'); // 兩側的低枝灌叢與蕨（不能從旁邊看穿；間距與大小不齊）
    for (const sd of [-1, 1]) for (let j = 0; j < 9; j++) { const st = station(WP, S_CUR0 - 2 + j * 1.05 + 0.8 * rnd(j, sd + 215)), p = offP(st, sd * (3.7 + 2.6 * rnd(j, sd + 211) * rnd(j, sd + 217))); if (terrD(p[0], p[1]) < TC.r + 0.6) continue; if (rnd(j, sd + 219) < 0.3) fern(OU, p[0], p[1], 0.9 + 0.5 * rnd(j, sd + 221), j * 5 + sd + 740, mulc([0.74, 0.95, 0.7], 0.8)); else bush(OU, p[0], p[1], 0.7 + 1.3 * rnd(j, sd + 213), j * 3 + sd + 700, mulc(LEAFT[j % 5], 0.6 + 0.2 * rnd(j, sd + 223))); }
  }

  // ---- 林下（M17.3）：貼著小徑兩緣的蕨與草把路收窄（無碰撞，路寬照走）；林內蕨多草少，林窗有草花
  const G_OPEN = [0.95, 1.0, 0.8], G_DRY = [1.15, 1.05, 0.7], G_WOOD = [0.7, 0.86, 0.66], FERN = [0.74, 0.95, 0.7], BUSH = [0.8, 0.92, 0.7];
  const inCurt = (s) => s > S_CUR0 - 0.5 && s < S_CUR1 + 0.5;
  for (let s = 3, i = 0; s < WL - 1.5; s += 0.85, i++) for (const sd of [-1, 1]) {
    if (rnd(i, sd + 301) > 0.6 * (0.5 + 0.5 * QD)) continue;
    const st = station(WP, s), lat = sd * (0.78 + 0.95 * rnd(i, sd + 303)), p = offP(st, lat, (rnd(i, sd + 305) - 0.5) * 0.8), [a, b] = toW(p[0], p[1]), O = bk(zoneOf(a, s), 'under');
    if (terrD(p[0], p[1]) < 3.2) continue;
    if (rnd(i, sd + 307) < 0.55 && Math.abs(lat) > 1.0) fern(O, p[0], p[1], 0.55 + 0.4 * rnd(i, sd + 309), i * 5 + sd + 3, mulc(FERN, 0.8 + 0.3 * rnd(i, sd + 311))); else grass(O, p[0], p[1], 0.7 + 0.6 * rnd(i, sd + 313), i * 7 + sd, mulc(G_WOOD, 0.85 + 0.3 * rnd(i, sd + 315)));
  }
  scatter([-196, 10, -50, 44], 2.3, 71, (x, n, a, b, seed, r) => {
    const f = forestF(a, b), t = trail(x, n);
    if (t.d > 24 || t.d < 1.25 || (t.s > WL + 2 && f < 0.3) || steep(x, n) > 1.1 || terrD(x, n) < 3.4) return;
    const light = CL.some((c) => Math.hypot(a - c.ab[0], b - c.ab[1]) < c.r), O = bk(zoneOf(a, t.s), 'under'), k = r / Math.max(0.3, q === 'high' ? lerp(QD, QU, ss((t.d - 4) / 6)) : QD); // 高畫質：離徑 4→10 m 漸疏（其外在閉合層之後）
    if (light) { if (k < 0.75) grass(O, x, n, 0.9 + 0.6 * rnd(seed, 3), seed, mulc(G_OPEN, 0.85 + 0.3 * rnd(seed, 5)), rnd(seed, 7) < 0.3 ? 6 + (seed % 2) : 3); return; }
    if (f < 0.25) return;
    if (k < 0.27) fern(O, x, n, 0.65 + 0.55 * rnd(seed, 3), seed, mulc(FERN, 0.75 + 0.35 * rnd(seed, 5)));
    else if (k < 0.43) grass(O, x, n, 0.8 + 0.6 * rnd(seed, 3), seed, mulc(G_WOOD, 0.8 + 0.3 * rnd(seed, 5)));
    else if (k < 0.47 && t.d > 2.6 && !inCurt(t.s)) bush(O, x, n, 0.7 + 0.8 * rnd(seed, 3), seed, mulc(BUSH, 0.75 + 0.3 * rnd(seed, 5)));
  });
  // ---- 出林後的草坡與山路兩側（B 明亮）：近處密、遠處成較大的草團；草花成片
  const slopeVeg = (x, n, a, b, seed, r, far) => {
    if (forestF(a, b) > 0.6 || steep(x, n) > 1.15 || depth(x, n) < 1) return;
    const t = trail(x, n), near = terrD(x, n) < 30 || (t.s > WL - 2 && t.d < 30);
    if (t.d < (t.s > WL ? 1.5 : 1.2) || terrD(x, n) < 3.6) return;
    // 草浪：疏密沿一組彎曲的帶狀起伏（不是等距草束）；高草成團、矮草鋪底；綠與金依乾濕色塊與草浪交錯，逐叢再抖動
    const O = bk('d', 'under'), patch = fbm(a / 17 + 3, b / 17 - 5), wave = 0.5 + 0.5 * Math.sin(a / 5.2 + b / 13 + 7 * fbm(a / 27 + 1, b / 27 + 4)), gold = ss((fbm(a / 29 - 2, b / 29 + 8) - 0.44) / 0.16);
    const kg = clamp(0.75 * gold + 0.5 * (wave - 0.5) + 0.5 * (rnd(seed, 15) - 0.5), 0, 1), tint = mulc([lerp(G_OPEN[0], G_DRY[0], kg), lerp(G_OPEN[1], G_DRY[1], kg), lerp(G_OPEN[2], G_DRY[2], kg)], 0.72 + 0.42 * rnd(seed, 5));
    const dens = clamp(0.12 + 1.15 * ss((patch - 0.3) / 0.4) * (0.45 + 0.55 * wave), 0.1, 0.96);
    if (!far && near) { const fl = patch > 0.57 && rnd(seed, 7) < 0.4;
      if (r < dens * (0.45 + 0.55 * (t.d < 12 || terrD(x, n) < 12 ? QD : QB))) grass(O, x, n, (0.6 + 0.6 * rnd(seed, 3)) * (0.75 + 0.9 * wave * patch + (rnd(seed, 17) < 0.12 ? 0.6 : 0)), seed, fl ? [1, 1, 1] : tint, fl ? 6 + (seed % 2) : 3);
      else if (r > 0.982 && t.d > 3.6) bush(O, x, n, 0.6 + 0.8 * rnd(seed, 3), seed, mulc(BUSH, 0.75 + 0.3 * rnd(seed, 9))); }
    else if (far && !near && r < (0.3 + 0.4 * dens) * QB) grass(O, x, n, 1.8 + 1.6 * rnd(seed, 3), seed, tint);
  };
  scatter([-6, 130, -46, 82], 1.15, 83, (x, n, a, b, s, r) => slopeVeg(x, n, a, b, s, r, false));
  scatter([-112, -6, 18, 104], 1.15, 87, (x, n, a, b, s, r) => slopeVeg(x, n, a, b, s, r, false));
  scatter([-6, 130, -46, 82], 3.4, 89, (x, n, a, b, s, r) => slopeVeg(x, n, a, b, s, r, true));
  scatter([-112, -6, 18, 104], 3.4, 91, (x, n, a, b, s, r) => slopeVeg(x, n, a, b, s, r, true));

  // ---- 岩（M17.1）：石門兩側岩塊、岩壁腳的大岩與碎石坡、壁面突出的傾斜岩板、林內苔石、小徑緣石、林口矮石、草坡露頭
  const okRock = (x, n, R) => { const t = trail(x, n); return t.d > R + (t.s > WL ? 3.5 : 1.9) && terrD(x, n) > TC.r + R * 0.6 - 1.2 && !M8.solidAt(x, n); };
  for (let j = 0; j < 12; j++) { const sd = j % 2 ? 1 : -1, st = station(WP, 1 + j * 1.3), R = 0.9 + 1.5 * rnd(j, 401), p = offP(st, sd * (2.4 + R + 2.2 * rnd(j, 403))); if (okRock(p[0], p[1], R)) rock('a', p[0], p[1], [R, R * (0.7 + 0.6 * rnd(j, 405)), R * (0.7 + 0.4 * rnd(j, 407))], { seed: 410 + j, lv: R > 1.5 ? 2 : 1 }); }
  for (let a = -148, i = 0; a < 208; a += 8.5, i++) {
    let bf = null;
    for (let b = -34; b > -74; b -= 2) { const p = fromW(a, b); if (steep(p[0], p[1]) > 0.75) { bf = b; break; } }
    if (bf === null) continue;
    const zn = a < -100 ? 'a' : a < -40 ? 'b' : a < 3 ? 'c' : 'd', pf = fromW(a + 3 * (rnd(i, 421) - 0.5), bf + 2.5), R = 1.5 + 2.6 * rnd(i, 423);
    if (okRock(pf[0], pf[1], R)) rock(zn, pf[0], pf[1], [R, R * (0.6 + 0.5 * rnd(i, 425)), R * (0.65 + 0.4 * rnd(i, 427))], { seed: 430 + i, lv: i % 3 === 0 && (a >= 3 || q !== 'high') ? 2 : 1, tilt: 0.5 }); // 高畫質：林內段的壁腳大岩（離徑 30 m 以上、在林後）不再細分
    for (let j = 0; j < 2; j++) { const p = fromW(a + 8 * (rnd(i, 431 + j) - 0.5), bf + 4 + 6 * rnd(j, i + 433)), r = 0.5 + 0.7 * rnd(i, j + 435); if (okRock(p[0], p[1], r)) rock(zn, p[0], p[1], [r, r * 0.7, r * 0.85], { seed: 440 + i * 3 + j, lv: 0 }); }
    for (let j = 0; j < Math.round(3 * QB + 1); j++) { const p = fromW(a + 9 * (rnd(j, i + 441) - 0.5), bf + 3 + 11 * rnd(i + j, 443)), r = 0.16 + 0.24 * rnd(i, j + 445); if (okRock(p[0], p[1], r)) rock(zn, p[0], p[1], [r, r * 0.65, r * 0.8], { seed: 450 + i * 7 + j, lv: 0 }); }
  }
  // 壁面突岩：不再成排——依雜訊成群（有密有空）、大小懸殊、主岩旁帶碎塊；以腳印最低地表為基準埋入壁面，只露出下坡側
  scatter([-150, 210, -104, -42], 6.5, 113, (x, n, a, b, seed, r) => {
    const cl = fbm(a / 21 + 9, b / 15 - 4);
    if (cl < 0.47 || r > 0.1 + 1.1 * (cl - 0.47) || steep(x, n) < 0.9 || depth(x, n) < 3) return;
    const zn = a < -100 ? 'a' : a < -40 ? 'b' : a < 3 ? 'c' : 'd', R2 = 1.3 + 4.2 * rnd(seed, 3) * rnd(seed, 5);
    rock(zn, x, n, [R2, R2 * (0.42 + 0.28 * rnd(seed, 7)), R2 * (0.6 + 0.3 * rnd(seed, 9))], { seed: 460 + seed, lv: R2 > 4.3 ? 2 : 1, tilt: 0.7, lift: R2 * 0.06, solid: false });
    for (let j = 0; j < 2; j++) { const px = x + (rnd(seed, j + 21) - 0.5) * R2 * 2.6, pn = n + (rnd(j, seed + 23) - 0.5) * R2 * 2.6, r2 = 0.35 + 0.9 * rnd(seed, j + 25) * rnd(j, seed + 27); if (rnd(seed, j + 29) < 0.6 && steep(px, pn) > 0.6 && depth(px, pn) > 3) rock(zn, px, pn, [r2, r2 * 0.6, r2 * 0.8], { seed: seed + j + 1, lv: r2 > 0.7 ? 1 : 0, tilt: 0.6, lift: r2 * 0.05, solid: false }); }
  });
  scatter([-190, 0, -40, 40], 14, 97, (x, n, a, b, seed, r) => {
    if (r > 0.42 || forestF(a, b) < 0.3) return;
    const R = 0.6 + 1.0 * rnd(seed, 3), t = trail(x, n), zn = zoneOf(a, t.s);
    if (!okRock(x, n, R) || steep(x, n) > 1) return;
    rock(zn, x, n, [R, R * (0.6 + 0.3 * rnd(seed, 5)), R * 0.85], { seed, lv: 1 });
    for (let j = 0; j < 2; j++) { const px = x + (rnd(seed, j + 7) - 0.5) * R * 4, pn = n + (rnd(j, seed + 9) - 0.5) * R * 4, r2 = 0.15 + 0.2 * rnd(seed, j + 11); if (okRock(px, pn, r2)) rock(zn, px, pn, [r2, r2 * 0.6, r2 * 0.8], { seed: seed + j + 1, lv: 0 }); }
  });
  for (let s = 2, i = 0; s < S_END + 6; s += 0.8, i++) { // 小徑與山路邊的碎石（低矮半埋，不設碰撞）：成堆出現、中間留長空檔，離徑遠近與大小不一，不沿路等距排列
    if (inCurt(s) || fbm(s / 7.3 + 3.3, 7.7) < 0.55 || rnd(i, 501) > 0.55) continue;
    const road = s > WL, st = road ? station(RP, s - WL) : station(WP, s), sd = rnd(i, 503) < 0.5 ? -1 : 1, p = offP(st, sd * ((road ? 1.9 : 1.32) + 2.4 * rnd(i, 505) * rnd(i, 509)), (rnd(i, 511) - 0.5) * 0.8), r = 0.05 + 0.21 * rnd(i, 507) * rnd(i, 513), [a] = toW(p[0], p[1]);
    const td = trail(p[0], p[1]);
    if (terrD(p[0], p[1]) > 3 && td.d > (td.s > WL ? 1.85 : 1.28)) rock(zoneOf(a, s), p[0], p[1], [r, r * (0.45 + 0.3 * rnd(i, 515)), r * (0.6 + 0.4 * rnd(i, 517))], { seed: 510 + i, lv: 0, lift: r * 0.04, solid: false });
  }
  for (const [a, b, r] of [[3.4, -6.2, 0.9], [2.6, 6.9, 0.8], [5.6, -4.4, 0.45], [4.9, 7.6, 0.4]]) { const p = fromW(a, b); if (okRock(p[0], p[1], r * 0.5)) rock('d', p[0], p[1], [r, r * 0.6, r * 0.8], { seed: Math.round(a * 13 + b * 7 + 590), lv: r > 0.6 ? 2 : 1 }); }
  for (let j = 0; j < 11; j++) { const p = fromW(4.3 + 1.0 * rnd(j, 521), -3.6 + 0.72 * j), r = 0.14 + 0.2 * rnd(j, 523); if (trail(p[0], p[1]).d > 1.6) rock('d', p[0], p[1], [r, r * 0.6, r * 0.8], { seed: 530 + j, lv: 0, solid: false }); }
  scatter([6, 130, -40, 82], 17, 101, (x, n, a, b, seed, r) => {
    if (r > 0.36 || steep(x, n) > 1.1) return;
    const R = 0.8 + 1.8 * rnd(seed, 3), g = surf(x, n);
    if (!okRock(x, n, R) || (inView(a, b) && Math.atan2(g + R - eyeY, Math.hypot(x - eye[0], n - eye[1])) > -4 * D2R)) return;
    rock('d', x, n, [R, R * (0.55 + 0.35 * rnd(seed, 5)), R * 0.8], { seed, tilt: 0.5 });
    for (let j = 0; j < Math.round(2 * QD + 1); j++) { const px = x + (rnd(seed, j + 7) - 0.5) * R * 5, pn = n + (rnd(j, seed + 9) - 0.5) * R * 5, r2 = 0.15 + 0.25 * rnd(seed, j + 11); if (okRock(px, pn, r2)) rock('d', px, pn, [r2, r2 * 0.6, r2 * 0.8], { seed: seed + j + 1, lv: 0 }); }
  });
  // ---- 橫過小徑的樹根（半埋，高出地面不到 10 cm，無碰撞）與林內倒木
  for (let s = 9, i = 0; s < WL - 14; s += 9 + 5 * rnd(i, 601), i++) {
    const st = station(WP, s), sk = (rnd(i, 603) - 0.5) * 1.6, O = bk(zoneOf(-50, s), 'solid'), pts = [-2.4, -1.4, -0.5, 0.4, 1.3, 2.1].map((l, j) => { const p = offP(st, l, sk * l * 0.4 + 0.25 * Math.sin(j * 1.9 + i)); return [p[0], surf(p[0], p[1]) + (j === 0 || j === 5 ? -0.16 : 0.015), -p[1]]; });
    tube(O, pts, (j) => 0.045 + 0.035 * Math.sin((j / 5) * Math.PI), 4, [0.27, 0.21, 0.15], 0, pts[2][1] + 3);
  }
  scatter([-180, -12, -34, 30], 26, 107, (x, n, a, b, seed, r) => {
    const t = trail(x, n);
    if (r > 0.5 || forestF(a, b) < 0.5 || t.d < 5 || t.d > 16 || steep(x, n) > 0.6) return;
    const az = TAU * rnd(seed, 3), L = 5 + 4 * rnd(seed, 5), rr = 0.26 + 0.14 * rnd(seed, 7), O = bk(zoneOf(a, t.s), 'solid'), pts = [];
    for (let j = 0; j < 5; j++) { const u = j / 4 - 0.5, px = x + Math.cos(az) * L * u, pn = n + Math.sin(az) * L * u; if (trail(px, pn).d < 2.8 || M8.solidAt(px, pn)) return; pts.push([px, surf(px, pn) + rr * 0.55, -pn]); }
    tube(O, pts, (j) => rr * (1 - 0.12 * j), 7, [0.3, 0.25, 0.19], 0, pts[2][1] + 4); // 離地高設為負值：整根視為近地（苔多）
    for (const j of [1, 2, 3]) solids.push([pts[j][0], -pts[j][2], rr + 0.22]);
    rocksFp.push([x, n, L * 0.4]);
  });

  // （原「遠景雲影／空氣透視薄片」已移除：它是浮在遠山上方 9–40 m 的第二層半透明網格，山稜上緣露出亮邊、與遠地形夾層穿插；
  //   走到它下方時還會隔著它看天，整片天變灰白。遠景空氣感改由場景原有的共用天空與霧負責，M17 不再疊任何東西在遠山與天空上。）

  // ---------------------------------------------------------------- 鄰坡近中景：遠景示意錐樹讓出的範圍（出林後山路兩側 NEAR17 內）補上成群的樹與樹腳灌叢
  // 樹腳取解析地表周圍最低點再往下埋（陡坡埋更深），不設碰撞（原錐樹也沒有）；林口視廊內只放樹梢低於視線的，也不擋河面。
  const lowG = (x, n) => (depth(x, n) > 1 ? surf(x, n) : Math.min(gY(x, n), gY(x + 2, n), gY(x - 2, n), gY(x, n + 2), gY(x, n - 2)));
  const offRoute = (x, n, d) => { if (M8.solidAt(x, n)) return false; const rq = M8.nearRoute ? M8.nearRoute(x, n, d + 4) : null; return !rq || rq.d >= d; };
  const RVP = W1.RIVER.pts, rvSee = RVP.filter((p) => Math.hypot(p[0] - eye[0], p[1] - eye[1]) < 1900);
  const hidesRiver = (x, n, top, rad) => rvSee.some((p) => { const dx = p[0] - eye[0], dn = p[1] - eye[1], t = ((x - eye[0]) * dx + (n - eye[1]) * dn) / (dx * dx + dn * dn); return t > 0.02 && t < 1 && Math.hypot(eye[0] + dx * t - x, eye[1] + dn * t - n) < rad && eyeY + (p[2] + 0.8 - eyeY) * t < top; });
  const fill = { trees: 0, bushes: 0 }, old21 = []; // old21：road=21 時下山道 90 m 內不放這種遠景簡模樹（近看是裸桿加幾片葉扇），位置交給 m21-veg 換成實樹
  scatter([-150, 420, -330, 360], 12, 127, (x, n, a, b, seed, r) => {
    const cl = fbm(a / 47 + 13, b / 47 - 6);
    if (cl < 0.46 || r > 0.17 + 1.4 * (cl - 0.46) || (a > -6 && a < 134 && b > -46 && b < 86) || (a < 14 && b > -64 && b < 48)) return; // 成群、有空地；草坡與林內已有 M17 自己的樹
    const t = trail(x, n), st = steep(x, n);
    if (t.s < WL - 10 || t.d < 40 || t.d > NEAR17 + 6 || st > 1.25 || !offRoute(x, n, 14) || W1.RIVER.query(x, n, 90)) return;
    const g = lowG(x, n), h = st > 0.9 ? 5.5 + 4 * rnd(seed, 3) : 7 + 10 * rnd(seed, 3) * (0.45 + cl), dist = Math.hypot(x - eye[0], n - eye[1]);
    if ((inView(a, b) && Math.atan2(g + h - eyeY, dist) > -3 * D2R) || hidesRiver(x, n, g + h * 1.1, h * 0.36 + 2)) return;
    if (W2.ROAD21) { const q = M8.ROUTE.m2road.poly.query(x, n, 90); if (q && M8.ROUTE.m2road.poly.at(q, 3) > 104) { old21.push([x, n, h]); return; } }
    tree(x, n, { h, kind: rnd(seed, 5) < 0.3 ? 'tall' : 'oak', seed, lod: t.d < 80 ? 1 : 2, zone: 'e', g, sink: 1.3 + 1.6 * st, noSolid: true }); fill.trees++;
    if (t.d < 140 && rnd(seed, 7) < 0.55) { const px = x + (rnd(seed, 9) - 0.5) * 8, pn = n + (rnd(seed, 11) - 0.5) * 8; if (offRoute(px, pn, 8) && steep(px, pn) < 1.2) { bush(bk('e', 'leaf'), px, pn, 1.3 + 1.7 * rnd(seed, 13), seed + 5, mulc(BUSH, 0.7 + 0.3 * rnd(seed, 15)), 5, lowG(px, pn) - 0.25, 0.7); fill.bushes++; } }
  });

  // ---------------------------------------------------------------- 河岸（林口看得到的河段，離眼位 1.9 km 內）
  // 原水面只鋪到河道半寬，外側 25 m 以上是低於水位 3.3 m 的平整沙床，所以岸線是一條硬邊、岸上光禿。這裡：
  // ① 淺水帶：自原水面邊緣（重疊 0.4 m、同高同色）往外鋪到地形高過水位為止——岸線改由地形起伏決定，顏色依水深由河心色漸淺到濕沙色；
  //    與原水面共面相接、不重疊其內部；與沙床相距 3.3 m、到岸邊才與地形相交，沒有貼面閃爍。
  // ② 岸上成群的灌叢、樹帶與低平礫灘石（樹腳埋入地表；會擋住河面的高樹不放）。③ bankTint：岸邊地表的土色／草色斑駁（由 m17-art 塗到遠景地表頂點色，樣段隱藏時還原）。
  const bank = { box: null, segs: 0, tris: 0, trees: 0, bushes: 0, rocks: 0, deepMax: 0, open: 0 };
  { const OS = bk('rv', 'solid'), OL = bk('rv', 'leaf'), RR2 = (W1.R - 160) ** 2, inD = (p) => p[0] * p[0] + p[1] * p[1] < RR2, okI = (i) => i > 0 && i < RVP.length - 2 && Math.hypot(RVP[i][0] - eye[0], RVP[i][1] - eye[1]) < 1900 && inD(RVP[i]) && inD(RVP[i + 1]);
    let i0 = -1, i1 = -1;
    for (let i = 0; i < RVP.length; i++) if (okI(i)) { if (i0 < 0) i0 = i; i1 = i; }
    if (i0 >= 0 && i1 > i0) {
      const frame = (i) => { const p = RVP[i - 1], c = RVP[i + 1], l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1; return [(c[1] - p[1]) / l, -(c[0] - p[0]) / l]; }; // 與 m3 水面同式
      const WCOL = (lv) => { const t = clamp(lv / 100, 0, 1); return [lerp(0.04, 0.09, t), lerp(0.27, 0.4, t), lerp(0.34, 0.42, t)]; }; // 與 m3 水面同色
      const shore = (i, sd) => { const p = RVP[i], r = frame(i); for (let m = 6; m <= 138; m += 6) { const o = p[3] + m; if (gY(p[0] + sd * r[0] * o, p[1] + sd * r[1] * o) > p[2] + 0.9) return m + 5; } bank.open++; return 144; };
      const raw = [], SHR = [], FR = [];
      for (let i = i0; i <= i1; i++) { raw.push([shore(i, -1), shore(i, 1)]); FR.push(frame(i)); }
      raw.forEach((v, k) => { const p = raw[Math.max(0, k - 1)], c = raw[Math.min(raw.length - 1, k + 1)]; SHR.push([Math.max(v[0], (p[0] + c[0]) / 2), Math.max(v[1], (p[1] + c[1]) / 2)]); });
      const COLS = [0, 0.16, 0.38, 0.66, 1], at = (i, f, sd, o) => { const pa = RVP[i], pb = RVP[i + 1], ra = FR[i - i0], rb = FR[i + 1 - i0], oa = pa[3] + o[0], ob = pb[3] + o[1]; return [lerp(pa[0] + sd * ra[0] * oa, pb[0] + sd * rb[0] * ob, f), lerp(pa[1] + sd * ra[1] * oa, pb[1] + sd * rb[1] * ob, f), lerp(pa[2], pb[2], f) + 0.8]; };
      let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9;
      for (let i = i0; i < i1; i++) for (const sd of [-1, 1]) {
        const si = sd < 0 ? 0 : 1, La = SHR[i - i0][si], Lb = SHR[i + 1 - i0][si], e = OS.p.length / 3, flat = WCOL(RVP[i][2]);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
          const f = r / 2, [x, n, wy] = at(i, f, sd, c ? [COLS[c] * La, COLS[c] * Lb] : [-0.4, -0.4]), dep = wy - gY(x, n);
          let col = flat, y = wy;
          if (c) { const deep = WCOL(wy - 0.8), kd = ss(dep / 2.4), ks = ss(dep / 0.45), v = 0.9 + 0.2 * fbm(x / 31 + 2, n / 31 - 3), sh = [lerp(0.5, 0.33, ks) * v, lerp(0.49, 0.5, ks) * v, lerp(0.39, 0.44, ks) * v]; col = [lerp(sh[0], deep[0], kd), lerp(sh[1], deep[1], kd), lerp(sh[2], deep[2], kd)]; if (c < 4 && dep > bank.deepMax) bank.deepMax = dep; }
          if (c === 4 && dep > 0) y = wy - dep - 0.4; // 找不到岸線的地方，最外緣收進地表
          OS.p.push(x, y, -n); OS.n.push(0, 1, 0); OS.c.push(col[0], col[1], col[2]); OS.k.push(2, 0);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n);
        }
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const a = e + r * 5 + c; triFix(OS, a, a + 1, a + 6); triFix(OS, a, a + 6, a + 5); bank.tris += 2; }
        bank.segs++;
        // 岸上植被與礫灘
        const pa = RVP[i], pb = RVP[i + 1], nC = Math.round(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) / 9);
        for (let k = 0; k < nC; k++) {
          const sk = i * 59 + k * 7 + (sd > 0 ? 3 : 0), f = (k + rnd(sk, 1)) / nC, out = rnd(sk, 3), dd = 2 + 95 * out * out, [x, n, wy] = at(i, f, sd, [La + dd, Lb + dd]), cl = fbm(x / 83 + 5, n / 83 - 9);
          if (cl < 0.42 || rnd(sk, 5) > (0.17 + 1.4 * (cl - 0.42)) * (0.5 + 0.5 * QB) || !inD([x, n])) continue;
          const g = lowG(x, n);
          if (g < wy + 0.2 || steep(x, n) > 1 || !offRoute(x, n, 14)) continue;
          if (dd < 30 && rnd(sk, 21) < 0.16) { const R = 2.2 + 4 * rnd(sk, 23); rock('rv', x, n, [R, R * 0.26, R * (0.55 + 0.3 * rnd(sk, 25))], { seed: sk + 1, lv: 1, gf: gY, lift: -R * 0.03, tilt: 0.2, solid: false }); bank.rocks++; continue; }
          const h = 6 + 9 * rnd(sk, 13) * (0.6 + 0.8 * cl), low = dd < 16 || rnd(sk, 7) < 0.4 || hidesRiver(x, n, g + h * 1.1, h * 0.36 + 3), rB = 1.6 + 2.6 * rnd(sk, 9);
          if (!low) { tree(x, n, { h, kind: rnd(sk, 15) < 0.35 ? 'tall' : 'oak', seed: sk + 4000, lod: 2, zone: 'rv', g, sink: 1.5, noSolid: true }); bank.trees++; }
          else if (!hidesRiver(x, n, g + rB * 1.2, rB + 1)) { bush(OL, x, n, rB, sk, mulc(dd < 16 ? [0.8, 0.88, 0.56] : BUSH, 0.62 + 0.36 * rnd(sk, 11)), 5, g - 0.3, 0.75); bank.bushes++; }
        }
      }
      bank.box = [x0 - 240, x1 + 240, n0 - 240, n1 + 240];
    }
  }
  const bankTint = (x, n, c) => { // 岸邊地表色：灘地寬窄不一的土／礫色，往外是成塊的綠與乾草金；回傳 null＝不改
    if (!bank.box || x < bank.box[0] || x > bank.box[1] || n < bank.box[2] || n > bank.box[3]) return null;
    const rq = W1.RIVER.query(x, n, 290);
    if (!rq) return null;
    const d = rq.d - W1.RIVER.at(rq, 3);
    if (d < 4 || d > 230) return null;
    const f1 = fbm(x / 41 + 3, n / 41 - 8), f2 = fbm(x / 97 - 5, n / 97 + 2), f3 = fbm(x / 19 + 11, n / 19 + 6), lum = clamp((c[0] + c[1] + c[2]) / 1.9, 0.75, 1.1);
    const kg = ss((f1 - 0.42) / 0.2), wG = 0.78 * ss((d - 22 - 50 * f2) / 34) * (1 - ss((d - 150) / 80)) * (0.3 + 0.7 * ss((f2 - 0.28) / 0.3)), wS = 0.8 * (1 - ss((d - 26 - 70 * f2) / 40)) * (0.35 + 0.65 * f3);
    const out = [lerp(c[0], lerp(0.31, 0.56, kg) * lum, wG), lerp(c[1], lerp(0.5, 0.56, kg) * lum, wG), lerp(c[2], lerp(0.24, 0.29, kg) * lum, wG)];
    return [lerp(out[0], lerp(0.47, 0.62, f3) * lum, wS), lerp(out[1], lerp(0.4, 0.57, f3) * lum, wS), lerp(out[2], lerp(0.28, 0.46, f3) * lum, wS)];
  };

  // ---------------------------------------------------------------- 石門林內的閉合層（M20 修正 1）：石門起 ~90 m 的谷側（右）在高幹之下看得到林外的河與遠山。
  // 沿小徑兩側補錯落的灌叢（高 1.5–5 m）、幼樹＋低枝葉團、蕨與林緣闊葉樹：右側五層深（離徑 3.7–34 m，擋下坡視線），左側兩層作平衡；其後到 v17-a 前 7 m 只在既有林內補近徑兩層。
  // 全部沿用本檔的 bush／fern／tree；位置逐叢抖動並隨雜訊進退（不成排、不成牆）；無碰撞、樹幹離中線 ≥ 4.8 m、三處林窗的近徑層留空；
  // 放在最後生成並自我設限：總面數留在 LIMIT17 之下 2000（優先序：石門段右 → 左 → 其後右 → 左），用掉多少見 stats.thicket。
  const thick = { bush: 0, bough: 0, fern: 0, young: 0, tree: 0, core: 0, arch: 0, sprig: 0, tris: 0, capped: false }, canopyC = []; // canopyC：短入口頂篷葉團的 [x, n, 半徑]（只用來把資料圖的樹冠遮蔽補滿）
  if (!SHORT) { const used = () => { let s = 0; for (const b of B.values()) s += b.i.length / 3; return s; }, base = used(), CAP = LIMIT17.tris - 2000, S1 = WL - 24, dq = 0.5 + 0.5 * QD;
    const at = (s, sd, lat, seed, clr) => {
      if (thick.capped) return null;
      if (CAP - used() < 400) { thick.capped = true; return null; }
      const p = offP(station(WP, s), sd * lat, (rnd(seed, 811) - 0.5) * 2.6), x = p[0], n = p[1], t = trail(x, n);
      if (t.d < clr || (t.s > WL + 0.5 && t.d < 9) || M8.solidAt(x, n) || steep(x, n) > 1) return null;
      const [a, b] = toW(x, n);
      if (a > -24 || (s > 88 && forestF(a, b) < 0.3) || (lat < 6 && CL.some((c) => Math.hypot(a - c.ab[0], b - c.ab[1]) < c.r * 0.8))) return null;
      return { x, n, zone: zoneOf(a, s) };
    };
    const tintOf = (seed) => mulc(seed % 3 ? BUSH : LEAFT[seed % 5], 0.56 + 0.3 * rnd(seed, 823));
    const shrub = (s, sd, lat, r, seed, nk = 1) => { const P = at(s, sd, lat, seed, 2.2 + r); if (!P) return; bush(bk(P.zone, r > 1.6 ? 'leaf' : 'under'), P.x, P.n, r, seed, tintOf(seed), 5, undefined, nk); thick.bush++; }; // 大叢掛在 leaf 桶（不隨林下層的距離開關）
    const frond = (s, sd, lat, seed) => { const P = at(s, sd, lat, seed, 1.9); if (!P) return; fern(bk(P.zone, 'under'), P.x, P.n, 0.8 + 0.5 * rnd(seed, 825), seed, mulc(FERN, 0.75 + 0.3 * rnd(seed, 827))); thick.fern++; };
    const sap = (s, sd, lat, seed, bough) => { // 幼樹；bough＝樹身中段再掛一團低枝葉（離地 1.7–3 m）
      const P = at(s, sd, lat, seed, 4.8); if (!P || trunks.some((q2) => Math.hypot(q2[0] - P.x, q2[1] - P.n) < 1.5)) return;
      tree(P.x, P.n, { h: 4.4 + 3.4 * rnd(seed, 831), kind: 'young', seed, lod: 0, zone: P.zone, noSolid: true }); thick.young++;
      if (bough) { const an = TAU * rnd(seed, 837), bx = P.x + 0.6 * Math.cos(an), bn = P.n + 0.6 * Math.sin(an); bush(bk(P.zone, 'leaf'), bx, bn, 1.2 + 0.7 * rnd(seed, 833), seed + 3, tintOf(seed + 3), 5, surf(bx, bn) + 1.7 + 1.3 * rnd(seed, 835), 1); thick.bough++; }
    };
    const leafy = (s, sd, lat, seed) => { const P = at(s, sd, lat, seed, 12); if (!P || trunks.some((q2) => Math.hypot(q2[0] - P.x, q2[1] - P.n) < 2.4)) return; tree(P.x, P.n, { h: 8.5 + 4.5 * rnd(seed, 839), kind: 'oak', seed, lod: 1, zone: P.zone, noSolid: true }); thick.tree++; };
    const run = (grp, s0, s1) => { for (let s = s0, i = 0; s < s1; s += 1.9 + 1.0 * rnd(i, 801 + grp), i++) {
      const sd = grp % 2 ? -1 : 1, K = 9000 + grp * 4000 + i * 37, r = (k) => rnd(K, 840 + k), w = 2.4 * (fbm(s / 9 + 3.7, 5.1 + grp * 2.3) - 0.5), fd = 1 - ss((s - (S1 - 14)) / 14);
      const gz = grp < 2 ? 1 - ss((s - 66) / 24) : ss((s - 66) / 24); // 石門段的權重（組 0／1）與其後的權重（組 2／3）在里程 66–90 m 交叉漸變
      if (grp === 0) { // 石門段・右（谷側）：由近而遠五層
        if (s > 6 && r(0) < 0.92 * gz) shrub(s, sd, 4.0 + 1.5 * r(1) + 0.4 * w, 1.0 + 0.6 * r(2), K + 1);
        if (s > 6 && r(3) < 0.3 * gz) frond(s, sd, 2.5 + 0.9 * r(4), K + 2);
        if (r(5) < 0.94 * gz) shrub(s, sd, 6.6 + 2.6 * r(6) + w, 1.6 + 0.8 * r(7), K + 3);
        if (r(8) < 0.42 * gz * dq) sap(s, sd, 6.2 + 4.5 * r(9) + w, K + 4, r(10) < 0.6);
        if (r(11) < 0.94 * gz) shrub(s, sd, 10.5 + 4 * r(12) + 1.5 * w, 2.0 + 0.8 * r(13), K + 5, 1.2);
        if (r(14) < 0.36 * gz * dq) sap(s, sd, 11 + 6 * r(15) + w, K + 6, true);
        if (r(16) < 0.82 * gz) shrub(s, sd, 16 + 7 * r(17) + 2 * w, 2.3 + 0.9 * r(18), K + 7, 1.25);
        if (r(19) < 0.42 * gz * dq) leafy(s, sd, 19 + 13 * r(20) + 2 * w, K + 8);
        if (r(21) < 0.5 * gz) shrub(s, sd, 24 + 10 * r(22), 2.6 + 0.8 * r(23), K + 9, 1.3);
      } else if (grp === 1) { // 石門段・左（上坡林）：兩層平衡
        if (s > 6 && r(0) < 0.62 * gz) shrub(s, sd, 4.0 + 1.8 * r(1) - 0.4 * w, 1.0 + 0.6 * r(2), K + 1);
        if (s > 6 && r(3) < 0.28 * gz) frond(s, sd, 2.5 + 0.9 * r(4), K + 2);
        if (r(5) < 0.48 * gz) shrub(s, sd, 7 + 4.5 * r(6) - w, 1.6 + 0.9 * r(7), K + 3);
        if (r(8) < 0.22 * gz * dq) sap(s, sd, 6.5 + 6 * r(9), K + 4, r(10) < 0.5);
      } else { // 其後到 v17-a 前：右兩層、左一層（只落在既有林內）
        const k = (grp === 2 ? 1 : 0.5) * gz * fd;
        if (r(0) < 0.8 * k) shrub(s, sd, 4.0 + 1.6 * r(1) + 0.4 * w, 1.0 + 0.6 * r(2), K + 1);
        if (grp === 2 && r(5) < 0.8 * k) shrub(s, sd, 6.6 + 2.8 * r(6) + w, 1.6 + 0.8 * r(7), K + 3);
        if (r(8) < 0.22 * k * dq) sap(s, sd, 6.2 + 4 * r(9), K + 4, r(10) < 0.5);
      }
    } };
    run(0, 3, 92); run(1, 3.7, 92); run(2, 64, S1); run(3, 64.7, S1);
    thick.tris = used() - base;
  } else {
    // ---------------------------------------------------------------- 短入口的林冠隧道（M20 入口修正 2）：石門到葉簾約 28 m，兩側、頂上與斜上方都由實體枝葉擋住河谷、白橋與鎖鏈，穿過葉簾才打開。
    // 做法：① 不透明葉團（變形二十面體，掛葉片材質、整顆取圖集上同一個不透明的深綠點——不鏤空、不透光）排成拱形斷面：近地側牆、及肩側牆、頂篷三排交錯（頂篷底緣離地約 3–5 m），
    //          外側再一圈高低兩層，谷側（右）多兩層加深；一路接到葉簾上方（葉簾段只加高處與外側，垂枝、門樹與撥開動態原樣）。
    //       ② 葉團朝小徑的一面蓋上細葉片：頂篷底面平展＋垂掛、側牆抬高的灌叢葉與垂葉、谷側外緣再包一層灌叢（從下山路回看不是光禿的團塊）。
    //       ③ 每約 4.7 m 一道橫過小徑的粗枝（自路旁新植的樹伸出，離地 ≥ 3.45 m），枝上扁葉團與垂葉——由遠而近一層層擋住前方的低仰角。
    //       ④ 路緣灌叢與蕨（沿用 bush／fern）。全部無碰撞；小徑中線 ±2.3 m、離地 2.3 m 以下淨空；不壓到下山路與林口平台。面數留在 LIMIT17 之下 2000，用量見 stats.thicket。
    const used = () => { let s = 0; for (const b of B.values()) s += b.i.length / 3; return s; }, base = used(), CAP = LIMIT17.tris - 2000, LOWQ = q === 'low', dq = 0.5 + 0.5 * QD;
    const room = (n) => { if (thick.capped) return false; if (CAP - used() < n + 300) { thick.capped = true; return false; } return true; };
    const OC = bk('c', 'leaf'), OSC = bk('c', 'solid'), OUC = bk('c', 'under'), CU = 0.125, CV = 0.76, CORE_W = -0.004; //CU／CV：圖集第 4 格（蕨）主莖上的一點，必為不透明的綠
    const S_T0 = -3, S_T1 = S_CUR0 - 2.5, S_T2 = S_CUR1 - 1.6, STEP = 2.15; // 里程：門後 3 m 起、S_T1 起是葉簾段、S_T2 止（林口平台後緣）
    const stn = (s) => station(WP, clamp(s, 0, WL)), at = (s, lat, f = 0) => offP(stn(s), lat, f + Math.min(s, 0));
    const pathY = (s) => { const p = stn(s).p; return surf(p[0], p[1]); };
    const yawOf = (s) => { const r = stn(s).r; return Math.atan2(r[1], r[0]); }; // 葉團的 X 軸＝小徑右手方向
    const keep = (x, n, rh, hi) => { const t = trail(x, n); if (t.s > WL + 0.5 && t.d < rh + 3.4) return false; return toW(x, n)[0] < -4.4 && (hi || terrD(x, n) > TC.r + rh + 0.6); };
    const core = (C, R3, yaw, seed, shade, lv) => { // 不透明葉團：C＝中心（世界 x, y, −n）、R3＝[橫, 高, 縱] 半徑；表面隨雜訊凹凸、逐頂點明暗不一，底面略暗
      if (!room(lv ? 80 : 20)) return false;
      const Mi = ICO17[lv ? 1 : 0], e = OC.p.length / 3, cy = Math.cos(yaw), sy = Math.sin(yaw), ph = 6.1 * rnd(seed, 851), tint = mulc([0.86 + 0.14 * rnd(seed, 857), 1, 0.84 + 0.16 * rnd(seed, 859)], 0.62 + 0.75 * shade); // 葉團的綠由著色器畫（m17-art 的 m17Core）；頂點色只留整團的輕微明暗與冷暖差
      Mi.v.forEach((v, k) => {
        const kk = 1 + 0.62 * (fbm(v[0] * 1.9 + ph, v[1] * 1.9 + v[2] * 1.3 - ph) - 0.5) + 0.12 * (rnd(seed + k, 853) - 0.5);
        const X = v[0] * R3[0] * kk, Y = v[1] * R3[1] * kk, Z = v[2] * R3[2] * kk, nn = unit([v[0] / R3[0], v[1] / R3[1], v[2] / R3[2]]), ao = (0.62 + 0.3 * (v[1] * 0.5 + 0.5)) * (0.8 + 0.4 * rnd(seed + k * 3, 855));
        OC.p.push(C[0] + X * cy + Z * sy, C[1] + Y, C[2] - X * sy + Z * cy); OC.n.push(nn[0] * cy + nn[2] * sy, nn[1], -nn[0] * sy + nn[2] * cy); OC.c.push(tint[0] * ao, tint[1] * ao, tint[2] * ao); OC.uv.push(CU, CV); OC.w.push(0, CORE_W, 0); // aW.y＝CORE_W（負的小值）是「葉團」記號：葉片材質改畫自訂葉影色、不取圖集；uv 留著只給降級材質用
      });
      for (const f of Mi.f) OC.i.push(e + f[0], e + f[1], e + f[2]);
      thick.core++; return true;
    };
    const sprig = (P, seed, size, shade, flat, fz) => { // 一片細葉：flat＝平展（擋正上方），否則垂掛（片面朝 fz 方向前後、擋平視與斜上）；不隨玩家撥動
      if (!room(4)) return;
      const col = mulc(LEAFT[seed % 5], shade * (0.8 + 0.4 * rnd(seed, 861))), wv = [0.02, 0.1, 0.12, 0, 0], tl = seed % 3 ? 0 : 1, cb = mulc(col, 0.8);
      if (flat) { const az = TAU * rnd(seed, 863), d = unit([Math.cos(az), -0.16, Math.sin(az)]); card(OC, [P[0] - d[0] * size * 0.45, P[1], P[2] - d[2] * size * 0.45], d, unit([d[2] * 0.3, 0.95, -d[0] * 0.3]), size * 0.95, size, tl, col, [0, 1, 0], wv, { droop: size * 0.15, fold: size * 0.05, cb }); }
      else { const az = fz + (rnd(seed, 865) - 0.5) * 1.7, nr = [Math.cos(az), 0, Math.sin(az)], d = unit([0.3 * (rnd(seed, 867) - 0.5), -1, 0.3 * (rnd(seed, 869) - 0.5)]); card(OC, [P[0], P[1] + 0.2, P[2]], d, nr, size * 0.95, size, tl, col, [nr[0] * 0.3, 0.9, nr[2] * 0.3], wv, { fold: size * 0.1 * (rnd(seed, 871) - 0.5), cb }); }
      thick.sprig++;
    };
    const tintS = (seed) => mulc(seed % 3 ? BUSH : LEAFT[seed % 5], 0.56 + 0.3 * rnd(seed, 823));
    // ---- ① 葉團：沿小徑每 2.15 m 一圈，奇偶排錯開半步
    const cores = [], roofH = (s) => lerp(5.35, 8.0, ss((s - (S_T1 - 2)) / 3.6)) + 0.8 * (fbm(s / 6 + 1.3, 2.7) - 0.5); // 頂篷中心高：林內約 5.3 m，接近葉簾升到 8 m（蓋在垂枝與低枝之上）
    const put = (s, lat, cyf, R3, seed, shade, kind, hi, reach) => { // cyf(地表高)→中心高；reach＝葉團往下長到地面；hi＝高處（可伸到平台後緣上空）
      const p = at(s, lat, (rnd(seed, 883) - 0.5) * 0.7), rh = Math.max(R3[0], R3[2]);
      if (!keep(p[0], p[1], rh, hi)) return;
      const g = surf(p[0], p[1]), cy = cyf(g), R = reach ? [R3[0], Math.max(R3[1], cy - g + 0.4), R3[2]] : R3;
      if (!core([p[0], cy, -p[1]], R, yawOf(s), seed, shade, !(LOWQ && (kind === 'out' || kind === 'deep')))) return;
      cores.push({ C: [p[0], cy, -p[1]], R, lat, s, kind, id: cores.length });
      if (kind === 'roof' || kind === 'up' || kind === 'high') canopyC.push([p[0], p[1], rh * 1.1]);
    };
    for (let s = S_T0, i = 0; s < S_T2; s += STEP, i++) {
      const K = 20000 + i * 97, R1 = (k) => rnd(K + k, 881), sh = s + STEP / 2, inC = s > S_T1, inCh = sh > S_T1, yP = pathY(s), yPh = pathY(sh);
      put(s, (i % 2 ? 0.9 : -0.9) * R1(1), () => yP + roofH(s) + 0.3 * (R1(2) - 0.5), [2.3, 1.45, 2.0], K + 1, 0.5 + 0.14 * R1(3), 'roof', true, false);
      for (const sd of [-1, 1]) {
        const o = sd > 0 ? 20 : 40;
        put(sh, sd * (1.9 + 0.5 * R1(o + 1)), () => yPh + roofH(sh) - 0.35 + 0.3 * (R1(o + 2) - 0.5), [2.0, 1.4, 1.9], K + o + 1, 0.46 + 0.16 * R1(o + 3), 'roof', true, false);
        if (!inC) put(s, sd * (3.75 + 0.5 * R1(o + 4)), () => yP + 3.45 + 0.5 * (R1(o + 5) - 0.5), [1.55, 1.5, 1.9], K + o + 2, 0.42 + 0.16 * R1(o + 6), 'up', false, false); // 及肩以上的側牆
        else put(s, sd * (6.4 + 0.8 * R1(o + 4)), () => yP + 4.6, [2.1, 1.9, 2.2], K + o + 2, 0.42 + 0.16 * R1(o + 6), 'out', false, false); // 葉簾段：退到門樹外側
        if (!inCh) put(sh, sd * (4.9 + 0.6 * R1(o + 7)), (g) => g + 1.35, [1.75, 1.75, 2.0], K + o + 3, 0.4 + 0.14 * R1(o + 8), 'low', false, true); // 近地側牆
        else put(sh, sd * (7.0 + 1.0 * R1(o + 7)), (g) => g + 1.6, [2.0, 2.2, 2.1], K + o + 3, 0.4 + 0.14 * R1(o + 8), 'out', false, true);
        put(s, sd * (7.4 + 1.2 * R1(o + 9) + (inC ? 2.2 : 0)), (g) => Math.max(g + 2.4, yP + 2.2), [2.7, 2.9, 2.6], K + o + 4, 0.4 + 0.16 * R1(o + 10), 'out', false, true); // 外圈（低）
        put(sh, sd * ((inCh ? 4.9 : 5.9) + 0.8 * R1(o + 11)), () => yPh + (inCh ? 7.4 : 6.6) + 0.8 * R1(o + 12), [2.5, 1.9, 2.4], K + o + 5, 0.44 + 0.16 * R1(o + 13), 'high', true, false); // 外圈（高）：補斜上方
      }
      put(s, 11 + 2.5 * R1(61), (g) => g + 3.2, [3.2, 3.6, 3.0], K + 61, 0.42 + 0.16 * R1(62), 'deep', false, true); // 谷側加深
      if (i % 2 === 0) put(sh, 15 + 3 * R1(63), (g) => g + 3.8, [3.6, 4.2, 3.4], K + 63, 0.42 + 0.16 * R1(64), 'deep', false, true);
    }
    // ---- ② 葉團表面的細葉
    for (const c of cores) {
      const K2 = 30000 + c.id * 53, r = (k) => rnd(K2 + k, 891), st = stn(c.s), fz = Math.atan2(-st.t[1], st.t[0]), yP = pathY(c.s), sd = c.lat < 0 ? -1 : 1;
      if (c.kind === 'roof' || c.kind === 'high') {
        const nf = c.kind === 'roof' ? 3 : 2, nh = c.kind === 'roof' ? (LOWQ ? 2 : 3) : 1;
        for (let j = 0; j < nf + nh; j++) {
          const an = TAU * r(j), rr = 0.62 * Math.sqrt(r(j + 10)), dn = Math.sqrt(1 - rr * rr), P = [c.C[0] + Math.cos(an) * rr * c.R[0], c.C[1] - c.R[1] * dn * (j < nf ? 1.1 : 1) - 0.05, c.C[2] + Math.sin(an) * rr * c.R[2]];
          if (j < nf) { sprig(P, K2 + j, 1.7 + 0.9 * r(j + 20), 0.5 + 0.2 * r(j + 30), true, fz); continue; }
          let size = 0.8 + 0.9 * r(j + 20);
          if (trail(P[0], -P[2]).d < 2.6) size = Math.min(size, P[1] + 0.2 - (yP + 2.3)); // 小徑正上方的垂葉不低於 2.3 m
          if (size > 0.5) sprig(P, K2 + j, size, 0.5 + 0.2 * r(j + 30), false, fz);
        }
      } else if (c.kind === 'up') {
        const p = at(c.s, c.lat - sd * 0.55 * c.R[0]);
        if (room(60)) { bush(OC, p[0], p[1], 1.15 + 0.35 * r(1), K2 + 1, tintS(K2 + 1), 5, Math.max(yP + 2.05, c.C[1] - 1.4 + 0.3 * r(2)), 0.85); thick.bough++; }
        for (let j = 0; j < 2; j++) { const q2 = at(c.s, c.lat - sd * 0.5, (r(4 + j) - 0.5) * 2.2); if (trail(q2[0], q2[1]).d > 2.6) sprig([q2[0], c.C[1] - c.R[1] * 0.85, -q2[1]], K2 + 5 + j, 1.0 + 0.8 * r(7 + j), 0.48 + 0.2 * r(9 + j), false, fz); }
      } else if (c.kind === 'deep' || (c.kind === 'out' && sd > 0)) { // 谷側外緣：朝外與朝上各包一團灌叢葉
        const p = at(c.s, c.lat + 0.6 * c.R[0]), t = trail(p[0], p[1]);
        if (!(t.s > WL + 0.5 && t.d < 5.5) && room(70)) { bush(OC, p[0], p[1], 1.5 + 0.7 * r(1), K2 + 1, tintS(K2 + 1), 5, c.C[1] - 0.6, 0.9); thick.bough++; }
        if (c.kind === 'deep' && room(70)) { bush(OC, c.C[0], -c.C[2], 1.6 + 0.6 * r(3), K2 + 2, tintS(K2 + 2), 5, c.C[1] + 0.45 * c.R[1], 0.9); thick.bough++; }
      }
    }
    // ---- ②b（著色修正）：葉團朝小徑的一面再蓋細葉，打散多面體輪廓——側牆的垂葉片面改朝小徑（原本只朝前後，從側面看是一條線）、頂篷底面加密、谷側（右）加量；
    //         另自側牆外緣往頂篷伸一根粗枝，把側牆與樹冠接起來。全部無碰撞；小徑 ±2.3 m、離地 2.3 m 以下仍淨空；面數仍由 room() 把關。
    for (const c of cores) {
      if (c.kind === 'deep') continue;
      const K4 = 61000 + c.id * 37, r = (k) => rnd(K4 + k, 893), st = stn(c.s), sd = c.lat < 0 ? -1 : 1, rt = sd > 0 ? 1 : 0, yP = pathY(c.s), lq = LOWQ ? 0.6 : 1;
      const fzL = Math.atan2(sd * st.r[1], -sd * st.r[0]), fzT = Math.atan2(-st.t[1], st.t[0]); // 片面法線：朝小徑／沿小徑
      const hang = (P, seed, size, sh, fz) => { // 垂葉：近小徑處底緣不低於 2.3 m，也不插進地面
        size = Math.min(size, P[1] + 0.1 - surf(P[0], -P[2]));
        if (trail(P[0], -P[2]).d < 3.1) size = Math.min(size, P[1] + 0.2 - (yP + 2.3));
        if (size > 0.45) sprig(P, seed, size, sh, false, fz);
      };
      const face = (j) => { // 葉團朝小徑那半面上的一點
        const th = (r(j) - 0.5) * 2.1, el = -0.45 + 1.15 * r(j + 40), ce = Math.cos(el), X = -sd * ce * Math.cos(th) * c.R[0] * 0.98, Z = ce * Math.sin(th) * c.R[2] * 0.98;
        return [c.C[0] + X * st.r[0] + Z * st.r[1], c.C[1] + Math.sin(el) * c.R[1] * 0.98, c.C[2] - X * st.r[1] + Z * st.r[0]];
      };
      if (c.kind === 'roof' || c.kind === 'high') {
        const roof = c.kind === 'roof', nf = Math.round((roof ? 5 : 2) * lq), nh = Math.round(((roof ? 4 : 3) + rt) * lq);
        for (let j = 0; j < nf + nh; j++) {
          const an = TAU * r(j), rr = Math.min(0.93, 0.3 + 0.66 * Math.sqrt(r(j + 10))), dn = Math.sqrt(1 - rr * rr);
          const P = roof || j < nf ? [c.C[0] + Math.cos(an) * rr * c.R[0], c.C[1] - c.R[1] * dn * 1.05 - 0.05, c.C[2] + Math.sin(an) * rr * c.R[2]] : face(j);
          if (j < nf) sprig(P, K4 + j, 1.2 + 0.8 * r(j + 20), 0.62 + 0.25 * r(j + 30), true, fzT);
          else hang(P, K4 + j, 0.7 + 0.8 * r(j + 20), 0.56 + 0.26 * r(j + 30), j % 2 ? fzL : fzT);
        }
        continue;
      }
      const ns = Math.round(((c.kind === 'up' ? 6 : 4) + 2 * rt) * lq);
      for (let j = 0; j < ns; j++) hang(face(j), K4 + j, 0.9 + 0.9 * r(j + 20), 0.56 + 0.3 * r(j + 30), fzL);
      if (c.kind !== 'out' || rt) { // 朝小徑的一面再包一團灌叢葉（葉片四散，不是平板）
        const rb = (c.kind === 'out' ? 1.3 : 0.95) + 0.35 * r(3), p = at(c.s, c.lat - sd * 0.6 * c.R[0], (r(4) - 0.5) * 1.6), t = trail(p[0], p[1]);
        const g0 = c.kind === 'low' ? surf(p[0], p[1]) + 0.9 + 0.5 * r(5) : Math.max(yP + 2.35, c.C[1] + 0.2);
        if ((g0 >= yP + 2.3 || t.d - 1.25 * rb > 2.35) && !(t.s > WL + 0.5 && t.d < 5.5) && room(70)) { bush(OC, p[0], p[1], rb, K4 + 6, mulc(tintS(K4 + 6), 1.15), 5, g0, 0.85); thick.bough++; }
      }
      if (c.kind === 'up' && room(140)) { // 粗枝：自側牆外緣的地面彎上頂篷（離小徑中線 1.9 m 處已高於 4.6 m）
        const L0 = Math.abs(c.lat) + 1.0, a = at(c.s, sd * L0), g0 = surf(a[0], a[1]);
        if (!M8.solidAt(a[0], a[1]) && trail(a[0], a[1]).d > 4.2) {
          const yR = yP + roofH(c.s) - 0.25, Wp = (lat, y, f) => { const p = at(c.s, sd * lat, f); return [p[0], y, -p[1]]; };
          const pts = [[a[0], g0 - 0.3, -a[1]], Wp(L0 - 0.2, Math.max(g0, yP) + 2.0, 0.2), Wp(Math.abs(c.lat) + 0.15, c.C[1] + 0.3, 0.5), Wp(3.0, lerp(c.C[1] + 0.3, yR, 0.6), 0.9), Wp(1.9, yR, 1.3)];
          tube(OSC, pts, (k) => 0.15 - 0.022 * k, 6, mulc(BARKS[c.id % 4], 0.85), 0, g0);
        }
      }
    }
    // ---- ③ 橫過小徑的粗枝
    for (let s = 3.2, j = 0; s < S_T1 - 0.6; s += 4.5 + 0.6 * rnd(j, 911), j++) {
      if (!room(900)) break;
      const sg = j % 2 ? 1 : -1, r = (k) => rnd(j * 19 + k, 913), st = stn(s), pT = offP(st, sg * (4.9 + 0.9 * r(1)), (r(2) - 0.5) * 1.2), tx = st.t[0], tz = -st.t[1], fz = Math.atan2(tz, tx);
      let S, rb = 0.15, bark = BARKS[j % 4], gB = surf(pT[0], pT[1]);
      if (!M8.solidAt(pT[0], pT[1]) && steep(pT[0], pT[1]) < 1.2 && trail(pT[0], pT[1]).d > 4.2 && !trunks.some((q2) => Math.hypot(q2[0] - pT[0], q2[1] - pT[1]) < 1.4)) {
        const T = tree(pT[0], pT[1], { h: 13 + 4 * r(3), kind: 'oak', seed: 2600 + j, lod: 0, zone: 'c', vine: true, fine: true, noSolid: true }), tb = 0.36 + 0.1 * r(4); // 不設碰撞（與葉簾門樹相同）
        S = T.axis(tb); rb = T.rT(tb) * 0.62; bark = T.bark; gB = T.g; thick.tree++;
      } else S = [pT[0], gB + 4.2 + 0.6 * r(4), -pT[1]]; // 種不了樹的地方（岩壁、已有樹幹）：粗枝自側牆葉團裡伸出
      const E = offP(stn(s + (r(5) - 0.5) * 2.4), -sg * (3.6 + 1.2 * r(6))), eY = surf(E[0], E[1]) + 3.7 + 0.6 * r(7), arch = 0.5 + 0.5 * r(8), ph = TAU * r(9), NP = 7;
      const atB = (u) => { const wv = Math.sin(u * 5 + ph) * 0.8 * u * (1 - u), x = lerp(S[0], E[0], u) + wv * tx, z = lerp(S[2], -E[1], u) + wv * tz; return [x, Math.max(lerp(S[1], eY, u) + Math.sin(Math.min(1, u * 1.15) * Math.PI) * arch, surf(x, -z) + 3.45), z]; };
      const pts = [S]; for (let k = 1; k < NP; k++) pts.push(atB(k / (NP - 1)));
      tube(OSC, pts, (k) => rb * (1 - (0.7 * k) / (NP - 1)) + 0.03, 6, mulc(bark, 0.88), 0, gB);
      [0.26, 0.52, 0.78].forEach((u, m) => { const A = atB(u + 0.06 * (r(10 + m) - 0.5)); if (keep(A[0], -A[2], 1.5, true) && core([A[0], A[1] + 0.75, A[2]], [1.55, 0.8, 1.15], yawOf(s), 2700 + j * 7 + m, 0.5 + 0.12 * r(14 + m), true)) canopyC.push([A[0], -A[2], 1.8]); });
      for (let k = 0, KN = LOWQ ? 8 : 12; k < KN; k++) {
        const A = atB(0.1 + (0.86 * (k + r(20 + k))) / KN), gA = surf(A[0], -A[2]);
        let size = 0.9 + 0.9 * r(40 + k);
        if (trail(A[0], -A[2]).d < 2.6) size = Math.min(size, A[1] - 0.1 - (gA + 2.3));
        if (size > 0.45) sprig([A[0], A[1] - 0.3, A[2]], 2800 + j * 31 + k, size, 0.5 + 0.25 * r(60 + k), false, fz); else sprig([A[0], A[1] + 0.3, A[2]], 2800 + j * 31 + k, 1.6, 0.55, true, fz);
      }
      for (let k = 0; k < 4; k++) { // 兩端靠側牆處的長垂枝（靜態，不在小徑上）
        const A = atB(k < 2 ? 0.06 + 0.1 * r(70 + k) : 0.9 + 0.08 * r(70 + k)), L = A[1] - surf(A[0], -A[2]) - 0.5 - 0.8 * r(74 + k);
        if (trail(A[0], -A[2]).d < 2.7 || L < 1 || !room(40)) continue;
        strand(OC, [A[0], A[1] - 0.05, A[2]], L, 0.5 + 0.3 * r(78 + k), fz + (r(82 + k) - 0.5), mulc(LEAFT[(j + k) % 5], 0.5 + 0.3 * r(86 + k)), 0.1, 0, 2900 + j * 13 + k);
      }
      thick.arch++;
    }
    // ---- ④ 路緣的灌叢與蕨（葉簾段已有自己的，不重複）
    const spot = (s, lat, clr) => { const p = at(s, lat), t = trail(p[0], p[1]); return t.d < clr || (t.s > WL + 0.5 && t.d < 6) || M8.solidAt(p[0], p[1]) || terrD(p[0], p[1]) < TC.r + 1 ? null : p; };
    const shrub = (s, sd, lat, r, seed, nk = 1) => { const p = spot(s, sd * lat, 2.0 + r * 0.9); if (!p || !room(80)) return; bush(r > 1.6 ? OC : OUC, p[0], p[1], r, seed, tintS(seed), 5, undefined, nk); thick.bush++; }; // 大叢掛在 leaf 桶（不隨林下層的距離開關）
    const frond = (s, sd, lat, seed) => { const p = spot(s, sd * lat, 1.85); if (!p || !room(40)) return; fern(OUC, p[0], p[1], 0.8 + 0.5 * rnd(seed, 825), seed, mulc(FERN, 0.75 + 0.3 * rnd(seed, 827))); thick.fern++; };
    for (let s = 0.8, i = 0; s < S_T1; s += 1.25 + 0.5 * rnd(i, 901), i++) for (const sd of [-1, 1]) {
      const K3 = 50000 + i * 41 + (sd > 0 ? 7 : 0), r = (k) => rnd(K3 + k, 903), rb = 0.85 + 0.6 * r(1);
      shrub(s, sd, 2.3 + rb + 0.6 * r(2), rb, K3 + 1);
      if (r(3) < 0.75) shrub(s + 0.6, sd, 3.9 + 1.2 * r(4), 1.3 + 0.6 * r(5), K3 + 2, 1.1);
      if (r(6) < 0.5 * dq) frond(s + 0.3, sd, 2.0 + 0.6 * r(7), K3 + 3);
    }
    thick.tris = used() - base;
  }

  // ---------------------------------------------------------------- 資料圖（W 軸，RGBA8）：R 到小徑中線距離／10 m、G 樹冠遮蔽、B 接地暗部（樹腳與岩腳）、A 林相（濕、落葉、苔）
  const { a0, b0, sa, sb, w: MW, h: MH } = MAP17, data = new Uint8Array(MW * MH * 4), can = new Float32Array(MW * MH), ao = new Float32Array(MW * MH).fill(1);
  const splat = (x, n, r, fn) => { const [a, b] = toW(x, n), i0 = Math.max(0, Math.floor(((a - r - a0) / sa) * MW)), i1 = Math.min(MW - 1, Math.ceil(((a + r - a0) / sa) * MW)), j0 = Math.max(0, Math.floor(((b - r - b0) / sb) * MH)), j1 = Math.min(MH - 1, Math.ceil(((b + r - b0) / sb) * MH)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(a0 + ((i + 0.5) / MW) * sa - a, b0 + ((j + 0.5) / MH) * sb - b) / r; if (d < 1) fn(j * MW + i, d); } };
  for (const c of crowns) splat(c.x, -c.z, c.r * 1.35, (k, d) => { can[k] += c.w * 0.75 * (1 - d * d); });
  for (const c of canopyC) splat(c[0], c[1], c[2], (k, d) => { can[k] += 0.55 * (1 - d * d); }); // 短入口的頂篷葉團（其餘情況為空）
  for (const t of trunks) splat(t[0], t[1], t[3] + 0.9, (k, d) => { ao[k] = Math.min(ao[k], 0.45 + 0.55 * d * d); });
  for (const r of rocksFp) splat(r[0], r[1], r[2] * 1.5 + 0.4, (k, d) => { ao[k] = Math.min(ao[k], 0.5 + 0.5 * d * d); });
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const a = a0 + ((i + 0.5) / MW) * sa, b = b0 + ((j + 0.5) / MH) * sb, p = fromW(a, b), t = trail(p[0], p[1]), k = j * MW + i;
    let cs = 0, cn = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && ii < MW && jj >= 0 && jj < MH) { cs += can[jj * MW + ii]; cn++; } }
    let cv = clamp(cs / cn, 0, 1);
    if (SHORT) { if (t.s < WL - 13) { const kq = 1 - ss((t.s - (WL - 21)) / 8); cv = clamp(cv * (1 - 0.5 * kq * (1 - ss((t.d - 0.5) / 2.4))), 0, 1); } } // 短入口：頂篷下整片是樹蔭，只把路心的遮蔽減半（葉隙光斑落在路上、看得出小徑）；林口前 13 m 起不動
    else if (t.s < 68) { const kq = 1 - ss((t.s - 36) / 32); cv = clamp(cv * (1 - 0.65 * kq * (1 - ss((t.d - 0.5) / 2.6))) + 0.5 * kq * ss((t.d - 2.6) / 4) * (1 - ss((t.d - 34) / 20)), 0, 1); } // 石門到林內前段：小徑中央少遮蔭（順著路往林內一路亮、偏暖），兩側岩與樹壓暗
    data[k * 4] = Math.round(clamp((t.d + Math.max(0, t.s - (S_END + 3)) * 0.5) / 10, 0, 1) * 255); data[k * 4 + 1] = Math.round(cv * 255); data[k * 4 + 2] = Math.round(ao[k] * 255); data[k * 4 + 3] = Math.round(forestF(a, b) * 255);
  }

  // ---------------------------------------------------------------- 視點、短導覽、統計
  const vw = (id, name, p, az, el) => ({ id, mode: 'walk', grp: 'M17 石門→林口自然樣段', name, p, az, el });
  const sA = station(WP, WL - 17), sB = station(WP, WL - 7.4), sC = station(WP, WL - 1.2), sD = station(RP, 58);
  const views = [
    vw('v17-a', '① 遮蔽前（林口前 17 m，葉簾在前）', sA.p, W2.bearingTo(sA.p, station(WP, WL - 6).p), 2),
    vw('v17-b', '② 撥開中（葉簾內）', sB.p, W2.bearingTo(sB.p, station(WP, WL - 1).p), 3),
    vw('v17-c', '③ 豁然開朗（林口：左前白橋、右下河谷）', sC.p, 84, 7),
    vw('v17-d', '④ 山路（出林 58 m：草坡與河谷）', sD.p, (W2.bearingTo(sD.p, station(RP, 76).p) - 16 + 360) % 360, -1),
  ];
  const tour = { id: 'forest17', name: 'M17 石門→林口→出林 100 m（短導覽）', pts: [...WP.map((p) => [p[0], p[1]]), ...RP.filter((p) => p[3] > 0.5 && p[3] < OUT17 - 0.5).map((p) => [p[0], p[1]]), station(RP, OUT17).p] };
  const buckets = [], byMat = {}, byZone = {};
  let tris = 0;
  for (const b of B.values()) {
    if (!b.i.length) continue;
    const o = { zone: b.zone, mat: b.mat, p: new Float32Array(b.p), i: new Uint32Array(b.i), tris: b.i.length / 3 };
    if (b.n.length) o.n = new Float32Array(b.n);
    if (b.c.length) o.c = new Float32Array(b.c);
    if (b.uv.length) o.uv = new Float32Array(b.uv);
    if (b.w.length) o.w = new Float32Array(b.w);
    if (b.k.length) o.k = new Float32Array(b.k);
    buckets.push(o); tris += o.tris; byMat[b.mat] = (byMat[b.mat] || 0) + o.tris; byZone[b.zone] = (byZone[b.zone] || 0) + o.tris;
  }
  return {
    old21, q, buckets, solids, views, tour, hero, curtain, crowns, grounded, surf, trail, forestF, inSample, patchY, WL, S_END, bank, bankTint,
    map: { ...MAP17, data, w0: [W1.W.x0, W1.W.n0, W1.W.fx, W1.W.fn], w1: [W1.W.rx, W1.W.rn] },
    stats: { q, tris, meshes: buckets.length, byMat, byZone, solids: solids.length, trees: trunks.length, treeKinds: cnt, rocks: rocksFp.length, strands: curtain.n, boughs: curtain.boughs, fill, thicket: thick, bank: { segs: bank.segs, tris: bank.tris, trees: bank.trees, bushes: bank.bushes, rocks: bank.rocks, deepMax: bank.deepMax, open: bank.open } },
  };
}
