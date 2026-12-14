// SAO 100 Floors — Floor 003 3D Quest Demo (MIT)
// 三關：霧中鈴聲 → 兩名騎士 → 枯根之廳（守層 Boss 邪惡樹人・涅里烏斯）
// 數值依 floors/floor-003/{environment.yaml, boss.md, design-spec.yaml}；距離已壓縮。
// 光影：共用 Aincrad Cinema Pipeline（MSAA＋接觸 AO＋Bloom＋調色）＋即時陰影＋林間光柱＋火炬＋自發光。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js?v=2';

const RAW = 'https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-003/audio/';
const TRACKS = { town: '01-zumfut-heartbeat.ogg', mist: '02-mist-listens.ogg', war: '03-black-and-white.ogg', boss: '04-withered-root-hall.ogg' };
const PBR = '../floor-001/textures/pbr/';
const CFG = {
  maxHp: 2530, // Lv.15（CORE_MECHANICS hp_max 公式）
  walk: 5.2, run: 8.4, staminaMax: 100, dodgeCost: 24, runDrain: 14, staminaRegen: 22,
  combo: [{ dmg: 110, t: 0.36 }, { dmg: 125, t: 0.36 }, { dmg: 175, t: 0.5 }],
  skill: { dmg: 430, t: 0.45, stiff: 0.8, cd: 3.0 },  // 劍技：出招 0.45 s＋硬直 0.8 s
  dodge: { t: 0.42, iframe: 0.3, dist: 5.2 },
  switchCd: 9, switchTaunt: 5, switchBonus: 1.5,
  potionHealPct: 0.35, potions: 5, antidotes: 3,
  vis: { zumfut: 95, edge: 60, deep: 22, clearing: 34, hall: 80 },
  regroupDelay: 20, regroupDur: 6, stirMult: 3.0,
  bellHold: 2.4,
  spider: { hp: 420, speed: 4.6, sense: 15, biteTel: 0.7, bitePct: 0.05 },
  knight: { hp: 2000, speed: 4.2 },
  boss: { barHp: 2500, bars: 4, radius: 2.8, arena: 26 },
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
let seed = 3003; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const $ = (id) => document.getElementById(id);

function canvasTex(w, h, paint, rep = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function startGame({ playerId = 'GUEST', autostart = null } = {}) {
  // ------------------------------------------------------------------ renderer & lighting
  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const mobile = matchMedia('(pointer:coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.4 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 900);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  let pipeline = null;
  try { pipeline = createAincradCinemaPipeline(renderer, camera); } catch { pipeline = null; }

  const hemi = new THREE.HemisphereLight(0xdfe7e2, 0x39422f, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const fogColor = new THREE.Color(0xC9D2CC);
  scene.fog = new THREE.FogExp2(fogColor, 1.73 / CFG.vis.zumfut); scene.background = fogColor.clone();

  // ------------------------------------------------------------------ materials
  const texLoader = new THREE.TextureLoader();
  const pbr = (id, rep) => {
    const load = (m, srgb) => { const t = texLoader.load(`${PBR}${id}_${m}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    return { map: load('diff', true), normalMap: load('nor', false), roughnessMap: load('rough', false) };
  };
  const barkTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#7a6655'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(${35 + rnd() * 45},${28 + rnd() * 35},${22 + rnd() * 25},${0.18 + rnd() * 0.35})`; g.lineWidth = 1 + rnd() * 3; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y + 20 + rnd() * 120); g.stroke(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${70 + rnd() * 30},${95 + rnd() * 40},${48 + rnd() * 20},${0.25 + rnd() * 0.35})`; g.beginPath(); g.ellipse(rnd() * w, h * (0.6 + rnd() * 0.4), 4 + rnd() * 16, 3 + rnd() * 10, 0, 0, 6.28); g.fill(); }
  }, [3, 2]);
  const groundTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#4b583a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const r = rnd(); g.fillStyle = r < 0.45 ? `rgba(${92 + rnd() * 50},${70 + rnd() * 30},${40 + rnd() * 20},0.55)` : r < 0.8 ? `rgba(${55 + rnd() * 30},${80 + rnd() * 40},${45 + rnd() * 20},0.5)` : `rgba(${30 + rnd() * 20},${30 + rnd() * 20},${25 + rnd() * 15},0.45)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, 6.28); g.fill(); }
  }, [70, 80]);
  const softDot = canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const shaftAlpha = canvasTex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(0.25, '#888'); gr.addColorStop(0.85, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, [1, 1], false);
  const M = {
    bark: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92 }),
    ground: new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x46613a, roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({ ...pbr('oak_wood', [2, 2]), roughness: 0.85 }),
    stone: new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [14, 14]), roughness: 0.9 }),
    stoneWall: new THREE.MeshStandardMaterial({ ...pbr('castle_stone', [24, 4]), roughness: 0.9, side: THREE.BackSide }),
    iron: new THREE.MeshStandardMaterial({ ...pbr('dark_iron', [1, 6]), metalness: 0.85, roughness: 0.5 }),
    window: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.75), toneMapped: false }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.5), toneMapped: false }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x9a7440, metalness: 0.9, roughness: 0.32 }),
    shaft: new THREE.MeshBasicMaterial({ color: 0xfff0c8, alphaMap: shaftAlpha, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  };

  // ------------------------------------------------------------------ world: forest (stage 1-2)
  const forest = new THREE.Group(); scene.add(forest);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(760, 620), M.ground);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 150); ground.receiveShadow = true; forest.add(ground);
  const colliders = []; const grid = new Map(); const CELL = 12;
  const gridAdd = (c) => { const k = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`; (grid.get(k) || grid.set(k, []).get(k)).push(c); };
  const pathX = (z) => Math.sin(z / 60) * 22 - z * 0.08;
  const CLEARING = new THREE.Vector3(-46, 0, 345);

  // Zumfut: three hollowed baobabs
  const profile = [[15, 0], [16.6, 1.5], [15.6, 6], [15.2, 20], [15.6, 34], [14.6, 44], [11.5, 51], [7.5, 55], [5.2, 58], [4.6, 61]];
  const radiusAt = (y) => { for (let i = 1; i < profile.length; i++) if (y <= profile[i][1]) { const [r0, y0] = profile[i - 1], [r1, y1] = profile[i]; return lerp(r0, r1, (y - y0) / (y1 - y0)); } return 4.6; };
  const lathe = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 44);
  const baobabs = [{ x: 0, z: -105, s: 1 }, { x: -50, z: -138, s: 0.92 }, { x: 48, z: -142, s: 0.96 }];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const winMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.7), M.window, 210); let wc = 0;
  const lanternLights = [];
  for (const b of baobabs) {
    const trunk = new THREE.Mesh(lathe, M.bark); trunk.scale.setScalar(b.s); trunk.position.set(b.x, 0, b.z); trunk.castShadow = trunk.receiveShadow = true; forest.add(trunk);
    const c = { x: b.x, z: b.z, r: 16.8 * b.s }; colliders.push(c); gridAdd(c);
    for (let i = 0; i < 70; i++) {
      const y = 3 + i * 0.78, a = i * 0.61 + b.x, r = radiusAt(y) * b.s + 0.06;
      m4.compose(v3.set(b.x + Math.cos(a) * r, y * b.s, b.z + Math.sin(a) * r), q.setFromAxisAngle(up, -a + Math.PI / 2), sc); winMesh.setMatrixAt(wc++, m4);
    }
    for (let k = 0; k < 9; k++) {
      const y = 7 + k * 4.6, a = k * 1.9 + b.z * 0.07, r = radiusAt(y);
      const bal = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 1.8), M.wood); deck.position.z = 0.9; deck.castShadow = true; bal.add(deck);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 0.08), M.wood); rail.position.set(0, 1, 1.75); bal.add(rail);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), M.window); lamp.position.set(1.6, 1.4, 0.2); bal.add(lamp);
      bal.position.set(b.x + Math.cos(a) * r * b.s, y * b.s, b.z + Math.sin(a) * r * b.s); bal.rotation.y = -a + Math.PI / 2; forest.add(bal);
    }
    const crown = new THREE.Group(); crown.position.set(b.x, 58 * b.s, b.z);
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * 6.283 + rnd() * 0.4, len = 16 + rnd() * 7;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 2.4, len, 8), M.bark); br.position.set(Math.cos(ang) * len * 0.35, len * 0.3, Math.sin(ang) * len * 0.35); br.rotation.z = Math.cos(ang) * -1.05; br.rotation.x = Math.sin(ang) * 1.05; br.castShadow = true; crown.add(br);
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + rnd() * 3, 2), M.leaf); leaf.scale.y = 0.32; leaf.position.set(Math.cos(ang) * len * 0.8, len * 0.5, Math.sin(ang) * len * 0.8); leaf.castShadow = true; crown.add(leaf);
    }
    forest.add(crown);
    const pl = new THREE.PointLight(0xffb060, 18, 30, 2); pl.position.set(b.x, 4, b.z + radiusAt(4) * b.s + 2); forest.add(pl); lanternLights.push(pl);
  }
  winMesh.count = wc; forest.add(winMesh);
  const gate = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 2.2, 2.6), toneMapped: false }));
  gate.position.set(0, 3, -78); forest.add(gate);
  const gateBase = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.5, 24), M.stone); gateBase.position.set(0, 0.25, -78); gateBase.receiveShadow = true; forest.add(gateBase);

  // instanced forest
  const N = mobile ? 520 : 760;
  const trunkGeo = new THREE.CylinderGeometry(0.55, 1.15, 34, 8); trunkGeo.translate(0, 17, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(6, 1); canopyGeo.scale(1, 0.5, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, M.bark, N), canopies = new THREE.InstancedMesh(canopyGeo, M.leaf, N);
  trunks.castShadow = canopies.castShadow = true; trunks.receiveShadow = true;
  let placed = 0;
  while (placed < N) {
    const x = (rnd() - 0.5) * 700, z = -40 + rnd() * 430;
    if (z < 5 && Math.abs(x) < 120) continue;
    if (Math.abs(x - pathX(z)) < 6) continue;
    if (Math.hypot(x - CLEARING.x, z - CLEARING.z) < 24) continue;
    const s = 0.7 + rnd() * 0.9;
    m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(up, rnd() * 6.28), sc.set(s, 0.8 + rnd() * 0.5, s)); trunks.setMatrixAt(placed, m4);
    m4.compose(v3.set(x, 30 * (0.8 + rnd() * 0.4), z), q, sc.set(s * 1.4, s, s * 1.4)); canopies.setMatrixAt(placed, m4);
    gridAdd({ x, z, r: 1.15 * s }); placed++;
  }
  sc.set(1, 1, 1); forest.add(trunks, canopies);
  // light shafts through canopy gaps
  const shaftGeo = new THREE.CylinderGeometry(1.2, 4.2, 34, 16, 1, true); shaftGeo.translate(0, 17, 0);
  for (let i = 0; i < 16; i++) {
    const z = 10 + i * 24 + rnd() * 10, x = pathX(z) + (rnd() - 0.5) * 18;
    const s = new THREE.Mesh(shaftGeo, M.shaft); s.position.set(x, 0, z); s.rotation.z = 0.12; s.rotation.x = -0.1; forest.add(s);
  }
  // fireflies
  const ffN = 260, ffGeo = new THREE.BufferGeometry(), ffPos = new Float32Array(ffN * 3);
  for (let i = 0; i < ffN; i++) { const z = rnd() * 380; ffPos.set([pathX(z) + (rnd() - 0.5) * 60, 0.6 + rnd() * 3.5, z], i * 3); }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ map: softDot, color: new THREE.Color(1.6, 2.2, 0.8), size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  forest.add(fireflies);
  // ground mist
  const mistN = 1100, mistGeo = new THREE.BufferGeometry(), mistPos = new Float32Array(mistN * 3);
  for (let i = 0; i < mistN; i++) mistPos.set([(rnd() - 0.5) * 110, 0.3 + rnd() * 5, (rnd() - 0.5) * 110], i * 3);
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({ map: softDot, color: 0xe7ece8, size: 9, transparent: true, opacity: 0.3, depthWrite: false });
  const mist = new THREE.Points(mistGeo, mistMat); forest.add(mist);
  // marker trees & bells
  const bellGeo = new THREE.LatheGeometry([[0, 0.5], [0.12, 0.48], [0.2, 0.36], [0.24, 0.14], [0.32, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const bells = [70, 170, 270].map((z, i) => {
    const x = pathX(z) + (i % 2 ? 4.6 : -4.6), dir = Math.sign(pathX(z) - x);
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 32, 10), M.bark); marker.position.set(x, 16, z); marker.castShadow = true; forest.add(marker);
    const c = { x, z, r: 1.8 }; colliders.push(c); gridAdd(c);
    const peg = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 0.24), M.wood); peg.position.set(x + dir * 1.7, 3.4, z); forest.add(peg);
    const bell = new THREE.Mesh(bellGeo, M.bronze); bell.position.set(x + dir * 2.2, 2.6, z); bell.visible = false; bell.castShadow = true; forest.add(bell);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 0.8), toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x + dir * 2.2, 0.06, z); forest.add(ring);
    return { x: x + dir * 2.2, z, bell, ring, hung: false, hold: 0, swing: 0 };
  });
  // spirit tree portal (appears after stage 2)
  const spirit = new THREE.Group(); spirit.position.set(CLEARING.x - 4, 0, CLEARING.z + 17);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.6, 26, 10), new THREE.MeshStandardMaterial({ color: 0x3c4a52, emissive: 0x2a5f6a, emissiveIntensity: 0.6, roughness: 0.7 }));
  st.position.y = 13; spirit.add(st);
  const portal = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2.0, 2.4), toneMapped: false, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
  portal.position.set(0, 2.4, -2.7); spirit.add(portal);
  const spiritLight = new THREE.PointLight(0x7fe3ff, 0, 22, 2); spiritLight.position.set(0, 3, -4); spirit.add(spiritLight);
  spirit.visible = false; forest.add(spirit); colliders.push({ x: spirit.position.x, z: spirit.position.z, r: 2.4 }); gridAdd(colliders[colliders.length - 1]);

  // ------------------------------------------------------------------ world: boss hall (stage 3)
  const HALL = new THREE.Vector3(800, 0, 0);
  const hall = new THREE.Group(); hall.position.copy(HALL); hall.visible = false; scene.add(hall);
  const hallFloor = new THREE.Mesh(new THREE.CircleGeometry(CFG.boss.arena + 1, 64), M.stone); hallFloor.rotation.x = -Math.PI / 2; hallFloor.receiveShadow = true; hall.add(hallFloor);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(CFG.boss.arena + 1, CFG.boss.arena + 1, 22, 64, 1, true), M.stoneWall); wall.position.y = 11; wall.receiveShadow = true; hall.add(wall);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(CFG.boss.arena + 1, 48), new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 1, side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 22; hall.add(ceil);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 22, 20), M.iron); pillar.position.set(0, 11, -14); pillar.castShadow = pillar.receiveShadow = true; hall.add(pillar);
  for (let y = 1; y < 22; y += 2.2) { const band = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.09, 6, 24), M.iron); band.rotation.x = Math.PI / 2; band.position.set(0, y, -14); hall.add(band); }
  for (let i = 0; i < 6; i++) { // mud patches
    const a = i / 6 * 6.283 + 0.4, r = 10 + (i % 2) * 7;
    const mud = new THREE.Mesh(new THREE.CircleGeometry(2.6 + rnd() * 1.4, 20), new THREE.MeshStandardMaterial({ color: 0x5a4a34, roughness: 0.28, metalness: 0.0, transparent: true, opacity: 0.55 }));
    mud.rotation.x = -Math.PI / 2; mud.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r); mud.receiveShadow = true; hall.add(mud);
  }
  const torches = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283, r = CFG.boss.arena - 0.6;
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 1.0, 6), M.iron); holder.position.set(Math.cos(a) * r, 4.2, Math.sin(a) * r); hall.add(holder);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), M.flame); flame.position.set(Math.cos(a) * r, 4.95, Math.sin(a) * r); hall.add(flame);
    let light = null;
    if (i % 2 === 0) { light = new THREE.PointLight(0xff9a40, 26, 26, 2); light.position.set(Math.cos(a) * (r - 1), 5.2, Math.sin(a) * (r - 1)); hall.add(light); }
    torches.push({ flame, light, phase: rnd() * 6 });
  }
  const crack = new THREE.SpotLight(0xcfe0ff, 110, 40, 0.36, 0.7, 1.6); crack.position.set(4, 21.5, 2); crack.target.position.set(0, 0, 0);
  crack.castShadow = true; crack.shadow.mapSize.set(1024, 1024); hall.add(crack, crack.target);
  const crackShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 6.5, 22, 20, 1, true), M.shaft.clone()); crackShaft.material.opacity = 0.11; crackShaft.position.set(2, 11, 1); crackShaft.rotation.z = -0.18; hall.add(crackShaft);
  const poisonLight = new THREE.PointLight(0x7dff5a, 0, 30, 2); poisonLight.position.y = 2; hall.add(poisonLight);

  // ------------------------------------------------------------------ characters (procedural)
  function humanoid({ body = 0x2a2c33, trim = 0x8a8f99, skin = 0xd9b89a, hair = 0x1d1b1a, cape = 0x1b1d22, height = 1.74, ears = false, blade = 0xd8dde6 } = {}) {
    const g = new THREE.Group(); const s = height / 1.74;
    const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.15, ...o });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.48, 4, 10), mat(body)); torso.position.y = 1.17; g.add(torso);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 12), mat(trim, { metalness: 0.6 })); belt.position.y = 0.93; g.add(belt);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), mat(skin)); head.position.y = 1.6; g.add(head);
    const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 12, 0, 6.283, 0, 1.75), mat(hair, { roughness: 0.8 })); hairM.position.y = 1.62; hairM.rotation.x = -0.25; g.add(hairM);
    if (ears) for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), mat(skin)); e.position.set(sx * 0.15, 1.63, 0); e.rotation.z = -sx * 1.2; g.add(e); }
    const capeM = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.05, 1, 6), mat(cape, { side: THREE.DoubleSide, roughness: 0.9 })); capeM.position.set(0, 0.95, -0.24); capeM.rotation.x = 0.08; g.add(capeM);
    const legs = [], arms = [];
    for (const sx of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(sx * 0.11, 0.86, 0);
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.66, 4, 8), mat(body)); l.position.y = -0.43; leg.add(l);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.26), mat(0x2b2520)); boot.position.set(0, -0.82, 0.04); leg.add(boot);
      g.add(leg); legs.push(leg);
      const arm = new THREE.Group(); arm.position.set(sx * 0.33, 1.42, 0);
      const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.5, 4, 8), mat(body)); a.position.y = -0.3; arm.add(a);
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(trim, { metalness: 0.7, roughness: 0.35 })); arm.add(pad);
      g.add(arm); arms.push(arm);
    }
    const sword = new THREE.Group();
    const bladeM = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.012), new THREE.MeshStandardMaterial({ color: blade, metalness: 0.95, roughness: 0.18 })); bladeM.position.y = 0.58; sword.add(bladeM);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.05), mat(trim, { metalness: 0.8 })); guard.position.y = 0.1; sword.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), mat(0x3a2a1a)); sword.add(grip);
    sword.position.set(0, -0.6, 0.08); sword.rotation.x = Math.PI / 2; arms[1].add(sword);
    g.scale.setScalar(s); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return { g, legs, arms, sword, capeM, torso };
  }
  function animateHumanoid(h, speed, t, swing = 0, swingStyle = 0) {
    const w = clamp(speed / 6, 0, 1.3), ph = t * (6 + speed * 1.2);
    h.legs[0].rotation.x = Math.sin(ph) * 0.7 * w; h.legs[1].rotation.x = -Math.sin(ph) * 0.7 * w;
    h.arms[0].rotation.x = -Math.sin(ph) * 0.5 * w;
    if (swing > 0) {
      const k = Math.sin(swing * Math.PI);
      if (swingStyle === 1) { h.arms[1].rotation.set(-2.4 + k * 3.0, 0, 0); }        // vertical
      else if (swingStyle === 2) { h.arms[1].rotation.set(-1.5, 0, 1.2 - k * 2.6); }   // horizontal
      else { h.arms[1].rotation.set(-1.2 - k * 0.6, 0, -0.9 + k * 1.9); }              // diagonal
    } else { h.arms[1].rotation.set(Math.sin(ph) * 0.5 * w - 0.25, 0, 0); }
    h.torso.position.y = 1.17 + Math.abs(Math.sin(ph)) * 0.03 * w;
    h.capeM.rotation.x = 0.08 + w * 0.35;
  }
  const player = { h: humanoid(), pos: new THREE.Vector3(), yaw: 0, vel: new THREE.Vector3(), hp: CFG.maxHp, st: CFG.staminaMax,
    state: 'idle', stateT: 0, combo: 0, comboWin: 0, skillCd: 0, iframe: 0, stun: 0, poison: 0, poisonTick: 0, potions: CFG.potions, antidotes: CFG.antidotes,
    switchCd: 0, bonus: 0, hitThisSwing: new Set(), swingStyle: 0 };
  scene.add(player.h.g);

  // ------------------------------------------------------------------ VFX
  const fx = [];
  const trailMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  function slashTrail(pos, yaw, radius, color, tilt = 0) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.55, radius, 32, 1, -1.1, 2.2), trailMat(color));
    m.position.copy(pos).setY(pos.y + 1.15); m.rotation.set(-Math.PI / 2 + tilt, 0, 0); const holder = new THREE.Group(); holder.position.copy(m.position); m.position.set(0, 0, 0); holder.add(m); holder.rotation.y = yaw; m.rotation.z = Math.PI / 2;
    scene.add(holder); fx.push({ obj: holder, life: 0.22, max: 0.22, kind: 'fade', mat: m.material });
  }
  const shardGeo = new THREE.TetrahedronGeometry(0.16);
  function shatter(pos, color = new THREE.Color(1.6, 2.4, 2.8), n = 40, spread = 1) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false }));
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 1.6 * spread, (Math.random() - 0.5) * spread));
      scene.add(m); fx.push({ obj: m, life: 1.1, max: 1.1, kind: 'shard', mat: m.material, v: new THREE.Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 6, (Math.random() - 0.5) * 7), r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0) });
    }
  }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.life -= dt; const k = clamp(f.life / f.max, 0, 1);
      if (f.kind === 'shard') { f.v.y -= 9 * dt; f.obj.position.addScaledVector(f.v, dt); f.obj.rotation.x += f.r.x * dt; f.obj.rotation.y += f.r.y * dt; }
      f.mat.opacity = k * (f.kind === 'fade' ? 0.9 : 1);
      if (f.life <= 0) { scene.remove(f.obj); f.obj.traverse(o => { if (o.isMesh) { o.geometry !== shardGeo && o.geometry.dispose(); o.material.dispose(); } }); fx.splice(i, 1); }
    }
  }
  // floating damage numbers (DOM)
  const dmgPool = [];
  function dmgNumber(pos, text, color = '#fff') {
    const el = document.createElement('div');
    el.style.cssText = `position:fixed;pointer-events:none;font:700 18px system-ui;color:${color};text-shadow:0 1px 4px #000;transform:translate(-50%,-50%);z-index:5`;
    el.textContent = text; document.body.appendChild(el); dmgPool.push({ el, p: pos.clone().setY(pos.y + 2.2), life: 0.9 });
  }
  function updateDmg(dt) {
    for (let i = dmgPool.length - 1; i >= 0; i--) {
      const d = dmgPool[i]; d.life -= dt; d.p.y += dt * 1.2; v3.copy(d.p).project(camera);
      d.el.style.left = `${(v3.x * 0.5 + 0.5) * innerWidth}px`; d.el.style.top = `${(-v3.y * 0.5 + 0.5) * innerHeight}px`; d.el.style.opacity = clamp(d.life * 2, 0, 1);
      if (d.life <= 0 || v3.z > 1) { d.el.remove(); dmgPool.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------ telegraphs (ground warnings)
  const tels = [];
  function telegraph({ shape = 'circle', x, z, r = 3, yaw = 0, arc = Math.PI * 2 / 3, len = 7, width = 2, dur = 1, pct = 0.15, onHit = null, color = 0xff4030, owner = null, after = null }) {
    const grp = new THREE.Group(); grp.position.set(x, 0.05, z); grp.rotation.y = yaw;
    let geo;
    if (shape === 'circle') geo = new THREE.CircleGeometry(r, 40);
    else if (shape === 'fan') geo = new THREE.CircleGeometry(r, 32, Math.PI / 2 - arc / 2, arc);
    else { geo = new THREE.PlaneGeometry(width, len); geo.translate(0, len / 2, 0); }
    const base = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false }));
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }));
    base.rotation.x = fill.rotation.x = -Math.PI / 2; fill.scale.setScalar(0.01); grp.add(base, fill); scene.add(grp);
    tels.push({ shape, x, z, r, yaw, arc, len, width, dur, t: 0, pct, grp, fill, onHit, owner, after });
  }
  function inTel(T, px, pz) {
    const dx = px - T.x, dz = pz - T.z;
    if (T.shape === 'circle') return Math.hypot(dx, dz) <= T.r + 0.35;
    if (T.shape === 'fan') { const d = Math.hypot(dx, dz); if (d > T.r + 0.35) return false; const a = Math.atan2(dx, dz); return Math.abs(angDiff(a, T.yaw)) <= T.arc / 2 + 0.1; }
    const fx2 = Math.sin(T.yaw), fz2 = Math.cos(T.yaw); const along = dx * fx2 + dz * fz2, side = Math.abs(dx * fz2 - dz * fx2);
    return along >= -0.4 && along <= T.len + 0.4 && side <= T.width / 2 + 0.35;
  }
  function updateTels(dt) {
    for (let i = tels.length - 1; i >= 0; i--) {
      const T = tels[i]; T.t += dt; const k = clamp(T.t / T.dur, 0, 1);
      if (T.shape === 'line') T.fill.scale.set(1, k, 1); else T.fill.scale.setScalar(Math.max(0.01, k));
      if (T.t >= T.dur) {
        if (inTel(T, player.pos.x, player.pos.z)) { if (player.iframe <= 0) { hurt(T.pct * CFG.maxHp, T.owner); T.onHit?.(); } else dmgNumber(player.pos, 'MISS', '#9fe6ff'); }
        T.after?.(); scene.remove(T.grp); T.grp.traverse(o => { if (o.isMesh) o.material.dispose(); }); tels.splice(i, 1);
      }
    }
  }
  const clearTels = () => { for (const T of tels) scene.remove(T.grp); tels.length = 0; };

  // ------------------------------------------------------------------ enemies
  const enemies = [];
  const spiderMat = new THREE.MeshStandardMaterial({ color: 0x24221f, roughness: 0.55, metalness: 0.1 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.4, 0.3), toneMapped: false });
  function makeSpider(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), spiderMat.clone()); body.scale.set(1, 0.62, 1.35); body.position.y = 1.4; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), spiderMat); head.position.set(0, 1.3, 1.05); g.add(head);
    for (const sx of [-0.15, 0.15]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), eyeMat); e.position.set(sx, 1.42, 1.45); g.add(e); }
    const legs = [];
    for (let k = 0; k < 8; k++) {
      const side = k < 4 ? 1 : -1, idx = k % 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 2.8, 5), spiderMat); leg.geometry.translate(0, -1.4, 0);
      leg.position.set(side * 0.55, 1.5, (idx - 1.5) * 0.42); leg.rotation.z = side * 1.05; leg.rotation.x = (idx - 1.5) * 0.35; g.add(leg); legs.push(leg);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, 0, z); scene.add(g);
    const e = { kind: 'spider', name: '灌木蜘蛛', g, legs, pos: g.position, hp: CFG.spider.hp, maxHp: CFG.spider.hp, r: 1.1, state: 'wander', t: 0, cd: 1 + Math.random(), lured: 0, target: new THREE.Vector3(x, 0, z), phase: Math.random() * 6, flash: 0, alive: true };
    enemies.push(e); return e;
  }
  function makeKnight(kind) {
    const dark = kind === 'dark';
    const h = humanoid(dark ? { body: 0x2a2233, trim: 0x6d5a8a, skin: 0x8a6a5c, hair: 0x9a8ac4, cape: 0x221a2c, height: 1.82, ears: true, blade: 0xb9a8e0 }
                            : { body: 0xb8c2b4, trim: 0xd9c27f, skin: 0xe8d3bd, hair: 0xd8cf9a, cape: 0x4f6b47, height: 1.84, ears: true, blade: 0xe6efe0 });
    scene.add(h.g); return h;
  }

  // ------------------------------------------------------------------ boss: Nerius
  let boss = null;
  function makeBoss() {
    const g = new THREE.Group();
    const barkM = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x4a3c33, roughness: 0.95 });
    const mossM = new THREE.MeshStandardMaterial({ color: 0x4f6b3a, roughness: 1 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 4.6, 12, 4), barkM); torso.position.y = 5.2; g.add(torso);
    const hips = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 8), barkM); hips.scale.y = 0.6; hips.position.y = 3.1; g.add(hips);
    const legs = [];
    for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 1.1, 3.0, 0); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.1, 3.2, 9), barkM); m.position.y = -1.5; l.add(m); for (let r = 0; r < 4; r++) { const root = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 6), barkM); root.position.set(Math.cos(r * 1.6) * 0.8, -2.9, Math.sin(r * 1.6) * 0.8); root.rotation.z = Math.cos(r * 1.6) * 1.1; root.rotation.x = -Math.sin(r * 1.6) * 1.1; l.add(root); } g.add(l); legs.push(l); }
    const arms = [];
    for (const sx of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(sx * 1.9, 6.6, 0);
      const up1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 3.0, 8), barkM); up1.position.y = -1.4; a.add(up1);
      const fore = new THREE.Group(); fore.position.y = -2.8; a.add(fore);
      const f1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 2.6, 8), barkM); f1.position.y = -1.2; fore.add(f1);
      for (let k = 0; k < 4; k++) { const claw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.3, 5), barkM); claw.position.set((k - 1.5) * 0.18, -2.9, 0.1); claw.rotation.x = 0.25; fore.add(claw); }
      a.rotation.z = sx * 0.35; g.add(a); arms.push(a);
    }
    const crown = new THREE.Group(); crown.position.y = 7.6; g.add(crown);
    for (let k = 0; k < 9; k++) { const ang = k / 9 * 6.283; const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 2.6 + Math.random(), 6), barkM); br.position.set(Math.cos(ang) * 0.8, 1.1, Math.sin(ang) * 0.8); br.rotation.z = Math.cos(ang) * -0.6; br.rotation.x = Math.sin(ang) * 0.6; crown.add(br); }
    for (let k = 0; k < 6; k++) { const moss = new THREE.Mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.4, 8, 6), mossM); moss.scale.y = 0.4; moss.position.set((Math.random() - 0.5) * 2.6, 3.5 + Math.random() * 4, (Math.random() - 0.5) * 2); g.add(moss); }
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.25), toneMapped: false });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), coreMat); core.position.y = 8.1; g.add(core);
    const coreLight = new THREE.PointLight(0xff3020, 30, 18, 2); coreLight.position.y = 8.1; g.add(coreLight);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.1), coreMat); eyes.position.set(0, 7.2, 1.45); g.add(eyes);
    g.traverse(o => { if (o.isMesh && o.material !== coreMat) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(HALL.x, -9, HALL.z - 6); scene.add(g);
    const total = CFG.boss.barHp * CFG.boss.bars;
    boss = { kind: 'boss', name: '邪惡樹人・涅里烏斯', g, legs, arms, crown, core, coreMat, coreLight, barkM, pos: g.position, hp: total, maxHp: total, r: CFG.boss.radius,
      state: 'rise', t: 0, cd: 2.2, act: null, actT: 0, weak: 0, flash: 0, alive: true, phase: 1, mistActive: 0, mistPos: new THREE.Vector3(), taunted: 0, nets: [], introT: 2.4 };
    enemies.push(boss); buildBossBars(); return boss;
  }
  function buildBossBars() {
    $('bname').textContent = `${boss.name}　Nerius the Evil Treant`;
    $('bbars').innerHTML = Array.from({ length: CFG.boss.bars }, (_, i) => `<div class="bar" data-i="${i}"><i></i></div>`).join('');
    $('boss').style.display = 'block';
  }
  function updateBossBars() {
    if (!boss) return;
    const per = CFG.boss.barHp; const els = $('bbars').children;
    for (let i = 0; i < els.length; i++) { // bar 0 = last to deplete (rightmost drains first)
      const v = clamp((boss.hp - i * per) / per, 0, 1);
      els[i].firstChild.style.transform = `scaleX(${v})`;
    }
  }

  // ------------------------------------------------------------------ game state
  const G = { stage: 0, playing: false, paused: false, time: 0, now: 0, bellType: 'bronze', faction: null, ally: null, enemyKnight: null,
    stirredAt: -999, vis: CFG.vis.zumfut, dmgTaken: 0, potionsUsed: 0, antidotesUsed: 0, poisoned: 0, deaths: 0, switches: 0, stageStart: 0, hurtFlash: 0, shake: 0,
    camYaw: Math.PI, camPitch: 0.32, camDist: 6.8, objective: null, checkpoint: null, ended: false, mood: '', flags: new Set() };

  // ------------------------------------------------------------------ audio
  let ac = null, master = null, sfxBus = null, music = {}, muted = false, curTrack = null;
  function ensureAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
      for (const [k, f] of Object.entries(TRACKS)) {
        const el = new Audio(); el.crossOrigin = 'anonymous'; el.loop = true; el.preload = 'auto'; el.src = RAW + f;
        try { const src = ac.createMediaElementSource(el), lp = ac.createBiquadFilter(), g = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 9000; g.gain.value = 0; src.connect(lp).connect(g).connect(master); music[k] = { el, lp, g }; } catch { }
      }
      startAmb();
    } catch { ac = null; }
  }
  function playTrack(k) {
    if (!ac || curTrack === k) return; curTrack = k;
    for (const [name, m] of Object.entries(music)) {
      if (name === k) { m.el.play().catch(() => {}); m.g.gain.setTargetAtTime(0.32, ac.currentTime, 1.2); }
      else { m.g.gain.setTargetAtTime(0, ac.currentTime, 0.8); setTimeout(() => { if (curTrack !== name) m.el.pause(); }, 3000); }
    }
  }
  function noiseBuf(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  let windG;
  function startAmb() { const s = ac.createBufferSource(); s.buffer = noiseBuf(3); s.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; windG = ac.createGain(); windG.gain.value = 0.035; s.connect(lp).connect(windG).connect(master); s.start(); }
  function tone(f, dur, type = 'sine', vol = 0.2, delay = 0, decay = true) {
    if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); if (decay) g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, f0, f1, vol = 0.4, type = 'bandpass') {
    if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuf(dur + 0.05);
    const bp = ac.createBiquadFilter(); bp.type = type; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp).connect(g).connect(sfxBus); s.start(t);
  }
  const sfx = {
    swing: () => noise(0.22, 700, 3400, 0.35),
    skill: () => { noise(0.4, 400, 5000, 0.5); tone(880, 0.35, 'triangle', 0.12); tone(1320, 0.3, 'triangle', 0.08, 0.05); },
    hit: () => { noise(0.12, 2400, 900, 0.5); tone(180, 0.12, 'square', 0.08); },
    hurt: () => { noise(0.25, 300, 120, 0.6, 'lowpass'); tone(90, 0.2, 'sawtooth', 0.12); },
    dodge: () => noise(0.25, 1800, 500, 0.25),
    bell: (muf) => { const f0 = muf ? 330 : 660; for (const [r, a] of [[1, 1], [2, 0.5], [2.4, 0.35], [3, 0.25], [4.2, 0.12]]) tone(f0 * r, (muf ? 0.5 : 3.2) / r * 1.4, 'sine', 0.16 * a); },
    hiss: () => noise(0.5, 4000, 2000, 0.18, 'highpass'),
    roar: () => { tone(55, 1.4, 'sawtooth', 0.22); noise(1.2, 200, 80, 0.5, 'lowpass'); },
    inhale: () => { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(); s.buffer = noiseBuf(1.6); const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(1400, t + 1.5); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); s.connect(bp).connect(g).connect(sfxBus); s.start(t); },
    poison: () => { noise(0.9, 600, 150, 0.45, 'lowpass'); tone(70, 0.8, 'sine', 0.2); },
    stomp: () => { tone(48, 0.6, 'sine', 0.4); noise(0.4, 300, 60, 0.6, 'lowpass'); },
    crystal: () => { tone(1568, 0.5, 'triangle', 0.12); tone(2093, 0.6, 'triangle', 0.1, 0.08); },
    switch: () => { tone(660, 0.12, 'square', 0.1); tone(990, 0.18, 'square', 0.1, 0.1); },
    shatter: () => { for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 1600, 0.4, 'triangle', 0.06, i * 0.03); noise(0.5, 6000, 2500, 0.3, 'highpass'); },
    victory: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.9, 'triangle', 0.14, i * 0.18)); },
  };

  // ------------------------------------------------------------------ HUD helpers
  let bannerT = 0, promptT = 0;
  function banner(main, sub = '', t = 2.6) { $('bmain').textContent = main; $('bsub').textContent = sub; $('banner').style.opacity = 1; bannerT = t; }
  function prompt(text, t = 2.4) { $('prompt').textContent = text; $('prompt').classList.add('on'); promptT = t; }
  function setObjective(stageLabel, text, pos = null, hideFar = false) { $('ostage').textContent = stageLabel; $('otext').innerHTML = text; G.objective = pos ? { pos: pos.clone(), hideFar } : null; }
  function updateHud() {
    const k = player.hp / CFG.maxHp; $('hpfill').style.transform = `scaleX(${k})`;
    $('hpbar').className = 'bar' + (k < 0.25 ? ' crit' : k < 0.5 ? ' low' : '');
    $('stfill').style.transform = `scaleX(${player.st / CFG.staminaMax})`;
    $('hptext').textContent = `${Math.ceil(player.hp)} / ${CFG.maxHp}`; $('cpot').textContent = player.potions; $('cant').textContent = player.antidotes;
    $('pois').textContent = player.poison > 0 ? `中毒 ${Math.ceil(player.poison)}s` : '';
    $('poisonfx').style.opacity = player.poison > 0 ? 1 : 0;
    $('damage').style.opacity = clamp(G.hurtFlash, 0, 1);
  }
  const mini = $('mini').getContext('2d');
  function drawMini() {
    const W = 264, R = W / 2, scale = G.stage === 3 ? 4.2 : 1.6; mini.clearRect(0, 0, W, W);
    mini.save(); mini.beginPath(); mini.arc(R, R, R - 2, 0, 6.283); mini.clip();
    mini.fillStyle = G.stage === 3 ? 'rgba(30,24,20,.78)' : 'rgba(26,34,28,.72)'; mini.fillRect(0, 0, W, W);
    const toMini = (x, z) => { const dx = x - player.pos.x, dz = z - player.pos.z; const c = Math.cos(G.camYaw), s = Math.sin(G.camYaw); return [R - (dx * c - dz * s) * scale, R - (dx * s + dz * c) * scale]; };
    if (G.stage === 3) { const [cx, cz] = toMini(HALL.x, HALL.z); mini.strokeStyle = 'rgba(235,231,223,.5)'; mini.lineWidth = 2; mini.beginPath(); mini.arc(cx, cz, CFG.boss.arena * scale, 0, 6.283); mini.stroke(); }
    else {
      mini.strokeStyle = 'rgba(217,194,127,.25)'; mini.lineWidth = 6; mini.beginPath();
      for (let z = -60; z <= 380; z += 10) { const [a, b] = toMini(pathX(z), z); z === -60 ? mini.moveTo(a, b) : mini.lineTo(a, b); } mini.stroke();
      for (const b of baobabs) { const [a, c] = toMini(b.x, b.z); mini.fillStyle = 'rgba(160,130,100,.7)'; mini.beginPath(); mini.arc(a, c, 16 * scale, 0, 6.283); mini.fill(); }
      for (const b of bells) { const [a, c] = toMini(b.x, b.z); mini.fillStyle = b.hung ? '#7FD3E6' : 'rgba(217,194,127,.9)'; mini.beginPath(); mini.arc(a, c, 5, 0, 6.283); mini.fill(); }
    }
    for (const e of enemies) if (e.alive && e.pos.distanceTo(player.pos) < 70) { const [a, c] = toMini(e.pos.x, e.pos.z); mini.fillStyle = '#E0574C'; mini.beginPath(); mini.arc(a, c, e.kind === 'boss' ? 8 : 4, 0, 6.283); mini.fill(); }
    if (G.ally) { const [a, c] = toMini(G.ally.pos.x, G.ally.pos.z); mini.fillStyle = '#9BD67A'; mini.beginPath(); mini.arc(a, c, 4.5, 0, 6.283); mini.fill(); }
    if (G.objective) { const [a, c] = toMini(G.objective.pos.x, G.objective.pos.z); mini.strokeStyle = '#D9C27F'; mini.lineWidth = 3; mini.beginPath(); mini.arc(clamp(a, 8, W - 8), clamp(c, 8, W - 8), 7 + Math.sin(G.now * 5) * 2, 0, 6.283); mini.stroke(); }
    mini.restore();
    mini.save(); mini.translate(R, R); mini.rotate(-(player.yaw - G.camYaw)); mini.fillStyle = '#fff'; mini.beginPath(); mini.moveTo(0, -9); mini.lineTo(6, 6); mini.lineTo(-6, 6); mini.closePath(); mini.fill(); mini.restore();
    mini.strokeStyle = 'rgba(235,231,223,.35)'; mini.lineWidth = 2; mini.beginPath(); mini.arc(R, R, R - 2, 0, 6.283); mini.stroke();
  }
  function updateArrow() {
    const w = $('arrowWrap'); const o = G.objective;
    if (!o || G.paused) { w.style.display = 'none'; return; }
    const dist = Math.hypot(o.pos.x - player.pos.x, o.pos.z - player.pos.z);
    if (o.hideFar && dist > 40) { w.style.display = 'none'; return; }
    v3.set(o.pos.x, 2.5, o.pos.z).project(camera);
    let x = (v3.x * 0.5 + 0.5) * innerWidth, y = (-v3.y * 0.5 + 0.5) * innerHeight; const behind = v3.z > 1;
    const m = 60, on = !behind && x > m && x < innerWidth - m && y > m && y < innerHeight - m;
    let ang = 0;
    if (!on) { const cx = innerWidth / 2, cy = innerHeight / 2; let dx = x - cx, dy = y - cy; if (behind) { dx = -dx; dy = -dy; } ang = Math.atan2(dy, dx) + Math.PI / 2; const s = Math.min((cx - m) / Math.abs(dx || 1e-3), (cy - m) / Math.abs(dy || 1e-3)); x = cx + dx * s; y = cy + dy * s; }
    w.style.display = 'block'; w.style.left = `${x}px`; w.style.top = `${y}px`; $('arrow').style.transform = `rotate(${on ? Math.PI : ang}rad)`; $('arrowd').textContent = `${Math.round(dist)} m`;
  }

  // ------------------------------------------------------------------ input
  const keys = new Set(); const pressed = new Set();
  addEventListener('keydown', (e) => { if (!keys.has(e.code)) pressed.add(e.code); keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const stickEl = $('stick'), knob = stickEl.firstElementChild; let move = { x: 0, y: 0 }, moveId = null, lookId = null, last = {}, origin = null;
  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio(); const touch = e.pointerType === 'touch';
    if (touch && e.clientX < innerWidth * 0.45 && moveId === null) { moveId = e.pointerId; origin = { x: e.clientX, y: e.clientY }; stickEl.style.display = 'block'; stickEl.style.left = `${e.clientX - 60}px`; stickEl.style.top = `${e.clientY - 60}px`; }
    else if (lookId === null) { lookId = e.pointerId; if (!touch && e.button === 0) last.clickStart = { x: e.clientX, y: e.clientY, t: performance.now() }; }
    last[e.pointerId] = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = last[e.pointerId]; if (!p) return;
    if (e.pointerId === moveId) { const dx = clamp(e.clientX - origin.x, -50, 50), dy = clamp(e.clientY - origin.y, -50, 50); move = { x: dx / 50, y: dy / 50 }; knob.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (e.pointerId === lookId) { G.camYaw -= (e.clientX - p.x) * 0.005; G.camPitch = clamp(G.camPitch + (e.clientY - p.y) * 0.003, -0.15, 1.05); }
    last[e.pointerId] = { x: e.clientX, y: e.clientY };
  });
  const release = (e) => {
    if (e.pointerId === moveId) { moveId = null; move = { x: 0, y: 0 }; stickEl.style.display = 'none'; knob.style.transform = ''; }
    if (e.pointerId === lookId) { lookId = null; const c = last.clickStart; if (c && e.pointerType !== 'touch' && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 6 && performance.now() - c.t < 300) pressed.add('Attack'); last.clickStart = null; }
    delete last[e.pointerId];
  };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { G.camDist = clamp(G.camDist + e.deltaY * 0.004, 4.5, 11); }, { passive: true });
  const padHold = new Set();
  const bindPad = (id, code, hold = false) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); ensureAudio(); pressed.add(code); if (hold) padHold.add(code); b.classList.add('on'); }); const up = () => { padHold.delete(code); b.classList.remove('on'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up); };
  bindPad('b-atk', 'Attack', true); bindPad('b-skill', 'KeyK'); bindPad('b-dodge', 'Space'); bindPad('b-switch', 'KeyQ'); bindPad('b-pot', 'KeyR'); bindPad('b-anti', 'KeyE');
  $('b-pause').addEventListener('click', () => togglePause());
  $('b-mute').addEventListener('click', () => { ensureAudio(); muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; $('b-mute').textContent = muted ? '音效 關' : '音效 開'; });
  $('b-resume').addEventListener('click', () => togglePause(false));
  $('b-restart').addEventListener('click', () => { togglePause(false); restartStage(); });
  $('b-again').addEventListener('click', () => location.reload());
  $('b-walk').addEventListener('click', () => { location.href = './walk.html'; });
  document.querySelectorAll('#bellpick button').forEach(b => b.addEventListener('click', () => { G.bellType = b.dataset.bell; document.querySelectorAll('#bellpick button').forEach(x => x.classList.toggle('sel', x === b)); }));
  $('b-start').addEventListener('click', () => { ensureAudio(); $('intro').classList.remove('on'); beginStage(1); });
  $('b-dark').addEventListener('click', () => chooseFaction('dark'));
  $('b-forest').addEventListener('click', () => chooseFaction('forest'));
  function togglePause(force) { if (!G.playing || G.ended) return; G.paused = force ?? !G.paused; $('pause').classList.toggle('on', G.paused); if (ac) G.paused ? ac.suspend() : ac.resume(); }

  // ------------------------------------------------------------------ combat helpers
  function hurt(amount, src) {
    if (G.ended) return;
    player.hp = Math.max(0, player.hp - amount); G.dmgTaken += amount; G.hurtFlash = 0.8; G.shake = Math.min(0.5, G.shake + amount / CFG.maxHp * 2.2);
    sfx.hurt(); dmgNumber(player.pos, `-${Math.round(amount)}`, '#ff7a6a');
    if (player.hp <= 0) die();
  }
  function heal(amount) { player.hp = Math.min(CFG.maxHp, player.hp + amount); }
  function stir() { if (G.stage <= 2) G.stirredAt = G.now; }
  function nearestEnemy(range) { let best = null, bd = range; for (const e of enemies) if (e.alive && e.state !== 'rise') { const d = e.pos.distanceTo(player.pos) - e.r; if (d < bd) { bd = d; best = e; } } return best; }
  function damageEnemy(e, base, isSkill) {
    let dmg = base * (0.9 + Math.random() * 0.2) * (player.bonus > 0 ? CFG.switchBonus : 1);
    if (e.kind === 'boss' && e.weak > 0) dmg *= 1.6;
    e.hp -= dmg; e.flash = 0.12; sfx.hit(); dmgNumber(e.pos.clone().setY(e.kind === 'boss' ? 6 : 0.4), `${Math.round(dmg)}`, isSkill ? '#ffd76a' : e.weak > 0 ? '#ffb27a' : '#ffffff');
    if (e.kind === 'spider') { e.state = 'chase'; e.stagger = 0.25; }
    if (e.hp <= 0) killEnemy(e);
    if (e.kind === 'boss') updateBossBars();
  }
  function killEnemy(e) {
    if (!e.alive) return; e.alive = false; sfx.shatter();
    shatter(e.pos.clone().setY(e.kind === 'boss' ? 4 : 1.2), e.kind === 'boss' ? new THREE.Color(2.8, 1.2, 0.8) : undefined, e.kind === 'boss' ? 140 : 40, e.kind === 'boss' ? 4 : 1.2);
    scene.remove(e.g);
    if (e.kind === 'knight') onKnightDefeated();
    if (e.kind === 'boss') onBossDefeated();
  }
  function playerAttack(isSkill) {
    const reach = isSkill ? 3.7 : 2.9, arc = isSkill ? 2.4 : 1.9;
    const tgt = nearestEnemy(7); if (tgt) player.yaw = Math.atan2(tgt.pos.x - player.pos.x, tgt.pos.z - player.pos.z);
    for (const e of enemies) {
      if (!e.alive || e.state === 'rise' || player.hitThisSwing.has(e)) continue;
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) - e.r;
      if (d <= reach && Math.abs(angDiff(Math.atan2(dx, dz), player.yaw)) <= arc / 2) { player.hitThisSwing.add(e); damageEnemy(e, isSkill ? CFG.skill.dmg : CFG.combo[player.combo].dmg, isSkill); }
    }
    stir();
  }

  // ------------------------------------------------------------------ stages
  function placePlayer(x, z, yaw) { player.pos.set(x, 0, z); player.yaw = yaw; G.camYaw = yaw + Math.PI; player.h.g.position.copy(player.pos); }
  function clearEnemies(keepBoss = false) { for (const e of enemies) if (e.alive && !(keepBoss && e.kind === 'boss')) scene.remove(e.g); enemies.length = 0; clearTels(); }
  function snapshot() { G.checkpoint = { hp: player.hp, potions: player.potions, antidotes: player.antidotes }; }
  function setWorld(which) {
    const inHall = which === 'hall'; hall.visible = inHall; forest.visible = !inHall;
    sun.castShadow = !inHall;
    if (inHall) { scene.fog.density = 1.73 / CFG.vis.hall; hemi.intensity = 0.28; hemi.color.set(0x9aa6c0); hemi.groundColor.set(0x2a2018); sun.intensity = 0.0; scene.environmentIntensity = 0.15; }
    else { hemi.intensity = 1.0; hemi.color.set(0xdfe7e2); hemi.groundColor.set(0x39422f); sun.intensity = 2.1; scene.environmentIntensity = 0.35; }
  }
  function beginStage(n) {
    G.stage = n; G.playing = true; G.ended = false; G.stageStart = G.time; player.state = 'idle'; player.stun = 0; player.poison = 0;
    clearEnemies();
    if (n === 1) {
      setWorld('forest'); placePlayer(0, -60, 0);
      bells.forEach(b => { b.hung = false; b.hold = 0; b.bell.visible = false; b.ring.visible = true; });
      for (let i = 0; i < 5; i++) { const z = 60 + i * 55 + rnd() * 20; makeSpider(pathX(z) + (rnd() < 0.5 ? -1 : 1) * (14 + rnd() * 16), z); }
      setObjective('STAGE 1　霧中鈴聲', `掛起三只指標鈴（<b>0</b> / 3）<br><small>${G.bellType === 'bronze' ? '銅鈴：會引來蜘蛛' : '消音鈴：40 m 內才聽得見目標'}</small>`, new THREE.Vector3(bells[0].x, 0, bells[0].z), G.bellType === 'muffled');
      banner('霧 中 鈴 聲', 'STAGE 1 — 戰鬥會攪散霧，20 秒後霧會回流'); playTrack('town'); G.mood = 'dawn';
    }
    if (n === 2) {
      setWorld('forest'); if (G.stageStart === 0 || player.pos.z < 250) placePlayer(pathX(280), 285, 0);
      bells.forEach(b => { b.hung = true; b.bell.visible = true; b.ring.visible = false; });
      setObjective('STAGE 2　兩名騎士', '循著金屬撞擊聲，找到霧中的空地', CLEARING);
      banner('兩 名 騎 士', 'STAGE 2 — 選邊之後不可更換'); playTrack('war'); G.mood = 'dusk';
      G.duel = makeDuel(); G.faction = null; G.ally = null;
    }
    if (n === 3) {
      setWorld('hall'); placePlayer(HALL.x, HALL.z + 18, Math.PI); makeBoss();
      G.ally = G.ally || makeAlly(G.faction || 'dark'); G.ally.pos.set(HALL.x + 3, 0, HALL.z + 17); G.ally.h.g.visible = true;
      setObjective('STAGE 3　枯根之廳', '擊敗邪惡樹人・涅里烏斯<br><small>第 3 條血起會吐毒霧：聽到吸氣聲就往場邊撤</small>', null);
      banner('枯 根 之 廳', 'BOSS — NERIUS THE EVIL TREANT', 3.2); playTrack('boss'); G.mood = 'dusk'; sfx.roar(); G.shake = 0.6;
    }
    snapshot();
  }
  function restartStage() {
    if (G.checkpoint) Object.assign(player, { hp: Math.max(G.checkpoint.hp, CFG.maxHp * 0.6), potions: G.checkpoint.potions, antidotes: G.checkpoint.antidotes });
    if (boss) { scene.remove(boss.g); boss = null; $('boss').style.display = 'none'; }
    if (G.duel) { G.duel.dark.g.visible = G.duel.forest.g.visible = false; }
    if (G.stage !== 3 && G.ally) { scene.remove(G.ally.h.g); G.ally = null; }
    spirit.visible = false; spiritLight.intensity = 0; $('end').classList.remove('on'); beginStage(G.stage);
  }
  function die() {
    G.deaths++; G.ended = true; clearTels();
    $('endtitle').textContent = '你在霧中倒下'; $('endbody').innerHTML = `HP 歸零。<br>可以從本關開頭重新挑戰，道具保留關卡開始時的數量。`;
    $('b-again').textContent = '從本關重來'; $('b-again').onclick = () => { $('b-again').onclick = () => location.reload(); $('b-again').textContent = '再玩一次'; restartStage(); };
    setTimeout(() => $('end').classList.add('on'), 700);
  }

  // stage 2: duel & ally
  function makeDuel() {
    const dark = makeKnight('dark'), forestK = makeKnight('forest');
    dark.g.position.set(CLEARING.x - 1.6, 0, CLEARING.z); forestK.g.position.set(CLEARING.x + 1.6, 0, CLEARING.z);
    dark.g.rotation.y = Math.PI / 2; forestK.g.rotation.y = -Math.PI / 2;
    return { dark, forest: forestK, t: 0, triggered: false };
  }
  function makeAlly(kind) {
    const h = G.duel ? G.duel[kind] : makeKnight(kind);
    return { kind, h, pos: h.g.position, yaw: 0, atkT: 0, line: 0, taunt: 0 };
  }
  function chooseFaction(kind) {
    $('choose').classList.remove('on'); G.paused = false; G.faction = kind; G.flags.add(kind === 'dark' ? 'flag_f003_elfwar_side_dark' : 'flag_f003_elfwar_side_forest');
    const foeKind = kind === 'dark' ? 'forest' : 'dark';
    G.ally = makeAlly(kind);
    const foeH = G.duel[foeKind];
    const foe = { kind: 'knight', name: foeKind === 'dark' ? '黑暗精靈騎士' : '森林精靈聖騎士', h: foeH, g: foeH.g, pos: foeH.g.position, hp: CFG.knight.hp, maxHp: CFG.knight.hp, r: 0.7, state: 'fight', t: 0, cd: 1.2, act: null, actT: 0, flash: 0, alive: true, target: 'player' };
    enemies.push(foe); G.enemyKnight = foe;
    banner(kind === 'dark' ? '選定：黑暗精靈' : '選定：森林精靈', '此選擇不可更換——擊退另一名騎士', 2.6);
    setObjective('STAGE 2　兩名騎士', `與${kind === 'dark' ? '黑暗精靈騎士' : '森林精靈聖騎士'}並肩，擊退${foe.name}<br><small>Q：Switch 換手，讓夥伴接下攻擊</small>`, null);
    G.duel.triggered = true; snapshot();
  }
  function onKnightDefeated() {
    if (G.faction === 'dark') G.flags.add('flag_f003_kizmel_survived');
    banner('勝 利', G.faction === 'dark' ? '黑暗精靈騎士活了下來——封測的結局被改寫了' : '聖騎士收劍：「人族的劍，比我想的乾淨。」', 3.2);
    spirit.visible = true; spiritLight.intensity = 40;
    setObjective('STAGE 2　兩名騎士', '跟著騎士走向發光的靈樹，傳送到迷宮頂層', spirit.position.clone().add(new THREE.Vector3(0, 0, -3.2)));
    G.enemyKnight = null;
  }
  function onBossDefeated() {
    $('boss').style.display = 'none'; G.ended = true; clearTels(); sfx.victory(); G.mood = '';
    banner('樓 層 攻 略', 'FLOOR 003 CLEARED — 第 4 層轉移門已開啟', 4);
    G.flags.add(G.bellType === 'bronze' ? 'flag_f003_mist_bells_hung' : 'flag_f003_mist_bells_muffled');
    const t = G.time - 0; const mm = Math.floor(t / 60), ss = Math.floor(t % 60);
    const dmgPct = G.dmgTaken / CFG.maxHp;
    const title = G.potionsUsed === 0 && dmgPct < 0.6 ? '霧中的劍舞者' : G.bellType === 'muffled' ? '靜鈴之人' : G.switches >= 4 ? '換手的默契' : '迷霧森林的生還者';
    $('endtitle').textContent = '🏆 FLOOR 003 CLEAR';
    $('endbody').innerHTML = `用時　<b>${mm} 分 ${String(ss).padStart(2, '0')} 秒</b><br>受到傷害　<b>${Math.round(G.dmgTaken)}</b>（最大 HP 的 ${Math.round(dmgPct * 100)}%）<br>`
      + `藥水／解毒　<b>${G.potionsUsed}</b> ／ <b>${G.antidotesUsed}</b>　Switch　<b>${G.switches}</b> 次<br>陣營　<b>${G.faction === 'forest' ? '森林精靈' : '黑暗精靈'}</b>　鈴　<b>${G.bellType === 'bronze' ? '銅鈴' : '消音鈴'}</b><br>`
      + `稱號　<b style="font-size:19px">「${title}」</b><br><small>寫入的 World Flags：${[...G.flags].map(f => `<code>${f}</code>`).join('、')}</small>`;
    setTimeout(() => $('end').classList.add('on'), 2600);
  }

  // ------------------------------------------------------------------ AI updates
  function updateSpider(e, dt) {
    e.cd -= dt; e.lured = Math.max(0, e.lured - dt); e.stagger = Math.max(0, (e.stagger || 0) - dt);
    const d = e.pos.distanceTo(player.pos);
    const sense = CFG.spider.sense * (G.vis > 40 ? 1.6 : 1);
    if (e.state === 'wander' && (d < sense || e.lured > 0)) { e.state = 'chase'; sfx.hiss(); }
    let tx = e.target.x, tz = e.target.z, speed = 1.3;
    if (e.state === 'wander') { if (Math.hypot(e.pos.x - tx, e.pos.z - tz) < 1.5) e.target.set(e.pos.x + (Math.random() - 0.5) * 30, 0, clamp(e.pos.z + (Math.random() - 0.5) * 30, 30, 380)); }
    else if (e.state === 'chase') {
      tx = player.pos.x; tz = player.pos.z; speed = CFG.spider.speed;
      if (d < 2.6 && e.cd <= 0) {
        e.state = 'bite'; e.actT = CFG.spider.biteTel; const yaw = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z); e.g.rotation.y = yaw;
        telegraph({ shape: 'fan', x: e.pos.x, z: e.pos.z, r: 3.0, yaw, arc: 1.4, dur: CFG.spider.biteTel, pct: CFG.spider.bitePct, owner: e });
      }
      if (d > 45 && e.lured <= 0) e.state = 'wander';
    }
    if (e.state === 'bite') { e.actT -= dt; speed = 0; if (e.actT <= 0) { e.state = 'chase'; e.cd = 1.4 + Math.random(); } }
    if (e.stagger > 0) speed = 0;
    const dx = tx - e.pos.x, dz = tz - e.pos.z, len = Math.hypot(dx, dz);
    if (len > 0.1 && speed > 0 && (e.state !== 'chase' || d > 2.0)) { e.pos.x += dx / len * speed * dt; e.pos.z += dz / len * speed * dt; e.g.rotation.y = Math.atan2(dx, dz); }
    e.phase += dt * (speed > 2 ? 14 : 6);
    e.legs.forEach((l, k) => { l.rotation.x = ((k % 4) - 1.5) * 0.35 + Math.sin(e.phase + k * 1.7) * 0.28; });
    e.g.children[0].material.emissive?.setScalar(e.flash > 0 ? 0.6 : 0);
  }
  function updateKnightFoe(e, dt) {
    const targetIsAlly = G.ally && G.ally.taunt > 0; const tp = targetIsAlly ? G.ally.pos : player.pos;
    const dx = tp.x - e.pos.x, dz = tp.z - e.pos.z, d = Math.hypot(dx, dz); const yaw = Math.atan2(dx, dz);
    e.cd -= dt; let speed = 0;
    if (e.act) {
      e.actT -= dt; const k = 1 - e.actT / e.act.dur;
      if (e.act.kind === 'lunge' && e.actT < 0.15 && !e.act.moved) { e.act.moved = true; e.pos.x += Math.sin(e.act.yaw) * 5; e.pos.z += Math.cos(e.act.yaw) * 5; }
      animateHumanoid(e.h, 0, G.now, clamp(k, 0, 1), e.act.kind === 'lunge' ? 1 : 2);
      if (e.actT <= -0.35) { e.act = null; e.cd = 1.1 + Math.random() * 0.8; }
    } else {
      e.g.rotation.y = yaw;
      if (d > 2.4) speed = CFG.knight.speed;
      if (e.cd <= 0 && d < 7) {
        if (d > 3.2 || Math.random() < 0.4) { e.act = { kind: 'lunge', dur: 0.9, yaw }; telegraph({ shape: 'line', x: e.pos.x, z: e.pos.z, yaw, len: 6.5, width: 1.8, dur: 0.9, pct: 0.14, owner: e }); }
        else { e.act = { kind: 'sweep', dur: 0.8, yaw }; telegraph({ shape: 'fan', x: e.pos.x, z: e.pos.z, r: 3.6, yaw, arc: 2.1, dur: 0.8, pct: 0.12, owner: e }); }
        e.actT = e.act.dur; e.g.rotation.y = yaw;
      }
      if (speed) { e.pos.x += dx / d * speed * dt; e.pos.z += dz / d * speed * dt; }
      animateHumanoid(e.h, speed, G.now);
    }
  }
  function updateAlly(dt) {
    const A = G.ally; if (!A) return;
    A.taunt = Math.max(0, A.taunt - dt); A.atkT -= dt;
    const foe = G.stage === 3 ? (boss && boss.alive ? boss : null) : G.enemyKnight;
    let tx, tz, speed = 0;
    if (foe && foe.alive) {
      const want = A.taunt > 0 ? foe.r + 1.6 : foe.r + 3.2;
      const ang = A.taunt > 0 ? Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z) : Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z) + 1.2;
      tx = foe.pos.x + Math.sin(ang) * want; tz = foe.pos.z + Math.cos(ang) * want;
      if (A.atkT <= 0 && A.pos.distanceTo(foe.pos) < foe.r + 4) { A.atkT = 0.9; foe.hp -= 34 + Math.random() * 16; foe.flash = 0.08; A.swing = 0.35; if (foe.hp <= 0) killEnemy(foe); if (foe === boss) updateBossBars(); }
    } else { tx = player.pos.x - Math.sin(player.yaw) * 2.5 + 1.5; tz = player.pos.z - Math.cos(player.yaw) * 2.5; }
    const dx = tx - A.pos.x, dz = tz - A.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.6) { speed = Math.min(d * 2.5, 7.5); A.pos.x += dx / d * speed * dt; A.pos.z += dz / d * speed * dt; }
    const face = foe && foe.alive ? Math.atan2(foe.pos.x - A.pos.x, foe.pos.z - A.pos.z) : Math.atan2(dx, dz);
    A.h.g.rotation.y = face; A.swing = Math.max(0, (A.swing || 0) - dt);
    animateHumanoid(A.h, speed, G.now + 1.3, A.swing > 0 ? 1 - A.swing / 0.35 : 0, 2);
  }
  // Boss behaviour (boss.md)：Phase 1 枝臂橫掃／根刺突襲／拔根踏步；Phase 2 加腐葉毒霧／根網；Phase 3 狂暴
  function bossPhase() { const k = boss.hp / boss.maxHp; return k > 0.5 ? 1 : k > 0.25 ? 2 : 3; }
  function updateBoss(dt) {
    const B = boss; B.t += dt; B.flash = Math.max(0, B.flash - dt); B.weak = Math.max(0, B.weak - dt);
    // core pulse & lighting
    const pulse = 0.5 + 0.5 * Math.sin(G.now * (B.phase === 3 ? 7 : 3.5));
    B.coreMat.color.setRGB(2.0 + pulse * 1.6 + (B.weak > 0 ? 1.5 : 0), 0.3 + (B.weak > 0 ? 1.2 : 0), 0.22);
    B.coreLight.intensity = 18 + pulse * 26 + (B.weak > 0 ? 40 : 0);
    B.barkM.emissive.setRGB(B.flash > 0 ? 0.5 : B.phase === 3 ? 0.25 + pulse * 0.25 : 0, B.flash > 0 ? 0.5 : 0.05, B.flash > 0 ? 0.5 : 0.02);
    if (B.state === 'rise') {
      B.introT -= dt; B.pos.y = lerp(-9, 0, smooth(0, 1, 1 - B.introT / 2.4)); G.shake = Math.max(G.shake, 0.15);
      if (B.introT <= 0) { B.state = 'fight'; B.pos.y = 0; }
      return;
    }
    const ph = bossPhase(); if (ph !== B.phase) { B.phase = ph; if (ph === 2) banner('毒 霧', '正式版新增——封測沒有的廣域毒技', 2.6); if (ph === 3) { banner('枯 萎 狂 暴', '每次毒霧後有 2 秒硬直，集中輸出節瘤！', 2.8); G.mood = 'warning'; sfx.roar(); } }
    if (B.mistActive > 0) { // lingering poison mist
      B.mistActive -= dt; poisonLight.intensity = clamp(B.mistActive, 0, 1) * 40; poisonLight.position.set(B.mistPos.x - HALL.x, 2, B.mistPos.z - HALL.z);
      if (Math.hypot(player.pos.x - B.mistPos.x, player.pos.z - B.mistPos.z) < 13) { if (player.poison <= 0) { G.poisoned++; prompt('中毒！按 E 使用解毒結晶'); } player.poison = Math.max(player.poison, 6); }
      if (B.mistActive <= 0) { scene.remove(B.mistMesh); B.mistMesh = null; poisonLight.intensity = 0; }
    }
    // nets
    for (let i = B.nets.length - 1; i >= 0; i--) { const n = B.nets[i]; n.life -= dt; if (n.life <= 0 || n.hp <= 0) { scene.remove(n.mesh); B.nets.splice(i, 1); } }
    const target = G.ally && G.ally.taunt > 0 ? G.ally.pos : player.pos;
    const dx = target.x - B.pos.x, dz = target.z - B.pos.z, d = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    const rate = B.phase === 3 ? 0.7 : 1;
    if (B.act) {
      B.actT -= dt; const a = B.act;
      if (a.kind === 'sweep') { const k = 1 - B.actT / a.dur; B.arms[a.side].rotation.x = -k * 1.6; B.arms[a.side].rotation.z = (a.side ? -1 : 1) * (0.35 + k * 0.9); }
      if (a.kind === 'stomp') { B.g.rotation.x = Math.min(0.25, (1 - B.actT / a.dur) * 0.3); }
      if (a.kind === 'mist') { B.crown.scale.setScalar(1 - (1 - B.actT / a.dur) * 0.25); }
      if (B.actT <= -a.recover) { B.act = null; B.cd = (1.0 + Math.random() * 0.8) * rate; B.g.rotation.x = 0; B.crown.scale.setScalar(1); B.arms.forEach((arm, i) => { arm.rotation.x = 0; arm.rotation.z = (i ? 1 : -1) * -0.35; }); }
    } else {
      B.cd -= dt; B.g.rotation.y += angDiff(yaw, B.g.rotation.y) * Math.min(1, dt * 2.2);
      if (d > 7) { B.pos.x += dx / d * 1.8 * dt; B.pos.z += dz / d * 1.8 * dt; B.legs[0].rotation.x = Math.sin(G.now * 2.5) * 0.25; B.legs[1].rotation.x = -Math.sin(G.now * 2.5) * 0.25; }
      if (B.cd <= 0) bossAct(d, yaw);
    }
    // keep inside arena
    const ox = B.pos.x - HALL.x, oz = B.pos.z - HALL.z, od = Math.hypot(ox, oz); if (od > CFG.boss.arena - 4) { B.pos.x = HALL.x + ox / od * (CFG.boss.arena - 4); B.pos.z = HALL.z + oz / od * (CFG.boss.arena - 4); }
  }
  function bossAct(d, yaw) {
    const B = boss, ph = B.phase, roll = Math.random();
    const options = [];
    if (d < 9) options.push('sweep', 'stomp'); options.push('spike');
    if (ph >= 2 && G.now - (B.lastMist || -99) > (ph === 3 ? 13 : 18)) options.push('mist', 'mist');
    if (ph >= 2 && roll < 0.25) options.push('net');
    const pick = options[Math.floor(Math.random() * options.length)];
    if (pick === 'sweep') {
      const side = Math.random() < 0.5 ? 0 : 1; B.act = { kind: 'sweep', dur: 1.0, recover: 1.1, side }; B.actT = 1.0;
      telegraph({ shape: 'fan', x: B.pos.x, z: B.pos.z, r: 7.5, yaw, arc: Math.PI * 2 / 3, dur: 1.0, pct: 0.18, owner: B, after: () => { G.shake = 0.3; noise(0.3, 900, 200, 0.5); } });
      noise(1.0, 300, 900, 0.2); // branch creak
    } else if (pick === 'stomp') {
      B.act = { kind: 'stomp', dur: 0.9, recover: 0.4 }; B.actT = 0.9;
      telegraph({ shape: 'circle', x: B.pos.x, z: B.pos.z, r: 5.2, dur: 0.9, pct: 0.15, owner: B, onHit: () => { player.stun = 1.0; prompt('被震倒了！'); }, after: () => { sfx.stomp(); G.shake = 0.6; B.weak = 2.0; prompt('主根外露！攻擊傷害提升', 1.6); } });
    } else if (pick === 'spike') {
      const n = ph === 3 ? 5 : 3; B.act = { kind: 'spike', dur: 1.2, recover: 0.6 }; B.actT = 1.2;
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = i === 0 ? 0 : 2.5 + Math.random() * 5; telegraph({ shape: 'circle', x: player.pos.x + Math.cos(a) * r, z: player.pos.z + Math.sin(a) * r, r: 2.0, dur: 1.2, pct: 0.22 / (i === 0 ? 1 : 2), owner: B, after: () => { tone(120, 0.2, 'sawtooth', 0.1); } }); }
      noise(1.2, 80, 400, 0.25, 'lowpass');
    } else if (pick === 'mist') {
      B.lastMist = G.now; B.act = { kind: 'mist', dur: 1.5, recover: ph === 3 ? 2.0 : 0.5 }; B.actT = 1.5; sfx.inhale();
      if (ac && curTrack && music[curTrack]) music[curTrack].g.gain.setTargetAtTime(0.02, ac.currentTime, 0.3);
      prompt('牠在吸氣——撤到場邊！（蓄力時軀幹正面沒有防備）', 1.6);
      telegraph({ shape: 'circle', x: B.pos.x, z: B.pos.z, r: 13, dur: 1.5, pct: 0.03, color: 0x6fe04a, owner: B, after: () => {
        sfx.poison(); B.mistActive = 12; B.mistPos.copy(B.pos);
        const geo = new THREE.CircleGeometry(13, 48); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.6, 0.35), transparent: true, opacity: 0.32, depthWrite: false, toneMapped: false }));
        m.rotation.x = -Math.PI / 2; m.position.set(B.pos.x, 0.08, B.pos.z); scene.add(m); B.mistMesh = m;
        if (ac && music[curTrack]) music[curTrack].g.gain.setTargetAtTime(0.32, ac.currentTime, 0.8);
        if (B.phase === 3) { B.weak = 2.0; prompt('乾枯僵直！2 秒內集中攻擊節瘤', 1.8); }
      } });
    } else if (pick === 'net') {
      B.act = { kind: 'net', dur: 1.0, recover: 0.5 }; B.actT = 1.0;
      setTimeout(() => { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, r = 6 + Math.random() * 12; const x = HALL.x + Math.cos(a) * r, z = HALL.z + Math.sin(a) * r; const mesh = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 6, 24), new THREE.MeshStandardMaterial({ color: 0x3b2c1f, roughness: 1 })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, 0.25, z); scene.add(mesh); boss.nets.push({ x, z, mesh, life: 14, hp: 3 }); } prompt('根網：走進去會變慢，可以砍斷（3 擊）', 1.8); }, 1000);
    }
  }

  // ------------------------------------------------------------------ main loop
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  function collide(nx, nz, r = 0.45) {
    if (G.stage === 3) {
      const ox = nx - HALL.x, oz = nz - HALL.z, od = Math.hypot(ox, oz), lim = CFG.boss.arena - 0.8;
      if (od > lim) { nx = HALL.x + ox / od * lim; nz = HALL.z + oz / od * lim; }
      const px = nx - HALL.x, pz = nz - (HALL.z - 14), pd = Math.hypot(px, pz); if (pd < 2.4) { nx = HALL.x + px / pd * 2.4; nz = HALL.z - 14 + pz / pd * 2.4; }
      if (boss && boss.alive) { const bx = nx - boss.pos.x, bz = nz - boss.pos.z, bd = Math.hypot(bx, bz), min = boss.r + r; if (bd < min && bd > 1e-3) { nx = boss.pos.x + bx / bd * min; nz = boss.pos.z + bz / bd * min; } }
      return [nx, nz];
    }
    const cx = Math.floor(nx / CELL), cz = Math.floor(nz / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const list = grid.get(`${cx + i},${cz + j}`); if (!list) continue; for (const c of list) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), min = c.r + r; if (d < min && d > 1e-4) { nx = c.x + dx / d * min; nz = c.z + dz / d * min; } } }
    return [clamp(nx, -330, 330), clamp(nz, -90, 410)];
  }
  function stepPlayer(dt) {
    const P = player; P.stateT -= dt; P.skillCd -= dt; P.iframe -= dt; P.stun -= dt; P.comboWin -= dt; P.switchCd -= dt; P.bonus -= dt;
    const want = (c) => pressed.has(c);
    // poison
    if (P.poison > 0) { P.poison -= dt; P.poisonTick -= dt; if (P.poisonTick <= 0) { P.poisonTick = 2; hurt(CFG.maxHp * 0.03, null); } }
    // items
    if (want('KeyR') && P.potions > 0 && P.hp < CFG.maxHp) { P.potions--; G.potionsUsed++; P.regen = 3; sfx.crystal(); prompt('回復藥水：3 秒內回復 35% HP'); }
    if (P.regen > 0) { P.regen -= dt; heal(CFG.maxHp * CFG.potionHealPct / 3 * dt); }
    if (want('KeyE')) {
      if (P.antidotes > 0 && P.poison > 0) { P.antidotes--; G.antidotesUsed++; P.poison = 0; sfx.crystal(); prompt('「Antidote！」'); dmgNumber(P.pos, 'CURE', '#9BD67A');
        if (G.stage === 1) for (const e of enemies) if (e.alive && e.kind === 'spider' && e.pos.distanceTo(P.pos) < 30) { e.lured = 6; e.state = 'chase'; } }
      else if (P.antidotes > 0) prompt('沒有中毒');
    }
    if (want('KeyQ')) {
      if (G.ally && (G.enemyKnight || (boss && boss.alive)) && P.switchCd <= 0) { P.switchCd = CFG.switchCd; G.ally.taunt = CFG.switchTaunt; P.bonus = 1.6; G.switches++; sfx.switch(); banner('S W I T C H', '夥伴接下仇恨——1.6 秒內傷害提升', 1.4); }
      else if (G.ally) prompt(P.switchCd > 0 ? `Switch 冷卻中（${Math.ceil(P.switchCd)}s）` : '沒有可以換手的對手');
      else prompt('還沒有夥伴');
    }
    // movement input
    let fx = 0, fz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) fz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
    fx += move.x; fz -= move.y; const mag = Math.min(1, Math.hypot(fx, fz));
    const camF = G.camYaw + Math.PI; // camera looks along player-forward when behind
    let wx = 0, wz = 0; if (mag > 0.05) { const n = Math.hypot(fx, fz); const lx = fx / n, lz = fz / n; wx = Math.sin(camF) * lz + Math.sin(camF - Math.PI / 2) * lx; wz = Math.cos(camF) * lz + Math.cos(camF - Math.PI / 2) * lx; }
    const busy = P.stateT > 0 && P.state !== 'idle';
    if (P.stun > 0) { P.state = 'stun'; }
    else if (want('Space') && P.st >= CFG.dodgeCost && P.state !== 'dodge' && (!busy || P.state === 'attack')) {
      P.state = 'dodge'; P.stateT = CFG.dodge.t; P.iframe = CFG.dodge.iframe; P.st -= CFG.dodgeCost; sfx.dodge();
      P.dodgeDir = mag > 0.05 ? Math.atan2(wx, wz) : P.yaw + Math.PI; P.yaw = mag > 0.05 ? P.dodgeDir : P.yaw;
    } else if (want('KeyK') && !busy && P.skillCd <= 0) {
      P.state = 'skill'; P.stateT = CFG.skill.t + CFG.skill.stiff; P.skillCd = CFG.skill.cd; P.hitThisSwing.clear(); P.swingStyle = 1; P.skillHit = false; sfx.skill();
    } else if ((want('KeyJ') || want('Attack') || padHold.has('Attack')) && (!busy || (P.state === 'attack' && P.stateT < 0.12))) {
      P.combo = P.comboWin > 0 && P.state === 'attack' ? (P.combo + 1) % 3 : (P.comboWin > 0 ? (P.combo + 1) % 3 : 0);
      P.state = 'attack'; P.stateT = CFG.combo[P.combo].t; P.comboWin = CFG.combo[P.combo].t + 0.35; P.hitThisSwing.clear(); P.swingStyle = P.combo === 2 ? 1 : P.combo; P.swingHit = false; sfx.swing();
    }
    if (P.stateT <= 0 && P.state !== 'idle' && P.state !== 'stun') P.state = 'idle';
    if (P.stun <= 0 && P.state === 'stun') P.state = 'idle';
    // apply
    let speed = 0;
    if (P.state === 'dodge') { const k = CFG.dodge.dist / CFG.dodge.t; [P.pos.x, P.pos.z] = collide(P.pos.x + Math.sin(P.dodgeDir) * k * dt, P.pos.z + Math.cos(P.dodgeDir) * k * dt); }
    else if (P.state === 'attack') {
      const tot = CFG.combo[P.combo].t, k = 1 - P.stateT / tot; if (!P.swingHit && k > 0.35) { P.swingHit = true; playerAttack(false); slashTrail(P.pos, P.yaw, 2.6, new THREE.Color(1.4, 2.0, 2.6), P.combo === 1 ? 0.6 : 0); }
      [P.pos.x, P.pos.z] = collide(P.pos.x + Math.sin(P.yaw) * 1.2 * dt, P.pos.z + Math.cos(P.yaw) * 1.2 * dt);
    } else if (P.state === 'skill') {
      const k = 1 - (P.stateT - CFG.skill.stiff) / CFG.skill.t;
      if (!P.skillHit && k > 0.5) { P.skillHit = true; playerAttack(true); slashTrail(P.pos, P.yaw, 3.6, new THREE.Color(2.8, 1.9, 0.5), 1.2); G.shake = Math.max(G.shake, 0.25); }
      if (P.stateT < CFG.skill.stiff && P.stateT > CFG.skill.stiff - 0.05) prompt('劍技硬直中…', 0.8);
    } else if (P.state === 'idle' && mag > 0.05) {
      const running = (keys.has('ShiftLeft') || keys.has('ShiftRight') || mag > 0.95) && P.st > 5;
      speed = (running ? CFG.run : CFG.walk) * mag;
      const nets = boss ? boss.nets : []; for (const n of nets) if (Math.hypot(P.pos.x - n.x, P.pos.z - n.z) < 2.3) speed *= 0.6;
      if (running) P.st -= CFG.runDrain * dt;
      P.yaw += angDiff(Math.atan2(wx, wz), P.yaw) * Math.min(1, dt * 12);
      [P.pos.x, P.pos.z] = collide(P.pos.x + wx * speed * dt, P.pos.z + wz * speed * dt);
    }
    if (P.state !== 'dodge' && !(keys.has('ShiftLeft') && mag > 0.05)) P.st = Math.min(CFG.staminaMax, P.st + CFG.staminaRegen * dt);
    // nets can be cut
    if (boss && (P.state === 'attack' || P.state === 'skill') && P.swingHit) for (const n of boss.nets) if (!n.cut && Math.hypot(P.pos.x - n.x, P.pos.z - n.z) < 3.2 && !P.hitThisSwing.has(n)) { P.hitThisSwing.add(n); n.hp--; if (n.hp <= 0) prompt('根網砍斷了'); }
    // anim
    const g = P.h.g; g.position.copy(P.pos); g.rotation.y = P.yaw;
    const swing = P.state === 'attack' ? 1 - P.stateT / CFG.combo[P.combo].t : P.state === 'skill' ? clamp(1 - (P.stateT - CFG.skill.stiff) / CFG.skill.t, 0, 1) : 0;
    animateHumanoid(P.h, P.state === 'dodge' ? 9 : speed, G.now, swing, P.swingStyle);
    g.rotation.x = P.state === 'dodge' ? Math.sin((1 - P.stateT / CFG.dodge.t) * Math.PI) * 0.5 : P.state === 'stun' ? -0.35 : 0;
    P.h.sword.children[0].material.emissive?.setRGB(P.state === 'skill' ? 1.4 : 0, P.state === 'skill' ? 0.9 : 0, P.state === 'skill' ? 0.2 : 0);
  }

  function stageLogic(dt) {
    if (G.stage === 1) {
      let hung = 0;
      for (const [i, b] of bells.entries()) {
        b.swing *= Math.exp(-dt * 1.5); b.bell.rotation.z = Math.sin(G.now * 8) * b.swing; b.ring.material.opacity = 0.55 + Math.sin(G.now * 4) * 0.3;
        if (b.hung) { hung++; continue; }
        const d = Math.hypot(player.pos.x - b.x, player.pos.z - b.z);
        if (d < 3.2 && player.state !== 'stun') {
          b.hold += dt; prompt(`掛起指標鈴…${Math.min(100, Math.round(b.hold / CFG.bellHold * 100))}%`, 0.3);
          if (b.hold >= CFG.bellHold) {
            b.hung = true; b.bell.visible = true; b.ring.visible = false; b.swing = 0.4; sfx.bell(G.bellType === 'muffled'); hung++;
            if (G.bellType === 'bronze') { for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283; const s = makeSpider(b.x + Math.cos(a) * 20, b.z + Math.sin(a) * 20); s.lured = 10; s.state = 'chase'; } prompt('鈴聲在霧裡傳開……也把灌木蜘蛛引過來了！', 2.6); }
            else prompt('悶悶的「咚」一聲。霧裡沒有東西被驚動。', 2.4);
            const next = bells.find(x => !x.hung);
            setObjective('STAGE 1　霧中鈴聲', `掛起三只指標鈴（<b>${hung}</b> / 3）`, next ? new THREE.Vector3(next.x, 0, next.z) : null, G.bellType === 'muffled');
            if (!next) setTimeout(() => { if (G.stage === 1) beginStage(2); }, 1800);
          }
        } else b.hold = Math.max(0, b.hold - dt * 2);
      }
      // bronze bells keep ringing and luring
      if (G.bellType === 'bronze') for (const b of bells) if (b.hung && Math.random() < dt / 7) { b.swing = 0.35; const d = Math.hypot(player.pos.x - b.x, player.pos.z - b.z); if (d < 120) sfx.bell(false); for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < 30) { e.lured = 6; e.target.set(b.x, 0, b.z); } }
      if (player.pos.z > -15 && curTrack === 'town') playTrack('mist');
    }
    if (G.stage === 2) {
      const D = G.duel;
      if (!D.triggered) {
        D.t += dt; const ph = D.t * 3;
        for (const [k, h] of [['dark', D.dark], ['forest', D.forest]]) { const s = k === 'dark' ? 1 : -1; h.g.position.x = CLEARING.x + s * (1.4 + Math.sin(ph * 0.7) * 0.3); animateHumanoid(h, 0.5, G.now + (k === 'dark' ? 0 : 1), (Math.sin(ph + (k === 'dark' ? 0 : Math.PI)) * 0.5 + 0.5), k === 'dark' ? 2 : 1); }
        if (Math.random() < dt * 2.2 && player.pos.distanceTo(CLEARING) < 70) noise(0.08, 3200, 2400, 0.25 * clamp(1 - player.pos.distanceTo(CLEARING) / 70, 0.1, 1));
        if (player.pos.distanceTo(CLEARING) < 13) { G.paused = true; $('choose').classList.add('on'); D.triggered = true; }
      }
      if (spirit.visible) { portal.material.opacity = 0.6 + Math.sin(G.now * 3) * 0.2; spiritLight.intensity = 30 + Math.sin(G.now * 3) * 10; if (player.pos.distanceTo(spirit.position) < 5.2) { G.flags.add('flag_f003_dark_camp_access'); fade(() => beginStage(3)); } }
    }
  }
  let fading = false;
  function fade(cb) { if (fading) return; fading = true; const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#cfeaf2;opacity:0;transition:opacity .6s;z-index:15;pointer-events:none'; document.body.appendChild(f); requestAnimationFrame(() => f.style.opacity = 1); setTimeout(() => { cb(); f.style.opacity = 0; setTimeout(() => { f.remove(); fading = false; }, 700); }, 700); }

  function updateWorldFx(dt) {
    // fog: zone visibility × stir multiplier (霧會記仇)
    let base = CFG.vis.hall;
    if (G.stage <= 2) {
      const z = player.pos.z; base = z < -15 ? CFG.vis.zumfut : z < 40 ? lerp(CFG.vis.edge, CFG.vis.deep, smooth(0, 40, z)) : CFG.vis.deep;
      if (G.stage === 2 && player.pos.distanceTo(CLEARING) < 30) base = lerp(base, CFG.vis.clearing, 0.7);
      const t = G.now - G.stirredAt; const mult = t < 0.4 ? lerp(1, CFG.stirMult, t / 0.4) : t < CFG.regroupDelay ? CFG.stirMult : t < CFG.regroupDelay + CFG.regroupDur ? lerp(CFG.stirMult, 1, (t - CFG.regroupDelay) / CFG.regroupDur) : 1;
      base *= mult;
      if (t > CFG.regroupDelay && t < CFG.regroupDelay + 0.1) prompt('霧，回來了。', 1.6);
    }
    G.vis = lerp(G.vis, base, 1 - Math.exp(-dt * 2.5));
    scene.fog.density = 1.73 / G.vis;
    if (G.stage === 3) { scene.fog.color.setHex(0x1a1612); scene.background.setHex(0x0e0c0a); }
    else { scene.fog.color.copy(fogColor); scene.background.copy(fogColor); }
    if (forest.visible) {
      mist.position.set(player.pos.x, 0, player.pos.z); mistMat.opacity = clamp(0.4 - (G.vis - 15) * 0.0045, 0.05, 0.4);
      for (let i = 0; i < mistN; i++) { let z = mistPos[i * 3 + 2] + dt * 0.3; if (z > 55) z -= 110; mistPos[i * 3 + 2] = z; mistPos[i * 3] += Math.sin(G.now * 0.1 + i) * dt * 0.5; }
      mistGeo.attributes.position.needsUpdate = true;
      for (let i = 0; i < ffN; i++) ffPos[i * 3 + 1] = 0.6 + ((Math.sin(G.now * 0.7 + i * 1.3) + 1) * 1.7);
      ffGeo.attributes.position.needsUpdate = true;
      lanternLights.forEach((l, i) => { l.intensity = 16 + Math.sin(G.now * 7 + i) * 2.5; });
      gate.rotation.y += dt * 0.6;
    } else {
      torches.forEach(T => { const f = 0.85 + Math.sin(G.now * 13 + T.phase) * 0.08 + Math.sin(G.now * 29 + T.phase * 2) * 0.05; T.flame.scale.set(1, f, 1); if (T.light) T.light.intensity = 24 * f; });
    }
    // sun & shadow camera follow player (dappled canopy light)
    sun.position.set(player.pos.x - 30, 90, player.pos.z - 45); sun.target.position.copy(player.pos);
    if (pipeline) pipeline.setMood(G.mood);
  }

  function updateCamera(dt) {
    const tgt = player.pos; const dist = G.camDist, p = G.camPitch;
    const yaw = G.camYaw;
    camPos.set(tgt.x + Math.sin(yaw) * Math.cos(p) * dist, 1.6 + Math.sin(p) * dist, tgt.z + Math.cos(yaw) * Math.cos(p) * dist);
    if (G.stage === 3) { const ox = camPos.x - HALL.x, oz = camPos.z - HALL.z, od = Math.hypot(ox, oz), lim = CFG.boss.arena - 0.6; if (od > lim) { camPos.x = HALL.x + ox / od * lim; camPos.z = HALL.z + oz / od * lim; } }
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 10));
    camLook.set(tgt.x, 1.5, tgt.z);
    if (G.shake > 0) { camera.position.x += (Math.random() - 0.5) * G.shake; camera.position.y += (Math.random() - 0.5) * G.shake; G.shake = Math.max(0, G.shake - dt * 1.6); }
    camera.lookAt(camLook);
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (G.playing && !G.paused && !G.ended) {
      G.time += dt; G.now += dt;
      stepPlayer(dt);
      for (const e of enemies) { if (!e.alive) continue; e.flash = Math.max(0, (e.flash || 0) - dt); if (e.kind === 'spider') updateSpider(e, dt); else if (e.kind === 'knight') updateKnightFoe(e, dt); else if (e.kind === 'boss') updateBoss(dt); }
      for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].alive) enemies.splice(i, 1);
      updateAlly(dt); updateTels(dt); stageLogic(dt);
      G.hurtFlash = Math.max(0, G.hurtFlash - dt * 2);
    } else if (G.ended) { G.now += dt; }
    pressed.clear();
    updateWorldFx(dt); updateFx(dt); updateCamera(dt); updateDmg(dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').style.opacity = 0; }
    if (promptT > 0) { promptT -= dt; if (promptT <= 0) $('prompt').classList.remove('on'); }
    updateHud(); drawMini(); updateArrow();
    if (pipeline) pipeline.render(scene); else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); });

  // ------------------------------------------------------------------ boot
  $('pid').textContent = String(playerId).toUpperCase().slice(0, 18);
  setWorld('forest'); placePlayer(0, -60, 0); G.playing = false;
  if (autostart) { const n = Number(autostart) || 1; if (n >= 2) { G.faction = 'dark'; } beginStage(n); if (n === 2) placePlayer(CLEARING.x + 2, CLEARING.z - 20, 0); }
  else $('intro').classList.add('on');
  window.__floor003game = { G, player, get boss() { return boss; }, beginStage, chooseFaction, placePlayer, enemies };
  requestAnimationFrame(frame);
}
