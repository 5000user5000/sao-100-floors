// 第 10 層和風竹林與武士之城世界建構器
// 全面使用 InstancedMesh 與 mergeGeometries，嚴格控制在 Gold 預算內：
// 桌機 ≤ 120k tris / ≤ 300 DC / ≤ 256 MB；手機 ≤ 50k tris / ≤ 150 DC / ≤ 128 MB（手機優先載入 _low.glb）
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/utils/BufferGeometryUtils.js';
import { loadManifestModels } from './models.js';

// 建築與迷宮竹牆碰撞體（與 S21 follow-camera 共用）
export const BOXES = [
  [-26, 32, -20, 44], [-10, 30, -4, 40], [8, 30, 14, 42], [22, 30, 28, 44],
  [-30, 14, -24, 24], [24, 14, 30, 24],
];
export const WALLS = [
  [-40, -18, -8, -18], [8, -18, 40, -18],
  [-40, -34, -16, -34], [0, -34, 40, -34],
  [-24, -50, 12, -50], [24, -50, 40, -50],
];

export const LANTERN_ANCHORS = [
  { x: -4.2, y: 2.0, z: 46, intensity: 1.0 },
  { x: 4.2, y: 2.0, z: 46, intensity: 1.0 },
  { x: -4.2, y: 2.0, z: 36, intensity: 1.0 },
  { x: 4.2, y: 2.0, z: 36, intensity: 1.0 },
  { x: -3.8, y: 2.0, z: 24, intensity: 0.9 },
  { x: 3.8, y: 2.0, z: 24, intensity: 0.9 },
  { x: -3.8, y: 2.0, z: 12, intensity: 0.9 },
  { x: 3.8, y: 2.0, z: 12, intensity: 0.9 },
  { x: -12, y: 2.0, z: -60, intensity: 1.1 },
  { x: 12, y: 2.0, z: -60, intensity: 1.1 },
  { x: -12, y: 2.0, z: -84, intensity: 1.0 },
  { x: 12, y: 2.0, z: -84, intensity: 1.0 },
];

export function collide(nx, nz) {
  if (Math.abs(nx) > 46 || nz > 58 || nz < -96) return false;
  for (const b of BOXES) {
    if (nx > b[0] - 0.55 && nx < b[2] + 0.55 && nz > b[1] - 0.55 && nz < b[3] + 0.55) return false;
  }
  for (const w of WALLS) {
    const dx = Math.max(w[0], Math.min(w[2], nx));
    const dz = Math.max(w[1], Math.min(w[3], nz));
    if (Math.hypot(nx - dx, nz - dz) < 0.7) return false;
  }
  return true;
}

export function zoneAt(x, z) {
  if (z < -52) return 'boss_arena';
  if (z < 6) return 'labyrinth';
  if (z < 28) return 'approach';
  return 'town';
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pushTranslatedBox(arr, w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  arr.push(g);
}

function canvasTex(draw, size = 256, repeat = [1, 1]) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  draw(g, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function woodWallTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#4a4038' : '#5a4332';
    g.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 18) {
      g.fillStyle = x % 36 === 0 ? '#6a4e38' : '#4e3828';
      g.fillRect(x, 0, 16, size);
      g.fillStyle = 'rgba(20,12,8,0.28)';
      g.fillRect(x + 15, 0, 2, size);
    }
    g.fillStyle = 'rgba(255,220,170,0.06)';
    for (let y = 0; y < size; y += 28) g.fillRect(0, y, size, 2);
  }, 256, [2.4, 1.6]);
}

function tileRoofTexture(snow) {
  return canvasTex((g, size) => {
    g.fillStyle = snow ? '#c5d0d2' : '#2a3138';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = snow ? 'rgba(90,110,120,0.45)' : 'rgba(12,16,20,0.55)';
    g.lineWidth = 2;
    for (let y = 0; y < size; y += 14) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(size, y);
      g.stroke();
      for (let x = (y / 14) % 2 ? 10 : 0; x < size; x += 20) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 14);
        g.stroke();
      }
    }
  }, 256, [3, 2]);
}

