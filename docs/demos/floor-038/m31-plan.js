// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 每棟屋的行業、空地、增建、門前小物與碰撞（純函式，不依賴 three，Node 可驗）。human_reviewed: false
// plan31(M10, W2)：M10＝installPlan 的結果。只讀 M24／M26 的地塊資料，不動排版、不動洞內；結果寫進 PLAN.n31（Map：建物 id → 一筆），並把新增障礙接到 PLAN.propAt 後面。
// 一筆 N 就是 m27 套件要的那份參數：外框、樓高、屋頂、共牆由和 m135-city 相同的式子算出（進城時會逐欄比對），另加 type／trade／ext／items／slate。遠近兩級都只讀這一筆。
// 改行業分布：THEMES 與 themeOf。改隱藏小店比例：HIDDEN。改門前留多寬：WALK。
import { planExt, rnOf, TRADES, TRADE_IDS } from './m27-spec.js';

export const HIDDEN = 0.04, WALK = 1.3; // 一般住宅改成隱藏小店的比例；門前擺東西後至少留下的通行寬（m）
export const THEMES = {
  main: { n: '城門與主道', t: ['inn', 'eat', 'trade', 'general'] }, market: { n: '市場廣場', t: ['eat', 'produce', 'bakery', 'general'] }, well: { n: '井亭廣場', t: ['pub', 'eat'] },
  water: { n: '蓄水池親水廣場', t: ['eat', 'bakery', 'pub', 'tailor'] }, cart: { n: '車馬斜街', t: ['trade', 'general'] }, works: { n: '工坊區與工匠斜街', t: ['smith', 'arms', 'armor'] },
  home: { n: '一般街坊', t: ['bakery', 'general', 'herb', 'tailor', 'produce', 'books'] }, cave: { n: '洞內', t: ['arms', 'smith', 'mining', 'books', 'herb'] },
}; // home 是推測：層主沒有指定一般街坊的主題，取日常生活用的店
const CRAFT = ['smith', 'arms', 'armor', 'mining', 'trade', 'general']; // 工坊外形的屋只抽做得成工坊的行業
const FIX = { rubbing: 'books', antique: 'general', inn2: 'inn', inn: 'inn', gear: 'arms', tavern: 'pub', restore: 'smith', craft1: 'smith', craft2: 'smith', craft3: 'mining', craft4: 'mining' }; // 既有指定店舖：行業由名稱決定，不抽
const LOOK = { rubbing: 'shop', antique: 'shop', inn2: 'shop', inn: 'shop', gear: 'shop', tavern: 'shop', restore: 'ind' }, IND = /^(ware|work|craft)/; // 與 m135-city 的 LOOK14、IND 相同
const hyp = Math.hypot, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// 門前小物（住宅的盆栽、長椅；店舖的貨物）：規則與 m27-near 原本的抽法相同，抽完由這裡檢查放不放得下
export function doorstep(N) {
  const { rn, r } = N, w = r[1] - r[0], L = [], has = (k) => N.ext.some((e) => e.k === k);
  if (N.cls === 'house') { const villa = N.type === 'villa', dw = villa ? 1.5 : 1.05; if (has('portico')) return L;
    for (let i = 0, n = 1 + Math.floor(rn(1080) * 3); i < n; i++) { const s = w / 2 + (i % 2 ? 1 : -1) * (dw / 2 + 0.62 + i * 0.25); if (s > 0.4 && s < w - 0.4) L.push({ k: 'pot', s, d: 0.33 + 0.1 * rn(1090 + i), i }); }
    if (rn(1083) < 0.4 && w > 6.4) L.push({ k: 'bench', s: w * (rn(1084) < 0.5 ? 0.14 : 0.86), d: 0.29 }); }
  else if (N.cls === 'shop') { const D = N.door, fr = has('front'), ab = N.ext.find((e) => e.k === 'aboard' && e.D < 2), free = [], main = N.type === 'main';
    for (let i = 0; i < 9; i++) { const x = 0.45 + ((w - 0.9) * i) / 8; if (Math.abs(x - D.s) > D.w / 2 + 0.5 && !(ab && Math.abs(x - ab.s) < 0.75) && !free.some((f) => Math.abs(f - x) < 0.95)) free.push(x); }
    free.forEach((s, i) => { if (rn(1014 + i) > 0.72) return; if (rn(1024 + i) < 0.3) L.push({ k: 'pot', s, d: main ? 0.3 : fr ? 0.72 : 0.42, i }); else L.push({ k: 'ware', s, d: main ? 0.32 : fr ? 0.75 : 0.45, i }); }); }
  return L;
}
const RAD = { pot: 0.24, ware: 0.34, bench: 0.62 }; // 佔地半徑（長椅取半長）

