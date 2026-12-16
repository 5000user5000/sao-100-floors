// AI-assisted（Claude Code）· 第 38 層 M0 共用技術驗證。
// 驗證單一 three r187 WebGL、共用天空 v0.2（F38 測試天幕 850 m）、方向光陰影、
// 基礎直出與第 1 層共用光影切換，以及整幀量測。地形與物件沿用 v0.4 舊白盒，不是 A2。
// 預設把舊地形與舊樹木重新分批以便視錐剔除（數量、位置、視點不變）；遠處的闊葉樹整批改用低面數樹冠。
// ?batch=old 保留原批次與原幾何對照。
// ?qa=1 由 m0-qa.js 自動跑四視點初驗／覆驗。
import * as THREE from 'three';
import { load as parseYaml } from 'js-yaml';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadPng16 } from './png16.js';
import { v3, buildHeightField, buildTerrainMesh, buildRiver, buildTrees, makeRiverQuery } from './terrain.js';
import { buildBridge, buildClouds, buildAtlas, buildTemples, buildTown, buildPoros, buildGate, buildRoute, buildRim } from './props.js';
import { AincradClock, jstToMs, validatePreset } from '../../shared/sky/sky-core.js';
import { AincradSky, loadStarData } from '../../shared/sky/sky-render.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';

const $ = (id) => document.getElementById(id);
const report = window.__m0Error;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;

// ---- 測試條件（全部可由網址重現）
const EYE = 1.62, FOV = 60, NEAR = 0.5, FAR = 16000; // 標準深度（非對數），與後處理的深度還原一致
const OLD_FOG = 0.00016;
const PRESET = Object.freeze({
  id: 'floor-038-m0-test', floor: 38,
  name: { zh: '第 38 層 M0 測試（未登記）', en: 'Floor 38 M0 test (unregistered)' },
  dome: { heightM: 850 },
  notes: 'M0 技術測試值，只存在於本頁，不登記為共用預設。',
});
const DATES = {
  '0621': { label: '6/21', ms: jstToMs(2026, 6, 21, 12) },
  '0923': { label: '9/23', ms: jstToMs(2026, 9, 23, 12) },
  '1216': { label: '12/16', ms: jstToMs(2026, 12, 16, 12) },
};
const DATE_KEYS = Object.keys(DATES).sort(); // MMDD 字串排序即年內先後
const FOGS = {
  old: { label: '舊霧 0.00016', density: OLD_FOG },
  shared: { label: '共用霧', density: null },
  off: { label: '無霧', density: 0 },
};
const POSTS = { 0: '基礎直出', 1: '共用光影' };
const LIVE_N = 240, LIVE_WARM = 30, SAMPLE_N = 300, SAMPLE_WARM = 60;
const BUDGET = { calls: 120, tris: 1.2e6 };
const STALL_MS = 250; // 自動初驗：有效幀出現這麼長的間隔視為視窗被遮蔽或節流，該組重測
const TERRAIN_TILES = 6, TREE_MIN = 120; // 地形每邊分 6 區；樹少於 120 棵的細格併入 4 倍大的粗格
const BROAD_TRIS = 184, CHEAP_TRIS = 64; // 闊葉樹原幾何面數（辨識用）；低於 64 面的樹種視為便宜，併更大的粗格
const LOD_FAR = 500; // 整批最近一棵離相機超過這個距離（m）就改用遠景幾何；可用 ?lod= 覆寫
const M = (n) => (n / 1e6).toFixed(3);

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`讀取 ${url} 失敗（HTTP ${res.status}）`);
  return res.text();
}
const setLoading = (t) => { $('loading-text').textContent = t; };

