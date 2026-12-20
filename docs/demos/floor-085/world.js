// 第 85 層 · 第一階段：地形、城鎮、五個野外區、石窟入口與佔位房間、第三人稱移動、小地圖與傳送
import * as T from '../floor-041/three.module.min.js';
import { NODES, ZONE_RADIUS, heightAt, nearestNode, walkable, WATER_LEVEL } from './data.js';
import { CAVE_BOX, buildTerrain, buildRoute, buildLake, buildForest, buildMist, buildLanternFlowers } from './nature.js';
import { buildTown, buildZones, buildCave } from './places.js';
import { Hud, joystick } from './hud.js';
import { Collider } from './collide.js';
import { loadModels, placeBuildings, Foes, Boss } from './models.js';

const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches;
const lowSpec = touch || params.has('low');

const renderer = new T.WebGLRenderer({ antialias: !lowSpec, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowSpec ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace;
document.getElementById('stage').appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 700);
const FAR = lowSpec ? 300 : 430;
scene.fog = new T.Fog('#bcd6e6', 90, FAR);

const hemi = new T.HemisphereLight('#dff1ff', '#5a6e3a', 1.4);
const sun = new T.DirectionalLight('#fff2d8', 2.2);
sun.position.set(-300, 500, 200);
scene.add(hemi, sun);

// 天空穹頂（頂點色漸層）
const skyGeo = new T.SphereGeometry(650, 24, 12);
const skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false });
const sky = new T.Mesh(skyGeo, skyMat);
function paintSky(top, horizon) {
  const a = new T.Color(top), b = new T.Color(horizon), c = new T.Color(), p = skyGeo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { c.copy(b).lerp(a, Math.max(0, p.getY(i) / 650) ** 0.6); col.set([c.r, c.g, c.b], i * 3); }
  skyGeo.setAttribute('color', new T.BufferAttribute(col, 3));
}
scene.add(sky);
const moon = new T.Mesh(new T.CircleGeometry(16, 20), new T.MeshBasicMaterial({ color: '#fdf6dc', fog: false }));
scene.add(moon);

// 場景
const t0 = performance.now();
const terrain = buildTerrain(lowSpec);
scene.add(terrain, buildRoute(), buildLake());
// 鏡頭不得低於網格三角面：取所在格四角的最高點
function meshTop(x, y) {
  const B = CAVE_BOX, fine = x > B.x0 + 14 && x < B.x1 - 14 && y > B.y0 + 14 && y < B.y1 - 14;
  const st = fine ? terrain.userData.fine : terrain.userData.step, [ox, oy] = fine ? [B.x0, B.y0] : terrain.userData.origin;
  const i = Math.floor((x - ox) / st), j = Math.floor((y - oy) / st);
  let h = heightAt(x, y);
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) h = Math.max(h, heightAt(ox + (i + a) * st, oy + (j + b) * st));
  return h;
}
// glb 建築先擺放，森林再避開建築並登記樹幹碰撞
const loadEl = document.getElementById('loading');
const gl = await loadModels(lowSpec, (a, b) => { loadEl.textContent = `載入模型 ${a}/${b}…`; });
const collider = new Collider();
const town = buildTown(scene);
const blds = placeBuildings(scene, gl, collider);
const forest = buildForest(scene, lowSpec, collider);
const mist = buildMist(scene);
const flowers = buildLanternFlowers(scene, lowSpec);
const zones = buildZones(scene, collider);
const cave = buildCave(scene, collider);
const foes = new Foes(scene, gl, collider, lowSpec);
const boss = new Boss(scene, gl, collider);
const buildMs = performance.now() - t0;

// 玩家：簡化人形（黑色長外套＋背劍）
const player = new T.Group();
{
  const coat = new T.MeshLambertMaterial({ color: '#23262e' }), skin = new T.MeshLambertMaterial({ color: '#f0d2b8' }), hair = new T.MeshLambertMaterial({ color: '#1b1b22' });
  const body = new T.Mesh(new T.CapsuleGeometry(0.34, 0.9, 4, 8), coat); body.position.y = 0.95;
  const head = new T.Mesh(new T.SphereGeometry(0.24, 12, 8), skin); head.position.y = 1.75;
  const hairM = new T.Mesh(new T.SphereGeometry(0.26, 12, 8, 0, 6.3, 0, 1.7), hair); hairM.position.y = 1.8;
  const sword = new T.Mesh(new T.BoxGeometry(0.06, 1.1, 0.14), new T.MeshLambertMaterial({ color: '#9aa4b4' }));
  sword.position.set(0.12, 1.25, 0.3); sword.rotation.z = 0.5;
  const skirt = new T.Mesh(new T.ConeGeometry(0.46, 0.7, 8, 1, true), coat); skirt.position.y = 0.55;
  player.add(body, head, hairM, sword, skirt);
}
scene.add(player);

