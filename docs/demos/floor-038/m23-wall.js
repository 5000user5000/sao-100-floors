// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M23 城牆、城門樓、引水道：純幾何與規則（不依賴 three，Node 可驗）。human_reviewed: false
// 取代 M14 的 m14-wl（城牆）、m14-gt（城門樓）、m14-aq（引水道）。變化一律由固定種子的規則產生，不手擺；改 CFG.seed 會換一版排列。
// 不改碰撞與走線：城牆量體外緣 ≤ 3.55 m（碰撞帶 3.6 m）、門樓貼牆件 ≤ 6.55 m（碰撞帶 6.6 m）、門洞兩側貼面 ≥ 5.45 m（淨寬仍由原規則的 5.4 m 決定）；
//   檢查點的獨立擺設（崗亭、拒馬、登記桌、告示牌）在 |v|≥6.6、離門 15 m 內的路面外側，沒有新增碰撞（層主指示本輪不動碰撞）。
export const CFG = { seed: 38, seg: [5.2, 9.4], tower: { w: [6.4, 8.2], out: [4.1, 5.1], h: [3.2, 6.6] }, drain: [9, 21], mend: 0.16, ivy: 0.3 };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h) => { const v = parseInt(h.slice(1), 16); return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; };
const TS = hex('#cdc2a8'), TR = hex('#c56f47'), fs = (h) => hex(h).map((c, i) => c / TS[i]), mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

