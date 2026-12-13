/**
 * SAO 100 Floors — Native 360° PBR Meshopt GLB Loader (WebP PBR + Emissive + Rig-Ready)
 *
 * 1. Decodes Meshopt-compressed .glb models with embedded 360° WebP PBR maps
 *    (BaseColor + Normal + MetallicRoughness + Emissive) via Three.js MeshoptDecoder.
 * 2. Enhances native PBR shading (anisotropy x8, calibrated envMapIntensity, normalScale,
 *    and HDR emissive eye bloom for Boss Illfang) while preserving 100% of baked 360° UVs.
 * 3. Automatically detects SkinnedMesh / AnimationClips / RightHand bones so future
 *    Auto-Rigged character .glbs plug directly into AnimationMixer without rewriting scenes.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const ASSET_VER = '12';

let _sharedLoader = null;
let _manifestPromise = null;

export function getSmartGltfLoader() {
  if (!_sharedLoader) {
    _sharedLoader = new GLTFLoader();
    _sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return _sharedLoader;
}

export async function getEnabledModelSet() {
  if (!_manifestPromise) {
    _manifestPromise = fetch(`./models/manifest.json?v=${ASSET_VER}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : { enabled: [] }))
      .then(d => new Set(Array.isArray(d.enabled) ? d.enabled : []))
      .catch(() => new Set());
  }
  return _manifestPromise;
}

const ROLE_TUNE = {
  player:         { envMap: 1.25, normalScale: 1.05, isWeapon: false },
  ally:           { envMap: 1.28, normalScale: 1.05, isWeapon: false },
  boss:           { envMap: 1.18, normalScale: 1.15, isWeapon: false, emissiveTint: 0xffcc55, emissiveIntensity: 4.6 },
  minion:         { envMap: 1.12, normalScale: 1.12, isWeapon: false },
  weapon_sword:   { envMap: 1.65, normalScale: 1.05, isWeapon: true },
  weapon_rapier:  { envMap: 1.70, normalScale: 1.05, isWeapon: true },
  weapon_axe:     { envMap: 1.38, normalScale: 1.15, isWeapon: true },
  weapon_nodachi: { envMap: 1.72, normalScale: 1.08, isWeapon: true, subtleEmissive: 0x6b1020, subtleEmissiveIntensity: 0.22 }
};

function enhanceNativePbrMaterial(mat, role) {
  const cfg = ROLE_TUNE[role] || ROLE_TUNE.player;
  const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap];
  for (const tex of maps) {
    if (tex) {
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }
  }
  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }
  if (mat.normalMap && mat.normalScale) {
    mat.normalScale.set(cfg.normalScale, cfg.normalScale);
  }
  mat.envMapIntensity = cfg.envMap;

  // Boost native emissive textures (e.g., Illfang's glowing predatory eyes through HDR Bloom!)
  if (mat.emissiveMap) {
    mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    mat.emissive = new THREE.Color(cfg.emissiveTint || 0xffffff);
    mat.emissiveIntensity = cfg.emissiveIntensity || 3.2;
  } else if (cfg.subtleEmissive) {
    mat.emissive = new THREE.Color(cfg.subtleEmissive);
    mat.emissiveIntensity = cfg.subtleEmissiveIntensity || 0.2;
  }

  // Ensure crisp shading on both dark moonlit cathedral & sunlit emerald plains
  if (typeof mat.roughness === 'number' && !mat.roughnessMap) {
    mat.roughness = cfg.isWeapon ? 0.24 : 0.52;
  }
  mat.needsUpdate = true;
  return mat;
}

/**
 * Loads a Meshopt 360° PBR .glb model, enhances its native PBR textures,
 * scales precisely to targetHeight, and grounds min.y = 0 (or centerOrigin for weapons).
 */
export async function loadSmartGlb(filename, { targetHeight = 1.72, role = 'player', centerOrigin = false } = {}) {
  const enabled = await getEnabledModelSet();
  if (!enabled.has(filename)) return null;

  const loader = getSmartGltfLoader();

  return new Promise((resolve) => {
    loader.load(
      `./models/${filename}?v=${ASSET_VER}`,
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        let primaryMaterial = null;
        let hasSkin = false;
        let rightHandBone = null;

        model.traverse((n) => {
          if (n.isSkinnedMesh) hasSkin = true;
          if (n.isBone && !rightHandBone && /righthand|hand_r|r_hand|mixamorigrighthand/i.test(n.name)) {
            rightHandBone = n;
          }
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;

            const mats = Array.isArray(n.material) ? n.material : [n.material];
            for (const m of mats) {
              if (!m) continue;
              enhanceNativePbrMaterial(m, role);
              if (!primaryMaterial) primaryMaterial = m;
            }
          }
        });

        const wrapper = new THREE.Group();
        if (size.y > 0.001) {
          const s = targetHeight / size.y;
          model.scale.setScalar(s);
          model.position.x = -center.x * s;
          model.position.z = -center.z * s;
          model.position.y = centerOrigin ? -center.y * s : -box.min.y * s;
        }
        wrapper.add(model);

        resolve({
          group: wrapper,
          model,
          material: primaryMaterial,
          animations: gltf.animations || [],
          hasSkin,
          rightHandBone,
          aspect: size.x / Math.max(0.001, size.y)
        });
      },
      undefined,
      () => resolve(null)
    );
  });
}
