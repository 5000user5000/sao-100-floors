// 第 46 層｜無字殿前場景：殿、平台、池、六燈籠、兩座觀測亭、鋼鐵錨點。全部用寫實 GLB；殿前依規格不種植物。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { POND, PLATFORM, HALL, PAV, PAL, lanternPos, lanternDir } from './config.js';
import { createPond } from './pond.js';
import { createTelegraph, createParticles } from './fx.js';
import { RAMP } from './boss.js';

const GARDEN = { x: 62, zN: -84, zS: 50 };                 // 園林院牆範圍（m）
export const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(70));

function numberSprite(n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(28,32,34,0.82)'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8fb3ac'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#e6e2d6'; g.font = 'bold 80px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }));
  s.scale.set(1.5, 1.5, 1); return s;
}

// 石板鋪面：程序生成（錯縫條石、每塊色差、灰縫），1 張貼圖 = 6 m × 6 m。回傳 { map, bump }
function pavingTextures() {
  const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'); let s = 91;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#5d5a54'; g.fillRect(0, 0, N, N);                 // 灰縫
  const rows = 8, rh = N / rows;                                     // 每排 0.75 m
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * 200; const off = r % 2 ? 0.5 : 0;
    while (x < N) {
      const w = (1.1 + rnd() * 0.9) * rh * 1.6; const v = 168 + rnd() * 34, t = rnd() * 10 - 5;
      g.fillStyle = `rgb(${v + t | 0},${v - 2 | 0},${v - 9 - t | 0})`;
      g.fillRect(x + 3, r * rh + 3, w - 6, rh - 6);
      x += w; void off;
    }
  }
  const img = g.getImageData(0, 0, N, N), d = img.data;               // 石面顆粒與水漬
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  g.globalAlpha = 0.07;
  for (let i = 0; i < 140; i++) { g.fillStyle = rnd() < 0.5 ? '#3d3c36' : '#e4e0d4'; g.beginPath(); g.arc(rnd() * N, rnd() * N, 10 + rnd() * 60, 0, 6.283); g.fill(); }
  g.globalAlpha = 1;
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(cv); bump.colorSpace = THREE.NoColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / 6, 1 / 6); }
  return { map, bump };
}

// 園林遠景：粉牆黛瓦圍牆（程序幾何）
function gardenWall(len, h, wallMat, capMat) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.5), wallMat); w.position.y = h / 2; g.add(w);
  const base = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.62), capMat); base.position.y = 0.25; g.add(base);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, len, 6, 1), capMat);
  cap.rotation.z = Math.PI / 2; cap.scale.set(1, 1, 0.55); cap.position.y = h + 0.1; g.add(cap);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}

function rockGeometry(r0, r1, h, seg, seed) { // 孤石／土丘：被擾動的錐台
  const g = new THREE.CylinderGeometry(r0, r1, h, seg, 6, false);
  const p = g.attributes.position; let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); if (y > h / 2 - 0.01 || y < -h / 2 + 0.01) continue;
    const k = 1 + (rnd() - 0.5) * 0.28; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals(); return g;
}

