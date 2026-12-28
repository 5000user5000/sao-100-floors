// AI-assisted（Claude Code）· 第 38 層 M21 下山道「接地與穿模」稽核（只在網址帶 qa=21 時由 m8-explore 載入，等 pass2 三項就緒後執行）。human_reviewed: false
// 量的是「實際畫出來的網格」，不讀解析地形：把鏡頭移到各站，讓 4 m 近景地表片重建，再把附近所有可見三角形放進 1 m 格，
// 對每個 (x, n) 取垂直線與三角形的交點。結果在 window.__m21qa（主控台也列摘要）。只量測，不改場景。
// 判準：
//   懸空：量體最低一圈的每一點都離下方實際表面 > 3 cm；露底：有接觸，但底圈某處離地 > 3 cm；全埋：整塊都在地表下。
//   路面：逐 1 m 沿主路與岔路，橫向取點。吃掉＝最上層是地表而不是路面；白片＝最上層是 M8 白盒路帶；疊面＝兩層路面相距 < 1 cm（會閃爍；石板另有較大的 polygonOffset，門檻 0.4 cm）；直立邊＝路面最外緣到地表的落差 > 5 cm。
//   岩皮：m21-skin 只屬於一個三角形的邊＝自由邊；中點高出地表 > 3 cm、又沒貼住別的網格＝外露的薄片邊。
//   路面外露邊：路面網格的自由邊離下方表面 > 3 cm（端面、薄片）。
//   模組（m21-kit 的實例化牆與散件）：每塊石頭逐一併入「量體」用同一門檻檢查；另逐實例查裙邊——最低一圈的頂點都必須低於實際地表 3 cm 以上，否則列為「裙邊外露」。
//   路面疊層（第十二步，overlay）：沿主路、岔路、石台、亭子地坪、橋頭以 0.25 m 格取垂直線，凡「朝上的路面或地坪」有兩層相距 < 3 cm 就列入（同一網格內的兩層也算——原本的「疊面」只比不同網格、門檻 1 cm，所以漏掉）。
//     面＝連續的鋪面；石＝單塊石板、碎石（足跡 ≤ 2.2 m、自己有側面）貼在路面上，另列並回報最小間距。相鄰命中成群，少於 3 格（約 0.1 m²）算零星邊緣。
//   微動（flicker21）：同一機位拍兩張，第二張平移 3 cm 或轉 0.2°，以路面取樣點各自投影後比色（已扣掉畫面位移）；深度衝突會整片翻色。
//   植被：根部高出實際地表 > 3 cm，或埋深 > 0.45 m；最上層是路面或量體＝長在路上／石頭上。
const TOL = 0.03;

