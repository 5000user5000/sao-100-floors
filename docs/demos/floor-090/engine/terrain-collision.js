/**
 * 第 90 層《蒼穹迴廊》— 1:1 高懸崖巨峽谷地形、2048px 世界空間三級道路色標貼圖、35m 岩鐵底盤與 MeshBVH 碰撞引擎 (Pass 4)
 *
 * Pass 4 核心升級：
 * 1. 純天然高懸崖巨峽谷（零人工圓柱體）：直接將大峽谷東岸高地與東南礦場地形拔高至 Y = +52m ~ +70m，
 *    西岸城外崖脊隆起至 +38m ~ +62m，配合谷底深切至 -24.5m（仍完整包覆於 -35m 實心岩鐵承重盤內）與高密度地形網格，
 *    純靠地形本身呈現 76m–94m 壯闊刀削深淵落差！
 * 2. 世界空間道路顏色直接標記系統（2048×2048 CanvasTexture -> Terrain Shader）：
 *    不對地面道路進行 3D 網格建模（徹底杜絕斜坡穿模與吃土黑線），直接在地形表面以分級清晰色彩繪製
 *    「一級主幹道與廣場 → 二級街區小路 → 三級每戶門前入戶小路」。
 */

import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import {
  METRICS,
  PALETTE,
  SUB_ZONES,
  TOWN_PLAZAS,
  HERO_LANDMARK_SLOTS
} from '../config/world-data.js';
import { injectClayShader } from './asset-slots.js';
import { loadSharedPbrSuite } from './pbr-materials.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/** 平滑階梯斷層量化：台頂平緩覆雪、階緣形成清晰陡峭冷岩斷層崖面 */
function smoothTerrace(val, steps = 3, sharpness = 3.8) {
  const v = clamp(val, 0, 0.9999) * steps;
  const idx = Math.floor(v);
  const frac = v - idx;
  const halfBand = 0.5 / sharpness;
  const s = smoothstep(0.5 - halfBand, 0.5 + halfBand, frac);
  return (idx + s) / steps;
}

function distToSegment2D(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz || 1e-6;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

function terrainFbm(x, z) {
  const n1 = Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.0078 - 0.3);
  const n2 = Math.sin(x * 0.019 - z * 0.016 + 1.7) * 0.52;
  const n3 = Math.cos(x * 0.041 + z * 0.037 - 0.9) * 0.24;
  const n4 = Math.sin(x * 0.085 - z * 0.079) * 0.10;
  return n1 + n2 + n3 + n4;
}

const GORGE_SPINE = [
  [292, 545],  // 鑄鐘坊東側深淵起點
  [335, 360],  // 雙索纜車橫跨峽谷段
  [410, 155],  // 懸索橋橫跨峽谷中北段
  [515, 25],   // 東北彎折深谷
  [665, -15],  // 向東緣張開峽口
  [815, -30]   // 圓盤東緣懸崖裂口
];

export function getGorgeMetrics(x, z) {
  let minDist = 1e9;
  let bestIdx = 0;
  let bestT = 0;

  for (let i = 0; i < GORGE_SPINE.length - 1; i++) {
    const [ax, az] = GORGE_SPINE[i];
    const [bx, bz] = GORGE_SPINE[i + 1];
    const { dist, t } = distToSegment2D(x, z, ax, az, bx, bz);
    if (dist < minDist) {
      minDist = dist;
      bestIdx = i;
      bestT = t;
    }
  }

  const progress = (bestIdx + bestT) / (GORGE_SPINE.length - 1);
  const halfWidth = 46 + progress * 54 + Math.sin(x * 0.055 + z * 0.048) * 8.0;
  const rimWidth = 11.5;
  const raw = 1.0 - smoothstep(halfWidth - rimWidth, halfWidth + rimWidth * 0.25, minDist);
  return {
    factor: x < 192 ? 0 : Math.pow(raw, 0.75),
    minDist,
    halfWidth,
    progress
  };
}

export function getGorgeFactor(x, z) {
  if (x < 192) return 0;
  return getGorgeMetrics(x, z).factor;
}

