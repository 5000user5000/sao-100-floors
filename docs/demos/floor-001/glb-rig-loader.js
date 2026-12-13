/**
 * SAO 100 Floors — Smart Meshopt GLB Loader + Real Full-Color .webp Frontal Projection PBR Shader
 *
 * 1. Decodes Meshopt-compressed .glb models via Three.js built-in MeshoptDecoder.
 * 2. Computes exact decoded bounding box in world space (immune to KHR_mesh_quantization!)
 *    and projects the tight-cropped, edge-dilated full-color .webp concept art 1:1 onto the 3D mesh!
 * 3. Protects the back of characters' heads (`normal.z < 0` & `v > 0.77`) with authentic hair/mane color
 *    so the back of Kirito/Asuna/Illfang looks crisp and natural from every 360° camera angle!
 * 4. If a future .glb already contains native AI-baked PBR textures (`orig.map`), renders them untouched.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let _sharedLoader = null;
let _texLoader = null;
let _manifestPromise = null;
const _texCache = new Map();

export function getSmartGltfLoader() {
  if (!_sharedLoader) {
    _sharedLoader = new GLTFLoader();
    _sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  }
  return _sharedLoader;
}

function getProjectionTexture(baseName) {
  if (_texCache.has(baseName)) return _texCache.get(baseName);
  if (!_texLoader) _texLoader = new THREE.TextureLoader();
  const tex = _texLoader.load(`./models/textures/${baseName}_proj.webp?v=10`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  _texCache.set(baseName, tex);
  return tex;
}

export async function getEnabledModelSet() {
  if (!_manifestPromise) {
    _manifestPromise = fetch('./models/manifest.json?v=10', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : { enabled: [] }))
      .then(d => new Set(Array.isArray(d.enabled) ? d.enabled : []))
      .catch(() => new Set());
  }
  return _manifestPromise;
}

const ROLE_PROPS = {
  player:         { roughness: 0.48, metalness: 0.22, backHair: [0.06, 0.07, 0.10], hairCut: 0.78, isWeapon: false },
  ally:           { roughness: 0.44, metalness: 0.26, backHair: [0.46, 0.25, 0.14], hairCut: 0.74, isWeapon: false },
  boss:           { roughness: 0.56, metalness: 0.22, backHair: [0.34, 0.08, 0.08], hairCut: 0.76, isWeapon: false },
  minion:         { roughness: 0.62, metalness: 0.18, backHair: [0.24, 0.18, 0.13], hairCut: 0.76, isWeapon: false },
  weapon_sword:   { roughness: 0.22, metalness: 0.84, backHair: [0.8, 0.8, 0.8],   hairCut: 1.1,  isWeapon: true },
  weapon_rapier:  { roughness: 0.18, metalness: 0.88, backHair: [0.8, 0.8, 0.8],   hairCut: 1.1,  isWeapon: true },
  weapon_axe:     { roughness: 0.42, metalness: 0.56, backHair: [0.5, 0.5, 0.5],   hairCut: 1.1,  isWeapon: true },
  weapon_nodachi: { roughness: 0.18, metalness: 0.88, backHair: [0.8, 0.8, 0.8],   hairCut: 1.1,  isWeapon: true, emissive: 0xb3283b, emissiveIntensity: 0.35 }
};

function makeProjectedPbrMaterial(baseName, role) {
  const cfg = ROLE_PROPS[role] || ROLE_PROPS.player;
  const projTex = getProjectionTexture(baseName);

  const mat = new THREE.MeshStandardMaterial({
    map: projTex,
    color: 0xffffff,
    roughness: cfg.roughness,
    metalness: cfg.metalness,
    emissive: cfg.emissive || 0x000000,
    emissiveIntensity: cfg.emissiveIntensity || 0
  });

  // For characters: replace back-of-head face projection with rich natural hair/mane color!
  if (!cfg.isWeapon) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uBackHair = { value: new THREE.Vector3(...cfg.backHair) };
      shader.uniforms.uHairCut = { value: cfg.hairCut };

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObjNorm;\nvarying vec2 vProjUv;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvObjNorm = normalize(normal);\nvProjUv = uv;'
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uBackHair;\nuniform float uHairCut;\nvarying vec3 vObjNorm;\nvarying vec2 vProjUv;'
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           // Protect back of head/neck from showing projected face eyes; render natural dark hair / mane!
           float backFace = smoothstep(0.18, -0.22, vObjNorm.z);
           float headZone = smoothstep(uHairCut - 0.03, uHairCut + 0.04, vProjUv.y);
           diffuseColor.rgb = mix(diffuseColor.rgb, uBackHair, backFace * headZone);
           // Subtle rear coat depth darkening so 3D folds pop crisply in third-person view
           diffuseColor.rgb *= mix(1.0, 0.88, backFace * (1.0 - headZone));`
        );
    };
  }

  return mat;
}

/**
 * Loads a Meshopt .glb model, computes exact decoded world-space bounding box,
 * assigns 1:1 frontal-projection UVs matching its tight-cropped full-color .webp texture,
 * scales precisely to targetHeight, and grounds min.y = 0 (or centerOrigin for weapons).
 */
export async function loadSmartGlb(filename, { targetHeight = 1.72, role = 'player', centerOrigin = false } = {}) {
  const enabled = await getEnabledModelSet();
  if (!enabled.has(filename)) return null;

  const baseName = filename.replace(/\.glb$/i, '');
  const loader = getSmartGltfLoader();

  return new Promise((resolve) => {
    loader.load(
      `./models/${filename}?v=10`,
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const invW = size.x > 0.0001 ? 1.0 / size.x : 1.0;
        const invH = size.y > 0.0001 ? 1.0 / size.y : 1.0;
        const projMat = makeProjectedPbrMaterial(baseName, role);
        const tmpV = new THREE.Vector3();

        model.traverse((n) => {
          if (n.isMesh) {
            n.castShadow = true;
            n.receiveShadow = true;

            const orig = n.material;
            if (!orig || !orig.map) {
              // Project exact decoded world coordinates to [0..1] UVs matching the tight-cropped _proj.webp!
              const posAttr = n.geometry.attributes.position;
              if (posAttr) {
                const uvs = new Float32Array(posAttr.count * 2);
                const matW = n.matrixWorld;
                for (let i = 0; i < posAttr.count; i++) {
                  tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(matW);
                  uvs[i * 2] = Math.min(0.996, Math.max(0.004, (tmpV.x - box.min.x) * invW));
                  uvs[i * 2 + 1] = Math.min(0.996, Math.max(0.004, (tmpV.y - box.min.y) * invH));
                }
                n.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
              }
              n.material = projMat;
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
        resolve({ group: wrapper, material: projMat, aspect: size.x / Math.max(0.001, size.y) });
      },
      undefined,
      () => resolve(null)
    );
  });
}
