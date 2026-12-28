// AI-assisted（Claude Code）· 第 38 層 M21 下山道 blockout：白盒量體（three）。只在 road=21 由 m8-explore 載入，掛在 M10 城鎮群組下（只在實景顯示）。
// 山洞 1／岩廊／山洞 2 的岩殼沿路線掃出斷面；岩廊左側石柱間隙由窄到寬、矮欄連續；古代石基木橋；溪流、水潭與瀑布。
// 非正式美術：與 M10 白盒同一個材質（Lambert、頂點色），岩面只有平面著色與少量起伏，壁燈是自發光小塊（不加光源），用來驗證空間、視線與節奏。
import * as M21 from './m21-world.js';
import { buildStruct, smoothRanges } from './m21-struct.js'; // 第九步：岩體與結構細部
import { groundOf } from './m21-ground.js'; // 實際畫面地表與路面高度
import { buildVista21 } from './m21-vista-build.js'; // 觀景石台 A v0.3：淺潭、雙台地細格地表、白色巨拱

export function buildRoad21(api) {
  const { THREE, M8, W1 } = api, { rnd, lerp, clamp } = W1, { at, off, roadD } = M21;
  const b = api.builder(), wb = api.builder(), P = b.P, GR = groundOf(api), surf = GR.surf; // 貼地物一律取 surf／GR.top（畫面上的三角格），不取 M8.groundY
  const ROCK = [0.72, 0.65, 0.55], ROCK2 = [0.64, 0.58, 0.49], ROCK_IN = [0.55, 0.50, 0.43], CUT = [0.82, 0.78, 0.68], CUT2 = [0.74, 0.70, 0.60];
  const ASH = [0.84, 0.80, 0.71], ASH2 = [0.76, 0.72, 0.62], ASH3 = [0.71, 0.67, 0.57]; // 整塊切石（柱、方柱、古切石、路標柱、柱廊石板；m21-art 依此分類）
  const WOOD = [0.55, 0.41, 0.27], WOOD2 = [0.47, 0.34, 0.22], STONE = [0.70, 0.66, 0.56], STONE2 = [0.60, 0.57, 0.49], MOSS = [0.36, 0.44, 0.28];
  const frame = (d) => { const s = at(d); return { ...s, y: roadD(d) }; };
  const F = (s) => (a, o) => [s.p[0] + s.t[0] * a + s.r[0] * o, s.p[1] + s.t[1] * a + s.r[1] * o];
  const stat = { shells: 0, pillars: 0, lamps: 0 };
  // ---- 美術細修（M21_ART_GUIDE_01）共用：依外向量自動定繞向、不規則扁石、橫躺圓柱。顏色一律取既有類別色（m21-art 依頂點色分類）
  const upW = (a, c, d, o) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; return (u[1] * v[2] - u[2] * v[1]) * o[0] + (u[2] * v[0] - u[0] * v[2]) * o[1] + (u[0] * v[1] - u[1] * v[0]) * o[2] >= 0; };
  const qO = (B, a, c, d, e, k, o) => { if (upW(a, c, d, o)) B.quad(a, c, d, e, k); else B.quad(a, e, d, c, k); };
  const tO = (B, a, c, d, k, o) => { if (upW(a, c, d, o)) B.tri(a, c, d, k); else B.tri(a, d, c, k); };
  const flat = (cx, cn, rx, rz, yaw, y0, y1, seed, col, k = 7, top = 0.78, colTop = col, bot = false, gf = null, bend = false) => { // gf：給了地表函式時 y0／y1 為離地高，底圈逐點貼地；bend＝整塊順坡（貼地石板）
    const fc = gf ? gf(cx, cn) : 0; // 扁石：k 邊不規則輪廓、側面兩段、頂面收小（圓邊）
    const cs = Math.cos(yaw), sn = Math.sin(yaw), A = Array.from({ length: k }, (_, i) => [(i / k) * Math.PI * 2 + 0.5 * (rnd(seed, i + 3) - 0.5) * (Math.PI * 2 / k), 0.8 + 0.32 * rnd(seed, i + 11)]);
    const ring = (sc, y, low = bend) => A.map(([a, r]) => { const u = Math.cos(a) * rx * r * sc, v = Math.sin(a) * rz * r * sc, x = cx + u * cs - v * sn, n = cn + u * sn + v * cs; return P(x, n, y + (gf ? (low ? gf(x, n) : fc) : 0)); });
    const R = [ring(1, y0, true), ring(1, y0 + (y1 - y0) * 0.62), ring(top, y1)], ctr = P(cx, cn, fc + y1 + (bend ? 0.004 : (y1 - y0) * 0.06));
    for (let j = 0; j < 2; j++) for (let i = 0; i < k; i++) { const i2 = (i + 1) % k, a = (A[i][0] + A[i2][0]) / 2 + (i2 === 0 ? Math.PI : 0), u = Math.cos(a), v = Math.sin(a); qO(b, R[j][i], R[j][i2], R[j + 1][i2], R[j + 1][i], col, [u * cs - v * sn, 0.2 * j, -(u * sn + v * cs)]); }
    for (let i = 0; i < k; i++) tO(b, ctr, R[2][i], R[2][(i + 1) % k], colTop, [0, 1, 0]);
    if (bot) { const cb = P(cx, cn, y0); for (let i = 0; i < k; i++) tO(b, cb, R[0][i], R[0][(i + 1) % k], col, [0, -1, 0]); } // 底面（簷板從下方看得到）
  };
  // ---- 第九步：岩體外皮與洞口、岩柱與矮欄、山肩與岩簷、木橋、岔路 C 柱廊（幾何在 m21-struct.js）
  const lamps = api.builder(), sk0 = api.builder(), skT = [], skin = { ...sk0, tri: (a, c, d, k) => { skT.push([a, c, d]); sk0.tri(a, c, d, k); }, quad: (a, c, d, e, k) => { skT.push([a, c, d], [a, d, e]); sk0.quad(a, c, d, e, k); } };
  const underSkin = (x, n, y) => skT.some(([a, c, d]) => { const z = -n, den = (c[0] - a[0]) * (d[2] - a[2]) - (d[0] - a[0]) * (c[2] - a[2]); if (Math.abs(den) < 1e-9) return false; const u = ((x - a[0]) * (d[2] - a[2]) - (d[0] - a[0]) * (z - a[2])) / den, v = ((c[0] - a[0]) * (z - a[2]) - (x - a[0]) * (c[2] - a[2])) / den; return u >= 0 && v >= 0 && u + v <= 1 && a[1] + u * (c[1] - a[1]) + v * (d[1] - a[1]) > y; }); // 該點上方有岩體外皮＝石頭會埋在岩裡，不放
  const ST = buildStruct(api, { b, skin, P, flat, qO, tO, stat, lamps, GR, underSkin, col: { ROCK, ROCK2, ROCK_IN, CUT, CUT2, ASH, ASH2, ASH3, WOOD, WOOD2, STONE, STONE2, MOSS } });

  // ---- 溪流水面、水潭、瀑布
  { const C = M21.CREEK.pts, N = C.length;
    const rs = []; // 2 m 重取樣
    for (let i = 0; i < N - 1; i++) { const a = C[i], c = C[i + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(L / 2)); for (let j = 0; j < k; j++) { const t = j / k; rs.push([lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t)]); } }
    rs.push(C[N - 1]);
    for (let i = 0; i < rs.length - 1; i++) {
      const a = rs[i], c = rs[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, rx = (c[1] - a[1]) / l, rn = -(c[0] - a[0]) / l, hw = 1.7 + 0.6 * Math.sin(i * 0.7);
      const q = (p, s) => wb.P(p[0] + rx * s, p[1] + rn * s, p[2] + 0.15);
      wb.quad(q(a, hw), q(c, hw), q(c, -hw), q(a, -hw), [0.22, 0.52, 0.55]); // 由上往下看逆時針＝正面朝上
    }
    const Pc = M21.POOL, K = 18;
    for (let i = 0; i < K; i++) { const a0 = (i / K) * Math.PI * 2, a1 = ((i + 1) / K) * Math.PI * 2; wb.tri(wb.P(Pc.c[0], Pc.c[1], Pc.y + 0.12), wb.P(Pc.c[0] + Math.cos(a0) * Pc.r, Pc.c[1] + Math.sin(a0) * Pc.r, Pc.y + 0.12), wb.P(Pc.c[0] + Math.cos(a1) * Pc.r, Pc.c[1] + Math.sin(a1) * Pc.r, Pc.y + 0.12), [0.18, 0.47, 0.52]); }
  }
  const fallB = api.builder(), FC = [0.86, 0.93, 0.95], MIST = [0.93, 0.96, 0.97];
  { // 瀑布：崖緣（自動偵測）落到潭面，水幕寬約 7 m、往下漸寬並略外拋；左側另一道細瀑；潭面一圈水霧
    const Fl = M21.FALL, Pc = M21.POOL, dx = Pc.c[0] - Fl.lip[0], dn = Pc.c[1] - Fl.lip[1], l = Math.hypot(dx, dn) || 1, ux = dx / l, un = dn / l, rx = un, rn = -ux;
    const sheet = (o0, w, yTop, out) => { const segs = 16;
      for (let i = 0; i < segs; i++) { const t0 = i / segs, t1 = (i + 1) / segs, y0 = lerp(yTop, Pc.y, t0), y1 = lerp(yTop, Pc.y, t1), a0 = 0.8 + out * Math.sqrt(t0), a1 = 0.8 + out * Math.sqrt(t1), w0 = w * (0.5 + 0.35 * t0), w1 = w * (0.5 + 0.35 * t1), cx = Fl.lip[0] + rx * o0, cn = Fl.lip[1] + rn * o0;
        fallB.quad(fallB.P(cx + ux * a0 - rx * w0, cn + un * a0 - rn * w0, y0), fallB.P(cx + ux * a0 + rx * w0, cn + un * a0 + rn * w0, y0), fallB.P(cx + ux * a1 + rx * w1, cn + un * a1 + rn * w1, y1), fallB.P(cx + ux * a1 - rx * w1, cn + un * a1 - rn * w1, y1), FC); } };
    const throwD = Math.max(3, l - 0.8 - Pc.r * 0.72); // 水平拋距：落點在潭內約 0.72 半徑處，整片都在崖面（約 8:1）前方
    // 主瀑分成四束（間隙露出濕壁，往下漸寬並稍向外散）＋左側細流；水束寬度沿高度起伏，不再是一整片等距條紋（M21_CREEK_ART_01）
    const FOAM = [0.95, 0.98, 1.0], strand = (o0, hw, yTop, out, seed) => { const segs = 18, row = [];
      for (let i = 0; i <= segs; i++) { const t = i / segs, y = lerp(yTop, Pc.y, t), a = 0.8 + out * Math.sqrt(t), c = o0 * (1 + 0.28 * t) + 0.35 * Math.sin(t * 4.2 + seed), w = hw * (1 + 0.55 * t) * (0.82 + 0.36 * rnd(seed, i + 3)), cx = Fl.lip[0] + rx * c, cn = Fl.lip[1] + rn * c;
        row.push([fallB.P(cx + ux * a - rx * w, cn + un * a - rn * w, y), fallB.P(cx + ux * a + rx * w, cn + un * a + rn * w, y), t]); }
      for (let i = 0; i < segs; i++) fallB.quad(row[i][0], row[i][1], row[i + 1][1], row[i + 1][0], row[i][2] > 0.8 ? FOAM : FC); };
    [[-2.45, 0.85], [-0.75, 0.75], [1.15, 0.85], [2.85, 0.5]].forEach(([o, hw], j) => strand(o, hw, Fl.yTop + 0.3 - 0.4 * (j % 2), throwD * (0.92 + 0.12 * j / 3), j * 11 + 1));
    strand(-6.5, 0.42, Fl.yTop - 6, throwD * 0.85, 47);
    { // 來水：崖唇上方沿坡面下來的一段急流（貼地 +0.25 m），崖唇本身是一塊有厚度的岩板，兩側岩顎夾成岩槽
      let prev = null;
      for (let a = -7; a <= 0.01; a += 1) { const row = [-1, 1].map((sd) => { const o = sd * (2.4 + 0.25 * a / 7), x = Fl.lip[0] + ux * a + rx * o, n = Fl.lip[1] + un * a + rn * o; return fallB.P(x, n, M8.groundY(x, n) + 0.25); }); if (prev) fallB.quad(prev[0], prev[1], row[1], row[0], FC); prev = row; }
      const fL = (a, o) => [Fl.lip[0] + ux * a + rx * o, Fl.lip[1] + un * a + rn * o];
      b.box(fL, -2.2, 0.7, -3.6, 3.6, Fl.yTop - 1.4, Fl.yTop + 0.05, ROCK2, ROCK);
      for (const sd of [-1, 1]) flat(...fL(-0.6, sd * 4.3), 1.6, 1.1, Math.atan2(un, ux), Fl.yTop - 2.5, Fl.yTop + 1.6 + 0.6 * (sd > 0), 71 + sd, ROCK, 7, 0.7, MOSS);
    }
    const K = 16, mc = [Fl.lip[0] + ux * (0.6 + throwD), Fl.lip[1] + un * (0.6 + throwD)];
    for (let j = 0; j < 2; j++) { const rr = 3.2 + 1.8 * j, yy = Pc.y + 0.25 + 0.5 * j; for (let i = 0; i < K; i++) { const a0 = (i / K) * Math.PI * 2, a1 = ((i + 1) / K) * Math.PI * 2; fallB.tri(fallB.P(mc[0], mc[1], yy + 0.9), fallB.P(mc[0] + Math.cos(a0) * rr, mc[1] + Math.sin(a0) * rr, yy), fallB.P(mc[0] + Math.cos(a1) * rr, mc[1] + Math.sin(a1) * rr, yy), MIST); } }
    stat.fall = { top: Fl.yTop, drop: Fl.drop, width: Fl.w };
  }

  // ---- 岔路 A：觀景石台（填方台＋擋土牆、矮欄，路口留缺口；兩塊古切石）
  const ring = (c, r, y0, y1, k, col, skip) => { for (let i = 0; i < k; i++) { const a0 = (i / k) * Math.PI * 2, a1 = ((i + 1) / k) * Math.PI * 2, am = (a0 + a1) / 2; if (skip && skip(am)) continue; const p0 = [c[0] + Math.cos(a0) * r, c[1] + Math.sin(a0) * r], p1 = [c[0] + Math.cos(a1) * r, c[1] + Math.sin(a1) * r]; b.quad(P(p0[0], p0[1], y0), P(p1[0], p1[1], y0), P(p1[0], p1[1], y1), P(p0[0], p0[1], y1), col); } };
  const disc = (c, r, y, k, col) => { // 台面：同心四圈，逐點取「設計高」與「實際地表＋3 cm」較高者，不再被地表格吃掉
    const V = (i, j) => { const a = (i / k) * Math.PI * 2, x = c[0] + Math.cos(a) * r * j / 4, n = c[1] + Math.sin(a) * r * j / 4; return P(x, n, Math.max(y, Math.min(y + 0.25, GR.smax(x, n) + 0.03))); };
    for (let i = 0; i < k; i++) { b.tri(V(i, 0), V(i, 1), V(i + 1, 1), col); for (let j = 1; j < 4; j++) b.quad(V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j), col); } };
  const gapsOf = (br, r) => { const out = []; for (let i = 1; i < br.pts.length; i++) { const a = br.pts[i - 1], c = br.pts[i], da = Math.hypot(a[0] - br.pc[0], a[1] - br.pc[1]), dc = Math.hypot(c[0] - br.pc[0], c[1] - br.pc[1]); if ((da - r) * (dc - r) <= 0) out.push(Math.atan2(c[1] - br.pc[1], c[0] - br.pc[0])); } return out; };
  const nearGap = (gs, w) => (a) => gs.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < w);
  { const A = M21.BR[0], c = A.pc, r = A.plat.r, y = A.py, gs = gapsOf(A, r - 0.3);
    // 台面＝草地（層主 2026-12-26）：不畫石面，直接露出 M17 草坡；土徑進台後沒入草裡（m21-ground）
    ring(c, r, y - 12, y - 0.02, 20, STONE2); // 擋土牆（埋入填方，外露處即台壁）
    ring(c, r + 0.25, y - 0.3, y + 0.85, 20, STONE, nearGap(gs, 0.42)); // 矮欄外皮
    ring(c, r - 0.25, y + 0.05, y + 0.85, 20, STONE, nearGap(gs, 0.42)); // 矮欄內皮
    for (let i = 0; i < 20; i++) { const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2; if (nearGap(gs, 0.42)((a0 + a1) / 2)) continue; const p = (a, rr) => P(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, y + 0.85); b.quad(p(a0, r - 0.25), p(a1, r - 0.25), p(a1, r + 0.25), p(a0, r + 0.25), CUT); }
    for (let i = 0; i < 20; i++) { // 矮欄兩端：整塊端石（比牆略寬、基腳入土），壓頂連續（M21_PATH_JOINT_STUDY_01 03）
      const sk = nearGap(gs, 0.42), a0 = ((i + 0.5) / 20) * Math.PI * 2, a1 = ((i + 1.5) / 20) * Math.PI * 2;
      if (sk(a0) === sk(a1)) continue;
      const a = ((i + 1) / 20) * Math.PI * 2, into = sk(a0) ? 1 : -1, cx = c[0] + Math.cos(a) * r, cn = c[1] + Math.sin(a) * r, f = api.local(cx, cn, Math.atan2(Math.cos(a), Math.sin(a)));
      b.box(f, -0.38, 0.38, -0.1 * into, 0.55 * into, y - 0.6, y + 0.95, STONE, CUT);
      b.box(f, -0.44, 0.44, -0.16 * into, 0.61 * into, y + 0.95, y + 1.07, CUT);
    }
    for (const q of A.stones || []) b.prism(q.x, q.n, q.r, y - 0.3, y + q.h, 4, q.j ? ASH2 : ASH); // 古切石兩塊（位置與碰撞在 m21-world）
    stat.platA = { y, r, gaps: gs.length };
  }
  // ---- 岔路 B：潭邊石台與踏石
  { const B = M21.BR[1], c = B.pc, y = B.py;
    disc(c, B.plat.r, y + 0.05, 14, STONE2); ring(c, B.plat.r, y - 3, y + 0.05, 14, STONE2);
    const Pc = M21.POOL, dx = Pc.c[0] - c[0], dn = Pc.c[1] - c[1], l = Math.hypot(dx, dn);
    for (let i = 1; i <= 3; i++) { const t = (B.plat.r + 1.2 * i) / l, p = [c[0] + dx * t + 0.6 * (i % 2 ? 1 : -1), c[1] + dn * t]; if (GR.smin(p[0], p[1], 0.5) > Pc.y + 0.3) continue; flat(p[0], p[1], 0.62, 0.5, i * 1.3, Math.min(Pc.y - 0.8, GR.smin(p[0], p[1], 0.6) - 0.2), Pc.y + 0.35, 90 + i, STONE2, 7, 0.82, STONE); } // 踏石：不規則扁平石，止於深水前
    for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, p = [c[0] + Math.cos(a) * (B.plat.r + 1.8), c[1] + Math.sin(a) * (B.plat.r + 1.8)]; const r = 0.8 + 0.5 * rnd(i, 13), q = B.poly.query(p[0], p[1], 6); if ((q && q.d < B.hw + r + 0.3) || GR.smax(...p) - GR.smin(p[0], p[1], 0.8) > 1.3) continue; /* 不壓在路上、不掛在崖面 */ flat(p[0], p[1], r, r * 0.85, i * 1.9, -0.5, 0.6 + 0.8 * rnd(i, 17), 300 + i, ROCK, 8, 0.7, i % 2 ? ROCK : MOSS, false, surf); }
  }
  // ---- 岔口與路肩（M21_PATH_JOINT_STUDY_01）：主路石鋪 → 約 4.5 m 由密到疏的散置石板與碎石 → 土徑；岔路兩側路肩撒碎石（不加碰撞，高度在步行容許內）
  { const PJ = [[0.66, 0.63, 0.57], [0.60, 0.58, 0.53], [0.71, 0.67, 0.60]], GT = GR.top;
    const posAt = (pts, s0) => { let i = 1; while (i < pts.length - 1 && pts[i][3] < s0) i++; const a = pts[i - 1], c = pts[i], t = clamp((s0 - a[3]) / ((c[3] - a[3]) || 1), 0, 1), dx = c[0] - a[0], dn = c[1] - a[1], L = Math.hypot(dx, dn) || 1; return [lerp(a[0], c[0], t), lerp(a[1], c[1], t), dx / L, dn / L]; };
    let nSlab = 0, nGrav = 0;
    for (const [bi, br] of M21.BR.entries()) {
      const pts = br.pts, len = pts[pts.length - 1][3];
      for (const e of br.loop ? [0, 1] : [0]) for (let s0 = 0.25, k = 0; s0 < 4.8; s0 += 0.6, k++) {
        const sd = bi * 1000 + e * 500 + k, [x, n, tx, tn] = posAt(pts, e ? len - s0 : s0), dens = 1.05 - s0 / 4.6;
        const onMain = (px, pn, w = 2.8) => { const L = M21.lat(px, pn, 6); return !!L && Math.abs(L.o) < w; }; // 石板與碎石不壓到主路石鋪上
        for (let q = 0; q < 2; q++) { if (rnd(sd, q * 2 + 3) > dens * (q ? 0.7 : 1)) continue; const oo = (rnd(sd, q + 7) * 2 - 1) * (br.hw - 0.45), sj = (rnd(sd, q + 37) - 0.5) * 0.5, px = x + tn * oo + tx * sj, pn = n - tx * oo + tn * sj; if (onMain(px, pn, 3.5)) continue; // 半埋石板：順著路面起伏，底部埋入、只高出土徑 2–3.5 cm
          flat(px, pn, 0.38 + 0.2 * rnd(sd, q + 9), 0.3 + 0.14 * rnd(sd, q + 13), Math.atan2(tn, tx) + (rnd(sd, q + 15) - 0.5) * 1.2, -0.1, 0.022 + 0.014 * rnd(sd, q + 17), sd * 3 + q, PJ[(k + q) % 3], 8, 0.94, undefined, false, GT, true); nSlab++; }
        for (let j = 0; j < 3; j++) { const oo = (rnd(sd, j + 21) * 2 - 1) * (br.hw + 0.3), sj = (rnd(sd, j + 25) - 0.5) * 0.6, px = x + tn * oo + tx * sj, pn = n - tx * oo + tn * sj; if (onMain(px, pn)) continue;
          flat(px, pn, 0.08 + 0.07 * rnd(sd, j + 29), 0.06 + 0.05 * rnd(sd, j + 31), rnd(sd, j + 33) * 6, -0.07, 0.035 + 0.05 * rnd(sd, j + 35), sd * 7 + j, j % 2 ? STONE : STONE2, 5, 0.75, undefined, false, GT); nGrav++; }
      }
      for (let s0 = 1.5, k = 0; s0 < len - 1.5; s0 += 1.25, k++) for (const sg of [-1, 1]) { // 路肩碎石
        const sd = bi * 3000 + k * 2 + (sg > 0); if (rnd(sd, 41) < 0.4) continue;
        const [x, n, tx, tn] = posAt(pts, s0 + 0.5 * rnd(sd, 43)), oo = sg * (br.hw + 0.12 + 0.25 * rnd(sd, 45)), px = x + tn * oo, pn = n - tx * oo, r = 0.1 + 0.12 * rnd(sd, 47), L = M21.lat(px, pn, 6); if ((L && Math.abs(L.o) < 3.3) || (br.pc && Math.hypot(px - br.pc[0], pn - br.pc[1]) < br.plat.r + 0.5)) continue; // 不放到主路與石台上
        flat(px, pn, r, r * 0.8, rnd(sd, 49) * 6, -0.12, 0.07 + 0.11 * rnd(sd, 51), sd, rnd(sd, 53) < 0.5 ? STONE : STONE2, 6, 0.72, undefined, false, GT); nGrav++;
      }
    }
    stat.joints = { slabs: nSlab, gravel: nGrav };
  }
  // ---- 網格
  // ---- C 段人跡（TRACE）：石板路、矮牆、石燈籠／路燈、石堆、路標、休憩亭
  { const T = M21.TRACE, [, z2, z3, zEnd] = T.z, GT = GR.top;
    const PAVE = [[0.66, 0.63, 0.57], [0.60, 0.58, 0.53], [0.71, 0.67, 0.60], [0.56, 0.55, 0.51]];
    let slabs = 0;
    for (let d = z2, row = 0; d < zEnd + 4; d += 0.95, row++) { if (M21.inKit(d)) continue; // 規則範圍內改由 m21-kit 放石板
      // 每排 0.95 m，橫向 6 塊交錯；z2 只鋪一部分且往下漸密
      const dens = d < z3 ? lerp(0.25, 0.85, (d - z2) / (z3 - z2)) : 0.97, s0 = at(d), s1 = at(d + 0.85), f0 = F(s0), f1 = F(s1), stag = row % 2 ? 0.5 : 0, wE = Math.min(3, GR.mainW(d) - 0.08, GR.mainW(d + 0.85) - 0.08);
      for (let k = -3; k < 3; k++) { if (rnd(row, k + 51) > dens) continue;
        const o0 = (k + stag) * 1.0 + 0.05, o1 = Math.min(wE, (k + stag + 1) * 1.0 - 0.05), oa = Math.max(-wE, o0); if (o1 - oa < 0.3) continue;
        const q = [f0(0, oa), f0(0, o1), f1(0, o1), f1(0, oa)], lift = 0.013 + 0.007 * rnd(row, k + 57), qy = [[d, oa], [d, o1], [d + 0.85, o1], [d + 0.85, oa]]; // 直接貼在同一張路面上（原本離路面 6 cm，側看是浮片）
        b.quad(...q.map((p, i) => P(p[0], p[1], GR.mainY(...qy[i]) + lift)), PAVE[Math.floor(rnd(row, k + 61) * 4)]); slabs++; }
    }
    for (const w of T.walls) { // 每 2 m 一節；殘牆高度起伏、頂面不齊
      for (let d = w.d0; d < w.d1 - 0.2; d += 2) { const e = Math.min(w.d1, d + 2), s = at((d + e) / 2), f = F(s), ge = [-1, 0, 1].flatMap((a) => [-0.28, 0.28].map((o) => surf(...f(a * (e - d) / 2, w.o + o)))), g = Math.max(Math.min(...ge), (ge[2] + ge[3]) / 2 - 0.15), gb = Math.min(...ge) - 0.4;
        const h = w.ruin ? w.h * (0.6 + 0.6 * rnd(Math.round(d), 71)) : w.h;
        b.box(f, -(e - d) / 2, (e - d) / 2, w.o - 0.28, w.o + 0.28, gb, g + h, w.ruin ? STONE2 : STONE);
        if (!w.ruin) b.box(f, -(e - d) / 2, (e - d) / 2, w.o - 0.34, w.o + 0.34, g + h, g + h + 0.12, CUT); } // 壓頂石
    }
    for (const L of T.lamps) { const g = surf(L.x, L.n), gl = GR.smin(L.x, L.n, 0.45), s = at(L.d), f = (a, o) => [L.x + s.t[0] * a + s.r[0] * o, L.n + s.t[1] * a + s.r[1] * o];
      if (L.kind === 'lantern') { // 石燈籠：埋入的方座、柱身、承台、四角立柱夾出透光孔（內為淡琥珀燈室）、出簷壓頂與寶珠（M21_APPROACH_ART_01 02）
        b.box(f, -0.42, 0.42, -0.42, 0.42, gl - 0.35, g + 0.28, STONE2, STONE); b.box(f, -0.3, 0.3, -0.3, 0.3, g + 0.28, g + 0.4, STONE);
        b.prism(L.x, L.n, 0.15, g + 0.4, g + 1.0, 8, STONE); b.box(f, -0.34, 0.34, -0.34, 0.34, g + 1.0, g + 1.12, STONE2, CUT);
        for (const [a, o] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(f, a * 0.27 - 0.06, a * 0.27 + 0.06, o * 0.27 - 0.06, o * 0.27 + 0.06, g + 1.12, g + 1.62, STONE);
        lamps.box(f, -0.2, 0.2, -0.2, 0.2, g + 1.14, g + 1.6, [0.86, 0.66, 0.40]);
        b.box(f, -0.46, 0.46, -0.46, 0.46, g + 1.62, g + 1.74, STONE2, CUT); b.prism(L.x, L.n, 0.34, g + 1.74, g + 1.9, 4, STONE); b.prism(L.x, L.n, 0.09, g + 1.9, g + 2.04, 6, STONE2); }
      else { const onWall = L.o < 0 && T.walls.some((w) => L.d >= w.d0 && L.d <= w.d1), base = onWall ? g + 0.92 : g; /* 舊矮牆不在時（規則化套件）左側燈也落地，配同款石座 */ if (!onWall) b.prism(L.x, L.n, 0.3, gl - 0.3, g + 0.4, 6, STONE); b.prism(L.x, L.n, 0.08, base - 0.3, base + 3.1, 6, [0.22, 0.21, 0.2]); b.box(f, -0.3, 0.3, -0.3, 0.3, base + 3.55, base + 3.68, [0.22, 0.21, 0.2]); lamps.box(f, -0.2, 0.2, -0.2, 0.2, base + 3.1, base + 3.55, [1.0, 0.82, 0.5]); }
      stat.lamps++; }
    for (const C of T.cairns) { // 石堆：三四片大小不等的當地扁石穩定相疊，最低一片半埋，三處高矮錯開（M21_APPROACH_ART_01 01）
      const p = off(at(C.d), C.o), g = surf(...p), sd = Math.round(C.d), nS = 3 + (sd % 2); let y = g - 0.16;
      for (let i = 0; i < nS; i++) { const sc = 1 - i * (0.2 + 0.05 * rnd(sd, i)), h = (0.2 + 0.08 * rnd(sd, i + 5)) * (i ? 1 : 1.3), j = i ? 0.09 : 0;
        flat(p[0] + j * (rnd(sd, i + 9) - 0.5), p[1] + j * (rnd(sd, i + 13) - 0.5), 0.62 * sc, 0.46 * sc, rnd(sd, i + 17) * 3, i ? y : Math.min(y, GR.smin(p[0], p[1], 0.6) - 0.12), y + h, sd * 7 + i, i % 2 ? STONE : STONE2, 7, 0.82, i === nS - 1 ? STONE : MOSS); y += h * 0.94; } }
    for (const M of T.miles) { // 初見點兩座里程石（第十三步）：埋入的兩階基座＋略收分的整石柱＋斜頂，位置沿用 M16
      const s = at(M.d), g = surf(M.x, M.n), gl = GR.smin(M.x, M.n, 0.6), f = (a, o) => [M.x + s.t[0] * a + s.r[0] * o, M.n + s.t[1] * a + s.r[1] * o], C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const ring4 = (r, y) => C4.map(([a, o]) => P(...f(a * r, o * r), y)), side4 = (A, B, k) => C4.forEach(([a, o], i) => { const j = (i + 1) % 4, m = [(a + C4[j][0]) / 2, (o + C4[j][1]) / 2], w = f(m[0], m[1]); qO(b, A[i], A[j], B[j], B[i], k, [w[0] - M.x, 0, -(w[1] - M.n)]); }), cap = (R, k) => qO(b, R[0], R[1], R[2], R[3], k, [0, 1, 0]);
      side4(ring4(0.62, gl - 0.4), ring4(0.6, g + 0.2), ASH3); cap(ring4(0.6, g + 0.2), ASH2); side4(ring4(0.49, g + 0.2), ring4(0.47, g + 0.42), ASH2); cap(ring4(0.47, g + 0.42), ASH);
      side4(ring4(0.38, g + 0.42), ring4(0.32, g + 1.5), ASH); const E0 = ring4(0.38, g + 1.5), E1 = ring4(0.38, g + 1.6), top = P(M.x, M.n, g + 1.86); qO(b, E0[0], E0[1], E0[2], E0[3], ASH3, [0, -1, 0]); side4(E0, E1, ASH2);
      C4.forEach(([a, o], i) => { const j = (i + 1) % 4, w = f((a + C4[j][0]) / 2, (o + C4[j][1]) / 2); tO(b, E1[i], E1[j], top, ASH, [w[0] - M.x, 0.4, -(w[1] - M.n)]); }); }
    { const S = T.sign, s = at(S.d), p = off(s, S.o), g = surf(...p), gl = GR.smin(p[0], p[1], 0.45), f = (a, o) => [p[0] + s.t[0] * a + s.r[0] * o, p[1] + s.t[1] * a + s.r[1] * o]; // 石柱路標＋兩片木指板（往城／往柱廊）
      b.box(f, -0.42, 0.42, -0.42, 0.42, gl - 0.35, g + 0.32, STONE2, STONE); b.box(f, -0.2, 0.2, -0.2, 0.2, g + 0.3, g + 1.9, ASH); /* 石座＋石柱 */ b.box(f, -0.04, 1.1, -0.06, 0.06, g + 1.45, g + 1.7, WOOD); b.box(f, -1.0, 0.04, -0.06, 0.06, g + 1.15, g + 1.38, WOOD2); }
    { const V = T.pav, f = (a, o) => [V.c[0] + V.t[0] * a + V.rgt[0] * o, V.c[1] + V.t[1] * a + V.rgt[1] * o], y = V.y, hw = V.w / 2; // 休憩亭：石基、四柱、雙坡頂、背谷面一張長凳
      disc(V.c, V.r, y + 0.06, 18, CUT2); ring(V.c, V.r, y - 1.5, y + 0.06, 18, STONE2);
      b.box(f, -hw - 0.6, hw + 0.6, -hw - 0.6, hw + 0.6, y + 0.06, y + 0.26, CUT);
      for (const [a, o] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.box(f, a * hw - 0.24, a * hw + 0.24, o * hw - 0.24, o * hw + 0.24, y + 0.26, y + 0.62, STONE, CUT); b.box(f, a * hw - 0.14, a * hw + 0.14, o * hw - 0.14, o * hw + 0.14, y + 0.62, y + 2.75, WOOD); } // 柱礎石＋木柱
      const R0 = y + 2.75, R1 = y + 3.85, ex = hw + 0.75; // 屋頂：屋脊沿路向
      b.quad(P(...f(-ex - 0.3, -ex), R0), P(...f(ex + 0.3, -ex), R0), P(...f(ex + 0.3, 0), R1), P(...f(-ex - 0.3, 0), R1), [0.46, 0.30, 0.22]);
      b.quad(P(...f(-ex - 0.3, ex), R0), P(...f(-ex - 0.3, 0), R1), P(...f(ex + 0.3, 0), R1), P(...f(ex + 0.3, ex), R0), [0.52, 0.34, 0.25]);
      b.tri(P(...f(-ex - 0.3, -ex), R0), P(...f(-ex - 0.3, 0), R1), P(...f(-ex - 0.3, ex), R0), WOOD2); b.tri(P(...f(ex + 0.3, -ex), R0), P(...f(ex + 0.3, ex), R0), P(...f(ex + 0.3, 0), R1), WOOD2);
      b.box(f, -hw + 0.3, hw - 0.3, hw - 0.55, hw - 0.15, y + 0.26, y + 0.7, WOOD2); } // 長凳靠路側，坐著面向河谷
    stat.trace = { slabs, walls: T.walls.length, lamps: T.lamps.length, pav: +T.pav.y.toFixed(1) };
  }

  const VB = buildVista21(api, b, wb, { ASH, ASH2, ASH3, ROCK, ROCK2 });
  const group = new THREE.Group();
  group.name = 'm21-road';
  const mesh = b.mesh(api.structures.mat, 'm21-blockout'), water = wb.mesh(api.structures.water.material, 'm21-water');
  water.castShadow = false;
  smoothRanges(mesh, ST.smooth.b, 0.55); mesh.geometry.userData.grain = ST.grain; // 木紋方向：m21-art 補 UV 時用
  const skinMesh = skin.mesh(api.structures.mat, 'm21-skin'); smoothRanges(skinMesh, ST.smooth.skin, 0.45); // 帶 art 時 m21-detail 換成近景地表材質
  const lampMesh = lamps.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), 'm21-lamps'); lampMesh.castShadow = false;
  const fallMesh = fallB.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }), 'm21-fall'); fallMesh.castShadow = false; fallMesh.receiveShadow = false;
  group.add(mesh, skinMesh, water, lampMesh, fallMesh, ...VB.meshes);
  stat.tris = b.tris() + skin.tris() + wb.tris() + lamps.tris() + fallB.tris() + VB.stat.patches.reduce((a, p) => a + p.tris, 0);
  stat.vista = VB.stat; VB.enableCut(); // 細格片已建好才挖空遠近地表
  stat.sight = M21.sightCheck();
  return { group, stat };
}
