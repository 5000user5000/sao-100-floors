// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 近景房屋生成（純函式：背景工作、主執行緒備援與 Node 驗證共用）。human_reviewed: false
// near：gen31(N, frame) 把一棟交給 m27-near，回傳可直接搬進共用緩衝區的陣列。far：farExt(W, N, …) 把增建與門前小物的簡化外形寫進 m25 級，位置、尺寸讀同一筆 N，漸變時才不會憑空長出東西。
import { Writer, K, UP, HN, mul, mix } from './m27-parts.js';
import { near27, wp, wr, bk, pan, gd, styleOf, arr } from './m27-near.js';
import { extra27 } from './m27-extra.js';
import { rnOf, rowsOf, shopOf, TRADES } from './m27-spec.js';

export const FIELDS = ['id', 'hid', 'type', 'trade', 's', 'cls', 'lit', 'r', 'mask', 'g', 'top', 'side', 'cave', 'wall', 'roof', 'roofD', 'trim', 'terrace', 'hip', 'balc', 'flat', 'ax', 'join', 'snug', 'slate', 'ext', 'items', 'door', 'k30', 'gy'];
export const strip = (N) => { const o = {}; for (const k of FIELDS) o[k] = N[k] ?? null; return o; }; // 送進背景工作的部分（亂數函式由 id 重建）
export const revive = (o) => { const B = { ...o, look: null, rn: rnOf(o.id), ext: o.ext || [] }; if (!B.k30) B.k30 = null; if (!B.door) delete B.door; return B; };

const pack = (O) => ({ p: Float32Array.from(O.p), n: Int8Array.from(O.n), u: Float32Array.from(O.u), c: Uint8Array.from(O.c), q: Uint8Array.from(O.q), i: Uint32Array.from(O.i) });
export function gen31(o, frame) {
  const B = o.rn ? o : revive(o), t0 = performance.now(), W = new Writer(frame); W.pane = new Writer(frame); W.parts = {}; W.frame(B.s.lot); W.pane.frame(B.s.lot); near27(W, B);
  const parts = {}; for (const [k, v] of Object.entries(W.parts)) { const n = v.length / 19, m = new Float32Array(n * 16), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { for (let j = 0; j < 16; j++) m[i * 16 + j] = v[i * 19 + j]; c[i * 3] = v[i * 19 + 16]; c[i * 3 + 1] = v[i * 19 + 17]; c[i * 3 + 2] = v[i * 19 + 18]; } parts[k] = { n, m, c }; }
  const v = pack(W.O), pane = W.pane.O.i.length ? pack(W.pane.O) : null; for (const a of [v.p, ...Object.values(parts).map((x) => x.m)]) for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) throw new Error(`M31：${B.id} 的近景幾何含無效座標`);
  return { v, pane, parts, open: W.open, ms: performance.now() - t0 };
}
export const buffers = (d) => [d.v, d.pane].flatMap((g) => (g ? [g.p, g.n, g.u, g.c, g.q, g.i] : [])).concat(Object.values(d.parts).flatMap((x) => [x.m, x.c])).map((a) => a.buffer);

