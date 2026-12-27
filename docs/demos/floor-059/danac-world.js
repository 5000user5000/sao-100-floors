/**
 * SAO 100 Floors — Floor 059: Danac & The Wind Plateau (3D Playable World v0.3)
 * Floor Keeper: @andyy0216
 *
 * Ports Floor 001's AAA Third-Person Controller (weighty inertia, auto-steering camera,
 * Space jump, Q orbit, foot-locked GPU 11-bone skeletal gait + canon back scabbard)
 * and upgrades all 4 Danac resident NPCs to high-detail 360° PBR auto-rigged characters
 * (ally_rapier_fencer.glb / player_swordsman.glb) with SAO green diamond Color Cursors.
 */

import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createTownPBRMaterials } from '../floor-001/town-assets.js';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js';
import { PBR_BASE, loadPbrSet, loadPlayer } from './danac-assets.js';
import { buildDanacTown } from './danac-town.js';
import { planCity, solidIn, toLocal } from './danac-city.js';
import { createDanacFolk } from './danac-folk.js';
import { createRepairs } from './danac-repair.js';
import { clearDistance, rayBox } from '../../shared/camera/follow-camera.js';
import { buildDanacNature } from './danac-nature.js';
import { createDanacQuestSystem } from './danac-quests.js';
import { loadResident } from './danac-npcs.js';
import { SKY_LOOKS, createDanacSky } from './danac-sky.js';
import { buildHorizon, MEADOW } from './danac-horizon.js';
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { BED, EYE, createNap } from './danac-nap.js';
import { ELM, ISLE_POST, MOUTH, YARD, keepIn, OUTPOST, PATHS, SOREN, inField, roadLift } from './danac-outside.js';
import { canyonHeight, canyonLand, rock } from './canyon-rock.js';
import { halfWidth, locate } from './canyon-rules.js';
import { createMusic } from './danac-music.js';
import { createTouch } from './danac-touch.js';
import { drift, ease, groundHeight } from './danac-land.js';

const SPOTS = {
  plaza:     { pos: [0, 0, 12],      yaw: Math.PI,         zone: '風車轉移門廣場（安全區）' },
  windmill3: { pos: [-22, 0, -28],   yaw: Math.PI * 0.88,  zone: '鐵軸磨坊街・三號大風車' },
  forge:     { pos: [21, 0, -18],    yaw: Math.PI * 0.92,  zone: '磨坊街・塔莉亞鼓風鍛爐' },
  tavern:    { pos: [-16, 0, 18],    yaw: -Math.PI * 0.12, zone: '暖石餐館區（背風窪地）' },
  elm:       { pos: [6, 0, 240],     yaw: Math.PI * 0.08,  zone: '南坡・靜憩大榆樹（原著錨點）' },
  northeast: { pos: [128, 0, -83],   yaw: Math.PI * 1.5,   zone: '東北攻略出征門' },
  outpost:   { pos: [-64, 0, 230],   yaw: Math.PI * 1.5,   zone: '大榆樹草坡西緣・蓄風哨站與剪風峽谷' },
  isle:      { pos: [162, 0, 66.8], yaw: Math.PI * 0.5,   zone: '城外東側・往傘狀島' },
  overlook:  { pos: [0, 3.2, -108],  yaw: Math.PI,         zone: '北側石砌觀測廊道（鋼鐵可見度 50%）' }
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
  },
  squall: {
    skyTop: 0x36404c, skyHorizon: 0x6c7986, fog: 0x66737f, fogDensity: 0.0050,
    sunColor: 0xc6d4e2, sunIntensity: 1.20, sunPos: [50, 95, -45],
    hemiSky: 0x8b9caf, hemiGround: 0x262d33, hemiIntensity: 0.88,
    sssColor: 0x7aa38c, windBase: 13.5, exposure: 0.92
  }
};

const terrainHeight = groundHeight;
const CITY = planCity();
// The mouth of the canyon, drawn with its own rock (canyon-rock.js) where the meadow ends in the west
const CLIFF = { x0: -188, x1: -87, z0: MOUTH.z - 68, z1: MOUTH.z + 58 };
const inCliff = (x, z, pad = 0) => x > CLIFF.x0 + pad && x < CLIFF.x1 - pad && z > CLIFF.z0 + pad && z < CLIFF.z1 - pad;

function walkHeight(x, z) {
  // Northern Overlook stone deck (exact top surface y = 3.20 m)
  if (z <= -96 && z >= -118 && Math.abs(x) <= 18) return 3.22;
  // Stone ramp from north road (z = -82, y = 0.14) up to overlook (z = -96, y = 3.22)
  if (z < -82 && z > -96 && Math.abs(x) <= 5.2) {
    const t = (-82 - z) / 14;
    return 0.14 + (3.22 - 0.14) * t;
  }
  const base = terrainHeight(x, z);
  // Cobblestone Plaza & Town Roads (uniform top surface at y = 0.12 m + 0.02 m boot clearance)
  const onPlaza = Math.hypot(x, z) <= 30.8;
  if (onPlaza || CITY.onPaving(x, z)) {
    return Math.max(base, 0.14) + roadLift(x, z);
  }
  return base + roadLift(x, z) + (inCliff(x, z) ? canyonHeight(x, z) + 0.04 : 0);
}

