// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M32 重要建築與據點的落地：基座高度、門前台階、可走範圍與碰撞（需要 three 的數學類別，Node 可驗）。human_reviewed: false
// plan32({ T, W2, M8, M10 })：要在 plan31 之前執行。M28 的 14 棟放進 1–14 號地塊、三個據點地塊換成 M28 據點；15 號沒有對應模型，維持佔位。不動街道、鄰屋與排版資料。
// 建築座標：原點＝地塊中心、+X＝面向正面時的右手邊、+Z＝朝街。基座頂 Y0＝地塊內最高的地面＋6 公分，所以沒有任何一面埋進坡裡；低側是石基座，門前做台階。
// 要改哪一棟怎麼上去：STAIRS（[x 中心, 寬, 級高, 級深]，可以不只一座）。要改據點用哪個樣本：POSTS。
// 可走範圍不靠手寫：把遠景版幾何、基座、欄牆、台階畫進 0.2 m 一格的高度圖，再從街面一格一格走進去，走得到的才算可站。擺設、欄杆、門扇、柱子因此都擋人。
import { buildLandmark } from './m28-landmarks.js';

export const STAIRS = { 1: [[-3, 4]], 2: [[-1.6, 5, 0.18, 0.26]], 4: [[-2.7, 2.1, 0.175, 0.27]], 5: [[0, 3.6]], 7: [[0, 12]], 8: [[7.1, 4.4]], 10: [[0.6, 4.4]], 11: [[0, 8]], 12: [[0, 8]], 14: [[0.2, 3.5]] };
// 據點：編號是 lot.post（1 西區、2 東區、3 城門附近）。w、d＝屋身，配合原地塊縮放；兩側留出簷的寬度，屋簷不伸進鄰屋
export const POSTS = { 1: { id: 'g4', p: { w: 9.2, d: 7.4 } }, 2: { id: 'g1', p: { w: 5.8, d: 8 } }, 3: { id: 'g2', p: { w: 6, d: 9.2 } } };
export const RES = 0.2, RISE = 0.165, RUN = 0.3, CURB = 0.06;
const PAD = 0.3, hyp = Math.hypot, FREE = 0.24; // PAD：人的半徑；FREE：一格能跨的高差（一級台階）

