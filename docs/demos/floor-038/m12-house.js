// Floor 038 · M12 — Mediterranean villa asset preview (standalone).
// Three.js 0.187.0 via importmap. Loads ./assets/corycion-house.glb (meshopt) and
// dresses the five named PBR materials with the shared floor-001 texture sets.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

window.__m12boot = true;

/* ───────────────────────── configuration ───────────────────────── */

const GLB_VERSION = 'm12.1'; // bump when the GLB is re-exported (or pass ?v=…)

const params = new URLSearchParams(location.search);
const QA = params.get('qa') === '1';
const FORCE_BOX_UV = params.get('uv') === 'box';
const vOverride = params.get('v');

const glbUrl = new URL('./assets/corycion-house.glb', import.meta.url);
glbUrl.searchParams.set('v', vOverride && /^[\w.-]{1,32}$/.test(vOverride) ? vOverride : GLB_VERSION);

const texUrl = (set, kind) =>
  new URL(`../floor-001/textures/pbr/${set}_${kind}.webp`, import.meta.url).href;

// target = the average albedo we want on screen; the tint is derived per set from
// the diffuse map's own average so the texture never darkens the intended colour.
const PBR = {
  plaster:      { target: '#eadfc8', rough: 0.9,  metal: 0.0,  ns: 0.8, tile: 2.4 },
  castle_stone: { target: '#cdc2a8', rough: 0.86, metal: 0.0,  ns: 1.0, tile: 1.8 },
  roof:         { target: '#c56f47', rough: 0.8,  metal: 0.0,  ns: 1.0, tile: 1.6 },
  oak_wood:     { target: '#9b6b43', rough: 0.7,  metal: 0.0,  ns: 0.9, tile: 1.2 },
  dark_iron:    { target: '#3a3d42', rough: 0.5,  metal: 0.3,  ns: 0.8, tile: 1.0 },
  cobble:       { target: '#b6aa92', rough: 0.9,  metal: 0.0,  ns: 1.0, tile: 2.2 },
};
const GLB_SETS = ['plaster', 'castle_stone', 'roof', 'oak_wood', 'dark_iron'];
const KINDS = ['diff', 'nor', 'rough'];

const deg = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const smoothstep = THREE.MathUtils.smoothstep;
const UP = new THREE.Vector3(0, 1, 0);

const SUN_AZ = deg(-30), SUN_EL = deg(46);
const SUN_DIR = new THREE.Vector3(
  Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL));

const HORIZON = new THREE.Color('#d9e8f1');

// az: degrees from +Z (front) toward +X. el: elevation. eye: fixed camera height (m).
const VIEWS = {
  quarter: { az: 34, el: 11 },
  front:   { az: 0, el: 7 },
  street:  { az: -27, eye: 1.65 },
  rear:    { az: 198, el: 12 },
};

const COARSE = matchMedia('(pointer: coarse)').matches;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────────────────── DOM ───────────────────────── */

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const elStatus = $('status'), elStatusText = $('status-text');
const elError = $('error'), elWarn = $('warn'), elQA = $('qa'), elHint = $('hint');
const viewButtons = [...document.querySelectorAll('#views button[data-view]')];

function setStatus(text) { elStatusText.textContent = text; elStatus.hidden = false; }
function clearStatus() { elStatus.hidden = true; }
function showError(title, detail) {
  clearStatus();
  $('error-title').textContent = title;
  $('error-detail').textContent = detail || '';
  elError.hidden = false;
}

const stats = {
  triangles: 0, meshes: 0, vertices: 0,
  materials: new Map(), usedSets: new Set(), boxUV: 0, embeddedTextures: 0,
  texturesOk: 0, texturesFailed: [], glbBytes: 0, glbMs: 0, glbError: null, size: null,
};

/* ───────────────────────── small utilities ───────────────────────── */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(i, j, seed) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y, seed = 1, period = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = period ? (n) => ((n % period) + period) % period : (n) => n;
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, seed = 1, octaves = 4, period = 0) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * f, y * f, seed + o * 17, period ? period * f : 0);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

/** World-space box projection. v runs downward so flipY=false textures stay upright. */
function applyBoxUV(geometry, tile, matrix = null) {
  const pos = geometry.attributes.position;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const nor = geometry.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    if (matrix) { p.applyMatrix4(matrix); n.applyMatrix3(nm).normalize(); }
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    let u, v;
    if (ay >= ax && ay >= az) { u = p.x; v = p.z; }
    else if (ax >= az) { u = p.z; v = -p.y; }
    else { u = p.x; v = -p.y; }
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (geometry.attributes.tangent) geometry.deleteAttribute('tangent');
}

/** Minimal merge (position/normal + per-part tone as vertex colour). */
function mergeGeometries(list) {
  const parts = list.map((g) => ({ g: g.index ? g.toNonIndexed() : g, tone: g.userData.tone ?? 1 }));
  const total = parts.reduce((s, q) => s + q.g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const { g, tone } of parts) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.fill(tone, o * 3, (o + n) * 3);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/* ───────────────────────── renderer / scene ───────────────────────── */

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  showError('無法建立 WebGL', '此瀏覽器或裝置不支援 WebGL2，或硬體加速已停用。\n' + (err?.message || ''));
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const MAX_ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showError('WebGL 環境遺失', '繪圖環境已被瀏覽器回收，請重新載入頁面。');
});

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON.clone(), 110, 460);

