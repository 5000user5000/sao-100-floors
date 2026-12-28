// AI-assisted（Claude Code）· 第 38 層 M21「沿路模組套件」：六種矮牆＋六種散件（只在 road=21 且帶 art 時由 m8-explore 於 m21-art 之後、植被之前載入；網址 kit=0 關閉）。human_reviewed: false
// 擺在哪裡由 m21-rules.js 決定，本檔只負責「長什麼樣」與「貼在實際地表上」。
// 每一種模組一個 InstancedMesh（全路一次繪製）；材質沿用 m21-art 的整石類（岩面貼圖、世界座標三平面取樣，同一種模組的石紋不會重複），沒有新增素材檔。
// 模組底部一律往下伸 0.4 m（牆）／0.55 m（路面石板與路緣石，要穿過 0.3 m 厚的路面）且不封底＝裙邊，吸收地形誤差。局部座標：x 沿牆（長 2 m，−1…1）、y 朝上（0＝地表）、z 朝牆的外側。
import { groundOf } from './m21-ground.js';

const SK = 0.4, SKP = 0.55, HZ = 0.26, MOSS = [0.5, 0.62, 0.36], NEW = [1.2, 1.18, 1.12], TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- 幾何小工具：非索引三角形、面法線
function shape(rnd) {
  const P = [], C = []; let k = 0; const R = () => rnd(++k, 17), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const col = (p, c, mossy, up) => { const ao = lerp(0.62, 1, clamp((p[1] + 0.06) / 0.3, 0, 1)), m = mossy * clamp(up, 0, 1); return [0, 1, 2].map((i) => lerp(c[i], MOSS[i], m) * ao); }; // 近地暗、頂面帶苔
  const tri = (a, b, c, out, cl, mossy = 0) => { const u = sub(b, a), v = sub(c, a), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-7) return; const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0, up = (n[1] / l) * (flip ? -1 : 1); for (const p of flip ? [a, c, b] : [a, b, c]) { P.push(...p); C.push(...col(p, cl, mossy, up)); } };
  const quad = (a, b, c, d, out, cl, m) => { tri(a, b, c, out, cl, m); tri(a, c, d, out, cl, m); };
  const tone = (s = 0.2) => { const v = 1 - s / 2 + s * R(), w = 0.04 * (R() - 0.5); return [v * (1 + w), v, v * (1 - w)]; };
  // 切角石塊：八角各自微偏、稜線切掉一小條；rot 為繞自身中心的傾倒（x、z 軸）；bottom 不畫
  const stone = (x0, x1, y0, y1, z0, z1, o = {}) => {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2, e = o.e ?? 0.03, j = o.j ?? 0.018, cl = o.c || tone(o.s), ry = o.ry || 0, rx = o.rx || 0, rz = o.rz || 0;
    const T = (p) => { let [x, y, z] = p, t; t = y * Math.cos(rz) - x * Math.sin(rz); x = x * Math.cos(rz) + y * Math.sin(rz); y = t; t = y * Math.cos(rx) - z * Math.sin(rx); z = z * Math.cos(rx) + y * Math.sin(rx); y = t; t = x * Math.cos(ry) - z * Math.sin(ry); z = z * Math.cos(ry) + x * Math.sin(ry); x = t; return [x + cx, y + cy, z + cz]; };
    const V = {}; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const w = [a * hx + (R() - 0.5) * 2 * j * (o.jx ?? 0.5), b * hy + (b > 0 ? (R() - 0.5) * 2 * j : 0), c * hz + (R() - 0.5) * 2 * j], m = e * (0.6 + 0.9 * R()); V[`${a}${b}${c}`] = [0, 1, 2].map((ax) => T(w.map((v, q) => (q === ax ? v : v - [a, b, c][q] * (q === 1 && b < 0 ? 0 : Math.min(m, [hx, hy, hz][q] * 0.6)))))); } // 三個點：各貼在 x、y、z 面上
    const g = (a, b, c, f) => V[`${a}${b}${c}`][f], c0 = [cx, cy, cz], md = (...q) => sub([0, 1, 2].map((i) => q.reduce((s, p) => s + p[i], 0) / q.length), c0), ms = o.moss || 0, Q = (...q) => quad(...q, md(...q), cl, ms), S = [-1, 1];
    for (const a of S) { if (!(o.skip && o.skip.includes(a < 0 ? 'x-' : 'x+'))) Q(g(a, -1, -1, 0), g(a, -1, 1, 0), g(a, 1, 1, 0), g(a, 1, -1, 0)); Q(g(-1, -1, a, 2), g(1, -1, a, 2), g(1, 1, a, 2), g(-1, 1, a, 2)); }
    Q(g(-1, 1, -1, 1), g(1, 1, -1, 1), g(1, 1, 1, 1), g(-1, 1, 1, 1)); if (o.under) Q(g(-1, -1, -1, 1), g(1, -1, -1, 1), g(1, -1, 1, 1), g(-1, -1, 1, 1));
    for (const a of S) { Q(g(a, 1, -1, 0), g(a, 1, 1, 0), g(a, 1, 1, 1), g(a, 1, -1, 1)); Q(g(-1, 1, a, 2), g(1, 1, a, 2), g(1, 1, a, 1), g(-1, 1, a, 1)); for (const b of S) { Q(g(a, -1, b, 0), g(a, 1, b, 0), g(a, 1, b, 2), g(a, -1, b, 2)); tri(g(a, 1, b, 0), g(a, 1, b, 1), g(a, 1, b, 2), [a, 1, b], cl, ms); } }
  };
  // 一層石：x0–x1 之間切成 n 塊，寬度不等；fn(i, a, b) 可改每塊的參數或回傳 null 略過
  const course = (x0, x1, n, y0, y1, z, o = {}, fn = null) => { const W = Array.from({ length: n }, () => 0.65 + 0.7 * R()), s = W.reduce((a, b) => a + b, 0); let x = x0; W.forEach((w, i) => { const e = i === n - 1 ? x1 : x + (w / s) * (x1 - x0), q = fn ? fn(i, x, e) : {}, d = 0.02 * (R() - 0.5); if (q) stone(x, e, y0, y1 + (q.dy || 0), -z + d, z + d, { ...o, ...q }); x = e; }); };
  // 凸多邊形石板：頂面 y＝0 附近、側面往下到 −SKP；邊緣切角
  const flag = (pts, o = {}) => { const m = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / m, cz = pts.reduce((a, p) => a + p[1], 0) / m, cl = o.c || tone(o.s ?? 0.16), y = o.y || 0, tl = o.tilt || [0, 0], top = (x, z) => y + tl[0] * (x - cx) + tl[1] * (z - cz), e = o.e ?? 0.035, ring = pts.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1, k = 1 - e / l; return [cx + (x - cx) * k, cz + (z - cz) * k]; });
    const dark = cl.map((v) => v * 0.8), T = ring.map(([x, z]) => [x, top(x, z) + 0.004 * R(), z]), E = pts.map(([x, z]) => [x, top(x, z) - 0.016, z]), B = pts.map(([x, z]) => [x, -SKP, z]), c = [cx, top(cx, cz) + 0.005, cz];
    const push = (a, b, d, out, cc, ms = 0) => { const n0 = C.length; tri(a, b, d, out, cc, ms); for (let i = n0; i < C.length; i += 3) { const yy = P[i + 1], k = yy > -0.03 ? 1 / lerp(0.62, 1, clamp((yy + 0.06) / 0.3, 0, 1)) : 1; for (let v = 0; v < 3; v++) C[i + v] *= k; } }; // 石板不套近地變暗
    for (let i = 0; i < m; i++) { const n = (i + 1) % m, out = [(pts[i][0] + pts[n][0]) / 2 - cx, 0, (pts[i][1] + pts[n][1]) / 2 - cz], ms = o.edgeMoss && R() < o.edgeMoss ? 0.8 : 0; push(c, T[i], T[n], [0, 1, 0], cl, o.moss || 0); for (const t of [[T[i], E[i], E[n]], [T[i], E[n], T[n]]]) push(...t, [out[0], 0.3, out[2]], ms ? cl : dark, ms); for (const t of [[E[i], B[i], B[n]], [E[i], B[n], E[n]]]) push(...t, out, dark); } };
  const poly = (k, r, sq = 1) => Array.from({ length: k }, (_, i) => { const a = (i / k) * TAU + 0.42 * (R() - 0.5) * (TAU / k) * 1.6, q = r * (0.84 + 0.26 * R()); return [Math.cos(a) * q, Math.sin(a) * q * sq]; });
  const cut = (pts, nx, nz, d) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], u = a[0] * nx + a[1] * nz - d, v = b[0] * nx + b[1] * nz - d; if (u <= 0) o.push(a); if (u * v < 0) { const t = u / (u - v); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } } return o; }; // 保留 n·p ≤ d 的一側
  const cushion = (x, y, z, r, h) => { const K = 7, a0 = R() * 6, ring = (s, yy) => Array.from({ length: K }, (_, i) => { const a = a0 + (i / K) * TAU, q = r * s * (0.8 + 0.4 * R()); return [x + Math.cos(a) * q, y + yy, z + Math.sin(a) * q * 0.72]; }), A = ring(1, -0.05), B = ring(0.72, h * 0.75), c = [x, y + h, z], cl = MOSS.map((v) => v * (0.9 + 0.25 * R())); for (let i = 0; i < K; i++) { const n = (i + 1) % K, out = [A[i][0] + A[n][0] - 2 * x, 0.2, A[i][2] + A[n][2] - 2 * z]; quad(A[i], A[n], B[n], B[i], out, cl); tri(c, B[i], B[n], [0, 1, 0], cl); } }; // 苔團
  return { P, C, R, stone, course, flag, poly, cut, cushion, tone };
}