export function plan32({ T, W2, M8, M10 }) {
  const P = M10.PLAN, { fromC, toC, cityFloor: G } = W2, t0 = Date.now(), w = (d) => { const a = fromC(0, 0), b = fromC(d[0], d[1]); return [b[0] - a[0], -(b[1] - a[1])]; };
  const lots = P.plots.filter((L) => (L.type === 'named' && L.no !== 15) || L.post), sites = [], errs = [];
  for (const L of lots) {
    const post = L.post ? POSTS[L.post] : null, id = post ? post.id : L.no, o = w(L.out), t = w(L.t), sg = Math.sign(o[1] * t[0] - o[0] * t[1]), hw = L.w / 2, hd = L.d / 2; // 建築 X ＝ cross(上, 朝街)；sg＝它和 lot.t 同向（1）或反向（−1）
    const uv = (x, z) => [L.c[0] + L.t[0] * sg * x + L.out[0] * z, L.c[1] + L.t[1] * sg * x + L.out[1] * z], g = (x, z) => G(uv(x, z)[0]), gMax = Math.max(g(-hw, hd), g(hw, hd), g(-hw, -hd), g(hw, -hd)), gMin = Math.min(g(-hw, hd), g(hw, hd), g(-hw, -hd), g(hw, -hd)), Y0 = gMax + CURB;
    const params = post ? { ...post.p, lotD: L.d } : null, B = buildLandmark(T, null, id, { far: true, raw: true, pave: false, params }), D = B.data;
    const S = { no: L.no || 0, post: L.post || 0, key: L.no ? `n${L.no}` : `p${L.post}`, id, name: D.name, L, w: L.w, d: L.d, hw, hd, sg, uv, g, Y0, gMin, gMax, K: B.K, data: D, params, ry: Math.atan2(o[0], o[1]), org: [fromC(...L.c)[0], Y0, -fromC(...L.c)[1]] };
    S.loc = (u, v) => { const a = u - L.c[0], b = v - L.c[1]; return [sg * (a * L.t[0] + b * L.t[1]), a * L.out[0] + b * L.out[1]]; };
    const main = D.doors.find((q) => q.main); S.door = main;
    // ---- 台階：沿低的一側算級數；街邊放不下的長度往地塊裡退
    S.stairs = []; for (const [x, wd, rise = RISE, run = RUN] of post ? [[main.x, 2.8]] : STAIRS[L.no] || []) { const low = (z) => Math.min(g(x - wd / 2, z), g(x + wd / 2, z)); if (Y0 - low(hd) < 0.2) continue;
      let ext = 0; ext: for (; ext < 8; ext += 0.1) for (let k = -4; k <= 4; k++) { const [u, v] = uv(x + (k / 8) * (wd + 0.8), hd + 0.12 + ext); if (P.streetD(u, v) < 0.06 || P.propAt(u, v)) break ext; }
      let n = 1, z1 = hd; for (; n < 40; n++) { z1 = hd + Math.max(0, Math.min(n * run, ext - 0.05)); if (n * rise >= Y0 - low(z1)) break; } const len = n * run, drop = Y0 - low(z1), z0 = z1 - len; S.stairs.push({ x, w: wd, n, run, len, rise: drop / n, z0, z1, drop, recess: Math.max(0, hd - z0) }); }
    terrace(S, P); raster(S, T); sites.push(S);
  }
  // ---------------------------------------------------------------- 可走範圍：從街面走進去
  const other = (S, u, v) => { const O = P.lotAt(u, v, 0.4); return O && O !== S.L; };
  for (const S of sites) walk(S, P, other, G);
  for (const S of sites) { if (!S.reach.door) errs.push(`${S.key} 的門口走不到街面`); }
  if (errs.length) throw Object.assign(new Error(`M32：${errs.join('、')}`), { sites });
  // ---------------------------------------------------------------- 以上都成功才改動配置
  const undo = []; for (const S of sites) { const L = S.L; L.lm32 = true; undo.push(() => { delete L.lm32; delete L.body32; });
    { const W = S.data.solids.filter((q) => q.kind === 'wall' && q.y[1] > 3.5), r = [Math.min(...W.map((q) => q.r[0])), Math.max(...W.map((q) => q.r[1])), Math.min(...W.map((q) => q.r[2])), Math.max(...W.map((q) => q.r[3]))], c = S.uv((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), k = P.cornersOf(c, L.t, r[1] - r[0], r[3] - r[2]); L.body32 = { c, t: L.t, w: r[1] - r[0], d: r[3] - r[2], u0: Math.min(...k.map((q) => q[0])), u1: Math.max(...k.map((q) => q[0])), v0: Math.min(...k.map((q) => q[1])), v1: Math.max(...k.map((q) => q[1])) }; } // 屋身範圍：m23 的牆腳暗部照屋身算，前庭才不會整片變暗
    if (S.post) { L.m28 = true; undo.push(() => { delete L.m28; }); // 據點原本和鄰棟共牆，鄰棟那面側牆沒畫；換成獨棟後要補出來
      for (const O of P.plots) { if (O === L || !(O.hide || O.join) || hyp(O.c[0] - L.c[0], O.c[1] - L.c[1]) > 16) continue; for (const [bit, x] of [[1, -1], [2, 1]]) { const q = [O.c[0] + O.t[0] * x * (O.w / 2 + 0.45), O.c[1] + O.t[1] * x * (O.w / 2 + 0.45)]; if (P.localD(L, q[0], q[1]) < 0.1 && (O.hide | O.join) & bit) { const a = O.hide, b = O.join; O.hide &= ~bit; O.join &= ~bit; undo.push(() => { O.hide = a; O.join = b; }); } } } } }
  const prop0 = P.propAt, inStair = (u, v) => sites.some((S) => { const [x, z] = S.loc(u, v); return S.pad(x, z); }), geo0 = P.geoHook;
  P.propAt = (u, v) => prop0(u, v) || inStair(u, v); // 街面上的台階：地面不可站（改站台階），M31 的門前小物也會避開
  P.geoHook = (c) => { if (geo0) geo0(c); for (const S of sites) terraceGeo(c, S); };
  const decks = sites.map((S) => ({ id: `m32-${S.key}`, solid: true, bb: S.bb(fromC), yAt: (x, n) => { const [u, v] = toC(x, n); return S.at(u, v); } })); M8.DECKS.push(...decks);
  P.m32 = { sites, blocked: (u, v) => sites.some((S) => S.inside(u, v) && S.at(u, v) === null), undo: () => { P.propAt = prop0; P.geoHook = geo0; for (const f of undo) f(); for (const d of decks) { const i = M8.DECKS.indexOf(d); if (i >= 0) M8.DECKS.splice(i, 1); } delete P.m32; } };
  return { sites: sites.map((S) => ({ key: S.key, id: S.id, name: S.name, c: S.L.c, lot: [S.w, S.d], Y0: +S.Y0.toFixed(2), wall: +(S.Y0 - S.gMin).toFixed(2), stairs: S.stairs.map((s) => ({ x: s.x, w: s.w, n: s.n, rise: +s.rise.toFixed(3), recess: +s.recess.toFixed(2) })), door: S.reach })), ms: Date.now() - t0 };
}

// ---------------------------------------------------------------- 基座與欄牆：記成建築座標的方塊，畫圖與碰撞共用
function terrace(S, P) {
  const { hw, hd, g, Y0 } = S, W = (S.walls = []), R = (S.rails = []), low = S.data.solids.filter((q) => q.y[0] < 0.6);
  const gapF = S.stairs.map((s) => [s.x - s.w / 2 - 0.3, s.x + s.w / 2 + 0.3]);
  for (const [k, p, q] of [['F', [-hw, hd], [hw, hd]], ['R', [hw, hd], [hw, -hd]], ['B', [hw, -hd], [-hw, -hd]], ['L', [-hw, -hd], [-hw, hd]]]) { // 逐邊：由左到右（面向該面），內側在左後方
    const l = hyp(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], at = (s) => [p[0] + d[0] * s, p[1] + d[1] * s], drop = (s) => Y0 - g(...at(s)), gaps = k === 'F' ? S.stairs.filter((s) => s.recess > 0.02).map((s) => [s.x - s.w / 2 + hw, s.x + s.w / 2 + hw]) : [];
    let s = 0; const cuts = [...gaps.flat(), l].sort((a, b) => a - b); for (const c of cuts) { while (s < c - 0.01) { let e = Math.min(c, s + 5); if (c - e < 1.6) e = c; if (!gaps.some(([a, b]) => (s + e) / 2 > a && (s + e) / 2 < b)) W.push({ k, p: at(s), q: at(e), l: e - s }); s = e; } }
    // 欄牆：高差 0.5 m 以上、裡面有人走得到、M28 自己沒有矮牆的地方
    const inn = [d[1], -d[0]]; let r0 = null; const flush = (e) => { if (r0 !== null && e - r0 > 0.6) R.push({ p: at(r0), q: at(e), l: e - r0, n: inn }); r0 = null; }; void P;
    for (let x = 0; x <= l + 0.01; x += 0.25) { const e = Math.min(x, l), a = at(e), i1 = [a[0] + inn[0] * 0.25, a[1] + inn[1] * 0.25], i2 = [a[0] + inn[0] * 0.75, a[1] + inn[1] * 0.75], hit = (m, pad) => low.some((o) => m[0] > o.r[0] - pad && m[0] < o.r[1] + pad && m[1] > o.r[2] - pad && m[1] < o.r[3] + pad); const need = drop(e) > 0.5 && !(k === 'F' && gapF.some(([u, v]) => a[0] > u && a[0] < v)) && !hit(i1, 0.3) && !hit(i2, 0.12); if (need && r0 === null) r0 = e; if (!need) flush(e - 0.25); } flush(l); }
}
const RAILH = 0.78;
function terraceGeo(c, S) { // 寫進 m24 的石材桶：和水池、花床、井同一種材質，不多一次 draw call。c 見 m24-geo 的 geoHook
  const { use, face, box, fuv, rn, mul, C: { CAP, DK, WA } } = c, { L, sg, Y0, g } = S, sd = S.no * 13 + S.post * 7 + 3;
  const edge = (p, q) => { const a = S.uv(...p), b = S.uv(...q), l = hyp(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], m = S.uv((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), n = [-t[1], t[0]], inn = (L.c[0] - m[0]) * n[0] + (L.c[1] - m[1]) * n[1] > 0 ? 1 : -1; return { F: fuv(a[0], a[1], 0, t), l, i: inn, g: (x) => g(p[0] + ((q[0] - p[0]) * x) / l, p[1] + ((q[1] - p[1]) * x) / l) }; }, lh = (i, a, b) => (i > 0 ? [a, b] : [-b, -a]);
  use('stone'); c.setK(0);
  S.walls.forEach((e, i) => { const { F, l, i: s, g: h } = edge(e.p, e.q), j = rn(sd, i), col = mul(WA[Math.floor(rn(sd, i + 20) * 4)], 0.95 + 0.1 * rn(sd, i + 30)), yt = Y0 - 0.17; c.setOX(sd + i * 3.7); const x1 = l; // 牆面：低處較深、有潮痕
    const y = (x, k) => { const a = h(x) - 0.45; return a + (yt - a) * k; }; if (Math.max(yt - h(0), yt - h(x1)) > 0.02) for (const [k0, k1, c0, c1, a0, a1] of [[0, 0.45, mul(DK, 0.92), mul(col, 0.88), 0.6, 0.25], [0.45, 1, mul(col, 0.88), col, 0.25, 0]]) face(F, [[0, y(0, k0), 0], [x1, y(x1, k0), 0], [x1, y(x1, k1), 0], [0, y(0, k1), 0]], [c0, c0, c1, c1], [x1 / 2, yt, s * 6], [[0, 0.1, a0, j], [0, 0.1, a0, j], [0, 0.3, a1, j], [0, 0.3, a1, j]]);
    box(F, -0.05, x1 + 0.05, yt, Y0, ...lh(s, -0.06, 0.42), mul(CAP, 0.94 + 0.08 * rn(i, sd)), { bot: true, aw: [0.3, 0.1, 0.15, 0.3] }); }); // 壓頂
  S.rails.forEach((e, i) => { const { F, l, i: s } = edge(e.p, e.q), col = WA[(i + sd) % 4]; c.setOX(i * 2.3 + sd); box(F, 0, l, Y0 - 0.02, Y0 + RAILH - 0.12, ...lh(s, 0.06, 0.32), col, { cb: DK, top: false, aw: [0, 0.2, 0.2, rn(i, sd)] }); box(F, -0.03, l + 0.03, Y0 + RAILH - 0.12, Y0 + RAILH, ...lh(s, 0, 0.38), CAP, { bot: true }); const n = Math.max(1, Math.round(l / 4.5)); for (let k = 0; k <= n; k++) { const x = 0.2 + ((l - 0.4) * k) / n; box(F, x - 0.2, x + 0.2, Y0 - 0.02, Y0 + RAILH + 0.12, ...lh(s, -0.02, 0.4), CAP, { aw: [0.4, 0.1, 0.1, 0.3] }); } });
  const F = (() => { const f = fuv(L.c[0], L.c[1], 0, [L.t[0], L.t[1]]), zs = -L.t[1] * L.out[0] + L.t[0] * L.out[1]; return (a, h, b) => f(a * sg, h, b * zs); })(); // 建築座標 → 世界
  S.stairs.forEach((s, i) => { c.setOX(sd + i); const x0 = s.x - s.w / 2, x1 = s.x + s.w / 2, col = WA[(i + sd) % 4]; for (let k = 0; k < s.n; k++) { const top = Y0 - s.rise * k, z = s.z0 + s.run * k, cc = mul(col, 0.94 + 0.1 * rn(sd, k)), lo = Math.min(g(x0, s.z1), g(x1, s.z1)) - 0.35; if (k) box(F, x0, x1, k === s.n - 1 ? lo : top - s.rise * 1.6, top, z - s.run, z, mul(cc, 1.04), { cb: mul(cc, 0.78), skip: [0] }); } // 第一級就是基座頂緣
    // 最後一級就是街面本身，不另外畫（畫了會和地面同高而閃爍）
    for (const e of [-1, 1]) { const a = e < 0 ? x0 - 0.36 : x1, b = a + 0.36, zf = Math.max(S.hd - 0.02, s.z0), y = (z) => Y0 - (s.rise * Math.max(0, z - s.z0)) / s.run; // 兩側收邊矮牆：順著台階往下
      if (s.recess > 0.05) box(F, a, b, Math.min(g(a, S.hd), g(b, S.hd)) - 0.4, Y0 - 0.005, s.z0 - 0.1, S.hd - 0.02, CAP, { cb: DK, aw: [0, 0.2, 0.3, 0.4] });
      const z1 = s.z1 - 0.05, q = (x, h, z) => [x, h, z], gl = Math.min(g(a, z1), g(b, z1)) - 0.4, hi = (z) => y(z) + 0.2, V = [[a, zf], [b, zf], [b, z1], [a, z1]], ctr = [(a + b) / 2, (gl + Y0) / 2, (zf + z1) / 2]; if (z1 - zf < 0.4) continue; for (let m = 0; m < 4; m++) { const A = V[m], B = V[(m + 1) % 4]; face(F, [q(A[0], gl, A[1]), q(B[0], gl, B[1]), q(B[0], hi(B[1]), B[1]), q(A[0], hi(A[1]), A[1])], [DK, DK, col, col], ctr, [0, 0.2, 0.3, 0.4]); } face(F, V.map((A) => q(A[0], hi(A[1]), A[1])), CAP, [ctr[0], -99, ctr[2]], [0.3, 0.1, 0.1, 0.3]); } });
  c.setK(1);
}
export const padTop = (S) => { // 基座頂面：整塊地塊扣掉往裡退的台階（建築座標的長方形）
  const { hw, hd } = S, cut = S.stairs.filter((s) => s.recess > 0.02).sort((a, b) => a.x - b.x), z = Math.min(hd, ...cut.map((s) => s.z0)), o = [[-hw + 0.4, hw - 0.4, -hd + 0.4, cut.length ? z : hd - 0.4]]; if (!cut.length) return o; let x = -hw + 0.4; for (const s of cut) { o.push([x, s.x - s.w / 2, z, hd - 0.4]); if (s.z0 > z + 0.01) o.push([s.x - s.w / 2, s.x + s.w / 2, z, s.z0]); x = s.x + s.w / 2; } o.push([x, hw - 0.4, z, hd - 0.4]); return o; };

// ---------------------------------------------------------------- 高度圖
function raster(S, T) {
  void T; const { hw, hd, K } = S, m = 0.8, zB = Math.max(hd, ...S.stairs.map((s) => s.z1)) + m, X0 = -hw - m, Z0 = -hd - m, nx = Math.ceil((2 * hw + 2 * m) / RES), nz = Math.ceil((zB - Z0) / RES), N = nx * nz, F = new Float32Array(N).fill(-9), ymax = Math.max(...S.data.doors.filter((q) => q.y < 1.6).map((q) => q.y)) + 0.06;
  Object.assign(S, { X0, Z0, nx, nz }); const inLot = (x, z) => Math.abs(x) < hw && Math.abs(z) < hd, cell = (i, j) => j * nx + i;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (i + 0.5) * RES, z = Z0 + (j + 0.5) * RES; let y = inLot(x, z) ? 0 : -9; for (const s of S.stairs) if (Math.abs(x - s.x) < s.w / 2 && z > s.z0 && z < s.z1) y = -(s.rise * (z - s.z0)) / s.run; F[cell(i, j)] = y; }
  const over = (P, f) => { const xs = P.map((p) => p[0]), zs = P.map((p) => p[2]), i0 = Math.max(0, Math.floor((Math.min(...xs) - X0) / RES)), i1 = Math.min(nx - 1, Math.floor((Math.max(...xs) - X0) / RES)), j0 = Math.max(0, Math.floor((Math.min(...zs) - Z0) / RES)), j1 = Math.min(nz - 1, Math.floor((Math.max(...zs) - Z0) / RES)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(i, j); };
  const TR = []; for (const [b, B] of Object.entries(K.B)) { if (b === 'leaf' && !B.p.length) continue; for (let i = 0; i < B.p.length; i += 9) { const y0 = Math.min(B.p[i + 1], B.p[i + 4], B.p[i + 7]), y1 = Math.max(B.p[i + 1], B.p[i + 4], B.p[i + 7]); if (y0 < 3.4 && y1 > 0.005) TR.push({ b, y0, y1, P: [0, 3, 6].map((k) => [B.p[i + k], B.p[i + k + 1], B.p[i + k + 2]]), n: B.n[i + 1] }); } }
  const inTri = (P, x, z) => { let s = 0; for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3], c = (b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0]); if (Math.abs(c) < 1e-9) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return true; };
  for (const t of TR) if (t.n > 0.6 && t.y1 < ymax && /ashlar|pave|plaster|wood/.test(t.b)) { const [A, B, C] = t.P, d = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]); if (Math.abs(d) < 1e-6) continue; over(t.P, (i, j) => { const x = X0 + (i + 0.5) * RES, z = Z0 + (j + 0.5) * RES; if (!inTri(t.P, x, z)) return; const u = ((B[0] - x) * (C[2] - z) - (C[0] - x) * (B[2] - z)) / d, v = ((C[0] - x) * (A[2] - z) - (A[0] - x) * (C[2] - z)) / d, y = u * A[1] + v * B[1] + (1 - u - v) * C[1], k = cell(i, j); if (y > F[k] && F[k] > -8) F[k] = y; }); }
  { const F0 = F.slice(), pick = (k, q) => { let a = -9, b = -9; for (let e = 1; e < 3; e++) { if (k - e * q >= 0) a = Math.max(a, F0[k - e * q]); if (k + e * q < N) b = Math.max(b, F0[k + e * q]); } return Math.min(a, b); }; for (let k = 0; k < N; k++) if (F0[k] > -8) F[k] = Math.max(F0[k], pick(k, 1) - 0.2, pick(k, nx) - 0.2) > F0[k] + 0.05 ? Math.max(pick(k, 1), pick(k, nx)) : F0[k]; } // 地坪與台階之間一兩格寬的細縫補平
  // 擋人：任何一片伸進「腳上 0.3 m 到 1.7 m」的東西。直立的面在平面圖上是一條線，沿線取樣；躺著的面取整片
  const X = new Uint8Array(N), put = (x, z, y0, y1) => { const i = Math.floor((x - X0) / RES), j = Math.floor((z - Z0) / RES); if (i < 0 || j < 0 || i >= nx || j >= nz) return; const k = cell(i, j); if (F[k] > -8 && y1 > F[k] + 0.3 && y0 < F[k] + 1.7) X[k] = 1; };
  for (const t of TR) { const { P, y0, y1 } = t; for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3], l = hyp(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(l / 0.1)), v = Math.abs(t.n) < 0.3; for (let i = 0; i <= n; i++) { const s = i / n, y = a[1] + (b[1] - a[1]) * s; put(a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s, v ? y0 : y, v ? y1 : y + 0.01); } } if (Math.abs(t.n) >= 0.3) over(P, (i, j) => { const x = X0 + (i + 0.5) * RES, z = Z0 + (j + 0.5) * RES; if (inTri(P, x, z)) put(x, z, y0, y1); }); }
  const fill = (r, y0, y1) => { for (let z = r[2]; z <= r[3] + 0.001; z += 0.1) for (let x = r[0]; x <= r[1] + 0.001; x += 0.1) put(Math.min(x, r[1]), Math.min(z, r[3]), y0, y1); };
  for (const s of S.data.solids) if (s.kind !== 'platform' && s.y[0] < 1.5) fill(s.r, s.y[0], Math.max(s.y[1], ymax + 0.4)); for (const e of S.rails) for (let t = 0; t <= e.l + 0.001; t += 0.1) for (const o of [0.05, 0.15, 0.3]) put(e.p[0] + ((e.q[0] - e.p[0]) * t) / e.l + e.n[0] * o, e.p[1] + ((e.q[1] - e.p[1]) * t) / e.l + e.n[1] * o, -9, 9);
  for (const s of S.stairs) for (const e of [-1, 1]) { const x = e < 0 ? s.x - s.w / 2 - 0.2 : s.x + s.w / 2 + 0.2; for (let z = s.z0; z < s.z1; z += 0.1) for (const o of [-0.1, 0.1]) { const i = Math.floor((x + o - X0) / RES), j = Math.floor((z - Z0) / RES); if (i >= 0 && i < nx && j >= 0 && j < nz && z > hd) { F[cell(i, j)] = -9; X[cell(i, j)] = 1; } } }
  S.F = F; S.X = X;
}

