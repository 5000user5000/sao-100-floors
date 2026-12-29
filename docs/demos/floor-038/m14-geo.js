// AI-assisted（Claude Code）· 第 38 層 M14–M16 美術：純幾何與配置（不依賴 three，可在 Node 直接載入；m10-verify.mjs 會整段跑一次）。
// 介面：buildArt(D, level, opt) → { level, buckets, solids, views, stats }；hookSolids(M8, solids) → 卸除函式。
// level 累積：14＝主城鋪面、雙核心公共建築外觀件、街道生活物件、洞城護欄與燈；15＝岩壁林帶樣段、洞口岩層、洞內岩殼、階地擋牆、城牆、水景；
// 16＝林口林道、巨橋分段、下山道與初見點。全部是「疊加件」：既有白盒、M12／M13／M13.5 量體與碰撞原封不動，未帶 art 時本檔不載入。
// 幾何一律以世界座標 (x, y, −n) 輸出；每個面用「朝外提示向量」決定繞向，不靠手排頂點順序。材質鍵對應 M13 街景既有 PBR 材質（不另載貼圖）。
export const LEVELS = [14, 15, 16];
export const LIMIT = { tris: 330000, meshes: 64 }; // 全部疊加件的上限（實際可見量另由分區與距離控制）
export const parseArt = (v) => (LEVELS.includes(+v) ? +v : 0);
export const DETAIL = /^(ws|pd\d|cd\d|bg|fg|ag|cv)$/; // 小物分區：離開 260 m 後不畫

const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h) => { const v = parseInt(h.slice(1), 16); return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const TGT = { stone: hex('#cdc2a8'), plaster: hex('#eadfc8'), roof: hex('#c56f47'), wood: hex('#9b6b43'), iron: hex('#3a3d42'), cobble: hex('#b6aa92'), flag: hex('#cdc2a8') };
const fac = (h, set) => { const a = hex(h), b = TGT[set]; return [a[0] / b[0], a[1] / b[1], a[2] / b[2]]; };
const WHITE = [1, 1, 1], UP = [0, 1, 0], DOWN = [0, -1, 0];
// 材質別名 → [實際材質, 盒狀投影貼圖格距（0＝不需 UV）]；rock＝天然岩（用灰泥的細顆粒，不出現砌石縫）
const MT = { stone: ['stone', 1.8], rock: ['plaster', 6], plaster: ['plaster', 2.4], roof: ['roof', 1.6], wood: ['wood', 1.2], iron: ['iron', 1], cobble: ['cobble', 2.2], flag: ['flag', 2.6], paint: ['paint', 0], glow: ['glow', 0], water: ['water', 0] };

const ICO = (() => { // 單位二十面體（0＝20 面、1＝80 面），面一律朝外
  const t = (1 + Math.sqrt(5)) / 2, nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const v0 = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const fix = (v, f) => f.map(([a, b, c]) => {
    const A = v[a], B = v[b], Q = v[c], nx = (B[1] - A[1]) * (Q[2] - A[2]) - (B[2] - A[2]) * (Q[1] - A[1]), ny = (B[2] - A[2]) * (Q[0] - A[0]) - (B[0] - A[0]) * (Q[2] - A[2]), nz = (B[0] - A[0]) * (Q[1] - A[1]) - (B[1] - A[1]) * (Q[0] - A[0]);
    return nx * (A[0] + B[0] + Q[0]) + ny * (A[1] + B[1] + Q[1]) + nz * (A[2] + B[2] + Q[2]) < 0 ? [a, c, b] : [a, b, c];
  });
  const f0 = fix(v0, F0), v1 = v0.slice(), f1 = [], mid = new Map();
  const m = (a, b) => { const k = a < b ? a * 64 + b : b * 64 + a; let i = mid.get(k); if (i === undefined) { i = v1.length; v1.push(nrm([v0[a][0] + v0[b][0], v0[a][1] + v0[b][1], v0[a][2] + v0[b][2]])); mid.set(k, i); } return i; };
  for (const [a, b, c] of f0) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); f1.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return [{ v: v0, f: f0 }, { v: v1, f: fix(v1, f1) }];
})();

export function hookSolids(M8, solids) { // 追加碰撞（圓柱，世界座標 [x, n, r]）：城區內接在 HOOK.city 後面，城區外進 HOOK.solids
  const G = new Map(), key = (a, b) => a * 4096 + b;
  for (const c of solids) for (let a = Math.floor((c[0] - c[2]) / 16); a <= Math.floor((c[0] + c[2]) / 16); a++) for (let b = Math.floor((c[1] - c[2]) / 16); b <= Math.floor((c[1] + c[2]) / 16); b++) { const k = key(a, b); let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(c); }
  const hit = (x, n) => { const l = G.get(key(Math.floor(x / 16), Math.floor(n / 16))); if (l) for (const c of l) { const dx = x - c[0], dn = n - c[1]; if (dx * dx + dn * dn < c[2] * c[2]) return true; } return false; };
  const prev = M8.HOOK.city;
  M8.HOOK.solids.push(hit);
  if (prev) M8.HOOK.city = (x, n) => prev(x, n) || hit(x, n);
  return () => { const i = M8.HOOK.solids.indexOf(hit); if (i >= 0) M8.HOOK.solids.splice(i, 1); if (prev) M8.HOOK.city = prev; };
}

