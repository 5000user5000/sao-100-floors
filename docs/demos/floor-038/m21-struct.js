// AI-assisted（Claude Code）· 第 38 層 M21 第九步：岩體與結構細部的幾何（只在 road=21，由 m21-build 呼叫）。human_reviewed: false
// 1 岩體外皮（skin）：洞頂、兩個對外洞口、岩廊外緣、岩廊下方岩腳、M11 山肩與岩簷的外觀。邊緣一律伸進實際地表（M8.groundY）並下埋，不再是一根貼在坡上的管子。
//   帶 art 時由 m21-detail 換成近景地表同一個材質（同一套世界座標岩層），所以與山坡沒有色差與接縫；白盒時用岩色。
// 2 洞內殼、洞廊轉接面、岩柱、矮欄；3 木橋；4 岔路 C 柱廊。
// 尺寸契約不變：洞淨寬 6.8 m（內殼的起伏只往岩體內側凹）、欄高 0.75／0.7 m、橋寬 3.4 m。碰撞仍在 m21-world／m11-world，本檔不改。
import * as M21 from './m21-world.js';

export function buildStruct(api, ctx) {
  const { M8, W1 } = api, { rnd, lerp, clamp, fbm, ss } = W1, { Z, HW, at, off, roadD } = M21;
  const { b, skin, P, flat, qO, tO, stat, lamps, GR, underSkin } = ctx, surf = GR.surf; // surf＝畫面上的地表三角格；貼地與埋入一律以它為準
  const { ROCK, ROCK2, ROCK_IN, CUT, CUT2, ASH, ASH2, ASH3, WOOD, WOOD2, STONE, STONE2, MOSS } = ctx.col;
  const WOODN = [0.63, 0.50, 0.35], WOODG = [0.50, 0.43, 0.34], IRON = [0.22, 0.21, 0.2], WETST = [0.44, 0.45, 0.37], MUD = [0.64, 0.62, 0.60]; // 後補的新板、灰化舊板、鐵件、潮濕石、潮土（m21-art 各有對應類別）
  const smooth = { b: [], skin: [] }, grain = []; // 需要平滑法線的三角形區段；木紋方向的區段（m21-art 用）
  const memo = new Map(), fr = (d) => { const k = Math.round(d * 1000); let v = memo.get(k); if (!v) { const s = at(d); memo.set(k, v = { p: s.p, t: s.t, r: s.r, y: roadD(d) }); } return v; };
  const xn = (d, o) => { const s = fr(d); return [s.p[0] + s.r[0] * o, s.p[1] + s.r[1] * o]; };
  const G = (d, o) => surf(...xn(d, o)) - fr(d).y; // 實際地表相對路面高
  const V = (q) => { const p = xn(q[0], q[1]); return P(p[0], p[1], fr(q[0]).y + q[2]); }; // [里程, 側向, 相對路面高] → 世界
  const run = (list, B, fn) => { const i0 = B.tris(); const r = fn(); list.push([i0, B.tris()]); return r; };
  const mid = (...q) => [0, 1, 2].map((i) => q.reduce((a, v) => a + v[i], 0) / q.length);
  // 兩排點之間補面；outOf(中心點) 回傳外向量
  const strip = (B, A, C, col, outOf) => { for (let k = 0; k < A.length - 1; k++) { const o = outOf(mid(A[k], A[k + 1], C[k], C[k + 1]), k); qO(B, A[k], C[k], C[k + 1], A[k + 1], typeof col === 'function' ? col(k) : col, o); } };
  // 整片網格同一個繞向（依面積加權投票決定正反）：折皺處也不會有單片翻面而透空
  const sheet = (B, rows, col, outOf) => { let vote = 0; const N = rows.length - 1, K = rows[0].length - 1;
    for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) { const a = rows[j][k], c = rows[j][k + 1], d = rows[j + 1][k + 1], e = rows[j + 1][k], u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], v = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], o = outOf(mid(a, c, d, e), k, j), l = Math.hypot(...o) || 1; vote += ((u[1] * v[2] - u[2] * v[1]) * o[0] + (u[2] * v[0] - u[0] * v[2]) * o[1] + (u[0] * v[1] - u[1] * v[0]) * o[2]) / l; }
    for (let j = 0; j < N; j++) for (let k = 0; k < K; k++) { const a = rows[j][k], c = rows[j][k + 1], d = rows[j + 1][k + 1], e = rows[j + 1][k], cl = col(k, j); if (vote > 0) B.quad(a, e, d, c, cl); else B.quad(a, c, d, e, cl); } };
  const knots = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j]))); return L.map((v) => v / L[L.length - 1]); };
  const pair = (A, C) => { // 兩條輪廓以各自弧長對齊，並保留雙方所有頂點，與鄰接的面共用邊界、不留細縫
    const ka = knots(A), kc = knots(C), ts = [...new Set([...ka, ...kc].map((v) => +v.toFixed(6)))].sort((p, q) => p - q), smp = (pts, L) => ts.map((s) => { let i = 1; while (i < L.length - 1 && L[i] < s - 1e-6) i++; const t = clamp((s - L[i - 1]) / ((L[i] - L[i - 1]) || 1), 0, 1); return pts[i].map((v, j) => lerp(pts[i - 1][j], v, t)); });
    return [smp(A, ka), smp(C, kc)];
  };
  const axisOut = (d, y0, sg) => { const s = fr(d), c = P(s.p[0], s.p[1], s.y + y0); return (m) => [(m[0] - c[0]) * sg, (m[1] - c[1]) * sg, (m[2] - c[2]) * sg]; };
  const RC = (k) => (k % 3 ? ROCK : ROCK2);

  // ================================================================ 1 岩體
  // ---- 岩廊外緣（洞頂內外共用的下緣線）
  const lip = (d) => [d, -4.95 - 0.35 * fbm(d / 3.1, 4.2), 4.55 + 0.45 * fbm(d / 2.7, 9.1)];
  const topH = (d) => lerp(12.4, 9.4, ss((d - 268) / 27));
  const LEFT = {
    t1: [[-2, 12.4], [-4.2, 12.2], [-6.6, 11.9], [-9, 11.4], [-11.5, 10.6], [-14, 9.8], [-16, 9.0], [-17.5, 7]],
    gal: [[-1.8, 12.2], [-3.4, 11.3], [-4.7, 10.1], [-5.6, 8.8], [-6.15, 7.3], [-6.2, 6.2], [-5.8, 5.3], null],
    t2: [[-1.6, 12.0], [-2.9, 10.9], [-3.9, 9.3], [-4.6, 7.2], [-5.0, 5.0], [-5.15, 3.0], [-5.25, 0.5], [-6.3, null]],
  };
  const skinRing = (zone, d) => { // 右側往山壁延伸到埋進坡面為止 → 頂 → 左側依段落收尾
    const H = topH(d), dome = (o) => H + 0.14 * o; let os = 9;
    while (os < 23 && G(d, os) < dome(os) + 0.9) os += 0.25;
    const out = [];
    for (let k = 9; k >= 0; k--) { const o = (os + 0.8) * (k / 9), e = k === 9 ? 0 : 1; out.push([d, o, dome(o) + e * (2.0 * (fbm(d / 6 + 3, o / 5) - 0.5) + 0.8 * (fbm(d / 2.1, o / 2.1 + 7) - 0.5))]); }
    LEFT[zone].forEach((q, k) => {
      if (!q) { out.push(lip(d)); return; }
      const last = k === 7, s = 20 + k * 2.1, n = last ? 0 : 1.5 * (fbm(d / 5 + 3, s / 4) - 0.5) + 0.7 * (fbm(d / 1.9, s / 1.9) - 0.5), thin = zone === 't2' && k >= 3 ? 0.35 : 1; // 山洞 2 谷側薄殼：起伏減小，不擋岩窗視線
      const y = q[1] === null ? Math.min(-1, G(d, q[0]) - 1.2) : q[1] > 3 ? 3 + (q[1] - 3) * ((H - 3) / 9.4) : q[1], side = clamp(k / 5, 0, 1), pull = zone === 't2' && k >= 3 ? 0.42 * (1 - ss((d - 273) / 8)) : 0; // pull：緊接末窗的一段往內收，讓出望木橋的視線
      const tail = zone === 't2' && last ? 1.0 * (1 - ss((d - 270) / 5)) : 0;
      out.push([d, q[0] + pull + tail - n * side * thin, y + n * (1 - side)]);
    });
    return out;
  };
  const GD = Array.from({ length: 30 }, (_, i) => lerp(Z.gal[0], Z.gal[1], i / 29)); // 岩廊段外皮與內頂共用里程取樣，下緣線才會重合
  const STEP = 1.45, ringsOf = (zone, a, c) => { const n = Math.max(1, Math.round((c - a) / STEP)); return Array.from({ length: n + 1 }, (_, i) => skinRing(zone, lerp(a, c, i / n))); };
  const M1 = Z.t1[0], M2 = Z.t2[1], sk1 = ringsOf('t1', M1 + 2.2, Z.t1[1]), sk2 = [...GD.map((d) => skinRing('gal', d)), ...ringsOf('t2', Z.t2[0], M2 - 1.6)];
  // ---- 洞內殼輪廓（淨寬 ±3.4；起伏只往外凹）
  const ARCH = [[3.4, -0.8], [3.42, 0.7], [3.5, 1.9], [3.42, 2.95], [3.2, 3.8], [2.75, 4.5], [2.05, 5.05], [1.05, 5.45], [0, 5.6]], ARCHL = ARCH.slice(0, -1).reverse().map(([o, y]) => [-o, y]);
  const GALL = [[-1.1, 5.55], [-2.1, 5.4], [-3.0, 5.2], [-3.8, 5.0], [-4.45, 4.85]];
  const bump = (d, o, y) => { const n = 0.55 * fbm(d / 2.6 + 11, (y + o) / 1.9) + 0.25 * fbm(d / 0.9, (y - o) / 0.9 + 5), l = Math.hypot(o, y - 2) || 1; return [d, o + (o / l) * n * (y < 0 ? 0.2 : 0.75), y + Math.max(0, (y - 2) / l) * n * 0.75]; };
  const innerT = (d) => [...ARCH, ...ARCHL].map(([o, y]) => bump(d, o, y));
  const innerG = (d) => [...[...ARCH, ...GALL].map(([o, y]) => bump(d, o, y)), lip(d)];
  const innSweep = (f, a, c, list) => { const n = list ? list.length - 1 : Math.round((c - a) / 1.3); let prev = null; for (let i = 0; i <= n; i++) { const d = list ? list[i] : lerp(a, c, i / n), cur = f(d).map(V); if (prev) strip(b, prev, cur, i % 3 ? ROCK_IN : ROCK2, axisOut(d, 2.4, -1)); prev = cur; } };
  // ---- 對外洞口：開口輪廓 → 岩面 → 岩體外皮與兩側坡面。上方往後仰、腳往前伸，岩理成斜向台階；最外圈就是外皮的第一環，兩側落進地表下
  const mouthFace = (d0, sg, inner, ring) => {
    const R0 = ring[0], bury = (d, o) => [d, o, G(d, o) - 1.6], left2 = sg > 0; // left2：山洞 2 谷側是薄壁，外圈直接沿壁腳收
    const outer = [bury(d0 + sg * 3, 11.5), bury(d0 + sg * 1.2, 14.5), ...(R0[1] > 15.5 ? [[lerp(d0, R0[0], 0.6), R0[1] - 0.3, R0[2] * 0.55]] : []), ...ring, ...(left2 ? [[d0 + 0.6, -5.6, G(d0 + 0.6, -5.6) - 1.4]] : [[d0 + 1, -15.5, 5], bury(d0 + sg * 2.6, -11.5)])];
    const U = [0, 0.1, 0.24, 0.4, 0.56, 0.72, 0.87, 1], [I, O] = pair(inner, outer), rows = U.map((u, j) => I.map((q, k) => {
      const p = [0, 1, 2].map((i) => lerp(q[i], O[k][i], u)); if (j === U.length - 1 && (left2 ? p[1] > 4 : Math.abs(p[1]) > 4) && p[2] < 6) p[2] = Math.min(p[2], G(p[0], p[1]) - 0.6); /* 外圈兩側的腳整圈埋進地表 */ if (!j || j === U.length - 1) return p;
      const w = Math.pow(Math.sin(Math.PI * u), 0.6), bed = (p[2] + 0.42 * p[1] + 40) / 2.7, saw = bed - Math.floor(bed), brow = p[2] > 4.6 ? 0.9 * Math.exp(-Math.pow((u - 0.2) / 0.16, 2)) : 0, thin = left2 && p[1] < -3.6 ? 0.3 : 1;
      const out = w * (0.2 + 2.1 * fbm(p[1] / 3.6 + d0, p[2] / 3.6) + 0.3 * saw) * (left2 && p[2] > 5 ? 0.45 : 1) + brow * (left2 ? 0.4 : 1);
      return [p[0] + sg * out * thin, p[1] + 0.9 * thin * (fbm(p[1] / 2.2, p[2] / 2.2 + d0) - 0.5) * (Math.abs(p[1]) > 4 ? 1 : 0), p[2] + (p[2] > 6 ? 0.9 * (fbm(p[2] / 2 + 3, p[1] / 2) - 0.5) : 0)]; }));
    for (const r of rows) for (const k of [0, r.length - 1]) { const q = r[k]; q[2] = Math.min(q[2], G(q[0], q[1]) - 0.5); } // 岩面最下緣（左右腳）也逐點埋進實際地表
    const W = rows.map((r) => r.map(V)), s = fr(d0), T3 = [s.t[0] * sg, 0.15, -s.t[1] * sg];
    sheet(skin, W, (k, j) => RC(k + j), () => T3);
  };
  run(smooth.skin, skin, () => {
    for (const S of [sk1, sk2]) { const ax = S.map((r) => axisOut(r[0][0], 1, 1)); sheet(skin, S.map((r) => r.map(V)), (k, j) => RC(j + k), (m, k, j) => ax[j](m)); }
    mouthFace(M1, -1, innerT(M1), sk1[0]);
    mouthFace(M2, 1, innerT(M2), sk2[sk2.length - 1]);
    { // 山洞 1 出口外側的端壁：岩體左翼的斷面（往谷側的支稜），蓋住外皮與岩廊之間的落差
      const d = Z.t1[1], R = sk1[sk1.length - 1].slice(9), cols = R.map((q) => { const bot = q[1] > -4.9 ? 7.2 : Math.min(-1.2, G(d, q[1]) - 1.2); return Array.from({ length: 6 }, (_, j) => { const y = lerp(bot, q[2], j / 5); return V([d + (j && j < 5 && q[1] < -5 ? 0.9 * fbm(q[1] / 2, y / 2) : 0), q[1], y]); }); });
      const s = fr(d); sheet(skin, cols, (k, j) => RC(k + j), () => [s.t[0], 0, -s.t[1]]);
    }
    { // 岩廊下方岩腳：自矮欄外緣斜下，外緣埋進谷坡（從谷側看不到懸空底板）
      let prev = null; for (let d = Z.gal[0] - 1; d <= Z.gal[1] + 5; d += 1.4) {
        const n = (k, a) => a * (fbm(d / 2.4 + k * 3, k * 1.7) - 0.5), row = [[d, -4.4, 0.2], [d, -4.95 + n(1, 0.4), 0.05], [d, -5.7 + n(2, 0.8), -0.9 + n(3, 0.7)], [d, -6.7 + n(4, 1), -2.4 + n(5, 1)], [d, -8.2 + n(6, 1), -4.4 + n(7, 1.4)], [d, -10.4, Math.min(-6.4, G(d, -10.4) - 1.4)]].map(V), s = fr(d);
        if (prev) strip(skin, prev, row, (k) => RC(k), () => [-s.r[0], 0.6, s.r[1]]); prev = row; }
    }
  });
  run(smooth.b, b, () => {
    innSweep(innerT, Z.t1[0], Z.t1[1]); innSweep(innerG, 0, 0, GD.slice(1, -1)); innSweep(innerT, Z.t2[0], Z.t2[1]);
    for (const [d, sg] of [[Z.t1[1], 1], [Z.t2[0], -1]]) { // 洞廊交界轉接面：隧道左半輪廓 → 岩廊頂與外側，做成完整岩壁
      const dg = sg > 0 ? GD[1] : GD[GD.length - 2], Tn = innerT(d), Gn = innerG(dg), Lp = lip(d), oL = Lp[1] - 0.5; // 岩廊頂從下一個取樣環開始，轉接面因此是斜面，不會留一道正對日照的細台階
      const jamb = sg > 0 ? [[d + 0.2, oL, Lp[2] + 0.2], [d, oL, 2.4], [d, oL, -1.2]] : skinRing('t2', d).slice(14).map(([a, o, y]) => [a, o - 0.04, Math.max(y, -1.8)]);
      const [I2, O2] = pair(Tn.slice(8), [...Gn.slice(8), ...jamb]), mix3 = (p, q, u) => [0, 1, 2].map((i) => lerp(p[i], q[i], u)), hint = (m) => { const c = V([d, 0, 2.4]), s = fr(d); return [c[0] - m[0] + s.t[0] * sg * 1.5, c[1] - m[1], c[2] - m[2] - s.t[1] * sg * 1.5]; };
      { const R = [0, 0.35, 0.7, 1].map((u) => Tn.slice(0, 9).map((q, k) => V(mix3(q, Gn[k], u)))); for (let j = 0; j < 3; j++) strip(b, R[j], R[j + 1], ROCK_IN, hint); } // 與左半同樣分三段，拱頂共用邊界
      const rows = [0, 0.35, 0.7, 1].map((u, j) => I2.map((q, k) => { const p = mix3(q, O2[k], u); if (j === 1 || j === 2) p[0] += sg * (k ? 0.35 : 0) * Math.min(1, Math.hypot(q[1] - O2[k][1], q[2] - O2[k][2]) / 1.2) * fbm(p[1] / 1.3 + d, p[2] / 1.3); return V(p); }));
      for (let j = 0; j < 3; j++) strip(b, rows[j], rows[j + 1], (k) => (k + j) % 3 ? ROCK_IN : ROCK2, hint);
    }
  });
  stat.shells = 3;

  // ---- 沿路線的直條（兩端各取自己的路面高）：矮欄、壓頂、橋的梁與欄杆共用
  const bar = (d0, d1, o0, o1, y0, y1, col, top = col, wood = null) => {
    const g0 = b.tris(), c = (d, o, y) => V([d, o, y]), s = fr((d0 + d1) / 2), T = [s.t[0], 0, -s.t[1]], Rr = [s.r[0], 0, -s.r[1]], ng = (v) => v.map((x) => -x), A = [c(d0, o0, y0), c(d0, o1, y0), c(d0, o1, y1), c(d0, o0, y1)], C = [c(d1, o0, y0), c(d1, o1, y0), c(d1, o1, y1), c(d1, o0, y1)];
    qO(b, A[3], A[2], C[2], C[3], top, [0, 1, 0]); qO(b, A[0], A[1], C[1], C[0], col, [0, -1, 0]); qO(b, A[1], A[2], C[2], C[1], col, Rr); qO(b, A[0], A[3], C[3], C[0], col, ng(Rr)); qO(b, ...A, col, ng(T)); qO(b, ...C, col, T);
    if (wood) grain.push([g0, b.tris(), wood === 't' ? T : wood === 'r' ? Rr : [0, 1, 0]]);
  };
  // ---- 疊環柱體：rings＝[{ y, a0, a1, o0, o1 }]，k 點超橢圓；amp 為徑向起伏
  const loft = (f, y, rings, k, col, amp, seed, e = 0.55, cap = false) => {
    const R = rings.map((q, j) => Array.from({ length: k }, (_, i) => { const t = ((i + 0.5) / k) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), sc = 1 + amp * (fbm(seed + i * 0.9, j * 0.8 + seed) - 0.5) * 2, a = (q.a0 + q.a1) / 2 + ((q.a1 - q.a0) / 2) * Math.sign(c) * Math.pow(Math.abs(c), e) * sc, o = (q.o0 + q.o1) / 2 + ((q.o1 - q.o0) / 2) * Math.sign(s) * Math.pow(Math.abs(s), e) * (s > 0 ? Math.min(1, sc) : sc), p = f(a, o); return P(p[0], p[1], y + q.y); }));
    const cen = f((rings[0].a0 + rings[0].a1) / 2, (rings[0].o0 + rings[0].o1) / 2);
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < k; i++) { const i2 = (i + 1) % k, m = mid(R[j][i], R[j][i2], R[j + 1][i], R[j + 1][i2]); qO(b, R[j][i], R[j][i2], R[j + 1][i2], R[j + 1][i], typeof col === 'function' ? col(j, i) : col, [m[0] - cen[0], 0, m[2] + cen[1]]); }
    if (cap) { const T = R[R.length - 1], c = mid(...T); for (let i = 0; i < k; i++) tO(b, c, T[i], T[(i + 1) % k], cap === true ? (typeof col === 'function' ? col(R.length, i) : col) : cap, [0, 1, 0]); }
    return R;
  };
  const Fd = (d) => { const s = fr(d); return (a, o) => [s.p[0] + s.t[0] * a + s.r[0] * o, s.p[1] + s.t[1] * a + s.r[1] * o]; };

  // ---- 岩柱：上下端放大融入母岩；三根中一根保留人工修平面與殘缺雕紋。開口寬度節奏與原本相同
  const o0 = -HW.galL - 0.7, o1 = -HW.galL + 0.55, piers = [];
  { let d = Z.gal[0] + 0.6, gap = 0.9, k = 0; while (d < Z.win[0] - 1.2) { const w = 1.5 + 0.4 * rnd(k, 77); piers.push({ d: d + w / 2, w, cut: k % 3 === 1, k }); k++; d += w + gap; gap = Math.min(4.2, gap * 1.32); } piers.push({ d: Z.win[1] + 0.9, w: 1.8, cut: true, k: 9 }); }
  for (const q of piers) {
    const f = Fd(q.d), y = fr(q.d).y, h = q.w / 2, rk = (yy, e, i = 0, oo = e) => ({ y: yy, a0: -h - e, a1: h + e, o0: o0 - oo, o1: o1 + i });
    if (!q.cut) run(smooth.b, b, () => loft(f, y, [rk(-1.6, 0.55), rk(0.05, 0.32), rk(0.8, 0.1), rk(1.7, -0.08, 0, 0), rk(2.7, -0.12, 0, 0), rk(3.6, 0.06, 0.05, 0.1), rk(4.3, 0.34, 0.3, 0.3), rk(4.9, 0.72, 0.75, 0.4), rk(5.6, 1.1, 1.2, 0.5)], 12, (j, i) => ((i + j) % 4 ? ROCK2 : ROCK), 0.09, q.k * 5 + 2, 0.62));
    else {
      run(smooth.b, b, () => { loft(f, y, [rk(-1.6, 0.5), rk(0.1, 0.36), rk(0.42, 0.2), rk(0.6, 0.02, -0.02, 0.02)], 12, ROCK2, 0.07, q.k * 5 + 2, 0.5, true); loft(f, y, [rk(3.85, 0.02, 0, 0.02), rk(4.2, 0.22, 0.2, 0.2), rk(4.8, 0.62, 0.7, 0.35), rk(5.6, 1.05, 1.2, 0.5)], 12, ROCK2, 0.08, q.k * 5 + 4, 0.55); });
      const c = 0.16, oc = [[-h + c, o0], [h - c, o0], [h, o0 + c], [h, o1 - c], [h - c, o1], [-h + c, o1], [-h, o1 - c], [-h, o0 + c]], lv = [0.5, 1.4, 2.5, 4.05]; // 修平面：切角方柱，分三段石面深淺
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const A = oc[i], B = oc[(i + 1) % 8], v = (p, yy) => P(...f(p[0], p[1]), y + yy), m = f((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), cc = f(0, (o0 + o1) / 2); qO(b, v(A, lv[j]), v(B, lv[j]), v(B, lv[j + 1]), v(A, lv[j + 1]), j === 1 ? ASH2 : ASH, [m[0] - cc[0], 0, -(m[1] - cc[1])]); }
      // 殘缺雕紋：上下兩道細線腳夾一排方格浮雕，缺一角、方格隨機剝落（內側不超出原碰撞線 0.05 m）
      const e = 0.05, brk = h * (0.15 + 0.5 * rnd(q.k, 5)), bx = (a0, a1, p0, p1, y0, y1, cl) => b.box(f, a0, a1, p0, p1, y + y0, y + y1, cl);
      for (const [y0, y1] of [[2.52, 2.62], [3.02, 3.12]]) { bx(-h - e, y0 > 3 ? brk : h + e, o1 - 0.02, o1 + e, y0, y1, ASH2); bx(h - 0.02, h + e, o0 + 0.3, o1 + e, y0, y1, ASH2); bx(-h - e, -h + 0.02, o0 - 0.02, o1 + e, y0, y1, ASH2); }
      const nq = Math.max(3, Math.round(q.w / 0.34)), wq = (2 * h - 0.3) / nq;
      for (let i = 0; i < nq; i++) { if (rnd(q.k * 9 + i, 21) < 0.28) continue; const a = -h + 0.15 + wq * (i + 0.5), z = wq * 0.32; bx(a - z, a + z, o1 - 0.02, o1 + 0.04, 2.68, 2.96, ASH3); if (rnd(q.k * 9 + i, 23) > 0.35) bx(a - z * 0.45, a + z * 0.45, o1 + 0.03, o1 + 0.06, 2.75, 2.89, ASH); }
      for (let i = 0; i < 3; i++) if (rnd(q.k * 9 + i, 27) > 0.25) for (const sd of [-1, 1]) { const p = lerp(o0 + 0.25, o1 - 0.2, (i + 0.5) / 3); bx(sd > 0 ? h - 0.02 : -h - 0.04, sd > 0 ? h + 0.04 : -h + 0.02, p - 0.12, p + 0.12, 2.68, 2.96, ASH3); }
    }
    stat.pillars++;
  }
  // ---- 矮欄：柱與柱之間連續，兩端伸進柱身；牆身砌石、壓頂為長短不一的整塊石，頂面隨坡走不再分階
  const gaps = [];
  for (let i = 1; i < piers.length; i++) {
    const A = piers[i - 1], B = piers[i], g0 = A.d + A.w / 2, g1 = B.d - B.w / 2, a = A.d + 0.2, c = B.d - 0.2, win = g1 > Z.win[0], hT = win ? 0.7 : 0.75; gaps.push([g0, g1]);
    const nW = Math.max(1, Math.round((c - a) / 1.6)); for (let j = 0; j < nW; j++) bar(lerp(a, c, j / nW), lerp(a, c, (j + 1) / nW), -HW.galL - 0.42, -HW.galL + 0.42, -1.3, hT - 0.17, STONE2);
    for (let d = a, j = 0; d < c - 0.05; j++) { let e = Math.min(c, d + 1.0 + 0.9 * rnd(i * 17 + j, 3)); if (c - e < 0.5) e = c; const s2 = rnd(i * 17 + j, 5); bar(d + 0.012, e - 0.012, -HW.galL - 0.47 - 0.05 * s2, -HW.galL + 0.45, hT - 0.17, hT - 0.045 * rnd(i * 17 + j, 7), [ASH, ASH2, ASH3][Math.floor(s2 * 2.99)]); d = e; }
  }
  stat.gaps = gaps.map((g) => g.map((v) => +v.toFixed(2)));
  // ---- 洞內石板地：分格（光影節奏由 m21-detail 依岩窗開口調明暗）；岩廊左緣鋪到矮欄腳，不再露出草地
  { const TF = [[0.62, 0.60, 0.55], [0.58, 0.56, 0.51]], nO = 7, [f0, f1] = GR.CAVE, ds = [f0]; for (;;) { const d = ds[ds.length - 1], e = d + (d > Z.gal[0] - 6 && d < Z.gal[1] + 5 ? 0.6 : 1.2); if (e > f1 - 0.4) break; ds.push(e); } ds.push(f1);
    const rowF = (d, foot) => { const L = d >= Z.gal[0] && d <= Z.gal[1] ? -3.85 : -3.95; return Array.from({ length: nO + 1 }, (_, i) => { const o = lerp(L, 3.95, i / nO); if (!foot) return V([d, o, 0.34]); const p = xn(d + foot, o); return P(p[0], p[1], surf(p[0], p[1]) - 0.15); }); }; // 頭尾各接一道 4 cm 高的石板側面，直落到路面底下；路面在同一里程收進來，兩者不再交叉
    let prev = rowF(f0, -0.05); ds.forEach((d, row) => { const cur = rowF(d, 0); strip(b, prev, cur, TF[row % 2], () => [0, 1, 0]); prev = cur; }); strip(b, prev, rowF(f1, 0.05), TF[0], () => [0, 1, 0]); }
  // ---- 岩腳碎石與潮土：洞口兩側、岩廊靠山側牆腳（路心 ±3.15 m 內不放）
  const rubble = (d, o, r, h, sd, moss) => { const p = xn(d, o), g = surf(...p); if (G(d, o) > 0.9 || GR.smax(...p) - GR.smin(p[0], p[1], 0.6) > 0.75 || underSkin(p[0], p[1], g + h * 0.4)) return; // 陡坡面上不放（會像嵌在半空），被岩皮蓋住的也不放
    flat(p[0], p[1], r, r * (0.65 + 0.3 * rnd(sd, 3)), rnd(sd, 5) * 6, -0.3, h, sd, rnd(sd, 7) < 0.5 ? ROCK : ROCK2, 7, 0.72, moss ? MOSS : ROCK, false, GR.top); };
  for (const [d0, sg, seed] of [[M1, -1, 700], [M2, 1, 760]]) {
    for (let i = 0; i < 26; i++) { const sd = seed + i, rt = sg > 0 && i % 3 === 0 ? false : i % 2 === 0, u = rnd(sd, 11), o = (rt ? 1 : -1) * (3.75 + (rt || sg < 0 ? 7 : 1.6) * u), big = i < 7 && u > 0.25; rubble(d0 + sg * (1.6 + 3.4 * rnd(sd, 13) - (big ? 0.6 : 0)), o, big ? 0.55 + 0.55 * rnd(sd, 15) : 0.14 + 0.2 * rnd(sd, 17), big ? 0.4 + 0.45 * rnd(sd, 19) : 0.1 + 0.14 * rnd(sd, 21), sd, big && rnd(sd, 23) < 0.5); }
    for (const sd of sg > 0 ? [1, -1] : [1, -1]) { let prev = null; const oE = sd < 0 ? (sg > 0 ? 5.6 : 7.2) : 10.5; for (let i = 0; i <= 12; i++) { const o = sd * lerp(3.0, oE, i / 12), a = d0 - sg * 0.6, c = d0 + sg * (2.6 + 2.2 * fbm(o / 1.6 + seed, 3.3)), row = [0, 0.25, 0.5, 0.75, 1].map((u, j) => { const e = i === 12 || j === 4 || j === 0 || G(lerp(a, c, u), o) > 0.4, p = xn(lerp(a, c, u), o); return P(p[0], p[1], (e ? surf(...p) - 0.06 : GR.smax(...p) + 0.03)); }); if (prev) strip(b, prev, row, MUD, () => [0, 1, 0]); prev = row; } }
  }
  for (let d = Z.t1[0] + 1.5, i = 0; d < Z.t2[1] - 1; d += 1.1, i++) { if (rnd(i, 801) < 0.42) continue; const p = xn(d, 3.42), y = fr(d).y + 0.3, r = 0.1 + 0.16 * rnd(i, 803); flat(p[0], p[1], r, r * 0.8, i, y, y + 0.1 + 0.12 * rnd(i, 805), 800 + i, i % 2 ? ROCK2 : ROCK_IN, 6, 0.7); }
  // ---- 洞內壁燈：鐵托架＋燈（自發光小塊，不加光源）
  stat.lampAt = [];
  for (const [d0, d1] of [Z.t1, Z.t2]) for (let d = d0 + 6; d < d1 - 3; d += 12) { const f = Fd(d), y = fr(d).y; lamps.box(f, -0.13, 0.13, HW.tun - 0.33, HW.tun - 0.09, y + 2.62, y + 2.98, [1.0, 0.72, 0.38]); b.box(f, -0.17, 0.17, HW.tun - 0.37, HW.tun + 0.35, y + 2.98, y + 3.05, IRON); b.box(f, -0.17, 0.17, HW.tun - 0.37, HW.tun + 0.35, y + 2.55, y + 2.62, IRON); b.box(f, -0.05, 0.05, HW.tun - 0.09, HW.tun + 0.35, y + 2.3, y + 3.2, IRON); stat.lamps++; stat.lampAt.push(d); }

  // ================================================================ 2 M11 山肩與岩簷（碰撞帶仍在 M11）
  run(smooth.skin, skin, () => {
    const H = M21.SHOULDER11, rows = []; // 山肩：一整塊由路側陡、往外緩降並碎成幾個岩脊的露頭，四周埋進坡面
    const nH = Math.round((H.d1 - H.d0 + 4.8) / 1.15); for (let q = 0; q <= nH; q++) {
      const d = H.d0 - 2.4 + (q / nH) * (H.d1 - H.d0 + 4.8), end = q === 0 || q === nH, env = ss((d - H.d0 + 2.4) / 4.6) * ss((H.d1 + 2.4 - d) / 5.6), gul = 1 - 0.55 * Math.pow(fbm(d / 4.2 + 2, 7.7), 1.2) - 0.18 * rnd(Math.round(d / 2.3), 3), h = (H.h + 0.9) * env * gul;
      const row = [[0.0, -1.0], [0.12, 0.3], [0.45, 0.72], [1.2, 0.96], [2.6, 1.0], [4.4, 0.72], [6.2, 0.46], [8.0, 0.27], [9.8, 0.12], [12, -1.3]].map(([a, k], j) => { const o = H.side * (H.o0 + a + (j > 1 && j < 9 ? 1.1 * (fbm(d / 2.6, j * 1.3) - 0.5) : 0) + (j > 0 && j < 4 ? 0.35 * fbm(d / 1.7, 3) : 0)), hh = k < 0 ? k : h * k * (1 + 0.6 * (fbm(d / 2.3 + j, j * 0.9) - 0.5)), st = hh / 1.5, led = k < 0 ? hh : 1.5 * (Math.floor(st) + ss((st - Math.floor(st)) * 1.5)); return V([d, o, G(d, o) + (end ? -0.9 : lerp(hh, led, 0.6))]); });
      rows.push(row);
    }
    sheet(skin, rows, (k, j) => RC(k + j), () => [0, 1, 0]);
    stat.shoulder = 1; // 頭尾兩排整排埋進坡面（m21-ground），不留直立端面
  });
  run(smooth.skin, skin, () => {
    // 岩簷：岩壁 → 簷底 → 厚簷緣（約 2.4 m）→ 簷頂 → 沒入山坡，一整片。兩端 4.6 m 內整個斷面往山側縮並沉進坡面，頭尾兩排全在地表下，所以沒有平板端面，也沒有插進山壁的薄翼。
    // 簷底恆 ≥ M11 的 yb（實測淨空見 m21-qa）；縮回去的兩端先後退到牆線內才往下沉，不會壓低路面上方淨空。
    const g2 = (d, o) => G(d, M21.EAVE11.side * o), E = M21.EAVE11, S = E.st, w0 = E.wall0, yb = (d) => { const t = clamp((d - E.d0) / 3, 0, S.length - 1.001), i = Math.floor(t); return lerp(S[i].yb, S[i + 1].yb, t - i) - fr(clamp(d, E.d0, E.d1)).y; };
    const d0 = E.d0 - 2.6, d1 = E.d1 + 2.6, nT = 9, nE = 38, rows = [], dE = (j) => (j <= nT ? d0 + 4.6 * j / nT : j >= nE - nT ? d1 - 4.6 * (nE - j) / nT : lerp(d0 + 4.6, d1 - 4.6, (j - nT) / (nE - 2 * nT))), osR = Array.from({ length: nE + 1 }, (_, j) => { let o = w0 + 5; const y = yb(dE(j)) + 0.02; while (o < 27 && G(dE(j), E.side * o) < y + 6.4) o += 0.5; return o; }), osS = osR.map((_, j) => { let s = 0, c = 0; for (let q = -4; q <= 4; q++) { const v = osR[clamp(j + q, 0, nE)], w = 5 - Math.abs(q); s += v * w; c += w; } return s / c + 1.2; }); // 後緣沒入山坡的位置先沿路平滑，相鄰兩排不會折疊出細長亮片
    for (let j = 0; j <= nE; j++) { const d = dE(j), t = clamp(Math.min(d - d0, d1 - d) / 4.6, 0, 1), k = ss(t), y = yb(d) + 0.02, n = (q, a) => a * fbm(d / 2.6 + q * 2.3, q * 1.9), out = E.out + 0.9 * (fbm(d / 4.1 + 5, 2.2) - 0.5);
      const g = (o) => G(d, E.side * o), q = [[w0 + 0.3, Math.min(-0.2, g(w0 + 0.3)) - 1.2], [w0 + n(1, 0.5), 0.9], [w0 + 0.1 + n(2, 0.7), 2.6], [w0 - 0.4 + n(3, 0.5), y - 0.5], [w0 - 1.7, y + n(4, 0.35)], [1.4, y + n(5, 0.45)], [-1.4, y + n(6, 0.4)], [-out + 0.9, y + n(7, 0.25)], [-out - 0.1 - n(8, 0.5), y + 0.65], [-out - 0.35 - n(9, 0.7), y + 1.5 + n(9, 0.3)], [-out + 0.35 - n(10, 0.5), y + 2.35 + n(10, 0.4)], [-out + 1.9, y + 3.0 + n(11, 0.7)], [0.6, y + 3.7 + n(12, 0.9)], [w0 - 1.0, y + 4.3 + n(13, 1.1)], [w0 + 3.0, y + 5.1 + n(14, 1.1)]];
      { const A = q[q.length - 1], os = Math.max(osS[j], A[0] + 1.5), yo = Math.min(y + 5.6, g(os) - 0.9); for (const u of [0.34, 0.67]) q.push([lerp(A[0], os, u), lerp(A[1], yo, u) + 0.5 * (fbm(d / 2.6 + u * 9, 4.4) - 0.5)]); q.push([os, yo]); }
      rows.push(q.map(([o, yy], i) => { if (k > 0.999) return V([d, E.side * o, yy]);
        const oH = w0 + 1.2 + 0.32 * i, oo = lerp(Math.max(o, oH), o, i < 3 ? Math.min(1, k * 1.6) : k), sink = ss(clamp((oo - w0) / 1.6, 0, 1)), yk = oo < w0 + 0.2 ? yy : lerp(yy, Math.min(yy, g(oo) - 1.4), sink * ss((0.38 - k) / 0.3)), eI = d < (d0 + d1) / 2 ? 0 : 1, sx = (1 - t) * 1.6 * (fbm(i * 0.3 + 9 * eI + 2, 3.1) - 0.5) + Math.sin(Math.PI * t) * 0.5 * (fbm(d / 1.3 + i * 0.5, i * 0.4 + 4) - 0.5); /* k < 0.38 時整個斷面已退到路寬之外，才在約 1 m 內快速沉入：路面上方淨空不變，也不會與坡面近乎平行地相交 */ /* sx：各高度的收尾里程緩緩前後錯開；端面本身由下方的崩坡蓋住 */ const dq = d + (eI ? 1 : -1) * sx, bury = j === 0 || j === nE ? Math.min(yk, G(dq, E.side * oo) - 2) : yk; return V([dq, E.side * oo, bury]); })); }
    sheet(skin, rows, (k, j) => RC(k + j), (m, k, j) => { const d = dE(j), c = V([d, E.side * (w0 + 1.5), yb(d) + 2.0]); return k < 3 ? [-fr(d).r[0] * E.side, 0, fr(d).r[1] * E.side] : [m[0] - c[0], m[1] - c[1], m[2] - c[2]]; });
    stat.eave = { rows: nE + 1 };
    for (const e of [0, 1]) { // 端面外的崩坡：自岩簷頂往外 9 m 逐級降到地表，坡面有岩階，四周埋進山坡；坡腳線與碰撞共用 m21-world 的 eaveToe
      const sg = e ? 1 : -1, dE0 = e ? E.d1 : E.d0, L0 = -2.2, L1 = M21.EAVE_RUN + 0.6, nU = 13, A = [0, 0.1, 0.4, 0.95, 1.8, 2.9, 4.2, 5.8, 7.6, 9.6, 11.8, 14.2, 17], rs = [];
      for (let q = 0; q <= nU; q++) { const u = lerp(L0, L1, q / nU), d = dE0 + sg * u, toe = Math.max(4.9, M21.eaveToe(d)), yT = yb(clamp(d, E.d0, E.d1)) + 2.7, end = q === 0 || q === nU;
        rs.push(A.map((a, i) => { const o = toe + a + (i > 2 && i < 12 ? 1.0 * (fbm(d / 2.4 + 4, i * 0.8) - 0.5) : 0), g = g2(d, o), w = clamp(u + 3.2 * (fbm(o / 3.1 + 7 * e, d / 5) - 0.5), 0, 9) / 9, fall = Math.pow(1 - ss(w), 0.85), pk = i === 0 ? 0 : i === 1 ? 0.3 : i === 2 ? 0.66 : i === 3 ? 0.88 : 1, up = Math.max(0, yT + Math.min(3.1, 0.42 * a) - g) * fall * pk * (1 + 0.4 * (fbm(d / 1.9 + i, i * 0.7) - 0.5)), st = up / 1.15, led = 1.15 * (Math.floor(st) + ss((st - Math.floor(st)) * 1.6)); return V([d, E.side * o, g + (i === 0 || i === 12 || end ? -1.1 : lerp(up, led, 0.55) - 0.08)]); })); }
      sheet(skin, rs, (k, j) => RC(k + j), () => [0, 1, 0]);
    }
    for (const B of M21.EAVE_BLK) { // 坡腳的崩落岩塊：底部埋 1 m 以上；與岩皮同一片、同一種地表岩材
      const sd = 1200 + B.i * 13 + B.e * 171, K = B.r > 1 ? 11 : 8, g0 = GR.smin(B.x, B.n, B.r * 0.9) - 1.0, gc = surf(B.x, B.n), yw = rnd(sd, 3) * 6.28, sq = 0.72 + 0.25 * rnd(sd, 5), lx = 0.5 * (rnd(sd, 7) - 0.5) * B.r, ln = 0.5 * (rnd(sd, 9) - 0.5) * B.r;
      const lv = [[1.06, null], [1.04, 0.1], [0.98, 0.42], [0.8, 0.74], [0.42, 0.97]], R = lv.map(([s, h], q) => Array.from({ length: K }, (_, i) => { const a = (i / K) * Math.PI * 2, rr = B.r * s * (0.78 + 0.34 * rnd(sd + i, 11) + 0.22 * (fbm(i * 0.9 + sd, q * 1.1) - 0.5)), u = Math.cos(a) * rr, v = Math.sin(a) * rr * sq, f = h === null ? 0 : h; return P(B.x + u * Math.cos(yw) - v * Math.sin(yw) + lx * f, B.n + u * Math.sin(yw) + v * Math.cos(yw) + ln * f, h === null ? g0 : gc + B.h * h * (0.86 + 0.28 * rnd(sd + i, 13 + q))); })), top = P(B.x + lx, B.n + ln, gc + B.h * 1.02), c = P(B.x, B.n, gc);
      for (let q = 0; q < 4; q++) for (let i = 0; i < K; i++) { const i2 = (i + 1) % K, m = mid(R[q][i], R[q][i2], R[q + 1][i], R[q + 1][i2]); qO(skin, R[q][i], R[q][i2], R[q + 1][i2], R[q + 1][i], RC(i + q), [m[0] - c[0], q > 2 ? 2 : 0.2, m[2] - c[2]]); }
      for (let i = 0; i < K; i++) tO(skin, top, R[4][i], R[4][(i + 1) % K], RC(i), [0, 1, 0]);
    }
  });

  // ================================================================ 3 木橋
  const B0 = Z.bridge[0], B1 = Z.bridge[1];
  let dMid = B0, best = 1e9;
  for (let d = B0; d <= B1; d += 0.5) { const p = at(d).p, q = M21.CREEK.query(p[0], p[1], 20); if (q && q.d < best) { best = q.d; dMid = d; } }
  const lift = (d) => 0.3 * (1 - ss((d - B0 - 2) / 4)) + 0.3 * (1 - ss((B1 - 2 - d) / 4)); // 橋面兩端緩升到路面完成面（+0.3 m），中段＝步行高度
  { let k = 0; const N = Math.round((B1 - B0 + 0.8) / 0.335), pit = (B1 - B0 + 0.8) / N;
    for (; k < N; k++) { // 逐塊橋板：長短略有出入、板端磨低並收窄、局部換過新板或灰化舊板
      const d0 = B0 - 0.4 + pit * k, r = rnd(k, 901), col = r < 0.1 ? WOODN : r < 0.42 ? WOODG : r < 0.72 ? WOOD : WOOD2, w = pit - 0.012 - 0.018 * rnd(k, 903), t = lift(d0 + pit / 2) - 0.022 * rnd(k, 905), eL = 1.7 + 0.07 * rnd(k, 907), eR = 1.7 + 0.07 * rnd(k, 909), wr = 0.02 + 0.035 * rnd(k, 911), g0 = b.tris(), s = fr(d0);
      const sec = [[-eL, 0.018, -wr], [-eL + 0.16, 0, 0], [0, 0, -0.008], [eR - 0.16, 0, 0], [eR, 0.018, -wr]].map(([o, n, dy]) => [[d0 + n, o, t + dy], [d0 + w - n, o, t + dy], [d0 + w - n, o, t - 0.085], [d0 + n, o, t - 0.085]].map(V)), T = [s.t[0], 0, -s.t[1]], ng = T.map((v) => -v), Rr = [s.r[0], 0, -s.r[1]];
      for (let j = 0; j < 4; j++) { const A = sec[j], C = sec[j + 1]; qO(b, A[0], A[1], C[1], C[0], col, [0, 1, 0]); if (j === 0 || j === 3) qO(b, A[3], A[2], C[2], C[3], col, [0, -1, 0]); }
      { const A = sec[1], C = sec[3]; qO(b, A[3], A[2], C[2], C[3], col, [0, -1, 0]); } // 中段底面合成一片
      for (const [i, j, o] of [[0, 3, ng], [1, 2, T]]) for (let q = 0; q < 4; q++) qO(b, sec[q][i], sec[q + 1][i], sec[q + 1][j], sec[q][j], col, o);
      qO(b, ...sec[0], col, Rr.map((v) => -v)); qO(b, ...sec[4], col, Rr);
      grain.push([g0, b.tris(), Rr]);
      for (const o of [-1.25, 1.25]) for (const a of [0.09, w - 0.09]) { const q = (da, dd) => V([d0 + a + da, o + dd, t + 0.004]); qO(b, q(-0.016, -0.016), q(0.016, -0.016), q(0.016, 0.016), q(-0.016, 0.016), IRON, [0, 1, 0]); } // 釘頭
    }
    stat.planks = N; }
  { const seg = (a, c, step, fn) => { const n = Math.max(1, Math.round((c - a) / step)); for (let i = 0; i < n; i++) fn(lerp(a, c, i / n), lerp(a, c, (i + 1) / n), i); };
    const bar2 = (d0, d1, o0b, o1b, y0, y1, col) => { const l0 = lift(d0), l1 = lift(d1), g0 = b.tris(), s = fr((d0 + d1) / 2), T = [s.t[0], 0, -s.t[1]], Rr = [s.r[0], 0, -s.r[1]], q = (d, l) => [[d, o0b, y0 + l], [d, o1b, y0 + l], [d, o1b, y1 + l], [d, o0b, y1 + l]].map(V), A = q(d0, l0), C = q(d1, l1);
      qO(b, A[3], A[2], C[2], C[3], col, [0, 1, 0]); qO(b, A[0], A[1], C[1], C[0], col, [0, -1, 0]); qO(b, A[1], A[2], C[2], C[1], col, Rr); qO(b, A[0], A[3], C[3], C[0], col, Rr.map((v) => -v)); qO(b, ...A, col, T.map((v) => -v)); qO(b, ...C, col, T); grain.push([g0, b.tris(), T]); };
    for (const o of [-1.3, 0, 1.3]) seg(B0 - 0.4, B1 + 0.4, 1.2, (a, c) => bar2(a, c, o - 0.15, o + 0.15, -0.6, -0.085, WOOD2)); // 三道縱梁
    seg(B0 + 0.6, B1 - 0.6, 2.4, (a) => bar2(a - 0.12, a + 0.12, -1.86, 1.86, -0.86, -0.6, WOODG)); // 橫承木（端頭外露）
    const nP = 12, posts = Array.from({ length: nP + 1 }, (_, i) => lerp(B0 - 0.2, B1 + 0.2, i / nP));
    for (const sd of [-1, 1]) { const oc = sd * (HW.deck - 0.1), lo = Math.min(oc - 0.055, oc + 0.055), hi = Math.max(oc - 0.055, oc + 0.055);
      posts.forEach((d, i) => { const l = lift(d), f = Fd(d), y = fr(d).y + l, g0 = b.tris(), c = 0.105, tp = y + 1.13 + 0.03 * rnd(i, sd + 921), col = rnd(i, sd + 923) < 0.2 ? WOODN : WOOD2;
        b.box(f, -c, c, oc - c, oc + c, y - 0.62, tp, col); { const ap = P(...f(0, oc), tp + 0.06), q = [[-c, -c], [c, -c], [c, c], [-c, c]].map(([a, o]) => P(...f(a, oc + o), tp)); for (let j = 0; j < 4; j++) tO(b, ap, q[j], q[(j + 1) % 4], col, [0, 1, 0]); } // 柱頂四面斜削
        grain.push([g0, b.tris(), [0, 1, 0]]);
        for (const yy of [1.0, 0.55]) for (const e of [-1, 1]) b.box(f, -0.028, 0.028, Math.min(oc + e * c, oc + e * (c + 0.03)), Math.max(oc + e * c, oc + e * (c + 0.03)), y + yy - 0.028, y + yy + 0.028, WOODG); // 貫穿木釘
        b.box(f, -0.06, 0.06, Math.min(oc + sd * c, oc + sd * (c + 0.02)), Math.max(oc + sd * c, oc + sd * (c + 0.02)), y - 0.42, y - 0.26, IRON); // 固定在縱梁上的鐵片
        if (i < nP) { const e = posts[i + 1], tn = 0.07; bar2(d - tn, e + tn, lo, hi, 0.93, 1.07, rnd(i, sd + 925) < 0.15 ? WOODN : WOOD); bar2(d - tn, e + tn, lo + 0.02, hi - 0.02, 0.5, 0.6, WOOD2); } }); } // 扶手與中橫木：端頭榫入欄柱
  }
  const ringLoft = (f, y, rings, col, capCol) => { const R = rings.map((q) => q.pts.map(([a, o]) => P(...f(a, o), y + q.y))), cc = f(0, 0); for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < R[j].length; i++) { const i2 = (i + 1) % R[j].length, m = mid(R[j][i], R[j][i2], R[j + 1][i], R[j + 1][i2]); qO(b, R[j][i], R[j][i2], R[j + 1][i2], R[j + 1][i], typeof col === 'function' ? col(j) : col, [m[0] - cc[0], rings[j].y === rings[j + 1].y ? 9 : 0, m[2] + cc[1]]); } const T = R[R.length - 1], c = mid(...T); for (let i = 0; i < T.length; i++) tO(b, c, T[i], T[(i + 1) % T.length], capCol, [0, 1, 0]); };
  for (const [d, dir] of [[B0, 1], [B1, -1]]) { // 橋台：下寬上窄的砌石墩，嵌在兩岸；上緣雕紋帶與壓頂；路面 → 平石座 → 橋板
    const f = Fd(d), y = fr(d).y; let g = 1e9; for (let o = -3; o <= 3; o += 1.5) for (const a of [0, 1.5, 2.6]) g = Math.min(g, G(d + dir * a, o) + fr(d + dir * a).y - y); g -= 1.6;
    const rc = (yy, e) => ({ y: yy, pts: [[-dir * 2.6, -2.25 - e], [dir * (2.2 + e), -2.25 - e], [dir * (2.2 + e), 2.25 + e], [-dir * 2.6, 2.25 + e]] }), eB = 0.13 * (-1.5 - g);
    ringLoft(f, y, [rc(g, eB), rc(-1.5, 0), rc(-1.42, 0.12), rc(-1.02, 0.12), rc(-0.95, 0.02), rc(-0.87, 0.02)], (j) => (j === 0 ? STONE : j === 2 ? ASH2 : CUT2), CUT);
    for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) if (rnd(i * 3 + dir, sd + 931) > 0.22) { const a = -1.9 * dir + i * 0.52 * dir; if (surf(...f(a, sd * 2.6)) > y - 1.0) continue; /* 埋在岸裡的雕紋不畫 */ b.box(f, a - 0.16, a + 0.16, sd > 0 ? 2.35 : -2.41, sd > 0 ? 2.41 : -2.35, y - 1.36, y - 1.1, ASH); }
    for (let i = 0; i < 9; i++) if (rnd(i * 5 + dir, 933) > 0.2) { const o = -2 + i * 0.5; if (surf(...f(dir * 2.6, o)) > y - 1.0) continue; b.box(f, Math.min(dir * 2.3, dir * 2.38), Math.max(dir * 2.3, dir * 2.38), o - 0.15, o + 0.15, y - 1.36, y - 1.1, ASH); }
    for (const [o0b, o1b, k] of [[-2.1, -0.75, 0], [-0.73, 0.62, 1], [0.64, 2.1, 2]]) { const a = d - dir * (1.35 + 0.12 * rnd(k, 941 + dir)), c = d - dir * 0.41; bar(Math.min(a, c), Math.max(a, c), o0b, o1b, -0.75, 0.335 + 0.012 * k, k === 1 ? ASH : ASH2); } // 平石座
    for (const sd of [-1, 1]) for (const [a, c, k] of [[-2.7, -0.9, 0], [-0.88, 0.7, 1], [0.72, 2.25, 2]]) { const u = d + dir * a, v = d + dir * c, h = [0.42, 0.27, 0.18][k]; bar(Math.min(u, v), Math.max(u, v), sd > 0 ? 1.84 : -2.36, sd > 0 ? 2.36 : -1.84, k < 2 ? -0.9 : -0.9, h, k % 2 ? ASH2 : ASH3); } // 橋頭兩側翼石
    for (let i = 0; i < 16; i++) { const sd = 950 + i + (dir > 0 ? 0 : 40), a = -dir * (1.7 + 2.4 * rnd(sd, 3)), o = (rnd(sd, 5) * 2 - 1) * 2.9, p = xn(d + a, o), r = 0.06 + 0.08 * rnd(sd, 7); flat(p[0], p[1], r, r * 0.8, i, -0.08, 0.04 + 0.05 * rnd(sd, 9), sd, i % 2 ? STONE : STONE2, 5, 0.75, undefined, false, GR.top); } // 橋頭碎石
    for (let i = 0; i < 3; i++) { const sd = 990 + i + (dir > 0 ? 0 : 9), o = (i % 2 ? 1 : -1) * (3.3 + 0.9 * rnd(sd, 11)); rubble(d + dir * (-1.5 + 1.2 * i), o, 0.4 + 0.5 * rnd(sd, 5), 0.35 + 0.5 * rnd(sd, 9), sd, i % 2); }
  }
  { const s = fr(dMid), f = Fd(dMid), wm = M21.WATER_MID - s.y, hx = (hw, a, c) => [[-hw, -a], [0, -c], [hw, -a], [hw, a], [0, c], [-hw, a]]; // 河心石墩：連續收分、兩端分水尖，基腳伸入溪床，墩帽承木梁
    ringLoft(f, s.y, [{ y: wm - 3.2, pts: hx(2.05, 2.8, 4.5) }, { y: wm - 0.5, pts: hx(1.85, 2.6, 4.2) }, { y: wm - 0.45, pts: hx(1.62, 2.4, 3.9) }, { y: wm + 1.3, pts: hx(1.54, 2.3, 3.7) }, { y: wm + 4.4, pts: hx(1.4, 2.15, 3.3) }, { y: wm + 4.5, pts: hx(1.5, 2.25, 3.42) }, { y: wm + 4.8, pts: hx(1.5, 2.25, 3.42) }, { y: wm + 4.9, pts: hx(1.32, 2.05, 3.1) }, { y: -2.1, pts: hx(1.08, 1.85, 2.55) }, { y: -1.95, pts: hx(1.28, 2.02, 2.75) }, { y: -1.4, pts: hx(1.28, 2.02, 2.75) }, { y: -1.25, pts: hx(1.12, 1.9, 2.5) }], (j) => (j < 3 ? WETST : j < 4 ? STONE2 : j >= 4 && j < 7 ? CUT2 : j < 8 ? STONE : ASH2), CUT);
    for (const a of [-0.55, 0.55]) { const g0 = b.tris(); b.box(f, a - 0.17, a + 0.17, -1.8, 1.8, s.y - 1.25, s.y - 0.86, WOOD2); grain.push([g0, b.tris(), [s.r[0], 0, -s.r[1]]]); } // 墩帽上的墊木
    for (let i = 0; i < 9; i++) { const sd = 1010 + i, t = (i / 9) * Math.PI * 2 + 0.3, a = Math.cos(t) * (2.2 + 0.5 * rnd(sd, 3)), o = Math.sin(t) * (3.9 + 0.9 * rnd(sd, 5)), p = f(a, o), g = surf(...p), r = 0.45 + 0.6 * rnd(sd, 7); flat(p[0], p[1], r, r * 0.75, t, GR.smin(p[0], p[1], 0.7) - 0.4, Math.max(g + 0.3, M21.WATER_MID - 0.05 + 0.5 * rnd(sd, 9)), sd, i % 2 ? ROCK2 : ROCK, 8, 0.7, i % 3 ? ROCK2 : MOSS); }
    stat.pier = { d: dMid, gap: best };
  }

  // ================================================================ 4 岔路 C 半埋柱廊
  { const KF = 24, rF = (i) => (i % 2 ? 0.925 : 1);
    const shaft = (x, n, r, y0, y1, col, seed, broken, lean = [0, 0]) => { // 凹槽柱身：下粗上細；斷口高低不齊並內凹
      const lv = [0, 0.35, 0.7, 1], R = lv.map((t) => Array.from({ length: KF }, (_, i) => { const a = (i / KF) * Math.PI * 2, rr = r * (1 - 0.15 * t * clamp((y1 - y0) / 5, 0, 1)) * rF(i), top = t === 1 && broken ? broken * (0.62 * Math.cos(a - seed) + 0.5 * (fbm(seed + 2.2 * Math.cos(a), 2.2 * Math.sin(a) + 9) - 0.5)) : 0; return P(x + lean[0] * t + Math.cos(a) * rr, n + lean[1] * t + Math.sin(a) * rr, lerp(y0, y1, t) + top); }));
      for (let j = 0; j < 3; j++) for (let i = 0; i < KF; i++) { const i2 = (i + 1) % KF, a = ((i + 0.5) / KF) * Math.PI * 2; qO(b, R[j][i], R[j][i2], R[j + 1][i2], R[j + 1][i], i % 2 ? col : col === ASH ? ASH2 : ASH3, [Math.cos(a), 0, -Math.sin(a)]); }
      if (broken) { const c = P(x + lean[0], n + lean[1], y1 - broken * 0.45); for (let i = 0; i < KF; i++) tO(b, c, R[3][i], R[3][(i + 1) % KF], i % 5 ? ASH2 : ASH, [0, 1, 0]); } };
    const turned = (x, n, prof, col) => { const K = 16; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < K; i++) { const p = (q, ii) => P(x + Math.cos((ii / K) * Math.PI * 2) * q[0], n + Math.sin((ii / K) * Math.PI * 2) * q[0], q[1]), a = ((i + 0.5) / K) * Math.PI * 2, dr = prof[j + 1][0] - prof[j][0], dy = prof[j + 1][1] - prof[j][1]; qO(b, p(prof[j], i), p(prof[j], i + 1), p(prof[j + 1], i + 1), p(prof[j + 1], i), col, [Math.cos(a) * dy, -dr, -Math.sin(a) * dy]); } };
    const slabPoly = (x, n, t, h, y0, y1, chip, col) => { const f = (a, o) => [x + t[0] * a + t[1] * o, n + t[1] * a - t[0] * o], c = chip * h, pts = [[-h, -h], [h, -h], ...(chip ? [[h, h - c], [h - c * 0.8, h]] : [[h, h]]), [-h, h]], m = pts.length, L = pts.map((p) => P(...f(...p), y0)), U = pts.map((p) => P(...f(...p), y1)), cu = P(x, n, y1), cl = P(x, n, y0); for (let i = 0; i < m; i++) { const j = (i + 1) % m, w = mid(L[i], L[j]); qO(b, L[i], L[j], U[j], U[i], col, [w[0] - x, 0, w[2] + n]); tO(b, cu, U[i], U[j], col, [0, 1, 0]); tO(b, cl, L[i], L[j], col, [0, -1, 0]); } };
    const drum = (p0, p1, r, col, seed) => { // 倒臥柱段：沿坡面傾斜，兩端斷面封實
      const ax = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], l = Math.hypot(...ax), u = ax.map((v) => v / l), sx = [-u[1], u[0]], sl = Math.hypot(...sx) || 1, s = [sx[0] / sl, sx[1] / sl, 0], up = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], sg = up[2] < 0 ? -1 : 1;
      const ring = (p, k, jag) => Array.from({ length: KF }, (_, i) => { const a = (i / KF) * Math.PI * 2, c = Math.cos(a) * r * rF(i) * k, e = Math.sin(a) * r * rF(i) * k * sg, j = jag * (0.6 * Math.cos(a - seed) + 0.6 * (fbm(seed + 1.5 * Math.cos(a), 1.5 * Math.sin(a) + 4) - 0.5)); return P(p[0] + s[0] * c + up[0] * e + u[0] * j, p[1] + s[1] * c + up[1] * e + u[1] * j, p[2] + up[2] * e + u[2] * j); }), A = ring(p0, 1, 0.3), C = ring(p1, 0.94, 0.4), ca = P(...p0), cc = P(...p1), m0 = mid(ca, cc);
      for (let i = 0; i < KF; i++) { const j = (i + 1) % KF, m = mid(A[i], A[j], C[i], C[j]); qO(b, A[i], A[j], C[j], C[i], i % 2 ? col : ASH3, [m[0] - m0[0], m[1] - m0[1], m[2] - m0[2]]); tO(b, ca, A[i], A[j], ASH2, [-u[0], -u[2], u[1]]); tO(b, cc, C[i], C[j], ASH2, [u[0], u[2], -u[1]]); } };
    const base = (c, y) => { slabPoly(c.x, c.n, c.t, c.r + 0.3, y - 0.7, y + 0.24, rnd(c.i, c.side + 61) < 0.5 ? 0.3 : 0, ASH2); turned(c.x, c.n, [[c.r + 0.25, y + 0.24], [c.r + 0.29, y + 0.33], [c.r + 0.22, y + 0.42], [c.r + 0.09, y + 0.46], [c.r + 0.09, y + 0.52], [c.r + 0.17, y + 0.58], [c.r + 0.12, y + 0.66], [c.r - 0.05, y + 0.69]], ASH); };
    for (const c of M21.COLON) {
      const sd = c.i * 10 + c.side + 5, gLow = Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, o]) => surf(c.x + a * 0.9, c.n + o * 0.9))), cy = surf(c.x, c.n), y = Math.min(cy, gLow + 0.12); // cy：柱心的實際地表（c.y 是解析值，兩者可差半公尺）
      if (c.kind === 'stand') { const top = cy + c.h, r2 = c.r * 0.85; base(c, y); shaft(c.x, c.n, c.r, y + 0.15, top - 0.7, ASH, sd, 0); turned(c.x, c.n, [[r2, top - 0.72], [r2 + 0.05, top - 0.68], [r2 + 0.05, top - 0.6], [r2, top - 0.56], [r2 + 0.03, top - 0.46], [r2 + 0.22, top - 0.3], [r2 + 0.27, top - 0.22]], ASH2); slabPoly(c.x, c.n, c.t, c.r + 0.24, top - 0.22, top, 0.35 + 0.3 * rnd(sd, 3), ASH); }
      else if (c.kind === 'broken') { base(c, y); shaft(c.x, c.n, c.r, y + 0.15, cy + c.h, ASH, sd, 0.42); }
      else if (c.kind === 'buried') shaft(c.x, c.n, c.r, gLow - 1.2, cy + c.h, ASH3, sd, 0.34, [0.22 * (rnd(sd, 7) - 0.5), 0.22 * (rnd(sd, 9) - 0.5)]);
      else { base(c, y); const g = (k) => { const x = c.x + c.dir[0] * k, n = c.n + c.dir[1] * k; return [x, n, GR.smin(x, n, 0.5) + c.r - 0.24]; }; drum(g(1.2), g(3.7), c.r, ASH, sd); const e0 = g(4.05), e1 = g(5.3), w = 0.35 * (rnd(sd, 11) - 0.5); e1[0] += c.t[0] * w * 2; e1[1] += c.t[1] * w * 2; drum(e0, e1, c.r * 0.92, ASH3, sd + 3); }
      for (let i = 0; i < 3; i++) { const a = rnd(sd, i + 13) * 6.28, q = [c.x + Math.cos(a) * (1.15 + 0.3 * rnd(sd, i + 17)), c.n + Math.sin(a) * (1.15 + 0.3 * rnd(sd, i + 17))], r = 0.12 + 0.18 * rnd(sd, i + 19); flat(q[0], q[1], r, r * 0.7, a, -0.14, 0.08 + 0.12 * rnd(sd, i + 21), sd * 9 + i, i === 1 ? MOSS : ASH3, 6, 0.75, undefined, false, GR.top); } // 柱腳碎塊
    }
    const C = M21.BR[2], [f0, f1] = C.colon; let nF = 0; // 殘缺石板：不規則扁石，兩端較疏，中段較密，不再是整條橫板
    for (let i = 1; i < C.pts.length - 1; i++) { const p = C.pts[i], q = C.pts[i + 1], u = (p[3] / C.len - f0) / (f1 - f0); if (u < -0.06 || u > 1.06) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], dens = 0.55 + 0.42 * Math.sin(Math.PI * clamp(u, 0.05, 0.95));
      for (let r = 0; r < 2; r++) for (let k = -1; k <= 1; k++) { const sd = i * 17 + r * 5 + k; if (rnd(sd, 71) > dens) continue; const a = (r + 0.5) * (l / 2) + 0.36 * (rnd(sd, 73) - 0.5) + 0.22 * (k === 0 ? 1 : -1), o = k * 0.93 + (r % 2 ? 0.2 : -0.16) + 0.16 * (rnd(sd, 75) - 0.5); if (Math.abs(o) > 1.25) continue; const x = p[0] + t[0] * a + t[1] * o, n = p[1] + t[1] * a - t[0] * o;
        flat(x, n, 0.52 + 0.08 * rnd(sd, 77), 0.5 + 0.07 * rnd(sd, 79), Math.atan2(t[1], t[0]) + (rnd(sd, 81) - 0.5) * 0.6, -0.1, 0.024 + 0.014 * rnd(sd, 83), sd + 1500, [ASH, ASH2, ASH3][Math.floor(rnd(sd, 85) * 2.99)], 8, 0.94, undefined, false, GR.top, true); nF++; } }
    stat.colon = M21.COLON.length; stat.flags = nF;
  }
  return { smooth, grain, skinTris: skin.tris() };
}

