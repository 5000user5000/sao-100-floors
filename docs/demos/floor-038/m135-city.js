// AI-assisted（Claude Code）· 第 38 層 M13.5 全城壓力測試：科里基昂全城可見量體（由 m13-walk 在 ?view=walk&m13=city 時載入）。
// 介面：buildCity(api, { ids, m13, mats, near }) → { group, update(u, v, pose, streetOn), stats, label }。不新增碰撞、不含室內；M10.SOL 碰撞照舊。
// 四級 LOD：近景＝M12 corycion-house.glb 共用幾何 InstancedMesh（沿用 M13 的 PBR 材質，逐棟只存矩陣與色調，數量有上限）；
// 中／低／遠景＝程序化合批（每級一個網格、一個 draw call；依 44 m 街廓的距離與視錐重組索引，只在狀態改變時上傳）。
// 45 間老街舖面與 25 棟指定建築為「壓力測試門面代理」（拱廊商舖、柱廊公共建築、倉庫工坊、鐘塔、劇場舞台），三種棟數下恆定。
// 負荷控制（保守）：街廓先測球、再測城軸對齊包圍盒（含屋簷餘量）對視錐六面；洞口兩側另做「洞口遮擋」——
// 把整個街廓包圍盒從相機投影到洞口平面（u＝CAVE.u0 與其內 18 m 兩個平面的聯集），只有整片落在放大 8 m 的拱形開口之外、
// 且在岩額確定實心的範圍內（|v|、高度上限取自 W2.frontTop）才不提交；相機在洞口附近、飛進岩體或資料缺漏時一律保留。
// 近景 GLB 與 M13 共用同一次解碼（m13-street 的 loadHouseGLB）；實例名額按街廓分配、離開即回收（只改寫變動的格位）。
import { loadHouseGLB, releaseHouseGLB } from './m13-street.js';

const SETS = ['plaster', 'castle_stone', 'roof', 'oak_wood', 'dark_iron'], TILE = { plaster: 2.4, castle_stone: 1.8, roof: 1.6, oak_wood: 1.2, dark_iron: 1.0 };
const DIST0 = { near: 30, mid: 70, low: 150 }, DIST23 = { near: 30, mid: 1000, low: 1600 }; // DIST23（M23，city=0 關閉）：初見點到洞底約 820 m，整條進城路都用中景級，不再有 150／70 m 的整片換級
const DIST24 = { near: 26, mid: 100, low: 1600 }; // M24（棟數約為原本四倍）：中景級收到 100 m，之外用低景級——窗、門、簷口都在，只少窗台與牆基
const DIST25 = { near: 0, mid: 260, low: 1e9 }; // M25（lod=0 關閉）：看得到城的範圍一律用同一個「全程版」（m25-houses；260 m 外只少送不到半像素的側緣面），離城 460 m 外才用超遠版；不再換成 GLB
const CAPMAX = 10, CELL = 44, EAVE = 3;
const LV = [0, -79.5, -148.5, 59.5, 113, 175.5, -239.5, 238.5], LU = [10.5, 64.5, 131, 164, 245.5]; // 外城街道中線（決定門面朝向）

