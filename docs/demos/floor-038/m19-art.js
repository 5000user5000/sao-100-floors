// AI-assisted（Claude Code）· 第 38 層 M19 林口大地形對照（&ridge=1；A＝M18／B＝M19）：依實測落點配置的六塊層狀岩壁／遠山岩稜補丁。
// 只在 &art=17&mouth=1&ridge=1 由 m18-art.js 動態載入；沒有 ridge 時本檔不下載，M17／M18 完全照舊。沒有新素材：沿用 M18 的岩石材質（m18-rock）與九張貼圖。
// 做法：每塊補丁各有一張自己的格網（W1 的 a／b 座標），高度＝地表＋抬升；抬升在補丁邊緣歸零並下埋，所以不懸空、沒有方盒。
//   沒有通用崖帶、沒有坡度條件、沒有視廊壓頂：只有 PATCH 表列的六塊（v17-c 左高崖、v17-d 右大壁、C 遠山三座、D 遠方台地）。
//   抬升＝大尺度山塊 × 寬稜線 × 沖溝，再依絕對高程切成不等厚岩層（陡階＋緩台）；格距 ≥ 特徵寬的 1/4，不出細針。
//   保護：離 v17-c 或 v17-d 85 m 內一律不抬（85–115 m 漸入）；地表低於各補丁的高程門檻不抬（近景兩塊 ≥ 149 m，所以 125 m 以下沒有任何近景抬升）；
//   兩塊近景另依視線方位裁切（不伸進河谷／林口視廊）；小徑、道路、水面、建物處不抬。不加碰撞。
// 預算：M18 的 rk-cliff／rk-slope 不再隱藏（A、B 都看得到 M18 細節），M19 只是外加，上限 23500 面（中 70%、低 45%，且不超過 M18 上限餘額）；超額自動放粗。
//   面法線（不共用頂點）、每塊補丁一個網格（最多 6 個 draw call），不做距離隱藏。建置分段讓出主執行緒，網格分幀亮出。
const ADD_MAX = 23500;
// r＝格網範圍 [a0,a1,b0,b1]；c＝橢圓 [中心 a, 中心 b, 半徑 a, 半徑 b]；H＝最大抬升；g＝[高程門檻, 漸入]；s＝造型尺度；fe＝邊緣漸隱高度；rt／wt＝道路／水面 [不抬, 漸入]
const PATCH = [
  { id: 'c-wall', r: [98, 246, -124, -36], c: [172, -80, 72, 42], cell: 3, share: 0.13, H: 48, g: [150, 20], bed: 7.5, s: 60, sink: 1.5, fe: 2.5, w: 0.55, far: 0, view: 'C', rt: [12, 18], wt: [2, 7] },
  { id: 'd-wall', r: [-330, -90, 22, 360], c: [-211, 186, 118, 171], cell: 4.5, share: 0.22, H: 38, g: [125, 32], bed: 8, s: 75, sink: 2, fe: 10, foot: 0.42, w: 0.55, far: 0, view: 'D', rt: [12, 18], wt: [2, 7] },
  { id: 'c-peak', r: [1900, 2640, -470, 410], c: [2270, -30, 360, 430], cell: 17, share: 0.2, H: 125, hk: 0.55, g: [180, 130], bed: 44, s: 340, sink: 10, fe: 10, w: 0.3, far: 1, rt: [25, 45], wt: [6, 25] },
  { id: 'c-peak2', r: [2850, 3810, 360, 1180], c: [3330, 770, 470, 400], cell: 22, share: 0.15, H: 165, g: [180, 150], bed: 58, s: 420, sink: 12, fe: 12, w: 0.3, far: 1, rt: [25, 45], wt: [6, 25] },
  { id: 'c-peak3', r: [2660, 3340, -970, -410], c: [3000, -690, 330, 270], cell: 22, share: 0.08, H: 130, hk: 0.55, g: [180, 140], bed: 50, s: 360, sink: 12, fe: 12, w: 0.3, far: 1, rt: [25, 45], wt: [6, 25] },
  { id: 'd-mesa', r: [-1170, -110, 1500, 2180], c: [-640, 1840, 520, 330], cell: 20, share: 0.17, H: 95, hk: 0.77, g: [45, 70], bed: 30, s: 300, sink: 10, fe: 9, w: 0.3, far: 1, rt: [25, 45], wt: [6, 25] },
];

