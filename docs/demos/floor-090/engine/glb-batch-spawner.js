/**
 * 第 90 層《蒼穹迴廊》— 高精度獨立 .glb 資產快取載入、平流層覆霜注入與批次實例化引擎
 *
 * 嚴格遵守零複製規範：
 * - 直接複用 ../../floor-001/glb-rig-loader.js 之 Meshopt GLTFLoader；
 * - 同時支援第 90 層專屬 Blender / Tripo 獨立 .glb (./models/...) 與跨層共用 CC BY-SA 4.0 精雕 .glb (../floor-001/models/... & ../floor-080/models/...)；
 * - 完整保留 .glb 原生 UV 烘焙 PBR 貼圖（Albedo / Normal / MetallicRoughness / Emissive），並額外注入朝天法線薄霜積雪與接地 AO。
 */

import * as THREE from 'three';
import { getSmartGltfLoader } from '../../floor-001/glb-rig-loader.js';

const DEMO_ROOT_BASE = new URL('../', import.meta.url);
const _glbCache = new Map();

/**
 * 在不破壞 .glb 原生 UV 烘焙貼圖的前提下，為其 MeshStandardMaterial 注入第 90 層平流層朝天薄霜與牆腳接觸 AO
 */
export function injectGlbStratosphereFrost(
  mat,
  { frostStrength = 0.34, frostThreshold = 0.64, aoHeight = 1.6, aoStrength = 0.20 } = {}
) {
  if (!mat || mat.userData._f090GlbFrosted) return mat;
  if (mat.transparent && mat.opacity < 0.85) return mat; // 玻璃燈罩保持通透不蓋白霜
  if (mat.emissiveIntensity && mat.emissiveIntensity > 1.5 && (!mat.map || !mat.emissiveMap)) {
    // 純火焰發光燈芯不蓋白霜
    return mat;
  }

  mat.userData._f090GlbFrosted = true;
  mat.customProgramCacheKey = () => `f090-glb-frost-${frostStrength.toFixed(2)}-${frostThreshold.toFixed(2)}`;

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vGlbWorldP;
         varying vec3 vGlbWorldN;
         varying float vGlbLocalY;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec4 glbP = vec4(transformed, 1.0);
         vec3 glbN = objectNormal;
         vGlbLocalY = transformed.y;
         #ifdef USE_INSTANCING
           glbP = instanceMatrix * glbP;
           glbN = mat3(instanceMatrix) * glbN;
         #endif
         vGlbWorldP = (modelMatrix * glbP).xyz;
         vGlbWorldN = normalize(mat3(modelMatrix) * glbN);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vGlbWorldP;
         varying vec3 vGlbWorldN;
         varying float vGlbLocalY;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float glbAo = 1.0 - (1.0 - smoothstep(0.0, ${aoHeight.toFixed(2)}, max(0.0, vGlbLocalY))) * ${aoStrength.toFixed(2)};
         diffuseColor.rgb *= glbAo;
         vec3 glbWN = normalize(vGlbWorldN);
         float glbDrift = sin(vGlbWorldP.x * 0.31 + vGlbWorldP.z * 0.27) * cos(vGlbWorldP.z * 0.37 - vGlbWorldP.x * 0.19) * 0.24;
         float glbSnow = clamp(smoothstep(${frostThreshold.toFixed(2)}, ${Math.min(1.25, frostThreshold + 0.36).toFixed(2)}, glbWN.y + glbDrift) * ${frostStrength.toFixed(2)}, 0.0, 0.88);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.885, 0.918, 0.958), glbSnow);`
      );
  };
  mat.needsUpdate = true;
  return mat;
}

function calibrateLoadedGlbMaterials(root, frostStrength = 0.34, envMapIntensity = 1.15) {
  const seen = new Set();
  root.traverse((n) => {
    if (!n.isMesh) return;
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    for (const m of mats) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap]) {
        if (tex) {
          tex.anisotropy = 8;
          tex.needsUpdate = true;
        }
      }
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      if ('envMapIntensity' in m) m.envMapIntensity = envMapIntensity;
      if (frostStrength > 0.01) {
        injectGlbStratosphereFrost(m, { frostStrength });
      }
    }
  });
}

export function loadCachedGlb(relativeUrlFromDemoRoot, { frostStrength = 0.34, envMapIntensity = 1.15 } = {}) {
  const cacheKey = `${relativeUrlFromDemoRoot}::f${frostStrength.toFixed(2)}`;
  if (_glbCache.has(cacheKey)) return _glbCache.get(cacheKey);

  const url = new URL(relativeUrlFromDemoRoot, DEMO_ROOT_BASE).href;
  const loader = getSmartGltfLoader();

  const promise = new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        const sceneRoot = gltf.scene;
        sceneRoot.updateMatrixWorld(true);
        calibrateLoadedGlbMaterials(sceneRoot, frostStrength, envMapIntensity);

        const box = new THREE.Box3().setFromObject(sceneRoot);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // 提取每個 Mesh 子網格（已烘焙內部局部層級矩陣，供高效率 InstancedMesh 直接使用）
        const primitives = [];
        const rootInv = new THREE.Matrix4().copy(sceneRoot.matrixWorld).invert();
        sceneRoot.traverse((n) => {
          if (n.isMesh && n.geometry) {
            const relMat = new THREE.Matrix4().multiplyMatrices(rootInv, n.matrixWorld);
            const bakedGeo = n.geometry.clone();
            bakedGeo.applyMatrix4(relMat);
            primitives.push({
              geometry: bakedGeo,
              material: n.material
            });
          }
        });

        resolve({ sceneRoot, box, size, center, primitives });
      },
      undefined,
      (err) => {
        console.warn(`[Floor090 GLB] Failed to load ${relativeUrlFromDemoRoot}:`, err);
        resolve(null);
      }
    );
  });

  _glbCache.set(cacheKey, promise);
  return promise;
}

/**
 * 掛載多處獨立 Clone 實例（適合 1~20 件精雕英雄構件、雕花火盆、市集攤車、古典石柱與帶燈具道具）
 * placements: Array<{ x, y, z, rotY?, tiltX?, tiltZ?, scale? }>
 */
let _softWindowGlowMat = null;
let _brightFireGlowMat = null;

/**
 * 將第 90 層專屬 Blender / Tripo 建築 .glb 內的語義材質名稱自動綁定至倉庫 1K 三平面霜雪 PBR 材質套組
 */
export function resolveSemanticF090Material(mat, f090Mats) {
  if (!mat || !f090Mats || !mat.name) return mat;
  const n = mat.name;
  if (n.includes('StoneWall')) return f090Mats.stone;
  if (n.includes('MarblePaving')) return f090Mats.marblePaving || f090Mats.traversal;
  if (n.includes('WeatheredMarble')) return f090Mats.monument;
  if (n.includes('SlateRoof')) return f090Mats.slateRoof || f090Mats.traversal;
  if (n.includes('DarkOak')) return f090Mats.darkOak || f090Mats.stone;
  if (n.includes('ForgedDarkIron')) return f090Mats.coldSteel;
  if (n.includes('SilverSteel')) return f090Mats.silverSteel || f090Mats.coldSteel;
  if (n.includes('AntiqueBronze')) return f090Mats.bronzeAccent;
  if (n.includes('GlassDome')) return f090Mats.glassDome;
  if (n.includes('WarmWindowGlow')) {
    if (!_softWindowGlowMat) {
      _softWindowGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffcf86,
        emissive: new THREE.Color(0xf09d42),
        emissiveIntensity: 1.55,
        roughness: 0.32,
        metalness: 0.05
      });
    }
    return _softWindowGlowMat;
  }
  if (n.includes('ForgeFireGlow')) {
    if (!_brightFireGlowMat) {
      _brightFireGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffe09e,
        emissive: new THREE.Color(0xff7e24),
        emissiveIntensity: 2.95,
        roughness: 0.22,
        metalness: 0.0
      });
    }
    return _brightFireGlowMat;
  }
  return mat;
}

export async function spawnGlbClones(
  container,
  relativeUrlFromDemoRoot,
  placements,
  {
    targetHeight = null,
    targetWidth = null,
    sinkY = 0.03,
    preserveOriginY = false,
    f090Materials = null,
    frostStrength = 0.34,
    envMapIntensity = 1.15,
    castShadow = true,
    receiveShadow = true
  } = {}
) {
  if (!placements || placements.length === 0) return [];
  const asset = await loadCachedGlb(relativeUrlFromDemoRoot, { frostStrength, envMapIntensity });
  if (!asset) return [];

  let baseScale = 1.0;
  if (targetHeight && asset.size.y > 1e-4) {
    baseScale = targetHeight / asset.size.y;
  } else if (targetWidth && asset.size.x > 1e-4) {
    baseScale = targetWidth / asset.size.x;
  }

  const spawned = [];
  for (const p of placements) {
    const sc = baseScale * (p.scale ?? 1.0);
    const clone = asset.sceneRoot.clone(true);
    clone.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = castShadow;
        n.receiveShadow = receiveShadow;
        if (f090Materials) {
          n.material = Array.isArray(n.material)
            ? n.material.map((m) => resolveSemanticF090Material(m, f090Materials))
            : resolveSemanticF090Material(n.material, f090Materials);
        }
      }
    });
    clone.scale.setScalar(sc);
    if (preserveOriginY) {
      clone.position.set(0, -sinkY, 0);
    } else {
      clone.position.set(
        -asset.center.x * sc,
        -asset.box.min.y * sc - sinkY,
        -asset.center.z * sc
      );
    }

    const holder = new THREE.Group();
    holder.position.set(p.x, p.y, p.z);
    holder.rotation.set(p.tiltX || 0, p.rotY || 0, p.tiltZ || 0);
    holder.add(clone);
    container.add(holder);
    spawned.push(holder);
  }
  return spawned;
}

/**
 * 將任意高精度多材質 .glb 轉化為極速 GPU InstancedMesh 合批渲染（適合數百棵覆雪寒松、數百柄插地古劍、成排歐式街燈與酒桶木箱！）
 * placements: Array<THREE.Matrix4> 或 Array<{ x, y, z, rotY?, tiltX?, tiltZ?, scale? }>
 */
export async function spawnGlbInstanced(
  container,
  relativeUrlFromDemoRoot,
  placements,
  {
    targetHeight = null,
    fitBoxSize = false,
    f090Materials = null,
    sinkY = 0.04,
    frostStrength = 0.32,
    envMapIntensity = 1.18,
    invertSwordTipDown = false,
    castShadow = true,
    receiveShadow = true
  } = {}
) {
  if (!placements || placements.length === 0) return [];
  const asset = await loadCachedGlb(relativeUrlFromDemoRoot, { frostStrength, envMapIntensity });
  if (!asset || asset.primitives.length === 0) return [];

  let baseScale = 1.0;
  if (targetHeight && asset.size.y > 1e-4) {
    baseScale = targetHeight / asset.size.y;
  }

  // 建立歸一化基準矩陣（將模型中心 X/Z 置零、底面 min.y 對齊 y=0；若 fitBoxSize 為 true 則先歸一化為 1x1x1 包絡！）
  const normPrims = asset.primitives.map((prim) => {
    const g = prim.geometry.clone();
    g.translate(-asset.center.x, -asset.box.min.y, -asset.center.z);
    if (fitBoxSize) {
      g.scale(
        1.0 / Math.max(0.1, asset.size.x),
        1.0 / Math.max(0.1, asset.size.y),
        1.0 / Math.max(0.1, asset.size.z)
      );
    } else {
      g.scale(baseScale, baseScale, baseScale);
    }

    if (invertSwordTipDown) {
      // 自動偵測十字護手端（橫向寬度較寬的一端）確保護手與劍柄永遠朝天 (+Y)、劍尖深深刺入雪原 (-Y)！
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const midY = (bb.min.y + bb.max.y) * 0.5;
      const posAttr = g.attributes.position;
      let upperMaxR = 0;
      let lowerMaxR = 0;
      for (let vi = 0; vi < posAttr.count; vi++) {
        const vx = posAttr.getX(vi);
        const vy = posAttr.getY(vi);
        const vz = posAttr.getZ(vi);
        const r = Math.hypot(vx, vz);
        if (vy >= midY) {
          if (r > upperMaxR) upperMaxR = r;
        } else if (r > lowerMaxR) {
          lowerMaxR = r;
        }
      }
      const fullH = bb.max.y - bb.min.y;
      if (lowerMaxR > upperMaxR * 1.15) {
        // 護手在下方 -> 翻轉 180° 使護手朝上、劍尖朝下
        g.rotateZ(Math.PI);
        g.computeBoundingBox();
        g.translate(0, -g.boundingBox.min.y - fullH * 0.24, 0);
      } else {
        // 護手已在上方、劍尖已在下方 -> 直接將下端 24% 劍尖刺入凍土！
        g.translate(0, -bb.min.y - fullH * 0.24, 0);
      }
    } else if (sinkY !== 0) {
      g.translate(0, -sinkY, 0);
    }
    const resolvedMat = f090Materials
      ? Array.isArray(prim.material)
        ? prim.material.map((m) => resolveSemanticF090Material(m, f090Materials))
        : resolveSemanticF090Material(prim.material, f090Materials)
      : prim.material;
    return { geometry: g, material: resolvedMat };
  });

  const dummy = new THREE.Object3D();
  const matrices = placements.map((p) => {
    if (p.isMatrix4) return p;
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.tiltX || 0, p.rotY || 0, p.tiltZ || 0);
    if (p.scaleXYZ) {
      dummy.scale.set(p.scaleXYZ[0], p.scaleXYZ[1], p.scaleXYZ[2]);
    } else {
      dummy.scale.setScalar(p.scale ?? 1.0);
    }
    dummy.updateMatrix();
    return dummy.matrix.clone();
  });

  const created = [];
  for (const np of normPrims) {
    const inst = new THREE.InstancedMesh(np.geometry, np.material, matrices.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    container.add(inst);
    created.push(inst);
  }
  return created;
}