function makeSaoColorCursor(colorHex = 0x34e0a1) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
  );
  outer.scale.set(0.75, 1.35, 0.75);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.19, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  g.add(outer, ring);
  return g;
}

export async function startDanacWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = MOODS.spring.exposure;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(MOODS.spring.skyHorizon);
  scene.fog = new THREE.FogExp2(MOODS.spring.fog, MOODS.spring.fogDensity);

  const viewAngle = () => (window.innerWidth < window.innerHeight ? 74 : 56); // a phone held upright would cut off whoever stands beside the player
  const camera = new THREE.PerspectiveCamera(viewAngle(), window.innerWidth / window.innerHeight, 0.2, 2600);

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
  scene.add(sunLight, sunLight.target);

  // Simple gradient sky: shown until the shared sky is ready, and kept if that fails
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
  const plainSky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 20), skyMat);
  scene.add(plainSky);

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
  const groundGeo = new THREE.PlaneGeometry(YARD.x1 - YARD.x0, YARD.z1 - YARD.z0, 190, 285);
  groundGeo.rotateX(-Math.PI / 2).translate((YARD.x0 + YARD.x1) / 2, 0, (YARD.z0 + YARD.z1) / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i), z = posAttr.getZ(i);
    posAttr.setY(i, terrainHeight(x, z) - (inCliff(x, z, 4) ? 6 : 0));
  }
  groundGeo.computeVertexNormals();
  { // drifts of lighter and deeper green, fading towards the edge and the canyon, where other meshes go on in plain MEADOW
    const c = new Float32Array(posAttr.count * 3), low = new THREE.Color(0x4f7a32), high = new THREE.Color(0x8aa544), wheat = new THREE.Color(0x927634), tint = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) { const x = posAttr.getX(i), z = posAttr.getZ(i); tint.copy(low).lerp(high, drift(x, z)).lerp(new THREE.Color(MEADOW), Math.max(ease(40, 2, Math.min(x - YARD.x0, YARD.x1 - x, z - YARD.z0, YARD.z1 - z)), ease(-66, -86, x) * ease(MOUTH.z - 70, MOUTH.z - 46, z))); if (inField(x, z)) tint.lerp(wheat, 0.85); tint.toArray(c, i * 3); }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 })
  );
  ground.receiveShadow = true;
  rock.shadowSide = THREE.BackSide; // the coarse shadows of the town would draw stripes on it
  scene.add(ground, canyonLand({ ...CLIFF, step: 1.3, green: MEADOW, skirt: 0.2, lift: (x, z) => terrainHeight(x, z) + 0.04 - canyonHeight(x, z) * ease(-160, -186, x) /* it levels out before the edge */ }));

  // Build Modular Danac Town & Highland Nature
  const town = buildDanacTown(scene, sharedTownMats, pbr, CITY);
  const { windmillRotors, forgeLights } = town;
  const colliders = [
    ...town.colliders,
    { ...OUTPOST, r: 4.1 }       // Kitewatch Outpost
  ];
  const nature = buildDanacNature(scene, sharedTownMats, pbr, terrainHeight, MOODS.spring, CITY, walkHeight, solidIn(town.boxes, colliders));
  const questListEl = document.getElementById('quest-list');
  const resetQuestsBtn = document.getElementById('btn-reset-quests');

  let questSys = null;
  function renderQuestTracker() {
    if (!questSys || !questListEl) return;
    questListEl.innerHTML = questSys.getQuestSummary().map((q) =>
      `<div class="q-item ${q.done ? 'done' : ''}"><span class="q-title">${q.done ? '✓' : '◆'} ${q.title}</span>：${q.step}</div>`
    ).join('');
  }
  questSys = createDanacQuestSystem(scene, pbr, walkHeight, () => renderQuestTracker());
  renderQuestTracker();
  if (resetQuestsBtn) {
    resetQuestsBtn.addEventListener('click', () => {
      questSys.resetFlags();
      showZoneBanner('QUESTS RESET · 支線旗標已重置', '第 59 層支線、風車修理與 3D 場景狀態已回復初始');
    });
  }

  // Underside of floor 60 for the simple sky; the shared sky draws the dome itself
  const ceilGroup = new THREE.Group();
  {
    ceilGroup.position.y = 148;
    const underside = new THREE.Mesh(
      new THREE.CylinderGeometry(245, 225, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0x334152, roughness: 0.68, metalness: 0.72 })
    );
    ceilGroup.add(underside);
    scene.add(ceilGroup);
  }

  // Hills to the horizon, and the Windspine Spire to the north-east
  buildHorizon(scene, { near: terrainHeight });

  // =========================================================================
  // PLAYER & ALL 4 RESIDENT NPCs (Upgraded to GPU 11-Bone 360° PBR Characters!)
  // =========================================================================
  const playerRoot = new THREE.Group();
  scene.add(playerRoot);
  const p = {
    x: 0, y: 0, z: 12,
    vx: 0, vy: 0, vz: 0,
    yaw: Math.PI, grounded: true,
    walkPhase: 0, turnBank: 0, animSpeed: 0
  };
  playerRoot.position.set(p.x, p.y, p.z);
  playerRoot.rotation.y = p.yaw;

  let playerGlbRig = null;
  const npcEntities = [];
  const KLAUS_TOWN_POS = new THREE.Vector3(-13.2, walkHeight(-13.2, 20.5), 20.5);
  const KLAUS_ELM_POS  = new THREE.Vector3(ELM.x + 5, walkHeight(ELM.x + 5, ELM.z - 1.1), ELM.z - 1.1);

  function getKlausCurrentPos() {
    return questSys.flags.flag_f059_shieldman_rested ? KLAUS_ELM_POS : KLAUS_TOWN_POS;
  }

  // Placeholder until GLB finishes decoding
  const playerFallback = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.92, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.55 })
  );
  playerFallback.position.y = 0.86;
  playerRoot.add(playerFallback);

  // Async load GPU-rigged Player + Canon Back Scabbard + 4 High-Detail PBR NPCs + Forged Weapons
  (async () => {
    // 1. Player (GPU 11-bone auto-skinned swordsman + canon right-shoulder back scabbard!)
    const pRes = await loadPlayer();
    if (pRes) {
      playerFallback.visible = false;
      playerRoot.add(pRes.group);
      playerGlbRig = pRes;
    }

    // 2. All 5 Danac residents: own models (danac-npcs.js); file and role are the shared stand-in if one fails to load
    const npcConfigs = [
      { id: 'andy',  x: -19.5, z: -25.5, yaw: 0.25,           file: 'player_swordsman.glb',  height: 1.75, role: 'player' },
      { id: 'helga', x: -15.5, z:  21.0, yaw: Math.PI * 0.85, file: 'ally_rapier_fencer.glb',height: 1.66, role: 'ally' },
      { id: 'klaus', x: -13.2, z:  20.5, yaw: Math.PI * 0.92, file: 'player_swordsman.glb',  height: 1.80, role: 'player' },
      { id: 'talia', x:  21.5, z: -21.5, yaw: -0.45,          file: 'ally_rapier_fencer.glb',height: 1.60, role: 'ally' },
      { id: 'soren', ...SOREN,         yaw: Math.PI * 0.4,  file: 'player_swordsman.glb',  height: 1.72, role: 'player' }
    ];
    const residents = npcConfigs.map(cfg => loadResident(cfg.id).catch(error => {
      console.warn(`居民模型載入失敗，改用共用模型：${cfg.id}`, error);
      return loadSmartGlb(cfg.file, { targetHeight: cfg.height, role: cfg.role });
    }));
    for (let i = 0; i < npcConfigs.length; i++) {
      const cfg = npcConfigs[i];
      const nRes = await residents[i];
      if (nRes) {
        const holder = new THREE.Group();
        holder.position.set(cfg.x, walkHeight(cfg.x, cfg.z), cfg.z);
        holder.rotation.y = cfg.yaw;
        holder.add(nRes.group);
        const cursor = makeSaoColorCursor(0x34e0a1);
        cursor.position.y = cfg.height + 0.36;
        holder.add(cursor);
        scene.add(holder);
        npcEntities.push({
          id: cfg.id, holder, rig: nRes, cursor,
          baseYaw: cfg.yaw, baseY: cfg.height + 0.36, phaseOffset: i * 1.7
        });
      }
    }

    // 3. Gleaming forged swords displayed at Talia's Blast Forge!
    const swDisp = await loadSmartGlb('weapon_straight_sword.glb', { targetHeight: 1.24, role: 'weapon_sword' });
    if (swDisp) {
      swDisp.group.position.set(21.4, 0.92, -22.8);
      swDisp.group.rotation.set(Math.PI * 0.48, 0.35, 0.15);
      scene.add(swDisp.group);
    }
    const rpDisp = await loadSmartGlb('weapon_rapier.glb', { targetHeight: 1.26, role: 'weapon_rapier' });
    if (rpDisp) {
      rpDisp.group.position.set(22.1, 0.92, -22.3);
      rpDisp.group.rotation.set(Math.PI * 0.48, 0.55, -0.1);
      scene.add(rpDisp.group);
    }
  })();

  // =========================================================================
  // FLOOR 001 AAA THIRD-PERSON CAMERA & INPUT CONTROLLER
  // =========================================================================
  let camYaw = 0.0;
  let camPitch = 0.22;
  let camDist = 7.6;
  let isDragging = false, dragId = null; // one finger turns the view while another holds the joystick
  let lastPtr = { x: 0, y: 0 };
  let currentWindSpeed = MOODS.spring.windBase;
  const keys = {};

  canvas.addEventListener('pointerdown', (e) => {
    if (isDragging) return;
    isDragging = true; dragId = e.pointerId;
    lastPtr = { x: e.clientX, y: e.clientY };
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { if (e.pointerId === dragId) { isDragging = false; dragId = null; } });
  window.addEventListener('pointermove', (e) => {
    if (!isDragging || e.pointerId !== dragId) return;
    const dx = e.clientX - lastPtr.x;
    const dy = e.clientY - lastPtr.y;
    lastPtr = { x: e.clientX, y: e.clientY };
    camYaw -= dx * 0.0055;
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.004, -0.35, 0.85);
  });
  canvas.addEventListener('wheel', (e) => {
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.005, 4.2, 18.0);
  }, { passive: true });

  const hintEl = document.getElementById('interact-hint');
  const labelEl = document.getElementById('interact-label');
  const dlgBox = document.getElementById('dialogue-box');
  const dlgSpeaker = document.getElementById('dialogue-speaker');
  const dlgText = document.getElementById('dialogue-text');
  const dlgChoices = document.getElementById('dialogue-choices');
  const zoneEl = document.getElementById('hud-zone');
  const windEl = document.getElementById('hud-wind');
  const bannerEl = document.getElementById('zone-banner');
  const bannerTitle = document.getElementById('zone-banner-title');
  const bannerSub = document.getElementById('zone-banner-sub');

  let bannerTimer = null;
  function showZoneBanner(title, sub) {
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), 3600);
  }

  const blocked = solidIn(town.boxes, colliders);
  const folk = createDanacFolk({ scene, camera, height: walkHeight, flags: () => questSys.flags, solid: blocked });
  for (const [x, z] of [[-19.5, -25.5], [-15.5, 21], [KLAUS_TOWN_POS.x, KLAUS_TOWN_POS.z], [21.5, -21.5]]) folk.avoid(x, z);

  const repairs = createRepairs({
    scene, mats: pbr, cursor: makeSaoColorCursor, quests: questSys, height: walkHeight,
    onRepaired: (job, count) => showZoneBanner(`REPAIRED · ${job.name}`, count === 4 ? '十二座風車全部恢復運轉' : `已修好 ${count} / 4 座`)
  });
  repairs.panel.box.addEventListener('close', () => { for (const code in keys) keys[code] = false; });

  let activeTarget = null;
  let dialogueOpen = false;
  const GATE = { id: 'gate-northeast', pos: new THREE.Vector3(130.5, 0, -83), radius: 4.5, label: '東北門・前往迷宮塔', dialogue: { speaker: '東北攻略出征門', text: '門外是風蝕幹道，通往風脊迷宮塔。路上沒有安全區，鐵骨狼會順著風聞到你的氣味。', choices: [{ label: '出征', action: () => { location.href = './road.html'; } }, { label: '再準備一下', action: () => {} }] } };
  const CANYON = { id: 'gate-canyon', pos: new THREE.Vector3(MOUTH.x + 1, walkHeight(MOUTH.x + 1, MOUTH.z), MOUTH.z), radius: 5, label: '谷口・進入剪風峽谷', dialogue: { speaker: '剪風峽谷谷口', text: '岩壁之間灌出一陣一陣的強風。谷裡有黑曜甲蟲和剪風鷹，沒有安全區。', choices: [{ label: '進入峽谷', action: () => { location.href = './canyon.html'; } }, { label: '先留在草坡', action: () => {} }] } };
  const ISLAND = { id: 'gate-island', pos: new THREE.Vector3(ISLE_POST.x, walkHeight(ISLE_POST.x, ISLE_POST.z), ISLE_POST.z), radius: 5, label: '指路牌・前往傘狀島', dialogue: { speaker: '往傘狀島的指路牌', text: '小徑往東通到傘狀島的島柱下。柱前有一塊路石，碰一下就能上島。', choices: [{ label: '走到島下', action: () => { location.href = './island.html'; } }, { label: '先留在草坡', action: () => {} }] } };
  { // the signpost, its board pointing at the island
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.5, 8), pbr.matWood), board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.09), pbr.matWood); post.position.copy(ISLAND.pos); post.position.y += 1.2; board.position.set(ISLAND.pos.x + 0.45, ISLAND.pos.y + 2.05, ISLAND.pos.z); for (const m of [post, board]) { m.castShadow = true; scene.add(m); }
  }
  function openDialogue(item) {
    const dlg = [GATE, CANYON, ISLAND].find((g) => g.id === item.id)?.dialogue ?? questSys.getDialogue(item.id) ?? folk.getDialogue(item.id) ?? repairs.getDialogue(item.id);
    if (!dlg) return;
    dialogueOpen = true;
    dlgSpeaker.textContent = dlg.speaker;
    dlgText.textContent = dlg.text;
    dlgChoices.innerHTML = '';
    for (const ch of (dlg.choices || [{ label: '關閉對話', action: () => {} }])) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dlg-choice-btn${ch.accent === 'gold' ? ' gold' : ''}`;
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        if (ch.action) ch.action();
        closeDialogue();
        if (ch.next) openDialogue({ id: ch.next });
        if (ch.nap) nap.start({ rested: !!questSys.flags.flag_f059_shieldman_rested, then: () => { p.x = BED.x; p.z = BED.z; p.vx = p.vz = 0; openDialogue({ id: ch.nap }); } });
        if (ch.repair) repairs.start(ch.repair.level, ch.repair);
      });
      dlgChoices.appendChild(btn);
    }
    dlgBox.classList.add('show');
  }
  function closeDialogue() {
    dialogueOpen = false;
    dlgBox.classList.remove('show');
  }

  // A nap under the elm (danac-nap.js). The two adventurers are shared models, fetched when one comes near the tree
  const veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#05070b;opacity:0;pointer-events:none;z-index:5'; document.body.append(veil);
  const passers = []; let passersAsked = false;
  function wantPassers() {
    if (passersAsked || Math.hypot(p.x - ELM.x, p.z - ELM.z) > 45) return; passersAsked = true;
    for (const [i, [file, height]] of [['npc_assault_light_knight.glb', 1.76], ['npc_intel_ranger.glb', 1.72]].entries()) loadModelFromUrl(new URL(`../../shared/models/npcs/${file}`, import.meta.url).href, { targetHeight: height, role: 'npc_male', enableAutoRig: true })
      .then((rig) => { const holder = new THREE.Group(), cursor = makeSaoColorCursor(0x34e0a1); cursor.position.y = height + 0.36; holder.add(rig.group, cursor); holder.visible = false; scene.add(holder); passers[i] = { rig, holder, phase: i * 2 }; }).catch((error) => console.warn('路過的冒險者未載入', file, error));
  }
  const nap = createNap({
    road: PATHS[0], ready: () => !!passers[0] && !!passers[1], dark: (k) => { veil.style.opacity = THREE.MathUtils.clamp(k, 0, 1); },
    say(speaker, text) { dialogueOpen = true; dlgSpeaker.textContent = speaker; dlgText.textContent = text; if (!dlgChoices.querySelector('.nap-skip')) { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dlg-choice-btn nap-skip'; btn.textContent = '睜開眼睛（跳過）'; btn.addEventListener('click', () => nap.skip()); dlgChoices.replaceChildren(btn); } dlgBox.classList.add('show'); },
    walker(i, q) { const one = passers[i]; if (!one) return; one.holder.visible = !!q; if (!q) return; one.phase += q.moved / 2.05 * Math.PI * 2; one.holder.position.set(q.x, walkHeight(q.x, q.z), q.z); one.holder.rotation.y = q.yaw; one.rig.updatePose?.({ speed: q.speed ? 0.42 : 0, walkPhase: one.phase, time: performance.now() / 1000 + i * 1.7, combatReady: false, turnBank: 0 }); }
  });

  function interact() {
    if (nap.active) nap.skip();
    else if (dialogueOpen) closeDialogue();
    else if (activeTarget) openDialogue(activeTarget);
  }
  const touch = createTouch({ enabled: () => !dialogueOpen && !repairs.open, use: interact });

  window.addEventListener('keydown', (e) => {
    if (repairs.open) return; // the keys belong to the repair panel
    keys[e.code] = true;
    if (e.code === 'Space' && !dialogueOpen && p.grounded) {
      p.vy = 7.4;
      p.grounded = false;
    }
    if (e.code === 'KeyE') {
      interact();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  document.querySelectorAll('#teleport-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spot = SPOTS[btn.dataset.spot];
      if (!spot) return;
      document.querySelectorAll('#teleport-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      nap.cancel();
      const [sx, , sz] = spot.pos;
      p.x = sx; p.z = sz; p.y = walkHeight(sx, sz);
      p.vx = 0; p.vy = 0; p.vz = 0; p.grounded = true;
      p.yaw = spot.yaw;
      camYaw = spot.yaw - Math.PI;
      closeDialogue();
    });
  });

  // The tower's shared sky takes over from the gradient once it has loaded
  let sharedSky = null, mood = 'spring';
  const dimmed = [];
  scene.traverse((o) => { if (o.material?.userData?.daylit) dimmed.push([o.material, o.material.color.clone()]); });
  createDanacSky({ renderer, scene, camera, sun: sunLight, hemi: hemiLight, look: mood, quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => {
      s.setLook(mood);
      sharedSky = s;
      wantNearWeather();
      plainSky.visible = false;
      scene.background = null;
      ceilGroup.visible = false;
    })
    .catch((error) => console.warn('共用天空未載入，沿用本層的簡易天空', error));

  function updateSharedSky(dt) {
    if (!sharedSky) return;
    const day = sharedSky.update(dt), u = nature.grassUniforms;
    u.uFogColor.value.copy(scene.fog.color);
    u.uFogDensity.value = scene.fog.density;
    u.uSunDir.value.copy(sharedSky.sky.lighting.keyDir);
    u.uDay.value = day;
    town.setDaylight(day);
    sunLight.target.position.set(Math.round(p.x / 10) * 10, 0, Math.round(p.z / 10) * 10); // shadows go with the player
    for (const [material, color] of dimmed) material.color.copy(color).multiplyScalar(day);
  }

  // Rain close to the camera (shared near-weather, S04) follows the shared sky; fetched the first time it rains
  let nearWeather = null, nearAsked = false;
  async function wantNearWeather() {
    if (nearAsked || !sharedSky || SKY_LOOKS[mood].weather?.type !== 'rain') return;
    nearAsked = true;
    try {
      const [{ createNearWeather }, { createSkySource }] = await Promise.all([import('../../shared/near-weather/near-weather.mjs'), import('../../shared/near-weather/sky-source.mjs')]);
      nearWeather = createNearWeather({ scene, camera, renderer, source: createSkySource(sharedSky.sky), windDeg: 247, windSpeed: MOODS.squall.windBase, quality: 'auto' });
    } catch (error) { console.warn('近景天氣未載入，只用共用天空的雨', error); }
  }

  function applyMood(key) {
    mood = key;
    wantNearWeather();
    if (sharedSky) sharedSky.setLook(key);
    const m = MOODS[key] || MOODS.spring; // 'live' has no colours of its own
    currentWindSpeed = m.windBase;
    nature.grassUniforms.uSssColor.value.setHex(m.sssColor);
    if (sharedSky) return;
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
    nature.grassUniforms.uFogColor.value.setHex(m.fog);
    nature.grassUniforms.uFogDensity.value = m.fogDensity;
    nature.grassUniforms.uSunDir.value.set(...m.sunPos).normalize();
  }
  document.querySelectorAll('#weather-btns button').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#weather-btns button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyMood(btn.dataset.mood);
    });
  });

  // Music: the town within the walls, the plateau where the zone banner says FIELD or OVERLOOK. Starts with the first key or click
  const music = createMusic(['town', 'plateau']), soundBtn = document.getElementById('btn-sound');
  const playMusic = (zone) => { const now = ['plateau', 'farms', 'canyon', 'overlook'].includes(zone) ? 'plateau' : 'town'; if (now !== playing) { playing = now; music.play(now); } };
  let playing = '', soundOn = true;
  soundBtn.addEventListener('click', () => { soundOn = !soundOn; music.setMuted(!soundOn); soundBtn.textContent = soundOn ? '音樂：開' : '音樂：關'; soundBtn.setAttribute('aria-pressed', soundOn); });

  // Less flicker: the shared sky follows <body class="still"> (and the system setting) by itself
  const stillBtn = document.getElementById('btn-still');
  if (stillBtn) {
    const KEY = 'sao-f059-still';
    const show = (on) => {
      document.body.classList.toggle('still', on);
      stillBtn.classList.toggle('active', on);
      stillBtn.setAttribute('aria-pressed', on);
    };
    let still = false;
    try { still = localStorage.getItem(KEY) === '1'; } catch {}
    show(still);
    stillBtn.addEventListener('click', () => {
      still = !still;
      show(still);
      try { localStorage.setItem(KEY, still ? '1' : '0'); } catch {}
    });
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.fov = viewAngle();
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  let lastZoneKey = 'town';

  function detectZoneInfo(x, z) {
    if (z < -92) return { key: 'overlook', label: '北側石砌觀測廊道（鋼鐵可見度 50%）', title: 'OVERLOOK · 北側石砌觀測廊道', sub: '高空冷風迎面而來 — 頭頂即為第 60 層鋼鐵底盤' };
    if (x < -52 && z > 196) return { key: 'canyon', label: '大榆樹草坡西緣・蓄風哨站與剪風峽谷', title: 'FIELD · 剪風峽谷與蓄風哨站', sub: 'WSW 強陣風警戒 — 索倫的測風鳶在岩脊上空翻飛' };
    if (x < -76 || z > 36 && z < 205) return { key: 'farms', label: '城外田野（農舍與田野風車）', title: 'FIELD · 城外田野', sub: '安全區解除 — 沿黃土路穿過農舍與風車，再往南就是大榆樹' };
    if (z > 36)  return { key: 'plateau',  label: '南坡・風之高原（靜憩大榆樹）',     title: 'FIELD · 第 59 層 風之高原',     sub: '安全區解除 — 2024 年 4 月 11 日的微風草坡與白三葉草海' };
    if (x > 118 && z < -70) return { key: 'gate', label: '東北攻略出征門（安全區邊界）', title: 'SAFE AREA · 東北攻略出征門', sub: '門外即為風蝕幹道 — 出門後不再有安全區保護' };
    if (x > 14 && z < -14 && z > -36) return { key: 'forge', label: '磨坊街・塔莉亞鼓風鍛爐', title: 'SAFE AREA · 達那庫磨坊街鼓風爐', sub: '要塞冷鋼鍛造炭火與第 58 層「鏡水」拓片傳聞' };
    if (z < -16 && z >= -78) return { key: 'mill', label: '鐵軸磨坊街（三號大風車）', title: 'SAFE AREA · 鐵軸磨坊街', sub: '城內唯一、也是全鎮最大的風車，其餘十一座在城外' };
    return { key: 'town', label: '風車轉移門廣場（安全區）', title: 'SAFE AREA · 第 59 層 達那庫主城', sub: '進入安全圈 — 無法進行戰鬥' };
  }

  // The camera stops in front of houses and walls (S21, shared/camera)
  const eye = new THREE.Vector3(), toCamera = new THREE.Vector3();
  let arm = camDist;
  function castTown(from, dir, far) {
    let hit = Infinity;
    for (const b of town.boxes) {
      if (Math.hypot(b.x - from.x, b.z - from.z) > far + (b.w + b.d) / 2) continue;
      const [x, z] = toLocal(b, from.x, from.z), [dx, dz] = toLocal({ x: 0, z: 0, rot: b.rot }, dir.x, dir.z);
      hit = Math.min(hit, rayBox({ x, y: from.y, z }, { x: dx, y: dir.y, z: dz }, far, { min: [-b.w / 2, 0, -b.d / 2], max: [b.w / 2, b.top, b.d / 2] }));
    }
    return hit;
  }
  function keepCameraOut() {
    eye.set(p.x, p.y + 1.6, p.z);
    toCamera.copy(camera.position).sub(eye);
    const want = toCamera.length();
    toCamera.normalize();
    const clear = clearDistance(eye, toCamera, want, { cast: castTown, minDistance: 0.4 });
    arm = clear < arm ? clear : arm + (clear - arm) * 0.08; // in at once, out slowly
    camera.position.copy(eye).addScaledVector(toCamera, Math.min(arm, want));
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    windTimeUniform.value = t;

    // 1. Floor 001 AAA Third-Person Locomotion (inertia + auto-steering + Space jump + foot-locked gait!)
    let mx = 0, mz = 0;
    if (!dialogueOpen && !repairs.open) {
      if (keys.KeyW || keys.ArrowUp)    mz += 1;
      if (keys.KeyS || keys.ArrowDown)  mz -= 1;
      if (keys.KeyA || keys.ArrowLeft)  mx -= 1;
      if (keys.KeyD || keys.ArrowRight) mx += 1;
      mx += touch.thumb.x; mz += touch.thumb.y;
      if (keys.KeyQ) camYaw += dt * 1.8;
    }
    const mag = Math.hypot(mx, mz);
    const sprint = keys.ShiftLeft || keys.ShiftRight || touch.running;
    const targetSpeed = mag > 0.01 ? (sprint ? 8.8 : 4.8) : 0;

    let desiredVx = 0, desiredVz = 0;
    if (mag > 0.01) {
      mx /= mag; mz /= mag;
      if (!isDragging && Math.abs(mx) > 0.1 && mz >= 0) {
        camYaw -= mx * dt * 0.92;
      }
      const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
      desiredVx = (fwdX * mz + rightX * mx) * targetSpeed;
      desiredVz = (fwdZ * mz + rightZ * mx) * targetSpeed;
    }

    const blend = Math.min(1, dt * (mag > 0.01 ? 11.5 : 10.0));
    p.vx += (desiredVx - p.vx) * blend;
    p.vz += (desiredVz - p.vz) * blend;

    const prevX = p.x, prevZ = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    keepIn(p, prevX, prevZ, (x, z) => halfWidth(locate(Math.min(x, MOUTH.x), z).s) - 0.8);

    // Smooth circle-collider pushback (prevents clipping through fountain, windmills, houses & trees!)
    for (const c of colliders) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + 0.52;
      if (d < minD && d > 0.001) {
        p.x = c.x + (dx / d) * minD;
        p.z = c.z + (dz / d) * minD;
      }
    }

    // Houses and walls: pushed out through the nearest side
    for (const b of town.boxes) {
      const [lx, lz] = toLocal(b, p.x, p.z), ox = b.w / 2 + 0.45 - Math.abs(lx), oz = b.d / 2 + 0.45 - Math.abs(lz);
      if (ox <= 0 || oz <= 0) continue;
      const mx = ox < oz ? Math.sign(lx) * ox : 0, mz = ox < oz ? 0 : Math.sign(lz) * oz;
      const c = Math.cos(b.rot), s = Math.sin(b.rot);
      p.x += mx * c + mz * s;
      p.z += -mx * s + mz * c;
    }

    // Pushed from one wall into the next: the gap is too narrow, so stay outside it
    if (blocked(p.x, p.z, 0.4) && !blocked(prevX, prevZ, 0.4)) { p.x = prevX; p.z = prevZ; }

    const horizSpeed = Math.hypot(p.vx, p.vz);
    if (horizSpeed > 0.18) {
      const targetYaw = Math.atan2(p.vx, p.vz);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 15.0);
      p.turnBank += (THREE.MathUtils.clamp(diff * 1.4, -1, 1) - p.turnBank) * Math.min(1, dt * 8.0);
    } else {
      p.turnBank *= Math.max(0, 1 - dt * 10.0);
    }

    const groundY = walkHeight(p.x, p.z);
    if (!p.grounded) {
      p.vy -= 18.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= groundY) { p.y = groundY; p.vy = 0; p.grounded = true; }
    } else {
      p.y = groundY;
    }

    const actualMoved = Math.hypot(p.x - prevX, p.z - prevZ);
    const cycleMeters = THREE.MathUtils.lerp(2.05, 3.10, THREE.MathUtils.clamp((horizSpeed - 4.2) / 4.2, 0, 1));
    if (actualMoved > 0.0005 && p.grounded) {
      p.walkPhase += (actualMoved / cycleMeters) * Math.PI * 2;
    }

    playerRoot.position.set(p.x, p.y, p.z);
    playerRoot.rotation.y = p.yaw;
    wantPassers(); nap.update(dt);
    playerRoot.rotation.order = 'YXZ'; playerRoot.rotation.x = nap.asleep ? -Math.PI / 2 : 0;
    if (nap.asleep) { playerRoot.position.set(BED.x, walkHeight(BED.x, BED.z) + 0.12, BED.z); playerRoot.rotation.y = BED.yaw; }

    const targetAnimSpeed = THREE.MathUtils.clamp(horizSpeed / 8.2, 0, 1);
    p.animSpeed += (targetAnimSpeed - p.animSpeed) * Math.min(1, dt * 12);
    if (playerGlbRig && playerGlbRig.updatePose) {
      playerGlbRig.updatePose({
        speed: p.grounded ? p.animSpeed : 0.25,
        walkPhase: p.walkPhase,
        time: t,
        combatReady: false,
        turnBank: p.turnBank
      });
    }

    // 2. Drive Living NPCs: Breathing Idle + Smooth Head/Body Turn Toward Nearby Player + Dynamic Quest Markers!
    const klausTargetPos = getKlausCurrentPos();
    for (const npc of npcEntities) {
      if (npc.id === 'klaus') {
        npc.holder.position.copy(klausTargetPos);
      }
      if (npc.rig.updatePose) {
        npc.rig.updatePose({
          speed: 0, walkPhase: 0, time: t + npc.phaseOffset, combatReady: false, turnBank: 0
        });
      }
      const dist = npc.holder.position.distanceTo(playerRoot.position);
      if (npc.rig.update) npc.rig.update(dt, dialogueOpen && activeTarget?.id === npc.id, dist);
      // Smoothly turn toward player when within 8 meters
      const desiredYaw = dist < 8.0
        ? Math.atan2(playerRoot.position.x - npc.holder.position.x, playerRoot.position.z - npc.holder.position.z)
        : npc.baseYaw;
      let dYaw = desiredYaw - npc.holder.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      npc.holder.rotation.y += dYaw * Math.min(1, dt * 5.0);

      // Dynamic SAO Color Cursor tint: Gold (available), Cyan (turn-in), Emerald (idle)
      const mState = questSys.getNpcMarkerState(npc.id);
      const colHex = mState === 'available' ? 0xfbbf24 : (mState === 'turnin' ? 0x38bdf8 : 0x34e0a1);
      npc.cursor.children[0].material.color.setHex(colHex);
      npc.cursor.rotation.y = t * (mState === 'idle' ? 1.5 : 3.0);
      npc.cursor.position.y = npc.baseY + Math.sin(t * 2.6 + npc.phaseOffset) * 0.07;
    }

    // 3. Windmills (Windmill #3 index 1 reflects Q1 broken/braked/repaired state!), Forge & Nature
    const windFactor = currentWindSpeed / 6.4;
    const q1Fixed = !!questSys.flags.flag_f059_windmill_three_repaired;
    const q1Braked = !!questSys.flags.q1_braked && !q1Fixed;
    windmillRotors.forEach((w, idx) => {
      if (idx === 1) {
        if (q1Braked) return; // Stopped cleanly while braked!
        const stutter = q1Fixed ? 1.0 : (0.32 + Math.max(0, Math.sin(t * 7.5)) * 0.18);
        w.rotor.rotation.z -= dt * 0.55 * windFactor * w.speedMul * stutter;
      } else {
        w.rotor.rotation.z -= dt * 0.55 * windFactor * w.speedMul * repairs.pace(idx, t);
      }
    });
    town.updateSails();
    repairs.update(t);
    const forgeBoost = q1Fixed ? 1.35 : 1.0;
    for (const fl of forgeLights) {
      fl.intensity = (12.5 + Math.sin(t * 11.0) * 2.2 + Math.cos(t * 17.3) * 1.4) * forgeBoost;
    }
    town.updateFountain(t);
    questSys.updateProps(dt, t);
    nature.update(dt, t, currentWindSpeed, windFactor, playerRoot.position);

    folk.update(dt, p, sharedSky ? sharedSky.hours() : 12);

    // 4. Proximity Interact (Dynamic NPCs + 3D Quest Props) & Zone Transition Banner
    activeTarget = null;
    let bestD = Infinity;
    // On the map, not in height (the elm stands on a hill). What the player faces wins over what is a step nearer.
    for (const item of [...questSys.getActiveInteractables(klausTargetPos), ...folk.interactables, ...repairs.interactables(), GATE, CANYON, ISLAND]) {
      const dx = item.pos.x - p.x, dz = item.pos.z - p.z, d = Math.hypot(dx, dz);
      const score = d - 1.2 * (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1);
      if (d <= item.radius && score < bestD) { bestD = score; activeTarget = item; }
    }
    touch.show(activeTarget, dialogueOpen);
    if (activeTarget && !dialogueOpen) {
      labelEl.textContent = activeTarget.label;
      hintEl.classList.add('show');
    } else {
      hintEl.classList.remove('show');
    }

    const zInfo = detectZoneInfo(p.x, p.z);
    zoneEl.textContent = `區域：${zInfo.label}`;
    playMusic(zInfo.key);
    if (zInfo.key !== lastZoneKey) {
      lastZoneKey = zInfo.key;
      showZoneBanner(zInfo.title, zInfo.sub);
    }
    windEl.textContent = `WSW ${(currentWindSpeed + Math.sin(t * 0.7) * 0.6).toFixed(1)} m/s`;

    // 5. Smooth Third-Person Follow Camera (Floor 001 Orbit Convention)
    const camX = p.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const camY = p.y + 1.75 + Math.sin(camPitch) * camDist;
    const camZ = p.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 10));
    keepCameraOut();
    camera.lookAt(p.x, p.y + 1.45, p.z);
    if (nap.asleep) { const y = walkHeight(ELM.x, ELM.z); camera.position.set(EYE.from[0], y + EYE.from[1], EYE.from[2]); camera.lookAt(EYE.to[0], y + EYE.to[1], EYE.to[2]); }

    updateSharedSky(dt);
    nearWeather?.update(dt);
    renderer.render(scene, camera);
  }
  animate();

  return {
    onLoginComplete: () => {
      showZoneBanner('SAFE AREA · 第 59 層 達那庫主城', '2024 年 4 月 — 歡迎來到風車與微風的高原');
    }
  };
}