const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 3000);
camera.position.set(14, 6, 22);

let dirty = true;
const invalidate = () => { dirty = true; };

/* ───────────────────────── sky + image-based light ───────────────────────── */

function skyMaterial({ zenith, mid, horizon, below, sun }) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(zenith) },
      uMid: { value: new THREE.Color(mid) },
      uHorizon: { value: new THREE.Color(horizon) },
      uBelow: { value: new THREE.Color(below) },
      uSunDir: { value: SUN_DIR.clone() },
      uSunColor: { value: new THREE.Color('#fff1d6') },
      uSun: { value: sun },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uBelow;
      uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        float t = clamp(h, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, 1.0 - pow(1.0 - t, 5.0));
        col = mix(col, uZenith, smoothstep(0.12, 0.95, t));
        float sd = max(dot(d, uSunDir), 0.0);
        float glow = pow(sd, 8.0) * 0.07 + pow(sd, 64.0) * 0.22 + pow(sd, 1600.0) * 7.0;
        col += uSunColor * glow * uSun * smoothstep(-0.02, 0.06, h);
        col = mix(uBelow, col, smoothstep(-0.07, 0.0, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1000, 48, 24),
  skyMaterial({ zenith: '#2f76c9', mid: '#7fb4e6', horizon: HORIZON, below: HORIZON, sun: 1 }));
sky.frustumCulled = false;
sky.renderOrder = -100;
scene.add(sky);

{
  // Softer, paler sky plus a warm sunlit-ground bounce for ambient/specular light.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 16),
    skyMaterial({ zenith: '#88afe0', mid: '#b3cfea', horizon: '#e0ebf3', below: '#c4b897', sun: 0 })));
  scene.environment = pmrem.fromScene(envScene, 0.03, 0.1, 100).texture;
  scene.environmentIntensity = 0.6;
  pmrem.dispose();
}

const sun = new THREE.DirectionalLight('#fff0da', 3.6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(COARSE ? 2048 : 4096);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2.5;
scene.add(sun, sun.target);

const fill = new THREE.DirectionalLight('#e6eeff', 0.45);
fill.position.set(Math.sin(deg(75)) * Math.cos(deg(28)), Math.sin(deg(28)), Math.cos(deg(75)) * Math.cos(deg(28))).multiplyScalar(50);
scene.add(fill);

/* ───────────────────────── controls + framing ───────────────────────── */

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.7;
controls.zoomSpeed = 0.9;
controls.panSpeed = 0.8;
controls.screenSpacePanning = true;
controls.minDistance = 2.5;
controls.maxDistance = 120;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI * 0.6; // allows looking up from eye level; camera height is clamped below
controls.addEventListener('change', invalidate);

const frame = {
  box: new THREE.Box3(new THREE.Vector3(-4.6, 0, -3.8), new THREE.Vector3(4.6, 7.6, 3.8)),
  size: new THREE.Vector3(), center: new THREE.Vector3(), target: new THREE.Vector3(),
  corners: [], panMin: new THREE.Vector3(), panMax: new THREE.Vector3(),
};
function setFrame(box) {
  frame.box.copy(box);
  box.getSize(frame.size); box.getCenter(frame.center);
  frame.target.set(frame.center.x, box.min.y + frame.size.y * 0.47, frame.center.z);
  frame.corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z])
    frame.corners.push(new THREE.Vector3(x, y, z));
  frame.panMin.set(box.min.x - 3, 0.3, box.min.z - 3);
  frame.panMax.set(box.max.x + 3, box.max.y + 1, box.max.z + 3);
}
setFrame(frame.box);

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3();
/** Distance along `dir` (target → camera, unit) at which every bbox corner is inside the frustum. */
function fitDistance(dir, target) {
  const tanV = Math.tan(deg(camera.fov) / 2), tanH = tanV * camera.aspect;
  const mH = 0.9, mV = 0.8;
  _r.crossVectors(UP, dir).normalize();
  _u.crossVectors(dir, _r);
  let d = 1;
  for (const c of frame.corners) {
    _v.subVectors(c, target);
    const x = Math.abs(_v.dot(_r)), y = Math.abs(_v.dot(_u)), z = _v.dot(dir);
    d = Math.max(d, z + x / (tanH * mH), z + y / (tanV * mV));
  }
  return d;
}

function viewPose(name) {
  const v = VIEWS[name], az = deg(v.az);
  const target = frame.target.clone();
  const pos = new THREE.Vector3(), dir = new THREE.Vector3();
  if (v.eye !== undefined) {
    target.y = frame.box.min.y + frame.size.y * 0.45;
    let r = Math.max(frame.size.x, frame.size.y, frame.size.z) * 2.5;
    for (let i = 0; i < 7; i++) {
      pos.set(target.x + Math.sin(az) * r, v.eye, target.z + Math.cos(az) * r);
      dir.subVectors(pos, target);
      const dy = dir.y;
      dir.normalize();
      const d = fitDistance(dir, target);
      r = Math.sqrt(Math.max(d * d - dy * dy, 4));
    }
    pos.set(target.x + Math.sin(az) * r, v.eye, target.z + Math.cos(az) * r);
    return { pos, target };
  }
  const el = deg(v.el);
  dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  pos.copy(target).addScaledVector(dir, fitDistance(dir, target));
  return { pos, target };
}

