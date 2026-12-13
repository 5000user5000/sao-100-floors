/**
 * SAO 100 Floors — Smart Meshopt GLB Loader & Anatomical PBR Auto-Shader
 *
 * Automatically decodes Meshopt-compressed .glb models (97% smaller, instant browser load).
 * - If a .glb contains embedded AI-painted PBR textures (mat.map), renders them natively.
 * - If a .glb is an untextured high-poly clay sculpt, applies a tailored height/normal-driven
 *   Stylized PBR material (leather coat / KoB armor / crimson kobold hide / forged steel)
 *   so every sculpted fold, muscle, hair strand, and weapon bevel gleams under AgX + GTAO!
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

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
    _manifestPromise = fetch('./models/manifest.json?v=7', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : { enabled: [] }))
      .then(d => new Set(Array.isArray(d.enabled) ? d.enabled : []))
      .catch(() => new Set());
  }
  return _manifestPromise;
}

/**
 * Builds a stylized anatomical PBR material for untextured high-poly sculpts,
 * using normalized local Y (0 = feet/pommel, 1 = head/tip) and surface curvature.
 */
function makeSculptPbrMaterial(role, minY, heightY) {
  const configs = {
    player: {
      roughness: 0.46, metalness: 0.34,
      cBottom: [0.06, 0.07, 0.09],  // Obsidian boots & lower longcoat
      cMid:    [0.10, 0.11, 0.14],  // Black Swordsman leather trenchcoat
      cAccent: [0.76, 0.65, 0.44],  // Champagne-brass & silver trim glints
      cSkin:   [0.86, 0.72, 0.62],  // Face / neck
      cTop:    [0.05, 0.06, 0.09],  // Raven hair
      skinRange: [0.80, 0.90]
    },
    ally: {
      roughness: 0.44, metalness: 0.32,
      cBottom: [0.22, 0.11, 0.12],  // Crimson-brown armored boots
      cMid:    [0.84, 0.80, 0.76],  // KoB carved-ivory tunic & cape
      cAccent: [0.64, 0.12, 0.18],  // KoB Imperial Ruby trim
      cSkin:   [0.92, 0.78, 0.68],  // Face / neck
      cTop:    [0.52, 0.28, 0.16],  // Chestnut hair
      skinRange: [0.79, 0.89]
    },
    boss: {
      roughness: 0.56, metalness: 0.38,
      cBottom: [0.24, 0.09, 0.09],  // Dark crimson fur legs & greaves
      cMid:    [0.52, 0.11, 0.11],  // Crimson Kobold Lord muscle hide
      cAccent: [0.26, 0.28, 0.32],  // Forged gunmetal pauldrons & armor
      cSkin:   [0.58, 0.13, 0.12],  // Wolf-lord snout & chest
      cTop:    [0.72, 0.66, 0.54],  // Bone crown spikes & ivory tusks
      skinRange: [0.74, 0.86]
    },
    minion: {
      roughness: 0.62, metalness: 0.28,
      cBottom: [0.22, 0.16, 0.12],
      cMid:    [0.44, 0.31, 0.20],  // Weathered bronze-brown sentinel hide
      cAccent: [0.28, 0.26, 0.25],  // Worn iron harness
      cSkin:   [0.48, 0.34, 0.22],
      cTop:    [0.34, 0.24, 0.16],
      skinRange: [0.76, 0.88]
    },
    weapon_sword: {
      roughness: 0.16, metalness: 0.94,
      cBottom: [0.24, 0.16, 0.11],  // Leather grip & pommel
      cMid:    [0.78, 0.66, 0.42],  // Brass crossguard
      cAccent: [0.82, 0.86, 0.92],  // Polished steel blade
      cSkin:   [0.86, 0.90, 0.96],
      cTop:    [0.92, 0.95, 1.00],
      isWeapon: true, guardH: 0.24
    },
    weapon_rapier: {
      roughness: 0.14, metalness: 0.96,
      cBottom: [0.80, 0.68, 0.40],  // Ornate gilded swept basket hilt
      cMid:    [0.86, 0.74, 0.46],
      cAccent: [0.88, 0.92, 0.98],  // Mirror-bright tempered rapier blade
      cSkin:   [0.90, 0.94, 0.99],
      cTop:    [0.95, 0.98, 1.00],
      isWeapon: true, guardH: 0.28
    },
    weapon_axe: {
      roughness: 0.38, metalness: 0.68,
      cBottom: [0.64, 0.56, 0.44],  // Carved bone shaft
      cMid:    [0.58, 0.50, 0.38],
      cAccent: [0.30, 0.33, 0.38],  // Forged dark-iron cleaver head
      cSkin:   [0.36, 0.39, 0.45],
      cTop:    [0.52, 0.54, 0.58],
      isWeapon: true, guardH: 0.64
    },
    weapon_nodachi: {
      roughness: 0.12, metalness: 0.96,
      cBottom: [0.42, 0.08, 0.12],  // Crimson tsuka silk wrap
      cMid:    [0.82, 0.68, 0.38],  // Gold tsuba guard
      cAccent: [0.88, 0.92, 0.98],  // Razor curved katana blade
      cSkin:   [0.94, 0.96, 1.00],
      cTop:    [1.00, 0.92, 0.94],
      isWeapon: true, guardH: 0.26,
      emissive: 0xb3283b, emissiveIntensity: 0.35
    }
  };

  const cfg = configs[role] || configs.player;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: cfg.roughness,
    metalness: cfg.metalness,
    emissive: cfg.emissive || 0x000000,
    emissiveIntensity: cfg.emissiveIntensity || 0
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMinY = { value: minY };
    shader.uniforms.uHeightY = { value: Math.max(0.001, heightY) };
    shader.uniforms.uCBot = { value: new THREE.Vector3(...cfg.cBottom) };
    shader.uniforms.uCMid = { value: new THREE.Vector3(...cfg.cMid) };
    shader.uniforms.uCAcc = { value: new THREE.Vector3(...cfg.cAccent) };
    shader.uniforms.uCSkin = { value: new THREE.Vector3(...cfg.cSkin) };
    shader.uniforms.uCTop = { value: new THREE.Vector3(...cfg.cTop) };
    shader.uniforms.uIsWeapon = { value: cfg.isWeapon ? 1.0 : 0.0 };
    shader.uniforms.uGuardH = { value: cfg.guardH || 0.25 };
    shader.uniforms.uSkinMin = { value: cfg.skinRange ? cfg.skinRange[0] : 0.80 };
    shader.uniforms.uSkinMax = { value: cfg.skinRange ? cfg.skinRange[1] : 0.90 };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSculptPos;\nvarying vec3 vSculptNorm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSculptPos = position;\nvSculptNorm = normalize(normal);'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uMinY, uHeightY, uIsWeapon, uGuardH, uSkinMin, uSkinMax;
         uniform vec3 uCBot, uCMid, uCAcc, uCSkin, uCTop;
         varying vec3 vSculptPos;
         varying vec3 vSculptNorm;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float ny = clamp((vSculptPos.y - uMinY) / uHeightY, 0.0, 1.0);
         float upRim = pow(clamp(vSculptNorm.y * 0.5 + 0.5, 0.0, 1.0), 1.6);
         vec3 scCol;
         if (uIsWeapon > 0.5) {
           float isBlade = smoothstep(uGuardH - 0.03, uGuardH + 0.04, ny);
           float isGuard = smoothstep(uGuardH - 0.08, uGuardH - 0.02, ny) * (1.0 - isBlade);
           scCol = mix(uCBot, uCMid, isGuard);
           scCol = mix(scCol, mix(uCAcc, uCTop, smoothstep(uGuardH, 1.0, ny)), isBlade);
         } else {
           scCol = mix(uCBot, uCMid, smoothstep(0.18, 0.45, ny));
           // Sculpted shoulder/belt/pauldron accents catch subtle trim contrast
           float shoulderBand = smoothstep(0.62, 0.72, ny) * (1.0 - smoothstep(0.77, 0.84, ny));
           scCol = mix(scCol, uCAcc, shoulderBand * (0.35 + 0.45 * upRim));
           // Face & neck zone
           float faceMask = smoothstep(uSkinMin - 0.02, uSkinMin + 0.02, ny) * (1.0 - smoothstep(uSkinMax - 0.02, uSkinMax + 0.02, ny));
           float frontFace = smoothstep(0.1, 0.55, vSculptNorm.z);
           scCol = mix(scCol, uCSkin, faceMask * (0.45 + 0.55 * frontFace));
           // Crown / hair / spikes
           scCol = mix(scCol, uCTop, smoothstep(uSkinMax - 0.01, uSkinMax + 0.04, ny));
           // Subtle cavity & cloth fold contrast
           scCol *= (0.82 + 0.28 * upRim);
         }
         diffuseColor.rgb *= scCol;`
      );
  };

  return mat;
}

/**
 * Loads a Meshopt .glb model if listed in manifest.json, scales it precisely to targetHeight,
 * grounds min.y to 0, applies stylized anatomical PBR shading if untextured, and returns { group, material }.
 */
export async function loadSmartGlb(filename, { targetHeight = 1.72, role = 'player', centerOrigin = false } = {}) {
  const enabled = await getEnabledModelSet();
  if (!enabled.has(filename)) return null;

  const loader = getSmartGltfLoader();
  return new Promise((resolve) => {
    loader.load(
      `./models/${filename}?v=7`,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const rawMinY = box.min.y;
        const rawHeight = size.y;
        const sculptMat = makeSculptPbrMaterial(role, rawMinY, rawHeight);

        model.traverse((n) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;
            const orig = n.material;
            // Only replace material if the GLB is untextured clay; preserve real AI PBR textures if present!
            if (!orig || !orig.map) {
              n.material = sculptMat;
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
        resolve({ group: wrapper, material: sculptMat });
      },
      undefined,
      () => resolve(null)
    );
  });
}