// ---------------------------------------------------------------- 十二種模組
function makers() {
  const base = (S, x0, x1, n, top = 0.29, o = {}) => S.course(x0, x1, n, -SK, top, HZ + 0.015, { e: 0.035, ...o }); // 最底層連著裙邊
  return {
    full(S) { base(S, -1, 1, 3); S.course(-1, 1, 4, 0.29, 0.56, HZ, { e: 0.03 }); S.course(-1, 1, 2, 0.56, 0.7, HZ + 0.045, { e: 0.03, moss: 0.3, j: 0.012 }); },
    nocap(S) { base(S, -1, 1, 3); let n = 0; S.course(-1, 1, 5, 0.29, 0.55, HZ, { e: 0.036, moss: 0.35 }, () => (++n === 3 ? { dy: -0.17, moss: 0.8 } : { dy: 0.05 * (S.R() - 0.7) })); S.stone(-0.72, -0.2, 0.55, 0.67, -HZ + 0.03, HZ - 0.06, { ry: 0.12, moss: 0.4, under: true }); }, // 壓頂只剩一塊歪的
    moss(S) { base(S, -1, 1, 4, 0.3, { moss: 0.75 }); S.course(-0.95, 0.3, 3, 0.3, 0.5, HZ - 0.01, { e: 0.045, moss: 0.95 }, (i) => ({ dy: i === 1 ? 0.03 : -0.04 })); S.stone(0.38, 0.86, 0.29, 0.43, -HZ + 0.04, HZ - 0.02, { ry: -0.2, rz: 0.06, moss: 0.9 });
      for (const [x, y, z, r] of [[-0.6, 0.47, 0.03, 0.26], [0.05, 0.47, -0.06, 0.2], [0.33, 0.31, 0.06, 0.2], [0.92, 0.29, 0, 0.17]]) S.cushion(x, y, z, r, 0.07); for (const [x, r] of [[-0.8, 0.3], [-0.1, 0.26], [0.55, 0.34]]) for (const s of [-1, 1]) S.cushion(x + 0.14 * s, 0.0, s * (HZ + 0.03), r, 0.13 + 0.06 * S.R()); }, // 牆腳與牆頂苔團
    half(S) { base(S, -1, 0.42, 2, 0.29, { moss: 0.2 }); S.course(-1, -0.02, 2, 0.29, 0.55, HZ, { e: 0.036, moss: 0.4 }); S.stone(-1, -0.5, 0.55, 0.69, -HZ - 0.04, HZ + 0.03, { moss: 0.4 });
      S.stone(0.0, 0.42, 0.24, 0.45, -HZ + 0.02, HZ - 0.07, { rz: 0.3, ry: 0.15, moss: 0.4 }); S.stone(0.38, 0.78, -SK, 0.25, -HZ, HZ - 0.05, { ry: 0.25, rx: 0.06 }); S.stone(0.74, 1.04, -SK, 0.18, -0.2, 0.14, { ry: -0.5 }); S.stone(0.5, 0.82, -SK, 0.2, 0.2, 0.44, { ry: 0.7, rx: 0.1 }); S.stone(0.12, 0.36, -SK, 0.21, HZ - 0.02, HZ + 0.22, { ry: 0.4 }); S.stone(0.9, 1.12, -SK, 0.16, 0.12, 0.34, { ry: 0.9 }); }, // 斜落成亂石
    brk(S) { base(S, -1, 0.86, 3); S.stone(0.84, 1.06, -SK, 0.15, -HZ + 0.05, HZ - 0.1, { ry: 0.12 }); S.course(-1, 0.5, 3, 0.29, 0.56, HZ, { e: 0.035 }, (i) => (i === 2 ? { ry: 0.05, moss: 0.4 } : {})); S.stone(-1, -0.22, 0.56, 0.7, -HZ - 0.045, HZ + 0.045, { moss: 0.3 }); S.stone(-0.2, 0.16, 0.555, 0.67, -HZ - 0.01, HZ + 0.02, { ry: 0.14, rz: 0.05, moss: 0.5 }); }, // 缺口旁的階梯狀斷面
    end(S) { base(S, -1, 0.35, 2); S.course(-1, -0.25, 2, 0.29, 0.54, HZ, { moss: 0.3 }); S.stone(-1, -0.6, 0.54, 0.67, -HZ - 0.03, HZ + 0.03, { rz: 0.08, moss: 0.4 }); S.stone(-0.27, 0.2, 0.2, 0.42, -HZ + 0.02, HZ - 0.02, { rz: 0.2, moss: 0.6 }); S.stone(0.32, 0.74, -SK, 0.21, -HZ + 0.02, HZ - 0.03, { rz: 0.1, moss: 0.6 }); S.stone(0.72, 1.02, -SK, 0.13, -HZ + 0.08, HZ - 0.08, { rz: 0.06, moss: 0.8 }); S.cushion(0.4, 0.2, 0.02, 0.26, 0.06); S.cushion(0.86, 0.1, -0.1, 0.28, 0.07); }, // 逐塊降低、沒入土裡
    slab(S) { S.flag(S.poly(8, 0.76, 0.86), { moss: 0.08, edgeMoss: 0.3 }); },
    crack(S) { const p = S.poly(9, 0.8, 0.88), g = 0.018, c = S.tone(0.12), q = (o) => ({ c: c.map((v) => v * (0.94 + 0.12 * S.R())), e: 0.028, ...o }), L = S.cut(p, 0.93, 0.36, -g), Rr = S.cut(p, -0.93, -0.36, -g); S.flag(L, q({ tilt: [0.02, 0.012] })); S.flag(S.cut(Rr, -0.42, 0.91, -g + 0.03), q({ y: -0.007, tilt: [-0.018, 0.02] })); const U = S.cut(Rr, 0.42, -0.91, -g - 0.03); S.flag(S.cut(U, 0.75, 0.66, 0.36), q({ y: 0.004, tilt: [0.02, -0.03] })); S.flag(S.cut(U, -0.75, -0.66, -0.4), q({ y: -0.012, tilt: [-0.05, 0.03] })); }, // 同一塊板裂成四片，高低差約 1–2 cm
    sunk(S) { S.flag(S.poly(9, 0.82, 0.8), { moss: 0.4, edgeMoss: 0.7, c: S.tone(0.1).map((v) => v * 0.86) }); }, // 傾斜由擺放端處理：一側沒入路面
    kerb(S) { S.stone(-0.4, 0.4, -SKP, 0.085, -0.13, 0.13, { e: 0.03, j: 0.014, moss: 0.25 }); },
    mend(S) { S.stone(-0.4, 0.4, -SKP, 0.02, -0.25, 0.25, { e: 0.012, j: 0.004, c: NEW }); }, // 補修新石：方正、稜線銳、顏色淺
    pile(S) { for (let i = 0; i < 9; i++) { const a = i * 2.4 + S.R(), r = i < 3 ? 0.16 * i : 0.3 + 0.32 * S.R(), w = 0.13 + 0.09 * S.R(), h = i < 3 ? 0.27 - 0.04 * i : 0.05 + 0.12 * S.R(), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85; S.stone(x - w, x + w, -SK, h, z - w * 0.75, z + w * 0.75, { ry: S.R() * 3, rx: 0.2 * (S.R() - 0.5), rz: 0.24 * (S.R() - 0.5), moss: i % 3 ? 0.15 : 0.5, e: 0.035 }); } },
  };
}

