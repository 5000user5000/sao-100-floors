// AI-assisted（Claude Code）· 第 38 層 M13 工坊街實景街段（美術端；由整合端在 m3.html?view=walk&m13=1 載入）。
// 介面：buildStreet(api) → { group, update(u, v), blocked(u, v) }。group 為既有世界座標 (x, y, −n)；u、v 為城軸公尺。
// 只取代 M10.SOL 的 h39–h42、h49–h52、h59–h62 外觀（碰撞仍由 M10 負責；h51y 只加矮牆包覆，碰撞不動）；blocked 只管本檔新增的道具。
// 陰影：房屋細節網格一律不投影，改由常駐的低面數代理（m13-shadow，不寫顏色與深度）投影；只有街道家具自己投影。
// 房屋本體＝M12 核可的 corycion-house.glb（只抓一次，逐棟烘進合批網格）；其餘為程序化加建與街道家具。不含室內與 UI。

const IDS = ['h39', 'h40', 'h41', 'h42', 'h49', 'h50', 'h51', 'h52', 'h59', 'h60', 'h61', 'h62'];
const GLB_V = 'm12.1';
const PBR = { // 與 m12-house.js 相同：target 為畫面上想要的平均反照率
  plaster: { target: '#eadfc8', metal: 0, ns: 0.8, tile: 2.4 }, castle_stone: { target: '#cdc2a8', metal: 0, ns: 1.0, tile: 1.8 },
  roof: { target: '#c56f47', metal: 0, ns: 1.0, tile: 1.6 }, oak_wood: { target: '#9b6b43', metal: 0, ns: 0.9, tile: 1.2 },
  dark_iron: { target: '#3a3d42', metal: 0.3, ns: 0.8, tile: 1.0 }, cobble: { target: '#b6aa92', metal: 0, ns: 1.0, tile: 2.2 },
};
const SETS = ['plaster', 'castle_stone', 'roof', 'oak_wood', 'dark_iron'], KINDS = ['diff', 'nor', 'rough'];
const TILE = { pave_cobble: 2.2, pave_stone: 1.8 };
for (const [k, d] of Object.entries(PBR)) TILE[k] = d.tile;
const CAST = new Set(['paint', 'castle_stone', 'oak_wood', 'dark_iron']); // 只有 s 區（街道家具）的這幾組自己投影
const FILL = { plaster: 0.15, castle_stone: 0.15, roof: 0.2, oak_wood: 0.36, dark_iron: 0.24, paint: 0.32, gloss: 0.12, sign: 0.22 }; // 間接光補償（鋪面不補）
const RES = [[161, 232, 172, 179], [196, 200, 175, 196]]; // 保留的步行帶：不放任何實體
const VERGE = [161, 232, 170.3, 180.7], PAD = 0.4;
// 十棟住宅＋兩間店：f＝加建（依序嘗試；空間不足時自動略過），flip＝左右鏡像，fv＝指定門面朝向
const SPEC = {
  h39: { wall: '#f4ecdc', roof: 1.0, trim: '#2f6fb0', f: ['tower', 'garden'] },
  h40: { wall: '#e9c98a', roof: 0.9, trim: '#3f7a52', f: ['arcade'], flip: 1 },
  h41: { wall: '#e6b196', roof: 1.06, trim: '#f1ead9', f: ['altana', 'pergola'] },
  h42: { wall: '#f1e3b4', roof: 0.94, trim: '#8a2f2a', f: ['stair', 'wing'], flip: 1 },
  h49: { wall: '#f4ecdc', roof: 0.9, trim: '#2c8a8a', f: ['wing', 'garden'] },
  h50: { wall: '#f0dcae', roof: 1.0, trim: '#3f7a52', f: ['shop', 'altana'], shop: 'grocer', fv: 1 },
  h51: { wall: '#ecc7a4', roof: 1.05, trim: '#2f6fb0', f: ['tower', 'pergola'], flip: 1 },
  h52: { wall: '#f6efe2', roof: 0.92, trim: '#c99a2e', f: ['stair', 'garden'] },
  h59: { wall: '#f3d9b8', roof: 1.0, trim: '#8a2f2a', f: ['pergola', 'wing'], flip: 1 },
  h60: { wall: '#f6efe2', roof: 0.95, trim: '#2f6fb0', f: ['shop', 'tower'], shop: 'potter', fv: -1 },
  h61: { wall: '#e8bd8c', roof: 0.9, trim: '#2c8a8a', f: ['arcade', 'altana'] },
  h62: { wall: '#e2a78c', roof: 1.04, trim: '#f1ead9', f: ['tower', 'wing'], flip: 1 },
};

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 盒狀投影 UV（v 向下，配合 flipY=false 的貼圖）；與 M12 同式
function boxUV(pos, nor, tile) {
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
    const ax = Math.abs(nor[i]), ay = Math.abs(nor[i + 1]), az = Math.abs(nor[i + 2]);
    let u, v;
    if (ay >= ax && ay >= az) { u = pos[i]; v = pos[i + 2]; } else if (ax >= az) { u = pos[i + 2]; v = -pos[i + 1]; } else { u = pos[i]; v = -pos[i + 1]; }
    uv[j] = u / tile; uv[j + 1] = v / tile;
  }
  return uv;
}
function flipIdx(idx) { const o = idx.slice(); for (let i = 0; i < o.length; i += 3) { const t = o[i + 1]; o[i + 1] = o[i + 2]; o[i + 2] = t; } return o; }

// 模組共用的原 GLB（暫存、唯讀）：同一個網址只抓取＋解碼一次；M13.5 近景（m135-city）取同一個 Promise 複用，不另開載入器。
// 取用者不可改動 gltf 的幾何與材質；失敗不留快取（下次呼叫重抓）。用完可 releaseHouseGLB() 放掉 CPU 端暫存（之後再要會重新載入）。
let glbShared = null;
export function loadHouseGLB() {
  if (!glbShared) {
    const p = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader.loadAsync(new URL(`./assets/corycion-house.glb?v=${GLB_V}`, import.meta.url).href);
    })();
    glbShared = p;
    p.catch(() => { if (glbShared === p) glbShared = null; });
  }
  return glbShared;
}
export function releaseHouseGLB() { glbShared = null; }

