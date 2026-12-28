// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M26 平原地形件：明渠、水池、花床、矮牆、樹籬、噴水池（純幾何，Node 可驗）。human_reviewed: false
// buildPlain(ctx, P)：由 m24-geo 的 buildGeo 在最後呼叫，寫進同一批材質桶（stone／plaster／paint），所以不增加 draw call。
// waterMesh(P, W2)：平原所有水面（四座水池、明渠、噴水池）的頂點，交給 m23-city 併進原本引水道的那一個水面網格。
const S30 = { ashlar: 0, rubble: 1, white: 2, honey: 3 }, mark30 = (st, w) => 8 * (st + 1) + Math.max(0, Math.min(0.95, w)); // 與 m30-stone.js 的 ST、wallMat30 相同；刻意不匯入，石紋模組缺檔時平原仍能照常建
const hyp = Math.hypot;

export function buildPlain(c, P) {
  const sw = (st, a) => { if (!P.s30) return a; const f = (q) => [q[0], q[1], q[2], mark30(st, q[3])], q = a || [0, 0, 0, 0.5]; return Array.isArray(q[0]) ? q.map(f) : f(q); }; // M30（P.s30）：院牆與明渠的面帶石種；沒開時原樣回傳
  const { use, face, box, cyl, FC, fuv, rn, plant, zoneOf, mul, mix, hex, lerp, G, C: { CAP, DK, GS, WA, PW, LEAF, LEAF2 } } = c, ox = c.setOX, kd = c.setK; // kd：M33 的石種（0＝01、1＝04），pave=0 時沒有作用
  const SOIL = hex('#5a4630'), DARK = hex('#15191a'), WETB = mul(DK, 0.5), LF = (k) => mix(LEAF, LEAF2, 0.12 + 0.3 * k);
  const line = (a, b) => { const l = hyp(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { l, t, F: fuv(a[0], a[1], 0, t), g: (x) => G(a[0] + t[0] * x) }; };

  // ---------------------------------------------------------------- 1 明渠：石砌渠壁、壓頂、渠底、兩端涵洞口、門前石板
  P.canals.forEach((k, ki) => { for (let i = 1; i < k.P.length; i++) { const { l, F, g } = line(k.P[i - 1], k.P[i]), y0 = k.y[i - 1], y1 = k.y[i], yw = (x) => lerp(y0, y1, x / l), col = mul(WA[(ki + i) % 4], 0.9 + 0.14 * rn(i, ki)), top = (x) => g(x) + 0.13; ox(i * 3.1); use('stone');
    for (const s of [-1, 1]) { const b0 = s * 0.55, b1 = s * 0.9; box(F, -0.02, l + 0.02, (x) => top(x) - 0.3, top, Math.min(b0, b1), Math.max(b0, b1), mul(CAP, 0.92 + 0.1 * rn(i, s)), { aw: sw(S30.ashlar, [0.3, 0.1, 0.3, 0.3]) });
      face(F, [[0, y0 - 0.55, b0], [l, y1 - 0.55, b0], [l, top(l) - 0.28, b0], [0, top(0) - 0.28, b0]], [mul(DK, 0.55), mul(DK, 0.55), col, col], [l / 2, y0, s * 5], sw(S30.rubble, [[0, 0, 0.9, 0.5], [0, 0, 0.9, 0.5], [0, 0.3, 0.6, 0.5], [0, 0.3, 0.6, 0.5]])); }
    face(F, [[0, yw(0) - 0.5, -0.56], [l, yw(l) - 0.5, -0.56], [l, yw(l) - 0.5, 0.56], [0, yw(0) - 0.5, 0.56]], WETB, [l / 2, -99, 0]); }
    for (const [a, b, y] of [[k.P[0], k.P[1], k.y[0]], [k.P[k.P.length - 1], k.P[k.P.length - 2], k.y[k.y.length - 1]]]) { if (P.pools.some((q) => P.poolD(q, a[0], a[1]) < 2.4)) continue; const { F, g } = line(a, b), h = g(0); use('stone'); box(F, -0.35, 0.06, y - 0.6, h + 0.34, -1, 1, CAP, { aw: sw(S30.ashlar, [0.3, 0.2, 0.4, 0.3]) }); use('paint'); face(F, [[0.07, y - 0.5, -0.42], [0.07, y - 0.5, 0.42], [0.07, h - 0.02, 0.42], [0.07, h - 0.02, -0.42]], DARK, [-5, y, 0]); } }); // 涵洞口
  for (const s of P.slabs) { const F = fuv(s.c[0], s.c[1], 0, s.t), g = G(s.c[0]); ox(s.c[1]); use('stone'); box(F, -0.85, 0.85, g - 0.12, g + 0.16, -1.15, 1.15, mul(CAP, 1.02), { cb: DK, bot: true, aw: sw(S30.ashlar, [0.4, 0, 0.2, 0.3]) }); }

  // ---------------------------------------------------------------- 2 水池：池壁、壓頂（臨水的一側低，其餘是可坐的高度）、池底、淺水平台
  for (const q of P.pools) { const n = q.P.length, cc = [(q.r[0] + q.r[1]) / 2, (q.r[2] + q.r[3]) / 2]; use('stone'); kd(q.id === 'main' ? 0 : 1); // M33：親水廣場的水池用 01；第二蓄水池、東區公園與街區小公園的水池用 04
    for (let i = 0; i < n; i++) { const A = q.P[i], B = q.P[(i + 1) % n], { l, t, F, g } = line(A, B), inn = -(cc[0] - A[0]) * t[1] + (cc[1] - A[1]) * t[0] > 0 ? 1 : -1, m = Math.max(1, Math.round(l / 5)), low = A[0] < q.r[0] + 0.1 && B[0] < q.r[0] + 0.1, rim = low ? 0.14 : 0.46;
      const e0 = q.cut ? 0.24 : 0.55; // 壓頂在轉角處互相搭接，角上不露空
      for (let j = 0; j < m; j++) { const x0 = (l * j) / m - (j ? 0 : e0), x1 = (l * (j + 1)) / m + (j === m - 1 ? e0 : 0), h = (x) => g(x) + rim + (i % 2) * 0.035, col = mul(WA[(i + j) % 4], 0.92 + 0.12 * rn(j, i)); ox(j * 4.3 + i); const b0 = Math.min(0, -inn * 0.55), b1 = Math.max(0, -inn * 0.55);
        box(F, x0, x1, (x) => h(x) - 0.2, h, b0 - (inn < 0 ? 0 : 0.06), b1 + (inn < 0 ? 0.06 : 0), mul(CAP, 0.94 + 0.08 * rn(j, i + 9)), { bot: true, aw: [0.3, 0.1, 0.2, 0.3] }); if (rim > 0.3) face(F, [[x0, g(x0) - 0.2, -inn * 0.5], [x1, g(x1) - 0.2, -inn * 0.5], [x1, h(x1) - 0.18, -inn * 0.5], [x0, h(x0) - 0.18, -inn * 0.5]], [mul(DK, 0.95), mul(DK, 0.95), col, col], [(x0 + x1) / 2, q.y, inn * 5]);
        face(F, [[x0, q.y - 1.05, 0], [x1, q.y - 1.05, 0], [x1, h(x1) - 0.18, 0], [x0, h(x0) - 0.18, 0]], [mul(DK, 0.5), mul(DK, 0.5), col, col], [(x0 + x1) / 2, q.y, -inn * 5], [[0, 0, 0.9, 0.5], [0, 0, 0.9, 0.5], [0, 0.5, 0.3, 0.5], [0, 0.5, 0.3, 0.5]]); } }
    for (let i = 2; i < n; i++) face(FC, [q.P[0], q.P[i - 1], q.P[i]].map((p) => [p[0], q.y - 1, p[1]]), WETB, [cc[0], -99, cc[1]]);
    if (q.id === 'main' || q.id === 'park') { const k = q.cut + 0.4; box(FC, q.r[0], q.r[0] + 1.5, q.y - 1, q.y - 0.16, q.r[2] + k, q.r[3] - k, mul(CAP, 0.8), { aw: [0, 0, 0.5, 0.4] }); box(FC, q.r[0] + 1.5, q.r[0] + 2.7, q.y - 1, q.y - 0.42, q.r[2] + k, q.r[3] - k, mul(CAP, 0.62), { aw: [0, 0, 0.7, 0.4] }); } }
  kd(0); { const s = P.secondPool, F = fuv((s.r[0] + s.r[1]) / 2, (s.r[2] + s.r[3]) / 2, 0); use('stone'); const W = hex('#6fa7ad'); cyl(F, 0, 0, s.y - 1, s.y + 1, 2.5, 2.1, 12, GS, { top: CAP }); cyl(F, 0, 0, s.y + 1, s.y + 2.7, 0.5, 0.36, 8, GS); cyl(F, 0, 0, s.y + 2.7, s.y + 2.98, 0.9, 1.7, 12, CAP, { top: W }); cyl(F, 0, 0, s.y + 2.95, s.y + 3.7, 0.18, 0.1, 6, GS); } // 第二蓄水池中央的噴泉

  // ---------------------------------------------------------------- 3 宅邸區噴水池
  { const b = P.basin, F = fuv(b.c[0], b.c[1], 0), N = 20, R0 = b.r, R1 = b.r + 0.5, yt = b.y + 0.16, at = (k, r) => { const a = (k / N) * 6.28319; return [r * Math.cos(a), r * Math.sin(a)]; }; use('stone'); ox(3);
    for (let k = 0; k < N; k++) { const a = at(k, R0), d = at(k + 1, R0), e = at(k, R1), f = at(k + 1, R1), lo = G(b.c[0] - R1) - 0.3; kd(0, 2 * k * R1 * Math.sin(Math.PI / N)); face(F, [[e[0], lo, e[1]], [f[0], lo, f[1]], [f[0], yt, f[1]], [e[0], yt, e[1]]], [DK, DK, GS, GS], [0, yt, 0]); face(F, [[a[0], lo - 0.3, a[1]], [d[0], lo - 0.3, d[1]], [d[0], yt, d[1]], [a[0], yt, a[1]]], mul(DK, 0.7), [a[0] * 2, yt, a[1] * 2]); face(F, [[a[0], yt, a[1]], [d[0], yt, d[1]], [f[0], yt, f[1]], [e[0], yt, e[1]]], CAP, [0, -99, 0]); face(F, [[0, lo - 0.3, 0], [a[0], lo - 0.3, a[1]], [d[0], lo - 0.3, d[1]]], WETB, [0, -99, 0]); } // 池底整片低於周圍地面
    kd(0); cyl(F, 0, 0, G(b.c[0] - R1) - 0.7, b.y + 0.3, 1.1, 0.9, 10, GS); cyl(F, 0, 0, b.y + 0.3, b.y + 1.35, 0.3, 0.24, 8, GS); cyl(F, 0, 0, b.y + 1.35, b.y + 1.62, 0.35, 0.95, 12, CAP, { top: hex('#6fa7ad') }); cyl(F, 0, 0, b.y + 1.6, b.y + 2.35, 0.16, 0.1, 6, GS); }

  // ---------------------------------------------------------------- 4 花床、矮牆、樹籬
  P.rects.forEach((r, i) => { const a = [r.c[0] - r.t[0] * r.w / 2, r.c[1] - r.t[1] * r.w / 2], F = fuv(a[0], a[1], 0, r.t), g = (x) => G(a[0] + r.t[0] * x), h2 = r.d / 2, l = r.w; ox(i * 1.7);
    if (r.k === 'bed') { use('paint'); box(F, 0, l, (x) => g(x) - 0.15, (x) => g(x) + 0.2, -h2, h2, mul(hex('#cdc2a8'), 0.92), { top: SOIL }); const rd = r.sg < 0 ? 1 : -1, b0 = rd * (h2 - 0.62), b1 = rd * (h2 - 0.3); box(F, 0.35, l - 0.35, (x) => g(x) + 0.18, (x) => g(x) + 0.42, Math.min(b0, b1), Math.max(b0, b1), LF(rn(i, 3)), { cb: mul(LEAF, 0.7), top: LF(rn(i, 5) + 0.5) }); // 靠車道一條矮籬
      return; }
    if (r.k === 'hedge') { use('paint'); box(F, 0.1, l - 0.1, (x) => g(x) - 0.1, (x) => g(x) + r.h * 0.78, -h2 * 0.62, h2 * 0.62, LF(rn(i, 3)), { cb: mul(LEAF, 0.62), top: LF(0.7) }); return; }
    if (r.k === 'estate') { const n = Math.max(1, Math.round(l / 5)); for (let k = 0; k < n; k++) { const x0 = (l * k) / n, x1 = (l * (k + 1)) / n, col = WA[(i + k) % 4]; use('stone'); box(F, x0, x1, (x) => g(x) - 0.2, (x) => g(x) + r.h, -h2, h2, col, { cb: DK, top: false, aw: sw(S30.honey, [0, 0.2, P.s30 ? 0.15 : 0.4, rn(k, i)]) }); box(F, x0, x1, (x) => g(x) + r.h, (x) => g(x) + r.h + 0.12, -h2 - 0.06, h2 + 0.06, CAP, { bot: true, aw: sw(S30.honey) }); } for (const x of [0.25, l - 0.25]) box(F, x - 0.35, x + 0.35, g(x) - 0.3, g(x) + r.h + 0.45, -0.35, 0.35, CAP, { cb: DK, aw: sw(S30.honey, [0.3, 0.1, P.s30 ? 0.1 : 0.3, 0.3]) }); return; }
    use('stone'); const w = r.plaster ? (P.s30 ? mix([1, 1, 1], PW[i % 4], 0.35) : mul(PW[i % 4], 1.12)) : WA[i % 4]; box(F, 0, l, (x) => g(x) - 0.25, (x) => g(x) + r.h, -h2, h2, w, { cb: r.plaster ? mul(w, 0.8) : DK, top: mul(CAP, r.plaster ? 0.96 : 0.9), skip: [1, 3], aw: sw(r.plaster ? S30.white : S30.rubble) }); }); // 後院界牆：兩端接著屋牆或後牆，端面不畫；一律用石材桶（刷白只改底色），平原不必多一個 draw call
  void plant; void zoneOf; // 草、花、灌木與樹在 m26-veg.js（沿用城外的實體零件）
}

export function waterMesh(P, W2) { // 回傳 { v: [[u, y, v, 深度]…], i: [] }；深度小的邊緣會有細白線
  const v = [], ix = [], add = (...q) => v.push(q) - 1, G = W2.cityFloor; void G;
  const disc = (c, ring, y) => { const m = add(c[0], y, c[1], 1.1), a = ring.map((p) => add(c[0] + (p[0] - c[0]) * 0.93, y, c[1] + (p[1] - c[1]) * 0.93, 0.7)), b = ring.map((p) => add(p[0], y, p[1], 0.1)); ring.forEach((_, k) => { const j = (k + 1) % ring.length; ix.push(m, a[k], a[j], a[k], b[k], b[j], a[k], b[j], a[j]); }); };
  for (const q of P.pools) disc([(q.r[0] + q.r[1]) / 2, (q.r[2] + q.r[3]) / 2], q.P, q.y);
  disc(P.basin.c, Array.from({ length: 20 }, (_, k) => [P.basin.c[0] + P.basin.r * Math.cos((k / 20) * 6.28319), P.basin.c[1] + P.basin.r * Math.sin((k / 20) * 6.28319)]), P.basin.y);
  for (const k of P.canals) { let pr = null; k.P.forEach((p, i) => { const a = k.P[Math.max(0, i - 1)], b = k.P[Math.min(k.P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], r = [-0.56, -0.35, 0.35, 0.56].map((o) => add(p[0] + n[0] * o, k.y[i], p[1] + n[1] * o, Math.abs(o) > 0.5 ? 0.14 : 0.5)); if (pr) for (let j = 0; j < 3; j++) ix.push(pr[j], r[j], pr[j + 1], pr[j + 1], r[j], r[j + 1]); pr = r; }); }
  return { v, i: ix };
}