// ---- 重新分批（只改索引與實例的分組，頂點、三角面、實例矩陣與顏色原樣沿用）
// 舊全層地形：依三角面中心落在哪一區拆成多個 Mesh，頂點屬性共用同一份緩衝。
function splitTerrain(mesh, R, T) {
  const geo = mesh.geometry, pos = geo.attributes.position.array, idx = geo.index.array;
  const tile = (v) => Math.min(T - 1, Math.max(0, Math.floor(((v + R) / (2 * R)) * T)));
  const bins = new Map();
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const key = tile((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3) * T + tile((pos[a] + pos[b] + pos[c]) / 3);
    let bin = bins.get(key);
    if (!bin) bins.set(key, (bin = []));
    bin.push(idx[k], idx[k + 1], idx[k + 2]);
  }
  const group = new THREE.Group(), p = new THREE.Vector3();
  let total = 0;
  for (const bin of bins.values()) {
    const g = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.attributes[name]);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin), 1));
    const box = new THREE.Box3(); // 不能用 computeBoundingSphere：它會把共用的全層頂點都算進去
    for (const i of bin) box.expandByPoint(p.fromArray(pos, i * 3));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mesh.material);
    m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow;
    group.add(m);
    total += bin.length;
  }
  if (total !== idx.length) throw new Error(`地形分區後索引數不符：${total} ≠ ${idx.length}`);
  return group;
}
// 闊葉樹遠景幾何：與 terrain.js broadleafGeometry 同位置、同顏色的樹幹＋雙冠，184 → 48 面。
// 樹冠改 detail 0（各 20 面）並放大 1.12 倍補回輪廓；樹幹改 4 邊、不封蓋（兩端埋在地面與樹冠裡）。
function broadleafFar() {
  const colored = (geo, color) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  };
  const trunk = new THREE.CylinderGeometry(0.014, 0.024, 0.6, 4, 1, true).translate(0, 0.3, 0);
  const crown = new THREE.IcosahedronGeometry(0.2 * 1.12, 0).scale(1, 0.72, 1).translate(0, 0.72, 0);
  const crown2 = new THREE.IcosahedronGeometry(0.13 * 1.12, 0).scale(1, 0.8, 1).translate(0.09, 0.58, 0.05);
  const g = mergeGeometries([colored(trunk, '#5a4634'), colored(crown, '#3f5e2c'), colored(crown2, '#4a6a33')]);
  if (!g) throw new Error('闊葉樹遠景幾何合併失敗');
  return g;
}
const geoTris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
// 舊 InstancedMesh 樹木：依實例位置落在哪一格拆成多個 InstancedMesh，幾何與材質共用。
// 闊葉樹（184 面）每批另掛遠景幾何，由主迴圈依相機到該批最近一棵的距離整批切換；
// 便宜的樹種（針葉 40 面）併入 8 倍大的粗格以節省 draw calls。棵數、位置、顏色原樣沿用。
function splitTrees(src, cell) {
  const out = new THREE.Group(), m4 = new THREE.Matrix4(), col = new THREE.Color();
  let total = 0, lodBatches = 0;
  for (const inst of src.children) {
    const e = inst.instanceMatrix.array;
    const tris = geoTris(inst.geometry);
    const far = tris === BROAD_TRIS ? broadleafFar() : null;
    const coarse = cell * (tris < CHEAP_TRIS ? 8 : 4);
    const keyOf = (i, c) => `${Math.floor(e[i * 16 + 12] / c)},${Math.floor(e[i * 16 + 14] / c)}`;
    const fine = new Map();
    for (let i = 0; i < inst.count; i++) {
      const k = keyOf(i, cell);
      const list = fine.get(k);
      if (list) list.push(i); else fine.set(k, [i]);
    }
    const bins = new Map();
    for (const [k, list] of fine) {
      const key = list.length >= TREE_MIN ? `f${k}` : `c${keyOf(list[0], coarse)}`;
      const bin = bins.get(key);
      if (bin) bin.push(...list); else bins.set(key, list);
    }
    for (const list of bins.values()) {
      const m = new THREE.InstancedMesh(inst.geometry, inst.material, list.length);
      list.forEach((from, i) => {
        inst.getMatrixAt(from, m4); m.setMatrixAt(i, m4);
        if (inst.instanceColor) { inst.getColorAt(from, col); m.setColorAt(i, col); }
      });
      m.castShadow = inst.castShadow; m.receiveShadow = inst.receiveShadow;
      m.computeBoundingSphere();
      if (far) {
        // 包圍球要同時涵蓋兩種幾何（遠景樹冠放大過），主視圖與陰影的視錐剔除才都正確
        const nearSphere = m.boundingSphere.clone();
        m.geometry = far; m.computeBoundingSphere(); m.boundingSphere.union(nearSphere);
        m.geometry = inst.geometry;
        // 每棵的樹幹線段（底部 x/y/z 與高度），用來算相機到該批最近一棵的距離
        const seg = new Float32Array(list.length * 4);
        list.forEach((from, i) => seg.set([e[from * 16 + 12], e[from * 16 + 13], e[from * 16 + 14], e[from * 16 + 5]], i * 4));
        m.userData.lod = { near: inst.geometry, far, seg };
        lodBatches++;
      }
      out.add(m);
      total += list.length;
    }
  }
  if (total !== src.userData.count) throw new Error(`樹木分區後棵數不符：${total} ≠ ${src.userData.count}`);
  if (!lodBatches) throw new Error(`找不到 ${BROAD_TRIS} 面的闊葉樹幾何，遠景切換未生效（terrain.js 的樹形是否改過？）`);
  out.userData.count = total;
  return out;
}
// 依幾何推算一次繪製的三角面，用來核對 renderer.info 的實際增量
function triCount(o, geo, mat, group) {
  if (o.isSprite) return 2;
  if (!o.isMesh || mat.wireframe) return 0;
  const dr = geo.drawRange;
  let a = dr.start, b = Math.min(geo.index ? geo.index.count : geo.attributes.position.count, dr.start + dr.count);
  if (group) { a = Math.max(a, group.start); b = Math.min(b, group.start + group.count); }
  return (Math.max(0, b - a) / 3) * (o.isInstancedMesh ? o.count : 1);
}