function bambooFenceTexture() {
  return canvasTex((g, size) => {
    g.fillStyle = '#3d5a32';
    g.fillRect(0, 0, size, size);
    for (let x = 6; x < size; x += 14) {
      const grd = g.createLinearGradient(x, 0, x + 10, 0);
      grd.addColorStop(0, '#2f4a28');
      grd.addColorStop(0.45, '#6f9a4e');
      grd.addColorStop(1, '#2a4324');
      g.fillStyle = grd;
      g.fillRect(x, 0, 10, size);
      g.fillStyle = 'rgba(30,40,18,0.45)';
      for (let y = 18; y < size; y += 36) g.fillRect(x, y, 10, 3);
    }
    g.fillStyle = '#8a6a3a';
    g.fillRect(0, 28, size, 8);
    g.fillRect(0, size - 40, size, 8);
  }, 256, [6, 1.4]);
}

function leafCardTexture(snow) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  const colors = snow
    ? ['#7f9d86', '#6b8c74', '#9bb5a4', '#d7e4dc']
    : ['#3f7a38', '#4f8d42', '#2f642c', '#6aa354'];
  for (let i = 0; i < 42; i++) {
    const x = 18 + (i * 37) % 220;
    const y = 16 + (i * 53) % 220;
    g.save();
    g.translate(x, y);
    g.rotate((i * 0.7) % Math.PI);
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.ellipse(0, 0, 7 + (i % 5), 18 + (i % 7), 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildWorld(scene, visualsMaterials, { isPhone = false, snow = false } = {}) {
  const root = new THREE.Group();
  root.name = 'floor010-world';
  scene.add(root);

  const vMats = visualsMaterials?.materials || {};

  // 1. 地形（地面＋石板主幹道＋演武場白砂＋遠山剪影）
  const groundMat = new THREE.MeshStandardMaterial({
    color: snow ? 0xe4eef2 : 0x3b4d37,
    roughness: snow ? 0.9 : 0.92,
    metalness: snow ? 0.04 : 0.02,
    emissive: snow ? 0x8aa0b0 : 0x000000,
    emissiveIntensity: snow ? 0.08 : 0,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 220, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, -18);
  ground.receiveShadow = true;
  ground.name = 'ground-base';
  root.add(ground);

  // 石板參道（接入 js/visuals 濕潤石板 PBR 材質）
  const pathMat = vMats.wetCobblestone || new THREE.MeshStandardMaterial({ color: 0x6f736d, roughness: 0.65 });
  const mainPath = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 114, 1, 1), pathMat);
  mainPath.rotation.x = -Math.PI / 2;
  mainPath.position.set(0, 0.02, 2);
  mainPath.receiveShadow = true;
  mainPath.name = 'main-stone-path';
  root.add(mainPath);

  // 演武場白砂圓庭（中心 0, -72，半徑 21m）
  const sandMat = new THREE.MeshStandardMaterial({ color: snow ? 0xd9e0de : 0xd2c7ad, roughness: 0.95, metalness: 0.0 });
  const arena = new THREE.Mesh(new THREE.CircleGeometry(21, isPhone ? 24 : 36), sandMat);
  arena.rotation.x = -Math.PI / 2;
  arena.position.set(0, 0.025, -72);
  arena.receiveShadow = true;
  arena.name = 'boss-sand-arena';
  root.add(arena);

  // 2. 合併靜態和風建築群（町屋牆體、深色瓦頂、發光障子窗）
  const wallGeos = [];
  const roofGeos = [];
  const shojiGeos = [];
  for (const [x0, z0, x1, z1] of BOXES) {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const w = x1 - x0;
    const d = z1 - z0;
    const h = 4.6;
    pushTranslatedBox(wallGeos, w, h, d, cx, h * 0.5, cz);
    pushTranslatedBox(roofGeos, w + 1.2, 0.55, d + 1.2, cx, h + 0.25, cz);
    pushTranslatedBox(roofGeos, w * 0.72, 0.9, d * 0.72, cx, h + 0.95, cz);
    // 面向街道的暖光障子窗
    const faceX = cx < 0 ? x1 + 0.04 : x0 - 0.04;
    pushTranslatedBox(shojiGeos, 0.08, 2.0, d * 0.58, faceX, 1.8, cz);
  }
  // 迷宮竹柵牆體（低面數合併）
  const fenceGeos = [];
  for (const [x0, z0, x1, z1] of WALLS) {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const len = Math.max(1, Math.hypot(x1 - x0, z1 - z0));
    pushTranslatedBox(fenceGeos, len, 2.4, 0.45, cx, 1.2, cz);
  }

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodWallTexture(snow), roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: snow ? 0xe8eef0 : 0xffffff, map: tileRoofTexture(snow), roughness: 0.62 });
  const shojiMat = vMats.shojiWindow || new THREE.MeshStandardMaterial({ color: 0xf5e8cf, emissive: 0xffaa55, emissiveIntensity: 1.05, roughness: 0.7 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bambooFenceTexture(), roughness: 0.74 });

  const addMerged = (geos, mat, name, castShadow = true) => {
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  addMerged(wallGeos, wallMat, 'machiya-walls', true);
  addMerged(roofGeos, roofMat, 'machiya-roofs', true);
  addMerged(shojiGeos, shojiMat, 'machiya-shoji', false);
  addMerged(fenceGeos, fenceMat, 'maze-fences', !isPhone);

  // 迷宮體積光柱：合併成單一 additive mesh，控制 Draw Calls
  const shaftGeos = [];
  const shaftSpots = [[-6, -16], [5, -22], [-8, -30], [7, -36], [-4, -44], [3, -28]];
  for (const [sx, sz] of shaftSpots) {
    const shaft = new THREE.CylinderGeometry(0.18, 1.15, 11.5, isPhone ? 5 : 7, 1, true);
    shaft.translate(sx, 6.2, sz);
    shaftGeos.push(shaft);
  }
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xb7ead8, transparent: true, opacity: 0.11, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  addMerged(shaftGeos, shaftMat, 'maze-light-shafts', false);

  // 3. 朱紅鳥居（合併靜態幾何：參道 6 座＋演武場入口 2 座）
  const toriiGeos = [];
  const toriiDarkGeos = [];
  const toriiCoords = [
    [0, 30, 1.15], [0, 22, 1.05], [0, 16, 1.0], [0, 10, 1.0], [0, 4, 1.0],
    [0, -52, 1.15], [-14, -58, 0.95], [14, -58, 0.95],
  ];
  for (const [tx, tz, s] of toriiCoords) {
    pushTranslatedBox(toriiGeos, 0.42 * s, 5.2 * s, 0.42 * s, tx - 2.3 * s, 2.6 * s, tz);
    pushTranslatedBox(toriiGeos, 0.42 * s, 5.2 * s, 0.42 * s, tx + 2.3 * s, 2.6 * s, tz);
    pushTranslatedBox(toriiGeos, 6.2 * s, 0.42 * s, 0.54 * s, tx, 5.25 * s, tz);
    pushTranslatedBox(toriiGeos, 5.1 * s, 0.28 * s, 0.34 * s, tx, 4.1 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 6.45 * s, 0.16 * s, 0.68 * s, tx, 5.54 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 0.64 * s, 0.34 * s, 0.64 * s, tx - 2.3 * s, 0.17 * s, tz);
    pushTranslatedBox(toriiDarkGeos, 0.64 * s, 0.34 * s, 0.64 * s, tx + 2.3 * s, 0.17 * s, tz);
  }
  addMerged(toriiGeos, new THREE.MeshStandardMaterial({ color: 0xb03a24, roughness: 0.48 }), 'torii-vermilion', true);
  addMerged(toriiDarkGeos, new THREE.MeshStandardMaterial({ color: 0x2a2422, roughness: 0.7 }), 'torii-cap-base', false);

  // 4. 石燈籠（InstancedMesh：石柱＋深橘自發光燈芯，對齊視覺標竿）
  const lanternBodyGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.85, 6);
  const lanternBodyMat = new THREE.MeshStandardMaterial({ color: 0x6e726b, roughness: 0.88 });
  const lanternCoreGeo = new THREE.BoxGeometry(0.36, 0.42, 0.36);
  const lanternCoreMat = vMats.lantern || new THREE.MeshStandardMaterial({ color: 0xffcf88, emissive: 0xffaa55, emissiveIntensity: snow ? 1.45 : 1.22, roughness: 0.4 });
  const lanternBodies = new THREE.InstancedMesh(lanternBodyGeo, lanternBodyMat, LANTERN_ANCHORS.length);
  const lanternCores = new THREE.InstancedMesh(lanternCoreGeo, lanternCoreMat, LANTERN_ANCHORS.length);
  lanternBodies.name = 'stone-lantern-bodies';
  lanternCores.name = 'stone-lantern-cores';
  lanternBodies.castShadow = !isPhone;
  lanternBodies.receiveShadow = true;
  const dummy = new THREE.Object3D();
  LANTERN_ANCHORS.forEach((a, i) => {
    dummy.position.set(a.x, 0.92, a.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lanternBodies.setMatrixAt(i, dummy.matrix);
    dummy.position.set(a.x, 2.02, a.z);
    dummy.updateMatrix();
    lanternCores.setMatrixAt(i, dummy.matrix);
  });
  lanternBodies.instanceMatrix.needsUpdate = true;
  lanternCores.instanceMatrix.needsUpdate = true;
  root.add(lanternBodies, lanternCores);

  // 5. 竹林 InstancedMesh（竹幹＋竹葉冠層，精控面數）
  const rand = seededRandom(10010);
  const bambooCount = isPhone ? 64 : 320;
  const culmGeo = new THREE.CylinderGeometry(0.11, 0.14, 11.5, isPhone ? 4 : 5, 1, true);
  culmGeo.translate(0, 5.75, 0);
  const culmMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.68 });
  const culmInst = new THREE.InstancedMesh(culmGeo, culmMat, bambooCount);
  culmInst.name = 'bamboo-culms';
  culmInst.castShadow = !isPhone;
  culmInst.receiveShadow = true;

  const leafPlaneA = new THREE.PlaneGeometry(3.4, 2.0);
  const leafPlaneB = new THREE.PlaneGeometry(3.4, 2.0);
  leafPlaneB.rotateY(Math.PI * 0.5);
  const leafGeo = mergeGeometries([leafPlaneA, leafPlaneB], false);
  leafPlaneA.dispose();
  leafPlaneB.dispose();
  const leafMat = new THREE.MeshStandardMaterial({
    color: snow ? 0xd7e6dc : 0xffffff,
    map: leafCardTexture(snow),
    roughness: 0.78,
    side: THREE.DoubleSide,
    alphaTest: 0.28,
    transparent: false,
    depthWrite: true,
  });
  const leafCount = isPhone ? 40 : 180;
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafInst.name = 'bamboo-canopy';

  const colorTmp = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < bambooCount && attempts < bambooCount * 10) {
    attempts++;
    const x = (rand() - 0.5) * 84;
    const z = -90 + rand() * 144;
    // 避開中央主幹道、建築與演武場圓庭
    if (Math.abs(x) < 5.6 && z > -52) continue;
    if (Math.hypot(x, z + 72) < 23.5) continue;
    if (!collide(x, z)) continue;
    const hScale = 0.75 + rand() * 0.65;
    const leanX = (rand() - 0.5) * 0.09;
    const leanZ = (rand() - 0.5) * 0.09;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(leanX, rand() * Math.PI * 2, leanZ);
    dummy.scale.set(0.85 + rand() * 0.4, hScale, 0.85 + rand() * 0.4);
    dummy.updateMatrix();
    culmInst.setMatrixAt(placed, dummy.matrix);
    colorTmp.setHSL(0.29 + (rand() - 0.5) * 0.04, 0.34, 0.28 + rand() * 0.14);
    culmInst.setColorAt(placed, colorTmp);

    if (placed < leafCount) {
      dummy.position.set(x, 7.2 * hScale + 1.5, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const ls = 0.8 + rand() * 0.6;
      dummy.scale.set(ls, ls, ls);
      dummy.updateMatrix();
      leafInst.setMatrixAt(placed, dummy.matrix);
    }
    placed++;
  }
  culmInst.count = placed;
  culmInst.instanceMatrix.needsUpdate = true;
  if (culmInst.instanceColor) culmInst.instanceColor.needsUpdate = true;
  leafInst.count = Math.min(placed, leafCount);
  leafInst.instanceMatrix.needsUpdate = true;
  root.add(culmInst, leafInst);

  // 6. 遠景竹山環幕（低面數剪影）
  const ridgeGeos = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = new THREE.ConeGeometry(28 + (i % 3) * 10, 24 + (i % 4) * 7, 5);
    c.translate(Math.cos(a) * 98, 11, -18 + Math.sin(a) * 106);
    ridgeGeos.push(c);
  }
  // 遠景錐體剪影在驗收機位會讀成廉價幾何，改由霧與竹林深度承擔遠景
  ridgeGeos.forEach((g) => g.dispose());

  // 7. 飄雪粒子（?snow=1 啟用）
  let snowPoints = null;
  if (snow) {
    const count = isPhone ? 320 : 860;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 70;
      pos[i * 3 + 1] = rand() * 24;
      pos[i * 3 + 2] = -70 + rand() * 130;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xf7fbff, size: isPhone ? 0.26 : 0.32, transparent: true, opacity: 0.92, depthWrite: false });
    snowPoints = new THREE.Points(geo, mat);
    snowPoints.name = 'snow-particles';
    root.add(snowPoints);
  }

  // 8. 由 models/MANIFEST.json 驅動載入 23 組 Blender PBR 模型（見 models.js）
  const loadedModels = new Map();
  let manifestHandle = null;
  const placeholderNames = ['torii-vermilion', 'torii-cap-base', 'stone-lantern-bodies', 'stone-lantern-cores'];

  async function loadLandmarks() {
    try {
      manifestHandle = await loadManifestModels(root, {
        isPhone,
        onLoaded: ({ loaded }) => {
          const ids = new Set(loaded.map((m) => m.id));
          loaded.forEach((m) => loadedModels.set(m.id, m));
          // 已換上 PBR 模型的佔位幾何移除，避免重複疊影
          if (ids.has('f010_torii_gate') || ids.has('f010_stone_lantern')) {
            for (const name of placeholderNames) {
              const isTorii = name.startsWith('torii');
              if (isTorii && !ids.has('f010_torii_gate')) continue;
              if (!isTorii && !ids.has('f010_stone_lantern')) continue;
              const obj = root.getObjectByName(name);
              if (obj) {
                root.remove(obj);
                obj.geometry?.dispose();
              }
            }
          }
        },
      });
    } catch (err) {
      console.error('[floor-010] manifest model loading failed:', err);
    }
  }

  function update(dt, camera) {
    manifestHandle?.updateVisibility(camera);
    const shafts = root.getObjectByName('maze-light-shafts');
    if (shafts && camera) shafts.visible = camera.position.z < 8;
    if (snowPoints) {
      const arr = snowPoints.geometry.attributes.position.array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] -= dt * 2.1;
        if (arr[i] < 0) arr[i] = 24;
      }
      snowPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  return {
    root,
    boxes: BOXES,
    walls: WALLS,
    lanternAnchors: LANTERN_ANCHORS,
    loadedModels,
    collide,
    heightAt: () => 0,
    zoneAt,
    loadLandmarks,
    update,
    get manifest() { return manifestHandle; },
  };
}
