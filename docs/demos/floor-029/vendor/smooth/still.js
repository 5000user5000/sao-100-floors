// 不會動的場景合成一次畫完（MIT）
// 做法學自 SAO 100 Floors 第 74 層 world/src/kit.mjs（MIT）：同材質的東西共用一次繪製，看不到的部分逐塊略過。
// 差別：第 74 層用 THREE.BatchedMesh，這裡的幾何已經是世界座標，所以拿掉每個頂點的矩陣查表，
//       著色器跟原本一模一樣，畫面不會變。
import * as THREE from 'three';

const PV = new THREE.Matrix4(), FR = new THREE.Frustum(), S = new THREE.Sphere();
const undef = '#undef USE_BATCHING\n';
// 所有合併網格共用的投影材質
export const stillDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
stillDepth.onBeforeCompile = s => { s.vertexShader = undef + s.vertexShader; };
stillDepth.customProgramCacheKey = () => 'still-depth';

// 把一串「還沒合併的幾何」依位置排好，回傳每一格的範圍。build.js 合併前呼叫，合併順序跟回傳的 list 一致
export function byCell(list, size = 22) {
  const box = new THREE.Box3(), c = new THREE.Vector3(), rows = list.map(g => { box.setFromBufferAttribute(g.attributes.position); const s = box.getBoundingSphere(new THREE.Sphere()); c.copy(s.center); return { g, s, n: g.attributes.position.count, big: s.radius > size, k: s.radius > size ? 'z' : [Math.floor(c.x / size), Math.floor(c.z / size), Math.floor(c.y / (size * 2))].join() }; });
  rows.sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0); const parts = []; let at = 0, cur = null;
  for (const r of rows) { if (!cur || cur.k !== r.k || r.big) { cur = { k: r.k, start: at, count: 0, sphere: r.s.clone() }; parts.push(cur); } else cur.sphere.union(r.s); cur.count += r.n; at += r.n; }
  return { list: rows.map(r => r.g), parts };
}

const strip = a => { const d = a.isInterleavedBufferAttribute; return { type: (d ? a.data.array : a.array).constructor, stride: d ? a.data.stride : a.itemSize, size: a.itemSize, off: d ? a.offset : 0, norm: a.normalized, arr: d ? a.data.array : a.array, count: a.count }; };
const sig = g => Object.keys(g.attributes).sort().map(k => { const a = strip(g.attributes[k]); return k + a.type.name + a.stride + a.size + a.off + a.norm; }).join('|') + (g.index ? '|i' : '');

function join(geos) { // 屬性格式相同的幾何接成一條；保留短整數格式，不轉回浮點
  const out = new THREE.BufferGeometry(); let verts = 0; for (const g of geos) verts += g.attributes.position.count;
  if (geos.length > 1 && geos[0].index && geos.every(g => g.attributes.position === geos[0].attributes.position)) { // 地形分區共用同一份頂點，只接索引
    for (const k in geos[0].attributes) out.setAttribute(k, geos[0].attributes[k]); let n = 0; for (const g of geos) n += g.index.count; const ix = new geos[0].index.array.constructor(n); let o = 0; for (const g of geos) { ix.set(g.index.array, o); o += g.index.count; } out.setIndex(new THREE.BufferAttribute(ix, 1)); return out;
  }
  for (const k of Object.keys(geos[0].attributes)) {
    const f = strip(geos[0].attributes[k]), arr = new f.type(verts * f.stride); let o = 0;
    for (const g of geos) { const a = strip(g.attributes[k]); arr.set(a.arr.subarray(0, a.count * a.stride), o); o += a.count * a.stride; }
    out.setAttribute(k, f.stride === f.size && !f.off ? new THREE.BufferAttribute(arr, f.size, f.norm) : new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(arr, f.stride), f.size, f.off, f.norm));
  }
  if (geos[0].index) { let n = 0; for (const g of geos) n += g.index.count; const ix = verts > 65535 ? new Uint32Array(n) : new Uint16Array(n); let o = 0, base = 0; for (const g of geos) { const a = g.index.array; for (let i = 0; i < a.length; i++) ix[o + i] = a[i] + base; o += a.length; base += g.attributes.position.count; } out.setIndex(new THREE.BufferAttribute(ix, 1)); }
  return out;
}

