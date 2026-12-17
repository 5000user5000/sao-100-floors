/**
 * SAO 100 Floors — Shared Weapon Grip Profiles, Scabbards & Bone Socket Helpers
 *
 * Calibrated against the 46-bone Kirito armature (player-run.glb) and 11-bone
 * procedural fallback (player_swordsman.glb). Compensates for per-asset
 * crossguard axis differences (X-wide vs Z-wide) so every blade aligns cleanly
 * inside Kirito's curled palm and X-cross back scabbards.
 */

import * as THREE from 'three';

const FLOOR_001_MODELS = new URL('../../demos/floor-001/models/', import.meta.url);
const SHARED_WEAPONS = new URL('../models/weapons/', import.meta.url);

export const WEAPON_PRESETS = Object.freeze({
  straight_sword: {
    id: 'straight_sword',
    label: '新手單手直劍 (Starter Straight Sword)',
    url: new URL('weapon_straight_sword.glb', FLOOR_001_MODELS).href,
    role: 'weapon_sword',
    targetLength: 1.18,
    gripRatio: 0.115,
    crossguardYaw: Math.PI * 0.5, // X-wide crossguard -> align parallel to palm
    sheathColor: 0x16181f,
    trimColor: 0xc8d0dc,
    trailHex: 0x63edff,
  },
  elucidator: {
    id: 'elucidator',
    label: '闡釋者 (Elucidator Style)',
    url: new URL('weapon_elucidator_obsidian_sword.glb', SHARED_WEAPONS).href,
    role: 'weapon_sword',
    targetLength: 1.18,
    gripRatio: 0.14,
    crossguardYaw: 0, // Z-wide crossguard natively matches palm plane
    sheathColor: 0x12141a,
    trimColor: 0x9aa3b2,
    trailHex: 0x7dd3fc,
  },
  dark_repulser: {
    id: 'dark_repulser',
    label: '逐暗者 (Dark Repulser Style)',
    url: new URL('weapon_dark_repulser_dragon_sword.glb', SHARED_WEAPONS).href,
    role: 'weapon_sword',
    targetLength: 1.20,
    gripRatio: 0.12,
    crossguardYaw: 0, // Z-wide crossguard natively matches palm plane
    sheathColor: 0x1f3a40,
    trimColor: 0xc7e5eb,
    trailHex: 0x34e0a1,
  },
  rapier: {
    id: 'rapier',
    label: '精鋼細劍 (Fine Steel Rapier)',
    url: new URL('weapon_rapier.glb', FLOOR_001_MODELS).href,
    role: 'weapon_rapier',
    targetLength: 1.22,
    gripRatio: 0.10,
    crossguardYaw: Math.PI * 0.5,
    sheathColor: 0x262934,
    trimColor: 0xd8dee9,
    trailHex: 0xffb8cc,
  },
  lambent_light: {
    id: 'lambent_light',
    label: '閃爍之光 (Lambent Light Style)',
    url: new URL('weapon_lambent_light_rapier.glb', SHARED_WEAPONS).href,
    role: 'weapon_rapier',
    targetLength: 1.22,
    gripRatio: 0.11,
    crossguardYaw: Math.PI * 0.5,
    sheathColor: 0xe6e0d4,
    trimColor: 0xaad8ff,
    trailHex: 0xff9ec7,
  },
  crimson_katana: {
    id: 'crimson_katana',
    label: '緋紅打刀 (Klein Crimson Katana)',
    url: new URL('weapon_klein_crimson_katana.glb', SHARED_WEAPONS).href,
    role: 'weapon_sword',
    style: 'katana',
    targetLength: 1.24,
    gripRatio: 0.14,
    crossguardYaw: 0,
    sheathColor: 0x5c1118,
    trimColor: 0xd8b878,
    trailHex: 0xff7b63,
  },
  battleaxe: {
    id: 'battleaxe',
    label: '艾基爾重戰斧 (Agil Heavy Battleaxe)',
    url: new URL('weapon_agil_heavy_battleaxe.glb', SHARED_WEAPONS).href,
    role: 'weapon_axe',
    style: 'axe',
    targetLength: 1.56,
    gripRatio: 0.34,
    gripOffsetX: 0.0,
    gripOffsetZ: 0.0781, // Compensate heavy overhanging axe head so wooden pole centerline sits at palm (0,0)
    crossguardYaw: 0,
    sheathColor: 0x3b2c20,
    trimColor: 0xc2b296,
    trailHex: 0xf97316,
  },
  paladin_shield: {
    id: 'paladin_shield',
    label: '聖騎士大盾 (Liberator Paladin Shield)',
    url: new URL('weapon_liberator_paladin_shield.glb', SHARED_WEAPONS).href,
    role: 'weapon_shield',
    style: 'shield',
    mountPoint: 'leftForeArm',
    targetLength: 0.74,
    gripRatio: 0.45,
    crossguardYaw: 0,
    sheathColor: 0x1e293b,
    trimColor: 0xe2e8f0,
    trailHex: 0x93c5fd,
  },
  polyhedron_crystal: {
    id: 'polyhedron_crystal',
    label: '多面體回復／轉移結晶 (Polyhedron Crystal)',
    url: new URL('../props/prop_polyhedron_crystal.glb', SHARED_WEAPONS).href,
    role: 'weapon_sword',
    style: 'crystal',
    targetLength: 0.15,
    gripRatio: 0.45,
    crossguardYaw: 0,
    sheathColor: 0x164e63,
    trimColor: 0x67e8f9,
    trailHex: 0x38bdf8,
  },
});

