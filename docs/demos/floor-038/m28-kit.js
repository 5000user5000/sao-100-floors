// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M28 重要建築：幾何核心。human_reviewed: false
// 建築座標：原點＝地塊中心地面，+X 向右、+Y 向上、+Z 朝街（正面）。所有構件收進幾個材質桶，最後每桶合併成一個 mesh。
// far＝遠景版：同一段程式、同一組尺寸，只略過 fine() 內的小件並降低圓弧分段，因此外框、屋頂與主要開口不會不同。
export const BUCKETS = ['ashlar', 'rubble', 'plaster', 'roof', 'wood', 'paint', 'glass', 'leaf', 'pave'];
const TILE = { ashlar: 1, rubble: 2.6, plaster: 2.4, roof: 1.6, wood: 1.3, paint: 1, glass: 1, leaf: 1, pave: 2.6 };
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), memo = new Map();
export const C = (h) => { if (Array.isArray(h)) return h; let c = memo.get(h); if (!c) { const v = parseInt(h.slice(1), 16); c = [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; memo.set(h, c); } return c; };
export const mul = (c, k) => C(c).map((v) => v * k), mix = (a, b, t) => C(a).map((v, i) => v + (C(b)[i] - v) * t);
const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => sc(a, 1 / (Math.hypot(...a) || 1));
export const V = { sub, add, sc, dot, cross, norm };

// 開口外形：o＝{ w, h, arch: 0｜'round'｜'seg', rise, round }，原點在開口底邊中點。g＝向外放大（底邊不動，round 除外）
export function openPath(o, g = 0, seg = 14, bottom = 0) { // 逆時針（從正面看）
  if (o.round) return Array.from({ length: seg * 2 }, (_, i) => { const a = (i / (seg * 2)) * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * (o.w / 2 + g), o.h / 2 + Math.sin(a) * (o.h / 2 + g)]; });
  const x = o.w / 2 + g, L = [[-x, -bottom], [x, -bottom]];
  if (!o.arch) return [...L, [x, o.h + g], [-x, o.h + g]];
  const { cy, R } = arcOf(o), a = Math.asin(Math.min(1, x / (R + g)));
  for (let i = 0; i <= seg; i++) { const t = a - (2 * a * i) / seg; L.push([Math.sin(t) * (R + g), cy + Math.cos(t) * (R + g)]); }
  return L;
}
export function arcOf(o) { const r = o.w / 2; if (o.arch === 'round') return { cy: o.h - r, R: r, spring: o.h - r }; const f = o.rise || o.w * 0.16, R = (r * r + f * f) / (2 * f); return { cy: o.h - R, R, spring: o.h - f }; }
export const topY = (o, x) => { if (!o.arch) return o.h; const { cy, R } = arcOf(o); return cy + Math.sqrt(Math.max(0, R * R - x * x)); };

