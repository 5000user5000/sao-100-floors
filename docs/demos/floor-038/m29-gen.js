// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M29 石牆樣本：程序石紋產生器。human_reviewed: false
// 純計算、不碰 Three.js：可在 Web Worker、主執行緒或 Node 執行。全部以公尺為單位，版面與雜訊都在貼圖邊界環繞，所以可無縫拼接。
// 流程：排石（層砌或加權 Voronoi）→ 每顆石頭是多邊形 → 逐像素算到石縫的距離 → 高度與顏色 → 由高度算法線。貼圖第 0 列在下（v 向上）。
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 環繞的多層值雜訊，約 -1..1；nx、ny＝第一層在一張貼圖內的格數（不同就會有方向性）
function fbm(S, nx, ny, oct, seed, gain = 0.5) {
  const out = new Float32Array(S * S); let amp = 1, sum = 0; const R = rng(seed);
  for (let o = 0; o < oct && nx < S && ny < S; o++, nx *= 2, ny *= 2, amp *= gain) {
    const L = new Float32Array(nx * ny); for (let i = 0; i < L.length; i++) L[i] = R() * 2 - 1; sum += amp * amp;
    const X0 = new Int32Array(S), X1 = new Int32Array(S), WX = new Float32Array(S); for (let i = 0; i < S; i++) { const x = (i * nx) / S, k = Math.floor(x), f = x - k; X0[i] = k; X1[i] = (k + 1) % nx; WX[i] = f * f * f * (f * (f * 6 - 15) + 10); }
    for (let j = 0; j < S; j++) { const y = (j * ny) / S, k = Math.floor(y), f = y - k, w = f * f * f * (f * (f * 6 - 15) + 10), a = k * nx, b = ((k + 1) % ny) * nx, r = j * S; for (let i = 0; i < S; i++) { const p = X0[i], q = X1[i], u = WX[i], m = L[a + p] + (L[a + q] - L[a + p]) * u, n = L[b + p] + (L[b + q] - L[b + p]) * u; out[r + i] += amp * (m + (n - m) * w); } }
  }
  const k = 1.5 / Math.sqrt(sum); for (let i = 0; i < out.length; i++) out[i] *= k; return out;
}

