// AI-assisted（Claude Code）· 第 38 層 M21「沿路素材規則」（不依賴 three，Node 可直接載入）。human_reviewed: false
// 一份規則同時輸出「畫面用的實例清單」與「碰撞用的線段清單」：看得到的缺口就走得過去，看得到的牆就擋得住。
// 本檔不含任何座標：路線（at／off）與排除區都由 m21-world 帶入。畫的人是 m21-kit.js，擋的人是 m21-world 的 traceSolid。
// 第十二步起生效到 748 m（整條 C 段），第十三步再接上初見點段（CFG_CITY，到 762.4 m）。亂數從 CFG.origin 起沿里程依序取用，範圍外也照跑只是不輸出，所以加長範圍不會改動已看過的路段。
export const CFG = {
  seed: 38, origin: 350, from: 350, to: 748, end: 760, // 生效範圍 from–to（主路里程 m）；origin／end 為產生範圍，勿隨試作範圍更動
  curve: [[350, 0.10], [400, 0.22], [440, 0.36], [480, 0.50], [540, 0.62], [590, 0.78], [620, 0.92], [760, 1]], // 人跡程度 0–1
  side: { '-1': { k: 1, o: 4.2 }, 1: { k: 0.72, o: 4.4 } }, // 左＝谷側（主）、右＝山側（較少）；o＝牆心離路心（路面半寬約 3 m）
  wall: { len: [1.6, 2.0, 2.4], half: 0.3, run: [1, 9], space: [15, 3], breach: [1.7, 2.9], breachP: 0.6, blankP: 0.28, blank: [6, 14], drift: 0.35, minRun: 3 }, // run＝段內中間模組數、space＝段間距 m（人跡 0→1）；blank＝偶爾出現的長空白
  slab: { step: [8, 2], n: [2, 7], oMax: 2.35 }, kerb: { step: [20, 5], n: [2, 7], o: 3.02, len: 0.78 },
};
// 第十三步：748 m 之後到舊 M16 矮石垣終點（初見點兩側）。同一套規則、另一組亂數與參數，所以 748 m 以前一塊石頭都不會變。
// 人跡最重的一段：牆段長、完整、缺口少；城在右側，右側為主、左側只留短段，左右不對稱。
export const CFG_CITY = { ...CFG, seed: 62, lead: 1, origin: 742, from: 744, to: 762.4, end: 762.4, curve: [[740, 1], [770, 1]],
  side: { '-1': { k: 0.3, o: 4.25 }, 1: { k: 1, o: 4.45 } }, wall: { ...CFG.wall, run: [1, 4.5], space: [6, 3.2], breachP: 0.25, blankP: 0, minRun: 3 },
  slab: { ...CFG.slab, step: [8, 3], from: 748.8 }, kerb: { ...CFG.kerb, step: [20, 4], from: 748.2 } };