// 一個材質一次繪製。每一塊（parts）各自判斷在不在鏡頭或日光範圍裡，相鄰的塊會接起來
export class StillMesh extends THREE.Mesh {
  constructor(geometry, material, parts) {
    const own = material.clone(); if (material.uniforms) own.uniforms = material.uniforms;
    own.onBeforeCompile = (s, r) => { material.onBeforeCompile?.(s, r); s.vertexShader = undef + s.vertexShader; };
    own.userData = { ...own.userData, noGI: true }; own.customProgramCacheKey = () => 'still:' + material.customProgramCacheKey(); // 著色器永遠照原本的材質走，烘光接在原本的材質上就好，複本標 noGI 免得接兩次
    super(geometry, own); this.from = material; this.name = 'still-' + (material.name || ''); this.frustumCulled = false; this.matrixAutoUpdate = false; this.customDepthMaterial = stillDepth;
    // three.js 看到這幾個欄位就會走 WEBGL_multi_draw；沒有這個擴充的瀏覽器會改成一塊一塊畫，結果相同
    this.isBatchedMesh = true; this._matricesTexture = this._indirectTexture = this._colorsTexture = null; this.colorTexture = null; this._multiDrawInstances = null; this._multiDrawCount = 0;
    this._multiDrawStarts = new Int32Array(parts.length); this._multiDrawCounts = new Int32Array(parts.length); this.unit = geometry.index ? geometry.index.array.BYTES_PER_ELEMENT : 1;
    this.parts = parts.map(p => [p.start, p.count]); this.ball = new Float32Array(parts.length * 4); parts.forEach((p, i) => this.ball.set([p.sphere.center.x, p.sphere.center.y, p.sphere.center.z, p.sphere.radius], i * 4));
    this.far = parts.some(p => p.reach < Infinity) ? Float32Array.from(parts, p => (p.reach ?? Infinity) + p.sphere.radius) : null; geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); this.all = false;
  }
  // far：小東西（冰柱、布條）離鏡頭太遠就不畫；影子那一趟不看距離
  cull(cam, far = null) {
    FR.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = FR.planes, b = this.ball, st = this._multiDrawStarts, ct = this._multiDrawCounts, u = this.unit, e = cam.matrixWorld.elements; let n = 0, end = -1;
    for (let i = 0, k = 0; i < this.parts.length; i++, k += 4) {
      if (!this.all) { const x = b[k], y = b[k + 1], z = b[k + 2], r = -b[k + 3]; let ok = true; for (let j = 0; j < 6; j++) { const p = P[j], q = p.normal; if (q.x * x + q.y * y + q.z * z + p.constant < r) { ok = false; break; } } if (!ok) continue; if (far && Math.hypot(x - e[12], y - e[13], z - e[14]) > far[i]) continue; }
      const [s, c] = this.parts[i]; if (s === end) ct[n - 1] += c; else { st[n] = s * u; ct[n++] = c; } end = s + c;
    }
    this._multiDrawCount = n;
  }
  onBeforeRender(r, scene, cam) { const a = this.material, b = this.from; if (a.color && b.color) a.color.copy(b.color); if (a.emissive && b.emissive) a.emissive.copy(b.emissive); if (b.emissiveIntensity !== undefined) a.emissiveIntensity = b.emissiveIntensity; if (b.envMapIntensity !== undefined) a.envMapIntensity = b.envMapIntensity; a.opacity = b.opacity; this.cull(cam, this.far); }
  onBeforeShadow(r, obj, cam, shadowCam) { this.cull(shadowCam); }
  copy() { throw new Error('StillMesh 不能複製'); }
}

// 收集 root 底下標了 userData.still 的群組，依材質合併，接在 root 上。回傳新網格
// 網格可以給 userData.reach（公尺）：離鏡頭比這更遠的那幾塊不畫
export function packStill(root, { split = 60000 } = {}) {
  const groups = []; root.updateWorldMatrix(true, true); (function walk(o) { if (o.userData.still) groups.push(o); else o.children.forEach(walk); })(root);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), bag = new Map(), out = [];
  for (const g of groups) { g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); if (m.elements.some((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) > 1e-6)) { if (o.geometry.attributes.normal?.isInterleavedBufferAttribute && m.elements[0] !== m.elements[5]) return; o.geometry = o.geometry.clone(); o.geometry.applyMatrix4(m); o.geometry.userData.parts = null; }
    const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, sig(o.geometry)].join(); if (!bag.has(k)) bag.set(k, []); bag.get(k).push(o); }); }
  for (const L of bag.values()) {
    const parts = []; let at = 0; for (const o of L) { const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count; if (!g.boundingSphere) g.computeBoundingSphere(); for (const p of g.userData.parts || [{ start: 0, count: n, sphere: g.boundingSphere }]) parts.push({ start: at + p.start, count: p.count, sphere: p.sphere, reach: o.userData.reach ?? Infinity }); at += n; }
    const m = new StillMesh(join(L.map(o => o.geometry)), L[0].material, parts); m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.renderOrder = L[0].renderOrder; m.userData.stillCaster = m.castShadow; out.push(m);
    for (const o of L) { o.removeFromParent(); o.geometry.dispose(); }
  }
  for (const g of groups) if (!g.children.length && !g.isMesh) g.removeFromParent();
  out.forEach(m => root.add(m)); return out;
}