let activeView = 'quarter';
let userMoved = false;
let tween = null;

function markActive(name) {
  activeView = name;
  for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === name));
}
function setPose(pose) {
  camera.position.copy(pose.pos);
  controls.target.copy(pose.target);
  camera.lookAt(pose.target);
  controls.update();
  invalidate();
}
function applyView(name, { instant = false, duration = 950 } = {}) {
  const pose = viewPose(name);
  markActive(name);
  userMoved = false;
  if (instant || REDUCED) { tween = null; setPose(pose); return; }
  const from = new THREE.Spherical().setFromVector3(_v.subVectors(camera.position, controls.target));
  const to = new THREE.Spherical().setFromVector3(_v.subVectors(pose.pos, pose.target));
  let dTheta = to.theta - from.theta;
  dTheta = ((dTheta + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  tween = { t0: performance.now(), duration, from, to, dTheta, fromTarget: controls.target.clone(), toTarget: pose.target };
}
const _sph = new THREE.Spherical();
function stepTween(now) {
  const k0 = clamp((now - tween.t0) / tween.duration, 0, 1);
  const k = k0 < 0.5 ? 4 * k0 * k0 * k0 : 1 - Math.pow(-2 * k0 + 2, 3) / 2;
  controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
  _sph.set(
    THREE.MathUtils.lerp(tween.from.radius, tween.to.radius, k),
    THREE.MathUtils.lerp(tween.from.phi, tween.to.phi, k),
    tween.from.theta + tween.dTheta * k);
  camera.position.setFromSpherical(_sph).add(controls.target);
  camera.lookAt(controls.target);
  if (k0 >= 1) tween = null;
  invalidate();
}

controls.addEventListener('start', () => {
  tween = null;
  userMoved = true;
  markActive(null);
  elHint.classList.add('gone');
});

function updateLimits() {
  const q = viewPose('quarter');
  controls.maxDistance = clamp(q.pos.distanceTo(q.target) * 2, 40, 170);
  scene.fog.near = Math.max(110, controls.maxDistance * 1.05);
}

function resize() {
  const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = clamp(30 + (1.25 - camera.aspect) * 17, 30, 44);
  camera.updateProjectionMatrix();
  updateLimits();
  if (!userMoved && activeView) applyView(activeView, { instant: true });
  invalidate();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

/* ───────────────────────── UI wiring ───────────────────────── */

elHint.textContent = COARSE ? '拖曳旋轉 · 雙指縮放／平移' : '拖曳旋轉 · 滾輪縮放 · 右鍵平移';
setTimeout(() => elHint.classList.add('gone'), 9000);

for (const b of viewButtons) b.addEventListener('click', () => applyView(b.dataset.view));
$('reset').addEventListener('click', () => applyView('quarter'));

const elToggle = $('toggle');
function toggleUI() {
  const off = document.body.classList.toggle('ui-off');
  elToggle.setAttribute('aria-label', off ? '顯示介面' : '隱藏介面');
}
elToggle.addEventListener('click', toggleUI);

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === '1') applyView('quarter');
  else if (k === '2') applyView('front');
  else if (k === '3') applyView('street');
  else if (k === '4') applyView('rear');
  else if (k === 'r') applyView('quarter');
  else if (k === 'h') toggleUI();
});

/* ───────────────────────── textures ───────────────────────── */

const textureLoader = new THREE.TextureLoader();

function loadTexture(set, kind) {
  return new Promise((resolve) => {
    textureLoader.load(texUrl(set, kind), (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.flipY = false; // glTF UV convention
      tex.colorSpace = kind === 'diff' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = MAX_ANISO;
      tex.needsUpdate = true;
      stats.texturesOk++;
      resolve(tex);
    }, undefined, () => {
      stats.texturesFailed.push(`${set}_${kind}.webp`);
      resolve(null);
    });
  });
}

function averageLinear(image) {
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data;
    const tmp = new THREE.Color();
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) {
      tmp.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
      r += tmp.r; g += tmp.g; b += tmp.b;
    }
    const n = d.length / 4;
    return new THREE.Color().setRGB(r / n, g / n, b / n);
  } catch {
    return null;
  }
}

async function loadTextureSets() {
  const sets = {};
  await Promise.all(Object.keys(PBR).map(async (name) => {
    const [diff, nor, rough] = await Promise.all(KINDS.map((k) => loadTexture(name, k)));
    const target = new THREE.Color(PBR[name].target);
    let tint = target.clone();
    if (diff) {
      const avg = averageLinear(diff.image);
      tint = avg
        ? new THREE.Color().setRGB(
          clamp(target.r / Math.max(avg.r, 0.03), 0.25, 3),
          clamp(target.g / Math.max(avg.g, 0.03), 0.25, 3),
          clamp(target.b / Math.max(avg.b, 0.03), 0.25, 3))
        : new THREE.Color(1, 1, 1);
    }
    sets[name] = { diff, nor, rough, tint };
  }));
  return sets;
}

let texSets = {};
const pbrCache = new Map();

