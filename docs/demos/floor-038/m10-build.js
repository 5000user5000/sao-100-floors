// AI-assisted（Claude Code）· 第 38 層 M10／M11 白盒量體（由 m8-explore 進入實景時建一次）。
// 兩個合批網格：m10-town（外城與洞內城量體、洞內樓板與擋牆、階梯、洞頂內殼、洞頂外蓋、引水道、M11 路旁占位）與 m10-water（引水道水面、小瀑）。
// 平面與高度全部取自 m10-world／m11-world（與步行碰撞同一份資料）；只有頂點色，沒有貼圖與正式美術。
import * as M11 from './m11-world.js';
import { city23 } from './m23-flag.js';

export function buildTown(api, o = {}) { // o.swap（M13，選用）：這些 id 的住宅量體另成 m10-town-swap 網格，街景美術就緒後可整個隱藏；未給時與原本完全相同
  const { M8, M10, W1, W2, structures: S } = api, { fromC: f, cityFloor, caveHW, caveBase, caveApex } = W2, { lerp, rnd } = W1;
  const b = api.builder(), wb = api.builder(), fs = (v, u) => f(u, v), P = (u, v, y) => b.P(...f(u, v), y), WP = (p, y) => wb.P(p[0], p[1], y);
  const mixc = (a, c, t) => [lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t)], pick = (arr, t) => arr[Math.min(arr.length - 1, Math.floor(t * arr.length))];
  const WALLS = [[0.86, 0.82, 0.72], [0.82, 0.77, 0.66], [0.84, 0.74, 0.58], [0.78, 0.72, 0.62]], ROOFS = [[0.70, 0.40, 0.28], [0.76, 0.50, 0.30], [0.62, 0.36, 0.26], [0.74, 0.58, 0.38]];
  const STONE = [0.74, 0.70, 0.60], STONE2 = [0.62, 0.58, 0.50], ROCK = [0.60, 0.52, 0.42], ROCK2 = [0.50, 0.45, 0.38], PAVE = [0.80, 0.76, 0.64], PAVE2 = [0.72, 0.68, 0.57], NAMEDC = [0.90, 0.87, 0.78];
  const GREEN = [0.24, 0.38, 0.22], GREEN2 = [0.30, 0.46, 0.26], LAWN = [0.42, 0.56, 0.32], BARK = [0.36, 0.27, 0.2], CAVE_IN = [0.36, 0.40, 0.47], WOOD = [0.52, 0.40, 0.27], WAT = [0.2, 0.55, 0.6], FALL = [0.80, 0.90, 0.92], DARK = [0.16, 0.13, 0.11];
  const tree = (x, n, g, h, cr) => { b.prism(x, n, 0.45, g - 1, g + h * 0.4, 6, BARK); b.prism(x, n, cr, g + h * 0.35, g + h * 0.8, 7, GREEN); b.prism(x, n, cr * 0.6, g + h * 0.8, g + h, 7, GREEN2); };
  const stat = {}, sb = o.swap ? api.builder() : null;

  const c23 = !!(api.query && city23(api.query) && api.query.get('n15') !== 'rock'), PL = M10.PLAN || null; // PL：M24 城內配置（plan24 開啟時）
  let plan = null; if (PL) { try { plan = api.m24 = api.M24.buildMeshes(api); } catch (e) { api.planFail(e); throw e; } }
  // ---- 量體（建築、院落、攤棚、岩肩、墩、樹）
  for (const s of M10.SOL) {
    const y0 = s.g - 2.5, y1 = s.g + s.h, along = s.v1 - s.v0 > s.u1 - s.u0;
    if (s.lot) { // M24：可轉向的建物，局部框 a 沿正面、b 背向街道
      const L = s.lot, fl = (a, d) => f(L.c[0] + L.t[0] * a - L.t[1] * d, L.c[1] + L.t[1] * a + L.t[0] * d), hb = sb && o.swap.has(s.id) ? sb : b, roof = pick(ROOFS, (s.tone * 7) % 1), w = L.w / 2, d = L.d / 2;
      hb.box(fl, -w, w, -d, d, y0, y1, s.kind === 'named' ? NAMEDC : pick(WALLS, s.tone), roof); if (s.roof && !L.terrace) { if (L.w >= L.d) hb.gable(fl, -w - 0.25, w + 0.25, -d - 0.3, d + 0.3, y1, y1 + s.roof, roof); else hb.gable((a, e) => fl(e, a), -d - 0.3, d + 0.3, -w - 0.25, w + 0.25, y1, y1 + s.roof, roof); } continue;
    }
    if (s.kind === 'tree' && c23) continue; // M23：樹由 M14 的樹冠件表示，白盒錐體會從樹冠裡戳出來
    if (s.kind === 'tree') { const p = f((s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2); tree(p[0], p[1], s.g, s.h, 3 + 1.2 * s.tone); continue; }
    if (s.kind === 'pier') { b.box(f, s.u0, s.u1, s.v0, s.v1, s.g - 2, y1, STONE2); continue; }
    if (s.kind === 'rock' && c23) continue; // M23：岩肩由 M14／M23 的岩體包覆，方盒角會從不規則岩體露出來（碰撞照舊）
    if (s.kind === 'rock') { b.box(f, s.u0, s.u1, s.v0, s.v1, y0, s.g + s.h * 0.7, ROCK); b.box(f, lerp(s.u0, s.u1, 0.3), s.u1, lerp(s.v0, s.v1, 0.2), lerp(s.v0, s.v1, 0.75), s.g + s.h * 0.7, y1, ROCK2); continue; }
    if (s.kind === 'yard') { b.box(f, s.u0, s.u1, s.v0, s.v1, y0, y1, STONE, LAWN); continue; }
    if (s.kind === 'stall') { b.box(f, s.u0 + 0.7, s.u1 - 0.7, s.v0 + 0.7, s.v1 - 0.7, y0, y1 - 0.5, WOOD); b.box(f, s.u0, s.u1, s.v0, s.v1, y1 - 0.5, y1, pick(ROOFS, s.tone)); continue; }
    const wall = s.kind === 'named' ? NAMEDC : pick(WALLS, s.tone), roof = pick(ROOFS, (s.tone * 7) % 1);
    const hb = sb && o.swap.has(s.id) ? sb : b;
    hb.box(f, s.u0, s.u1, s.v0, s.v1, y0, y1, wall, roof);
    if (s.roof) { if (along) hb.gable(fs, s.v0 - 0.4, s.v1 + 0.4, s.u0 - 0.4, s.u1 + 0.4, y1, y1 + s.roof, roof); else hb.gable(f, s.u0 - 0.4, s.u1 + 0.4, s.v0 - 0.4, s.v1 + 0.4, y1, y1 + s.roof, roof); }
    if (s.id === 'guild') b.box(f, 95, 103, s.v1, s.v1 + 0.3, s.g, s.g + 5.5, DARK); // 公會門位（朝中央廣場；只標位置，不可進入）
    if (s.id === 'hall') b.box(f, s.u0 - 0.3, s.u0, 30, 38, s.g, s.g + 6, DARK); // 市政廳門位（朝前庭）
  }
  if (!PL) { const T = M10.THEATER, g = cityFloor(T.u + 14), fp = (r, a) => f(T.u + r * Math.cos(a), T.v + r * Math.sin(a)); // 劇場半圓階座（三階）
    for (const [r0, r1, h] of [[T.r0, 16, 2.5], [16, 21.5, 5.2], [21.5, T.r1, T.h]]) for (let i = 0; i < 10; i++) b.box(fp, r0, r1, -Math.PI / 2 + (i * Math.PI) / 10, -Math.PI / 2 + ((i + 1) * Math.PI) / 10, g - 3, g + h, i % 2 ? STONE : PAVE); }
  stat.bld = b.tris();

  // ---- 外城鋪面（貼著 cityFloor 的折面：u 70、240 為坡度轉折）
  const paved = (u0, u1, v0, v1, col, lift = 0.25) => {
    const cuts = [u0, ...[70, 240].filter((c) => c > u0 && c < u1), u1];
    for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], c = cuts[i]; b.quad(P(a, v0, cityFloor(a) + lift), P(c, v0, cityFloor(c) + lift), P(c, v1, cityFloor(c) + lift), P(a, v1, cityFloor(a) + lift), col); }
  };
  if (!PL) for (const o of M10.OPEN) {
    if (['入城廣場', '中央廣場', '市場', '市政廳前庭', '禮拜堂庭院', '集散場'].includes(o[4])) paved(o[0], o[1], o[2], o[3], PAVE);
    else if (o[4] === '公園') paved(o[0], o[1], o[2], o[3], LAWN);
    else if (o[4] === '主街') paved(126, 232, o[2], o[3], PAVE2, 0.2);
  }

  // ---- 遮罩範圍內的樓板：洞口前 18 m（外城地面延伸）、洞內前庭、七層階地與擋牆
  if (!PL) paved(232, M10.U0, -226, 226, PAVE2, 0);
  if (plan && !sb) for (const [key, g] of Object.entries(plan.geo.buckets)) if (!key.includes('|')) for (let i = 0; i < g.i.length; i += 3) { const v = (j) => { const k = g.i[i + j] * 3; return [g.p[k], g.p[k + 1], g.p[k + 2]]; }, k = g.i[i] * 3, t = key === 'ground' ? PAVE : key === 'stone' ? STONE : WALLS[0]; b.tri(v(0), v(1), v(2), key === 'paint' || key === 'glow' ? [g.c[k], g.c[k + 1], g.c[k + 2]] : t); } // ?qa=8／10：沒有街景替換網格時，新平台併進白盒，網格射線才量得到
  if (!PL) for (let k = -1; k < M10.TN; k++) {
    const ua = k < 0 ? M10.U0 : M10.tierFront(k), ub = k < 0 ? M10.TU : k === M10.TN - 1 ? 528 : ua + M10.TD, w = caveHW(ua) + 6, y = M10.tierY(k);
    b.quad(P(ua, -w, y), P(ub, -w, y), P(ub, w, y), P(ua, w, y), k < 0 ? PAVE2 : k % 2 ? PAVE : mixc(PAVE, STONE2, 0.35));
    if (k >= 0) b.quad(P(ua, -w, M10.tierY(k - 1)), P(ua, w, M10.tierY(k - 1)), P(ua, w, y), P(ua, -w, y), mixc(ROCK, STONE, 0.4 + 0.2 * (k % 2))); // 擋牆
  }
  // 階梯：平滑步行坡面（碰撞）＋階狀輪廓（量體，每階 0.5 m）
  if (!PL) for (const r of M10.RAMPS) {
    const base = M10.tierY(r.k);
    if (r.kind === 'land') { b.box(f, r.u0, r.u1, r.v0, r.v1, base, r.ya, STONE); continue; }
    for (let i = 0; i < 28; i++) {
      const t0 = i / 28, t1 = (i + 1) / 28, y = lerp(r.ya, r.yb, (i + 0.5) / 28), col = i % 2 ? STONE : STONE2;
      if (r.ax === 'u') b.box(f, lerp(r.u0, r.u1, t0), lerp(r.u0, r.u1, t1), r.v0, r.v1, base, y, col); else b.box(f, r.u0, r.u1, lerp(r.v0, r.v1, t0), lerp(r.v0, r.v1, t1), base, y, col);
    }
  }
  stat.floor = b.tris() - stat.bld;

  // ---- 洞頂內殼（M2 的半橢圓拱；拱腳落在樓板之下，洞底與洞壁不透天）
  { const NS = 22, us = [];
    for (let u = M10.U0; u <= 510; u += 10) us.push(u);
    us.push(516, 520);
    const ring = (u) => { const hw = caveHW(u), y0 = caveBase(u), y1 = caveApex(u), out = []; for (let j = 0; j <= NS; j++) { const a = (Math.PI * j) / NS; out.push(P(u, -hw * Math.cos(a), PL && !c23 && (j === 0 || j === NS) ? 24 : y0 + (y1 - y0) * Math.sin(a))); } return out; }; // M24：平台比舊階地低，拱腳往下延伸到洞口地面以下
    let prev = null;
    for (const u of us) { const cur = ring(u); if (prev) for (let j = 0; j < NS; j++) b.quad(prev[j], prev[j + 1], cur[j + 1], cur[j], mixc(CAVE_IN, ROCK2, 0.25 * rnd(u, j))); prev = cur; }
    const c = P(521, 0, (caveBase(520) + caveApex(520)) / 2);
    for (let j = 0; j < NS; j++) b.tri(prev[j], prev[j + 1], c, CAVE_IN); }
  // ---- 洞頂外蓋：遮罩挖掉的山體頂面（封頂地形同式、同配色），洞口 95 m 內由既有岩簷板蓋住
  { const CS = 12, sy = (u, v) => M8.sealedY(...f(u, v)) - 0.1;
    for (let u = 334; u < 546; u += CS) for (let v = -252; v < 252; v += CS) {
      let on = false;
      for (let a = -6; a <= 18 && !on; a += 12) for (let c = -6; c <= 18 && !on; c += 12) on = M10.maskIn(u + a, v + c);
      if (!on) continue;
      const p = f(u + CS / 2, v + CS / 2), h = sy(u + CS / 2, v + CS / 2), col = api.colorAt(p[0], p[1], h, (M8.sealedY(p[0] + 6, p[1]) - M8.sealedY(p[0] - 6, p[1])) / 12, (M8.sealedY(p[0], p[1] + 6) - M8.sealedY(p[0], p[1] - 6)) / 12);
      b.quad(P(u, v, sy(u, v)), P(u + CS, v, sy(u + CS, v)), P(u + CS, v + CS, sy(u + CS, v + CS)), P(u, v + CS, sy(u, v + CS)), col);
    } }
  stat.shell = b.tris() - stat.bld - stat.floor;

  // ---- 引水道（架空水槽＋墩已在量體清單）、岩壁小瀑、水池落水
  { const A = M10.AQ, noAq = !!(PL && PL.plain); // M26：平原沒有高架引水道
    if (!noAq) for (let i = 1; i < A.pts.length; i++) {
      const a = A.pts[i - 1], c = A.pts[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.ceil(L / 8), du = (c[0] - a[0]) / L, dv = (c[1] - a[1]) / L, fl = (s, d) => f(a[0] + du * s - dv * d, a[1] + dv * s + du * d);
      for (let j = 0; j < k; j++) {
        const s0 = (L * j) / k, s1 = (L * (j + 1)) / k, y = lerp(a[2], c[2], (j + 0.5) / k);
        if (!c23) b.box(fl, s0, s1, -A.hw, A.hw, y - 0.9, y, STONE); // M23 的水槽有槽底與槽壁，實心方塊會蓋住水面
        wb.quad(WP(fl(s0, -0.6), y + 0.06), WP(fl(s1, -0.6), y + 0.06), WP(fl(s1, 0.6), y + 0.06), WP(fl(s0, 0.6), y + 0.06), WAT);
      }
    }
    const top = A.pts[0], end = A.pts[A.pts.length - 1], py = cityFloor(36) + 0.6;
    wb.quad(WP(f(249.4, top[1] - 1.2), 92), WP(f(249.4, top[1] + 1.2), 92), WP(f(top[0] + 0.5, top[1] + 1.2), top[2] + 0.1), WP(f(top[0] + 0.5, top[1] - 1.2), top[2] + 0.1), FALL); // 岩壁小瀑
    if (!noAq) wb.quad(WP(f(end[0] - 0.6, end[1]), end[2]), WP(f(end[0] + 0.6, end[1]), end[2]), WP(f(end[0] + 0.6, end[1] + 2.4), py), WP(f(end[0] - 0.6, end[1] + 2.4), py), FALL); } // 落入水池

  // ---- M11 路旁占位：短林帶、山肩、岩簷（岩壁＋頂板，谷側敞開）
  if (!c23) for (const t of M11.TREES) tree(t.x, t.n, t.y, t.h, t.cr);
  { const E = M11.EAVE, lo = Math.min(-E.out * E.side, E.wall1 * E.side), hi = Math.max(-E.out * E.side, E.wall1 * E.side), w0 = Math.min(E.wall0 * E.side, E.wall1 * E.side), w1 = Math.max(E.wall0 * E.side, E.wall1 * E.side);
    const r21e = !!(api.query && api.query.get('road') === '21'); // road=21：岩簷外觀改由 m21-build 以岩塊重建（碰撞與淨空仍在 M11）
    E.st.forEach((s, i) => {
      if (i === E.st.length - 1 || r21e) return;
      const fl = (a, d) => [s.p[0] + s.t[0] * a + s.r[0] * d, s.p[1] + s.t[1] * a + s.r[1] * d], g = M8.groundY(...M11.off(s, E.side * 7));
      b.box(fl, -0.3, 3.3, w0, w1, g - 4, s.yb, i % 2 ? ROCK : ROCK2);
      b.box(fl, -0.3, 3.3, lo, hi, s.yb, s.yb + E.thick + 0.8 * rnd(i, 5), ROCK);
    });
    const H = M11.SHOULDER, r21 = !!(api.query && api.query.get('road') === '21'); // road=21：山肩外觀改由 m21-build 以岩塊重建（碰撞仍在 M11）
    if (!r21) for (let d = H.d0, i = 0; d < H.d1; d += 3.25, i++) {
      const s = M11.at(d), fl = (a, e) => [s.p[0] + s.t[0] * a + s.r[0] * e, s.p[1] + s.t[1] * a + s.r[1] * e], g = M8.groundY(...M11.off(s, H.side * 9));
      b.box(fl, -0.2, 3.45, Math.min(H.o0 * H.side, H.o1 * H.side), Math.max(H.o0 * H.side, H.o1 * H.side), g - 6, M8.groundY(s.p[0], s.p[1]) + H.h * (0.6 + 0.4 * rnd(i, 9)), i % 2 ? ROCK2 : ROCK);
    } }

  const group = new api.THREE.Group();
  group.name = 'm10-town';
  const mesh = b.mesh(S.mat, 'm10-town-mesh'), water = wb.mesh(S.water.material, 'm10-water');
  water.castShadow = false;
  group.add(mesh, water);
  const swap = sb && sb.tris() ? sb.mesh(S.mat, 'm10-town-swap') : null;
  if (swap) group.add(swap);
  if (plan && sb) group.add(plan.group); // M24：平台、擋牆、階梯與鋪面（開頁是素色，街景貼圖就緒後同一批網格換材質）
  stat.tris = b.tris() + wb.tris() + (sb ? sb.tris() : 0); stat.buildings = M10.BLD.length; stat.cave = M10.BLD.filter((s) => s.tier !== null).length;
  return { group, mesh, water, swap, stat };
}
