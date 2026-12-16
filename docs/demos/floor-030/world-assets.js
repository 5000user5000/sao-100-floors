// Procedural assets + shared CC0 PBR textures / GLB models from ../floor-001 (zero duplicate binaries).
// Scene dressing is [Original to this project]; texture/model credits stay with floor-001 CREDITS_CC0.json.
import * as THREE from 'three';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js'; // shared rig loader, relative import only (no copy)

export const PBR_BASE = new URL('../floor-001/textures/pbr/', import.meta.url).href;
export const MODELS_BASE = new URL('../floor-001/models/', import.meta.url).href;
const texLoader = new THREE.TextureLoader();
function pbr(name, repeat = 8) {
  const map = texLoader.load(`${PBR_BASE}${name}_diff.webp`, undefined, undefined, () => {});
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = texLoader.load(`${PBR_BASE}${name}_nor.webp`, undefined, undefined, () => {});
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping; normalMap.repeat.set(repeat, repeat);
  const roughnessMap = texLoader.load(`${PBR_BASE}${name}_rough.webp`, undefined, undefined, () => {});
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(repeat, repeat);
  return { map, normalMap, roughnessMap };
}
export function mat(color, rough = 0.85, metal = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}
export function buildGround(scene, data) {
  const g = new THREE.Mesh(new THREE.CircleGeometry(230, 48),
    new THREE.MeshStandardMaterial({ color: data.palette.ground, roughness: 0.95, ...pbr(data.weather === 'rain' ? 'cobble' : 'castle_stone', 26) }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  // steel rim + upper-floor underside shadow ring (steel visibility anchor)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(225, 2.2, 8, 72), mat(0x59626e, 0.45, 0.85));
  rim.rotation.x = Math.PI / 2; rim.position.y = 26; scene.add(rim);
  const under = new THREE.Mesh(new THREE.RingGeometry(150, 232, 48),
    new THREE.MeshBasicMaterial({ color: 0x1c2733, transparent: true, opacity: 0.16 + data.steelVisibility / 400, side: THREE.DoubleSide }));
  under.rotation.x = Math.PI / 2; under.position.y = 44; scene.add(under);
  return g;
}
function box(w, h, d, material, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; return m;
}
export function buildTown(scene, data) {
  const group = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.9, ...pbr('plaster', 2) });
  const roof = new THREE.MeshStandardMaterial({ color: data.floor === 74 ? 0x9a5b3c : 0x3c4a42, roughness: 0.85, ...pbr('roof', 2) });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8, ...pbr('oak_wood', 2) });
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.9, ...pbr('castle_stone', 3) });
  // plaza + teleport gate
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(20, 36),
    new THREE.MeshStandardMaterial({ color: 0xcac2b2, roughness: 0.85, ...pbr('cobble', 10) }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true; group.add(plaza);
  const gateMat = mat(data.palette.accent, 0.3, 0.2); gateMat.emissive = new THREE.Color(data.palette.accent); gateMat.emissiveIntensity = 0.55;
  const gate = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 10, 40), gateMat);
  gate.position.set(0, 4.4, -14); gate.castShadow = true; group.add(gate);
  group.add(box(1, 4.4, 1, stone, -4.2, 2.2, -14), box(1, 4.4, 1, stone, 4.2, 2.2, -14));
  // houses (instanced walls + roofs)
  const houseGeo = new THREE.BoxGeometry(6, 4, 5);
  const houses = new THREE.InstancedMesh(houseGeo, wall, 26);
  const roofGeo = new THREE.ConeGeometry(4.6, 2.2, 4);
  const roofs = new THREE.InstancedMesh(roofGeo, roof, 26);
  const dummy = new THREE.Object3D(); let hi = 0;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 26 + (i % 3) * 7;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z < -10 && Math.abs(x) < 8) continue;
    dummy.position.set(x, 2, z); dummy.rotation.set(0, -a + Math.PI / 2, 0); dummy.scale.setScalar(0.85 + (i % 4) * 0.14);
    dummy.updateMatrix(); houses.setMatrixAt(hi, dummy.matrix);
    dummy.position.y = 5.1 * dummy.scale.y; dummy.rotation.y += Math.PI / 4; dummy.updateMatrix();
    roofs.setMatrixAt(hi, dummy.matrix); hi++;
  }
  houses.count = roofs.count = hi; houses.castShadow = roofs.castShadow = true;
  houses.receiveShadow = true; group.add(houses, roofs);
  // notice board / bell tower landmark
  group.add(box(4.4, 2.6, 0.25, wood, -6, 1.7, 10), box(0.3, 3.4, 0.3, wood, -8, 1.7, 10), box(0.3, 3.4, 0.3, wood, -4, 1.7, 10));
  const tower = box(4, 17, 4, stone, 16, 8.5, 14); group.add(tower);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 14), mat(0xc9a24d, 0.35, 0.9));
  bell.position.set(16, 18.2, 14); bell.castShadow = true; group.add(bell);

  // --- Flagship detail pass [Original]: thirty rain-bell posts ring, market awnings,
  // drainage channels with flowing water strips, lamps, signposts, bridges ---
  const bellGold = mat(0xc9a24d, 0.32, 0.92);
  const postGeo = new THREE.CylinderGeometry(0.09, 0.13, 3.1, 7);
  const bellGeo = new THREE.ConeGeometry(0.42, 0.62, 12);
  const posts = new THREE.InstancedMesh(postGeo, wood, 30);
  const bells = new THREE.InstancedMesh(bellGeo, bellGold, 30);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 21.5, 1.55, Math.sin(a) * 21.5); dummy.rotation.set(0, -a, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 3.35; dummy.updateMatrix(); bells.setMatrixAt(i, dummy.matrix);
  }
  posts.castShadow = bells.castShadow = true; group.add(posts, bells);
  const awningCols = [0x2e6f6a, 0x8a4a3a, 0x3a5a8a, 0x6a5a2e];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.4, x = Math.cos(a) * 15, z = Math.sin(a) * 15;
    const stall = box(3.2, 1.1, 1.8, wood, x, 0.55, z, -a);
    const awn = box(3.6, 0.12, 2.4, mat(awningCols[i % 4], 0.85), x, 2.35, z, -a); awn.rotation.x = 0.18;
    group.add(stall, awn);
    for (const dx of [-1.5, 1.5]) group.add(box(0.12, 2.3, 0.12, wood, x + Math.cos(-a) * dx, 1.15, z - Math.sin(-a) * dx));
  }
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3a7ca8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82, emissive: 0x1a3a52, emissiveIntensity: 0.35 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const chan = box(46, 0.18, 1.6, stone, Math.cos(a) * 44, 0.09, Math.sin(a) * 44, -a);
    const water = box(46, 0.1, 1.15, waterMat, Math.cos(a) * 44, 0.22, Math.sin(a) * 44, -a);
    const bridge = box(3.4, 0.35, 2.6, wood, Math.cos(a) * 30, 0.55, Math.sin(a) * 30, -a);
    group.add(chan, water, bridge);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45e, emissiveIntensity: 1.6, roughness: 0.4 });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 18.5, z = Math.sin(a) * 18.5;
    group.add(box(0.14, 3.4, 0.14, mat(0x3a3f46, 0.5, 0.8), x, 1.7, z));
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), lampMat);
    lamp.position.set(x, 3.6, z); group.add(lamp);
    if (i % 3 === 0) { const pl = new THREE.PointLight(0xffc98a, 9, 20, 1.9); pl.position.set(x, 3.6, z); group.add(pl); }
  }
  // stepped rain terraces (east) with water sheen + retaining walls
  for (let t = 0; t < 5; t++) {
    const terr = box(38 - t * 3, 0.9, 9, mat(0x4a6a52, 0.95), 62, 0.45 + t * 0.9, -34 + t * 9.5);
    const sheen = box(38 - t * 3, 0.08, 8.2, waterMat, 62, 0.95 + t * 0.9, -34 + t * 9.5);
    group.add(terr, sheen);
  }
  scene.add(group); return group;
}
export function buildNature(scene, data) {
  const group = new THREE.Group();
  const trunkG = new THREE.CylinderGeometry(0.22, 0.34, 3.2, 6);
  const leafG = new THREE.ConeGeometry(1.7, 4.6, 8);
  const N = 240;
  const trunks = new THREE.InstancedMesh(trunkG, mat(0x5a4632, 0.95), N);
  const leaves = new THREE.InstancedMesh(leafG, mat(data.palette.foliage, 0.9), N);
  const dummy = new THREE.Object3D(); let seed = data.floor * 7919;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < N; i++) {
    const zone = data.zones[1 + (i % (data.zones.length - 1))];
    const x = zone.pos[0] + (rnd() - 0.5) * 64, z = zone.pos[1] + (rnd() - 0.5) * 64;
    const s = 0.8 + rnd() * 0.9;
    dummy.position.set(x, 1.6 * s, z); dummy.scale.setScalar(s); dummy.rotation.y = rnd() * 6.28; dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = (3.2 + 2.1) * s; dummy.updateMatrix(); leaves.setMatrixAt(i, dummy.matrix);
  }
  trunks.castShadow = leaves.castShadow = true; group.add(trunks, leaves);
  // flowers / silver sand sparkles (instanced)
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5),
    new THREE.MeshStandardMaterial({ color: data.palette.flower, roughness: 0.6, emissive: data.palette.flower, emissiveIntensity: 0.25 }), 500);
  const meadow = data.zones[2];
  for (let i = 0; i < 500; i++) {
    dummy.position.set(meadow.pos[0] + (rnd() - 0.5) * 56, 0.25, meadow.pos[1] + (rnd() - 0.5) * 56);
    dummy.scale.setScalar(0.7 + rnd()); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); fl.setMatrixAt(i, dummy.matrix);
  }
  group.add(fl);
  // hills
  for (let i = 0; i < 9; i++) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(26 + rnd() * 22, 13 + rnd() * 12, 9), mat(data.palette.ground, 0.95));
    const a = rnd() * Math.PI * 2; h.position.set(Math.cos(a) * 205, 5, Math.sin(a) * 205);
    h.castShadow = h.receiveShadow = true; group.add(h);
  }
  // labyrinth entrance: dark stone arch + steel ribs
  const lab = data.zones[data.zones.length - 1];
  const dark = new THREE.MeshStandardMaterial({ color: data.palette.stone, roughness: 0.55, metalness: 0.25, ...pbr('dark_iron', 4) });
  group.add(box(16, 15, 5, dark, lab.pos[0], 7.5, lab.pos[1] - 6));
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(6, 9),
    new THREE.MeshBasicMaterial({ color: data.palette.danger, transparent: true, opacity: 0.5 }));
  doorGlow.position.set(lab.pos[0], 4.5, lab.pos[1] - 3.4); group.add(doorGlow);
  for (let i = -2; i <= 2; i++) group.add(box(0.7, 17, 0.7, mat(0x6b7684, 0.4, 0.9), lab.pos[0] + i * 3.6, 8.5, lab.pos[1] - 3.2));
  scene.add(group); return group;
}
export function makeFigure(color, scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.85, 4, 10), mat(color, 0.75));
  body.position.y = 1.05; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), mat(0xf2c9a4, 0.6));
  head.position.y = 1.86; head.castShadow = true; g.add(head);
  const sword = box(0.07, 1.15, 0.16, mat(0xc8d2dc, 0.25, 0.95), 0.48, 1.15, 0.1);
  sword.rotation.z = -0.5; g.add(sword);
  g.scale.setScalar(scale); g.userData.body = body; return g;
}
export function makeMonster(def) {
  const g = makeFigure(def.color, def.scale);
  const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 6), mat(0xd8d2c4, 0.7));
  hornL.position.set(-0.22, 2.25, 0); hornL.rotation.z = 0.5; g.add(hornL);
  const hornR = hornL.clone(); hornR.position.x = 0.22; hornR.rotation.z = -0.5; g.add(hornR);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x7fd4ff });
  [-0.1, 0.1].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat); e.position.set(x, 1.9, 0.24); g.add(e); });
  return g;
}
export async function loadSharedModel(filename, targetHeight = 1.78) {
  const m = await loadSmartGlb(filename, { targetHeight, role: 'npc' });
  const root = m && (m.group || m.scene || m); // maintainer convention
  if (!root || !root.isObject3D) { console.warn('[F030] shared model unavailable:', filename); return null; }
  root.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  const wrap = new THREE.Group(); wrap.add(root); return wrap;
}
export function buildBossArena(scene, data) {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 44),
    new THREE.MeshStandardMaterial({ color: data.floor === 74 ? 0x232830 : 0x2e3a40, roughness: 0.5, metalness: 0.2, ...pbr('dark_iron', 12) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: data.palette.stone, roughness: 0.7, side: THREE.BackSide, ...pbr('castle_stone', 10) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(32, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), wallMat);
  dome.position.y = 0; group.add(dome);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const torch = new THREE.PointLight(data.floor === 74 ? 0x4cc9f0 : 0x7fd4c1, 14, 26, 1.8);
    torch.position.set(Math.cos(a) * 26, 4.5, Math.sin(a) * 26); group.add(torch);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: data.floor === 74 ? 0x66d9ff : 0x9fe8d8 }));
    flame.position.copy(torch.position); group.add(flame);
  }
  scene.add(group); return group;
}