const state = { x: 0, y: 14, yaw: Math.PI, camYaw: Math.PI, pitch: 0.32, dist: 9, night: false };
const keys = new Set();
const hud = new Hud({ onTravel: (n) => travel(n) });

function travel(n) {
  const off = n.id === 'nidrat' ? 14 : n.id === 'hall' ? 18 : 6;
  // 落點：節點往路線來向退一些
  const i = NODES.indexOf(n), prev = NODES[Math.max(0, i - 1)];
  const dx = n.x - prev.x, dy = n.y - prev.y, L = Math.hypot(dx, dy) || 1;
  state.x = n.x - (i ? dx / L : 0) * off; state.y = n.y - (i ? dy / L : -1) * off;
  state.yaw = state.camYaw = i ? Math.atan2(dx, dy) : Math.PI;
  hud.flash(`傳送至　${n.name}`);
}

const start = params.get('node');
if (params.has('all')) NODES.forEach((n) => hud.discovered.add(n.id));
if (start) { const n = NODES.find((m) => m.id === start || String(m.n) === start); if (n) { hud.discovered.add(n.id); travel(n); } }

// 日夜
function setNight(on) {
  state.night = on;
  document.body.classList.toggle('night', on);
  document.getElementById('nightbtn').setAttribute('aria-pressed', String(on));
  if (on) {
    paintSky('#06102a', '#1d3b66'); scene.fog.color.set('#132845'); scene.fog.near = 30; scene.fog.far = FAR * 0.7;
    hemi.color.set('#6f86c8'); hemi.groundColor.set('#10202a'); hemi.intensity = 0.55; sun.color.set('#9fb8ff'); sun.intensity = 0.45;
    flowers.halos.material.opacity = 1; flowers.halos.material.size = 3.6; mist.lakeMat.opacity = 0.3;
  } else {
    paintSky('#4f9fe0', '#d8ecf6'); scene.fog.color.set('#bcd6e6'); scene.fog.near = 80; scene.fog.far = FAR;
    hemi.color.set('#dff1ff'); hemi.groundColor.set('#5a6e3a'); hemi.intensity = 1.4; sun.color.set('#fff2d8'); sun.intensity = 2.2;
    flowers.halos.material.opacity = 0.25; flowers.halos.material.size = 1.6; mist.lakeMat.opacity = 0.12;
  }
  moon.visible = on;
}
setNight(params.get('night') === '1');
document.getElementById('nightbtn').onclick = () => setNight(!state.night);

// 輸入
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys.add(e.code);
  if (e.code === 'KeyM') hud.toggleMap();
  if (e.code === 'KeyN') setNight(!state.night);
  if (e.code === 'Escape') hud.toggleMap(false);
  if (e.code === 'KeyH') hud.flash(boss.toggleRightHead() ? '右頭重生（RegrowRight）' : '右頭已斷（除錯：H）');
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const stick = joystick(document.getElementById('joy'), document.querySelector('#joy i'));
let runToggle = false;
document.getElementById('runbtn').onclick = (e) => { runToggle = !runToggle; e.currentTarget.setAttribute('aria-pressed', String(runToggle)); };