const FLATTEN_PADS = [
  ...TOWN_PLAZAS.map((p) => ({ x: p.mapX, z: -p.mapY, y: p.floorZ, r: p.radiusM + 10 })),
  ...HERO_LANDMARK_SLOTS
    .filter((s) => s.id !== 'lantern-rim-overlook' && s.id !== 'keepers-vestibule')
    .map((s) => ({
      x: s.mapPos.x,
      z: -s.mapPos.y,
      y: s.mapPos.floorZ,
      r: Math.max(s.size[0], s.size[2]) * 0.56 + 6
    })),
  // 東南峽谷對岸高崖《深谷礦索中途驛》與《天穹隕鐵露天礦場》
  { x: 382, z: 460, y: 53.5, r: 34 },
  { x: 520, z: 420, y: 54.0, r: 88 },
  // 西郊 8 人擴編版《斷拱守風營》、下沉式《破碎星象石環遺址》、《星海晶簇露頭》與正北 Ø96m《無頂星海劍塚》
  { x: -390, z: 110, y: 17.5, r: 46 },
  { x: -425, z: -125, y: 27.5, r: 36 },
  { x: 325, z: -125, y: 39.5, r: 32 },
  { x: -565, z: -65, y: 18.5, r: 28 },
  { x: 0, z: -505, y: 24.0, r: 62 },
  { x: -16, z: -380, y: 22.0, r: 22 }
];

export function getTerrainHeight(x, z) {
  // 1. 南城《守燈廊》碗狀山城地形
  const distTown = Math.hypot((x + 8) * 0.92, z - 535);
  const inTown = 1.0 - smoothstep(225, 298, distTown);

  const townSlopeT = clamp((730 - z) / (730 - 315), 0, 1);
  const valleySideRise = smoothstep(18, 185, Math.abs(x)) * 5.0;
  const townBaseY = clamp(1.8 + townSlopeT * 20.5 + valleySideRise, 1.8, 25.0);

  // 2. 城外基底高台 + 郊區起伏山坡
  const northT = clamp((320 - z) / 860, 0, 1);
  let wildY = 15.5 + northT * 7.5;

  const axisRoadMask = smoothstep(24, 92, Math.abs(x));
  const fbm = terrainFbm(x, z);
  wildY += fbm * 4.8 * (0.28 + 0.72 * axisRoadMask);

  // 西郊《覆霜斷拱荒原》階梯狀風蝕冷岩斷層台地與矮石嶺（Sightline Blockers，徹底打破一眼望穿的平坦雪餅感！）
  const westHillMask = smoothstep(-215, -340, x) * smoothstep(545, 310, z);
  const westMesaWave = clamp(0.52 + 0.48 * Math.sin(x * 0.011 + z * 0.009 + fbm * 0.55), 0, 1);
  wildY += westHillMask * smoothTerrace(westMesaWave, 3, 4.0) * 18.5;

  // 西南斷層前嶺（環抱 8 人斷拱營南翼）
  const swMesaDist = Math.hypot((x + 485) * 0.72, (z - 285) * 0.95);
  const swMesa = smoothTerrace(1.0 - smoothstep(25, 185, swMesaDist), 2, 4.2) * 16.0;
  wildY += swMesa;

  // 【大峽谷兩岸天然高懸崖地形大幅拉高！】
  // (A) 東岸與東南整片高崖台地大幅抬升 (+35m 疊加基礎地形，使東岸懸崖頂高達 Y = +52m ~ +70m！)
  const eastHighMesaMask = smoothstep(235, 390, x) * smoothstep(-160, 120, z + (x - 320) * 0.55);
  wildY += eastHighMesaMask * 35.5;

  // (B) 峽谷西岸／北岸天然懸崖山脊抬升（位於守燈廊東城牆外側 X>205、Z<465，使西岸懸崖同樣高聳險峻達 +46m~+64m！）
  if (x > 185) {
    const gm = getGorgeMetrics(x, z);
    const cliffBand = 1.0 - smoothstep(gm.halfWidth + 8, gm.halfWidth + 215, gm.minDist);
    const northOfFoundry = smoothstep(495, 340, z);
    wildY += cliffBand * northOfFoundry * (28.0 + fbm * 3.5);
  }

  // 東北三階風蝕岩層高台與山峰（托起東北墜落巨齒輪與星象遺址）
  const nePeakDist = Math.hypot((x - 315) * 0.68, (z + 195) * 0.88);
  const neTerrace = smoothTerrace(1.0 - smoothstep(30, 245, nePeakDist), 3, 4.2) * 24.5;
  wildY += Math.max(0, neTerrace + (1.0 - smoothstep(40, 220, nePeakDist)) * fbm * 3.5);

  // 西北三階斷層雪嶺（成為正北劍塚西翼的天然岩壁屏風）
  const nwHillDist = Math.hypot((x + 295) * 0.72, (z + 275) * 0.86);
  const nwTerrace = smoothTerrace(1.0 - smoothstep(28, 225, nwHillDist), 3, 4.0) * 21.5;
  wildY += Math.max(0, nwTerrace + (1.0 - smoothstep(40, 200, nwHillDist)) * fbm * 3.0);

  // 北中軸 4 道共鳴門兩側天然岩脊隘口隆起
  if (z < 60 && z > -365) {
    const gateChoke = smoothstep(14, 38, Math.abs(x)) * (1.0 - smoothstep(85, 165, Math.abs(x)));
    const alongGates = Math.pow(Math.cos((z - 15) * 0.0314), 2);
    wildY += gateChoke * (4.2 + alongGates * 5.5);
  }

  let h = townBaseY * inTown + wildY * (1.0 - inTown);

  // 南緣弧形託付迴廊帶平順延伸至南懸崖最外緣 (+2.2m)
  const rCenter = Math.hypot(x, z);
  if (z > 695 && Math.abs(x) < 155) {
    const southArcT = smoothstep(705, 748, rCenter);
    h = h * (1.0 - southArcT) + 2.2 * southArcT;
  }

  // 3. 地標與廣場整平台座融合
  for (let i = 0; i < FLATTEN_PADS.length; i++) {
    const pad = FLATTEN_PADS[i];
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.r) {
      const w = 1.0 - smoothstep(pad.r * 0.54, pad.r, d);
      h = h * (1.0 - w) + pad.y * w;
    }
  }

  // 東南高崖礦場中央下凹階梯露天採礦坑
  const pitDist = Math.hypot(x - 535, z - 415);
  if (pitDist < 46) {
    const pitStep = Math.floor((1.0 - pitDist / 46) * 3.5) / 3.5;
    h -= pitStep * 6.8;
  }

  // 4. 東側《冰霧配重裂谷》深切至 -24.5m 封底深淵（包於 -35m 實心岩鐵底板內，兩岸天然懸崖落差達 76~94m！）
  const gorge = getGorgeFactor(x, z);
  if (gorge > 0.001) {
    const gorgeFloorY = -24.5 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.85;
    h = h * (1.0 - gorge) + gorgeFloorY * gorge;
  }

  return h;
}

