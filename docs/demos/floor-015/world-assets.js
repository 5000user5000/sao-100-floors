/**
 * SAO 100 Floors — Floor 015 Textured PBR 3D World, Architecture, NPCs & Monsters
 * Zero greybox / zero binary duplication:
 * - Reuses CC0 1K WebP PBR textures from ../floor-001/textures/pbr/*
 * - Generates Sobel normal/roughness PBR maps for crystalline salt crust, wet mud, basalt & bronze
 * - Smooth walkable terrain heightfield connecting Brinehold (+32m), Saltledge (+28m),
 *   Brine-Mist Fen (+4m), White Crustflat & Rivet-Pillar Hollow (0m), Submerged Quench-Vault (0m),
 *   East Cliffline Walk (+25m), Anchorpost (+22m), and Sunken Sluice Labyrinth (0.5m -> +8m)
 */

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export const BLOOM_LAYER = 1;

const PBR_BASE = new URL('../floor-001/textures/pbr/', import.meta.url).href;
const _texLoader = new THREE.TextureLoader();

function loadPbr(file, rx, ry, isColor = false) {
  const t = _texLoader.load(`${PBR_BASE}${file}`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSaltCrustPbr() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ddd8ce';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 4.5;
    ctx.fillStyle = Math.random() < 0.55 ? 'rgba(255,252,245,0.45)' : 'rgba(145,152,158,0.28)';
    ctx.fillRect(x, y, r, r * 0.8);
  }
  ctx.strokeStyle = 'rgba(110,120,128,0.34)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 28; i++) {
    const x0 = Math.random() * size, y0 = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (Math.random() - 0.5) * 44, y0 + (Math.random() - 0.5) * 44);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 22);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makeTeleportSealTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256;
  ctx.strokeStyle = 'rgba(125, 224, 255, 0.94)';
  [230, 212, 166, 152, 96].forEach((r, idx) => {
    ctx.lineWidth = idx % 2 === 0 ? 3.5 : 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.lineWidth = i % 2 === 0 ? 2.2 : 1.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 166, cy + Math.sin(a) * 166);
    ctx.lineTo(cx + Math.cos(a) * 212, cy + Math.sin(a) * 212);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFloor15Materials() {
  return {
    basalt: new THREE.MeshStandardMaterial({
      map: loadPbr('castle_stone_diff.webp', 3, 3, true),
      normalMap: loadPbr('castle_stone_nor.webp', 3, 3, false),
      roughnessMap: loadPbr('castle_stone_rough.webp', 3, 3, false),
      color: 0x56606d,
      roughness: 0.84,
      metalness: 0.08
    }),
    cobble: new THREE.MeshStandardMaterial({
      map: loadPbr('cobble_diff.webp', 12, 12, true),
      normalMap: loadPbr('cobble_nor.webp', 12, 12, false),
      roughnessMap: loadPbr('cobble_rough.webp', 12, 12, false),
      color: 0xa5adb6,
      roughness: 0.82,
      metalness: 0.06
    }),
    wood: new THREE.MeshStandardMaterial({
      map: loadPbr('oak_wood_diff.webp', 2, 2, true),
      normalMap: loadPbr('oak_wood_nor.webp', 2, 2, false),
      roughnessMap: loadPbr('oak_wood_rough.webp', 2, 2, false),
      color: 0x7c5a3e,
      roughness: 0.74,
      metalness: 0.06
    }),
    plaster: new THREE.MeshStandardMaterial({
      map: loadPbr('plaster_diff.webp', 2, 2, true),
      normalMap: loadPbr('plaster_nor.webp', 2, 2, false),
      roughnessMap: loadPbr('plaster_rough.webp', 2, 2, false),
      color: 0xe3dcd0,
      roughness: 0.88,
      metalness: 0.02
    }),
    roof: new THREE.MeshStandardMaterial({
      map: loadPbr('roof_diff.webp', 3, 2, true),
      normalMap: loadPbr('roof_nor.webp', 3, 2, false),
      roughnessMap: loadPbr('roof_rough.webp', 3, 2, false),
      color: 0x5c7288,
      roughness: 0.78,
      metalness: 0.12
    }),
    steel: new THREE.MeshStandardMaterial({
      map: loadPbr('dark_iron_diff.webp', 3, 4, true),
      normalMap: loadPbr('dark_iron_nor.webp', 3, 4, false),
      roughnessMap: loadPbr('dark_iron_rough.webp', 3, 4, false),
      color: 0x627082,
      roughness: 0.44,
      metalness: 0.82
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0xc2944f,
      roughness: 0.34,
      metalness: 0.84
    }),
    copperGlow: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      metalness: 0.6
    }),
    saltCrystal: new THREE.MeshStandardMaterial({
      map: makeSaltCrustPbr(),
      roughness: 0.56,
      metalness: 0.08,
      color: 0xf1ece2
    }),
    warmWindow: new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.45,
      roughness: 0.2
    }),
    lanternGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4a3,
      emissive: 0xffa62b,
      emissiveIntensity: 1.95,
      roughness: 0.16
    }),
    safeZoneGlow: new THREE.MeshStandardMaterial({
      color: 0x7ff5d4,
      emissive: 0x22d3a5,
      emissiveIntensity: 1.65,
      roughness: 0.22
    }),
    resonanceGlow: new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.65,
      roughness: 0.22,
      metalness: 0.55
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      color: 0x262e38,
      roughness: 0.54,
      metalness: 0.78
    }),
    moltenSalt: new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      emissive: 0xe63917,
      emissiveIntensity: 1.85,
      roughness: 0.25
    }),
    oreGlow: new THREE.MeshStandardMaterial({
      color: 0x8ea4bc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      metalness: 0.88
    }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.78, side: THREE.DoubleSide }),
    blueCloth: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.78, side: THREE.DoubleSide }),
    goldCloth: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72, side: THREE.DoubleSide }),
    teleportSealTex: makeTeleportSealTexture()
  };
}

/* ============================================================================
 * CANONICAL FLOOR 015 TERRAIN HEIGHTFIELD & SURFACE PHYSICS
 * Coordinate system: North = -Z, East = +X, Elevation = +Y (1 unit = 1m)
 * ============================================================================ */
function ss(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Distance from point (x,z) to line segment (ax,az)-(bx,bz), returns { dist, t } */
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const lenSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
  const px = ax + dx * t, pz = az + dz * t;
  return { dist: Math.hypot(x - px, z - pz), t };
}

export function getFloor15Height(x, z) {
  // Base fjord channel floor: ~0.28m (dips to 0.0m inside Rivet-Pillar Hollow)
  let h = 0.28 + Math.sin(x * 0.06) * Math.cos(z * 0.05) * 0.14;
  const hollowD = Math.hypot(x - 0, z - 54);
  h -= (1 - ss(12, 34, hollowD)) * 0.24;

  // Fjord channel half-width curves gently like floor-015-map.svg
  const fjordCenterX = Math.sin(z * 0.017) * 5.0;
  const relX = x - fjordCenterX;

  // 1. WEST CLIFF PLATEAU: Brinehold Town (+32m) & Southwest Brine-Mist Fen (+4m)
  const westWall = ss(-42, -55, relX);
  if (westWall > 0) {
    // Transition south of z = 54 down into Southwest Brine-Mist Fen (+4m)
    const fenBlend = ss(52, 76, z) * (1 - ss(152, 178, z));
    const townH = 32.0;
    const fenH = 4.0 + Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.55;
    const westTarget = townH * (1 - fenBlend) + fenH * fenBlend;
    // Taper down gently north of z = -54 toward north cliff
    const northSlope = ss(-50, -90, z);
    const northWestH = 26.0 + Math.sin(x * 0.05 + z * 0.04) * 3.0;
    const finalWest = westTarget * (1 - northSlope) + northWestH * northSlope;
    h = Math.max(h, h + (finalWest - h) * westWall);
  }

  // 2. EAST CLIFF PLATEAU: Saltledge (+28m), Cliffline Walk (+25m), Anchorpost (+22m)
  const eastWall = ss(42, 55, relX);
  if (eastWall > 0) {
    let eastTarget = 28.0;
    if (z < -34) {
      const cliffT = ss(-34, -118, z);
      eastTarget = 28.0 - cliffT * 6.0; // slopes smoothly +28m -> +22m toward Anchorpost
    } else if (z > 48) {
      eastTarget = 28.0 + ss(48, 95, z) * 14.0;
    }
    h = Math.max(h, h + (eastTarget - h) * eastWall);
  }

  // 3. NORTH ANCHORPOST PROMONTORY (+22m shelf projecting slightly west to x = +32)
  const anchorD = Math.hypot((x - 44) * 0.9, (z + 124) * 0.9);
  const anchorMask = 1 - ss(16, 28, anchorD);
  if (anchorMask > 0) {
    h = h * (1 - anchorMask) + 22.0 * anchorMask;
  }

  // 4. SUNKEN SLUICE LABYRINTH TERRACE (North extreme z < -144)
  if (z < -142 && Math.abs(x) < 34) {
    const labMid = ss(-150, -162, z) * (1 - ss(18, 32, Math.abs(x)));
    const labBoss = ss(-170, -180, z) * (1 - ss(14, 24, Math.abs(x)));
    h = Math.max(h, 0.55 + labMid * 3.5 + labBoss * 4.2);
  }

  // 5. WALKABLE SWITCHBACK RAMPS (Override cliff walls cleanly so player can walk EVERYWHERE!)
  // Ramp A: West Brinehold (-66, -34, +32m) -> White Crustflat (-32, -24, +0.35m)
  const rWest = segDist(x, z, -66, -34, -32, -24);
  if (rWest.dist < 9.5) {
    const blend = 1 - ss(5.0, 9.5, rWest.dist);
    const rampY = 32.0 * (1 - rWest.t) + 0.35 * rWest.t;
    h = h * (1 - blend) + rampY * blend;
  }
  // Ramp B: East Saltledge (+58, +32, +28m) -> White Crustflat (+32, +42, +0.35m)
  const rEast = segDist(x, z, 58, 32, 32, 42);
  if (rEast.dist < 9.5) {
    const blend = 1 - ss(5.0, 9.5, rEast.dist);
    const rampY = 28.0 * (1 - rEast.t) + 0.35 * rEast.t;
    h = h * (1 - blend) + rampY * blend;
  }
  // Ramp C: Anchorpost (+36, -124, +22m) -> Labyrinth Approach (+8, -148, +0.6m)
  const rNorth = segDist(x, z, 36, -124, 8, -148);
  if (rNorth.dist < 9.5) {
    const blend = 1 - ss(4.8, 9.5, rNorth.dist);
    const rampY = 22.0 * (1 - rNorth.t) + 0.6 * rNorth.t;
    h = h * (1 - blend) + rampY * blend;
  }
  // Ramp D: Hidden Quench-Vault mouth (-36, +56, +0.2m) -> Interior (-52, +56, +0.2m)
  const rVault = segDist(x, z, -34, 56, -54, 56);
  if (rVault.dist < 9.5) {
    const blend = 1 - ss(5.5, 9.5, rVault.dist);
    h = h * (1 - blend) + 0.22 * blend;
  }

  // 6. OUTER FLOOR 015 SCENIC RIM MOUNTAINS (r > 172m)
  const rad = Math.hypot(x, z);
  const rim = ss(168, 218, rad);
  if (rim > 0) {
    const ridge = 38 + Math.sin(Math.atan2(z, x) * 9) * 14 + Math.cos(Math.atan2(z, x) * 5) * 10;
    h = Math.max(h, h + (ridge - h) * rim);
  }

  return h;
}