// 拖曳轉視角、滾輪／雙指縮放
const drags = new Map();
const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  const d = drags.get(e.pointerId); if (!d) return;
  if (drags.size === 2) {
    const [a, b] = [...drags.values()]; const before = Math.hypot(a.x - b.x, a.y - b.y);
    d.x = e.clientX; d.y = e.clientY; const after = Math.hypot(a.x - b.x, a.y - b.y);
    state.dist = T.MathUtils.clamp(state.dist * before / (after || 1), 3.5, 40); return;
  }
  state.camYaw += (e.clientX - d.x) * 0.006; state.pitch = T.MathUtils.clamp(state.pitch + (e.clientY - d.y) * 0.004, -0.15, 1.3);
  d.x = e.clientX; d.y = e.clientY;
});
const up = (e) => drags.delete(e.pointerId);
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', (e) => { state.dist = T.MathUtils.clamp(state.dist * (1 + Math.sign(e.deltaY) * 0.1), 3.5, 60); e.preventDefault(); }, { passive: false });

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// 主迴圈
const clock = new T.Clock();
const m4 = new T.Matrix4(), v3 = new T.Vector3();
let fpsAcc = 0, fpsN = 0;
const fpsEl = document.getElementById('fps');
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  // 移動（相對鏡頭方向）
  let fx = 0, fy = 0;
  if (!hud.open) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) fy += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fy -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    fx += stick.x; fy -= stick.y;
  }
  const mag = Math.min(1, Math.hypot(fx, fy));
  if (mag > 0.08) {
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runToggle;
    const speed = (run ? 18 : 7) * mag;
    const dir = state.camYaw + Math.atan2(fx, fy);
    const nx = state.x + Math.sin(dir) * speed * dt, ny = state.y + Math.cos(dir) * speed * dt;
    const ok = (x, y) => walkable(x, y) && !collider.blocked(x, y, 0.4);
    if (ok(nx, ny)) { state.x = nx; state.y = ny; }
    else if (ok(nx, state.y)) state.x = nx;
    else if (ok(state.x, ny)) state.y = ny;
    let dyaw = dir - state.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    state.yaw += dyaw * Math.min(1, dt * 12);
  }
  const gh = heightAt(state.x, state.y);
  const ph = Math.max(gh, WATER_LEVEL - 0.6);
  player.position.set(state.x, ph + (mag > 0.08 ? Math.abs(Math.sin(t * 10)) * 0.06 : 0), -state.y);
  player.rotation.y = -state.yaw;
  // 鏡頭
  // 鏡頭被地形擋住時往角色拉近（谷道、岩壁）
  let cx, cy, ch;
  for (let d = state.dist; ; d -= 0.75) {
    const cd = d * Math.cos(state.pitch);
    cx = state.x - Math.sin(state.camYaw) * cd; cy = state.y - Math.cos(state.camYaw) * cd;
    ch = ph + 1.6 + d * Math.sin(state.pitch);
    if (d <= 2.5 || meshTop(cx, cy) + 0.8 < ch) break;
  }
  ch = Math.max(ch, meshTop(cx, cy) + 0.8);
  camera.position.set(cx, ch, -cy);
  camera.lookAt(state.x, ph + 1.5, -state.y);
  sky.position.copy(camera.position);
  moon.position.set(camera.position.x + 240, camera.position.y + 320, camera.position.z - 420); moon.lookAt(camera.position);
  // 森林分塊與石窟細網格距離剔除
  { const pc = terrain.children[0]; pc.geometry.boundingSphere || pc.geometry.computeBoundingSphere(); const bs = pc.geometry.boundingSphere; pc.visible = bs.center.distanceTo(camera.position) - bs.radius < scene.fog.far; }
  for (const b of blds.placed) b.g.visible = Math.hypot(b.x - camera.position.x, -b.y - camera.position.z) < scene.fog.far + 15;
  for (const c of forest.chunks) c.visible = c.boundingSphere.center.distanceTo(camera.position) - c.boundingSphere.radius < scene.fog.far;
  // 動態：光幕、漩渦、白沫、燈花呼吸
  if (blds.portal) blds.portal.material.opacity = 0.6 + Math.sin(t * 2) * 0.15;
  foes.update(dt, state.x, state.y, camera.position);
  boss.update(dt, state.x, state.y, camera.position);
  cave.swirl.rotation.y = -t * 0.8;
  zones.troughs.forEach((tr, k) => {
    for (let i = 0; i < 12; i++) {
      let u = ((t * 0.08 + i / 12) % 1), y;
      if (tr.dir === 'loop') { const a = u * Math.PI * 2; y = tr.y1 - 30 + Math.sin(a) * 10; v3.set(tr.x + Math.cos(a) * 0.8, tr.h, -y); }
      else { y = tr.y1 - u * (tr.y1 - tr.y0); v3.set(tr.x + Math.sin(u * 30) * 0.5, tr.h, -y); }
      m4.makeTranslation(v3.x, v3.y, v3.z); zones.foam.setMatrixAt(k * 12 + i, m4);
    }
  });
  zones.foam.instanceMatrix.needsUpdate = true;
  if (state.night) flowers.halos.material.size = 3.4 + Math.sin(t * 1.5) * 0.5;
  // 區域判定與發現
  const { node, dist } = nearestNode(state.x, state.y);
  const inZone = dist < ZONE_RADIUS;
  if (dist < 40 && hud.discover(node.id) && hud.open) hud.drawBig();
  hud.update(state, state.yaw, node, inZone);
  renderer.render(scene, camera);
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1) { fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} fps · ${renderer.info.render.calls} calls · ${(renderer.info.render.triangles / 1000).toFixed(1)}k tris`; fpsAcc = fpsN = 0; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loadEl.remove();

// 測試與截圖用
window.__f085 = {
  scene, state, place: (x, y, yaw) => { state.x = x; state.y = y; state.yaw = state.camYaw = yaw; },
  travel: (id) => travel(NODES.find((n) => n.id === id || n.n === id)), setNight, hud,
  collider, foes, boss, blds,
  blocked: (x, y) => collider.blocked(x, y, 0.4),
  perf: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, trees: forest.total, flowers: flowers.count, foes: foes.list.length, buildings: blds.placed.length, colliders: collider.count, buildMs: Math.round(buildMs) }),
  ready: true,
};
