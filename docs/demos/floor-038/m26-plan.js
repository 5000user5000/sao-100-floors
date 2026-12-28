// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M26 平原城區重排：把 v0.4 規劃資料接成 m24-plan 的同一種結構（純函式，Node 可直接載入）。human_reviewed: false
// 用法：plainPlan(P0, W2)，P0＝makePlan() 的結果。只換平原（城軸 u<250）：街道、廣場、建物、樹、擺設、燈、碰撞；洞內的平台、階梯、小路、建物、燈一律沿用 P0 的原物件。
// 改街道、地塊、水的位置：改 floors/floor-038/M24_CITY_PLAN_05.gen.mjs 後重出 m26-data.js。改樹、燈、花床、矮牆的規則：改本檔。
import { DATA } from './m26-data.js';
import { mulberry } from './m24-plan.js';
import { buildPlain, waterMesh } from './m26-geo.js';

export const SEED26 = 3826, U1 = 250;
const AX = [1, 0], hyp = Math.hypot;

export function plainPlan(P0, W2) {
  const { cityFloor } = W2, D = DATA, resample = P0.resample, localD = P0.localD, G = (u) => cityFloor(u);
  const segD = (u, v, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / l)); return hyp(u - a[0] - t * x, v - a[1] - t * y); };
  const lineD = (u, v, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) m = Math.min(m, segD(u, v, P[i - 1], P[i])); return m; };
  const inRect = (u, v, r, m = 0) => u > r[0] - m && u < r[1] + m && v > r[2] - m && v < r[3] + m;

  // ================================================================ 街道、廣場
  const streets = D.streets.map((s) => ({ name: s.name, h: s.hw, P: s.rank === 1 ? resample(s.P, 2) : s.P, clear: s.rank === 1 ? D.main.ve : s.hw + 0.25, rank: s.rank, alley: s.rank === 3, bb: null }));
  { const m = streets[0].P, e = m[m.length - 1]; if (e[0] < 249.9) m.push([250, 0]); }
  for (const s of streets) s.bb = [Math.min(...s.P.map((p) => p[0])) - 14, Math.max(...s.P.map((p) => p[0])) + 14, Math.min(...s.P.map((p) => p[1])) - 14, Math.max(...s.P.map((p) => p[1])) + 14];
  const streetD = (u, v, skip) => { let m = 9; for (const s of streets) if (s !== skip && u > s.bb[0] && u < s.bb[1] && v > s.bb[2] && v < s.bb[3]) m = Math.min(m, lineD(u, v, s.P) - s.h); return m; }; // 離最近路緣；9＝很遠
  const squares = [{ id: 'gate', n: '城門廣場', r: D.gate }, ...D.squares.map((q) => ({ id: q.id, n: q.n, c: q.c, rad: q.rad }))];
  const inSq = (u, v, m = 0) => squares.some((q) => (q.r ? inRect(u, v, q.r, m) : hyp(u - q.c[0], v - q.c[1]) < q.rad + m));

  // ================================================================ 水：池（世界 y 由低側地面決定）與明渠
  const pools = D.pools.map((q) => { const [a, b, c, d] = q.r, k = q.cut, P = k ? [[a, c + k], [a + k, c], [b - k, c], [b, c + k], [b, d - k], [b - k, d], [a + k, d], [a, d - k]] : [[a, c], [b, c], [b, d], [a, d]]; return { ...q, P, y: G(a) - 0.28 }; });
  const poolD = (q, u, v) => { const [a, b, c, d] = q.r, o = Math.max(a - u, u - b, c - v, v - d); if (!q.cut) return o; const x = Math.min(u - a, b - u), y = Math.min(v - c, d - v); return Math.max(o, (q.cut - x - y) / Math.SQRT2); }; // 池緣距離：負＝池內
  const canals = []; for (const c of D.canal) { const R = resample(c.P, 0.5); let cur = null; for (const p of R) { const open = streetD(p[0], p[1]) > 0.12; if (open) { if (!cur) canals.push((cur = { n: c.n, hw: c.hw, P: [] })); cur.P.push(p); } else cur = null; } } // 遇到街道就是暗渠
  for (let i = canals.length - 1; i >= 0; i--) if (canals[i].P.length < 5) canals.splice(i, 1);
  for (const c of canals) { const Q = c.P.filter((_, i) => i % 5 === 0); if (Q[Q.length - 1] !== c.P[c.P.length - 1]) { if (hyp(Q[Q.length - 1][0] - c.P[c.P.length - 1][0], Q[Q.length - 1][1] - c.P[c.P.length - 1][1]) < 1) Q.pop(); Q.push(c.P[c.P.length - 1]); } c.P = Q; const y = Q.map((p) => G(p[0]) - 0.42); if (y[0] < y[y.length - 1]) y.reverse(); for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1]); c.y = G(Q[0][0]) < G(Q[Q.length - 1][0]) - 0.01 ? Q.map(() => Math.min(...y)) : y; }
  const canalD = (u, v) => { let m = 9; for (const c of canals) for (let i = 1; i < c.P.length; i++) m = Math.min(m, segD(u, v, c.P[i - 1], c.P[i])); return m; };

  // ================================================================ 建物
  const runs = new Map(), rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233 + 3.8) * 43758.5453; return x - Math.floor(x); };
  const NH = (L) => (L.w * L.d > 600 ? 13 : L.w * L.d > 350 ? 11.4 : 9.6); // 重要建築：大 3 層高、中大、中
  const lots = D.lots.map((L, i) => {
    let r = runs.get(L.run); if (!r) { const R = mulberry(SEED26 * 131 + L.run * 977); runs.set(L.run, (r = { h: R(), roof: R(), ridge: R() })); }
    const T = L.type, a = rnd(i, 1), b = rnd(i, 2), out = [L.t[1], -L.t[0]], front = [L.c[0] + out[0] * L.d / 2, L.c[1] + out[1] * L.d / 2], o = { id: `q${i}`, c: L.c, t: L.t, w: L.w, d: L.d, zone: 'plain', kind: 'house', type: T, tag: T, run: L.run, st: L.st, out, front, snug: true, hip: false, flat: false, ridge: 'u' };
    if (T === 'named') Object.assign(o, { id: `n${L.no}`, no: L.no, use: L.use, name: `重要建築 ${L.no}（暫定：${L.use}）`, kind: 'named', civ: [['#efe0bd', '#b9623a'], ['#e8d2a4', '#9c4a34'], ['#f3e8d2', '#7f9c8c'], ['#ead3b8', '#a8553a'], ['#e3dcc4', '#8a6a58']][L.no % 5], h: L.no === 15 ? 11.8 : NH(L), roof: 1 + L.w * 0.13, size: L.no === 15 ? '特殊' : L.w * L.d > 600 ? '大' : L.w * L.d > 350 ? '中大' : '中' });
    else if (T === 'villa') Object.assign(o, { name: L.tag, h: L.tag === '大宅' ? 8.8 : 7.4, roof: 3, hip: true });
    else if (T === 'main') Object.assign(o, { kind: 'shop', h: 9.2, roof: 2.4 }); // 主道店屋：同高、同屋脊方向
    else if (T === 'shop') Object.assign(o, { kind: 'shop', h: r.h < 0.3 ? 8.8 + 0.3 * a : 6.2 + 0.5 * a, roof: 1.9, flat: b < 0.25 });
    else if (T === 'row') Object.assign(o, { h: 5.9 + 0.8 * r.h, roof: 1.9 + 0.3 * r.roof }); // 連棟：整排同高、同屋頂
    else if (T === 'work') Object.assign(o, { id: `work${i}`, name: '工坊', kind: 'named', h: 5.6 + 0.9 * a, roof: 2.2 });
    else if (T === 'lane') Object.assign(o, { h: 5.5 + 0.6 * r.h, roof: 1.7 + 0.2 * r.roof, ridge: r.ridge < 0.75 ? 'u' : 'v' });
    else Object.assign(o, { h: (a < 0.12 ? 8.6 : 5.9) + 0.9 * (0.5 * r.h + 0.5 * b), roof: 1.9 + 0.4 * r.roof, ridge: r.ridge < 0.7 ? 'u' : 'v' });
    if (L.post) Object.assign(o, { post: L.post, area: L.area, tag: L.tag, name: `${L.tag}（${L.area}）` }); // 小型公會據點：先沿用一般外觀，只留標記
    o.fl = Math.max(1, Math.round((o.h + 0.4) / 3.1)); o.g = G(L.c[0]) * 0.4 + G(front[0]) * 0.6; o.gi = 100000 + i; return o;
  });
  const cave = P0.lots.filter((L) => L.zone !== 'plain'); P0.lots.forEach((L, i) => { L.gi = i; }); // gi：門邊小物用的亂數序號，洞內維持原本的順序
  const all = [...lots, ...cave], fixed = P0.fixed.filter((f) => !/^pier/.test(f.id));
  // ---------------------------------------------------------------- 索引（16 m 格）
  const key = (a, b) => a * 256 + b, LG = new Map(), OG = new Map();
  const put = (M, o, c, r) => { for (let a = Math.floor((c[0] - r) / 16); a <= Math.floor((c[0] + r) / 16); a++) for (let b = Math.floor((c[1] - r + 320) / 16); b <= Math.floor((c[1] + r + 320) / 16); b++) { const k = key(a, b); if (!M.has(k)) M.set(k, []); M.get(k).push(o); } };
  for (const L of [...fixed, ...all]) put(LG, L, L.c, hyp(L.w, L.d) / 2 + 0.5);
  const cellOf = (M, u, v) => M.get(key(Math.floor(u / 16), Math.floor((v + 320) / 16))) || [];
  const lotAt = (u, v, pad = 0.4) => { for (const L of cellOf(LG, u, v)) { const x = u - L.c[0], y = v - L.c[1]; if (Math.abs(x * L.t[0] + y * L.t[1]) < L.w / 2 + pad && Math.abs(-x * L.t[1] + y * L.t[0]) < L.d / 2 + pad) return L; } return null; };
  const lotD = (u, v) => { let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const L of cellOf(LG, u + a * 9, v + b * 9)) m = Math.min(m, localD(L, u, v)); return m; };
  // 共牆：緊貼鄰棟的面不開窗；join＝同一排、同高同屋頂的鄰棟（屋頂連成一片）
  for (const L of lots) { L.mask = 0; L.join = 0; const at = (a, b) => [L.c[0] + L.t[0] * a - L.t[1] * b, L.c[1] + L.t[1] * a + L.t[0] * b]; for (const sd of [0, 1, 3]) { const [x, y] = [[-1, 0], [1, 0], [0, 0], [0, 1]][sd], P = [-0.3, 0.3].map((o) => at(x ? x * (L.w / 2 + 0.45) : o * L.w, y ? y * (L.d / 2 + 0.45) : o * L.d)), N = P.map((p) => cellOf(LG, p[0], p[1]).find((O) => O !== L && localD(O, p[0], p[1]) < 0.1)); if (N[0] && N[1]) { L.mask |= 1 << sd; if (N[0] === N[1] && N[0].run === L.run && N[0].d === L.d && N[0].ridge === L.ridge && Math.abs(N[0].h + N[0].g - L.h - L.g) < 0.03 && Math.abs((N[0].roof || 0) - L.roof) < 0.01) L.join |= 1 << sd; } }
    L.hide = 0; for (const [sd, x] of [[0, -1], [1, 1]]) if ((L.mask >> sd) & 1) { const p = at(x * (L.w / 2 + 0.45), 0), O = cellOf(LG, p[0], p[1]).find((q) => q !== L && localD(q, p[0], p[1]) < 0.1); if (O && O.run === L.run && O.type !== 'named' && O.d >= L.d - 0.01 && O.g + O.h >= L.g + L.h - 0.03 && Math.abs(O.g - L.g) < 1.8 && !O.flat && !L.flat) L.hide |= 1 << sd; } // 鄰棟同排、不比自己淺也不比自己矮：這面側牆整片看不到
    if (!L.mask && L.type === 'house') L.hip = rnd(L.gi, 5) < 0.35;
    const C = P0.cornersOf(L.c, L.t, L.w, L.d); L.u0 = Math.min(...C.map((p) => p[0])); L.u1 = Math.max(...C.map((p) => p[0])); L.v0 = Math.min(...C.map((p) => p[1])); L.v1 = Math.max(...C.map((p) => p[1])); }

  // ================================================================ 碰撞用的障礙：矮牆、花床、樹籬（可轉向長方形）、池、渠、柱狀物
  const rects = [], rect = (c, t, w, d, o = {}) => { const r = { c, t, w, d, ...o }; rects.push(r); put(OG, r, c, hyp(w, d) / 2 + 1); return r; };
  const wall = (a, b, th, o) => { const l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 0.3) return null; return rect([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] - a[0]) / l, (b[1] - a[1]) / l], l, th, o); };
  // ---- 後院：兩側界牆＋後牆
  const yards = D.yards.map((y) => { const L = lots[y.i], b = [-L.t[1], L.t[0]], at = (a, o) => [L.c[0] + L.t[0] * a + b[0] * o, L.c[1] + L.t[1] * a + b[1] * o], d0 = L.d / 2, d1 = d0 + y.D, w = L.w / 2, k = rnd(y.i, 9), kind = k < 0.4 ? 'veg' : k < 0.75 ? 'grass' : 'pave', h = 1.15 + 0.5 * rnd(L.run + 7, 3), o = { k: 'yard', h, plaster: rnd(L.run + 5, 4) < 0.6 };
    if (y.s[1]) wall(at(w - 0.1, d0), at(w - 0.1, d1), 0.22, o); if (y.s[0]) wall(at(-w + 0.1, d0), at(-w + 0.1, d1), 0.22, o); if (y.D > 2) wall(at(-w, d1 - 0.12), at(w, d1 - 0.12), 0.22, o); return { L, D: y.D, c: at(0, d0 + y.D / 2), t: L.t, w: L.w, d: y.D, kind }; });
  // ---- 主道花床：每兩戶門口之間一塊，門口留 2.2 m 通道；內側（|v| 10.7–12.3）是店前步道
  const beds = []; for (const sg of [-1, 1]) { const F = lots.filter((L) => Math.abs(L.front[1] - sg * D.main.ve) < 1.2 && Math.abs(L.out[1] + sg) < 0.01).sort((a, b) => a.c[0] - b.c[0]); const bed = (a, b) => { if (b - a < 1.5) return; for (let u = a; u <= b; u += 0.5) if (streetD(u, sg * 9.4, streets[0]) < 0.8 || inSq(u, sg * 9.4, 0.8) || canalD(u, sg * 9.4) < 1.6) return; const r = rect([(a + b) / 2, sg * 9.45], AX, b - a, 2.5, { k: 'bed', sg }); beds.push(r); };
    F.forEach((L, i) => { const n = F[i + 1], p = F[i - 1], u0 = L.c[0] - L.w / 2, u1 = L.c[0] + L.w / 2; if (!p || u0 - p.c[0] - p.w / 2 > 0.8) bed(u0 + 0.5, L.c[0] - 1.1); if (n && n.c[0] - n.w / 2 - u1 < 0.8) bed(L.c[0] + 1.1, n.c[0] - 1.1); else bed(L.c[0] + 1.1, u1 - 0.5); }); }
  // ---- 富人區：外圍石牆（四面有門）、中央庭園樹籬、噴水池
  const RI = D.rich, [gu0, gu1, gv0, gv1] = RI.garden, basin = { c: RI.basin.slice(0, 2), r: 4.2, y: G(RI.basin[0] + 4.2) + 0.12 };
  { const [a, , c, d] = RI.r, b = 110.4, CT = RI.court, gate = { s: [-150, -182], w: [], e: [97.4], n: [-168.3, -133] }, side = (p, q, th, g, half) => { const l = hyp(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / 0.25); let s = null; const flush = (e) => { if (s && hyp(e[0] - s[0], e[1] - s[1]) > 0.8) wall(s, e, th, { k: 'estate', h: (s[1] + e[1]) / 2 < CT[3] + 0.5 && (s[0] + e[0]) / 2 < CT[1] ? 2.3 : 1.25 }); s = null; }; /* 15 號的庭院牆較高，從街上看不進去 */ let prev = p; for (let i = 0; i <= n; i++) { const x = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n], along = p[0] === q[0] ? x[1] : x[0], ok = !g.some((m) => Math.abs(along - m) < half) && lotD(x[0], x[1]) > 0.15 && streetD(x[0], x[1]) > 0.3 && !inSq(x[0], x[1], 0.7); if (ok && !s) s = x; if (!ok) flush(prev); prev = x; } flush(q); };
    side([a, c], [a, d], 0.4, gate.s, 2.6); side([b, c], [b, d], 0.4, gate.n, 1.6); side([a, c], [b, c], 0.4, gate.w, 2); side([a, d], [b, d], 0.4, gate.e, 2); wall([CT[0] + 0.2, CT[3]], [CT[1] + 0.3, CT[3]], 0.4, { k: 'estate', h: 2.3 });
    for (const [p, q, m, k] of [[[gu0, gv0], [gu0, gv1], -150, 1], [[gu1, gv0], [gu1, gv1], -150, 1], [[gu0, gv0], [gu1, gv0], 84.5, 0], [[gu0, gv1], [gu1, gv1], 84.5, 0]]) { const cut = (x) => (k ? [p[0], x] : [x, p[1]]); wall(p, cut(m - 2), 0.7, { k: 'hedge', h: 0.85 }); wall(cut(m + 2), q, 0.7, { k: 'hedge', h: 0.85 }); } }
  // ---- 水邊
  const inWater = (u, v, pad = 0) => pools.some((q) => poolD(q, u, v) < pad) || hyp(u - basin.c[0], v - basin.c[1]) < basin.r + 0.4 + pad;
  // 門前跨渠石板：房門正前方遇到明渠的地方
  const slabs = []; for (const L of lots) for (const c of canals) for (let i = 1; i < c.P.length; i++) { const a = c.P[i - 1], b = c.P[i], x = b[0] - a[0], y = b[1] - a[1], dx = L.out[0], dy = L.out[1], den = dx * y - dy * x; if (Math.abs(den) < 0.3 * hyp(x, y)) continue; const ex = a[0] - L.front[0], ey = a[1] - L.front[1], s = (ex * y - ey * x) / den, t = (ex * dy - ey * dx) / den; if (s > 0 && s < 7 && t >= 0 && t < 1) { const l = hyp(x, y); if (!slabs.some((q) => hyp(q.c[0] - a[0] - x * t, q.c[1] - a[1] - y * t) < 2.4)) slabs.push({ c: [a[0] + x * t, a[1] + y * t], t: [x / l, y / l] }); } }
  const onSlab = (u, v) => slabs.some((q) => Math.abs((u - q.c[0]) * q.t[0] + (v - q.c[1]) * q.t[1]) < 0.72 && hyp(u - q.c[0], v - q.c[1]) < 2);

  // ================================================================ 樹、擺設、燈
  const R = mulberry(SEED26), rr = (a, b) => a + (b - a) * R(), trees = [], props = [], lamps = [];
  const tree = (u, v, h, cr, o = {}) => trees.push({ u, v, h, cr, tone: R(), g: G(u), lift: 0, r: 0.55, ...o }), treeOk = (u, v, gap, dl = 2.2) => lotD(u, v) > dl && streetD(u, v) > 0.9 && !inWater(u, v, 1.4) && canalD(u, v) > 2 && !trees.some((t) => hyp(t.u - u, t.v - v) < gap) && !inRect(u, v, D.m13, 2) && u > 5 && u < 246 && Math.abs(v) < 243;
  tree(204, -153.5, 13, 5.4, { lift: 0.5, r: 1.8, pit: true }); tree(203.4, 121.4, 11.5, 4.6, { lift: 0.5, r: 1.8, pit: true }); // 樹蔭廣場與工坊前各一棵大樹，讓開路中央
  for (const b of beds) if (b.w > 4) tree(b.c[0], b.c[1], 7.2 + 0.6 * R(), 2.15, { bed: true });
  const RM = [212, 216, -238, -198], greens = D.green.filter((g) => !(g.r[0] === RM[0] && g.r[2] === RM[2])); // 主蓄水池低側的草帶改成臨水鋪面（親水）
  for (const g of greens) { const [a, b, c, d] = g.r, n = Math.max(1, Math.round(((b - a) * (d - c)) / (g.n ? 95 : 60))); for (let i = 0, k = 0; i < n * 14 && k < n; i++) { const u = rr(a + 0.9, b - 0.9), v = rr(c + 0.9, d - 0.9); if (treeOk(u, v, 6) && !inSq(u, v, 0.5)) { tree(u, v, rr(6.4, 8.8), rr(2.1, 2.9)); k++; } } }
  for (const [u, v] of [[208, -243], [208, -229], [207.5, -216], [209, -194.5], [222, -193], [231, -191.5], [222, -244], [31, -37.2], [44, -37.2], [52.4, -62], [18, -62], [127, 14.6], [151.8, 14.6], [71.2, -14.6], [96.8, -14.6], [151.2, -134.6], [151.2, -109.4], [123.2, 163.4], [123.2, 188.6]]) if (treeOk(u, v, 5)) tree(u, v, rr(7, 9), rr(2.4, 3)); // 兩座蓄水池旁
  for (const su of [-1, 1]) for (const sv of [-1, 1]) { tree(84.5 + su * 8.6, -150 + sv * 12.5, 6.6, 2.2); tree(84.5 + su * 8.6, -150 + sv * 6.4, 4.8, 1.5); }
  for (const [u, v] of [[72.4, -175], [72.4, -189], [72.6, -129], [72.6, -109.5], [92.5, -109.8], [99.4, -169.4], [98.6, -131.6]]) if (treeOk(u, v, 3, 1.2)) tree(u, v, rr(6.4, 8), rr(1.9, 2.5));
  for (const y of yards) if (y.D >= 3.5 && y.kind !== 'pave' && R() < 0.42) { const a = (R() < 0.5 ? -1 : 1) * y.w * 0.22, o = y.D * 0.1; tree(y.c[0] + y.t[0] * a - y.t[1] * o, y.c[1] + y.t[1] * a + y.t[0] * o, rr(4.6, 5.8), rr(1.4, 1.9), { yard: true }); }
  for (let i = 0, k = 0; i < 5000 && k < 46; i++) { const u = rr(20, 236), v = rr(-232, 232); if (Math.abs(v) > 14 && treeOk(u, v, 7, 2.4) && streetD(u, v) > 3.5 && !inSq(u, v, 2) && !inRect(u, v, RI.r, 1) && !(D.front && inRect(u, v, [88, 96, -86, -76])) /* v0.5：12 號轉向後空出的屋後，不補樹——否則後面所有樹與街燈的亂數都會跟著位移 */ && !yards.some((y) => hyp(y.c[0] - u, y.c[1] - v) < 6) && ![...D.pub].some((r) => inRect(u, v, r, 1)) && !greens.some((g) => inRect(u, v, g.r, 1))) { tree(u, v, rr(5.6, 7.6), rr(1.9, 2.5)); k++; } } // 街區中間的共用地
  const P1 = (kind, u, v, rot = 0, r = 1.2, o = {}) => props.push({ kind, u, v, rot, r, g: G(u), ...o });
  P1('well', 109.6, -94.4, 0.3, 1.9); { const M = D.squares.find((q) => q.id === 'market').c; [[30, 0.5], [135, -0.8], [225, 0.8], [318, -0.6]].forEach(([a, rot], s) => P1('stall', M[0] + 11 * Math.cos(a / 57.2958), M[1] + 11 * Math.sin(a / 57.2958), rot, 0, { s })); }
  for (const [u, v, a] of [[213.4, -226, 1.57], [213.4, -218, 1.57], [213.4, -210, 1.57], [205.6, -147.2, 0.7], [207.2, -157, -0.5], [33, -39.4, 0], [38, -84.6, 0], [50.6, -56, 1.57], [50.6, -70, 1.57], [77.2, 170, 1.57], [77.2, 182, 1.57], [90, 190.6, 0], [102.6, 182, 1.57], [84.5, -157.4, 0], [84.5, -142.6, 0], [222, -14.6, 0.6], [222, 14.6, -0.6], [206, 127.6, 0.9], [30, 30.6, 0], [46, 30.6, 0], [46, -30.6, 0]]) if (lotD(u, v) > 0.9 && streetD(u, v, streets[0]) > 0.2 && canalD(u, v) > 1.9 && !inWater(u, v, 0.7)) P1('bench', u, v, a, 0.8);
  const lampAt = (u, v, o = {}) => { if (u > 246 || lotD(u, v) < 0.35 || canalD(u, v) < 1.25 || inWater(u, v, 0.4) || trees.some((t) => hyp(t.u - u, t.v - v) < 1.2) || props.some((p) => hyp(p.u - u, p.v - v) < 1.6) || lamps.some((l) => hyp(l.u - u, l.v - v) < 9) || inRect(u, v, D.m13)) return; lamps.push({ u, v, g: G(u), h: 3.3, ...o }); };
  beds.forEach((b) => { if (b.w > 4) lampAt(b.c[0] + b.w / 2 - 0.35, b.sg * 8.6, { h: 3.6, main: true }); }); // 主道：立在花床靠車道的角上
  for (const [u, v] of [[8, -30], [8, 30], [34, -31.4], [34, 31.4], [58.6, -31.4], [58.6, 31.4], [58, -10.5], [58, 10.5], [213.6, -222], [213.6, -206], [214, -236], [222, -196], [234, -194], [18.6, -46], [18.6, -78], [49.6, -46], [49.6, -78], [34, -84.4], [70.4, -152.9], [70.4, -147.1], [98.2, -150], [84.5, -169.2], [84.5, -130.8], [78, 162], [102.4, 162], [78, 190], [102.4, 190]]) lampAt(u, v);
  for (const q of D.squares) { const n = q.rad > 15 ? 7 : q.rad > 10 ? 6 : 4; for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * 6.2832, u = q.c[0] + (q.rad - 0.9) * Math.cos(a), v = q.c[1] + (q.rad - 0.9) * Math.sin(a); if (streetD(u, v, null) > -0.6) lampAt(u, v); } }
  for (const s of streets.slice(1)) { const P = resample(s.P, 1); let sd = 1; for (let i = 8; i < P.length - 4; i += Math.round(s.alley ? rr(26, 34) : rr(21, 30))) { const a = P[i - 1], b = P[i + 1], l = hyp(b[0] - a[0], b[1] - a[1]); for (const e of [sd, -sd]) { const u = P[i][0] - ((b[1] - a[1]) / l) * (s.h - 0.05) * e, v = P[i][1] + ((b[0] - a[0]) / l) * (s.h - 0.05) * e; if (inSq(u, v, -1) || streetD(u, v, s) < 0.1 || Math.abs(v) < 13) continue; const n = lamps.length; lampAt(u, v); if (lamps.length > n) break; } sd = -sd; } }
  const fronts = D.front || [], inFront = (u, v, m = 0) => fronts.some((q) => inRect(u, v, q.r, m)); // v0.5（M30）：8、12 號門前廣場——裡面不留樹、燈與擺設，四角外緣補燈
  if (fronts.length) { for (const A of [trees, lamps, props]) for (let i = A.length - 1; i >= 0; i--) if (inFront(A[i].u, A[i].v, 0.6)) A.splice(i, 1); for (const [u, v] of [[129.4, -66], [142.6, -66], [68.2, -85.2], [67.6, -60.7], [88.6, -60.9]]) lampAt(u, v); }
  for (const l of lamps) l.g = G(l.u);

  // ---------------------------------------------------------------- 柱狀障礙
  for (const p of [...props.filter((p) => p.r).map((p) => [p.u, p.v, p.r + 0.35]), ...props.filter((p) => p.kind === 'stall').flatMap((p) => [-0.8, 0.8].map((o) => [p.u + Math.cos(p.rot) * o, p.v + Math.sin(p.rot) * o, 1.55])), ...trees.map((t) => [t.u, t.v, t.r]), ...lamps.map((l) => [l.u, l.v, 0.32])]) put(OG, { p }, p, 4);
  const PAD = { bed: 0.22, yard: 0.3, estate: 0.3, hedge: 0.25 };
  const propAt = (u, v) => { if (u >= U1) return P0.propAt(u, v); for (const o of cellOf(OG, u, v)) { if (o.p) { if (hyp(u - o.p[0], v - o.p[1]) < o.p[2]) return true; continue; } const x = u - o.c[0], y = v - o.c[1], m = PAD[o.k]; if (Math.abs(x * o.t[0] + y * o.t[1]) < o.w / 2 + m && Math.abs(-x * o.t[1] + y * o.t[0]) < o.d / 2 + m) return true; } return inWater(u, v, 0.75) || (canalD(u, v) < 1.15 && !onSlab(u, v)); };

  // ================================================================ 小瀑布：主蓄水池由岩肩溢流口落下；東區公園由渠尾落進池
  const byId = (id) => pools.find((q) => q.id === id), falls = []; { const pk = byId('park'), c = canals.find((x) => { const e = x.P[x.P.length - 1]; return poolD(pk, e[0], e[1]) < 2.5; }); if (c) { const e = c.P[c.P.length - 1], p = c.P[c.P.length - 2], l = hyp(e[0] - p[0], e[1] - p[1]); falls.push({ c: e, t: [(e[0] - p[0]) / l, (e[1] - p[1]) / l], y1: c.y[c.y.length - 1] + 0.04, y0: pk.y + 0.02, w0: 0.5, w1: 0.8, out: 0.5 }); } }
  for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.6; falls.push({ c: [basin.c[0] + Math.cos(a) * 0.5, basin.c[1] + Math.sin(a) * 0.5], t: [Math.cos(a), Math.sin(a)], y1: basin.y + 1.62, y0: basin.y + 0.02, w0: 0.28, w1: 0.5, out: 0.2 }); }
  { const s = byId('second'), c = [(s.r[0] + s.r[1]) / 2, (s.r[2] + s.r[3]) / 2]; for (let k = 0; k < 5; k++) { const a = k * 1.2566; falls.push({ c: [c[0] + Math.cos(a) * 1.6, c[1] + Math.sin(a) * 1.6], t: [Math.cos(a), Math.sin(a)], y1: s.y + 2.98, y0: s.y + 0.02, w0: 0.3, w1: 0.55, out: 1 }); } }

  const areas = [...pools.map((q) => ({ n: q.id === 'main' ? '主蓄水池・親水廣場' : q.n, r: [q.r[0] - 8, q.r[1] + 4, q.r[2] - 8, q.r[3] + 8] })), ...greens.filter((g) => g.n), ...D.fore.map((q) => ({ n: `重要建築 ${q.no} 前庭`, r: q.r })), ...fronts.map((q) => ({ n: `重要建築 ${q.no} 門前`, r: q.r })), { n: '宅邸區', r: RI.r }];
  const nS = lots.filter((L) => L.kind === 'shop').length, P = { ...P0, plain: true, data: D, streets, nMain: streets.filter((s) => !s.alley).length, squares, areas, lots: all, plots: lots, fixed, trees, props: [...props, ...P0.props.filter((p) => p.u > U1)], lamps: [...lamps, ...P0.lamps.filter((l) => l.u > U1)], inSq, lotAt, propAt, lotD, streetD, lineD, canalD, poolD, inWater, pools, canals, slabs, basin, yards, beds, rects, falls, greens, mainPool: byId('main'), secondPool: byId('second'), missing: P0.missing };
  P.geoHook = (ctx) => buildPlain(ctx, P); P.waterMesh = () => waterMesh(P, W2);
  P.stat = { ...P0.stat, lots: all.length, plain: lots.length, cave: cave.length, shops: nS + cave.filter((L) => L.kind === 'shop').length, named: lots.filter((L) => L.type === 'named').length + cave.filter((L) => L.kind === 'named').length, alleys: streets.filter((s) => s.alley).length, thru: streets.filter((s) => s.alley).length, lamps: P.lamps.length, missing: P0.missing };
  P.stat26 = { plain: lots.length, named: lots.filter((L) => L.type === 'named').map((L) => ({ no: L.no, use: L.use, id: L.id, c: L.c.map((x) => Math.round(x * 10) / 10), w: L.w, d: L.d, h: L.h, size: L.size, fore: (D.fore.find((q) => q.no === L.no) || {}).r || null })).sort((a, b) => a.no - b.no), posts: lots.filter((L) => L.post).map((L) => ({ post: L.post, area: L.area, id: L.id, c: L.c.map((x) => Math.round(x * 10) / 10), w: L.w, d: L.d, type: L.type })), types: lots.reduce((o, L) => ({ ...o, [L.type]: (o[L.type] || 0) + 1 }), {}), runs: runs.size, trees: trees.length, lamps: lamps.length, beds: beds.length, yards: yards.length, walls: rects.length, canals: canals.map((c) => `${c.n} ${c.P.reduce((a, p, i) => a + (i ? hyp(p[0] - c.P[i - 1][0], p[1] - c.P[i - 1][1]) : 0), 0).toFixed(0)} m`), slabs: slabs.length };
  return P;
}
