/**
 * SAO 100 Floors — Native 360° PBR Meshopt GLB Loader + Real-Time GPU Procedural Auto-Skinning
 *
 * 1. Decodes Meshopt-compressed .glb models with embedded 360° WebP PBR maps
 *    (BaseColor + Normal + MetallicRoughness + Emissive) via Three.js MeshoptDecoder.
 * 2. If a character .glb is an unrigged A-pose mesh (`Skins: 0`), automatically converts it
 *    into a true 9-bone GPU `THREE.SkinnedMesh` (Hips, Spine, Head, Left/Right Arm & ForeArm,
 *    Left/Right Leg + RightHand socket) in canonical meter space while preserving 100% of UVs!
 *    -> Immediately relaxes stiff A-pose arms, enables natural striding walk/sprint cycles,
 *       and drives full-arm sword swings with zero floating weapons!
 * 3. If a future .glb already carries an external Tripo/Meshy/Mixamo skeleton (`hasSkin`),
 *    preserves its native skeleton & AnimationClips automatically.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const ASSET_VER = '14';
const MODELS_BASE_URL = new URL('./models/', import.meta.url);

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
    const manifestUrl = new URL(`manifest.json?v=${ASSET_VER}`, MODELS_BASE_URL).href;
    _manifestPromise = fetch(manifestUrl, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : { enabled: [] }))
      .then(d => new Set(Array.isArray(d.enabled) ? d.enabled : []))
      .catch(() => new Set());
  }
  return _manifestPromise;
}

const ROLE_TUNE = {
  player:         { envMap: 1.25, normalScale: 1.05, isWeapon: false, autoRig: true,  armLineBase: 0.100, armSlope: 0.21, relaxZ: 0.44, shoulderY: 0.77 },
  ally:           { envMap: 1.28, normalScale: 1.05, isWeapon: false, autoRig: true,  armLineBase: 0.098, armSlope: 0.24, relaxZ: 0.48, shoulderY: 0.76 },
  npc_argo:       { envMap: 1.18, normalScale: 1.05, isWeapon: false, autoRig: true,  armLineBase: 0.112, armSlope: 0.24, relaxZ: 0.40, shoulderY: 0.76 },
  npc_blacksmith: { envMap: 1.15, normalScale: 1.08, isWeapon: false, autoRig: true,  armLineBase: 0.128, armSlope: 0.22, relaxZ: 0.34, shoulderY: 0.76 },
  boss:           { envMap: 1.18, normalScale: 1.15, isWeapon: false, autoRig: true,  armLineBase: 0.145, armSlope: 0.22, relaxZ: 0.20, shoulderY: 0.75, emissiveTint: 0xffcc55, emissiveIntensity: 4.6 },
  minion:         { envMap: 1.12, normalScale: 1.12, isWeapon: false, autoRig: true,  armLineBase: 0.140, armSlope: 0.22, relaxZ: 0.22, shoulderY: 0.75 },
  weapon_sword:   { envMap: 1.65, normalScale: 1.05, isWeapon: true,  autoRig: false },
  weapon_rapier:  { envMap: 1.70, normalScale: 1.05, isWeapon: true,  autoRig: false },
  weapon_axe:     { envMap: 1.38, normalScale: 1.15, isWeapon: true,  autoRig: false },
  weapon_nodachi: { envMap: 1.72, normalScale: 1.08, isWeapon: true,  autoRig: false, subtleEmissive: 0x6b1020, subtleEmissiveIntensity: 0.22 }
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function enhanceNativePbrMaterial(mat, role) {
  const cfg = ROLE_TUNE[role] || ROLE_TUNE.player;
  const maps = [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap, mat.aoMap];
  for (const tex of maps) {
    if (tex) {
      tex.anisotropy = 8;
      tex.needsUpdate = true;
    }
  }
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  if (mat.normalMap && mat.normalScale) {
    mat.normalScale.set(cfg.normalScale, cfg.normalScale);
  }
  mat.envMapIntensity = cfg.envMap;

  if (mat.emissiveMap) {
    mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    mat.emissive = new THREE.Color(cfg.emissiveTint || 0xffffff);
    mat.emissiveIntensity = cfg.emissiveIntensity || 3.2;
  } else if (cfg.subtleEmissive) {
    mat.emissive = new THREE.Color(cfg.subtleEmissive);
    mat.emissiveIntensity = cfg.subtleEmissiveIntensity || 0.2;
  }

  if (typeof mat.roughness === 'number' && !mat.roughnessMap) {
    mat.roughness = cfg.isWeapon ? 0.24 : 0.52;
  }
  mat.needsUpdate = true;
  return mat;
}

/**
 * Converts an unrigged A-pose humanoid model into a clean 11-bone GPU SkinnedMesh
 * in canonical meter coordinates (feet at y = 0, centered x/z = 0, height = H).
 *
 * Bone indices:
 *   0: hips          (0, 0.50*H, 0)
 *   1: spine         (0, 0.64*H, 0)
 *   2: head          (0, 0.83*H, 0)
 *   3: leftArm       (+sx, sy, 0)
 *   4: leftForeArm   (+ex, ey, 0)
 *   5: rightArm      (-sx, sy, 0)
 *   6: rightForeArm  (-ex, ey, 0)
 *   7: leftUpperLeg  (+lx, 0.48*H, 0)
 *   8: leftLowerLeg  (+lx, 0.26*H, 0)  [Knee joint!]
 *   9: rightUpperLeg (-lx, 0.48*H, 0)
 *  10: rightLowerLeg (-lx, 0.26*H, 0)  [Knee joint!]
 *   + rightHand (non-weighted socket child of rightForeArm)
 *   + backSocket (child of spine for snug back-slung scabbard!)
 */