function makePBRMaterial(name, { tangents = false, side = THREE.FrontSide, vertexColors = false } = {}) {
  const key = `${name}|${tangents ? 1 : 0}|${side}|${vertexColors ? 1 : 0}`;
  if (pbrCache.has(key)) return pbrCache.get(key);
  const def = PBR[name], set = texSets[name] || {};
  const mat = new THREE.MeshStandardMaterial({
    name, side, vertexColors,
    metalness: def.metal,
    roughness: set.rough ? 1 : def.rough,
  });
  mat.color.copy(set.tint || new THREE.Color(def.target));
  if (set.diff) mat.map = set.diff;
  if (set.nor) {
    mat.normalMap = set.nor;
    // flipY=false + derivative tangents ⇒ bitangent points down the image, so flip green.
    mat.normalScale.set(def.ns, tangents ? def.ns : -def.ns);
  }
  if (set.rough) mat.roughnessMap = set.rough;
  pbrCache.set(key, mat);
  return mat;
}

/* ───────────────────────── GLB ───────────────────────── */

function loadGLB() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const t0 = performance.now();
  return new Promise((resolve, reject) => {
    loader.load(glbUrl.href, (gltf) => {
      stats.glbMs = performance.now() - t0;
      resolve(gltf);
    }, (e) => {
      stats.glbBytes = e.loaded || stats.glbBytes;
      if (e.lengthComputable && e.total > 0) setStatus(`載入模型 ${Math.round((e.loaded / e.total) * 100)}%`);
      else if (e.loaded) setStatus(`載入模型 ${(e.loaded / 1048576).toFixed(1)} MB`);
    }, reject);
  });
}

function prepareModel(root) {
  root.updateMatrixWorld(true);
  const lights = [];
  root.traverse((o) => { if (o.isLight) lights.push(o); });
  for (const l of lights) l.removeFromParent();

  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const inst = o.isInstancedMesh ? o.count : 1;
    stats.triangles += Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3) * inst;
    stats.vertices += g.attributes.position.count * inst;
    stats.meshes++;
    o.castShadow = true;
    o.receiveShadow = true;

    const isArray = Array.isArray(o.material);
    const mats = (isArray ? o.material : [o.material]).map((m) => {
      const name = (m.name || '').trim();
      stats.materials.set(name || '(未命名)', (stats.materials.get(name || '(未命名)') || 0) + 1);
      if (GLB_SETS.includes(name)) {
        stats.usedSets.add(name);
        if (FORCE_BOX_UV || !g.attributes.uv) {
          if (!g.userData.m12BoxUV) {
            applyBoxUV(g, PBR[name].tile, o.matrixWorld);
            g.userData.m12BoxUV = true;
            stats.boxUV++;
          }
        }
        return makePBRMaterial(name, { tangents: !!g.attributes.tangent, side: m.side });
      }
      // Any other material keeps its authored colour untouched.
      if (m.map) stats.embeddedTextures++;
      if (m.transparent || m.transmission > 0) o.castShadow = false;
      return m;
    });
    o.material = isArray ? mats : mats[0];
  });
}

/* ───────────────────────── setting ───────────────────────── */

function noiseTexture(size, seed, dark, light, speck, cells = 8) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry32(seed);
  for (let y = 0, i = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i += 4) {
      const n = fbm((x / size) * cells, (y / size) * cells, seed, 4, cells);
      const k = clamp(n * 1.3 - 0.15 + (rnd() - 0.5) * speck, 0, 1);
      img.data[i] = dark[0] + (light[0] - dark[0]) * k;
      img.data[i + 1] = dark[1] + (light[1] - dark[1]) * k;
      img.data[i + 2] = dark[2] + (light[2] - dark[2]) * k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO;
  return tex;
}

