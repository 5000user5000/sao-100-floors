// AI-assisted（Claude Code）· 第 38 層 M21 第九步 veg 後處理（road=21 且帶 art 時由 m8-explore 載入；網址加 veg=0 可停用，做同機位前後對照）。
// 內容：
//   1. 林下植被：沿主路 104–748 m 與 A／B／C 岔路的路肩，重用 M18 已解碼的零件（api.m18kit：蕨、草叢、草花、灌木、闊葉草、落葉），不另載 GLB、沒有新貼圖。
//      三個生態帶：溫帶林緣（–190 m）→ 溪谷（296–420 m 與 B）→ 近城暖地（420 m 以後），相鄰帶用機率漸變。成群＋空隙，岩腳與牆腳較密。
//   2. 樹：授權與相依都查清的候選（41 層常綠樹與柏樹、74 層山毛櫸與雲杉）少量試放，見 m21-veg-trees.js。
// 繪製：每種零件一個 InstancedMesh。鏡頭移動或轉向後，只把視野內、半徑內的實例填進去，整株隨距離縮放淡出或切換 LOD。
//   面數與 draw call 依「上一幀其他物件實際用掉多少」調節（BUDGET），場景已經很滿的視角會自動少種，不會自己把預算頂破。
// 貼地：取畫面上實際的地表高（近景地表片的 4 m 三角格、M17 地表格網、溪床細格片與洞口岩皮），不是連續的 groundY，避免浮空或埋入。
// 排除：路面、水面、洞與岩廊、牆與岩塊等（把 m21-road 群組的三角形投影成 0.5 m 占用格）、碰撞物、橋頭、岔口、亭口與各觀景視線。
import { loadTrees } from './m21-veg-trees.js';
import { groundOf } from './m21-ground.js';

const BUDGET = { calls: 118, tris: 1180000 }; // 全場預算 120／120 萬，留一點餘裕
const Q = { high: { dens: 1, cap: 95000, r: 1, lod0: 24 }, mid: { dens: 0.75, cap: 55000, r: 0.85, lod0: 0 }, low: { dens: 0.5, cap: 26000, r: 0.65, lod0: 0 } };
// 種類：零件名、可見半徑（m）、優先序（預算不足時由後往前放棄）
const KINDS = { short: ['m18_grass_B', 40], tuft: ['m18_grass_A', 58], fern: ['m18_fern_A', 52], shrub: ['m18_shrub_A', 110], tall: ['m18_grass_C', 75], flower: ['m18_flower_A', 50], spike: ['m18_flower_A', 55], herb: ['m18_herb_A', 34], litter: ['m18_litter_A', 26] };
// 由零件衍生：灌木近看枝多葉少，疊五份補滿；花穗＝把草花的花瓣改成紫色後疊三份（暖地河谷的紫花穗）。只在記憶體內重組，沒有新檔案
const DERIVE = {
  shrub: { copies: [[0, 1, 0, 0], [2.1, 0.86, 0.16, 0.06], [4.3, 0.72, -0.12, 0.14], [0.9, 0.55, 0.22, -0.18], [3.1, 0.5, -0.24, -0.1]], color: (c) => (c[0] > c[1] * 0.95 ? [0.17, 0.17, 0.08] : [c[0] * 1.1, c[1] * 1.1, c[2]]) },
  tall: { copies: [[0, 1, 0, 0]], color: (c) => (c[0] > c[1] * 1.02 ? [c[0] * 0.72, c[1] * 0.74, c[2] * 0.8] : c) },
  spike: { copies: [[0, 1, 0, 0], [1.9, 0.9, 0.09, 0.05], [4.0, 1.08, -0.08, 0.07]], color: (c) => (c[1] > c[0] * 1.08 && c[1] > c[2] * 1.15 ? [c[0] * 0.9, c[1] * 0.95, c[2] * 1.1] : [0.34, 0.13, 0.62]) },
};
const LOD_AT = [0, 70, 1e9]; // 樹：[LOD0→1（依畫質）, LOD1→2, 上限]
const D2R = Math.PI / 180, TAU = Math.PI * 2, CELL = 16;