export async function runQa21(api, ex, opt = {}) {
  const T = api.THREE, { M8, M21, W1 } = api, t0 = performance.now(), from = opt.from ?? 110, to = opt.to ?? 772, STEP = 40, HALF = STEP / 2, RAD = 78;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const R = { objects: { total: 0, floating: [], underside: [], buried: [] }, road: { samples: 0, eaten: [], white: [], fight: [], wall: [], edges: 0 }, skin: { edges: 0, open: [] }, veg: { total: 0, floating: [], deep: [], onRoad: [] }, trees: { total: 0, floating: [] }, eave: { min: 99 }, summary: null };

  // ---------------------------------------------------------------- 網格分類
  const kindOf = (m) => {
    const n = m.name || '';
    if (n === 'm8-near-terrain') return 'near';
    if (/^m21-vista-ground|^m21-water-bed$/.test(n)) return 'fine';
    if (n === 'm21-skin') return 'skin';
    if (n === 'm21-art-road' || n === 'm21-art-dirt' || n === 'm21-art-pave' || n === 'm21-art-floor' || /^m14-rd-/.test(n)) return 'road';
    if (n === 'm8-built' || n === 'm8-r21-band') return 'white';
    if (/^m21-art-(rock|stone|ashlar|wood|iron|roof|rest)$/.test(n) || n === 'm21-lamps' || n === 'm21-water-rocks') return 'obj';
    if (/^m21-kit-/.test(n)) return 'obj';
    if (/^m17-.*ground|^m17-g\d/.test(n) || (m.userData && m.userData.kind === 'ground')) return 'over';
    if (/^m20-relief|^m19-/.test(n)) return 'relief';
    return null;
  };
  const isGround = (k) => k === 'near' || k === 'fine' || k === 'over' || k === 'skin' || k === 'relief';
  const cache = new Map(); // 每個網格：世界座標三角形、連通元件（同位置頂點 5 mm 內相連）
  const prep = (m, k) => {
    const g = m.geometry, key = m.uuid; if (cache.has(key) && k !== 'near') return cache.get(key);
    const A = g.attributes.position, ix = g.index ? g.index.array : null, n1 = ix ? ix.length : A.count, nI = m.isInstancedMesh ? m.count : 1, nt = (n1 * nI) / 3, P = new Float32Array(nt * 9), v = new T.Vector3(), IM = new T.Matrix4(); m.updateWorldMatrix(true, false);
    for (let i = 0; i < nt * 3; i++) { v.fromBufferAttribute(A, ix ? ix[i % n1] : i % n1); if (m.isInstancedMesh) { if (i % n1 === 0) m.getMatrixAt(i / n1, IM); v.applyMatrix4(IM); } v.applyMatrix4(m.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = -v.z; } // 存成 (x, y, n)
    const o = { m, k, P, nt, comp: null, comps: null };
    if (k === 'obj' || k === 'skin' || k === 'road') {
      const id = new Map(), par = [], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, vid = new Int32Array(nt * 3);
      for (let i = 0; i < nt * 3; i++) { const q = `${Math.round(P[i * 3] * 200)},${Math.round(P[i * 3 + 1] * 200)},${Math.round(P[i * 3 + 2] * 200)}`; let e = id.get(q); if (e === undefined) { e = par.length; par.push(e); id.set(q, e); } vid[i] = e; }
      for (let t = 0; t < nt; t++) { const a = find(vid[t * 3]); par[find(vid[t * 3 + 1])] = a; par[find(vid[t * 3 + 2])] = a; }
      o.vid = vid; o.comp = new Int32Array(nt); o.comps = new Map();
      for (let t = 0; t < nt; t++) { const c = find(vid[t * 3]); o.comp[t] = c; let L = o.comps.get(c); if (!L) o.comps.set(c, (L = [])); L.push(t); }
    }
    cache.set(key, o); return o;
  };
  // ---------------------------------------------------------------- 每站：收集附近三角形
  let grid = null, box = null;
  const collect = (c) => {
    grid = new Map(); box = [c[0] - RAD, c[0] + RAD, c[1] - RAD, c[1] + RAD]; const meshes = [];
    api.scene.traverse((m) => { const kit = /^m21-kit-/.test(m.name || ''); if (!m.isMesh || (m.isInstancedMesh && !kit) || !m.geometry || !m.geometry.attributes.position || !vis(kit ? m.parent : m)) return; /* 模組依距離隱藏，稽核一律納入 */ const k = kindOf(m); if (k) meshes.push(prep(m, k)); });
    for (const o of meshes) for (let t = 0; t < o.nt; t++) {
      const q = t * 9, P = o.P, x0 = Math.min(P[q], P[q + 3], P[q + 6]), x1 = Math.max(P[q], P[q + 3], P[q + 6]), n0 = Math.min(P[q + 2], P[q + 5], P[q + 8]), n1 = Math.max(P[q + 2], P[q + 5], P[q + 8]);
      if (x1 < box[0] || x0 > box[1] || n1 < box[2] || n0 > box[3]) continue;
      for (let i = Math.floor(Math.max(x0, box[0])); i <= Math.floor(Math.min(x1, box[1])); i++) for (let j = Math.floor(Math.max(n0, box[2])); j <= Math.floor(Math.min(n1, box[3])); j++) { const key = i * 100003 + j; let L = grid.get(key); if (!L) grid.set(key, (L = [])); L.push(o, t); }
    }
    return meshes;
  };
  const line = (x, n) => { // 垂直線的所有交點，由高到低；細格片存在處不算近景片（那裡已挖空）
    const L = grid.get(Math.floor(x) * 100003 + Math.floor(n)), out = []; if (!L) return out; let fine = false;
    for (let s = 0; s < L.length; s += 2) {
      const o = L[s], q = L[s + 1] * 9, P = o.P, ax = P[q], an = P[q + 2], bx = P[q + 3] - ax, bn = P[q + 5] - an, cx = P[q + 6] - ax, cn = P[q + 8] - an, den = bx * cn - cx * bn; if (Math.abs(den) < 1e-9) continue;
      const px = x - ax, pn = n - an, u = (px * cn - cx * pn) / den, v = (bx * pn - px * bn) / den; if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue;
      out.push({ y: P[q + 1] + u * (P[q + 4] - P[q + 1]) + v * (P[q + 7] - P[q + 1]), o, t: L[s + 1] }); if (o.k === 'fine') fine = true;
    }
    return (fine ? out.filter((h) => h.o.k !== 'near') : out).sort((a, b) => b.y - a.y);
  };
  const groundTop = (H, lim = 1e9) => { for (const h of H) if (isGround(h.o.k) && h.o.k !== 'relief' && h.y < lim) return h; return null; };

  // ---------------------------------------------------------------- 位置說明與所屬程式段
  const loc = (x, n) => { const L = M21.lat(x, n, 60); let br = ''; for (const b of M21.BR) { const q = b.poly.query(x, n, b.hw + 3); if (q && (!L || Math.abs(L.o) > 3.2)) br = `${b.key} ${b.poly.at(q, 3).toFixed(0)} m`; } return { d: L ? +L.d.toFixed(1) : null, o: L ? +L.o.toFixed(1) : null, br }; };
  const Tr = M21.TRACE, near = (x, n, l, r) => l.some((q) => Math.hypot(x - q.x, n - q.n) < r);
  const whose = (x, n, name) => {
    const L = loc(x, n), d = L.d;
    if (name === 'm21-water-rocks') return 'm21-water 溪石'; if (/^m21-kit-/.test(name)) return name.replace('m21-kit-', 'm21-kit ');
    if (near(x, n, Tr.lamps, 0.8)) return 'm21-build 燈'; if (near(x, n, Tr.cairns, 0.9)) return 'm21-build 石堆'; if (near(x, n, [Tr.sign], 1.4)) return 'm21-build 路標';
    if (Math.hypot(x - Tr.pav.c[0], n - Tr.pav.c[1]) < Tr.pav.r + 0.3) return 'm21-build 休憩亭';
    if (near(x, n, M21.COLON, 1.9) || (M21.BR[2].poly.query(x, n, 7) && Math.abs(L.o) > 6)) return 'm21-struct 柱廊／石板';
    const A = M21.BR[0], B = M21.BR[1]; if (Math.abs(Math.hypot(x - A.pc[0], n - A.pc[1])) < A.plat.r + 0.8) return 'm21-build A 石台'; if (Math.hypot(x - B.pc[0], n - B.pc[1]) < B.plat.r + 7) return 'm21-build B 石台／踏石';
    if (Math.hypot(x - M21.FALL.lip[0], n - M21.FALL.lip[1]) < 12) return 'm21-build 瀑口';
    for (const b of M21.BR) if (b.poly.query(x, n, b.hw + 1)) return `m21-build 岔路 ${b.key} 石板／碎石`;
    if (d > M21.Z.t1[0] - 8 && d < M21.Z.t2[1] + 8) return 'm21-struct 洞與岩廊'; if (d > 312 && d < 358) return 'm21-struct 木橋'; if (d > 372 && d < 412) return 'm21-struct 山肩'; if (d > 425 && d < 470) return 'm21-struct 岩簷';
    if (d > 480 && Math.abs(L.o + 4.1) < 1) return 'm21-build 矮牆'; return 'm21-build 其他';
  };

  // ---------------------------------------------------------------- 量體
  const seen = new Set();
  const objects = (meshes, d0, d1) => {
    for (const o of meshes) if (o.k === 'obj') for (const [c, tris] of o.comps) {
      const key = `${o.m.uuid}|${c}`; if (seen.has(key)) continue; const P = o.P, q0 = tris[0] * 9; if (P[q0] < box[0] || P[q0] > box[1] || P[q0 + 2] < box[2] || P[q0 + 2] > box[3]) continue;
      let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9, y0 = 1e9, y1 = -1e9; for (const t of tris) for (let v = 0; v < 3; v++) { const q = t * 9 + v * 3; x0 = Math.min(x0, P[q]); x1 = Math.max(x1, P[q]); y0 = Math.min(y0, P[q + 1]); y1 = Math.max(y1, P[q + 1]); n0 = Math.min(n0, P[q + 2]); n1 = Math.max(n1, P[q + 2]); }
      const cx = (x0 + x1) / 2, cn = (n0 + n1) / 2, L = M21.lat(cx, cn, 60); if (!L || L.d < d0 || L.d >= d1 || Math.abs(L.o) > 45) continue; seen.add(key);
      const hgt = y1 - y0, ext = Math.max(x1 - x0, n1 - n0); if (ext > 12) continue; // 洞殼、長條護欄等另以岩皮與路面檢查
      if (/^m21-art-(wood|iron)$/.test(o.m.name) && L.d > 316 && L.d < 354) continue; // 木橋構件彼此榫接，不坐在地上
      R.objects.total++;
      const cxm = (x) => cx + (x - cx) * 0.97, cnm = (n) => cn + (n - cn) * 0.97, pts = new Map(); // 往中心縮 3%：頂點正好落在別塊邊上時不漏判
      let lowIn = true;
      for (const t of tris) for (let v = 0; v < 3; v++) { const q = t * 9 + v * 3, top = P[q + 1] > y0 + Math.max(0.05, 0.12 * hgt); pts.set(`${P[q].toFixed(2)},${P[q + 2].toFixed(2)},${top ? 1 : 0}`, [cxm(P[q]), cnm(P[q + 2]), P[q + 1], top]); }
      for (const k of [0.85, 0.7, 0.5, 0]) for (const q of [...pts.values()].filter((q) => !q[3])) pts.set(`${k}|${(q[0] * k + cx * (1 - k)).toFixed(2)},${(q[1] * k + cn * (1 - k)).toFixed(2)}`, [cx + (q[0] - cx) * k, cn + (q[1] - cn) * k, q[2], 2]); // 底面內側（壓頂、出簷四角本來就懸挑，要看中間有沒有坐實）
      let mn = 1e9, mx = -1e9, hid = 0, all = 0, base = null;
      for (const [x, n, y, top] of pts.values()) {
        const H = line(x, n), g = groundTop(H, y + 4); all++; let gap, sup = 'g';
        const odd = new Map(); for (const h of H) if (h.o.k === 'obj' && !(h.o === o && h.o.comp[h.t] === c) && h.y > y + 0.002) { const k = `${h.o.m.id}|${h.o.comp[h.t]}`; odd.set(k, (odd.get(k) || 0) + 1); }
        const inside = [...odd.values()].some((v) => v % 2), roadUp = H.find((h) => (h.o.k === 'road' || h.o.k === 'white') && h.y > y - 0.005 && h.y < y + 1.2);
        if (g && g.y >= y - 0.005) { gap = y - g.y; } else if (inside || roadUp) sup = roadUp ? 'g' : 'o', gap = roadUp ? y - roadUp.y : -0.01; else { const s = H.find((h) => h.y <= y + 0.005 && !(h.o === o && h.o.comp[h.t] === c)); gap = s ? y - s.y : 99; if (s && s.o.k === 'obj') sup = 'o'; }
        if (gap > TOL && gap < 98 && joined([x, y, n], (o2, t2) => o2.k !== 'obj' || (o2 === o && o.comp[t2] === c), 0.09)) { gap = 0; sup = 'o'; } // 坐在別的構件上（柱頭、壓頂、屋頂）
        if (g && g.y > y + 0.01) hid++; if (top !== true) { if (gap < mn) { mn = gap; base = sup; } if (!top) mx = Math.max(mx, gap); }
      }
      const row = { ...loc(cx, cn), y: +y0.toFixed(2), size: +ext.toFixed(2), h: +hgt.toFixed(2), gap: +mn.toFixed(3), max: +mx.toFixed(3), mesh: o.m.name.replace('m21-art-', ''), src: whose(cx, cn, o.m.name) };
      if (mn > TOL) R.objects.floating.push(row); else if (base === 'g' && mx > TOL && hgt < 3.2 && ext < 4.2) R.objects.underside.push(row); if (hid === all) R.objects.buried.push(row);
    }
  };

  // ---------------------------------------------------------------- 路面
  const isRoad = (h) => h.o.k === 'road' || h.o.k === 'white' || h.o.m.name === 'm21-art-ashlar' || h.o.m.name === 'm21-art-stone' || h.o.m.name === 'm21-art-rock' || h.o.m.name === 'm21-art-wood' || /^m21-kit-(slab|crack|sunk|mend|kerb)$/.test(h.o.m.name); // 模組石板也是路面
  const across = (id, d, p, r, hw, y0) => {
    const row = (o) => { const x = p[0] + r[0] * o, n = p[1] + r[1] * o, H = line(x, n).filter((h) => h.y < y0 + 1.4 && h.y > y0 - 3); return { x, n, H }; };
    for (let o = -hw + 0.25; o <= hw - 0.2; o += 0.45) {
      const { x, n, H } = row(o); if (!H.length) continue; R.road.samples++; const top = H[0], tag = { id, d: +d.toFixed(1), o: +o.toFixed(2) };
      if (!isRoad(top)) { const rd = H.find(isRoad); R.road.eaten.push({ ...tag, x: +x.toFixed(1), n: +n.toFixed(1), by: top.o.m.name, over: rd ? +(top.y - rd.y).toFixed(3) : null }); continue; }
      if (top.o.k === 'white') R.road.white.push(tag);
      const rs = H.filter((h) => h.o.k === 'road' || h.o.k === 'white'); if (rs.length > 1 && rs[0].o !== rs[1].o && rs[0].y - rs[1].y < (rs[0].o.m.name === 'm21-art-pave' ? 0.004 : 0.01)) R.road.fight.push({ ...tag, a: rs[0].o.m.name, b: rs[1].o.m.name });
    }
    for (const sd of [-1, 1]) { let last = null, done = false; R.road.edges++;
      for (let o = hw - 0.4; o <= hw + 2.4 && !done; o += 0.04) { const { H } = row(sd * o); if (!H.length) break; const top = H[0], rd = top.o.k === 'road' || top.o.k === 'white'; if (rd) { if (top.o.k === 'white') R.road.white.push({ id, d: +d.toFixed(1), o: +(sd * o).toFixed(2) }); last = top; continue; } if (last && isGround(top.o.k)) { const drop = d > M21.Z.t1[0] - 1.2 && d < M21.Z.t2[1] + 1.2 ? 0 : last.y - top.y; /* 洞內路面兩側是洞壁 */ if (Math.abs(drop) > 0.05) R.road.wall.push({ id, d: +d.toFixed(1), side: sd, drop: +drop.toFixed(3), mesh: last.o.m.name }); done = true; } else if (!last && o > hw) done = true; else if (last && top.o.k === 'obj') done = true; /* 被路邊石蓋住，量不到路緣 */ } }
  };

  // ---------------------------------------------------------------- 自由邊（只屬於一個三角形的邊）：岩皮與路面都查
  const segD = (p, a, b, c) => { // 點到三角形距離
    const s = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], ab = s(b, a), ac = s(c, a), ap = s(p, a), n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]], nn = dt(n, n); if (nn < 1e-12) return 1e9;
    const g = [ap[1] * ac[2] - ap[2] * ac[1], ap[2] * ac[0] - ap[0] * ac[2], ap[0] * ac[1] - ap[1] * ac[0]], h = [ab[1] * ap[2] - ab[2] * ap[1], ab[2] * ap[0] - ab[0] * ap[2], ab[0] * ap[1] - ab[1] * ap[0]], u = dt(g, n) / nn, v = dt(h, n) / nn; if (u >= 0 && v >= 0 && u + v <= 1) return Math.abs(dt(ap, n)) / Math.sqrt(nn);
    let m = 1e9; for (const [q, r] of [[a, b], [b, c], [c, a]]) { const e = s(r, q), w = s(p, q), t = Math.max(0, Math.min(1, dt(w, e) / (dt(e, e) || 1))), f = [w[0] - e[0] * t, w[1] - e[1] * t, w[2] - e[2] * t]; m = Math.min(m, Math.hypot(...f)); } return m; };
  const joined = (p, own, tol = 0.06) => { const skip = typeof own === 'function' ? own : (o, t) => o === own[0] && t === own[1]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = grid.get((Math.floor(p[0]) + i) * 100003 + Math.floor(p[2]) + j); if (L) for (let s = 0; s < L.length; s += 2) { const o = L[s], t = L[s + 1]; if (o.k === 'near' || skip(o, t)) continue; const q = t * 9, P = o.P; if (segD(p, [P[q], P[q + 1], P[q + 2]], [P[q + 3], P[q + 4], P[q + 5]], [P[q + 6], P[q + 7], P[q + 8]]) < tol) return true; } } return false; }; // 與別的三角形相距 6 cm 內＝接合（含 T 形接點）
  const roadSeen = new Set(); R.road.open = [];
  const roadEdge = (meshes, d0, d1) => { for (const S of meshes) if (S.k === 'road' || S.k === 'white') { const P = S.P, E = new Map(), kk = (i) => `${Math.round(P[i * 3] * 200)},${Math.round(P[i * 3 + 1] * 200)},${Math.round(P[i * 3 + 2] * 200)}`;
    for (let t = 0; t < S.nt; t++) { const q = t * 9; if (P[q] < box[0] || P[q] > box[1] || P[q + 2] < box[2] || P[q + 2] > box[3]) continue; const K = [kk(t * 3), kk(t * 3 + 1), kk(t * 3 + 2)]; for (let k = 0; k < 3; k++) { const a = K[k], b = K[(k + 1) % 3]; if (a === b) continue; const key = a < b ? `${a}|${b}` : `${b}|${a}`, e = E.get(key); if (e) e.c++; else E.set(key, { c: 1, t, i: t * 3 + k, j: t * 3 + (k + 1) % 3 }); } }
    for (const [key, e] of E) { if (e.c !== 1 || roadSeen.has(S.m.name + key)) continue; const m = [0, 1, 2].map((k) => (P[e.i * 3 + k] + P[e.j * 3 + k]) / 2), L = M21.lat(m[0], m[2], 60); if (!L || L.d < d0 || L.d >= d1 || (S.k === 'white' && !(M21.BR.some((b) => b.poly.query(m[0], m[2], 4))))) continue; if (L.d > M21.Z.t1[0] - 0.3 && L.d < M21.Z.t2[1] + 0.3 && Math.abs(L.o) < 4.6) continue; roadSeen.add(S.m.name + key); R.road.openTotal = (R.road.openTotal || 0) + 1;
      const H = line(m[0], m[2]).filter((h) => !(h.o === S && h.t === e.t)); if (H.some((h) => h.y >= m[1] - 0.004 && h.y < m[1] + 1.2 && !(h.o === S && Math.abs(h.y - m[1]) < 0.004))) continue; const u = H.find((h) => h.y < m[1] - 0.004), gap = u ? m[1] - u.y : 9; if (gap <= TOL) continue; R.road.open.push({ d: +L.d.toFixed(1), o: +L.o.toFixed(1), gap: +gap.toFixed(3), len: +Math.hypot(P[e.i * 3] - P[e.j * 3], P[e.i * 3 + 2] - P[e.j * 3 + 2]).toFixed(2), src: S.m.name.replace('m21-art-', '') }); } } };
  const skinSeen = new Set();
  const skin = (meshes, d0, d1) => { const S = meshes.find((o) => o.k === 'skin'); if (!S) return; const E = new Map(), P = S.P;
    for (let t = 0; t < S.nt; t++) for (let k = 0; k < 3; k++) { const a = S.vid[t * 3 + k], b = S.vid[t * 3 + (k + 1) % 3]; if (a === b) continue; const key = a < b ? `${a}|${b}` : `${b}|${a}`; const e = E.get(key); if (e) e.c++; else E.set(key, { c: 1, i: t * 3 + k, j: t * 3 + (k + 1) % 3 }); }
    for (const [key, e] of E) { if (e.c !== 1 || skinSeen.has(key)) continue; const A = [0, 1, 2].map((k) => P[e.i * 3 + k]), B = [0, 1, 2].map((k) => P[e.j * 3 + k]), m = A.map((v, k) => (v + B[k]) / 2), L = M21.lat(m[0], m[2], 60); if (!L || L.d < d0 || L.d >= d1) continue; skinSeen.add(key);
      const len = Math.hypot(...A.map((v, k) => v - B[k])); if (len < 0.02) continue; R.skin.edges++;
      { const all = line(m[0], m[2]), odd = new Map(); for (const h of all) if (h.o.k === 'obj' && h.y > m[1]) { const k = `${h.o.m.id}|${h.o.comp[h.t]}`; odd.set(k, (odd.get(k) || 0) + 1); } if ([...odd.values()].some((v) => v % 2)) continue; // 邊在實心量體（矮欄、岩柱）裡，看不到
        if (all.some((h) => h.o === S && h.y > m[1] + 0.05) && all.some((h) => h.o.k === 'obj' && h.y < m[1] && h.y > m[1] - 9)) continue; } // 上有岩皮、下有洞頂內殼＝岩體內部
      const H = line(m[0], m[2]), g = H.find((h) => h.o.k === 'near' || h.o.k === 'fine' || h.o.k === 'over'); if (!g) continue; const up = m[1] - g.y; if (up <= TOL) continue; if (joined(m, [S, Math.floor(e.i / 3)])) continue;
      R.skin.open.push({ d: +L.d.toFixed(1), o: +L.o.toFixed(1), up: +up.toFixed(2), len: +len.toFixed(2), src: whose(m[0], m[2], 'm21-skin') }); } };

  // ---------------------------------------------------------------- 路面疊層：兩層以上「朝上的路面或地坪」在同一點相距 < 3 cm
  R.overlay = { samples: 0, area: [], stone: { n: 0, min: 9 }, bits: 0 }; const ovSeen = new Set(), CELL = 0.25, extM = new Map();
  const ext = (o, t) => { const k = `${o.m.uuid}|${o.comp ? o.comp[t] : 0}`; let v = extM.get(k); if (v !== undefined) return v; let x0 = 1e9, x1 = -1e9, n0 = 1e9, n1 = -1e9; if (o.comps) for (const q of o.comps.get(o.comp[t])) for (let i = 0; i < 3; i++) { const p = q * 9 + i * 3; x0 = Math.min(x0, o.P[p]); x1 = Math.max(x1, o.P[p]); n0 = Math.min(n0, o.P[p + 2]); n1 = Math.max(n1, o.P[p + 2]); } v = o.comps ? Math.max(x1 - x0, n1 - n0) : 99; extM.set(k, v); return v; };
  const layer = (h) => { const o = h.o; if (!(o.k === 'road' || o.k === 'white' || /^m21-art-(ashlar|stone)$/.test(o.m.name) || /^m21-kit-(slab|crack|sunk|mend|kerb)$/.test(o.m.name))) return false; const q = h.t * 9, P = o.P, a = [P[q + 3] - P[q], P[q + 4] - P[q + 1], P[q + 5] - P[q + 2]], b = [P[q + 6] - P[q], P[q + 7] - P[q + 1], P[q + 8] - P[q + 2]], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return Math.abs(c[1]) > 0.7 * Math.hypot(...c); };
  const overlay = (d0, d1) => { const hit = new Map(), put = (x, n) => { const i = Math.round(x / CELL), j = Math.round(n / CELL), k = i * 100003 + j; if (ovSeen.has(k)) return; const px = i * CELL + 0.0137, pn = j * CELL + 0.0091, L = M21.lat(px, pn, 60); if (!L || L.d < d0 || L.d >= d1) return; ovSeen.add(k); R.overlay.samples++;
      const all = line(px, pn), H = all.filter(layer); for (let q = 1; q < H.length; q++) { const a = H[q - 1], b = H[q], g = a.y - b.y; if (g >= TOL || (a.o === b.o && g < 0.0004)) continue; /* 同一網格、同高＝正好落在共用邊上 */ if (all.some((h) => h.y > a.y + 0.002 && h.o.k !== 'relief' && h.o.k !== 'near' && h.y < a.y + 0.6 && !H.includes(h))) continue; /* 上面還蓋著地表或量體，看不到 */
        const st = ext(a.o, a.t) <= 2.2 || ext(b.o, b.t) <= 2.2; if (st) { R.overlay.stone.n++; if (q === 1) R.overlay.stone.min = Math.min(R.overlay.stone.min, +g.toFixed(4)); continue; } hit.set(k, { i, j, g, d: L.d, o: L.o, ab: [a.o.m.name, b.o.m.name].sort().join('＋') }); break; } };
    for (let d = d0; d < d1; d += 0.2) { const s = M21.at(d); for (let o = -4.4; o <= 4.4; o += 0.2) put(s.p[0] + s.r[0] * o, s.p[1] + s.r[1] * o); }
    const disc = (c, r) => { const L = M21.lat(c[0], c[1], 60); if (!L || L.d + r < d0 || L.d - r > d1) return; for (let x = -r; x <= r; x += 0.2) for (let n = -r; n <= r; n += 0.2) if (x * x + n * n < r * r) put(c[0] + x, c[1] + n); };
    for (const b of M21.BR) { for (const p of b.pts) disc(p, b.hw + 1.2); if (b.pc) disc(b.pc, b.plat.r + 0.5); } disc(M21.TRACE.pav.c, M21.TRACE.pav.r + 0.5);
    const done = new Set(); for (const [k, h] of hit) { if (done.has(k)) continue; const Q = [k], G = []; done.add(k); while (Q.length) { const c = hit.get(Q.pop()); G.push(c); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const e = (c.i + i) * 100003 + c.j + j; if (hit.has(e) && !done.has(e)) { done.add(e); Q.push(e); } } }
      if (G.length < 3) { R.overlay.bits += G.length; continue; } const ds = G.map((g) => g.d), gs = G.map((g) => g.g), ab = {}; for (const g of G) ab[g.ab] = (ab[g.ab] || 0) + 1; R.overlay.area.push({ d: [+Math.min(...ds).toFixed(1), +Math.max(...ds).toFixed(1)], o: +(G.reduce((a, g) => a + g.o, 0) / G.length).toFixed(1), m2: +(G.length * CELL * CELL).toFixed(2), gap: [+Math.min(...gs).toFixed(4), +Math.max(...gs).toFixed(4)], by: ab }); } };

  // ---------------------------------------------------------------- 模組裙邊：逐實例
  R.kit = { total: 0, skirt: [], minBury: 99, onPath: [] }; const kitSeen = new Set();
  const kitSkirt = (d0, d1) => { const root = api.scene.getObjectByName('m21-kit'); if (!root || !root.visible) return; const IM = new T.Matrix4(), v = new T.Vector3();
    for (const m of root.children) { const A = m.geometry.attributes.position; let lo = 1e9; for (let i = 0; i < A.count; i++) lo = Math.min(lo, A.getY(i)); const low = new Map(); for (let i = 0; i < A.count; i++) if (A.getY(i) < lo + 0.12) low.set(`${A.getX(i).toFixed(3)},${A.getZ(i).toFixed(3)}`, i);
      for (let q = 0; q < m.count; q++) { m.getMatrixAt(q, IM); const c = [IM.elements[12], -IM.elements[14]], L = M21.lat(c[0], c[1], 60), key = `${m.name}|${q}`; if (!L || L.d < d0 || L.d >= d1 || kitSeen.has(key)) continue; kitSeen.add(key); R.kit.total++; let mn = 99;
        for (const i of low.values()) { v.fromBufferAttribute(A, i).applyMatrix4(IM); const g = groundTop(line(v.x, -v.z), v.y + 3); if (g) mn = Math.min(mn, g.y - v.y); }
        if (mn < R.kit.minBury) R.kit.minBury = +mn.toFixed(3); if (mn < TOL) R.kit.skirt.push({ ...loc(...c), kind: m.name, bury: +mn.toFixed(3) }); if (/-(full|nocap|moss|half|brk|end|pile)$/.test(m.name) && Math.abs(L.o) < 3.5) R.kit.onPath.push({ ...loc(...c), kind: m.name }); } } };

  // ---------------------------------------------------------------- 走各站
  const kitRoot = api.scene.getObjectByName('m21-kit'), kitAll = (on) => { if (kitRoot && kitRoot.userData.fill) { kitRoot.userData.all = on; if (on) kitRoot.userData.fill(null); else kitRoot.userData.fill(api.camera.position); } }; kitAll(true); // 模組平時只送出鏡頭附近的，稽核時全部放出
  const keep = { mode: ex.st.mode, fx: ex.st.fx, fn: ex.st.fn, fy: ex.st.fy }; ex.setMode('fly');
  const V = window.__m21.pass2 && window.__m21.pass2.veg && window.__m21.pass2.veg.debug;
  for (let d = from + HALF; d - HALF < to; d += STEP) {
    const s = M21.at(d), c = s.p; ex.st.fx = c[0]; ex.st.fn = c[1]; ex.st.fy = M8.groundY(c[0], c[1]) + 6; ex.patch.ok = false; ex.draw(true); await sleep(30);
    const meshes = collect(c), d0 = d - HALF, d1 = d + HALF;
    { const E = M21.EAVE11; for (let e = Math.max(d0, E.d0 - 3); e < Math.min(d1, E.d1 + 3); e += 0.5) for (let o = -3; o <= 3; o += 0.5) { const p = M21.off(M21.at(e), o), g = M8.groundY(...p), h = line(...p).filter((q) => q.o.k === 'skin' && q.y > g + 0.5).pop(); if (h && h.y - g < R.eave.min) R.eave = { min: +(h.y - g).toFixed(2), d: +e.toFixed(1), o }; } } // 岩簷可走範圍（路心 ±3 m）的實際淨空
    objects(meshes, d0, d1); kitSkirt(d0, d1); skin(meshes, d0, d1); roadEdge(meshes, d0, d1); overlay(d0, d1);
    for (let e = Math.max(d0, 150 - 40); e < Math.min(d1, to); e += 1) { if (e > M21.Z.bridge[0] - 1.5 && e < M21.Z.bridge[1] + 1.5) continue; const a = M21.at(e); across('主路', e, a.p, a.r, e >= M21.TRACE.z[0] + 4 && e < M21.TRACE.z[2] ? 2.95 : 2.9, M8.groundY(...a.p)); }
    for (const b of M21.BR) for (let i = 1; i < b.pts.length - 1; i++) for (const u of [0, 0.5]) { const p = b.pts[i], q = b.pts[i + 1], x = p[0] + (q[0] - p[0]) * u, n = p[1] + (q[1] - p[1]) * u, L = M21.lat(x, n, 60); if (!L || L.d < d0 || L.d >= d1 || Math.abs(L.o) < 4.6 || Math.hypot(x - (b.pc ? b.pc[0] : 1e9), n - (b.pc ? b.pc[1] : 1e9)) < b.plat?.r + 0.6) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; across(b.key, p[3] + u * 2, [x, n], [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], b.hw, M8.groundY(x, n)); }
    if (V) { for (const [k, list] of Object.entries(V.kinds)) for (let i = 0; i < list.length; i += opt.vegStep ?? 3) { const p = list[i], L = M21.lat(p.x, p.n, 60); if (!L || L.d < d0 || L.d >= d1) continue; const H = line(p.x, p.n), g = groundTop(H, p.y + 3); if (!g) continue; R.veg.total++; const e = p.y - g.y, r = { kind: k, d: +L.d.toFixed(1), o: +L.o.toFixed(1), gap: +e.toFixed(3) }; if (e > TOL) R.veg.floating.push(r); else if (e < -0.45) R.veg.deep.push(r); const u = H.find((h) => h.y < p.y + 1); if (u && (u.o.k === 'road' || u.o.k === 'white') && u.y > g.y) R.veg.onRoad.push(r); }
      for (const t of V.trees) { const L = M21.lat(t.x, t.n, 60); if (!L || L.d < d0 || L.d >= d1) continue; const g = groundTop(line(t.x, t.n), t.y + 4); if (!g) continue; R.trees.total++; const e = t.F[13] - g.y; if (e > -0.02) R.trees.floating.push({ kind: t.kind, d: +L.d.toFixed(0), o: +L.o.toFixed(1), gap: +e.toFixed(2) }); } }
  }
  kitAll(false); R.flicker = await flicker21(api, ex);
  Object.assign(ex.st, { fx: keep.fx, fn: keep.fn, fy: keep.fy }); ex.setMode(keep.mode);
  const by = (L, f = (r) => r.src) => L.reduce((a, r) => { const k = f(r); a[k] = (a[k] || 0) + 1; return a; }, {}), byId = (r) => r.id;
  R.summary = { 量體: R.objects.total, 懸空: R.objects.floating.length, 懸空分布: by(R.objects.floating), 露底: R.objects.underside.length, 露底分布: by(R.objects.underside), 全埋: R.objects.buried.length, 全埋分布: by(R.objects.buried),
    模組實例: R.kit.total, 裙邊外露: R.kit.skirt.length, 裙邊最淺埋深: R.kit.total ? R.kit.minBury : null, 模組壓路: R.kit.onPath.length,
    路面取樣: R.road.samples, 吃掉: R.road.eaten.length, 吃掉分布: by(R.road.eaten, byId), 白片: R.road.white.length, 疊面: R.road.fight.length, 疊面分布: by(R.road.fight, byId), 疊層取樣: R.overlay.samples, 疊層處: R.overlay.area.length, 疊層平方公尺: +R.overlay.area.reduce((a, r) => a + r.m2, 0).toFixed(1), 疊層零星格: R.overlay.bits, 嵌石最小間距: R.overlay.stone.n ? R.overlay.stone.min : null, 微動最大翻色: Math.max(...R.flicker.map((f) => f.flip)), 微動分布: Object.fromEntries(R.flicker.map((f) => [f.id, f.flip])), 路緣取樣: R.road.edges, 直立邊: R.road.wall.length, 直立邊分布: by(R.road.wall, byId), 直立邊最大: R.road.wall.reduce((a, r) => Math.max(a, Math.abs(r.drop)), 0),
    路面自由邊: R.road.openTotal, 路面外露邊: R.road.open.length, 路面外露分布: by(R.road.open),
    岩皮自由邊: R.skin.edges, 岩皮外露: R.skin.open.length, 岩皮外露分布: by(R.skin.open), 簷底淨空: R.eave.min, 植被取樣: R.veg.total, 植被懸空: R.veg.floating.length, 植被過深: R.veg.deep.length, 植被壓路: R.veg.onRoad.length, 樹: R.trees.total, 樹懸空: R.trees.floating.length, 秒: +((performance.now() - t0) / 1000).toFixed(1) };
  console.info('[M21 稽核]', JSON.stringify(R.summary));
  return R;
}