function canyonRing(R, H, seed, rock, hazeMix) {
  const N = 320;
  const base = new THREE.Color(rock).lerp(HORIZON, hazeMix);
  const cBottom = HORIZON.clone();
  const cLow = base.clone().lerp(HORIZON, 0.74);
  const cMid = base.clone().lerp(HORIZON, 0.22);
  const cTop = base.clone().lerp(new THREE.Color('#fff3dc'), 0.14);
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    const n = fbm(c * 3.1 + seed, s * 3.1 - seed * 0.7, seed, 4);
    const mesa = 0.24 + 0.5 * smoothstep(n, 0.42, 0.52) + 0.26 * smoothstep(n, 0.56, 0.62);
    const detail = (fbm(c * 14 + 3, s * 14 - 5, seed + 5, 3) - 0.5) * 0.14;
    const h = H * Math.max(0.12, mesa + detail);
    const x = s * R, z = c * R;
    pos.push(x, -60, z, x, 0, z, x, h * 0.55, z, x, h, z);
    col.push(cBottom.r, cBottom.g, cBottom.b, cLow.r, cLow.g, cLow.b, cMid.r, cMid.g, cMid.b, cTop.r, cTop.g, cTop.b);
    if (i > 0) {
      const a = (i - 1) * 4, b = i * 4;
      for (let k = 0; k < 3; k++) idx.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
}

function buildSetting() {
  const box = frame.box;
  const xL = box.min.x, xR = box.max.x, zBack = box.min.z, zFront = box.max.z;
  const cx = frame.center.x, cz = frame.center.z;
  const rnd = mulberry32(38012);
  const group = new THREE.Group();
  group.name = 'setting';

  /* distant canyon silhouettes */
  group.add(canyonRing(520, 62, 11, '#c9a586', 0.42));
  group.add(canyonRing(640, 96, 23, '#c4a48c', 0.62));
  group.add(canyonRing(760, 136, 37, '#bfa693', 0.78));

  /* grass plateau */
  const GROUND = 2400, GRASS_TILE = 7;
  const grassTex = noiseTexture(512, 7, [92, 120, 58], [152, 174, 94], 0.34);
  grassTex.repeat.setScalar(GROUND / GRASS_TILE);
  const groundGeo = new THREE.PlaneGeometry(GROUND, GROUND, 96, 96).rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const tone = 0.9 + 0.2 * fbm(x / 70 + 9, z / 70 - 4, 3, 3);
      const dry = smoothstep(fbm(x / 110 - 2, z / 110 + 6, 5, 3), 0.45, 0.7);
      col[i * 3] = tone * (1 + 0.14 * dry);
      col[i * 3 + 1] = tone * (1 + 0.03 * dry);
      col[i * 3 + 2] = tone * (1 - 0.2 * dry);
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  group.add(ground);

  /* cobbled street + forecourt */
  const HALF_W = 2.2, SHOULDER = 0.55, COBBLE_T = PBR.cobble.tile, EARTH_T = 3;
  const z0 = zFront + 2.6 + HALF_W;
  const streetZ = (x) => z0 + 26 * Math.tanh(Math.pow((x - cx) / 85, 3));
  const streetSlope = (x) => (streetZ(x + 0.25) - streetZ(x - 0.25)) / 0.5;

  function ribbon(halfW, y, tile) {
    const pos = [], nor = [], uv = [], idx = [];
    let i = 0;
    for (let x = cx - 480; x <= cx + 480.001; x += 3, i++) {
      const z = streetZ(x), s = streetSlope(x), inv = 1 / Math.hypot(1, s);
      const nx = -s * inv, nz = inv;
      const ax = x + nx * halfW, az = z + nz * halfW, bx = x - nx * halfW, bz = z - nz * halfW;
      pos.push(ax, y, az, bx, y, bz);
      nor.push(0, 1, 0, 0, 1, 0);
      uv.push(ax / tile, az / tile, bx / tile, bz / tile);
      if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  function flatRect(x0, x1, zA, zB, y, tile) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, zA, x1, y, zA, x0, y, zB, x1, y, zB], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 / tile, zA / tile, x1 / tile, zA / tile, x0 / tile, zB / tile, x1 / tile, zB / tile], 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    return g;
  }

  const court = { x0: xL - 1.2, x1: xR + 1.2, z0: zFront - 0.6, z1: z0 };
  const earthTex = noiseTexture(256, 19, [150, 132, 100], [198, 180, 142], 0.3);
  const earthMat = new THREE.MeshStandardMaterial({ map: earthTex, roughness: 1 });
  const cobbleMat = makePBRMaterial('cobble');
  for (const [geo, mat] of [
    [ribbon(HALF_W + SHOULDER, 0.02, EARTH_T), earthMat],
    [flatRect(court.x0 - SHOULDER, court.x1 + SHOULDER, court.z0, court.z1, 0.02, EARTH_T), earthMat],
    [ribbon(HALF_W, 0.04, COBBLE_T), cobbleMat],
    [flatRect(court.x0, court.x1, court.z0, court.z1, 0.04, COBBLE_T), cobbleMat],
  ]) {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    group.add(m);
  }

  /* limestone garden wall enclosing the side and rear garden */
  const zWall = zFront - 1.4;
  const gx1 = xR + 7.5, gx0 = xL - 5.5, gz = zBack - 6.5;
  const wallPts = [[xR - 0.7, zWall], [gx1, zWall], [gx1, gz], [gx0, gz], [gx0, zWall], [xL + 0.7, zWall]];
  const segs = [];
  const wallParts = [];
  const WALL_H = 1.0, WALL_T = 0.4;
  for (let i = 0; i < wallPts.length - 1; i++) {
    const [ax, az] = wallPts[i], [bx, bz] = wallPts[i + 1];
    segs.push([ax, az, bx, bz]);
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(-(bz - az), bx - ax);
    const body = new THREE.BoxGeometry(len, WALL_H, WALL_T);
    body.translate(0, WALL_H / 2, 0).rotateY(ang).translate((ax + bx) / 2, 0, (az + bz) / 2);
    const cap = new THREE.BoxGeometry(len + 0.06, 0.08, WALL_T + 0.12);
    cap.translate(0, WALL_H + 0.04, 0).rotateY(ang).translate((ax + bx) / 2, 0, (az + bz) / 2);
    cap.userData.tone = 1.1;
    wallParts.push(body, cap);
  }
  for (const [px, pz] of wallPts.slice(1, 5)) {
    const pier = new THREE.BoxGeometry(0.58, 1.3, 0.58).translate(px, 0.65, pz);
    const cap = new THREE.BoxGeometry(0.72, 0.1, 0.72).translate(px, 1.35, pz);
    cap.userData.tone = 1.1;
    wallParts.push(pier, cap);
  }
  const wallGeo = mergeGeometries(wallParts);
  applyBoxUV(wallGeo, PBR.castle_stone.tile);
  const wall = new THREE.Mesh(wallGeo, makePBRMaterial('castle_stone', { vertexColors: true }));
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);

  /* cypresses */
  {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = 0.02 + (i / 16) * 0.98;
      pts.push(new THREE.Vector2(Math.max(0.001, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t));
    }
    const geo = new THREE.LatheGeometry(pts, 14);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const dark = new THREE.Color('#2f4a2e'), light = new THREE.Color('#537644'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z) || 1e-6, cs = x / r, sn = z / r;
      const n = fbm(cs * 2.2 + 10, sn * 2.2 + y * 9, 41, 3);
      const k = 1 + (n - 0.5) * 0.5;
      p.setXYZ(i, x * k, y, z * k);
      c.copy(dark).lerp(light, clamp(n * 1.5 - 0.25, 0, 1)).multiplyScalar(0.78 + 0.22 * y);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b5440', roughness: 1 });
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.7, 8).translate(0, 0.35, 0);
    for (const [x, z, h, w] of [
      [xR + 5.6, zBack - 3.6, 9.2, 0.82], [xR + 4.0, zBack - 5.0, 7.4, 0.7], [xL - 3.9, zBack - 4.2, 8.4, 0.78],
    ]) {
      const crown = new THREE.Mesh(geo, leafMat);
      crown.position.set(x, 0.45, z);
      crown.scale.set(w, h, w);
      crown.rotation.y = rnd() * 6.28;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, 0, z);
      crown.castShadow = crown.receiveShadow = trunk.castShadow = true;
      group.add(crown, trunk);
    }
  }

  /* low shrubs along the wall */
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
  {
    const geo = new THREE.SphereGeometry(1, 18, 12);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = fbm(v.x * 1.8 + v.z * 1.1 + 7, v.y * 1.8 - v.z * 0.9 + 3, 31, 3);
      v.multiplyScalar(0.82 + n * 0.42);
      const shade = (0.6 + 0.4 * smoothstep(v.y, -0.6, 0.7)) * (0.85 + 0.3 * n);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
      p.setXYZ(i, v.x, v.y * 0.74, v.z);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const spots = [
      [xR + 2.4, zWall + 0.75, 0.62], [xR + 4.7, zWall + 0.85, 0.78], [xR + 6.5, zWall + 0.7, 0.55],
      [xL - 2.5, zWall + 0.75, 0.7], [xL - 4.4, zWall + 0.8, 0.58],
      [xR + 6.4, zBack - 5.5, 0.85], [xL - 4.5, zBack - 5.4, 0.8], [cx + 0.4, zBack - 5.7, 0.7],
    ];
    const palette = ['#7d9460', '#64844f', '#8b9c79'];
    const bushes = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), spots.length);
    spots.forEach(([x, z, s], i) => {
      _q.setFromAxisAngle(UP, rnd() * 6.28);
      _m.compose(_p.set(x, s * 0.42, z), _q, _s.set(s * (0.9 + rnd() * 0.3), s, s * (0.9 + rnd() * 0.3)));
      bushes.setMatrixAt(i, _m);
      bushes.setColorAt(i, _c.set(palette[i % palette.length]));
    });
    bushes.castShadow = bushes.receiveShadow = true;
    group.add(bushes);
  }

  /* a few limestone rocks */
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 0.75 + 0.5 * fbm(x * 1.6 + z + 4, y * 1.6 - z * 0.7 + 9, 53, 2);
      p.setXYZ(i, x * k, y * k * 0.62, z * k);
    }
    geo.computeVertexNormals();
    const spots = [
      [xL - 8.0, z0 + 4.4, 0.42], [xL - 7.2, z0 + 5.1, 0.24], [xR + 5.2, z0 + 3.7, 0.36],
      [gx1 + 0.9, zWall + 0.7, 0.3], [gx0 - 0.9, zBack - 2.0, 0.34], [xR + 9.5, z0 + 5.6, 0.2],
    ];
    const rocks = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#d2c9b4', roughness: 0.95, flatShading: true }), spots.length);
    spots.forEach(([x, z, s], i) => {
      _q.setFromAxisAngle(UP, rnd() * 6.28);
      _m.compose(_p.set(x, s * 0.22, z), _q, _s.set(s * (1 + rnd() * 0.5), s, s));
      rocks.setMatrixAt(i, _m);
    });
    rocks.castShadow = rocks.receiveShadow = true;
    group.add(rocks);
  }

  /* grass tufts + wildflowers on the verges */
  {
    const segDist = (x, z, [ax, az, bx, bz]) => {
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(x - ax - dx * t, z - az - dz * t);
    };
    const blocked = (x, z) => {
      if (Math.abs(z - streetZ(x)) / Math.hypot(1, streetSlope(x)) < HALF_W + 0.22) return true;
      if (x > court.x0 - 0.2 && x < court.x1 + 0.2 && z > court.z0 - 0.2 && z < court.z1 + 0.2) return true;
      if (x > xL && x < xR && z > zBack && z < zFront) return true;
      for (const s of segs) if (segDist(x, z, s) < 0.32) return true;
      return false;
    };
    const tufts = [];
    const tryAdd = (x, z, s) => { if (!blocked(x, z)) tufts.push({ x, z, s }); };
    for (let i = 0; i < 1300; i++) {
      const x = cx + (rnd() * 2 - 1) * 75, side = rnd() < 0.5 ? -1 : 1;
      const off = (HALF_W + 0.28 + Math.pow(rnd(), 1.8) * 2.4) * Math.hypot(1, streetSlope(x));
      tryAdd(x, streetZ(x) + side * off, 0.8 + rnd() * 0.7);
    }
    for (let i = 0; i < 560; i++) {
      const [ax, az, bx, bz] = segs[Math.floor(rnd() * segs.length)];
      const t = rnd(), len = Math.hypot(bx - ax, bz - az);
      const off = (rnd() < 0.5 ? -1 : 1) * (0.36 + rnd() * 0.7);
      tryAdd(ax + (bx - ax) * t - ((bz - az) / len) * off, az + (bz - az) * t + ((bx - ax) / len) * off, 0.8 + rnd() * 0.8);
    }
    for (let i = 0; i < 260; i++) {
      const e = 0.05 + rnd() * 0.55, t = rnd();
      const pick = Math.floor(rnd() * 3);
      if (pick === 0) tryAdd(xL - e, zBack + (zFront - zBack) * t, 0.7 + rnd() * 0.6);
      else if (pick === 1) tryAdd(xR + e, zBack + (zFront - zBack) * t, 0.7 + rnd() * 0.6);
      else tryAdd(xL + (xR - xL) * t, zBack - e, 0.7 + rnd() * 0.6);
    }
    for (let i = 0; i < 1150; i++) {
      const a = rnd() * Math.PI * 2, r = 4 + Math.pow(rnd(), 0.8) * 40;
      tryAdd(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.7 + rnd() * 0.9);
    }

    const pos = [], col = [], nor = [], idx = [];
    const cBase = new THREE.Color('#5f7d3a'), cTip = new THREE.Color('#b6ca76'), c = new THREE.Color();
    const push = (x, y, z, t) => {
      pos.push(x, y, z); nor.push(0, 1, 0);
      c.copy(cBase).lerp(cTip, t); col.push(c.r, c.g, c.b);
    };
    for (let b = 0; b < 7; b++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 0.1, bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      const f = rnd() * Math.PI * 2, wx = Math.cos(f), wz = Math.sin(f), lx = -wz, lz = wx;
      const h = 0.16 + rnd() * 0.2, w = 0.014 + rnd() * 0.012, lean = 0.03 + rnd() * 0.09;
      const k = pos.length / 3;
      push(bx - wx * w, 0, bz - wz * w, 0);
      push(bx + wx * w, 0, bz + wz * w, 0);
      push(bx - wx * w * 0.7 + lx * lean * 0.35, h * 0.55, bz - wz * w * 0.7 + lz * lean * 0.35, 0.55);
      push(bx + wx * w * 0.7 + lx * lean * 0.35, h * 0.55, bz + wz * w * 0.7 + lz * lean * 0.35, 0.55);
      push(bx + lx * lean, h, bz + lz * lean, 1);
      // Both windings, so every blade keeps its up-facing normal from either side.
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4);
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3);
    }
    const tuftGeo = new THREE.BufferGeometry();
    tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    tuftGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    tuftGeo.setIndex(idx);

    const grass = new THREE.InstancedMesh(tuftGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), tufts.length);
    const straw = new THREE.Color(1.18, 1.06, 0.72), white = new THREE.Color(1, 1, 1);
    const flowerSpots = [];
    tufts.forEach((t, i) => {
      const sy = t.s * (0.8 + rnd() * 0.6);
      _q.setFromAxisAngle(UP, rnd() * 6.28);
      _m.compose(_p.set(t.x, 0, t.z), _q, _s.set(t.s, sy, t.s));
      grass.setMatrixAt(i, _m);
      grass.setColorAt(i, _c.copy(white).lerp(straw, Math.pow(rnd(), 2.2) * 0.8));
      if (rnd() < 0.15) flowerSpots.push({ x: t.x + (rnd() - 0.5) * 0.12, y: 0.16 * sy + 0.06, z: t.z + (rnd() - 0.5) * 0.12 });
    });
    grass.receiveShadow = true;
    group.add(grass);

    const petals = ['#d8432e', '#f2c53d', '#f6f1e6', '#9c86c9', '#f6f1e6', '#f2c53d'];
    const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.032, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), flowerSpots.length);
    flowerSpots.forEach((f, i) => {
      const s = 0.8 + rnd() * 0.7;
      _q.setFromAxisAngle(UP, rnd() * 6.28);
      _m.compose(_p.set(f.x, f.y, f.z), _q, _s.set(s, s * 0.6, s));
      flowers.setMatrixAt(i, _m);
      flowers.setColorAt(i, _c.set(petals[Math.floor(rnd() * petals.length)]));
    });
    flowers.receiveShadow = true;
    group.add(flowers);
  }

  scene.add(group);

  /* fit the sun's shadow frustum around house + garden */
  const S = Math.hypot(frame.size.x / 2 + 8.5, frame.size.z / 2 + 8.5) + 1.5;
  sun.target.position.set(cx, frame.size.y * 0.3, cz);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, S * 3);
  const sc = sun.shadow.camera;
  sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = S * 6;
  sc.updateProjectionMatrix();
  sun.target.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
}