export async function dress(api, group) {
  const T = api.THREE, { M8, M21, W1 } = api, { ss, lerp, clamp, fbm, rnd } = W1, qs = api.query || new URLSearchParams(location.search); // 用頁面載入時的參數：網址列之後會被改寫，不認識的參數會掉
  if (qs.get('veg') === '0') return { state: 'off' };
  const t0 = performance.now(), qual = Q[qs.get('q17')] ? qs.get('q17') : 'high', V25 = api.L25 ? await import('./m25-veg.js') : null, K = V25 ? { ...Q[qual], cap: V25.VEG25.cap[qual], r: Q[qual].r * V25.VEG25.r } : Q[qual]; // V25：M25 遠近漸變（lod=0 關閉）
  const info = { state: 'loading', quality: qual, plants: 0, byKind: {}, trees: 0, byTree: {}, live: null, errors: [], ms: 0 };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // 等 M18 零件（與本檔平行載入），以及另外兩個後處理（它們新增的岩、石、水也要進占用格）
  for (let i = 0; i < 240 && !api.m18kit; i++) await sleep(250);
  if (qs.get('land') === '20') for (let i = 0; i < 120 && !(document.body.dataset.m20 && document.body.dataset.m20 !== 'loading') && !(V25 && api.m20kit); i++) await sleep(250); /* M25：直接開在城內時 M20 要走近樣段才會標成 ok，網格其實已建好，不必空等 30 秒 */ // M20 的岩面浮雕要先在場，才能避開
  for (let i = 0; i < 40; i++) { const p = window.__m21 && window.__m21.pass2; if (p && p.water && p.detail) break; await sleep(250); }
  const kitAll = api.m18kit || null;
  if (!kitAll) info.errors.push('M18 零件未就緒（沒有 mouth=1 或載入失敗）：只放樹，不鋪林下植被');

  // ---------------------------------------------------------------- 地表高、坡度、占用格
  const gy = (x, n) => M8.groundY(x, n), hm = new Map();
  const H4 = (i, j) => { const k = i * 100003 + j; let v = hm.get(k); if (v === undefined) hm.set(k, (v = gy(i * 4, j * 4))); return v; };
  const base = (x, n) => { // 與 m8-explore 近景地表片相同的 4 m 格與三角切法（對角線＝西南—東北）
    if (kitAll && kitAll.overlay(x, n)) return kitAll.ground(x, n);
    const i = Math.floor(x / 4), j = Math.floor(n / 4), u = x / 4 - i, v = n / 4 - j, sw = H4(i, j), se = H4(i + 1, j), nw = H4(i, j + 1), ne = H4(i + 1, j + 1);
    return u <= v ? nw + (ne - nw) * u + (sw - nw) * (1 - v) : se + (sw - se) * (1 - u) + (ne - se) * v;
  };
  const height = (x, n) => { const i = Math.floor((x - bb[0]) / C), j = Math.floor((n - bb[2]) / C), k = i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; if (k < 0 || !GK[k]) return base(x, n); const y = GP[0][k] * x + GP[1][k] * n + GP[2][k]; return GK[k] === 1 ? y : Math.max(y, base(x, n)); };
  const grad = (x, n, h = 1.5) => [(height(x + h, n) - height(x - h, n)) / (2 * h), (height(x, n + h) - height(x, n - h)) / (2 * h)];
  const R = M8.ROUTE.m2road, bb = [1e9, -1e9, 1e9, -1e9];
  for (let d = 96; d <= 756; d += 4) { const p = M21.at(d).p; bb[0] = Math.min(bb[0], p[0] - 62); bb[1] = Math.max(bb[1], p[0] + 62); bb[2] = Math.min(bb[2], p[1] - 62); bb[3] = Math.max(bb[3], p[1] + 62); }
  const C = 0.5, GW = Math.ceil((bb[1] - bb[0]) / C), GH = Math.ceil((bb[3] - bb[2]) / C), occ = new Uint8Array(GW * GH); // 1＝實體、2＝路面、4＝水
  const GP = [0, 1, 2].map(() => new Float32Array(GW * GH)), GK = new Uint8Array(GW * GH), TOP = new Float32Array(GW * GH).fill(-1e9); // 群組內地表片（溪床細格、洞口岩皮）每格的平面 y＝a·x＋b·n＋c；GK：1＝取代近景地表、2＝疊在上面
  { const v = new T.Vector3(), one = new T.Matrix4(), X = [0, 0, 0], Y = [0, 0, 0], N = [0, 0, 0];
    group.updateWorldMatrix(true, true);
    const raster = (P, idx, m, bit, mode) => { // mode 0＝占用、1／2＝地表片
      const nt = (idx ? idx.length : P.length / 3) / 3;
      const mark = (i, j, y) => { if (i < 0 || j < 0 || i >= GW || j >= GH) return; const k = j * GW + i; if ((occ[k] & bit) === bit) return; if (y > gy(bb[0] + (i + 0.5) * C, bb[2] + (j + 0.5) * C) - 0.12) occ[k] |= bit; };
      for (let t = 0; t < nt; t++) {
        for (let k = 0; k < 3; k++) { const a = (idx ? idx[t * 3 + k] : t * 3 + k) * 3; v.set(P[a], P[a + 1], P[a + 2]).applyMatrix4(m); X[k] = (v.x - bb[0]) / C; Y[k] = v.y; N[k] = (-v.z - bb[2]) / C; }
        const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(GW - 1, Math.floor(Math.max(...X))), n0 = Math.max(0, Math.floor(Math.min(...N))), n1 = Math.min(GH - 1, Math.floor(Math.max(...N)));
        if (x0 > x1 || n0 > n1) continue;
        if (!mode) for (let k = 0; k < 3; k++) { const q = (k + 1) % 3, st = Math.min(400, Math.ceil(Math.max(Math.abs(X[q] - X[k]), Math.abs(N[q] - N[k])) * 1.5) + 1); for (let s = 0; s <= st; s++) { const f = s / st; mark(Math.floor(X[k] + (X[q] - X[k]) * f), Math.floor(N[k] + (N[q] - N[k]) * f), Y[k] + (Y[q] - Y[k]) * f); } } // 三邊走一遍：直立面與細長三角形只算實際經過的格子
        const den = (N[1] - N[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (N[0] - N[2]); if (Math.abs(den) < 1e-4) continue;
        for (let j = n0; j <= n1; j++) for (let i = x0; i <= x1; i++) {
          const px = i + 0.5, pn = j + 0.5, a = ((N[1] - N[2]) * (px - X[2]) + (X[2] - X[1]) * (pn - N[2])) / den, b = ((N[2] - N[0]) * (px - X[2]) + (X[0] - X[2]) * (pn - N[2])) / den, c = 1 - a - b;
          if (a < -1e-3 || b < -1e-3 || c < -1e-3) continue;
          const y = a * Y[0] + b * Y[1] + c * Y[2]; if (!mode) { mark(i, j, y); continue; }
          const ka = ((N[1] - N[2]) * (Y[0] - Y[2]) + (N[2] - N[0]) * (Y[1] - Y[2])) / den / C, kb = ((X[2] - X[1]) * (Y[0] - Y[2]) + (X[0] - X[2]) * (Y[1] - Y[2])) / den / C, k = j * GW + i;
          if (mode === 2 && y < TOP[k]) continue; if (mode === 2) TOP[k] = y; if (mode === 3) { TOP[k] = Math.max(TOP[k], y); continue; } if (mode === 2 && GK[k] === 1) continue;
          GP[0][k] = ka; GP[1][k] = kb; GP[2][k] = y - ka * (bb[0] + px * C) - kb * (bb[2] + pn * C); GK[k] = mode;
        }
      }
    };
    const list = []; group.traverse((o) => { if (o.isMesh && o.visible && o.geometry && o.geometry.attributes.position && !o.geometry.attributes.position.isInterleavedBufferAttribute) list.push(o); });
    const isGround = (o) => /terrain|near/.test(o.material && o.material.name || '');
    for (const o of list.filter(isGround).sort((a) => (a.name === 'm21-skin' ? 1 : -1))) raster(o.geometry.attributes.position.array, o.geometry.index && o.geometry.index.array, o.matrixWorld, 0, o.name === 'm21-skin' ? 2 : 1);
    api.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && /^m(20-relief|19-.*(wall|peak|mesa))/.test(o.name)) raster(o.geometry.attributes.position.array, o.geometry.index && o.geometry.index.array, o.matrixWorld, 0, 3); }); // M19／M20 的岩面浮雕：只用來排除（不把植物埋在岩皮底下）
    for (const o of list) {
      const nm = `${o.name} ${o.material && o.material.name}`; if (isGround(o) || /spray|mist|foam/i.test(nm)) continue; // 地表片與水霧不算占用
      const bit = /water|fall/i.test(nm) ? 4 : /pave|dirt|floor|art-road/i.test(nm) ? 2 : 1, A = o.geometry.attributes.position, idx = o.geometry.index ? o.geometry.index.array : null;
      if (o.isInstancedMesh) { if (o.count * A.count > 600000) continue; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, one); raster(A.array, idx, one.premultiply(o.matrixWorld), bit, 0); } } else raster(A.array, idx, o.matrixWorld, bit, 0);
    }
  }
  for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k++) if (TOP[k] > -1e8) { const x = bb[0] + (i + 0.5) * C, n = bb[2] + (j + 0.5) * C, y = GK[k] === 1 ? GP[0][k] * x + GP[1][k] * n + GP[2][k] : base(x, n); if (TOP[k] > y + 0.3) occ[k] |= 1; } // 岩皮高出地表 0.3 m 以上＝岩，不種
  const occAt = (x, n) => { const i = Math.floor((x - bb[0]) / C), j = Math.floor((n - bb[2]) / C); return i < 0 || j < 0 || i >= GW || j >= GH ? 0 : occ[j * GW + i]; };
  const near = (x, n, r, bits) => { for (let a = -r; a <= r + 1e-6; a += C) for (let b = -r; b <= r + 1e-6; b += C) if (occAt(x + a, n + b) & bits) return true; return false; };

  // ---------------------------------------------------------------- 路線距離、留空區、觀景視線
  const HWM = 3.35, [BA, BB_, BC] = M21.BR, Z = M21.Z, PAV = M21.TRACE.pav;
  const road = (x, n) => { // 離任何路面邊緣的距離（負＝在路面上）、主路里程與側向
    const L = M21.lat(x, n, 60); let e = L ? Math.abs(L.o) - (L.d > Z.bridge[0] - 3 && L.d < Z.bridge[1] + 3 ? 4.5 : HWM) : 60, br = null;
    for (const b of M21.BR) { const q = b.poly.query(x, n, 14); if (q) { const eb = q.d - b.hw - 0.45; if (eb < e) { e = eb; br = b.key; } } if (b.pc) { const ep = Math.hypot(x - b.pc[0], n - b.pc[1]) - b.plat.r - (b.key === 'A' ? 0.6 : 0.3); if (ep < e) { e = ep; br = b.key; } } }
    return { e, br, d: L ? L.d : null, o: L ? L.o : 0 };
  };
  const JUNC = []; for (const b of M21.BR) { JUNC.push([...b.pts[0], 5]); if (b.loop) JUNC.push([...b.pts[b.pts.length - 1], 5]); } // 岔口：半徑內只留短草
  for (const d of M21.Z.bridge) JUNC.push([...M21.at(d).p, 0, 0, 6]);
  { const p = M21.off(M21.at(PAV.d), -4); JUNC.push([p[0], p[1], 0, 0, 6.5]); }
  const junc = (x, n) => JUNC.some((j) => Math.hypot(x - j[0], n - j[1]) < j[j.length - 1]);
  const vEye = (id) => { const v = M8.EXTRA.views.find((q) => q.id === id); return v ? [v.p[0], v.p[1], (v.y ?? gy(v.p[0], v.p[1])) + W1.EYE, v.az] : null; };
  const SIGHTS = [['r21-a', 48, -5, 160], ['r21-vista', 46, -13, 160], ['r21-window', 26, -13, 90], ['r21-gallery', 40, -8, 60], ['r21-bridge', 24, -12, 80], ['r21-b', 40, -4, 40], ['r21-pav', 42, -17, 160], ['r21-exit', 26, -3, 60], ['w-city', 48, -3, 200]].map(([id, half, el, far]) => { const e = vEye(id); return e ? { e, half, el: Math.tan(el * D2R), far } : null; }).filter(Boolean);
  for (const d of [95, 122, 145]) { const p = M21.at(d).p, q = M21.at(Z.t1[0]).p; SIGHTS.push({ e: [p[0], p[1], gy(p[0], p[1]) + W1.EYE, api.W2.bearingTo(p, q)], half: 7, el: Math.tan(-5 * D2R), far: Math.hypot(q[0] - p[0], q[1] - p[1]) }); } // 沿草坡望山洞 1 洞口：樹不擋洞口
  const clearView = (x, n, top) => SIGHTS.every(({ e, half, el, far }) => { // 視野扇形內，物件頂端必須低於指定仰角
    const dx = x - e[0], dn = n - e[1], d = Math.hypot(dx, dn); if (d > far) return true;
    const a = Math.abs(((Math.atan2(dx, dn) / D2R - e[3] + 540) % 360) - 180);
    return a > half + 4 / Math.max(d, 1) / D2R || (top - e[2]) / Math.max(d, 0.5) < el;
  });
  const inTun = (d, o) => d !== null && d > Z.t1[0] - 1.5 && d < Z.t2[1] + 1.5 && Math.abs(o) < 34; // 洞與岩廊整段不種
  const creekD = (x, n) => { const q = M21.CREEK.query(x, n, 40), p = Math.hypot(x - M21.POOL.c[0], n - M21.POOL.c[1]) - M21.POOL.r; return Math.min(q ? q.d - 2.6 : 99, p); };
  const wet = (x, n) => 1 - ss((creekD(x, n) - 3) / 26);
  const zoneOf = (d, x, n) => { const w = d === null ? 0 : ss((d - 385) / 120), c = d !== null && d < 250 ? 0 : Math.max(wet(x, n), (1 - w) * 0.75); return { w: w * (1 - 0.6 * wet(x, n)), c: c * (1 - w), t: d !== null && d < 250 ? 1 : 0 }; };

  // ---------------------------------------------------------------- 1. 林下植被的散佈
  const kinds = {}, all = [];
  const spawn = (kind, x, n, sc, sy, tint, seed, tilt) => {
    const g = grad(x, n, 0.8), y = height(x, n), r = Math.hypot(g[0], g[1]);
    kinds[kind].push({ x, y: y - 0.05 - 0.14 * Math.min(r, 1) * sc, n, yaw: TAU * rnd(seed, 7), g, tilt, sc, sy, tint, seed: rnd(seed, 91) });
  };
  function scatter() {
    for (const k of Object.keys(KINDS)) kinds[k] = [];
    const G_COOL = [0.80, 0.98, 0.70], G_WARM = [1.28, 1.10, 0.62], STEP = 0.66, seen = new Set();
    const put = (x, n, seed) => {
      const key = Math.round(x / 0.45) * 65537 + Math.round(n / 0.45); if (seen.has(key)) return; // 岔路與主路的取樣重疊處不重複種
      const q = road(x, n), { e, d, o } = q;
      if (e < 0.25 || e > 26 || inTun(d, o) || (d !== null && (d < 100 || d > 749))) return;
      if (kitAll.overlay(x, n)) { const t = kitAll.trail(x, n); if (t.s < kitAll.sEnd - 1 && t.d < 13.5 && t.d > 0) { if (!(q.br === 'A' && e < 4)) return; } } // M18 已鋪滿的林口下坡不重複鋪
      if (near(x, n, 0.5, 7)) return;
      const cd = creekD(x, n); if (cd < 0.7 || M8.waterDepth(x, n, gy(x, n)) > -0.05 || M8.solidAt(x, n)) return;
      const g = grad(x, n), slope = Math.hypot(g[0], g[1]); if (slope > 1.05) return;
      const zn = zoneOf(d, x, n), foot = near(x, n, 1.5, 1) ? 1 : 0, j = junc(x, n);
      const patch = fbm(x / 12 + 3, n / 12 - 5), fine = fbm(x / 4.5 - 8, n / 4.5 + 2), m = ss((patch * 0.7 + fine * 0.3 - 0.43) / 0.13);
      const edge = Math.exp(-Math.max(0, e - 0.8) / 4.2), r = rnd(seed, 1), r2 = rnd(seed, 2), r3 = rnd(seed, 3);
      const dens = (0.13 + m * (0.52 + 0.46 * edge) + 0.28 * foot * (0.3 + 0.7 * m)) * (1 - 0.72 * ss((e - 8) / 12)) * (1 - 0.6 * ss((slope - 0.6) / 0.4)) * (0.45 + 0.55 * K.dens);
      if (r > dens) return;
      seen.add(key);
      const moss = 0.78 + 0.34 * rnd(seed, 5), gold = clamp(zn.w * 0.85 + 0.55 * (fbm(x / 23 + 9, n / 23) - 0.5) + 0.25 * (r3 - 0.5), 0, 1);
      const grassT = [0, 1, 2].map((i) => lerp(G_COOL[i], G_WARM[i], gold) * moss);
      if (e < 0.9 || j) { if (r2 < (j ? 0.5 : 0.75)) spawn('short', x, n, 1.2 + 0.7 * r3, 0.85 + 0.5 * r3, grassT, seed, 0.6); return; } // 路緣第一排與岔口：只有短草，路形看得清
      const core = m * (0.4 + 0.6 * ss((e - 0.8) / 2)); // 群落中心才有大件
      const cl = fbm(x / 6.5 + 31, n / 6.5 + 17); // 同種成片
      const pick = (r2 * 0.55 + clamp((cl - 0.3) / 0.4, 0, 1) * 0.45);
      const T3 = (c, w, t) => zn.c * c + zn.w * w + zn.t * t;
      const W = [['shrub', T3(0.15, 0.09, 0.08) * (0.3 + core) + 0.10 * foot], ['fern', T3(0.40, 0.03, 0.20) * (0.35 + core)], ['herb', T3(0.12, 0.05, 0.12)], ['litter', T3(0.05, 0.0, 0.05)], ['flower', T3(0.03, 0.12, 0.09)], ['tall', T3(0.02, 0.07, 0.03) * (0.3 + core)], ['tuft', T3(0.18, 0.30, 0.26)], ['short', T3(0.20, 0.34, 0.24)]];
      let tot = 0; for (const w of W) tot += w[1]; let u = pick * tot, kind = 'short'; for (const [k, w] of W) { if (u < w) { kind = k; break; } u -= w; }
      const yT = height(x, n);
      if (kind === 'shrub') { const sc = (0.75 + 0.75 * r3) * (e < 2 ? 0.75 : 1); if (e < 2.4 || near(x, n, 1, 2) || !clearView(x, n, yT + sc) || !kinds.shrub.every((p) => Math.abs(p.x - x) > 1.5 || Math.abs(p.n - n) > 1.5)) kind = 'tuft'; else { const wt = zn.w; spawn('shrub', x, n, sc * 1.25, sc, [lerp(0.80, 1.16, wt) * moss, lerp(0.98, 1.02, wt) * moss, lerp(0.70, 0.60, wt) * moss], seed, 0.2); return; } }
      if (kind === 'fern') { if (e < 1.2 || !kinds.fern.every((p) => Math.abs(p.x - x) > 0.7 || Math.abs(p.n - n) > 0.7)) kind = 'short'; else { spawn('fern', x, n, 0.75 + 0.75 * r3, 0.85 + 0.75 * r3, [0.86 * moss, 1.02 * moss, 0.70 * moss], seed, 0.45); return; } }
      if (kind === 'herb') { spawn('herb', x, n, 0.9 + 0.7 * r3, 0.9 + 0.6 * r3, [0.88 * moss, 1.0 * moss, 0.76 * moss], seed, 0.35); return; }
      if (kind === 'litter') { spawn('litter', x, n, 0.8 + 0.6 * r3, 1, [1, 1, 1], seed, 1); return; }
      if (kind === 'flower') { const lav = zn.w > 0.45 && cl < 0.56; if (lav) spawn('spike', x, n, 1.25 + 0.4 * r3, 1.6 + 0.4 * r3, [1, 1, 1], seed, 0.6); else spawn('flower', x, n, 0.8 + 0.5 * r3, 0.9 + 0.4 * r3, [1, 1, 1], seed, 0.6); return; }
      if (kind === 'tall' && !clearView(x, n, yT + 1.1)) kind = 'tuft';
      if (kind === 'tall') { spawn('tall', x, n, 0.9 + 0.5 * r3, 0.75 + 0.45 * r3, grassT.map((v, i) => v * [1.08, 1, 0.85][i]), seed, 0.7); return; }
      if (kind === 'tuft') { const s = 0.75 + 0.55 * r3; spawn('tuft', x, n, s * 1.15, s * (0.8 + 0.4 * patch), grassT, seed, 0.7); return; }
      spawn('short', x, n, 1.4 + 0.9 * r3, 1.0 + 0.6 * r3, grassT, seed, 0.6);
    };
    let i = 0;
    for (let d = 100; d < 749; d += STEP, i++) { const s = M21.at(d); let j = 0; for (let o = -30; o <= 24; o += STEP, j++) { if (Math.abs(o) < 3.3) continue; const seed = i * 131 + j * 7919 + 11, jo = o + (rnd(seed, 21) - 0.5) * STEP * 1.4, jt = (rnd(seed, 23) - 0.5) * STEP * 1.4, p = M21.off(s, jo); put(p[0] + s.t[0] * jt, p[1] + s.t[1] * jt, seed); } }
    for (const b of M21.BR) for (let k = 0; k < b.pts.length - 1; k++) { const a = b.pts[k], c = b.pts[k + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / l, tn = (c[1] - a[1]) / l; for (let s = 0; s < l; s += STEP) for (let o = -9; o <= 9; o += STEP) { const seed = Math.round((k * 40 + s * 10) * 977 + (o + 20) * 100 + b.d0 * 31); const jo = o + (rnd(seed, 25) - 0.5) * STEP * 1.4, js = s + (rnd(seed, 27) - 0.5) * STEP * 1.4; put(a[0] + tx * js + tn * jo, a[1] + tn * js - tx * jo, seed); } }
    // 第十三步試作（590–748 m；grass=0 關閉）：在原有散佈之後另外加成群的草叢與紫花穗，群與群之間留空；原有植株一株都不動
    if (qs.get('grass') !== '0' && qs.get('art')) {
      const ok = (x, n, eMin, sMax) => { const q = road(x, n); if (q.e < eMin || q.d === null || q.d < 588 || q.d > 749 || near(x, n, 0.5, 7) || M8.solidAt(x, n)) return null; const g = grad(x, n); return Math.hypot(g[0], g[1]) > sMax ? null : q; };
      const tone = (s, k = 1) => { const m = (0.92 + 0.26 * rnd(s, 5)) * k; return [lerp(1.02, 1.34, rnd(s, 6)) * m, lerp(1.06, 1.12, rnd(s, 6)) * m, lerp(0.62, 0.52, rnd(s, 6)) * m]; }, n0 = info.trial = { clumps: 0, plants: 0 };
      const one = (kind, x, n, a, b, t, s) => { spawn(kind, x, n, a, b, t, s, 0.6); n0.plants++; };
      for (let c = 0; c < 230; c++) { const s0 = 700000 + c * 97, side = rnd(s0, 1) < 0.56 ? -1 : 1, d = 588 + 162 * rnd(s0, 2), o = side * (4.7 + 21 * Math.pow(rnd(s0, 3), 1.9)), p = M21.off(M21.at(d), o); if (fbm(p[0] / 15 + 61, p[1] / 15 - 27) < 0.47 || junc(p[0], p[1])) continue; // 成群留空
        const r = rnd(s0, 4), type = r < 0.42 ? 'spike' : r < 0.8 ? 'gold' : 'mound', R = 0.7 + 1.5 * rnd(s0, 5), N = Math.round((type === 'spike' ? 7 : 9) * (0.6 + R * 0.7) * (0.5 + 0.5 * K.dens)), yw = TAU * rnd(s0, 6); let made = 0;
        for (let k = 0; k < N; k++) { const s = s0 + k * 13 + 5, a = TAU * rnd(s, 1), q = R * Math.sqrt(rnd(s, 2)), u = Math.cos(a) * q * 1.5, v = Math.sin(a) * q * 0.8, x = p[0] + u * Math.cos(yw) - v * Math.sin(yw), n = p[1] + u * Math.sin(yw) + v * Math.cos(yw), z = ok(x, n, 1.3, 0.85), core = 1 - q / R, r3 = rnd(s, 3); if (!z) continue; made++; const y = height(x, n);
          if (type === 'spike' && r3 < 0.62) one('spike', x, n, 1.15 + 0.45 * core, 1.5 + 0.7 * core, [1.05, 1, 1.12], s); else if (type === 'gold' && r3 < 0.22 + 0.2 * core && clearView(x, n, y + 1.1)) one('tall', x, n, 0.9 + 0.4 * r3, 0.8 + 0.4 * core, tone(s), s); else if (type === 'mound' && r3 < 0.3) one('herb', x, n, 1.0 + 0.6 * core, 1.0 + 0.5 * core, [1.05, 1.06, 0.66], s); else if (r3 < 0.86) one('tuft', x, n, 0.85 + 0.5 * core, 0.7 + 0.45 * core, tone(s, type === 'mound' ? 0.92 : 1), s); else one('short', x, n, 1.5 + 0.6 * core, 1.2 + 0.4 * core, tone(s), s); }
        if (made) n0.clumps++; }
      for (let d = 589, i = 0; d < 749; d += 0.42, i++) for (const side of [-1, 1]) { const s = 900000 + i * 2 + (side > 0); const p = M21.off(M21.at(d), side * (3.45 + 1.7 * rnd(s, 1))); if (rnd(s, 2) > ss((fbm(p[0] / 4.2 - 19, p[1] / 4.2 + 8) - 0.45) / 0.14) * 0.85 * (0.45 + 0.55 * K.dens) || !ok(p[0], p[1], 0.3, 0.9)) continue; one('short', p[0], p[1], 1.1 + 0.8 * rnd(s, 3), 0.8 + 0.6 * rnd(s, 4), tone(s), s); } // 路肩草緣：一段有、一段沒有，草從外側長進碎石
    }
  }
  if (kitAll) scatter();
  { const GS = groundOf(api); for (const l of Object.values(kinds)) for (const p of l) { const e = p.y - GS.surf(p.x, p.n); if (e > 0 && e < 0.3) p.y -= e + 0.05; } } // 占用格半公尺一格，溪谷細格片邊上會讀到隔壁格的高度：高出實際畫面地表的（345.7 m 右側等 6 株）壓回去，其餘不動

  // ---------------------------------------------------------------- 2. 樹的位置（種類名對應 m21-veg-trees 的 sets）
  const trees = [];
  { const lin = [], ok = (x, n, crown, h) => {
      const q = road(x, n); if (q.e < 2.6 || (q.d !== null && (q.d < 100 || q.d > 752)) || inTun(q.d, q.o) || (q.d > 426 && q.d < 470 && q.o > 0)) return null; // 岩簷上方與底下不放樹
      const g = grad(x, n, 2), s = Math.hypot(g[0], g[1]); if (s > 0.95 || creekD(x, n) < 2.5 || near(x, n, 1.5, 7) || M8.solidAt(x, n) || M8.waterDepth(x, n, gy(x, n)) > -0.6 || junc(x, n)) return null;
      if (kitAll && kitAll.overlay(x, n)) { const t = kitAll.trail(x, n); if (t.s < kitAll.sEnd - 12 && t.d < 26) return null; } // 林口下坡的樹由 M17 負責
      const y = height(x, n); if (!clearView(x, n, y + h)) return null;
      if (trees.some((t) => Math.hypot(t.x - x, t.n - n) < (t.cr + crown) * (0.42 + 0.3 * rnd(Math.round(x * 7), Math.round(n * 7))))) return null;
      return { ...q, y, s, g };
    };
    for (let i = 0; i < 2600; i++) lin.push([100 + 650 * rnd(i, 401), rnd(i, 403) < 0.42 ? -(7 + 25 * Math.pow(rnd(i, 405), 1.3)) : 6.8 + 30 * Math.pow(rnd(i, 405), 1.2), i]);
    const MAX = { a: 14, b: 26, c: 26 }, cnt = { a: 0, b: 0, c: 0 };
    for (const [d, o, i] of lin) {
      const sec = d < 250 ? 'a' : d < 440 ? 'b' : 'c'; if (cnt[sec] >= MAX[sec]) continue;
      const p = M21.off(M21.at(d), o), [x, n] = p, grove = fbm(x / 26 + 41, n / 26 - 13); if (grove < 0.5 && rnd(i, 407) > 0.05) continue; // 成群，中間留大片空地
      const w = ss((d - 385) / 130), r = rnd(i, 409), right = o > 0;
      let kind, h;
      if (right && o > 17 && d < 470 && r < 0.6) { kind = 'spruce'; h = 9 + 5 * rnd(i, 411); } // 背風的山側高處
      else if (rnd(i, 413) < w) { kind = r < 0.5 ? 'oakRound' : 'oakWide'; h = 5.8 + 2.6 * rnd(i, 411); }
      else { kind = r < 0.7 ? 'beech' : 'oakTall'; h = (kind === 'beech' ? 8.5 : 7.5) + 3.5 * rnd(i, 411); }
      const cr = h * (kind === 'spruce' ? 0.24 : kind === 'oakWide' ? 0.42 : 0.34), q = ok(x, n, cr, h); if (!q || q.e < cr * 0.75) continue; // 樹冠最多略伸到路肩上方
      trees.push({ kind, x, n, y: q.y, g: q.g, h, cr, yaw: TAU * rnd(i, 415), tone: rnd(i, 417), lod: -1 }); cnt[sec]++;
    }
    for (const [i, [ox, on, oh]] of ((kitAll && kitAll.old21) || []).entries()) { // M17 遠景簡模樹讓出的位置：地形允許就換成同一批實樹（最多 12 棵；全場面數上限不變）
      if ((info.swap17 || 0) >= 12) break; const h = Math.min(11.5, 6.5 + 0.35 * oh), kind = rnd(i, 433) < 0.65 ? 'beech' : 'oakTall', cr = h * 0.34, q = ok(ox, on, cr, h); if (!q) continue; trees.push({ kind, x: ox, n: on, y: q.y, g: q.g, h, cr, yaw: TAU * rnd(i, 435), tone: rnd(i, 437), lod: -1 }); info.swap17 = (info.swap17 || 0) + 1; }
    for (const [d, o, h] of [[607, 9.5, 9.6], [641, 8.2, 8.4], [646.5, 10.6, 10.4], [694, 9.0, 9.2]]) { const p = M21.off(M21.at(d), o), q = ok(p[0], p[1], 1.4, h); if (q) trees.push({ kind: 'cypress', x: p[0], n: p[1], y: q.y, g: q.g, h, cr: 1.4, yaw: d, tone: 0.5, lod: -1 }); } // 城郊方向少量細柏
  }

  if (kitAll && api.M22) await (await import('./m22-veg.js')).plants(api, { kinds, trees, dens: 0.4 + 0.6 * K.dens }); // M22 城外：同一批零件與批次，不另開 draw call
  if (kitAll && api.M10.PLAN && api.M10.PLAN.plain) try { await (await import('./m26-veg.js')).plants26(api, { kinds, trees, dens: 0.4 + 0.6 * K.dens, full: qual === 'high' }); } catch (e) { info.errors.push(`M26 平原植被未加入：${e.message}`); console.warn('[M26] 平原植被未加入，沿用低面數的樹', e); } // M26 平原：同上（plain=0 時不載入）

  // ---------------------------------------------------------------- 材質與網格
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const U = { uT: { value: 0 }, uSun: { value: new T.Vector3(0, 1, 0) }, uEye: { value: new T.Vector3() }, uWindK: { value: calm ? 0.3 : 1 }, uP: { value: new T.Vector4(0, -9999, 0, 0) } };
  const root = new T.Group(); root.name = 'm21-veg'; group.add(root);
  const mkMat = (kind, sway, trans) => { // 依 M18 植物材質（PLANT_SH）的做法：頂點色×色偏、逆光透光、風與玩家撥開；改成實例版，不依賴只在林口更新的 M17 uniform
    const m = new T.MeshLambertMaterial({ name: `m21-veg-${kind}`, side: T.DoubleSide, vertexColors: true }), uR = { value: KINDS[kind][1] };
    m.userData.uR = uR;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uR, uSw: { value: new T.Vector2(sway, trans) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uR, uWindK; uniform vec3 uEye; uniform vec4 uP; uniform vec2 uSw; varying vec3 vWp; varying vec3 vWn; varying float vHk;')
        .replace('#include <project_vertex>', `mat4 vm = modelMatrix * instanceMatrix; vec3 ip = vm[3].xyz; float d = distance(ip.xz, uEye.xz);
float far = 1.0 - smoothstep(uR * ${V25 ? '0.62' : '0.72'}, uR, d + ${V25 ? 'uR * 0.42' : '6.0'} * fract(ip.x * 7.13 + ip.z * 3.71)); float k = smoothstep(0.0, 0.85, far);
vec4 mw = vm * vec4(transformed * k, 1.0); vHk = clamp(transformed.y / 0.6, 0.0, 1.0);
float gu = 0.55 + 0.45 * sin(uT * 0.45 + dot(mw.xz, vec2(0.031, 0.047))), t1 = uT * 1.7 + ip.x * 0.53 + ip.z * 0.41, amp = min(0.14, uSw.x * vHk * sqrt(vHk) * 0.7) * uWindK * gu * k;
vec2 sw = (vec2(0.86, 0.5) * (sin(t1) + 0.45 * sin(t1 * 2.3 + 1.7)) + vec2(-0.5, 0.86) * 0.5 * cos(uT * 1.1 + ip.z * 0.37 - ip.x * 0.23)) * amp;
vec2 dp = mw.xz - uP.xz; float dl = length(dp) + 0.0001, inn = (1.0 - smoothstep(0.25, 1.0, dl)) * uP.w * min(uSw.x * 5.0, 1.0) * vHk;
mw.xz += dp / dl * inn * 0.35 + sw; mw.y -= inn * 0.12;
vWp = mw.xyz; vWn = normalize(mat3(vm) * objectNormal);
vec4 mvPosition = viewMatrix * mw; gl_Position = projectionMatrix * mvPosition;`)
        .replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0\n vec4 worldPosition = mw;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun; uniform vec2 uSw; varying vec3 vWp; varying vec3 vWn; varying float vHk;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vec3(1.07, 1.0, 0.90) * mix(0.84, 1.28, vHk);')
        .replace('#include <normal_fragment_begin>', 'vec3 wn = normalize(vWn); wn = normalize(vec3(wn.x * 0.6, abs(wn.y) * 0.6 + 0.65, wn.z * 0.6)); vec3 normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); vec3 nonPerturbedNormal = normal;') // 法線偏上：叢生植物受光成一團，不因葉片背面變黑
        .replace('#include <emissivemap_fragment>', '{ float bk = pow(max(dot(normalize(vWp - cameraPosition), uSun), 0.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * vec3(0.66, 0.74, 0.30) * (0.13 + 0.5 * bk) * uSw.y; }');
    };
    m.customProgramCacheKey = () => 'm21-veg';
    return m;
  };
  const derive = (src, D) => { // [轉角, 縮放, 位移 x, 位移 z]
    if (!src || !D) return src;
    const m = D.copies.length, p = new Float32Array(src.nv * 3 * m), n = new Float32Array(src.nv * 3 * m), c = new Float32Array(src.nv * 3 * m), idx = new Uint32Array(src.idx.length * m);
    D.copies.forEach(([a, sc, ox, oz], q) => { const cs = Math.cos(a), sn = Math.sin(a), o = q * src.nv;
      for (let i = 0; i < src.nv; i++) { const k = i * 3, w = (o + i) * 3; p[w] = (src.p[k] * cs + src.p[k + 2] * sn) * sc + ox; p[w + 1] = src.p[k + 1] * sc; p[w + 2] = (-src.p[k] * sn + src.p[k + 2] * cs) * sc + oz; n[w] = src.n[k] * cs + src.n[k + 2] * sn; n[w + 1] = src.n[k + 1]; n[w + 2] = -src.n[k] * sn + src.n[k + 2] * cs; c.set(D.color([src.c[k], src.c[k + 1], src.c[k + 2]]), w); }
      for (let i = 0; i < src.idx.length; i++) idx[q * src.idx.length + i] = src.idx[i] + o; });
    return { ...src, p, n, c, idx, nv: src.nv * m, tris: src.tris * m };
  };
  const batches = {}, M4 = new T.Matrix4(), col = new T.Color();
  const instanced = (geo, mat, cap, name) => { const m = new T.InstancedMesh(geo, mat, Math.max(1, cap)); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, col.setRGB(1, 1, 1)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.name = name; m.matrixAutoUpdate = false; root.add(m); return m; };
  if (kitAll) for (const [k, [part]] of Object.entries(KINDS)) {
    const src = derive(kitAll.kit[part], DERIVE[k]), list = kinds[k]; if (!src || !list.length) continue;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(src.p, 3)); g.setAttribute('normal', new T.BufferAttribute(src.n, 3)); g.setAttribute('color', new T.BufferAttribute(src.c, 3)); g.setIndex(new T.BufferAttribute(src.idx, 1));
    const pk = kitAll.PLANT[src.kind] || [0, 0], N = list.length, F = new Float32Array(N * 16), Cc = new Float32Array(N * 3), cells = new Map();
    list.forEach((p, i) => { // 矩陣先算好：Y 軸朝「直立與地表法線的混合」，根部順坡
      const l = Math.hypot(p.g[0], 1, p.g[1]), nx = -p.g[0] / l, ny = 1 / l, nz = p.g[1] / l, t = p.tilt; let Y = [nx * t, 1 - t + ny * t, nz * t]; const yl = Math.hypot(...Y); Y = Y.map((v) => v / yl);
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dt = c * Y[0] - s * Y[2]; let X = [c - Y[0] * dt, -Y[1] * dt, -s - Y[2] * dt]; const xl = Math.hypot(...X); X = X.map((v) => v / xl);
      const Zv = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
      F.set([X[0] * p.sc, X[1] * p.sc, X[2] * p.sc, 0, Y[0] * p.sy, Y[1] * p.sy, Y[2] * p.sy, 0, Zv[0] * p.sc, Zv[1] * p.sc, Zv[2] * p.sc, 0, p.x, p.y, -p.n, 1], i * 16); Cc.set(p.tint, i * 3);
      const key = `${Math.floor(p.x / CELL)},${Math.floor(p.n / CELL)}`; let ce = cells.get(key); if (!ce) cells.set(key, (ce = { x: (Math.floor(p.x / CELL) + 0.5) * CELL, n: (Math.floor(p.n / CELL) + 0.5) * CELL, y: p.y, i: [] })); ce.i.push(i);
    });
    batches[k] = { mesh: instanced(g, mkMat(k, pk[0], pk[1]), N, `m21-veg-${k}`), F, C: Cc, cells: [...cells.values()], tri: src.tris, r: KINDS[k][1] * K.r, n: N };
    info.byKind[k] = N; info.plants += N;
  }

  // 樹：各種類 × LOD 一個 InstancedMesh；另有一個只在陰影重畫時送出的低模投影網格（主畫面 count＝0，不佔 draw call）
  const sets = {}, tickers = [];
  if (trees.length) {
    const lib = await loadTrees(T, U, Math.min(8, api.renderer.capabilities.getMaxAnisotropy()));
    info.errors.push(...lib.errors); tickers.push(...lib.ticks);
    const alt = { spruce: null, beech: 'oakTall', oakTall: 'beech', oakRound: 'beech', oakWide: 'beech', cypress: null }; // 一個來源失敗時用另一個來源頂替
    for (let i = trees.length - 1; i >= 0; i--) { const t = trees[i]; if (!lib.sets[t.kind]) { if (alt[t.kind] && lib.sets[alt[t.kind]]) t.kind = alt[t.kind]; else trees.splice(i, 1); } }
    for (const t of trees) {
      const S = lib.sets[t.kind], s = t.h / S.h, foot = Math.max(0.35, (S.tint ? 0.42 : 0.05) * s); let lo = t.y; for (let q = 0; q < 8; q++) lo = Math.min(lo, height(t.x + Math.cos(q * 0.785) * foot, t.n + Math.sin(q * 0.785) * foot)); const sink = t.y - lo + 0.14; // 以樹基腳印內最低的地表為準下埋：下坡側不露空
      const v = 0.86 + 0.26 * t.tone, warm = S.tint ? [1, 1, 1] : t.kind === 'spruce' ? [0.92, 1.02, 0.96] : [1.04, 1, 0.92];
      t.F = M4.makeRotationY(t.yaw).scale(new T.Vector3(s, s * (0.94 + 0.12 * t.tone), s)).setPosition(t.x, t.y - sink, -t.n).toArray(); t.c = warm.map((q) => q * v);
      (sets[t.kind] ||= { S, list: [], lods: [] }).list.push(t); info.byTree[t.kind] = (info.byTree[t.kind] || 0) + 1;
    }
    info.trees = trees.length;
    for (const [k, o] of Object.entries(sets)) {
      o.tri = o.S.geos.map((g) => g.index.count / 3); if (V25) o.bd = V25.treeBands(o.tri, o.S.geos, K.lod0, Q[qual].r);
      o.lods = o.S.geos.map((g, l) => (l === 2 && o.S.geos[2] === o.S.geos[1] ? null : instanced(g, V25 ? V25.band(o.S.mat, o.bd[l]) : o.S.mat, o.list.length, `m21-tree-${k}-${l}`)));
      const c = instanced(o.S.geos[2], o.S.mat, o.list.length, `m21-tree-${k}-cast`); c.receiveShadow = false; c.castShadow = true; c.visible = true;
      o.list.forEach((t, i) => { c.instanceMatrix.array.set(t.F, i * 16); }); c.instanceMatrix.needsUpdate = true;
      c.onBeforeShadow = () => { c.count = o.list.length; shadowed = true; }; c.onAfterShadow = () => { c.count = 0; };
    }
    { // 樹下的接觸陰影：貼著地表的小圓片（陰影圖一格約 1.8 m，畫不出樹基的暗部；沒有它，坡上的樹看起來像浮著）。全部合成一個網格
      const P = [], A = [], I = [], NS = 12, RG = [[0, 0.62], [0.3, 0.5], [0.62, 0.24], [1, 0]];
      for (const t of trees) { if (t.m22) continue; /* 樹下暗部已畫在 m22-ground */ const r = Math.min(3.4, 0.9 + t.cr * 0.62), o0 = P.length / 3; for (const [f, a] of RG) for (let q = 0; q < NS; q++) { const an = (q / NS) * TAU, x = t.x + Math.cos(an) * r * f, n = t.n + Math.sin(an) * r * f; P.push(x, height(x, n) + 0.05, -n); A.push(0.05, 0.06, 0.03, a * (occAt(x, n) & 2 ? 0.5 : 1)); }
        for (let g = 0; g < 3; g++) for (let q = 0; q < NS; q++) { const a = o0 + g * NS + q, b = o0 + g * NS + ((q + 1) % NS); if (g) I.push(a, b, a + NS); I.push(b, b + NS, a + NS); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(A, 4)); g.setIndex(I);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ name: 'm21-veg-contact', vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); m.name = 'm21-veg-contact'; m.renderOrder = 1; m.matrixAutoUpdate = false; root.add(m); }
    const own = trees.filter((t) => !t.m22), solid = (x, n) => { for (const t of own) if (Math.abs(x - t.x) < 0.5 && Math.hypot(x - t.x, n - t.n) < 0.42) return true; return false; }; // 樹幹碰撞（離路緣都在 2.6 m 以上）
    M8.HOOK.solids.push(solid);
  }

  // ---------------------------------------------------------------- 每次鏡頭變動：挑視野內的實例
  let shadowed = false, mine = { tris: 0, calls: 0 }, others = { tris: 0, calls: 0 }, last = { x: 1e9, y: 0, z: 0, yaw: 9, pitch: 9, fov: 0 }, fk = 1, sunT = 0, tPrev = performance.now(), roomPrev = 0;
  const fr = new T.Frustum(), PM = new T.Matrix4(), box = new T.Box3(), dir = new T.Vector3();
  const flush = (m, n) => { m.count = n; m.visible = n > 0; for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };
  function refill(cam) {
    const ex = cam.position.x, ez = cam.position.z, eN = -ez;
    PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(PM); for (const p of fr.planes) p.constant += 3.5; // 餘裕：小幅轉頭不必立刻重填
    let tris = 0, calls = 0; const tc = {};
    for (const [k, o] of Object.entries(sets)) {
      const cnt = [0, 0, 0]; let near0 = 0;
      for (const t of o.list) {
        const d = Math.hypot(t.x - ex, t.n - eN); if (d > (t.far ? t.far + (V25 ? V25.TREE25.h[2] + 1 : 0) : 900)) { t.lod = -1; continue; }
        if (V25) { // 交界帶內兩級同時送出，由著色器的互補抖動接手
          box.min.set(t.x - t.cr * 1.3, t.y - 1, -t.n - t.cr * 1.3); box.max.set(t.x + t.cr * 1.3, t.y + t.h * 1.1, -t.n + t.cr * 1.3); if (!fr.intersectsBox(box)) continue;
          for (let l = 0; l < 3; l++) { const m = o.lods[l], q = o.bd[l]; if (!m || d < q[0] - 1 || d > q[3] + 1) continue; m.instanceMatrix.array.set(t.F, cnt[l] * 16); m.instanceColor.array.set(t.c, cnt[l] * 3); cnt[l]++; t.lod = l; }
          continue; }
        const e0 = o.tri[0] > 3000 ? K.lod0 : K.lod0 * 2, e1 = LOD_AT[1] * K.r, h = 2; // 遲滯 ±2 m
        let l = d < e0 + (t.lod === 0 ? h : -h) ? 0 : d < e1 + (t.lod >= 0 && t.lod <= 1 ? h : -h) ? 1 : 2; if (!o.lods[2] && l === 2) l = 1; if (l === 0 && o.tri[0] > 3000 && near0 >= 2) l = 1; if (l === 0) near0++;
        t.lod = l; box.min.set(t.x - t.cr * 1.3, t.y - 1, -t.n - t.cr * 1.3); box.max.set(t.x + t.cr * 1.3, t.y + t.h * 1.1, -t.n + t.cr * 1.3); if (!fr.intersectsBox(box)) continue;
        const m = o.lods[l]; m.instanceMatrix.array.set(t.F, cnt[l] * 16); m.instanceColor.array.set(t.c, cnt[l] * 3); cnt[l]++;
      }
      o.lods.forEach((m, l) => { if (!m) return; flush(m, cnt[l]); if (cnt[l]) { calls++; tris += cnt[l] * o.tri[l]; } }); tc[k] = cnt;
    }
    // 林下植被：先收集視野內實例並依距離分桶，再決定半徑係數
    const town = api.veg26 && qual === 'high' && (() => { const [u, v] = api.W2.toC(ex, eN); return u > -10 && u < 250 && Math.abs(v) < 250; })(); // M26：層主 2026-12-26 放寬高畫質面數，人在平原城區時草花不因預算縮半徑
    const room = town ? 420000 : Math.max(8000, Math.min(K.cap, BUDGET.tris - others.tris - tris)), roomCalls = town ? 99 : Math.max(2, BUDGET.calls - others.calls - calls), names = Object.keys(KINDS).filter((k) => batches[k]).slice(0, roomCalls), hist = new Float64Array(24), sel = {};
    for (const k of names) { const b = batches[k], S = (sel[k] = []); for (const c of b.cells) { const dc = Math.hypot(c.x - ex, c.n - eN); if (dc - 12 > b.r) continue; box.min.set(c.x - 9, c.y - 9, -c.n - 9); box.max.set(c.x + 9, c.y + 10, -c.n + 9); if (dc > 14 && !fr.intersectsBox(box)) continue; for (const i of c.i) { const a = i * 16, dx = b.F[a + 12] - ex, dz = b.F[a + 14] - ez, d = Math.hypot(dx, dz); if (d > b.r || (d > 5 && dx * dir.x + dz * dir.z < -2)) continue; S.push(i, d); hist[Math.min(23, Math.floor((d / b.r) * 24))] += b.tri; } } }
    let f = 24, acc = 0; for (let i = 0; i < 24; i++) { acc += hist[i]; if (acc > room) { f = i; break; } }
    const want = Math.max(0.2, f / 24); fk = Math.abs(want - fk) < 0.05 && want >= fk ? fk : want; // 小幅變動不動半徑，避免來回閃
    for (const k of Object.keys(batches)) { const b = batches[k], S = sel[k]; let n = 0; if (S) { const uR = b.mesh.material.userData.uR, goal = b.r * fk, r = V25 ? Math.max(goal, uR.value) : goal, A = b.mesh.instanceMatrix.array, Cc = b.mesh.instanceColor.array; for (let q = 0; q < S.length; q += 2) { if (S[q + 1] > r) continue; const i = S[q]; for (let v = 0; v < 16; v++) A[n * 16 + v] = b.F[i * 16 + v]; Cc[n * 3] = b.C[i * 3]; Cc[n * 3 + 1] = b.C[i * 3 + 1]; Cc[n * 3 + 2] = b.C[i * 3 + 2]; n++; } if (V25) b.goal = goal; else uR.value = r; } flush(b.mesh, n); if (n) { calls++; tris += n * b.tri; } b.live = n; }
    mine = { tris, calls }; info.live = { tris, calls, others: { ...others }, radius: +fk.toFixed(2), trees: tc };
  }
  const shown = () => { for (let o = root; o; o = o.parent) if (!o.visible) return false; return true; };
  const scene = api.scene, prevB = scene.onBeforeRender, prevA = scene.onAfterRender;
  let live = false;
  scene.onBeforeRender = function (r, s, cam, rt) {
    prevB.call(this, r, s, cam, rt); live = false;
    if (rt || !shown()) return; live = true;
    const now = performance.now(), dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now; U.uT.value += dt; for (const t of tickers) t(); if (V25) for (const k in batches) { const b = batches[k], u = b.mesh.material.userData.uR; if (b.goal && u.value !== b.goal) u.value += (b.goal - u.value) * (1 - Math.exp(-dt * (b.goal < u.value ? 5 : 1.2))); } // 半徑慢慢追上，不瞬間變
    if (now - sunT > 1000 && api.sun) { sunT = now; U.uSun.value.copy(api.sun.position).sub(api.sun.target.position).normalize(); }
    const p = cam.position; U.uEye.value.copy(p); const ex = api.explore && api.explore(), walk = !!(ex && ex.st && ex.st.mode !== 'fly'); U.uP.value.set(p.x, p.y - W1.EYE, p.z, walk ? 1 : 0);
    cam.getWorldDirection(dir); const yaw = Math.atan2(dir.x, dir.z), room = BUDGET.tris - others.tris;
    if (Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 0.7 && Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw))) < 0.03 && Math.abs(dir.y - last.pitch) < 0.03 && cam.projectionMatrix.elements[0] === last.fov && Math.abs(room - roomPrev) < 12000) return;
    last = { x: p.x, y: p.y, z: p.z, yaw, pitch: dir.y, fov: cam.projectionMatrix.elements[0] }; roomPrev = room;
    refill(cam);
  };
  scene.onAfterRender = function (r, s, cam) { prevA.call(this, r, s, cam); if (live && !shadowed) others = { tris: r.info.render.triangles - mine.tris, calls: r.info.render.calls - mine.calls }; shadowed = false; };
  const ex = api.explore && api.explore(); if (trees.length && ex && ex.forceShadow) ex.forceShadow(); // 樹影補進既有的靜態陰影圖（只重畫一次）
  info.state = 'ok'; info.ms = Math.round(performance.now() - t0); info.listTrees = trees.filter((t) => !t.m22).map((t) => { const L = M21.lat(t.x, t.n, 60); return [t.kind, L ? Math.round(L.d) : null, L ? +L.o.toFixed(1) : null, +t.h.toFixed(1)]; });
  Object.defineProperty(info, 'debug', { value: { height, occAt, kinds, trees, sets }, enumerable: false }); // 驗證用，不進狀態輸出
  return info;
}