async function main() {
  if (location.protocol === 'file:') {
    throw new Error('瀏覽器不允許 file:// 讀取資料檔。請在儲存庫根目錄執行 python -m http.server 8038 --bind 127.0.0.1 --directory docs，再開 http://127.0.0.1:8038/demos/floor-038/m0.html');
  }
  if (THREE.REVISION !== '187') throw new Error(`預期 three r187，實際解析到 r${THREE.REVISION}`);
  if (typeof THREE.Timer !== 'function') throw new Error('three r187 核心未提供 THREE.Timer');

  const q = new URLSearchParams(location.search);
  const QA = q.get('qa') === '1';
  const BATCH = q.get('batch') === 'old' ? 'old' : 'split';
  const cellQ = parseFloat(q.get('cell'));
  const TREE_CELL = Number.isFinite(cellQ) ? THREE.MathUtils.clamp(cellQ, 128, 2048) : 512;
  const lodQ = parseFloat(q.get('lod'));
  const LOD_DIST = Number.isFinite(lodQ) ? THREE.MathUtils.clamp(lodQ, 250, 16000) : LOD_FAR; // 下限高於陰影範圍，陰影永遠用完整幾何

  // ---- renderer
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('需要 WebGL2');
  const mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const dprCap = mobile ? 1.25 : 1.55;
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // 每幀手動重設一次，統計天空 LUT、陰影與後處理所有 passes
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    report('著色器編譯失敗', [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join('\n'));
  };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); report('WebGL context lost', '繪圖環境遺失，請重新載入頁面；本次量測作廢。'); });

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb4c4d2, OLD_FOG);
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, NEAR, FAR);
  camera.rotation.order = 'YXZ';

  // ---- 舊白盒場景（與 main.js 相同的建置順序）
  setLoading('讀取 map.yaml…');
  const map = parseYaml(await fetchText('./map.yaml'));
  const zones = Object.fromEntries(map.zones.map((z) => [z.id, z]));
  setLoading('解碼 16-bit 高度圖…');
  const hf = buildHeightField(await loadPng16('./heightmap.png'), map);
  setLoading('建立 v0.4 舊白盒…');
  const routes = [zones['plateau-descent-trail'], zones['ancient-bridgeside-path']];
  routes.forEach((z) => hf.carveRibbon(z.waypoints, z.width_m / 2));
  const town = buildTown(map, hf);
  hf.carveRibbon(town.userData.caveCarve, town.userData.caveHalfWidth);
  hf.carveRiver(makeRiverQuery(map));
  const trees0 = buildTrees(map, hf), terrain0 = buildTerrainMesh(hf, map);
  const terrain = BATCH === 'old' ? terrain0 : splitTerrain(terrain0, hf.R, TERRAIN_TILES);
  const trees = BATCH === 'old' ? trees0 : splitTrees(trees0, TREE_CELL);
  scene.add(terrain, buildRiver(map), trees);
  const cats = new Map(); // 量測分類：地形、樹木，其餘歸「其他物件」
  terrain.traverse((o) => { if (o.isMesh) cats.set(o, 'terrain'); });
  trees.traverse((o) => { if (o.isMesh) cats.set(o, 'tree'); });
  const batchInfo = BATCH === 'old'
    ? '原批次（batch=old）'
    : `分區：地形 ${terrain.children.length} 塊・樹 ${trees.children.length} 批（格 ${TREE_CELL} m）・闊葉 >${LOD_DIST} m 改 48 面`;
  // 闊葉樹遠近切換：相機位置變了才重算。距離＝相機到該批最近一棵樹幹線段的距離，
  // 所以近處一定是完整幾何；主視圖與陰影同一幀用同一份幾何。
  const lodBatches = trees.children.filter((m) => m.userData.lod);
  const lodEye = new THREE.Vector3(NaN, NaN, NaN);
  function updateTreeLod() {
    const c = camera.position;
    if (lodEye.equals(c)) return;
    lodEye.copy(c);
    const lim = LOD_DIST * LOD_DIST;
    for (const m of lodBatches) {
      const { near, far, seg } = m.userData.lod;
      let isNear = false;
      for (let i = 0; i < seg.length && !isNear; i += 4) {
        const dx = seg[i] - c.x, dz = seg[i + 2] - c.z;
        const dy = Math.max(seg[i + 1] - c.y, 0, c.y - seg[i + 1] - seg[i + 3]);
        isNear = dx * dx + dy * dy + dz * dz <= lim;
      }
      m.geometry = isNear ? near : far;
    }
  }
  routes.forEach((z) => scene.add(buildRoute(z.waypoints, z.width_m, hf)));
  scene.add(buildRoute(zones['river-giant-stairs'].waypoints.slice(0, 3), 3, hf));
  const bridge = buildBridge(map), gate = buildGate(map);
  scene.add(buildClouds(map, bridge.userData.cableTops));
  scene.add(bridge, buildAtlas(map), buildTemples(map), town, buildPoros(map, hf), gate, buildRim(map, hf));
  const animated = [bridge, gate, town];

  // ---- 共用天空與單一主光
  setLoading('載入共用天空…');
  if (!(await loadStarData())) throw new Error('共用天空星表 bsc5.bin 載入失敗');
  const presetErrors = validatePreset(PRESET);
  if (presetErrors.length) throw new Error(`F38 測試天幕驗證失敗：${presetErrors.join('; ')}`);
  const sky = new AincradSky({ renderer, scene, camera, preset: PRESET });
  const clock = new AincradClock();
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 1600 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  const hemi = new THREE.HemisphereLight();
  scene.add(sun, sun.target, hemi);

  const pipeline = createAincradCinemaPipeline(renderer, camera);
  if (!pipeline) throw new Error('createAincradCinemaPipeline 回傳 null（需要 WebGL2）');

  // ---- 狀態（網址可重現）
  const vps = map.hero_viewpoints;
  const pick = (key, table, def) => (Object.hasOwn(table, q.get(key)) ? q.get(key) : def);
  const vpIndex = vps.findIndex((v) => v.id === q.get('vp'));
  const state = {
    vp: vpIndex >= 0 ? vpIndex : THREE.MathUtils.clamp((parseInt(q.get('vp'), 10) || 1) - 1, 0, vps.length - 1),
    date: pick('date', DATES, '0621'),
    fog: pick('fog', FOGS, 'old'),
    post: q.get('post') === '1',
    anim: q.get('anim') === '1',
    yaw: 0, pitch: 0,
  };
  if (QA) Object.assign(state, { date: '0621', fog: 'old', anim: false }); // 自動初驗固定條件
  let pipelineUsed = state.post; // post=1 直開時後處理目標從第一幀就存在，估值要計入

  function vpPose(vp) {
    const sampled = hf.heightAt(vp.eye.x, vp.eye.y);
    const ground = Math.max(sampled, vp.eye.z - 1.58); // map.yaml 的 eye.z 以舊眼高 1.58 m 記錄
    const eye = v3(vp.eye.x, vp.eye.y, ground + EYE);
    const t = v3(vp.look_at.x, vp.look_at.y, vp.look_at.z);
    const dx = t.x - eye.x, dy = t.y - eye.y, dz = t.z - eye.z;
    return { eye, ground, sampled, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }
  let pose = vpPose(vps[state.vp]);
  state.yaw = pose.yaw; state.pitch = pose.pitch;
  const num = (key) => (q.has(key) && Number.isFinite(parseFloat(q.get(key))) ? parseFloat(q.get(key)) : null);
  if (!QA && num('az') !== null) state.yaw = -num('az') * D2R;
  if (!QA && num('el') !== null) state.pitch = THREE.MathUtils.clamp(num('el') * D2R, -1.45, 1.45);
  const bearing = () => (((-state.yaw * R2D) % 360) + 360) % 360;

  // ---- 量測
  // 每幀一份計數。主視圖＝本幀第一次以主鏡頭繪製場景；陰影＝陰影圖繪製；
  // 其他＝renderer.info 整幀總數扣掉前兩者（天空 LUT、後處理全螢幕面、額外場景 pass）。
  const I = renderer.info.render;
  const part = () => ({ tris: 0, calls: 0, terrain: 0, tree: 0 });
  const newFrame = () => ({ calls: 0, tris: 0, passes: 0, bad: 0, main: part(), shadow: part(), other: { tris: 0, calls: 0 } });
  let fr = newFrame(), lastFrame = fr, mainPass = false;
  function installMeter() {
    const sceneBefore = scene.onBeforeRender;
    scene.onBeforeRender = function (r, s, cam, rt) {
      sceneBefore.call(this, r, s, cam, rt);
      mainPass = cam === camera && ++fr.passes === 1;
    };
    scene.traverse((o) => {
      if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
      const cat = cats.get(o);
      const br = o.onBeforeRender, ar = o.onAfterRender, bs = o.onBeforeShadow, as = o.onAfterShadow;
      let t0 = 0, c0 = 0, expect = 0;
      const open = (geo, mat, group, twice) => { t0 = I.triangles; c0 = I.calls; expect = triCount(o, geo, mat, group) * (twice ? 2 : 1); };
      const close = (stage) => {
        const t = I.triangles - t0; // three 自己記的本次繪製三角面
        if (t !== expect) fr.bad++;
        if (!stage) return;
        stage.tris += t; stage.calls += I.calls - c0;
        if (cat) stage[cat] += t;
      };
      o.onBeforeRender = function (r, s, cam, geo, mat, group) {
        br.call(this, r, s, cam, geo, mat, group);
        open(geo, mat, group, mat.transparent === true && mat.side === THREE.DoubleSide && mat.forceSinglePass === false); // 雙面透明會畫兩次
      };
      o.onAfterRender = function (r, s, cam, geo, mat, group) {
        close(cam === camera && mainPass ? fr.main : null);
        ar.call(this, r, s, cam, geo, mat, group);
      };
      o.onBeforeShadow = function (r, ob, cam, sc, geo, mat, group) {
        bs?.call(this, r, ob, cam, sc, geo, mat, group);
        open(geo, mat, group, false);
      };
      o.onAfterShadow = function (r, ob, cam, sc, geo, mat, group) {
        close(fr.shadow);
        as?.call(this, r, ob, cam, sc, geo, mat, group);
      };
    });
  }
  function closeFrame() {
    fr.calls = I.calls; fr.tris = I.triangles;
    fr.other.tris = fr.tris - fr.main.tris - fr.shadow.tris;
    fr.other.calls = fr.calls - fr.main.calls - fr.shadow.calls;
    if (fr.passes < 1 || fr.main.tris <= 0 || fr.other.tris < 0 || fr.other.calls < 0) fr.bad++;
    lastFrame = fr;
  }

  const live = { iv: [], warm: LIVE_WARM, reason: '啟動' };
  let sampler = null, resultCond = null;
  function resetLive(reason) { live.iv.length = 0; live.warm = LIVE_WARM; live.reason = reason; }
  function stats(arr) {
    const s = [...arr].sort((a, b) => a - b), n = s.length;
    if (!n) return null;
    const mean = s.reduce((a, b) => a + b, 0) / n;
    const median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
    return { n, median, p95: s[Math.max(0, Math.ceil(0.95 * n) - 1)], max: s[n - 1], mean, fps: 1000 / mean };
  }
  const v2 = new THREE.Vector2();
  function targetMB() { // 已知渲染目標的粗估，不含驅動與預設幀緩衝；不是顯存實測
    renderer.getDrawingBufferSize(v2);
    const px = v2.x * v2.y, [lw, lh] = sky.quality.lut;
    let b = 2048 * 2048 * 4 + 2 * lw * lh * 8;
    if (pipelineUsed) b += px * Math.min(renderer.capabilities.maxSamples, 4) * 8 + px * 8 + 2 * Math.ceil(v2.x / 4) * Math.ceil(v2.y / 4) * 4;
    return b / 1048576;
  }
  function gpuName() {
    try {
      const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '（瀏覽器未提供）';
    } catch (e) { return `（讀取失敗：${e.message}）`; }
  }
  // 固定樣本結果所屬的條件；輸出模式已寫在各列結果裡，不算條件
  function condKey() {
    renderer.getDrawingBufferSize(v2);
    return `${vps[state.vp].name}｜${DATES[state.date].label}｜${FOGS[state.fog].label}｜方位 ${bearing().toFixed(1)}° 俯仰 ${(state.pitch * R2D).toFixed(1)}°｜${v2.x}×${v2.y}${state.anim ? '｜動畫開' : ''}`;
  }

  // ---- 面板
  const panel = $('panel');
  function segment(el, items, onPick) {
    const buttons = items.map(({ key, label, k }) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.key = key;
      if (k) { const s = document.createElement('span'); s.className = 'k'; s.textContent = k; b.append(s); }
      b.append(label);
      b.onclick = () => { if (!sampler) onPick(key); };
      el.append(b);
      return b;
    });
    return (cur) => buttons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.key === String(cur))));
  }
  const markVp = segment($('vp-group'), vps.map((v, i) => ({ key: i, label: v.name, k: String(i + 1) })), (i) => setVp(+i));
  const markDate = segment($('date-group'), DATE_KEYS.map((key) => ({ key, label: DATES[key].label })), (k) => setDate(k));
  const markFog = segment($('fog-group'), Object.entries(FOGS).map(([key, f]) => ({ key, label: f.label })), (k) => setFog(k));
  const markPost = segment($('post-group'), Object.entries(POSTS).map(([key, label]) => ({ key, label })), (k) => setPost(k === '1'));

  function urlParams() {
    const p = new URLSearchParams({
      vp: state.vp + 1, date: state.date, fog: state.fog, post: state.post ? 1 : 0,
      az: bearing().toFixed(1), el: (state.pitch * R2D).toFixed(1),
    });
    if (state.anim) p.set('anim', 1);
    if (panel.classList.contains('collapsed')) p.set('hud', 0);
    if (BATCH === 'old') p.set('batch', 'old');
    if (q.has('cell')) p.set('cell', TREE_CELL);
    if (q.has('lod')) p.set('lod', LOD_DIST);
    if (QA) p.set('qa', 1);
    return p;
  }
  let urlTimer = 0;
  function syncUrl() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => history.replaceState(null, '', `?${urlParams()}`), 150);
  }
  const batchLink = $('batch-link');
  batchLink.textContent = BATCH === 'old' ? '改用分區批次' : '原批次對照';
  function refreshMarks() {
    markVp(state.vp); markDate(state.date); markFog(state.fog); markPost(state.post ? 1 : 0);
    $('legacy').href = `./index.html?vp=${state.vp + 1}`;
    const p = urlParams();
    if (BATCH === 'old') p.delete('batch'); else p.set('batch', 'old');
    batchLink.href = `?${p}`;
    syncUrl();
  }
  function setVp(i) {
    state.vp = i; pose = vpPose(vps[i]); state.yaw = pose.yaw; state.pitch = pose.pitch;
    resetLive('切換視點'); refreshMarks();
  }
  function setDate(k) {
    state.date = k;
    clock.setMs(DATES[k].ms); clock.setSpeed(0);
    sky.setPreset(PRESET); // 重設天空的光照計時，凍結時也會立即刷新主光、環境光與霧色
    resetLive('切換日期'); refreshMarks();
  }
  function setFog(k) { state.fog = k; resetLive('切換霧'); refreshMarks(); }
  function setPost(on) { state.post = on; if (on) pipelineUsed = true; resetLive('切換輸出'); refreshMarks(); }
  function resetLook() { if (sampler) return; state.yaw = pose.yaw; state.pitch = pose.pitch; syncUrl(); }

  const collapseBtn = $('collapse');
  function setCollapsed(c) {
    panel.classList.toggle('collapsed', c);
    collapseBtn.setAttribute('aria-expanded', String(!c));
    collapseBtn.textContent = c ? '展開' : '收合';
    syncUrl();
  }
  collapseBtn.onclick = () => setCollapsed(!panel.classList.contains('collapsed'));
  $('reset-look').onclick = resetLook;

  async function copyText(text, okMsg) {
    try { await navigator.clipboard.writeText(text); $('sample-state').textContent = okMsg; }
    catch (e) { report('複製失敗', `${e.message}\n請手動從文字框或網址列複製。`); }
  }
  $('copy-url').onclick = () => { clearTimeout(urlTimer); syncUrl(); setTimeout(() => copyText(location.href, '已複製重現網址。'), 200); };
  $('copy').onclick = () => copyText($('result').value, '已複製樣本結果。');

  // ---- 固定樣本：同鏡位、同條件，依序量 modes。hooks（onDone／onAbort）只給自動初驗用。
  const keys = new Set();
  let drag = null;
  function startSample(modes, hooks = null) {
    if (sampler) return false;
    // 取樣期間鎖住視線：放掉進行中的拖曳與按住的方向鍵，歸位鈕停用
    if (drag) { try { canvas.releasePointerCapture(drag.id); } catch { /* 已釋放 */ } drag = null; }
    keys.clear();
    $('reset-look').disabled = true;
    sampler = { modes, hooks, i: 0, warm: SAMPLE_WARM, iv: [], fr: [], results: [], restore: state.post, started: new Date().toISOString() };
    panel.dataset.busy = '';
    setPost(modes[0]);
    $('sample-state').textContent = `取樣中：${POSTS[modes[0] ? 1 : 0]}（暖機 ${SAMPLE_WARM} 幀）…請勿切換分頁或調整視窗`;
    return true;
  }
  function endSample(message) {
    const s = sampler;
    sampler = null;
    delete panel.dataset.busy;
    $('reset-look').disabled = false;
    setPost(s.restore);
    $('sample-state').textContent = message;
  }
  function abortSample(why) {
    if (!sampler) return;
    const hooks = sampler.hooks;
    endSample(`樣本作廢：${why}。${hooks ? '自動初驗會重測這一組。' : '請重新取樣。'}`);
    if (hooks) hooks.onAbort(why); // 自動初驗自行重測，不當成錯誤
    else report('固定樣本作廢', why);
  }
  function sampleFrame(interval, f) {
    const s = sampler;
    if (interval === null) return;
    if (s.warm > 0) { s.warm--; return; }
    if (s.hooks && interval > STALL_MS) { abortSample(`有效幀間隔 ${interval.toFixed(0)} ms，疑似視窗被遮蔽或節流`); return; }
    s.iv.push(interval); s.fr.push(f);
    if (s.iv.length < SAMPLE_N) return;
    const st = stats(s.iv);
    const mm = (fn) => { const x = stats(s.fr.map(fn)); return { median: x.median, max: x.max }; };
    s.results.push({
      mode: POSTS[s.modes[s.i] ? 1 : 0],
      frameMs: { median: +st.median.toFixed(2), p95: +st.p95.toFixed(2), max: +st.max.toFixed(2), mean: +st.mean.toFixed(2) },
      fps: +st.fps.toFixed(1),
      drawCalls: mm((x) => x.calls), triangles: mm((x) => x.tris), // 整幀總和（與舊基準同一口徑）
      calls: { main: mm((x) => x.main.calls), shadow: mm((x) => x.shadow.calls), other: mm((x) => x.other.calls) },
      tri: {
        main: mm((x) => x.main.tris), shadow: mm((x) => x.shadow.tris), other: mm((x) => x.other.tris),
        terrainMain: mm((x) => x.main.terrain), terrainShadow: mm((x) => x.shadow.terrain),
        treeMain: mm((x) => x.main.tree), treeShadow: mm((x) => x.shadow.tree),
      },
      mainCameraScenePasses: mm((x) => x.passes).max,
      inconsistentFrames: s.fr.filter((x) => x.bad > 0).length,
      textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, programs: renderer.info.programs.length,
      renderTargetsMB_estimate: +targetMB().toFixed(1),
    });
    if (++s.i < s.modes.length) {
      Object.assign(s, { warm: SAMPLE_WARM, iv: [], fr: [] });
      setPost(s.modes[s.i]);
      $('sample-state').textContent = `取樣中：${POSTS[s.modes[s.i] ? 1 : 0]}（暖機 ${SAMPLE_WARM} 幀）…`;
      return;
    }
    finishSample(s);
  }
  function finishSample(s) {
    renderer.getDrawingBufferSize(v2);
    const d = sky.describe();
    const out = {
      page: 'demos/floor-038/m0.html', terrain: 'v0.4 舊白盒（非 A2）', three: `r${THREE.REVISION}`, started: s.started,
      url: location.href, batch: batchInfo,
      condition: { viewpoint: vps[state.vp].id, viewpointName: vps[state.vp].name, date: `${d.iso}（凍結）`, sunEl: +d.sunEl.toFixed(2), sunAz: +d.sunAz.toFixed(2), fog: FOGS[state.fog].label, fogDensity: scene.fog.density, azDeg: +bearing().toFixed(1), elDeg: +(state.pitch * R2D).toFixed(1), animation: state.anim ? '開' : '凍結' },
      device: { mobile, ua: navigator.userAgent, gpu: gpuName(), devicePixelRatio, pixelRatio: renderer.getPixelRatio(), dprCap, css: [innerWidth, innerHeight], drawingBuffer: [v2.x, v2.y], skyQuality: sky.qualityName },
      budget: { mainViewTriangles: BUDGET.tris, drawCalls: BUDGET.calls },
      method: `每段暖機 ${SAMPLE_WARM} 幀後取 ${SAMPLE_N} 幀；幀間隔為 rAF 時間戳差（未截斷）；renderer.info 每幀手動重設一次，整幀含天空 LUT、陰影與後處理所有 passes。主視圖與陰影以各物件 onBeforeRender/onAfterRender、onBeforeShadow/onAfterShadow 之間的 renderer.info 增量累計，其他＝整幀−主視圖−陰影；每次繪製另與幾何推算值核對，不符的幀計入 inconsistentFrames。渲染目標為估算，非顯存實測。`,
      results: s.results,
    };
    resultCond = condKey();
    const lines = [`條件：${resultCond}｜${batchInfo}`];
    for (const r of s.results) {
      const ok = r.tri.main.max < BUDGET.tris && r.drawCalls.max < BUDGET.calls;
      lines.push(
        `${r.mode}｜中位 ${r.frameMs.median} ms・P95 ${r.frameMs.p95}・最長 ${r.frameMs.max}・約 ${r.fps} FPS`,
        `　calls ${r.drawCalls.max}（主 ${r.calls.main.max}・影 ${r.calls.shadow.max}・他 ${r.calls.other.max}）｜三角面 M：主 ${M(r.tri.main.max)}・影 ${M(r.tri.shadow.max)}・他 ${M(r.tri.other.max)}・總 ${M(r.triangles.max)}`,
        `　地形 主 ${M(r.tri.terrainMain.max)}／影 ${M(r.tri.terrainShadow.max)}｜樹木 主 ${M(r.tri.treeMain.max)}／影 ${M(r.tri.treeShadow.max)}｜核對 ${r.inconsistentFrames ? `不一致 ${r.inconsistentFrames} 幀` : '一致'}｜預算 ${ok ? '內' : '超出'}・整幀 ${r.triangles.max < BUDGET.tris ? '<' : '≥'} 1.2 M`,
      );
    }
    if (s.results.length === 2) {
      const [a, b] = s.results;
      lines.push(`共用光影 − 基礎：中位 ${(b.frameMs.median - a.frameMs.median).toFixed(2)} ms，P95 ${(b.frameMs.p95 - a.frameMs.p95).toFixed(2)} ms`);
    }
    $('result').value = `${lines.join('\n')}\n\n${JSON.stringify(out, null, 1)}`;
    $('copy').disabled = false;
    endSample(`完成（${new Date().toLocaleTimeString()}）。可按「複製結果」。`);
    s.hooks?.onDone(out);
  }
  $('sample-ab').onclick = () => startSample([false, true]);
  $('sample-one').onclick = () => startSample([state.post]);

  // ---- 轉頭（不行走）
  canvas.addEventListener('pointerdown', (e) => {
    if (sampler) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (sampler || !drag || e.pointerId !== drag.id) return;
    const k = (FOV * D2R) / Math.max(1, canvas.clientHeight);
    state.yaw += (e.clientX - drag.x) * k;
    state.pitch = THREE.MathUtils.clamp(state.pitch + (e.clientY - drag.y) * k, -1.45, 1.45);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const endDrag = () => { if (drag) { drag = null; syncUrl(); } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code.startsWith('Arrow')) { if (!sampler) keys.add(e.code); e.preventDefault(); return; }
    if (e.code === 'KeyH') setCollapsed(!panel.classList.contains('collapsed'));
    if (sampler) return;
    const n = /^Digit(\d)$/.exec(e.code);
    if (n && +n[1] >= 1 && +n[1] <= vps.length) setVp(+n[1] - 1);
    if (e.code === 'KeyP') setPost(!state.post);
    if (e.code === 'KeyR') resetLook();
  });
  addEventListener('keyup', (e) => { if (keys.delete(e.code) && !keys.size) syncUrl(); });
  addEventListener('blur', () => keys.clear());

  addEventListener('resize', () => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    abortSample('視窗大小或像素比改變');
    resetLive('視窗大小改變');
  });

  // ---- 主迴圈
  const timer = new THREE.Timer();
  timer.connect(document); // 背景分頁回來時不累積 delta
  let lastTs = null, elapsed = 0, uiTs = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) abortSample('切到背景分頁');
    lastTs = null;
    resetLive('分頁恢復');
  });

  const liveDl = $('live'), infoDl = $('info'), resultTag = $('result-tag');
  function fillDl(dl, rows) {
    dl.replaceChildren(...rows.flatMap(([k, v, over]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v; if (over) dd.className = 'over';
      return [dt, dd];
    }));
  }
  function updateUi() {
    const st = stats(live.iv), i = renderer.info, f = lastFrame;
    $('warm-state').textContent = live.warm > 0 ? `暖機中（${live.reason}）` : `近 ${live.iv.length} 幀`;
    fillDl(liveDl, [
      ['幀間隔 中位', st ? `${st.median.toFixed(2)} ms` : '—'],
      ['P95／最長', st ? `${st.p95.toFixed(2)}／${st.max.toFixed(1)} ms` : '—'],
      ['平均 FPS', st ? st.fps.toFixed(1) : '—'],
      ['繪製呼叫 總（主／影／他）', `${f.calls}（${f.main.calls}／${f.shadow.calls}／${f.other.calls}）`, f.calls >= BUDGET.calls],
      ['主視圖三角面', `${M(f.main.tris)} M`, f.main.tris >= BUDGET.tris],
      ['陰影／其他', `${M(f.shadow.tris)}／${M(f.other.tris)} M`],
      ['整幀三角面', `${M(f.tris)} M`, f.tris >= BUDGET.tris],
      ['地形 主／影', `${M(f.main.terrain)}／${M(f.shadow.terrain)} M`],
      ['樹木 主／影', `${M(f.main.tree)}／${M(f.shadow.tree)} M`],
      ['計數核對', f.bad ? `不一致 ${f.bad} 處` : '一致', f.bad > 0],
      ['貼圖／幾何／程式', `${i.memory.textures}／${i.memory.geometries}／${i.programs.length}`],
      ['渲染目標估算（非實測）', `${targetMB().toFixed(1)} MB`],
    ]);
    if (resultCond !== null) {
      const stale = resultCond !== condKey();
      resultTag.hidden = false;
      resultTag.className = stale ? 'note stale' : 'note fresh';
      resultTag.textContent = stale ? `⚠ 舊結果，目前條件已不同。量測當時：${resultCond}` : `✓ 下方結果屬於目前條件：${resultCond}`;
      $('result').classList.toggle('stale', stale);
    }
    const d = sky.describe(), p = camera.position;
    renderer.getDrawingBufferSize(v2);
    fillDl(infoDl, [
      ['時刻', `${d.iso ?? '—'}（凍結）`],
      ['太陽 仰角／方位', `${d.sunEl?.toFixed(2)}°／${d.sunAz?.toFixed(1)}°`],
      ['主光', `${sun.intensity.toFixed(2)}${sky.lighting.isMoon ? '（月）' : ''}`],
      ['霧密度', scene.fog.density.toPrecision(3)],
      ['天幕', `${PRESET.dome.heightM} m（F38 測試值）`],
      ['眼位 x／y／z', `${p.x.toFixed(0)}／${(-p.z).toFixed(0)}／${p.y.toFixed(1)}`],
      ['地面 採用／取樣', `${pose.ground.toFixed(1)}／${pose.sampled.toFixed(1)} m`],
      ['視線 方位／俯仰', `${bearing().toFixed(1)}°／${(state.pitch * R2D).toFixed(1)}°`],
      ['像素比', `${renderer.getPixelRatio().toFixed(2)}（上限 ${dprCap}）`],
      ['繪圖緩衝', `${v2.x}×${v2.y}`],
      ['天空品質', sky.qualityName],
      ['深度', `標準 near ${NEAR}／far ${FAR}`],
      ['輸出', state.post ? '共用光影（管線內 filmic）' : '基礎（ACES，曝光 1）'],
      ['批次', batchInfo],
      ['雲與水車動畫', state.anim ? '開（anim=1）' : '凍結'],
    ]);
  }

  setDate(state.date);
  setCollapsed(q.get('hud') === '0' || (!q.has('hud') && innerWidth < 720));
  refreshMarks();
  setLoading('編譯著色器…');
  renderer.compile(scene, camera);
  installMeter(); // 場景物件都就位後才掛計數
  $('loading').remove();

  renderer.setAnimationLoop((ts) => {
    timer.update(ts);
    const dt = Math.min(timer.getDelta(), 0.05); // 只用於動畫；量測用未截斷的時間戳差
    const interval = lastTs === null ? null : ts - lastTs;
    lastTs = ts;
    renderer.info.reset();
    fr = newFrame(); // 每幀重置分項計數
    mainPass = false;

    if (keys.size && !sampler) {
      const r = 1.2 * dt;
      if (keys.has('ArrowLeft')) state.yaw += r;
      if (keys.has('ArrowRight')) state.yaw -= r;
      if (keys.has('ArrowUp')) state.pitch = Math.min(1.45, state.pitch + r);
      if (keys.has('ArrowDown')) state.pitch = Math.max(-1.45, state.pitch - r);
    }
    camera.position.copy(pose.eye);
    camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    updateTreeLod();

    const animDt = state.anim ? dt : 0;
    elapsed += animDt;
    sky.update(clock.tick(animDt), animDt);
    sun.target.position.copy(camera.position);
    sky.applyLighting({ sun, hemi, fog: scene.fog, distance: 700 });
    const fogDensity = FOGS[state.fog].density;
    if (fogDensity !== null) scene.fog.density = fogDensity; // applyLighting 會回寫共用密度
    animated.forEach((o) => o.userData.update?.(elapsed, animDt));

    if (state.post) pipeline.render(scene, camera);
    else renderer.render(scene, camera);

    closeFrame();
    if (interval !== null) {
      if (live.warm > 0) live.warm--;
      else { live.iv.push(interval); if (live.iv.length > LIVE_N) live.iv.shift(); }
    }
    if (sampler) sampleFrame(interval, lastFrame);
    if (ts - uiTs > 250) { uiTs = ts; updateUi(); }
  });

  if (QA) {
    import('./m0-qa.js')
      .then((m) => m.runQa({ vps, budget: BUDGET, batchInfo, warm: SAMPLE_WARM, frames: SAMPLE_N, setVp, startSample }))
      .catch((e) => report('自動初驗模組載入失敗', e));
  }
}

main().catch((err) => {
  report('M0 初始化失敗', err);
  const box = $('loading');
  if (box) { box.classList.add('error'); setLoading(`載入失敗：${err.message}`); }
});