// ---------------------------------------------------------------- m25 級：增建＋門前小物的簡化外形
const FINE = new Set(['sign', 'aboard', 'lintel', 'hoist']), SMALL = new Set([...FINE, 'piles', 'bdoor', 'attic']); // FINE：260 m 外不到一兩個像素，和 m25 的細面一起省；SMALL：超遠版不畫
const TERRA = [0.485, 0.122, 0.042], WOOD = [0.254, 0.122, 0.05], IRON = [0.042, 0.047, 0.054], LEAFK = 0.8;
const GOODS = [[0.62, 0.36, 0.14], [0.55, 0.12, 0.06], [0.7, 0.5, 0.12], [0.3, 0.42, 0.1]];
const WARE = { food: [0.56, 0.4, 0.3], cask: [0.5, 0.5, 0.8], sword: [0.8, 0.16, 0.95], shield: [0.62, 0.2, 0.8], bottle: [0.5, 0.36, 0.42], book: [0.78, 0.3, 0.68], pick: [0.42, 0.42, 1.0], cloth: [0.86, 0.46, 0.66], crate: [0.58, 0.42, 0.42], pot: [0.4, 0.4, 0.7] }, WC = { food: 0, cask: [0.36, 0.22, 0.11], sword: [0.36, 0.32, 0.28], shield: [0.36, 0.2, 0.14], bottle: [0.3, 0.24, 0.12], book: [0.3, 0.16, 0.1], pick: [0.2, 0.13, 0.08], cloth: [0.34, 0.22, 0.2], crate: [0.42, 0.28, 0.15], pot: TERRA };
export function farExt(W, N, L, fine) { // L＝1 全程版、0 超遠版；fine(true/false) 切換要寫進哪一份索引
  const all = N.ext, sub = (f) => { const e = all.filter(f); if (e.length) extra27(W, { ...N, ext: e }, 1); }; fine(false); sub((e) => (L ? !FINE.has(e.k) : !SMALL.has(e.k))); if (!L) return; fine(true); sub((e) => FINE.has(e.k));
  const { r, g, rn, top } = N, w = r[1] - r[0], st = styleOf(N), leaf = mul(st.leaf, LEAFK); W.g = g; W.seed = Math.floor(255 * rn(51));
  const lamp = (s, y) => { const q = wr(r, 2, s - 0.075, s + 0.075, 0.23, 0.38); W.box(q, y + 0.05, y + 0.26, K.paint, [0.55, 0.42, 0.24]); W.box(q, y + 0.26, y + 0.34, K.paint, IRON); };
  for (const e of N.items || []) { const p = gd(N, wp(r, 2, e.s, g, e.d));
    if (e.k === 'pot') { const k = 0.85 + 0.5 * rn(1200 + e.i), q = k * (0.9 + 0.7 * rn(1240 + e.i)), y = p[1] + 0.3 * k, c = rn(1260 + e.i) < 0.6 ? mix(leaf, st.bloom, 0.4) : leaf; W.tube(p[0], p[2], 0.14 * k, 0.21 * k, p[1], y, K.paint, mul(TERRA, 0.7), TERRA, 5); W.tube(p[0], p[2], 0.12 * q, 0.27 * q, y, y + 0.2 * q, K.leaf, mul(leaf, 0.7), leaf, 5); W.tube(p[0], p[2], 0.27 * q, 0.1 * q, y + 0.2 * q, y + 0.46 * q, K.leaf, leaf, c, 5, c); }
    else if (e.k === 'bench') { W.box(wr(r, 2, e.s - 0.6, e.s + 0.6, 0.1, 0.48), p[1] + 0.38, p[1] + 0.47, K.wood, WOOD); for (const x of [-0.45, 0.45]) W.box(wr(r, 2, e.s + x - 0.08, e.s + x + 0.08, 0.12, 0.44), p[1] - 0.08, p[1] + 0.38, K.paint, [0.3, 0.27, 0.21], [0.4, 0.36, 0.28], null); }
    else { const kd = (TRADES[N.trade] || TRADES.general).ware, [a, d, h] = WARE[kd], q = rn(1030 + (e.i + 20) * 3 + Math.round(p[0] * 11)), c = kd === 'food' ? [0.42, 0.28, 0.15] : WC[kd]; if (kd === 'cask' || kd === 'pick' || kd === 'pot') W.tube(p[0], p[2], a * 0.42, a * 0.5, p[1], p[1] + h * (kd === 'cask' ? 1 : 0.5), K.paint, mul(c, 0.7), c, 7, mul(c, 0.8)); else W.box([p[0] - a / 2, p[0] + a / 2, p[2] - d / 2, p[2] + d / 2], p[1], p[1] + h, K.paint, mul(c, 0.7), c, kd === 'food' ? GOODS[Math.floor(q * 4)] : c); } }
  if (N.cls === 'house') { const villa = N.type === 'villa', dw = villa ? 1.5 : 1.05, port = all.some((e) => e.k === 'portico'); if (!port) lamp(w / 2 + (rn(1070) < 0.5 ? -1 : 1) * (dw / 2 + 0.45), g + 1.75);
    if (rn(1081) < 0.26) { const s = rn(1082) < 0.5 ? 0.6 : w - 0.6, y1 = top - 0.9, n = Math.round((y1 - g) * 1.3 * 3.2); for (let i = 0; i < n; i++) { const t = Math.sqrt(rn(1410 + i)), y = g + 0.3 + (y1 - g - 0.3) * t, x = s + (rn(1500 + i) - 0.5) * 1.3 * (0.25 + 0.95 * t); if (x < 0.3 || x > w - 0.3) continue; const c = mul(leaf, 0.8 + 0.5 * rn(1600 + i)), a = rn(1650 + i) * 0.2; W.face([wp(r, 2, x - 0.2, y - 0.18 - a, 0.09), wp(r, 2, x + 0.2 - a, y - 0.2, 0.09), wp(r, 2, x + 0.18, y + 0.22 - a, 0.09), wp(r, 2, x - 0.21 + a, y + 0.26, 0.09)], [[x, y], [x + 0.4, y], [x + 0.4, y + 0.4], [x, y + 0.4]], K.leaf, mul(c, 0.8), c, HN[2]); } } // 攀藤：葉團位置與近景級相同
    if (!((N.snug ? N.mask & 3 : 0) & 2) && rn(1085) < 0.6 && !N.terrace) pan(W, r, 2, w - 0.165, w - 0.075, g + 0.1, top - 0.2, 0.12, K.paint, [0.2, 0.13, 0.08], [0.24, 0.16, 0.1]); // 落水管
    const rows = rowsOf(N); if (N.balc && rows.length > 1 && rn(1050) < 0.7) { const y = rows[1] - 0.25; W.box(wr(r, 2, w / 2 - 1.15, w / 2 + 1.15, 0.7, 0.88), y + 0.62, y + 0.92, K.leaf, mul(leaf, 0.8), mix(leaf, st.bloom, 0.35), mix(leaf, st.bloom, 0.35), null, bk(2)); } } // 陽台花
  else if (N.cls === 'shop' && !all.some((e) => e.k === 'front')) { const S = shopOf(N); for (let i = 1; i < S.n; i++) lamp(S.pitch * i, g + 2.05); if (S.n === 1 && rn(7) >= 0.6) for (const x of [-1, 1]) lamp(Math.max(0.2, Math.min(w - 0.2, w / 2 + x * 1.62)), S.ya - 0.35); }
  void arr; void UP;
}