/**
 * Bakes canonical getFloor15Height(x, z) across the 440x440m fjord into a compact 256x256 DataTexture
 * so the custom GLSL fjord water shader can compute exact per-pixel water depth & shore contact foam
 * with zero extra depth pre-pass. Range [-1.0m, +24.5m] -> [0, 255].
 */
export function createFloor15HeightTexture(res = 256) {
  const data = new Uint8Array(res * res * 4);
  for (let j = 0; j < res; j++) {
    const z = ((j + 0.5) / res) * 440 - 220;
    for (let i = 0; i < res; i++) {
      const x = ((i + 0.5) / res) * 440 - 220;
      const h = getFloor15Height(x, z);
      const norm = Math.max(0, Math.min(1, (h + 1.0) / 25.5));
      const v = Math.round(norm * 255);
      const idx = (j * res + i) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Canonical zone + tactile surface + friction from floors/floor-015/environment.yaml */
export function getFloor15Surface(x, z, y, waterY) {
  if (x < -50 && z > -50 && z < 54 && y > 26) {
    return { zone: 'brinehold', zoneZh: '主城：索橋鎮・布萊恩港（+32m 安全圈）', safe: true, surface: 'basalt', surfaceZh: '防滑玄武岩板', friction: 0.76 };
  }
  if (x > 50 && z > -38 && z < 46 && y > 24) {
    return { zone: 'saltledge', zoneZh: '東岸採鹽村・索爾特崖（+28m 安全圈）', safe: true, surface: 'wood', surfaceZh: '松脂防潮木石路', friction: 0.70 };
  }
  if (Math.hypot(x - 44, z + 124) < 24 && y > 18) {
    return { zone: 'anchorpost', zoneZh: '北岬避潮前哨・錨石站（+22m 安全圈）', safe: true, surface: 'basalt', surfaceZh: '岩窟石台', friction: 0.74 };
  }
  if (x > 50 && z <= -34 && z >= -126 && y > 18) {
    return { zone: 'cliffline', zoneZh: '東岸斷崖棧道與鐵索吊橋群', safe: false, surface: 'wood', surfaceZh: '松脂木棧道／吊橋', friction: 0.62 };
  }
  if (x < -52 && z >= 60 && y < 14) {
    return { zone: 'fen', zoneZh: '海霧鹽沼（西南濕地）', safe: false, surface: 'salt_mud', surfaceZh: '鹹濕沼澤泥地', friction: 0.36 };
  }
  if (x < -38 && z > 46 && z < 66 && y < 6) {
    return { zone: 'quench_vault', zoneZh: '隱藏區域：沉鐵淬火室', safe: false, surface: 'basalt', surfaceZh: '古鍛爐濕鹽石', friction: 0.54 };
  }
  if (z < -138 && Math.abs(x) < 38) {
    return { zone: 'labyrinth', zoneZh: '迷宮區：沉潮海閘塔', safe: false, surface: 'basalt', surfaceZh: '海閘濕石與銅標尺', friction: 0.44 };
  }
  if (Math.hypot(x, z - 54) < 28 && y < 10) {
    return { zone: 'rivet_hollow', zoneZh: '鋼柱潮穴（6×8m 防鏽鋼桁架柱）', safe: false, surface: 'salt_mud', surfaceZh: '潮穴濕鹽泥', friction: 0.34 };
  }
  // White Crustflat: Ancient moss-slick stone causeway near center x ≈ sin(z*0.02)*4
  if (Math.abs(x) < 46 && y < 12) {
    const causewayDist = Math.abs(x - Math.sin(z * 0.025) * 4.5);
    if (causewayDist < 4.0) {
      return { zone: 'crustflat', zoneZh: '白殼鹽灘・古石板路', safe: false, surface: 'salt_mud', surfaceZh: '濕鹽苔古石道（極滑！）', friction: 0.24 };
    }
    const isMud = (Math.sin(x * 0.16) * Math.cos(z * 0.14) > 0.38) || waterY > y + 0.05;
    return {
      zone: 'crustflat',
      zoneZh: '白殼鹽灘（0m 潮汐底谷）',
      safe: false,
      surface: isMud ? 'salt_mud' : 'salt_crust',
      surfaceZh: isMud ? '底層濕鹽泥' : '結晶鹽殼（踩踏喀滋）',
      friction: isMud ? 0.34 : 0.68
    };
  }
  return { zone: 'crustflat', zoneZh: '潮汐鹽峽崖道', safe: false, surface: 'basalt', surfaceZh: '玄武岩坡道', friction: 0.66 };
}

/* ============================================================================
 * 1. TEXTURED VERTEX-COLORED TERRAIN MESH (ZERO GREYBOX)
 * ============================================================================ */
function makeOrganicRockNormal() {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size * Math.PI * 2;
      const ny = y / size * Math.PI * 2;
      // Seamless multi-frequency volcanic rock roughness (ZERO brick grid!)
      const v =
        Math.sin(nx * 3 + Math.cos(ny * 2)) * 0.35 +
        Math.cos(ny * 5 - Math.sin(nx * 4)) * 0.25 +
        Math.sin(nx * 11 + ny * 9) * 0.18 +
        Math.cos(nx * 19 - ny * 17) * 0.12 +
        (Math.random() - 0.5) * 0.16;
      h[y * size + x] = v;
    }
  }
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 1.4;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 1.4;
      const len = Math.hypot(-dx, -dy, 1);
      const i = (y * size + x) * 4;
      d[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  return tex;
}

export function buildFloor15Terrain(mats) {
  const size = 440;
  const segs = 176;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getFloor15Height(x, z));
  }
  geo.computeVertexNormals();

  // Shared uniforms updated every frame by Floor015WorldEngine (zero per-frame allocations)
  // Canonical colors & wetness params sourced from floors/floor-015/environment.yaml
  const terrainUniforms = {
    uWaterLevel: { value: 0.25 },
    uMaxTideHeight: { value: 18.0 },
    uCapillaryHeight: { value: 0.8 },
    uWetnessRoughMult: { value: 0.42 },
    uRainWet: { value: 0.0 },
    uTime: { value: 0.0 },
    uBasaltCol: { value: new THREE.Color('#262B33') },
    uSaltCol: { value: new THREE.Color('#DDD8CE') },
    uGrassCol: { value: new THREE.Color('#3E563F') },
    uGrassDryCol: { value: new THREE.Color('#5A6748') },
    uMudCol: { value: new THREE.Color('#3B464D') },
    uFenCol: { value: new THREE.Color('#29453E') },
    uCausewayCol: { value: new THREE.Color('#425945') },
    uTownCol: { value: new THREE.Color('#4A5360') },
    uStoneDiffMap: { value: mats.basalt.map },
    uStoneRoughMap: { value: mats.basalt.roughnessMap },
    uCobbleDiffMap: { value: mats.cobble.map }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: makeOrganicRockNormal(),
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughness: 0.88,
    metalness: 0.05
  });

  mat.userData.terrainUniforms = terrainUniforms;
  mat.customProgramCacheKey = () => 'floor015-terrain-pbr-wetness-v1';

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, terrainUniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vF15WorldPos;
        varying vec3 vF15WorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 f15Wp = modelMatrix * vec4( transformed, 1.0 );
        vF15WorldPos = f15Wp.xyz;
        vF15WorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterLevel;
        uniform float uMaxTideHeight;
        uniform float uCapillaryHeight;
        uniform float uWetnessRoughMult;
        uniform float uRainWet;
        uniform float uTime;
        uniform vec3 uBasaltCol;
        uniform vec3 uSaltCol;
        uniform vec3 uGrassCol;
        uniform vec3 uGrassDryCol;
        uniform vec3 uMudCol;
        uniform vec3 uFenCol;
        uniform vec3 uCausewayCol;
        uniform vec3 uTownCol;
        uniform sampler2D uStoneDiffMap;
        uniform sampler2D uStoneRoughMap;
        uniform sampler2D uCobbleDiffMap;

        varying vec3 vF15WorldPos;
        varying vec3 vF15WorldNormal;

        float f15Hash21( vec2 p ) {
          p = fract( p * vec2( 123.34, 456.21 ) );
          p += dot( p, p + 45.32 );
          return fract( p.x * p.y );
        }

        float f15Noise( vec2 p ) {
          vec2 i = floor( p );
          vec2 f = fract( p );
          vec2 u = f * f * ( 3.0 - 2.0 * f );
          float a = f15Hash21( i );
          float b = f15Hash21( i + vec2( 1.0, 0.0 ) );
          float c = f15Hash21( i + vec2( 0.0, 1.0 ) );
          float d = f15Hash21( i + vec2( 1.0, 1.0 ) );
          return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y );
        }

        float f15Fbm( vec2 p ) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2( 0.80, -0.60, 0.60, 0.80 );
          for ( int i = 0; i < 3; i++ ) {
            v += a * f15Noise( p );
            p = rot * p * 2.03 + vec2( 17.1, 31.7 );
            a *= 0.5;
          }
          return v;
        }

        vec3 f15TriSample( sampler2D tex, vec3 wp, vec3 wn, float scale ) {
          vec3 w = pow( abs( wn ), vec3( 4.0 ) );
          w /= max( w.x + w.y + w.z, 1e-5 );
          vec3 sx = texture2D( tex, wp.zy * scale ).rgb;
          vec3 sy = texture2D( tex, wp.xz * scale ).rgb;
          vec3 sz = texture2D( tex, wp.xy * scale ).rgb;
          return sx * w.x + sy * w.y + sz * w.z;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 f15Wn = normalize( vF15WorldNormal );
        vec3 f15Wp = vF15WorldPos;
        float f15Y = f15Wp.y;
        float f15Slope = 1.0 - clamp( f15Wn.y, 0.0, 1.0 );

        // Shared coherent procedural fields driving albedo, roughness, micro-bump & wetness
        float f15Broad = f15Fbm( f15Wp.xz * 0.032 );
        float f15Med = f15Fbm( f15Wp.xz * 0.11 + vec2( f15Broad * 1.4 ) );
        float f15Fine = f15Noise( f15Wp.xz * 0.52 );

        // Reused Floor 001 PBR textures via triplanar + rotated dual-octave breakup (zero tiling seams)
        vec3 f15StoneA = f15TriSample( uStoneDiffMap, f15Wp, f15Wn, 0.095 );
        vec3 f15StoneB = f15TriSample( uStoneDiffMap, vec3( f15Wp.x * 0.8 - f15Wp.z * 0.6, f15Wp.y, f15Wp.x * 0.6 + f15Wp.z * 0.8 ), f15Wn, 0.042 );
        float f15StoneLum = dot( mix( f15StoneA, f15StoneB, 0.45 ), vec3( 0.299, 0.587, 0.114 ) );
        float f15StoneRough = f15TriSample( uStoneRoughMap, f15Wp, f15Wn, 0.095 ).r;
        vec3 f15Cobble = texture2D( uCobbleDiffMap, f15Wp.xz * 0.14 ).rgb;
        float f15CobbleLum = dot( f15Cobble, vec3( 0.299, 0.587, 0.114 ) );

        // Columnar basalt vertical striation field for steep fjord cliffs
        float f15ColWave = sin( f15Wp.x * 0.85 + f15Wp.z * 0.72 + f15Broad * 4.5 );
        float f15ColRib = smoothstep( -0.75, 0.85, f15ColWave );
        float f15ColCracks = smoothstep( 0.82, 0.98, abs( f15ColWave ) );
        float f15SteepMask = smoothstep( 0.16, 0.46, f15Slope );

        // Zone spatial masks aligned with getFloor15Surface()
        float f15InBrinehold = ( 1.0 - smoothstep( -55.0, -47.0, f15Wp.x ) )
                             * smoothstep( -54.0, -44.0, f15Wp.z )
                             * ( 1.0 - smoothstep( 46.0, 56.0, f15Wp.z ) )
                             * smoothstep( 25.0, 29.5, f15Y );
        float f15InSaltledge = smoothstep( 47.0, 55.0, f15Wp.x )
                             * smoothstep( -40.0, -32.0, f15Wp.z )
                             * ( 1.0 - smoothstep( 40.0, 48.0, f15Wp.z ) )
                             * smoothstep( 23.0, 27.0, f15Y );
        float f15InAnchor = ( 1.0 - smoothstep( 16.0, 25.0, length( f15Wp.xz - vec2( 44.0, -124.0 ) ) ) )
                          * smoothstep( 17.0, 21.0, f15Y );
        float f15TownMask = clamp( max( max( f15InBrinehold, f15InSaltledge ), f15InAnchor ), 0.0, 1.0 ) * ( 1.0 - f15SteepMask );

        float f15FenMask = ( 1.0 - smoothstep( -58.0, -44.0, f15Wp.x ) )
                         * smoothstep( 52.0, 74.0, f15Wp.z )
                         * ( 1.0 - smoothstep( 10.0, 18.0, f15Y ) );

        // Low-tide Crustflat masks (Salt Crust, Wet Salt Mud & Ancient Mossy Causeway)
        float f15LowZone = ( 1.0 - smoothstep( 1.2, 3.2, f15Y ) ) * ( 1.0 - f15FenMask ) * ( 1.0 - f15SteepMask );
        float f15CausewayD = abs( f15Wp.x - sin( f15Wp.z * 0.025 ) * 4.5 );
        float f15CausewayMask = ( 1.0 - smoothstep( 3.0, 4.4, f15CausewayD ) )
                              * smoothstep( -148.0, -138.0, f15Wp.z )
                              * ( 1.0 - smoothstep( 128.0, 140.0, f15Wp.z ) )
                              * f15LowZone;
        float f15HollowMask = 1.0 - smoothstep( 16.0, 30.0, length( f15Wp.xz - vec2( 0.0, 54.0 ) ) );
        float f15MudField = smoothstep( 0.24, 0.56, sin( f15Wp.x * 0.16 ) * cos( f15Wp.z * 0.14 ) + ( f15Med - 0.5 ) * 0.45 );
        float f15MudMask = clamp( max( f15MudField, f15HollowMask * 0.85 ), 0.0, 1.0 ) * f15LowZone * ( 1.0 - f15CausewayMask );
        float f15SaltMask = clamp( f15LowZone * ( 1.0 - f15MudMask ) * ( 1.0 - f15CausewayMask ), 0.0, 1.0 );

        // Coastal Highland Grass (gentle upper slopes above +19m, excluded from paved towns & cliffs)
        float f15HighFlat = smoothstep( 18.5, 24.5, f15Y ) * ( 1.0 - smoothstep( 0.12, 0.34, f15Slope ) );
        float f15GrassMask = clamp( f15HighFlat * ( 1.0 - f15TownMask * 0.92 ) * ( 1.0 - f15FenMask ), 0.0, 1.0 );

        // 1. Basalt Cliff Base (#262B33) with weathered stone detail & vertical columnar shading
        vec3 f15Basalt = uBasaltCol * mix( 0.78, 1.38, f15StoneLum );
        f15Basalt *= mix( 0.86, 1.12, f15ColRib * f15SteepMask + ( 1.0 - f15SteepMask ) * 0.5 );
        f15Basalt *= 1.0 - f15ColCracks * f15SteepMask * 0.22;
        // Subtle salt-spray frost catching cliff ledges & +18m high-tide mineral line
        float f15HighTideRim = exp( -pow( ( f15Y - uMaxTideHeight ) * 1.15, 2.0 ) ) * ( 1.0 - smoothstep( 145.0, 195.0, length( f15Wp.xz ) ) );
        f15Basalt = mix( f15Basalt, uSaltCol * 0.88, clamp( f15HighTideRim * ( 0.30 + 0.18 * f15Med ), 0.0, 0.45 ) );
        // Intertidal damp mineral stain below +18m high-water mark
        float f15Intertidal = 1.0 - smoothstep( uMaxTideHeight - 1.2, uMaxTideHeight + 0.6, f15Y );
        f15Basalt *= mix( 1.0, 0.84, f15Intertidal * ( 1.0 - f15LowZone ) );

        // 2. Crystalline Salt Crust (#DDD8CE) with polygonal fracture grain
        float f15SaltGrain = mix( 0.91, 1.06, f15Fine * 0.65 + f15Med * 0.35 );
        float f15SaltCrack = smoothstep( 0.78, 0.94, abs( sin( f15Wp.x * 1.3 + f15Med * 3.0 ) * cos( f15Wp.z * 1.25 - f15Broad * 2.5 ) ) );
        vec3 f15Salt = uSaltCol * f15SaltGrain * ( 1.0 - f15SaltCrack * 0.14 );

        // 3. Coastal Grass & Fjord Mossy Turf
        vec3 f15Grass = mix( uGrassCol, uGrassDryCol, clamp( f15Broad * 0.85 + f15Med * 0.35, 0.0, 1.0 ) );
        f15Grass *= mix( 0.82, 1.16, f15Med * 0.6 + f15Fine * 0.4 );

        // 4. Wet Salt Mud, Mossy Ancient Causeway, Brine-Mist Fen & Town Basalt Paving
        vec3 f15Mud = uMudCol * mix( 0.78, 1.18, f15StoneLum * 0.6 + f15Med * 0.4 );
        vec3 f15Causeway = mix( uCausewayCol, uTownCol * 0.85, 0.38 ) * mix( 0.74, 1.24, f15CobbleLum );
        vec3 f15Fen = mix( uFenCol, uMudCol * 0.75, smoothstep( 0.35, 0.72, f15Med ) ) * mix( 0.82, 1.15, f15Fine );
        vec3 f15Town = mix( uTownCol, uBasaltCol * 1.35, 0.35 ) * mix( 0.82, 1.20, f15CobbleLum );
        f15Town = mix( f15Town, uSaltCol * 0.9, f15Med * 0.08 ); // light harbor salt frost

        // Compose coherent multi-layer albedo & base roughness from shared weights
        vec3 f15Albedo = f15Basalt;
        float f15Rough = mix( 0.78, 0.92, f15StoneRough );

        f15Albedo = mix( f15Albedo, f15Grass, f15GrassMask );
        f15Rough = mix( f15Rough, 0.88 - f15Med * 0.08, f15GrassMask );

        f15Albedo = mix( f15Albedo, f15Town, f15TownMask );
        f15Rough = mix( f15Rough, mix( 0.74, 0.86, f15StoneRough ), f15TownMask );

        f15Albedo = mix( f15Albedo, f15Fen, f15FenMask );
        f15Rough = mix( f15Rough, 0.64 - f15Med * 0.14, f15FenMask );

        f15Albedo = mix( f15Albedo, f15Salt, f15SaltMask );
        f15Rough = mix( f15Rough, 0.86 + f15Fine * 0.08, f15SaltMask );

        f15Albedo = mix( f15Albedo, f15Mud, f15MudMask );
        f15Rough = mix( f15Rough, 0.56 + f15Med * 0.10, f15MudMask );

        f15Albedo = mix( f15Albedo, f15Causeway, f15CausewayMask );
        f15Rough = mix( f15Rough, 0.48 + f15CobbleLum * 0.12, f15CausewayMask );

        // 5. Dynamic Tide Waterline & 0.8m Capillary Wetness Band (wetness_roughness_multiplier = 0.42)
        float f15WaveLap = sin( f15Wp.x * 0.24 + f15Wp.z * 0.19 + uTime * 1.7 ) * 0.05;
        float f15CapTop = uCapillaryHeight + ( f15Med - 0.5 ) * 0.20 + f15WaveLap;
        float f15HAboveWater = f15Y - uWaterLevel;
        float f15TideWet = 1.0 - smoothstep( 0.0, max( 0.18, f15CapTop ), f15HAboveWater );
        float f15TotalWet = max( f15TideWet, uRainWet * 0.55 );

        // Physically grounded porous albedo darkening in waterline + 0.8m capillary fringe
        float f15WetDarken = mix( 1.0, mix( 0.46, 0.36, f15SaltMask ), f15TideWet );
        f15WetDarken *= mix( 1.0, 0.80, uRainWet * ( 1.0 - f15TideWet ) );
        f15Albedo *= f15WetDarken;
        f15Albedo = mix( f15Albedo, f15Albedo * vec3( 0.86, 0.94, 1.03 ), f15TideWet * 0.50 );

        // Subtle mineral contact foam line right at active tide level
        float f15FoamEdge = exp( -pow( ( f15HAboveWater - 0.04 - f15WaveLap ) * 9.0, 2.0 ) ) * ( 0.45 + 0.55 * f15Fine );
        f15Albedo = mix( f15Albedo, vec3( 0.78, 0.88, 0.92 ), f15FoamEdge * 0.28 );

        // Coupled micro-height field for distance-attenuated derivative normals
        float f15MicroH = f15StoneLum * 0.45 * ( 1.0 - f15SaltMask )
                        + f15ColRib * f15SteepMask * 0.55
                        - f15SaltCrack * f15SaltMask * 0.40
                        + f15Fine * 0.22;

        diffuseColor.rgb = f15Albedo;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = f15Rough * mix( 1.0, uWetnessRoughMult, f15TotalWet );
        // Specular antialiasing from world-normal derivatives
        vec3 f15dNdx = dFdx( vF15WorldNormal );
        vec3 f15dNdy = dFdy( vF15WorldNormal );
        float f15SpecVar = max( dot( f15dNdx, f15dNdx ), dot( f15dNdy, f15dNdy ) );
        roughnessFactor = clamp( sqrt( roughnessFactor * roughnessFactor + f15SpecVar * 0.45 ), 0.14, 0.98 );`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float f15DistFade = 1.0 - smoothstep( 26.0, 120.0, length( vViewPosition ) );
          if ( f15DistFade > 0.001 ) {
            vec3 f15dPosX = dFdx( -vViewPosition );
            vec3 f15dPosY = dFdy( -vViewPosition );
            vec3 f15R1 = cross( f15dPosY, normal );
            vec3 f15R2 = cross( normal, f15dPosX );
            float f15Det = dot( f15dPosX, f15R1 );
            if ( abs( f15Det ) > 1e-6 ) {
              float f15dHx = dFdx( f15MicroH );
              float f15dHy = dFdy( f15MicroH );
              vec3 f15Grad = sign( f15Det ) * ( f15dHx * f15R1 + f15dHy * f15R2 );
              float f15BumpStr = ( 0.30 - 0.12 * f15TideWet ) * f15DistFade;
              normal = normalize( abs( f15Det ) * normal - f15Grad * f15BumpStr );
            }
          }
        }`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.userData.terrainUniforms = terrainUniforms;
  return mesh;
}