export function buildWalls(D) {
  const { W1, W2, M10 } = D, { clamp, lerp, ss, fbm } = W1, { fromC, cityFloor, CITY } = W2, wv = CITY.wallV;
  const rn = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233 + CFG.seed * 3.17) * 43758.5453; return x - Math.floor(x); };
  const B = {}, bk = (m) => B[m] || (B[m] = { p: [], n: [], c: [], uv: [], w: [], i: [] }), ivy = [], lamps = [], falls = [], chan = [], stat = { segs: 0, towers: [], drains: 0, mends: 0, merlons: 0, ivy: 0 };
  let O = bk('stone'), TILE = 1.8, AW = [0, 0, 0, 0.5], OX = 0;
  const use = (m) => { O = bk(m); TILE = m === 'roof' ? 1.6 : 1.8; };
  const FC = (u, h, v) => { const p = fromC(u, v); return [p[0], h, -p[1]]; };
  const fuv = (u0, v0, y0, du = 1, dv = 0) => (a, h, b) => FC(u0 + du * a - dv * b, y0 + h, v0 + dv * a + du * b);
  const FU = (a, h, b) => FC(a, h, b);
  // 面：L＝局部座標 [a, h, b]；c＝局部中心（決定朝外）；col／aw 可逐點
  function face(F, L, col, c, aw) {
    const P = L.map((q) => F(q[0], q[1], q[2])), C = F(c[0], c[1], c[2]), a = P[0], b = P[1], d = P[2];
    let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); const l = Math.hypot(nx, ny, nz); if (l < 1e-8) return;
    const m = [0, 1, 2].map((k) => P.reduce((s, q) => s + q[k], 0) / P.length - C[k]), rev = nx * m[0] + ny * m[1] + nz * m[2] < 0, s = (rev ? -1 : 1) / l, e = O.p.length / 3;
    const la = [0, 1, 2].map((k) => L[1][k] - L[0][k]), lb = [0, 1, 2].map((k) => L[2][k] - L[0][k]), na = Math.abs(la[1] * lb[2] - la[2] * lb[1]), nh = Math.abs(la[2] * lb[0] - la[0] * lb[2]), nb = Math.abs(la[0] * lb[1] - la[1] * lb[0]);
    const per = Array.isArray(col[0]), pw = aw && Array.isArray(aw[0]);
    const K33 = M10.PLAN && M10.PLAN.k33, K = K33 && O === B.stone ? K33.mark(L, nh >= na && nh >= nb, 4, null) : null; // M33（pave=0 時沒有 k33）：城牆、城門樓一律 02 粗鑿方石，壓頂等窄條用整塊條石
    L.forEach((q, j) => { let cc = per ? col[j] : col, w = pw ? aw[j] : aw || AW; if (K) w = [w[0], w[1], w[2], K33.enc(K.k, w[3])]; const uv = K && K.uv ? K.uv[j] : nh >= na && nh >= nb ? [q[0], q[2]] : na >= nb ? [q[2] + 3.1, q[1]] : [q[0], q[1]]; O.p.push(...P[j]); O.n.push(nx * s, ny * s, nz * s); O.c.push(...cc); O.uv.push((uv[0] + OX) / TILE, uv[1] / TILE); O.w.push(...w); });
    if (rev) O.i.push(e, e + 2, e + 1); else O.i.push(e, e + 1, e + 2);
    if (P.length > 3) { if (rev) O.i.push(e, e + 3, e + 2); else O.i.push(e, e + 2, e + 3); }
  }
  // 六面體：q＝平面四點 [a, b]（下），t＝上四點（省略同下）；h0／h1 可為逐點函式
  function prism(F, q, h0, h1, col, o = {}) {
    const t = o.t || q, H = (h, p) => (typeof h === 'function' ? h(p[0], p[1]) : h), lo = q.map((p) => [p[0], H(h0, p), p[1]]), hi = t.map((p) => [p[0], H(h1, p), p[1]]), all = [...lo, ...hi], c = [0, 1, 2].map((k) => all.reduce((s, x) => s + x[k], 0) / 8), cb = o.cb || col;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (o.skip && o.skip.includes(i)) continue; face(F, [lo[i], lo[j], hi[j], hi[i]], [cb, cb, col, col], c, o.aw); }
    if (o.top !== false) face(F, hi, o.top || col, c, o.aw && Array.isArray(o.aw[0]) ? o.aw[2] : o.aw);
    if (o.bot) face(F, lo, cb, c, o.aw);
  }
  const box = (F, a0, a1, h0, h1, b0, b1, col, o) => prism(F, [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], h0, h1, col, o);
  const pyr = (F, a0, a1, h0, h1, b0, b1, col) => { const q = [[a0, h0, b0], [a1, h0, b0], [a1, h0, b1], [a0, h0, b1]], t = [(a0 + a1) / 2, h1, (b0 + b1) / 2], c = [t[0], h0, t[2]]; for (let i = 0; i < 4; i++) face(F, [q[i], q[(i + 1) % 4], t], col, c); };
  const cyl = (F, a, b, h0, h1, r0, r1, n, col, o = {}) => { const R = (h, r) => Array.from({ length: n }, (_, k) => [a + r * Math.cos((k / n) * 6.2832), h, b + r * Math.sin((k / n) * 6.2832)]), lo = R(h0, r0), hi = R(h1, r1), c = [a, (h0 + h1) / 2, b]; for (let k = 0; k < n; k++) { const j = (k + 1) % n; face(F, r1 > 0.004 ? [lo[k], lo[j], hi[j], hi[k]] : [lo[k], lo[j], hi[k]], col, c); if (o.top !== false && r1 > 0.004) face(F, [[a, h1, b], hi[k], hi[j]], o.top || col, [a, h0, b]); } };
  const bar = (F, A, Bq, r, col) => { // 兩點間的方桿（局部座標）
    const d = [0, 1, 2].map((k) => Bq[k] - A[k]), l = Math.hypot(...d) || 1, up = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], xl = Math.hypot(...x), X = x.map((v) => (v / xl) * r), y = [d[1] * X[2] - d[2] * X[1], d[2] * X[0] - d[0] * X[2], d[0] * X[1] - d[1] * X[0]].map((v) => v / l);
    const R = (P) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => P.map((v, k) => v + X[k] * s + y[k] * t)), lo = R(A), hi = R(Bq), c = A.map((v, k) => (v + Bq[k]) / 2); for (let i = 0; i < 4; i++) face(F, [lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]], col, c); face(F, lo, col, c); face(F, hi, col, c); };

  const ST = [fs('#d9cfb6'), fs('#cfc3a4'), fs('#dcd4c2'), fs('#c8bfa8')], NEW = fs('#ebe3cf'), DK = fs('#a59a82'), CAP = fs('#e2d9c4'), WD = hex('#7d5636'), WD2 = hex('#5f4129'), IR = hex('#33363a'), GLASS = hex('#1d242c'), GOLD = hex('#d9b23c'), CRIM = hex('#9c2a25'), BLUE = hex('#2f5f96'), CREAM = hex('#f1e7cf'), WARM = [1.0, 0.72, 0.36];

  // ================================================================ 城牆：run＝{ F, len, y(a), out }；a 沿牆、b 向城外
  function merlonRow(F, a0, a1, y, b0, b1, seed, sparse) {
    let a = a0 + 0.3 + 0.5 * rn(seed, 1), k = 0;
    while (a < a1 - 0.7) {
      const w = Math.min(a1 - 0.1 - a, 1.0 + 0.62 * rn(seed + k, 2)), h = 0.95 + 0.3 * rn(seed, k + 3), nw = rn(seed + k * 3, 5) < CFG.mend, col = nw ? NEW : ST[Math.floor(rn(seed, k + 7) * 4)], aw = [nw ? 1 : 0, 0.3, 0, rn(k, seed)];
      if (w > 0.5) { OX = seed * 1.7 + k; box(F, a, a + w, (p) => y(p), (p) => y(p) + h, b0, b1, col, { aw }); if (rn(seed + k, 8) < 0.7) box(F, a - 0.05, a + w + 0.05, (p) => y(p) + h, (p) => y(p) + h + 0.12, b0 - 0.05, b1 + 0.05, mul(CAP, 0.94 + 0.12 * rn(k, 9)), { aw: [0.4, 0, 0, 0.3] }); if (!sparse && w > 1.25 && rn(seed + k, 10) < 0.4) { box(F, a + w / 2 - 0.07, a + w / 2 + 0.07, (p) => y(p) + 0.2, (p) => y(p) + h - 0.2, b1 - 0.02, b1 + 0.012, mul(DK, 0.18), { aw: [0, 0, 0, 0] }); } stat.merlons++; if (nw) stat.mends++; }
      a += w + (sparse ? 1.9 + 1.3 * rn(seed + k, 12) : 0.72 + 0.4 * rn(seed + k, 11)); k++;
    }
  }
  function run(F, a0, a1, base, top, seed) { // 一段城牆本體（不含馬面）
    const drains = []; for (let d = a0 + 4 + 8 * rn(seed, 20), i = 0; d < a1 - 2; d += lerp(...CFG.drain, rn(seed, 21 + i)), i++) drains.push([d, i]);
    let a = a0, k = 0;
    while (a < a1 - 0.01) {
      let e = Math.min(a1, a + lerp(...CFG.seg, rn(seed, k))); if (a1 - e < 2.5) e = a1;
      const s = seed * 31 + k * 7, nw = false, col = mix(ST[Math.floor(rn(s, 2) * 4)], ST[0], 0.7), tone = 0.975 + 0.05 * rn(s, 3), c1 = mul(nw ? mix(col, NEW, 0.7) : col, tone), c0 = mul(c1, 0.86), hb = 1.45, out = 3.12, wt = rn(s, 6), j = rn(s, 8), sg = Math.max(1, Math.round((e - a) / 4.6)), xs = Array.from({ length: sg + 1 }, (_, i) => lerp(a, e, i / sg)); for (const [d] of drains) for (const x of [d - 0.75, d, d + 0.75]) if (x > a + 0.05 && x < e - 0.05) xs.push(x); xs.sort((m, n) => m - n); const wetAt = (x) => (drains.some(([d]) => Math.abs(x - d) < 0.01) ? 0.9 : 0); // 排水口正下方多一道雨痕，往兩側淡掉
      OX = 7.3 * seed; // 同一段牆的貼圖連續，段與段之間不露直縫
      const yb = (p) => base(p) - 3.2, yp = (p) => base(p) + hb, yt = (p) => top(p) - 0.62;
      for (let i = 0; i < xs.length - 1; i++) { // 牆基（收分）、牆身（略收分；外側三排頂點，潮痕與雨痕才有上下漸層）
        const x0 = xs[i], x1 = xs[i + 1], q0 = wetAt(x0), q1 = wetAt(x1), C = [(x0 + x1) / 2, 0, 0], bx = (h0, h1, b0, b1, cA, cB, wA, wB) => { for (const sd of [1, -1]) face(F, [[x0, h0(x0), sd * b0], [x1, h0(x1), sd * b0], [x1, h1(x1), sd * b1], [x0, h1(x0), sd * b1]], [cA, cA, cB, cB], [C[0], h0(x0), 0], sd > 0 && (q0 || q1) ? [[wA[0], wA[1] + (wA === wc ? q0 * 0.7 : 0), wA[2], wA[3]], [wA[0], wA[1] + (wA === wc ? q1 * 0.7 : 0), wA[2], wA[3]], [wB[0], wB[1] + (wB === wd || wB === wc ? q1 * (wB === wd ? 1 : 0.7) : 0), wB[2], wB[3]], [wB[0], wB[1] + (wB === wd || wB === wc ? q0 * (wB === wd ? 1 : 0.7) : 0), wB[2], wB[3]]] : [wA, wA, wB, wB]); };
        const m0 = (p) => lerp(yp(p), yt(p), 0.45), wa = [nw ? 0.8 : 0, 0.1, 1, j], wb = [nw ? 0.8 : 0, 0.15, 0.35, j], wc = [nw ? 0.8 : 0, 0.35 + 0.3 * wt, 0, j], wd = [nw ? 0.8 : 0, 0.75 + 0.35 * wt, 0, j];
        bx(yb, yp, 3.53, 3.34, mul(DK, 1.0), mul(DK, 1.12), wa, [wb[0], 0.1, 0.8, j]); bx(yp, (p) => yp(p) + 0.05, 3.34, 3.42, CAP, CAP, wb, wb); bx((p) => yp(p) + 0.05, (p) => yp(p) + 0.17, 3.42, 3.42, CAP, CAP, wb, wb); bx((p) => yp(p) + 0.17, (p) => yp(p) + 0.34, 3.42, out + 0.01, CAP, CAP, wb, wb); bx(yp, m0, out + 0.02, out, c0, c1, wb, wc); bx(m0, yt, out, out - 0.03, c1, c1, wc, wd);
      }
      box(F, a, e, yt, (p) => top(p) - 0.32, -3.2, 3.24, mul(CAP, 0.92 + 0.1 * rn(s, 11)), { bot: true, top: false, aw: [0.3, 0.5, 0, 0.4] });
      const dT = rn(s, 12) < 0.4 ? 0.16 * rn(s, 13) : 0, tp = (p) => top(p) + dT;
      box(F, a, e, (p) => top(p) - 0.32, (p) => tp(p), -3.1, 3.12, c1, { aw: [nw ? 0.8 : 0, 0.4, 0, j] });
      merlonRow(F, a, e, tp, 2.66, 3.16, s, false); merlonRow(F, a, e, tp, -3.1, -2.72, s + 500, true);
      if (k && rn(s, 15) < 0.3) { const w = 0.45 + 0.25 * rn(s, 16), h = lerp(3.2, 5.9, rn(s, 17)); OX = s; box(F, a - w, a + w, yb, (p) => base(p) + h, 3.0, 3.52, mul(c1, 0.97), { top: false, cb: mul(DK, 1.05), aw: [[0, 0, 0.9, j], [0, 0, 0.9, j], [0, 0.5, 0, j], [0, 0.5, 0, j]] }); prism(F, [[a - w - 0.04, 3.0], [a + w + 0.04, 3.0], [a + w + 0.04, 3.55], [a - w - 0.04, 3.55]], base(a) + h, base(a) + h + 0.62, CAP, { t: [[a - w - 0.04, 3.0], [a + w + 0.04, 3.0], [a + w + 0.04, 3.13], [a - w - 0.04, 3.13]] }); stat.butt = (stat.butt || 0) + 1; } // 扶壁：不等距、不等高
      stat.segs++; if (nw) stat.mends++;
      a = e; k++;
    }
    for (const [d, i] of drains) { // 排水口：石槽外伸，下方雨痕由著色器的 wet 帶出
      OX = d; const y = (p) => top(p) - 0.98; box(F, d - 0.2, d + 0.2, (p) => y(p), (p) => y(p) + 0.12, 2.9, 3.56 + 0.18 * rn(i, 23), CAP, { bot: true }); for (const s of [-1, 1]) box(F, d + s * 0.2 - 0.05, d + s * 0.2 + 0.05, (p) => y(p), (p) => y(p) + 0.3, 2.9, 3.52, CAP); box(F, d - 0.14, d + 0.14, (p) => y(p) + 0.12, (p) => y(p) + 0.34, 3.06, 3.1, mul(DK, 0.2)); stat.drains++;
    }
    for (let d = a0 + 6, i = 0; d < a1 - 6; d += 15 + 14 * rn(seed, 40 + i), i++) if (rn(seed + i, 44) < CFG.ivy) { ivy.push({ F, a: d, y0: base(d) - 0.1, h: 3 + 4.6 * rn(i, 45 + seed), w: 1.5 + 2.6 * rn(i, 46 + seed), b: 3.2, top: top(d) - 0.7, seed: seed * 50 + i }); stat.ivy++; }
  }
  function tower(F, a, w, bIn, bOut, base, top, seed, roof, hAdd) { // 馬面／角樓：寬、出牆、高度各異
    const y0 = base(a) - 3.2, y1 = Math.max(top(a - w / 2), top(a + w / 2)) + hAdd, col = mul(ST[Math.floor(rn(seed, 1) * 4)], 0.96 + 0.1 * rn(seed, 2)), j = rn(seed, 3), A0 = a - w / 2, A1 = a + w / 2, yb = base(a) + 1.9 + rn(seed, 5);
    OX = seed * 3.3; const rect = (m) => [[A0 - m, bIn], [A1 + m, bIn], [A1 + m, bOut + m], [A0 - m, bOut + m]], wt = 0.6 + 0.5 * rn(seed, 6);
    prism(F, rect(0.42), y0, yb, mul(DK, 1.12), { t: rect(0.16), cb: DK, aw: [[0, 0, 1, j], [0, 0, 1, j], [0, 0.1, 0.6, j], [0, 0.1, 0.6, j]] });
    const ym = lerp(yb, y1, 0.5); prism(F, rect(0.06), yb, ym, col, { t: rect(0.03), top: false, cb: mul(col, 0.88), aw: [[0, 0.1, 0.35, j], [0, 0.1, 0.35, j], [0, 0.35, 0, j], [0, 0.35, 0, j]] }); prism(F, rect(0.03), ym, y1 - 1.3, col, { t: rect(0), top: false, aw: [[0, 0.35, 0, j], [0, 0.35, 0, j], [0, wt, 0, j], [0, wt, 0, j]] });
    box(F, A0 - 0.22, A1 + 0.22, y1 - 1.3, y1 - 0.95, bIn - 0.1, bOut + 0.22, CAP, { bot: true, aw: [0.4, 0.4, 0, 0.4] }); box(F, A0 - 0.12, A1 + 0.12, y1 - 0.95, y1, bIn - 0.05, bOut + 0.12, col, { aw: [0, 0.5, 0, j] });
    for (let x = A0 + 0.35; x < A1; x += 0.95) box(F, x - 0.13, x + 0.13, y1 - 1.72, y1 - 1.3, bOut - 0.05, bOut + 0.2, CAP, { bot: true }); // 牛腿石
    const cor = (v) => { for (let i = 0, y = yb; y < y1 - 1.7; i++) { const h = 0.34 + 0.16 * rn(seed + i, v > a ? 15 : 14), l = i % 2 ? 0.75 : 0.42, s = v > a ? -1 : 1; box(F, Math.min(v - s * 0.05, v + s * l), Math.max(v - s * 0.05, v + s * l), y, y + h - 0.03, bOut - l * 0.9, bOut + 0.065, mul(CAP, 0.88 + 0.16 * rn(i, seed)), { aw: [0.35, 0.1, 0, 0.2] }); y += h; } }; cor(A0); cor(A1); // 轉角石
    for (const [x, y] of [[a, lerp(yb, y1, 0.42)], ...(hAdd > 4.6 ? [[a - w * 0.24, y1 - 3.0], [a + w * 0.24, y1 - 3.0]] : [[a, y1 - 2.9]])]) slit(F, x, y, bOut);
    const T = () => y1; merlonRow(F, A0 - 0.1, A1 + 0.1, T, bOut - 0.38, bOut + 0.12, seed * 3 + 1, false); merlonRow(F, A0 - 0.1, A1 + 0.1, T, bIn - 0.05, bIn + 0.35, seed * 3 + 2, true);
    for (const [x, sd] of [[A0 - 0.12, 5], [A1 - 0.38, 6]]) { const G = (p, h, q) => F(x + 0.25 - q, h, p); merlonRow(G, bIn + 0.5, bOut - 0.5, T, -0.25, 0.25, seed * 3 + sd, false); }
    if (roof) { use('roof'); cyl(F, a, (bIn + bOut) / 2, y1 + 0.3, y1 + 5.4, Math.min(w, bOut - bIn) * 0.56, 0, 10, [0.96, 0.94, 0.92]); use('paint'); cyl(F, a, (bIn + bOut) / 2, y1 + 5.2, y1 + 6.6, 0.05, 0.04, 4, IR, { top: false }); use('stone'); }
    stat.towers.push([+a.toFixed(0), +w.toFixed(1), +hAdd.toFixed(1)]);
  }
  const slit = (F, a, y, b) => { box(F, a - 0.3, a + 0.3, y - 0.2, y, b - 0.02, b + 0.14, CAP, { bot: true }); box(F, a - 0.3, a + 0.3, y + 1.5, y + 1.72, b - 0.02, b + 0.12, CAP, { bot: true }); for (const s of [-1, 1]) box(F, a + s * 0.24 - 0.08, a + s * 0.24 + 0.08, y, y + 1.5, b - 0.02, b + 0.1, CAP); box(F, a - 0.16, a + 0.16, y, y + 1.5, b - 0.05, b + 0.015, mul(DK, 0.12), { aw: [0, 0, 0, 0] }); };

  const flat12 = () => 12, front = (s) => (a, h, b) => FC(-b, h, s * a), side = (s) => (a, h, b) => FC(a, h, s * (wv + b)), cf = (a) => cityFloor(clamp(a, 0, 250)), topS = (a) => cf(a) + 9.05, topF = () => 21.05;
  for (const s of [-1, 1]) {
    const sd = s > 0 ? 3 : 7;
    run(front(s), 17.05, wv + 3.1, flat12, topF, sd); run(side(s), 0, 249.6, cf, topS, sd + 20);
    // 馬面位置與間距不等：城門側短、轉角附近疏；高低各異
    let a = 58 + 16 * rn(sd, 60); for (let i = 0; a < wv - 34; i++) { tower(front(s), a, lerp(...CFG.tower.w, rn(sd + i, 61)), -3.4, lerp(...CFG.tower.out, rn(sd + i, 62)), flat12, topF, sd * 10 + i, false, lerp(...CFG.tower.h, rn(sd + i, 63))); a += 47 + 34 * rn(sd + i, 64); }
    a = 40 + 16 * rn(sd, 70); for (let i = 0; a < 226; i++) { tower(side(s), a, lerp(...CFG.tower.w, rn(sd + i, 71)), -3.4, lerp(...CFG.tower.out, rn(sd + i, 72)), cf, topS, sd * 10 + 40 + i, rn(sd + i, 75) < 0.25, lerp(...CFG.tower.h, rn(sd + i, 73))); a += 38 + 30 * rn(sd + i, 74); }
    tower((p, h, b) => FC(p, h, s * (wv + b)), 0, 8.4, -4.2, 4.6, flat12, topF, sd * 10 + 90, true, 5.6); // 角樓
  }

  // ================================================================ 城門樓（輪廓不變：雙塔、尖頂、旗；細節與深度加上去）
  const GS = fs('#dbd1b8'), GS2 = fs('#b9ae95');
  const win = (F, a, y, w, h, b, o = {}) => { // 有深度的窗：石框外凸、窗洞後退、鐵條、窗台、木窗板
    use('stone'); OX = a; const d = o.d || 0.2; for (const s of [-1, 1]) box(F, a + s * (w / 2 + 0.14) - 0.14, a + s * (w / 2 + 0.14) + 0.14, y - 0.05, y + h, b, b + d, CAP, { bot: true, aw: [0.4, 0, 0, 0.2] });
    box(F, a - w / 2 - 0.34, a + w / 2 + 0.34, y + h, y + h + 0.3, b, b + d + 0.06, CAP, { bot: true, aw: [0.4, 0, 0, 0.2] }); box(F, a - w / 2 - 0.4, a + w / 2 + 0.4, y - 0.24, y, b, b + d + 0.14, CAP, { bot: true, aw: [0.4, 0, 0, 0.2] });
    use('paint'); box(F, a - w / 2, a + w / 2, y, y + h, b, b + 0.03, o.lit ? mul(WARM, 0.8) : GLASS); for (let k = 1; k < 3; k++) box(F, a - w / 2 + (w * k) / 3 - 0.02, a - w / 2 + (w * k) / 3 + 0.02, y, y + h, b + 0.03, b + 0.07, IR); box(F, a - w / 2, a + w / 2, y + h * 0.5 - 0.02, y + h * 0.5 + 0.02, b + 0.03, b + 0.07, IR);
    if (o.sh) for (const s of [-1, 1]) { const x = a + s * (w / 2 + 0.28 + w * 0.24); box(F, x - w * 0.24, x + w * 0.24, y, y + h, b + 0.02, b + 0.1, o.sh); for (const t of [0.2, 0.8]) box(F, x - w * 0.24, x + w * 0.24, y + h * t - 0.04, y + h * t + 0.04, b + 0.1, b + 0.13, mul(o.sh, 0.7)); }
    use('stone'); };
  const door = (F, a, w, h, b, col = WD) => { // 木門：石框、厚門板、鐵帶、門環
    use('stone'); for (const s of [-1, 1]) box(F, a + s * (w / 2 + 0.17) - 0.17, a + s * (w / 2 + 0.17) + 0.17, -0.3, h, b, b + 0.24, CAP, { aw: [0.4, 0, 0.4, 0.2] }); box(F, a - w / 2 - 0.42, a + w / 2 + 0.42, h, h + 0.36, b, b + 0.3, CAP, { bot: true }); box(F, a - w / 2 - 0.2, a + w / 2 + 0.2, -0.3, 0.1, b, b + 0.32, GS2);
    use('paint'); const n = 4; for (let k = 0; k < n; k++) box(F, a - w / 2 + (w * k) / n + 0.01, a - w / 2 + (w * (k + 1)) / n - 0.01, 0.1, h, b, b + 0.08 + 0.015 * (k % 2), mul(col, 0.86 + 0.2 * rn(k, a * 10))); for (const y of [0.55, h * 0.5, h - 0.4]) box(F, a - w / 2, a + w / 2, y, y + 0.09, b + 0.09, b + 0.125, IR); box(F, a + w * 0.3, a + w * 0.3 + 0.1, h * 0.46, h * 0.46 + 0.16, b + 0.12, b + 0.17, GOLD); use('stone'); };
  const awn = (F, a0, a1, y, b, d, c) => { use('paint'); const n = Math.max(4, Math.round((a1 - a0) / 0.45)); for (let k = 0; k < n; k++) { const x0 = lerp(a0, a1, k / n), x1 = lerp(a0, a1, (k + 1) / n), cc = k % 2 ? CREAM : c; for (const up of [1, -1]) face(F, [[x0, y, b], [x1, y, b], [x1, y - 0.55, b + d], [x0, y - 0.55, b + d]], up > 0 ? cc : mul(cc, 0.6), [(x0 + x1) / 2, y - up * 3, b + d / 2]); face(F, [[x0, y - 0.55, b + d], [x1, y - 0.55, b + d], [x1, y - 0.78, b + d], [x0, y - 0.78, b + d]], cc, [(x0 + x1) / 2, y, b]); } for (const x of [a0 + 0.06, a1 - 0.06]) bar(F, [x, y - 0.9, b], [x, y - 0.56, b + d - 0.05], 0.03, WD2); use('stone'); };
  const sconce = (F, a, y, b) => { use('paint'); bar(F, [a, y, b], [a, y + 0.1, b + 0.34], 0.025, IR); box(F, a - 0.12, a + 0.12, y + 0.44, y + 0.5, b + 0.22, b + 0.46, IR, { bot: true }); use('glow'); box(F, a - 0.085, a + 0.085, y + 0.14, y + 0.44, b + 0.255, b + 0.425, WARM, { bot: true }); lamps.push(F(a, y + 0.3, b + 0.5)); use('stone'); };
  const flagB = (F, a, b, w, y0, y1, c) => { use('paint'); for (const s of [1, -1]) { face(F, [[a - w / 2, y1, b], [a + w / 2, y1, b], [a + w / 2, y0 + 0.6, b], [a - w / 2, y0 + 0.6, b]], c, [a, y0, b - s]); face(F, [[a - w / 2, y0 + 0.6, b], [a + w / 2, y0 + 0.6, b], [a, y0, b]], c, [a, y0, b - s]); } for (const [y, h] of [[y1 - 0.62, 0.22], [y0 + 1.0, 0.1]]) box(F, a - w / 2, a + w / 2, y, y + h, b + 0.01, b + 0.03, GOLD); box(F, a - 0.32, a + 0.32, (y0 + y1) / 2, (y0 + y1) / 2 + 0.8, b + 0.01, b + 0.03, GOLD); box(F, a - 0.2, a + 0.2, (y0 + y1) / 2 + 0.14, (y0 + y1) / 2 + 0.66, b + 0.03, b + 0.04, c); box(F, a - w / 2 - 0.2, a + w / 2 + 0.2, y1, y1 + 0.12, b - 0.08, b + 0.08, WD, { bot: true }); for (const s of [-1, 1]) box(F, a + s * (w / 2 + 0.22) - 0.08, a + s * (w / 2 + 0.22) + 0.08, y1 - 0.03, y1 + 0.15, b - 0.1, b + 0.1, GOLD, { bot: true }); use('stone'); };
  use('stone');
  for (const s of [-1, 1]) {
    const vi = 5.85, vo = 17.15, V = (x) => s * x, R2 = (m) => [[-6.15 - m, V(vi)], [6.15 + m, V(vi)], [6.15 + m, V(vo + m)], [-6.15 - m, V(vo + m)]], j = 0.35 + 0.3 * (s > 0 ? 1 : 0); OX = s * 5 + 9;
    prism(FU, R2(0.38), 8.8, 13.7, mul(GS2, 1.1), { t: R2(0.14), cb: GS2, aw: [[0, 0, 1, j], [0, 0, 1, j], [0, 0.1, 0.5, j], [0, 0.1, 0.5, j]] });
    prism(FU, R2(0.05), 13.7, 20.7, GS, { top: false, cb: mul(GS, 0.92), aw: [[0, 0.1, 0.25, j], [0, 0.1, 0.25, j], [0, 0.45, 0, j], [0, 0.45, 0, j]] }); prism(FU, R2(0), 20.7, 27.1, mul(GS, 1.03), { top: false, aw: [[0, 0.15, 0, j], [0, 0.15, 0, j], [0, 0.8, 0, j], [0, 0.8, 0, j]] });
    for (const [y, h, m] of [[20.55, 0.42, 0.24], [16.05, 0.2, 0.14]]) prism(FU, R2(m), y, y + h, CAP, { bot: true, aw: [0.4, 0.4, 0, 0.3] });
    { const m = 0.34; prism(FU, [[-6.15 - m, V(vi - 0.0)], [6.15 + m, V(vi)], [6.15 + m, V(vo + m)], [-6.15 - m, V(vo + m)]], 27.55, 28.3, GS, { bot: true, aw: [0, 0.5, 0, j] }); // 出挑的牆頂＋牛腿石
      for (let x = 6.4; x < 17.1; x += 0.94) for (const e of [-6.15, 6.15]) box(FU, Math.min(e, e * 1.05), Math.max(e, e * 1.05), 26.95, 27.55, Math.min(V(x - 0.16), V(x + 0.16)), Math.max(V(x - 0.16), V(x + 0.16)), CAP, { bot: true }); for (let x = -5.7; x < 6; x += 0.94) box(FU, x - 0.16, x + 0.16, 26.95, 27.55, Math.min(V(vo), V(vo + 0.3)), Math.max(V(vo), V(vo + 0.3)), CAP, { bot: true }); }
    const T = () => 28.3, fr = (d) => (a, h, b) => FC(d * b, h, a); for (const d of [-1, 1]) merlonRow(fr(d), Math.min(V(vi), V(vo)), Math.max(V(vi), V(vo)), T, 5.95, 6.45, 700 + s * 3 + d, false);
    for (const x of [vi, vo + 0.1]) merlonRow((a, h, b) => FC(a, h, V(x) + b), -5.7, 5.7, T, -0.25, 0.25, 720 + s * 5 + x, false);
    use('roof'); { const n = 5; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, r = (t) => (1 - t) * 1, q = (t) => { const hu = 5.3 * r(t), hv = 4.85 * r(t), c = V(11.5); return [[-hu, c - hv], [hu, c - hv], [hu, c + hv], [-hu, c + hv]]; }; prism(FU, q(t0 - 0.02), 28.6 + 6.0 * t0 - 0.05, 28.6 + 6.0 * t1, mul([1, 1, 1], 0.9 + 0.1 * (k % 2)), { t: q(t1), top: false }); } }
    use('paint'); cyl(FU, 0, V(11.5), 34.4, 37.2, 0.07, 0.05, 5, IR, { top: false }); cyl(FU, 0, V(11.5), 37.1, 37.35, 0.13, 0.02, 6, GOLD); for (const d of [1, -1]) face(FU, [[0, 36.9, V(11.5)], [0, 35.8, V(11.5)], [0, 36.2, V(11.5) + 1.8 * s]], s > 0 ? CRIM : BLUE, [d, 36.3, V(11.5)]); use('stone');
    // 轉角石
    for (const [cu, cv] of [[-6.15, vi], [-6.15, vo], [6.15, vo], [6.15, vi]]) for (let i = 0, y = 13.8; y < 26.7; i++) { const h = 0.42 + 0.14 * rn(i, cu + cv), l = i % 2 ? 0.95 : 0.52, l2 = i % 2 ? 0.52 : 0.95, su = -Math.sign(cu), sv = cv < 10 ? 1 : -1; if (!(y > 20.3 && y < 21)) box(FU, Math.min(cu - su * 0.075, cu + su * l), Math.max(cu - su * 0.075, cu + su * l), y, y + h - 0.035, Math.min(V(cv - (cv < 10 ? 0 : -0.075)), V(cv + sv * l2)), Math.max(V(cv - (cv < 10 ? 0 : -0.075)), V(cv + sv * l2)), mul(CAP, 0.86 + 0.18 * rn(i, cv)), { aw: [0.4, 0.1, 0, 0.2] }); y += h; }
    // 正面（朝城外）：Fb 的 a 沿 +v、b 朝外
    const Fb = (a, h, b) => FC(-6.15 - b, 12 + h, V(a)), Fi = (a, h, b) => FC(6.15 + b, 12 + h, V(a)), Fp = (a, h, b) => FC(a, 12 + h, V(vi - b)); // 門面、城內面、門洞側
    flagB(Fb, 11.5, 0.34, 1.8, 9.7, 15.0, s > 0 ? CRIM : BLUE);
    for (const a of [8.4, 14.6]) { win(Fb, a, 10.6, 0.8, 1.8, 0); win(Fb, a, 5.0, 0.62, 1.5, 0.05); win(Fi, a, 10.6, 0.8, 1.8, 0, { sh: s > 0 ? hex('#7a3027') : hex('#2c4f78') }); win(Fi, a, 5.0, 0.7, 1.5, 0.05); }
    // 衛兵室：塔樓底層。門面側＝門、窗、遮棚、長燈；門洞側＝查驗窗口；城內側＝後門
    door(Fb, 9.0, 1.15, 2.35, 0.12); win(Fb, 13.0, 1.15, 1.5, 1.15, 0.12, { d: 0.16, lit: true, sh: s > 0 ? hex('#7a3027') : hex('#2c4f78') }); awn(Fb, 11.3, 14.7, 3.45, 0.1, 1.35, s > 0 ? CRIM : BLUE); sconce(Fb, 10.45, 2.3, 0.12); sconce(Fb, 7.2, 2.9, 0.12);
    door(Fi, 11.5, 1.2, 2.35, 0.12); win(Fi, 14.4, 1.2, 0.9, 1.1, 0.12, { d: 0.14, lit: true }); sconce(Fi, 9.9, 2.3, 0.12);
    { use('paint'); const w0 = -4.7, w1 = -3.1; box(Fp, w0, w1, 1.15, 2.15, 0.0, 0.05, mul(WARM, 0.62)); box(Fp, w0 - 0.12, w1 + 0.12, 1.0, 1.15, 0, 0.34, WD, { bot: true }); box(Fp, w0 - 0.12, w1 + 0.12, 2.15, 2.3, 0, 0.12, WD2, { bot: true }); for (const x of [w0 - 0.06, w1 + 0.06]) box(Fp, x - 0.06, x + 0.06, 1.15, 2.15, 0, 0.12, WD2); for (let x = w0 + 0.4; x < w1 - 0.1; x += 0.4) box(Fp, x - 0.018, x + 0.018, 1.15, 2.15, 0.05, 0.09, IR); use('stone'); } // 查驗窗口（門洞側壁，貼面不縮窄通道）
    // 門扇（全開貼壁）、門軸、鐵帶與門釘
    use('paint'); for (let k = 0; k < 6; k++) box(FU, 0.6 + k * 0.68, 1.26 + k * 0.68, 12.0, 18.1 - 0.0, Math.min(V(5.5), V(5.8)), Math.max(V(5.5), V(5.8)), mul(WD, 0.82 + 0.26 * rn(k, s + 4))); for (const y of [1.0, 2.9, 4.8]) { box(FU, 0.6, 4.7, 12 + y, 12.18 + y, Math.min(V(5.46), V(5.5)), Math.max(V(5.46), V(5.5)), IR); }
    // 吊門槽（兩道石柱夾一道暗縫）
    use('stone'); for (const u of [-1.55, -0.65]) box(FU, u - 0.17, u + 0.17, 11.8, 14.7, Math.min(V(5.52), V(5.86)), Math.max(V(5.52), V(5.86)), CAP, { aw: [0.3, 0.2, 0.3, 0.3] }); box(FU, -1.4, -0.8, 11.8, 14.7, Math.min(V(5.78), V(5.86)), Math.max(V(5.78), V(5.86)), mul(DK, 0.22), { aw: [0, 0, 0, 0] });
    // 門前火盆座（沿用原位置）
    { const Fl = fuv(-9, s * 7.6, 12); box(Fl, -0.55, 0.55, -0.3, 0.25, -0.55, 0.55, GS2); box(Fl, -0.4, 0.4, 0.25, 1.35, -0.4, 0.4, GS, { aw: [0, 0.2, 0.3, 0.4] }); box(Fl, -0.5, 0.5, 1.35, 1.55, -0.5, 0.5, CAP, { bot: true }); use('paint'); cyl(Fl, 0, 0, 1.55, 1.85, 0.2, 0.44, 8, IR, { top: hex('#3a2418') }); use('glow'); for (let k = 0; k < 3; k++) cyl(Fl, 0.13 * Math.cos(k * 2.1), 0.13 * Math.sin(k * 2.1), 1.8, 2.3 + 0.22 * k, 0.15 - 0.02 * k, 0.01, 6, [1, 0.5 + 0.12 * k, 0.16 + 0.1 * k]); lamps.push(Fl(0, 2.1, 0)); use('stone'); }
  }
  { // 門樓中段：拱券（放射狀券石＋拱心石）、女兒牆、吊門、城徽、三扇窗
    OX = 4; const vA = (a) => 5.4 * Math.cos(a), yA = (a) => 14.5 + 4.7 * Math.sin(a), n = 15;
    for (let k = 0; k < n; k++) { const a0 = (Math.PI * k) / n, a1 = (Math.PI * (k + 1)) / n; face(FU, [[-3.1, yA(a0), vA(a0)], [3.1, yA(a0), vA(a0)], [3.1, yA(a1), vA(a1)], [-3.1, yA(a1), vA(a1)]], mul(GS, 0.8 + 0.08 * (k % 2)), [0, 30, 0], [0, 0.3, 0, 0.4]); }
    for (const d of [-1, 1]) for (let k = 0; k < n; k++) { // 立面：券石與上方牆面
      const a0 = (Math.PI * k) / n, a1 = (Math.PI * (k + 1)) / n, key = k === 7, rr = key ? 1.27 : 1.17 + 0.02 * rn(k, d + 2), u = d * 3.1, u2 = d * (key ? 3.42 : 3.28), P = (a, r, x) => [x, 14.5 + 4.7 * r * Math.sin(a), 5.4 * r * Math.cos(a)], g = 0.006, col = mul(key ? NEW : CAP, 0.86 + 0.16 * rn(k, 77));
      const A = a0 + g, Bq = a1 - g, q = [P(A, 1, u2), P(Bq, 1, u2), P(Bq, rr, u2), P(A, rr, u2)].map((p) => [p[0], p[1], clamp(p[2], -5.86, 5.86)]); face(FU, q, col, [0, 14, 0], [0.4, 0.1, 0, 0.2]); for (let i = 0; i < 4; i++) { const e = q[i], f = q[(i + 1) % 4]; face(FU, [e, f, [u, f[1], f[2]], [u, e[1], e[2]]], mul(col, 0.8), [u, (q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2], [0.4, 0, 0, 0.2]); }
      const m = (a) => [clamp(vA(a), -5.85, 5.85), yA(a)], z0 = m(a0), z1 = m(a1); face(FU, [[u, z0[1], z0[0]], [u, z1[1], z1[0]], [u, 20.3, z1[0]], [u, 20.3, z0[0]]], GS, [0, 18, 0], [[0, 0.1, 0, 0.5], [0, 0.1, 0, 0.5], [0, 0.4, 0, 0.5], [0, 0.4, 0, 0.5]]);
    }
    for (const d of [-1, 1]) for (const s of [-1, 1]) face(FU, [[d * 3.1, 14.5, s * 5.4], [d * 3.1, 14.5, s * 5.85], [d * 3.1, 20.3, s * 5.85], [d * 3.1, 20.3, s * 5.4]], GS, [0, 17, 0], [0, 0.2, 0, 0.5]);
    box(FU, -3.1, 3.1, 20.3, 22.9, -5.85, 5.85, GS, { aw: [[0, 0.3, 0, 0.5], [0, 0.3, 0, 0.5], [0, 0.9, 0, 0.5], [0, 0.9, 0, 0.5]] }); box(FU, -3.32, 3.32, 20.2, 20.5, -5.85, 5.85, CAP, { bot: true }); box(FU, -3.36, 3.36, 22.75, 23.05, -5.85, 5.85, CAP, { bot: true });
    for (const d of [-1, 1]) { const Fm = (a, h, b) => FC(d * (3.1 + b), h, a); merlonRow(Fm, -5.6, 5.6, () => 23.05, -0.42, 0.12, 760 + d, false); for (const a of [-3.6, 3.6]) win(Fm, a, 20.95, 0.6, 1.2, 0); for (let x = -5.2; x < 5.4; x += 1.05) box(Fm, x - 0.15, x + 0.15, 22.35, 22.75, 0, 0.22, CAP, { bot: true });
      use('paint'); const Fs = (a, h, b) => Fm(a, h, b + 0.2); prism(Fs, [[-0.85, 0], [0.85, 0], [0.85, 0.1], [-0.85, 0.1]], 21.1, 22.3, GOLD, { bot: true }); face(Fs, [[-0.85, 21.1, 0.1], [0.85, 21.1, 0.1], [0, 20.55, 0.1]], GOLD, [0, 21, -1]); box(Fs, -0.6, 0.6, 21.15, 22.15, 0.1, 0.13, d < 0 ? CRIM : BLUE); use('stone'); for (const a of [-2.1, 2.1]) sconce(Fm, a, 20.6, 0.2); }
    // 吊門：收在券頂，只露出下緣的尖齒（離地 5.4 m 以上）
    use('paint'); const yB = 17.6, vm = (y) => 5.4 * Math.sqrt(Math.max(0, 1 - ((y - 14.5) / 4.7) ** 2)) - 0.1; for (let v = -4.05; v <= 4.06; v += 0.54) { const y1 = Math.min(19.25, 14.5 + 4.7 * Math.sqrt(Math.max(0, 1 - (v / 5.4) ** 2))); box(FU, -1.17, -1.03, yB, y1, v - 0.055, v + 0.055, IR); cyl(FU, -1.1, v, yB - 0.34, yB, 0.005, 0.075, 4, IR); } for (const y of [17.75, 18.4]) box(FU, -1.2, -1.0, y, y + 0.13, -vm(y + 0.13), vm(y + 0.13), IR, { bot: true }); use('stone');
    box(FU, -1.5, -0.7, 18.9, 19.2, -1.7, 1.7, mul(DK, 0.16), { bot: true });
  }

  // ================================================================ 檢查點（門洞正前方 15 m 內；中央通道 |v|<6.3 全淨空；無人、無碰撞）
  const gnd = 12.02;
  { const guardBox = (u, v, turn, c) => { const F = fuv(u, v, gnd, Math.cos(turn), Math.sin(turn)); use('stone'); box(F, -0.85, 0.85, -0.4, 0.16, -0.85, 0.85, GS2); use('paint'); for (const a of [-0.68, 0.68]) for (const b of [-0.68, 0.68]) box(F, a - 0.07, a + 0.07, 0.16, 2.5, b - 0.07, b + 0.07, WD2); // 崗亭：三面板、前面半開
      for (let k = 0; k < 5; k++) { const x = -0.62 + k * 0.25; box(F, x, x + 0.235, 0.16, 2.4, -0.7, -0.64, mul(WD, 0.85 + 0.2 * rn(k, u))); for (const s of [-1, 1]) box(F, Math.min(s * 0.64, s * 0.7), Math.max(s * 0.64, s * 0.7), 0.16, k > 1 && k < 4 ? 1.1 : 2.4, x, x + 0.235, mul(c, 0.85 + 0.2 * rn(k, v))); } box(F, -0.8, 0.8, 2.4, 2.56, -0.8, 0.8, WD2, { bot: true }); for (let k = 0; k < 3; k++) box(F, -0.62, 0.62, 0.3 + k * 0.24, 0.52 + k * 0.24, 0.64, 0.69, mul(c, 0.9 + 0.1 * (k % 2)));
      use('roof'); pyr(F, -1.05, 1.05, 2.56, 3.5, -1.05, 1.05, [0.95, 0.95, 0.95]); use('paint'); cyl(F, 0, 0, 3.4, 3.75, 0.05, 0.02, 5, GOLD); use('stone'); };
    guardBox(-11.4, 8.9, 1.5708, CRIM); guardBox(-11.4, -8.9, -1.5708 + 3.1416 + 1.5708, BLUE);
    const boom = (s) => { const v = s * 6.75, F = fuv(-13.6, v, gnd); use('stone'); box(F, -0.35, 0.35, -0.4, 0.5, -0.35, 0.35, GS2); use('paint'); box(F, -0.11, 0.11, 0.5, 1.5, -0.2, -0.08, WD2); box(F, -0.11, 0.11, 0.5, 1.5, 0.08, 0.2, WD2); const L = 4.9, an = 1.46, n = 6; for (let k = 0; k < n; k++) { const t0 = (L * k) / n, t1 = (L * (k + 1)) / n, P = (t) => [0, 1.32 + Math.sin(an) * t, -s * Math.cos(an) * t]; bar(F, P(t0), P(t1), 0.065, k % 2 ? CREAM : CRIM); } bar(F, [0, 1.32, 0], [0, 0.95, s * 0.75], 0.09, WD2); box(F, -0.2, 0.2, 0.66, 1.04, s * 0.75 - 0.2, s * 0.75 + 0.2, IR, { bot: true }); use('stone'); }; boom(1); boom(-1); // 檢查桿：平時抬起
    const cheval = (u, v, rot) => { const F = fuv(u, v, gnd, Math.cos(rot), Math.sin(rot)); use('paint'); bar(F, [-1.35, 0.72, 0], [1.35, 0.72, 0], 0.085, WD); for (let k = 0; k < 6; k++) { const a = -1.15 + k * 0.46; for (const s of [-1, 1]) { bar(F, [a + 0.05 * s, 0, 0.55 * s], [a - 0.05 * s, 1.36, -0.5 * s], 0.045, mul(WD, 0.8 + 0.25 * rn(k, s + 3))); cyl(F, a - 0.05 * s, -0.5 * s, 1.34, 1.52, 0.055, 0.01, 4, IR); } } use('stone'); }; // 拒馬：推到路邊
    cheval(-14.2, 9.4, 0.35); cheval(-13.9, -9.6, -0.5); cheval(-13.2, 12.4, 1.2);
    { const F = fuv(-9.6, -13.2, gnd, 0, 1); use('paint'); for (const a of [-0.8, 0.8]) for (const b of [-0.32, 0.32]) box(F, a - 0.05, a + 0.05, -0.2, 0.76, b - 0.05, b + 0.05, WD2); box(F, -0.98, 0.98, 0.76, 0.83, -0.45, 0.45, WD, { bot: true }); box(F, -0.32, 0.2, 0.83, 0.87, -0.2, 0.18, CREAM); box(F, -0.07, -0.05, 0.87, 0.875, -0.2, 0.18, hex('#8a7a5a')); cyl(F, 0.48, 0.1, 0.83, 0.95, 0.055, 0.05, 6, GLASS); cyl(F, 0.7, -0.15, 0.83, 1.08, 0.05, 0.05, 6, CREAM); box(F, -0.75, -0.45, 0.83, 1.0, -0.25, 0.1, hex('#6a3b2a')); cyl(F, 0, -0.95, -0.1, 0.45, 0.2, 0.2, 7, WD2, { top: WD }); // 登記桌＋凳＋遮棚
      for (const a of [-1.35, 1.35]) for (const b of [-1.2, 0.9]) cyl(F, a, b, -0.2, b < 0 ? 2.75 : 2.35, 0.05, 0.045, 5, WD2, { top: false }); const n = 7; for (let k = 0; k < n; k++) { const x0 = lerp(-1.5, 1.5, k / n), x1 = lerp(-1.5, 1.5, (k + 1) / n), c = k % 2 ? CREAM : BLUE; for (const up of [1, -1]) face(F, [[x0, 2.8, -1.3], [x1, 2.8, -1.3], [x1, 2.36, 1.05], [x0, 2.36, 1.05]], up > 0 ? c : mul(c, 0.6), [0, 2.6 - up * 5, 0]); } use('stone'); }
    { const F = fuv(-9.0, 13.4, gnd, 0, -1); use('paint'); for (const a of [-1.1, 1.1]) box(F, a - 0.08, a + 0.08, -0.3, 2.3, -0.08, 0.08, WD2); box(F, -1.02, 1.02, 0.85, 2.05, -0.04, 0.04, mul(WD, 0.8)); for (let k = 0; k < 6; k++) { const a = -0.8 + (k % 3) * 0.62 + 0.1 * rn(k, 3), y = k < 3 ? 1.5 : 0.95, w = 0.4 + 0.1 * rn(k, 5); for (const s of [1, -1]) box(F, a, a + w, y, y + 0.44, s > 0 ? 0.04 : -0.05, s > 0 ? 0.05 : -0.04, mix(CREAM, hex('#e2c98f'), rn(k, 9))); } use('roof'); prism(F, [[-1.35, -0.42], [1.35, -0.42], [1.35, 0.42], [-1.35, 0.42]], 2.3, 2.68, [0.95, 0.95, 0.95], { t: [[-1.35, -0.02], [1.35, -0.02], [1.35, 0.02], [-1.35, 0.02]], bot: true }); use('stone'); } // 告示牌
    for (const s of [-1, 1]) { const F = (a, h, b) => FC(-6.3 - b, gnd + h, s * a); use('paint'); for (const a of [15.2, 16.8]) box(F, a - 0.05, a + 0.05, -0.1, 1.3, 0, 0.1, WD2); for (const y of [0.35, 1.1]) box(F, 15.1, 16.9, y, y + 0.08, 0.02, 0.2, WD); for (let k = 0; k < 5; k++) { const a = 15.35 + k * 0.32; bar(F, [a, 0, 0.22], [a + 0.03, 2.15 - 0.12 * (k % 2), 0.13], 0.022, WD); cyl(F, a + 0.03, 0.13, 2.1 - 0.12 * (k % 2), 2.45 - 0.12 * (k % 2), 0.045, 0.004, 4, hex('#aab0b6')); } use('stone'); } // 兵器架（貼塔樓牆面）
    for (const s of [-1, 1]) { const F = fuv(-7.9, s * 6.75, gnd); use('stone'); cyl(F, 0, 0, -0.3, 0.42, 0.42, 0.34, 8, GS2); use('paint'); cyl(F, 0, 0, 0.42, 5.4, 0.055, 0.04, 6, WD2); cyl(F, 0, 0, 5.4, 5.62, 0.08, 0.01, 6, GOLD); for (const d of [1, -1]) face(F, [[0.05, 5.2, 0], [0.05, 3.7, 0], [-0.95, 3.45, 0.22], [-1.05, 5.0, 0.16]], s > 0 ? CRIM : BLUE, [0, 4.5, d]); use('stone'); } } // 旗座

  // ================================================================ 引水道：有厚度的水槽、線腳、短跨石拱、長跨木撐；墩位與路線不變
  { const A = M10.AQ, AS = fs('#d3c8ae'), hw = A.hw, P = M10.PIERS.filter((p) => /^pier/.test(p.id)).map((p) => ({ u: (p.u0 + p.u1) / 2, v: (p.v0 + p.v1) / 2, g: p.g, h: p.h }));
    for (const p of P) { const F = fuv(p.u, p.v, p.g); OX = p.u; const q = (m) => [[-0.7 - m, -0.7 - m], [0.7 + m, -0.7 - m], [0.7 + m, 0.7 + m], [-0.7 - m, 0.7 + m]]; use('stone'); prism(F, q(0.42), -1.6, 0.55, GS2, { t: q(0.32), aw: [0, 0, 1, 0.5] }); prism(F, q(0.2), 0.55, p.h - 1.5, AS, { t: q(0.08), top: false, cb: mul(AS, 0.88), aw: [[0, 0, 0.7, 0.5], [0, 0, 0.7, 0.5], [0, 0.6, 0, 0.5], [0, 0.6, 0, 0.5]] }); prism(F, q(0.1), p.h - 1.5, p.h - 1.05, CAP, { t: q(0.52), aw: [0.3, 0.4, 0, 0.3] }); prism(F, q(0.52), p.h - 1.05, p.h - 0.7, CAP, { aw: [0.3, 0.4, 0, 0.3] }); }
    const plain = !!(M10.PLAN && M10.PLAN.plain); // M26：平原改成地面明渠，高架水槽不出；岩肩上的接水石槽保留
    if (!plain) for (let i = 1; i < A.pts.length; i++) {
      const a = A.pts[i - 1], c = A.pts[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]), du = (c[0] - a[0]) / L, dv = (c[1] - a[1]) / L, F = fuv(a[0], a[1], 0, du, dv), y = (s) => lerp(a[2], c[2], s / L), s0 = i === 1 ? 7.2 : 0, e1 = i === 1 ? L + 0.9 : L; use('stone');
      for (let s = s0, k = 0; s < e1 - 0.01; k++) { let e = Math.min(e1, s + 5 + 5 * rn(k, i + 90)); if (e1 - e < 2) e = e1; const col = mul(AS, 0.92 + 0.14 * rn(k, i + 91)), aw = [rn(k, i + 92) < 0.15 ? 0.8 : 0, 0.7, 0, rn(k, i + 93)]; OX = 5 * k; // 槽底、兩側槽壁（厚 0.3 m）、外側線腳與壓頂
        box(F, s, e, (p) => y(p) - 1.12, (p) => y(p) - 0.42, -hw - 0.12, hw + 0.12, mul(col, 0.9), { bot: true, aw }); for (const b of [-1, 1]) { const b0 = b * (hw - 0.14), b1 = b * (hw + 0.18); box(F, s, e, (p) => y(p) - 0.42, (p) => y(p) + 0.38, Math.min(b0, b1), Math.max(b0, b1), col, { aw }); const g0 = b * (hw - 0.18), g1 = b * (hw + 0.3); box(F, s, e, (p) => y(p) + 0.38, (p) => y(p) + 0.52, Math.min(g0, g1), Math.max(g0, g1), CAP, { bot: true, aw: [0.3, 0.2, 0.2, 0.3] }); const k0 = b * (hw + 0.1), k1 = b * (hw + 0.26); box(F, s, e, (p) => y(p) - 0.62, (p) => y(p) - 0.42, Math.min(k0, k1), Math.max(k0, k1), CAP, { bot: true }); }
        s = e; }
      const on = P.map((p) => ({ p, s: (p.u - a[0]) * du + (p.v - a[1]) * dv, o: Math.abs(-(p.u - a[0]) * dv + (p.v - a[1]) * du) })).filter((q) => q.o < 0.6 && q.s > -0.5 && q.s < L + 0.5).sort((m, n) => m.s - n.s);
      for (let k = 1; k < on.length; k++) { const x0 = on[k - 1].s + 0.78, x1 = on[k].s - 0.78, W = x1 - x0, yS = (s) => y(s) - 1.12;
        if (W < 26) { const N = 9, rise = Math.min(2.6, W * 0.17), arc = (t) => yS(lerp(x0, x1, t)) - 0.16 - rise * (1 - Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))); for (let n = 0; n < N; n++) { const t0 = n / N, t1 = (n + 1) / N, s0b = lerp(x0, x1, t0), s1b = lerp(x0, x1, t1), h0 = arc(t0), h1 = arc(t1), cc = mul(CAP, 0.86 + 0.14 * (n % 2)); for (const b of [-0.86, 0.86]) { face(F, [[s0b, h0, b], [s1b, h1, b], [s1b, yS(s1b), b], [s0b, yS(s0b), b]], AS, [s0b, h0, 0], [0, 0.5, 0, 0.5]); const bb = b * 1.06; face(F, [[s0b, h0, bb], [s1b, h1, bb], [s1b, h1 + 0.42, bb], [s0b, h0 + 0.42, bb]], cc, [s0b, h0, 0], [0.3, 0.2, 0, 0.2]); face(F, [[s0b, h0 + 0.42, bb], [s1b, h1 + 0.42, bb], [s1b, h1 + 0.42, b], [s0b, h0 + 0.42, b]], cc, [s0b, h0 - 3, 0]); } face(F, [[s0b, h0, -0.91], [s1b, h1, -0.91], [s1b, h1, 0.91], [s0b, h0, 0.91]], mul(AS, 0.75), [s0b, h0 + 4, 0], [0, 0.6, 0, 0.5]); } } // 石拱
        else { use('paint'); for (const b of [-0.72, 0.72]) { box(F, x0 - 0.2, x1 + 0.2, (p) => yS(p) - 0.34, (p) => yS(p), b - 0.13, b + 0.13, WD, { bot: true }); for (const [s, d] of [[x0, 1], [x1, -1]]) for (const r of [3.2, 6.4]) bar(F, [s - d * 0.3, yS(s) - 1.1 - r * 0.42, b], [s + d * r, yS(s + d * r) - 0.3, b], 0.11, WD2); for (let s = x0 + 5; s < x1 - 3; s += 5.6) box(F, s - 0.09, s + 0.09, (p) => yS(p) - 0.5, (p) => yS(p) - 0.3, -0.95, 0.95, WD2, { bot: true }); } use('stone'); } } // 長跨（跨街區處沒有墩）：木梁＋斜撐
    }
    { // 岩肩上的接水石槽與溢流口（小瀑布落點；在 rockL 的碰撞量體上方）
      const v0 = A.pts[0][1], Y = 47.3, F = (a, h, b) => FC(a, Y + h, v0 + b); use('stone'); OX = 2; const c = AS, aw = [[0, 0.3, 0.8, 0.5], [0, 0.3, 0.8, 0.5], [0, 0.7, 0.2, 0.5], [0, 0.7, 0.2, 0.5]];
      prism(F, [[240.6, -3.3], [248.2, -3.3], [248.2, 3.3], [240.6, 3.3]], -8, -0.5, mul(c, 0.94), { cb: mul(c, 0.8), aw });
      for (const [a0, a1, b0, b1] of [[240.6, 241.25, -3.3, -0.62], [240.6, 241.25, 0.62, 3.3], [247.3, 248.2, -3.3, 3.3], [241.25, 247.3, -3.3, -2.7], [241.25, 247.3, 2.7, 3.3]]) { box(F, a0, a1, -0.5, 0.42, b0, b1, c, { aw: [0, 0.4, 0.4, 0.5] }); box(F, a0 - 0.06, a1 + 0.06, 0.42, 0.58, b0 - 0.06, b1 + 0.06, CAP, { bot: true, aw: [0.3, 0.1, 0.3, 0.3] }); }
      box(F, 234.9, 240.7, -0.75, -0.35, -0.85, 0.85, mul(c, 0.92), { bot: true, aw: [0, 0.6, 0.2, 0.5] }); for (const s of [-1, 1]) box(F, 235.0, 240.7, -0.35, 0.22, Math.min(s * 0.6, s * 0.88), Math.max(s * 0.6, s * 0.88), CAP, { aw: [0.2, 0.4, 0.2, 0.4] }); for (const x of [236.4, 238.6]) prism(F, [[x - 0.35, -0.7], [x + 0.35, -0.7], [x + 0.35, 0.7], [x - 0.35, 0.7]], -9, -0.75, c, { aw }); }
    // 水道中線（水面由 m23-city 建）
    if (!plain) for (const p of A.pts) chan.push([p[0], p[1], p[2] - 0.02]); const end = A.pts[A.pts.length - 1]; stat.aq = { piers: P.length, end };
  }

  // ================================================================ 洞內燈火：各階擋牆壁燈（離地 2.7 m 以上、貼牆）、梯側燈；位置不等距
  { const { TN, tierFront, tierY, RAMPS } = M10, { caveHW } = W2;
    for (let k = 0; k < TN; k++) { const f = tierFront(k) - 0.3, Y = tierY(k - 1), half = caveHW(f) - 9, F = (a, h, b) => FC(f - b, Y + h, a); for (let v = -half + 6 * rn(k, 200), i = 0; v < half; v += 22 + 22 * rn(k * 9 + i, 201), i++) { if (RAMPS.some((r) => r.k === k - 1 && r.u1 > f - 7 && v > r.v0 - 1.2 && v < r.v1 + 1.2)) continue; sconce(F, v, 3.0 + 0.7 * rn(i, k + 203), 0.02); } }
    for (const r of RAMPS) if (r.kind === 'ramp' && r.ax !== 'u') for (const t of [0.14, 0.52, 0.9]) { const v = lerp(r.v0, r.v1, t), y = lerp(r.ya, r.yb, t); sconce((a, h, b) => FC(r.u1 - 0.32 - b, y + h, v + a), 0, 2.7, 0.02); } }

  const out = {}; let tris = 0; for (const [k, b] of Object.entries(B)) { if (!b.i.length) continue; out[k] = { p: new Float32Array(b.p), n: new Float32Array(b.n), c: new Float32Array(b.c), uv: new Float32Array(b.uv), w: new Float32Array(b.w), i: new Uint32Array(b.i) }; tris += b.i.length / 3; stat[`${k}Tris`] = b.i.length / 3; }
  stat.tris = tris; return { buckets: out, ivy, lamps, chan, stat, fuv, FC };
}
