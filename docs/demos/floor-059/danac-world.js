/**
 * SAO 100 Floors — Floor 059: Danac & The Wind Plateau (3D Playable World v0.2)
 * Floor Keeper: @andyy0216
 *
 * Modular 3D showcase combining:
 * - danac-town.js: 14 medieval half-timbered houses, South Gatehouse, 8 rotating
 *   Coldsteel Windmills, Talia's Blast Forge, and Stone Corbel-Arch Overlook
 * - danac-nature.js: 55,000 Floor-001-grade slender curved GPU grass blades
 *   (player foot-parting + SSS), 8,000 5-petal wildflowers, 22 organic forked-branch
 *   trees + Giant Quiet Elm Tree, Shear-Wind Canyon & Soren's Kitewatch Outpost
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createTownPBRMaterials } from '../floor-001/town-assets.js';
import { buildDanacTown } from './danac-town.js';
import { buildDanacNature } from './danac-nature.js';

const PBR_BASE = '../floor-001/textures/pbr/';
const MODEL_BASE = '../floor-001/models/';

// Redirect shared town-assets.js PBR fetches cleanly to ../floor-001/textures/pbr/ (zero binary duplication!)
THREE.DefaultLoadingManager.setURLModifier((url) =>
  url.startsWith('./textures/pbr/') ? url.replace('./textures/pbr/', PBR_BASE) : url
);

const SPOTS = {
  plaza:     { pos: [0, 0, 12],      yaw: Math.PI,        zone: '風車轉移門廣場（安全區）' },
  windmill3: { pos: [-22, 0, -28],   yaw: Math.PI * 0.88, zone: '鐵軸磨坊街・三號大風車' },
  forge:     { pos: [21, 0, -18],    yaw: Math.PI * 0.92, zone: '磨坊街・塔莉亞鼓風鍛爐' },
  tavern:    { pos: [-16, 0, 18],    yaw: -Math.PI * 0.12,zone: '暖石餐館區（背風窪地）' },
  elm:       { pos: [6, 0, 80],      yaw: Math.PI * 0.08, zone: '南坡・靜憩大榆樹（原著錨點）' },
  outpost:   { pos: [-64, 0, 4],     yaw: Math.PI * 0.5,  zone: '西郊・蓄風哨站與剪風峽谷' },
  overlook:  { pos: [0, 3.2, -108],  yaw: Math.PI,        zone: '北側石砌觀測廊道（鋼鐵可見度 50%）' }
};

const MOODS = {
  spring: {
    skyTop: 0x3b76a8, skyHorizon: 0xb7d9ee, fog: 0xa9cde2, fogDensity: 0.0023,
    sunColor: 0xfff3dc, sunIntensity: 2.85, sunPos: [95, 115, 75],
    hemiSky: 0xbbe0ff, hemiGround: 0x3b4d38, hemiIntensity: 0.95,
    sssColor: 0x9be868, windBase: 6.4, exposure: 1.08
  },
  dusk: {
    skyTop: 0x263452, skyHorizon: 0xe69a63, fog: 0xc28460, fogDensity: 0.0030,
    sunColor: 0xffa65c, sunIntensity: 3.15, sunPos: [-110, 42, 60],
    hemiSky: 0xffbf88, hemiGround: 0x2b242c, hemiIntensity: 0.82,
    sssColor: 0xffb35c, windBase: 8.2, exposure: 1.02
  },
  gust: {
    skyTop: 0x2e3b4a, skyHorizon: 0x7e8f9e, fog: 0x728392, fogDensity: 0.0040,
    sunColor: 0xd8e6f2, sunIntensity: 1.80, sunPos: [50, 95, -45],
    hemiSky: 0x9cb0c4, hemiGround: 0x29333a, hemiIntensity: 0.92,
    sssColor: 0x86b89a, windBase: 12.8, exposure: 0.96
  }
};

const INTERACTABLES = [
  {
    id: 'andy',
    pos: new THREE.Vector3(-19.5, 0, -25.5),
    radius: 5.2,
    label: '與「安迪・測風者（@andyy0216）」對話',
    speaker: '安迪・測風者 // FLOOR 059 KEEPER (@andyy0216)',
    text: '「歡迎來到第 59 層丹納克。在五十九層，順風走省力，逆風走保命——別讓自己背對風口。我剛校準完三號大風車的冷鋼軸承，如果你最近在前線繃得太緊，不妨出南門去靜憩大榆樹下吹十分鐘風。」'
  },
  {
    id: 'helga',
    pos: new THREE.Vector3(-15.5, 0, 21.0),
    radius: 5.5,
    label: '與暖石餐館老闆娘「赫爾嘉」對話',
    speaker: '赫爾嘉・暖爐 // 暖石餐館',
    text: '「先把劍靠牆放著，這兒是安全區，湯涼了才真要命！剛烤好的黑麥麵包和慢燉牛肉湯都還熱著。對了——最近天黑以後別在巷口跟陌生人買來路不明的打折結晶，安迪和索倫都在盯這件事呢。」'
  },
  {
    id: 'talia',
    pos: new THREE.Vector3(21.5, 0, -21.5),
    radius: 5.2,
    label: '與鍛造學徒「塔莉亞・冷鋼」對話',
    speaker: '塔莉亞・冷鋼 // 磨坊街風力鼓風爐（F55 格朗札姆出身）',
    text: '「別跟我報帳面攻擊力！好劍要看重心回彈和劍技共振——我從第 58 層『鏡水』拍賣會帶來的殘缺拓片說，利用這層高空冷風鼓風淬火就能做出逆風不偏心的刃身。你若有空去西郊剪風峽谷，幫我多留意黑曜晶石！」'
  },
  {
    id: 'soren',
    pos: new THREE.Vector3(-67.5, 0, 4.0),
    radius: 5.8,
    label: '與蓄風哨站斥候「索倫・風鳶」對話',
    speaker: '索倫・風鳶 // 西郊蓄風哨站',
    text: '「風從西邊來，味兒不對——看到頭頂那支測風鳶了嗎？只要它開始劇烈左右甩尾，就代表剪風峽谷底部的陣風超過每秒 12 公尺。要進谷挖礦或偵察的話，記得壓低重心，別背對下風口。」'
  },
  {
    id: 'elm',
    pos: new THREE.Vector3(6.0, 0, 86.0),
    radius: 7.5,
    label: '在「靜憩大榆樹」下小憩片刻',
    speaker: '回憶錨點 // 2024 年 4 月 11 日・風之高原',
    text: '你靠著粗壯的榆樹幹坐下。高空橫風在坡頂被枝葉柔化成輕緩的四月微風，細草與野花隨風起伏沙響——頭頂鉛灰雲隙後仍是第 60 層龐大的冷鋼底盤，但至少在這半小時裡，你不必握緊劍柄。'
  },
  {
    id: 'overlook',
    pos: new THREE.Vector3(0.0, 3.2, -112.0),
    radius: 6.5,
    label: '俯瞰雲海與仰望第 60 層鋼鐵底盤',
    speaker: '北側石砌觀測廊道 // STEEL VISIBILITY 50%',
    text: '你扶著石砌女牆與鍛鐵欄杆望向北方雲海。抬頭即是第 60 層的巨型鉚接承重桁架與天穹人工光盤；遠方東北角，風脊迷宮塔正靜靜佇立在強風之中。'
  }
];

function terrainHeight(x, z) {
  if (z < -94) {
    const t = Math.min(1, (-94 - z) / 26);
    return -32 * t * t;
  }
  if (z > 36) {
    const t = Math.min(1, (z - 36) / 38);
    const hill = Math.sin(x * 0.025) * 1.4 + Math.cos((z - 80) * 0.03) * 2.2 + 2.4;
    return hill * t * t * (3 - 2 * t);
  }
  return 0;
}

function walkHeight(x, z) {
  if (z <= -96 && z >= -118 && Math.abs(x) <= 18) return 3.2;
  if (z < -82 && z > -96 && Math.abs(x) <= 5.2) {
    const t = (-82 - z) / 14;
    return 3.2 * t;
  }
  return terrainHeight(x, z);
}

function loadPbrSet(texLoader, name, repeatX = 1, repeatY = 1) {
  const mk = (file, srgb = false) => {
    const t = texLoader.load(`${PBR_BASE}${file}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {
    map: mk(`${name}_diff.webp`, true),
    normalMap: mk(`${name}_nor.webp`, false),
    roughnessMap: mk(`${name}_rough.webp`, false)
  };
}

export async function startDanacWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS.spring.exposure;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.spring.skyHorizon);
  scene.fog = new THREE.FogExp2(MOODS.spring.fog, MOODS.spring.fogDensity);

  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.2, 950);

  // Environment IBL
  const pmrem = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load(
    `${PBR_BASE}aincrad_sky_1k.hdr`,
    (hdr) => {
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
    },
    undefined,
    () => { pmrem.dispose(); }
  );

  // Lights
  const hemiLight = new THREE.HemisphereLight(MOODS.spring.hemiSky, MOODS.spring.hemiGround, MOODS.spring.hemiIntensity);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(MOODS.spring.sunColor, MOODS.spring.sunIntensity);
  sunLight.position.set(...MOODS.spring.sunPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -125;
  sunLight.shadow.camera.right = 125;
  sunLight.shadow.camera.top = 125;
  sunLight.shadow.camera.bottom = -125;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 380;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Sky Dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(MOODS.spring.skyTop) },
      bottomColor: { value: new THREE.Color(MOODS.spring.skyHorizon) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = pow(max(h, 0.0), 0.55);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(480, 32, 20), skyMat));

  // Shared PBR Materials
  const windTimeUniform = { value: 0 };
  const sharedTownMats = createTownPBRMaterials(windTimeUniform);
  const texLoader = new THREE.TextureLoader();
  const pbr = {
    matCobble:    new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'cobble', 18, 18), roughness: 0.84, metalness: 0.06 }),
    matDeckStone: new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'cobble', 6, 4), roughness: 0.84, metalness: 0.06, color: 0xb8c0c8 }),
    matStone:     new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'castle_stone', 2, 3), roughness: 0.86, metalness: 0.05 }),
    matPlaster:   new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'plaster', 2, 2), roughness: 0.90, color: 0xf0e9dc }),
    matRoof:      new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'roof', 3, 2), roughness: 0.80 }),
    matColdsteel: new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'dark_iron', 4, 4), roughness: 0.58, metalness: 0.72, color: 0x4b5663 }),
    matWood:      new THREE.MeshStandardMaterial({ ...loadPbrSet(texLoader, 'oak_wood', 2, 2), roughness: 0.78 }),
    matSail:      new THREE.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.85, side: THREE.DoubleSide }),
    matGold:      new THREE.MeshStandardMaterial({ color: 0xd8b87e, roughness: 0.32, metalness: 0.85 })
  };

  // Terrain Mesh
  const groundGeo = new THREE.PlaneGeometry(380, 380, 100, 100);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    posAttr.setY(i, terrainHeight(posAttr.getX(i), posAttr.getZ(i)));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b6036, roughness: 0.94, metalness: 0.02 })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Build Modular Danac Town & Highland Nature
  const { windmillRotors, forgeLights } = buildDanacTown(scene, sharedTownMats, pbr);
  const nature = buildDanacNature(scene, sharedTownMats, pbr, terrainHeight, MOODS.spring);

  // Overhead Floor 60 Colossal Steel Underside & Artificial Light Disc
  {
    const ceilGroup = new THREE.Group();
    ceilGroup.position.y = 148;
    const underside = new THREE.Mesh(
      new THREE.CylinderGeometry(245, 225, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0x334152, roughness: 0.68, metalness: 0.72 })
    );
    ceilGroup.add(underside);
    for (let i = 0; i < 8; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(450, 6, 5), pbr.matColdsteel);
      rib.position.y = -6;
      rib.rotation.y = (i * Math.PI) / 8;
      ceilGroup.add(rib);
    }
    const lightRing = new THREE.Mesh(
      new THREE.TorusGeometry(62, 2.8, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0xfff4d8 })
    );
    lightRing.rotation.x = Math.PI / 2;
    lightRing.position.y = -8;
    ceilGroup.add(lightRing);
    scene.add(ceilGroup);
  }

  // Distant Northeast Windspine Spire Silhouette (Labyrinth Tower)
  {
    const spire = new THREE.Group();
    spire.position.set(145, 0, -145);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 118, 12), pbr.matColdsteel);
    base.position.y = 59;
    const ringArena = new THREE.Mesh(new THREE.CylinderGeometry(22, 20, 8, 24), pbr.matStone);
    ringArena.position.y = 120;
    spire.add(base, ringArena);
    scene.add(spire);
  }

  // All 4 Resident NPCs with Color-Coded Cloaks & Interactive Beacons
  function makeNpcAvatar(x, z, coatHex) {
    const g = new THREE.Group();
    g.position.set(x, walkHeight(x, z), z);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 6, 12), new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.7 }));
    body.position.y = 0.85;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1d2b6, roughness: 0.6 }));
    head.position.y = 1.56;
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0x7deaff }));
    beacon.position.y = 2.18;
    g.add(body, head, beacon);
    scene.add(g);
    return beacon;
  }
  const npcBeacons = [
    makeNpcAvatar(-19.5, -25.5, 0x26384d), // Andy Vanekeeper (@andyy0216)
    makeNpcAvatar(-15.5,  21.0, 0x8b4a3a), // Helga Hearth
    makeNpcAvatar( 21.5, -21.5, 0x5c3a2e), // Talia Coldsteel
    makeNpcAvatar(-67.5,   4.0, 0x2f4d43)  // Soren Kitewatch
  ];

  // Player Avatar (shared ../floor-001/models/player_swordsman.glb with fallback)
  const player = new THREE.Group();
  player.position.set(0, 0, 12);
  scene.add(player);

  const fallbackBody = new THREE.Group();
  const fbCoat = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.92, 6, 12), new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.55 }));
  fbCoat.position.y = 0.86;
  fbCoat.castShadow = true;
  const fbHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1d2b6, roughness: 0.6 }));
  fbHead.position.y = 1.56;
  fallbackBody.add(fbCoat, fbHead);
  player.add(fallbackBody);

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    `${MODEL_BASE}player_swordsman.glb`,
    (gltf) => {
      const m = gltf.scene;
      const box = new THREE.Box3().setFromObject(m);
      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ctr);
      if (sz.y > 0.01) {
        const s = 1.74 / sz.y;
        m.scale.setScalar(s);
        m.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
      }
      m.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
      player.remove(fallbackBody);
      player.add(m);
    },
    undefined,
    () => {}
  );

  // Camera & Controls
  let camYaw = Math.PI;
  let camPitch = 0.25;
  let camDist = 8.5;
  let dragging = false;
  let lastX = 0, lastY = 0;
  let currentWindSpeed = MOODS.spring.windBase;
  const keys = {};

  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    camYaw -= (e.clientX - lastX) * 0.0055;
    camPitch = Math.max(-0.12, Math.min(1.15, camPitch + (e.clientY - lastY) * 0.0045));
    lastX = e.clientX; lastY = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    camDist = Math.max(4.0, Math.min(24.0, camDist + e.deltaY * 0.01));
  }, { passive: true });

  const hintEl = document.getElementById('interact-hint');
  const labelEl = document.getElementById('interact-label');
  const dlgBox = document.getElementById('dialogue-box');
  const dlgSpeaker = document.getElementById('dialogue-speaker');
  const dlgText = document.getElementById('dialogue-text');
  const dlgClose = document.getElementById('dialogue-close');
  const zoneEl = document.getElementById('hud-zone');
  const windEl = document.getElementById('hud-wind');

  let activeTarget = null;
  let dialogueOpen = false;
  function openDialogue(item) {
    dialogueOpen = true;
    dlgSpeaker.textContent = item.speaker;
    dlgText.textContent = item.text;
    dlgBox.classList.add('show');
  }
  function closeDialogue() {
    dialogueOpen = false;
    dlgBox.classList.remove('show');
  }
  dlgClose.addEventListener('click', closeDialogue);

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e') {
      if (dialogueOpen) closeDialogue();
      else if (activeTarget) openDialogue(activeTarget);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  document.querySelectorAll('#teleport-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spot = SPOTS[btn.dataset.spot];
      if (!spot) return;
      document.querySelectorAll('#teleport-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const [sx, , sz] = spot.pos;
      player.position.set(sx, walkHeight(sx, sz), sz);
      camYaw = spot.yaw;
      closeDialogue();
    });
  });

  function applyMood(key) {
    const m = MOODS[key];
    if (!m) return;
    skyMat.uniforms.topColor.value.setHex(m.skyTop);
    skyMat.uniforms.bottomColor.value.setHex(m.skyHorizon);
    scene.fog.color.setHex(m.fog);
    scene.fog.density = m.fogDensity;
    sunLight.color.setHex(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    sunLight.position.set(...m.sunPos);
    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;
    renderer.toneMappingExposure = m.exposure;
    currentWindSpeed = m.windBase;
    nature.grassUniforms.uFogColor.value.setHex(m.fog);
    nature.grassUniforms.uFogDensity.value = m.fogDensity;
    nature.grassUniforms.uSssColor.value.setHex(m.sssColor);
    nature.grassUniforms.uSunDir.value.set(...m.sunPos).normalize();
  }
  document.querySelectorAll('#weather-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#weather-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyMood(btn.dataset.mood);
    });
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const moveVec = new THREE.Vector3();

  function detectZone(x, z) {
    if (z < -92) return '北側石砌觀測廊道（鋼鐵可見度 50%）';
    if (z > 40)  return '南坡・風之高原（靜憩大榆樹）';
    if (x < -52) return '西郊・蓄風哨站與剪風峽谷';
    if (x > 14 && z < -14 && z > -36) return '磨坊街・塔莉亞鼓風鍛爐';
    if (x < -10 && z > 10 && z <= 40) return '暖石餐館區（背風窪地）';
    if (z < -16 && z >= -78) return '鐵軸磨坊街（冷鋼大風車陣）';
    return '風車轉移門廣場（安全區）';
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    windTimeUniform.value = t;

    // Movement
    moveVec.set(0, 0, 0);
    if (!dialogueOpen) {
      if (keys['w'] || keys['arrowup'])    moveVec.z -= 1;
      if (keys['s'] || keys['arrowdown'])  moveVec.z += 1;
      if (keys['a'] || keys['arrowleft'])  moveVec.x -= 1;
      if (keys['d'] || keys['arrowright']) moveVec.x += 1;
    }
    if (moveVec.lengthSq() > 0) {
      moveVec.normalize();
      const speed = keys['shift'] ? 13.5 : 7.2;
      const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
      const wx = moveVec.x * cosY + moveVec.z * sinY;
      const wz = -moveVec.x * sinY + moveVec.z * cosY;
      player.position.x = THREE.MathUtils.clamp(player.position.x + wx * speed * dt, -85, 130);
      const nextZ = THREE.MathUtils.clamp(player.position.z + wz * speed * dt, -116.5, 130);
      if (nextZ < -94 && Math.abs(player.position.x) > 17.2) {
        player.position.x = Math.sign(player.position.x) * 17.2;
      }
      player.position.z = nextZ;
      player.rotation.y = Math.atan2(wx, wz);
      player.position.y = walkHeight(player.position.x, player.position.z) + Math.abs(Math.sin(t * (keys['shift'] ? 14 : 9))) * 0.08;
    } else {
      player.position.y = walkHeight(player.position.x, player.position.z);
    }

    // Windmills & Forge Ember Flicker
    const windFactor = currentWindSpeed / 6.4;
    for (const w of windmillRotors) {
      w.rotor.rotation.z -= dt * 0.55 * windFactor * w.speedMul;
    }
    for (const fl of forgeLights) {
      fl.intensity = 12.5 + Math.sin(t * 11.0) * 2.2 + Math.cos(t * 17.3) * 1.4;
    }

    // Highland Nature Update (55k grass parting, kite, circling hawks, particles)
    nature.update(dt, t, currentWindSpeed, windFactor, player.position);

    for (const b of npcBeacons) {
      b.rotation.y = t * 1.6;
      b.position.y = 2.18 + Math.sin(t * 2.5) * 0.1;
    }

    // Proximity Interact Check
    activeTarget = null;
    for (const item of INTERACTABLES) {
      if (player.position.distanceTo(item.pos) <= item.radius) {
        activeTarget = item;
        break;
      }
    }
    if (activeTarget && !dialogueOpen) {
      labelEl.textContent = activeTarget.label;
      hintEl.classList.add('show');
    } else {
      hintEl.classList.remove('show');
    }

    zoneEl.textContent = `區域：${detectZone(player.position.x, player.position.z)}`;
    windEl.textContent = `WSW ${(currentWindSpeed + Math.sin(t * 0.7) * 0.6).toFixed(1)} m/s`;

    const targetCamPos = new THREE.Vector3(
      player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      player.position.y + 1.8 + Math.sin(camPitch) * camDist,
      player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    camera.position.lerp(targetCamPos, Math.min(1, dt * 8));
    camera.lookAt(player.position.x, player.position.y + 1.5, player.position.z);

    renderer.render(scene, camera);
  }
  animate();

  return { onLoginComplete: () => {} };
}