export async function buildCity(api, o) {
  const T = api.THREE, { M10, W2 } = api, { fromC, cityFloor } = W2, { clamp, lerp } = T.MathUtils, C23 = !!o.c23, PL = !!M10.PLAN, L25 = !!api.L25; let DIST = L25 ? DIST25 : PL ? DIST24 : C23 ? DIST23 : DIST0;
  const p0 = fromC(0, 0), p1 = fromC(1, 0), p2 = fromC(0, 1), ox = p0[0], oz = -p0[1], ux = p1[0] - p0[0], uz = -(p1[1] - p0[1]), vx = p2[0] - p0[0], vz = -(p2[1] - p0[1]), FLIP = ux * vz - uz * vx < 0;
  const C = (hex) => { const c = new T.Color(hex); return { r: c.r, g: c.g, b: c.b }; }, mul = (c, k) => ({ r: c.r * k, g: c.g * k, b: c.b * k });
  const mixC = (a, b, t) => ({ r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t) }), nearest = (arr, x) => arr.reduce((a, c) => (Math.abs(c - x) < Math.abs(a - x) ? c : a));
  const WALL_N = ['#f4ecdc', '#efe3c6', '#f6efe2', '#f1e3b4', '#f0dcae'].map(C), WALL_P = ['#e9c98a', '#ecc7a4', '#e6b196', '#dfe6d2', '#e2d4e4', '#d9e4ea', '#f3d9b8'].map(C);
  const WALL_S = ['#e9b872', '#e39a7b', '#cfd8b4', '#c9dbe6', '#f1d48a', '#e8c1b0'].map(C), WALL_I = ['#e0c9a0', '#d8b890', '#e6d5b0'].map(C), ROOFS = ['#c56f47', '#b9623a', '#cf8256', '#ad5c3c', '#d0895c'].map(C);
  const TRIMS = ['#2f6fb0', '#3f7a52', '#8a2f2a', '#2c8a8a', '#c99a2e', '#6a5a8c'].map(C), AWN = ['#b83a2e', '#2f6fb0', '#3f7a52', '#c99a2e'].map(C);
  const GLASS = C('#27303a'), GLASS2 = C('#3b4a58'), WARM = C('#ffd98a'), WARM2 = C('#ffe9b8'), STONE = C('#cdc2a8'), STONE_D = C('#a89d86'), CREAM = C('#f4ecd8'), MARBLE = C('#f1ebdd'), WOODD = C('#5b4330'), WOOD = C('#9b6b43');
  const IRON = C('#3a3d42'), DARKIN = C('#231d18'), TERRA = C('#b9623a'), TERRA_F = C('#c9a583'), GREEN = C('#4f7a3a'), ROOF_T = C('#c56f47'), PLASTER_T = C('#eadfc8');

  // ---------------------------------------------------------------- 頂點輸出：局部 (u, 高, v) → 世界 (x, y, −n)；面向由 hint 保證朝外
  const mk = () => ({ p: [], n: [], c: [], i: [], f: [] }), HN = [[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1]], UP = [0, 1, 0], DN = [0, -1, 0];
  let CX = ox, CZ = oz, AX = ux, AZ = uz, BX = vx, BZ = vz; // 目前建物的局部框；預設＝城軸。M24 的建物可轉向：局部 (a, b)＝(沿正面, 背向街道)
  const setFrame = (L) => { if (!L) { CX = ox; CZ = oz; AX = ux; AZ = uz; BX = vx; BZ = vz; return; } const [cu, cv] = L.c, [t, w] = L.t; CX = ox + ux * cu + vx * cv; CZ = oz + uz * cu + vz * cv; AX = ux * t + vx * w; AZ = uz * t + vz * w; BX = -ux * w + vx * t; BZ = -uz * w + vz * t; };
  let O = null, PD = 0, PX = 0; // PD：貼牆薄件（窗、門、線腳）離牆面多遠（m）；PX：下一個 box 要用的 PD（由 ex 設定）。只在 C23 寫進頂點屬性 aF＝(PD, 亮燈窗)，遠處用來拉開深度，避免和牆面互搶閃爍
  function face(P, c0, c1, hint) {
    if (C23) for (let j = 0; j < P.length; j++) O.f.push(PD, c0 === WARM ? 1 : 0);
    const a = P[0], b = P[1], c = P[2];
    let nu = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nv = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nu, ny, nv) || 1, rev = (nu * hint[0] + ny * hint[1] + nv * hint[2]) < 0, k = rev ? -1 / l : 1 / l, e = O.p.length / 3, sw = rev !== FLIP;
    nu *= k; ny *= k; nv *= k;
    for (let j = 0; j < P.length; j++) { const q = P[j], cc = j < 2 ? c0 : c1; O.p.push(CX + AX * q[0] + BX * q[2], q[1], CZ + AZ * q[0] + BZ * q[2]); O.n.push(AX * nu + BX * nv, ny, AZ * nu + BZ * nv); O.c.push(cc.r, cc.g, cc.b); }
    if (sw) O.i.push(e, e + 2, e + 1); else O.i.push(e, e + 1, e + 2);
    if (P.length > 3) { if (sw) O.i.push(e, e + 3, e + 2); else O.i.push(e, e + 2, e + 3); }
  }
  function box(r, y0, y1, c0, c1 = c0, top = c1, bot) { // 四面（下 c0 → 上 c1）；top／bot 給顏色才畫
    const [a0, a1, b0, b1] = r;
    PD = PX; PX = 0;
    face([[a0, y0, b0], [a0, y0, b1], [a0, y1, b1], [a0, y1, b0]], c0, c1, HN[0]); face([[a1, y0, b0], [a1, y0, b1], [a1, y1, b1], [a1, y1, b0]], c0, c1, HN[1]);
    face([[a0, y0, b0], [a1, y0, b0], [a1, y1, b0], [a0, y1, b0]], c0, c1, HN[2]); face([[a0, y0, b1], [a1, y0, b1], [a1, y1, b1], [a0, y1, b1]], c0, c1, HN[3]);
    if (top) face([[a0, y1, b0], [a1, y1, b0], [a1, y1, b1], [a0, y1, b1]], top, top, UP);
    if (bot) face([[a0, y0, b0], [a1, y0, b0], [a1, y0, b1], [a0, y0, b1]], bot, bot, DN);
    PD = 0;
  }
  const ex = (q, m) => (PX = m > 0 && m < 0.19 ? m : 0, [q[0] - m, q[1] + m, q[2] - m, q[3] + m]), len = (r, sd) => (sd < 2 ? r[3] - r[2] : r[1] - r[0]);
  // 牆面座標：sd 0＝−u 面、1＝+u、2＝−v、3＝+v；s＝沿牆、d＝向外
  const wp = (r, sd, s, y, d) => (sd < 2 ? [sd ? r[1] + d : r[0] - d, y, r[2] + s] : [r[0] + s, y, sd === 3 ? r[3] + d : r[2] - d]);
  const wr = (r, sd, s0, s1, d0, d1) => (sd === 0 ? [r[0] - d1, r[0] - d0, r[2] + s0, r[2] + s1] : sd === 1 ? [r[1] + d0, r[1] + d1, r[2] + s0, r[2] + s1] : sd === 2 ? [r[0] + s0, r[0] + s1, r[2] - d1, r[2] - d0] : [r[0] + s0, r[0] + s1, r[3] + d0, r[3] + d1]);
  const pan = (r, sd, s0, s1, y0, y1, d, c0, c1 = c0) => { PD = d; face([wp(r, sd, s0, y0, d), wp(r, sd, s1, y0, d), wp(r, sd, s1, y1, d), wp(r, sd, s0, y1, d)], c0, c1, HN[sd]); PD = 0; };
  function arch(r, sd, sc, w, y0, ys, d, seg, col) { // 拱門：矩形＋半圓扇（seg＝0 時以矩形代替）
    pan(r, sd, sc - w / 2, sc + w / 2, y0, seg ? ys : ys + w * 0.4, d, col);
    PD = d;
    for (let k = 0; k < seg; k++) { const a0 = (Math.PI * k) / seg, a1 = (Math.PI * (k + 1)) / seg; face([wp(r, sd, sc, ys, d), wp(r, sd, sc + (Math.cos(a0) * w) / 2, ys + (Math.sin(a0) * w) / 2, d), wp(r, sd, sc + (Math.cos(a1) * w) / 2, ys + (Math.sin(a1) * w) / 2, d)], col, col, HN[sd]); }
    PD = 0;
  }
  function roofG(r, y0, y1, axis, c0, c1, wc, nb, inset) { // 山牆屋頂（屋脊沿 axis）；nb＝瓦帶數
    const sw = axis === 'u' ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, a], [a0, a1, b0, b1] = axis === 'u' ? r : [r[2], r[3], r[0], r[1]], bm = (b0 + b1) / 2;
    for (const be of [b0, b1]) for (let k = 0; k < nb; k++) {
      const t0 = k / nb, t1 = (k + 1) / nb, tone = k % 2 ? 0.92 : 1, ya = lerp(y0, y1, t0), yc = lerp(y0, y1, t1), ba = lerp(be, bm, t0), bc = lerp(be, bm, t1);
      face([sw(a0, ya, ba), sw(a1, ya, ba), sw(a1, yc, bc), sw(a0, yc, bc)], mul(mixC(c0, c1, t0), tone), mul(mixC(c0, c1, t1), tone), UP);
    }
    for (const [ae, sg] of [[a0 + inset, -1], [a1 - inset, 1]]) face([sw(ae, y0, b0 + inset), sw(ae, y0, b1 - inset), sw(ae, y1 - 0.05, bm)], wc, wc, sw(sg, 0, 0));
  }
  function roofH(r, y0, y1, c0, c1) { // 四坡屋頂（正方形時為攢尖）
    const lu = r[1] - r[0] >= r[3] - r[2], sw = lu ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, a], [a0, a1, b0, b1] = lu ? r : [r[2], r[3], r[0], r[1]], bm = (b0 + b1) / 2, k = Math.min((b1 - b0) / 2, (a1 - a0) / 2), ra0 = a0 + k, ra1 = a1 - k;
    for (const be of [b0, b1]) face([sw(a0, y0, be), sw(a1, y0, be), sw(ra1, y1, bm), sw(ra0, y1, bm)], c0, c1, UP);
    for (const [ae, ra] of [[a0, ra0], [a1, ra1]]) face([sw(ae, y0, b0), sw(ae, y0, b1), sw(ra, y1, bm)], c0, c1, UP);
  }
  function wins(B, r, sd, L, ww, wh, pitch, rows, doorS, opt = {}) { // 一面牆的窗列（中景加百葉與窗台；約 12% 亮燈）
    const ln = len(r, sd), n = Math.floor((ln - 0.8) / pitch);
    if (n < 1 || (B.mask >> sd) & 1) return; // mask：緊貼鄰棟的牆不開窗（M24；舊配置恆為 0）
    const s0 = (ln - (n - 1) * pitch) / 2;
    if (opt.pil && L === 2) for (let i = 0; i <= n; i++) { const s = clamp(s0 + (i - 0.5) * pitch, 0.3, ln - 0.3); pan(r, sd, s - 0.28, s + 0.28, opt.pil[0], opt.pil[1], 0.1, CREAM); }
    rows.forEach((y, j) => { for (let i = 0; i < n; i++) {
      const s = s0 + i * pitch;
      if (!j && Math.abs(s - doorS) < 1.4) continue;
      const lit = B.rn(sd * 97 + i * 13 + j * 7 + 20) < B.lit;
      pan(r, sd, s - ww / 2, s + ww / 2, y, y + wh, 0.05, lit ? WARM : GLASS, lit ? WARM2 : GLASS2);
      if (L < 2 && !PL) continue;
      if (opt.sh) { pan(r, sd, s - ww * 0.98, s - ww / 2, y, y + wh, 0.09, B.trim); pan(r, sd, s + ww / 2, s + ww * 0.98, y, y + wh, 0.09, B.trim); }
      if (L < 2) continue; // M24：低景級也畫百葉，中／低換級時顏色不變
      box(wr(r, sd, s - ww / 2 - 0.1, s + ww / 2 + 0.1, 0, 0.14), y - 0.11, y, STONE, STONE, STONE, STONE_D);
    } });
  }

  // ---------------------------------------------------------------- 逐棟生成（L：0 遠景、1 低、2 中）；同一棟各級共用色彩與量體，只差細節
  function gen(B, L) {
    const { r, g, top, side, s } = B, cls = B.look || B.cls, yb = g - (B.cave ? 0.6 : 2.6), fl = len(r, side), longU = r[1] - r[0] >= r[3] - r[2], ax = B.ax || (longU ? 'u' : 'v'), wd = mul(B.wall, 0.88), nb = L === 2 ? 4 : 1;
    if (cls === 'house') {
      const tt = B.terrace ? top + 0.85 : top, rows = [];
      for (let y = g + 1.2; y + 1.9 < top; y += 2.9) rows.push(y);
      box(r, yb, tt, wd, B.wall, false);
      if (L === 2) box(ex(r, 0.07), yb, g + 0.75, STONE_D, STONE, STONE);
      if (L) {
        box(ex(r, 0.13), tt - 0.3, tt, CREAM, CREAM, false, B.terrace ? null : CREAM);
        for (let sd = 0; sd < 4; sd++) wins(B, r, sd, L, 0.9, 1.35, 3.1, rows, sd === side ? fl / 2 : -9, { sh: true });
        pan(r, side, fl / 2 - 0.6, fl / 2 + 0.6, g - 0.3, g + 2.15, 0.1, mul(B.trim, 0.8), B.trim);
        if (L === 2) { box(wr(r, side, fl / 2 - 0.85, fl / 2 + 0.85, 0, 0.14), g + 2.15, g + 2.34, STONE); box(wr(r, side, fl / 2 - 1, fl / 2 + 1, 0, 0.6), yb, g + 0.12, STONE_D, STONE, STONE); }
        if (B.balc && rows.length > 1) { const q = wr(r, side, fl / 2 - 1.3, fl / 2 + 1.3, 0, 0.7), y = rows[1] - 0.25; box(q, y - 0.15, y, STONE, STONE, STONE, STONE_D); box(q, y, y + 0.9, IRON, IRON, false); }
      }
      if (B.terrace) { // 洞內階地住宅：平頂露台＋女兒牆＋角樓；中景加花槽與藤架
        face([[r[0], top, r[2]], [r[1], top, r[2]], [r[1], top, r[3]], [r[0], top, r[3]]], TERRA_F, TERRA_F, UP);
        const a = wr(r, side ^ 1, 0.4, Math.min(3.8, len(r, side ^ 1) - 0.4), -3.6, -0.4);
        box(a, top, top + 2.5, wd, B.wall, false); roofH(ex(a, 0.35), top + 2.45, top + 3.5, B.roofD, B.roof);
        if (L) pan(a, side, 0.9, 1.9, top, top + 2, 0.05, DARKIN);
        if (L === 2) {
          for (let i = 0, n = Math.floor((fl - 1) / 2.2); i < n; i++) box(wr(r, side, 0.6 + i * 2.2, 2 + i * 2.2, -1.05, -0.4), top, top + 0.5, TERRA, TERRA, GREEN);
          const q = wr(r, side, 0.5, Math.min(fl - 0.5, 4.5), -3.4, -1.3);
          for (const cu of [q[0], q[1] - 0.14]) for (const cv of [q[2], q[3] - 0.14]) box([cu, cu + 0.14, cv, cv + 0.14], top, top + 2.3, WOOD, WOOD, false);
          box(ex(q, 0.2), top + 2.3, top + 2.42, WOOD, WOOD, GREEN, WOOD);
        }
      } else {
        if (L) { const cu = lerp(r[0], r[1], 0.25 + 0.5 * B.rn(8)), cv = lerp(r[2], r[3], 0.3 + 0.4 * B.rn(9)); box([cu - 0.35, cu + 0.35, cv - 0.35, cv + 0.35], top, top + s.roof + 0.7, wd, B.wall, B.roofD); }
        const ev = s.lot ? 0.28 : 0.45; // M24：鄰棟貼近，出簷收短
        if (B.hip) roofH(ex(r, ev), top - 0.1, top + s.roof, B.roofD, B.roof); else roofG(ex(r, ev), top - 0.1, top + s.roof, ax, B.roofD, B.roof, B.wall, nb, ev);
      }
    } else if (cls === 'shop') { // 老街舖面：拱廊開口、條紋遮陽棚或招牌、女兒牆平頂或低瓦頂
      const n = Math.max(1, Math.floor(fl / 3.3)), pitch = fl / n, ys = Math.min(2, s.h - 2), aw = Math.min(2.3, pitch - 0.8), flat = B.flat, tt = flat ? top + 0.6 : top, ya = Math.min(g + ys + aw / 2 + 0.25, tt - 0.5);
      box(r, yb, tt, wd, B.wall, flat ? STONE_D : false);
      if (L) {
        box(ex(r, 0.12), tt - 0.28, tt, CREAM, CREAM, false, CREAM);
        for (let i = 0; i < n; i++) arch(r, side, pitch * (i + 0.5), aw, g - 0.3, g + ys, 0.06, L === 2 ? 6 : 0, DARKIN);
        if (L === 2) for (let i = 0; i <= n; i++) { const sc = clamp(pitch * i, 0.25, fl - 0.25); pan(r, side, sc - 0.22, sc + 0.22, g - 0.3, g + ys, 0.09, STONE_D, STONE); }
        if (B.rn(7) < 0.6) { const ns = L === 2 ? Math.max(3, Math.round(fl / 1.2)) : 1, ac = AWN[Math.floor(B.rn(10) * AWN.length)];
          for (let k = 0; k < ns; k++) { const a = (fl * k) / ns, b = (fl * (k + 1)) / ns, c = k % 2 ? CREAM : ac; face([wp(r, side, a, ya, 0.05), wp(r, side, b, ya, 0.05), wp(r, side, b, ya - 0.45, 1.3), wp(r, side, a, ya - 0.45, 1.3)], c, c, UP); }
        } else box(wr(r, side, fl / 2 - 1.4, fl / 2 + 1.4, 0, 0.12), ya - 0.1, ya + 0.5, B.trim, B.trim, B.trim, B.trim);
        if (top - ya > 2.3) wins(B, r, side, L, 0.8, 1.1, pitch, [ya + 0.8], -9, { sh: true });
        wins(B, r, side ^ 1, L, 0.8, 1.1, 3.2, [g + 1.3], -9);
        if (PL) { const up = []; for (let y = g + 4.1; y + 1.7 < top; y += 2.9) up.push(y); for (const y of up) if (y > ya + 1.9) wins(B, r, side, L, 0.8, 1.1, pitch, [y], -9, { sh: true }); wins(B, r, side ^ 1, L, 0.8, 1.1, 3.2, up, -9, { sh: true }); for (const sd of [0, 1]) wins(B, r, sd, L, 0.8, 1.1, 3.4, up, -9, { sh: true }); } // M24：店舖常站在街角，側面與樓上也要有窗
      }
      if (!flat) roofG(ex(r, 0.4), top - 0.1, top + s.roof, ax, B.roofD, B.roof, B.wall, L === 2 ? 3 : 1, 0.4);
    } else if (cls === 'civic') { // 柱廊公共建築：門面內縮成門廊（柱列留在基地內）、楣樑、正面山花
      const pd = clamp(Math.min(r[1] - r[0], r[3] - r[2]) * 0.16, 1.6, 4), eh = clamp(s.h * 0.13, 0.8, 1.8), base = g + 0.5, rc = r.slice(), nc = clamp(Math.round(fl / 3.6), 4, 14), cw = clamp(s.h * 0.07, 0.6, 1.1);
      rc[side] += side % 2 ? -pd : pd;
      box(r, yb, base, STONE_D, STONE, STONE); box(rc, base, top - eh, wd, B.wall, false); box(ex(r, 0.15), top - eh, top, CREAM, MARBLE, false, CREAM);
      for (let i = 0; i < nc; i++) { const sc = cw / 2 + 0.2 + ((fl - cw - 0.4) * i) / (nc - 1); box(wr(r, side, sc - cw / 2, sc + cw / 2, -cw - 0.15, -0.15), base, top - eh, STONE, MARBLE, false); }
      roofG(ex(r, 0.5), top - 0.05, top + s.roof, side < 2 ? 'u' : 'v', B.roofD, B.roof, CREAM, nb, 0.5);
      if (L) {
        pan(rc, side, fl / 2 - 1.3, fl / 2 + 1.3, base, base + Math.min(4.6, s.h * 0.42), 0.06, DARKIN, WOODD);
        const rows = s.h > 11 ? [base + 1.6, base + 1.6 + s.h * 0.4] : [base + 1.6], wh = Math.min(3, s.h * 0.26);
        for (let sd = 0; sd < 4; sd++) if (sd !== side) wins(B, rc, sd, L, 1.1, wh, 4.2, rows, -9, { pil: [base, top - eh] });
      }
    } else if (cls === 'ind') { // 倉庫／工坊：扶壁、拱形大門、高窗、長向山牆瓦頂
      const ri = ex(r, -0.35), fi = len(ri, side), nd = clamp(Math.floor(fl / 9), 1, 4);
      box(ri, yb, top, wd, B.wall, false);
      if (L) {
        for (let sd = 0; sd < 4; sd++) { const ln = len(ri, sd), m = Math.max(2, Math.round(ln / 5.5)); for (let i = 0; i <= m; i++) { const sc = clamp((ln * i) / m, 0.4, ln - 0.4); box(wr(ri, sd, sc - 0.4, sc + 0.4, 0, 0.35), yb, top - 0.6, STONE_D, STONE, STONE); } wins(B, ri, sd, L, 1, 0.9, 5.5, [top - 2.2], -9); }
        for (let i = 0; i < nd; i++) arch(ri, side, (fi * (i + 0.5)) / nd, 3, g - 0.3, g + 2.4, 0.06, L === 2 ? 6 : 0, WOODD);
      }
      roofG(ex(r, 0.4), top - 0.1, top + s.roof, ax, B.roofD, B.roof, B.wall, nb, 0.75);
    } else if (cls === 'belfry') { // 鐘塔：方塔＋攢尖瓦頂＋鐘室拱窗，其餘基地為低附屋
      const tw = Math.min(r[1] - r[0], r[3] - r[2]), tr = longU ? [r[0], r[0] + tw, r[2], r[3]] : [r[0], r[1], r[2], r[2] + tw], an = longU ? [r[0] + tw, r[1], r[2], r[3]] : [r[0], r[1], r[2] + tw, r[3]], ah = Math.min(9, s.h * 0.4);
      box(tr, yb, top, wd, B.wall, false); roofH(ex(tr, 0.5), top, top + s.roof, B.roofD, B.roof);
      if (an[1] - an[0] > 1 && an[3] - an[2] > 1) { box(an, yb, g + ah, wd, B.wall, false); roofG(ex(an, 0.4), g + ah - 0.1, g + ah + 2.2, ax, B.roofD, B.roof, B.wall, nb, 0.4); if (L) for (let sd = 0; sd < 4; sd++) wins(B, an, sd, L, 0.9, 1.6, 3.6, [g + 2.2], -9); }
      if (L) { for (const y of [top, top - 6.5]) box(ex(tr, 0.18), y - 0.35, y, CREAM, CREAM, false, CREAM); for (let sd = 0; sd < 4; sd++) arch(tr, sd, tw / 2, tw * 0.34, top - 5.3, top - 2.6, 0.06, L === 2 ? 6 : 0, DARKIN); }
    } else { // 劇場舞台：舞台背牆（三門、壁柱、簷口、壁龕）
      box(r, yb, top, mul(B.wall, 0.9), B.wall, STONE);
      if (L) {
        box(ex(r, 0.15), top - 0.4, top, CREAM, CREAM, false, CREAM);
        for (const t of [0.2, 0.5, 0.8]) arch(r, side, fl * t, t === 0.5 ? 3 : 2.2, g - 0.3, g + (t === 0.5 ? 3 : 2.4), 0.06, L === 2 ? 6 : 0, DARKIN);
        for (const t of [0.06, 0.35, 0.65, 0.94]) pan(r, side, fl * t - 0.3, fl * t + 0.3, g, top - 0.4, 0.12, CREAM);
        if (L === 2) for (const t of [0.2, 0.8]) pan(r, side, fl * t - 0.5, fl * t + 0.5, g + 4.4, g + 5.7, 0.05, GLASS, GLASS2);
        wins(B, r, side ^ 1, L, 1, 1.4, 4, [g + 2.5], -9);
      }
    }
  }

  // ---------------------------------------------------------------- 建築清單（住宅＝整合端選定的 id；舖面與指定建築恆定）
  const m13 = new Set(o.m13), sel = new Set(o.ids), IND = /^(ware|work|craft)/, list = [], P2 = M10.prom(2);
  // M14（o.art ≥ 14，可回退的暫定方案；未帶 art 時以下三張表完全不用）：
  // CIV14＝雙核心與公共建築各自的牆色／瓦色（遠看可分辨）；LOOK14＝小型指定店鋪改用舖面外觀、修復坊改用工坊外觀（統計類別不變）；
  // 住宅依街區調整粉彩比例（主街兩側素雅、工坊與倉庫一帶偏暖、左側住宅區粉彩較多），洞內牆色略偏冷白、亮燈窗比例提高。
  const ART = +o.art >= 14 ? +o.art : 0;
  const CIV14 = { guild: ['#dcc79c', '#9c4a34'], hall: ['#f1e8d4', '#b9623a'], chapel: ['#f5efe3', '#c47a52'], bath: ['#e6d2aa', '#c98a5c'], library: ['#dfe4dc', '#7f9c8c'], institute: ['#d8dfe2', '#7f93a3'], vault: ['#d2cab8', '#8a6a58'], stage: ['#ead9b6', null], belfry: ['#efe3c6', '#a8553a'] };
  const LOOK14 = { rubbing: 'shop', antique: 'shop', inn2: 'shop', inn: 'shop', gear: 'shop', tavern: 'shop', restore: 'ind' }, COOL = C('#e4e6e6'), WARMW = C('#ecc58f');
  const N31 = L25 && M10.PLAN && M10.PLAN.n31 ? M10.PLAN.n31 : null, SLATE = ['#8f8a80', '#7f8284', '#9a9080'].map(C); // M31（near=0 關閉）：每棟的行業、隱藏小店、石板頂由 m31-plan 決定
  const OUT32 = { house: 0, shop: 0, named: 0 }; let LM32 = null; if (L25 && api.stone30 && M10.PLAN && M10.PLAN.m32) { const L = await import('./m32-land.js'); try { const { band31 } = await import('./m31-flag.js'); LM32 = L.land32(T, api, M10.PLAN.m32, o.mats, await api.stone30, band31(api.query, matchMedia('(pointer: coarse)').matches)); api.land32 = LM32; } catch (e) { LM32 = null; M10.PLAN.m32.undo(); L.fallback32(e); } } // M32：失敗時帶 lm=0 重載
  for (const s of M10.SOL) {
    const cls = s.kind === 'house' ? (sel.has(s.id) ? 'house' : null) : s.kind === 'shop' ? 'shop' : s.kind === 'named' ? (s.id === 'belfry' ? 'belfry' : s.id === 'stage' ? 'stage' : IND.test(s.id) ? 'ind' : 'civic') : null;
    if (!cls) continue; if (LM32 && s.lot && s.lot.lm32) { OUT32[s.kind]++; continue; } // M32（lm=0 關閉）：這些地塊由 m32-land 畫，不放佔位也不放投影盒
    let h = 7;
    for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) % 99991;
    const rn = (k) => { const x = Math.sin(h * 1.3717 + k * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); }, pick = (a, k) => a[Math.floor(rn(k) * a.length) % a.length];
    const lot = s.lot || null, du = lot ? lot.w : s.u1 - s.u0, dv = lot ? lot.d : s.v1 - s.v0, uc = lot ? lot.c[0] : (s.u0 + s.u1) / 2, vc = lot ? lot.c[1] : (s.v0 + s.v1) / 2, cave = s.tier !== null;
    const side = lot ? 2 : s.id === 'guild' ? 3 : s.id === 'hall' ? 0 : s.id === 'stage' ? 1 : cls === 'shop' ? (uc < P2 ? 1 : 0) : cave ? 0 : du >= dv ? (nearest(LV, vc) > vc ? 3 : 2) : nearest(LU, uc) > uc ? 1 : 0;
    let wall = cls === 'house' ? (rn(1) < 0.68 ? pick(WALL_N, 2) : pick(WALL_P, 2)) : cls === 'shop' ? pick(WALL_S, 2) : cls === 'ind' ? pick(WALL_I, 2) : MARBLE, roof = mul(pick(ROOFS, 3), 0.9 + 0.2 * rn(4));
    let look = null, lit = 0.12;
    if (ART) {
      const civ = CIV14[s.id] || (lot && lot.civ); // lot.civ：M26 用途未定的重要建築，由配置給牆色與瓦色
      look = (s.kind === 'named' && LOOK14[s.id]) || (N31 && N31.get(s.id) && N31.get(s.id).hidden ? 'shop' : null); if (N31 && N31.get(s.id) && N31.get(s.id).slate) roof = mul(pick(SLATE, 3), 0.9 + 0.2 * rn(4));
      if (civ) { wall = C(civ[0]); if (civ[1]) roof = mul(C(civ[1]), 0.95 + 0.1 * rn(4)); }
      else if (look === 'shop') wall = pick(WALL_S, 2);
      else if (look === 'ind') wall = pick(WALL_I, 2);
      else if (cls === 'house' && !m13.has(s.id)) { // 街區配色：只改粉彩比例與冷暖偏移，色票仍是原本那幾組
        const pastel = cave ? 0.3 : Math.abs(vc) < 100 ? 0.18 : vc > 100 ? 0.42 : 0.5;
        wall = rn(1) < 1 - pastel ? pick(WALL_N, 2) : pick(WALL_P, 2);
        if (cave) wall = mixC(wall, COOL, 0.22); else if (vc > 100) wall = mixC(wall, WARMW, 0.16);
      }
      if (cave) { lit = 0.3; roof = mixC(roof, C('#8c6f5e'), 0.25); }
    }
    const wx = ox + ux * uc + vx * vc, wz = oz + uz * uc + vz * vc, X31 = N31 && N31.get(s.id);
    list.push({ s, cls, look, lit, rn, r: lot ? [-du / 2, du / 2, -dv / 2, dv / 2] : [s.u0, s.u1, s.v0, s.v1], mask: lot ? lot.mask : 0, g: s.g, top: s.g + s.h, side, cave, uc, vc, wall, roof, roofD: mul(roof, 0.8), trim: pick(TRIMS, 5), terrace: lot ? cls === 'house' && !!lot.terrace : cls === 'house' && cave && rn(11) < 0.4, hip: lot && lot.hip !== undefined ? lot.hip : rn(12) < 0.45, balc: rn(13) < 0.35, flat: lot && lot.flat !== undefined ? lot.flat : rn(6) < 0.5, ax: lot && lot.ridge ? (lot.ridge === 'u' ? 'u' : 'v') : null, join: lot && lot.snug ? lot.join : 0, snug: !!(lot && lot.snug), // M26：連棟的屋脊方向、平頂與否由配置指定
      m13: m13.has(s.id), rng: [null, null, null], near: false, im: null, d: 0, sph: new T.Sphere(new T.Vector3(wx, s.g + s.h / 2, wz), Math.hypot(du, dv, s.h + 6) / 2 + 1) });
    if (X31 && X31.hidden) Object.assign(list[list.length - 1], { terrace: false, flat: X31.flat }); if (X31) list[list.length - 1].join = X31.join; // M31：隱藏小店改用店舖外形；和鄰棟的山牆各自畫
  }
  let S30 = null; // M30 石紋（stone=0 關閉）：等貼圖算好才建屋；失敗就沿用舊石牆
  if (L25 && api.stone30) try { S30 = await api.stone30; const { skin30, soft30 } = await import('./m30-stone.js'), P = M10.PLAN, al = new Set(P && P.plain ? P.streets.filter((s) => s.alley).map((s) => s.name) : []), R = P && P.plain ? P.data.rich.r : null, tally = {}; for (const B of list) { const lot = B.s.lot, u = B.uc, v = B.vc, d = R ? Math.hypot(Math.max(R[0] - u, 0, u - R[1]), Math.max(R[2] - v, 0, v - R[3])) : 99; if ((B.look || B.cls) === 'shop') B.wall = soft30(B.wall); const k = B.k30 = skin30(B, { alley: B.cave || !!(lot && al.has(lot.st)), rich: d === 0, nearRich: d < 24, main: Math.abs(lot && lot.front ? lot.front[1] : v) }); if (!B.m13) { const n = `${B.cave ? '洞內' : '平原'}|${(B.look || B.cls)}|${k.mat}|${['01', '04', '07', '08'][k.st]}`; tally[n] = (tally[n] || 0) + 1; } } window.__m30 = { ...window.__m30, state: 'houses', S: S30.S, ms: S30.ms, tally }; } catch (e) { S30 = null; for (const B of list) B.k30 = null; window.__m30 = { state: 'fail', error: String(e && e.message ? e.message : e) }; console.warn('[M30] 石紋未啟用，沿用舊石牆', e); }
  const nRes = list.filter((B) => B.cls === 'house').length + OUT32.house, nShop = list.filter((B) => B.cls === 'shop').length + OUT32.shop, nNamed = list.length + OUT32.house + OUT32.shop + OUT32.named - nRes - nShop; // 棟數含 M32 接手的地塊，和白盒清單對得上

  // ---------------------------------------------------------------- 街廓（44 m 格；12 棟 M13 自成一塊，街景近景顯示時整塊不畫）
  const bmap = new Map();
  for (const B of list) { const col = B.m13 && PL ? (B.uc < 190 ? 0 : B.uc < 208 ? 1 : 2) : 0, key = B.m13 ? `m13${col}` : `${B.cave ? 'c' : 'o'}${Math.floor(B.uc / CELL)}_${Math.floor((B.vc + 440) / CELL)}`; let k = bmap.get(key); if (!k) bmap.set(key, (k = { list: [], m13: B.m13, col, cave: B.cave, t: 0, st: -1, oc: false, nn: 0, pf: -1, pn: 0, rng: [null, null, null] })); k.list.push(B); B.blk = k; }
  const blocks = [...bmap.values()], v3 = new T.Vector3();
  for (const k of blocks) { // 距離分級用的平面範圍；剔除用的包圍盒在近景 GLB 尺寸確定後才定（見 boundBlocks）
    k.u0 = k.v0 = 1e9; k.u1 = k.v1 = -1e9; k.y = 0;
    for (const B of k.list) { k.u0 = Math.min(k.u0, B.s.u0); k.u1 = Math.max(k.u1, B.s.u1); k.v0 = Math.min(k.v0, B.s.v0); k.v1 = Math.max(k.v1, B.s.v1); k.y += B.g / k.list.length; }
  }
  function boundBlocks(glbH) { // 城軸對齊包圍盒 bb＝[u0, u1, v0, v1, y0, y1]：四周含 EAVE 屋簷／遮陽棚餘量，高度含屋頂、角樓、煙囪與近景 GLB
    for (const k of blocks) {
      let y0 = 1e9, y1 = -1e9;
      for (const B of k.list) { y0 = Math.min(y0, B.g - 3.5); y1 = Math.max(y1, B.top + (B.s.roof || 0) + 4.5, B.im ? B.fy + glbH * 1.15 + 1 : -1e9); }
      const b = k.bb = [k.u0 - EAVE, k.u1 + EAVE, k.v0 - EAVE, k.v1 + EAVE, y0, y1], c = k.cn = new Float32Array(24), ua = (b[0] + b[1]) / 2, va = (b[2] + b[3]) / 2;
      let j = 0;
      for (let a = 0; a < 2; a++) for (let e = 2; e < 4; e++) for (let h = 4; h < 6; h++) { c[j++] = ox + ux * b[a] + vx * b[e]; c[j++] = b[h]; c[j++] = oz + uz * b[a] + vz * b[e]; }
      k.sph = new T.Sphere(new T.Vector3(ox + ux * ua + vx * va, (y0 + y1) / 2, oz + uz * ua + vz * va), Math.hypot(b[1] - b[0], b[3] - b[2], y1 - y0) / 2 + 0.5);
    }
  }

  // ---------------------------------------------------------------- 三級程序化合批（每級一個網格；索引依街廓狀態動態重組）
  const fill = new T.Vector3(0.2, 0.188, 0.168), mat = new T.MeshLambertMaterial({ name: 'm135-proc', vertexColors: true, side: T.DoubleSide });
  mat.onBeforeCompile = (sh) => { sh.uniforms.m135Fill = { value: fill }; sh.fragmentShader = `uniform vec3 m135Fill;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * m135Fill;')}`; };
  mat.customProgramCacheKey = () => 'm135fill';
  if (C23) { // M23：中景級看到 800 m 外時，貼牆 5–14 cm 的窗、門、線腳小於深度圖的一階（近裁面 0.4 m，600 m 處約 5 cm），會和牆面互搶。沿視線往鏡頭拉近千分之幾：畫面位置不變，只拉開深度
    const f0 = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { f0(sh, r); sh.vertexShader = `attribute vec2 aF;\nvarying float vC23g, vC23d;\n${sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvC23g = aF.y; vC23d = aF.x > 0.0 ? 0.34 * smoothstep(140.0, 520.0, length(mvPosition.xyz)) : 0.0;\n\tif (aF.x > 0.0) gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 - aF.x * 0.008 * smoothstep(40.0, 150.0, length(mvPosition.xyz))), 1.0);')}`; sh.fragmentShader = `varying float vC23g, vC23d;\n${sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.46, 0.39), vC23d * (1.0 - vC23g));')}`; /* 一兩個像素寬的深色窗在遠處略收對比，邊緣微動時不跳 */ };
    mat.customProgramCacheKey = () => 'm135fill23'; mat.userData.glow23 = 'vC23g';
  }
  const group = new T.Group(); group.name = 'm135-city';
  const geoOf = (A) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(A.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(A.c, 3)); if (C23 && A.f.length === (A.p.length / 3) * 2) g.setAttribute('aF', new T.Float32BufferAttribute(A.f, 2)); return g; };
  if (LM32) { group.add(LM32.group); for (const S of LM32.sites) { const L = S.L; S.k = { cave: false, bb: [L.u0 - 1, L.u1 + 1, L.v0 - 1, L.v1 + 1, S.gMin - 1, S.box[3] + 1] }; } } // k：洞口遮擋判斷用的包圍盒
  let H25 = null, NR = null, NM31 = null, P31 = null; const F31 = { ox, oz, ux, uz, vx, vz, FLIP }; // M25：網格與材質改由 m25-houses 產生；街廓、視錐與洞口遮擋的挑選沿用本檔
  if (N31) try { NM31 = await import('./m31-near.js'); P31 = NM31.prep31(api, list, F31); } catch (e) { P31 = null; M10.PLAN.off31(); window.__m31 = { state: 'fail', error: String(e && e.message ? e.message : e), stat: M10.PLAN.stat31 }; console.warn('[M31] 近景級與增建未啟用，沿用 m25 級', e); }
  if (L25) try { H25 = (await import('./m25-houses.js')).houses25({ T, list, blocks, frame: { ox, oz, ux, uz, vx, vz, FLIP }, src: S30 ? { ...o.mats, m30: S30 } : o.mats, n31: P31 && P31.opt }); group.add(H25.group); api.h25 = H25;
    if (P31) try { const { band31 } = await import('./m31-flag.js'); NR = NM31.near31(T, api, P31, H25, band31(api.query, matchMedia('(pointer: coarse)').matches)); if (NR) { group.add(NR.group); api.near31 = NR; } } catch (e) { NR = null; window.__m31 = { state: 'fail', error: String(e && e.message ? e.message : e), stat: M10.PLAN.stat31 }; console.warn('[M31] 近景級未啟用，沿用 m25 級', e); } /* M31 任何一步失敗都只少近景級 */ } catch (e) { H25 = null; api.L25 = false; DIST = PL ? DIST24 : DIST23; window.__m25 = { state: 'fail', error: String(e && e.message ? e.message : e) }; console.warn('[M25] 全程版建物未啟用，沿用原本的分級', e); } // 失敗就地退回，不必重載
  const tiers = H25 ? H25.tiers : [0, 1, 2].map((L) => {
    O = mk();
    for (const k of blocks) { const a = O.i.length; for (const B of k.list) { const s0 = O.i.length; setFrame(B.s.lot); gen(B, L); B.rng[L] = [s0, O.i.length - s0]; } k.rng[L] = [a, O.i.length]; }
    const geo = geoOf(O), master = Uint32Array.from(O.i), idx = new T.BufferAttribute(new Uint32Array(master.length), 1);
    idx.setUsage(T.DynamicDrawUsage); geo.setIndex(idx); geo.setDrawRange(0, 0);
    const mesh = new T.Mesh(geo, mat); mesh.name = `m135-lod${L}`; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; mesh.visible = false;
    group.add(mesh);
    return { geo, master, idx, mesh, n: 0, full: master.length / 3 };
  });
  { // 固定的陰影代理（12 棟 M13 由街景模組自己的代理負責）：只進陰影圖
    O = mk();
    for (const B of list) if (!B.m13) { setFrame(B.s.lot); box(ex(B.r, -0.05), B.g - 1, B.top + (B.terrace ? 0.8 : B.s.roof * 0.5), CREAM, CREAM, CREAM); }
    setFrame(null);
    const g = geoOf(O); g.setIndex(O.i); g.computeBoundingSphere();
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ name: 'm135-shadow', colorWrite: false, depthWrite: false })); m.name = 'm135-shadow'; m.castShadow = true; m.receiveShadow = false;
    group.add(m); tiers.shadow = O.i.length / 3;
  }
  O = null;

  // ---------------------------------------------------------------- 近景：M12 別墅 GLB（與 M13 同一個檔、同一組 PBR 材質）→ 依材質合併成 6 個 InstancedMesh
  const need = [...SETS, 'paint'], nmat = {};
  for (const k of need) { nmat[k] = o.mats && o.mats[`m13-${k}`]; if (!nmat[k]) throw new Error(`M13.5：找不到街景材質 m13-${k}`); }
  const gltf = await loadHouseGLB().catch((e) => { throw new Error(`M13.5 模型載入失敗：${e?.message || e}`); }); // 與 M13 同一次抓取＋解碼；以下只讀取，不改原 GLB 的頂點與材質
  const acc = {}, _m = new T.Matrix4(), WHITE = new T.Color(1, 1, 1), gb = new T.Box3();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((ob) => {
    if (!ob.isMesh) return;
    const g = ob.geometry, ms = Array.isArray(ob.material) ? ob.material : [ob.material];
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, total = I ? I.count : P.count, groups = ms.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (let k = 0; k < (ob.isInstancedMesh ? ob.count : 1); k++) {
      const M = ob.matrixWorld.clone();
      if (ob.isInstancedMesh) { ob.getMatrixAt(k, _m); M.multiply(_m); }
      const nm = new T.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0;
      for (const gr of groups) {
        const m = ms[gr.materialIndex] || ms[0], name = (m.name || '').trim(), set = SETS.includes(name), A = acc[set ? name : 'paint'] || (acc[set ? name : 'paint'] = { ...mk(), uv: [] }), map = new Map(), col = set || !m.color ? WHITE : m.color, e = Math.min(total, gr.start + gr.count), t3 = [0, 0, 0];
        for (let t = gr.start; t + 2 < e; t += 3) {
          for (let j = 0; j < 3; j++) {
            const vi = I ? I.getX(t + j) : t + j; let w = map.get(vi);
            if (w === undefined) {
              w = A.p.length / 3; map.set(vi, w);
              v3.fromBufferAttribute(P, vi).applyMatrix4(M); A.p.push(v3.x, v3.y, v3.z); gb.expandByPoint(v3);
              v3.fromBufferAttribute(N, vi).applyMatrix3(nm).normalize(); A.n.push(v3.x, v3.y, v3.z);
              A.c.push(col.r, col.g, col.b); A.uv.push(U && set ? U.getX(vi) : NaN, U && set ? U.getY(vi) : NaN);
            }
            t3[j] = w;
          }
          A.i.push(t3[0], flip ? t3[2] : t3[1], flip ? t3[1] : t3[2]);
        }
      }
    }
  });
  releaseHouseGLB(); // 兩邊都已各自烘成自己的陣列：放掉模組暫存（之後若再要會重新載入）
  if (gb.isEmpty() || !Number.isFinite(gb.min.x)) throw new Error('M13.5：corycion-house.glb 沒有可用的幾何');
  const gcx = (gb.min.x + gb.max.x) / 2, gcz = (gb.min.z + gb.max.z) / 2, SX = gb.max.x - gb.min.x, SZ = gb.max.z - gb.min.z, nearG = new T.Group(), NM = [];
  let glbTris = 0;
  nearG.name = 'm135-near';
  for (const [key, A] of Object.entries(acc)) {
    const tile = TILE[key] || 1;
    for (let i = 0, j = 0; i < A.p.length; i += 3, j += 2) {
      A.p[i] -= gcx; A.p[i + 1] -= gb.min.y; A.p[i + 2] -= gcz;
      if (Number.isNaN(A.uv[j])) { const axn = Math.abs(A.n[i]), ayn = Math.abs(A.n[i + 1]), azn = Math.abs(A.n[i + 2]); const uu = ayn >= axn && ayn >= azn ? [A.p[i], A.p[i + 2]] : axn >= azn ? [A.p[i + 2], -A.p[i + 1]] : [A.p[i], -A.p[i + 1]]; A.uv[j] = uu[0] / tile; A.uv[j + 1] = uu[1] / tile; }
    }
    const g = geoOf(A); g.setAttribute('uv', new T.Float32BufferAttribute(A.uv, 2)); g.setIndex(A.i);
    const im = new T.InstancedMesh(g, nmat[key], CAPMAX); im.name = `m135-near-${key}`; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; im.visible = false;
    for (let i = 0; i < CAPMAX; i++) { im.setMatrixAt(i, _m.identity()); im.setColorAt(i, WHITE); }
    nearG.add(im); NM.push({ im, key }); glbTris += A.i.length / 3;
  }
  group.add(nearG);
  for (const B of list) { // 可用 GLB 的住宅：坡頂、基地比例合適、非 M13；門面朝向與程序化版本相同
    if (B.cls !== 'house' || B.m13 || B.terrace) continue;
    const s = B.s, lot = s.lot, nu = B.side < 2, W = lot ? lot.w : nu ? s.v1 - s.v0 : s.u1 - s.u0, Dp = lot ? lot.d : nu ? s.u1 - s.u0 : s.v1 - s.v0; if (lot && s.h > 7.4) continue; // 近景模型是兩層樓
    if (W / SX < 0.62 || W / SX > 1.5 || Dp / SZ < 0.62 || Dp / SZ > 1.5) continue;
    const fu = lot ? lot.out[0] : B.side === 0 ? -1 : B.side === 1 ? 1 : 0, fv = lot ? lot.out[1] : B.side === 2 ? -1 : B.side === 3 ? 1 : 0, sx = clamp(W / SX, 0.7, 1.35) * (FLIP ? -1 : 1), sz = clamp(Dp / SZ, 0.7, 1.35), sy = clamp(Math.sqrt(Math.abs(sx) * sz), 0.9, 1.15);
    const fy = B.cave ? s.g + 0.02 : Math.min(cityFloor(s.u0), cityFloor(s.u1)) + 0.05, c = B.sph.center;
    B.im = new T.Matrix4().set((ux * fv - vx * fu) * sx, 0, (ux * fu + vx * fv) * sz, c.x, 0, sy, 0, fy, (uz * fv - vz * fu) * sx, 0, (uz * fu + vz * fv) * sz, c.z, 0, 0, 0, 1); B.fy = fy;
    B.tint = new T.Color(Math.min(1.6, B.wall.r / PLASTER_T.r), Math.min(1.6, B.wall.g / PLASTER_T.g), Math.min(1.6, B.wall.b / PLASTER_T.b));
    B.rt = new T.Color(Math.min(1.4, B.roof.r / ROOF_T.r), Math.min(1.4, B.roof.g / ROOF_T.g), Math.min(1.4, B.roof.b / ROOF_T.b));
  }
  const glbOK = list.filter((B) => B.im).length, capFix = o.near != null && o.near !== '' && Number.isFinite(+o.near) ? clamp(Math.round(+o.near), 0, CAPMAX) : null;
  boundBlocks(gb.max.y - gb.min.y);

  // ---------------------------------------------------------------- 洞口遮擋（保守）：依據＝W2 的洞口拱（CAVE.u0、caveHW、caveCeil）與岩額頂緣 frontTop，
  // 與 M10.los／W2.throughArch 同一套「拱外、岩額頂緣以下＝實心岩體」模型。開口取不含岩唇下垂的完整拱再外擴 MG（只會放寬可見範圍）；
  // 岩面實際位置前後有起伏，所以用 u0 與 u0＋18 兩個平面的投影聯集；|v| 超過 VS（兩翼岩面後退處）或高於 YS（接近岩額頂緣）一律不判。
  const MOUTH = (() => {
    const need = ['caveHW', 'caveCeil', 'caveApex', 'caveBase', 'frontTop'];
    if (!W2.CAVE || !Number.isFinite(W2.CAVE.u0) || need.some((f) => typeof W2[f] !== 'function') || typeof M10.groundUV !== 'function') return null;
    const PA = W2.CAVE.u0, PB = PA + 18, MG = 8, VS = 270, hw = Math.max(W2.caveHW(PA), W2.caveHW(PB)) + MG;
    let top = 1e9;
    for (let v = -VS; v <= VS; v += 2) top = Math.min(top, W2.frontTop(v));
    const M = { PA, PB, MG, VS, hw, base: Math.min(W2.caveBase(PA), W2.caveBase(PB)), apex: Math.max(W2.caveApex(PA), W2.caveApex(PB)), YS: top - 15 };
    return Object.values(M).every(Number.isFinite) && hw + 10 < VS && M.apex > M.base ? M : null; // 資料不合理就整個停用
  })();
  const EYE = api.M8 && api.M8.WALK && Number.isFinite(api.M8.WALK.eye) ? api.M8.WALK.eye : 1.7;
  function camSide(u, v, y) { // −1＝確定在洞外開闊處、+1＝確定在洞腹空間內、0＝不確定（洞口帶、貼壁、可能在岩體內）→ 不做洞口遮擋
    if (!MOUTH || !Number.isFinite(u + v + y)) return 0;
    const gy = M10.groundUV(u, v);
    if (!(y > gy + 0.3)) return 0;
    if (u < MOUTH.PA - (Math.abs(y - gy - EYE) < 3 ? 6 : 45)) return -1; // 步行眼高：洞口平面前 6 m；飛行：退到岩唇前凸範圍之外
    return u > MOUTH.PB + 6 && Math.abs(v) < W2.caveHW(u) - 4 && y < W2.caveCeil(u, v) - 4 ? 1 : 0;
  }
  function mouthHides(k, side, u, v, y) { // 整個街廓包圍盒（八角）經兩個洞口平面的投影範圍都在開口之外才算被擋
    const b = k.bb, M = MOUTH;
    if (side < 0 ? !(k.cave && b[0] > M.PB + 1) : !(!k.cave && b[1] < M.PA - 1)) return false; // 只處理確定在洞口另一側的街廓（洞口前庭一列永遠保留）
    let va = 1e9, vb = -1e9, ya = 1e9, yb = -1e9;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const t = ((j ? M.PB : M.PA) - u) / (b[i] - u), p = v + (b[2] - v) * t, q = v + (b[3] - v) * t, r = y + (b[4] - y) * t, s = y + (b[5] - y) * t;
      va = Math.min(va, p, q); vb = Math.max(vb, p, q); ya = Math.min(ya, r, s); yb = Math.max(yb, r, s);
    }
    if (!(va > -M.VS && vb < M.VS && yb < M.YS)) return false; // 超出確定實心的岩額範圍（含 NaN）：保留
    const a = Math.abs(va > 0 ? va : vb < 0 ? vb : 0) / M.hw; // 投影範圍內最靠拱心的 v：拱在此最高
    return a >= 1 || ya > M.base + (M.apex - M.base) * Math.sqrt(1 - a * a) + M.MG;
  }

  // ---------------------------------------------------------------- 每幀：街廓距離分級（含遲滯）＋視錐＋洞口遮擋；只有狀態改變才重組索引與實例
  const cam = new T.PerspectiveCamera(), fr = new T.Frustum(), pm = new T.Matrix4(), cand = [], cur = [], dirty = [true, true, true], byD = (a, b) => a.d - b.d;
  const stats = { res: nRes, shops: nShop, named: nNamed, m13: 0, near: 0, mid: 0, low: 0, far: 0, proxy: [0, 0, 0], tris: 0, cap: 0, glbTris, glbOK, street: false, occ: 0, mouth: MOUTH ? 'on' : 'off' };
  let frame = 0, farCity = false; const blk31 = new Map(); if (NR) for (const B of list) blk31.set(B.s.id, B); const hid31 = (N) => blk31.get(N.id).blk.oc; // 洞口遮擋擋住的街廓，近景級也不送
  function inView(k) { // 球（快篩）→ 城軸對齊包圍盒八角對視錐六面：八角全在某一面之外才剔除
    if (!fr.intersectsSphere(k.sph)) return false;
    const c = k.cn, P = fr.planes;
    for (let i = 0; i < 6; i++) {
      const n = P[i].normal, w = P[i].constant; let j = 0;
      while (j < 24 && n.x * c[j] + n.y * c[j + 1] + n.z * c[j + 2] + w < 0) j += 3;
      if (j === 24) return false;
    }
    return true;
  }
  function slot(i) { const B = cur[i]; for (const { im, key } of NM) { im.setMatrixAt(i, B.im); im.setColorAt(i, key === 'plaster' ? B.tint : key === 'roof' ? B.rt : WHITE); } }
  function compose(L) {
    const g = tiers[L], arr = g.idx.array; let n = 0;
    for (const k of blocks) if (k.st === L) {
      if (L === 2 && k.nn) { for (const B of k.list) if (!B.near) { const q = B.rng[2]; arr.set(g.master.subarray(q[0], q[0] + q[1]), n); n += q[1]; } } else { const q = k.rng[L]; arr.set(g.master.subarray(q[0], q[1]), n); n += q[1] - q[0]; } // 沒有近景實例的街廓整段複製
    }
    g.n = n; g.geo.setDrawRange(0, n); g.mesh.visible = n > 0;
    if (!n) return;
    if (g.idx.addUpdateRange) { g.idx.clearUpdateRanges(); g.idx.addUpdateRange(0, n); } else if (g.idx.updateRange) { g.idx.updateRange.offset = 0; g.idx.updateRange.count = n; }
    g.idx.needsUpdate = true;
  }
  function update(u, v, p, streetOn, mask = streetOn ? 7 : 0) { // mask：工坊街哪幾列已由街景高細節顯示
    cam.position.set(p.x, p.y, -p.n); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(pm.multiplyMatrices(api.camera.projectionMatrix, cam.matrixWorldInverse));
    const cd = Math.hypot(Math.max(0 - u, 0, u - 250), Math.max(-250 - v, 0, v - 250)); const wasFar = farCity; farCity = cd > (farCity ? 430 : 460); if (C23 && farCity !== wasFar && group.userData.onFar) group.userData.onFar(farCity); // M23：離城牆 460 m 外（初見點約 318 m；更早的路段看不到城）用低景級，不把面數花在被山擋住的城上
    const ks = streetOn ? 0.8 : 1, dM = C23 && farCity ? 0 : DIST.mid * ks, dL = PL && farCity ? 0 : DIST.low * ks, side = camSide(u, v, p.y), cap = H25 ? 0 : capFix ?? clamp(Math.floor((streetOn ? (PL ? 33e3 : 100e3) : PL ? (u > 244 ? 70e3 : 135e3) : 300e3) / glbTris), 1, CAPMAX);
    let any = false; const gone = PL && M10.unseen(p.x, p.n, p.y);
    for (const k of blocks) {
      const d = Math.hypot(Math.max(k.u0 - u, 0, u - k.u1), Math.max(k.v0 - v, 0, v - k.v1), Math.max(0, Math.abs(p.y - k.y) - 12));
      k.t = d < (k.t === 2 ? dM + 10 : dM) ? 2 : d < (k.t >= 1 ? dL + 15 : dL) ? 1 : 0;
      const vis = !(k.m13 && (mask >> k.col) & 1) && inView(k), oc = vis && side !== 0 && mouthHides(k, side, u, v, p.y), st = vis && !oc && !gone ? k.t : 3;
      if (oc !== k.oc) { k.oc = oc; any = true; }
      if (st !== k.st) { if (k.st >= 0 && k.st < 3) dirty[k.st] = true; if (st < 3) dirty[st] = true; k.st = st; any = true; }
    }
    // 近景名額：只從目前提交的中景街廓取候選，由近到遠分配；單一街廓最多佔六成（至少 2），其餘留給相鄰街廓
    cand.length = 0;
    if (cap > 0) for (const k of blocks) if (k.st === 2) for (const B of k.list) if (B.im) { B.d = Math.hypot(B.sph.center.x - p.x, B.sph.center.z + p.n); if (B.d < (B.near ? DIST.near + 8 : DIST.near) && fr.intersectsSphere(B.sph)) cand.push(B); }
    cand.sort(byD);
    frame++;
    const zq = Math.max(2, Math.ceil(cap * 0.6));
    let take = 0, ch = false;
    for (const B of cand) { const k = B.blk; if (k.pf !== frame) { k.pf = frame; k.pn = 0; } if (take < cap && k.pn < zq) { k.pn++; take++; B.want = frame; } }
    for (let i = cur.length - 1; i >= 0; i--) { // 回收：離開名額（含整個街廓被剔除或降級）的格位由最後一格補上，只改寫那一格
      const B = cur[i];
      if (B.want === frame) continue;
      B.near = false; B.blk.nn--;
      const last = cur.pop();
      if (last !== B) { cur[i] = last; slot(i); }
      ch = true;
    }
    for (const B of cand) if (B.want === frame && !B.near) { B.near = true; B.blk.nn++; cur.push(B); slot(cur.length - 1); ch = true; } // 新進者接在尾端
    if (ch) {
      for (const { im } of NM) { im.count = cur.length; im.visible = cur.length > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
      dirty[2] = true; any = true;
    }
    for (let L = 0; L < 3; L++) if (dirty[L]) { compose(L); dirty[L] = false; }
    if (LM32) { cam.projectionMatrix.copy(api.camera.projectionMatrix); LM32.update(cam, gone, side === 0 ? null : (S) => mouthHides(S.k, side, u, v, p.y)); }
    if (NR) try { cam.projectionMatrix.copy(api.camera.projectionMatrix); /* 這台輔助相機原本用預設投影（視角窄），畫面兩側的小件會被誤判在視野外；near=0 時維持原樣 */ NR.update(cam, hid31); } catch (e) { NR.disable(e); NR = null; }
    if (H25) H25.near(cam, p.yaw, p.pitch);
    if (any || stats.street !== streetOn || stats.cap !== cap) { // 統計只在變動時重算（HUD 與量測直接讀 stats）；各級數字＝提交繪製的棟數，不是像素可見
      const c = [0, 0, 0], x = [0, 0, 0]; let occ = 0;
      for (const k of blocks) { if (k.oc) occ += k.list.length; if (k.st < 3) for (const B of k.list) if (!B.near) (B.cls === 'house' ? c : x)[k.st]++; }
      Object.assign(stats, { m13: streetOn ? o.m13.length : 0, near: cur.length, mid: c[2], low: c[1], far: c[0], proxy: x, cap, street: streetOn, occ, tris: Math.round((tiers[0].n + tiers[1].n + tiers[2].n) / 3 + cur.length * glbTris + tiers.shadow) });
    }
  }
  return { group, update, stats, cam, fr, label: `全城壓力測試：住宅 ${nRes} 棟（含 M13 ${o.m13.length} 棟；可用近景 GLB ${glbOK} 棟）＋壓力測試門面代理 ${nShop + nNamed} 棟（舖面 ${nShop}、指定建築 ${nNamed}；無室內、無新增碰撞）` };
}