export function getWeaponPreset(presetKeyOrObj = 'straight_sword') {
  if (presetKeyOrObj && typeof presetKeyOrObj === 'object') {
    return { ...WEAPON_PRESETS.straight_sword, ...presetKeyOrObj };
  }
  const key = String(presetKeyOrObj || 'straight_sword');
  if (key === 'anneal_blade') return WEAPON_PRESETS.straight_sword;
  if (key === 'liberator') return WEAPON_PRESETS.paladin_shield;
  if (key === 'crystal') return WEAPON_PRESETS.polyhedron_crystal;
  return WEAPON_PRESETS[key] || WEAPON_PRESETS.straight_sword;
}

/**
 * Resolve right/left hand & chest/spine bones across both 46-bone (`HandR`/`Hand.R`)
 * and 11-bone procedural (`RightHandSocket`) rigs.
 */
export function findAvatarBones(root) {
  const byName = new Map();
  root.traverse((obj) => {
    if (obj.name && !byName.has(obj.name)) byName.set(obj.name, obj);
  });
  const pick = (...names) => {
    for (const n of names) {
      if (byName.has(n)) return byName.get(n);
    }
    return null;
  };
  const findRe = (re) => {
    let hit = null;
    root.traverse((o) => {
      if (!hit && o.isBone && o.name && re.test(o.name)) hit = o;
    });
    return hit;
  };

  const rightHand = pick('RightHandSocket', 'HandR', 'Hand.R', 'RightHand')
    || findRe(/right.*hand|hand.*right|righthand|hand\.?r$|r_?hand/i);
  const leftHand = pick('LeftHandSocket', 'HandL', 'Hand.L', 'LeftHand')
    || findRe(/left.*hand|hand.*left|lefthand|hand\.?l$|l_?hand/i);
  const leftForeArm = pick('LeftForeArmSocket', 'ForearmL', 'Forearm.L', 'LeftForeArm')
    || findRe(/leftforearm|forearm\.?l$|lowerarm\.?l$/i);
  const chest = pick('Chest', 'Spine', 'BackSocket');
  const spine = pick('Spine', 'Chest');
  const pelvis = pick('Pelvis', 'Hips');

  return {
    byName,
    rightHand,
    leftHand,
    leftForeArm,
    chest,
    spine,
    pelvis,
    is46Bone: byName.has('HandR') || byName.has('Hand.R') || byName.has('Back1L') || byName.has('Back1.L'),
  };
}

/**
 * Calibrated palm-center sockets inside HandR / HandL (46-bone) or RightHandSocket / LeftHandSocket (11-bone).
 * In socket space: (0,0,0) = center of curled palm, +Y = blade tip direction, +Z = cutting edge / forward.
 */