export function buildArt(D, level, opt = {}) {
  const { W1, W2, M8, M10, M11 } = D, { lerp, clamp, ss, rnd, fbm } = W1;
  const { fromC, toC, cityFloor, CAVE, caveHW, caveBase, caveApex, caveCeil, frontBase, frontTop } = W2;
  const { OPEN, OPEN_C, SOL, RAMPS, STAIRS, tierY, tierFront, tierOf, TN, U0, TU } = M10;
  const w14 = opt.w14 || 'both', n15 = opt.n15 || 'all', ROCK15 = n15 !== 'veg', VEG15 = n15 !== 'rock', R21 = !!opt.r21, // R21：road=21 時 M21 已重做 150–470 m 的地形與人跡，舊的三角草叢與平面著色碎岩不再鋪（M21_ART_GUIDE_01：清掉占位物）
  sBlocked = opt.streetBlocked || (() => false);
  const gY = (x, n) => M8.groundY(x, n), solids = [], views = [], note = [];

  // ---------------------------------------------------------------- 合批桶與基本面
  const BK = new Map();
  let O = null, Z = 'x', TILE = 0, NF = null, TINT = null, TWO = false;
  const mat = (m, cast = false) => { // 小物分區的木與鐵併進無貼圖的 paint 桶（乘上材質目標色），每區少兩個 draw call
    TINT = null; if ((m === 'wood' || m === 'iron') && DETAIL.test(Z)) { TINT = TGT[m]; m = 'paint'; }
    const [bm, tile] = MT[m]; TILE = tile; const k = `${Z}|${bm}|${cast ? 1 : 0}`; O = BK.get(k); if (!O) BK.set(k, (O = { zone: Z, mat: bm, cast, p: [], n: [], c: [], t: [], i: [] })); };
  const zone = (z, m = 'paint', cast = false) => { Z = z; mat(m, cast); };
  function face(P, col, hint) { // P：3 或 4 個 [x, y, z]；col：單色或逐頂點色；hint：朝外方向
    const a = P[0], b = P[1], c = P[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-9)) return;
    const rev = nx * hint[0] + ny * hint[1] + nz * hint[2] < 0, k = (rev ? -1 : 1) / l, per = Array.isArray(col[0]);
    if (NF) { nx = NF[0]; ny = NF[1]; nz = NF[2]; } else { nx *= k; ny *= k; nz *= k; }
    emit(P, col, per, nx, ny, nz, rev);
    if (TWO) { if (NF) emit(P, col, per, nx, ny, nz, !rev); else emit(P, col, per, -nx, -ny, -nz, !rev); } // 薄片（布、葉、繩）：背面另出一份，單面材質即可兩面受光
  }
  function emit(P, col, per, nx, ny, nz, rev) {
    const e = O.p.length / 3;
    for (let j = 0; j < P.length; j++) { const q = P[j], cc = per ? col[j] : col; O.p.push(q[0], q[1], q[2]); O.n.push(nx, ny, nz); if (TINT) O.c.push(cc[0] * TINT[0], cc[1] * TINT[1], cc[2] * TINT[2]); else O.c.push(cc[0], cc[1], cc[2]); O.t.push(TILE); }
    if (rev) O.i.push(e, e + 2, e + 1); else O.i.push(e, e + 1, e + 2);
    if (P.length > 3) { if (rev) O.i.push(e, e + 3, e + 2); else O.i.push(e, e + 2, e + 3); }
  }
  const cen = (P) => { let x = 0, y = 0, z = 0; for (const q of P) { x += q[0]; y += q[1]; z += q[2]; } const k = 1 / P.length; return [x * k, y * k, z * k]; };
  const cface = (P, col, c) => { const m = cen(P); face(P, col, [m[0] - c[0], m[1] - c[1], m[2] - c[2]]); };
  // 座標框：F(a, h, b) → 世界點。FC＝城軸（a＝u、b＝v、h＝絕對高）
  const E = (x, n, y) => [x, y, -n];
  const FC = (u, h, v) => { const p = fromC(u, v); return [p[0], h, -p[1]]; };
  const fuv = (u0, v0, y0, du = 1, dv = 0) => (a, h, b) => FC(u0 + du * a - dv * b, y0 + h, v0 + dv * a + du * b);
  const fxn = (x0, n0, y0, tx = 1, tn = 0) => (a, h, b) => [x0 + tx * a + tn * b, y0 + h, -(n0 + tn * a - tx * b)];
  const OUT_U = (() => { const a = FC(0, 0, 0), b = FC(-1, 0, 0); return [b[0] - a[0], 0, b[2] - a[2]]; })(); // 洞口岩面朝外（−u）
  const DIR_V = (() => { const a = FC(0, 0, 0), b = FC(0, 0, 1); return [b[0] - a[0], 0, b[2] - a[2]]; })(); // +v 方向
  function solid8(C8, col, o = {}) { // 下四點＋上四點（同一繞序）
    const c = cen(C8);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cface([C8[i], C8[j], C8[j + 4], C8[i + 4]], o.cb ? [o.cb, o.cb, col, col] : col, c); }
    if (o.top !== false) cface(C8.slice(4), o.top || col, c);
    if (o.bot) cface(C8.slice(0, 4), o.cb || col, c);
  }
  function box(F, a0, a1, h0, h1, b0, b1, col, o) { // h0／h1 可為 (a, b) → 高
    const H = (h, a, b) => (typeof h === 'function' ? h(a, b) : h), q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    solid8([...q.map(([a, b]) => F(a, H(h0, a, b), b)), ...q.map(([a, b]) => F(a, H(h1, a, b), b))], col, o);
  }
  function pyr(F, a0, a1, h0, h1, b0, b1, col) {
    const q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => F(a, h0, b)), t = F((a0 + a1) / 2, h1, (b0 + b1) / 2), c = F((a0 + a1) / 2, h0, (b0 + b1) / 2);
    for (let i = 0; i < 4; i++) cface([q[i], q[(i + 1) % 4], t], col, c);
  }
  function gable(F, a0, a1, h0, h1, b0, b1, col, wall) { // 屋脊沿 a
    const bm = (b0 + b1) / 2, c = F((a0 + a1) / 2, h0, bm), p = [F(a0, h0, b0), F(a1, h0, b0), F(a1, h0, b1), F(a0, h0, b1), F(a0, h1, bm), F(a1, h1, bm)];
    cface([p[0], p[1], p[5], p[4]], col, c); cface([p[3], p[2], p[5], p[4]], col, c); cface([p[0], p[3], p[4]], wall || col, c); cface([p[1], p[2], p[5]], wall || col, c);
  }
  function cyl(F, a, b, h0, h1, r0, r1, seg, col, o = {}) {
    const c = F(a, (h0 + h1) / 2, b), lo = [], hi = [];
    for (let k = 0; k < seg; k++) { const t = (k / seg) * 6.2832, cs = Math.cos(t), sn = Math.sin(t); lo.push(F(a + cs * r0, h0, b + sn * r0)); hi.push(F(a + cs * r1, h1, b + sn * r1)); }
    for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; if (r1 > 0.005) cface([lo[k], lo[j], hi[j], hi[k]], o.cb ? [o.cb, o.cb, col, col] : col, c); else cface([lo[k], lo[j], hi[k]], col, c); }
    if (o.top !== false && r1 > 0.005) { const t = F(a, h1, b); for (let k = 0; k < seg; k++) face([t, hi[k], hi[(k + 1) % seg]], o.top || col, UP); }
  }
  function blob(c, r, c0, c1, d = 1, jit = 0, seed = 0) { // 圓滑橢球（共用頂點、平滑法線），c0→c1 由下往上漸層
    const M = ICO[d], e = O.p.length / 3;
    M.v.forEach((v, k) => {
      const s = 1 + jit * (rnd(seed + k * 7, seed * 3 + k) - 0.5), nx = v[0] / r[0], ny = v[1] / r[1], nz = v[2] / r[2], l = Math.hypot(nx, ny, nz) || 1, t = (v[1] + 1) / 2;
      O.p.push(c[0] + v[0] * r[0] * s, c[1] + v[1] * r[1] * s, c[2] + v[2] * r[2] * s); O.n.push(nx / l, ny / l, nz / l);
      O.c.push(lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)); O.t.push(TILE);
    });
    for (const f of M.f) O.i.push(e + f[0], e + f[1], e + f[2]);
  }
  const blobF = (F, a, h, b, r, c0, c1, d, jit, seed) => blob(F(a, h, b), r, c0, c1, d, jit, seed);
  const dirB = (F) => { const o = F(0, 0, 0), q = F(0, 0, 1); return [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; };
  function disc(F, a, h, b, r, seg, col, back) { // 立面圓盤（在 a–h 平面，朝 +b；back＝朝 −b）
    const d = dirB(F), hint = back ? [-d[0], -d[1], -d[2]] : d, c = F(a, h, b);
    for (let k = 0; k < seg; k++) { const t0 = (k / seg) * 6.2832, t1 = ((k + 1) / seg) * 6.2832; face([c, F(a + r * Math.cos(t0), h + r * Math.sin(t0), b), F(a + r * Math.cos(t1), h + r * Math.sin(t1), b)], col, hint); }
  }
  function boulder(c, r, seed, pal, moss = 0) { // 平面著色的碎岩；朝上的面可帶苔
    const M = ICO[1], V = M.v.map((v, k) => { const s = 0.7 + 0.5 * rnd(seed + k * 13, seed * 5 - k); return [c[0] + v[0] * r[0] * s, c[1] + v[1] * r[1] * s, c[2] + v[2] * r[2] * s]; });
    M.f.forEach((f, k) => {
      const P = [V[f[0]], V[f[1]], V[f[2]]], m = cen(P), upk = (m[1] - c[1]) / r[1];
      let col = mul(pal[(seed + k) % pal.length], 0.84 + 0.3 * rnd(seed + k, 31));
      if (moss && upk > 0.42 && rnd(seed * 3 + k, 7) < moss) col = mixc(col, MOSS, 0.75);
      cface(P, col, c);
    });
  }
  function strata(out, y0, y1, o = {}) { // 水平岩層：平面輪廓 out＝[[x, z]…]（任意簡單多邊形），逐層內外錯動；y0 可逐點
    const n = out.length, seed = o.seed || 1, pal = o.pal || ROCKP, jit = o.jit ?? 0.5, th = o.th || [0.9, 1.9], ybase = Array.isArray(y0) ? Math.min(...y0) : y0;
    let A = 0, cx = 0, cz = 0;
    for (let j = 0; j < n; j++) { const p = out[j], q = out[(j + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; cx += p[0] / n; cz += p[1] / n; }
    const sg = A > 0 ? 1 : -1;
    let ya = ybase, k = 0;
    while (ya < y1 - 0.05 && k < 80) {
      const yb = Math.min(y1, ya + lerp(th[0], th[1], rnd(seed + k, 5))), last = yb >= y1 - 0.05, sh = (o.taper || 0) * ((ya - ybase) / Math.max(0.1, y1 - ybase)), damp = o.low && ya - ybase < o.low ? 0.25 : 1;
      const ring = out.map(([x, z], j) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1, g = jit * damp * (rnd(seed * 7 + k * 3, j * 5 + k) - 0.3); return [cx + dx * (1 - sh) + (dx / l) * g, cz + dz * (1 - sh) + (dz / l) * g]; });
      const col = mul(pal[(seed + k * 5) % pal.length], 0.86 + 0.24 * rnd(seed + k, 17));
      for (let j = 0; j < n; j++) {
        const a = ring[j], b = ring[(j + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], ba = k === 0 && Array.isArray(y0) ? y0[j] : ya, bb = k === 0 && Array.isArray(y0) ? y0[(j + 1) % n] : ya;
        face([[a[0], ba, a[1]], [b[0], bb, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]]], col, [dz * sg, 0, -dx * sg]);
        face([[cx, yb, cz], [a[0], yb, a[1]], [b[0], yb, b[1]]], last && o.moss ? mixc(col, MOSS, o.moss) : mul(col, 1.08), UP);
        if (o.bot && k === 0) face([[cx, ya, cz], [a[0], ba, a[1]], [b[0], bb, b[1]]], mul(col, 0.54 + 0.2 * rnd(seed + j, 3)), DOWN);
      }
      ya = yb; k++;
    }
  }

  // ---------------------------------------------------------------- 色票
  const ROCKH = ['#b89870', '#ceb286', '#a08062', '#dac69e', '#8e705a', '#c4a076'], ROCKP = ROCKH.map((h) => fac(h, 'plaster')), MOSS = mul(fac('#6f7f3f', 'plaster'), 0.8);
  const BARK = hex('#5d4936'), BARK2 = hex('#3f3226'), LEAF_D = hex('#27402a'), LEAF_M = hex('#4c6b35'), LEAF_L = hex('#86a04e'), OLIVE0 = hex('#4d6236'), OLIVE1 = hex('#9fae70'), CYP0 = hex('#223a26'), CYP1 = hex('#4a6b3c');
  const GRASS0 = hex('#55723a'), GRASS1 = hex('#a9c06c'), FERN0 = hex('#2f5a2c'), FERN1 = hex('#6f9a48'), TERRA = hex('#b9623a'), GLOW = [1.0, 0.82, 0.46], GLOW2 = [1.0, 0.62, 0.26], SOIL = hex('#5a4634');
  const FLOWERS = ['#d8432e', '#f2c53d', '#f6f1e6', '#9c86c9', '#e8558f', '#f08a1c'].map(hex), CLOTH = ['#b83a2e', '#2f6fb0', '#3f7a52', '#c99a2e', '#f1ead9', '#8a4f8c'].map(hex), CREAM = hex('#f4ecd8'), GOLD = hex('#d9b23c'), CRIMSON = hex('#9c2a25');
  const WATER = [0.16, 0.5, 0.56], FALL = [0.78, 0.9, 0.93], COPPER = hex('#6fa89a');

  const lamps = [], C23 = !!opt.c23; // C23：城門樓與兩側岩肩各自成區（gt、mr），M23 換上正式量體時可單獨藏起來；幾何本身不變
  // ---------------------------------------------------------------- 共用小物（F＝落地座標框，h＝0 為地面）
  function lamp(F, a, b, hgt = 3.3, warm = GLOW) {
    mat('iron'); cyl(F, a, b, -0.3, 0.5, 0.11, 0.07, 6, WHITE, { top: false }); cyl(F, a, b, 0.5, hgt, 0.045, 0.04, 5, WHITE, { top: false });
    pyr(F, a - 0.17, a + 0.17, hgt + 0.28, hgt + 0.44, b - 0.17, b + 0.17, WHITE);
    mat('glow'); box(F, a - 0.1, a + 0.1, hgt, hgt + 0.28, b - 0.1, b + 0.1, warm, { bot: true });
    lamps.push(F(a, hgt, b)); // 燈位清單（M23 的燈火亮區用；不影響幾何）
    hit(F, a, b, 0.32);
  }
  const hit = (F, a, b, r) => { const q = F(a, 0, b); solids.push([q[0], -q[2], r]); }; // 落地物的碰撞圓（世界 x、n）
  function pot(F, a, b, s, seed, h = 0) {
    mat('paint'); cyl(F, a, b, h - 0.05, h + 0.4 * s, 0.16 * s, 0.25 * s, 7, TERRA, { top: false });
    blobF(F, a, h + 0.6 * s, b, [0.3 * s, 0.26 * s, 0.3 * s], LEAF_M, LEAF_L, 0, 0.3, seed);
    const fl = FLOWERS[seed % FLOWERS.length];
    for (let j = 0; j < 2; j++) blobF(F, a + (rnd(seed, j) - 0.5) * 0.3 * s, h + (0.72 + 0.1 * j) * s, b + (rnd(j, seed) - 0.5) * 0.3 * s, [0.08 * s, 0.07 * s, 0.08 * s], fl, fl, 0);
  }
  function barrel(F, a, b, h = 0) { mat('wood'); cyl(F, a, b, h - 0.2, h + 0.86, 0.3, 0.3, 9, WHITE); mat('iron'); for (const y of [0.16, 0.62]) cyl(F, a, b, h + y, h + y + 0.06, 0.315, 0.315, 9, WHITE, { top: false }); }
  function crate(F, a, b, s, seed, h = 0) { mat('wood'); box(F, a - s / 2, a + s / 2, h - 0.2, h + s * 0.8, b - s / 2, b + s / 2, mul(WHITE, 0.82 + 0.3 * rnd(seed, 3))); }
  function basket(F, a, b, seed, h = 0) { mat('paint'); cyl(F, a, b, h, h + 0.32, 0.24, 0.32, 8, hex('#b08a52'), { top: SOIL }); const fl = FLOWERS[(seed + 1) % 6]; for (let j = 0; j < 4; j++) blobF(F, a + 0.14 * Math.cos(j * 1.7 + seed), h + 0.36, b + 0.14 * Math.sin(j * 1.7 + seed), [0.1, 0.09, 0.1], fl, fl, 0); }
  function bench(F, a, b) { // 長邊沿 a
    mat('wood'); box(F, a - 0.8, a + 0.8, 0.42, 0.48, b - 0.2, b + 0.22, WHITE, { bot: true }); box(F, a - 0.8, a + 0.8, 0.6, 0.9, b - 0.26, b - 0.2, WHITE);
    mat('iron'); for (const k of [-1, 1]) box(F, a + k * 0.7 - 0.03, a + k * 0.7 + 0.03, -0.2, 0.42, b - 0.2, b + 0.2, WHITE);
    hit(F, a - 0.45, b, 0.5); hit(F, a + 0.45, b, 0.5);
  }
  function planter(F, a, b, w, d, seed) { // 石砌花台＋灌叢
    mat('stone'); box(F, a - w / 2, a + w / 2, -0.3, 0.55, b - d / 2, b + d / 2, WHITE, { top: false });
    for (let x = a - w / 2 + 0.55; x <= a + w / 2 - 0.5; x += 0.7) hit(F, x, b, 0.68);
    mat('paint'); box(F, a - w / 2 + 0.12, a + w / 2 - 0.12, 0.4, 0.5, b - d / 2 + 0.12, b + d / 2 - 0.12, SOIL);
    for (let j = 0; j < Math.max(1, Math.round(w / 0.9)); j++) { const x = a - w / 2 + 0.5 + j * ((w - 1) / Math.max(1, Math.round(w / 0.9) - 1 || 1)); blobF(F, x, 0.82, b, [0.5, 0.42, Math.min(0.5, d / 2)], LEAF_D, LEAF_L, 0, 0.35, seed + j); const fl = FLOWERS[(seed + j) % 6]; blobF(F, x + 0.2, 1.12, b + 0.1, [0.1, 0.09, 0.1], fl, fl, 0); }
  }
  function banner(F, a, b, w, y0, y1, col, trim = GOLD) { // 垂掛布旗：面朝 ±b
    const d = dirB(F);
    mat('paint'); TWO = true; face([F(a - w / 2, y1, b), F(a + w / 2, y1, b), F(a + w / 2, y0 + 0.5, b), F(a - w / 2, y0 + 0.5, b)], col, d);
    face([F(a - w / 2, y0 + 0.5, b), F(a + w / 2, y0 + 0.5, b), F(a, y0, b)], col, d); TWO = false;
    face([F(a - w / 2, y1 - 0.5, b + 0.03), F(a + w / 2, y1 - 0.5, b + 0.03), F(a + w / 2, y1 - 0.8, b + 0.03), F(a - w / 2, y1 - 0.8, b + 0.03)], trim, d);
    mat('wood'); box(F, a - w / 2 - 0.15, a + w / 2 + 0.15, y1, y1 + 0.1, b - 0.05, b + 0.05, WHITE, { bot: true });
  }
  function awning(F, a0, a1, b0, b1, he, hr, col, seed) { // 條紋雙坡布棚（屋脊沿 a）
    mat('paint'); TWO = true;
    const n = Math.max(3, Math.round((a1 - a0) / 1.2)), bm = (b0 + b1) / 2;
    for (let k = 0; k < n; k++) { const x0 = lerp(a0, a1, k / n), x1 = lerp(a0, a1, (k + 1) / n), c = k % 2 ? CREAM : col; face([F(x0, he, b0), F(x1, he, b0), F(x1, hr, bm), F(x0, hr, bm)], c, UP); face([F(x0, he, b1), F(x1, he, b1), F(x1, hr, bm), F(x0, hr, bm)], c, UP); }
    TWO = false;
    mat('wood'); for (const x of [a0 + 0.1, a1 - 0.1]) for (const z of [b0 + 0.1, b1 - 0.1]) cyl(F, x, z, he - 1.2 - 0.2 * rnd(seed, 3), he, 0.05, 0.05, 4, WHITE, { top: false });
  }
  function lanternLine(A, B, sag, k, seed) { // 兩點間的繩與燈籠（世界點 A、B）
    const pt = (t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - sag * 4 * t * (1 - t), lerp(A[2], B[2], t)], m = 6;
    mat('paint'); TWO = true; for (let j = 0; j < m; j++) { const p = pt(j / m), q = pt((j + 1) / m); face([p, q, [q[0], q[1] - 0.04, q[2]], [p[0], p[1] - 0.04, p[2]]], hex('#4a3b2c'), [0, 0, 1]); } TWO = false;
    mat('glow'); for (let j = 1; j <= k; j++) { const p = pt(j / (k + 1)); if (j % 2) lamps.push([p[0], p[1] - 0.24, p[2]]); blob([p[0], p[1] - 0.24, p[2]], [0.16, 0.2, 0.16], GLOW2, (seed + j) % 3 ? GLOW : [1, 0.9, 0.7], 0); }
  }
  function clothLine(A, B, seed) { // 晾衣繩：繩＋數片布
    const pt = (t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - 0.9 * t * (1 - t), lerp(A[2], B[2], t)], m = 7;
    mat('paint'); TWO = true;
    for (let j = 0; j < m; j++) {
      const p = pt(j / m), q = pt((j + 1) / m); face([p, q, [q[0], q[1] - 0.03, q[2]], [p[0], p[1] - 0.03, p[2]]], hex('#4a3b2c'), [0, 0, 1]);
      if (j > 0 && j < m - 1 && rnd(seed, j) < 0.7) { const hh = 0.6 + 0.5 * rnd(j, seed), c = rnd(seed + j, 9) < 0.5 ? CREAM : CLOTH[(seed + j) % CLOTH.length]; face([p, q, [q[0], q[1] - hh, q[2]], [p[0], p[1] - hh, p[2]]], c, [0, 0, 1]); }
    }
    TWO = false;
  }
  // 樹：闊葉（full＝包住白盒占位樹冠）、針葉、絲柏。樹冠另成投影桶（粗陰影圖可成樹蔭）
  function treeB(x, n, g, h, cr, seed, full) {
    const F = fxn(x, n, g), z = Z, low = 2.9; // 樹冠下緣離樹腳至少 2.9 m（人眼 1.62 m 之上，不遮街道視線）
    const lob = (a, y, b, rx, ry, c0, c1, d, jit, sd) => { const yy = Math.max(y, low + 0.9), r = Math.min(ry, (yy - low) / (1 + jit / 2)); blobF(F, a, yy, b, [rx, r, rx], c0, c1, d, jit, sd); };
    mat('paint', true); cyl(F, 0, 0, -0.8, Math.max(h * 0.52, low + 0.6), 0.55, 0.32, 7, BARK, { top: false, cb: BARK2 }); // 樹幹與樹冠同一個投影桶
    const c0 = mixc(LEAF_D, OLIVE0, rnd(seed, 2) * 0.5), c1 = mixc(LEAF_M, LEAF_L, 0.3 + 0.5 * rnd(seed, 4));
    lob(0, h * 0.68, 0, cr * 1.15, h * 0.38, c0, c1, 1, 0.22, seed);
    const k = full ? 6 : 4;
    for (let j = 0; j < k; j++) { const a = (j / k) * 6.2832 + rnd(seed, j), rr = cr * (0.6 + 0.16 * rnd(j, seed)); lob(Math.cos(a) * cr * 0.7, h * (0.5 + 0.1 * rnd(seed + j, 8)), Math.sin(a) * cr * 0.7, rr, h * 0.24, c0, c1, 0, 0.25, seed + j * 3); }
    lob(cr * 0.15, h * 0.9, -cr * 0.1, cr * 0.72, h * 0.2, c0, mixc(c1, LEAF_L, 0.4), 0, 0.2, seed + 9);
    Z = z;
  }
  function treeP(x, n, g, h, cr, seed) { // M26 平原的行道樹與庭園樹：同樣的低面數做法，法線往上收、逐點變色，樹冠底面與樹幹不再發黑；樹幹依樹的大小縮細
    const F = fxn(x, n, g), z = Z, low = Math.min(2.7, h * 0.42), th = 0.5 * Math.min(1.6, cr / 2.6), tn = 0.35 + 0.65 * rnd(seed, 4), c0 = mixc(LEAF_M, OLIVE0, rnd(seed, 2)), c1 = mixc(LEAF_L, OLIVE1, 0.6 * rnd(seed, 6)), bk = hex('#8d7355'), bk2 = hex('#6d5842');
    mat('paint', true); const i0 = O.i.length, FI = []; { const e0 = O.n.length; cyl(F, 0, 0, -0.6, h * 0.55, th * 0.72, th * 0.38, 6, bk, { top: false, cb: bk2 }); for (let i = e0; i < O.n.length; i += 3) O.n[i + 1] = 0.55; for (let i = i0; i < O.i.length; i++) FI.push(O.i[i]); }
    const lob = (a, y, b, rx, ry, d, sd) => { const yy = Math.max(y, low + ry * 0.8), M = ICO[d], e = O.p.length / 3, c = F(a, yy, b); M.v.forEach((v, k) => { const s = 0.84 + 0.32 * rnd(sd + k * 7, sd * 3 + k), nx = v[0] / rx, ny = v[1] / ry, nz = v[2] / rx, l = Math.hypot(nx, ny, nz) || 1, t = clamp((v[1] + 1) / 2 * 0.85 + 0.3 * (rnd(k, sd) - 0.4), 0, 1), q = 0.82 + 0.3 * rnd(k + 3, sd + 5); let Ny = ny / l * 0.62 + 0.5; const m = Math.hypot(nx / l, Ny, nz / l); Ny /= m; O.p.push(c[0] + v[0] * rx * s, c[1] + v[1] * ry * s, c[2] + v[2] * rx * s); O.n.push(nx / l / m, Ny, nz / l / m); for (let i = 0; i < 3; i++) O.c.push(lerp(c0[i], c1[i], t * tn * 0.8 + 0.3) * q); O.t.push(TILE); }); for (const f of M.f) O.i.push(e + f[0], e + f[1], e + f[2]); for (const f of ICO[0].f) FI.push(e + f[0], e + f[1], e + f[2]); }; // FI：遠處用的索引，取同一批頂點的前 12 點，輪廓的角不動
    lob(0, h * 0.68, 0, cr * 0.92, h * 0.27, 1, seed); const k = cr > 2 ? 4 : 3; for (let j = 0; j < k; j++) { const a = (j / k) * 6.2832 + 6 * rnd(seed, 11), rr = cr * (0.5 + 0.18 * rnd(j, seed)); lob(Math.cos(a) * cr * 0.6, h * (0.54 + 0.14 * rnd(seed + j, 8)), Math.sin(a) * cr * 0.6, rr, h * (0.15 + 0.05 * rnd(j, seed + 2)), 1, seed + j * 3 + 1); }
    lob(cr * 0.16, h * 0.87, -cr * 0.12, cr * 0.55, h * 0.13, 0, seed + 9); (O.tree ||= []).push({ s: i0, n: O.i.length - i0, far: FI, c: F(0, h * 0.5, 0), r: h * 0.6 + cr }); Z = z;
  }
  function treeC(x, n, g, h, r, seed) { // 針葉：每棵微傾、樹幹粗細與樹皮深淺各異（不成整齊的暗柱），樹冠層偏心、上層帶受光的亮綠
    const F0 = fxn(x, n, g), la = 0.08 * (rnd(seed, 41) - 0.5), lb = 0.08 * (rnd(seed, 43) - 0.5), F = (a, hh, b) => F0(a + la * hh, hh, b + lb * hh);
    const bk = mixc(BARK, hex('#8c7558'), 0.25 + 0.6 * rnd(seed, 45)), tone = rnd(seed, 47);
    mat('paint', true); cyl(F, 0, 0, -0.8, h * 0.5, 0.3 + 0.24 * rnd(seed, 49), 0.14, 6, bk, { top: false, cb: mul(bk, 0.74) });
    for (let i = 0; i < 4; i++) { const t = i / 4, c = mixc(mixc(LEAF_D, LEAF_M, 0.3 + 0.5 * t + 0.2 * rnd(seed, i)), tone < 0.5 ? OLIVE1 : LEAF_L, (0.1 + 0.3 * tone) * (0.4 + t)); cyl(F, 0.6 * (rnd(seed + i, 51) - 0.5), 0.6 * (rnd(i, seed + 53) - 0.5), h * (0.27 + 0.185 * i), h * (0.27 + 0.185 * i) + h * 0.36, r * (1 - 0.2 * i) * (0.86 + 0.28 * rnd(seed, i + 55)), 0, 7, c, { cb: mul(c, 0.6) }); }
  }
  function treeY(x, n, g, h, seed) {
    const F = fxn(x, n, g);
    mat('paint', true); cyl(F, 0, 0, -0.4, 0.9, 0.14, 0.1, 5, BARK, { top: false });
    blobF(F, 0, 0.6 + h / 2, 0, [0.75 + 0.2 * rnd(seed, 1), h / 2, 0.75 + 0.2 * rnd(seed, 2)], CYP0, CYP1, 1, 0.12, seed);
  }
  function bush(x, n, g, r, seed, flower) { mat('paint'); const c0 = mixc(LEAF_D, OLIVE0, rnd(seed, 3)), c1 = mixc(LEAF_M, LEAF_L, rnd(seed, 5)); blob(E(x, n, g + r * 0.45), [r, r * 0.62, r], c0, c1, r > 1.1 ? 1 : 0, 0.35, seed); if (flower) { const fl = FLOWERS[seed % 6]; for (let j = 0; j < 3; j++) blob(E(x + (rnd(seed, j) - 0.5) * r, n + (rnd(j, seed) - 0.5) * r, g + r * 0.95), [0.1, 0.09, 0.1], fl, fl, 0); } }
  function tuft(x, n, g, s, seed) { // 草叢：四片朝上受光的葉
    mat('paint'); NF = UP; TWO = true;
    for (let k = 0; k < 4; k++) { const a = 6.2832 * rnd(seed + k, 3), w = 0.07 * s, hh = s * (0.35 + 0.35 * rnd(seed, k + 9)), bx = x + 0.16 * s * Math.cos(a * 2.3), bn = n + 0.16 * s * Math.sin(a * 1.7); face([E(bx - Math.cos(a) * w, bn - Math.sin(a) * w, g - 0.05), E(bx + Math.cos(a) * w, bn + Math.sin(a) * w, g - 0.05), E(bx + Math.sin(a) * w * 2.5, bn + Math.cos(a) * w * 2.5, g + hh)], [GRASS0, GRASS0, GRASS1], UP); }
    NF = null; TWO = false;
  }
  function fern(x, n, g, s, seed) { // 蕨：五片外彎的羽葉
    mat('paint'); NF = UP; TWO = true;
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + rnd(seed, k), cs = Math.cos(a), sn = Math.sin(a), w = 0.16 * s; face([E(x, n, g + 0.1 * s), E(x + cs * 0.5 * s - sn * w, n + sn * 0.5 * s + cs * w, g + 0.42 * s), E(x + cs * s, n + sn * s, g + 0.22 * s), E(x + cs * 0.5 * s + sn * w, n + sn * 0.5 * s - cs * w, g + 0.42 * s)], [FERN0, FERN1, FERN1, FERN1], UP); }
    NF = null; TWO = false;
  }
  const station = (pts, d) => { let i = 1; while (i < pts.length - 1 && pts[i][3] < d) i++; const a = pts[i - 1], b = pts[i], t = clamp((d - a[3]) / (b[3] - a[3] || 1), 0, 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tn = (b[1] - a[1]) / l; return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], t: [tx, tn], r: [tn, -tx] }; };
  const offP = (s, o, f = 0) => [s.p[0] + s.r[0] * o + s.t[0] * f, s.p[1] + s.r[1] * o + s.t[1] * f];
  const steep = (x, n) => Math.hypot(gY(x + 1, n) - gY(x - 1, n), gY(x, n + 1) - gY(x, n - 1)) / 2;
  const cut = (r, o) => { if (!(r[0] < o[1] && r[1] > o[0] && r[2] < o[3] && r[3] > o[2])) return [r]; const out = []; if (r[0] < o[0]) out.push([r[0], o[0], r[2], r[3]]); if (r[1] > o[1]) out.push([o[1], r[1], r[2], r[3]]); const a = Math.max(r[0], o[0]), b = Math.min(r[1], o[1]); if (r[2] < o[2]) out.push([a, b, r[2], o[2]]); if (r[3] > o[3]) out.push([a, b, o[3], r[3]]); return out; };
  const minus = (r, list) => { let cur = [r]; for (const o of list) cur = cur.flatMap((q) => cut(q, o)); return cur.filter((q) => q[1] - q[0] > 0.05 && q[3] - q[2] > 0.05); };
  const gaps1 = (a, b, gs) => { let cur = [[a, b]]; for (const g of gs) cur = cur.flatMap(([p, q]) => (g[1] <= p || g[0] >= q ? [[p, q]] : [[p, Math.min(q, g[0])], [Math.max(p, g[1]), q]])); return cur.filter(([p, q]) => q - p > 0.6); };
  const inRect = (l, u, v, pad = 0) => l.some((r) => u > r[0] - pad && u < r[1] + pad && v > r[2] - pad && v < r[3] + pad);
  const inOpen = (u, v, pad = 0) => inRect(u < U0 ? OPEN : OPEN_C, u, v, pad);
  const circC = (u, v, r) => { const p = fromC(u, v); solids.push([p[0], p[1], r]); };
  const lineC = (ua, va, ub, vb, r) => { const n = Math.max(1, Math.ceil(Math.hypot(ub - ua, vb - va) / (r * 1.5))); for (let i = 0; i <= n; i++) circC(lerp(ua, ub, i / n), lerp(va, vb, i / n), r); }; // 欄與籬的連續碰撞
  function paveRect(q, yf, lift, tone, cell, seed) {
    const us = [q[0]];
    for (const k of [70, 240]) if (k > q[0] + 0.01 && k < q[1] - 0.01) us.push(k);
    us.push(q[1]);
    for (let s = 1; s < us.length; s++) {
      const ua = us[s - 1], ub = us[s], nu = Math.max(1, Math.ceil((ub - ua) / cell)), nv = Math.max(1, Math.ceil((q[3] - q[2]) / cell));
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = lerp(ua, ub, i / nu), c = lerp(ua, ub, (i + 1) / nu), v0 = lerp(q[2], q[3], j / nv), v1 = lerp(q[2], q[3], (j + 1) / nv), k = mul(tone, 0.93 + 0.14 * rnd(Math.round(a * 3) + seed, Math.round(v0 * 3)));
        face([FC(a, yf(a) + lift, v0), FC(c, yf(c) + lift, v0), FC(c, yf(c) + lift, v1), FC(a, yf(a) + lift, v1)], k, UP);
      }
    }
  }
  function skirt(q, yf, lift, tone, drop = 0.45) { // 鋪面四周的收邊立面（不同高度的鋪面相接處不露縫）
    const c = mul(tone, 0.7), us = [q[0], ...[70, 240].filter((k) => k > q[0] + 0.01 && k < q[1] - 0.01), q[1]], neg = (d) => [-d[0], -d[1], -d[2]];
    for (let s = 1; s < us.length; s++) for (const [v, hint] of [[q[2], neg(DIR_V)], [q[3], DIR_V]]) { const a = us[s - 1], b = us[s]; face([FC(a, yf(a) + lift, v), FC(b, yf(b) + lift, v), FC(b, yf(b) + lift - drop, v), FC(a, yf(a) + lift - drop, v)], c, hint); }
    for (const [u, hint] of [[q[0], OUT_U], [q[1], neg(OUT_U)]]) face([FC(u, yf(u) + lift, q[2]), FC(u, yf(u) + lift, q[3]), FC(u, yf(u) + lift - drop, q[3]), FC(u, yf(u) + lift - drop, q[2])], c, hint);
  }
  const wallSides = (s) => { // 量體臨街的牆面：{ u, v, du, dv, len }；局部框 a 沿牆、b 朝外
    const out = [], um = (s.u0 + s.u1) / 2, vm = (s.v0 + s.v1) / 2;
    if (inOpen(um, s.v1 + 1.6)) out.push({ u: s.u0, v: s.v1, du: 1, dv: 0, len: s.u1 - s.u0 });
    if (inOpen(um, s.v0 - 1.6)) out.push({ u: s.u1, v: s.v0, du: -1, dv: 0, len: s.u1 - s.u0 });
    if (inOpen(s.u1 + 1.6, vm)) out.push({ u: s.u1, v: s.v1, du: 0, dv: -1, len: s.v1 - s.v0 });
    if (inOpen(s.u0 - 1.6, vm)) out.push({ u: s.u0, v: s.v0, du: 0, dv: 1, len: s.v1 - s.v0 });
    return out;
  };
  const sideF = (w, t, d = 0) => { const u = w.u + w.du * t - w.dv * d, v = w.v + w.dv * t + w.du * d; return fuv(u, v, M10.groundUV(u, v), w.du, w.dv); };
  const pdZone = (u, v) => `pd${(u < 125 ? 0 : 1) + (v < 0 ? 0 : 2)}`, cdZone = (u) => `cd${u < 352 ? 0 : u < 412 ? 1 : 2}`;

  // ================================================================ M14 主城
  function s14p() { // M24 城內配置：舊鋪面、階地、市場、公會等外觀件都不出；只留水池、樹與工坊街的生活物件（外觀與 s14 同一套寫法）
    const GS = fac('#cfc3a6', 'stone'), PO = M10.POOL, py = cityFloor(36); Z = 'pl'; mat('stone');
    if (!M10.PLAN.plain) for (const [a0, a1, b0, b1] of [[PO[0], PO[1], PO[2], PO[2] + 0.55], [PO[0], PO[1], PO[3] - 0.55, PO[3]], [PO[0], PO[0] + 0.55, PO[2], PO[3]], [PO[1] - 0.55, PO[1], PO[2], PO[3]]]) box(FC, a0, a1, py - 0.5, py + 1.0, b0, b1, GS);
    if (!M10.PLAN.plain) { const F = fuv((PO[0] + PO[1]) / 2, (PO[2] + PO[3]) / 2, py); cyl(F, 0, 0, 0, 1.2, 2.4, 2.1, 10, GS); cyl(F, 0, 0, 1.2, 2.9, 0.5, 0.36, 8, GS); cyl(F, 0, 0, 2.9, 3.15, 1.5, 1.7, 10, GS, { top: WATER }); mat('water'); cyl(F, 0, 0, 3.15, 4.3, 0.12, 0.02, 5, FALL, { top: false }); for (let k = 0; k < 5; k++) { const a = k * 1.2566; face([F(1.6 * Math.cos(a) - 0.12, 3.1, 1.6 * Math.sin(a)), F(1.6 * Math.cos(a) + 0.12, 3.1, 1.6 * Math.sin(a)), F(2.0 * Math.cos(a) + 0.12, 0.7, 2.0 * Math.sin(a)), F(2.0 * Math.cos(a) - 0.12, 0.7, 2.0 * Math.sin(a))], FALL, UP); } }
    Z = 'pt'; for (const t of M10.TREES) { const p = fromC((t.u0 + t.u1) / 2, (t.v0 + t.v1) / 2); if (t.cr) treeP(p[0], p[1], t.g + t.lift, t.h, t.cr, Math.round(t.u0 * 7 + t.v0 * 3)); else treeB(p[0], p[1], t.g + 0.5, t.h, 4.6 + 1.4 * t.tone, Math.round(t.u0 * 7), true); }
    if (w14 === 'life' || w14 === 'both' || w14 === 'dense') { Z = 'ws';
      const put = (u, k, i) => { const v = k < 0 ? 170.9 : 180.1; if (sBlocked(u, v) || (k > 0 && u > 184.5 && u < 211.5) || Math.abs(u - 190) < 2.3 || Math.abs(u - 207) < 2.3 || M10.solidUV(u, v, 0.3)) return; const F = fuv(u, v, cityFloor(u), 1, 0), t = i % 4; if (t === 0) { pot(F, -0.4, 0, 1.1, i); pot(F, 0.25, 0.12 * k, 0.8, i + 2); pot(F, 0.7, -0.1 * k, 0.6, i + 4); } else if (t === 1) { barrel(F, 0, 0); crate(F, 0.72, 0, 0.5, i); } else if (t === 2) { basket(F, -0.3, 0, i); basket(F, 0.35, 0.1, i + 1); } else { crate(F, 0, 0, 0.6, i); pot(F, 0, 0, 0.7, i, 0.48); } };
      [173, 178.5, 184, 195.5, 201, 214, 219.5, 225.5].forEach((u, i) => { put(u, -1, i); put(u + 2.7, 1, i + 3); }); if (w14 === 'dense') [175.8, 181.2, 186.8, 198.2, 203.6, 216.8, 222.4, 228.2].forEach((u, i) => { put(u, -1, i + 11); put(u + 2.7, 1, i + 14); }); }
  }
  function s14() {
    if (M10.PLAN) { s14p(); return; }
    // ---- 14B／14D 鋪面：公共空間改貼 PBR 石板／卵石（不改寬度；逐塊扣掉先鋪的，避免共面）
    const FLAGS = new Set(['入城廣場', '中央廣場', '市場', '市政廳前庭', '禮拜堂庭院', '集散場', '主街', '洞口前庭', '水池周邊', '劇場', '浴場前', '市場東口']);
    const done = [[161, 232, 170, 181], [185, 211, 179, 198.5]]; // 工坊街原有 M13 鋪面不重鋪
    Z = 'pv';
    const plain = [[-20, 7, -5.2, 5.2, '城門甬道'], ...OPEN].filter((o) => o[4] !== '公園').sort((a, b) => (FLAGS.has(b[4]) || b[4] === '城門甬道' ? 1 : 0) - (FLAGS.has(a[4]) || a[4] === '城門甬道' ? 1 : 0));
    plain.forEach((o, i) => {
      const fl = FLAGS.has(o[4]) || o[4] === '城門甬道';
      mat(fl ? 'flag' : 'cobble');
      const tone = fl ? fac(o[4] === '主街' ? '#d2c4a2' : o[4] === '市場' ? '#d9c9a4' : '#dccfb0', 'flag') : fac(i % 2 ? '#b3a68c' : '#bcae92', 'cobble');
      const lift = fl ? 0.32 : 0.16; // 廣場與主街蓋過白盒鋪面（+0.25）；側街貼近工坊街原鋪面（+0.12）
      for (const q of minus(o.slice(0, 4), done)) { paveRect(q, cityFloor, lift, tone, 9, i * 13); skirt(q, cityFloor, lift, tone); }
      done.push(o.slice(0, 4));
    });
    Z = 'cp';
    const doneC = RAMPS.map((r) => [r.u0 - 0.05, r.u1 + 0.05, r.v0 - 0.05, r.v1 + 0.05]);
    OPEN_C.forEach((o, i) => {
      const k = tierOf((o[0] + o[1]) / 2), y = tierY(k), old = /老街/.test(o[4]), sq = /廣場|前庭|庭院/.test(o[4]);
      mat(old ? 'cobble' : 'flag');
      const tone = old ? fac('#b9a888', 'cobble') : fac(sq ? '#d2c9b4' : k % 2 ? '#c4bdac' : '#bbb5a6', 'flag');
      for (const q of minus(o.slice(0, 4), doneC)) paveRect(q, () => y, 0.07, tone, 10, 500 + i * 7);
      doneC.push(o.slice(0, 4));
    });

    // ---- 14B 城門樓：石砌門樓包覆、拱券、雉堞、塔頂、旗與門扇（碰撞沿用原城門規則）
    Z = C23 ? 'gt' : 'pl';
    const GS = fac('#cfc3a6', 'stone'), GS2 = fac('#b5a88a', 'stone'), gy0 = 12;
    for (const s of [-1, 1]) {
      const v0 = s > 0 ? 5.85 : -17.15, v1 = s > 0 ? 17.15 : -5.85;
      mat('stone'); box(FC, -6.15, 6.15, 9, 28.2, v0, v1, GS, { cb: GS2 });
      box(FC, -6.35, 6.35, 20.8, 21.3, v0 - 0.2, v1 + 0.2, mul(GS, 1.08), { bot: true });
      for (let k = 0; k < 6; k++) for (const e of [-6.15, 5.65]) box(FC, e, e + 0.5, 28.2, 29.3, v0 + 0.3 + k * 1.9, v0 + 1.4 + k * 1.9, GS);
      for (let k = 0; k < 6; k++) for (const e of [v0, v1 - 0.5]) box(FC, -5.3 + k * 1.95, -4.3 + k * 1.95, 28.2, 29.3, e, e + 0.5, GS);
      mat('roof'); pyr(FC, -5.2, 5.2, 28.6, 34.6, v0 + 0.9, v1 - 0.9, mul(WHITE, 0.95));
      mat('paint'); cyl(FC, 0, (v0 + v1) / 2, 34.4, 36.6, 0.06, 0.05, 4, hex('#3a3d42'), { top: false });
      TWO = true; face([FC(0, 36.5, (v0 + v1) / 2), FC(0, 35.6, (v0 + v1) / 2), FC(0, 36.05, (v0 + v1) / 2 + 1.5 * s)], CRIMSON, [1, 0, 0]); TWO = false;
      const Fb = fuv(-6.22, (v0 + v1) / 2, 0, 0, 1); // 門樓正面（朝城外）
      banner(Fb, 0, 0, 1.7, 21.6, 27.4, s > 0 ? CRIMSON : hex('#2f5f96'));
      for (const y of [16.5, 24]) { mat('paint'); box(Fb, -3.2, -2.6, y, y + 1.6, -0.02, 0.05, hex('#27303a')); box(Fb, 2.6, 3.2, y, y + 1.6, -0.02, 0.05, hex('#27303a')); }
      mat('wood'); box(FC, 0.6, 4.6, gy0 - 0.1, gy0 + 6.4, s * 5.5, s * 5.82, mul(WHITE, 0.8));
      mat('iron'); for (const y of [1.2, 3.2, 5.2]) box(FC, 0.6, 4.6, gy0 + y, gy0 + y + 0.14, s * 5.44, s * 5.5, WHITE);
      const Fl = fuv(-9, s * 7.6, gy0); mat('stone'); box(Fl, -0.45, 0.45, -0.3, 1.5, -0.45, 0.45, GS); mat('glow'); blobF(Fl, 0, 1.85, 0, [0.3, 0.42, 0.3], GLOW2, GLOW, 0);
    }
    mat('stone'); box(FC, -3.15, 3.15, 19.25, 22.6, -5.85, 5.85, GS, { bot: true });
    for (let k = 0; k < 5; k++) for (const e of [-3.15, 2.65]) box(FC, e, e + 0.5, 22.6, 23.6, -5.2 + k * 2.3, -4 + k * 2.3, GS);
    for (let k = 0; k < 8; k++) { // 拱券：八塊拱石，下緣為半橢圓（中央淨高 7.2 m）
      const a0 = (Math.PI * k) / 8, a1 = (Math.PI * (k + 1)) / 8, va = 5.4 * Math.cos(a0), vb = 5.4 * Math.cos(a1), ya = 14.5 + 4.7 * Math.sin(a0), yb = 14.5 + 4.7 * Math.sin(a1);
      solid8([FC(-3.1, ya, va), FC(3.1, ya, va), FC(3.1, yb, vb), FC(-3.1, yb, vb), FC(-3.1, 19.3, va), FC(3.1, 19.3, va), FC(3.1, 19.3, vb), FC(-3.1, 19.3, vb)], mul(GS, k % 2 ? 0.92 : 1.04), { bot: true, cb: mul(GS, 0.8) });
    }
    mat('paint'); for (const k of [-1, 1]) solid8([FC(-3.3, 21.6, k * 0.9), FC(-3.3, 21.6, k * 0.1), FC(-3.3, 20.2, 0), FC(-3.3, 20.9, k * 0.9), FC(-3.2, 21.6, k * 0.9), FC(-3.2, 21.6, k * 0.1), FC(-3.2, 20.2, 0), FC(-3.2, 20.9, k * 0.9)], GOLD); // 城徽（未定案紋飾：素面盾形）

    // ---- 14B 水池：池緣石、中央噴泉；中央廣場北半噴泉（主街軸線淨空）
    Z = 'pl';
    const PO = M10.POOL, py = cityFloor(36);
    mat('stone');
    for (const [a0, a1, b0, b1] of [[PO[0], PO[1], PO[2], PO[2] + 0.55], [PO[0], PO[1], PO[3] - 0.55, PO[3]], [PO[0], PO[0] + 0.55, PO[2], PO[3]], [PO[1] - 0.55, PO[1], PO[2], PO[3]]]) box(FC, a0, a1, py - 0.5, py + 1.0, b0, b1, GS);
    { const F = fuv((PO[0] + PO[1]) / 2, (PO[2] + PO[3]) / 2, py); cyl(F, 0, 0, 0, 1.2, 2.4, 2.1, 10, GS); cyl(F, 0, 0, 1.2, 2.9, 0.5, 0.36, 8, GS); cyl(F, 0, 0, 2.9, 3.15, 1.5, 1.7, 10, GS, { top: WATER }); mat('water'); cyl(F, 0, 0, 3.15, 4.3, 0.12, 0.02, 5, FALL, { top: false }); for (let k = 0; k < 5; k++) { const a = k * 1.2566; face([F(1.6 * Math.cos(a) - 0.12, 3.1, 1.6 * Math.sin(a)), F(1.6 * Math.cos(a) + 0.12, 3.1, 1.6 * Math.sin(a)), F(2.0 * Math.cos(a) + 0.12, 0.7, 2.0 * Math.sin(a)), F(2.0 * Math.cos(a) - 0.12, 0.7, 2.0 * Math.sin(a))], FALL, UP); } }
    { const fu = 98, fv = 20, F = fuv(fu, fv, cityFloor(fu)); mat('stone'); cyl(F, 0, 0, -0.4, 0.25, 4.6, 4.6, 14, GS2, { top: GS }); cyl(F, 0, 0, 0.25, 0.9, 3.7, 3.7, 14, GS, { top: WATER }); cyl(F, 0, 0, 0.9, 2.6, 0.7, 0.5, 8, GS); cyl(F, 0, 0, 2.6, 2.85, 1.6, 1.9, 10, GS, { top: WATER }); cyl(F, 0, 0, 2.85, 4.1, 0.3, 0.22, 6, GS);
      mat('water'); for (let k = 0; k < 6; k++) { const a = k * 1.0472; face([F(1.8 * Math.cos(a) - 0.14, 2.8, 1.8 * Math.sin(a)), F(1.8 * Math.cos(a) + 0.14, 2.8, 1.8 * Math.sin(a)), F(2.5 * Math.cos(a) + 0.14, 0.9, 2.5 * Math.sin(a)), F(2.5 * Math.cos(a) - 0.14, 0.9, 2.5 * Math.sin(a))], FALL, UP); }
      circC(fu, fv, 4.75); }

    // ---- 14B 冒險者公會：門楣徽牌、垂旗、委託公告板、門前火盆（只做外觀辨識，不含委託系統）
    const S = Object.fromEntries(SOL.map((s) => [s.id, s]));
    { const s = S.guild, top = s.g + s.h, F = fuv(99, s.v1, 0, 1, 0); // a＝+u、b＝朝中央廣場
      mat('wood'); box(F, -6.2, 6.2, top - 1.75, top - 0.2, 0.22, 0.36, mul(WHITE, 0.55), { bot: true });
      mat('paint'); for (const k of [-1, 1]) solid8([F(k * 1.0, top - 0.45, 0.38), F(k * 0.1, top - 0.45, 0.38), F(0, top - 1.55, 0.38), F(k * 1.0, top - 1.1, 0.38), F(k * 1.0, top - 0.45, 0.46), F(k * 0.1, top - 0.45, 0.46), F(0, top - 1.55, 0.46), F(k * 1.0, top - 1.1, 0.46)], GOLD);
      for (const k of [-1, 1]) { solid8([F(k * 1.7, top - 1.55, 0.38), F(k * 1.9, top - 1.55, 0.38), F(k * 4.5, top - 0.5, 0.38), F(k * 4.3, top - 0.5, 0.38), F(k * 1.7, top - 1.55, 0.44), F(k * 1.9, top - 1.55, 0.44), F(k * 4.5, top - 0.5, 0.44), F(k * 4.3, top - 0.5, 0.44)], hex('#c9ccd2')); box(F, k * 1.5, k * 2.2, top - 1.5, top - 1.36, 0.38, 0.46, GOLD); }
      for (const a of [-17.5, -13.8, 13.8, 17.5]) banner(F, a, 0.12, 1.9, top - 7.6, top - 1.9, CRIMSON);
      const g = s.g, Fn = fuv(109, s.v1, g, 1, 0); // 公告板貼牆（落在原量體碰撞外擴內）
      mat('wood'); box(Fn, -2.1, 2.1, 0.8, 3.1, 0.06, 0.2, mul(WHITE, 0.7)); for (const a of [-2.2, 2.2]) box(Fn, a - 0.09, a + 0.09, -0.2, 3.3, 0.04, 0.24, WHITE); box(Fn, -2.5, 2.5, 3.3, 3.42, 0, 0.5, WHITE, { bot: true });
      mat('paint'); for (let i = 0; i < 9; i++) { const a = -1.75 + (i % 5) * 0.86 + 0.1 * rnd(i, 3), y = i < 5 ? 2.15 : 1.15, w = 0.3 + 0.12 * rnd(i, 7), hh = 0.42 + 0.18 * rnd(7, i), c = mixc(CREAM, hex('#e2c98f'), rnd(i, 11)); face([Fn(a - w, y, 0.22), Fn(a + w, y, 0.22), Fn(a + w, y + hh, 0.22), Fn(a - w, y + hh, 0.22)], c, UP.map((_, k) => Fn(0, 0, 1)[k] - Fn(0, 0, 0)[k])); }
      for (const a of [89.5, 108.5]) { const Fb = fuv(a - 3 * (a < 99 ? 1 : -1), s.v1 + 0.25, g); mat('iron'); cyl(Fb, 0, 0, -0.2, 1.3, 0.28, 0.12, 6, WHITE, { top: false }); cyl(Fb, 0, 0, 1.3, 1.6, 0.2, 0.42, 7, WHITE, { top: false }); mat('glow'); blobF(Fb, 0, 1.8, 0, [0.3, 0.4, 0.3], GLOW2, GLOW, 0); } }

    // ---- 14B 市政廳：鐘樓、旗桿；14D 浴場穹頂；14C 圖書館與研究院穹頂（公共建築遠看可分辨的輪廓）
    { const s = S.hall, top = s.g + s.h, uc = (s.u0 + s.u1) / 2 - 8, vc = (s.v0 + s.v1) / 2, F = fuv(uc, vc, top), HW = fac('#efe6d2', 'plaster');
      mat('plaster', true); box(F, -2.7, 2.7, 0.2, 9.4, -2.7, 2.7, HW, { cb: mul(HW, 0.9) });
      mat('stone'); box(F, -3.0, 3.0, 9.4, 9.9, -3.0, 3.0, GS, { bot: true }); box(F, -2.9, 2.9, 5.4, 5.7, -2.9, 2.9, GS, { bot: true });
      mat('roof', true); pyr(F, -3.1, 3.1, 9.9, 13.6, -3.1, 3.1, WHITE);
      mat('paint'); for (let k = 0; k < 4; k++) { const Fk = fuv(uc, vc, top, Math.cos(k * 1.5708), Math.sin(k * 1.5708)); disc(Fk, 0, 7.6, 2.76, 1.25, 10, CREAM); box(Fk, -0.06, 0.06, 7.6, 8.5, 2.79, 2.83, hex('#27303a')); box(Fk, 0, 0.6, 7.54, 7.66, 2.79, 2.83, hex('#27303a')); }
      cyl(F, 0, 0, 13.4, 15.4, 0.06, 0.05, 4, hex('#3a3d42'), { top: false }); blobF(F, 0, 15.5, 0, [0.16, 0.16, 0.16], GOLD, GOLD, 0);
      for (const b of [s.v0 + 2, s.v1 - 2]) { const Fp = fuv(s.u0 + 1.2, b, top); mat('paint'); cyl(Fp, 0, 0, 0, 6.5, 0.07, 0.05, 4, hex('#3a3d42'), { top: false }); TWO = true; face([Fp(0, 6.4, 0), Fp(0, 5.0, 0), Fp(-2.2, 5.0, 0), Fp(-2.2, 6.4, 0)], b < vc ? hex('#2f5f96') : CRIMSON, [0, 0, 1]); TWO = false; } }
    const dome = (s, r, col, k = 1) => { const top = s.g + s.h + (s.roof || 0) * 0.6, F = fuv((s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2, top); mat('plaster', true); cyl(F, 0, 0, -1.2, 1.4, r * 0.92, r * 0.92, 12, fac('#efe8d8', 'plaster'), { top: false }); mat('paint', true); blobF(F, 0, 1.4, 0, [r, r * 0.8 * k, r], mul(col, 0.8), col, 1); mat('paint'); cyl(F, 0, 0, 1.4 + r * 0.8 * k - 0.1, 1.4 + r * 0.8 * k + 1.1, 0.08, 0.03, 4, GOLD, { top: false }); };
    dome(S.bath, 5.2, hex('#e9dcc2'), 0.75); dome(S.library, 3.4, COPPER); dome(S.institute, 2.6, hex('#8fa3b3'), 1.1);
    for (const id of ['institute', 'vault']) { const s = S[id], F = fuv(s.u0, (s.v0 + s.v1) / 2, 0, 0, 1); for (const a of [-6, 6]) banner(F, a, 0.14, 1.4, s.g + s.h - 5.6, s.g + s.h - 1.6, id === 'vault' ? CRIMSON : hex('#2f5f96')); }

    // ---- 14B 市場：攤棚布篷與貨箱（貨箱貼著攤位，落在原碰撞外擴內）
    for (const s of SOL) if (s.kind === 'stall') {
      let hsh = 0; for (const ch of s.id) hsh = (hsh * 31 + ch.charCodeAt(0)) % 9973;
      Z = pdZone(s.u0, s.v0);
      const F = fuv(s.u0, s.v0, s.g), y1 = s.h;
      awning(F, -0.5, 6.5, -0.5, 6.5, y1 + 0.25, y1 + 1.35, CLOTH[hsh % 4], hsh);
      for (let j = 0; j < 3; j++) { const a = 0.9 + j * 1.6; if (hsh % 2) { crate(F, a, 6.3, 0.6, hsh + j); basket(F, a + 0.1, 6.3, hsh + j, 0.48); } else { crate(F, a, -0.3, 0.6, hsh + j); basket(F, a, -0.3, hsh + j * 2, 0.48); } }
    }

    // ---- 14B 主街與廣場：街燈（街緣外側 0.4 m，不占路面）、花台與長椅貼邊
    for (let u = 66; u < 238; u += 23) for (const k of [-1, 1]) { const v = k * 7.45; if (inOpen(u, v) || M10.solidUV(u, v, 0.1)) continue; Z = pdZone(u, v); lamp(fuv(u, v, cityFloor(u)), 0, 0, 3.5); }
    for (const [u, v, du, dv] of [[24, 32.2, 1, 0], [56, 32.2, 1, 0], [72, -34.9, 1, 0], [124.3, -34.9, 1, 0], [174.2, 22, 0, 1], [174.2, 46, 0, 1], [234, -63, 1, 0], [234, 63, 1, 0]]) { Z = pdZone(u, v); planter(fuv(u, v, cityFloor(u), du, dv), 0, 0, 3.2, 1.1, Math.round(u * 7 + v)); } // 一律貼廣場邊或牆腳，不放在街道交會處
    for (const [u, v, du, dv] of [[80, -34.6, 1, 0], [112, -34.6, 1, 0], [34, 31.6, -1, 0], [171, 13, 1, 0]]) { Z = pdZone(u, v); bench(fuv(u, v, cityFloor(u), du, dv), 0, 0); }
    for (const [u, v] of [[70.5, -35], [125, -35], [70.5, 37], [125, 37], [16, -32.4], [16, 32.4], [44, -32.4], [44, 32.4]]) { Z = pdZone(u, v); lamp(fuv(u, v, cityFloor(u)), 0, 0, 3.8); }

    // ---- 14D 住宅側街：門邊盆栽、木桶、長椅（貼牆 0.35 m 內）與跨街晾衣繩；集散場貨堆
    for (const s of SOL) {
      if (s.kind !== 'house' || s.tier !== null) continue;
      let hsh = 0; for (const ch of s.id) hsh = (hsh * 31 + ch.charCodeAt(0)) % 9973;
      if (hsh % 100 >= 46 || (s.u0 > 158 && s.u1 < 234 && s.v0 > 138 && s.v1 < 234)) continue; // 工坊街 12 棟由 M13 街景負責
      const w = wallSides(s)[0];
      if (!w || w.len < 5) continue;
      Z = pdZone(s.u0, s.v0);
      pot(sideF(w, w.len / 2 - 1.15, 0.3), 0, 0, 0.9, hsh); pot(sideF(w, w.len / 2 + 1.15, 0.3), 0, 0, 0.8, hsh + 3);
      const F = sideF(w, w.len * 0.2, 0.36);
      if (hsh % 3 === 0) { barrel(F, 0, 0); crate(F, 0.75, 0, 0.55, hsh); } else if (hsh % 3 === 1) bench(sideF(w, w.len * 0.78, 0.3), 0, 0); else { pot(F, 0, 0, 1.25, hsh + 5); basket(F, 0.7, 0, hsh); }
    }
    for (const o of OPEN) { // 側街兩側都是住宅處，拉一條晾衣繩（離地 5 m 以上）
      if (!/街$|街（/.test(o[4]) || o[4] === '主街' || o[3] - o[2] > 12 || o[1] - o[0] < 60) continue;
      for (let u = o[0] + 18; u < o[1] - 10; u += 37) {
        const a = M10.solidUV(u, o[2] - 1.6, 0), b = M10.solidUV(u, o[3] + 1.6, 0);
        if (!a || !b || a.kind !== 'house' || b.kind !== 'house' || (u > 158 && u < 234 && o[2] > 138)) continue;
        const y = Math.min(a.g + a.h, b.g + b.h) - 0.6;
        if (y - cityFloor(u) < 5) continue;
        Z = pdZone(u, o[2]); clothLine(FC(u, y, a.v1 + 0.05), FC(u, y, b.v0 - 0.05), Math.round(u * 3 + o[2]));
      }
    }
    { Z = 'pd2'; const g = cityFloor(40); // 集散場貨堆與手推車：靠場邊，中央留空
      for (const [u, v, n] of [[27, 125.5, 5], [55, 164.5, 4], [27, 164.5, 3]]) { const F = fuv(u, v, g); for (let j = 0; j < n; j++) { crate(F, (j % 3) * 0.95 - 0.9, ((j / 3) | 0) * 0.9, 0.85, j + u); if (j < 2) crate(F, j * 0.95 - 0.5, 0.2, 0.7, j + 9, 0.68); } barrel(F, 2.2, 0.2); barrel(F, 2.2, 1.0); circC(u + 0.6, v + 0.45, 2.75); }
      const F = fuv(50, 127.5, g); mat('wood'); box(F, -1.1, 1.1, 0.55, 0.7, -0.6, 0.6, WHITE, { bot: true }); box(F, -1.1, 1.1, 0.7, 1.05, -0.6, -0.54, WHITE); box(F, -1.1, 1.1, 0.7, 1.05, 0.54, 0.6, WHITE); box(F, 1.1, 2.3, 0.6, 0.68, -0.5, -0.42, WHITE); box(F, 1.1, 2.3, 0.6, 0.68, 0.42, 0.5, WHITE);
      mat('iron'); for (const b of [-0.68, 0.68]) { disc(F, 0, 0.5, b + 0.04, 0.5, 8, WHITE); disc(F, 0, 0.5, b - 0.04, 0.5, 8, WHITE, true); } circC(50, 127.5, 1.3); circC(51.5, 127.5, 0.9); }
    { Z = 'pd1'; const P = OPEN.find((o) => o[4] === '公園'); // 公園：樹籬、花圃與涼亭（原白盒樹由樹冠件包覆）
      if (P) { const g = (u) => cityFloor(u);
        for (let u = P[0] + 3; u < P[1] - 3; u += 1.5) for (const v of [P[2] + 0.9, P[3] - 0.9]) { if (Math.abs(u - (P[0] + P[1]) / 2) < 4) continue; mat('paint'); blob(FC(u, g(u) + 0.5, v), [0.85, 0.72, 0.85], LEAF_D, LEAF_M, 0, 0.2, Math.round(u * 5)); circC(u, v, 0.8); } // 樹籬（中段留口，可走進公園）
        for (const u of [184, 199, 214]) { const F = fuv(u, P[2] + 9 + (u % 2) * 8, g(u)); mat('paint'); cyl(F, 0, 0, -0.2, 0.22, 2.2, 2.2, 10, SOIL, { top: SOIL }); for (let j = 0; j < 10; j++) { const a = j * 0.63, fl = FLOWERS[(u + j) % 6]; blobF(F, 1.4 * Math.cos(a), 0.42, 1.4 * Math.sin(a), [0.32, 0.26, 0.32], LEAF_M, fl, 0); } bush(...fromC(u, P[2] + 9 + (u % 2) * 8), g(u) + 0.1, 0.9, u); circC(u, P[2] + 9 + (u % 2) * 8, 2.3); }
        const F = fuv(206, (P[2] + P[3]) / 2 + 4, g(206)); mat('stone'); cyl(F, 0, 0, -0.3, 0.3, 3.2, 3.2, 8, GS, { top: GS }); mat('wood'); for (let j = 0; j < 6; j++) cyl(F, 2.6 * Math.cos(j * 1.0472), 2.6 * Math.sin(j * 1.0472), 0.3, 3.1, 0.11, 0.1, 5, WHITE, { top: false }); mat('roof'); cyl(F, 0, 0, 3.1, 4.6, 3.5, 0, 8, WHITE); circC(206, (P[2] + P[3]) / 2 + 4, 3.3); } }
    Z = 'pt'; for (const t of M10.TREES) { const p = fromC((t.u0 + t.u1) / 2, (t.v0 + t.v1) / 2); treeB(p[0], p[1], t.g, t.h, 3 + 1.2 * t.tone, Math.round(t.u0 * 7), true); }

    // ---- 14C 洞城核心：各階前緣石欄（掛在擋牆頂外側，不占步道）、梯側欄、首層紀念石、老街燈籠、各階街燈與門邊物
    Z = 'cl';
    const PS = fac('#c9bfa8', 'stone'), PS2 = fac('#b0a690', 'stone');
    for (let k = 0; k < TN; k++) {
      const f = tierFront(k), Y = tierY(k), half = caveHW(f) - 1.4, gaps = [];
      if (k === 0) for (const r of RAMPS) if (r.k === -1) gaps.push([r.v0 - 0.3, r.v1 + 0.3]);
      for (const s of STAIRS) if (s.k === k - 1 && s.k >= 0) { // 梯頂平台與坡面最後 6.6 m（石欄下緣離踏面不足 2.9 m 處）留口；落差大於 1.6 m 的那 3.3 m 改立在階地邊緣內側
        const a = s.vb - 6.6 * s.dir, c = s.vb - 3.3 * s.dir; gaps.push([Math.min(a, s.ve) - 0.3, Math.max(a, s.ve) + 0.3]);
        mat('stone'); box(FC, f + 0.03, f + 0.33, Y - 0.2, Y + 1.0, Math.min(a, c), Math.max(a, c), PS); lineC(f + 0.18, a, f + 0.18, c, 0.3);
      }
      mat('stone');
      if (k === TN - 1) { // 最高階地觀景口：城軸兩側各 9 m 不立石欄，只留 0.14 m 高的緣石（c-top 俯瞰不被欄杆橫擋；階緣原碰撞不變）
        for (const [a, b] of gaps1(-9, 9, gaps)) box(FC, f - 0.42, f - 0.05, Y - 0.4, Y + 0.14, a, b, PS, { bot: true, cb: PS2 });
        gaps.push([-9, 9]);
      }
      for (const [a, b] of gaps1(-half, half, gaps)) {
        box(FC, f - 0.42, f - 0.05, Y - 0.4, Y + 0.95, a, b, PS, { bot: true, cb: PS2 }); box(FC, f - 0.5, f - 0.01, Y + 0.95, Y + 1.08, a - 0.05, b + 0.05, mul(PS, 1.1), { bot: true });
        for (let v = a; v <= b + 0.01; v += Math.max(4, (b - a) / Math.max(1, Math.round((b - a) / 9)))) box(FC, f - 0.58, f - 0.01, Y - 0.4, Y + 1.32, v - 0.28, v + 0.28, PS, { bot: true });
      }
    }
    for (const r of RAMPS) if (r.kind === 'ramp') { // 梯側欄：隨坡度傾斜
      mat('stone');
      if (r.ax === 'u') { const y = (a) => lerp(r.ya, r.yb, (a - r.u0) / (r.u1 - r.u0)); for (const b of [r.v0 - 0.36, r.v1 + 0.06]) { box(FC, r.u0, r.u1, (a) => y(a) - 0.4, (a) => y(a) + 1.0, b, b + 0.3, PS, { bot: true }); lineC(r.u0 + 0.2, b + 0.15, r.u0 + 5.6, b + 0.15, 0.3); lineC(r.u1 - 0.9, b + 0.15, r.u1 - 0.1, b + 0.15, 0.3); } for (const b of [r.v0 - 0.5, r.v1 + 0.5]) { mat('stone'); box(FC, r.u0 - 0.6, r.u0, r.ya - 0.3, r.ya + 1.5, b - 0.4, b + 0.4, PS); circC(r.u0 - 0.3, b, 0.62); Z = 'cd0'; lamp(fuv(r.u0 - 0.3, b, r.ya + 1.5), 0, 0, 1.6); Z = 'cl'; mat('stone'); } }
      else { const y = (a, b) => lerp(r.ya, r.yb, (b - r.v0) / (r.v1 - r.v0)); box(FC, r.u0 - 0.36, r.u0 - 0.06, (a, b) => y(a, b) - 0.4, (a, b) => y(a, b) + 1.0, r.v0, r.v1, PS, { bot: true }); const up = r.ya < r.yb, vf = up ? r.v0 : r.v1; lineC(r.u0 - 0.21, vf + (up ? 0.2 : -0.2), r.u0 - 0.21, vf + (up ? 5.6 : -5.6), 0.3); } // 梯腳 5.6 m 內欄杆不到 2.3 m 高：補碰撞
    }
    for (const r of RAMPS) if (r.kind === 'land') { // 梯頂平台：外側欄＋盡頭欄（盡頭在平台範圍外 0.06 m，不占平台）
      mat('stone'); box(FC, r.u0 - 0.36, r.u0 - 0.06, r.ya - 0.4, r.ya + 1.0, r.v0, r.v1, PS, { bot: true });
      const s = STAIRS.find((o) => `${o.id}p` === r.id); if (s) { const e = s.dir > 0 ? r.v1 + 0.06 : r.v0 - 0.36; box(FC, r.u0 - 0.36, r.u1 - 0.05, r.ya - 0.4, r.ya + 1.0, e, e + 0.3, PS, { bot: true }); }
    }
    { const F = fuv(313, 4.5, tierY(0)); mat('stone'); cyl(F, 0, 0, -0.2, 0.35, 1.9, 1.9, 8, PS2, { top: PS }); cyl(F, 0, 0, 0.35, 0.7, 1.4, 1.4, 8, PS, { top: PS }); box(F, -0.55, 0.55, 0.7, 5.6, -0.55, 0.55, fac('#d8d2c4', 'stone'), { cb: PS2 }); pyr(F, -0.55, 0.55, 5.6, 6.5, -0.55, 0.55, fac('#d8d2c4', 'stone')); circC(313, 4.5, 2.0); } // 首層紀念石：素面方尖碑（銘文與典故未定）
    { const k = 2, f = tierFront(k), Y = tierY(k), L = M10.LIM[k + 1] - 6; // 老街：跨街燈籠串（暖色點光，不逐窗開燈）
      for (let v = -L, i = 0; v <= L; v += 15, i++) { Z = cdZone(f); const ua = f + 9.75, ub = f + 17.75; mat('wood'); for (const u of [ua, ub]) cyl(fuv(u, v, Y), 0, 0, 0, 4.7, 0.07, 0.06, 4, WHITE, { top: false }); lanternLine(FC(ua, Y + 4.6, v), FC(ub, Y + 4.6, v), 0.5, 4, i); } }
    for (let k = -1; k < TN; k++) { // 各階街燈：前街外緣每 26 m 一盞（k＝−1 為洞口前庭兩翼）
      const f = k < 0 ? U0 + 9.5 : tierFront(k) + 0.55, Y = tierY(k), L = M10.LIM[k + 1] - 4;
      for (let v = -L + 6; v < L; v += 26) { if (k < 0 && Math.abs(v) < 66) continue; if (M10.solidUV(f, v, 0.3) || RAMPS.some((r) => f > r.u0 - 1 && f < r.u1 + 1 && v > r.v0 - 1 && v < r.v1 + 1)) continue; Z = cdZone(f); lamp(fuv(f, v, Y), 0, 0, 3.2, k >= 2 ? GLOW2 : GLOW); }
    }
    for (const s of SOL) { // 洞城住宅與舖面門邊：盆栽、木桶、陶甕
      if (s.tier === null || (s.kind !== 'house' && s.kind !== 'shop')) continue;
      let hsh = 0; for (const ch of s.id) hsh = (hsh * 31 + ch.charCodeAt(0)) % 9973;
      if (hsh % 100 >= 40) continue;
      const w = wallSides(s)[0];
      if (!w || w.len < 4) continue;
      Z = cdZone(s.u0);
      pot(sideF(w, w.len / 2 + 1.1, 0.3), 0, 0, 0.9, hsh);
      if (hsh % 2) barrel(sideF(w, w.len * 0.2, 0.36), 0, 0); else pot(sideF(w, w.len * 0.22, 0.32), 0, 0, 1.3, hsh + 2);
    }
    { const s = S.restore; if (s) { Z = 'cd0'; const F = fuv(s.u0, s.v0 + 4, s.g, 0, 1); mat('wood'); for (const a of [0, 3, 6]) { cyl(F, a, -0.25, 0, s.h + 0.6, 0.06, 0.06, 4, WHITE, { top: false }); } for (const y of [2.1, 4.2]) box(F, -0.3, 6.3, y, y + 0.08, -0.5, -0.05, WHITE, { bot: true }); mat('stone'); for (let j = 0; j < 3; j++) box(F, 8 + j * 0.9, 8.7 + j * 0.9, 0, 0.5 + 0.2 * (j % 2), -0.38, -0.02, fac('#d8d2c4', 'stone')); } } // 修復坊：鷹架與待修石材（貼牆）

    // ---- 14A 工坊街對照：生活物件（路緣草帶內，避開街景既有物件；w14=color 時不放）
    if (w14 === 'life' || w14 === 'both' || w14 === 'dense') {
      Z = 'ws';
      const put = (u, k, i) => {
        const v = k < 0 ? 170.9 : 180.1;
        if (sBlocked(u, v) || (k > 0 && u > 184.5 && u < 211.5) || Math.abs(u - 190) < 2.3 || Math.abs(u - 207) < 2.3 || M10.solidUV(u, v, 0.3)) return;
        const F = fuv(u, v, cityFloor(u), 1, 0), t = i % 4;
        if (t === 0) { pot(F, -0.4, 0, 1.1, i); pot(F, 0.25, 0.12 * k, 0.8, i + 2); pot(F, 0.7, -0.1 * k, 0.6, i + 4); } else if (t === 1) { barrel(F, 0, 0); crate(F, 0.72, 0, 0.5, i); } else if (t === 2) { basket(F, -0.3, 0, i); basket(F, 0.35, 0.1, i + 1); } else { crate(F, 0, 0, 0.6, i); pot(F, 0, 0, 0.7, i, 0.48); }
      };
      [173, 178.5, 184, 195.5, 201, 214, 219.5, 225.5].forEach((u, i) => { put(u, -1, i); put(u + 2.7, 1, i + 3); });
      if (w14 === 'dense') [175.8, 181.2, 186.8, 198.2, 203.6, 216.8, 222.4, 228.2].forEach((u, i) => { put(u, -1, i + 11); put(u + 2.7, 1, i + 14); });
    }
  }

  // ================================================================ M15 岩壁、洞口、城牆、自然與水景
  const ROUTE = M8.ROUTE.m2road.pts, S_GATE = (() => { const g = fromC(0, 0); let b = 0; for (let i = 0; i < ROUTE.length; i++) if (Math.hypot(ROUTE[i][0] - g[0], ROUTE[i][1] - g[1]) < Math.hypot(ROUTE[b][0] - g[0], ROUTE[b][1] - g[1])) b = i; return ROUTE[b][3]; })();
  const clearOf = (x, n, d) => { const q = M8.nearRoute(x, n, d + 4); return !q || q.d >= d; };
  function mouthYs() { const ys = [22]; let k = 0; while (ys[ys.length - 1] < 300) { ys.push(ys[ys.length - 1] + 3.6 + 3.8 * rnd(k, 77)); k++; } return ys; }
  const YS = mouthYs(), mLo = (v) => (Math.abs(v) < CAVE.hw ? frontBase(v) : 22), mHi = (v) => frontTop(v) + 1.2;
  // 岩層傾斜與錯層：沿 v 分五個斷塊，各有傾角與落差（斷層處相鄰欄的層線錯開）；層線＝YS[k]＋dip(v)，最底層一律接地
  const DIPB = [[-188, 0.09, -245, -6], [-62, -0.05, -125, 5], [74, 0.07, 6, -3], [196, -0.035, 135, 8], [1e9, 0.11, 250, -5]];
  const dip = (v) => { const b = DIPB.find((q) => v < q[0]); return b[3] + b[1] * (clamp(v, -310, 310) - b[2]) + 3 * (fbm(v / 50 + 7.3, 2.2) - 0.5); };
  const Yk = (k, v) => (k <= 0 ? -1e3 : YS[k] + dip(v));
  const LIME = ['#b7b2a4', '#cfcabb', '#9a958a', '#c2b49b'].map((h) => fac(h, 'plaster')); // 低飽和石灰岩：灰、亮、暗、暖
  const limeCol = (v, y) => { // 沿傾斜層理的弱色帶＋大塊色差＋暖色斑＋直向水痕（不逐層換色）
    const band = fbm((y - dip(v)) / 8.5 + 3.3, v / 240 + 1.1), patch = fbm(v / 85 + 2.7, y / 60 + 5.1), warm = fbm(v / 130 + 9.4, y / 95 + 0.6), streak = fbm(v / 7 + 4.2, y / 70);
    return mul(mixc(mixc(LIME[2], LIME[1], clamp(0.5 + 1.1 * (0.45 * band + 0.55 * patch - 0.5), 0, 1)), LIME[3], 0.55 * clamp(2 * warm - 0.6, 0, 1)), 0.9 + 0.16 * streak);
  };
  const mU = (v, k) => { // 洞口岩面第 k 層在 v 處的 u（一律在原白盒岩額之前；近地面 7 m 內幾乎貼平，不侵入街道）
    const lo = mLo(v), y = Math.max((YS[k] + YS[k + 1]) / 2 + dip(v), lo + 1.5), g = ss((y - 37) / 12), av = Math.abs(v), lip = av < 212 ? 9 * (1 - ss((y - lo) / 26)) * (1 - ss((av - 190) / 22)) : 0;
    const butt = 9 * Math.max(0, fbm(v / 85 + 1.3, 6.1) - 0.4) * ss((y - lo - 6) / 30); // 大尺度岩扶壁（只向外凸）
    return U0 - 0.5 - g * (0.6 + 6.5 * fbm(v / 38 + k * 0.41, k * 1.73 + 4) + 1.6 * rnd(k, 5) + lip + butt);
  };
  function s15() {
    // ---- 15A 下山道樣段：林帶樹冠（包覆白盒樹）、山肩與岩簷的岩層（包覆白盒岩塊；岩簷淨空不變）、林下植被與碎岩
    if (VEG15) {
      Z = 'bt'; M11.TREES.forEach((t, i) => treeB(t.x, t.n, t.y, t.h, t.cr, i * 17 + 5, true));
      Z = 'bg';
      if (!R21) for (let d = 152, i = 0; d < 470; d += 2.6, i++) {
        const s = station(ROUTE, d), inBelt = M11.BELTS.some(([a, b]) => d > a - 8 && d < b + 8);
        for (const sd of [-1, 1]) {
          const o = sd * (3.7 + 5.5 * rnd(i, sd + 4)), p = offP(s, o), g = gY(p[0], p[1]), r = rnd(i * 3 + sd, 9);
          const isF = r < (inBelt ? 0.34 : 0.14), isB = !isF && r < (inBelt ? 0.5 : 0.24), sz = isF ? 0.7 + 0.5 * rnd(i, 5) : isB ? 0.5 + 0.6 * rnd(sd, i) : 0.3; // 葉緣不伸進 3 m 路面
          if (M11.solid(p[0], p[1]) || steep(p[0], p[1]) > 0.9 || !clearOf(p[0], p[1], 3.2 + sz)) continue;
          if (isF) fern(p[0], p[1], g, sz, i); else if (isB) bush(p[0], p[1], g, sz, i, r < 0.2); else if (r < 0.92) tuft(p[0], p[1], g, 0.8 + 0.7 * rnd(i, sd), i * 5 + sd);
        }
      }
    }
    if (ROCK15) {
      Z = 'bt';
      if (!R21) for (let d = 160, i = 0; d < 470; d += 13, i++) { // 路旁碎岩（小塊不加碰撞；離路心 4.6 m 以上）
        const s = station(ROUTE, d), sd = i % 2 ? 1 : -1, p = offP(s, sd * (4.8 + 3.5 * rnd(i, 3))), r = 0.45 + 0.75 * rnd(i, 8);
        if (M11.solid(p[0], p[1]) || !clearOf(p[0], p[1], 3.6 + r)) continue;
        mat('rock'); boulder(E(p[0], p[1], gY(p[0], p[1]) + r * 0.2), [r, r * 0.7, r * 0.85], i * 7 + 3, ROCKP, 0.6);
        if (r > 0.95) solids.push([p[0], p[1], r * 0.8]);
      }
      const H = M11.SHOULDER, EV = M11.EAVE;
      mat('rock');
      for (let d = H.d0, i = 0; d < H.d1 - 0.1; d += 6.5, i++) { // 山肩：四段岩層（靠路側只外凸 0.3 m）
        const a = M11.at(d), b = M11.at(Math.min(H.d1, d + 6.5)), o0 = H.side * (H.o0 - 0.3), o1 = H.side * (H.o1 + 0.7), top = Math.max(gY(a.p[0], a.p[1]), gY(b.p[0], b.p[1])) + H.h + 0.5 + 0.8 * rnd(i, 4);
        const q = [offP(a, o0, -0.5), offP(b, o0, 0.5), offP(b, o1, 0.5), offP(a, o1, -0.5)], base = Math.min(...q.map((p) => gY(p[0], p[1]))) - 5;
        if (R21) continue; // road=21：山肩外觀改由 m21-build 以 M21 岩材（三平面岩面）重建，碰撞帶不變
        strata(q.map((p) => [p[0], -p[1]]), base, top, { seed: 40 + i, jit: 0.45, low: 2.4, th: [1.0, 2.0], moss: 0.45, taper: 0.03 });
      }
      EV.st.forEach((s, i) => { // 岩簷：岩壁＋頂板（底面可見，厚 2.5–3.5 m；板底只比原白盒低 0.12 m）；相鄰段前後各疊 0.45 m
        if (i === EV.st.length - 1 || R21) return; // R21：改由 m21-build 以 M21 岩材重建
        const n2 = EV.st[i + 1], w0 = EV.side * (EV.wall0 - 0.3), w1 = EV.side * (EV.wall1 + 0.9), lo = -EV.side * (EV.out + 0.5 + 0.6 * rnd(i, 2));
        const qw = [offP(s, w0, -0.45), offP(n2, w0, 0.45), offP(n2, w1, 0.45), offP(s, w1, -0.45)], g = Math.min(...qw.map((p) => gY(p[0], p[1]))) - 4, yb = Math.max(s.yb, n2.yb);
        strata(qw.map((p) => [p[0], -p[1]]), g, yb + 0.2, { seed: 70 + i, jit: 0.3, low: 2.6, th: [1.1, 2.2] });
        // 頂板輪廓不用矩形：簷口兩端各多伸 0–2.4 m（與鄰段斜向交疊）、中段兩點參差外挑 0–1.5 m；仍完整蓋住原白盒板，板底高度不變
        const ex = (k) => lo - EV.side * 1.5 * rnd(i, 40 + k), qr = [offP(s, lo, -0.45 - 2.4 * rnd(i, 31)), offP(s, ex(1), 0.9), offP(s, ex(2), 2.1), offP(n2, lo, 0.45 + 2.4 * rnd(i, 37)), offP(n2, w1, 0.45), offP(s, w1, -0.45)];
        strata(qr.map((p) => [p[0], -p[1]]), Math.min(s.yb, n2.yb) - 0.12, yb + EV.thick + 1.0 + 0.8 * rnd(i, 6), { seed: 90 + i, jit: 0.55, th: [1.2, 1.9], bot: true, moss: 0.5 });
        if (VEG15 && i % 2 === 0) { const p = M11.off(s, lo); mat('paint'); blob(E(p[0], p[1], yb + EV.thick + 1.3), [1.4, 0.7, 1.2], LEAF_D, LEAF_L, 0, 0.4, i); mat('rock'); }
      });
    }

    if (ROCK15) {
      // ---- 15B 洞口岩面：連續水平岩層取代階梯狀白盒輪廓（開口尺度、岩唇下緣與頂緣都取自 W2 同一組函式）
      Z = 'mo'; mat('rock');
      const V0 = -302, DV = 6, NC = 101, kOf = (y) => { let k = 0; while (k < YS.length - 2 && YS[k + 1] <= y) k++; return k; }, kOfV = (y, v) => kOf(y - dip(v));
      const IN_U = [-OUT_U[0], 0, -OUT_U[2]], bushy = (v, s) => fbm(v / 34 + 6.6, s) > 0.5; // 灌木成叢：以低頻雜訊決定哪幾段有
      for (let j = 0; j < NC - 1; j++) {
        const v0 = V0 + j * DV, v1 = v0 + DV, lo0 = mLo(v0), lo1 = mLo(v1), hi0 = mHi(v0), hi1 = mHi(v1), vm = (v0 + v1) / 2;
        for (let k = 0; k < YS.length - 1; k++) {
          const a0 = clamp(Yk(k, v0), lo0, hi0), b0 = clamp(Yk(k + 1, v0), lo0, hi0), a1 = clamp(Yk(k, v1), lo1, hi1), b1 = clamp(Yk(k + 1, v1), lo1, hi1);
          if (b0 - a0 < 0.02 && b1 - a1 < 0.02) continue;
          const ua = mU(v0, k), ub = mU(v1, k), col = mul(limeCol(vm, (a0 + b0 + a1 + b1) / 4), 0.97 + 0.06 * rnd(k, j >> 3));
          face([FC(ua, a0, v0), FC(ub, a1, v1), FC(ub, b1, v1), FC(ua, b0, v0)], col, OUT_U);
          if (k < YS.length - 2 && !(b0 >= hi0 - 0.01 && b1 >= hi1 - 0.01)) {
            const uc = mU(v0, k + 1), ud = mU(v1, k + 1), up = ua + ub < uc + ud;
            face([FC(ua, b0, v0), FC(ub, b1, v1), FC(ud, b1, v1), FC(uc, b0, v0)], mul(col, up ? 1.07 : 0.8), up ? UP : DOWN);
            if (VEG15 && up && uc + ud - ua - ub > 4.5 && bushy(vm, k * 0.9 + 3.3) && rnd(j, k + 61) < 0.55) { mat('paint'); blob(FC((ua + ub + uc + ud) / 4, (b0 + b1) / 2 + 0.7, vm), [1.6 + 1.2 * rnd(j, k), 1.1 + 0.6 * rnd(k, j), 2.3 + 1.4 * rnd(j + k, 5)], LEAF_D, mixc(LEAF_M, OLIVE1, rnd(j, k + 7)), 0, 0.4, j * 3 + k); mat('rock'); }
          }
        }
        const kt0 = kOfV(hi0 - 0.05, v0), kt1 = kOfV(hi1 - 0.05, v1), kb0 = kOfV(lo0 + 0.05, v0), kb1 = kOfV(lo1 + 0.05, v1);
        face([FC(mU(v0, kt0), hi0, v0), FC(mU(v1, kt1), hi1, v1), FC(U0 + 3, hi1, v1), FC(U0 + 3, hi0, v0)], mixc(limeCol(vm, hi0), MOSS, 0.35), UP);
        if (Math.abs(vm) < CAVE.hw + 3 && (lo0 > 31 || lo1 > 31)) face([FC(mU(v0, kb0), lo0, v0), FC(mU(v1, kb1), lo1, v1), FC(U0 + 0.7, lo1, v1), FC(U0 + 0.7, lo0, v0)], mul(limeCol(vm, lo0), 0.6), DOWN);
        if (Math.abs(v0) < CAVE.hw && Math.abs(v1) < CAVE.hw) { // 岩唇背面（洞內回望洞口）：自岩唇下緣向上封到洞頂之上，蓋住原白盒拱殼前緣
          const t0 = Math.max(lo0, caveCeil(U0, v0) + 1.5), t1 = Math.max(lo1, caveCeil(U0, v1) + 1.5);
          if (t0 - lo0 > 0.4 || t1 - lo1 > 0.4) face([FC(U0 + 0.7, lo0, v0), FC(U0 + 0.7, lo1, v1), FC(U0 + 0.7, t1, v1), FC(U0 + 0.7, t0, v0)], mul(limeCol(vm, lo0 + 4), 0.5), IN_U);
        }
        if (VEG15 && Math.abs(vm) < 290 && bushy(vm, 1.4) && rnd(j, 63) < 0.8) { mat('paint'); blob(FC(mU(v0, kt0) + 0.6, hi0 + 0.7, v0), [2.2 + 1.2 * rnd(j, 3), 1.2, 2.6], LEAF_D, LEAF_L, 0, 0.4, j); if (j % 3 === 0) blob(FC(mU(v0, kt0) - 0.3, hi0 - 1.6, v0), [1.3, 2.2, 1.6], LEAF_D, LEAF_M, 0, 0.4, j + 1); mat('rock'); }
      }
      for (const v of [V0, V0 + (NC - 1) * DV]) for (let k = 0; k < YS.length - 1; k++) { const a = clamp(Yk(k, v), mLo(v), mHi(v)), b = clamp(Yk(k + 1, v), mLo(v), mHi(v)); if (b - a > 0.02) face([FC(mU(v, k), a, v), FC(U0 + 60, a, v), FC(U0 + 60, b, v), FC(mU(v, k), b, v)], mul(limeCol(v, (a + b) / 2), 0.85), [Math.sign(v) * DIR_V[0], 0, Math.sign(v) * DIR_V[2]]); }
      { // 岩額頂與兩側岩肩：自岩面頂緣向後接上洞山（蓋住原白盒岩殼頂面與洞頂外蓋），兩翼以斜降岩肩收到地面；與岩面同桶，不增加 draw call
        const CV = 12, VN = 63, vOf = (c) => -372 + c * CV, UR = [0, 8, 18, 30, 44, 60, 78, 96];
        while (UR[UR.length - 1] < 350) UR.push(UR[UR.length - 1] + 16);
        const seal = (u, v) => M8.sealedY(...fromC(u, v)), wPl = (v) => 1 - ss((Math.abs(v) - 296) / 78), mid = (v) => v >= V0 && v <= V0 + (NC - 1) * DV;
        const H = (u, v) => {
          const s0 = seal(u, v), d = Math.max(s0, seal(u + 8, v), seal(u - 8, v), seal(u, v + 8), seal(u, v - 8)), av = Math.abs(v);
          const env = 22 + (mHi(clamp(v, -300, 300)) - 22) * wPl(v), tal = mid(v) ? 1e4 : 22 + (u - (U0 - 4)) / (0.06 + 0.9 * ss((av - 300) / 60));
          const hump = ss((u - U0) / 14) * (1 - ss((u - U0 - 40) / 80)) * wPl(v) * 80 * Math.max(0, fbm(v / 46 + 3.1, u / 60 + 1.7) - 0.4); // 頂緣後方的岩丘：打破平直天際線
          return Math.max(d + 1 + 4 * ss((s0 - 45) / 40), Math.min(env, tal)) + hump + 3 * fbm(u / 17 + 0.3, v / 17 + 8.8);
        };
        const G = [];
        for (let c = 0; c < VN; c++) {
          const v = vOf(c), col = [];
          for (let r = 0; r < UR.length; r++) {
            const u = (r === 0 ? (mid(v) ? U0 + 1 : U0 - 4) : U0 + UR[r]);
            const y = c === 0 || c === VN - 1 || r === UR.length - 1 || (r === 0 && !mid(v)) ? seal(u, v) - 4 : r === 0 ? mHi(v) - 3 : H(u, v);
            col.push([u, y, v]);
          }
          G.push(col);
        }
        const tri = (a, b, c2) => {
          const P = [FC(...a), FC(...b), FC(...c2)], ym = (a[1] + b[1] + c2[1]) / 3, vm = (a[2] + b[2] + c2[2]) / 3, um = (a[0] + b[0] + c2[0]) / 3;
          const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]], nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], flat = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1);
          let col = mul(limeCol(vm, ym), 0.94 + 0.1 * rnd(Math.round(um), Math.round(vm)));
          if (flat > 0.72) col = mixc(col, MOSS, 0.55 * ss((flat - 0.72) / 0.2) * (0.35 + 0.65 * fbm(um / 40 + 2.2, vm / 40 + 7.1))); // 緩坡帶草苔，陡面露岩
          face(P, col, UP);
        };
        for (let c = 0; c < VN - 1; c++) for (let r = 0; r < UR.length - 1; r++) { const a = G[c][r], b = G[c + 1][r], d = G[c + 1][r + 1], e = G[c][r + 1]; if ((c + r) % 2) { tri(a, b, d); tri(a, d, e); } else { tri(a, b, e); tri(b, d, e); } }
        if (VEG15) { mat('paint'); for (let c = 1; c < VN - 1; c++) for (let r = 1; r < 16 && r < UR.length - 1; r++) { const p = G[c][r]; if (fbm(p[2] / 55 + 1.9, p[0] / 55 + 4.4) < 0.56 || rnd(c * 7 + r, 65) > 0.62) continue; const s = 2 + 2.6 * rnd(c, r + 67); blob(FC(p[0] + 4 * (rnd(c, r) - 0.5), p[1] + s * 0.25, p[2] + 6 * (rnd(r, c) - 0.5)), [s * 1.25, s * 0.7, s * 1.25], LEAF_D, mixc(LEAF_M, OLIVE1, rnd(c + r, 69)), 0, 0.4, c * 5 + r); } mat('rock'); }
      }
      if (C23) Z = 'mr';
      for (const id of ['rockL', 'rockR']) { // 兩側岩肩：岩層包覆（近地 3 m 內只外凸 0.1 m 左右）
        const s = SOL.find((o) => o.id === id); if (!s) continue;
        const ring = (u0, u1, v0, v1) => [[u0, v0], [(u0 + u1) / 2, v0], [u1, v0], [u1, (v0 + v1) / 2], [u1, v1], [(u0 + u1) / 2, v1], [u0, v1], [u0, (v0 + v1) / 2]].map(([u, v]) => { const p = FC(u, 0, v); return [p[0], p[2]]; });
        mat('rock');
        strata(ring(s.u0 - 0.25, s.u1 + 0.4, s.v0 - 0.25, s.v1 + 0.25), s.g - 2.5, s.g + s.h * 0.7 + 0.35, { seed: id === 'rockL' ? 11 : 23, jit: 0.5, low: 3, th: [1.2, 2.3], pal: LIME });
        strata(ring(lerp(s.u0, s.u1, 0.3) - 0.3, s.u1 + 0.4, lerp(s.v0, s.v1, 0.2) - 0.3, lerp(s.v0, s.v1, 0.75) + 0.3), s.g + s.h * 0.7, s.g + s.h + 0.5, { seed: id === 'rockL' ? 13 : 29, jit: 0.6, th: [1.1, 2.0], moss: 0.5, pal: LIME });
        if (VEG15) { const p = fromC(lerp(s.u0, s.u1, 0.66), lerp(s.v0, s.v1, 0.5)); treeB(p[0], p[1], s.g + s.h + 0.3, 7.5, 2.6, s.u0 | 0, false); }
      }

      // ---- 15B 洞內岩殼：貼在原半橢圓內殼之內 0.35–1.75 m（拱腳處最薄），由洞口暖色漸入洞底冷色
      Z = 'cs'; mat('rock');
      const NS = 36, US = []; for (let u = U0 + 0.3; u < 519; u += 7.6) US.push(u); US.push(519.4);
      // 岩殼一律落在兩層原白盒拱殼之內：M2 殼（20×22 格、逐點 ±4% 起伏、格間為直線）與 M10 內殼（22 邊、10 m 一環）都是折線面，
      // 這裡取兩者折線半寬的較小值，再乘上附近 M2 節點的最小起伏與 22 邊形的內縮比（洞底收窄處原本會被白盒折線穿出）
      const N2 = 20, D2 = CAVE.depth / N2, NM2 = Array.from({ length: N2 + 1 }, (_, i) => U0 + i * D2), NM10 = []; for (let u = U0; u <= 510; u += 10) NM10.push(u); NM10.push(516, 520);
      const pl = (ns, u) => { let i = 0; while (i < ns.length - 2 && ns[i + 1] < u) i++; return lerp(caveHW(ns[i]), caveHW(ns[i + 1]), clamp((u - ns[i]) / (ns[i + 1] - ns[i]), 0, 1)); };
      const k2 = (i, j) => (i > 0 && j > 0 && j < 22 ? 1 + 0.08 * (fbm(i * 0.9 + 3, j * 0.7) - 0.5) : 1);
      const kIn = (u, a) => { const fi = (u - U0) / D2, fj = (a / Math.PI) * 22; let m = 1; for (let i = Math.max(0, Math.floor(fi - 0.6)); i <= Math.min(N2, Math.ceil(fi + 0.6)); i++) for (let j = Math.max(0, Math.floor(fj - 0.65)); j <= Math.min(22, Math.ceil(fj + 0.65)); j++) m = Math.min(m, k2(i, j)); return m * 0.997 - 0.0008; };
      const COOL = [0.62, 0.7, 0.84], ring = (u) => { const hw = Math.min(caveHW(u), pl(NM2, u), pl(NM10, u)), y0 = caveBase(u), y1 = caveApex(u), out = []; for (let j = 0; j <= NS; j++) { const a = (Math.PI * j) / NS, sa = Math.sin(a), s = kIn(u, a), d = 0.35 + (0.3 + 0.7 * sa) * 1.4 * fbm(u / 26 + j * 0.9, j * 0.37 + u / 90), y = y0 + Math.max(0, (y1 - y0) * s - d) * sa; out.push({ p: FC(u, y, -Math.max(0.4, hw * s - d) * Math.cos(a)), y }); } return out; };
      const axisPt = (u) => FC(u, caveBase(u) + 4, 0);
      let prev = null, pu = 0;
      for (const u of US) {
        const cur = ring(u);
        if (prev) for (let j = 0; j < NS; j++) {
          const band = Math.floor((prev[j].y + prev[j + 1].y) / 11), depth = ss((u - U0 - 20) / 200), col = mul(mixc(ROCKP[(band * 5 + 2) % 6], COOL, 0.55 * depth), (0.72 + 0.22 * rnd(band, j)) * (1 - 0.25 * depth)), c = axisPt((u + pu) / 2), m = cen([prev[j].p, prev[j + 1].p, cur[j + 1].p, cur[j].p]);
          face([prev[j].p, prev[j + 1].p, cur[j + 1].p, cur[j].p], col, [c[0] - m[0], c[1] - m[1], c[2] - m[2]]);
        }
        prev = cur; pu = u;
      }
      { const c = FC(519.2, (caveBase(520) + caveApex(520)) / 2, 0); /* 封底在兩層白盒封底（u＝520）之前 */ for (let j = 0; j < NS; j++) face([prev[j].p, prev[j + 1].p, c], mul(COOL, 0.5), OUT_U); }

      // ---- 15B 階地擋牆：砌石面＋收分壁柱（梯與平台處不放壁柱）
      Z = 'rt'; mat('stone');
      const RS = fac('#c2b79e', 'stone'), RS2 = fac('#a89d86', 'stone');
      for (let k = 0; k < TN; k++) {
        const f = tierFront(k), Ya = tierY(k - 1), Yb = tierY(k), half = caveHW(f) + 1.5;
        const open = RAMPS.filter((r) => r.ax === 'u' && r.u0 < f - 0.3 && r.u1 > f - 0.35).map((r) => [r.v0 - 0.02, r.v1 + 0.02]); // 入洞雙梯穿過首層擋牆處不貼牆面
        let i = 0;
        for (const [ga, gb] of gaps1(-half, half, open)) for (let v = ga; v < gb - 0.01; v += 12, i++) { const v1 = Math.min(gb, v + 12), c = mul(RS, 0.92 + 0.14 * rnd(k, i)); face([FC(f - 0.3, Ya - 0.3, v), FC(f - 0.3, Ya - 0.3, v1), FC(f - 0.3, Yb - 0.38, v1), FC(f - 0.3, Yb - 0.38, v)], [mul(c, 0.72), mul(c, 0.72), c, c], OUT_U); }
        for (let v = -half + 6; v < half - 2; v += 12) {
          if (RAMPS.some((r) => r.k === k - 1 && r.u1 > f - 7 && v > r.v0 - 2.5 && v < r.v1 + 2.5)) continue;
          solid8([FC(f - 0.7, Ya - 0.3, v - 0.8), FC(f - 0.25, Ya - 0.3, v - 0.8), FC(f - 0.25, Ya - 0.3, v + 0.8), FC(f - 0.7, Ya - 0.3, v + 0.8), FC(f - 0.5, Yb - 0.4, v - 0.7), FC(f - 0.25, Yb - 0.4, v - 0.7), FC(f - 0.25, Yb - 0.4, v + 0.7), FC(f - 0.5, Yb - 0.4, v + 0.7)], RS, { cb: RS2 });
        }
      }

      // ---- 15B 城牆：砌石包覆、牆頂順坡、雉堞與馬面（原牆與碰撞不動；城門軸線淨空）
      Z = 'wl'; mat('stone');
      const WS = fac('#c9bda0', 'stone'), WS2 = fac('#a99d82', 'stone'), wv = W2.CITY.wallV, wTop = (u) => cityFloor(Math.max(0, u)) + 12, merl = (F, a0, a1, y, b0, b1) => box(F, a0, a1, y, y + 1.05, b0, b1, WS);
      for (const s of [-1, 1]) {
        box(FC, -3.15, 3.15, 8.6, 21.2, s > 0 ? 17.15 : -(wv + 3.15), s > 0 ? wv + 3.15 : -17.15, WS, { cb: WS2 });
        for (let v = 19; v < wv - 2; v += 2.6) merl(FC, -3.15, -2.65, 21.2, s * v - 0.65, s * v + 0.65);
        for (let v = 20.3; v < wv - 2; v += 5.2) merl(FC, 2.65, 3.15, 21.2, s * v - 0.65, s * v + 0.65);
        for (let u = 0; u < 250; u += 10) {
          const u1 = Math.min(250, u + 10), b0 = s * wv - 3.15, b1 = s * wv + 3.15;
          box(FC, u, u1, (a) => cityFloor(a) - 3.4, (a) => wTop(a), b0, b1, mul(WS, 0.95 + 0.1 * rnd(u, s + 3)), { cb: WS2 });
          for (let a = u + 1; a < u1; a += 2.6) { merl(FC, a - 0.65, a + 0.65, wTop(a + 0.65), s > 0 ? b1 - 0.5 : b0, s > 0 ? b1 : b0 + 0.5); if (((a - 1) / 2.6) % 2 < 1) merl(FC, a - 0.65, a + 0.65, wTop(a + 0.65), s > 0 ? b0 : b1 - 0.5, s > 0 ? b0 + 0.5 : b1); }
        }
        const tower = (uc, vc, roof) => { // 馬面／角樓：向城外多凸 1.6 m
          const a0 = uc - 3.55, a1 = uc + 3.55, bIn = vc - s * 3.5, bOut = vc + s * 5.1, b0 = Math.min(bIn, bOut), b1 = Math.max(bIn, bOut), y1 = wTop(uc + 3.55) + 4.6;
          box(FC, a0, a1, cityFloor(Math.max(0, uc)) - 3.4, y1, b0, b1, WS, { cb: WS2 }); box(FC, a0 - 0.2, a1 + 0.2, y1 - 1.5, y1 - 1.1, b0 - 0.2, b1 + 0.2, mul(WS, 1.08), { bot: true });
          for (let i = 0; i < 4; i++) { merl(FC, a0 + 0.2 + i * 1.9, a0 + 1.3 + i * 1.9, y1, b0, b0 + 0.5); merl(FC, a0 + 0.2 + i * 1.9, a0 + 1.3 + i * 1.9, y1, b1 - 0.5, b1); merl(FC, a0, a0 + 0.5, y1, b0 + 0.6 + i * 2.1, b0 + 1.7 + i * 2.1); merl(FC, a1 - 0.5, a1, y1, b0 + 0.6 + i * 2.1, b0 + 1.7 + i * 2.1); }
          if (roof) { mat('roof'); cyl(fuv(uc, (b0 + b1) / 2, y1 + 0.4), 0, 0, 0, 5.2, 4.2, 0, 8, mul(WHITE, 0.92)); mat('stone'); }
        };
        tower(0, s * wv, true); for (const u of [50, 100, 150, 200]) tower(u, s * wv, false);
        for (const v of [92, 172]) { const a0 = -4.9, a1 = 3.5, b0 = s * v - 3.55, b1 = s * v + 3.55; box(FC, a0, a1, 8.6, 25.6, b0, b1, WS, { cb: WS2 }); for (let i = 0; i < 4; i++) { merl(FC, a0, a0 + 0.5, 25.6, b0 + 0.2 + i * 1.9, b0 + 1.3 + i * 1.9); merl(FC, a1 - 0.5, a1, 25.6, b0 + 0.2 + i * 1.9, b0 + 1.3 + i * 1.9); } }
      }

      // ---- 15B 水景：岩壁小瀑（沿岩層逐級落下）、岩肩水潭、引水道砌石包覆與墩帽（引水路線不變）
      Z = 'aq';
      const A = M10.AQ, fv = A.pts[0][1], dF = dip(fv), k0 = kOf(92 - dF), kEnd = Math.max(1, kOf(48 - dF)), wU = (k) => Math.min(mU(fv - 2, k), mU(fv + 4, k), mU(fv, k)) - 0.3; // 水幕貼在岩面網格（6 m 一格）之前
      mat('water');
      for (let k = k0; k >= kEnd; k--) { // 每層一段垂直水幕＋層間平瀉
        const u = wU(k), ya = Math.max(YS[k] + dF, 46.2), yb = Math.min(YS[k + 1] + dF, 92), w = 1.3 + 0.08 * (k0 - k);
        if (yb - ya < 0.05) continue;
        face([FC(u, ya, fv - w), FC(u, ya, fv + w), FC(u, yb, fv + w), FC(u, yb, fv - w)], [FALL, FALL, mul(FALL, 0.92), mul(FALL, 0.92)], OUT_U);
        if (k > kEnd) { const u2 = wU(k - 1); face([FC(u, ya, fv - w), FC(u, ya, fv + w), FC(u2, ya - 0.05, fv + w), FC(u2, ya - 0.05, fv - w)], FALL, u2 < u ? UP : DOWN); }
      }
      { const rl = SOL.find((o) => o.id === 'rockL'), yb = rl ? rl.g + rl.h * 0.7 + 0.5 : 42, F = fuv(244.6, fv, yb);
        mat('water'); cyl(F, 0, 0, -0.2, 0.22, 3.0, 3.0, 10, WATER, { top: WATER });
        face([FC(wU(kEnd), 46.2, fv - 1.6), FC(wU(kEnd), 46.2, fv + 1.6), FC(246.4, yb + 0.2, fv + 1.9), FC(246.4, yb + 0.2, fv - 1.9)], [FALL, FALL, mul(FALL, 0.95), mul(FALL, 0.95)], OUT_U);
        face([FC(241.9, yb + 0.24, fv - 0.5), FC(241.9, yb + 0.24, fv + 0.5), FC(235.2, yb + 0.2, fv + 0.5), FC(235.2, yb + 0.2, fv - 0.5)], FALL, UP); // 潭水沿岩肩頂溢向引水道
        face([FC(235.2, yb + 0.2, fv - 0.5), FC(235.2, yb + 0.2, fv + 0.5), FC(235.2, 36.9, fv + 0.5), FC(235.2, 36.9, fv - 0.5)], [FALL, FALL, mul(FALL, 0.9), mul(FALL, 0.9)], OUT_U);
        mat('rock'); for (let j = 0; j < 9; j++) { const a = j * 0.698 + 0.3; boulder(F(3.2 * Math.cos(a), 0.15, 3.2 * Math.sin(a)), [0.9, 0.6, 0.8], 60 + j, ROCKP, 0.7); } }
      const AS = fac('#cdbfa2', 'stone');
      if (!(M10.PLAN && M10.PLAN.plain)) for (let i = 1; i < A.pts.length; i++) {
        const a = A.pts[i - 1], c = A.pts[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]), du = (c[0] - a[0]) / L, dv = (c[1] - a[1]) / L, F = fuv(a[0], a[1], 0, du, dv), y = (s) => lerp(a[2], c[2], s / L), s0 = i === 1 ? 7.2 : 0;
        mat('stone');
        for (let s = s0; s < L - 0.01; s += 12) { const e = Math.min(L, s + 12); for (const b of [-A.hw - 0.14, A.hw - 0.12]) box(F, s, e, (p) => y(p) - 1.05, (p) => y(p) + 0.32, b, b + 0.26, mul(AS, 0.95 + 0.1 * rnd(s | 0, i)), { bot: true }); box(F, s, e, (p) => y(p) - 1.1, (p) => y(p) - 0.86, -A.hw - 0.1, A.hw + 0.1, mul(AS, 0.8), { bot: true, top: false }); }
      }
      for (const p of M10.PIERS) { mat('stone'); box(FC, p.u0 - 0.14, p.u1 + 0.14, p.g - 2, p.g + p.h - 0.35, p.v0 - 0.14, p.v1 + 0.14, AS, { cb: mul(AS, 0.8), top: false }); box(FC, p.u0 - 0.5, p.u1 + 0.5, p.g + p.h - 0.4, p.g + p.h - 0.02, p.v0 - 0.5, p.v1 + 0.5, mul(AS, 1.08), { bot: true }); box(FC, p.u0 - 0.4, p.u1 + 0.4, p.g - 0.3, p.g + 0.45, p.v0 - 0.4, p.v1 + 0.4, mul(AS, 0.85)); }
    }

    // ---- 自然景觀：城牆外草坡灌叢、牆腳絲柏、洞口岩肩樹（分區 cv＝小物）
    if (VEG15) {
      Z = 'cv';
      for (let i = 0; i < 150 && !opt.out22; i++) { const u = -70 + 320 * rnd(i, 61), s = i % 2 ? 1 : -1, v = s * (258 + 26 * rnd(i, 67)), p = fromC(u, v), g = gY(p[0], p[1]); if (steep(p[0], p[1]) > 0.8 || !clearOf(p[0], p[1], 6)) continue; if (i % 5 === 0) bush(p[0], p[1], g, 0.7 + 0.8 * rnd(i, 5), i, i % 10 === 0); else tuft(p[0], p[1], g, 0.9 + 0.8 * rnd(i, 3), i); }
      Z = 'pt';
      for (const s of [-1, 1]) for (let u = 22; u < 232; u += 33) { const v = s * 244.6; if (inOpen(u, v, 0.6) || M10.solidUV(u, v, 0.8)) continue; const p = fromC(u, v); treeY(p[0], p[1], cityFloor(u), 6.5 + 2 * rnd(u, 3), u); }
    }
  }

  // ================================================================ M16 林口見巨橋、下山道、初見主城
  function s16() {
    const WP = M8.ROUTE.west.pts, WL = WP[WP.length - 1][3], mouth = [W1.W.x0, W1.W.n0];
    const inCone = (x, n) => { const mx = x - mouth[0], mn = n - mouth[1], md = Math.hypot(mx, mn); return md < 320 && Math.abs(((Math.atan2(mx, mn) * 57.29578 - 88 + 540) % 360) - 180) < 46 + 28 * (1 - ss(md / 70)); }; // 林口視廊（比 m3 的遠景樹視廊再寬 4°）
    const okTree = (x, n, d) => !inCone(x, n) && clearOf(x, n, d) && steep(x, n) < 1.0 && !M8.solidAt(x, n) && Math.hypot(x - W1.TERRACE.c[0], n - W1.TERRACE.c[1]) > W1.TERRACE.r + 2.2;
    const S17 = opt.m17 ? 104 : 0; // &art=17：石門→林口＋出林 104 m 的樣段改由 m17-geo.js 接手，這裡不出該段的林道樹、林下、框景樹與路面（其餘 M16 件原樣）
    // ---- 16A 林道：石門→林口兩側高樹成拱（樹幹離路心 4.6 m 以上、樹冠離地 5 m 以上），越近林口越密；林下蕨、苔石與草
    for (let d = 2, i = 0; d < WL + 30 && !S17; d += 5.2, i++) {
      const s = d <= WL ? station(WP, d) : station(ROUTE, d - WL), near = d > WL - 46 && d <= WL + 8;
      for (const sd of [-1, 1]) for (let row = 0; row < (near ? 4 : 3); row++) {
        // 樹群層次：橫向與縱向錯位加大（不成列）、留出較多林窗透光、後排混入矮一層的幼樹、高樹高度拉開
        const o = sd * (4.7 + row * 5.2 + 4.4 * rnd(i + row * 31, sd + 5)), p = offP(s, o, 5.6 * (rnd(i, row + sd) - 0.5)), seed = i * 9 + row * 3 + sd + 2;
        if (rnd(seed, 71) < (near ? 0.1 : 0.32) || !okTree(p[0], p[1], 4.5)) continue;
        const g = gY(p[0], p[1]), young = row > 0 && rnd(seed, 73) < 0.28, h = young ? 6.5 + 4 * rnd(seed, 3) : 12 + 13 * rnd(seed, 3);
        Z = 'fm';
        if (young) treeB(p[0], p[1], g, h, 2.2 + 1.2 * rnd(seed, 9), seed, false); else if (rnd(seed, 11) < 0.55) treeC(p[0], p[1], g, h * 1.15, 3.0 + 2.0 * rnd(seed, 7), seed); else treeB(p[0], p[1], g, h, 4.2 + 1.8 * rnd(seed, 9), seed, false);
        solids.push([p[0], p[1], young ? 0.4 : 0.5]);
      }
      Z = 'fg';
      for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) {
        const o = sd * (3.0 + 4.6 * rnd(i * 5 + j, sd + 9)), p = offP(s, o, 5 * (rnd(j, i + sd) - 0.5)), r = rnd(i * 7 + j, sd + 13), g = gY(p[0], p[1]);
        const fs = 0.8 + 0.6 * rnd(i, j), bs = 0.5 + 0.5 * rnd(j, i), cl = (m) => clearOf(p[0], p[1], (d > WL - 8 ? 3.2 : 2.15) + m); // 林道路面半寬約 2 m、下山道 3 m：葉與石都留在路面外
        if (!cl(0.3) || steep(p[0], p[1]) > 1.0 || M8.solidAt(p[0], p[1])) continue;
        if (r < 0.3 && cl(fs)) fern(p[0], p[1], g, fs, i * 3 + j); else if (r < 0.42 && cl(bs) && !inCone(p[0], p[1])) bush(p[0], p[1], g, bs, i + j, false); else if (r < 0.52 && cl(1.1)) { mat('rock'); boulder(E(p[0], p[1], g + 0.1), [0.5 + 0.4 * rnd(i, j), 0.4, 0.55], i * 11 + j, ROCKP, 0.95); } else tuft(p[0], p[1], g, 0.8 + 0.6 * rnd(i, j + 3), i * 5 + j);
      }
    }
    if (!S17) { Z = 'fm'; // 林口平台兩側的框景樹與苔石（都在視廊之外；矮石高度低於 1 m，不擋視線）
      for (const [a, b, h, cr] of [[-4, -9.5, 19, 5.2], [-2.5, 9.8, 21, 5.6], [-11, -8.2, 17, 4.6], [-12, 8.6, 18, 4.8]]) { const p = W1.fromW(a, b); if (!clearOf(p[0], p[1], 4.2) || steep(p[0], p[1]) > 1.2) continue; treeB(p[0], p[1], gY(p[0], p[1]), h, cr, Math.round(a * 7 + b * 3 + 50), false); solids.push([p[0], p[1], 0.55]); }
      for (const [a, b, r] of [[3.2, -6.4, 0.7], [2.4, 6.8, 0.8], [5.4, -4.2, 0.5], [4.6, 7.4, 0.45]]) { const p = W1.fromW(a, b), q = M8.nearRoute(p[0], p[1], 8); if (q && q.d < 3.2) continue; mat('rock'); boulder(E(p[0], p[1], gY(p[0], p[1]) + 0.1), [r, r * 0.6, r * 0.8], Math.round(a * 13 + b * 7 + 90), ROCKP, 0.95); }
      // 林口構圖側緣：前方兩側各兩棵框景樹（樹冠內緣在視線約 40° 之外，只進畫面兩側邊緣）與貼地的草叢、蕨、矮灌木；畫面中央不放高物
      const eyeG = gY(mouth[0], mouth[1]), TC = W1.TERRACE;
      for (const [a, b, cr] of [[6.5, -10.5, 4.2], [6.8, 10.8, 4.4], [11.5, -14.2, 4.6], [11, 14.5, 4.4]]) { const p = W1.fromW(a, b), g = gY(p[0], p[1]); if (!clearOf(p[0], p[1], 4.2) || M8.solidAt(p[0], p[1])) continue; Z = 'fm'; treeB(p[0], p[1], g, clamp((eyeG + 6 - g) / 0.68, 8, 24), cr, Math.round(a * 5 + b * 3 + 70), false); solids.push([p[0], p[1], 0.55]); }
      Z = 'fg';
      for (const sd of [-1, 1]) for (let j = 0; j < 16; j++) {
        const a = 1.5 + 11 * rnd(j, sd + 81), b = sd * (4.6 + 5.5 * rnd(j * 3, sd + 83)), p = W1.fromW(a, b), g = gY(p[0], p[1]), r = rnd(j, sd + 85);
        if (!clearOf(p[0], p[1], 3.5) || steep(p[0], p[1]) > 1.3 || M8.solidAt(p[0], p[1]) || Math.hypot(p[0] - TC.c[0], p[1] - TC.c[1]) < TC.r + 0.5) continue;
        if (r < 0.3) bush(p[0], p[1], g, 0.6 + 0.5 * rnd(j, 87), j + 40, r < 0.1); else if (r < 0.6) fern(p[0], p[1], g, 0.9 + 0.5 * rnd(j, 89), j * 3 + sd); else tuft(p[0], p[1], g, 1.0 + 0.8 * rnd(j, 91), j * 5 + sd);
      } }

    // ---- 16A／16B 路面：石門→林口的林道（土石小徑）與下山道（舊石板路，兩緣較深）；貼地 +0.3 m，與 M8 其他路面同高。
    // 這兩段是 M1／M2 原路，m3 世界原本沒有鋪面量體；只加可見路面，不改路線、寬度與碰撞。進城門前 20 m 接上城門甬道石板。
    { Z = 'rd';
      const road = (pts, d0, d1, hw, lift, tone, edge, sk = false) => { // sk：兩緣加斜下到地表的路肩（road=21；外伸 0.5 m、埋入 5 cm），側看不再是離地 0.3 m 的薄板
        mat('cobble');
        let prev = null;
        for (let d = d0; d < d1 + 2.49; d += 2.5) {
          const s = station(pts, Math.min(d, d1)), row = [-1, -0.55, 0, 0.55, 1].map((k) => { const p = offP(s, k * hw); return E(p[0], p[1], gY(p[0], p[1]) + lift); });
          const sh = sk ? [-1, 1].map((k) => { const p = offP(s, k * (hw + 0.5)); return E(p[0], p[1], gY(p[0], p[1]) - 0.05); }) : null;
          if (prev) for (let j = 0; j < 4; j++) { const c = mul(tone, 0.93 + 0.14 * rnd(Math.round(d), j)), ce = mul(c, edge); face([prev[j], prev[j + 1], row[j + 1], row[j]], j === 0 ? [ce, c, c, ce] : j === 3 ? [c, ce, ce, c] : c, UP); }
          if (prev && sk) { const ce = mul(tone, edge * 0.9); face([prev.sh[0], prev[0], row[0], sh[0]], ce, UP); face([prev[4], prev.sh[1], sh[1], row[4]], ce, UP); }
          row.sh = sh; prev = row;
        }
      };
      if (!S17) road(WP, 0, WL, 1.9, 0.26, fac('#a3957a', 'cobble'), 0.72);
      if (R21 && opt.ground21) { /* road=21 的實景：主路石鋪與土徑由 m21-art 畫成同一個網格（高度與三角形見 m21-ground），這裡一段都不鋪——兩個檔各鋪一層就會疊面閃爍 */ }
      else if (R21) { road(ROUTE, S17, 320.7, 2.9, 0.3, fac('#b9ab8e', 'cobble'), 0.78, true); road(ROUTE, 349.3, S_GATE - 20, 2.9, 0.3, fac('#b9ab8e', 'cobble'), 0.78, true); } // road=21：木橋 321–349 m 不鋪（原本會沿溪谷兩壁鋪出兩道石斜面）
      else road(ROUTE, S17, S_GATE - 20, 2.9, 0.3, fac('#b9ab8e', 'cobble'), 0.78); }

    // ---- 16A 巨橋：可替換分段（每 150 m 一道環肋）、橋緣女兒牆、橋底龍骨；只做輪廓節奏，不寫入紋飾與典故
    Z = 'br'; mat('paint');
    const BR = W1.BRIDGE, BW = [0.80, 0.78, 0.72], BW2 = [0.62, 0.6, 0.56], bst = (s) => { let i = 0; while (i < BR.pts.length - 2 && BR.len[i + 1] < s) i++; const a = BR.pts[i], b = BR.pts[i + 1], t = clamp((s - BR.len[i]) / (BR.len[i + 1] - BR.len[i] || 1), 0, 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return fxn(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0, (b[0] - a[0]) / l, (b[1] - a[1]) / l); };
    const sNear = (() => { const q = BR.query(mouth[0], mouth[1], 4000); return q ? BR.len[q.i] + q.t * (BR.len[q.i + 1] - BR.len[q.i]) : 2000; })();
    for (let s = Math.max(200, sNear - 1500); s < Math.min(BR.total - 300, sNear + 2600); s += 150) {
      const F = bst(s);
      W1.TIERS.forEach((t, ti) => { if (s > BR.total - t.trim - 20) return; const e = 2.6, q = [[-t.w0 / 2 - e, t.y0 - e * 0.5], [t.w0 / 2 + e, t.y0 - e * 0.5], [t.w1 / 2 + e, t.y1 - (ti ? 0 : 1.2)], [-t.w1 / 2 - e, t.y1 - (ti ? 0 : 1.2)]]; solid8([...q.map(([b, y]) => F(-2.2, y, b)), ...q.map(([b, y]) => F(2.2, y, b))], mul(BW, 1 - 0.06 * ti), { bot: true }); });
      const t3 = W1.TIERS[3]; solid8([F(-5, t3.y0 - 14, -3), F(5, t3.y0 - 14, -3), F(5, t3.y0 - 14, 3), F(-5, t3.y0 - 14, 3), F(-9, t3.y0, -t3.w0 / 2 + 2), F(9, t3.y0, -t3.w0 / 2 + 2), F(9, t3.y0, t3.w0 / 2 - 2), F(-9, t3.y0, t3.w0 / 2 - 2)], BW2, { bot: true, top: false });
    }
    { const t0 = W1.TIERS[0], i0 = Math.max(0, BR.len.findIndex((l) => l > sNear - 1700) - 1); let i1 = BR.len.findIndex((l) => l > sNear + 2700); if (i1 < 0) i1 = BR.pts.length - 1;
      for (let i = i0; i < Math.min(i1, BR.pts.length - 1); i++) { if (BR.len[i + 1] > BR.total - t0.trim) break; const a = BR.pts[i], b = BR.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, F = fxn(a[0], a[1], t0.y1, (b[0] - a[0]) / l, (b[1] - a[1]) / l); for (const sd of [-1, 1]) box(F, -0.5, l + 0.5, 0, 4.2, sd * t0.w1 / 2 - (sd > 0 ? 2.4 : 0), sd * t0.w1 / 2 + (sd > 0 ? 0 : 2.4), BW, { cb: BW2 }); } }

    // ---- 16B 下山道末段與初見點：谷側矮石垣與里程石（高 0.75 m，不擋視線）、城門前絲柏道、平原草花
    const sRV = M11.S_RV, city = fromC(120, 0);
    Z = 'ap';
    { const s0 = station(ROUTE, sRV), side = (city[0] - s0.p[0]) * s0.r[0] + (city[1] - s0.p[1]) * s0.r[1] > 0 ? 1 : -1, AW = fac('#bfb39a', 'stone');
      /* road=21 的規則化套件開著時（opt.kit21）：這段矮石垣與里程石的外觀、碰撞都改由 m21-rules／m21-kit／m21-build 負責 */
      for (let d = sRV - 9; d < sRV + 9 && !opt.kit21; d += 2) { const a = station(ROUTE, d), b = station(ROUTE, d + 2), q = [offP(a, side * 4.3), offP(b, side * 4.3), offP(b, side * 5.0), offP(a, side * 5.0)], g = Math.min(...q.map((p) => gY(p[0], p[1]))); mat('stone'); solid8([...q.map((p) => E(p[0], p[1], g - 0.8)), ...q.map((p) => E(p[0], p[1], gY(p[0], p[1]) + 0.72 + 0.08 * rnd(d | 0, 5)))], mul(AW, 0.92 + 0.14 * rnd(d | 0, 3))); const m = offP(a, side * 4.65, 1); solids.push([m[0], m[1], 0.62]); }
      for (const d of opt.kit21 ? [] : [sRV - 10.5, sRV + 10.5]) { const a = station(ROUTE, d), p = offP(a, side * 4.65), g = gY(p[0], p[1]), F = fxn(p[0], p[1], g, a.t[0], a.t[1]); mat('stone'); box(F, -0.42, 0.42, -0.6, 1.5, -0.42, 0.42, AW); pyr(F, -0.48, 0.48, 1.5, 1.95, -0.48, 0.48, mul(AW, 1.08)); solids.push([p[0], p[1], 0.7]); }
      for (let d = S_GATE - 250, i = 0; d < S_GATE - 26 && !opt.out22; d += 17, i++) /* out22：等距柏樹、三角草、深色圓灌木改由 m22-veg 種 */ for (const sd of [-1, 1]) { const a = station(ROUTE, d), p = offP(a, sd * 6.4), q = M8.nearRoute(p[0], p[1], 12); if ((q && q.d < 5.2) || steep(p[0], p[1]) > 0.7 || M8.solidAt(p[0], p[1])) continue; treeY(p[0], p[1], gY(p[0], p[1]), 6.8 + 1.8 * rnd(i, sd + 3), i * 2 + sd + 5); solids.push([p[0], p[1], 0.4]); } }
    Z = 'ag';
    for (let d = sRV + 14, i = 0; d < S_GATE - 26 && !opt.out22; d += 3.2, i++) { const a = station(ROUTE, d); for (const sd of [-1, 1]) { const p = offP(a, sd * (3.9 + 6 * rnd(i, sd + 21))), g = gY(p[0], p[1]), r = rnd(i * 3 + sd, 23); if (!clearOf(p[0], p[1], 3.6) || steep(p[0], p[1]) > 0.8 || M8.solidAt(p[0], p[1])) continue; if (r < 0.16) { if (clearOf(p[0], p[1], 4.3)) bush(p[0], p[1], g, 0.5 + 0.5 * rnd(i, sd), i, true); } else if (r < 0.85) tuft(p[0], p[1], g, 0.9 + 0.7 * rnd(sd, i), i * 3 + sd); } }
    // ---- 對照視點（開發跳轉；不列為步行成功）
    const wp = (d) => station(WP, d), vw = (id, name, p, az, el) => views.push({ id, mode: 'walk', grp: 'M16 石門→主城', name, p, az, el });
    vw('m-pre', '林口前 36 m（撥開樹林前）', wp(WL - 36).p, W2.bearingTo(wp(WL - 36).p, wp(WL - 20).p), 1);
    vw('m-out', '走出林口後（下山道 40 m 回望橋與河）', station(ROUTE, 40).p, 62, 6);
    vw('c-wall', '城門外 70 m（城牆、門樓與洞口同框）', station(ROUTE, S_GATE - 70).p, W2.bearingTo(station(ROUTE, S_GATE - 70).p, fromC(60, 0)), 8);
  }

  if (level >= 14) s14();
  if (level >= 15) s15();
  if (level >= 16) s16();
  { const WP = M8.ROUTE.west.pts, a = station(WP, 1.5).p, b = station(WP, 14).p; views.unshift({ id: 'g-stone', mode: 'walk', grp: 'M16 石門→主城', name: '石門（步行起點，可一路走到主城）', p: a, az: W2.bearingTo(a, b), el: 0 }); } // 三段都提供

  // ---------------------------------------------------------------- 收尾：轉成定型陣列、補 UV、統計
  const buckets = [], byZone = {};
  let tris = 0;
  for (const b of BK.values()) {
    if (!b.i.length) continue;
    const nv = b.p.length / 3, uv = MT[b.mat][1] ? new Float32Array(nv * 2) : null;
    if (uv) for (let i = 0, j = 0; i < b.p.length; i += 3, j += 2) { const ax = Math.abs(b.n[i]), ay = Math.abs(b.n[i + 1]), az = Math.abs(b.n[i + 2]), t = b.t[i / 3] || 1; let u, v; if (ay >= ax && ay >= az) { u = b.p[i]; v = b.p[i + 2]; } else if (ax >= az) { u = b.p[i + 2]; v = -b.p[i + 1]; } else { u = b.p[i]; v = -b.p[i + 1]; } uv[j] = u / t; uv[j + 1] = v / t; }
    const o = { zone: b.zone, mat: b.mat, cast: b.cast, cls: DETAIL.test(b.zone) ? 'detail' : 'big', p: new Float32Array(b.p), n: new Float32Array(b.n), c: new Float32Array(b.c), uv, i: new Uint32Array(b.i), tris: b.i.length / 3, tree: b.tree };
    buckets.push(o); tris += o.tris; byZone[b.zone] = (byZone[b.zone] || 0) + o.tris;
  }
  return { level, buckets, solids, views, note, lamps, stats: { tris, meshes: buckets.length, byZone, solids: solids.length, cast: buckets.filter((b) => b.cast).reduce((a, b) => a + b.tris, 0) } };
}