// 牆模組：solid＝擋人的範圍（模組局部 x，−1…1）；dir＝+1 時破損端朝里程增加方向
export const WALLS = { full: [-1, 1], nocap: [-1, 1], moss: [-1, 1], half: [-1, 0.3], brk: [-1, 0.75], end: [-1, 0.4] };
export const PROPS = ['slab', 'crack', 'sunk', 'kerb', 'mend', 'pile'];

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const trace = (d, C = CFG.curve) => { if (d <= C[0][0]) return C[0][1]; for (let i = 1; i < C.length; i++) if (d <= C[i][0]) return lerp(C[i - 1][1], C[i][1], (d - C[i - 1][0]) / (C[i][0] - C[i - 1][0])); return C[C.length - 1][1]; };
const stream = (s) => { let a = (s * 0x9e3779b1) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pickW = (r, W) => { let s = 0; for (const w of W) s += w[1]; let u = r * s; for (const [k, w] of W) { if (u < w) return k; u -= w; } return W[0][0]; };

// ctx：{ at(d)→{p,t}, zones:[{ a, b, side: −1|0|1, why }] }。side 0＝兩側都不放牆與路緣石
export function buildRules(ctx, cfg = CFG) {
  const { at, zones } = ctx, out = { range: [cfg.from, cfg.to], items: [], segs: [], piles: [], gaps: [], runs: [], zones };
  const frame = (d) => { const a = at(d - 2.5).p, c = at(d + 2.5).p, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, t = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; return { p: at(d).p, t, r: [t[1], -t[0]] }; }; // 用 5 m 弦當切線：折線轉角處側移後不會跳開
  const pt = (d, o) => { const f = frame(d); return [f.p[0] + f.r[0] * o, f.p[1] + f.r[1] * o]; };
  const inR = (a, b = a) => a >= cfg.from && b <= cfg.to;
  const block = (side, a, b, kerb = false) => { let z = null; for (const q of zones) if ((q.side === 0 || q.side === side) && !(kerb && q.wallOnly) && b > q.a && a < q.b && (!z || q.a < z.a)) z = q; return z; };

  // ---------------------------------------------------------------- 1. 矮牆：左右各自一條亂數，不對稱
  const starts = [], lead = cfg.lead || -1; // 主側各段的起點：另一側開頭太接近就往後挪，兩側不會同時起牆
  for (const side of [lead, -lead]) {
    const S = cfg.side[side], W = cfg.wall, R = stream(cfg.seed * 7 + side + 3), breachPile = [];
    let d = cfg.origin + 4 * R() + 2, last = null, guard = 0;
    while (d < cfg.end && guard++ < 400) {
      if (side !== lead) for (let q = 0; q < 3 && starts.some((v) => Math.abs(v - d) < 6); q++) { d += 3 + 4 * R(); }
      const t = trace(d, cfg.curve), tk = clamp(t * S.k, 0, 1);
      // 先決定這一段的模組序列（頭、身、尾；身長的段可能中間塌出缺口）
      const nB = Math.round(lerp(W.run[0], W.run[1], tk) * (0.35 + 1.25 * R())), seq = [], tip = () => pickW(R(), [['end', 0.5], ['brk', 0.2 + 0.5 * t], ['half', 0.45 * (1 - t) + 0.1]]);
      const size = () => W.len[Math.floor(R() * W.len.length)];
      seq.push({ kind: tip(), dir: -1, len: size() }); let prev = '';
      for (let i = 0; i < nB; i++) {
        let k = pickW(R(), [['full', 0.02 + 0.95 * Math.pow(t, 1.4)], ['nocap', 0.42 - 0.25 * t], ['moss', 0.5 * (1 - t) + 0.03]]); if (k === prev && R() < 0.55 * (1 - t)) k = k === 'moss' ? 'nocap' : 'moss'; prev = k;
        seq.push({ kind: k, dir: R() < 0.5 ? 1 : -1, len: size() });
        if (i > 0 && i < nB - 1 && nB >= 3 && !seq.some((q) => q.gap) && R() < W.breachP / (nB - 2) * 1.6) { seq.push({ kind: R() < 0.55 ? 'brk' : 'half', dir: 1, len: size() }, { gap: lerp(W.breach[0], W.breach[1], R()) }, { kind: R() < 0.7 ? 'brk' : 'end', dir: -1, len: size() }); prev = ''; }
      }
      seq.push({ kind: tip(), dir: 1, len: size() });
      // 遇到排除區：放得下就截短，放不下就跳過整個排除區
      const total = seq.reduce((a, q) => a + (q.gap || q.len), 0), z = block(side, d, d + total);
      if (z) { const room = z.a - d; if (room < W.minRun + 0.6) { d = Math.max(d, z.b) + 0.4 + 2.6 * R(); last = null; continue; } let acc = 0; const keep = []; for (const q of seq.slice(0, -1)) { const l = q.gap || q.len; if (acc + l + 1.7 > room) break; keep.push(q); acc += l; } while (keep.length && (keep[keep.length - 1].gap || keep[keep.length - 1].dir === 1 && keep[keep.length - 1].kind === 'brk' || (keep.length > 1 && keep[keep.length - 2].gap))) keep.pop(); seq.length = 0; if (keep.length) seq.push(...keep, { kind: tip(), dir: 1, len: 1.6 }); }
      if (!seq.length) { d = z.b + 0.4 + 2.6 * R(); last = null; continue; }
      // 落位：弦長＝模組長（彎道內外側不會擠或拉開）；整段略偏、逐模組微歪
      const o0 = S.o + W.drift * (R() - 0.35), skew = (R() - 0.5) * 0.045, sink = lerp(0.15, 0.02, t) * (0.4 + 0.8 * R()), dS = d, made = []; if (side === lead) starts.push(d); let gapAt = null, prevEnd = null;
      const step = (dd, o, len) => { let e = dd + len; for (let q = 0; q < 3; q++) { const a = pt(dd, o), c = pt(e, o); e = dd + (e - dd) * len / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1); } return e; };
      for (const q of seq) {
        const o = side * (o0 + clamp(skew * (d - dS), -0.2, 0.25)), e = step(d, o, q.gap || q.len);
        if (q.gap) { gapAt = { d0: d, d1: e, o }; prevEnd = null; d = e; continue; }
        const j = 0.07 * (R() - 0.5), a = prevEnd || pt(d, o), b = pt(e, o + j), it = { type: 'wall', kind: q.kind, dir: q.dir, d0: d, d1: e, d: (d + e) / 2, o, side, a, b, sink: sink + 0.03 * R(), lean: (R() - 0.5) * lerp(0.09, 0.02, t), tone: 0.9 + 0.18 * R(), h: 0.94 + 0.14 * R() };
        prevEnd = b; made.push(it); if (gapAt) { gapAt.after = it; breachPile.push([made[made.length - 2], gapAt]); gapAt = null; } d = e;
      }
      if (inR(dS, d)) {
        const run = out.runs.length; out.runs.push({ side, d0: dS, d1: d, n: made.length, breach: seq.some((q) => q.gap) });
        const ends = made.map((it) => { const [u0, u1] = WALLS[it.kind], lo = it.dir > 0 ? u0 : -u1, hi = it.dir > 0 ? u1 : -u0, P = (u) => [lerp(it.a[0], it.b[0], (u + 1) / 2), lerp(it.a[1], it.b[1], (u + 1) / 2)], D = (u) => lerp(it.d0, it.d1, (u + 1) / 2); return { a: P(lo), b: P(hi), d0: D(lo), d1: D(hi), o: it.o, side, half: W.half, run, kind: it.kind }; });
        made.forEach((it) => { it.run = run; out.items.push(it); }); out.segs.push(...ends);
        if (last) out.gaps.push({ side, d0: last.d1, d1: ends[0].d0, o: (last.o + ends[0].o) / 2, why: '段間' });
        for (let i = 1; i < ends.length; i++) if (made[i].d0 - made[i - 1].d1 > 0.5) out.gaps.push({ side, d0: ends[i - 1].d1, d1: ends[i].d0, o: (ends[i - 1].o + ends[i].o) / 2, why: '塌口' });
        last = ends[ends.length - 1];
        // 塌落石堆：靠在斷端外側（背路），不擋缺口中央
        for (const [i, it] of made.entries()) if ((it.kind === 'half' || it.kind === 'brk') && (it.kind === 'half' || breachPile.some((q) => q[0] === it || q[1].after === it) || R() < 0.35)) { const e = it.dir > 0 ? it.d1 - 0.35 : it.d0 + 0.35, op = it.o + side * (0.55 + 0.2 * R()), p = pt(e, op); out.items.push({ type: 'prop', kind: 'pile', d: e, o: op, side, p, yaw: R() * 6.28, sc: 0.8 + 0.4 * R(), tone: 0.86 + 0.16 * R(), run, i }); }
      } else last = null;
      const t2 = trace(d, cfg.curve); let sp = lerp(W.space[0], W.space[1], clamp(t2 * S.k + 0.12, 0, 1)) * (0.3 + 1.25 * R() * R() + 0.35 * R()); if (R() < W.blankP * (1 - t2 * S.k)) sp += lerp(W.blank[0], W.blank[1], R()); d += Math.max(1.8, sp);
    }
  }

  // ---------------------------------------------------------------- 2. 路面散件：成群、有疏有密，不排成列
  { const R = stream(cfg.seed * 13 + 5), C = cfg.slab, inR = (a) => a >= (C.from ?? cfg.from) && a <= cfg.to, put = []; let d = cfg.origin + 6;
    while (d < cfg.end) {
      const t = trace(d, cfg.curve), n = 1 + Math.floor(R() * lerp(C.n[0], C.n[1], t)); let o = (R() * 2 - 1) * C.oMax * (0.35 + 0.65 * R()), dd = d;
      for (let i = 0; i < n; i++) {
        const kind = pickW(R(), [['slab', 0.25 + 0.35 * t], ['crack', 0.3], ['sunk', 0.5 - 0.3 * t], ['mend', 0.02 + 0.14 * t]]), sc = kind === 'mend' ? 0.85 + 0.25 * R() : 0.72 + 0.5 * R(), yaw = (kind === 'mend' ? 0 : Math.floor(R() * 6) * 1.047) + (R() - 0.5) * 0.5, tone = 0.9 + 0.2 * R(), tilt = [(R() - 0.5) * 0.07, (R() - 0.5) * 0.07], r = 0.72 * sc;
        if (Math.abs(o) < C.oMax + 0.1 && put.every((q) => Math.hypot(q.d - dd, q.o - o) > (q.r + r) * 0.98)) { put.push({ d: dd, o, r }); if (inR(dd)) out.items.push({ type: 'prop', kind, d: dd, o, side: Math.sign(o), p: pt(dd, o), yaw, sc, tone, tilt, along: true }); }
        const an = R() * 6.28; dd += Math.abs(Math.cos(an)) * (0.7 + 0.8 * R()); o += Math.sin(an) * (0.8 + 0.7 * R()); if (Math.abs(o) > C.oMax) o = Math.sign(o) * (C.oMax - 1.2 * R());
      }
      d = Math.max(dd * 0.6 + d * 0.4, d) + lerp(C.step[0], C.step[1], t) * (0.25 + 1.5 * R() * R() + 0.3 * R());
    } }

  // ---------------------------------------------------------------- 3. 路緣石：短串、缺石、偶爾一塊補修新石
  for (const side of [-1, 1]) { const R = stream(cfg.seed * 17 + side + 9), C = cfg.kerb, inR = (a) => a >= (C.from ?? cfg.from) && a <= cfg.to; let d = cfg.origin + 5 + 8 * R();
    while (d < cfg.end) { const t = trace(d, cfg.curve), n = Math.max(1, Math.round(lerp(C.n[0], C.n[1], t) * (0.4 + 1.1 * R()))), o0 = C.o + 0.1 * R();
      for (let i = 0; i < n; i++) { const len = C.len * (0.85 + 0.35 * R()), miss = R() < 0.2 - 0.1 * t, mend = R() < 0.05 + 0.12 * t, c = d + len / 2, o = side * (o0 + 0.1 * (R() - 0.5)), yaw = (R() - 0.5) * 0.16, tone = 0.88 + 0.2 * R(), sinkK = R(); if (!miss && !block(side, c - 0.8, c + 0.8, true) && inR(c)) out.items.push({ type: 'prop', kind: mend ? 'mend' : 'kerb', d: c, o, side, p: pt(c, o), yaw, sc: len / 0.8, tone, along: true, edge: true, sinkK }); d += len + 0.03 + 0.05 * R(); }
      d += lerp(C.step[0], C.step[1], t) * (0.3 + 1.3 * R()); } }
  // 缺口補上世界座標（給檢查與地圖用）
  out.gaps = out.gaps.filter((g) => { for (const z of zones) if ((z.side === 0 || z.side === g.side) && z.b > g.d0 && z.a < g.d1) { if (z.a - g.d0 > g.d1 - z.b) g.d1 = z.a; else g.d0 = z.b; } return g.d1 - g.d0 >= 1.2; }); // 缺口裡有石堆等物時，只算放得下人的那一側
  for (const g of out.gaps) { g.d = (g.d0 + g.d1) / 2; g.w = +(g.d1 - g.d0).toFixed(2); g.p = pt(g.d, g.o); }
  // 塌落石堆也擋人：與畫面同一筆位置與大小（石堆外圍零星小石不算）
  for (const it of out.items) if (it.kind === 'pile') out.piles.push({ it, x: it.p[0], n: it.p[1], r: 0.62 * it.sc });
  // 碰撞包圍盒
  const bb = [1e9, -1e9, 1e9, -1e9]; for (const s of out.segs) for (const p of [s.a, s.b]) { bb[0] = Math.min(bb[0], p[0] - 1); bb[1] = Math.max(bb[1], p[0] + 1); bb[2] = Math.min(bb[2], p[1] - 1); bb[3] = Math.max(bb[3], p[1] + 1); }
  for (const q of out.piles) { bb[0] = Math.min(bb[0], q.x - 1.5); bb[1] = Math.max(bb[1], q.x + 1.5); bb[2] = Math.min(bb[2], q.n - 1.5); bb[3] = Math.max(bb[3], q.n + 1.5); }
  out.bb = bb; out.pt = pt; out.frame = frame;
  return out;
}
export function buildAll(ctx) { // 整條：主段（350–748 m）＋初見點段（到舊矮石垣終點），合併成同一份清單
  const A = buildRules(ctx), B = buildRules(ctx, CFG_CITY), n = A.runs.length;
  for (const q of [...B.items, ...B.segs]) if (q.run !== undefined) q.run += n;
  for (const side of [-1, 1]) { const last = (L, f) => L.filter((s) => s.side === side).sort((p, q) => f * (p.d0 - q.d0))[0], a = last(A.segs, -1), b = last(B.segs, 1); if (!a || !b) continue; // 兩段銜接處的缺口也登記，碰撞檢查才會走到
    const z = ctx.zones.filter((q) => (q.side === 0 || q.side === side) && q.b > a.d1 && q.a < b.d0), e = [a.d1, ...z.flatMap((q) => [q.a, q.b]), b.d0]; let g = null; for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] >= 1.2 && (!g || e[i + 1] - e[i] > g.d1 - g.d0)) g = { side, d0: e[i], d1: e[i + 1], o: (a.o + b.o) / 2, why: '段間' };
    if (g) { g.d = (g.d0 + g.d1) / 2; g.w = +(g.d1 - g.d0).toFixed(2); g.p = A.pt(g.d, g.o); A.gaps.push(g); } }
  for (const k of ['items', 'segs', 'piles', 'gaps', 'runs']) A[k].push(...B[k]);
  A.range = [A.range[0], B.range[1]]; A.bb = A.bb.map((v, i) => (i % 2 ? Math.max : Math.min)(v, B.bb[i])); return A;
}
export function hitSegs(rules, x, n) { // 點在任一牆段（膠囊形）或石堆（圓）內
  const b = rules.bb; if (x < b[0] || x > b[1] || n < b[2] || n > b[3]) return false;
  for (const s of rules.segs) { const dx = s.b[0] - s.a[0], dn = s.b[1] - s.a[1], l2 = dx * dx + dn * dn || 1, u = clamp(((x - s.a[0]) * dx + (n - s.a[1]) * dn) / l2, 0, 1), ex = x - s.a[0] - dx * u, en = n - s.a[1] - dn * u; if (ex * ex + en * en < s.half * s.half) return true; }
  for (const q of rules.piles) if (Math.abs(x - q.x) < q.r && Math.hypot(x - q.x, n - q.n) < q.r) return true;
  return false;
}
