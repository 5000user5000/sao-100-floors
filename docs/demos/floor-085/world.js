// 第 85 層試玩：地形、城鎮、五個野外區、石窟、第三人稱移動、小地圖與傳送；第三階段加入戰鬥、劇情與配樂
import * as T from '../floor-041/three.module.min.js';
import { NODES, ZONE_RADIUS, heightAt, nearestNode, walkable, WATER_LEVEL } from './data.js';
import { CAVE_BOX, buildTerrain, buildRoute, buildMist, buildLanternFlowers } from './nature.js';
import { loadEnv, terrainMaterial, worldMaterial, addCameraCut, cutUniforms, Trees, Grass, buildProps, buildTunnel, buildWater, skyTexture, buildMountains, LampLights } from './dress.js';
import { glowTexture } from './kit.js';
import { buildPlazaDress, buildStreetDress, buildHallDress, buildGrottoDress, buildShroudDress, buildGodRays } from './set-pieces.js';
import { buildTown, buildZones, buildCave } from './places.js';
import { Hud, joystick } from './hud.js';
import { Collider } from './collide.js';
import { Kit } from './kit.js';
import { loadModels, placeBuildings, Foes, Boss } from './models.js';
import { Quest } from './quest.js';
import { Fight } from './fight.js';
import { Story } from './story.js';
import { Music, zoneTrack } from './audio.js';

const params = new URLSearchParams(location.search);
const touch = matchMedia('(pointer: coarse)').matches;
const lowSpec = touch || params.has('low');

const renderer = new T.WebGLRenderer({ antialias: !lowSpec, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowSpec ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = !lowSpec;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.getElementById('stage').appendChild(renderer.domElement);

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 700);
const FAR = lowSpec ? 300 : 430;
scene.fog = new T.Fog('#cfe2ee', 110, FAR);

const hemi = new T.HemisphereLight('#d8ecff', '#6e7a40', 1.25);
const sun = new T.DirectionalLight('#ffeccc', 2.9);
const fogShroud = new T.Color('#8a9cad');
const SUN_DIR = new T.Vector3(-0.45, 0.75, 0.3).normalize();
sun.position.copy(SUN_DIR).multiplyScalar(300);
if (!lowSpec) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 300 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
}
scene.add(hemi, sun, sun.target);

// 天空穹頂（頂點色漸層）
const skyGeo = new T.SphereGeometry(650, 24, 12);
const skyTex = { day: skyTexture(false), night: skyTexture(true) };
const skyMat = new T.MeshBasicMaterial({ map: skyTex.day, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false });
const sky = new T.Mesh(skyGeo, skyMat);
sky.renderOrder = -2;
const mountains = buildMountains();
scene.add(sky, mountains);
const moon = new T.Mesh(new T.CircleGeometry(16, 20), new T.MeshBasicMaterial({ color: '#fdf6dc', fog: false }));
scene.add(moon);

