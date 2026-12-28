// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M27 近景房屋套件：參數（純函式，不需 three）。human_reviewed: false
// 一棟屋＝一筆 B，欄位與 m135-city.js 交給 m25-houses.js 的完全相同（外框、樓高、屋頂、色彩、共牆遮罩、亂數 rn）。
// 同一筆 B 交給 m25-houses 得到「m25 級」，交給 m27-near 得到「近景級」，兩級的外形因此只有一個來源。
// B.ext 是 m25 目前不會畫的增建（老虎窗、木造凸窗、外樓梯、後屋、煙囪爐間、門廊、庭園…）；遠近兩級都由 m27-near 的同一個函式畫。
import { TRADES, TRADE_IDS } from './m27-signs.js';
import { lowRow, skin30, soft30 } from './m30-stone.js';
export { TRADES, TRADE_IDS };
export const OPT = { old: false }; // 檢視頁 stone=0 時設 true：makeB 全部沿用 M30 以前的石牆與窗排
export const TYPES = {
  house: { name: '一般住宅', w: [4.5, 11.5], d: [6.5, 10.5], def: [8.5, 9.5], fl: 2 },
  row: { name: '連棟長屋', w: [4.5, 6], d: [7, 10], def: [5.5, 8.5], fl: 2 },
  lane: { name: '巷屋（一般住宅的小型）', w: [4.5, 8.5], d: [6, 8], def: [6.5, 8], fl: 2 },
  shop: { name: '店舖', w: [4.5, 8.5], d: [8, 12], def: [7.5, 10], fl: 2 },
  main: { name: '主道街屋', w: [4.5, 9], d: [9, 13], def: [8.5, 11], fl: 3 },
  work: { name: '工坊', w: [4.5, 12.5], d: [10, 12], def: [11, 11], fl: 1 },
  villa: { name: '富人宅邸', w: [18, 30], d: [11, 15], def: [20, 12], fl: 2 },
}; // w、d 範圍＝M24_CITY_PLAN_03.lots.json 實際出現的最小與最大值
export const WALLS = { auto: '依種子', plaster: '全灰泥', mix: '石基灰泥', stone: '石牆' }, ROOFS27 = { auto: '依種子', gu: '山牆頂（屋脊沿街）', gv: '山牆頂（山牆朝街）', hip: '四坡頂', flat: '平頂／露台' };

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const hex = (h) => { const v = parseInt(h.slice(1), 16); return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; };
const rgb = (h) => { const [r, g, b] = hex(h); return { r, g, b }; }, mulC = (c, k) => ({ r: c.r * k, g: c.g * k, b: c.b * k });
// 色票與 m135-city.js 相同（那邊沒有匯出，所以照抄；改色票時兩邊要一起改）
const WALL_N = ['#f4ecdc', '#efe3c6', '#f6efe2', '#f1e3b4', '#f0dcae'].map(rgb), WALL_P = ['#e9c98a', '#ecc7a4', '#e6b196', '#dfe6d2', '#e2d4e4', '#d9e4ea', '#f3d9b8'].map(rgb), WALL_S = ['#e9b872', '#e39a7b', '#cfd8b4', '#c9dbe6', '#f1d48a', '#e8c1b0'].map(rgb), WALL_I = ['#e0c9a0', '#d8b890', '#e6d5b0'].map(rgb);
const ROOFS = ['#c56f47', '#b9623a', '#cf8256', '#ad5c3c', '#d0895c'].map(rgb), SLATE = ['#8f8a80', '#7f8284', '#9a9080'].map(rgb), TRIMS = ['#2f6fb0', '#3f7a52', '#8a2f2a', '#2c8a8a', '#c99a2e', '#6a5a8c'].map(rgb);