// ---------------------------------------------------------------- 排石
export const split = (R, total, a, b) => { const L = []; let s = 0; while (s < total - a * 0.5) { const v = a + (b - a) * R(); L.push(v); s += v; } return L.map((v) => (v * total) / s); };
export function courses(R, Z, { h, w, half = 0, wob = 0, slabs = 0 }) { // 層砌：每層的直縫避開上一層；half＝偶爾夾一層矮石；slabs＝每段再疊 1–3 片
  const H = split(R, Z, h[0], h[1]); if (half) for (let i = 1; i < H.length; i += 3) { const c = H[i] * half; H[i - 1] += H[i] - c; H[i] = c; }
  const out = []; let y = 0, prev = [];
  for (const hh of H) {
    let best = null; for (let t = 0; t < 40; t++) { const W = split(R, Z, w[0], w[1]), o = R() * Z; let x = o; const J = W.map((v) => (x += v) % Z), m = prev.length ? Math.min(...J.map((a) => Math.min(...prev.map((b) => { const d = Math.abs(a - b); return Math.min(d, Z - d); })))) : 1; if (!best || m > best.m) best = { m, W, o, J }; }
    let x = best.o; prev = best.J; const tl = best.W.map(() => (R() - 0.5) * wob * hh); best.W.forEach((v, i) => {
      const a = x, b = x + v, l = tl[i], r = tl[(i + 1) % tl.length]; x = b;
      const n = slabs ? 1 + Math.floor(R() * slabs) : 1, cut = [[0, 0]]; for (let k = 1; k < n; k++) { const c = k / n + ((R() - 0.5) * 0.5) / n, t = ((R() - 0.5) * 0.4) / n; cut.push([c + t, c - t]); } cut.push([1, 1]);
      for (let k = 0; k < n; k++) { const [p, q] = cut[k], [s, t] = cut[k + 1], X = (e, f) => (e ? b + r * (f - 0.5) * 2 : a + l * (f - 0.5) * 2); out.push([[X(0, p), y + p * hh], [X(1, q), y + q * hh], [X(1, t), y + t * hh], [X(0, s), y + s * hh]]); }
    }); y += hh;
  }
  return out;
}
export function rubble(R, Z, { r, asp = 1.3, pack = 0.86, big = 0.25 }) { // 加權 Voronoi：先放大石、再塞小石；asp＞1＝石頭偏橫
  const ZY = Z * asp, P = [], wrap = (d, L) => d - L * Math.round(d / L), n = 9000;
  for (let t = 0; t < n; t++) { const f = t / n, q = f < 0.15 ? 1 - big * R() : (1 - f) * (0.4 + 0.6 * R()), s = r[0] + (r[1] - r[0]) * q, x = R() * Z, y = R() * ZY; if (P.every((p) => Math.hypot(wrap(p[0] - x, Z), wrap(p[1] - y, ZY)) > (p[2] + s) * pack)) P.push([x, y, s]); }
  const M = r[1] * 4; return P.map((a) => {
    let poly = [[-M, -M], [M, -M], [M, M], [-M, M]];
    for (const b of P) for (const ox of [-Z, 0, Z]) for (const oy of [-ZY, 0, ZY]) { const dx = b[0] + ox - a[0], dy = b[1] + oy - a[1], d2 = dx * dx + dy * dy; if (d2 < 1e-9 || d2 > M * M * 2) continue; const c = (d2 + a[2] ** 2 - b[2] ** 2) / 2, N = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], u = c - p[0] * dx - p[1] * dy, v = c - q[0] * dx - q[1] * dy; if (u >= 0) N.push(p); if (u * v < 0) N.push([p[0] + ((q[0] - p[0]) * u) / (u - v), p[1] + ((q[1] - p[1]) * u) / (u - v)]); } poly = N; if (poly.length < 3) break; }
    return poly.map((p) => [a[0] + p[0], (a[1] + p[1]) / asp]); }).filter((p) => p.length > 2);
}