// 場景
const t0 = performance.now();
const env = await loadEnv(lowSpec);
const terrain = buildTerrain(lowSpec, terrainMaterial(env.ground));
const water = buildWater(lowSpec);
scene.add(terrain, buildRoute(env.ground, lowSpec), water);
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
const props = buildProps(scene, env, collider, lowSpec);
const tunnel = buildTunnel(scene, env, collider);
const trees = new Trees(scene, env, lowSpec, collider);
const forest = { total: trees.total };
const grass = new Grass(scene, env, lowSpec, collider);
const lamps = new LampLights(scene, [...props.lights, ...tunnel.lights], glowTexture());
// 各區重點場景（依距離整組顯示）
const pieces = [
  { at: [0, 0], r: 260, list: [...buildPlazaDress(scene, env, lowSpec), ...buildStreetDress(scene, env, lowSpec)] },
  { at: [NODES[1].x, NODES[1].y], r: 260, list: buildShroudDress(scene, trees) },
];
const hallSet = buildHallDress(scene, env, lowSpec, collider);
const grottoSet = buildGrottoDress(scene, env, lowSpec);
pieces.push({ at: [NODES[8].x, NODES[8].y], r: 200, list: hallSet.meshes }, { at: [NODES[6].x, NODES[6].y], r: lowSpec ? 110 : 220, list: grottoSet.meshes });
const rays = buildGodRays(scene);
for (const b of blds.placed) b.g.traverse((o) => { if (o.isMesh) { o.castShadow = !lowSpec; o.receiveShadow = true; } });
// 石廳：周邊淡綠水晶燈（發光柱＋光暈）
{
  const h9 = NODES[8], hh = heightAt(h9.x, h9.y), g = new T.OctahedronGeometry(1, 0);
  const cm = new T.MeshLambertMaterial({ color: '#7fe8c8', emissive: '#2fbf9a', emissiveIntensity: 0.9, transparent: true, opacity: 0.9 });
  const im = new T.InstancedMesh(g, cm, 8), m4 = new T.Matrix4(), q = new T.Quaternion(), pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, x = h9.x + Math.cos(a) * 30, y = h9.y + Math.sin(a) * 30;
    im.setMatrixAt(i, m4.compose(new T.Vector3(x, hh + 3.2, -y), q.identity(), new T.Vector3(0.9, 3.2, 0.9)));
    collider.addCircle(x, y, 0.8, 'crystal'); pts.push(new T.Vector3(x, hh + 3.5, -y));
  }
  im.name = 'hall-crystals'; scene.add(im);
  const halo = new T.Points(new T.BufferGeometry().setFromPoints(pts), new T.PointsMaterial({ size: 9, map: glowTexture(), color: '#7fffd8', transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
  halo.name = 'hall-crystal-halos'; scene.add(halo);
}
const mist = buildMist(scene);
const flowers = buildLanternFlowers(scene, lowSpec);
const zones = buildZones(scene, collider);
const cave = buildCave(scene, collider, env.ground);
const foes = new Foes(scene, gl, collider, lowSpec);
const boss = new Boss(scene, gl, collider);
const buildMs = performance.now() - t0;

// 玩家：簡化人形（黑色長外套＋背劍）
const player = new T.Group();
{
  // 身體各部位合併為單一頂點色網格（省繪製呼叫）
  const kit = new Kit();
  kit.add(new T.CapsuleGeometry(0.34, 0.9, 4, 8), '#23262e', 0, 0.95, 0);
  kit.add(new T.SphereGeometry(0.24, 12, 8), '#f0d2b8', 0, 1.75, 0);
  kit.add(new T.SphereGeometry(0.26, 12, 8, 0, 6.3, 0, 1.7), '#1b1b22', 0, 1.8, 0);
  kit.add(new T.ConeGeometry(0.46, 0.7, 8, 1, true), '#23262e', 0, 0.55, 0);
  const body = kit.mesh(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  // 劍掛在右肩樞紐，揮劍時轉動樞紐；rig 供迴旋與翻滾
  const sword = new T.Mesh(new T.BoxGeometry(0.06, 1.1, 0.14), new T.MeshLambertMaterial({ color: '#cfd8e6' }));
  sword.position.set(0, 0.62, 0);
  const pivot = new T.Group(); pivot.position.set(0.36, 1.3, 0.1); pivot.add(sword);
  const rig = new T.Group(); rig.add(body, pivot);
  player.add(rig); player.userData.pivot = pivot; player.userData.rig = rig;
}
scene.add(player);

const state = { x: 0, y: 14, yaw: Math.PI, camYaw: Math.PI, pitch: 0.32, dist: 9, night: false, lastNode: 'nidrat' };
const keys = new Set();
const hud = new Hud({ onTravel: (n) => travel(n) });

const quest = new Quest(window.localStorage);
const music = new Music(document.getElementById('mutebtn'));
const ok = (x, y) => walkable(x, y) && !collider.blocked(x, y, 0.4);
function tryMove(nx, ny) {
  if (ok(nx, ny)) { state.x = nx; state.y = ny; }
  else if (ok(nx, state.y)) state.x = nx;
  else if (ok(state.x, ny)) state.y = ny;
}
const fight = new Fight({ scene, camera, foes, boss, player, state, hud, music, quest, lowSpec, tryMove,
  onRespawn: () => { const n = NODES.find((m) => m.id === (state.lastNode === 'hall' ? 'sluice' : state.lastNode)) || NODES[0]; travel(n); hud.flash(`在 ${n.short} 重新站起`); },
  onBossDefeated: () => { hud.discovered.add('hall'); } });
if (quest.flag('flag_f085_trihead_defeated')) fight.setDefeated();
const story = new Story({ scene, quest, hud, collider, state, lowSpec, onTravel: (id) => travel(NODES.find((n) => n.id === id)), fight });
await story.loadNpcs();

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
    skyMat.map = skyTex.night; mountains.children.forEach((m, i) => m.material.color.set(i ? '#0e1c33' : '#18294a')); scene.fog.color.set('#132845'); scene.fog.near = 30; scene.fog.far = FAR * 0.7;
    hemi.color.set('#7f98dc'); hemi.groundColor.set('#1d3548'); hemi.intensity = 1.0; sun.color.set('#9fb8ff'); sun.intensity = 0.45;
    flowers.halos.material.opacity = 0.85; flowers.halos.material.size = 3.0; flowers.reflect.material.opacity = 0.6; mist.lakeMat.opacity = 0.3;
  } else {
    skyMat.map = skyTex.day; mountains.children.forEach((m, i) => m.material.color.set(i ? '#6f97a8' : '#8fb0c8')); scene.fog.color.set('#cfe2ee'); scene.fog.near = 110; scene.fog.far = FAR;
    hemi.color.set('#d8ecff'); hemi.groundColor.set('#6e7a40'); hemi.intensity = 1.25; sun.color.set('#ffeccc'); sun.intensity = 2.9;
    flowers.halos.material.opacity = 0.2; flowers.halos.material.size = 1.4; flowers.reflect.material.opacity = 0; mist.lakeMat.opacity = 0.12;
  }
  moon.visible = on;
  water.userData.uni.uNight.value = on ? 1 : 0; water.userData.uni.uSky.value.set(on ? '#1d3b66' : '#bfe0f2');
  lamps.night = on;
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
  if (e.code === 'KeyH') {
    // 除錯：交戰中直接破壞右頭；未交戰時只切換顯示
    if (fight.tri.engaged && !fight.tri.dead && !fight.tri.heads.R.broken) fight.bossResult(fight.tri.damage(fight.tri.heads.R.hp / 1.2 + 1, 'R'));
    else hud.flash(boss.toggleRightHead() ? '右頭重生（RegrowRight）' : '右頭已斷（除錯：H）');
  }
  if (e.repeat) return;
  if (story.open) {
    if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') story.next();
    if (e.code === 'Escape') story.skip();
    const d = /^Digit([1-9])$/.exec(e.code); if (d && story.choice) story.pick(+d[1] - 1);
    return;
  }
  if (e.code === 'KeyE') story.interact();
  if (e.code === 'KeyJ') fight.attack();
  if (e.code === 'KeyK') fight.skill('arc');
  if (e.code === 'KeyL') fight.skill('leap');
  if (e.code === 'Space') { fight.dodge(moveAngle()); e.preventDefault(); }
  if (e.code === 'KeyQ') fight.guard(true);
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyQ') fight.guard(false); });
addEventListener('blur', () => { keys.clear(); fight.guard(false); });
// 觸控動作鍵
const tap = (id, fn) => document.getElementById(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
tap('b-attack', () => fight.attack());
tap('b-arc', () => fight.skill('arc'));
tap('b-leap', () => fight.skill('leap'));
tap('b-dodge', () => fight.dodge(moveAngle()));
tap('b-use', () => story.interact());
tap('b-guard', () => fight.guard(true));
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) document.getElementById('b-guard').addEventListener(ev, () => fight.guard(false));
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
function inputVec() {
  let fx = 0, fy = 0;
  if (hud.open || story.open) return [0, 0];
  if (keys.has('KeyW') || keys.has('ArrowUp')) fy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fy -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
  return [fx + stick.x, fy - stick.y];
}
function moveAngle() { const [fx, fy] = inputVec(); return Math.hypot(fx, fy) > 0.08 ? state.camYaw + Math.atan2(fx, fy) : undefined; }
let fpsAcc = 0, fpsN = 0;
const fpsEl = document.getElementById('fps');
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  // 移動（相對鏡頭方向）
  const [fx, fy] = inputVec();
  const mm = fight.moveMul();
  const mag = Math.min(1, Math.hypot(fx, fy)) * (mm > 0 ? 1 : 0);
  if (mag > 0.08) {
    const run = (keys.has('ShiftLeft') || keys.has('ShiftRight') || runToggle) && !fight.tri.engaged;
    const speed = (run ? 18 : 7) * mag * mm;
    const dir = state.camYaw + Math.atan2(fx, fy);
    tryMove(state.x + Math.sin(dir) * speed * dt, state.y + Math.cos(dir) * speed * dt);
    if (!fight.busy && !fight.pc.guarding) {
    let dyaw = dir - state.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    state.yaw += dyaw * Math.min(1, dt * 12);
    }
  }
  fight.update(dt, t);
  story.update(dt, t);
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
  // 岩洞內：鏡頭壓在洞頂下並拉近
  const inTunnel = tunnel.inside(state.x, state.y);
  if (inTunnel) {
    const roof = heightAt(state.x, state.y) + 4.2;
    if (ch > roof) { const k = Math.max(0.3, (roof - ph - 1.6) / Math.max(0.1, ch - ph - 1.6)); cx = state.x + (cx - state.x) * k; cy = state.y + (cy - state.y) * k; ch = roof; }
  }
  camera.position.set(cx, ch, -cy);
  camera.lookAt(state.x, ph + 1.5, -state.y);
  sky.position.copy(camera.position); mountains.position.set(camera.position.x, 0, camera.position.z);
  sun.position.set(state.x + SUN_DIR.x * 150, ph + SUN_DIR.y * 150, -state.y + SUN_DIR.z * 150); sun.target.position.set(state.x, ph, -state.y);
  cutUniforms.uCam.value.copy(camera.position); cutUniforms.uPly.value.set(state.x, ph + 1.2, -state.y);
  cutUniforms.uCut.value = inTunnel || Math.hypot(state.x - NODES[8].x, state.y - NODES[8].y) < 40 ? 1 : 0;
  moon.position.set(camera.position.x + 240, camera.position.y + 320, camera.position.z - 420); moon.lookAt(camera.position);
  // 森林分塊與石窟細網格距離剔除
  { const pc = terrain.children[0]; pc.geometry.boundingSphere || pc.geometry.computeBoundingSphere(); const bs = pc.geometry.boundingSphere; pc.visible = bs.center.distanceTo(camera.position) - bs.radius < scene.fog.far; }
  for (const b of blds.placed) b.g.visible = Math.hypot(b.x - camera.position.x, -b.y - camera.position.z) < scene.fog.far + 15;
  trees.update(camera, scene.fog.far);
  for (const sp of mist.group.children) sp.visible = sp.position.distanceTo(camera.position) < scene.fog.far * 0.9;
  grass.update(camera.position, t);
  water.userData.uni.uTime.value = t;
  for (const p of pieces) { const on = Math.hypot(state.x - p.at[0], state.y - p.at[1]) < p.r; for (const m of p.list) m.visible = on; }
  grottoSet.falls.material.map.offset.y = (t * 0.9) % 1;
  hallSet.ring.material.opacity = 0.6 + Math.sin(t * 1.6) * 0.15;
  rays.visible = !state.night;
  lamps.update(player.position);
  for (const m of tunnel.meshes) m.visible = m.boundingSphere.center.distanceTo(camera.position) < (lowSpec ? 70 : 110);
  water.visible = Math.hypot(camera.position.x - 160, -camera.position.z - 780) < scene.fog.far + 260;
  for (const m of props.meshes) { m.boundingSphere || m.computeBoundingSphere(); m.visible = m.boundingSphere.center.distanceTo(camera.position) - m.boundingSphere.radius < (lowSpec ? 90 : 160); }
  // 動態：光幕、漩渦、白沫、燈花呼吸
  if (blds.portal) blds.portal.material.opacity = 0.6 + Math.sin(t * 2) * 0.15;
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
  if (state.night) flowers.halos.material.size = 2.8 + Math.sin(t * 1.5) * 0.4;
  // 區域判定與發現
  const { node, dist } = nearestNode(state.x, state.y);
  const inZone = dist < ZONE_RADIUS;
  // 霧林道：白天壓低能見度、偏藍灰霧與減光
  if (!state.night) {
    const sh = NODES[1], w = Math.max(0, Math.min(1, (170 - Math.hypot(state.x - sh.x, state.y - sh.y)) / 90));
    scene.fog.color.set('#cfe2ee').lerp(fogShroud, w); scene.fog.near = 110 - 98 * w; scene.fog.far = FAR - (FAR - 140) * w;
    hemi.intensity = 1.25 - 0.45 * w; sun.intensity = 2.9 - 1.7 * w;
  }
  if (dist < 40 && hud.discover(node.id) && hud.open) hud.drawBig();
  if (dist < 40) state.lastNode = node.id;
  music.update(dt);
  if (!(fight.tri.engaged && !fight.tri.dead)) music.play(zoneTrack(node.id));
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
  scene, renderer, state, place: (x, y, yaw) => { state.x = x; state.y = y; state.yaw = state.camYaw = yaw; },
  travel: (id) => travel(NODES.find((n) => n.id === id || n.n === id)), setNight, hud,
  collider, foes, boss, blds, fight, story, quest, music,
  blocked: (x, y) => collider.blocked(x, y, 0.4),
  perf: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, trees: forest.total, flowers: flowers.count, foes: foes.list.length, buildings: blds.placed.length, colliders: collider.count, buildMs: Math.round(buildMs) }),
  ready: true,
};