function buildAutoSkinnedHumanoid(model, box, size, center, H, role) {
  const cfg = ROLE_TUNE[role] || ROLE_TUNE.player;
  const s = size.y > 0.001 ? H / size.y : 1.0;

  // Canonical transform matrix mapping raw mesh vertices into exact meters (min.y = 0, center x/z = 0)
  const normMat = new THREE.Matrix4().compose(
    new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
    new THREE.Quaternion(),
    new THREE.Vector3(s, s, s)
  );

  // Build 11-bone anatomical skeleton (including real knee joints!) in canonical meters
  const sx = cfg.armLineBase * H;
  const sy = cfg.shoulderY * H;
  const ex = (cfg.armLineBase + 0.068) * H;
  const ey = (cfg.shoulderY - 0.145) * H;
  const lx = 0.068 * H;

  const hips = new THREE.Bone();          hips.name = 'Hips';          hips.position.set(0, 0.50 * H, 0);
  const spine = new THREE.Bone();         spine.name = 'Spine';        spine.position.set(0, 0.14 * H, 0);
  const head = new THREE.Bone();          head.name = 'Head';          head.position.set(0, 0.19 * H, 0);
  const leftArm = new THREE.Bone();       leftArm.name = 'LeftArm';    leftArm.position.set(sx, sy - 0.64 * H, 0);
  const leftForeArm = new THREE.Bone();   leftForeArm.name = 'LeftForeArm'; leftForeArm.position.set(ex - sx, ey - sy, 0);
  const rightArm = new THREE.Bone();      rightArm.name = 'RightArm';  rightArm.position.set(-sx, sy - 0.64 * H, 0);
  const rightForeArm = new THREE.Bone();  rightForeArm.name = 'RightForeArm'; rightForeArm.position.set(-(ex - sx), ey - sy, 0);
  const leftUpperLeg = new THREE.Bone();  leftUpperLeg.name = 'LeftUpperLeg';  leftUpperLeg.position.set(lx, -0.02 * H, 0);
  const leftLowerLeg = new THREE.Bone();  leftLowerLeg.name = 'LeftLowerLeg';  leftLowerLeg.position.set(0, -0.22 * H, 0);
  const rightUpperLeg = new THREE.Bone(); rightUpperLeg.name = 'RightUpperLeg'; rightUpperLeg.position.set(-lx, -0.02 * H, 0);
  const rightLowerLeg = new THREE.Bone(); rightLowerLeg.name = 'RightLowerLeg'; rightLowerLeg.position.set(0, -0.22 * H, 0);

  // Non-weighted attachment sockets that move 100% natively with Spine / RightHand!
  const rightHandSocket = new THREE.Group();
  rightHandSocket.name = 'RightHandSocket';
  rightHandSocket.position.set(-0.045 * H, -0.135 * H, 0.025 * H);
  rightForeArm.add(rightHandSocket);

  const backSocket = new THREE.Group();
  backSocket.name = 'BackSocket';
  backSocket.position.set(0, 0.04 * H, -0.075 * H);
  spine.add(backSocket);

  hips.add(spine, leftUpperLeg, rightUpperLeg);
  spine.add(head, leftArm, rightArm);
  leftArm.add(leftForeArm);
  rightArm.add(rightForeArm);
  leftUpperLeg.add(leftLowerLeg);
  rightUpperLeg.add(rightLowerLeg);

  const bones = [
    hips, spine, head,
    leftArm, leftForeArm, rightArm, rightForeArm,
    leftUpperLeg, leftLowerLeg, rightUpperLeg, rightLowerLeg
  ];
  const rootGroup = new THREE.Group();
  rootGroup.add(hips);
  rootGroup.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(bones);

  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();
  let primaryMaterial = null;

  model.updateMatrixWorld(true);
  const sourceMeshes = [];
  model.traverse((n) => { if (n.isMesh) sourceMeshes.push(n); });

  for (const srcMesh of sourceMeshes) {
    const srcGeo = srcMesh.geometry;
    const posAttr = srcGeo.attributes.position;
    if (!posAttr) continue;

    // Bake mesh world matrix + canonical height scaling into crisp Float32 buffers
    // (Eliminates KHR_mesh_quantization skinning issues while keeping 100% of UVs & indices intact!)
    const bakeMat = new THREE.Matrix4().multiplyMatrices(normMat, srcMesh.matrixWorld);
    normalMat.getNormalMatrix(bakeMat);

    const vCount = posAttr.count;
    const newPos = new Float32Array(vCount * 3);
    const skinIndices = new Uint16Array(vCount * 4);
    const skinWeights = new Float32Array(vCount * 4);

    const srcNorm = srcGeo.attributes.normal;
    const newNorm = srcNorm ? new Float32Array(vCount * 3) : null;

    for (let i = 0; i < vCount; i++) {
      tmpPos.fromBufferAttribute(posAttr, i).applyMatrix4(bakeMat);
      const x = tmpPos.x;
      const y = tmpPos.y;
      const z = tmpPos.z;
      newPos[i * 3] = x;
      newPos[i * 3 + 1] = y;
      newPos[i * 3 + 2] = z;

      if (srcNorm && newNorm) {
        tmpNorm.fromBufferAttribute(srcNorm, i).applyMatrix3(normalMat).normalize();
        newNorm[i * 3] = tmpNorm.x;
        newNorm[i * 3 + 1] = tmpNorm.y;
        newNorm[i * 3 + 2] = tmpNorm.z;
      }

      // Compute clean, smooth 4-bone anatomical skin weights
      const yn = y / H;
      const absX = Math.abs(x);

      // Arm boundary slopes outward below the shoulder (matches A-pose cleanly, never pinches coat waist!)
      // Lower cutoff 0.35 ensures fingertips (down to yn ~0.41) stay 100% bound to ForeArm with zero spikes!
      const armEdge = (cfg.armLineBase + Math.max(0, (cfg.shoulderY - 0.01) - yn) * cfg.armSlope) * H;
      const armMask = smoothstep(armEdge - 0.015 * H, armEdge + 0.030 * H, absX)
                    * smoothstep(0.35, 0.40, yn)
                    * (1.0 - smoothstep(0.81, 0.86, yn));

      let b0 = 0, b1 = 1, b2 = 0, b3 = 0;
      let w0 = 0, w1 = 0, w2 = 0, w3 = 0;

      if (armMask > 0.01) {
        const isLeft = x >= 0;
        const armBone = isLeft ? 3 : 5;
        const foreBone = isLeft ? 4 : 6;
        // Blend smoothly from upper arm to forearm below elbow height
        const foreBlend = smoothstep(cfg.shoulderY - 0.11, cfg.shoulderY - 0.21, yn);
        const wArm = armMask * (1.0 - foreBlend);
        const wFore = armMask * foreBlend;
        const wTorso = 1.0 - armMask;
        b0 = armBone;  w0 = wArm;
        b1 = foreBone; w1 = wFore;
        b2 = 1;        w2 = wTorso; // Spine
      } else if (yn >= 0.48) {
        // Upper body: Hips -> Spine -> Head
        const headW = smoothstep(0.80, 0.86, yn);
        const spineW = smoothstep(0.49, 0.59, yn) * (1.0 - headW);
        const hipsW = Math.max(0, 1.0 - spineW - headW);
        b0 = 0; w0 = hipsW;
        b1 = 1; w1 = spineW;
        b2 = 2; w2 = headW;
      } else {
        // Lower body: smooth Hips -> UpperLeg -> LowerLeg (Knee) split!
        // Preserves coat silhouette near pelvis while giving authentic knee bend on thighs & shins.
        const legDepth = smoothstep(0.49, 0.36, yn);
        const kneeBlend = smoothstep(0.30, 0.20, yn);
        const leftRatio = smoothstep(-0.028 * H, 0.028 * H, x);
        const wH = 1.0 - legDepth;
        const wL = legDepth * leftRatio;
        const wR = legDepth * (1.0 - leftRatio);

        if (wL >= wR) {
          b0 = 0;  w0 = wH;
          b1 = 7;  w1 = wL * (1.0 - kneeBlend); // LeftUpperLeg
          b2 = 8;  w2 = wL * kneeBlend;         // LeftLowerLeg (Knee)
          b3 = 9;  w3 = wR;                     // Subtle center coat bridge to RightUpperLeg
        } else {
          b0 = 0;  w0 = wH;
          b1 = 9;  w1 = wR * (1.0 - kneeBlend); // RightUpperLeg
          b2 = 10; w2 = wR * kneeBlend;         // RightLowerLeg (Knee)
          b3 = 7;  w3 = wL;                     // Subtle center coat bridge to LeftUpperLeg
        }
      }

      const sum = w0 + w1 + w2 + w3 || 1.0;
      skinIndices[i * 4]     = b0;
      skinIndices[i * 4 + 1] = b1;
      skinIndices[i * 4 + 2] = b2;
      skinIndices[i * 4 + 3] = b3;
      skinWeights[i * 4]     = w0 / sum;
      skinWeights[i * 4 + 1] = w1 / sum;
      skinWeights[i * 4 + 2] = w2 / sum;
      skinWeights[i * 4 + 3] = w3 / sum;
    }

    const skinnedGeo = new THREE.BufferGeometry();
    skinnedGeo.setAttribute('position', new THREE.BufferAttribute(newPos, 3));
    if (newNorm) skinnedGeo.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3));
    if (srcGeo.attributes.uv) skinnedGeo.setAttribute('uv', srcGeo.attributes.uv.clone());
    if (srcGeo.attributes.tangent) skinnedGeo.setAttribute('tangent', srcGeo.attributes.tangent.clone());
    if (srcGeo.index) skinnedGeo.setIndex(srcGeo.index.clone());
    skinnedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    skinnedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    if (!newNorm) skinnedGeo.computeVertexNormals();
    skinnedGeo.computeBoundingSphere();

    const mat = Array.isArray(srcMesh.material)
      ? srcMesh.material.map(m => enhanceNativePbrMaterial(m.clone(), role))
      : enhanceNativePbrMaterial(srcMesh.material.clone(), role);
    if (!primaryMaterial) primaryMaterial = Array.isArray(mat) ? mat[0] : mat;

    const skMesh = new THREE.SkinnedMesh(skinnedGeo, mat);
    skMesh.castShadow = true;
    skMesh.receiveShadow = true;
    skMesh.frustumCulled = false;
    skMesh.bind(skeleton);
    rootGroup.add(skMesh);
  }

  // Natural rest-pose & biomechanical human gait controller usable by BOTH Town World and Boss Arena!
  const baseHipsY = 0.50 * H;
  const relaxZ = cfg.relaxZ;

  function updatePose({
    speed = 0,        // 0 = idle, ~0.55 = jog/walk, 1.0 = sprint
    walkPhase = 0,    // advancing foot-locked gait phase in radians
    time = 0,         // elapsed seconds for breathing / idle micro-motion
    combatReady = false, // true in Boss Arena (raises right arm slightly to hold sword forward!)
    attackType = 'none', // 'none' | 'attack' | 'skill' | 'parry' | 'dodge'
    attackProg = 0,   // 0..1 progress of current combat swing
    turnBank = 0      // subtle -1..+1 banking lean when curving left/right
  } = {}) {
    const moveBlend = Math.max(0, Math.min(1, speed));
    const runBlend = smoothstep(0.48, 0.95, moveBlend);
    const phi = walkPhase;
    const sL = Math.sin(phi);
    const sR = -sL;
    const cL = Math.cos(phi);
    const cR = -cL;
    const breath = Math.sin(time * 2.1) * 0.008;

    // 1. Hips: true human double-bounce gravity (HIGHEST at mid-stance cos(2*phi)=+1, LOWEST at wide stride -1!)
    //    + subtle lateral weight transfer over the supporting foot + natural pelvic yaw
    const gravityBounce = (Math.cos(2.0 * phi) * (0.018 + 0.012 * runBlend) - (0.012 + 0.020 * runBlend)) * H * moveBlend;
    hips.position.y = baseHipsY + gravityBounce;
    hips.position.x = -sL * 0.012 * H * moveBlend;
    hips.rotation.y = -sL * (0.075 + 0.035 * runBlend) * moveBlend;
    hips.rotation.z = sL * 0.018 * moveBlend - turnBank * 0.07 * moveBlend;

    // 2. Spine: natural athletic forward lean + contralateral counter-twist against hips + turn banking
    spine.rotation.x = 0.025 + moveBlend * (0.07 + 0.12 * runBlend) + breath;
    spine.rotation.y = sL * (0.10 + 0.05 * runBlend) * moveBlend;
    spine.rotation.z = -turnBank * 0.06 * moveBlend;

    // 3. Head stays horizon-stabilized & gently alive
    head.rotation.x = -spine.rotation.x * 0.72 + Math.sin(time * 1.35) * 0.02;
    head.rotation.y = -spine.rotation.y * 0.45 + Math.sin(time * 0.7) * 0.05 * (1.0 - moveBlend);
    head.rotation.z = -hips.rotation.z * 0.6;

    // 4. Legs with REAL KNEE FLEXION!
    //    Right-hand rule around +X on downward (-Y) limbs:
    //      rotation.x < 0 => swings FORWARD (+Z)
    //      rotation.x > 0 => swings/bends BACKWARD (-Z)  [Human knees ONLY bend >= 0!]
    const hipSwingAmp = (0.42 + 0.30 * runBlend) * moveBlend;
    const kneeLiftAmp = (0.62 + 0.56 * runBlend) * moveBlend;

    // Gently draw wide A-pose stance legs inward for natural athletic footing
    const stanceNarrow = 0.052;
    leftUpperLeg.rotation.z = -stanceNarrow;
    rightUpperLeg.rotation.z = stanceNarrow;

    // Left thigh & knee
    leftUpperLeg.rotation.x = -(sL * hipSwingAmp + 0.04 * moveBlend);
    const leftSwingKnee = Math.max(0, Math.cos(phi - 0.38)) * kneeLiftAmp;
    const leftImpactKnee = Math.max(0, Math.sin(phi - 0.48)) * 0.16 * moveBlend;
    leftLowerLeg.rotation.x = leftSwingKnee + leftImpactKnee + 0.04 * moveBlend;

    // Right thigh & knee (180 degrees out of phase)
    rightUpperLeg.rotation.x = -(sR * hipSwingAmp + 0.04 * moveBlend);
    const rightSwingKnee = Math.max(0, Math.cos(phi + Math.PI - 0.38)) * kneeLiftAmp;
    const rightImpactKnee = Math.max(0, Math.sin(phi + Math.PI - 0.48)) * 0.16 * moveBlend;
    rightLowerLeg.rotation.x = rightSwingKnee + rightImpactKnee + 0.04 * moveBlend;

    // 5. Arms: relaxed out of A-pose & contralateral sagittal swing (Right arm forward when Left leg forward!)
    const armSwingAmp = (0.34 + 0.34 * runBlend) * moveBlend;
    leftArm.rotation.z = -relaxZ - 0.03 * moveBlend;
    leftArm.rotation.x = sL * armSwingAmp + (combatReady ? -0.18 : 0.02);
    leftArm.rotation.y = 0;
    leftForeArm.rotation.x = -(0.14 + moveBlend * (0.22 + 0.36 * runBlend) + Math.max(0, -sL) * (0.22 + 0.24 * runBlend));
    leftForeArm.rotation.z = 0.05;

    // Right arm: natural contralateral swing in Town, or combat-ready / full-arm sword slash in Boss Arena!
    if (attackType === 'attack' || attackType === 'skill') {
      const p = Math.max(0, Math.min(1, attackProg));
      const swing = Math.sin(p * Math.PI);
      const slashArc = -1.95 + p * 2.15;
      spine.rotation.y += (0.32 - p * 0.72) * (attackType === 'skill' ? 1.25 : 0.85);
      spine.rotation.x += 0.14 * swing;
      rightArm.rotation.z = relaxZ * 0.25 + swing * 0.22;
      rightArm.rotation.x = slashArc;
      rightArm.rotation.y = -0.35 + p * 0.78;
      rightForeArm.rotation.x = -0.34;
      rightForeArm.rotation.z = -0.10;
    } else if (attackType === 'parry') {
      spine.rotation.y -= 0.22;
      rightArm.rotation.z = relaxZ * 0.22;
      rightArm.rotation.x = -0.78;
      rightArm.rotation.y = 0.58;
      rightForeArm.rotation.x = -0.65;
      rightForeArm.rotation.z = -0.22;
    } else if (combatReady) {
      rightArm.rotation.z = relaxZ * 0.72;
      rightArm.rotation.x = -0.26 + sR * 0.20 * moveBlend;
      rightArm.rotation.y = 0.10;
      rightForeArm.rotation.x = -0.32;
      rightForeArm.rotation.z = -0.06;
    } else {
      rightArm.rotation.z = relaxZ + 0.03 * moveBlend;
      rightArm.rotation.x = sR * armSwingAmp + 0.02;
      rightArm.rotation.y = 0;
      rightForeArm.rotation.x = -(0.14 + moveBlend * (0.22 + 0.36 * runBlend) + Math.max(0, -sR) * (0.22 + 0.24 * runBlend));
      rightForeArm.rotation.z = -0.05;
    }
  }

  // Apply relaxed natural idle pose immediately on frame 0!
  updatePose({ speed: 0, walkPhase: 0, time: 0, combatReady: false });

  return {
    group: rootGroup,
    material: primaryMaterial,
    skeleton,
    bones: {
      hips, spine, head,
      leftArm, leftForeArm, rightArm, rightForeArm,
      leftLeg: leftUpperLeg, rightLeg: rightUpperLeg,
      leftUpperLeg, leftLowerLeg, rightUpperLeg, rightLowerLeg
    },
    rightHandSocket,
    backSocket,
    updatePose
  };
}

