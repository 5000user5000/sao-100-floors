// AI-assisted（Claude Code）· 第 38 層 M21 觀景石台 A v0.3：three 端量體（由 m21-build 呼叫；資料全部來自 m21-vista.js）。
// 1. 細格地表片：淺潭＋左台、右台各一張 2.5 m 格網，高度＝M8.groundY（與步行、碰撞同一個函式），顏色與近景地表片同式（api.colorAt）。
//    材質跟著近景地表片走（M20 換材質時一併換），但帶 M21_NOCUT 定義；建好後才開 m3 的挖空遮罩（api.setCut21），框外地表照舊。
// 2. 淺潭水面與岸邊岩塊；3. 白色三跨巨拱（四墩、分階基座、壁柱、拱券、檐部、斷裂兩端）與殘柱。巨拱用 ASH 系顏色，m21-art 會歸入整塊切石類。
import * as M21 from './m21-world.js';

export function buildVista21(api, b, wb, COL) {
  const { THREE, M8, W1 } = api, V = M21.VISTA21, { lerp, rnd } = W1, P = b.P, stat = { patches: [], arc: null };
  const { ROCK, ROCK2 } = COL, ASH = [0.88, 0.85, 0.78], ASH2 = [0.80, 0.77, 0.69], ASH3 = [0.73, 0.70, 0.62]; // 巨拱專用暖白（m21-art 的 arc 類）

  // ---------------------------------------------------------------- 1. 細格地表片
  const nearMesh = () => api.scene.getObjectByName('m8-near-terrain');
  const own = new THREE.MeshLambertMaterial({ vertexColors: true }), cache = new Map();
  const nocut = (src) => {
    if (!src) return own;
    let m = cache.get(src); if (m) return m;
    m = src.clone(); m.name = `${src.name || 'm8-near'}-m21`;
    const f = src.onBeforeCompile; if (typeof f === 'function') m.onBeforeCompile = (sh, r) => f.call(src, sh, r);
    m.defines = Object.assign({}, src.defines, { M21_NOCUT: '' });
    const ck = src.customProgramCacheKey; m.customProgramCacheKey = () => `${ck ? ck.call(src) : ''}|m21-nocut`;
    cache.set(src, m); return m;
  };
  const meshes = [];
  for (const C of M21.CUTS) {
    const R = C.P, cell = 2.5, nd = Math.ceil((R.d1 - R.d0) / cell), nk = Math.ceil((R.k1 - R.k0) / cell), sd = (R.d1 - R.d0) / nd, sk = (R.k1 - R.k0) / nk, W = nk + 1, NV = (nd + 1) * W;
    const H = new Float32Array(NV), X = new Float32Array(NV), N = new Float32Array(NV);
    const TG = api.terrain && api.terrain.gridY; // 框邊 4 格內漸變到 18 m 遠景地表的高度，接縫不錯層（框內 12 m 不塑形，差值只有原地表的細起伏）
    for (let i = 0; i <= nd; i++) for (let j = 0; j <= nk; j++) {
      const k = i * W + j, p = V.xn(R.d0 + i * sd, R.k0 + j * sk), e = Math.min(i, nd - i, j, nk - j); X[k] = p[0]; N[k] = p[1]; H[k] = M8.groundY(p[0], p[1]);
      if (TG && e < 4) { const g = TG(p[0], p[1]); if (g === g) H[k] = lerp(g, H[k], (e / 4) * (e / 4) * (3 - 2 * (e / 4))); }
    }
    const border = []; // 外框一圈（裙邊往下 0.8 m，蓋住與框外地表之間的細縫）
    for (let j = 0; j < nk; j++) border.push(j); for (let i = 0; i < nd; i++) border.push(i * W + nk); for (let j = nk; j > 0; j--) border.push(nd * W + j); for (let i = nd; i > 0; i--) border.push(i * W);
    const pos = new Float32Array((NV + border.length) * 3), col = new Float32Array((NV + border.length) * 3);
    for (let i = 0; i <= nd; i++) for (let j = 0; j <= nk; j++) {
      const k = i * W + j, h = H[k];
      const gd = (H[i < nd ? k + W : k] - H[i > 0 ? k - W : k]) / (sd * (i > 0 && i < nd ? 2 : 1)), gk = (H[j < nk ? k + 1 : k] - H[j > 0 ? k - 1 : k]) / (sk * (j > 0 && j < nk ? 2 : 1));
      const c = api.colorAt(X[k], N[k], h, gd * V.Dv[0] + gk * V.Kv[0], gd * V.Dv[1] + gk * V.Kv[1]);
      pos.set([X[k], h, -N[k]], k * 3); col.set(c, k * 3);
    }
    border.forEach((k, s) => { pos.set([X[k], H[k] - 0.8, -N[k]], (NV + s) * 3); col.set(col.subarray(k * 3, k * 3 + 3), (NV + s) * 3); });
    const idx = [];
    for (let i = 0; i < nd; i++) for (let j = 0; j < nk; j++) { const a = i * W + j, c = a + W; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    { // 朝上：第一個三角形的法線 y 為負就整張翻面
      const t = (o) => [pos[idx[o] * 3], pos[idx[o] * 3 + 1], pos[idx[o] * 3 + 2]], A = t(0), B = t(1), Cc = t(2);
      const ny = (B[2] - A[2]) * (Cc[0] - A[0]) - (B[0] - A[0]) * (Cc[2] - A[2]);
      if (ny < 0) for (let o = 0; o < idx.length; o += 3) { const s = idx[o + 1]; idx[o + 1] = idx[o + 2]; idx[o + 2] = s; }
    }
    for (let s = 0; s < border.length; s++) { const a = border[s], c = border[(s + 1) % border.length], a2 = NV + s, c2 = NV + ((s + 1) % border.length); idx.push(a, c, c2, a, c2, a2, a, c2, c, a, a2, c2); } // 裙邊兩面都畫
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, nocut(nearMesh() && nearMesh().material));
    m.name = `m21-vista-ground-${C.id}`; m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false;
    m.onBeforeRender = () => { const p = nearMesh(), want = nocut(p && p.material); if (m.material !== want) m.material = want; }; // M20 換掉近景材質時下一幀跟上
    meshes.push(m); stat.patches.push({ id: C.id, cells: nd * nk, tris: idx.length / 3 });
  }

  // ---------------------------------------------------------------- 共用：朝外面（依外向量自動定繞向）
  const fK = (k, d) => V.xn(d, k);
  const up = (a, c, d, out) => { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; return (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2] >= 0; };
  const qo = (a, c, d, e, k, out) => { if (up(a, c, d, out)) b.quad(a, c, d, e, k); else b.quad(a, e, d, c, k); };
  const tO = (bb, a, c, d, k, out) => { if (up(a, c, d, out)) bb.tri(a, c, d, k); else bb.tri(a, d, c, k); };
  const KD = (k, d, y) => P(...fK(k, d), y); // (K, D, 高) → three 座標
  const dirK = (s) => { const v = [V.Kv[0] * s, 0, -V.Kv[1] * s]; return v; }, dirD = (s) => [V.Dv[0] * s, 0, -V.Dv[1] * s];
  const UP = [0, 1, 0], DN = [0, -1, 0];
  function blk(k0, k1, d0, d1, y0, y1, k, kt = k, bottom = false) { // K／D 軸向的實心方塊（六面朝外；預設不畫底）
    const c = (kk, dd, y) => KD(kk, dd, y);
    qo(c(k0, d0, y0), c(k1, d0, y0), c(k1, d0, y1), c(k0, d0, y1), k, dirD(-1));
    qo(c(k0, d1, y0), c(k1, d1, y0), c(k1, d1, y1), c(k0, d1, y1), k, dirD(1));
    qo(c(k0, d0, y0), c(k0, d1, y0), c(k0, d1, y1), c(k0, d0, y1), k, dirK(-1));
    qo(c(k1, d0, y0), c(k1, d1, y0), c(k1, d1, y1), c(k1, d0, y1), k, dirK(1));
    qo(c(k0, d0, y1), c(k1, d0, y1), c(k1, d1, y1), c(k0, d1, y1), kt, UP);
    if (bottom) qo(c(k0, d0, y0), c(k1, d0, y0), c(k1, d1, y0), c(k0, d1, y0), k, DN);
  }

  // ---------------------------------------------------------------- 2. 淺潭
  if (V.ON) { const Pd = V.POND, K = 44, pt = (a, s) => { const p = V.xn(Pd.d + Math.sin(a) * Pd.hd * s, Pd.k + Math.cos(a) * Pd.hk * s); return wb.P(p[0], p[1], Pd.y); }, c0 = wb.P(...V.xn(Pd.d, Pd.k), Pd.y);
    for (let i = 0; i < K; i++) { const a0 = (i / K) * Math.PI * 2, a1 = ((i + 1) / K) * Math.PI * 2; tO(wb, c0, pt(a0, 1.04), pt(a1, 1.04), [0.2, 0.47, 0.5], UP); }
    for (const r of V.POND_ROCKS) { const g = M8.groundY(r.x, r.n); b.prism(r.x, r.n, r.r, g - 0.6, g + r.h * 0.7, 6, ROCK2); b.prism(r.x + r.r * 0.15, r.n - r.r * 0.1, r.r * 0.62, g + r.h * 0.7, g + r.h, 5, ROCK); }
  }

  // ---------------------------------------------------------------- 3. 白色三跨巨拱
  if (V.ON) { const A = V.ARC, D0 = A.d - A.pd / 2, D1 = A.d + A.pd / 2, hk = A.pw / 2, bases = V.pierBase(M8.groundY), SEG = 28;
    for (const pb of bases) { // 分階基座（坡側一階一階往下收）＋墩座＋墩身＋拱腳線腳＋前後壁柱＋墩頂到檐底的實心段
      const kc = pb.k, top = pb.hi + 2, tiers = Math.max(1, Math.ceil((pb.hi - pb.lo) / 8));
      for (let t = tiers; t >= 1; t--) { const e = 5 + 3 * t; blk(kc - hk - e, kc + hk + e, D0 - e, D1 + e, pb.lo - 4, top - 8 * (t - 1), ASH3, ASH2); }
      blk(kc - hk - 2.5, kc + hk + 2.5, D0 - 2.5, D1 + 2.5, top, top + 5, ASH2);
      blk(kc - hk, kc + hk, D0, D1, top + 5, A.spring, ASH, ASH2);
      blk(kc - hk - 1.8, kc + hk + 1.8, D0 - 1.8, D1 + 1.8, A.spring - 5, A.spring + 1, ASH2, ASH2, true);
      blk(kc - hk, kc + hk, D0, D1, A.spring + 1, A.ent0, ASH);
      for (const s of [-1, 1]) for (const dd of [D0 - 2.2, D1]) blk(kc + s * (hk - 4) - 2.5, kc + s * (hk - 4) + 2.5, dd, dd + 2.2, top + 5, A.ent0, ASH2);
    }
    const spandrel = (kc, th0, th1, edge) => { // 拱券（半徑 rad、拱腳 spring）上方到檐底的實心牆；th 為角度（0＝右拱腳、π＝左拱腳）
      const pts = []; for (let i = 0; i <= SEG; i++) { const th = lerp(th0, th1, i / SEG); pts.push([kc + A.rad * Math.cos(th), A.spring + A.rad * Math.sin(th)]); }
      for (let i = 0; i < SEG; i++) {
        const [ka, ya] = pts[i], [kb, yb] = pts[i + 1];
        qo(KD(ka, D0, ya), KD(kb, D0, yb), KD(kb, D0, A.ent0), KD(ka, D0, A.ent0), ASH, dirD(-1));
        qo(KD(ka, D1, ya), KD(kb, D1, yb), KD(kb, D1, A.ent0), KD(ka, D1, A.ent0), ASH, dirD(1));
        const mk = (ka + kb) / 2, my = (ya + yb) / 2, out = [0, A.spring - my, 0]; const kd = dirK(kc - mk); out[0] = kd[0]; out[2] = kd[2]; // 拱腹朝拱心
        qo(KD(ka, D0, ya), KD(kb, D0, yb), KD(kb, D1, yb), KD(ka, D1, ya), ASH3, out);
      }
      if (edge) { const [ke, ye] = pts[SEG]; qo(KD(ke, D0, ye), KD(ke, D1, ye), KD(ke, D1, A.ent0), KD(ke, D0, A.ent0), ASH2, dirK(edge)); } // 斷面
      return pts;
    };
    for (let i = 0; i < A.ks.length - 1; i++) spandrel((A.ks[i] + A.ks[i + 1]) / 2, Math.PI, 0, 0);
    // 斷裂兩端：外側再起半個拱（左斷在約 47°、右斷在約 40°），檐部三層各斷在不同位置
    const kL = A.ks[0] - 87, kR = A.ks[3] + 87, bL = A.ks[0] - hk - A.broken, bR = A.ks[3] + hk + A.broken + 6;
    spandrel(kL, 0, Math.acos((bL - kL) / A.rad), -1);
    spandrel(kR, Math.PI, Math.acos((bR - kR) / A.rad), 1);
    const ent = [[A.ent0, A.ent0 + 10, 0.8, -2, 3], [A.ent0 + 10, A.ent0 + 20, 0, 5, -4], [A.ent0 + 20, A.top, 3, 11, 9]]; // [底, 頂, 前後挑出, 左端退縮, 右端退縮]
    for (const [y0, y1, ov, l, r] of ent) blk(bL + l, bR - r, D0 - ov, D1 + ov, y0, y1, y1 >= A.top ? ASH2 : ASH, ASH2, ov > 0);
    for (let j = 0; j < 5; j++) { const s = j % 2 ? 1 : -1, k0 = s < 0 ? bL + 11 + 7 * j : bR - 9 - 6 * j; blk(k0 - 3 - 3 * rnd(j, 5), k0 + 3, D0 + 4 + 6 * j, D0 + 12 + 6 * j, A.top, A.top + 2 + 4 * rnd(j, 9), ASH2); } // 檐頂殘塊
    stat.arc = { piers: bases.map((p) => [+p.lo.toFixed(1), +p.hi.toFixed(1)]), span: A.ks[1] - A.ks[0], top: A.top };
    for (const [kc, od, hw, ytop] of V.RELICS) { // 殘柱：基座＋柱身＋斷在不同高度的柱頭殘段
      const p = V.xn(A.d + od, kc); let lo = 1e9; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const q = V.xn(A.d + od + c * (hw + 2), kc + a * (hw + 2)); lo = Math.min(lo, M8.groundY(q[0], q[1])); }
      const g = M8.groundY(p[0], p[1]), dd = A.d + od;
      blk(kc - hw - 2.5, kc + hw + 2.5, dd - hw - 2.5, dd + hw + 2.5, lo - 3, g + 4, ASH3, ASH2);
      blk(kc - hw, kc + hw, dd - hw, dd + hw, g + 4, ytop, ASH, ASH2);
      blk(kc - hw * 0.9, kc + hw * 0.3, dd - hw * 0.9, dd + hw * 0.6, ytop, ytop + 6 + 8 * rnd(kc, 3), ASH, ASH2);
    }
  }

  // ---------------------------------------------------------------- 4. 台頂樹群與崖腳林帶：追加到 m3 遠景錐樹（InstancedMesh），M20 會一併換成樹群
  { const cones = api.trees, list = V.vistaTrees(M8.groundY, M8.nearRoute);
    stat.trees = 0;
    if (cones && cones.isInstancedMesh && cones.count + list.length <= cones.instanceMatrix.count) {
      const m4 = new THREE.Matrix4(), c = new THREE.Color();
      for (const [x, n, y, r, h, dark] of list) {
        const t = rnd(Math.round(x), Math.round(n) + 1), i = cones.count++;
        cones.setMatrixAt(i, m4.makeScale(r, h, r).setPosition(x, y - 0.8, -n));
        if (cones.instanceColor) cones.setColorAt(i, dark ? c.setRGB(0.05 + 0.04 * t, 0.19 + 0.08 * t, 0.09 + 0.04 * t) : c.setRGB(0.11 + 0.06 * t, 0.3 + 0.1 * t, 0.13 + 0.05 * t));
        stat.trees++;
      }
      cones.instanceMatrix.needsUpdate = true; if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
    }
  }

  return { meshes, stat, enableCut: () => { if (api.setCut21) api.setCut21(M21.CUTS); } };
}