function walk(S, P, other, G) {
  const { nx, nz, X0, Z0, F, X, hw, hd, Y0 } = S, N = nx * nz, H = new Float32Array(N).fill(NaN), at = (i, j) => [X0 + (i + 0.5) * RES, Z0 + (j + 0.5) * RES], r = Math.ceil(PAD / RES), B = new Uint8Array(N);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (X[j * nx + i]) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (hyp(a, b) * RES <= PAD + 0.02 && i + a >= 0 && i + a < nx && j + b >= 0 && j + b < nz) B[(j + b) * nx + i + a] = 1;
  const base = new Float32Array(N), out = new Uint8Array(N); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, [x, z] = at(i, j), [u, v] = S.uv(x, z), g = G(u); if (other(S, u, v)) { B[k] = 1; base[k] = -99; continue; } if (F[k] < -8) { base[k] = g; out[k] = 1; if (!P.lotAt(u, v, 0.4) && P.propAt(u, v)) B[k] = 1; } else base[k] = Math.max(Y0 + F[k], g + 0.01); }
  const Q = []; for (let k = 0; k < N; k++) if (!B[k] && out[k]) { const [u, v] = S.uv(...at(k % nx, Math.floor(k / nx))); if (!P.lotAt(u, v, 0.4)) { H[k] = base[k]; Q.push(k); } } // 起點：地塊外真的站得住的街面
  for (let h = 0; h < Q.length; h++) { const k = Q[h], i = k % nx, j = (k - i) / nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, q = j + b, e = q * nx + p; if (p < 0 || q < 0 || p >= nx || q >= nz || B[e] || !Number.isNaN(H[e]) || Math.abs(base[e] - base[k]) > FREE) continue; H[e] = base[e]; Q.push(e); } }
  S.pad = (x, z) => S.stairs.some((s) => z > hd - 0.1 && z < s.z1 + 0.35 && Math.abs(x - s.x) < s.w / 2 + 0.75); // 台階周圍一圈：地面判定關掉，改由站台接手
  S.H = H; S.out = out; S.base = base;
  S.inside = (u, v) => { const [x, z] = S.loc(u, v); return Math.abs(x) < hw && Math.abs(z) < hd; };
  S.at = (u, v) => { const [x, z] = S.loc(u, v), i = Math.floor((x - X0) / RES), j = Math.floor((z - Z0) / RES); if (i < 0 || j < 0 || i >= nx || j >= nz) return null; const k = j * nx + i; if (Number.isNaN(H[k])) return null; if (out[k] && !P.lotAt(u, v, 0.4) && !S.pad(x, z)) return null; // 地塊外照原本的地面走
    const fx = (x - X0) / RES - 0.5, fz = (z - Z0) / RES - 0.5, a = Math.floor(fx), b = Math.floor(fz); let s = 0, w = 0; for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) { const c = a + p, d = b + q; if (c < 0 || d < 0 || c >= nx || d >= nz) continue; const y = H[d * nx + c]; if (Number.isNaN(y) || Math.abs(y - H[k]) > 0.3) continue; const t = Math.abs(1 - p - (fx - a)) * Math.abs(1 - q - (fz - b)); s += y * t; w += t; } return w > 1e-6 ? s / w : H[k]; }; // 相鄰格內插，上下台階才平順
  S.bb = (fromC) => { const C = [[X0, Z0], [X0 + nx * RES, Z0], [X0, Z0 + nz * RES], [X0 + nx * RES, Z0 + nz * RES]].map((p) => fromC(...S.uv(...p))); return [Math.min(...C.map((p) => p[0])), Math.max(...C.map((p) => p[0])), Math.min(...C.map((p) => p[1])), Math.max(...C.map((p) => p[1]))]; };
  const front = (d) => { const [fx, fz] = d.facing; for (const o of [0.45, 0.6, 0.8, 1]) { const q = S.uv(d.x + fx * o, d.z + fz * o); const y = S.at(...q); if (y !== null && Math.abs(y - Y0 - d.y) < 0.33) return true; } return false; };
  S.reach = { door: front(S.door), others: S.data.doors.filter((d) => !d.main && d.y < 1.6).map((d) => [d.name, front(d)]) };
}