function getDiscRimRadius(angleRad) {
  const n =
    Math.sin(angleRad * 11.0) * 3.0 +
    Math.cos(angleRad * 23.0 + 0.7) * 2.0 +
    Math.sin(angleRad * 47.0) * 1.0;
  let southDiff = Math.abs(angleRad - Math.PI * 0.5);
  if (southDiff > Math.PI) southDiff = Math.PI * 2 - southDiff;
  const noiseScale = smoothstep(0.22, 0.34, southDiff);
  return METRICS.discRadiusM + 0.6 * (1.0 - noiseScale) + n * noiseScale;
}

export function querySubZone(wx, wz) {
  const mx = wx;
  const my = -wz;
  for (const z of SUB_ZONES) {
    const d = Math.hypot(mx - z.centerMap.x, my - z.centerMap.y);
    if (d <= z.radiusM) return z;
  }
  const r = Math.hypot(wx, wz);
  if (r >= 745) {
    return {
      id: 'starlight-rim-ring',
      nameZh: '外環星海懸廊 (750–775m 露天帶)',
      safeZone: false,
      tempOffsetC: -2.0,
      windFactor: 1.05,
      friction: 0.66
    };
  }
  return SUB_ZONES[SUB_ZONES.length - 1];
}

/**
 * 將全島三級道路（主幹道 / 街區小路 / 每戶門前入戶小路）與廣場烘焙為 2048×2048 世界空間高解析度顏色標記遮罩貼圖
 */