/**
 * Loads a Meshopt 360° PBR .glb model, enhances its native PBR textures,
 * automatically upgrades unrigged A-pose humanoid characters into real GPU 9-bone
 * SkinnedMeshes (so they relax arms, walk/run naturally, and swing swords cleanly),
 * scales precisely to targetHeight, and grounds min.y = 0.
 */
export async function loadSmartGlb(filename, { targetHeight = 1.72, role = 'player', centerOrigin = false, enableAutoRig = true } = {}) {
  const enabled = await getEnabledModelSet();
  if (!enabled.has(filename)) return null;

  const loader = getSmartGltfLoader();
  const cfg = ROLE_TUNE[role] || ROLE_TUNE.player;

  return new Promise((resolve) => {
    const modelUrl = new URL(`${filename}?v=${ASSET_VER}`, MODELS_BASE_URL).href;
    loader.load(
      modelUrl,
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        let hasNativeSkin = false;
        let nativeRightHandBone = null;
        model.traverse((n) => {
          if (n.isSkinnedMesh) hasNativeSkin = true;
          if (n.isBone && !nativeRightHandBone && /righthand|hand_r|r_hand|mixamorigrighthand/i.test(n.name)) {
            nativeRightHandBone = n;
          }
        });

        // If this is an unrigged A-pose humanoid character, convert into a real 9-bone GPU SkinnedMesh!
        if (!hasNativeSkin && cfg.autoRig && enableAutoRig) {
          const rigged = buildAutoSkinnedHumanoid(model, box, size, center, targetHeight, role);
          resolve({
            group: rigged.group,
            model: rigged.group,
            material: rigged.material,
            animations: gltf.animations || [],
            hasSkin: true,
            isProceduralRig: true,
            bones: rigged.bones,
            rightHandBone: rigged.rightHandSocket,
            backSocket: rigged.backSocket,
            updatePose: rigged.updatePose,
            aspect: size.x / Math.max(0.001, size.y)
          });
          return;
        }

        // Otherwise (weapons or already externally rigged .glb): preserve native hierarchy & enhance PBR
        let primaryMaterial = null;
        model.traverse((n) => {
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
          hasSkin: hasNativeSkin,
          isProceduralRig: false,
          rightHandBone: nativeRightHandBone,
          backSocket: null,
          updatePose: null,
          aspect: size.x / Math.max(0.001, size.y)
        });
      },
      undefined,
      () => resolve(null)
    );
  });
}