/* ============================================================================
 * 2. BRINEHOLD TOWN, BELL TOWER, INN, FORGE, LOTTI HUT & CABLEWAY
 * ============================================================================ */
function makeHarborHouse(mats, w = 9, h = 7.5, d = 8, isInn = false) {
  const g = new THREE.Group();
  const plinthH = 2.6;
  const upperH = h - plinthH;
  const overhangX = 0.65;
  const overhangZ = 0.75;

  // 1. Stepped Basalt Masonry Plinth (玄武岩基座 + 防潮勒腳)
  const foot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.55, d + 0.7), mats.basalt);
  foot.position.y = 0.275;
  foot.receiveShadow = true;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, plinthH, d), mats.basalt);
  base.position.y = plinthH * 0.5;
  base.castShadow = true;
  base.receiveShadow = true;
  const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.52, 0.28, d + 0.52), mats.basalt);
  plinthTrim.position.y = plinthH + 0.06;
  g.add(foot, base, plinthTrim);

  // 2. Salt-Plaster Upper Story (Jettied slightly over basalt plinth)
  const uw = w + 0.36;
  const ud = d + 0.36;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(uw, upperH, ud), mats.plaster);
  upper.position.y = plinthH + upperH * 0.5;
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // 3. Exposed Pine-Tar Timber Framing & Truss Brackets (木桁架結構)
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, h + 0.1, 0.36), mats.wood);
    post.position.set(sx * (uw * 0.5), h * 0.5, sz * (ud * 0.5));
    g.add(post);
    // Diagonal timber jetty corbel supporting the overhanging upper floor
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 0.24), mats.wood);
    corbel.position.set(sx * (w * 0.5 + 0.08), plinthH - 0.35, sz * (d * 0.5 + 0.08));
    corbel.rotation.z = sx * -0.45;
    corbel.rotation.x = sz * 0.45;
    g.add(corbel);
  });
  // Horizontal fascia tie-beams & top wall-plate beams
  [plinthH + 0.18, h - 0.14].forEach((by) => {
    const beamF = new THREE.Mesh(new THREE.BoxGeometry(uw + 0.24, 0.28, 0.28), mats.wood);
    beamF.position.set(0, by, ud * 0.5 + 0.04);
    const beamB = beamF.clone();
    beamB.position.z = -(ud * 0.5 + 0.04);
    const beamL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, ud + 0.24), mats.wood);
    beamL.position.set(-(uw * 0.5 + 0.04), by, 0);
    const beamR = beamL.clone();
    beamR.position.x = uw * 0.5 + 0.04;
    g.add(beamF, beamB, beamL, beamR);
  });
  // Front & back half-timber vertical studs + diagonal knee braces
  [-1, 1].forEach((fz) => {
    const midStud = new THREE.Mesh(new THREE.BoxGeometry(0.24, upperH, 0.22), mats.wood);
    midStud.position.set(0, plinthH + upperH * 0.5, fz * (ud * 0.5 + 0.04));
    g.add(midStud);
    [-1, 1].forEach((sx) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.20, Math.min(2.6, upperH * 0.65), 0.20), mats.wood);
      brace.position.set(sx * (uw * 0.36), plinthH + upperH * 0.68, fz * (ud * 0.5 + 0.04));
      brace.rotation.z = sx * 0.58;
      g.add(brace);
    });
  });

  // 4. Pitched Gable Slate Roof with Timber Ridge & Triangular Gables (斜屋頂 + 屋脊木桁)
  const roofPeakH = Math.max(2.8, Math.min(4.2, w * 0.38));
  const halfSpanX = uw * 0.5 + overhangX;
  const slopeLen = Math.hypot(halfSpanX, roofPeakH);
  const slopeAng = Math.atan2(roofPeakH, halfSpanX);
  const roofLenZ = ud + overhangZ * 2;

  [-1, 1].forEach((side) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.25, 0.28, roofLenZ), mats.roof);
    slab.position.set(side * (halfSpanX * 0.5), h + roofPeakH * 0.5 + 0.05, 0);
    slab.rotation.z = -side * slopeAng;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);
    // Exposed timber bargeboard framing the front & back roof gables
    [-1, 1].forEach((fz) => {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.32, 0.24, 0.22), mats.wood);
      barge.position.set(side * (halfSpanX * 0.5), h + roofPeakH * 0.5 - 0.05, fz * (roofLenZ * 0.5 - 0.14));
      barge.rotation.z = -side * slopeAng;
      g.add(barge);
    });
  });

  // Triangular gable end-walls (Front & Back)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-uw * 0.5, 0);
  gableShape.lineTo(uw * 0.5, 0);
  gableShape.lineTo(0, roofPeakH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.26, bevelEnabled: false });
  [-1, 1].forEach((fz) => {
    const gable = new THREE.Mesh(gableGeo, mats.plaster);
    gable.position.set(0, h, fz > 0 ? (ud * 0.5 - 0.26) : (-ud * 0.5));
    g.add(gable);
    // King-post timber strut in gable peak
    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, roofPeakH * 0.88, 0.24), mats.wood);
    kingPost.position.set(0, h + roofPeakH * 0.44, fz * (ud * 0.5 + 0.04));
    g.add(kingPost);
  });

  // Heavy Timber Ridge Beam + Basalt Chimney
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, roofLenZ + 0.3), mats.wood);
  ridge.position.set(0, h + roofPeakH + 0.12, 0);
  g.add(ridge);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, roofPeakH + 1.35, 1.05), mats.basalt);
  chimney.position.set(uw * 0.24, h + roofPeakH * 0.62, -ud * 0.22);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 1.3), mats.darkMetal);
  chimneyCap.position.set(uw * 0.24, h + roofPeakH + 0.68, -ud * 0.22);
  g.add(chimney, chimneyCap);

  // 5. Framed Multi-Pane Warm Glowing Harbor Windows (暖色窗光 -> Selective Bloom Layer)
  function addFramedWindow(x, y, z, rotY = 0, ww = 1.35, wh = 1.55) {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.26, wh + 0.26, 0.18), mats.wood);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.42, 0.16, 0.34), mats.basalt);
    sill.position.set(0, -wh * 0.5 - 0.12, 0.08);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.22), mats.warmWindow);
    glass.layers.enable(BLOOM_LAYER);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.09, wh + 0.04, 0.25), mats.wood);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.04, 0.09, 0.25), mats.wood);
    wg.add(frame, sill, glass, mullionV, mullionH);
    g.add(wg);
  }
  const winY = plinthH + upperH * 0.52;
  [-uw * 0.26, uw * 0.26].forEach((wx) => {
    addFramedWindow(wx, winY, ud * 0.5 + 0.04, 0);
  });
  // Gable attic window & side harbor windows
  addFramedWindow(0, h + roofPeakH * 0.42, ud * 0.5 + 0.05, 0, 0.95, 1.05);
  addFramedWindow(uw * 0.5 + 0.04, winY, 0, Math.PI / 2, 1.25, 1.4);
  addFramedWindow(-(uw * 0.5 + 0.04), winY, 0, -Math.PI / 2, 1.25, 1.4);

  // 6. Entry Doorway, Stone Step, Porch Canopy & Hanging Oil Lantern
  const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.34, 1.1), mats.basalt);
  step.position.set(0, 0.17, d * 0.5 + 0.48);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.48, 0.26), mats.wood);
  doorFrame.position.set(0, 1.28, d * 0.5 + 0.06);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.26, 0.30), mats.darkMetal);
  door.position.set(0, 1.18, d * 0.5 + 0.08);
  const doorLanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.65), mats.darkMetal);
  doorLanternArm.position.set(1.22, 2.45, d * 0.5 + 0.34);
  const doorLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.lanternGlow);
  doorLantern.position.set(1.22, 2.22, d * 0.5 + 0.62);
  doorLantern.layers.enable(BLOOM_LAYER);
  g.add(step, doorFrame, door, doorLanternArm, doorLantern);

  if (isInn) {
    const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.35), mats.darkMetal);
    signArm.position.set(-1.7, 3.6, d * 0.5 + 0.62);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.92, 0.16), mats.bronze);
    sign.position.set(0, 3.25, d * 0.5 + 0.58);
    const innLampL = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 8), mats.lanternGlow);
    innLampL.position.set(-1.55, 3.25, d * 0.5 + 0.68);
    innLampL.layers.enable(BLOOM_LAYER);
    const innLampR = innLampL.clone();
    innLampR.position.x = 1.55;
    innLampR.layers.enable(BLOOM_LAYER);
    g.add(signArm, sign, innLampL, innLampR);
  }
  return g;
}