/* ───────────────────────── QA ───────────────────────── */

let qaNext = 0;
function updateQA(now) {
  if (!QA || now < qaNext) return;
  qaNext = now + 400;
  const info = renderer.info;
  const sets = GLB_SETS.map((n) => `${n} ${stats.usedSets.has(n) ? '✓' : '—'}`).join('  ');
  const others = [...stats.materials.keys()].filter((n) => !GLB_SETS.includes(n));
  const total = Object.keys(PBR).length * KINDS.length;
  const lines = [
    stats.glbError ? `GLB：載入失敗（${stats.glbError}）` : `GLB 三角面：${stats.triangles.toLocaleString()}`,
    `GLB 網格／頂點／材質：${stats.meshes}／${stats.vertices.toLocaleString()}／${stats.materials.size}`,
    `GLB 大小／載入：${stats.glbBytes ? (stats.glbBytes / 1048576).toFixed(2) + ' MB' : '—'}／${Math.round(stats.glbMs)} ms`,
    stats.size ? `包圍盒：${stats.size.x.toFixed(2)} × ${stats.size.y.toFixed(2)} × ${stats.size.z.toFixed(2)} m` : '包圍盒：—',
    `PBR 對應：${sets}`,
    `其他材質（保留原色）：${others.length ? others.slice(0, 10).join(', ') + (others.length > 10 ? ` …+${others.length - 10}` : '') : '無'}`,
    `貼圖：${stats.texturesOk}/${total} 成功`,
    `失敗／缺少貼圖：${stats.texturesFailed.length ? stats.texturesFailed.join(', ') : '無'}`,
    `盒狀 UV 回退：${stats.boxUV}${FORCE_BOX_UV ? '（強制）' : ''} · GLB 內嵌貼圖材質：${stats.embeddedTextures}`,
    `全場景：${info.render.calls} draw · ${info.render.triangles.toLocaleString()} tris · ${info.memory.textures} tex`,
    `GLB 版本：${glbUrl.searchParams.get('v')}`,
  ];
  elQA.textContent = lines.join('\n');
}
if (QA) {
  elQA.hidden = false;
  window.__m12qa = stats;
}