export const rnOf = (id) => { let h = 7; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 99991; return (k) => { const x = Math.sin(h * 1.3717 + k * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }; };

// p.trade＝行業 id（店舖與工坊；見 m27-signs.TRADES）；不給就依種子
// p：{ type, w, d, floors, seed, wall, roof, slate, at:[x,z], t:[1,0], g, mask, join, hide, snug, room:{front,back,left,right}, h, rh, ridge, ext }
export function makeB(p) {
  const T = TYPES[p.type] || TYPES.house, type = TYPES[p.type] ? p.type : 'house', id = p.id || `k${type}${p.seed}`, rn0 = rnOf(id), fl = p.floors || T.fl, cls = type === 'shop' || type === 'main' ? 'shop' : type === 'work' ? 'ind' : 'house', a = rn0(901), b = rn0(902), pick = (L, k) => L[Math.floor(rn0(k) * L.length) % L.length];
  const wt = { stone: 0.1, mix: 0.3, plaster: 0.7 }[p.wall], rn = wt === undefined ? rn0 : (k) => (k === 52 ? wt : rn0(k)); // m25 用 rn(52) 決定牆面類型
  const h = p.h ?? (type === 'villa' ? 1.6 + 2.9 * fl + 0.6 * a : type === 'main' ? 0.5 + 2.9 * fl : type === 'shop' ? 3.3 + 2.9 * (fl - 1) + 0.5 * a : type === 'work' ? 5.6 + 0.9 * a + 2.9 * (fl - 1) : 3.25 + 2.9 * (fl - 1) + 0.7 * a); // 高度規則取自 m26-plan；兩層住宅取 ≥6.15 m，低於 6.0 m 時 m25 的第二排窗會消失
  const roof = p.rh ?? (type === 'villa' ? 3 : type === 'main' ? 2.4 : type === 'work' ? 2.2 : 1.8 + 0.5 * b), R = p.roof || 'auto', flat = R === 'flat' || (R === 'auto' && type === 'shop' && rn0(903) < 0.25);
  const snug = !!p.snug, mask = p.mask || 0, ridge = p.ridge || (R === 'gv' ? 'v' : R === 'gu' ? 'u' : type === 'row' || type === 'main' || cls === 'shop' ? 'u' : rn0(904) < 0.68 ? 'u' : 'v'), hip = R === 'hip' || (R === 'auto' && (type === 'villa' || (!snug && type === 'house' && rn0(905) < 0.22)));
  const slate = p.slate ?? rn0(906) < 0.14, rc = mulC(slate ? pick(SLATE, 3) : pick(ROOFS, 3), 0.9 + 0.2 * rn0(4)), wall = cls === 'shop' ? pick(WALL_S, 2) : cls === 'ind' ? pick(WALL_I, 2) : type !== 'villa' && rn0(1) < 0.26 ? pick(WALL_P, 2) : pick(WALL_N, 2);
  const g = p.g || 0, lot = { c: p.at || [0, 0], t: p.t || [1, 0], w: p.w, d: p.d, type, snug, mask, join: p.join || 0, hide: p.hide || 0 };
  const B = { id, type, s: { id, h, roof, lot }, cls, look: null, lit: 0.12, rn, r: [-p.w / 2, p.w / 2, -p.d / 2, p.d / 2], mask, g, top: g + h, side: 2, cave: false, wall, roof: rc, roofD: mulC(rc, 0.8), trim: pick(TRIMS, 5), terrace: cls === 'house' && flat, hip, balc: rn0(13) < 0.35, flat, ax: ridge, join: p.join || 0, snug, m13: false, slate, rng: [null, null, null], ext: [] };
  if (!(p.old ?? OPT.old)) { if (cls === 'shop') B.wall = soft30(B.wall); B.k30 = skin30(B, { alley: type === 'lane', lock: wt !== undefined, main: 110, ...p.skin }); } // M30：石種、髒污與補窗；p.old＝沿用舊石牆。接進城時改用 m135-city 算好的 k30（同一個 skin30）
  if (cls !== 'house') { const L = cls === 'ind' ? ['smith', 'smith', 'mining', 'arms', 'armor'] : TRADE_IDS; B.trade = TRADES[p.trade] ? p.trade : L[Math.floor(rn0(907) * L.length) % L.length]; }
  B.room = Object.assign({ front: 1.2, back: 3, left: 0, right: 0 }, p.room); if (p.ext !== false) B.ext = planExt(B, B.room);
  return B;
}

// 視窗列：與 m25-houses 的 wins()／rows 同一算法（遠近兩級的窗位由此保證一致）
export const slots = (ln, pitch) => { const n = Math.floor((ln - 0.8) / pitch); return n < 1 ? [] : Array.from({ length: n }, (_, i) => (ln - (n - 1) * pitch) / 2 + i * pitch); };
export const rowsOf = (B) => { const o = []; for (let y = B.g + 1.2; y + 1.9 < B.top; y += 2.9) o.push(y); return o; };
export const shopOf = (B) => { const fl = B.r[1] - B.r[0], n = Math.max(1, Math.floor(fl / 3.3)), pitch = fl / n, ys = Math.min(2, B.s.h - 2), aw = Math.min(2.3, pitch - 0.8), tt = B.flat ? B.top + 0.6 : B.top; return { fl, n, pitch, ys, aw, tt, ya: Math.min(B.g + ys + aw / 2 + 0.25, tt - 0.5), yT: Math.min(B.g + ys + aw / 2 + 0.2, tt - 0.31) }; };

// 店舖的門：寬 ≥1.2 m。多開間時佔一整個拱（1.4 m 雙扇＋側窗），單開間時靠一側；front＝木作櫥窗店面
export const doorOf = (B, front) => { const S = shopOf(B), { rn } = B, v = rn(1021); if (front) { const w = S.fl - 0.7, x = v < 0.36 ? 0.85 : v < 0.72 ? w - 0.85 : w / 2; return { front: true, bay: -1, s: 0.35 + x, w: 1.3, h: 2.25 }; } if (S.n > 1) { const bay = Math.floor(v * S.n) % S.n; return { front: false, bay, s: S.pitch * (bay + 0.5), w: 1.4, h: 2.2 }; } const g = v < 0.5 ? -1 : 1; return { front: false, bay: 0, s: S.fl / 2 + g * (S.aw / 2 - 0.08 - 0.61), w: 1.22, h: 2.2 }; };
// 室內預留（之後做室內時外牆要對得上）：一樓地板、淨高、樓板厚、外牆厚；公尺
export const INNER = { floor: 0.03, clear: 3.45, slab: 0.3, wall: 0.35, upper: 2.9 };

// 增建：只在 room（四周可用空地，公尺）放得下時才加；超出佔地的東西都要看 room，接進城時由配置給
export function planExt(B, room) {
  const { rn, r, g, top, s } = B, w = r[1] - r[0], d = r[3] - r[2], X = [], on = (k, p) => rn(k) < p, roofed = !B.terrace && !(B.cls === 'shop' && B.flat), y0 = top - 0.1, y1 = top + s.roof;
  const free = [!(B.mask & 1), !(B.mask & 2)];
  if (B.cls === 'house') { const rows = rowsOf(B), sl = slots(w, 3.1), villa = B.type === 'villa';
    const last = rows.length ? rows[rows.length - 1] + 1.35 : g + 2.2; if (!(B.k30 && lowRow(top - g)) /* M30：兩級都改成補一排矮窗，不必再加小方窗 */ &&top - last > 1.55) X.push({ k: 'attic', y: top - 1.2, w: 0.55, h: 0.55 }); // m25 在 h<6.0 m 時二樓整片空白：補小方窗
    const odd = sl.length % 2 === 1; if (B.balc && rows.length > 1 && !odd) X.push({ k: 'bdoor', y: rows[1] - 0.25 });
    if (villa) { const portico = !B.balc && room.front >= 2.8; if (portico) X.push({ k: 'portico', w: Math.min(w * 0.46, 9), D: 2.5, y: g + 3.3 }); if (B.hip && on(921, 0.7)) X.push({ k: 'tower', a: (on(922, 0.5) ? -1 : 1) * w * (on(923, 0.5) ? 0.22 : 0), q: 1.7, y: y1 + 1.5 }); if (room.front >= 4.5) X.push({ k: 'garden', D: Math.min(room.front, 9) - 0.3 }); if (room.back >= 3 && on(924, 0.6)) X.push({ k: 'annex', s: w * (0.2 + 0.1 * rn(925)), w: w * 0.32, D: 2.8 }); if (B.balc && room.front >= 1) X.push({ k: 'canopy', w: 2 }); }
    else { const oriel = rows.length > 1 && !B.balc && w >= 4.5 && room.front >= 0.7 && on(911, 0.34); if (oriel) X.push({ k: 'oriel', s: w / 2, w: 1.9, D: 0.72, y: rows[1] - 0.55, h: 2.35 });
      if (room.front >= 0.9 && on(912, 0.42)) X.push({ k: 'canopy', w: 1.75 });
      if (room.back >= 2.5 && w >= 5 && on(913, 0.42)) { const q = Math.max(2.8, w * (0.45 + 0.35 * rn(914))); X.push({ k: 'annex', s: on(915, 0.5) ? q / 2 : w - q / 2, w: q, D: 2.1 }); }
      for (const [i, a] of [[0, room.left], [1, room.right]]) if (free[i] && a >= 1.15 && d >= 6.5 && rows.length > 1 && !X.some((e) => e.k === 'stair') && on(916 + i, 0.55)) { const q = slots(d, 3.1), at = q.length > 1 ? q[0] + 1.55 : q[0] - 1.55; if (at > 0.8) X.push({ k: 'stair', sd: i, s: at, y: rows[1] - 0.12 }); } } }
  if (B.cls === 'shop') { const S = shopOf(B), D = doorOf(B, room.front >= 0.6 && B.type !== 'main' && on(931, 0.4)), awn = rn(7) < 0.6; B.door = D; if (D.front) X.push({ k: 'front', s: w / 2, w: w - 0.7, D: 0.34, y: Math.min(S.ya - 0.12, g + 3.25) }); else if (!awn) X.push({ k: 'lintel', y: S.ya + 0.2 });
    const e = D.s > w / 2 ? 1 : -1, sy = Math.min(S.ya + 1.12, top - 0.65); X.push({ k: 'sign', s: e > 0 ? w - 0.65 : 0.65, y: sy }); if (w >= 7 && on(932, 0.45)) X.push({ k: 'sign', s: e > 0 ? 0.65 : w - 0.65, y: sy - 0.2 }); // 掛牌靠門那一側；較寬的店兩側都掛
    if (room.front >= 1.1 && on(934, TRADES[B.trade].ab)) { const c = [D.s + D.w / 2 + 0.75, D.s - D.w / 2 - 0.75].filter((q) => q > 0.45 && q < w - 0.45); if (c.length) X.push({ k: 'aboard', s: c[c.length > 1 && on(935, 0.5) ? 1 : 0], D: D.front ? 1.25 : 0.95, rot: 0.5 * (rn(936) - 0.5) }); }
    if (B.flat && w > 5.5 && on(933, 0.7)) X.push({ k: 'pergola', w: Math.min(3.4, w - 2), D: 2.6 }); }
  if (B.cls === 'ind') { const out = B.r[3]; X.push({ k: 'forge', a: (on(941, 0.5) ? -1 : 1) * (w / 2 - 1.25), b: out - 1.7, y: y1 + 1.3 + 0.8 * rn(942) }); if (B.ax === 'u' ? w > 6 : d > 6) if (on(943, 0.65)) X.push({ k: 'vent' }); if (room.front >= 1.9 && w >= 7) X.push({ k: 'shed', s: on(944, 0.5) ? 1.55 : w - 2.25, w: 2.5, D: 1.8 }); if (room.front >= 1) X.push({ k: 'piles' }); X.push({ k: 'hoist' }); X.push({ k: 'sign', s: on(945, 0.5) ? 0.42 : w - 0.42, y: Math.min(g + 4.1, top - 1.25) }); }
  if (roofed && B.type !== 'villa') { const u = B.ax !== 'v', half = (u ? d : w) / 2 + 0.28, k = (y1 - y0) / half;
    if (u && !B.hip && k > 0.3 && s.roof >= 1.7 && B.cls !== 'ind') { if (on(951, B.type === 'main' ? 0.55 : 0.36)) { const n = w > 7 && on(952, 0.5) ? 2 : 1; for (let i = 0; i < n; i++) X.push({ k: 'dormer', a: n > 1 ? (i ? 1 : -1) * w * 0.24 : 0, w: 1.25 }); } else if (w > 6.5 && on(953, 0.18)) X.push({ k: 'altana', a: (rn(954) - 0.5) * (w - 4.2), w: 2.9, D: 2.3 }); }
    if (!B.hip && u && on(955, 0.22)) X.push({ k: 'coping' }); if (B.cls !== 'ind' && on(956, 0.3)) X.push({ k: 'stack', a: (rn(957) - 0.5) * (w - 1.6), b: d * 0.22 }); }
  return X;
}

// 連棟：把相鄰的一排算出共牆遮罩（規則取自 m26-plan：mask＝貼住的側面、join＝同深同高同屋頂、hide＝鄰棟不比自己淺也不比自己矮）
export function joinRun(P) { // P：由左到右的參數，正面切齊；回傳同一批物件
  P.forEach((p, i) => { p.snug = true; p.mask = p.join = p.hide = 0; for (const [q, bit] of [[P[i - 1], 1], [P[i + 1], 2]]) { if (!q || q.gap || (bit === 1 ? p.gapL : q.gapL)) continue; p.mask |= bit; if (q.d === p.d && (q.ridge || 'u') === (p.ridge || 'u') && Math.abs(q.h - p.h) < 0.03 && Math.abs(q.rh - p.rh) < 0.01 && !p.flat27 && !q.flat27 && kind(p) === kind(q)) p.join |= bit; if (q.d >= p.d - 0.01 && q.h >= p.h - 0.03 && !p.flat27 && !q.flat27 && kind(p) === kind(q)) p.hide |= bit; } });
  return P;
}
const kind = (p) => (p.type === 'work' ? 'ind' : p.type === 'shop' || p.type === 'main' ? 'shop' : 'house');