export function ensureAvatarSockets(root, targetHeight = 1.74, prebuiltSockets = {}) {
  const bones = findAvatarBones(root);
  const scale = targetHeight / 1.74;

  // 1. Right Hand Palm Socket
  let rightHandSocket = prebuiltSockets.rightHandSocket || null;
  if (!rightHandSocket && bones.rightHand) {
    rightHandSocket = new THREE.Group();
    rightHandSocket.name = 'KiritoRightPalmSocket';
    if (bones.is46Bone) {
      // Exact Blender-calibrated Hand.R -> palm center + (+Y blade tip)
      // Palm center offset from Hand.R head in Hand.R bone-local meters:
      const qHandToPalm = new THREE.Quaternion(0.128, -0.9193, 0.2978, 0.2234); // (x,y,z,w) wait: Blender printed (w,x,y,z)=[0.128,-0.9193,0.2978,0.2234]
      // Construct THREE.Quaternion(x, y, z, w) from Blender (w, x, y, z) * Rx(+90 deg) so +Y_three = +Z_blender!
      const qBlender = new THREE.Quaternion(-0.9193, 0.2978, 0.2234, 0.128).normalize();
      const qYtoZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI * 0.5);
      rightHandSocket.quaternion.copy(qBlender).multiply(qYtoZ);
      // Place at palm grip center (no weapon gripOffset yet — mountWeapon shifts along -Y by gripOffset)
      rightHandSocket.position.set(0.016, 0.036, 0.010);
    } else if (bones.rightHand.name === 'RightHandSocket') {
      rightHandSocket.position.set(0.0, 0.0, 0.0);
      rightHandSocket.rotation.set(Math.PI * 0.44, 0, 0.10);
    }
    bones.rightHand.add(rightHandSocket);
  }

  // 2. Left Hand Palm Socket (used in Dual Blades mode!)
  let leftHandSocket = prebuiltSockets.leftHandSocket || null;
  if (!leftHandSocket && bones.leftHand) {
    leftHandSocket = new THREE.Group();
    leftHandSocket.name = 'KiritoLeftPalmSocket';
    if (bones.is46Bone) {
      // Mirror of Hand.R: Blender (w,x,y,z)=[0.2234, -0.2978, 0.9193, 0.128]
      const qBlenderL = new THREE.Quaternion(-0.2978, 0.9193, 0.128, 0.2234).normalize();
      const qYtoZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI * 0.5);
      leftHandSocket.quaternion.copy(qBlenderL).multiply(qYtoZ);
      leftHandSocket.position.set(-0.016, 0.036, 0.010);
    } else if (bones.leftHand.name === 'LeftHandSocket') {
      leftHandSocket.position.set(0.0, 0.0, 0.0);
      leftHandSocket.rotation.set(Math.PI * 0.44, 0, -0.10);
    } else {
      leftHandSocket.position.set(0.045 * targetHeight, -0.135 * targetHeight, 0.025 * targetHeight);
      leftHandSocket.rotation.set(Math.PI * 0.44, 0, -0.10);
    }
    bones.leftHand.add(leftHandSocket);
  }

  // 2.5 Left Forearm Shield Socket (for Liberator Paladin Shield mounted flush along Left Outer Forearm!)
  let leftForeArmSocket = prebuiltSockets.leftForeArmSocket || null;
  if (!leftForeArmSocket && bones.leftForeArm) {
    leftForeArmSocket = new THREE.Group();
    leftForeArmSocket.name = 'KiritoLeftForeArmSocket';
    root.updateMatrixWorld(true);
    if (bones.is46Bone) {
      // Calibrated from Blender ShieldGuard pose so +Y shield top stands upright and +Z faces outward-forward ahead of chest/shoulder!
      const foreInv = bones.leftForeArm.matrixWorld.clone().invert();
      const rotOnly = new THREE.Matrix3().setFromMatrix4(foreInv);
      const localTop = new THREE.Vector3(0.0931, 0.8293, 0.5511).normalize().applyMatrix3(rotOnly).normalize();
      const localFace = new THREE.Vector3(0.9101, -0.2954, 0.2908).normalize().applyMatrix3(rotOnly).normalize();
      const localX = new THREE.Vector3().crossVectors(localTop, localFace).normalize();
      const localY = new THREE.Vector3().crossVectors(localFace, localX).normalize();
      const m = new THREE.Matrix4().makeBasis(localX, localY, localFace);
      leftForeArmSocket.quaternion.setFromRotationMatrix(m);
      leftForeArmSocket.position.copy(localFace.clone().multiplyScalar(0.095)).add(new THREE.Vector3(0, 0.145, 0));
    } else if (bones.leftForeArm.name === 'LeftForeArmSocket') {
      leftForeArmSocket.position.set(0, 0, 0);
      leftForeArmSocket.rotation.set(0, Math.PI * 0.5, 0);
    } else {
      leftForeArmSocket.position.set(0.04, 0.08, 0.02);
      leftForeArmSocket.rotation.set(0, Math.PI * 0.5, 0);
    }
    bones.leftForeArm.add(leftForeArmSocket);
  }

  // 3. Back Scabbard Sockets (Single / Right-shoulder primary & Left-shoulder secondary X-cross)
  let backSocketRight = prebuiltSockets.backSocket || null;
  if (!backSocketRight && (bones.chest || bones.spine)) {
    const parent = bones.chest || bones.spine;
    backSocketRight = new THREE.Group();
    backSocketRight.name = 'KiritoBackSocketR';
    if (bones.is46Bone) {
      // Chest bone in 46-bone rig is in local meter space (unscaled mesh coords ~1.665m -> scaled to targetHeight)
      backSocketRight.position.set(-0.18 * scale, 0.18 * scale, -0.115 * scale);
      backSocketRight.rotation.set(0.06, 0.08, -2.62);
    } else {
      backSocketRight.position.set(-0.20, 0.34, -0.055);
      backSocketRight.rotation.set(0.06, 0.08, -2.62);
    }
    parent.add(backSocketRight);
  }

  let backSocketLeft = null;
  if (bones.chest || bones.spine) {
    const parent = bones.chest || bones.spine;
    backSocketLeft = new THREE.Group();
    backSocketLeft.name = 'KiritoBackSocketL';
    if (bones.is46Bone) {
      backSocketLeft.position.set(0.18 * scale, 0.18 * scale, -0.132 * scale);
      backSocketLeft.rotation.set(0.08, -0.08, 2.62);
    } else {
      backSocketLeft.position.set(0.20, 0.34, -0.072);
      backSocketLeft.rotation.set(0.08, -0.08, 2.62);
    }
    parent.add(backSocketLeft);
  }

  return {
    bones,
    rightHandSocket,
    leftHandSocket,
    leftForeArmSocket,
    backSocketRight,
    backSocketLeft,
  };
}