/* ───────────────────────── frame loop ───────────────────────── */

function tick(now) {
  requestAnimationFrame(tick);
  controls.update();
  if (tween) {
    stepTween(now);
  } else {
    const t = controls.target;
    if (t.x < frame.panMin.x || t.x > frame.panMax.x || t.y < frame.panMin.y || t.y > frame.panMax.y ||
        t.z < frame.panMin.z || t.z > frame.panMax.z) {
      t.clamp(frame.panMin, frame.panMax);
      dirty = true;
    }
    if (camera.position.y < 0.35) {
      camera.position.y = 0.35;
      camera.lookAt(t);
      dirty = true;
    }
  }
  if (!dirty) return;
  dirty = false;
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  updateQA(now);
}
requestAnimationFrame(tick);

/* ───────────────────────── boot ───────────────────────── */

async function main() {
  setStatus('載入模型與材質…');
  const glbPromise = loadGLB().then((gltf) => ({ gltf }), (error) => ({ error }));
  const [sets, glb] = await Promise.all([loadTextureSets(), glbPromise]);
  texSets = sets;

  if (glb.gltf) {
    const root = glb.gltf.scene;
    root.name = 'corycion-house';
    prepareModel(root);
    const box = new THREE.Box3().setFromObject(root);
    if (box.isEmpty() || !Number.isFinite(box.min.x)) {
      stats.glbError = '模型沒有可顯示的幾何';
      showError('模型是空的', 'corycion-house.glb 已載入，但其中沒有可顯示的網格。');
    } else {
      scene.add(root);
      setFrame(box);
      stats.size = frame.size.clone();
    }
  } else {
    const msg = String(glb.error?.message || glb.error || '未知錯誤').slice(0, 300);
    stats.glbError = msg;
    console.error('[m12] GLB load failed:', glb.error);
    showError('模型載入失敗',
      `./assets/corycion-house.glb\n${msg}` +
      (location.protocol === 'file:' ? '\n請透過本機 HTTP 伺服器開啟此頁。' : '\n請確認檔案已放在 assets 資料夾，且為 meshopt 相容的 GLB。'));
  }

  buildSetting();
  updateLimits();

  if (stats.texturesFailed.length) {
    const names = stats.texturesFailed;
    elWarn.textContent = `${names.length} 張貼圖未載入，已改用純色：${names.slice(0, 6).join('、')}${names.length > 6 ? ' …' : ''}`;
    elWarn.title = names.join('\n');
    elWarn.hidden = false;
    console.warn('[m12] missing textures:', names);
  }

  // Open slightly wide and settle into the sunny three-quarter view.
  const pose = viewPose('quarter');
  if (!REDUCED && !stats.glbError) {
    const off = pose.pos.clone().sub(pose.target).applyAxisAngle(UP, deg(9)).multiplyScalar(1.16);
    setPose({ pos: pose.target.clone().add(off), target: pose.target });
    applyView('quarter', { duration: 1700 });
  } else {
    applyView('quarter', { instant: true });
  }

  if (!stats.glbError) clearStatus();
  renderer.shadowMap.needsUpdate = true;
  invalidate();
}

main().catch((err) => {
  console.error('[m12] viewer failed:', err);
  showError('檢視器發生錯誤', String(err?.message || err).slice(0, 400));
});
