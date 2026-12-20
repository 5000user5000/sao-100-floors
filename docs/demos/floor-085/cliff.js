// 第六階段美術：崖壁石窟套件（models/cliff，Blender 產生）——石窟入口峽谷與圓形石廳。
// 崖壁以 P_port 首尾相接沿曲線排列；同型零件合併為 InstancedMesh（每種材質一次繪製）。手機改用 _low。
import * as T from '../floor-041/three.module.min.js';
import { GLTFLoader } from '../floor-010/vendor/loaders/GLTFLoader.js';
import { NODES, heightAt, rng } from './data.js';
import { Kit } from './kit.js';
import { mergeGeometries } from '../floor-010/vendor/utils/BufferGeometryUtils.js';

const node = (id) => NODES.find((n) => n.id === id);
const PARTS = ['cliff_straight', 'cliff_tall', 'cliff_mossy', 'cliff_low', 'grotto_steps', 'falls_veil', 'falls_thin', 'falls_steps',
  'hall_dome', 'stalactites', 'crystal_pillar', 'crystal_ground', 'crystal_wall'];

// 岩層彩度過高：貼圖取樣後往灰階拉回，並略偏冷
function desaturate(m, keep) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include map_fragment', `#include map_fragment
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, ${keep.toFixed(2)}) * vec3(0.96, 0.98, 1.0);`);
  };
  m.customProgramCacheKey = () => `desat${keep}`;
  return m;
}

// glb 標準材質 → Lambert（與場景其他物件一致、較省）；發光材質提高強度供泛光抓取
function convert(src, cache) {
  if (cache.has(src.name)) return cache.get(src.name);
  const glow = src.emissive && src.emissive.getHex() && !src.transparent;
  const m = new T.MeshLambertMaterial({
    name: src.name, map: src.map, color: src.color, transparent: src.transparent, alphaTest: src.alphaTest,
    side: src.transparent || src.alphaTest ? T.DoubleSide : T.FrontSide, depthWrite: !src.transparent,
    emissive: src.emissive, emissiveMap: src.emissiveMap, emissiveIntensity: glow ? 4.5 : src.emissiveIntensity,
  });
  if (/strata|moss|main/.test(src.name)) desaturate(m, /strata/.test(src.name) ? 0.5 : 0.75);
  if (/strata/.test(src.name)) {
    // 岩層斜傾：以世界座標剪切 v（相鄰片在接縫處同一世界點偏移相同，岩層連續不斷）
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      prev(s);
      s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      #ifdef USE_MAP
      { vec4 wp = modelMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING
        wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #endif
        vMapUv.y += dot(wp.xz, vec2(0.021, 0.013)); }
      #endif`);
    };
    m.customProgramCacheKey = () => 'desat-strata-shear';
  }
  if (/falls|water/.test(src.name) && m.map) { m.map = m.map.clone(); m.map.wrapT = T.RepeatWrapping; m.map.needsUpdate = true; m.userData.scroll = true; }
  cache.set(src.name, m);
  return m;
}

export async function loadCliffKit(lowSpec) {
  const loader = new GLTFLoader(), suf = lowSpec ? '_low' : '', kit = {}, cache = new Map();
  await Promise.all(PARTS.map(async (p) => {
    const g = await loader.loadAsync(`./models/cliff/${p}${suf}.glb`);
    g.scene.updateMatrixWorld(true);
    const subs = [];
    g.scene.traverse((o) => {
      if (!o.isMesh || o.name.startsWith('COL_')) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      subs.push({ geo, mat: convert(o.material, cache) });
    });
    kit[p] = subs;
  }));
  kit.materials = [...cache.values()];
  return kit;
}

// 收集擺位，最後每種零件每個子網格一個 InstancedMesh
class Placer {
  constructor(kit) { this.kit = kit; this.list = new Map(); }
  add(part, x, y, h, ry, s = 1, sy = s) {
    const m = new T.Matrix4().compose(new T.Vector3(x, h, -y), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, sy, s));
    if (!this.list.has(part)) this.list.set(part, []);
    this.list.get(part).push(m);
  }
  build(scene, tag, { shadow = false } = {}) {
    const out = [];
    for (const [part, ms] of this.list) for (const { geo, mat } of this.kit[part]) {
      const im = new T.InstancedMesh(geo, mat, ms.length);
      ms.forEach((m, i) => im.setMatrixAt(i, m));
      im.computeBoundingSphere(); im.name = `${tag}-${part}`;
      im.receiveShadow = true; im.castShadow = shadow && !mat.transparent;
      scene.add(im); out.push(im);
    }
    return out;
  }
}