export async function buildStreet(api) {
  const T = api.THREE, { M10, W2 } = api, { fromC, cityFloor } = W2, { clamp, lerp } = T.MathUtils;
  const sol = IDS.map((id) => M10.SOL.find((s) => s.id === id));
  if (sol.some((s) => !s)) throw new Error('M13：M10.SOL 缺少指定的街坊量體');
  const S = Object.fromEntries(sol.map((s) => [s.id, s]));

  // ---------------------------------------------------------------- 載入（任何一項失敗即拋出，由整合端退回白盒）
  const here = (p) => new URL(p, import.meta.url).href, tl = new T.TextureLoader(), names = Object.keys(PBR);
  const loadTex = (set, kind) => new Promise((res, rej) => tl.load(here(`../floor-001/textures/pbr/${set}_${kind}.webp`), (t) => {
    t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; t.colorSpace = kind === 'diff' ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; res(t);
  }, undefined, () => rej(new Error(`M13 貼圖載入失敗：${set}_${kind}.webp`))));
  const [gltf, ...texs] = await Promise.all([
    loadHouseGLB().catch((e) => { throw new Error(`M13 模型載入失敗：${e?.message || e}`); }), // 模組共用的同一次解碼（M13.5 近景複用）
    ...names.flatMap((n) => KINDS.map((k) => loadTex(n, k))),
  ]);

  // ---------------------------------------------------------------- 材質（每組貼圖一個；色彩差異全走頂點色）
  const C = (hex) => new T.Color(hex), gray = (k) => new T.Color(k, k, k), mul = (c, k) => c.clone().multiplyScalar(k), WHITE = gray(1);
  const fac = (hex, set) => { const a = C(hex), b = C(PBR[set].target); return new T.Color(a.r / b.r, a.g / b.g, a.b / b.b); };
  function avgLinear(image) {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 16;
      const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0, 16, 16);
      const d = ctx.getImageData(0, 0, 16, 16).data, t = new T.Color(); let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { t.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace); r += t.r; g += t.g; b += t.b; }
      return new T.Color(r / 256, g / 256, b / 256);
    } catch { return null; }
  }
  const mat = {};
  names.forEach((n, i) => {
    const d = PBR[n], [diff, nor, rough] = texs.slice(i * 3, i * 3 + 3), m = new T.MeshStandardMaterial({ name: `m13-${n}`, vertexColors: true, metalness: d.metal, roughness: 1, map: diff, normalMap: nor, roughnessMap: rough });
    m.normalScale.set(d.ns, -d.ns); // flipY=false＋導數切線 ⇒ 綠色通道反向
    const t = C(d.target), a = avgLinear(diff.image);
    if (a) m.color.setRGB(clamp(t.r / Math.max(a.r, 0.03), 0.25, 3), clamp(t.g / Math.max(a.g, 0.03), 0.25, 3), clamp(t.b / Math.max(a.b, 0.03), 0.25, 3));
    mat[n] = m;
  });
  for (const [k, base] of [['pave_cobble', 'cobble'], ['pave_stone', 'castle_stone']]) { // 鋪面：加深度偏移，避免與既有地表閃爍
    const m = mat[k] = mat[base].clone(); m.name = `m13-${k}`; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
  }
  mat.paint = new T.MeshStandardMaterial({ name: 'm13-paint', vertexColors: true, roughness: 0.85, side: T.DoubleSide });
  mat.tuft = mat.paint;
  mat.gloss = new T.MeshStandardMaterial({ name: 'm13-gloss', vertexColors: true, roughness: 0.22, metalness: 0, side: T.DoubleSide }); // GLB 的玻璃／光滑件
  mat.shadow = new T.MeshBasicMaterial({ name: 'm13-shadow', colorWrite: false, depthWrite: false }); // 陰影代理：只進陰影圖
  function lift(m, k) { // 暖色間接光：依反照率（顏色×貼圖×頂點色）加一點自發光，只作用在本檔的非鋪面材質
    if (!m || !m.isMeshStandardMaterial || m.userData.m13Fill) return;
    const f = new T.Vector3(k, k * 0.94, k * 0.84);
    m.userData.m13Fill = k;
    m.onBeforeCompile = (s) => {
      s.uniforms.m13Fill = { value: f };
      s.fragmentShader = `uniform vec3 m13Fill;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * m13Fill;')}`;
    };
    m.customProgramCacheKey = () => 'm13fill';
    m.needsUpdate = true;
  }
  { // 店前立牌的字（唯一一張自繪貼圖）
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
    [['#f6eeda', '#9c2f25', '鮮果', '蔬菜'], ['#f3efe4', '#1f4f8f', '陶器', '工坊']].forEach(([bg, fg, a, b], i) => {
      const x = i * 256; g.fillStyle = bg; g.fillRect(x, 0, 256, 512); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(x + 16, 16, 224, 480);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 92px "Noto Serif TC","PMingLiU","Songti TC","Microsoft JhengHei",serif';
      g.fillText(a, x + 128, 172); g.fillText(b, x + 128, 338); g.fillRect(x + 78, 252, 100, 6);
    });
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    mat.sign = new T.MeshStandardMaterial({ name: 'm13-sign', map: t, roughness: 0.8, vertexColors: true });
  }
  for (const [k, v] of Object.entries(FILL)) lift(mat[k], v); // 鋪面材質已在前面複製，不受影響

  // ---------------------------------------------------------------- 合批：zone（a/b/c 三段房屋、s 街道家具、base 鋪面、far 遠景代理）× 材質
  const buckets = new Map(), _n3 = new T.Matrix3(), _r = new T.Matrix4(), _v = new T.Vector3();
  let Z = 's';
  function emit(key, s, M, col) {
    const zn = 'abc'.includes(Z) && (key === 'tuft' || key === 'sign' || key === 'gloss' || key[0] === 'x') ? 's' : Z; // 小量材質不分段，省 draw call
    const id = `${zn}|${key}`; let b = buckets.get(id);
    if (!b) buckets.set(id, (b = { key, zone: zn, parts: [], nv: 0, ni: 0 }));
    const N = s.pos.length, pos = new Float32Array(N), nor = new Float32Array(N), cl = new Float32Array(N), e = M.elements, q = _n3.getNormalMatrix(M).elements, grad = Array.isArray(col);
    let y0 = Infinity, y1 = -Infinity;
    if (grad) for (let i = 1; i < N; i += 3) { y0 = Math.min(y0, s.pos[i]); y1 = Math.max(y1, s.pos[i]); }
    for (let i = 0; i < N; i += 3) {
      const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2], a = s.nor[i], c = s.nor[i + 1], d = s.nor[i + 2];
      pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = q[0] * a + q[3] * c + q[6] * d, ny = q[1] * a + q[4] * c + q[7] * d, nz = q[2] * a + q[5] * c + q[8] * d, l = Math.hypot(nx, ny, nz) || 1;
      nor[i] = nx / l; nor[i + 1] = ny / l; nor[i + 2] = nz / l;
      if (grad) { const t = (y - y0) / (y1 - y0 || 1); cl[i] = lerp(col[0].r, col[1].r, t); cl[i + 1] = lerp(col[0].g, col[1].g, t); cl[i + 2] = lerp(col[0].b, col[1].b, t); } else { cl[i] = col.r; cl[i + 1] = col.g; cl[i + 2] = col.b; }
    }
    const idx = M.determinant() < 0 ? flipIdx(s.idx) : s.idx;
    b.parts.push({ pos, nor, uv: s.uv, col: cl, idx }); b.nv += N / 3; b.ni += idx.length;
  }
  function put(key, g, col, F) { // g：座標框 F 內的 BufferGeometry
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position.array, nor = g.attributes.normal.array, n = pos.length / 3;
    const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
    emit(key, { pos, nor, idx, uv: key === 'sign' ? g.attributes.uv.array : TILE[key] ? boxUV(pos, nor, TILE[key]) : null }, F.M, col);
  }
  function finish(b) {
    const g = new T.BufferGeometry(), pos = new Float32Array(b.nv * 3), nor = new Float32Array(b.nv * 3), col = new Float32Array(b.nv * 3), uv = new Float32Array(b.nv * 2), idx = new Uint32Array(b.ni);
    let vo = 0, io = 0;
    for (const p of b.parts) {
      pos.set(p.pos, vo * 3); nor.set(p.nor, vo * 3); col.set(p.col, vo * 3); if (p.uv) uv.set(p.uv, vo * 2);
      for (let i = 0; i < p.idx.length; i++) idx[io + i] = p.idx[i] + vo;
      vo += p.pos.length / 3; io += p.idx.length;
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    const m = new T.Mesh(g, mat[b.key]); m.name = `m13-${b.zone}-${mat[b.key].name || b.key}`;
    m.castShadow = b.key === 'shadow' || (b.zone === 's' && CAST.has(b.key)); m.receiveShadow = b.key !== 'shadow';
    return m;
  }

  // ---------------------------------------------------------------- GLB → 烘成根座標的陣列（解量化、去切線、依材質名分組）
  const GLB = [];
  function bake(g, M, s, e, m) {
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, I = g.index, map = new Int32Array(P.count).fill(-1), order = [];
    let idx = new Uint32Array(e - s);
    for (let k = s; k < e; k++) { const vi = I ? I.getX(k) : k; if (map[vi] < 0) { map[vi] = order.length; order.push(vi); } idx[k - s] = map[vi]; }
    const n = order.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), nm = new T.Matrix3().getNormalMatrix(M);
    let uv = U ? new Float32Array(n * 2) : null;
    for (let j = 0; j < n; j++) {
      const vi = order[j];
      _v.fromBufferAttribute(P, vi).applyMatrix4(M); pos[j * 3] = _v.x; pos[j * 3 + 1] = _v.y; pos[j * 3 + 2] = _v.z;
      _v.fromBufferAttribute(Nn, vi).applyMatrix3(nm).normalize(); nor[j * 3] = _v.x; nor[j * 3 + 1] = _v.y; nor[j * 3 + 2] = _v.z;
      if (uv) { uv[j * 2] = U.getX(vi); uv[j * 2 + 1] = U.getY(vi); }
    }
    if (M.determinant() < 0) idx = flipIdx(idx);
    const name = (m.name || '').trim();
    let key = name, col = null;
    if (SETS.includes(name)) { if (m.side === T.DoubleSide) mat[name].side = T.DoubleSide; if (!uv) uv = boxUV(pos, nor, TILE[name]); }
    else if (m.color && !m.map && !m.normalMap && !m.emissiveMap && !m.alphaMap && !m.transparent && m.opacity >= 1 && !m.alphaTest && !(m.vertexColors && g.attributes.color) && !(m.emissive && m.emissive.getHex())) {
      key = /glass|window|pane/i.test(name) || m.roughness < 0.4 || m.metalness > 0.5 ? 'gloss' : 'paint'; col = m.color.clone(); uv = null; // 純色材質：顏色（線性）改走頂點色，併進共用材質
    } else { key = `x${m.uuid}`; mat[key] = m; lift(m, 0.24); } // 透明／發光／帶貼圖的保留原樣（全街合成一批）
    return { key, pos, nor, uv, idx, col };
  }
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, multi = Array.isArray(o.material), ms = multi ? o.material : [o.material];
    if (!g.attributes.normal) g.computeVertexNormals();
    const total = g.index ? g.index.count : g.attributes.position.count, groups = multi && g.groups.length ? g.groups : [{ start: 0, count: total, materialIndex: 0 }];
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      const M = o.matrixWorld.clone();
      if (o.isInstancedMesh) { o.getMatrixAt(k, _r); M.multiply(_r); }
      for (const gr of groups) GLB.push(bake(g, M, gr.start, Math.min(total, gr.start + gr.count), ms[gr.materialIndex] || ms[0]));
    }
  });
  const bb = new T.Box3(), wb = new T.Box3();
  for (const p of GLB) for (let i = 0; i < p.pos.length; i += 3) bb.expandByPoint(_v.set(p.pos[i], p.pos[i + 1], p.pos[i + 2]));
  if (bb.isEmpty() || !Number.isFinite(bb.min.x)) throw new Error('M13：corycion-house.glb 沒有可用的幾何');
  for (const p of GLB) if (p.key === 'plaster') for (let i = 0; i < p.pos.length; i += 3) { const y = p.pos[i + 1] - bb.min.y; if (y > 0.4 && y < 2) wb.expandByPoint(_v.set(p.pos[i], y, p.pos[i + 2])); } // 一樓牆身範圍（不含屋簷）
  if (wb.isEmpty()) wb.copy(bb);
  const CEN = { x: (wb.min.x + wb.max.x) / 2, y: bb.min.y, z: (wb.min.z + wb.max.z) / 2 }, WX = (wb.max.x - wb.min.x) / 2, WZ = (wb.max.z - wb.min.z) / 2;
  const SIZE = { x: 2 * Math.max(CEN.x - bb.min.x, bb.max.x - CEN.x), y: bb.max.y - bb.min.y, z0: bb.min.z - CEN.z, z1: bb.max.z - CEN.z };
  const glbTris = GLB.reduce((n, p) => n + p.idx.length / 3, 0);

  // ---------------------------------------------------------------- 座標框（城軸對齊；局部 x＝面向門面時的右手、y＝上、z＝門面朝外）
  const o0 = fromC(0, 0), o1 = fromC(1, 0), o2 = fromC(0, 1), Y3 = new T.Vector3(0, 1, 0);
  const U3 = new T.Vector3(o1[0] - o0[0], 0, -(o1[1] - o0[1])), V3 = new T.Vector3(o2[0] - o0[0], 0, -(o2[1] - o0[1]));
  function frame(u, v, y, fu = 0, fv = 1) {
    const ru = fv, rv = -fu, p = fromC(u, v), X = U3.clone().multiplyScalar(ru).addScaledVector(V3, rv), Zv = U3.clone().multiplyScalar(fu).addScaledVector(V3, fv);
    return { M: new T.Matrix4().makeBasis(X, Y3, Zv).setPosition(p[0], y, -p[1]), u, v, y, fu, fv, ru, rv };
  }
  const G0 = frame(0, 0, 0); // 局部 (x, y, z) ＝ (u, 絕對高, v)
  const L = (u, v, fv = 1) => frame(u, v, cityFloor(u), 0, fv);
  const at = (F, x, y, z, ry = 0) => ({ M: F.M.clone().multiply(_r.makeRotationY(ry).setPosition(x, y, z)) });
  const uvOf = (F, x, z) => [F.u + x * F.ru + z * F.fu, F.v + x * F.rv + z * F.fv];
  const gy = (F, x) => cityFloor(F.u + x * F.ru) - F.y; // 局部座標下的地面高

  // ---------------------------------------------------------------- 佔位與碰撞（只登記本檔新增的實體）
  const BLK = [], KEEP = [], near = (r) => r[1] > 150 && r[0] < 245 && r[3] > 125 && r[2] < 245;
  const NEAR = M10.SOL.filter((s) => near([s.u0, s.u1, s.v0, s.v1])), OPENS = M10.OPEN.filter(near);
  const hit = (r, q, p = 0) => r[0] < q[1] + p && r[1] > q[0] - p && r[2] < q[3] + p && r[3] > q[2] - p;
  const rectOf = (F, x0, x1, z0, z1) => { const p = uvOf(F, x0, z0), q = uvOf(F, x1, z1); return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]; };
  function free(r, own, o = {}) {
    if (RES.some((q) => hit(r, q, PAD)) || OPENS.some((q) => hit(r, q, PAD))) return false; // 保留帶與所有公共道路
    if ((!o.verge && hit(r, VERGE)) || KEEP.some((q) => hit(r, q))) return false; // 路緣草帶、巷道、門前步道
    if (NEAR.some((s) => s.id !== own && hit(r, [s.u0, s.u1, s.v0, s.v1], 0.1))) return false; // 其他 M10 量體
    return !BLK.some((q) => (own == null || q[4] !== own) && hit(r, q, -PAD));
  }
  function claim(F, x0, x1, z0, z1, own, o) {
    const r = rectOf(F, x0, x1, z0, z1);
    if (!free(r, own, o)) return false;
    BLK.push([r[0] - PAD, r[1] + PAD, r[2] - PAD, r[3] + PAD, own]);
    return true;
  }
  const blocked = (u, v) => { for (const r of BLK) if (u > r[0] && u < r[1] && v > r[2] && v < r[3]) return true; return false; };

  // ---------------------------------------------------------------- 幾何小工具
  const R = mulberry32(38013), rr = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const box = (x0, x1, y0, y1, z0, z1) => new T.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const cyl = (x, z, y0, y1, r0, r1 = r0, n = 10) => new T.CylinderGeometry(r1, r0, y1 - y0, n).translate(x, (y0 + y1) / 2, z);
  const blob = (x, y, z, rx, ry = rx, rz = rx, d = 1) => new T.IcosahedronGeometry(1, d).scale(rx, ry, rz).translate(x, y, z);
  const flat = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
  const pyr = (x, y, z, hx, hz, h) => flat(new T.ConeGeometry(Math.SQRT2, h, 4).rotateY(Math.PI / 4).scale(hx, 1, hz).translate(x, y + h / 2, z));
  const tris = (a) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  function hip(x0, x1, y0, y1, z0, z1) { // 四坡屋頂量體（陰影代理用，12 個三角形）
    const r = Math.min(x1 - x0, z1 - z0) / 2, g = new T.BoxGeometry(1, 1, 1), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const t = P.getY(i) > 0, k = t ? r : 0; P.setXYZ(i, P.getX(i) > 0 ? x1 - k : x0 + k, t ? y1 : y0, P.getZ(i) > 0 ? z1 - k : z0 + k); }
    return g;
  }
  const sh = (g, F) => { const z = Z; Z = 'sh'; put('shadow', g, WHITE, F); Z = z; }; // 登記陰影代理
  function hexa(x0, x1, z0, z1, yb, yt) { // 上下面可傾斜的盒：yb／yt 可為數值或 (x, z) → 高
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    const g = new T.BoxGeometry(1, 1, 1), P = g.attributes.position, f = (h, x, z) => (typeof h === 'function' ? h(x, z) : h);
    for (let i = 0; i < P.count; i++) { const x = lerp(x0, x1, P.getX(i) + 0.5), z = lerp(z0, z1, P.getZ(i) + 0.5); P.setXYZ(i, x, P.getY(i) > 0 ? f(yt, x, z) : f(yb, x, z), z); }
    g.computeVertexNormals();
    return g;
  }
  function gable(x0, x1, y0, y1, z0, z1) { // 屋脊沿 x 的山牆屋頂
    const zm = (z0 + z1) / 2, a = [], q = (...p) => a.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, zm], [x0, y1, zm]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, zm], [x1, y1, zm]);
    a.push(x1, y0, z1, x1, y0, z0, x1, y1, zm, x0, y0, z0, x0, y0, z1, x0, y1, zm);
    return tris(a);
  }
  function archWall(w, hh, n, pier, th = 0.42) { // x 0…w、y −1.6…hh、厚 th（+z）的拱廊牆
    const sh = new T.Shape(), aw = (w - pier * (n + 1)) / n, r = aw / 2, ys = Math.max(0.9, Math.min(hh - 0.45 - r, 2.2));
    sh.moveTo(0, -1.6); sh.lineTo(w, -1.6); sh.lineTo(w, hh); sh.lineTo(0, hh); sh.lineTo(0, -1.6);
    for (let i = 0; i < n; i++) { const x = pier + i * (aw + pier), p = new T.Path(); p.moveTo(x, 0); p.lineTo(x + aw, 0); p.lineTo(x + aw, ys); p.absarc(x + r, ys, r, 0, Math.PI, false); p.lineTo(x, 0); sh.holes.push(p); }
    return new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 10 });
  }
  const VASE = [[0.001, 0], [0.11, 0], [0.19, 0.14], [0.22, 0.3], [0.16, 0.46], [0.08, 0.56], [0.1, 0.63], [0.13, 0.66]].map(([r, y]) => new T.Vector2(r, y));
  const vase = (x, y, z, s, sx = 1) => new T.LatheGeometry(VASE, 10).scale(s * sx, s, s).translate(x, y, z);

  // ---------------------------------------------------------------- 色票
  const GLASS = C('#27303a'), TERRA = C('#b9623a'), BARK = C('#6b5440'), SOIL = C('#5a4634'), CREAM = C('#f4ecd8'), GLOW = C('#ffe6a0'), ROPE = C('#4a3b2c'), ROOFP = C('#c56f47');
  const LEAF = [C('#3d5c2e'), C('#86a84f')], IVY = [C('#2c4f2e'), C('#5d8a3c')], OLIVE = [C('#4d6236'), C('#9fae70')], CYP = [C('#223a26'), C('#4a6b3c')], BOUG = [C('#a81f66'), C('#e45aa0')], GRASS = [C('#5f7d3a'), C('#b6ca76')];
  const VERGE_C = C('#6f8f45'), FLAGC = fac('#dccba6', 'castle_stone'), COB = gray(1), COB_D = gray(0.88);
  const FLOWERS = ['#d8432e', '#f2c53d', '#f6f1e6', '#9c86c9', '#e8558f', '#f08a1c'].map(C), FLAGS = ['#d8432e', '#f2c53d', '#2f6fb0', '#f6f1e6', '#3f7a52'].map(C);

  // ---------------------------------------------------------------- 共用小物
  function pot(F, x, z, s = 1, fl = pick(FLOWERS), y = gy(F, x)) {
    put('paint', cyl(x, z, y - 0.06, y + 0.4 * s, 0.16 * s, 0.25 * s, 9), TERRA, F);
    put('paint', blob(x, y + 0.6 * s, z, 0.3 * s, 0.26 * s, 0.3 * s), LEAF, F);
    for (let j = 0; j < 5; j++) { const a = R() * 6.28; put('paint', blob(x + Math.cos(a) * 0.2 * s, y + (0.66 + 0.2 * R()) * s, z + Math.sin(a) * 0.2 * s, 0.06 * s, 0.05 * s, 0.06 * s, 0), fl, F); }
  }
  function win(G, w, hh, trim) { // G：原點＝窗台中央、+z 朝外
    put('paint', box(-w / 2, w / 2, 0, hh, -0.1, 0.03), GLASS, G);
    put('castle_stone', box(-w / 2 - 0.08, w / 2 + 0.08, -0.09, 0, -0.1, 0.12), WHITE, G);
    for (const k of [-1, 1]) put('paint', box(k * w / 2, k * (w / 2 + w * 0.52), 0, hh, 0, 0.05), trim, G);
  }
  function door(G, w, hh, col) {
    put('paint', box(-w / 2, w / 2, 0, hh, -0.1, 0.04), col, G);
    for (const k of [-1, 1]) put('castle_stone', box(k * w / 2, k * (w / 2 + 0.13), 0, hh + 0.13, -0.1, 0.08), WHITE, G);
    put('castle_stone', box(-w / 2, w / 2, hh, hh + 0.13, -0.1, 0.08), WHITE, G);
    put('dark_iron', box(w * 0.3, w * 0.3 + 0.05, hh * 0.48, hh * 0.48 + 0.05, 0.04, 0.09), WHITE, G);
  }
  function ivy(G, hgt, wd = 0.5) { for (let y = 0.2; y < hgt; y += 0.42) put('paint', blob(rr(-wd, wd) * (1 - (0.6 * y) / hgt), y, 0.06, rr(0.32, 0.58), rr(0.28, 0.42), 0.11), IVY, G); }
  function barrel(F, x, z, g = gy(F, x)) {
    put('oak_wood', cyl(x, z, g - 0.3, g + 0.86, 0.3, 0.3, 12), gray(rr(0.85, 1.05)), F);
    for (const y of [0.16, 0.66]) put('dark_iron', cyl(x, z, g + y, g + y + 0.05, 0.312, 0.312, 12), WHITE, F);
  }
  const crate = (F, x, z, s, y = gy(F, x) - 0.05) => put('oak_wood', box(x - s / 2, x + s / 2, y - 0.25, y + s * 0.8, z - s / 2, z + s / 2), gray(rr(0.8, 1.15)), F); // 底部入土，坡上不懸空
  function cypress(F, x, z, hgt) { const g = gy(F, x); put('paint', cyl(x, z, g - 0.2, g + 0.6, 0.08, 0.07, 6), BARK, F); put('paint', blob(x, g + 0.45 + hgt / 2, z, 0.48, hgt / 2, 0.48), CYP, F); sh(blob(x, g + 0.45 + hgt / 2, z, 0.48, hgt / 2, 0.48, 0), F); }
  function paveRect(key, u0, u1, v0, v1, lift, tone, cell = 3.3) { // 貼著 cityFloor 的鋪面，分格帶少量色差
    if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return;
    const nu = Math.ceil((u1 - u0) / cell), nv = Math.ceil((v1 - v0) / cell);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) put(key, hexa(lerp(u0, u1, i / nu), lerp(u0, u1, (i + 1) / nu), lerp(v0, v1, j / nv), lerp(v0, v1, (j + 1) / nv), (x) => cityFloor(x) - 0.3, (x) => cityFloor(x) + lift), mul(tone, rr(0.92, 1.07)), G0);
  }

  // ---------------------------------------------------------------- 平面：廣場、側巷（先定，房屋加建要避開）
  const pu0 = S.h41.v0 > 179 && S.h41.u1 < 195 ? Math.max(186, S.h41.u1 + 0.8) : 188, pu1 = S.h60.v0 > 179 && S.h60.u0 > 201 ? Math.min(210, S.h60.u0 - 0.8) : 208;
  const pv1 = S.h51.v0 > 190 ? Math.min(198, S.h51.v0 - 0.5) : 196.5, PZ = [pu0, pu1, 179.5, pv1];
  const cuts = { [-1]: [], 1: [[pu0, pu1]] }, ALLEY = [], cols = [0, 1, 2].map((c) => sol.slice(c * 4, c * 4 + 4));
  for (const k of [-1, 1]) for (let c = 0; c < 2; c++) {
    const on = (s) => ((s.v0 + s.v1) / 2 < 175.5 ? -1 : 1) === k, A = cols[c].filter(on), B = cols[c + 1].filter(on), all = [...A, ...B];
    if (!all.length) continue;
    const lo = Math.max(...A.map((s) => s.u1)), hi = Math.min(...B.map((s) => s.u0));
    let uc = c ? 207 : 190, w = 1.6;
    if (Number.isFinite(lo) && Number.isFinite(hi) && hi - lo >= 1.4) { uc = (lo + hi) / 2; w = clamp((hi - lo) * 0.45, 1.4, 2.6); }
    const r = k < 0 ? [uc - w / 2, uc + w / 2, Math.max(143.2, Math.min(...all.map((s) => s.v0)) - 1), 171.5] : [uc - w / 2, uc + w / 2, 179.5, Math.min(232, Math.max(...all.map((s) => s.v1)) + 1)];
    if (k > 0 && r[0] < pu1 && r[1] > pu0) r[2] = pv1; else cuts[k].push([r[0], r[1]]); // 與廣場重疊的一段由廣場鋪面接手
    if (r[3] - r[2] < 1) continue;
    ALLEY.push(r); KEEP.push(r);
  }

  // ---------------------------------------------------------------- 房屋
  const fronts = [];
  function house(s, i) {
    const sp = SPEC[s.id], own = s.id, zone = 'abc'[i >> 2], uc = (s.u0 + s.u1) / 2, vc = (s.v0 + s.v1) / 2, du = s.u1 - s.u0, dv = s.v1 - s.v0;
    const side = vc < 175.5 ? -1 : 1, isFront = (side < 0 ? 172 - s.v1 : s.v0 - 179) < 14, plat = sp.f.includes('arcade') || sp.f.includes('pergola');
    const fy = lerp(cityFloor(s.u0), cityFloor(s.u1), plat ? 0.92 : 0.6) + 0.08; // 室內地坪：下坡側以石基座收，上坡側略入土
    const room = (F, hw, hd) => { let d = 0; while (d < 4 && free(rectOf(F, -hw * 0.6, hw * 0.6, hd + 0.05, hd + d + 0.3), own)) d += 0.25; return d; };
    const fit = (fv) => {
      const sx = clamp(du / SIZE.x, 0.75, 1.2), sz = clamp(dv / (SIZE.z1 - SIZE.z0), 0.7, 1.25), sy = clamp((sx + sz) / 2, 0.92, 1.1), full = (SIZE.z1 - SIZE.z0) * sz;
      const off = dv >= full ? dv / 2 - SIZE.z1 * sz : (-(SIZE.z1 + SIZE.z0) * sz) / 2, F = frame(uc, vc + fv * off, fy, 0, fv), hw = WX * sx, hd = WZ * sz;
      return { F, sx, sy, sz, hw, hd, H: SIZE.y * sy, ex: (SIZE.x * sx) / 2, zb: -SIZE.z0 * sz, back: Math.max(0, dv - full), fr: room(F, hw, hd) };
    };
    let h = fit(sp.fv ?? -side); // 預設門面朝工坊街
    if (!sp.fv && !isFront && (side < 0 || vc >= 214)) { const alt = fit(side); if (alt.fr >= 2) h = alt; } // 後排：有空間就朝外側街道
    const { F, hw, hd, H, sy } = h, sd = sp.flip ? -1 : 1, up = F.ru, wallC = fac(sp.wall, 'plaster'), roofC = gray(sp.roof), trim = C(sp.trim);
    const g = (x) => gy(F, x), gmin = (x0, x1) => Math.min(g(x0), g(x1)), used = {};
    const sideRoom = (k, z0, z1) => { let d = 0; while (d < 3.5 && free(rectOf(F, k * (hw + 0.05), k * (hw + d + 0.3), z0, z1), own)) d += 0.25; return d; };
    const sideFor = (need, z0, z1, pref) => [pref, -pref].find((k) => !used[k] && sideRoom(k, z0, z1) >= need);

    // 遠景代理（白盒式量體，與鄰棟同語彙）
    Z = 'far';
    put('paint', box(s.u0, s.u1, fy - 1.6, fy + H * 0.68, s.v0, s.v1), C(sp.wall), G0);
    if (du >= dv) put('paint', gable(s.u0 - 0.3, s.u1 + 0.3, fy + H * 0.68, fy + H, s.v0 - 0.3, s.v1 + 0.3), mul(ROOFP, sp.roof), G0);
    else put('paint', gable(-dv / 2 - 0.3, dv / 2 + 0.3, fy + H * 0.68, fy + H, -du / 2 - 0.3, du / 2 + 0.3), mul(ROOFP, sp.roof), frame(uc, vc, 0, 1, 0));
    Z = zone;
    // 陰影代理：牆身盒＋四坡屋頂（略內縮，遠近皆常駐；細節網格不投影）
    sh(box(-hw + 0.05, hw - 0.05, gmin(-hw, hw) - 0.3, H * 0.68, -hd + 0.05, hd - 0.05), F);
    sh(hip(-h.ex + 0.05, h.ex - 0.05, H * 0.68, H, SIZE.z0 * h.sz + 0.05, SIZE.z1 * h.sz - 0.05), F);

    // M12 別墅本體（保留全部細節；灰泥與屋瓦以頂點色換色）＋石基座
    const Mh = F.M.clone().multiply(new T.Matrix4().makeScale(h.sx * sd, sy, h.sz)).multiply(new T.Matrix4().makeTranslation(-CEN.x, -CEN.y, -CEN.z));
    for (const p of GLB) emit(p.key, p, Mh, p.col || (p.key === 'plaster' ? wallC : p.key === 'roof' ? roofC : WHITE));
    put('castle_stone', box(-hw - 0.1, hw + 0.1, gmin(-hw, hw) - 0.6, -0.01, -hd - 0.1, hd + 0.1), WHITE, F);
    if (h.back > 0.9) { // 基地較深：後院矮牆與樹
      const a = du / 2, z0 = -h.zb - h.back, gb = gmin(-a, a) - 0.5, zc = z0 + h.back / 2;
      for (const [x0, x1, za, zd] of [[-a, a, z0, z0 + 0.3], [-a, -a + 0.3, z0, -h.zb], [a - 0.3, a, z0, -h.zb]]) put('castle_stone', box(x0, x1, gb, 1.75, za, zd), WHITE, F);
      put('paint', cyl(sd * a * 0.4, zc, gb, 2.3, 0.1, 0.07, 6), BARK, F);
      put('paint', blob(sd * a * 0.4, 2.9, zc, 1.3, 1.0, Math.min(1.3, h.back * 0.55)), OLIVE, F);
      sh(blob(sd * a * 0.4, 2.9, zc, 1.3, 1.0, Math.min(1.3, h.back * 0.55), 0), F);
    }

    let platform = false, frontUsed = false;
    function stoop(wd) { // 門前石階：依坡度決定階數
      if (h.fr < 0.8) return;
      const n = Math.max(0, Math.min(clamp(Math.ceil((-gmin(-wd - 1.5, wd + 1.5) - 0.03) / 0.17), 0, 5), Math.floor((h.fr - 0.6) / 0.3))), dp = Math.min(0.9, h.fr - 0.3 * n);
      if (!claim(F, -wd - 0.3 * n, wd + 0.3 * n, hd + 0.02, hd + dp + 0.3 * n, own)) return;
      for (let k = 0; k <= n; k++) put('castle_stone', box(-wd - 0.3 * k, wd + 0.3 * k, -1.6, -0.02 - 0.17 * k, hd - 0.05, hd + dp + 0.3 * k), gray(k % 2 ? 0.93 : 1.03), F);
      for (const k of [-1, 1]) pot(F, k * (wd - 0.22), hd + 0.28, 0.9, pick(FLOWERS), -0.02);
    }
    const feats = {
      tower() { // 後角方塔＋四坡瓦頂
        const x0 = sd * (hw - 2.4), x1 = sd * (h.ex + 0.06), z0 = -(h.zb + 0.06), z1 = -(hd - 2.4), tx = (x0 + x1) / 2, tz = (z0 + z1) / 2, rx = Math.abs(x1 - x0) / 2, rz = (z1 - z0) / 2, Ht = H + 2.3, G = at(F, tx, 0, tz);
        put('plaster', box(-rx, rx, -1.6, Ht, -rz, rz), mul(wallC, 0.97), G);
        sh(box(-rx, rx, H * 0.5, Ht, -rz, rz), G); sh(pyr(0, Ht, 0, rx + 0.34, rz + 0.34, 1.45), G);
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) put('castle_stone', box(kx * (rx - 0.17), kx * (rx + 0.05), -1.6, Ht - 0.2, kz * (rz - 0.17), kz * (rz + 0.05)), gray(1.04), G); // 落地的轉角石，讓塔樓讀成一體
        put('castle_stone', box(-rx - 0.06, rx + 0.06, H * 0.68 - 0.09, H * 0.68 + 0.09, -rz - 0.06, rz + 0.06), WHITE, G); // 簷口高度的腰線
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) put('castle_stone', box(kx * (rx - 0.2), kx * (rx + 0.1), Ht - 0.42, Ht - 0.2, kz * (rz - 0.2), kz * (rz + 0.1)), gray(0.96), G); // 簷下托石
        put('castle_stone', box(-rx - 0.12, rx + 0.12, Ht - 0.2, Ht, -rz - 0.12, rz + 0.12), WHITE, G);
        put('roof', pyr(0, Ht, 0, rx + 0.34, rz + 0.34, 1.45), roofC, G);
        put('dark_iron', cyl(0, 0, Ht + 1.35, Ht + 2.0, 0.025, 0.025, 6), WHITE, G);
        put('paint', blob(0, Ht + 2.05, 0, 0.09, 0.09, 0.09, 0), C('#d9b23c'), G);
        for (const [ry, r] of [[0, rz], [Math.PI / 2, rx], [Math.PI, rz], [-Math.PI / 2, rx]]) win(at(F, tx + Math.sin(ry) * r, Ht - 1.75, tz + Math.cos(ry) * r, ry), 0.6, 1.05, trim);
        ivy(at(F, tx, g(tx) + 0.1, z0 - 0.02, Math.PI), 4.2, rx * 0.6);
        return true;
      },
      altana() { // 屋頂望樓（四柱小亭）
        const G = at(F, -sd * hw * 0.22, 0, -hd * 0.1), ax = 1.6, az = 1.3, yb = H + 0.3;
        put('plaster', box(-ax, ax, H * 0.55, yb, -az, az), wallC, G);
        put('castle_stone', box(-ax - 0.1, ax + 0.1, yb, yb + 0.1, -az - 0.1, az + 0.1), WHITE, G);
        sh(box(-ax, ax, H * 0.55, yb + 0.55, -az, az), G); sh(pyr(0, yb + 1.72, 0, ax + 0.4, az + 0.4, 0.85), G);
        put('castle_stone', box(-ax - 0.08, ax + 0.08, H * 0.68 - 0.08, H * 0.68 + 0.08, -az - 0.08, az + 0.08), WHITE, G); // 與屋面交接的石腰線
        for (const kx of [-1, 1]) for (const kz of [-1, 1]) {
          put('oak_wood', box(kx * ax - 0.1, kx * ax + 0.1, yb + 0.1, yb + 1.6, kz * az - 0.1, kz * az + 0.1).translate(-kx * 0.12, 0, -kz * 0.12), WHITE, G);
          const bt = (x) => yb + 1.6 - (Math.abs(x) - (ax - 0.62)); // 柱頭斜撐
          put('oak_wood', hexa(kx * (ax - 0.62), kx * (ax - 0.17), kz * (az - 0.17), kz * (az - 0.07), (x) => bt(x) - 0.09, bt), gray(0.9), G);
        }
        for (const k of [-1, 1]) { put('plaster', box(-ax, ax, yb + 0.1, yb + 0.55, k * az, k * (az - 0.12)), wallC, G); put('plaster', box(k * ax, k * (ax - 0.12), yb + 0.1, yb + 0.55, -az, az), wallC, G); }
        put('oak_wood', box(-ax - 0.05, ax + 0.05, yb + 1.6, yb + 1.72, -az - 0.05, az + 0.05), WHITE, G);
        put('roof', pyr(0, yb + 1.72, 0, ax + 0.4, az + 0.4, 0.85), roofC, G);
        pot(G, ax * 0.5, az * 0.4, 0.8, pick(FLOWERS), yb + 0.1);
        return true;
      },
      pergola() { // 門前高台＋藤架（入口在上坡端）
        const d = Math.min(h.fr, 3.4), pw = hw * 0.82, z1 = hd + d - 0.7;
        if (d < 2.2 || !claim(F, -pw, pw, hd + 0.02, hd + d, own)) return false;
        put('castle_stone', box(-pw, pw, gmin(-pw, pw) - 0.6, -0.02, hd - 0.05, z1), FLAGC, F);
        sh(box(-pw, pw, gmin(-pw, pw) - 0.3, 0.5, hd, z1), F); sh(box(-pw - 0.2, pw + 0.2, 2.7, 2.95, hd, z1 + 0.3), F);
        const ga = up * (pw - 1.5), gb = up * (pw - 0.3);
        put('plaster', box(-up * pw, ga, -0.02, 0.5, z1 - 0.22, z1), wallC, F); put('plaster', box(gb, up * pw, -0.02, 0.5, z1 - 0.22, z1), wallC, F);
        for (const k of [-1, 1]) put('plaster', box(k * pw, k * (pw - 0.22), -0.02, 0.5, hd, z1), wallC, F);
        put('castle_stone', box(ga, gb, -1.6, -0.19, z1, z1 + 0.32), gray(0.95), F);
        for (const x of [-pw + 0.15, -pw * 0.33, pw * 0.33, pw - 0.15]) put('oak_wood', box(x - 0.07, x + 0.07, 0.5, 2.55, z1 - 0.19, z1 - 0.05), WHITE, F);
        for (const z of [hd + 0.1, z1 - 0.19]) put('oak_wood', box(-pw - 0.2, pw + 0.2, 2.55, 2.7, z, z + 0.14), WHITE, F);
        for (let x = -pw; x <= pw; x += 0.55) put('oak_wood', box(x - 0.04, x + 0.04, 2.7, 2.8, hd, z1 + 0.3), gray(0.9), F);
        for (let j = 0; j < 11; j++) put('paint', blob(rr(-pw, pw), 2.92, rr(hd + 0.4, z1), rr(0.5, 0.85), 0.2, rr(0.45, 0.7)), IVY, F);
        for (let j = 0; j < 7; j++) put('paint', blob(rr(-pw, pw), rr(2.55, 2.85), z1 + rr(0, 0.25), rr(0.3, 0.5), rr(0.22, 0.4), 0.3), BOUG, F);
        put('oak_wood', cyl(-up * pw * 0.35, hd + (z1 - hd) * 0.5, -0.02, 0.72, 0.06, 0.06, 8), WHITE, F); put('oak_wood', cyl(-up * pw * 0.35, hd + (z1 - hd) * 0.5, 0.72, 0.78, 0.45, 0.45, 12), WHITE, F);
        for (const k of [-1, 1]) put('oak_wood', cyl(-up * pw * 0.35 + k * 0.75, hd + (z1 - hd) * 0.5, -0.02, 0.45, 0.16, 0.16, 8), gray(0.9), F);
        for (const x of [-pw * 0.7, 0, pw * 0.55]) pot(F, x, z1 - 0.11, 0.7, pick(FLOWERS), 0.5);
        return (platform = frontUsed = true);
      },
      arcade() { // 門前拱廊＋廊頂露台
        const d = Math.min(h.fr, 2.9), z1 = hd + d, ha = 3.55 * sy, th = 0.42;
        if (d < 2.1 || !claim(F, -hw, hw, hd + 0.02, z1, own)) return false;
        put('castle_stone', box(-hw, hw, gmin(-hw, hw) - 0.6, -0.02, hd - 0.05, z1), FLAGC, F);
        sh(box(-hw, hw, gmin(-hw, hw) - 0.3, ha + 0.7, hd, z1), F);
        put('plaster', archWall(2 * hw, ha, 3, 0.62, th), wallC, at(F, -hw, 0, z1 - th));
        for (const x of [hw, -hw + th]) put('plaster', archWall(d - th, ha, 1, 0.5, th), wallC, at(F, x, 0, hd, -Math.PI / 2));
        put('castle_stone', box(-hw - 0.08, hw + 0.08, ha, ha + 0.16, hd, z1 + 0.08), WHITE, F);
        put('plaster', box(-hw, hw, ha + 0.16, ha + 0.7, z1 - 0.18, z1), wallC, F);
        for (const k of [-1, 1]) put('plaster', box(k * hw, k * (hw - 0.18), ha + 0.16, ha + 0.7, hd, z1), wallC, F);
        for (let x = -hw + 0.6; x < hw; x += 1.5) pot(F, x, z1 - 0.09, 0.65, pick(FLOWERS), ha + 0.7);
        barrel(F, -up * (hw - 1.3), z1 - 1.2, 0.08);
        return (platform = frontUsed = true);
      },
      wing() { // 側邊單坡附屋（門面退縮）＋煙囪
        const z0 = -hd * 0.7, z1 = hd * 0.55, k = sideFor(2.25, z0, z1 + 0.45, sd);
        if (!k) return false;
        const ww = Math.min(sideRoom(k, z0, z1 + 0.45), 3.3), xa = k * (hw - 0.05), xb = k * (hw + ww);
        if (!claim(F, xa, xb, z0, z1 + 0.45, own)) return false;
        used[k] = 1;
        const ya = 4.1 * sy, yo = 3.1 * sy, top = (x) => ya + ((yo - ya) * (Math.abs(x) - hw)) / ww, xm = k * (hw + ww / 2), dy = Math.max(0, g(xm) + 0.05), cx = k * (hw + ww - 0.6);
        put('plaster', hexa(xa, xb, z0, z1, -1.6, top), mul(wallC, 1.03), F);
        sh(hexa(xa, xb + k * 0.3, z0 - 0.3, z1 + 0.3, -1.6, (x) => top(x) + 0.16), F);
        put('roof', hexa(xa, xb + k * 0.3, z0 - 0.3, z1 + 0.3, top, (x) => top(x) + 0.16), roofC, F);
        door(at(F, xm, dy, z1), 0.9, 2.0, trim);
        put('castle_stone', box(xm - 0.65, xm + 0.65, -1.6, dy - 0.02, z1, z1 + 0.4), WHITE, F);
        win(at(F, xb, Math.max(1.0, g(xb) + 1.0), (z0 + z1) / 2, (k * Math.PI) / 2), 0.7, 1.0, trim);
        put('plaster', box(cx - 0.36, cx + 0.36, yo - 0.3, ya + 1.5, z0 + 0.3, z0 + 1.0), wallC, F);
        put('castle_stone', box(cx - 0.44, cx + 0.44, ya + 1.5, ya + 1.6, z0 + 0.22, z0 + 1.08), WHITE, F);
        put('roof', gable(cx - 0.42, cx + 0.42, ya + 1.6, ya + 1.86, z0 + 0.24, z0 + 1.06), roofC, F);
        pot(F, xm + k * 0.85, z1 + 0.22, 0.85);
        return true;
      },
      stair() { // 側牆白灰外梯＋二樓門與小瓦簷
        const n = clamp(Math.floor((2 * hd - 2.0) / 0.3), 8, 13), zs = hd - 0.4, zl = zs - n * 0.3, k = sideFor(1.3, zl - 1.3, zs + 0.1, -sd);
        if (!k) return false;
        const w = 1.15, xa = k * (hw - 0.02), xb = k * (hw + w), rise = (2.9 * sy) / n, yl = rise * n, white = fac('#f6f1e6', 'plaster');
        if (!claim(F, xa, xb, zl - 1.3, zs + 0.1, own)) return false;
        used[k] = 1;
        for (let j = 0; j < n; j++) {
          const y = rise * (j + 1), za = zs - 0.3 * (j + 1);
          put('plaster', box(xa, xb, -1.6, y - 0.04, za, za + 0.3), white, F);
          put('castle_stone', box(xa, xb - k * 0.16, y - 0.04, y, za - 0.02, za + 0.3), WHITE, F);
          if (j % 3 === 1) pot(F, k * (hw + 0.2), za + 0.15, 0.6, pick(FLOWERS), y);
        }
        put('plaster', box(xa, xb, -1.6, yl, zl - 1.3, zl), white, F);
        const para = (x, z) => (z > zl ? (yl * (zs - z)) / (zs - zl) : yl) + 0.85;
        put('plaster', hexa(xb - k * 0.16, xb, zl - 1.3, zs, -1.6, para), white, F);
        sh(hexa(xa, xb, zl - 1.3, zs, -1.6, para), F);
        door(at(F, k * hw, yl, zl - 0.65, (k * Math.PI) / 2), 0.85, 1.95, trim);
        put('roof', hexa(k * hw, k * (hw + 0.95), zl - 1.25, zl - 0.05, (x) => yl + 2.4 - (0.35 * (Math.abs(x) - hw)) / 0.95, (x) => yl + 2.5 - (0.35 * (Math.abs(x) - hw)) / 0.95), roofC, F);
        return true;
      },
      garden() { // 門前小院：矮石牆、門柱、絲柏與花
        const d = Math.min(h.fr, 3.2), gw = hw * 0.92, z1 = hd + d, gg = (x) => g(x);
        if (d < 1.8 || !claim(F, -gw, gw, hd + 0.02, z1, own)) return false;
        put('tuft', hexa(-gw, gw, hd, z1, (x) => gg(x) - 0.2, (x) => gg(x) + 0.05), VERGE_C, F);
        put('castle_stone', hexa(-0.7, 0.7, hd, z1, (x) => gg(x) - 0.2, (x) => gg(x) + 0.09), FLAGC, F);
        for (const k of [-1, 1]) {
          put('castle_stone', hexa(k * 0.8, k * gw, z1 - 0.3, z1, (x) => gg(x) - 0.5, (x) => gg(x) + 0.8), WHITE, F);
          put('castle_stone', hexa(k * 0.8, k * gw, z1 - 0.36, z1 + 0.06, (x) => gg(x) + 0.8, (x) => gg(x) + 0.88), gray(1.08), F);
          put('castle_stone', box(k * gw, k * (gw - 0.3), g(k * gw) - 0.5, g(k * gw) + 0.8, hd, z1), WHITE, F);
          put('castle_stone', box(k * 0.8, k * 1.2, g(k) - 0.5, g(k) + 1.2, z1 - 0.38, z1 + 0.04), WHITE, F);
          put('castle_stone', pyr(k, g(k) + 1.2, z1 - 0.17, 0.26, 0.26, 0.2), gray(1.08), F);
          for (let x = 1.6; x < gw - 0.5; x += 0.8) { put('paint', blob(k * x, g(k * x) + 0.3, z1 - 0.65, 0.36, 0.3, 0.3), LEAF, F); put('paint', blob(k * x + 0.1, g(k * x) + 0.52, z1 - 0.6, 0.07, 0.06, 0.07, 0), pick(FLOWERS), F); put('paint', blob(k * x - 0.15, g(k * x) + 0.46, z1 - 0.72, 0.07, 0.06, 0.07, 0), pick(FLOWERS), F); }
        }
        cypress(F, sd * gw * 0.74, hd + d * 0.45, rr(4.2, 5.2));
        const lx = -sd * gw * 0.62, lz = hd + d * 0.5; // 檸檬樹
        put('paint', cyl(lx, lz, g(lx) - 0.2, g(lx) + 1.3, 0.07, 0.05, 6), BARK, F); put('paint', blob(lx, g(lx) + 1.9, lz, 0.85, 0.75, 0.8), LEAF, F); sh(blob(lx, g(lx) + 1.9, lz, 0.85, 0.75, 0.8, 0), F);
        for (let j = 0; j < 7; j++) { const a = R() * 6.28; put('paint', blob(lx + Math.cos(a) * 0.72, g(lx) + rr(1.5, 2.2), lz + Math.sin(a) * 0.68, 0.08, 0.1, 0.08, 0), C('#f2d13a'), F); }
        return (frontUsed = true);
      },
      shop() { // 店面：條紋遮陽棚、櫃台與貨品、懸掛招牌、立牌
        const kind = sp.shop, c1 = C(kind === 'grocer' ? '#b83a2e' : '#2f6fb0'), aw = hw * 0.86, Ln = clamp(h.fr - 0.3, 0.9, 1.9), ay = (z) => 3.05 - 0.36 * z, G = at(F, 0, 0, hd), n = 11;
        for (let j = 0; j < n; j++) { // 遮陽棚與垂邊
          const xa = -aw + (2 * aw * j) / n, xb = -aw + (2 * aw * (j + 1)) / n;
          put('paint', hexa(xa, xb, 0.02, Ln, (x, z) => ay(z), (x, z) => ay(z) + 0.05), j % 2 ? CREAM : c1, G);
          put('paint', box(xa, xb, ay(Ln) - 0.22, ay(Ln), Ln - 0.04, Ln), j % 2 ? c1 : CREAM, G);
        }
        sh(hexa(-aw, aw, 0.02, Ln, (x, z) => ay(z) - 0.2, (x, z) => ay(z) + 0.05), G);
        // 遮陽棚支撐：棚下鐵臂＋牆上木斜撐＋前緣橫木（不靠地面也成立），能落地處再加木柱
        for (const k of [-1, 0, 1]) {
          put('dark_iron', hexa(k * aw - 0.03, k * aw + 0.03, 0, Ln, (x, z) => ay(z) - 0.07, (x, z) => ay(z)), WHITE, G);
          if (!k) continue;
          const by = (x, z) => ay(Ln) - 0.95 + (0.86 * z) / (Ln - 0.06);
          put('oak_wood', hexa(k * aw - 0.045, k * aw + 0.045, 0, Ln - 0.06, by, (x, z) => by(x, z) + 0.1), gray(0.9), G);
          if (claim(F, k * aw - 0.05, k * aw + 0.05, hd + Ln - 0.14, hd + Ln - 0.04, own)) put('oak_wood', box(k * aw - 0.05, k * aw + 0.05, g(k * aw) - 0.5, ay(Ln) - 0.01, Ln - 0.14, Ln - 0.04), gray(0.95), G);
        }
        put('oak_wood', box(-aw, aw, ay(Ln) - 0.08, ay(Ln) - 0.01, Ln - 0.13, Ln - 0.05), gray(0.9), G);
        let apr = 0; const ax = Math.min(aw + 0.35, hw), parts = isFront ? [[-ax, -1], [1, ax]] : [[-ax, ax]]; // 店前鋪面：隨坡的卵石＋前緣石板（門前步道那段由步道接手）
        for (let d = Math.min(h.fr, 2.4); d >= 0.8 && !apr; d -= 0.3) if (free(rectOf(F, -ax, ax, hd, hd + d), own)) apr = d;
        if (apr) {
          const top = (x) => g(x) + 0.07, bot = (x) => g(x) - 0.3;
          Z = 'base';
          for (const [xa, xb] of parts) for (let j = 0, n = Math.ceil((xb - xa) / 1.1); j < n; j++) {
            const a = lerp(xa, xb, j / n), b = lerp(xa, xb, (j + 1) / n);
            put('pave_cobble', hexa(a, b, hd - 0.05, hd + apr - 0.24, bot, top), mul(COB, rr(0.92, 1.06)), F);
            put('pave_stone', hexa(a, b, hd + apr - 0.24, hd + apr, bot, top), mul(FLAGC, rr(0.94, 1.06)), F);
          }
          Z = zone;
          const soft = (x, z) => { const [u, v] = uvOf(F, x, z); if (free([u - 0.1, u + 0.1, v - 0.1, v + 0.1], own)) tuft(u, v); }; // 邊緣草叢（道路與保留帶一律略過）
          for (const k of [-1, 1]) for (let j = 0; j < 4; j++) { soft(k * (ax + rr(0.08, 0.3)), hd + rr(0.2, apr)); soft(k * rr(1.1, ax), hd + apr + rr(0.06, 0.25)); }
        }
        for (const k of [-1, 1]) { // 牆角盆栽
          const x = k * (aw + 0.24);
          if (claim(F, x - 0.25, x + 0.25, hd + 0.07, hd + 0.93, own)) { pot(F, x, hd + 0.32, 1); pot(F, x, hd + 0.78, 0.6); }
        }
        const PROD = [['#f08a1c', 0.075], ['#d6382c', 0.07], ['#f2d13a', 0.065], ['#7fb23a', 0.1], ['#5b2a6e', 0.08], ['#c8372d', 0.075]], GLAZE = ['#2a5fa8', '#b9623a', '#f1e9d6', '#2c9a9a', '#d9a62e'].map(C);
        for (const k of [-1, 1]) { // 門兩側各一座櫃台
          const xa = k * 1.9, xb = k * (aw - 0.3), z0 = hd + 0.3, z1 = hd + 0.95;
          if (Math.abs(xb) - Math.abs(xa) < 1 || h.fr < 1.7 || !claim(F, xa, xb, z0, hd + 1.6, own)) continue;
          put('oak_wood', box(xa, xb, gmin(xa, xb) - 0.5, 0.92, z0, z1), gray(0.92), F);
          put('oak_wood', box(xa - k * 0.05, xb + k * 0.05, 0.92, 0.98, z0 - 0.05, z1 + 0.06), gray(1.12), F);
          const x0 = Math.min(xa, xb) + 0.35, x1 = Math.max(xa, xb) - 0.3;
          if (kind === 'grocer') {
            for (let x = x0, c = k > 0 ? 0 : 3; x < x1; x += 0.62, c++) { // 木箱蔬果
              const [hex, r] = PROD[c % PROD.length];
              put('oak_wood', box(x - 0.27, x + 0.27, 0.98, 1.1, z0 + 0.08, z1 - 0.05), gray(1.05), F);
              for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) put('paint', blob(x - 0.17 + a * 0.17 + rr(-0.02, 0.02), 1.1 + r * 0.7, z0 + 0.19 + b * 0.16, r, r, r, 0), mul(C(hex), rr(0.9, 1.1)), F);
            }
            for (let x = x0 + 0.1; x < x1; x += 0.95) { const y = g(x); crate(F, x, hd + 1.3, 0.5, y - 0.05); for (let a = 0; a < 3; a++) put('paint', blob(x - 0.14 + a * 0.14, y + 0.44, hd + 1.3 + rr(-0.08, 0.08), 0.11, 0.1, 0.11, 0), C(a % 2 ? '#e0902a' : '#7fb23a'), F); }
            for (let x = x0; x < x1; x += 0.8) { // 成串辣椒：用繩子掛在前緣橫木上
              put('paint', box(x - 0.012, x + 0.012, ay(Ln) - 0.3, ay(Ln) - 0.08, hd + Ln - 0.1, hd + Ln - 0.08), ROPE, F);
              put('paint', blob(x, ay(Ln) - 0.52, hd + Ln - 0.09, 0.06, 0.24, 0.06), [C('#8f1f1a'), C('#d6382c')], F);
            }
          } else {
            for (let x = x0; x < x1; x += 0.42) put('paint', vase(x, 0.98, (z0 + z1) / 2 + rr(-0.12, 0.12), rr(0.45, 0.8)), pick(GLAZE), F);
            for (let x = x0 + 0.2, c = 0; x < x1; x += 0.9, c++) { const y = g(x) - 0.03; if (c % 2) put('paint', vase(x, y, hd + 1.3, rr(1.3, 1.7)), pick(GLAZE), F); else for (let a = 0; a < 3; a++) put('paint', cyl(x, hd + 1.3, y + a * 0.2, y + a * 0.2 + 0.26, 0.15, 0.21, 9), mul(TERRA, rr(0.88, 1.1)), F); }
          }
        }
        // 懸掛招牌：板面正對街道；牆上鐵座＋木挑臂＋斜撐＋橫擔，鐵件吊掛
        const sx = sd * (hw - 0.75), Sa = at(F, sx, 0, hd), Sg = at(F, sx - 0.7, 0, hd + 1.3, Math.PI / 2); // Sg：板面局部 z → 門面的 x
        put('dark_iron', box(-0.09, 0.09, 3.42, 4.64, 0, 0.05), WHITE, Sa);
        put('oak_wood', box(-0.06, 0.06, 4.42, 4.54, 0, 1.42), gray(0.9), Sa);
        put('oak_wood', hexa(-0.045, 0.045, 0.04, 0.95, (x, z) => 3.5 + z * 0.97, (x, z) => 3.6 + z * 0.97), gray(0.9), Sa);
        put('oak_wood', box(-0.62, 0.62, 4.42, 4.5, 1.25, 1.35), gray(0.9), Sa);
        { // 招牌改由遮陽棚側樑承重：粗立柱自側樑升到橫擔高度，短橫木接到 sx 與橫擔，另加斜撐（全部在棚頂以上，不靠牆）
          const px = sd * aw, pz = Math.min(1.1, Ln - 0.1), xa = Math.min(px, sx) - 0.07, xb = Math.max(px, sx) + 0.07;
          put('oak_wood', box(px - 0.07, px + 0.07, ay(pz) - 0.05, 4.5, pz - 0.07, pz + 0.07), gray(0.88), G);
          put('oak_wood', box(xa, xb, 4.4, 4.52, pz - 0.06, pz + 0.06), gray(0.9), G);
          put('oak_wood', box(px - 0.06, px + 0.06, 4.4, 4.52, pz - 0.06, 1.35), gray(0.9), G);
          put('oak_wood', hexa(px - 0.045, px + 0.045, pz, 1.3, (x, z) => 3.9 + ((z - pz) * 0.5) / (1.3 - pz), (x, z) => 4.0 + ((z - pz) * 0.5) / (1.3 - pz)), gray(0.9), G);
          put('dark_iron', box(px - 0.085, px + 0.085, ay(pz) - 0.09, ay(pz) + 0.06, pz - 0.085, pz + 0.085), WHITE, G);
        }
        for (const k of [-1, 1]) put('dark_iron', box(k * 0.36 - 0.015, k * 0.36 + 0.015, 4.28, 4.42, 1.285, 1.315), WHITE, Sa);
        put('oak_wood', box(-0.04, 0.04, 3.5, 4.28, 0.22, 1.18), WHITE, Sg);
        put('paint', box(-0.05, 0.05, 3.56, 4.22, 0.28, 1.12), CREAM, Sg);
        if (kind === 'grocer') { // 圖示：蘋果、柳橙與葉
          put('paint', blob(0, 3.86, 0.6, 0.065, 0.2, 0.2), C('#c8372d'), Sg); put('paint', blob(0, 3.8, 0.88, 0.065, 0.15, 0.15), C('#f08a1c'), Sg);
          put('paint', blob(0, 4.1, 0.66, 0.062, 0.05, 0.11), C('#3f7a52'), Sg); put('paint', box(-0.056, 0.056, 4.04, 4.12, 0.585, 0.61), BARK, Sg);
        } else { // 圖示：雙耳瓶
          put('paint', vase(0, 3.62, 0.7, 0.85, 0.28), C('#2a5fa8'), Sg);
          for (const k of [-1, 1]) put('paint', blob(0, 4.02, 0.7 + k * 0.16, 0.058, 0.09, 0.035), C('#2a5fa8'), Sg);
        }
        const bx = -sd * (aw + 0.55); // 立牌
        if (claim(F, bx - 0.4, bx + 0.4, hd + 1.0, hd + 1.7, own)) {
          const B = at(F, bx, g(bx), hd + 1.35, 0), col = kind === 'grocer' ? 0 : 1;
          for (const a of [0, Math.PI]) {
            put('oak_wood', box(-0.3, 0.3, -0.1, 0.98, -0.02, 0.02).rotateX(-0.2).translate(0, 0, 0.2).rotateY(a), WHITE, B);
            const p = new T.PlaneGeometry(0.44, 0.88).translate(0, 0.5, 0.022).rotateX(-0.2).translate(0, 0, 0.2).rotateY(a), uv = p.attributes.uv;
            for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) + col) / 2);
            put('sign', p, WHITE, B);
          }
        }
        stoop(1.2);
        return (platform = frontUsed = true);
      },
    };
    let silhouettes = 0;
    for (const f of sp.f) if (feats[f]() && f !== 'garden' && f !== 'shop') silhouettes++;
    if (!silhouettes) feats.altana(); // 空間不足時仍保證輪廓有變化
    if (!platform) stoop(1.5);
    ivy(at(F, -sd * (hw - 0.6), g(-sd * hw) + 0.1, hd + 0.02), rr(3.2, 4.8));
    if (!frontUsed) { // 門面空著的：牆腳堆桶與木箱
      const x = sd * (hw - 0.9);
      if (h.fr >= 1 && claim(F, x - 0.8, x + 0.8, hd + 0.05, hd + 0.95, own)) { barrel(F, x - 0.35, hd + 0.45); crate(F, x + 0.4, hd + 0.42, 0.55); crate(F, x + 0.42, hd + 0.44, 0.4, g(x) + 0.39); }
    }
    if (isFront) { // 門前步道接上工坊街
      const r = side < 0 ? [uc - 1, uc + 1, s.v1 - 0.5, 171.5] : [uc - 1, uc + 1, 179.5, s.v0 + 0.5];
      Z = 'base'; paveRect('pave_stone', ...r, 0.08, FLAGC, 1.1);
      KEEP.push(r); cuts[side].push([r[0], r[1]]); fronts.push({ side, uc, v: F.v + F.fv * hd, y: fy });
    }
  }
  sol.forEach(house);

  // ---------------------------------------------------------------- 鋪面（一律不重疊：主街、緣石、廣場、巷道、步道各自相接）
  Z = 'base';
  paveRect('pave_cobble', 161, 232, 172, 175.15, 0.12, COB); paveRect('pave_cobble', 161, 232, 175.85, 179, 0.12, COB);
  paveRect('pave_stone', 161, 232, 175.15, 175.85, 0.12, FLAGC, 1.2); // 街心排水石
  for (const v of [171.5, 179]) paveRect('pave_stone', 161, 232, v, v + 0.5, 0.12, gray(1.05), 0.9); // 緣石
  { const cu0 = Math.max(pu0, 194.6), cu1 = Math.min(pu1, 201.4), cv0 = 183, cv1 = Math.min(190.5, pv1 - 0.5); // 廣場：卵石外框＋中央石板
    paveRect('pave_cobble', pu0, cu0, PZ[2], pv1, 0.12, COB); paveRect('pave_cobble', cu1, pu1, PZ[2], pv1, 0.12, COB);
    paveRect('pave_cobble', cu0, cu1, PZ[2], cv0, 0.12, COB); paveRect('pave_cobble', cu0, cu1, cv1, pv1, 0.12, COB);
    paveRect('pave_stone', cu0, cu1, cv0, cv1, 0.12, FLAGC, 1.5); }
  for (const r of ALLEY) paveRect('pave_cobble', ...r, 0.09, COB_D, 2.6);

  // ---------------------------------------------------------------- 街道家具與綠意
  Z = 's';
  const tryAt = (u, fn) => [0, 1.3, -1.3, 2.6, -2.6].some((d) => fn(u + d));
  function lamp(u, k) {
    const F = L(u, k < 0 ? 170.95 : 180.05, -k);
    if (!claim(F, -0.1, 0.1, -0.1, 0.1, null, { verge: true })) return false;
    put('dark_iron', cyl(0, 0, -0.4, 0.5, 0.11, 0.07, 8), WHITE, F); put('dark_iron', cyl(0, 0, 0.5, 3.3, 0.045, 0.04, 8), WHITE, F);
    put('dark_iron', box(-0.025, 0.025, 3.25, 3.3, 0, 0.55), WHITE, F); put('dark_iron', box(-0.09, 0.09, 2.92, 2.95, 0.41, 0.59), WHITE, F);
    put('paint', box(-0.075, 0.075, 2.95, 3.19, 0.425, 0.575), GLOW, F); put('dark_iron', pyr(0, 3.19, 0.5, 0.13, 0.13, 0.1), WHITE, F);
    return true;
  }
  const urn = (u, v, o) => { const F = L(u, v); if (!claim(F, -0.35, 0.35, -0.35, 0.35, null, o)) return false; put('castle_stone', box(-0.3, 0.3, -0.4, 0.14, -0.3, 0.3), WHITE, F); pot(F, 0, 0, 1.6, pick(FLOWERS), 0.14); return true; };
  function tree(u, v, hgt) {
    const F = L(u, v);
    if (!claim(F, -1, 1, -1, 1)) return false;
    put('castle_stone', cyl(0, 0, -0.5, 0.45, 1, 1, 14), WHITE, F); put('paint', cyl(0, 0, 0.4, 0.5, 0.84, 0.84, 14), SOIL, F);
    put('paint', cyl(0, 0, 0.3, hgt * 0.62, 0.2, 0.12, 8), BARK, F);
    for (let j = 0; j < 7; j++) { const a = j * 0.9 + R(), r = j ? rr(0.8, 1.4) : 0; put('paint', blob(Math.cos(a) * r, hgt * rr(0.68, 0.86), Math.sin(a) * r, rr(1.2, 1.65), rr(0.85, 1.15), rr(1.2, 1.65)), OLIVE, F); }
    return true;
  }
  function bench(u, v, fu) {
    const F = frame(u, v, cityFloor(u), fu, 0);
    if (!claim(F, -0.85, 0.85, -0.3, 0.3)) return false;
    put('oak_wood', box(-0.8, 0.8, 0.42, 0.48, -0.2, 0.22), WHITE, F);
    for (const y of [0.62, 0.8]) put('oak_wood', box(-0.8, 0.8, y, y + 0.1, -0.24, -0.2), WHITE, F);
    for (const k of [-1, 1]) { put('dark_iron', box(k * 0.7 - 0.03, k * 0.7 + 0.03, -0.4, 0.42, -0.2, 0.2), WHITE, F); put('dark_iron', box(k * 0.7 - 0.03, k * 0.7 + 0.03, 0.42, 0.9, -0.27, -0.22), WHITE, F); }
    return true;
  }
  for (const k of [-1, 1]) tryAt(174.2, (u) => urn(u, k < 0 ? 170.9 : 180.1, { verge: true })); // 起點視野兩側的花甕
  for (const [u, k] of [[180, -1], [213, -1], [186.5, 1], [222, 1], [229, -1]]) tryAt(u, (x) => lamp(x, k));
  tree(193.5, 184.3, 6.6); tree(202.6, 183.6, 7.2); tree(203, 191.6, 6.2); // 廣場遮蔭樹（樹圍可坐）
  bench(194.1, 189.6, 1); bench(202.1, 187.5, -1);
  for (const [u, v] of [[pu0 + 0.8, 181.7], [pu0 + 0.8, pv1 - 1], [pu1 - 0.8, 181.7], [pu1 - 0.8, pv1 - 1]]) urn(u, v);
  { const F = L(201.05, 181.4, 1); if (claim(F, -0.1, 0.1, -0.1, 0.1)) { put('dark_iron', cyl(0, 0, -0.4, 3.2, 0.05, 0.04, 8), WHITE, F); put('paint', box(-0.09, 0.09, 3.2, 3.46, -0.09, 0.09), GLOW, F); put('dark_iron', pyr(0, 3.46, 0, 0.15, 0.15, 0.12), WHITE, F); } }

  { // h51y 中庭量體：碰撞仍歸 M10；外面包石牆、壓頂與花床，讀成矮花園牆（只比原盒外推 6 cm）
    const y = M10.SOL.find((s) => s.id === 'h51y');
    if (y) {
      const hh = [y.h, y.hh, y.H, y.hgt, y.height, y.wallH].find((v) => Number.isFinite(v) && v > 0) ?? 1.6, fl = [y.u0, (y.u0 + y.u1) / 2, y.u1].map((u) => cityFloor(u));
      const t = Math.max(...fl) + hh + 0.05, bot = Math.min(...fl) - 0.6, e = 0.06, { u0, u1, v0, v1 } = y, c = 0.34;
      for (const [a, b, p, q] of [[u0 - e, u1 + e, v0 - e, v0], [u0 - e, u1 + e, v1, v1 + e], [u0 - e, u0, v0, v1], [u1, u1 + e, v0, v1]]) put('castle_stone', box(a, b, bot, t, p, q), gray(0.98), G0);
      for (const [a, b, p, q] of [[u0 - e, u1 + e, v0 - e, v0 + c], [u0 - e, u1 + e, v1 - c, v1 + e], [u0 - e, u0 + c, v0 + c, v1 - c], [u1 - c, u1 + e, v0 + c, v1 - c]]) if (b - a > 0.02 && q - p > 0.02) put('castle_stone', box(a, b, t, t + 0.09, p, q), gray(1.1), G0);
      for (const a of [u0, u1]) for (const p of [v0, v1]) { put('castle_stone', box(a - 0.2, a + 0.2, bot, t + 0.26, p - 0.2, p + 0.2).translate(a === u0 ? 0.14 : -0.14, 0, p === v0 ? 0.14 : -0.14), WHITE, G0); pot(G0, a + (a === u0 ? 0.14 : -0.14), p + (p === v0 ? 0.14 : -0.14), 0.7, pick(FLOWERS), t + 0.26); }
      if (u1 - u0 > 1 && v1 - v0 > 1) {
        put('paint', box(u0 + c, u1 - c, t - 0.02, t + 0.05, v0 + c, v1 - c), SOIL, G0);
        const st = Math.max(1.1, Math.sqrt(((u1 - u0) * (v1 - v0)) / 36));
        for (let u = u0 + 0.7; u < u1 - 0.6; u += st) for (let v = v0 + 0.7; v < v1 - 0.6; v += st) {
          const bu = u + rr(-0.2, 0.2), bv = v + rr(-0.2, 0.2), r = rr(0.38, 0.55);
          put('paint', blob(bu, t + 0.24, bv, r, rr(0.26, 0.4), r), R() < 0.3 ? OLIVE : LEAF, G0);
          if (R() < 0.6) for (let j = 0; j < 3; j++) put('paint', blob(bu + rr(-0.3, 0.3), t + rr(0.42, 0.56), bv + rr(-0.3, 0.3), 0.06, 0.05, 0.06, 0), pick(FLOWERS), G0);
        }
      }
    }
  }

  function tuft(u, v) { // 草叢（偶爾帶花）
    const F = L(u, v), a = [];
    for (let b = 0; b < 4; b++) { const f = R() * 6.28, wx = Math.cos(f) * 0.03, wz = Math.sin(f) * 0.03, bx = rr(-0.08, 0.08), bz = rr(-0.08, 0.08), hh = rr(0.14, 0.3), ln = rr(0.02, 0.09); a.push(bx - wx, 0.03, bz - wz, bx + wx, 0.03, bz + wz, bx - wz * ln * 30, hh, bz + wx * ln * 30); }
    const g = tris(a), nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    put('tuft', g, GRASS, F);
    if (R() < 0.18) put('paint', blob(rr(-0.06, 0.06), 0.2, rr(-0.06, 0.06), 0.05, 0.04, 0.05, 0), pick(FLOWERS), F);
  }
  for (const k of [-1, 1]) { // 路緣草帶：在步道、巷口與廣場處斷開
    const v0 = k < 0 ? 170.3 : 179.5, v1 = v0 + 1.2;
    const seg = (a, b) => { for (let x = a; x < b - 0.3; x += 3.5) { const e = Math.min(b, x + 3.5); put('tuft', hexa(x, e, v0, v1, (q) => cityFloor(q) - 0.2, (q) => cityFloor(q) + 0.05), mul(VERGE_C, rr(0.88, 1.1)), G0); for (let j = 0; j < (e - x) * 3; j++) tuft(rr(x, e), rr(v0 + 0.1, v1 - 0.1)); } };
    let u = 168.6;
    for (const [a, b] of [...cuts[k].slice().sort((p, q) => p[0] - q[0]), [232, 233]]) { if (a > u) seg(u, Math.min(a, 232)); u = Math.max(u, b); }
  }
  for (const r of ALLEY) for (let j = 0; j < (r[3] - r[2]) * 1.2; j++) tuft(R() < 0.5 ? r[0] - rr(0.05, 0.3) : r[1] + rr(0.05, 0.3), rr(r[2], r[3]));

  { // 跨街彩旗：在相對的門面之間
    const used = new Set();
    let n = 0;
    for (const A of fronts.filter((f) => f.side < 0)) {
      const B = fronts.find((f) => f.side > 0 && !used.has(f) && Math.abs(f.uc - A.uc) < 10);
      if (!B || n >= 3) continue;
      used.add(B); n++;
      const a = [A.uc + 2, Math.max(A.y, B.y) + 5.2, A.v], b = [B.uc - 2, a[1], B.v], len = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.max(8, Math.round(len / 0.75)), rope = [];
      const pt = (t) => [lerp(a[0], b[0], t), a[1] - 0.16 * len * t * (1 - t), lerp(a[2], b[2], t)];
      for (let j = 0; j < m; j++) {
        const p = pt(j / m), q = pt((j + 1) / m);
        rope.push(...p, ...q, q[0], q[1] - 0.03, q[2], ...p, q[0], q[1] - 0.03, q[2], p[0], p[1] - 0.03, p[2]);
        if (j > 0 && j < m - 1) put('tuft', tris([p[0], p[1] - 0.03, p[2], q[0], q[1] - 0.03, q[2], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.42, (p[2] + q[2]) / 2]), FLAGS[j % FLAGS.length], G0);
      }
      put('tuft', tris(rope), ROPE, G0);
    }
  }

  // ---------------------------------------------------------------- 組裝與 LOD
  const group = new T.Group(), nearG = new T.Group(), farG = new T.Group(), baseG = new T.Group();
  group.name = 'm13-street'; nearG.name = 'm13-near'; farG.name = 'm13-far'; baseG.name = 'm13-paving';
  let trisN = 0, calls = 0;
  for (const b of buckets.values()) {
    (b.zone === 'far' ? farG : b.zone === 'base' ? baseG : b.zone === 'sh' ? group : nearG).add(finish(b)); // 陰影代理直接掛在 group，遠近皆常駐
    if (b.zone !== 'far') { trisN += b.ni / 3; calls++; }
  }
  farG.visible = false;
  group.add(baseG, nearG, farG);
  group.userData = { replaced: IDS.slice(), stats: { tris: trisN, calls, glbTris, houses: IDS.length, blockers: BLK.length } };
  function update(u, v) { // 離街區 170 m 以上換成量體代理（190 m 內換回）；回傳是否剛切換（可用來重刷陰影）
    const d = Math.hypot(Math.max(161 - u, 0, u - 232), Math.max(140 - v, 0, v - 232)), on = nearG.visible ? d < 190 : d < 170;
    if (on === nearG.visible) return false;
    nearG.visible = on; farG.visible = !on;
    return true;
  }
  return { group, update, blocked };
}