/**
 * Wrap a loaded weapon model (scaled with min.y = 0, tip at +targetLength) in an
 * aligned grip container so attaching to a hand socket places the leather hilt
 * directly inside the palm.
 */
export function buildAlignedWeaponAssembly(weaponGroup, presetKey = 'straight_sword') {
  const spec = getWeaponPreset(presetKey);
  const holder = new THREE.Group();
  holder.name = `WeaponHolder_${spec.id}`;

  const aligned = new THREE.Group();
  aligned.rotation.y = spec.crossguardYaw;
  const gripY = spec.targetLength * spec.gripRatio;
  const ox = (spec.gripOffsetX || 0) * spec.targetLength;
  const oz = (spec.gripOffsetZ || 0) * spec.targetLength;
  weaponGroup.position.set(ox, -gripY, oz);
  aligned.add(weaponGroup);
  holder.add(aligned);

  const bladeBase = new THREE.Object3D();
  bladeBase.position.set(ox, spec.targetLength * 0.22 - gripY, oz);
  const bladeTip = new THREE.Object3D();
  bladeTip.position.set(ox, spec.targetLength - gripY, oz);
  holder.add(bladeBase, bladeTip);

  return { group: holder, assembly: holder, bladeBase, bladeTip, spec, gripY };
}

/**
 * Build a sleek leather-and-silver SAO scabbard sheath aligned with buildAlignedWeaponAssembly.
 */
export function buildScabbardMesh(presetKey = 'straight_sword') {
  const spec = getWeaponPreset(presetKey);
  const group = new THREE.Group();
  group.name = `Scabbard_${spec.id}`;

  const leatherMat = new THREE.MeshStandardMaterial({
    color: spec.sheathColor,
    roughness: 0.56,
    metalness: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trimColor,
    roughness: 0.24,
    metalness: 0.88,
  });

  const sheathLen = spec.targetLength * 0.82;
  // Crossguard starts just above the grip (grip is shifted to y=0 inside WeaponHolder)
  const mouthY = spec.targetLength * 0.065;

  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.021, sheathLen, 10), leatherMat);
  sheath.scale.set(1.25, 1.0, 0.50);
  sheath.position.y = mouthY + sheathLen * 0.5;
  sheath.castShadow = true;

  const locket = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.033, 0.065, 10), trimMat);
  locket.scale.set(1.28, 1.0, 0.54);
  locket.position.y = mouthY + 0.025;

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.030, 0.042, 10), trimMat);
  band.scale.set(1.30, 1.0, 0.56);
  band.position.y = mouthY + sheathLen * 0.42;

  const chape = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.10, 10), trimMat);
  chape.scale.set(1.20, 1.0, 0.50);
  chape.position.y = mouthY + sheathLen + 0.04;

  group.add(sheath, locket, band, chape);
  return group;
}
