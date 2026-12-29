// AI-assisted（Claude Code）· 第 38 層 M21「實際畫面地表」：road=21 的物件一律以這裡的高度貼地，不再各自讀解析地形 M8.groundY。human_reviewed: false
// 為什麼需要：步行與碰撞用的是連續函式 groundY，但畫面上的地表是 4 m 三角格（M17 覆層 2 m、觀景細格 2.5 m、溪谷細格約 1 m），
//   彎曲坡面上兩者可差數公分到半公尺；照 groundY 擺的石頭與路面，不是浮著就是被地表吃掉。
// 內容：surf(x, n)＝實際地表高；tris＝主路與岔路唯一一份路面三角形（m21-art 照這份畫，石鋪與土徑是同一網格上的混合權重）；top(x, n)＝該處最上面的路面或地表。
// 不依賴 three；不改步行高度、碰撞、走線。各處的格線與對角線要和畫的人一致：m8-explore（4 m）、m17-geo（2 m）、m21-vista-build（2.5 m）、m21-water（溪谷，直接用這裡的 creek）。
export function groundOf(api) {
  if (api.ground21) return api.ground21;
  const { M8, M21, W1 } = api, { lerp, clamp, ss, toW } = W1, gy = (x, n) => M8.groundY(x, n), V = M21.VISTA21;
  const tri = (h00, h10, h01, h11, u, v) => (u >= v ? h00 + (h10 - h00) * u + (h11 - h10) * v : h00 + (h01 - h00) * v + (h11 - h01) * u); // 對角線 00—11

  // ---------------------------------------------------------------- 1. 地表
  const m4 = new Map(), m2 = new Map();
  const g4 = (i, j) => { const k = i * 100003 + j; let v = m4.get(k); if (v === undefined) m4.set(k, (v = gy(i * 4, j * 4))); return v; };
  const near = (x, n) => { const i = Math.floor(x / 4), j = Math.floor(n / 4); return tri(g4(i, j), g4(i + 1, j), g4(i, j + 1), g4(i + 1, j + 1), x / 4 - i, n / 4 - j); }; // 近景片：對角線西南—東北
  // M17 覆層（林口起約 144 m 內的草坡）：頂點＝max(解析, 近景片)＋5 cm；陡壁另加的稜脊位移不在路邊，這裡不算
  const g2 = (i, j) => { const k = i * 100003 + j; let v = m2.get(k); if (v === undefined) m2.set(k, (v = Math.max(gy(i * 2, j * 2), near(i * 2, j * 2)) + 0.05)); return v; };
  const RP = M8.ROUTE.m2road;
  const oE = M21.at(144).p, over = (x, n) => { const [a, b] = toW(x, n); if (a > -2 && a < 130 && b > -46 && b < 82) return true; const q = RP.poly.query(x, n, 42); return Math.hypot(x - oE[0], n - oE[1]) < 42 || (!!q && RP.poly.at(q, 3) < 144); };
  // 觀景細格片
  const vist = M21.CUTS.map((C) => { const P = C.P, cell = 2.5, nd = Math.ceil((P.d1 - P.d0) / cell), nk = Math.ceil((P.k1 - P.k0) / cell), sd = (P.d1 - P.d0) / nd, sk = (P.k1 - P.k0) / nk, H = new Map(), TG = api.terrain && api.terrain.gridY;
    const h = (i, j) => { const k = i * 4096 + j; let v = H.get(k); if (v !== undefined) return v; const p = V.xn(P.d0 + i * sd, P.k0 + j * sk), e = Math.min(i, nd - i, j, nk - j); v = gy(p[0], p[1]); if (TG && e < 4) { const g = TG(p[0], p[1]); if (g === g) v = lerp(g, v, (e / 4) * (e / 4) * (3 - 2 * (e / 4))); } H.set(k, v); return v; };
    return { d0: P.d0, d1: P.d1, k0: P.k0, k1: P.k1, nd, nk, sd, sk, h }; });
  // 溪谷細格片（m21-water 依同一份資料建網格；格距依畫質）
  const qs = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('q17'), coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, cLod = qs === 'low' || coarse ? 2 : qs === 'mid' ? 1 : 0;
  const creek = (() => {
    const B = M21.at((M21.Z.bridge[0] + M21.Z.bridge[1]) / 2), PF = M21.BR[1], CELL = [1, 1.25, 1.75][cLod], box = [1e9, -1e9, 1e9, -1e9];
    for (const [k, t] of [[72, -13], [72, 13], [-86, -13], [-86, 13]]) { const q = V.loc(B.p[0] + B.r[0] * k + B.t[0] * t, B.p[1] + B.r[1] * k + B.t[1] * t); box[0] = Math.min(box[0], q[0]); box[1] = Math.max(box[1], q[0]); box[2] = Math.min(box[2], q[1]); box[3] = Math.max(box[3], q[1]); }
    const nd = Math.ceil((box[1] - box[0]) / CELL), nk = Math.ceil((box[3] - box[2]) / CELL), sd = (box[1] - box[0]) / nd, sk = (box[3] - box[2]) / nk, H = new Map();
    const h = (i, j) => { const k = i * 4096 + j; let v = H.get(k); if (v !== undefined) return v; const p = V.xn(box[0] + i * sd, box[2] + j * sk), e = Math.min(i, nd - i, j, nk - j) * CELL; v = gy(p[0], p[1]);
      if (e < 4) v = lerp(near(p[0], p[1]), v, ss(e / 4)); // 框邊接到 4 m 近景片的畫面高度
      if (Math.hypot(p[0] - PF.pc[0], p[1] - PF.pc[1]) < PF.plat.r + 0.9 * CELL) v = Math.min(v, PF.py - 0.14); // 潭邊石台下略壓低
      H.set(k, v); return v; };
    return { box, CELL, nd, nk, sd, sk, h };
  })();
  const fine = (x, n) => { const q = V.loc(x, n); // 細格片的對角線是 (i+1, j)—(i, j+1)
    const at = (o, d0, k0) => { const fi = clamp((q[0] - d0) / o.sd, 0, o.nd - 1e-6), fj = clamp((q[1] - k0) / o.sk, 0, o.nk - 1e-6), i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, a = o.h(i, j), b = o.h(i + 1, j), c = o.h(i, j + 1), e = o.h(i + 1, j + 1); return u + v <= 1 ? a + (b - a) * u + (c - a) * v : e + (c - e) * (1 - u) + (b - e) * (1 - v); };
    let y = null; if (q[0] > creek.box[0] && q[0] < creek.box[1] && q[1] > creek.box[2] && q[1] < creek.box[3]) y = at(creek, creek.box[0], creek.box[2]);
    for (const o of vist) if (q[0] > o.d0 && q[0] < o.d1 && q[1] > o.k0 && q[1] < o.k1) { const v = at(o, o.d0, o.k0); if (y === null || v > y) y = v; }
    return y; };
  function surf(x, n) {
    let y = fine(x, n); if (y === null) y = near(x, n);
    const i = Math.floor(x / 2), j = Math.floor(n / 2); if (over(i * 2 + 1, j * 2 + 1)) { y = Math.max(y, tri(g2(i, j), g2(i + 1, j), g2(i, j + 1), g2(i + 1, j + 1), x / 2 - i, n / 2 - j)); }
    return y;
  }
  const smax = (x, n) => Math.max(surf(x, n), surf(x + 0.6, n), surf(x - 0.6, n), surf(x, n + 0.6), surf(x, n - 0.6)); // 頂點之間地表折線的餘裕
  const smin = (x, n, r = 0.4) => Math.min(surf(x, n), surf(x + r, n), surf(x - r, n), surf(x, n + r), surf(x, n - r));

  // ---------------------------------------------------------------- 2. 主路路面：每 1.25 m 一排。高度＝步行高度＋0.3 m；該處地表格更高時平滑抬高，保證不被吃掉
  // 第十二步起：整條主路（出林 104 m → 城門前）與三條岔路只有這一份三角形，由 m21-art 畫成一個網格。石鋪與土徑是頂點上的混合權重（mix：0 石鋪、1 土），不是兩張疊在一起的路。
  const LIFT = 0.3, CLR = 0.045, D0 = 100, SD = 1.25, OK = [-3.3, -2.9, -1.6, 0, 1.6, 2.9, 3.3], Zb = [M21.Z.bridge[0] - 0.3, M21.Z.bridge[1] + 0.3], CAVE = [M21.Z.t1[0] + 0.2, M21.Z.t2[1] - 0.2]; // CAVE：洞內石板地的頭尾，路面在同一里程收進它底下
  const inBridge = (d) => d > Zb[0] + 0.01 && d < Zb[1] - 0.01;
  const frame = (d) => { const p = M21.at(d).p, a = M21.at(d - 3.5).p, c = M21.at(d + 3.5).p, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, t = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; return { d, p, t, r: [t[1], -t[0]] }; }; // 用 7 m 弦當切線：路線是折線，各段各自取法線時轉角內側相鄰兩排會交叉，翻出細長的黑三角（原 312、318、353 m）
  const xnD = (d, o) => M21.off(frame(d), o);
  const eM = new Map(), yM = new Map(), raw = (d, o) => { const p = xnD(d, o), g = gy(p[0], p[1]) + LIFT; return [g, Math.max(0, smax(p[0], p[1]) + CLR - g)]; };
  const ex = (i, j) => { const k = i * 16 + j; let v = eM.get(k); if (v === undefined) { const d = D0 + i * SD; eM.set(k, (v = inBridge(d) ? 0 : raw(d, OK[j])[1])); } return v; };
  const E = (i, j) => Math.max(ex(i - 1, j), ex(i, j), ex(i + 1, j)), node = (i, j) => { const k = i * 16 + j; let v = yM.get(k); if (v === undefined) { const p = xnD(D0 + i * SD, OK[j]); yM.set(k, (v = gy(p[0], p[1]) + LIFT + (E(i - 1, j) + E(i, j) + E(i + 1, j)) / 3)); } return v; };
  const rowY = (d, o) => { const fi = (d - D0) / SD, i = Math.floor(fi + 1e-6), u = clamp(fi - i, 0, 1), oo = clamp(o, OK[0], OK[6]); let j = 0; while (j < 5 && oo > OK[j + 1]) j++; const v = (oo - OK[j]) / (OK[j + 1] - OK[j]);
    if (inBridge(D0 + i * SD) || inBridge(D0 + (i + 1) * SD)) { const r = raw(d, oo); return r[0] + r[1]; }
    return v >= u ? node(i, j) + v * (node(i, j + 1) - node(i, j)) + u * (node(i + 1, j + 1) - node(i, j + 1)) : node(i, j) + u * (node(i + 1, j) - node(i, j)) + v * (node(i + 1, j + 1) - node(i + 1, j)); };
  const soil = (d) => ss((d - 351.4) / 6.5) * (1 - ss((d - 583.5) / 8.5)); // C 段土徑：過橋後約 6 m 內由石鋪轉土，路標前約 8 m 內轉回石鋪（交界的不規則邊由 m21-art 的著色器依石縫與雜訊決定）
  const mainW = (d) => 2.9 + (0.15 + 0.15 * Math.sin(d * 0.7)) * soil(d);
  const mainMix = (d, o, p) => { let k = soil(d); for (const b of M21.BR) for (const e of b.loop ? [b.d0, b.d1] : [b.d0]) if (Math.abs(d - e) < 9) { const q = b.poly.query(p[0], p[1], b.hw + 2); if (q) k = Math.max(k, 0.92 * (1 - ss((q.d - b.hw + 0.3) / 1.4)) * ss((Math.abs(o) - 0.9) / 2)); } return k; }; // 岔口：土從岔路口散進石鋪
  const footAt = (x, n, rx, rn, yEdge, lim = null) => { // 路肩腳：從路緣往外（rx, rn 為單位向量）斜下，落差大就伸得遠，腳埋進實際地表 8 cm
    let e = 0.45, y = 0; for (let q = 0; q < 3; q++) { const g = surf(x + rx * e, n + rn * e); y = lim === null ? g : Math.min(g, lim); const w = clamp(0.45 + 1.2 * Math.max(0, yEdge - y - 0.3), 0.52, 2.2); if (Math.abs(w - e) < 0.05) break; e = w; }
    return { e, y: Math.min(smin(x + rx * e, n + rn * e, 0.6), lim === null ? 1e9 : lim) - 0.1 }; };
  const rowsD = (d0, d1) => { const out = [d0]; for (let i = Math.floor((d0 - D0) / SD) + 1; D0 + i * SD < d1 - 0.05; i++) if (D0 + i * SD > d0 + 0.05) out.push(D0 + i * SD); out.push(d1); return out; };
  // 一段主路面：逐排 { d, p:[[x, n, y, mix, 明暗]×5], sh:[左腳, 右腳] }。sink＝頭尾各多一排往下收，銜接處不留直立端面
  function mainRows(d0, d1, o = {}) {
    const rows = [], one = (d, drop, dy = d) => { const s = frame(d), w = mainW(d), i = Math.round(d / SD), p = [-w, -1.6, 0, 1.6, w].map((k, j) => { const q = M21.off(s, k), m = mainMix(d, k, q); return [q[0], q[1], rowY(dy, k) - drop, m, (0.95 + 0.1 * W1.rnd(i, j + 91)) * (j === 0 || j === 4 ? lerp(0.8, 1, m) : 1)]; });
      const sh = [-1, 1].map((sg) => { const q = p[sg < 0 ? 0 : 4], f = footAt(q[0], q[1], s.r[0] * sg, s.r[1] * sg, q[2]); return [q[0] + s.r[0] * sg * f.e, q[1] + s.r[1] * sg * f.e, Math.min(f.y, q[2] - 0.02 + (f.y > q[2] ? f.y - q[2] : 0)), q[3], lerp(0.72, 1, q[3])]; }); return { d, p, sh }; };
    if (o.sink0) rows.push(one(d0 - 0.4, o.sink0, d0)); for (const d of rowsD(d0, d1)) rows.push(one(d, 0)); if (o.sink1) rows.push(one(d1 + 0.4, o.sink1, d1));
    return rows;
  }
  const END = M21.ROAD_END, RUNS = [[104, CAVE[0], { sink0: 0.35, sink1: 0.16 }], [CAVE[1], 320.7, { sink0: 0.16, sink1: 0.4 }], [349.3, END, { sink0: 0.4 }]].map((r) => mainRows(...r));

  // ---------------------------------------------------------------- 3. 路面三角形：建一次，畫面與高度查詢共用
  const TR = [], HC = 2, hash = new Map(); // TR：[a, c, e, 種類]，頂點 [x, n, y, mix, 明暗]；種類 0 路面、1 路肩
  const put = (a, c, e, kind) => { const den = (c[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (c[1] - a[1]); if (Math.abs(den) < 1e-7) return; const t = den > 0 ? [a, c, e, kind] : [a, e, c, kind]; TR.push(t);
    const x0 = Math.floor(Math.min(a[0], c[0], e[0]) / HC), x1 = Math.floor(Math.max(a[0], c[0], e[0]) / HC), n0 = Math.floor(Math.min(a[1], c[1], e[1]) / HC), n1 = Math.floor(Math.max(a[1], c[1], e[1]) / HC); for (let i = x0; i <= x1; i++) for (let j = n0; j <= n1; j++) { const k = i * 100003 + j; let L = hash.get(k); if (!L) hash.set(k, (L = [])); L.push(t); } };
  const look = (x, n) => { const L = hash.get(Math.floor(x / HC) * 100003 + Math.floor(n / HC)); let y = null; if (L) for (const [a, c, e] of L) { const bx = c[0] - a[0], bn = c[1] - a[1], cx = e[0] - a[0], cn = e[1] - a[1], den = bx * cn - cx * bn, px = x - a[0], pn = n - a[1], u = (px * cn - cx * pn) / den, v = (bx * pn - px * bn) / den; if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue; const h = a[2] + u * (c[2] - a[2]) + v * (e[2] - a[2]); if (y === null || h > y) y = h; } return y; };
  const quads = (rows, fn) => { for (let i = 1; i < rows.length; i++) { const A = rows[i - 1], C = rows[i]; for (let j = 0; j < 4; j++) { fn(A.p[j], A.p[j + 1], C.p[j + 1], 0); fn(A.p[j], C.p[j + 1], C.p[j], 0); } fn(A.sh[0], A.p[0], C.p[0], 1); fn(A.sh[0], C.p[0], C.sh[0], 1); fn(A.p[4], A.sh[1], C.sh[1], 1); fn(A.p[4], C.sh[1], C.p[4], 1); } };
  const mainY = (d, o) => { const p = M21.off(M21.at(d), o), y = look(p[0], p[1]); return y === null ? raw(d, clamp(o, -3.3, 3.3)).reduce((a, v) => a + v, 0) : y; };
  // 離主路路緣多遠（負＝在主路面內），以及最近路緣點的高度與混合權重
  const edgeOf = (x, n) => { const L = M21.lat(x, n, 9); if (!L || inBridge(L.d)) return null; const g = L.o < 0 ? 0 : 4, sg = g ? 1 : -1; let best = null;
    for (const rows of RUNS) if (L.d > rows[0].d - 4 && L.d < rows[rows.length - 1].d + 4) for (let i = 1; i < rows.length; i++) { if (rows[i].d < L.d - 5 || rows[i - 1].d > L.d + 5) continue; const a = rows[i - 1].p[g], c = rows[i].p[g], dx = c[0] - a[0], dn = c[1] - a[1], l2 = dx * dx + dn * dn; if (l2 < 1e-6) continue; const t = clamp(((x - a[0]) * dx + (n - a[1]) * dn) / l2, 0, 1), ex_ = x - a[0] - dx * t, en = n - a[1] - dn * t, D = Math.hypot(ex_, en), out = (ex_ * dn - en * dx) * sg > 0 ? 1 : -1; if (!best || D < Math.abs(best.f) - 1e-9) best = { f: D * out, y: lerp(a[2], c[2], t), m: lerp(a[3], c[3], t), x: a[0] + dx * t, n: a[1] + dn * t }; }
    return best; };

  const edgeV = RUNS.flatMap((rows) => rows.flatMap((R) => [R.p[0], R.p[4]])).filter((p) => M21.BR.some((b) => b.poly.query(p[0], p[1], b.hw + 3)));

  // ---------------------------------------------------------------- 4. 石台面與岔路路面
  const platY = (b, x, n) => Math.max(b.py + 0.05, Math.min(b.py + 0.3, smax(x, n) + 0.03)); // 最多抬 0.3 m：靠山側的台緣就讓它沒入山坡
  // 岔路：在主路路緣與潭邊石台邊緣「切齊」，交界兩側共用同一個高度，不再伸到底下重疊；A 觀景石台是草地，土徑進台後約 1.5 m 內不規則地沒入草裡
  function layBranch(b) {
    const P = b.pts, rows = [], n = P.length, KS = [-1, -0.5, 0, 0.5, 1], grass = b.key === 'A', R0 = b.pc ? b.plat.r : 0, NB = 14, disc = b.pc && !grass;
    const nr = (i) => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; };
    const add = (x, nn, r, w) => rows.push({ x, n: nn, r, w });
    for (let i = 0; i < n; i++) { const r = nr(i); add(P[i][0], P[i][1], r, b.hw + 0.12 * Math.sin(i * 1.7)); if (i < n - 1) { const q = nr(i + 1), m = [r[0] + q[0], r[1] + q[1]], l = Math.hypot(...m) || 1; add((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2, [m[0] / l, m[1] / l], b.hw + 0.12 * Math.sin((i + 0.5) * 1.7)); } }
    const ends = (R, sg) => ({ x: R.x + sg * -R.r[1] * 0.9, n: R.n + sg * R.r[0] * 0.9, r: R.r, w: R.w }), all = [ends(rows[0], -1), ...rows, ends(rows[rows.length - 1], 1)];
    const at = (R, k) => [R.x + R.r[0] * k * R.w, R.n + R.r[1] * k * R.w], e = all.map((R) => KS.map((k) => { const p = at(R, k); return Math.max(0, smax(p[0], p[1]) + CLR - gy(p[0], p[1]) - LIFT); }));
    const dc = (x, nn) => Math.hypot(x - b.pc[0], nn - b.pc[1]);
    const discF = (x, nn) => { const a = Math.atan2(nn - b.pc[1], x - b.pc[0]), st = (Math.PI * 2) / NB, m = a - (Math.floor(a / st) + 0.5) * st; return dc(x, nn) * Math.cos(m) - R0 * Math.cos(st / 2); }; // 離 14 邊形台緣的距離（與 m21-build 的 disc 同一圈頂點）
    all.forEach((R, i) => {
      R.p = KS.map((k, j) => { const p = at(R, k), mx = (q) => Math.max(e[Math.max(0, q - 1)][j], e[q][j], e[Math.min(all.length - 1, q + 1)][j]); let v = gy(p[0], p[1]) + LIFT + (mx(Math.max(0, i - 1)) + mx(i) + mx(Math.min(all.length - 1, i + 1))) / 3, m = 1; const lo = smax(p[0], p[1]) + 0.03;
        if (disc) { const f = discF(p[0], p[1]); if (f < 2.4) v = f < 0 ? platY(b, p[0], p[1]) : Math.max(lo, lerp(platY(b, p[0], p[1]), v, ss(f / 2.4))); }
        if (grass) { const rr = dc(p[0], p[1]); if (rr < R0 + 2.4) v = rr < R0 ? surf(p[0], p[1]) + 0.05 : Math.max(lo, lerp(surf(p[0], p[1]) + 0.05, v, ss((rr - R0) / 2.4))); }
        const M = edgeOf(p[0], p[1]); if (M && M.f < 1.6) { v = M.f < 0 ? M.y : Math.max(lerp(M.y, lo, ss(M.f / 0.4)), lerp(M.y, v, ss(M.f / 1.6))); m = lerp(M.m, 1, ss(M.f / 1.5)); }
        if ((i === 0 || i === all.length - 1) && M && M.f > 0) v = lerp(M.y, surf(p[0], p[1]) - 0.12, ss(M.f / 0.35)); // 斜著接進主路時，最外一排露在主路外的那一角收進地裡，不留端面
        return [p[0], p[1], v, m, 1]; });
      R.sh = [-1, 1].map((sg) => { const q = R.p[sg < 0 ? 0 : 4], f = footAt(q[0], q[1], R.r[0] * sg, R.r[1] * sg, q[2]); return [q[0] + R.r[0] * sg * f.e, q[1] + R.r[1] * sg * f.e, Math.min(f.y, q[2] - 0.02), q[3], 1]; });
    });
    const mid = (a, c) => a.map((v, i) => (v + c[i]) / 2), split = (t, k, crit, fn) => { if (!k) return fn(t); const M = [0, 1, 2].map((i) => { const m = mid(t[i], t[(i + 1) % 3]); return crit(m[0], m[1]) ? m : null; }), c = M.filter(Boolean).length, go = (...q) => split(q, k - 1, crit, fn); if (!c) return fn(t); // 逐邊決定要不要對切（只看邊的中點），相鄰兩片必然同切，不留 T 形接點
      if (c === 3) { go(t[0], M[0], M[2]); go(M[0], t[1], M[1]); go(M[2], M[1], t[2]); go(M[0], M[1], M[2]); } else if (c === 1) { const i = M.findIndex(Boolean); go(t[i], M[i], t[(i + 2) % 3]); go(M[i], t[(i + 1) % 3], t[(i + 2) % 3]); } else { const i = M.findIndex((v) => !v), A = t[i], B = t[(i + 1) % 3], C = t[(i + 2) % 3], p = M[(i + 1) % 3], q = M[(i + 2) % 3]; go(C, q, p); go(A, B, p); go(A, p, q); } };
    const clip = (poly, F, snap) => { const out = [], fs = poly.map((v) => F(v[0], v[1])); poly.forEach((a, i) => { const j = (i + 1) % poly.length, c = poly[j], fa = fs[i], fc = fs[j]; if (fa >= 0) out.push(a); if (fa * fc < 0) { const t = fa / (fa - fc); out.push(snap(a.map((v, q) => lerp(v, c[q], t)))); } }); return out; }; // 保留 F ≥ 0 的一側
    const near = (x, nn) => { const M = edgeOf(x, nn); return M ? M.f : 9; };
    quads(all, (a, c, e_, kind) => { const nm = [a, c, e_].some((v) => near(v[0], v[1]) < 1.2), pl = b.pc && [a, c, e_].some((v) => dc(v[0], v[1]) < R0 + 0.6);
      split([a, c, e_], 2, (x, nn) => near(x, nn) < 1.2 || (b.pc && dc(x, nn) < R0 + 0.4 && dc(x, nn) > R0 - 2.6), (t) => { let q = t;
        if (nm) q = clip(q, near, (v) => { const M = edgeOf(v[0], v[1]); return M ? [M.x, M.n, kind ? Math.min(v[2], M.y) : M.y, M.m, v[4], M] : v; });
        if (nm && !kind) q = q.flatMap((v, i) => { if (!v[5]) return [v]; cuts.push(v); const w = q[(i + 1) % q.length]; if (!w[5]) return [v]; const dx = w[0] - v[0], dn = w[1] - v[1], l2 = dx * dx + dn * dn || 1; /* 兩個切點之間若有主路路緣的轉折點，也要跟著折 */ return [v, ...edgeV.map((m) => [((m[0] - v[0]) * dx + (m[1] - v[1]) * dn) / l2, m]).filter(([t, m]) => t > 1e-3 && t < 0.999 && Math.hypot(m[0] - v[0] - dx * t, m[1] - v[1] - dn * t) < 0.06).sort((x, y) => x[0] - y[0]).map(([, m]) => [m[0], m[1], m[2], m[3], v[4]])]; });
        if (pl && disc) q = q.length ? clip(q, (x, nn) => discF(x, nn) + 0.025, (v) => [v[0], v[1], (kind ? Math.min(v[2], platY(b, v[0], v[1])) : platY(b, v[0], v[1])) - 0.006, v[3], v[4]]) : q; // 伸進台緣底下 2.5 cm
        if (pl && grass) { q = q.map((v) => { const rr = dc(v[0], v[1]), k = clamp((R0 - 0.2 - rr) / 1.6, 0, 1), dp = k * 0.2 + 0.16 * k * (1 - k) * 4 * (W1.fbm(v[0] / 0.55 + 7, v[1] / 0.55) - 0.5); return [v[0], v[1], v[2] - dp, v[3], v[4]]; }); if (q.every((v) => v[2] < surf(v[0], v[1]) - 0.03)) return; }
        for (let i = 2; i < q.length; i++) put(q[0], q[i - 1], q[i], kind); }); });
  }
  const cuts = []; for (const b of M21.BR) layBranch(b);
  // 主路：岔路切齊時落在路緣上的點也插進主路的三角形，兩側頂點完全相同，沒有 T 形接點（T 形接點會在移動時冒出閃爍的亮點）
  for (const rows of RUNS) quads(rows, (a, c, e, kind) => { const V = [a, c, e]; for (let i = 0; i < 3; i++) { const p = V[i], q = V[(i + 1) % 3], o = V[(i + 2) % 3], dx = q[0] - p[0], dn = q[1] - p[1], l2 = dx * dx + dn * dn; if (l2 < 1e-8) continue;
    const on = []; for (const w of cuts) { if (Math.abs(w[0] - p[0]) > 2 || Math.abs(w[1] - p[1]) > 2) continue; const t = ((w[0] - p[0]) * dx + (w[1] - p[1]) * dn) / l2; if (t > 1e-3 && t < 1 - 1e-3 && Math.hypot(w[0] - p[0] - dx * t, w[1] - p[1] - dn * t) < 1e-4) on.push([t, w]); }
    if (on.length) { on.sort((x, y) => x[0] - y[0]); let u = p; for (const [t, w] of on) { const m = [w[0], w[1], w[2], lerp(p[3], q[3], t), lerp(p[4], q[4], t)]; put(u, m, o, kind); u = m; } put(u, q, o, kind); return; } } put(a, c, e, kind); });

  // ---------------------------------------------------------------- 5. 該處最上面的表面
  function top(x, n) {
    let y = surf(x, n); const v = look(x, n); if (v !== null && v > y) y = v;
    for (const b of M21.BR) if (b.pc && b.key !== 'A' && Math.hypot(x - b.pc[0], n - b.pc[1]) < b.plat.r) y = Math.max(y, platY(b, x, n));
    const L = M21.lat(x, n, 5); if (L && L.d >= CAVE[0] && L.d <= CAVE[1] && Math.abs(L.o) < 3.95) y = Math.max(y, gy(x, n) + 0.34); // 洞內石板地
    return y;
  }
  return (api.ground21 = { surf, smin, smax, top, mainY, mainW, platY, creek, near, tris: TR, CAVE, Zb });
}