export function buildWorldArchitecture(scene, mats) {
  const anim = {
    pendulum: null,
    bellBeaconMat: null,
    waterwheels: [],
    cages: [],
    cableFlags: [],
    sealMesh: null,
    resonancePipes: [],
    nicheCrabsProp: null,
    winchHandles: [],
    sluiceGears: [],
    resonanceMat: mats.resonanceGlow,
    bossPortalRing: null,
    f16Underside: null,
    f16TrussMat: null,
    f16PlateMat: null
  };

  // Helper to batch repeated static meshes into a single InstancedMesh draw call
  const _instDummy = new THREE.Object3D();
  function addInstanced(geo, mat, specs, castShadow = false, receiveShadow = false) {
    if (!specs.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, specs.length);
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      _instDummy.position.set(s.x || 0, s.y || 0, s.z || 0);
      _instDummy.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0);
      _instDummy.scale.set(s.sx || 1, s.sy || 1, s.sz || 1);
      _instDummy.updateMatrix();
      im.setMatrixAt(i, _instDummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    im.matrixAutoUpdate = false;
    im.updateMatrix();
    scene.add(im);
    return im;
  }

  // Collector for purely static architectural meshes -> merged by (material, bloom, shadow) into ~12 draw calls!
  const staticArchRoot = new THREE.Group();
  const bloomCheck = new THREE.Layers();
  bloomCheck.set(BLOOM_LAYER);

  function flushStaticArchitecture() {
    staticArchRoot.updateMatrixWorld(true);
    const buckets = new Map();
    const lights = [];

    staticArchRoot.traverse((obj) => {
      if (obj.isLight) {
        const pos = new THREE.Vector3();
        obj.getWorldPosition(pos);
        lights.push({ light: obj, pos });
        return;
      }
      if (!obj.isMesh || !obj.geometry || !obj.material || Array.isArray(obj.material)) return;
      const isBloom = bloomCheck.test(obj.layers);
      const key = `${obj.material.uuid}|${isBloom ? 1 : 0}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { mat: obj.material, isBloom, castShadow: obj.castShadow, receiveShadow: obj.receiveShadow, geos: [] };
        buckets.set(key, bucket);
      }
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      g.applyMatrix4(obj.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') g.deleteAttribute(attr);
      }
      bucket.geos.push(g);
    });

    for (const b of buckets.values()) {
      if (!b.geos.length) continue;
      const merged = BufferGeometryUtils.mergeGeometries(b.geos, false);
      for (let i = 0; i < b.geos.length; i++) b.geos[i].dispose();
      if (!merged) continue;
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.castShadow;
      m.receiveShadow = b.receiveShadow;
      if (b.isBloom) m.layers.enable(BLOOM_LAYER);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      scene.add(m);
    }

    for (let i = 0; i < lights.length; i++) {
      const { light, pos } = lights[i];
      light.position.copy(pos);
      scene.add(light);
    }
  }

  // --- A. OVERHEAD FLOOR 16 STEEL UNDERSIDE MEGASTRUCTURE AT y=385m (20% Steel Visibility!) ---
  const f16Group = new THREE.Group();
  f16Group.position.set(0, 385, -50);

  // fog: false ensures the 385m high-altitude Aincrad steel truss remains faintly visible (~20%)
  // through the fjord sky/clouds instead of being 100% erased by ground-level Exp2 fog.
  const f16PlateMat = new THREE.MeshStandardMaterial({
    color: 0x1b2736,
    emissive: 0x0b1522,
    emissiveIntensity: 0.18,
    roughness: 0.82,
    metalness: 0.58,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide
  });
  const f16TrussMat = new THREE.MeshStandardMaterial({
    color: 0x263547,
    emissive: 0x101d2c,
    emissiveIntensity: 0.24,
    roughness: 0.72,
    metalness: 0.68,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide
  });

  // Translucent underside deck shadow halo (Floor 16 bottom hull)
  const f16Disk = new THREE.Mesh(new THREE.RingGeometry(95, 520, 48), f16PlateMat);
  f16Disk.rotation.x = Math.PI / 2;
  f16Group.add(f16Disk);

  // 4 Concentric Steel Load-Bearing Rings (1 InstancedMesh draw call)
  const ringRadii = [110, 235, 385, 520];
  const f16Rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1.0, 0.024, 6, 48), f16TrussMat, ringRadii.length);
  for (let i = 0; i < ringRadii.length; i++) {
    const r = ringRadii[i];
    _instDummy.position.set(0, -3.5, 0);
    _instDummy.rotation.set(Math.PI / 2, 0, 0);
    _instDummy.scale.set(r, r, r);
    _instDummy.updateMatrix();
    f16Rings.setMatrixAt(i, _instDummy.matrix);
  }
  f16Rings.instanceMatrix.needsUpdate = true;
  f16Rings.frustumCulled = false;
  f16Group.add(f16Rings);

  // 16 Radial Cantilever Steel Box Girders (1 InstancedMesh draw call)
  const f16Ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(8.5, 6.2, 520), f16TrussMat, 16);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    _instDummy.position.set(Math.sin(ang) * 265, -4.5, Math.cos(ang) * 265);
    _instDummy.rotation.set(0, ang, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    f16Ribs.setMatrixAt(i, _instDummy.matrix);
  }
  f16Ribs.instanceMatrix.needsUpdate = true;
  f16Ribs.frustumCulled = false;
  f16Group.add(f16Ribs);

  // 32 Cross-Bracing Diagonal Truss Struts between mid & outer rings (1 InstancedMesh draw call)
  const f16Braces = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 3.6, 175), f16TrussMat, 32);
  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2;
    const midR = 310;
    const tilt = (i % 2 === 0 ? 1 : -1) * 0.56;
    _instDummy.position.set(Math.sin(ang) * midR, -6.5, Math.cos(ang) * midR);
    _instDummy.rotation.set(0, ang + tilt, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    f16Braces.setMatrixAt(i, _instDummy.matrix);
  }
  f16Braces.instanceMatrix.needsUpdate = true;
  f16Braces.frustumCulled = false;
  f16Group.add(f16Braces);

  scene.add(f16Group);
  anim.f16Underside = f16Group;
  anim.f16TrussMat = f16TrussMat;
  anim.f16PlateMat = f16PlateMat;

  // --- B. BRINEHOLD MAIN TOWN (+32m West Cliff Plateau) ---
  // Paved Harbor Plaza deck
  const plazaDeck = new THREE.Mesh(new THREE.BoxGeometry(82, 0.6, 86), mats.cobble);
  plazaDeck.position.set(-96, 31.8, 2);
  plazaDeck.receiveShadow = true;
  staticArchRoot.add(plazaDeck);

  // Teleport Gate Plaza Dais (-108, 32, 0)
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 7.0, 0.45, 32), mats.basalt);
  dais.position.set(-108, 32.15, 0);
  dais.receiveShadow = true;
  staticArchRoot.add(dais);
  const daisRing = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.14, 10, 48), mats.bronze);
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.set(-108, 32.38, 0);
  staticArchRoot.add(daisRing);
  const sealMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: mats.teleportSealTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  sealMesh.rotation.x = -Math.PI / 2;
  sealMesh.position.set(-108, 32.42, 0);
  sealMesh.layers.enable(BLOOM_LAYER);
  scene.add(sealMesh);
  anim.sealMesh = sealMesh;
  // Wind-shielding basalt colonnade behind teleport gate
  for (let i = -2; i <= 2; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 6.2, 10), mats.basalt);
    col.position.set(-120, 35.1, i * 4.5);
    col.castShadow = true;
    staticArchRoot.add(col);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 20.5), mats.basalt);
  archBeam.position.set(-120, 38.4, 0);
  staticArchRoot.add(archBeam);

  // +32m BRINEHOLD SAFE-ZONE STONE PILLAR LANTERNS & SAFE-ZONE BOUNDARY MARKERS (Batched InstancedMesh!)
  const lampCoords = [
    [-112, -10], [-112, 10], [-98, -10], [-98, 10],
    [-86, -12], [-86, 12], [-70, -10], [-70, 10],
    [-60, -16], [-60, 16], [-62, 30], [-62, -28],
    [-88, 34], [-104, 34]
  ];
  const lampBases = [];
  const lampShafts = [];
  const lampCaps = [];
  const lampCores = [];
  lampCoords.forEach(([lx, lz]) => {
    lampBases.push({ x: lx, y: 32.35, z: lz });
    lampShafts.push({ x: lx, y: 34.15, z: lz });
    lampCaps.push({ x: lx, y: 36.25, z: lz });
    lampCores.push({ x: lx, y: 35.75, z: lz });
  });
  addInstanced(new THREE.BoxGeometry(1.05, 0.7, 1.05), mats.basalt, lampBases, false, true);
  addInstanced(new THREE.CylinderGeometry(0.24, 0.34, 3.0, 8), mats.basalt, lampShafts, true, true);
  addInstanced(new THREE.ConeGeometry(0.62, 0.65, 4), mats.bronze, lampCaps, false, false);
  const lampCoreIm = addInstanced(new THREE.OctahedronGeometry(0.32, 0), mats.lanternGlow, lampCores, false, false);
  if (lampCoreIm) lampCoreIm.layers.enable(BLOOM_LAYER);

  // +32m Safe-Zone Perimeter Cliffside Bollards with Emerald-Cyan Safe-Zone Crystals (Selective Bloom)
  const safeMarkerCoords = [
    [-56, -38], [-56, -24], [-56, -12], [-56, 12], [-56, 24], [-56, 38],
    [-68, 44], [-84, 44], [-102, 44], [-120, 44],
    [-68, -40], [-86, -40], [-104, -40], [-122, -40]
  ];
  const safePosts = [];
  const safeCrystals = [];
  safeMarkerCoords.forEach(([sx, sz]) => {
    safePosts.push({ x: sx, y: 32.7, z: sz });
    safeCrystals.push({ x: sx, y: 33.65, z: sz });
  });
  addInstanced(new THREE.CylinderGeometry(0.28, 0.36, 1.4, 6), mats.basalt, safePosts, false, true);
  const safeCrystalIm = addInstanced(new THREE.OctahedronGeometry(0.24, 0), mats.safeZoneGlow, safeCrystals, false, false);
  if (safeCrystalIm) safeCrystalIm.layers.enable(BLOOM_LAYER);

  // TWIN-PENDULUM BRONZE TIDE BELL TOWER (-78, 32, 26)
  const tower = new THREE.Group();
  tower.position.set(-78, 32, 26);
  const tPlinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.6, 9.2), mats.basalt);
  tPlinth.position.y = 0.8; tPlinth.receiveShadow = true;
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(7.6, 15, 7.6), mats.basalt);
  tBase.position.y = 7.5; tBase.castShadow = true; tBase.receiveShadow = true;
  tower.add(tPlinth, tBase);
  // 4 Stepped Basalt Corner Buttresses & Bronze Structural Bands
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([bx, bz]) => {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.3, 14.4, 1.3), mats.basalt);
    buttress.position.set(bx * 3.7, 7.2, bz * 3.7);
    buttress.castShadow = true;
    tower.add(buttress);
  });
  [6.0, 12.0, 15.0].forEach((by) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.38, 8.2), mats.bronze);
    band.position.y = by;
    tower.add(band);
  });
  // Open Pine-Tar Timber Belfry (4 heavy posts + knee braces so the E2 Bronze Bell is clearly visible!)
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([bx, bz]) => {
    const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.68, 5.8, 0.68), mats.wood);
    bPost.position.set(bx * 2.8, 17.9, bz * 2.8);
    bPost.castShadow = true;
    tower.add(bPost);
  });
  const belfryFloor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 7.2), mats.wood);
  belfryFloor.position.y = 15.25;
  const belfryTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.65, 7.6), mats.wood);
  belfryTop.position.y = 20.65;
  tower.add(belfryFloor, belfryTop);
  const tRoof = new THREE.Mesh(new THREE.ConeGeometry(6.3, 5.6, 4), mats.roof);
  tRoof.rotation.y = Math.PI / 4; tRoof.position.y = 23.6; tRoof.castShadow = true;
  tower.add(tRoof);
  // Giant E2 Bronze Bell + Swinging Twin Pendulum
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.75, 2.3, 18), mats.bronze);
  bell.position.set(0, 18.0, 0);
  tower.add(bell);
  const pendulum = new THREE.Group();
  pendulum.position.set(-78, 32 + 14.5, 26 + 4.15);
  const pRod = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 6.4, 8), mats.bronze);
  pRod.position.y = -3.2;
  const pBob = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 18), mats.bronze);
  pBob.rotation.x = Math.PI / 2; pBob.position.y = -6.4;
  pendulum.add(pRod, pBob);
  scene.add(pendulum);
  anim.pendulum = pendulum;
  // Alert Beacon Lantern atop Bell Tower (Selective Bloom)
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.2 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), beaconMat);
  beacon.position.set(-78, 32 + 26.6, 26);
  beacon.layers.enable(BLOOM_LAYER);
  scene.add(beacon);
  anim.bellBeaconMat = beaconMat;
  // Bulletin Board at South Steps
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.0, 0.22), mats.wood);
  board.position.set(0, 2.0, 4.65);
  tower.add(board);
  staticArchRoot.add(tower);

  // TIDEMARK INN (潮痕亭酒館, -96, 32, 18)
  const inn = makeHarborHouse(mats, 12, 8.6, 9.5, true);
  inn.position.set(-96, 32, 18);
  inn.rotation.y = Math.PI * 0.08;
  staticArchRoot.add(inn);

  // KLAUS'S BRINE-SMITHY (-98, 32, -24) with Dual-Bath Forge (Water + Glowing Molten Salt!)
  const smithy = makeHarborHouse(mats, 11, 7.2, 8.5, false);
  smithy.position.set(-98, 32, -26);
  staticArchRoot.add(smithy);
  // Outdoor Covered Dual-Tank Quench Forge
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(-92, 32, -21);
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.65), mats.steel);
  anvil.position.set(0, 0.45, 0);
  const waterTank = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.1), mats.basalt);
  waterTank.position.set(-2.2, 0.48, -0.6);
  const waterFill = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.8), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15 }));
  waterFill.position.set(-2.2, 0.96, -0.6);
  const saltTank = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.1), mats.steel);
  saltTank.position.set(2.2, 0.48, -0.6);
  const saltFill = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.8), mats.moltenSalt);
  saltFill.position.set(2.2, 0.98, -0.6);
  saltFill.layers.enable(BLOOM_LAYER);
  const forgeLight = new THREE.PointLight(0xff7b33, 24, 18, 1.6);
  forgeLight.position.set(2.2, 2.2, -0.6);
  forgeGroup.add(anvil, waterTank, waterFill, saltTank, saltFill, forgeLight);
  staticArchRoot.add(forgeGroup);

  // LOTTI'S CLIFFSIDE NICHE-KEEPER HUT (-72, 32, 40) (@bruceko PR #46)
  const lottiHut = makeHarborHouse(mats, 7.2, 5.6, 6.4, false);
  lottiHut.position.set(-72, 32, 41);
  lottiHut.rotation.y = -0.35;
  staticArchRoot.add(lottiHut);
  // Brass Status Tag Rack outside Lotti's Hut
  const tagRack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 0.18), mats.wood);
  tagRack.position.set(-75.2, 33.1, 37.2);
  tagRack.rotation.y = -0.35;
  staticArchRoot.add(tagRack);
  for (let i = 0; i < 3; i++) {
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), mats.bronze);
    tag.rotation.x = Math.PI / 2;
    tag.position.set(-75.8 + i * 0.65, 33.3, 37.35);
    staticArchRoot.add(tag);
  }

  // Supporting Brinehold Town Houses framing the harbor cliff street
  [
    { x: -116, z: -20, ry: 0.4, w: 9.5, h: 8.2, d: 8.2 },
    { x: -118, z: 22, ry: 1.2, w: 9.0, h: 7.4, d: 7.8 },
    { x: -80, z: -24, ry: -0.2, w: 8.6, h: 7.2, d: 7.4 }
  ].forEach(cfg => {
    const house = makeHarborHouse(mats, cfg.w, cfg.h, cfg.d, false);
    house.position.set(cfg.x, 32, cfg.z);
    house.rotation.y = cfg.ry;
    staticArchRoot.add(house);
  });

  // --- C. MAIN TRIPLE SUSPENSION CABLEWAY (X = -54 -> +54, Z = 0) ---
  [
    { x: -55, y: 32, side: -1 },
    { x: 55, y: 28, side: 1 }
  ].forEach(st => {
    const g = new THREE.Group();
    g.position.set(st.x, st.y, 0);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.2, 13.0), mats.basalt);
    pier.position.y = -1.6;
    g.add(pier);
    // Steel gantry frame
    [-4.8, 4.8].forEach(gz => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.6, 1.1), mats.steel);
      pillar.position.set(0, 4.8, gz);
      pillar.castShadow = true;
      g.add(pillar);
    });
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 11.2), mats.steel);
    cross.position.set(0, 9.4, 0);
    g.add(cross);
    // Animated Waterwheel Winch
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 8, 16), mats.wood);
    wheel.position.set(-st.side * 3.8, 3.0, 5.4);
    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 0.2), mats.bronze);
      spoke.rotation.z = (k / 6) * Math.PI;
      wheel.add(spoke);
    }
    g.add(wheel);
    anim.waterwheels.push(wheel);
    // Status Wind Flag atop gantry
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), mats.steel);
    pole.position.set(0, 11.6, -4.8);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), flagMat);
    flag.position.set(1.3, 12.9, -4.8);
    g.add(pole, flag);
    anim.cableFlags.push({ mesh: flag, mat: flagMat });
    scene.add(g);
  });

  // 3 Massive Tensioned Forged-Steel Catenary Cables spanning the Fjord
  [-3.2, 0, 3.2].forEach(cz => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const cx = -55 + t * 110;
      const cy = (32 + 8.6) * (1 - t) + (28 + 8.6) * t - Math.sin(t * Math.PI) * 3.4;
      pts.push(new THREE.Vector3(cx, cy, cz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, cz === 0 ? 0.16 : 0.11, 6, false), mats.steel);
    staticArchRoot.add(cable);
  });

  // 2 Rideable Animated Timber-and-Iron Cable Cages
  [-3.2, 3.2].forEach((cz, idx) => {
    const cage = new THREE.Group();
    const pulley = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.6), mats.bronze);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 8), mats.steel);
    hanger.position.y = -1.5;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 2.6), mats.wood);
    deck.position.y = -4.2;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 2.6), mats.steel);
    rail.material = new THREE.MeshStandardMaterial({ color: 0x4b5563, wireframe: true });
    rail.position.y = -3.5;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 2.8), mats.wood);
    roof.position.y = -2.2;
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mats.lanternGlow);
    lantern.position.set(0, -2.5, 0);
    lantern.layers.enable(BLOOM_LAYER);
    cage.add(pulley, hanger, deck, rail, roof, lantern);
    cage.userData = { zOffset: cz, phase: idx * 0.5, dir: idx === 0 ? 1 : -1 };
    scene.add(cage);
    anim.cages.push(cage);
  });

  // --- D. EAST SALTLEDGE VILLAGE (+68, 28, 2) ---
  const caravanHall = makeHarborHouse(mats, 12.5, 8.0, 9.2, true);
  caravanHall.position.set(70, 28, 12);
  caravanHall.rotation.y = -Math.PI * 0.5;
  staticArchRoot.add(caravanHall);
  const smokehouse = makeHarborHouse(mats, 8.5, 6.2, 7.5, false);
  smokehouse.position.set(72, 28, -14);
  smokehouse.rotation.y = -Math.PI * 0.42;
  staticArchRoot.add(smokehouse);
  // Salt-Evaporation Drying Pans glistening white
  for (let i = 0; i < 3; i++) {
    const pan = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 5.2), mats.basalt);
    pan.position.set(86, 28.2, -10 + i * 7.4);
    const saltBed = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.2, 4.4), mats.saltCrystal);
    saltBed.position.set(86, 28.48, -10 + i * 7.4);
    staticArchRoot.add(pan, saltBed);
  }

  // --- E. EAST CLIFFLINE WALK (Instanced Timber Catwalk & Handrail Posts — 2 Draw Calls!) ---
  const cliffDecks = [];
  const cliffPosts = [];
  for (let z = -34; z >= -114; z -= 10) {
    const py = getFloor15Height(72, z);
    cliffDecks.push({ x: 72, y: py + 0.15, z });
    cliffPosts.push({ x: 72 - 2.2, y: py + 0.8, z }, { x: 72 + 2.2, y: py + 0.8, z });
  }
  addInstanced(new THREE.BoxGeometry(4.8, 0.35, 10.2), mats.wood, cliffDecks, false, true);
  addInstanced(new THREE.CylinderGeometry(0.11, 0.12, 1.3, 6), mats.wood, cliffPosts, false, false);

  // --- F. RIVET-PILLAR HOLLOW (6 Colossal 8m-Scale Acoustic Steel Pillars — Batched InstancedMesh!) ---
  // Central pair ([0,42] & [2,66]) are the primary twin acoustic gauge pillars (68Hz -> 132Hz)
  const pillarCoords = [
    [-16, 46, false], [0, 42, true], [16, 46, false],
    [-14, 62, false], [2, 66, true], [18, 60, false]
  ];
  const pillarBases = [];
  const pillarShafts = [];
  const pillarFlanges = [];
  const pillarRings = [];
  const pillarFins = [];
  const pillarGlowRings = [];

  pillarCoords.forEach(([px, pz, isPrimary]) => {
    pillarBases.push({ x: px, y: 1.2, z: pz });
    pillarShafts.push({ x: px, y: 17, z: pz });
    // Vertical steel structural stiffening ribs along 4 cardinal faces
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2;
      pillarFins.push({
        x: px + Math.sin(ang) * 2.55,
        y: 16.5,
        z: pz + Math.cos(ang) * 2.55,
        ry: ang
      });
    }
    // Riveted bronze & steel structural gauge bands
    [3.0, 7.5, 12.5, 17.5, 22.5, 28.0].forEach((ry) => {
      pillarRings.push({ x: px, y: ry, z: pz, rx: Math.PI / 2 });
      pillarFlanges.push({ x: px, y: ry + 0.52, z: pz, rx: Math.PI / 2 });
    });
    // Frequency-reactive (68Hz -> 132Hz) pulsing acoustic resonance rings (Selective Bloom!)
    const glowElevs = isPrimary ? [2.3, 6.8, 11.8, 16.8, 21.8, 26.8] : [3.8, 11.8, 18.2];
    glowElevs.forEach((gy) => {
      pillarGlowRings.push({ x: px, y: gy, z: pz, rx: Math.PI / 2 });
    });
  });

  addInstanced(new THREE.CylinderGeometry(3.15, 3.65, 2.4, 14), mats.basalt, pillarBases, true, true);
  addInstanced(new THREE.CylinderGeometry(2.48, 2.74, 34, 16), mats.steel, pillarShafts, true, true);
  addInstanced(new THREE.BoxGeometry(0.32, 31.5, 0.56), mats.darkMetal, pillarFins, false, false);
  addInstanced(new THREE.TorusGeometry(2.70, 0.24, 8, 20), mats.bronze, pillarRings, false, false);
  addInstanced(new THREE.TorusGeometry(2.74, 0.12, 6, 20), mats.darkMetal, pillarFlanges, false, false);
  const pillarGlowIm = addInstanced(new THREE.TorusGeometry(2.78, 0.14, 8, 24), mats.resonanceGlow, pillarGlowRings, false, false);
  if (pillarGlowIm) pillarGlowIm.layers.enable(BLOOM_LAYER);

  // 3 Bronze Resonance Pipe Sockets (for Heinz's quest 《聽鐘的測潮人》)
  [
    { x: -12, z: 6 },
    { x: -6, z: 48 },
    { x: -10, z: -134 }
  ].forEach((loc, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 12), mats.bronze);
    pipe.position.set(loc.x, getFloor15Height(loc.x, loc.z) + 1.8, loc.z);
    pipe.visible = false; // Appears once player plants pipe!
    scene.add(pipe);
    anim.resonancePipes.push(pipe);
  });

  // --- G. HIDDEN SUBMERGED QUENCH-VAULT (-46, 0, +56) ---
  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(-46, 0.2, 56);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.5, 8, 16, Math.PI), mats.basalt);
  arch.rotation.y = Math.PI / 2;
  arch.position.set(5.5, 0, 0);
  vaultGroup.add(arch);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 12), mats.basalt);
  ceiling.position.set(-1, 6.2, 0);
  vaultGroup.add(ceiling);
  // Ancient Unrusted Cast-Iron Salt-Bath Forge + Cracked Forgemaster Stele
  const oldForge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 1.8), mats.steel);
  oldForge.position.set(-2, 0.65, 0);
  const oldSalt = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.3), mats.moltenSalt);
  oldSalt.position.set(-2, 1.32, 0);
  oldSalt.layers.enable(BLOOM_LAYER);
  const stele = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 2.2), mats.basalt);
  stele.position.set(-5.2, 1.6, 0);
  const vLight = new THREE.PointLight(0xff7a29, 26, 18, 1.5);
  vLight.position.set(-2, 3.2, 0);
  vaultGroup.add(oldForge, oldSalt, stele, vLight);
  staticArchRoot.add(vaultGroup);

  // --- H. 4 ELEVATED +20m SHELTER NICHES (Instanced 80 Rungs & 8 Rails -> 2 Draw Calls!) ---
  const niches = [
    { id: 'north',   x: -44, z: -78, dir: 1 },
    { id: 'central', x: -45, z: 6,   dir: 1 },
    { id: 'south',   x: -44, z: 92,  dir: 1 },
    { id: 'east4',   x: 45,  z: -48, dir: -1 }
  ];
  const ladderRails = [];
  const ladderRungs = [];
  const nicheLedges = [];
  const nicheRoofs = [];
  const nicheLamps = [];
  niches.forEach(n => {
    nicheLedges.push({ x: n.x, y: 20.0, z: n.z });
    nicheRoofs.push({ x: n.x, y: 23.8, z: n.z });
    nicheLamps.push({ x: n.x + n.dir * 3.1, y: 22.8, z: n.z });
    // Iron Rescue Ladder running 20m straight down to canyon floor!
    ladderRails.push(
      { x: n.x + n.dir * 3.7, y: 10.2, z: n.z - 0.55 },
      { x: n.x + n.dir * 3.7, y: 10.2, z: n.z + 0.55 }
    );
    for (let ry = 0; ry < 20; ry += 1.0) {
      ladderRungs.push({ x: n.x + n.dir * 3.7, y: 20.0 - ry, z: n.z, rx: Math.PI / 2 });
    }
    // South Niche Supply Crate (Lotti's quest clue!)
    if (n.id === 'south') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 1.1), mats.wood);
      crate.position.set(n.x - 0.5, 21.1, n.z + 1.5);
      scene.add(crate);
    }
  });
  addInstanced(new THREE.BoxGeometry(7.2, 1.2, 8.6), mats.basalt, nicheLedges, true, true);
  addInstanced(new THREE.BoxGeometry(6.8, 0.6, 8.2), mats.wood, nicheRoofs, false, false);
  const nicheLampIm = addInstanced(new THREE.SphereGeometry(0.42, 10, 10), mats.lanternGlow, nicheLamps, false, false);
  if (nicheLampIm) nicheLampIm.layers.enable(BLOOM_LAYER);
  addInstanced(new THREE.CylinderGeometry(0.08, 0.08, 20.4, 6), mats.steel, ladderRails, false, false);
  addInstanced(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 6), mats.bronze, ladderRungs, false, false);

  // --- I. NORTH ANCHORPOST VANGUARD BASE (+44, 22, -124) ---
  const ap = new THREE.Group();
  ap.position.set(44, 22.0, -124);
  const apDeck = new THREE.Mesh(new THREE.CylinderGeometry(17, 19, 1.0, 20), mats.cobble);
  apDeck.position.y = -0.3;
  ap.add(apDeck);
  // DKB Crimson Tent & ALS Blue Tent
  const dkbTent = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.4, 5), mats.redCloth);
  dkbTent.position.set(-5.5, 2.2, -4);
  const alsTent = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.4, 5), mats.blueCloth);
  alsTent.position.set(5.5, 2.2, -3);
  const brazier = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.7, 1.1, 10), mats.steel);
  brazier.position.set(0, 0.6, 1.5);
  const fire = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 10), mats.moltenSalt);
  fire.position.set(0, 1.4, 1.5);
  fire.layers.enable(BLOOM_LAYER);
  const fireLight = new THREE.PointLight(0xff8c32, 32, 26, 1.5);
  fireLight.position.set(0, 3.0, 1.5);
  ap.add(dkbTent, alsTent, brazier, fire, fireLight);
  staticArchRoot.add(ap);

  // --- J. SUNKEN SLUICE LABYRINTH & BOSS CHAMBER GATE (0, 0.5, -168) ---
  const lab = new THREE.Group();
  lab.position.set(0, 0, -164);
  // Massive flanking riveted basalt-and-steel dam walls with metal ring bands, gears & 68-132Hz resonance strips
  [-18, 18].forEach((lx, sideIdx) => {
    const towerW = new THREE.Mesh(new THREE.BoxGeometry(11, 32, 26), mats.basalt);
    towerW.position.set(lx, 16, 0);
    towerW.castShadow = true;
    towerW.receiveShadow = true;
    lab.add(towerW);
    // Stacked riveted steel & bronze collar bands along the dam wall
    [5.5, 12.0, 18.0, 24.5, 30.0].forEach((by, bIdx) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(11.6, bIdx === 2 ? 2.2 : 1.0, 26.6), bIdx % 2 === 0 ? mats.steel : mats.bronze);
      band.position.set(lx, by, 0);
      lab.add(band);
    });
    // Vertical Frequency-Synced Tidal Gauge Resonance Strips on the south entrance face (Selective Bloom!)
    const gaugeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 22.0, 0.36), mats.resonanceGlow);
    gaugeStrip.position.set(lx + (sideIdx === 0 ? 3.2 : -3.2), 14.0, 13.22);
    gaugeStrip.layers.enable(BLOOM_LAYER);
    lab.add(gaugeStrip);
    const gaugeHousing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 22.6, 0.24), mats.darkMetal);
    gaugeHousing.position.set(lx + (sideIdx === 0 ? 3.2 : -3.2), 14.0, 13.08);
    lab.add(gaugeHousing);

    // Giant Revolving Bronze-and-Steel Sluice Counterweight Gear on south facade
    const gear = new THREE.Group();
    gear.position.set(lx, 21.5, 13.55);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.42, 8, 24), mats.bronze);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.22, 6, 16), mats.steel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 12), mats.bronze);
    hub.rotation.x = Math.PI / 2;
    const hubGlow = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.10, 6, 16), mats.resonanceGlow);
    hubGlow.position.z = 0.25;
    hubGlow.layers.enable(BLOOM_LAYER);
    gear.add(rim, innerRing, hub, hubGlow);
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.2, 0.28), mats.steel);
      spoke.rotation.z = ang;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.52), mats.bronze);
      tooth.position.set(Math.cos(ang) * 4.28, Math.sin(ang) * 4.28, 0);
      tooth.rotation.z = ang;
      gear.add(spoke, tooth);
    }
    gear.userData.dir = sideIdx === 0 ? 1 : -1;
    lab.add(gear);
    anim.sluiceGears.push(gear);
  });
  // Sluice Gate Overhead Lintel + Acoustic Resonance Bar + Rivet Trim
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(36, 6.5, 8.5), mats.steel);
  lintel.position.set(0, 16.5, 14);
  const lintelTrim = new THREE.Mesh(new THREE.BoxGeometry(36.4, 0.75, 8.9), mats.bronze);
  lintelTrim.position.set(0, 19.6, 14);
  const lintelGlow = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.34, 0.34), mats.resonanceGlow);
  lintelGlow.position.set(0, 14.2, 18.38);
  lintelGlow.layers.enable(BLOOM_LAYER);
  lab.add(lintel, lintelTrim, lintelGlow);
  // 3 Interactive Bronze Counterweight Winches in mid-courtyard
  [-8.5, 0, 8.5].forEach((wx, idx) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 4.1, 2.0);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.4, 10), mats.basalt);
    ped.position.y = 0.7;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 8, 12), mats.bronze);
    wheel.position.y = 1.65;
    wg.add(ped, wheel);
    lab.add(wg);
    anim.winchHandles.push(wheel);
  });
  // Top Boss Chamber Portal Gate (Leads straight to ./boss.html!)
  const bossArch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.72, 10, 24, Math.PI), mats.bronze);
  bossArch.position.set(0, 8.3, -16.5);
  const bossDoor = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), new THREE.MeshStandardMaterial({
    color: 0x3b0d17, emissive: 0xe11d48, emissiveIntensity: 0.95, roughness: 0.3, side: THREE.DoubleSide
  }));
  bossDoor.position.set(0, 11.4, -16.6);
  const bossRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.16, 8, 32), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  bossRing.position.set(0, 11.6, -16.4);
  bossRing.layers.enable(BLOOM_LAYER);
  const bossLight = new THREE.PointLight(0xff425c, 42, 32, 1.4);
  bossLight.position.set(0, 12.5, -14);
  lab.add(bossArch, bossDoor, bossRing, bossLight);
  anim.bossPortalRing = bossRing;
  scene.add(lab);

  flushStaticArchitecture();

  return anim;
}

/* ============================================================================
 * 3. ARTICULATED 3D NPC RIGS & FLOATING SAO NAMEPLATES
 * ============================================================================ */
export function makeFloatingLabel(text, subText = '', accentHex = '#34e0a1') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(10, 16, 26, 0.78)';
  ctx.beginPath();
  ctx.roundRect(24, 18, 464, 92, 14);
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px "Noto Serif TC", "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 58);

  if (subText) {
    ctx.fillStyle = accentHex;
    ctx.font = '600 20px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(subText, 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(4.6, 1.15, 1);
  return sp;
}

export function buildNpcRig(def) {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: def.coatHex, roughness: 0.54, metalness: 0.16 });
  const underMat = new THREE.MeshStandardMaterial({ color: 0x222834, roughness: 0.62 });
  const trimMat = new THREE.MeshStandardMaterial({ color: def.trimHex, roughness: 0.30, metalness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xefd5c2, roughness: 0.58 });
  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairHex, roughness: 0.62 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.52 });

  // Sculpted boots & trousers
  [-0.12, 0.12].forEach(lx => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.82, 10), underMat);
    leg.position.set(lx, 0.42, 0); leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.34, 10), bootMat);
    boot.position.set(lx, 0.17, 0.02);
    root.add(leg, boot);
  });
  // Layered tunic + flared harbor coat skirt + shoulder mantle
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.20, 0.66, 12), coatMat);
  torso.position.y = 1.16; torso.scale.set(1.08, 1, 0.8); torso.castShadow = true;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.38, 0.58, 14, 1, true), coatMat);
  skirt.material.side = THREE.DoubleSide;
  skirt.position.y = 0.58; skirt.castShadow = true;
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.30, 12), coatMat);
  mantle.position.y = 1.38;
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.09, 12), trimMat);
  sash.position.y = 0.86;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.66, 0.36), trimMat);
  strap.position.set(0, 1.16, 0); strap.rotation.z = 0.52;
  root.add(torso, skirt, mantle, sash, strap);

  // Articulated shoulders & gloved arms
  [-0.30, 0.30].forEach(ax => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), trimMat);
    sh.position.set(ax, 1.40, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.64, 10), coatMat);
    arm.position.set(ax, 1.10, 0.05);
    arm.rotation.z = ax < 0 ? 0.16 : -0.16;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), bootMat);
    glove.position.set(ax * 1.08, 0.78, 0.08);
    root.add(sh, arm, glove);
  });

  // Sculpted head + sculpted hair + collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 10), trimMat);
  collar.position.y = 1.52;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), skinMat);
  head.position.y = 1.72;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
  hair.position.set(0, 1.74, -0.02);
  root.add(collar, head, hair);

  // Signature character props!
  if (def.id === 'heinz') {
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 1.18, 8), trimMat);
    cane.position.set(0.36, 0.65, 0.24);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.05, 0.08), coatMat);
    cape.position.set(0, 1.02, -0.22); cape.rotation.x = 0.12;
    root.add(cane, cape);
  } else if (def.id === 'klaus') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.08), bootMat);
    apron.position.set(0, 0.86, 0.21);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.18), trimMat);
    hammer.position.set(0.36, 0.90, 0.34);
    root.add(apron, hammer);
  } else if (def.id === 'marta') {
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.55, 8), hairMat);
    braid.position.set(0, 1.48, -0.22); braid.rotation.x = 0.25;
    const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.12), trimMat);
    wrench.position.set(-0.36, 0.94, 0.24);
    root.add(braid, wrench);
  } else if (def.id === 'tobias') {
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.36, 0.16), trimMat);
    satchel.position.set(0.28, 0.86, 0.08);
    root.add(satchel);
  } else if (def.id === 'lotti') {
    for (let i = 0; i < 3; i++) {
      const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 10), trimMat);
      tag.rotation.x = Math.PI / 2;
      tag.position.set(-0.22 + i * 0.08, 0.80, 0.24);
      root.add(tag);
    }
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 14), trimMat);
    ropeCoil.position.set(0.28, 0.88, -0.05); ropeCoil.rotation.y = Math.PI / 2;
    root.add(ropeCoil);
  }

  // Ground halo + SAO Nameplate + Quest Marker
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.78, 0.96, 24),
    new THREE.MeshBasicMaterial({ color: def.id === 'lotti' ? 0xfbbf24 : 0x34e0a1, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.layers.enable(BLOOM_LAYER);
  root.add(ring);

  const label = makeFloatingLabel(def.name, def.en, def.id === 'lotti' ? '#fbbf24' : '#34e0a1');
  label.position.set(0, 2.75, 0);
  root.add(label);

  const qMark = makeFloatingLabel('!', 'QUEST', '#fbbf24');
  qMark.scale.set(1.1, 0.62, 1);
  qMark.position.set(0, 3.65, 0);
  root.add(qMark);
  root.userData.questMarker = qMark;

  return root;
}

/* ============================================================================
 * 4. SCULPTED ARTICULATED 3D MONSTERS (SHARED MATERIALS + ZERO DUPLICATION!)
 * ============================================================================ */
let _mobSharedCache = null;
function getMobShared(mats) {
  if (_mobSharedCache && _mobSharedCache._mats === mats) return _mobSharedCache;
  _mobSharedCache = {
    _mats: mats,
    chitinMat: new THREE.MeshStandardMaterial({ normalMap: mats.basalt.normalMap, color: 0x3d4d5e, roughness: 0.36, metalness: 0.45 }),
    eyeMat: new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xf59e0b, emissiveIntensity: 1.8 }),
    lizardMat: new THREE.MeshStandardMaterial({ normalMap: mats.basalt.normalMap, color: 0x2f6359, roughness: 0.24, metalness: 0.20 }),
    bellyMat: new THREE.MeshStandardMaterial({ color: 0x8db5a8, roughness: 0.42 }),
    featherMat: new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.58 }),
    breastMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 }),
    lobMat: new THREE.MeshStandardMaterial({ map: mats.steel.map, normalMap: mats.steel.normalMap, color: 0x4b637e, roughness: 0.32, metalness: 0.72 }),
    eliteMat: new THREE.MeshStandardMaterial({ map: mats.basalt.map, normalMap: mats.steel.normalMap, color: 0x6b3a34, roughness: 0.36, metalness: 0.62 }),
    hpBgGeo: new THREE.PlaneGeometry(2.1, 0.18),
    hpBgMat: new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
    hpFillGeo: new THREE.PlaneGeometry(2.02, 0.12),
    hpFillStdMat: new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide }),
    hpFillEliteMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    eyeGeo: new THREE.SphereGeometry(0.095, 8, 8)
  };
  return _mobSharedCache;
}

export function buildMonsterRig(typeId, mats) {
  const g = new THREE.Group();
  const S = getMobShared(mats);
  const { chitinMat, eyeMat, lizardMat, bellyMat, featherMat, breastMat, lobMat, eliteMat } = S;
  const limbs = [];

  if (typeId === 'brine_hermit') {
    // 鹽殼寄居蟹 (Lv.26): Faceted crystal salt dome + spire ridges + asymmetric pincers + 6 jointed legs
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 1), mats.saltCrystal);
    shell.scale.set(1.08, 0.88, 1.24);
    shell.position.set(0, 0.94, -0.18);
    shell.castShadow = true;
    g.add(shell);
    for (let s = 0; s < 5; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 5), mats.saltCrystal);
      const a = (s / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.62, 1.48, -0.2 + Math.sin(a) * 0.62);
      spike.rotation.z = -Math.cos(a) * 0.45;
      g.add(spike);
    }
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), chitinMat);
    body.scale.set(1.1, 0.68, 1.0);
    body.position.set(0, 0.48, 0.58);
    g.add(body);
    [-0.68, 0.68].forEach((cx, i) => {
      const clawG = new THREE.Group();
      clawG.position.set(cx, 0.56, 0.95);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.28 + i * 0.1, 10, 8), mats.bronze);
      palm.scale.set(0.85, 0.75, 1.55);
      const pinch = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 6), mats.saltCrystal);
      pinch.rotation.x = Math.PI / 2; pinch.position.z = 0.48;
      clawG.add(palm, pinch);
      g.add(clawG);
      limbs.push(clawG);
    });
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.035, 0.92, 6), chitinMat);
      leg.position.set(s * 0.86, 0.34, -0.35 + (i % 3) * 0.45);
      leg.rotation.z = s * 0.68;
      g.add(leg);
      limbs.push(leg);
    }
  } else if (typeId === 'reef_monitor') {
    // 礁霧蜥 (Lv.27): Sinuous wet amphibious monitor with dorsal fin spines & whip tail
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), lizardMat);
    torso.scale.set(0.75, 0.68, 1.85);
    torso.position.set(0, 0.50, 0); torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.95, 7), lizardMat);
    head.rotation.x = Math.PI / 2; head.position.set(0, 0.56, 1.32);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.05, 7), lizardMat);
    tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0.38, -1.85);
    g.add(torso, head, tail);
    limbs.push(tail);
    for (let k = -3; k <= 3; k++) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.38, 4), bellyMat);
      fin.position.set(0, 0.85, k * 0.32);
      g.add(fin);
    }
    [[-0.52, 0.55], [0.52, 0.55], [-0.52, -0.55], [0.52, -0.55]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.54, 7), lizardMat);
      leg.position.set(lx, 0.26, lz); leg.rotation.z = lx > 0 ? -0.45 : 0.45;
      g.add(leg);
      limbs.push(leg);
    });
  } else if (typeId === 'cable_osprey') {
    // 斷崖索翼鶚 (Lv.28): Swept-wing coastal falcon-osprey with bronze talons & crest
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), featherMat);
    torso.scale.set(0.8, 0.72, 1.65); torso.position.y = 2.6;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), breastMat);
    chest.position.set(0, 2.52, 0.35);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), mats.bronze);
    beak.rotation.x = Math.PI * 0.58; beak.position.set(0, 2.66, 0.92);
    g.add(torso, chest, beak);
    [-1, 1].forEach(side => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.32, 2.66, 0);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.66), featherMat);
      inner.position.set(side * 0.58, 0, 0);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.1, 4), featherMat);
      outer.rotation.z = side * -Math.PI / 2;
      outer.position.set(side * 1.48, 0, -0.14);
      wg.add(inner, outer);
      g.add(wg);
      limbs.push(wg);
    });
  } else if (typeId === 'hollow_lobster') {
    // 潮穴巨螯蝦 (Lv.29): Segmented curved metallic-ore carapace, swept antennae, beveled claws & 6 legs!
    for (let seg = 0; seg < 4; seg++) {
      const r = 0.68 - seg * 0.09;
      const plate = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), lobMat);
      plate.scale.set(1.18, 0.72, 1.15);
      plate.position.set(0, 0.78 - seg * 0.06, 0.48 - seg * 0.62);
      plate.castShadow = true;
      g.add(plate);
    }
    [-0.36, 0, 0.36].forEach(tx => {
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.10, 8), mats.oreGlow);
      fan.scale.set(1.0, 1.0, 1.8);
      fan.position.set(tx, 0.44, -1.92);
      fan.rotation.y = tx * -0.5;
      g.add(fan);
    });
    [-0.25, 0.25].forEach(ax => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.012, 2.2, 6), mats.bronze);
      ant.position.set(ax * 2.2, 1.12, 1.55);
      ant.rotation.set(Math.PI * 0.38, 0, ax < 0 ? 0.45 : -0.45);
      g.add(ant);
    });
    [-0.95, 0.95].forEach(cx => {
      const cg = new THREE.Group();
      cg.position.set(cx, 0.72, 0.95);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), mats.bronze);
      arm.rotation.x = Math.PI / 2;
      const mainClaw = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), lobMat);
      mainClaw.scale.set(0.85, 0.65, 1.85); mainClaw.position.set(0, 0.05, 0.72);
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.82, 5), mats.oreGlow);
      blade.rotation.x = Math.PI / 2; blade.position.set(cx > 0 ? -0.14 : 0.14, 0.02, 1.38);
      cg.add(arm, mainClaw, blade);
      g.add(cg);
      limbs.push(cg);
    });
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? -1 : 1;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.04, 1.05, 6), chitinMat);
      leg.position.set(s * 0.98, 0.42, 0.45 - (i % 3) * 0.55);
      leg.rotation.z = s * 0.72;
      g.add(leg);
      limbs.push(leg);
    }
  } else {
    // 海閘重裝蟹衛 (Lv.30 菁英): Hulking riveted bronze-domed war-crab with sculpted fortress shield claws & 8 legs!
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), eliteMat);
    dome.scale.set(1.18, 0.82, 1.05);
    dome.position.set(0, 0.85, 0); dome.castShadow = true;
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.16, 8, 16), mats.bronze);
    collarRing.rotation.x = Math.PI / 2; collarRing.position.y = 0.98;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.14, 8, 14), mats.bronze);
    crown.rotation.x = Math.PI / 2; crown.position.y = 1.92;
    g.add(dome, collarRing, crown);
    [-1.32, 1.32].forEach(cx => {
      const sg = new THREE.Group();
      sg.position.set(cx, 1.05, 1.15);
      const shieldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 1.48, 8, 1, false, -0.9, 1.8), mats.steel);
      shieldPlate.rotation.y = cx > 0 ? -0.35 : 0.35;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 6, 10), mats.bronze);
      trim.position.z = 0.45;
      sg.add(shieldPlate, trim);
      g.add(sg);
      limbs.push(sg);
    });
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 1.45, 7), mats.steel);
      leg.position.set(s * 1.58, 0.55, 0.72 - (i % 4) * 0.52);
      leg.rotation.z = s * 0.65;
      g.add(leg);
      limbs.push(leg);
    }
  }

  // Glowing eyes for crisp silhouette readability (shared geometry + material)
  [-0.24, 0.24].forEach(ex => {
    const eye = new THREE.Mesh(S.eyeGeo, eyeMat);
    eye.position.set(ex, typeId === 'cable_osprey' ? 2.75 : (typeId === 'sluice_guard' ? 1.25 : 0.86), typeId === 'sluice_guard' ? 1.42 : 1.08);
    g.add(eye);
  });

  // Floating SAO Monster HP Bar (shared geometries + materials)
  const hpBarBg = new THREE.Mesh(S.hpBgGeo, S.hpBgMat);
  const hpBarFill = new THREE.Mesh(S.hpFillGeo, typeId === 'sluice_guard' ? S.hpFillEliteMat : S.hpFillStdMat);
  hpBarFill.position.z = 0.01;
  const hpWrap = new THREE.Group();
  hpWrap.add(hpBarBg, hpBarFill);
  hpWrap.position.y = typeId === 'cable_osprey' ? 3.8 : (typeId === 'sluice_guard' ? 2.85 : 2.15);
  g.add(hpWrap);

  g.userData.limbs = limbs;
  g.userData.hpWrap = hpWrap;
  g.userData.hpFill = hpBarFill;
  return g;
}