export class Kit {
  constructor(T, { far = false, seed = 1, leaf = true } = {}) {
    Object.assign(this, { T, far, seed, leaf, rn: rng(seed * 7919 + 13), rnF: rng(seed * 104729 + 5), M: new T.Matrix4(), B: {}, tris: 0, rough: 0.75, metal: 0, quiet: 0 });
    for (const b of BUCKETS) this.B[b] = { p: [], n: [], u: [], c: [], x: [] };
    this.data = { floors: [], doors: [], windows: [], openings: [], solids: [], areas: [], notes: [] };
    this.seg = far ? 8 : 18;
  }
  fine(fn) { if (this.far) return; const r = this.rn; this.rn = this.rnF; fn(); this.rn = r; }
  at(p, r, fn) { const T = this.T, o = this.M; this.M = o.clone().multiply(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...(Array.isArray(r) ? r : [0, r || 0, 0]), 'YXZ')), new T.Vector3(1, 1, 1))); fn(); this.M = o; }
  pt(p) { const e = this.M.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; }
  dir(p) { const e = this.M.elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2], e[1] * p[0] + e[5] * p[1] + e[9] * p[2], e[2] * p[0] + e[6] * p[1] + e[10] * p[2]]; }
  sub() { return rng(Math.floor(this.rn() * 1e9)); } // 由主亂數抽一個種子：近遠兩版抽用次數不同時，後續擺設仍一致
  jit(c, a) { const k = 1 + (this.rnF() - 0.5) * 2 * a; return C(c).map((v) => v * k); }
  paint(rough, metal, fn) { const a = this.rough, b = this.metal; this.rough = rough; this.metal = metal; fn(); this.rough = a; this.metal = b; }

  // 三或四點，從外側看逆時針。n：每點法線（平滑面）；uv：每點 uv（公尺）；cs：每點顏色
  quad(mat, P, col, { n = null, uv = null, cs = null } = {}) {
    const W = P.map((q) => this.pt(q)), B = this.B[mat], tl = TILE[mat];
    let N = cross(sub(W[1], W[0]), sub(W[2], W[0])); if (Math.hypot(...N) < 1e-9 && W[3]) N = cross(sub(W[2], W[0]), sub(W[3], W[0])); if (Math.hypot(...N) < 1e-10) return; N = norm(N);
    let U;
    if (uv) U = uv; else if (mat === 'wood') { const e1 = sub(W[1], W[0]), e2 = sub(W[2], W[1]), a = norm(Math.hypot(...e1) >= Math.hypot(...e2) ? e1 : e2), b = cross(N, a), o = ((W[0][0] * 13.7 + W[0][2] * 7.3 + W[0][1] * 3.1) % 5); U = W.map((q) => [dot(q, a) + o, dot(q, b) + o * 1.7]); }
    else { const ax = Math.abs(N[0]), ay = Math.abs(N[1]), az = Math.abs(N[2]); U = W.map((q) => (ay > ax && ay > az ? [q[0], q[2]] : ax > az ? [q[2], q[1]] : [q[0], q[1]])); }
    const c0 = col && C(col), I = P.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of I) { const c = cs ? C(cs[i]) : c0, m = n ? norm(this.dir(n[i])) : N; B.p.push(...W[i]); B.n.push(...m); B.u.push(U[i][0] / tl, U[i][1] / tl); B.c.push(c[0], c[1], c[2]); B.x.push(W[i][1], this.rough, this.metal); }
    this.tris += I.length / 3;
  }
  // 方塊：底面中心 (x, y, z)；skip 省略的面 t b f(+z) k(−z) l r
  box(mat, x, y, z, w, h, d, col, skip = '') {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h, q = (P, s) => { if (!skip.includes(s)) this.quad(mat, P, col); };
    q([[a, y, f], [b, y, f], [b, t, f], [a, t, f]], 'f'); q([[b, y, e], [a, y, e], [a, t, e], [b, t, e]], 'k');
    q([[b, y, f], [b, y, e], [b, t, e], [b, t, f]], 'r'); q([[a, y, e], [a, y, f], [a, t, f], [a, t, e]], 'l');
    q([[a, t, f], [b, t, f], [b, t, e], [a, t, e]], 't'); q([[a, y, e], [b, y, e], [b, y, f], [a, y, f]], 'b');
  }
  // 兩點間的方木／鐵條
  bar(mat, p, q, w, h, col, up = [0, 1, 0]) {
    const d = norm(sub(q, p)); let s = cross(d, up); if (Math.hypot(...s) < 1e-3) s = [1, 0, 0]; s = norm(s); const u = cross(s, d), a = sc(s, w / 2), b = sc(u, h / 2);
    const R = (o) => [sub(sub(o, a), b), sub(add(o, a), b), add(add(o, a), b), add(sub(o, a), b)], A = R(p), Z = R(q);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(mat, [A[i], Z[i], Z[j], A[j]], col); }
    this.quad(mat, A, col); this.quad(mat, Z.slice().reverse(), col);
  }
  cyl(mat, p, q, r, col, { r1 = r, seg = this.far ? 6 : 10, cap = true } = {}) {
    const d = norm(sub(q, p)), s = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(d, s), P = (o, i, k) => { const a = (i / seg) * Math.PI * 2; return add(o, add(sc(s, Math.cos(a) * k), sc(u, Math.sin(a) * k))); }, N = (i) => { const a = (i / seg) * Math.PI * 2; return add(sc(s, Math.cos(a)), sc(u, Math.sin(a))); }, l = Math.hypot(...sub(q, p));
    for (let i = 0; i < seg; i++) { const a = N(i), b = N(i + 1), k = (Math.PI * 2 * r) / seg; this.quad(mat, [P(p, i, r), P(p, i + 1, r), P(q, i + 1, r1), P(q, i, r1)], col, { n: [a, b, b, a], uv: mat === 'wood' ? [[0, k * i], [0, k * (i + 1)], [l, k * (i + 1)], [l, k * i]] : null });
      if (cap) { if (r1 > 0.004) this.quad(mat, [q, P(q, i, r1), P(q, i + 1, r1)], col); this.quad(mat, [p, P(p, i + 1, r), P(p, i, r)], col); } }
  }
  // 旋轉體：profile＝[[半徑, y], …] 由下往上；a0..a1 可只做一段（0＝+Z）
  lathe(mat, x, y, z, prof, col, { seg = this.seg, a0 = 0, a1 = Math.PI * 2, jitter = 0, smooth = false } = {}) {
    const ns = prof.slice(1).map((q, i) => { const dr = q[0] - prof[i][0], dy = q[1] - prof[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    for (let j = 0; j < prof.length - 1; j++) { const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], nA = smooth && j ? norm([ns[j][0] + ns[j - 1][0], ns[j][1] + ns[j - 1][1], 0]) : ns[j], nB = smooth && j < ns.length - 1 ? norm([ns[j][0] + ns[j + 1][0], ns[j][1] + ns[j + 1][1], 0]) : ns[j];
      for (let i = 0; i < seg; i++) { const a = a0 + ((a1 - a0) * i) / seg, b = a0 + ((a1 - a0) * (i + 1)) / seg, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), rm = Math.max(r0, r1), P = [[x + sa * r0, y + y0, z + ca * r0], [x + sb * r0, y + y0, z + cb * r0], [x + sb * r1, y + y1, z + cb * r1], [x + sa * r1, y + y1, z + ca * r1]], n = [[sa * nA[0], nA[1], ca * nA[0]], [sb * nA[0], nA[1], cb * nA[0]], [sb * nB[0], nB[1], cb * nB[0]], [sa * nB[0], nB[1], ca * nB[0]]], uv = [[a * rm, y + y0], [b * rm, y + y0], [b * rm, y + y1], [a * rm, y + y1]], c = jitter ? this.jit(col, jitter) : col;
        if (r0 < 1e-4) this.quad(mat, [P[0], P[2], P[3]], c, { n: [n[0], n[2], n[3]], uv: [uv[0], uv[2], uv[3]] }); else if (r1 < 1e-4) this.quad(mat, [P[0], P[1], P[2]], c, { n: [n[0], n[1], n[2]], uv: [uv[0], uv[1], uv[2]] }); else this.quad(mat, P, c, { n, uv }); } }
  }
  ball(mat, x, y, z, r, col, seg = this.far ? 6 : 12) { this.lathe(mat, x, y, z, Array.from({ length: seg / 2 + 1 }, (_, i) => { const a = (i / (seg / 2)) * Math.PI; return [Math.sin(a) * r, r - Math.cos(a) * r]; }), col, { seg, smooth: true }); }

  // 平板：外框逆時針、孔任意方向；正面在 z1、背面 z0
  plate(mat, out, holes, z0, z1, col, { back = false, sides = true, front = true, sideCol = col, sideMat = mat } = {}) {
    const T = this.T, v = (q) => new T.Vector2(q[0], q[1]), all = [...out, ...holes.flat()], F = T.ShapeUtils.triangulateShape(out.map(v), holes.map((h) => h.map(v)));
    for (const [a, b, c] of F) { const A = all[a], B = all[b], D = all[c], ccw = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0, q = ccw ? [A, B, D] : [A, D, B];
      if (front) this.quad(mat, q.map((p) => [p[0], p[1], z1]), col); if (back) this.quad(mat, q.slice().reverse().map((p) => [p[0], p[1], z0]), col); }
    if (sides) { this.side(sideMat, out, z0, z1, sideCol); for (const h of holes) this.side(sideMat, h, z0, z1, sideCol, true); }
  }
  side(mat, L, z0, z1, col, hole = false, open = false) { // 沿路徑做側面，朝路徑右側（孔則朝孔內）
    const ar = L.reduce((s, a, i) => { const b = L[(i + 1) % L.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), P = !open && ar > 0 === hole ? L.slice().reverse() : L;
    for (let i = 0; i < P.length - (open ? 1 : 0); i++) { const a = P[i], b = P[(i + 1) % P.length]; this.quad(mat, [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], col); }
  }
  ring(mat, o, g0, g1, z0, z1, col, bottom = 0) { // 沿開口的框（g0 內、g1 外）；底邊不封（門）或 bottom>0 向下伸
    const s = this.far ? 8 : 16; if (o.round) { this.plate(mat, openPath(o, g1, s), [openPath(o, g0, s)], z0, z1, col); return; }
    const A = openPath(o, g1, s, bottom), B = openPath(o, g0, s, bottom), P = [A[1], ...A.slice(2), A[0], B[0], ...B.slice(2).reverse(), B[1]]; this.plate(mat, P, [], z0, z1, col);
  }

  // 線腳：沿 +X 長 L，profile＝[[外凸, y], …] 由下往上；m0/m1＝兩端是否斜接
  mould(mat, L, prof, col, m0 = false, m1 = false) {
    for (let i = 0; i < prof.length - 1; i++) { const [a, y0] = prof[i], [b, y1] = prof[i + 1]; this.quad(mat, [[m0 ? -a : 0, y0, a], [L + (m1 ? a : 0), y0, a], [L + (m1 ? b : 0), y1, b], [m0 ? -b : 0, y1, b]], col); }
    const cap = (x, rev) => { const P = [[0, prof[0][1]], ...prof, [0, prof[prof.length - 1][1]]].map(([o, y]) => [x, y, o]); for (let i = 1; i < P.length - 1; i++) { const q = [P[0], P[i], P[i + 1]]; this.quad(mat, rev ? q.reverse() : q, col); } };
    if (!m0) cap(0, false); if (!m1) cap(L, true);
  }
  // 牆面座標系：r＝[x0, x1, z0, z1]；面內 x 由左到右 0…L、z 朝外
  face(r, s, y, fn) { const [x0, x1, z0, z1] = r, H = Math.PI / 2; if (s === 'F') this.at([x0, y, z1], 0, () => fn(x1 - x0)); else if (s === 'R') this.at([x1, y, z1], H, () => fn(z1 - z0)); else if (s === 'B') this.at([x1, y, z0], Math.PI, () => fn(x1 - x0)); else this.at([x0, y, z0], -H, () => fn(z1 - z0)); }
  band(r, y, prof, mat, col, sides = 'FRBL', dent = null) { const nx = { F: 'R', R: 'B', B: 'L', L: 'F' }, pv = { F: 'L', L: 'B', B: 'R', R: 'F' };
    for (const s of sides) this.face(r, s, y, (L) => { this.mould(mat, L, prof, col, sides.includes(pv[s]), sides.includes(nx[s])); if (dent) this.fine(() => { const n = Math.round(L / dent.step), st = L / n; for (let i = 0; i < n; i++) this.box(mat, st * (i + 0.5), dent.y, dent.d / 2, dent.w, dent.h, dent.d, col, 'k'); }); }); }

  // 牆：開口 ops（x＝相對牆中心；y＝相對牆底）。底邊開口併入外框，其餘為孔；洞口側面往內 depth
  wall(mat, col, L, h, ops = [], { depth = 0.34, top = null, y0 = 0, reveal = null } = {}) {
    const s = this.far ? 8 : 16, low = ops.filter((o) => o.y - y0 < 1e-3 && !o.round).sort((a, b) => a.x - b.x), hi = ops.filter((o) => !low.includes(o)), out = [[0, y0]], sh = (o, P) => P.map(([x, y]) => [x + L / 2 + o.x, y + o.y]), rc = reveal || mul(col, 0.86);
    for (const o of low) { const P = sh(o, openPath(o, 0, s)), Q = [P[0], ...P.slice(2).reverse(), P[1]]; out.push(...Q); this.side(mat, Q, -(o.depth || depth), 0, rc, true, true); }
    out.push([L, y0]); out.push(...(top || [[L, h], [0, h]]));
    this.plate(mat, out, hi.map((o) => sh(o, openPath(o, 0, s))), 0, 0, col, { sides: false });
    for (const o of hi) this.side(mat, sh(o, openPath(o, 0, s)), -(o.depth || depth), 0, rc, true);
    for (const o of ops) this.at([L / 2 + o.x, o.y, 0], 0, () => { this.rec(o); if (o.draw) o.draw(this, { depth, ...o }); });
  }
  rec(o) { const p = this.pt([0, 0, 0]), n = this.dir([0, 0, 1]), r = (v) => Math.round(v * 100) / 100, e = { kind: o.kind || 'open', x: r(p[0]), y: r(p[1]), z: r(p[2]), w: o.w, h: o.h, facing: [r(n[0]), r(n[2])], arch: o.arch || 0, ...(o.name ? { name: o.name } : {}), ...(o.main ? { main: true } : {}) }; (o.kind === 'door' ? this.data.doors : o.kind === 'win' ? this.data.windows : this.data.openings).push(e); }
  // 量體：四面牆＋開口。F/R/B/L＝各面開口；sides＝要畫的面
  mass({ r, y = 0, h, mat = 'plaster', col, F = [], R = [], B = [], L = [], sides = 'FRBL', depth = 0.34, base = 0, solid = true, reveal = null }) {
    const O = { F, R, B, L };
    for (const s of sides) this.face(r, s, y, (l) => this.wall(mat, col, l, h, O[s], { depth, y0: -base, reveal }));
    if (solid) this.solid(r, y, y + h);
  }
  solid(r, y0, y1, kind = 'wall') { const c = [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([x, z]) => this.pt([x, 0, z])), X = c.map((q) => q[0]), Z = c.map((q) => q[2]), f = (v) => Math.round(v * 100) / 100, b = this.pt([0, 0, 0])[1]; this.data.solids.push({ kind, r: [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)].map(f), y: [f(b + y0), f(b + y1)] }); }
  floor(name, y, h, r) { this.data.floors.push({ name, y, h, r }); }
  area(name, r, y = 0) { this.data.areas.push({ name, r, y }); }

  // ---------------------------------------------------------------- 屋面：P[0]→P[1] 為簷口（從上方看逆時針），近景鋪立體筒瓦
  slope(P, col, { th = 0.1, under = '#7a5a3c', rib = true, step = 0.29, bucket = 'roof' } = {}) {
    const s = norm(sub(P[1], P[0])), n = norm(cross(s, sub(P[P.length - 1], P[0]))), t = cross(n, s), up = sc(n, th), Q = P.map((p) => add(p, up)), S = P.map((p) => { const d = sub(p, P[0]); return [dot(d, s), dot(d, t)]; }), c0 = mul(col, rib && !this.far ? 0.62 : 0.8);
    for (let i = 1; i < Q.length - 1; i++) { this.quad(bucket, [Q[0], Q[i], Q[i + 1]], c0, { uv: [S[0], S[i], S[i + 1]] }); this.quad('wood', [P[0], P[i + 1], P[i]], under); }
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; this.quad(bucket, [P[i], P[j], Q[j], Q[i]], mul(col, 0.8)); }
    if (!rib) return;
    this.fine(() => { const X = S.map((q) => q[0]), x0 = Math.min(...X), x1 = Math.max(...X), n1 = Math.max(1, Math.round((x1 - x0) / step)), st = (x1 - x0) / n1, r = st * 0.3, at = (a, b, o) => add(add(add(P[0], sc(s, a)), sc(t, b)), sc(n, th + o));
      for (let i = 0; i < n1; i++) { const x = x0 + st * (i + 0.5), ys = []; for (let k = 0; k < S.length; k++) { const a = S[k], b = S[(k + 1) % S.length]; if ((a[0] <= x) !== (b[0] <= x)) ys.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); } ys.sort((a, b) => a - b);
        for (let k = 0; k + 1 < ys.length; k += 2) { const y0 = ys[k] - 0.04, y1 = ys[k + 1], m = Math.max(1, Math.round((y1 - y0) / 0.46)), d = (y1 - y0) / m; if (y1 - y0 < 0.08) continue;
          for (let q = 0; q < m; q++) { const a = y0 + d * q, b = a + d + 0.02, c = this.jit(col, 0.2), R = [r * 1.12, r * 0.92], ang = [0, 1.05, 2.09, Math.PI], pt = (e, w, y, l) => at(x + Math.cos(e) * w, y, Math.sin(e) * w * 1.05 + l), nn = (e) => add(sc(s, Math.cos(e)), sc(n, Math.sin(e)));
            for (let e = 0; e < 3; e++) this.quad(bucket, [pt(ang[e], R[0], a, 0.02), pt(ang[e], R[1], b, 0), pt(ang[e + 1], R[1], b, 0), pt(ang[e + 1], R[0], a, 0.02)], c, { n: [nn(ang[e]), nn(ang[e]), nn(ang[e + 1]), nn(ang[e + 1])], uv: [[x, a], [x, b], [x + 0.1, b], [x + 0.1, a]] });
            this.quad(bucket, [pt(ang[0], R[0], a, 0.02), pt(ang[1], R[0], a, 0.02), pt(ang[2], R[0], a, 0.02), pt(ang[3], R[0], a, 0.02)], mul(c, q ? 0.7 : 0.45), { uv: [[x, a], [x, a], [x, a], [x, a]] }); } } } });
  }
  ridge(p, q, col, r = 0.15, bucket = 'roof') { // 脊瓦（屋脊與斜脊）
    const l = Math.hypot(...sub(q, p)), n = this.far ? 1 : Math.max(1, Math.round(l / 0.45)), d = norm(sub(q, p)), s = norm(cross(d, [0, 1, 0])), u = cross(s, d), A = [-0.35, 0.5, 1.57, 2.64, 3.49], P = (o, a, k, e) => add(o, add(sc(s, Math.cos(a) * k), sc(u, Math.sin(a) * k + e)));
    for (let i = 0; i < n; i++) { const a = add(p, sc(d, (l * i) / n)), b = add(p, sc(d, (l * (i + 1)) / n + 0.03)), c = this.far ? mul(col, 0.95) : this.jit(col, 0.14), N = (e) => add(sc(s, Math.cos(e)), sc(u, Math.sin(e))), k = this.far ? r : r * 1.1;
      for (let e = 0; e < 4; e++) this.quad(bucket, [P(a, A[e], k, 0), P(b, A[e], r, 0), P(b, A[e + 1], r, 0), P(a, A[e + 1], k, 0)], c, { n: [N(A[e]), N(A[e]), N(A[e + 1]), N(A[e + 1])], uv: [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]] });
      this.quad(bucket, [P(a, A[0], k, 0), P(a, A[1], k, 0), P(a, A[2], k, 0), P(a, A[3], k, 0)], mul(c, 0.7)); this.quad(bucket, [P(b, A[3], r, 0), P(b, A[2], r, 0), P(b, A[1], r, 0), P(b, A[0], r, 0)], mul(c, 0.7)); }
  }
  // 山牆頂。axis＝屋脊方向；ov 簷口出挑、og 山牆出挑；ends：要做的山牆端（'0'＝小座標端、'1'＝大座標端）；ops0/ops1 山牆三角內開口（y 相對簷高）
  gable({ r, y, rise, axis = 'x', ov = 0.55, og = 0.4, col = '#c56f47', wmat = 'plaster', wcol, ops0 = [], ops1 = [], ends = '01', tails = true, under, bucket = 'roof', cop = null }) {
    const [x0, x1, z0, z1] = r, X = axis === 'x', a0 = X ? x0 : z0, a1 = X ? x1 : z1, b0 = X ? z0 : x0, b1 = X ? z1 : x1, bm = (b0 + b1) / 2, hw = (b1 - b0) / 2, k = rise / hw, ye = y - k * ov, A0 = a0 - (ends.includes('0') ? og : 0), A1 = a1 + (ends.includes('1') ? og : 0), P = (a, b, yy) => (X ? [a, yy, b] : [b, yy, a]);
    const f = [P(A0, b1 + ov, ye), P(A1, b1 + ov, ye), P(A1, bm, y + rise), P(A0, bm, y + rise)], g = [P(A1, b0 - ov, ye), P(A0, b0 - ov, ye), P(A0, bm, y + rise), P(A1, bm, y + rise)];
    const fix = (Q) => (X ? Q : [Q[1], Q[0], Q[3], Q[2]]); this.slope(fix(f), col, { under, bucket }); this.slope(fix(g), col, { under, bucket }); const c = Math.sqrt(1 + k * k), yr = y + rise + 0.1 * c - 0.02; this.ridge(P(A0, bm, yr), P(A1, bm, yr), col, 0.15, bucket);
    const s0 = X ? 'L' : 'B', s1 = X ? 'R' : 'F';
    [[s0, '0', ops0], [s1, '1', ops1]].forEach(([s, e, ops]) => { if (!ends.includes(e)) return; this.face(r, s, y, (l) => { this.wall(wmat, wcol, l, 0, ops, { top: [[l / 2, rise]], depth: 0.3 });
      for (const sg of [0, 1]) { const px = sg ? l + ov : -ov, q = [px, -k * ov, og + 0.03], m = [l / 2, rise, og + 0.03]; this.bar('wood', [q[0], q[1] - 0.04, q[2]], [m[0], m[1] - 0.04, m[2]], 0.06, 0.26, cop || '#6b4a30'); } }); });
    if (tails) this.fine(() => { const n = Math.round((a1 - a0) / 0.62); for (let i = 0; i <= n; i++) { const a = a0 + 0.08 + ((a1 - a0 - 0.16) * i) / n; for (const sg of [-1, 1]) { const b = sg < 0 ? b0 : b1; this.bar('wood', P(a, b - sg * 0.1, y + k * 0.1 - 0.1), P(a, b + sg * (ov - 0.08), y - k * (ov - 0.08) - 0.1), 0.1, 0.14, '#6b4a30'); } } });
  }
  hip({ r, y, rise, ov = 0.55, col = '#c56f47', tails = true, under, bucket = 'roof', k: kk = null }) {
    const [x0, x1, z0, z1] = r, X = x1 - x0 >= z1 - z0, hw = Math.min(x1 - x0, z1 - z0) / 2, k = rise / hw, e = ov, ye = y - k * ov, c = [(x0 + x1) / 2, (z0 + z1) / 2], a = [x0 - e, ye, z1 + e], b = [x1 + e, ye, z1 + e], d = [x1 + e, ye, z0 - e], f = [x0 - e, ye, z0 - e], R0 = X ? [x0 + hw, y + rise, c[1]] : [c[0], y + rise, z1 - hw], R1 = X ? [x1 - hw, y + rise, c[1]] : [c[0], y + rise, z0 + hw], o = { under, bucket }, pt = Math.hypot(R1[0] - R0[0], R1[2] - R0[2]) < 0.02;
    if (pt) { for (const [p, q] of [[a, b], [b, d], [d, f], [f, a]]) this.slope([p, q, R0], col, o); } else if (X) { this.slope([a, b, R1, R0], col, o); this.slope([b, d, R1], col, o); this.slope([d, f, R0, R1], col, o); this.slope([f, a, R0], col, o); } else { this.slope([a, b, R0], col, o); this.slope([b, d, R1, R0], col, o); this.slope([d, f, R1], col, o); this.slope([f, a, R0, R1], col, o); }
    const up = (p) => [p[0], p[1] + 0.1 * Math.sqrt(1 + k * k) - 0.02, p[2]]; for (const [p, q] of X ? [[a, R0], [f, R0], [b, R1], [d, R1]] : [[a, R0], [b, R0], [d, R1], [f, R1]]) this.ridge(up(p), up(q), col, 0.13, bucket); if (!pt) this.ridge(up(R0), up(R1), col, 0.15, bucket);
    if (tails) this.fine(() => { for (const s of 'FRBL') this.face(r, s, y, (l) => { const n = Math.round(l / 0.62); for (let i = 0; i <= n; i++) { const x = 0.08 + ((l - 0.16) * i) / n; this.bar('wood', [x, k * 0.1 - 0.1, -0.1], [x, -k * (ov - 0.08) - 0.1, ov - 0.08], 0.1, 0.14, '#6b4a30'); } }); });
  }
  // 單坡：hi＝高的一側
  shed({ r, y, rise, hi = 'B', ov = 0.4, col = '#c56f47', under, side = 0.3, bucket = 'roof' }) {
    const [x0, x1, z0, z1] = r, w = hi === 'B' || hi === 'F', D = w ? z1 - z0 : x1 - x0, k = rise / D, lo = y - k * ov, s = side;
    if (hi === 'B') this.slope([[x0 - s, lo, z1 + ov], [x1 + s, lo, z1 + ov], [x1 + s, y + rise, z0], [x0 - s, y + rise, z0]], col, { under, bucket });
    if (hi === 'F') this.slope([[x1 + s, lo, z0 - ov], [x0 - s, lo, z0 - ov], [x0 - s, y + rise, z1], [x1 + s, y + rise, z1]], col, { under, bucket });
    if (hi === 'L') this.slope([[x1 + ov, lo, z1 + s], [x1 + ov, lo, z0 - s], [x0, y + rise, z0 - s], [x0, y + rise, z1 + s]], col, { under, bucket });
    if (hi === 'R') this.slope([[x0 - ov, lo, z0 - s], [x0 - ov, lo, z1 + s], [x1, y + rise, z1 + s], [x1, y + rise, z0 - s]], col, { under, bucket });
  }
  // 圓頂（釉瓦鱗片以逐片色差表現）
  dome(x, y, z, r, h, col, { seg = this.far ? 20 : 72, rows = this.far ? 7 : 22, ribs = 8, ribCol = '#d8ccb0', rough = 0.4, jitter = 0.13 } = {}) {
    this.paint(rough, 0, () => { const P = Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows) * Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * h]; }); P[rows][0] = 0; if (this.far) this.lathe('paint', x, y, z, P, col, { seg, smooth: true }); else { const w = this.rn; this.rn = this.rnF; this.lathe('paint', x, y, z, P, col, { seg, smooth: true, jitter }); this.rn = w; } });
    if (ribs) for (let i = 0; i < ribs; i++) { const a = ((i + 0.5) / ribs) * Math.PI * 2, m = this.far ? 5 : 12; for (let j = 0; j < m; j++) { const t0 = (j / m) * 1.5, t1 = ((j + 1) / m) * 1.5, q = (t) => [x + Math.sin(a) * Math.cos(t) * (r + 0.03), y + Math.sin(t) * (h + 0.03), z + Math.cos(a) * Math.cos(t) * (r + 0.03)]; this.bar('plaster', q(t0), q(t1), 0.14, 0.1, ribCol, [Math.sin(a), 0.01, Math.cos(a)]); } }
  }

  build(mats, name = 'm28') {
    const T = this.T, g = new T.Group(); g.name = name;
    for (const b of BUCKETS) { const B = this.B[b]; if (!B.p.length) continue; const q = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
      q.setAttribute('position', f(B.p, 3)); q.setAttribute('normal', f(B.n, 3)); q.setAttribute('uv', f(B.u, 2)); q.setAttribute('color', f(B.c, 3)); q.setAttribute('aX', f(B.x, 3));
      const m = new T.Mesh(q, mats[b]); m.name = `${name}-${b}`; m.castShadow = b !== 'pave'; m.receiveShadow = true; g.add(m); }
    return g;
  }
}