function buildWorldRoadColorTexture(roadPaintItems = []) {
  const SIZE = 2048;
  const EXTENT = 1600.0; // 涵蓋世界 X, Z ∈ [-800, +800]
  const HALF = EXTENT * 0.5;
  const SCALE = SIZE / EXTENT; // 1.28 px / m

  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const toX = (wx) => (wx + HALF) * SCALE;
  const toY = (wz) => (wz + HALF) * SCALE;

  const paths = roadPaintItems.filter((it) => it.type === 'path' && it.points?.length >= 2);
  const plazas = roadPaintItems.filter((it) => it.type === 'plaza');
  const doorPads = roadPaintItems.filter((it) => it.type === 'doorpad');

  const tierStyle = {
    doorstep: { fill: '#7a8394', border: '#464e5c', borderExtraM: 0.7 },
    alley:    { fill: '#5f697a', border: '#3c4350', borderExtraM: 0.9 },
    trail:    { fill: '#646e7f', border: '#404856', borderExtraM: 0.9 },
    main:     { fill: '#485161', border: '#2f3642', borderExtraM: 1.1 }
  };

  function strokeTierPaths(tierName, isBorderPass) {
    const st = tierStyle[tierName] || tierStyle.alley;
    ctx.strokeStyle = isBorderPass ? st.border : st.fill;
    for (const p of paths) {
      if (p.tier !== tierName) continue;
      const widthM = p.width || 4.0;
      ctx.lineWidth = Math.max(1.4, (widthM + (isBorderPass ? st.borderExtraM : 0)) * SCALE);
      ctx.beginPath();
      ctx.moveTo(toX(p.points[0][0]), toY(p.points[0][1]));
      for (let i = 1; i < p.points.length; i++) {
        ctx.lineTo(toX(p.points[i][0]), toY(p.points[i][1]));
      }
      ctx.stroke();
    }
  }

  // 第一遍：由次到主繪製所有道路與廣場的路緣石邊線，使多級路口無縫融合！
  for (const dp of doorPads) {
    ctx.fillStyle = '#464e5c';
    ctx.beginPath();
    ctx.arc(toX(dp.x), toY(dp.z), (dp.r + 0.4) * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  strokeTierPaths('doorstep', true);
  strokeTierPaths('trail', true);
  strokeTierPaths('alley', true);
  strokeTierPaths('main', true);

  for (const pl of plazas) {
    ctx.fillStyle = '#2f3642';
    ctx.beginPath();
    ctx.arc(toX(pl.x), toY(pl.z), (pl.r + 1.0) * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }

  // 第二遍：由次到主填充乾淨路面色標（每戶門前小路 -> 街區支巷 -> 主幹道 -> 廣場石板環）
  for (const dp of doorPads) {
    ctx.fillStyle = '#828b9c';
    ctx.beginPath();
    ctx.arc(toX(dp.x), toY(dp.z), dp.r * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  strokeTierPaths('doorstep', false);
  strokeTierPaths('trail', false);
  strokeTierPaths('alley', false);
  strokeTierPaths('main', false);

  for (const pl of plazas) {
    ctx.fillStyle = '#485161';
    ctx.beginPath();
    ctx.arc(toX(pl.x), toY(pl.z), pl.r * SCALE, 0, Math.PI * 2);
    ctx.fill();

    // 廣場內圈幾何石板裝飾環線
    ctx.strokeStyle = '#687386';
    ctx.lineWidth = 1.1 * SCALE;
    ctx.beginPath();
    ctx.arc(toX(pl.x), toY(pl.z), Math.max(4, pl.r - 3.2) * SCALE, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; // 使 (u,v) 與世界 (X,Z) 直接同向線性對應，零南北翻轉誤差！
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function buildTerrainAndSlabGroup(roadPaintItems = []) {
  const group = new THREE.Group();
  group.name = 'f090_terrain_and_slab';

  // 加密極座標網格解析度，讓 85m 天然高懸崖峽谷切面陡峭銳利！
  const radialSegs = 176;
  const angularSegs = 336;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const cSnow = new THREE.Color(PALETTE.clayTerrainSnow);
  const cTown = new THREE.Color(0xafb7c4);
  const cQuarry = new THREE.Color(0x7c828d);
  const cRock = new THREE.Color(PALETTE.clayTerrainRock);
  const cGorge = new THREE.Color(0x2e3746);
  const tmpCol = new THREE.Color();

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rt = ir / radialSegs;
    const rNorm = Math.pow(rt, 0.92);

    for (let ia = 0; ia <= angularSegs; ia++) {
      const ang = (ia / angularSegs) * Math.PI * 2;
      const maxR = getDiscRimRadius(ang);
      const r = rNorm * maxR;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = getTerrainHeight(x, z);

      positions.push(x, y, z);
      uvs.push(x * 0.02, z * 0.02);

      const distTown = Math.hypot((x + 8) * 0.92, z - 535);
      const townW = 1.0 - smoothstep(220, 265, distTown);
      const distQuarry = Math.hypot(x - 525, z - 420);
      const quarryW = 1.0 - smoothstep(45, 80, distQuarry);
      const gorgeW = getGorgeFactor(x, z);

      // 城外荒原注入概念圖級「階梯斷層陡坡冷玄武岩壁 + 斑駁風化破雪肌理」
      const wildMask = 1.0 - townW;
      const slopeX = (getTerrainHeight(x + 3.6, z) - y) / 3.6;
      const slopeZ = (getTerrainHeight(x, z + 3.6) - y) / 3.6;
      const slopeMag = Math.hypot(slopeX, slopeZ);
      const cliffStepRock = smoothstep(0.30, 0.78, slopeMag) * 0.88;

      const outcropNoise =
        Math.sin(x * 0.037 + z * 0.029) * Math.cos(z * 0.043 - x * 0.021) +
        Math.sin(x * 0.091 - z * 0.083) * 0.45;
      const ridgeExposure = smoothstep(22.0, 52.0, y) * 0.26 + smoothstep(0.40, 0.88, outcropNoise) * 0.40;

      tmpCol.copy(cSnow).lerp(cRock, wildMask * clamp(Math.max(cliffStepRock, ridgeExposure), 0, 0.90));
      tmpCol.lerp(cTown, townW * 0.55).lerp(cQuarry, quarryW * 0.85);
      if (gorgeW > 0.015) {
        const wallBand = smoothstep(0.03, 0.35, gorgeW) * (1.0 - smoothstep(0.72, 0.98, gorgeW));
        tmpCol.lerp(cRock, wallBand * 0.94);
        tmpCol.lerp(cGorge, smoothstep(0.45, 0.96, gorgeW));
      }
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const stride = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, c, b, c, d, b);
    }
  }

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  topGeo.setIndex(indices);
  topGeo.computeVertexNormals();
  topGeo.computeBoundingSphere();

  const roadTexture = buildWorldRoadColorTexture(roadPaintItems);
  const cobbleSuite = loadSharedPbrSuite('cobble');
  const rockSuite = loadSharedPbrSuite('castle_stone');

  const topMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.05,
    envMapIntensity: 0.78
  });

  topMat.customProgramCacheKey = () => 'f090-terrain-top-pbr-roadmap-m1';
  topMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadMap = { value: roadTexture };
    shader.uniforms.uCobbleDiff = { value: cobbleSuite.diff };
    shader.uniforms.uCobbleNor = { value: cobbleSuite.nor };
    shader.uniforms.uRockDiff = { value: rockSuite.diff };
    shader.uniforms.uRockNor = { value: rockSuite.nor };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vF090WorldPos;\nvarying vec3 vF090WorldNrm;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vF090WorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vF090WorldNrm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vF090WorldPos;
         varying vec3 vF090WorldNrm;
         uniform sampler2D uRoadMap;
         uniform sampler2D uCobbleDiff;
         uniform sampler2D uCobbleNor;
         uniform sampler2D uRockDiff;
         uniform sampler2D uRockNor;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float f090RoadAlpha = 0.0;
         vec2 f090RoadUv = (vF090WorldPos.xz + 800.0) / 1600.0;
         if (f090RoadUv.x >= 0.0 && f090RoadUv.x <= 1.0 && f090RoadUv.y >= 0.0 && f090RoadUv.y <= 1.0) {
           vec4 roadSample = texture2D(uRoadMap, f090RoadUv);
           f090RoadAlpha = roadSample.a;
           // 三級色標道路與廣場自動疊加真實青石板／鵝卵石 PBR 鋪面紋理！
           vec3 cobCol = texture2D(uCobbleDiff, vF090WorldPos.xz * 0.36).rgb;
           float cobLuma = dot(cobCol, vec3(0.299, 0.587, 0.114));
           vec3 pavedRgb = roadSample.rgb * clamp(0.68 + cobLuma * 0.78, 0.48, 1.32);
           diffuseColor.rgb = mix(diffuseColor.rgb, pavedRgb, f090RoadAlpha);
         }
         // 斷層陡崖與裸岩區疊加世界空間岩理細節，雪地保留柔細風吹雪波紋
         float steepMask = 1.0 - smoothstep(0.55, 0.88, abs(normalize(vF090WorldNrm).y));
         vec3 rockTex = texture2D(uRockDiff, vF090WorldPos.xz * 0.14 + vF090WorldPos.y * 0.18).rgb;
         float rockMod = clamp(0.72 + dot(rockTex, vec3(0.333)) * 0.65, 0.52, 1.28);
         diffuseColor.rgb *= mix(1.0, rockMod, steepMask * (1.0 - f090RoadAlpha) * 0.75);

         float g1 = sin(vF090WorldPos.x * 0.21 + vF090WorldPos.z * 0.17) * cos(vF090WorldPos.z * 0.23 - vF090WorldPos.y * 0.13);
         float g2 = sin(vF090WorldPos.x * 0.67 - vF090WorldPos.z * 0.59 + vF090WorldPos.y * 0.41);
         float macro = (g1 * 0.65 + g2 * 0.35) * 0.055;
         diffuseColor.rgb *= (1.0 + macro);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec2 rUv = (vF090WorldPos.xz + 800.0) / 1600.0;
         float rAlpha = 0.0;
         if (rUv.x >= 0.0 && rUv.x <= 1.0 && rUv.y >= 0.0 && rUv.y <= 1.0) {
           rAlpha = texture2D(uRoadMap, rUv).a;
         }
         vec2 cobN = texture2D(uCobbleNor, vF090WorldPos.xz * 0.36).xy * 2.0 - 1.0;
         vec2 rkN = texture2D(uRockNor, vF090WorldPos.xz * 0.14 + vF090WorldPos.y * 0.18).xy * 2.0 - 1.0;
         float stp = 1.0 - smoothstep(0.55, 0.88, abs(normalize(vF090WorldNrm).y));
         vec2 mixN = mix(rkN * (0.14 + stp * 0.32), cobN * 0.42, rAlpha);
         vec3 vBump = (viewMatrix * vec4(mixN.x, 0.0, mixN.y, 0.0)).xyz;
         normal = normalize(normal + vBump);`
      );
  };

  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.name = 'f090_terrain_surface';
  topMesh.receiveShadow = true;
  topMesh.matrixAutoUpdate = false;
  topMesh.updateMatrix();
  group.add(topMesh);

  // 厚 35m 實心岩鐵承重盤懸崖外環護壁
  const cliffPos = [];
  const cliffIdx = [];
  const cliffTiers = [
    { yFrac: 0.0, inset: 0.0 },
    { yFixed: -10.5, inset: -2.0 },
    { yFixed: -23.0, inset: 3.5 },
    { yFixed: METRICS.slabBottomYM, inset: 12.0 }
  ];

  for (let t = 0; t < cliffTiers.length; t++) {
    const tier = cliffTiers[t];
    for (let ia = 0; ia <= angularSegs; ia++) {
      const ang = (ia / angularSegs) * Math.PI * 2;
      const baseR = getDiscRimRadius(ang) - tier.inset;
      const x = Math.cos(ang) * baseR;
      const z = Math.sin(ang) * baseR;
      const rimTopY = getTerrainHeight(Math.cos(ang) * getDiscRimRadius(ang), Math.sin(ang) * getDiscRimRadius(ang));
      const y = tier.yFixed !== undefined ? Math.min(rimTopY - 0.5, tier.yFixed) : rimTopY;
      cliffPos.push(x, y, z);
    }
  }

  for (let t = 0; t < cliffTiers.length - 1; t++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = t * stride + ia;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      cliffIdx.push(a, c, b, c, d, b);
    }
  }

  const cliffGeo = new THREE.BufferGeometry();
  cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffPos, 3));
  cliffGeo.setIndex(cliffIdx);
  cliffGeo.computeVertexNormals();

  const cliffMat = injectClayShader(
    new THREE.MeshStandardMaterial({
      color: PALETTE.clayTerrainRock,
      roughness: 0.76,
      metalness: 0.22
    }),
    { cacheKey: 'slab-cliff', baseAoHeight: 1.0, baseAoStrength: 0.0, grainStrength: 0.09 }
  );

  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.receiveShadow = true;
  cliffMesh.matrixAutoUpdate = false;
  cliffMesh.updateMatrix();
  group.add(cliffMesh);

  const bottomCapGeo = new THREE.CircleGeometry(METRICS.discRadiusM - 11, 96);
  bottomCapGeo.rotateX(Math.PI * 0.5);
  bottomCapGeo.translate(0, METRICS.slabBottomYM, 0);
  const bottomCap = new THREE.Mesh(bottomCapGeo, cliffMat);
  bottomCap.matrixAutoUpdate = false;
  bottomCap.updateMatrix();
  group.add(bottomCap);

  const ribCount = 80;
  const ribGeo = new THREE.BoxGeometry(5.8, 32.0, 8.0);
  const ribInst = new THREE.InstancedMesh(ribGeo, cliffMat, ribCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribCount; i++) {
    const ang = (i / ribCount) * Math.PI * 2;
    const r = getDiscRimRadius(ang) - 1.5;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const topY = getTerrainHeight(x, z);
    const h = Math.max(12, topY - METRICS.slabBottomYM - 2);
    dummy.position.set(x, METRICS.slabBottomYM + h * 0.5, z);
    dummy.rotation.set(0, -ang, 0);
    dummy.scale.set(1, h / 32.0, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(i, dummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  ribInst.computeBoundingSphere();
  ribInst.matrixAutoUpdate = false;
  ribInst.updateMatrix();
  group.add(ribInst);

  return { group, topMesh, roadTexture };
}

export function createBVHCollisionWorld() {
  let bvh = null;
  let bvhGeometry = null;

  const _tempBox = new THREE.Box3();
  const _mat4 = new THREE.Matrix4();
  const _seg = new THREE.Line3();
  const _triPoint = new THREE.Vector3();
  const _capPoint = new THREE.Vector3();
  const _delta = new THREE.Vector3();
  const _ray = new THREE.Ray();
  const _camDir = new THREE.Vector3();

  function rebuildBVH(rootScene, meshes) {
    rootScene.updateMatrixWorld(true);
    const posChunks = [];
    let totalVerts = 0;

    function pushNonIndexedGeometry(geo, worldMatrix) {
      const posAttr = geo.attributes.position;
      if (!posAttr) return;
      const index = geo.index;
      const count = index ? index.count : posAttr.count;
      const chunk = new Float32Array(count * 3);
      const v = new THREE.Vector3();

      for (let i = 0; i < count; i++) {
        const vi = index ? index.getX(i) : i;
        v.fromBufferAttribute(posAttr, vi).applyMatrix4(worldMatrix);
        chunk[i * 3] = v.x;
        chunk[i * 3 + 1] = v.y;
        chunk[i * 3 + 2] = v.z;
      }
      posChunks.push(chunk);
      totalVerts += count;
    }

    for (const m of meshes) {
      if (!m || !m.geometry) continue;
      if (m.isInstancedMesh) {
        const instMat = new THREE.Matrix4();
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, instMat);
          _mat4.multiplyMatrices(m.matrixWorld, instMat);
          pushNonIndexedGeometry(m.geometry, _mat4);
        }
      } else if (m.isMesh) {
        pushNonIndexedGeometry(m.geometry, m.matrixWorld);
      }
    }

    if (bvhGeometry) bvhGeometry.dispose();
    const merged = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const c of posChunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    bvhGeometry = new THREE.BufferGeometry();
    bvhGeometry.setAttribute('position', new THREE.BufferAttribute(merged, 3));
    bvh = new MeshBVH(bvhGeometry, { maxLeafTris: 12 });
    return { triangleCount: Math.floor(totalVerts / 3) };
  }

  function sampleFloorY(x, z, refY = 120) {
    if (!bvh) return getTerrainHeight(x, z);
    _ray.origin.set(x, refY + 2.2, z);
    _ray.direction.set(0, -1, 0);
    const hit = bvh.raycastFirst(_ray, THREE.DoubleSide);
    if (hit && hit.point.y >= METRICS.slabBottomYM) {
      return hit.point.y;
    }
    return getTerrainHeight(x, z);
  }

  function raycastWorld(ray) {
    if (!bvh) return null;
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
    return hit ? hit.point.clone() : null;
  }

  function movePlayerCapsule(position, velocity, dt) {
    const radius = METRICS.capsuleRadiusM;
    const height = METRICS.playerHeightM;
    const segLen = Math.max(0.2, height - radius * 2);

    velocity.y -= 24.0 * dt;
    position.addScaledVector(velocity, dt);

    let onGround = false;

    if (bvh) {
      for (let iter = 0; iter < 3; iter++) {
        _seg.start.set(position.x, position.y + radius, position.z);
        _seg.end.set(position.x, position.y + radius + segLen, position.z);

        _tempBox.makeEmpty();
        _tempBox.expandByPoint(_seg.start);
        _tempBox.expandByPoint(_seg.end);
        _tempBox.min.addScalar(-radius);
        _tempBox.max.addScalar(radius);

        bvh.shapecast({
          intersectsBounds: (box) => box.intersectsBox(_tempBox),
          intersectsTriangle: (tri) => {
            const dist = tri.closestPointToSegment(_seg, _triPoint, _capPoint);
            if (dist < radius) {
              const depth = radius - dist;
              _delta.subVectors(_capPoint, _triPoint);
              if (_delta.lengthSq() < 1e-10) {
                tri.getNormal(_delta);
              } else {
                _delta.normalize();
              }
              _seg.start.addScaledVector(_delta, depth);
              _seg.end.addScaledVector(_delta, depth);
              if (_delta.y > 0.58) {
                onGround = true;
              }
            }
          }
        });

        position.set(_seg.start.x, _seg.start.y - radius, _seg.start.z);
      }

      if (onGround && velocity.y < 0) {
        velocity.y = 0;
      } else if (!onGround && velocity.y <= 0) {
        const floorY = sampleFloorY(position.x, position.z, position.y + 0.45);
        const gap = position.y - floorY;
        if (gap >= -0.05 && gap <= 0.36) {
          position.y = floorY;
          velocity.y = 0;
          onGround = true;
        }
      }
    } else {
      const ty = getTerrainHeight(position.x, position.z);
      if (position.y <= ty) {
        position.y = ty;
        velocity.y = 0;
        onGround = true;
      }
    }

    const inSouthOverlook = Math.abs(position.x) <= 46 && position.z >= 752 && position.z <= 821;
    const inWestDepot = Math.hypot(position.x + 736, position.z - 268) <= 72;
    if (!inSouthOverlook && !inWestDepot) {
      const r = Math.hypot(position.x, position.z);
      const maxWalkR = METRICS.discRadiusM - 3.0;
      if (r > maxWalkR) {
        const s = maxWalkR / r;
        position.x *= s;
        position.z *= s;
      }
    }

    if (position.y < -28.0) {
      position.y = sampleFloorY(position.x, position.z, 80);
      velocity.y = 0;
      onGround = true;
    }

    return { onGround };
  }

  function resolveCameraOcclusion(pivotPos, idealCamPos, minDist = 0.9) {
    if (!bvh) return idealCamPos;
    _camDir.subVectors(idealCamPos, pivotPos);
    const maxDist = _camDir.length();
    if (maxDist < 0.05) return idealCamPos;

    _camDir.divideScalar(maxDist);
    _ray.origin.copy(pivotPos);
    _ray.direction.copy(_camDir);

    const hit = bvh.raycastFirst(_ray, THREE.DoubleSide);
    if (hit && hit.distance < maxDist) {
      const safeDist = Math.max(minDist, hit.distance - 0.32);
      return pivotPos.clone().addScaledVector(_camDir, safeDist);
    }
    return idealCamPos;
  }

  function dispose() {
    if (bvhGeometry) bvhGeometry.dispose();
    bvh = null;
  }

  return {
    rebuildBVH,
    sampleFloorY,
    raycastWorld,
    movePlayerCapsule,
    resolveCameraOcclusion,
    dispose
  };
}