export function plan31(M10, W2, { stone = true } = {}) { // stone：M30 石紋有沒有開（影響矮屋補窗的方式）
  const P = M10.PLAN, plain = !!P.plain, { cityFloor } = W2, t0 = Date.now(), map = new Map(), M13R = [166, 229, 134, 230], inR = (u, v, r, m = 0) => u > r[0] - m && u < r[1] + m && v > r[2] - m && v < r[3] + m;
  // ---------------------------------------------------------------- 1 每棟的外形參數（與 m135-city 建清單時同式）
  const S = M10.SOL.filter((s) => s.lot && ['house', 'shop', 'named'].includes(s.kind) && s.lot.type !== 'named' && !s.lot.m28); // lot.m28：留給 M32，標了就不歸這裡管（公會據點換成正式模型時用）
  for (const s of S) { const L = s.lot, base = s.kind === 'house' ? 'house' : s.kind === 'shop' ? 'shop' : IND.test(s.id) ? 'ind' : 'civic', cls = LOOK[s.id] || base; if (cls === 'civic') continue; const rn = rnOf(s.id), cave = s.tier !== null;
    map.set(s.id, { id: s.id, L, rn, s: { id: s.id, h: s.h, roof: s.roof, lot: { c: L.c, t: L.t, w: L.w, d: L.d, type: L.type || '', snug: !!L.snug, mask: L.mask, join: L.snug ? L.join : 0, hide: L.snug ? L.hide || 0 : 0 } }, cls, cave, r: [-L.w / 2, L.w / 2, -L.d / 2, L.d / 2], mask: L.mask, g: s.g, top: s.g + s.h, side: 2, type: L.type || (cls === 'shop' ? 'shop' : cls === 'ind' ? 'work' : 'house'),
      terrace: base === 'house' && !!L.terrace, hip: L.hip !== undefined ? L.hip : rn(12) < 0.45, balc: rn(13) < 0.35, flat: L.flat !== undefined ? L.flat : rn(6) < 0.5, ax: L.ridge ? (L.ridge === 'u' ? 'u' : 'v') : L.w >= L.d ? 'u' : 'v', join: L.snug ? L.join : 0, snug: !!L.snug, slate: rn(906) < 0.14, hidden: false, k30: stone ? {} : null }); }
  const ALL = [...map.values()];

  // ---------------------------------------------------------------- 2 查詢：地塊格、地面、障礙
  const LG = new Map(), key = (a, b) => a * 256 + b, cell = (u, v) => key(Math.floor(u / 12), Math.floor((v + 320) / 12)); for (const L of [...P.lots, ...P.fixed]) { const r = hyp(L.w, L.d) / 2 + 0.6; for (let a = Math.floor((L.c[0] - r) / 12); a <= Math.floor((L.c[0] + r) / 12); a++) for (let b = Math.floor((L.c[1] - r + 320) / 12); b <= Math.floor((L.c[1] + r + 320) / 12); b++) { const k = key(a, b); if (!LG.has(k)) LG.set(k, []); LG.get(k).push(L); } }
  const lotHit = (u, v, me, pad = 0) => { for (const L of LG.get(cell(u, v)) || []) if (L !== me && P.localD(L, u, v) < pad) return L; return null; }, prop0 = P.propAt;
  const at = (N, a, b) => [N.L.c[0] + N.L.t[0] * a - N.L.t[1] * b, N.L.c[1] + N.L.t[1] * a + N.L.t[0] * b], gy = (u, v) => (u < 250 ? cityFloor(u) : P.ground(u, v));
  const wpt = (N, sd, s, d) => { const r = N.r; return sd === 2 ? at(N, r[0] + s, r[2] - d) : sd === 3 ? at(N, r[0] + s, r[3] + d) : at(N, sd ? r[1] + d : r[0] - d, r[2] + s); };
  const OB = new Map(), solids = []; // 新增障礙（可轉向長方形；圓用半徑）
  const put = (o, r) => { solids.push(o); for (let a = Math.floor((o.c[0] - r) / 12); a <= Math.floor((o.c[0] + r) / 12); a++) for (let b = Math.floor((o.c[1] - r + 320) / 12); b <= Math.floor((o.c[1] + r + 320) / 12); b++) { const k = key(a, b); if (!OB.has(k)) OB.set(k, []); OB.get(k).push(o); } };
  const hit31 = (u, v, pad = 0) => { for (const o of OB.get(cell(u, v)) || []) { const x = u - o.c[0], y = v - o.c[1]; if (o.r !== undefined ? hyp(x, y) < o.r + pad : Math.abs(x * o.t[0] + y * o.t[1]) < o.w / 2 + pad && Math.abs(-x * o.t[1] + y * o.t[0]) < o.d / 2 + pad) return o; } return null; };
  const blocked = (N, u, v) => { if (u < 4 || Math.abs(v) > 246) return true; if (u < 250) { if (inR(u, v, M13R)) return true; } else { if (Math.abs(v) > P.half(Math.min(u, P.UB)) || u > P.UB || Math.abs(P.ground(u, v) - N.g) > 0.05) return true; } return !!lotHit(u, v, N.L, 0.05) || prop0(u, v) || !!hit31(u, v); };
  const free = (N, sd, s, max, st = 0.25) => { for (let d = 0.15; d <= max; d += st) { const q = wpt(N, sd, s, d); if (blocked(N, q[0], q[1])) return d - st; } return max; };
  const span = (N, sd, a, b, max, road = false) => { let m = max; const n = Math.max(1, Math.ceil((b - a) / 1.6)); for (let i = 0; i <= n && m > 0; i++) { const s = a + ((b - a) * i) / n; m = Math.min(m, free(N, sd, s, m)); if (road && plain) for (let d = 0.2; d <= m; d += 0.4) { const q = wpt(N, sd, s, d); if (q[0] < 250 && (P.streetD(q[0], q[1]) < 0.15 || P.inSq(q[0], q[1], 0.2))) { m = d - 0.4; break; } } } return Math.max(0, m); };
  const slope = (N, sd, d) => { let m = 0; const ln = sd < 2 ? N.L.d : N.L.w; for (const s of [0, ln / 2, ln]) { const q = wpt(N, sd, s, d); m = Math.max(m, Math.abs(gy(q[0], q[1]) - N.g)); } return m; };

  // ---------------------------------------------------------------- 3 隱藏小店：巷內的一般住宅抽 4%，優先巷口，彼此至少隔 22 m
  const clearJoin = (N) => { const L = N.L; for (const [sd, bit] of [[0, 1], [1, 2]]) { const q = wpt(N, sd, N.L.d / 2, 0.45), O = lotHit(q[0], q[1], L, 0.1), M = O && map.get(O.id); if (M) for (const [e, b2] of [[0, 1], [1, 2]]) { const p = wpt(M, e, M.L.d / 2, 0.45); if (P.localD(L, p[0], p[1]) < 0.1) { M.join &= ~b2; M.s.lot.join = M.join; } } void bit; } N.join = N.s.lot.join = 0; }; // 改成店舖後出簷不同，和鄰棟的山牆各自畫
  const joinFix = []; for (const cave of [false, true]) { const H = ALL.filter((N) => N.cls === 'house' && N.cave === cave), C = H.filter((N) => !N.L.post && N.L.w >= 4.8 && N.s.h >= 5.4 && N.s.h < 7.6 && (cave ? N.L.tag === 'lane' && !N.L.row : plain ? ['lane', 'house', 'row'].includes(N.type) : N.L.tag === 'alley' || N.L.tag === 'street')), out = [];
    const score = (N) => { let k = N.rn(3110); if (!cave && plain) { const st = P.streets.find((s) => s.name === N.L.st), F = N.L.front; if (!st || !st.alley) k += 0.9; let m = 99; for (const s of P.streets) if (s !== st && F[0] > s.bb[0] && F[0] < s.bb[1] && F[1] > s.bb[2] && F[1] < s.bb[3]) m = Math.min(m, P.lineD(F[0], F[1], s.P) - s.h); if (m > 12) k += 0.45; if (N.type === 'row') k += 0.2; } return k; };
    const T = C.map((N) => [score(N), N]).sort((a, b) => a[0] - b[0] || (a[1].id < b[1].id ? -1 : 1)), want = Math.round(H.length * HIDDEN); for (const [, N] of T) { if (out.length >= want) break; if (out.some((O) => hyp(O.L.c[0] - N.L.c[0], O.L.c[1] - N.L.c[1]) < 22)) continue; const F = Math.min(...[0.3, 0.5, 0.7].map((t) => free(N, 2, N.L.w * t, 3))); if (F < 2.2) continue; out.push(N); }
    for (const N of out) { N.hidden = true; N.cls = 'shop'; N.type = 'shop'; N.flat = !!N.terrace; N.terrace = false; N.L.hidden31 = true; if (N.flat) N.L.flat31 = true; joinFix.push(N); } }
  for (const N of joinFix) if (N.snug) clearJoin(N);

  // ---------------------------------------------------------------- 4 行業：70% 依街區主題、30% 主題以外隨機；同一排相鄰兩家不同業
  const rectD = (u, v, r) => hyp(Math.max(r[0] - u, 0, u - r[1]), Math.max(r[2] - v, 0, v - r[3]));
  const themeOf = (N) => { if (N.cave) return 'cave'; const [u, v] = N.L.front, st = N.L.st || '', sq = (id, m) => { const q = P.squares.find((s) => s.id === id); return q && q.c && hyp(u - q.c[0], v - q.c[1]) < q.rad + m; };
    if (N.type === 'work' || N.cls === 'ind' || /工匠|工坊/.test(st) || sq('works', 16) || rectD(u, v, M13R) < 16) return 'works'; if (N.type === 'main' || (!plain && N.L.tag === 'main')) return 'main'; if (/車馬|東橫/.test(st)) return 'cart'; if (sq('market', 24)) return 'market'; if (sq('well', 26)) return 'well'; if (rectD(u, v, [5, 61, -33, 33]) < 14) return 'main';
    if (plain ? rectD(u, v, P.mainPool.r) < 34 || rectD(u, v, P.secondPool.r) < 12 : false) return 'water'; return 'home'; };
  const biz = ALL.filter((N) => N.cls !== 'house').sort((a, b) => (a.L.run ?? 0) - (b.L.run ?? 0) || (a.id < b.id ? -1 : 1)), stat = { shops: 0, hidden: 0, works: 0, fixed: 0, theme: 0, random: 0, byTheme: {}, byTrade: {} }; let pv = null;
  // 每個街區自己配額：依亂數排序後前 70% 走主題，比例才不會因為某區店少而偏掉
  const G = {}; for (const N of biz) { if (FIX[N.id]) continue; const k = N.theme = themeOf(N); (G[k] ||= []).push(N); } for (const L of Object.values(G)) [...L].sort((a, b) => a.rn(3101) - b.rn(3101) || (a.id < b.id ? -1 : 1)).forEach((N, i) => { N.themed = i < Math.round(L.length * 0.7); });
  for (const N of biz) { if (FIX[N.id]) { N.trade = FIX[N.id]; N.theme = 'fixed'; stat.fixed++; } else { const th = THEMES[N.theme].t, set = N.themed ? th : (N.cls === 'ind' ? CRAFT : TRADE_IDS).filter((k) => !th.includes(k)), nb = pv && pv.L.run !== undefined && pv.L.run === N.L.run && hyp(pv.L.c[0] - N.L.c[0], pv.L.c[1] - N.L.c[1]) < 16 ? pv.trade : null, S2 = set.length > 1 && nb ? set.filter((k) => k !== nb) : set; N.trade = S2[Math.floor(N.rn(3102) * S2.length) % S2.length]; N.themed ? stat.theme++ : stat.random++; }
    if (!TRADES[N.trade]) throw new Error(`M31：沒有行業 ${N.trade}`); N.L.trade = N.trade; N.L.theme = N.theme; if (N.cls === 'ind') stat.works++; else stat.shops++; if (N.hidden) stat.hidden++; const q = (stat.byTheme[N.theme] ||= { n: 0, theme: 0, trades: {} }); q.n++; if (N.themed) q.theme++; q.trades[N.trade] = (q.trades[N.trade] || 0) + 1; stat.byTrade[N.trade] = (stat.byTrade[N.trade] || 0) + 1; pv = N; }

  // ---------------------------------------------------------------- 5 四周空地 → 增建 → 門前小物 → 碰撞
  const yard = new Set((P.yards || []).map((y) => y.L)), drop = {}, no = (k) => { drop[k] = (drop[k] || 0) + 1; }, ext = {}, items = {};
  function foot(N, e) { // 一件增建或小物在地上佔的範圍（長方形或圓）；懸在頭頂以上的沒有
    const { t: T, w, d } = N.L, rect = (sd, s0, s1, d0, d1) => ({ c: wpt(N, sd, (s0 + s1) / 2, (d0 + d1) / 2), t: sd < 2 ? [-T[1], T[0]] : T, w: s1 - s0, d: d1 - d0, k: e.k, id: N.id }), disc = (s, o, r, k = e.k) => ({ c: wpt(N, 2, s, o), r, k, id: N.id }), a = e.s - e.w / 2, b = e.s + e.w / 2;
    switch (e.k) { case 'pot': return [disc(e.s, e.d, 0.2)]; case 'ware': return [disc(e.s, e.d, 0.28)]; case 'bench': return [rect(2, e.s - 0.6, e.s + 0.6, 0.1, 0.48)]; case 'aboard': return [disc(e.s, e.D, 0.34)]; case 'annex': return [rect(3, a, b, 0, e.D)]; case 'front': return [rect(2, a, b, 0, e.D)]; case 'shed': return [rect(2, a, b, 0, e.D - 0.35)];
      case 'stair': { const n = Math.round((e.y - N.g) / 0.185), k = Math.min(0.27, (d + 0.6 - e.s - 0.62) / n); return [rect(e.sd, e.s - 0.62, e.s + 0.62 + n * k, 0, 1.05)]; }
      case 'piles': { const sh = N.ext.find((x) => x.k === 'shed'); return [0.75, w - 0.75].filter((x) => !sh || Math.abs(x - sh.s) > sh.w / 2 + 0.6).map((x) => rect(2, x - 0.5, x + 0.5, 0.1, 0.75)); }
      case 'portico': { const n = Math.max(4, Math.round(e.w / 2.1) + 1); return Array.from({ length: n }, (_, i) => disc(w / 2 - e.w / 2 + 0.3 + ((e.w - 0.6) * i) / (n - 1), e.D - 0.3, 0.26, 'column')); }
      case 'garden': throw new Error('M31：城內不使用前庭（外圍沒有留圍牆的空地）'); default: return []; } }
  const slide = new Set(); // 導覽折線擦過的房屋：走的人會貼著牆滑過去，牆邊不放任何東西
  const KG = new Map(), keep =(u, v, id) => { const k = cell(u, v); if (!KG.has(k)) KG.set(k, []); KG.get(k).push([u, v, id]); }; // 一定要留空的點：街道與小路中線、導覽路線、每戶門前
  for (const s of [...P.streets, ...P.lanes]) for (const p of P.resample(s.P, 0.7)) keep(p[0], p[1], ''); for (const t of M10.planTours) { const R = t.pts.map((p) => W2.toC(p[0], p[1])); for (const p of P.resample(R, 0.7)) { keep(p[0], p[1], ''); const L = lotHit(p[0], p[1], null, 0.45); if (L) slide.add(L); } } for (const L of P.lots) for (const o of [0.9, 1.5]) keep(L.front[0] + L.out[0] * o, L.front[1] + L.out[1] * o, L.id);
  const near2 = (o, u, v) => { const x = u - o.c[0], y = v - o.c[1]; return o.r !== undefined ? hyp(x, y) - o.r : hyp(Math.max(0, Math.abs(x * o.t[0] + y * o.t[1]) - o.w / 2), Math.max(0, Math.abs(-x * o.t[1] + y * o.t[0]) - o.d / 2)); };
  function roomy(N, o, main) { // 離必留點至少 0.7 m；四周（自己牆邊那一條除外）到下一個障礙至少 1.5 m，不會把縫隙塞住
    if (slide.has(N.L)) return false; const R = (o.r ?? hyp(o.w, o.d) / 2) + 0.6; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of KG.get(cell(o.c[0] + a * Math.min(12, R + 6), o.c[1] + b * Math.min(12, R + 6))) || []) if (q[2] !== N.id && near2(o, q[0], q[1]) < 0.7) return false; if (main) return true;
    const front = !['annex', 'stair'].includes(o.k), hw = o.r ?? o.w / 2, hd = o.r ?? o.d / 2, t = o.t || N.L.t; for (const m of [0.4, 0.8, 1.2, 1.5]) { const nx = Math.max(1, Math.ceil((hw * 2) / 0.7)), ny = Math.max(1, Math.ceil((hd * 2) / 0.7)), P1 = []; for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) P1.push([-hw + (2 * hw * i) / nx, s * (hd + m)]); for (let i = 0; i <= ny; i++) for (const s of [-1, 1]) P1.push([s * (hw + m), -hd + (2 * hd * i) / ny]); for (const s of [-1, 1]) for (const z of [-1, 1]) P1.push([s * (hw + m * 0.7), z * (hd + m * 0.7)], [s * (hw + m), z * (hd + m * 0.4)], [s * (hw + m * 0.4), z * (hd + m)]);
      for (const [a, b] of P1) { const u = o.c[0] + t[0] * a - t[1] * b, v = o.c[1] + t[1] * a + t[0] * b, x = u - N.L.c[0], y = v - N.L.c[1], fa = -(-x * N.L.t[1] + y * N.L.t[0]) - N.L.d / 2; if (P.localD(N.L, u, v) < 0.45 || (front && fa < 0.9)) continue; if (blocked(N, u, v)) return false; } } return true; }
  for (const N of ALL) { const { L } = N, w = L.w, d = L.d, shop = N.cls === 'shop', main = N.type === 'main', M = N.mask;
    const front = span(N, 2, 0.2, w - 0.2, N.type === 'villa' ? 5.5 : 5), back = shop || (M & 8) ? 0 : span(N, 3, 0, w, 4.5, true), side = (sd) => (N.cls !== 'house' || (M >> sd) & 1 ? 0 : span(N, sd, 0, d + 0.9, 2.6, true));
    const room = N.room = { front: N.cls === 'house' ? (N.type === 'villa' ? Math.min(4.4, front - WALK) : front >= 1.7 ? 1 : 0) : shop ? (main ? 1.2 : Math.max(0, front - 1.55 - WALK + 1.1)) : Math.max(0, front - WALK), back: yard.has(L) ? back : back >= 4.1 ? 3 : 0, left: side(0) >= 2.4 && slope(N, 0, 0.5) < 0.6 ? 1.2 : 0, right: side(1) >= 2.4 && slope(N, 1, 0.5) < 0.6 ? 1.2 : 0 };
    if (slope(N, 3, 1.2) > 0.42) room.back = 0; N.ext = planExt(N, room);
    N.ext = N.ext.filter((e) => { if (e.k === 'sign' && free(N, 2, clamp(e.s, 0.2, w - 0.2), 2) < 1.4) { no('sign'); return false; }
      if ((e.k === 'shed' || e.k === 'portico') && plain && !N.cave) { const s0 = e.k === 'shed' ? e.s : w / 2, D = e.k === 'shed' ? e.D - 0.35 : e.D; for (const s of [s0 - e.w / 2, s0, s0 + e.w / 2]) { const q = wpt(N, 2, s, D); if (P.streetD(q[0], q[1]) < 0) { no(e.k); return false; } } } return true; }); // 落地的增建不佔車道；掛牌、門簷、凸窗在 2.6 m 以上才懸出
    if (main) { const e = N.ext.find((q) => q.k === 'aboard'); if (e) { e.s = w / 2 + (N.rn(935) < 0.5 ? -0.58 : 0.58); e.D = 2.8; e.rot = 1.5708 + 0.3 * (N.rn(936) - 0.5); const q = wpt(N, 2, e.s, e.D); if ([[0, 0], [0.28, 0], [-0.28, 0], [0, 0.34], [0, -0.34]].some(([a, b]) => { const p = wpt(N, 2, e.s + a, e.D + b); return blocked(N, p[0], p[1]); }) || blocked(N, q[0], q[1])) { N.ext.splice(N.ext.indexOf(e), 1); no('aboard'); } } } // 主道：立牌放在兩塊花床之間的通道，不佔店前 1.6 m 步道
    N.items = doorstep(N).filter((e) => { const R = RAD[e.k], S1 = e.k === 'bench' ? [-R, 0, R] : [-R, R]; for (const s of S1) for (const o of e.k === 'bench' ? [0.2] : [-R + 0.06, R]) { const q = wpt(N, 2, e.s + s, e.d + o); if (blocked(N, q[0], q[1])) { no(e.k); return false; } } if (!main && free(N, 2, clamp(e.s, 0.1, w - 0.1), 3) - e.d - R < WALK) { no(e.k); return false; } return true; });
    N.ext = N.ext.filter((e) => { if (e.k === 'front' || foot(N, e).every((o) => roomy(N, o, main))) return true; no(e.k); return false; }); N.items = N.items.filter((e) => { if (foot(N, e).every((o) => roomy(N, o, main))) return true; no(e.k); return false; });
    for (const [A, C] of [[N.items, items], [N.ext, ext]]) for (const e of A) { C[e.k] = (C[e.k] || 0) + 1; for (const o of foot(N, e)) put(o, (o.r ?? hyp(o.w, o.d) / 2) + 0.7); } // 店面櫥窗只凸出 34 cm，落在人碰牆就停住的範圍內，不檢查
    if (L.c[0] < 250 && Math.abs(L.t[1]) + Math.abs(L.t[0]) > 0) { const E = [at(N, -w / 2 - 3, -d / 2 - 4), at(N, w / 2 + 3, -d / 2 - 4), at(N, w / 2 + 3, d / 2 + 5), at(N, -w / 2 - 3, d / 2 + 5)].map((q) => q[0]), u0 = Math.floor(Math.min(...E)), u1 = Math.ceil(Math.max(...E)); N.gy = { u0, y: Array.from({ length: u1 - u0 + 1 }, (_, i) => +(cityFloor(clamp(u0 + i, 0, 250)) - N.g).toFixed(4)) }; } else N.gy = null; } // gy：門前地面和屋基的高差（平原是斜坡），小物跟著地面走
  let slot = 0; for (const N of ALL) N.hid = ++slot; if (slot > 4095) throw new Error('M31：棟數超過狀態貼圖容量');
  const PAD31 = 0.2; P.n31 = map; P.solids31 = solids; P.hit31 = hit31; P.off31 = () => { P.propAt = prop0; }; P.propAt = (u, v) => prop0(u, v) || !!hit31(u, v, PAD31);
  Object.assign(stat, { n: ALL.length, plain: ALL.filter((N) => !N.cave).length, cave: ALL.filter((N) => N.cave).length, slate: ALL.filter((N) => N.slate && !N.terrace && !(N.cls === 'shop' && N.flat)).length, themeShare: +(stat.theme / Math.max(1, stat.theme + stat.random)).toFixed(3), ext, items, dropped: drop, solids: solids.length, planMs: Date.now() - t0 });
  P.stat31 = stat; return stat;
}