// ---------------------------------------------------------------- 樣式（長度單位公尺；0 號是現行貼圖，由檢視頁烘出，不在這裡產生）
// gap 縫寬、depth 縫深、round 轉角圓度、bevel 石緣收邊、warp 石縫彎曲、rough 石面起伏、proud 石塊進出差、vary 石塊間明暗差、mott 大片斑、fine 細粒、ao 石緣壓暗
export const STYLES = [
  { id: '00', name: '現行石牆（對照）', now: true, tile: 1 / 0.37, note: 'floor-001 的磚牆照片去彩度後染色' },
  { id: '01', name: '整齊方石', low: true, tile: 4, seed: 11, lay: (R, Z) => courses(R, Z, { h: [0.4, 0.5], w: [0.62, 1.05], half: 0.62 }), gap: 0.006, depth: 0.006, round: 0.006, bevel: 0.012, warp: 0.002, rough: 0.0012, proud: 0.0015, vary: 0.05, mott: 0.05, fine: 0.025, ao: 0.06, pal: ['#d2c8b1', '#cdc1a6', '#d6cdb9'], mortar: '#b9ad94', note: '大塊琢面、6 mm 細縫，最安靜' },
  { id: '02', name: '粗鑿方石', tile: 4, seed: 23, lay: (R, Z) => courses(R, Z, { h: [0.3, 0.46], w: [0.42, 0.9], wob: 0.06 }), gap: 0.022, depth: 0.03, round: 0.03, bevel: 0.06, warp: 0.012, rough: 0.012, proud: 0.012, vary: 0.09, mott: 0.08, fine: 0.05, ao: 0.16, pal: ['#c9bea4', '#c2b597', '#d0c7b2', '#bdb39d'], mortar: '#a39880', note: '石面鼓起、縫較深，厚重' },
  { id: '03', name: '長條薄層石', tile: 4, seed: 31, lay: (R, Z) => courses(R, Z, { h: [0.1, 0.23], w: [0.34, 1.0], wob: 0.1 }), gap: 0.009, depth: 0.014, round: 0.016, bevel: 0.022, warp: 0.013, rough: 0.007, bed: 0.002, proud: 0.009, vary: 0.08, mott: 0.05, fine: 0.03, ao: 0.12, pal: ['#cfc4ab', '#c6b999', '#d4cbb8', '#c3b8a2'], mortar: '#a69a80', note: '長而扁，水平層理明顯' },
  { id: '04', name: '亂石砌寬灰泥縫', low: true, tile: 4, seed: 47, lay: (R, Z) => rubble(R, Z, { r: [0.12, 0.31], asp: 1.35 }), gap: 0.05, depth: 0.006, round: 0.045, bevel: 0.03, warp: 0.022, rough: 0.006, proud: 0.004, vary: 0.06, mott: 0.05, fine: 0.03, ao: 0.03, pal: ['#cbbfa5', '#c5b89b', '#d0c6b0', '#c4b9a4'], mortar: '#d3c8b0', mr: 0.0025, note: '縫與石幾乎同色、齊平，遠看成一片' },
  { id: '05', name: '乾砌片石', tile: 4, seed: 59, lay: (R, Z) => courses(R, Z, { h: [0.17, 0.32], w: [0.36, 0.95], wob: 0.2, slabs: 3 }), gap: 0.009, depth: 0.035, round: 0.012, bevel: 0.02, warp: 0.014, rough: 0.008, bed: 0.002, proud: 0.016, vary: 0.11, mott: 0.08, fine: 0.05, ao: 0.2, pal: ['#c2b8a2', '#b8ad95', '#cbc2ae', '#b3aa99'], mortar: '#766b59', note: '無灰泥、縫黑而深，適合梯田與圍牆' },
  { id: '06', name: '半抹灰石牆', tile: 4, seed: 61, lay: (R, Z) => rubble(R, Z, { r: [0.11, 0.27], asp: 1.4 }), gap: 0.028, depth: 0.014, round: 0.04, bevel: 0.035, warp: 0.02, rough: 0.007, proud: 0.007, vary: 0.08, mott: 0.06, fine: 0.04, ao: 0.1, pal: ['#c4b89d', '#bcae90', '#cbc1ab'], mortar: '#b9ad93', plaster: { color: '#e3d8c0', cover: 0.68, th: 0.016 }, note: '灰泥蓋住約三分之二，只露部分石面' },
  { id: '07', name: '白刷石牆', low: true, tile: 4, seed: 73, lay: (R, Z) => rubble(R, Z, { r: [0.13, 0.32], asp: 1.45 }), gap: 0.018, depth: 0.009, round: 0.05, bevel: 0.09, warp: 0.018, rough: 0.005, proud: 0.006, vary: 0.012, mott: 0.025, fine: 0.012, ao: 0.035, pal: ['#e9e4d8'], mortar: '#e4ded0', mr: 0.002, note: '整面刷白，只靠陰影看出石塊' },
  { id: '08', name: '蜂蜜色方石', low: true, tile: 4, seed: 83, lay: (R, Z) => courses(R, Z, { h: [0.3, 0.38], w: [0.45, 0.85] }), gap: 0.01, depth: 0.006, round: 0.018, bevel: 0.022, warp: 0.004, rough: 0.0028, proud: 0.003, vary: 0.06, mott: 0.06, fine: 0.03, ao: 0.05, pal: ['#d8c193', '#d2b987', '#decba2', '#d5bd95'], mortar: '#cbb78f', note: '暖黃石灰岩，稜角略磨圓' },
  { id: '09', name: '圓石大小混砌', tile: 4, seed: 97, lay: (R, Z) => rubble(R, Z, { r: [0.055, 0.24], asp: 1.12, pack: 0.84, big: 0.5 }), gap: 0.014, depth: 0.022, round: 0.05, bevel: 0.09, warp: 0.008, rough: 0.003, proud: 0.006, vary: 0.11, mott: 0.06, fine: 0.035, ao: 0.14, pal: ['#c6bda9', '#b9ae97', '#d2c9b6', '#c5b390', '#b5b0a4'], mortar: '#c2b69c', mr: 0.003, note: '河灘圓石大小混放，活潑也最花' },
];