export async function initRidge(c) {
  const { T, W1, M8, geo, qual, rock, group, meshes, ground, eyeC, eyeD, cap } = c, t0 = performance.now();
  const { toW, fromW, fbm, ss } = W1;
  const old = []; // M18 的崖面與坡面岩留著不動（不隱藏、不改 visible）
  const given = (c.old || []).reduce((a, m) => a + ((m.userData && m.userData.tris) || 0), 0), room = cap - given >= 4000 ? cap - given : cap; // cap 若含可挪用的兩桶就扣回
  const budget = Math.max(0, Math.floor(Math.min(ADD_MAX, room) * (qual === 'low' ? 0.45 : qual === 'medium' ? 0.7 : 1)));
  const info = { state: 'loading', mode: 'A', quality: qual, budget, hiddenM18: { meshes: [], tris: 0 }, tris: 0, meshes: 0, tiers: [], buildMs: 0, switches: 0 };
  window.__m19 = info; document.body.dataset.m19 = 'loading';
  if (budget < 3000) throw new Error(`可外加的面數只有 ${budget}（需要 3000 以上）`);
  let tick = performance.now();
  const breathe = async () => { if (performance.now() - tick > 9) { await new Promise((r) => setTimeout(r, 0)); tick = performance.now(); } };
  const [cA, cB] = toW(eyeC[0], eyeC[1]), [dA, dB] = eyeD ? toW(eyeD[0], eyeD[1]) : [0, 0];
  const VIEW = { // 近景兩塊：只留在實測崖壁的方位內（往河谷一側歸零）
    C: (a, b) => ss((-0.31 - (b - cB) / Math.max(20, a - cA)) / 0.09),
    D: (a, b) => (eyeD ? ss((-0.68 - (a - dA) / Math.max(20, b - dB)) / 0.17) : 1),
  };

  function field(p, a, b, x, n) { // → [地表高, 抬升, 沖溝, 岩層色差]
    const g = ground(x, n), s = p.s, da = (a - p.c[0]) / p.c[2], db = (b - p.c[1]) / p.c[3];
    const e = 1 - da * da - db * db + 0.55 * (fbm(a / (s * 0.35) + p.H, b / (s * 0.35) - 3) - 0.5);
    if (e <= 0 || M8.solidAt(x, n)) return [g, 0, 0, 1];
    const near = Math.min(Math.hypot(x - eyeC[0], n - eyeC[1]), eyeD ? Math.hypot(x - eyeD[0], n - eyeD[1]) : 1e9);
    let m = ss(e / 0.5) * ss((g - p.g[0]) / p.g[1]) * ss((near - 85) / 30);
    if (p.view) m *= VIEW[p.view](a, b);
    if (m < 0.02) return [g, 0, 0, 1];
    const R = p.rt[0] + p.rt[1], rq = M8.nearRoute ? M8.nearRoute(x, n, R) : null;
    let dr = rq ? rq.d : R;
    if (!p.far) { const tr = geo.trail(x, n); if (tr && tr.d < dr) dr = tr.d; }
    m *= ss((dr - p.rt[0]) / p.rt[1]);
    const wd = M8.waterDepth(x, n, g);
    if (wd !== -1) m *= ss((-wd - p.wt[0]) / p.wt[1]);
    if (m < 0.02) return [g, 0, 0, 1];
    const big = fbm(a / s + p.H * 0.1, b / (s * 0.8) - 1.7), rid = 1 - Math.abs(2 * fbm(a / (s * 0.55) + 5, b / (s * 0.55) - 2 + p.H) - 1); // 山塊（缺口）＋寬稜線
    const cut = ss((1 - Math.abs(2 * fbm(a / (s * 0.45) + 9, b / (s * 0.45) + 2) - 1) - 0.62) / 0.3);
    const raw = p.H * (p.hk || 1) * m * (0.25 + 0.75 * ss((big - 0.3) / 0.35)) * (0.4 + 0.8 * ss((rid - 0.35) / 0.6)) * (1 - 0.4 * cut);
    if (raw < 0.05) return [g, 0, 0, 1];
    const bed = p.bed, u0 = (g + raw + 0.035 * a + 0.25 * bed * fbm(a / (s * 0.4), b / (s * 0.4) + 7)) / bed, u = u0 + 0.3 * Math.sin(u0 * 1.7 + 1.3) + 0.2 * Math.sin(u0 * 0.61), i = Math.floor(u), f = u - i, fq = f < 0.75 ? f * 0.2 : 0.15 + (f - 0.75) * 3.4;
    const h = Math.sin(i * 12.9898) * 43758.5453;
    return [g, Math.max(0, raw + (i + fq - u) * bed * ss(raw / (0.8 * bed))), cut, 0.88 + 0.24 * (h - Math.floor(h))];
  }

  async function sample(p, cell) {
    const [a0, a1, b0, b1] = p.r, na = Math.ceil((a1 - a0) / cell), nb = Math.ceil((b1 - b0) / cell), W = na + 1, nv = W * (nb + 1);
    const P = new Float32Array(nv * 3), L = new Float32Array(nv), K = new Float32Array(nv), V = new Float32Array(nv * 3);
    for (let j = 0; j <= nb; j++) {
      for (let i = 0; i <= na; i++) {
        const a = a0 + i * cell, b = b0 + j * cell, [x, n] = fromW(a, b), o = j * W + i, [g, l, k, band] = field(p, a, b, x, n);
        L[o] = l; K[o] = k; P[o * 3] = x; P[o * 3 + 1] = g + l - p.sink * (1 - ss(l / p.fe)); P[o * 3 + 2] = -n;
        V[o * 3] = band * (0.95 + 0.14 * fbm(a / (p.s * 0.6) + 2, b / (p.s * 0.6) - 6)); V[o * 3 + 1] = fbm(a / (cell * 5) - 3, b / (cell * 5) + 8); V[o * 3 + 2] = fbm(a / (cell * 3) + 1, b / (cell * 3) + 5);
      }
      await breathe();
    }
    let q = 0;
    const on = new Uint8Array(na * nb);
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const o = j * W + i; if (Math.max(L[o], L[o + 1], L[o + W], L[o + W + 1]) > 0.36 * p.fe) { on[j * na + i] = 1; q++; } }
    return { P, L, K, V, on, q, na, nb, W, cell };
  }

  const mine = [];
  let total = 0;
  for (const p of PATCH) {
    const max = Math.floor(budget * p.share);
    let F = null, cell = p.cell;
    for (let k = 0; k < 4; k++) { F = await sample(p, cell); if (F.q * 2 <= max) break; cell *= Math.sqrt((F.q * 2) / max) * 1.08; F = null; }
    if (!F || !F.q) { info.tiers.push({ id: p.id, tris: 0, cell: +cell.toFixed(2) }); continue; }
    const { P, L, K, V, on, na, nb, W } = F, nt = F.q * 2;
    const pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9), A = new Float32Array(nt * 9), E = new Float32Array(nt * 12);
    const tint = p.far ? [1.2, 1.0, 0.7] : [1.1, 0.99, 0.8]; // 暖赭色；遠景更偏赭
    let k = 0;
    const tri = (i0, i1, i2) => { // 面法線朝上，繞向跟著法線
      const ax = P[i1 * 3] - P[i0 * 3], ay = P[i1 * 3 + 1] - P[i0 * 3 + 1], az = P[i1 * 3 + 2] - P[i0 * 3 + 2], bx = P[i2 * 3] - P[i0 * 3], by = P[i2 * 3 + 1] - P[i0 * 3 + 1], bz = P[i2 * 3 + 2] - P[i0 * 3 + 2];
      let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      if (y < 0) { const t = i1; i1 = i2; i2 = t; x = -x; y = -y; z = -z; }
      const m = Math.hypot(x, y, z) || 1, ny = y / m, flat = ss((ny - 0.72) / 0.2);
      for (const o of [i0, i1, i2]) {
        const edge = 1 - ss(L[o] / p.fe), tone = V[o * 3] * (1 - (p.foot || 0) * edge); // foot：近腳壓暗（d-wall）
        pos[k * 3] = P[o * 3]; pos[k * 3 + 1] = P[o * 3 + 1]; pos[k * 3 + 2] = P[o * 3 + 2];
        nor[k * 3] = x / m; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = z / m;
        A[k * 3] = Math.max(0.3, 1 - 0.5 * K[o] - 0.25 * (1 - ny) * V[o * 3 + 2]); // 凹處（沖溝、陡面）
        A[k * 3 + 1] = Math.max((p.far ? 0.5 : 1.3) * flat * (0.7 + 0.5 * V[o * 3 + 1]), (p.far ? 0.5 : 1.4) * edge); // 緩台與邊緣的綠（遠景少）
        A[k * 3 + 2] = p.far ? 0.8 * edge : p.foot ? 0.9 * edge * (0.45 + 0.55 * flat) : 0.45 * edge * flat; // 邊緣積土：接回原坡
        E[k * 4] = tone * tint[0]; E[k * 4 + 1] = tone * tint[1]; E[k * 4 + 2] = tone * tint[2]; E[k * 4 + 3] = p.w;
        k++;
      }
    };
    for (let j = 0; j < nb; j++) {
      for (let i = 0; i < na; i++) if (on[j * na + i]) { // 對角線取高差小的一邊：斜向崖線不出鋸齒
        const v00 = j * W + i, v10 = v00 + 1, v01 = v00 + W, v11 = v01 + 1;
        if (Math.abs(P[v00 * 3 + 1] - P[v11 * 3 + 1]) <= Math.abs(P[v10 * 3 + 1] - P[v01 * 3 + 1])) { tri(v00, v10, v11); tri(v00, v11, v01); } else { tri(v00, v10, v01); tri(v10, v11, v01); }
      }
      await breathe();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aC', new T.BufferAttribute(A, 3)); g.setAttribute('aT', new T.BufferAttribute(E, 4));
    g.computeBoundingSphere();
    if (!Number.isFinite(g.boundingSphere.radius)) { g.dispose(); for (const x of mine) x.geometry.dispose(); throw new Error(`M19 ${p.id} 的幾何含無效座標`); }
    const ms = new T.Mesh(g, rock);
    ms.name = `m19-${p.id}-0`; ms.castShadow = false; ms.receiveShadow = true; ms.matrixAutoUpdate = false; ms.updateMatrix(); ms.visible = false; ms.userData.tris = nt; ms.userData.items = 1;
    mine.push(ms); total += nt; info.tiers.push({ id: p.id, tris: nt, cell: +F.cell.toFixed(2) });
  }
  if (!mine.length) throw new Error('M19 沒有長出任何岩壁（六塊補丁都被保護條件排除）');
  for (const m of mine) { group.add(m); meshes.push(m); } // 併入 M18 的群組與清單：可見面數統計、卸除時釋放都沿用 M18 的流程
  info.tris = total; info.meshes = mine.length; info.buildMs = performance.now() - t0;

  let mode = 'B', shown = 0, host = true;
  const apply = () => { const b = host && mode === 'B'; mine.forEach((m, i) => { m.visible = b && i < shown; }); for (const m of old) m.visible = !b; info.mode = mode; document.body.dataset.m19Mode = mode; };
  const set = (m) => { m = m === 'B' ? 'B' : 'A'; if (m !== mode) { mode = m; info.switches++; apply(); } return mode; };
  function update(on) { // 每幀：M18 的 B 開著才顯示；首次每幀亮兩塊，分散緩衝區上傳
    if (on !== host) { host = on; apply(); }
    if (!host || mode !== 'B') return;
    if (shown < mine.length) { shown = Math.min(mine.length, shown + 2); apply(); } else if (info.state === 'loading') { info.state = 'ok'; document.body.dataset.m19 = 'ok'; }
  }
  function paint({ ui, tag, bA, bB, folded }) {
    ui.setAttribute('aria-label', 'M19 林口大地形 A／B 對照');
    tag.textContent = folded ? mode : mode === 'B' ? 'B｜M19 大地形崖壁' : 'A｜M18 Blender＋PBR';
    tag.style.color = mode === 'B' ? '#ffd98a' : '#bfe3ff';
    bA.title = 'A＝M18（切換不動鏡頭與位置）'; bB.title = 'B＝M18＋M19 層狀岩壁與遠山岩稜（沿用 M18 材質）';
    bA.setAttribute('aria-pressed', String(mode === 'A')); bB.setAttribute('aria-pressed', String(mode === 'B'));
    bA.style.background = mode === 'A' ? 'rgba(120,180,255,.35)' : 'transparent'; bB.style.background = mode === 'B' ? 'rgba(255,200,90,.35)' : 'transparent';
  }
  const drop = () => { for (const m of old) m.visible = true; delete document.body.dataset.m19; delete document.body.dataset.m19Mode; };
  info.set = set; info.toggle = () => set(mode === 'B' ? 'A' : 'B');
  apply();
  const label = `\nM19 大地形（ridge=1）：${mine.length} 網格／${(total / 1e3).toFixed(1)}k 面（${info.tiers.map((t) => `${t.id} ${(t.tris / 1e3).toFixed(1)}k@${t.cell} m`).join('、')}）｜外加於 M18（不隱藏 M18 岩面），上限 ${(budget / 1e3).toFixed(1)}k 面｜建置 ${info.buildMs.toFixed(0)} ms（分段）`;
  return { update, set, paint, drop, mode: () => mode, info, label };
}