// 崖壁鏈：沿 path(s) 前進，每片從上一片的 P_port_1 接續，朝向下一點（每片轉角不超過約 15°）
function chain(P, path, s0, s1, faceSign, r, { scale = 1.6, types, base, col }) {
  const step = 4 * scale;
  let s = s0, [x, y] = path(s), prev = null, k = 0;
  while (s < s1) {
    let s2 = s, nx, ny;
    do { s2 += 0.5; [nx, ny] = path(s2); } while (Math.hypot(nx - x, ny - y) < step && s2 < s1 + 20);
    let th = Math.atan2(ny - y, nx - x);
    if (prev !== null) { let d = Math.atan2(Math.sin(th - prev), Math.cos(th - prev)); d = Math.max(-0.26, Math.min(0.26, d)); th = prev + d; }
    // 片的正面（局部 +z）在前進方向右側；faceSign=-1 時反向走，讓正面朝路
    const part = types[k++ % types.length], h = base ? base(x, y) : Math.min(heightAt(x, y), heightAt(x + Math.cos(th) * step, y + Math.sin(th) * step)) - 0.6;
    P.add(part, x, y, h, th, scale, scale * (0.9 + r() * 0.25));
    // 碰撞盒：片長 4s、岩體自正面 +1s 往後 3s（正面在前進方向右側）
    if (col) col.addBox(x + Math.cos(th) * 2 * scale - Math.sin(th) * scale, y + Math.sin(th) * 2 * scale + Math.cos(th) * scale, 2 * scale, 2 * scale, th, 'cliff');
    x += Math.cos(th) * step; y += Math.sin(th) * step; prev = th; s = s2;
    void faceSign;
  }
}