export function generate(id, S = 1024) { // id 也可以直接給一個樣式物件（M33 鋪面，見 m33-gen.js）；樣式帶 mask 時，底色圖的 A＝石面高低（0＝縫底、255＝石面）
  const s = id && typeof id === 'object' ? id : STYLES.find((q) => q.id === id); if (!s || s.now) throw new Error(`M29：沒有程序樣式 ${id}`); id = s.id; const jm = s.mask ? new Uint8Array(S * S) : null, Z = s.tile, px = Z / S, R = rng(s.seed), cells = s.lay(R, Z), N = S * S, t0 = Date.now();
  const wx = fbm(S, 9, 9, 4, s.seed + 1), wy = fbm(S, 9, 9, 4, s.seed + 2), mid = fbm(S, 7, 7, 4, s.seed + 3), gr = fbm(S, 40, 40, 6, s.seed + 4, 0.62), lum = fbm(S, 16, 16, 5, s.seed + 5, 0.55), bed = s.bed ? fbm(S, 5, 70, 3, s.seed + 6) : null;
  const D = new Float32Array(N).fill(-1), I = new Int16Array(N).fill(-1), mg = s.warp * 2.2 + px * 2;
  cells.forEach((P, c) => { // 每顆石頭：半平面距離的平滑最小值＝圓角多邊形的內距
    let cx = 0, cy = 0; for (const p of P) { cx += p[0] / P.length; cy += p[1] / P.length; } const E = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; const a = -(q[1] - p[1]) / l, b = (q[0] - p[0]) / l, k = -(a * p[0] + b * p[1]), g = a * cx + b * cy + k < 0 ? -1 : 1; E.push(a * g, b * g, k * g); });
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), i0 = Math.floor((Math.min(...xs) - mg) / px), i1 = Math.ceil((Math.max(...xs) + mg) / px), j0 = Math.floor((Math.min(...ys) - mg) / px), j1 = Math.ceil((Math.max(...ys) + mg) / px), rd = Math.max(s.round * 0.5, 1e-4);
    for (let j = j0; j <= j1; j++) { const r = (((j % S) + S) % S) * S; for (let i = i0; i <= i1; i++) { const k = r + (((i % S) + S) % S), x = (i + 0.5) * px + wx[k] * s.warp, y = (j + 0.5) * px + wy[k] * s.warp; let m = 1e9; for (let e = 0; e < E.length; e += 3) { const d = E[e] * x + E[e + 1] * y + E[e + 2]; if (d < m) m = d; } if (m < 0 || m < D[k]) continue; let q = 0; for (let e = 0; e < E.length; e += 3) { const d = (E[e] * x + E[e + 1] * y + E[e + 2] - m) / rd; if (d < 12) q += Math.exp(-d); } D[k] = Math.max(0, m - rd * Math.log(q)); I[k] = c; } }
  });
  const pal = s.pal.map(hex), per = cells.map((P) => { const a = pal[Math.floor(R() * pal.length)], b = pal[Math.floor(R() * pal.length)], t = R(), v = 1 + (R() * 2 - 1) * s.vary, ys = P.map((p) => p[1]), xs = P.map((p) => p[0]); return { c: a.map((q, i) => (q + (b[i] - q) * t) * v), z: (R() * 2 - 1) * s.proud, tx: (R() * 2 - 1) * s.proud * 1.2, ty: (R() * 2 - 1) * s.proud * 1.2, mx: (Math.min(...xs) + Math.max(...xs)) / 2, my: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(...xs) - Math.min(...xs) - s.gap, h: Math.max(...ys) - Math.min(...ys) - s.gap }; });
  const mo = hex(s.mortar), h = new Float32Array(N), C = new Float32Array(N * 3), aa = Math.max(px * 0.75, 0.0015), mr = s.mr || 0.0015, wr = (d) => d - Z * Math.round(d / Z); let mk = null, thr = 0, pc;
  if (s.plaster) { const lo = fbm(S, 3, 3, 3, s.seed + 9, 0.45); mk = new Float32Array(N); const smp = []; for (let i = 0; i < N; i++) { mk[i] = lo[i] + gr[i] * 0.018 + wx[i] * 0.05; if (i % 97 === 0) smp.push(mk[i]); } smp.sort((a, b) => a - b); thr = smp[Math.floor(smp.length * (1 - s.plaster.cover))]; pc = hex(s.plaster.color); }
  let cov = 0; const lumS = [0, 0], lumM = [0, 0];
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) {
    const p = per[Math.max(0, I[k])], d = D[k] - s.gap / 2 + gr[k] * Math.min(0.003, s.gap * 0.12), cv = ss(-aa, aa, d), t = clamp(d / s.bevel, 0, 1), dome = Math.sqrt(1 - (1 - t) * (1 - t));
    const hs = p.z + p.tx * wr((i + 0.5) * px - p.mx) * 2 + p.ty * wr((j + 0.5) * px - p.my) * 4 + s.depth * dome + s.rough * (mid[k] * 0.5 + lum[k] * 0.55 + gr[k] * 0.22) + (bed ? bed[k] * s.bed * 0.5 : 0), hm = mr * (lum[k] + gr[k] * 0.5); h[k] = hm + (hs - hm) * cv; if (jm) jm[k] = Math.round(255 * cv * (0.35 + 0.65 * dome));
    const f = (1 + mid[k] * s.mott + lum[k] * s.mott * 0.7 + gr[k] * s.fine + (bed ? bed[k] * 0.018 : 0)) * (1 - s.ao * (1 - t) * (1 - t)), g = 1 + lum[k] * 0.04 + gr[k] * 0.03; let m = 0, rim = 0;
    if (mk) { const q = mk[k] - thr; m = ss(-0.006, 0.012, q); rim = 1 - 0.12 * ss(-0.10, -0.004, q) * (1 - m); const hp = p.z * 0.1 + s.depth + s.plaster.th * ss(-0.01, 0.12, q) + 0.004 * mid[k] + 0.0012 * lum[k]; h[k] += (hp - h[k]) * m; cov += m; } else rim = 1;
    for (let c = 0; c < 3; c++) { let v = mo[c] * g; v += (p.c[c] * f - v) * cv; if (mk) { v *= rim; v += (pc[c] * (1 + mid[k] * 0.035 + lum[k] * 0.025 + gr[k] * 0.01) - v) * m; } C[k * 3 + c] = v; }
    const Y = 0.2126 * C[k * 3] + 0.7152 * C[k * 3 + 1] + 0.0722 * C[k * 3 + 2]; if (m < 0.5) { const q = cv > 0.5 ? lumS : lumM; q[0] += Y; q[1]++; }
  }
  const col = new Uint8Array(N * 4), nor = new Uint8Array(N * 4), LUT = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) LUT[i] = Math.round(srgb(i / 4096) * 255);
  for (let j = 0, k = 0; j < S; j++) { const u = ((j + 1) % S) * S, d = ((j + S - 1) % S) * S, r = j * S; for (let i = 0; i < S; i++, k++) { const x = (h[r + ((i + S - 1) % S)] - h[r + ((i + 1) % S)]) / (2 * px), y = (h[d + i] - h[u + i]) / (2 * px), l = 127.5 / Math.sqrt(x * x + y * y + 1), o = k * 4; nor[o] = x * l + 128; nor[o + 1] = y * l + 128; nor[o + 2] = l + 127.5; nor[o + 3] = 255; for (let c = 0; c < 3; c++) col[o + c] = LUT[Math.round(clamp(C[k * 3 + c], 0, 1) * 4096)]; col[o + 3] = jm ? jm[k] : 255; } }
  const q = (f) => { const a = per.map(f).sort((x, y) => x - y); return [a[Math.floor(a.length * 0.1)], a.reduce((x, y) => x + y, 0) / a.length, a[Math.floor(a.length * 0.9)]]; };
  return { id, S, tile: Z, col, nor, stat: { n: cells.length, w: q((p) => p.w), h: q((p) => p.h), stone: lumS[0] / lumS[1], mortar: lumM[0] / Math.max(1, lumM[1]), cover: mk ? cov / N : 0, ms: Date.now() - t0 } };
}

if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) onmessage = (e) => { try { const r = generate(e.data.id, e.data.S); postMessage(r, [r.col.buffer, r.nor.buffer]); } catch (x) { postMessage({ id: e.data.id, error: String(x && x.stack ? x.stack : x) }); } };