// ---------------------------------------------------------------- 畫面微動：同機位兩張比路面顏色
// 機位：[代號, x, n, 高度（絕對）, 方位, 仰角]；另由路線產生步行視角（眼高 1.62 m）與低空斜看。回傳 flip＝翻色點比例（%）、big＝最大連成一片的翻色點數。
export async function flicker21(api, ex, opt = {}) {
  const { M8, M21, W2, THREE: T } = api, GR = api.ground21, gl = api.renderer.getContext(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = [['俯視1', -1951.8, 206, 159.6, 247.5, -34.6], ['俯視2', -1951.6, 205.4, 162.3, 252.3, -36.4]], add = (id, d, o, h, look, el) => { const s = M21.at(d), p = M21.off(s, o); P.push([id, p[0], p[1], M8.groundY(...p) + h, W2.bearingTo(p, M21.at(d + look).p), el]); };
  for (const d of [150, 300, 356, 400, 505, 560, 592, 620, 700]) add(`步行${d}`, d, 0.4, 1.62, 9, -9);
  for (const d of [352, 470, 610]) add(`斜看${d}`, d, -7, 7, 60, -5); add('遠看360', 372, -60, 45, 60, -20); add('遠看600', 600, -70, 60, 10, -30);
  const pts = []; for (let d = 146; d < 756; d += 0.5) { if (d > M21.Z.bridge[0] - 1 && d < M21.Z.bridge[1] + 1) continue; const s = M21.at(d); for (let o = -2.75; o <= 2.8; o += 0.5) { const p = M21.off(s, o); pts.push([p[0], GR.top(...p), -p[1], d, o]); } }
  for (const b of M21.BR) for (let i = 1; i < b.pts.length; i++) for (const u of [0, 0.25, 0.5, 0.75]) for (const o of [-0.8, -0.4, 0, 0.4, 0.8]) { const a = b.pts[i - 1], c = b.pts[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, x = a[0] + (c[0] - a[0]) * u + (c[1] - a[1]) / l * o, n = a[1] + (c[1] - a[1]) * u - (c[0] - a[0]) / l * o; pts.push([x, GR.top(x, n), -n, b.key, o]); }
  const cam = api.camera, v = new T.Vector3(), out = [], keep = [ex.st.yaw, ex.st.pitch];
  const grab = () => { ex.draw(true); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, B = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, B); return { w, h, B, C: cam.position.clone(), M: new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }; };
  const col = (S, p) => { v.set(p[0], p[1], p[2]).applyMatrix4(S.M); if (v.z > 1 || Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) return null; const x = Math.round((v.x + 1) / 2 * S.w), y = Math.round((v.y + 1) / 2 * S.h), c = [0, 0, 0], r = Math.max(2, Math.min(14, Math.round(0.13 * S.h / Math.hypot(p[0] - S.C.x, p[1] - S.C.y, p[2] - S.C.z)))); /* 取樣框約 0.3 m 見方（至少 5 像素）：近處比的是整片顏色，不是單顆碎石 */ let k = 0; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= S.w || Y >= S.h) continue; const q = (Y * S.w + X) * 4; c[0] += S.B[q]; c[1] += S.B[q + 1]; c[2] += S.B[q + 2]; k++; } return c.map((q) => q / k); };
  const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), W0 = gl.drawingBufferWidth, H0 = gl.drawingBufferHeight, rt = new T.WebGLRenderTarget(W0, H0), DB = new Uint8Array(W0 * H0 * 4);
  const seen = (list) => { // 只留下沒被樹、岩體擋住的取樣點：另畫一張深度圖比遠近（樹葉在微動時本來就會變）
    const R = api.renderer, ac = R.autoClear; api.scene.overrideMaterial = dm; R.autoClear = true; R.setRenderTarget(rt); R.setClearColor(0xffffff, 1); R.render(api.scene, cam); R.readRenderTargetPixels(rt, 0, 0, W0, H0, DB); R.setRenderTarget(null); api.scene.overrideMaterial = null; R.autoClear = ac;
    const M = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), N = cam.near, Fz = cam.far, lin = (d) => N * Fz / (Fz - d * (Fz - N));
    return list.filter((p) => { v.set(p[0], p[1], p[2]).applyMatrix4(M); if (Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98 || v.z > 1) return false; const q = (Math.min(H0 - 1, Math.floor((v.y + 1) / 2 * H0)) * W0 + Math.min(W0 - 1, Math.floor((v.x + 1) / 2 * W0))) * 4, d = DB[q] / 256 + DB[q + 1] / 65536 + DB[q + 2] / 16777216, z = lin(Math.min(0.9999999, d)), e = lin((v.z + 1) / 2); return z > e - Math.max(0.6, e * 0.05); }); };
  ex.setMode('fly');
  for (const [id, x, n, y, az, el] of opt.poses || P) {
    ex.setPose(az, el); Object.assign(ex.st, { fx: x, fn: n, fy: y }); ex.patch.ok = false; ex.draw(true); await sleep(opt.wait ?? 700); const near = seen(pts.filter((p) => { const D = Math.hypot(p[0] - x, p[1] - y, -p[2] - n); return D > 2 && D < 160; })), row = { id, n: 0, flip: 0, big: 0 };
    for (const [dx, dn, dy, da, de] of [[0.03, 0, 0, 0, 0], [0, 0.03, 0.02, 0, 0], [0, 0, 0, 0.2, 0], [0, 0, 0, 0, 0.2]]) {
      const set = (k) => { Object.assign(ex.st, { fx: x + dx * k, fn: n + dn * k, fy: y + dy * k }); ex.setPose(az + da * k, el + de * k); return grab(); }, A = set(0), B = set(1); let c = 0, f = 0; const F = new Set();
      near.forEach((p) => { const a = col(A, p), b = col(B, p); if (!a || !b) return; c++; if (Math.max(...a.map((q, i) => Math.abs(q - b[i]))) > 14) { f++; if (opt.dump) opt.dump.push([id, dx + dn + da * 10 + de * 100, p[3], p[4], +Math.hypot(p[0] - x, -p[2] - n).toFixed(1), a.map(Math.round), b.map(Math.round)]); F.add(`${Math.round(p[0] * 2)},${Math.round(p[2] * 2)}`); } });
      let big = 0; const done = new Set(); for (const k of F) { if (done.has(k)) continue; const Q = [k]; done.add(k); let m = 0; while (Q.length) { const [i, j] = Q.pop().split(',').map(Number); m++; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const e = `${i + a},${j + b}`; if (F.has(e) && !done.has(e)) { done.add(e); Q.push(e); } } } big = Math.max(big, m); }
      row.n = Math.max(row.n, c); row.flip = Math.max(row.flip, c ? +(100 * f / c).toFixed(2) : 0); row.big = Math.max(row.big, big);
    }
    out.push(row);
  }
  rt.dispose(); dm.dispose(); ex.st.yaw = keep[0]; ex.st.pitch = keep[1]; return out;
}