// ── 石窟入口峽谷：兩側層岩崖壁、石階、三種瀑布、壁面水晶 ──
export function buildGrottoCliffs(scene, kit, lowSpec, collider) {
  const g7 = node('grotto'), pa = node('passage'), r = rng(1285), P = new Placer(kit);
  const L = Math.hypot(g7.x - pa.x, g7.y - pa.y), ux = (g7.x - pa.x) / L, uy = (g7.y - pa.y) / L, nx = -uy, ny = ux;
  const at = (s, o) => [pa.x + ux * s + nx * o, pa.y + uy * s + ny * o];
  const off = (s, sg) => 5.4 + 1.2 * Math.sin(s * 0.09 + (sg > 0 ? 0 : 2)) + Math.max(0, s - (L - 2)) * 0.8;
  // 崖腳貼齊路面高度（側坡地形埋進岩體後方）
  const road = (x, y) => { const s = (x - pa.x) * ux + (y - pa.y) * uy; return heightAt(pa.x + ux * s, pa.y + uy * s); };
  const base = (x, y) => road(x, y) - 0.8, scale = lowSpec ? 2.4 : 1.6;
  // 手機：只用較省的直段／苔藓段，峽谷也只鋪到中後段
  const types = lowSpec ? ['cliff_straight', 'cliff_mossy', 'cliff_straight', 'cliff_straight'] : ['cliff_tall', 'cliff_straight', 'cliff_mossy', 'cliff_tall', 'cliff_mossy', 'cliff_straight'];
  const k0 = lowSpec ? 0.7 : 0.5;
  // 左側（+n）：往 +u 走，正面朝路；右側（-n）：往 -u 走
  chain(P, (s) => at(L * k0 + s, off(L * k0 + s, 1)), 0, L * (1 - k0) + 8, 1, r, { types, base, scale, col: collider });
  chain(P, (s) => at(L + 8 - s, -off(L + 8 - s, -1)), 0, L * (1 - k0) + 8, -1, r, { types: types.slice(2).concat(types.slice(0, 2)), base, scale, col: collider });
  // 前景矮崖
  for (const [s, sg] of lowSpec ? [] : [[L * 0.62, 1], [L * 0.7, -1]]) { const [x, y] = at(s, sg * 6.4); P.add('cliff_low', x, y, heightAt(x, y) - 0.3, Math.atan2(uy, ux) + (sg > 0 ? 0 : Math.PI), 1.2); }
  // 石階：P_port_0 落在門前 16 公尺處，往門口爬升
  const [sx, sy] = at(L - 23, 0), ry = Math.atan2(-ux, uy);
  P.add('grotto_steps', sx, sy, road(sx, sy) + 0.02, ry, 1.35);
  // 瀑布：貼在崖面（正面朝路）
  const falls = [['falls_veil', L - 20, 1, 1.8], ['falls_thin', L - 11, 1, 1.9], ['falls_thin', L - 26, -1, 1.6], ['falls_steps', L - 15, -1, 1.4]];
  for (const [part, s, sg, sc] of lowSpec ? falls.slice(0, 3) : falls) {
    const o = off(s, sg) - 1.2, [x, y] = at(s, sg * o);
    const face = Math.atan2(-sg * ny, -sg * nx); // 平面朝路方向
    P.add(part, x, y, road(x, y) - 0.2, Math.atan2(Math.cos(face), -Math.sin(face)), sc);
  }
  // 壁面與地面水晶
  for (const [s, sg, part] of ([[L - 9, 1, 'crystal_wall'], [L - 23, -1, 'crystal_wall'], [L - 6, -1, 'crystal_ground'], [L - 18, 1, 'crystal_ground'], [L - 30, -1, 'crystal_ground']]).filter((c) => !lowSpec || c[2] === 'crystal_ground')) {
    const [x, y] = at(s, sg * (off(s, sg) - (part === 'crystal_wall' ? 1.5 : 2.6)));
    const face = Math.atan2(-sg * ny, -sg * nx);
    P.add(part, x, y, road(x, y) + (part === 'crystal_wall' ? 3 : 0), Math.atan2(Math.cos(face), -Math.sin(face)), 0.9);
  }
  const meshes = P.build(scene, 'grotto', { shadow: !lowSpec });
  // 石階側的細流：沿台階斜坡的捲動水帶（共用瀑布水紋材質）
  const wm = kit.materials.find((m) => m.userData.scroll && /falls/.test(m.name)) || kit.materials.find((m) => m.userData.scroll);
  if (wm) {
    const len = 7.8 * 1.35, rise = 1.4 * 1.35, g = new T.PlaneGeometry(1.0, Math.hypot(len, rise), 1, 6);
    g.rotateX(-Math.PI / 2 + Math.atan2(rise, len)); g.translate(2.3 * 1.35, rise / 2 + 0.12, -len / 2 + 0.4);
    const st = new T.Mesh(g, wm); st.position.set(sx, road(sx, sy) + 0.02, -sy); st.rotation.y = ry; st.name = 'grotto-stream'; st.renderOrder = 2;
    scene.add(st); meshes.push(st);
    // pass 12：細流落在台階邊與底部的水花（一組 Points，頂點著色器拋物線彈跳，一次繪製）
    const N = lowSpec ? 18 : 48, pos = new Float32Array(N * 3), seed = new Float32Array(N), rs = rng(77);
    for (let i = 0; i < N; i++) {
      const u = i < N * 0.45 ? 0.98 : rs(), z = 0.4 - len * (1 - u), y = rise * (1 - u) + 0.12 + 0.05;
      pos.set([2.3 * 1.35 + (rs() - 0.5) * 0.8, y, z + (rs() - 0.5) * 0.4], i * 3); seed[i] = rs();
    }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('seed', new T.BufferAttribute(seed, 1));
    const su = { uTime: { value: 0 } };
    const pm = new T.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float seed; uniform float uTime; varying float vA;
        void main(){ float t = fract(uTime * (1.4 + seed) + seed * 7.0); vec3 p = position;
          p.y += 0.55 * t * (1.0 - t) * 4.0 * (0.5 + seed); p.x += (seed - 0.5) * 0.6 * t; p.z += (fract(seed * 13.0) - 0.5) * 0.5 * t;
          vA = 1.0 - t; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (14.0 + 14.0 * seed) * (1.0 - 0.4 * t) * 60.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard; gl_FragColor = vec4(vec3(1.6, 1.8, 2.0) * vA, vA * (1.0 - d * 4.0)); }` });
    const sp = new T.Points(pg, pm); sp.name = 'grotto-splash'; sp.frustumCulled = false; sp.renderOrder = 3;
    sp.onBeforeRender = () => { su.uTime.value = performance.now() / 1000; };
    st.add(sp); meshes.push(sp);
  }
  return { meshes, water: meshes.filter((m) => m.material.userData.scroll) };
}

// ── 幻燈湖對岸：低矮層岩崖一列（面向湖畔試玩鏡頭，距離約 230 公尺） ──
export function buildLakeCliffs(scene, kit) {
  const P = new Placer(kit), cx = 140, cy = 790, r = rng(55);
  for (let a = 0.35; a <= 1.45; a += 0.075) {
    const d = 150 + Math.sin(a * 7) * 10, x = cx + Math.sin(a) * d, y = cy + Math.cos(a) * d;
    // 正面朝鏡頭：前進方向為「朝鏡頭方向」轉 +90°
    const fx = cx - x, fy = cy - y, th = Math.atan2(fx, -fy);
    P.add(r() < 0.5 ? 'cliff_straight' : 'cliff_mossy', x, y, -6 + r() * 2, th, 3.2, 1.6 + r() * 0.6);
  }
  return P.build(scene, 'lake-cliff');
}

// ── 圓形石廳：一圈高崖壁、八片圓頂（中央天井）、鐘乳石、水晶柱 ──
export function buildHallCliffs(scene, kit, lowSpec, collider) {
  const h9 = node('hall'), s8 = node('sluice'), hh = heightAt(h9.x, h9.y), r = rng(919), P = new Placer(kit);
  const R = 37, n = lowSpec ? 30 : 38, door = Math.atan2(s8.y - h9.y, s8.x - h9.x);
  // 牆面改為 set-pieces.js 的廢墟拱廊牆（buildHallDress）；這裡只留圓頂、鐘乳石與水晶
  void n; void door;
  const ds = R / 22;
  for (let i = 0; i < 8; i++) P.add('hall_dome', h9.x, h9.y, hh + 2, (i / 8) * Math.PI * 2, ds);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.3, d = 24 + r() * 7;
    P.add('stalactites', h9.x + Math.cos(a) * d, h9.y + Math.sin(a) * d, hh + 2 + 21.5 * ds - (d - 20) * 0.55, r() * 6, 1.6 + r() * 0.8);
  }
  // 水晶柱（取代原本的八面體）：外圈八根
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, x = h9.x + Math.cos(a) * 30, y = h9.y + Math.sin(a) * 30;
    P.add('crystal_pillar', x, y, hh + 0.4, -a, 1.25);
    collider.addCircle(x, y, 1.4, 'pillar'); lights.push(new T.Vector3(x, hh + 4.2, -y));
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.5, x = h9.x + Math.cos(a) * 34.5, y = h9.y + Math.sin(a) * 34.5; P.add('crystal_ground', x, y, hh + 0.3, r() * 6, 1.3); }
  const meshes = P.build(scene, 'hall', { shadow: false });
  // 金色底座：水晶柱下的冠狀台座（圓台＋一圈尖瓣＋綠寶石），合併成一次繪製
  const k = new Kit();
  for (const v of lights) {
    const x = v.x, z = v.z, y = hh + 0.4;
    k.add(new T.CylinderGeometry(1.9, 2.2, 0.9, 12), '#6b5426', x, y + 0.45, z);
    k.add(new T.CylinderGeometry(1.55, 1.75, 1.5, 12), '#c9a24a', x, y + 1.6, z);
    for (let j = 0; j < 8; j++) { const b = (j / 8) * Math.PI * 2; k.add(new T.ConeGeometry(0.42, 1.3, 4), '#e0bb5c', x + Math.cos(b) * 1.5, y + 2.9, z + Math.sin(b) * 1.5, Math.sin(b) * 0.25, 0, -Math.cos(b) * 0.25); }
    k.add(new T.OctahedronGeometry(0.35, 0), '#4fe0c0', x, y + 1.6, z + 1.65);
  }
  const bases = k.mesh(new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: '#ffe2a0' }));
  bases.name = 'hall-crystal-bases'; scene.add(bases); meshes.push(bases);
  // 天井：圓頂頂端的光柱（加色漸層圓錐，交叉數道）
  const top = hh + 2 + 21 * ds, tex = shaftTexture();
  const gs = [];
  const r2 = rng(5);
  for (let i = 0; i < 8; i++) {
    const g = i === 7 ? new T.CylinderGeometry(0.5, 1.3, top - hh, 10, 1, true) : new T.CylinderGeometry(0.7 + r2() * 0.8, 1.8 + r2() * 1.6, top - hh, 10, 1, true);
    g.translate(0, -(top - hh) / 2, 0); g.rotateZ((r2() - 0.5) * 0.35); g.rotateX(0.18 + (r2() - 0.5) * 0.2);
    // 最後一道落在入口側鏡頭與 Boss 之間（圓心往南東 11 公尺）
    const [fx, fy] = i === 7 ? [h9.x + 13 * 0.486 - 6 * 0.874, h9.y - 13 * 0.874 - 6 * 0.486] : [h9.x + Math.cos(i * 0.9 + 2.2) * (9 + r2() * 5), h9.y + Math.sin(i * 0.9 + 2.2) * (9 + r2() * 5)]; // 圍著中央、避開 Boss 本體
    g.translate(fx, top, -fy); gs.push(g);
  }
  const shafts = new T.Mesh(mergeGeometries(gs), new T.MeshBasicMaterial({ map: tex, color: new T.Color('#fff0c8').multiplyScalar(1.8), transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
  shafts.name = 'hall-shafts'; shafts.renderOrder = 3; scene.add(shafts); meshes.push(shafts);
  // 破損列柱：外圈 8 根低多邊形石柱（高度不一）與相鄰柱間的半圓拱（部分斷裂），合併一次繪製
  const ck = new Kit(), cr = rng(77), CR = 34.2, tops = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8 + 0.2, x = h9.x + Math.cos(a) * CR, y = h9.y + Math.sin(a) * CR;
    const ht = i % 3 === 2 ? 4 + cr() * 2 : 9 + cr() * 1.5;
    ck.add(new T.CylinderGeometry(1.3, 1.5, 0.8, 8), '#9a9688', x, hh + 0.4, -y);
    ck.add(new T.CylinderGeometry(0.85, 0.95, ht, 8), '#b3ad9e', x, hh + 0.8 + ht / 2, -y, (cr() - 0.5) * 0.06, 0, (cr() - 0.5) * 0.06);
    if (ht > 8) ck.add(new T.CylinderGeometry(1.25, 0.95, 0.6, 8), '#a49f90', x, hh + 0.8 + ht + 0.3, -y);
    else ck.add(new T.DodecahedronGeometry(0.9, 0), '#8f8b7e', x + 1.6, hh + 0.7, -y + 0.8, cr(), cr(), 0);
    tops.push({ a, x, y, top: ht > 8 ? hh + 0.8 + ht + 0.6 : null });
    collider.addCircle(x, y, 1.2, 'pillar');
  }
  for (let i = 0; i < 8; i++) {
    const p = tops[i], q = tops[(i + 1) % 8]; if (!p.top || !q.top) continue;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, span = Math.hypot(q.x - p.x, q.y - p.y), yaw = Math.atan2(q.y - p.y, q.x - p.x);
    const arc = i % 4 === 1 ? Math.PI * 0.55 : Math.PI; // 每四拱斷一拱
    ck.add(new T.TorusGeometry(span / 2, 0.55, 4, 10, arc), '#b3ad9e', mx, Math.min(p.top, q.top) - 0.2, -my, 0, yaw, 0); // TorusGeometry 在 XY 平面，繞 y 轉到柱間連線
  }
  const cols = ck.mesh(new T.MeshLambertMaterial({ vertexColors: true }));
  cols.name = 'hall-colonnade'; scene.add(cols); meshes.push(cols);
  return { meshes, crystalPts: lights };
}

function shaftTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
  // 上亮下淡：離地 40% 以下已幾乎透明，Boss 不被光柱蓋住
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, 'rgba(255,255,255,0.4)'); g.addColorStop(0.6, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return t;
}