export async function dressKit(api, group, art) {
  if (!art || art.state !== 'ok' || !group.userData.artMat) throw new Error('m21-art 未就緒');
  const T = api.THREE, { W1, M21 } = api, GR = groundOf(api), K = M21.TRACE.kit, t0 = performance.now(), info = { state: 'ok', kinds: {}, tris: 0, instances: 0, segs: K.segs.length, gaps: K.gaps.length, dropped: 0 };
  const root = new T.Group(); root.name = 'm21-kit'; const mat = group.userData.artMat('ashlar'), matF = group.userData.artMat('ashlar'), lists = {}; matF.polygonOffset = true; matF.polygonOffsetFactor = -2.3; matF.polygonOffsetUnits = -5; // 路面石板：土徑本身有 −2／−4 的深度偏移，石板要跟著偏，遠看才不會被路面吃掉
  { const f = matF.onBeforeCompile, ck = matF.customProgramCacheKey; // 直立的裙邊受深度偏移影響較大，幾公尺外就會透出路面：3.5 m 外不畫路面下的部分（近處照畫，誤差仍有裙邊擋著）
    matF.onBeforeCompile = (s, r) => { f.call(matF, s, r); s.vertexShader = `varying float vKitY;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvKitY = position.y;'); s.fragmentShader = `varying float vKitY;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n\tif (vKitY < -0.045 && vViewPosition.z > 3.5) discard;'); }; matF.customProgramCacheKey = () => `${ck()}|kitflag`; }
  const M = (X, Y, Z, x, y, n) => new T.Matrix4().set(X[0], Y[0], Z[0], x, X[1], Y[1], Z[1], y, X[2], Y[2], Z[2], -n, 0, 0, 0, 1), add = (k, m, tone) => (lists[k] ||= []).push([m, tone, m.elements[12], m.elements[13], m.elements[14]]);
  // 牆：兩端各取實際地表，模組順坡做垂直剪切（牆身仍直立、相鄰模組頂線相接）；底部不足 15 cm 埋深時整塊下移
  for (const it of K.items) if (it.type === 'wall') {
    const [a, b] = [it.a, it.b], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = [t[1], -t[0]], g = (u, o) => GR.surf(a[0] + t[0] * l * u + r[0] * o, a[1] + t[1] * l * u + r[1] * o), av = (u) => (g(u, -HZ) + g(u, 0) + g(u, HZ)) / 3;
    const y0 = av(0), y1 = av(1); let over = 0; for (let i = 0; i <= 8; i++) for (const o of [-0.34, 0, 0.34]) over = Math.max(over, lerp(y0, y1, i / 8) - g(i / 8, o)); const dn = it.sink * (it.kind === 'half' || it.kind === 'end' ? 0.45 : 1) /* 收尾模組的矮石少沉一點，不會整塊不見 */ + Math.max(0, over - (SK - 0.15)), s = (it.dir * l * 1.012) / 2, zs = it.dir * it.side; // 局部 z 朝外側時兩側相反，用轉 180° 對齊（不做鏡射）
    add(it.kind, M([t[0] * s, ((y1 - y0) / 2) * it.dir * 1.012, -t[1] * s], [r[0] * it.lean, it.h, -r[1] * it.lean], [r[0] * it.dir, 0, -r[1] * it.dir], (a[0] + b[0]) / 2, (y0 + y1) / 2 - dn, (a[1] + b[1]) / 2), it.tone); void zs;
  } else { // 散件：對腳印內的最上層表面（路面或地表）做平面擬合，再依種類微抬或傾斜下沉
    const f = K.frame(it.d), al = it.along ? it.yaw : it.yaw, c = Math.cos(al), sn = Math.sin(al), ux = [f.t[0] * c + f.r[0] * sn, f.t[1] * c + f.r[1] * sn], uz = [ux[1], -ux[0]], big = !(it.kind === 'kerb' || it.edge), rx = it.kind === 'pile' ? 0.75 : big ? 0.72 : 0.4, rz = it.kind === 'pile' ? 0.55 : it.kind === 'kerb' ? 0.13 : it.kind === 'mend' ? 0.25 : 0.64;
    let sc = it.sc, ok = null; for (let q = 0; q < 4 && !ok; q++, sc *= 0.84) { const S = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const u = (i / 2) * rx * sc, v = (j / 2) * rz * sc; if (big && it.kind !== 'mend' && Math.hypot(i, j) > 2.3) continue; S.push([u, v, GR.top(it.p[0] + ux[0] * u + uz[0] * v, it.p[1] + ux[1] * u + uz[1] * v)]); }
      const n = S.length, m = S.reduce((a, p) => a + p[2], 0) / n, su = S.reduce((a, p) => a + p[0] * (p[2] - m), 0) / S.reduce((a, p) => a + p[0] ** 2, 0), sv = S.reduce((a, p) => a + p[1] * (p[2] - m), 0) / S.reduce((a, p) => a + p[1] ** 2, 0), res = S.map((p) => p[2] - (m + su * p[0] + sv * p[1])), hi = Math.max(...res), lo = Math.min(...res);
      if (hi - lo < (it.kind === 'pile' || it.edge ? 0.2 : 0.035)) ok = { m, su, sv, hi, lo, sc }; }
    if (it.kind === 'pile') { const q = K.piles.find((v) => v.it === it); if (q) { if (ok) q.r *= ok.sc / it.sc; else K.piles.splice(K.piles.indexOf(q), 1); } } // 放不下而略過的石堆，碰撞一起拿掉
    if (!ok) { info.dropped++; continue; }
    let y = ok.m, su = ok.su, sv = ok.sv; if (it.kind === 'sunk') { su += it.tilt[0] * 1.6 + 0.03 * Math.sign(it.tilt[0]); sv += it.tilt[1]; y += 0.006; } else if (it.kind === 'kerb') y += -0.05 * it.sinkK; else if (it.kind === 'mend') y += it.edge ? 0.03 : ok.hi - 0.004; else if (it.kind === 'pile') y += Math.min(0, ok.lo) ; else { y += ok.hi + 0.014; su += it.tilt[0] * 0.12; sv += it.tilt[1] * 0.12; }
    const wz = it.kind === 'mend' && it.edge ? 0.55 : 1, k = ok.sc; add(it.kind, M([ux[0] * k, su * k, -ux[1] * k], [0, 1, 0], [uz[0] * k * wz, sv * k * wz, -uz[1] * k * wz], it.p[0], y, it.p[1]), it.tone);
  }
  const mk = makers(); let seed = 0;
  for (const [k, fn] of Object.entries(mk)) { seed += 100; const L = lists[k]; const S = shape((i, j) => W1.rnd(i + seed * 7, j + seed)); fn(S); const tris = S.P.length / 9; info.kinds[k] = { tris, n: L ? L.length : 0 }; if (!L) continue;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(S.P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(S.C, 3)); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((S.P.length / 3) * 2), 2)); // 三平面取樣不用 uv，但材質定義需要這個欄位
    const m = new T.InstancedMesh(g, /^(slab|crack|sunk|mend|kerb)$/.test(k) ? matF : mat, L.length); const FL = { slab: [0.74, 0.70, 0.61], crack: [0.72, 0.67, 0.58], sunk: [0.68, 0.65, 0.55], mend: [0.84, 0.81, 0.73] }[k] || [1, 1, 1]; /* 路面石板壓暗並偏土色：踩久了的石面，不是新鋪的白片 */ L.forEach((e, i) => { const tn = e[1]; m.setMatrixAt(i, e[0]); m.setColorAt(i, (e.c = new T.Color()).setRGB(tn * FL[0], tn * FL[1] * (0.985 + 0.02 * Math.sin(i * 2.1)), tn * FL[2] * (0.96 + 0.03 * Math.cos(i * 1.3)))); }); m.userData.list = L; m.name = `m21-kit-${k}`; m.receiveShadow = true; m.castShadow = k in { full: 1, nocap: 1, moss: 1, half: 1, brk: 1, end: 1, pile: 1 }; m.computeBoundingSphere(); m.userData.far = m.castShadow && k !== 'pile' ? 190 : 85; root.add(m); info.tris += tris * L.length; info.instances += L.length; }
  group.add(root);
  if (api.L25) (await import('./m25-veg.js')).kit25(api, root); // M25：牆段看得到就畫、散件遠處抖動漸顯，依視野挑選
  else { // 逐件篩選：只送出鏡頭附近的實例（牆 190 m、散件 85 m，各多留 10 m），鏡頭每移動 5 m 才重排一次；整條路推滿後，不會為了眼前一段把 400 m 的石頭全送出去
    const sc = api.scene, prev = sc.onBeforeRender, last = { x: 1e9, y: 0, z: 0 };
    const fill = root.userData.fill = (p) => { for (const m of root.children) { const R = m.userData.far + 10; let n = 0; for (const e of m.userData.list) if (!p || Math.hypot(e[2] - p.x, e[3] - p.y, e[4] - p.z) < R) { m.setMatrixAt(n, e[0]); m.setColorAt(n, e.c); n++; } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }; // p＝null：全部（稽核用）
    sc.onBeforeRender = function (r, s, cam, rt) { prev.call(this, r, s, cam, rt); if (!cam.isPerspectiveCamera || root.userData.all) return; const p = cam.position; if (Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 5) return; last.x = p.x; last.y = p.y; last.z = p.z; fill(p); };
  }
  info.ms = Math.round(performance.now() - t0); return info;
}