// 同款小東西（糧袋、木箱）各自會動、會換父物件：原本的群組留著當座標，畫的時候集中成幾次
export class Swarm {
  constructor(scene, kinds, max = 64) { this.items = new Set(); this.sets = kinds.map(({ geometry, material }) => { const m = new THREE.InstancedMesh(geometry, material, max); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'swarm'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; }); this.max = max; }
  add(o, kinds) { o.userData.swarm = kinds; this.items.add(o); return o; }
  drop(o) { this.items.delete(o); }
  // 畫之前呼叫；場景的矩陣要先更新過。near(x,z) 可以略過太遠的
  update(scene, near = null) {
    const S = this.sets; for (const s of S) s.count = 0;
    for (const o of this.items) { let q = o, on = true; while (q) { if (!q.visible) { on = false; break; } if (q === scene) break; q = q.parent; } if (!on || q !== scene) continue; const e = o.matrixWorld.elements; if (near && !near(e[12], e[14])) continue; for (const k of o.userData.swarm) if (S[k].count < this.max) S[k].setMatrixAt(S[k].count++, o.matrixWorld); }
    for (const s of S) { s.visible = s.count > 0; if (s.count) { s.instanceMatrix.clearUpdateRanges(); s.instanceMatrix.addUpdateRange(0, s.count * 16); s.instanceMatrix.needsUpdate = true; } }
  }
}

// 石頭這類不會動的實體批次：烤成世界座標，跟其他不動的東西一起分格裁切。shader 不能再用 instanceMatrix
export function bake(source, size = 40) {
  const g = source.geometry, n = source.count, m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), P = g.attributes.position, N = g.attributes.normal, V = P.count, I = g.index, rows = [];
  for (let i = 0; i < n; i++) { source.getMatrixAt(i, m); const e = m.elements; rows.push([Math.floor(e[12] / size) + ',' + Math.floor(e[14] / size), i]); } rows.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]);
  const p = new Float32Array(n * V * 3), q = new Int8Array(n * V * 4), ix = new Uint32Array(n * I.count), parts = [], box = new THREE.Box3(); let cur = null;
  rows.forEach(([k, id], r) => { source.getMatrixAt(id, m); nm.getNormalMatrix(m); if (!cur || cur.k !== k) { if (cur) cur.sphere = box.getBoundingSphere(new THREE.Sphere()); box.makeEmpty(); cur = { k, start: r * I.count, count: 0 }; parts.push(cur); } cur.count += I.count; const o = r * V; for (let j = 0; j < V; j++) { v.fromBufferAttribute(P, j).applyMatrix4(m); v.toArray(p, (o + j) * 3); box.expandByPoint(v); v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); q[(o + j) * 4] = Math.round(v.x * 127); q[(o + j) * 4 + 1] = Math.round(v.y * 127); q[(o + j) * 4 + 2] = Math.round(v.z * 127); } for (let j = 0; j < I.count; j++) ix[r * I.count + j] = I.getX(j) + o; }); if (cur) cur.sphere = box.getBoundingSphere(new THREE.Sphere());
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(q, 4), 3, 0, true)); b.setIndex(new THREE.BufferAttribute(ix, 1)); b.userData.parts = parts; const me = new THREE.Mesh(b, source.material); me.castShadow = source.castShadow; me.receiveShadow = source.receiveShadow; me.userData.still = true; return me;
}

// 草、麥、樹：每一種只畫一次。走幾公尺才重新挑一次附近的，轉頭不用重傳
export class Patch {
  // cells：[{ x, z, m: InstancedMesh }]，同一種幾何和材質。reach：離鏡頭多遠以內才畫。cast：多遠以內投影
  constructor(parent, cells, reach, step = 6) {
    const a = cells[0].m; let n = 0; for (const c of cells) n += c.m.count; this.src = cells.map(c => ({ x: c.x, z: c.z, d: c.m.instanceMatrix.array.slice(0, c.m.count * 16) })); const m = this.m = new THREE.InstancedMesh(a.geometry, a.material, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = m.matrixAutoUpdate = false; m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.customDepthMaterial = a.customDepthMaterial; m.userData.stillCaster = m.castShadow; m.name = 'patch';
    for (const c of cells) c.m.removeFromParent(); parent.add(m); this.reach = reach; this.step = step; this.x = this.z = Infinity;
  }
  update(p) { if (Math.hypot(p.x - this.x, p.z - this.z) < this.step) return false; this.x = p.x; this.z = p.z; const A = this.m.instanceMatrix, t = A.array; let o = 0; for (const c of this.src) if (Math.hypot(c.x - p.x, c.z - p.z) < this.reach + this.step) { t.set(c.d, o); o += c.d.length; } this.m.count = o / 16; this.m.visible = o > 0; A.clearUpdateRanges(); A.addUpdateRange(0, o); A.needsUpdate = true; return true; }
}

// 一把劍、一個箱子由很多小零件組成：同材質的接在一起，位置照舊
export function fuse(group, keep = []) {
  group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), bag = new Map();
  group.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || keep.includes(o) || o.children.length || Array.isArray(o.material) || o.material.map) return; const k = o.material.uuid + o.castShadow + o.receiveShadow; if (!bag.has(k)) bag.set(k, []); bag.get(k).push(o); });
  for (const L of bag.values()) { if (L.length < 2) continue; const P = [], N = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), m = new THREE.Matrix4(); for (const o of L) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, q = g.attributes.normal; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } o.removeFromParent(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const me = new THREE.Mesh(g, L[0].material); me.castShadow = L[0].castShadow; me.receiveShadow = L[0].receiveShadow; group.add(me); }
  return group;
}
