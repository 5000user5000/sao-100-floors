// 第 38 層白盒原型（本地，未上架）：讀 map.yaml + 16-bit 高度圖，驗證比例、視線與動線。
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { load as parseYaml } from 'js-yaml';
import { loadPng16 } from './png16.js';
import { v3, buildHeightField, buildTerrainMesh, buildRiver, buildTrees, makeRiverQuery } from './terrain.js';
import { buildBridge, buildClouds, buildAtlas, buildTemples, buildTown, buildPoros, buildGate, buildRoute, buildRim, makeLabel } from './props.js';
import { createWanderer } from './wanderer.js';
import { createControls } from './controls.js';

const $ = (id) => document.getElementById(id);
const setLoading = (t) => { $('loading-text').textContent = t; };

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`讀取 ${url} 失敗（HTTP ${res.status}）`);
  return res.text();
}

async function main() {
  if (location.protocol === 'file:') {
    throw new Error('請用本機伺服器開啟（瀏覽器不允許 file:// 讀取資料檔）：在 docs/ 目錄執行 python -m http.server 8038，再開 http://localhost:8038/demos/floor-038/');
  }
  setLoading('讀取 map.yaml…');
  const map = parseYaml(await fetchText('./map.yaml'));
  const zones = Object.fromEntries(map.zones.map((z) => [z.id, z]));
  setLoading('解碼 16-bit 高度圖…');
  const png = await loadPng16('./heightmap.png');

  setLoading('建立地形…');
  const hf = buildHeightField(png, map);
  const R = map.dimensions.radius_m;

  // ---- renderer / scene
  const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 16000);
  const fogBase = new THREE.Color('#b4c4d2');
  scene.fog = new THREE.FogExp2(fogBase.clone(), 0.00016);

  const sky = new Sky();
  sky.scale.setScalar(450000);
  const su = sky.material.uniforms;
  su.turbidity.value = 3.2; su.rayleigh.value = 1.3; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;
  scene.add(sky);
  const envScene = new THREE.Scene();
  const envSky = new Sky(); envSky.material = sky.material; envSky.scale.setScalar(450000);
  envScene.add(envSky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const sun = new THREE.DirectionalLight('#fff1e0', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 1600 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#c4d6ea', '#5d5240', 0.35);
  scene.add(hemi);
  const sunDir = new THREE.Vector3();

  function setSun(elevDeg) {
    // 太陽方位：南南西（map 座標方向 (-0.6, -0.8)），側光照亮朝西的神殿立面與橋身南側
    const e = THREE.MathUtils.degToRad(elevDeg), c = Math.cos(e);
    sunDir.set(-0.6 * c, Math.sin(e), 0.8 * c).normalize();
    su.sunPosition.value.copy(sunDir);
    const k = THREE.MathUtils.smoothstep(elevDeg, 0, 25);
    sun.color.set('#ffa865').lerp(new THREE.Color('#fff1e0'), k);
    sun.intensity = 0.5 + 2.0 * k;
    hemi.intensity = 0.15 + 0.25 * k;
    scene.fog.color.copy(new THREE.Color('#c99b7c').lerp(fogBase, k)).multiplyScalar(0.55 + 0.45 * k);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.45 + 0.3 * k;
  }

  // ---- world
  setLoading('雕刻路線與河床…');
  const routes = [zones['plateau-descent-trail'], zones['ancient-bridgeside-path']];
  routes.forEach((z) => hf.carveRibbon(z.waypoints, z.width_m / 2));
  const town = buildTown(map, hf); // 先建城鎮以取得洞口凹槽，再挖進高度場
  hf.carveRibbon(town.userData.caveCarve, town.userData.caveHalfWidth);
  hf.carveRiver(makeRiverQuery(map));

  setLoading('建立網格與樹林…');
  scene.add(buildTerrainMesh(hf, map));
  scene.add(buildRiver(map));
  const trees = buildTrees(map, hf);
  scene.add(trees);
  routes.forEach((z) => scene.add(buildRoute(z.waypoints, z.width_m, hf)));
  scene.add(buildRoute(zones['river-giant-stairs'].waypoints.slice(0, 3), 3, hf));

  const bridge = buildBridge(map), gate = buildGate(map);
  const animated = [bridge, gate, town];
  scene.add(buildClouds(map, bridge.userData.cableTops));
  scene.add(bridge, buildAtlas(map), buildTemples(map), town, buildPoros(map, hf), gate, buildRim(map, hf));

  // ---- floating labels (L)
  const labels = new THREE.Group();
  const addLabel = (text, sub, x, y, z) => { const s = makeLabel(text, sub); s.position.copy(v3(x, y, z)); labels.add(s); };
  for (const z of map.zones) {
    if (z.type === 'satellite_temple') addLabel(z.name_zh, `Lv.${z.recommended_level}・${z.difficulty}`, z.center.x, z.center.y, z.top_z + 25);
  }
  const lbl = (id, sub, dz) => { const z = zones[id]; addLabel(z.name_zh.replace(/（.*）/, ''), sub, z.center.x, z.center.y, (z.top_z ?? z.floor_z) + dz); };
  lbl('corycion', '主城', 30);
  lbl('poros-village', '谷民聚落', 30);
  lbl('atlas-summit', '登橋點（Boss 後）', 15);
  const f = zones['sanctum-of-atlas'].facade;
  addLabel('阿特拉斯神殿', '迷宮區・Boss 房', f.center.x, f.center.y, f.top_z + 25);
  const b = zones.bifrost;
  addLabel('比夫羅斯特', '貫穿整層・西端沒入天空', -1500, 0, bridge.userData.bottomAt(-1500) + b.section_height_m + 40);
  const gl = zones['hlidskjalf-plateau'].landmarks[0].pos;
  addLabel('轉移門', '赫利德斯基亞夫高台', gl.x, gl.y, gl.floor_z + 22);
  scene.add(labels);

  // ---- player
  const avatar = createWanderer();
  scene.add(avatar.group);
  const controls = createControls({ camera, dom: renderer.domElement, hf, radius: R, avatar });
  const viewpoints = map.hero_viewpoints;
  const startVp = viewpoints.find((v) => v.id === 'gate-overlook') ?? viewpoints[0];
  controls.teleport(startVp.eye, startVp.look_at, false);
  controls.state.camPitch = -0.08;
  // 網址參數：?vp=2（直接到第 2 個視點，第一人稱）、?labels=0（隱藏地名）、?sun=12（太陽高度）
  const params = new URLSearchParams(location.search);
  const vpParam = viewpoints[+params.get('vp') - 1];
  if (vpParam) controls.teleport(vpParam.eye, vpParam.look_at, true);
  if (params.get('labels') === '0') labels.visible = false;
  if (params.has('sun')) { $('sun').value = params.get('sun'); $('sun-val').textContent = `${$('sun').value}°`; }

  // ---- HUD
  const panel = $('viewpoints');
  viewpoints.forEach((vp, i) => {
    const btn = document.createElement('button');
    btn.textContent = `${i + 1}　${vp.name}`;
    btn.title = vp.note ?? '';
    btn.onclick = () => { controls.teleport(vp.eye, vp.look_at, true); btn.blur(); };
    panel.appendChild(btn);
  });
  const toggles = {
    KeyV: () => { controls.state.firstPerson = !controls.state.firstPerson; },
    KeyF: () => { controls.state.fly = !controls.state.fly; if (!controls.state.fly) controls.state.vy = 0; },
    KeyT: () => { controls.state.fast = !controls.state.fast; },
    KeyL: () => { labels.visible = !labels.visible; },
    KeyG: () => { scene.fog.density = scene.fog.density > 0 ? 0 : 0.00016; },
    Digit0: () => controls.teleport(startVp.eye, startVp.look_at, false),
  };
  viewpoints.forEach((vp, i) => { toggles[`Digit${i + 1}`] = () => controls.teleport(vp.eye, vp.look_at, true); });
  addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement) && toggles[e.code]) toggles[e.code](); });

  const slider = $('sun');
  let sunTimer = 0;
  slider.oninput = () => { $('sun-val').textContent = `${slider.value}°`; clearTimeout(sunTimer); sunTimer = setTimeout(() => setSun(+slider.value), 60); };
  setSun(+slider.value);

  const mini = $('minimap'), mctx = mini.getContext('2d');
  const miniImg = new Image();
  miniImg.src = './preview-map.webp';

  function zoneName(x, y, z) {
    for (const zz of map.zones) {
      if (!zz.center || !zz.radius_m || ['counterweight-shaft', 'atlas-summit'].includes(zz.id)) continue;
      if (Math.hypot(x - zz.center.x, y - zz.center.y) < zz.radius_m) return zz.name_zh;
    }
    if (x > 2300 && Math.abs(y) < 120) return zones['sanctum-of-atlas'].name_zh;
    const field = map.zones.find((zz) => zz.bounds && zz.bounds.x_min !== undefined && x >= zz.bounds.x_min && x <= zz.bounds.x_max && zz.type === 'field');
    const valley = hf.heightAt(x, 0);
    if (z > valley + 70) return y > 0 ? '北側高地' : '南側高地';
    return field ? field.name_zh : '野外';
  }

  let frames = 0, fpsT = 0, hudT = 0;
  function updateHud(dt) {
    const p = controls.state.pos, mx = p.x, my = -p.z;
    $('pos').textContent = `x ${mx.toFixed(0)}　y ${my.toFixed(0)}　z ${p.y.toFixed(1)} m`;
    $('zone').textContent = zoneName(mx, my, p.y);
    const modes = [controls.state.firstPerson ? '第一人稱' : '第三人稱'];
    if (controls.state.fly) modes.push('飛行');
    if (controls.state.fast) modes.push('快速');
    $('mode').textContent = `${modes.join('・')}　${controls.state.speed.toFixed(1)} m/s`;
    const S = mini.width;
    mctx.clearRect(0, 0, S, S);
    if (miniImg.complete) mctx.drawImage(miniImg, 0, 0, S, S);
    const px = ((mx + R) / (2 * R)) * S, py = ((R - my) / (2 * R)) * S;
    const a = -controls.state.camYaw;
    mctx.save(); mctx.translate(px, py); mctx.rotate(a);
    mctx.fillStyle = '#ffd36b'; mctx.strokeStyle = '#000'; mctx.lineWidth = 1.5;
    mctx.beginPath(); mctx.moveTo(0, -8); mctx.lineTo(5, 5); mctx.lineTo(-5, 5); mctx.closePath(); mctx.fill(); mctx.stroke();
    mctx.restore();
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  $('loading').remove();
  $('stats').textContent = `地形 ${hf.G}×${hf.G}・樹 ${trees.userData.count} 棵`;

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    controls.update(dt);
    const p = controls.state.pos;
    sun.target.position.copy(p);
    sun.position.copy(p).addScaledVector(sunDir, 700);
    animated.forEach((o) => o.userData.update?.(t, dt));
    renderer.render(scene, camera);
    frames++; fpsT += dt; hudT += dt;
    if (fpsT > 0.5) { $('fps').textContent = `${Math.round(frames / fpsT)} fps・${renderer.info.render.calls} draw calls`; frames = 0; fpsT = 0; }
    if (hudT > 0.1) { updateHud(dt); hudT = 0; }
  });
}

main().catch((err) => {
  console.error(err);
  $('loading-text').textContent = `載入失敗：${err.message}`;
  $('loading').classList.add('error');
});