export async function buildWorld({ scene, renderer, camera, flags }) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (n) => loader.loadAsync(`./models/${n}.glb`);
  const [hall, lantern, pav, steel, k13, k12] = await Promise.all(['hall_wuzi', 'lantern_song', 'pavilion_tingfeng', 'steel_pillar_rock', 'K13', 'K12'].map(load));
  const root = new THREE.Group(); root.name = 'floor-046-world'; scene.add(root);
  const shadowed = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); return o; };

  // ---------- 天空與光 ----------
  const sky = new Sky(); sky.scale.setScalar(4000); root.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 5; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.006; su.mieDirectionalG.value = 0.82; su.sunPosition.value.copy(SUN_DIR);
  const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(4000); envScene.add(envSky);
  Object.entries(su).forEach(([k, u]) => { envSky.material.uniforms[k].value = u.value.clone ? u.value.clone() : u.value; });
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromScene(envScene, 0.02); scene.environment = envRT.texture; scene.environmentIntensity = 0.55;
  pm.dispose(); envSky.geometry.dispose(); envSky.material.dispose();
  scene.fog = new THREE.Fog(0xc4cdcc, 70, 330);

  const hemi = new THREE.HemisphereLight(0xd6ddd9, 0x6b6a5a, 0.55); root.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0da, 3.1);
  sun.position.copy(SUN_DIR).multiplyScalar(90).add(new THREE.Vector3(0, 0, -26)); sun.target.position.set(0, 0, -26);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 220 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  root.add(sun, sun.target);

  // ---------- 石材：沿用 K13 台基的貼圖，鋪成平台與地面 ----------
  let stoneSrc = null; k13.scene.traverse((o) => { if (o.isMesh && !stoneSrc) stoneSrc = o.material; });
  const tiledStone = (rep, tint) => {
    const m = stoneSrc.clone(); m.color = new THREE.Color(tint);
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
      if (m[k]) { m[k] = m[k].clone(); m[k].wrapS = m[k].wrapT = THREE.RepeatWrapping; m[k].repeat.set(rep, rep); m[k].needsUpdate = true; }
    }
    return m;
  };
  const paving = pavingTextures();
  const platMat = new THREE.MeshStandardMaterial({ map: paving.map, bumpMap: paving.bump, bumpScale: 1.6, roughness: 0.88, color: 0xc9c4b8 });
  // 園地：Poly Haven sparse_grass（CC0），2 m 一張
  const tl = new THREE.TextureLoader();
  const gt = (n, srgb) => { const t = tl.load(`./textures/grass_${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const groundMat = new THREE.MeshStandardMaterial({ map: gt('diff', true), normalMap: gt('nor', false), roughnessMap: gt('rough', false), roughness: 1, color: 0xb2b29c });

  // 平台：矩形扣掉池圓（頂面 y = 0，厚 1.2 m）
  {
    const s = new THREE.Shape();
    s.moveTo(-PLATFORM.halfW, PLATFORM.zNorth); s.lineTo(PLATFORM.halfW, PLATFORM.zNorth);
    // 池圓跨出平台南緣：南緣沿池弧內凹（用洞會讓三角化破面）
    const a0 = Math.asin((PLATFORM.zSouth - POND.z) / POND.r), xi = POND.r * Math.cos(a0);
    s.lineTo(PLATFORM.halfW, PLATFORM.zSouth); s.lineTo(POND.x + xi, PLATFORM.zSouth);
    s.absarc(POND.x, POND.z, POND.r, a0, Math.PI - a0, true);
    s.lineTo(-PLATFORM.halfW, PLATFORM.zSouth); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 96 });
    g.rotateX(Math.PI / 2); // 形狀的 y → 世界 z；頂面落在 y = 0 → 擠出向下
    const plat = new THREE.Mesh(g, platMat); plat.receiveShadow = true; plat.castShadow = true; plat.name = 'platform'; root.add(plat);
    // 地面：大矩形扣池圓，略低於平台
    // 園地：有邊界的院子（x ±GARDEN.x，z GARDEN.zN..GARDEN.zS），扣池圓；形狀的 y = 世界 -z
    const gs = new THREE.Shape(); gs.moveTo(-GARDEN.x, -GARDEN.zS); gs.lineTo(GARDEN.x, -GARDEN.zS); gs.lineTo(GARDEN.x, -GARDEN.zN); gs.lineTo(-GARDEN.x, -GARDEN.zN); gs.closePath();
    const gh = new THREE.Path(); gh.absarc(POND.x, -POND.z, POND.r, 0, Math.PI * 2, true); gs.holes.push(gh);
    const gg = new THREE.ShapeGeometry(gs, 96); gg.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(gg, groundMat); ground.position.y = -0.06; ground.receiveShadow = true; ground.name = 'ground';
    root.add(ground);
    // 圍牆外：低緩坡地（同草地、色較暗），遠處有霧中山影
    const outerMat = groundMat.clone(); outerMat.color = new THREE.Color(0x8f977f);
    const outer = new THREE.Mesh(new THREE.RingGeometry(44, 700, 64, 1), outerMat); outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.3, -20); outer.name = 'outer-land'; root.add(outer);
    // 石砌池岸：池緣一圈壓頂條石（寬 0.9 m，高出地面 0.18 m）
    const cs = new THREE.Shape(); cs.absarc(0, 0, POND.r + 0.9, 0, Math.PI * 2, false);
    const ch = new THREE.Path(); ch.absarc(0, 0, POND.r, 0, Math.PI * 2, true); cs.holes.push(ch);
    const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 128 });
    cg.rotateX(Math.PI / 2);
    const coping = new THREE.Mesh(cg, platMat); coping.position.set(POND.x, 0.13, POND.z); coping.castShadow = coping.receiveShadow = true; coping.name = 'pond-coping'; root.add(coping);
  }

  // ---------- 園林邊界：四面粉牆黛瓦（殿後與兩側），南面開月洞門；牆外有遠山 ----------
  {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dd, roughness: 0.95 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3e4447, roughness: 0.8 });
    const H = 4.2, add = (len, x, z, ry) => { const w = gardenWall(len, H, wallMat, capMat); w.position.set(x, -0.06, z); w.rotation.y = ry; root.add(w); };
    add(GARDEN.x * 2, 0, GARDEN.zN, 0);
    const half = GARDEN.x - 14; add(half, -(14 + half / 2), GARDEN.zS, 0); add(half, 14 + half / 2, GARDEN.zS, 0); // 南牆中段留 28 m 寬的入口
    add(GARDEN.zS - GARDEN.zN, -GARDEN.x, (GARDEN.zN + GARDEN.zS) / 2, Math.PI / 2);
    add(GARDEN.zS - GARDEN.zN, GARDEN.x, (GARDEN.zN + GARDEN.zS) / 2, Math.PI / 2);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x56634f, roughness: 1, flatShading: true });
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI * 0.95 + (i / 13) * Math.PI * 1.9 + (rnd() - 0.5) * 0.2, r = 300 + rnd() * 140;
      const h = 22 + rnd() * 34, m = new THREE.Mesh(rockGeometry(2, h * 1.7, h, 9, 31 + i), hillMat);
      m.position.set(Math.sin(a) * r, h / 2 - 2, -20 - Math.cos(a) * r); root.add(m);
    }
  }

  // 池：內壁與池底（池底 0x34463f）
  const wallM = new THREE.MeshStandardMaterial({ color: PAL.wall, roughness: 0.95, side: THREE.BackSide });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(POND.r + 0.02, POND.r + 0.02, -POND.bedY, 96, 1, true), wallM);
  wall.position.set(POND.x, POND.bedY / 2, POND.z); wall.receiveShadow = true; root.add(wall);
  const bedM = new THREE.MeshStandardMaterial({ color: PAL.bed, roughness: 1 });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.1, 64), bedM); bed.rotation.x = -Math.PI / 2; bed.position.set(POND.x, POND.bedY, POND.z); root.add(bed);
  { // 池底石塊：給觀測者判斷深度的參照
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const rm = new THREE.MeshStandardMaterial({ color: 0x3f4d46, roughness: 1, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const g = new THREE.DodecahedronGeometry(0.8 + rnd() * 1.6, 1);
      const m = new THREE.Mesh(g, rm); const a = rnd() * 6.28, rr = 3 + rnd() * 14;
      m.position.set(POND.x + Math.cos(a) * rr, POND.bedY + 0.3, POND.z + Math.sin(a) * rr); m.scale.y = 0.6; root.add(m);
    }
  }

  { // 殿前池北岸入水石坡：贔屓出入池的路（水下可見，給觀測者深度參照）
    const sh = new THREE.Shape(); sh.moveTo(RAMP.z0, 0); sh.lineTo(RAMP.z1, -RAMP.depth); sh.lineTo(RAMP.z1, POND.bedY + 0.05); sh.lineTo(RAMP.z0, POND.bedY + 0.05); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: RAMP.halfW * 2, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(RAMP.halfW, 0, 0);
    const m = new THREE.Mesh(g, tiledStone(1 / 5.46, 0x8d8b84)); m.receiveShadow = true; m.name = 'pond-ramp'; root.add(m);
  }

  // ---------- 水面 ----------
  const pond = createPond(renderer, camera, SUN_DIR);
  root.add(pond.mesh);

  // ---------- 殿 ----------
  const hallObj = shadowed(hall.scene); hallObj.position.set(HALL.x, 0, HALL.z); root.add(hallObj);

  // ---------- 六座石燈籠（寫實 GLB，放大 1.6 倍以便辨識；編號貼在上方） ----------
  const lanterns = [];
  for (let i = 0; i < 6; i++) {
    const p = lanternPos(i), d = lanternDir(i);
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(d.x, d.z); // 燈籠正面朝池
    const m = shadowed(lantern.scene.clone(true)); m.scale.setScalar(1.6); g.add(m);
    const sp = numberSprite(i + 1); sp.position.y = 3.6; g.add(sp);
    // 呼喊指示環（觀測者報位時亮起）
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8fb3ac, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 40), ringMat); ring.rotation.x = -Math.PI / 2;
    ring.position.copy(p).addScaledVector(d, -2.2).setY(0.06); root.add(ring);
    root.add(g);
    lanterns.push({ n: i + 1, pos: p, dir: d, group: g, ring, ringMat, sprite: sp,
      stand: p.clone().addScaledVector(d, -1.6),               // 坦克站位（燈籠與池緣之間）
      water: new THREE.Vector3(POND.x, POND.waterY, POND.z).addScaledVector(d, POND.r - 1.4) });
  }

  // ---------- 欄杆（K12）：沿池緣，燈籠兩側留缺口 ----------
  {
    const rail = shadowed(k12.scene); let n = 0;
    for (let a = -88; a <= 88; a += 6.2) {
      const rad = THREE.MathUtils.degToRad(a), nearLantern = lanterns.some((l) => Math.abs(THREE.MathUtils.degToRad(a) - Math.atan2(l.dir.x, -l.dir.z)) < 0.17);
      if (nearLantern) continue;
      const r = POND.r + 0.55, c = rail.clone(true);
      c.position.set(POND.x + r * Math.sin(rad), 0, POND.z - r * Math.cos(rad)); c.rotation.y = -rad; root.add(c); n++;
    }
  }

  // ---------- 觀測亭 ----------
  const pavilions = {};
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d897f, roughness: 0.95, flatShading: true, bumpMap: paving.bump, bumpScale: 0.6 });
  for (const id of flags.pavilions.concat(flags.pavilions.includes('west') ? [] : ['west'])) {
    const c = PAV[id]; const active = flags.pavilions.includes(id);
    const geo = rockGeometry(id === 'east' ? 3.1 : 5.2, id === 'east' ? 4.4 : 8.2, c.h + 0.6, 12, id === 'east' ? 11 : 23);
    const base = new THREE.Mesh(geo, id === 'west' ? groundMat : rockMat); base.position.set(c.x, (c.h - 0.6) / 2 - 0.0, c.z); base.castShadow = base.receiveShadow = true; root.add(base);
    if (!active) continue; // 聽雨亭：石階已塌，旗標未達成時只有土丘
    const p = shadowed(pav.scene.clone(true)); p.position.set(c.x, c.h - 0.04, c.z); p.rotation.y = c.yaw; root.add(p);
    const eye = new THREE.Vector3(0, 0.4 + 1.62, 1.7).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw).add(new THREE.Vector3(c.x, c.h, c.z));
    pavilions[id] = { ...c, eye, yawLook: Math.atan2(-eye.x + POND.x, -eye.z + POND.z), blind: 0 };
  }

  // ---------- 鋼鐵錨點：立在南岸池邊（第 47 層鋼鐵底盤的錨） ----------
  { const s = shadowed(steel.scene.clone(true)); s.position.set(-10.5, POND.waterY - 0.2, 17.2); s.rotation.y = 0.5; s.scale.setScalar(1.4); root.add(s); }

  // ---------- 預告貼花與粒子 ----------
  const telegraph = createTelegraph(); root.add(telegraph.mesh);
  const fx = createParticles(renderer); root.add(fx.points);

  // 碰撞（圓與矩形，供玩家與贔屓共用）
  const circles = lanterns.map((l) => ({ x: l.pos.x, z: l.pos.z, r: 0.75 }));
  const hallRect = { x0: HALL.x - 7.7, x1: HALL.x + 7.7, z0: HALL.z - 6, z1: HALL.z + 7.5 };

  function dispose() {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) { for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
    });
    pond.dispose(); telegraph.dispose(); fx.dispose(); envRT.dispose(); scene.remove(root);
  }

  const pavilionSideFor = (idx) => (pavilions.west && idx < 3 ? 'west' : 'east'); // 漣漪遮住離浮出點較近的那座亭
  return { root, sun, pond, lanterns, pavilions, telegraph, fx, circles, hallRect, extraColliders: [], pavilionSideFor, dispose };
}
