/**
 * SAO 100 Floors — Shared Cached Environment & Landmark PBR .glb Loader (MIT)
 *
 * Unifies all sculpted architectural & market .glb assets into a single cohesive world:
 *  1. Single-download Promise cache (reuses shared BufferGeometries & PBR textures across repeated instances).
 *  2. Automatic canonical meter scaling (by targetHeight or targetWidth), exact X/Z centering & floor grounding.
 *  3. Unified material calibration + world-space ground-contact weathering shader (blends every .glb seamlessly
 *     with Poly Haven cobblestones, 1K HDRI reflections, and 4x MSAA Contact AO!).
 */

import * as THREE from 'three';
import { getSmartGltfLoader } from './glb-rig-loader.js?v=17';

const ENV_VER = '2';
const ENV_MODELS_BASE_URL = new URL('./models/env/', import.meta.url);
const _rawCache = new Map();

function injectEnvGroundWeathering(mat, { aoHeight = 2.4, aoStrength = 0.24 } = {}) {
  if (!mat || mat.userData._seedEnvWeathered) return;
  mat.userData._seedEnvWeathered = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEnvWorldP;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvEnvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEnvWorldP;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float envAo = 1.0 - (1.0 - smoothstep(0.0, ${aoHeight.toFixed(2)}, vEnvWorldP.y)) * ${aoStrength.toFixed(2)};
         float envMacro = sin(vEnvWorldP.x * 0.23 + vEnvWorldP.z * 0.19) * cos(vEnvWorldP.z * 0.27 - vEnvWorldP.y * 0.14) * 0.055;
         diffuseColor.rgb *= envAo * (1.0 + envMacro);`
      );
  };
}

function calibrateEnvMaterial(mat, preset = 'stone') {
  const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap];
  for (const tex of maps) {
    if (tex) {
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }
  }
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  if (mat.normalMap && mat.normalScale) {
    const ns = preset === 'iron' ? 1.18 : 1.08;
    mat.normalScale.set(ns, ns);
  }
  if (preset === 'iron') {
    mat.envMapIntensity = 1.25;
    if (!mat.roughnessMap && typeof mat.roughness === 'number') mat.roughness = Math.max(0.32, mat.roughness);
  } else if (preset === 'marble') {
    mat.envMapIntensity = 1.15;
    if (!mat.roughnessMap && typeof mat.roughness === 'number') mat.roughness = Math.max(0.35, mat.roughness);
  } else {
    mat.envMapIntensity = 0.92;
    if (!mat.roughnessMap && typeof mat.roughness === 'number') mat.roughness = Math.max(0.55, mat.roughness);
  }
  injectEnvGroundWeathering(mat, {
    aoHeight: preset === 'prop' ? 0.95 : 2.6,
    aoStrength: preset === 'prop' ? 0.18 : 0.25
  });
  mat.needsUpdate = true;
}

function loadRawEnvGlb(filename, preset) {
  const key = `${filename}::${preset}`;
  if (_rawCache.has(key)) return _rawCache.get(key);

  const loader = getSmartGltfLoader();
  const modelUrl = new URL(`${filename}?v=${ENV_VER}`, ENV_MODELS_BASE_URL).href;
  const promise = new Promise((resolve) => {
    loader.load(
      modelUrl,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const seenMats = new Set();
        root.traverse((n) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            for (const m of mats) {
              if (m && !seenMats.has(m)) {
                seenMats.add(m);
                calibrateEnvMaterial(m, preset);
              }
            }
          }
        });
        resolve({ root, box, size, center });
      },
      undefined,
      () => resolve(null)
    );
  });

  _rawCache.set(key, promise);
  return promise;
}

/**
 * Loads (from cache) and instantiates a scaled, grounded architectural/market .glb asset.
 */
export async function loadEnvGlb(filename, {
  targetHeight = null,
  targetWidth = null,
  sinkY = 0.04,
  preset = 'stone',
  castShadow = true,
  receiveShadow = true
} = {}) {
  const cached = await loadRawEnvGlb(filename, preset);
  if (!cached) return null;

  const clone = cached.root.clone(true);
  clone.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = castShadow;
      n.receiveShadow = receiveShadow;
    }
  });

  let s = 1.0;
  if (targetHeight && cached.size.y > 0.001) {
    s = targetHeight / cached.size.y;
  } else if (targetWidth && cached.size.x > 0.001) {
    s = targetWidth / cached.size.x;
  }

  clone.scale.setScalar(s);
  clone.position.set(
    -cached.center.x * s,
    -cached.box.min.y * s - sinkY,
    -cached.center.z * s
  );

  const wrapper = new THREE.Group();
  wrapper.name = filename.replace('.glb', '');
  wrapper.add(clone);

  return {
    group: wrapper,
    width: cached.size.x * s,
    height: cached.size.y * s,
    depth: cached.size.z * s
  };
}