// 平滑法線：只處理指定三角形區段；同位置頂點在夾角 cosMax 內的面法線（面積加權）平均
export function smoothRanges(mesh, ranges, cosMax = 0.5) {
  const pa = mesh.geometry.attributes.position.array, na = mesh.geometry.attributes.normal.array;
  for (const [a, c] of ranges) {
    const map = new Map(), fn = [];
    for (let t = a; t < c; t++) { const o = t * 9, ux = pa[o + 3] - pa[o], uy = pa[o + 4] - pa[o + 1], uz = pa[o + 5] - pa[o + 2], vx = pa[o + 6] - pa[o], vy = pa[o + 7] - pa[o + 1], vz = pa[o + 8] - pa[o + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1; fn.push([...n, l]);
      for (let v = 0; v < 3; v++) { const k = `${Math.round(pa[o + v * 3] * 100)},${Math.round(pa[o + v * 3 + 1] * 100)},${Math.round(pa[o + v * 3 + 2] * 100)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(t - a, v); } }
    for (const L of map.values()) for (let i = 0; i < L.length; i += 2) { const A = fn[L[i]], s = [0, 0, 0]; for (let j = 0; j < L.length; j += 2) { const B = fn[L[j]]; if ((A[0] * B[0] + A[1] * B[1] + A[2] * B[2]) / (A[3] * B[3]) >= cosMax) { s[0] += B[0]; s[1] += B[1]; s[2] += B[2]; } } const l = Math.hypot(...s) || 1, o = ((L[i] + a) * 3 + L[i + 1]) * 3; na[o] = s[0] / l; na[o + 1] = s[1] / l; na[o + 2] = s[2] / l; }
  }
  mesh.geometry.attributes.normal.needsUpdate = true;
}
