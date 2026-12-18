/**
 * Unified Multi-Form Cross-Floor Kirito & Humanoid Avatar Runtime (v2.0.0)
 *
 * Cross-floor standards alignment:
 * - Issue #326: Uses shared URL loader `../models/rig-loader.js` with static bounds & frustumCulled=true (no Floor-1 lock-in).
 * - PR #384: Full 46-bone native <-> VRM profile + HandR/HandL/ForearmL/BackR/L sockets.
 * - PR #385: `dispatchAction()` supports RFC-0004 Action IDs & `Set<clipId>` outfit fallback.
 * - PR #406: `createClipCueClock` drives hitstop `freezeFrames`, `holdFrame`, and `active/hit/recovery` cues.
 */

import * as THREE from 'three';
import {
  getSmartGltfLoader,
  enhanceNativePbrMaterial,
  loadModelFromUrl,
  autoRigFromUrl,
  SAO_RIG_SPEC
} from '../models/rig-loader.js';
import {
  WEAPON_PRESETS,
  getWeaponPreset,
  ensureAvatarSockets,
  buildAlignedWeaponAssembly,
  buildScabbardMesh
} from './weapon-profiles.js';
import { FALLBACK_DURATIONS, applyFallbackPose } from './pose-fallback.js';
import {
  AVATAR_SYSTEM_VERSION,
  AVATAR_PACKAGE_ID,
  ACAL_BONE_PROFILE,
  ACAL_ID_TO_CLIP,
  CLIP_TO_ACAL_ID,
  CLIP_CUE_DATA,
  resolveClipAlias,
  visualChoice,
  createClipCueClock
} from './acal-compat.js';

export {
  WEAPON_PRESETS,
  getWeaponPreset,
  loadModelFromUrl,
  autoRigFromUrl,
  SAO_RIG_SPEC,
  AVATAR_SYSTEM_VERSION,
  AVATAR_PACKAGE_ID,
  ACAL_BONE_PROFILE,
  ACAL_ID_TO_CLIP,
  CLIP_TO_ACAL_ID,
  CLIP_CUE_DATA,
  visualChoice,
  createClipCueClock
};

const AVATAR_ASSET_VER = '3';

export const CLIP_CATALOG = Object.freeze({
  locomotion: [
    'Idle', 'WalkStart', 'Walk', 'Run', 'Sprint', 'StopBrake',
    'WalkBackward', 'StrafeLeft', 'StrafeRight', 'Jump', 'Wade',
    'ClimbUp', 'FallLoop', 'LandHard'
  ],
  combat: [
    'DrawSword', 'SheatheSword', 'CombatIdle',
    'Slash1', 'Slash2', 'Slash3',
    'SkillCharge', 'SkillHorizontal', 'SkillSlant', 'SkillVertical', 'SkillThrust', 'SkillPostStiffness',
    'Parry', 'ParryDeflect', 'DodgeStep', 'DodgeForward', 'DodgeBackstep', 'DodgeLeft', 'DodgeRight', 'DodgeRoll',
    'HitStagger', 'SwitchCall'
  ],
  styles: ['RapierFlurry', 'IaidoSlash', 'AxeHeavyCleave', 'ShieldGuard', 'ShieldBash'],
  dual: ['DualDraw', 'DualSheathe', 'DualIdle', 'DualSlash', 'DualParry', 'StarburstStream'],
  survival: ['UseCrystal', 'DrinkPotion', 'StatusParalysis', 'LowHpKneel', 'KnockdownGetup'],
  emotes: [
    'SitBench', 'SitGround', 'LeanWall', 'LeanRail', 'ArmsCrossed',
    'TalkPoint', 'Wave', 'KneelInspect', 'Victory',
    'OpenSystemMenu', 'HandoverItem', 'BlacksmithHammer', 'InspectChestOpen',
    'BrowseNoticeBoard', 'GrassNap', 'FishCastReel', 'EatSnack', 'CheerApplaud', 'ShiverCold'
  ]
});

export const ONE_SHOT_CLIPS = new Set([
  'WalkStart', 'StopBrake', 'LandHard',
  'DrawSword', 'SheatheSword', 'Slash1', 'Slash2', 'Slash3',
  'SkillHorizontal', 'SkillSlant', 'SkillVertical', 'SkillThrust', 'SkillPostStiffness',
  'ParryDeflect', 'DodgeStep', 'DodgeForward', 'DodgeBackstep', 'DodgeLeft', 'DodgeRight', 'DodgeRoll',
  'HitStagger', 'SwitchCall',
  'RapierFlurry', 'IaidoSlash', 'AxeHeavyCleave', 'ShieldBash',
  'DualDraw', 'DualSheathe', 'DualSlash', 'StarburstStream',
  'UseCrystal', 'DrinkPotion', 'KnockdownGetup',
  'HandoverItem', 'InspectChestOpen', 'EatSnack', 'CheerApplaud', 'Victory'
]);

const BARE_HAND_CLIPS = new Set([
  'DrinkPotion', 'UseCrystal', 'ClimbUp', 'KnockdownGetup',
  'SitBench', 'SitGround', 'LeanWall', 'LeanRail', 'ArmsCrossed',
  'TalkPoint', 'Wave', 'KneelInspect', 'OpenSystemMenu', 'HandoverItem',
  'BlacksmithHammer', 'InspectChestOpen', 'BrowseNoticeBoard', 'GrassNap',
  'FishCastReel', 'EatSnack', 'CheerApplaud', 'ShiverCold'
]);

const HIDE_FOREARM_SHIELD_CLIPS = new Set([
  'AxeHeavyCleave', 'ClimbUp', 'KnockdownGetup', 'LowHpKneel',
  'SitBench', 'SitGround', 'LeanWall', 'LeanRail', 'ArmsCrossed',
  'KneelInspect', 'OpenSystemMenu', 'HandoverItem', 'BlacksmithHammer',
  'InspectChestOpen', 'BrowseNoticeBoard', 'GrassNap', 'FishCastReel',
  'EatSnack', 'CheerApplaud', 'ShiverCold'
]);

const SINGLE_RIGHT_CLIPS = new Set([
  'DrawSword', 'SheatheSword', 'Slash3', 'SkillVertical',
  'RapierFlurry', 'IaidoSlash', 'AxeHeavyCleave', 'LowHpKneel',
  'SwitchCall', 'Victory'
]);

const DUAL_ONLY_CLIPS = new Set([
  'DualDraw', 'DualSheathe', 'DualIdle', 'DualSlash', 'DualParry', 'StarburstStream'
]);

const SHIELD_CLIPS = new Set(['ShieldGuard', 'ShieldBash']);

// Clips where supine/wall-flush posture would drive slung back scabbards through floor/wall geometry:
const HIDE_BACK_SCABBARDS_CLIPS = new Set(['GrassNap', 'KnockdownGetup', 'LeanWall']);

const DEFAULT_PLAYER_URL = new URL('../../demos/floor-001/models/player-run.glb', import.meta.url).href;
const DEFAULT_FALLBACK_URL = new URL('../../demos/floor-001/models/player_swordsman.glb', import.meta.url).href;
const DEFAULT_ANIMS_URL = new URL('./kirito-anims.glb', import.meta.url).href;
const DEFAULT_WEAPONS_DIR = new URL('../models/weapons/', import.meta.url).href;

function loadRawGltf(url) {
  const loader = getSmartGltfLoader();
  return new Promise((resolve) => {
    loader.load(url, (gltf) => resolve(gltf), undefined, () => resolve(null));
  });
}

function normalizeAndWrapModel(model, targetHeight, role, centerOrigin = false, frustumCulled = true) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let hasNativeSkin = false;
  let primaryMaterial = null;
  model.traverse((n) => {
    if (n.isSkinnedMesh) {
      hasNativeSkin = true;
      n.frustumCulled = frustumCulled;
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
  const scaleFactor = size.y > 0.001 ? targetHeight / size.y : 1.0;
  if (size.y > 0.001) {
    model.scale.setScalar(scaleFactor);
    model.position.x = -center.x * scaleFactor;
    model.position.z = -center.z * scaleFactor;
    model.position.y = centerOrigin ? -center.y * scaleFactor : -box.min.y * scaleFactor;
  }
  wrapper.add(model);
  return { wrapper, model, primaryMaterial, hasNativeSkin, scaleFactor, box, size };
}

function normalizeWeaponModel(rawScene, targetLength, role = 'weapon_sword') {
  rawScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  rawScene.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      for (const m of mats) {
        if (m) enhanceNativePbrMaterial(m, role);
      }
    }
  });

  const normGroup = new THREE.Group();
  if (size.y > 0.001) {
    const s = targetLength / size.y;
    rawScene.scale.setScalar(s);
    rawScene.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  }
  normGroup.add(rawScene);
  return normGroup;
}

async function loadWeaponMesh(preset) {
  const fullUrl = preset.url
    ? `${preset.url}?v=${AVATAR_ASSET_VER}`
    : new URL(`${preset.filename || 'weapon_straight_sword.glb'}?v=${AVATAR_ASSET_VER}`, DEFAULT_WEAPONS_DIR).href;
  const gltf = await loadRawGltf(fullUrl);
  const targetLen = preset.targetLength || 1.18;
  const role = preset.role || 'weapon_sword';
  if (!gltf?.scene) return null;
  return normalizeWeaponModel(gltf.scene, targetLen, role);
}

export async function loadKiritoAvatar({
  targetHeight = SAO_RIG_SPEC.playerHeightM,
  role = 'player',
  form = 'relaxed',
  weaponPreset = 'elucidator',
  offhandPreset = 'dark_repulser',
  enableFallback = true,
  forceFallback = false,
  frustumCulled = true,
  playerUrl = `${DEFAULT_PLAYER_URL}?v=${AVATAR_ASSET_VER}`,
  animsUrl = `${DEFAULT_ANIMS_URL}?v=${AVATAR_ASSET_VER}`,
  fallbackUrl = DEFAULT_FALLBACK_URL,
  availableClips = null
} = {}) {
  const gltf = forceFallback ? null : await loadRawGltf(playerUrl);
  const animsGltf = forceFallback ? null : await loadRawGltf(animsUrl);

  let rigMode = '46-bone';
  let group;
  let model;
  let material = null;
  let fallbackRig = null;
  let animations = [];
  let mixer = null;

  if (gltf?.scene) {
    const wrapped = normalizeAndWrapModel(gltf.scene, targetHeight, role, false, frustumCulled);
    if (wrapped.hasNativeSkin) {
      group = wrapped.wrapper;
      model = wrapped.model;
      material = wrapped.primaryMaterial;
      animations = [...(gltf.animations || [])];
      if (animsGltf?.animations?.length) {
        const existingNames = new Set(animations.map((a) => a.name));
        for (const clip of animsGltf.animations) {
          if (!existingNames.has(clip.name)) {
            animations.push(clip);
            existingNames.add(clip.name);
          }
        }
      }
      mixer = new THREE.AnimationMixer(model);
    }
  }

  if (!mixer) {
    if (!enableFallback) return null;
    rigMode = '11-bone-fallback';
    fallbackRig = await loadModelFromUrl(fallbackUrl, {
      targetHeight,
      role,
      enableAutoRig: true,
      frustumCulled
    });
    if (!fallbackRig) return null;
    group = fallbackRig.group;
    model = fallbackRig.model;
    material = fallbackRig.material;
  }

  const rootTarget = model || group;
  const sockets = ensureAvatarSockets(rootTarget, targetHeight, {
    rightHandSocket: null,
    leftHandSocket: null,
    leftForeArmSocket: null,
    backSocket: null
  });

  const rightHandBone = sockets.rightHandSocket || sockets.bones.rightHand;
  const leftHandBone = sockets.leftHandSocket || sockets.bones.leftHand;
  const leftForeArmBone = sockets.leftForeArmSocket || sockets.bones.leftForeArm;
  const backSocket = sockets.backSocketRight;

  const actions = new Map();
  const clipByName = new Map();
  if (mixer) {
    for (const clip of animations) {
      clipByName.set(clip.name, clip);
      actions.set(clip.name, mixer.clipAction(clip));
    }
  }

  const state = {
    form: form === 'dual' || form === 'combat' ? form : 'relaxed',
    activeEmote: null,
    activeAction: null,
    activeActionTime: 0,
    activeActionDuration: 0,
    activeActionFadeOut: 0.14,
    activeActionComplete: null,
    activeActionOnCue: null,
    activeActionClock: null,
    activeActionLoop: false,
    swapTriggered: false,
    pendingDrawTarget: null,
    crystalActive: false,
    potionActive: false,
    holsteredForAction: false,
    speed: 0,
    walkPhase: 0,
    time: 0,
    wade: false,
    grounded: true,
    turnBank: 0,
    locoClip: 'Idle',
    prevFallbackClip: 'Idle',
    fallbackBlend: 1,
    availableSet: availableClips ? new Set(availableClips) : null
  };

  const coatBackBones = [];
  if (rigMode === '46-bone') {
    for (const n of ['Back1L', 'Back2L', 'Back3L', 'Back1R', 'Back2R', 'Back3R']) {
      const b = sockets.bones.byName.get(n);
      if (b) coatBackBones.push(b);
    }
  }

  const slots = {
    right: { preset: null, assembly: null, scabbard: null, inHand: state.form !== 'relaxed', bladeBase: null, bladeTip: null },
    left:  { preset: null, assembly: null, scabbard: null, inHand: state.form === 'dual', bladeBase: null, bladeTip: null }
  };

  // Lazy-loaded Crystal & synchronous SAO Healing Potion props for UseCrystal / DrinkPotion
  let crystalPropGroup = null;
  let crystalLoadPromise = null;
  async function setCrystalVisible(show) {
    state.crystalActive = !!show;
    if (show && !crystalPropGroup && !crystalLoadPromise && sockets.rightHandSocket) {
      const preset = getWeaponPreset('polyhedron_crystal');
      crystalLoadPromise = loadWeaponMesh(preset).then((mesh) => {
        if (mesh) {
          const { group: holder } = buildAlignedWeaponAssembly(mesh, preset);
          crystalPropGroup = holder;
          crystalPropGroup.position.set(0, 0.02, 0.015);
          sockets.rightHandSocket.add(crystalPropGroup);
          crystalPropGroup.visible = state.crystalActive;
        }
      });
    }
    if (crystalPropGroup) crystalPropGroup.visible = state.crystalActive;
  }

  let potionPropGroup = null;
  function buildPotionMesh() {
    const g = new THREE.Group();
    g.name = 'SAO_HealingPotionProp';
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd1fae5, roughness: 0.14, metalness: 0.05,
      transparent: true, opacity: 0.65, transmission: 0.35
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85, roughness: 0.2
    });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.072, 12), glassMat);
    body.position.y = 0.012;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.023, 0.056, 12), liquidMat);
    liquid.position.y = 0.008;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.024, 10), glassMat);
    neck.position.y = 0.058;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.018, 10), corkMat);
    cork.position.y = 0.074;
    g.add(body, liquid, neck, cork);
    return g;
  }
  function setPotionVisible(show) {
    state.potionActive = !!show;
    if (show && !potionPropGroup && sockets.rightHandSocket) {
      potionPropGroup = buildPotionMesh();
      potionPropGroup.position.set(0, -0.008, 0.008);
      sockets.rightHandSocket.add(potionPropGroup);
    }
    if (potionPropGroup) potionPropGroup.visible = state.potionActive;
  }

  function attachSlot(side, toHand) {
    const slot = slots[side];
    slot.inHand = toHand;
    if (!slot.assembly) return;

    const isShield = side === 'left' && slot.preset?.mountPoint === 'leftForeArm';
    const handSock = isShield
      ? sockets.leftForeArmSocket
      : (side === 'right' ? sockets.rightHandSocket : sockets.leftHandSocket);
    const backSock = side === 'right' ? sockets.backSocketRight : sockets.backSocketLeft;
    const targetParent = toHand ? handSock : backSock;
    if (!targetParent) return;
    targetParent.add(slot.assembly);
    slot.assembly.position.set(0, (!toHand && slot.preset?.style === 'axe') ? 0.28 : 0, 0);
    slot.assembly.rotation.set(0, 0, 0);
  }

  function applyVisibilityForForm() {
    syncWeaponSlotsForClip(state.activeAction);
  }

  function syncWeaponSlotsForClip(clipName = null) {
    const isShield = slots.left.preset?.mountPoint === 'leftForeArm';
    const isCrystal = clipName === 'UseCrystal';
    const isPotion = clipName === 'DrinkPotion';
    setCrystalVisible(isCrystal);
    setPotionVisible(isPotion);

    const isDrawClip = clipName === 'DrawSword' || clipName === 'SheatheSword' || clipName === 'DualDraw' || clipName === 'DualSheathe';
    if (!isDrawClip) {
      let rInHand = state.form !== 'relaxed' && !!slots.right.assembly;
      let lInHand = (state.form === 'dual' || (isShield && state.form === 'combat')) && !!slots.left.assembly;
      let holstered = false;

      if (clipName && BARE_HAND_CLIPS.has(clipName)) {
        rInHand = false;
        lInHand = false;
        holstered = true;
      } else if (clipName && SHIELD_CLIPS.has(clipName)) {
        rInHand = !!slots.right.assembly;
        lInHand = !!slots.left.assembly;
      } else if (clipName && DUAL_ONLY_CLIPS.has(clipName)) {
        rInHand = !!slots.right.assembly;
        lInHand = !!slots.left.assembly;
      } else if (clipName && SINGLE_RIGHT_CLIPS.has(clipName)) {
        rInHand = !!slots.right.assembly;
        lInHand = isShield && !HIDE_FOREARM_SHIELD_CLIPS.has(clipName) && state.form !== 'relaxed' && !!slots.left.assembly;
        holstered = state.form === 'dual' || (isShield && HIDE_FOREARM_SHIELD_CLIPS.has(clipName));
      } else if (clipName && ['CombatIdle', 'Slash1', 'Slash2', 'SkillCharge', 'SkillHorizontal', 'SkillSlant', 'SkillThrust', 'SkillPostStiffness', 'Parry', 'ParryDeflect', 'DodgeStep', 'DodgeForward', 'DodgeBackstep', 'DodgeLeft', 'DodgeRight', 'DodgeRoll', 'HitStagger', 'StatusParalysis'].includes(clipName)) {
        rInHand = !!slots.right.assembly;
        lInHand = (state.form === 'dual' || (isShield && state.form === 'combat')) && !!slots.left.assembly;
      }

      if (slots.right.inHand !== rInHand || (slots.right.assembly && !slots.right.assembly.parent)) {
        attachSlot('right', rInHand);
      }
      if (slots.left.inHand !== lInHand || (slots.left.assembly && !slots.left.assembly.parent)) {
        attachSlot('left', lInHand);
      }
      state.holsteredForAction = holstered && state.form !== 'relaxed';
    } else {
      state.holsteredForAction = false;
    }

    const hideBack = !!(clipName && HIDE_BACK_SCABBARDS_CLIPS.has(clipName));
    const benchTilt = clipName === 'SitBench';
    if (sockets.backSocketRight) {
      sockets.backSocketRight.rotation.x = benchTilt ? -0.48 : 0.06;
    }
    if (sockets.backSocketLeft) {
      sockets.backSocketLeft.rotation.x = benchTilt ? -0.48 : 0.08;
    }

    const forceShowDual = (clipName && DUAL_ONLY_CLIPS.has(clipName)) || state.form === 'dual';
    if (slots.right.scabbard) {
      slots.right.scabbard.visible = !hideBack;
    }
    if (slots.right.assembly) {
      slots.right.assembly.visible = slots.right.inHand || !hideBack;
    }
    if (slots.left.scabbard) {
      slots.left.scabbard.visible = !hideBack && !isShield && (forceShowDual || !!slots.left.inHand);
    }
    if (slots.left.assembly) {
      slots.left.assembly.visible = isShield
        ? ((state.form === 'combat' || state.form === 'dual' || (clipName && SHIELD_CLIPS.has(clipName))) && !(clipName && HIDE_FOREARM_SHIELD_CLIPS.has(clipName)))
        : ((!hideBack && forceShowDual) || !!slots.left.inHand);
    }
  }

  async function equipWeapon(presetInput, side = 'right') {
    const targetSide = side === 'left' ? 'left' : 'right';
    const slot = slots[targetSide];

    if (slot.assembly?.parent) slot.assembly.parent.remove(slot.assembly);
    if (slot.scabbard?.parent) slot.scabbard.parent.remove(slot.scabbard);
    slot.assembly = null;
    slot.scabbard = null;
    slot.bladeBase = null;
    slot.bladeTip = null;
    slot.preset = null;

    if (!presetInput) {
      applyVisibilityForForm();
      return null;
    }

    const preset = getWeaponPreset(presetInput);
    const weaponRoot = await loadWeaponMesh(preset);
    if (!weaponRoot) return null;

    const { group: assembly, bladeBase, bladeTip } = buildAlignedWeaponAssembly(weaponRoot, preset);
    slot.preset = preset;
    slot.assembly = assembly;
    slot.bladeBase = bladeBase;
    slot.bladeTip = bladeTip;

    const backSock = targetSide === 'right' ? sockets.backSocketRight : sockets.backSocketLeft;
    if (backSock && preset.mountPoint !== 'leftForeArm' && preset.role !== 'weapon_axe' && preset.style !== 'crystal') {
      const scabbard = buildScabbardMesh(preset);
      backSock.add(scabbard);
      slot.scabbard = scabbard;
    }

    const isShield = targetSide === 'left' && preset.mountPoint === 'leftForeArm';
    const shouldBeInHand = targetSide === 'right'
      ? (state.form === 'combat' || state.form === 'dual')
      : (state.form === 'dual' || (isShield && state.form === 'combat'));
    attachSlot(targetSide, shouldBeInHand);
    syncWeaponSlotsForClip(state.activeAction);
    return assembly;
  }

  const initialLoads = [];
  if (weaponPreset) initialLoads.push(equipWeapon(weaponPreset, 'right'));
  if (offhandPreset) initialLoads.push(equipWeapon(offhandPreset, 'left'));
  if (initialLoads.length) await Promise.all(initialLoads);

  let currentMainAction = null;
  let currentMainName = null;

  function fadeToClip(name, { fadeIn = 0.16, loop = true, timeScale = 1.0, clampEnd = false } = {}) {
    if (!mixer) {
      if (state.locoClip !== name) {
        state.prevFallbackClip = state.locoClip;
        state.fallbackBlend = 0;
        state.locoClip = name;
      }
      return null;
    }

    const next = actions.get(name);
    if (!next) return null;

    if (currentMainAction === next && next.isRunning() && loop) {
      next.timeScale = timeScale;
      return next;
    }

    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1.0);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = clampEnd || !loop;
    next.play();

    if (currentMainAction && currentMainAction !== next) {
      currentMainAction.crossFadeTo(next, Math.max(0.02, fadeIn), false);
    } else if (fadeIn > 0) {
      next.fadeIn(fadeIn);
    }

    currentMainAction = next;
    currentMainName = name;
    return next;
  }

  function resolveFormIdleClip() {
    if (state.form === 'dual') return 'DualIdle';
    if (state.form === 'combat') return 'CombatIdle';
    return 'Idle';
  }

  function resolveLocomotionClip() {
    if (!state.grounded) return 'Jump';
    if (state.wade && state.speed > 0.08) return 'Wade';
    if (state.speed >= 0.96) return 'Sprint';
    if (state.speed >= 0.48) return 'Run';
    if (state.speed >= 0.06) return 'Walk';
    return resolveFormIdleClip();
  }

  function playAction(clipOrAcalId, {
    fadeIn = 0.10,
    fadeOut = 0.14,
    timeScale = 1.0,
    duration = null,
    holdSeconds = 0,
    holdFrame = null,
    loop = undefined,
    onCue = null,
    onComplete = null
  } = {}) {
    const requested = resolveClipAlias(clipOrAcalId);
    const resolvedName = clipByName.has(requested) || FALLBACK_DURATIONS[requested]
      ? requested
      : resolveFormIdleClip();

    const rawDuration = clipByName.get(resolvedName)?.duration || FALLBACK_DURATIONS[resolvedName] || 0.6;
    const isOneShot = ONE_SHOT_CLIPS.has(resolvedName);
    const shouldLoop = loop !== undefined ? loop : !isOneShot;

    if (resolvedName === 'DrawSword') state.pendingDrawTarget = { side: 'right', toHand: true, atProg: 0.36 };
    else if (resolvedName === 'SheatheSword') state.pendingDrawTarget = { side: 'right', toHand: false, atProg: 0.64 };
    else if (resolvedName === 'DualDraw') state.pendingDrawTarget = { side: 'both', toHand: true, atProg: 0.38 };
    else if (resolvedName === 'DualSheathe') state.pendingDrawTarget = { side: 'both', toHand: false, atProg: 0.64 };
    else state.pendingDrawTarget = null;

    const effDuration = duration || (rawDuration / Math.max(0.1, timeScale));
    state.swapTriggered = false;
    state.activeAction = resolvedName;
    state.activeActionTime = 0;
    state.activeActionDuration = effDuration + Math.max(0, holdSeconds);
    state.activeActionFadeOut = fadeOut;
    state.activeActionComplete = onComplete;
    state.activeActionOnCue = onCue;
    state.activeActionClock = createClipCueClock(resolvedName, { duration: effDuration, holdSeconds, holdFrame });
    state.activeActionLoop = shouldLoop;
    state.activeEmote = CLIP_CATALOG.emotes.includes(resolvedName) ? resolvedName : null;

    if (isDrawClipInit(resolvedName)) {
      const toHandInit = resolvedName === 'SheatheSword' || resolvedName === 'DualSheathe';
      attachSlot('right', toHandInit);
      attachSlot('left', resolvedName === 'DualSheathe');
    }
    syncWeaponSlotsForClip(resolvedName);

    const playbackScale = duration ? (rawDuration / Math.max(0.05, duration)) : timeScale;
    fadeToClip(resolvedName, { fadeIn, loop: shouldLoop, timeScale: playbackScale, clampEnd: !shouldLoop });
    return resolvedName;
  }

  function isDrawClipInit(n) {
    return n === 'DrawSword' || n === 'SheatheSword' || n === 'DualDraw' || n === 'DualSheathe';
  }

  function triggerHitstop(sec = 0.085) {
    state.activeActionClock?.triggerHitstop(sec);
  }

  function dispatchAction(rfcHost, overrideAvailableSet = null) {
    const set = overrideAvailableSet || state.availableSet;
    const choice = visualChoice(rfcHost, set);
    if (choice.mode !== 'clip') return choice;
    playAction(choice.clipName);
    return choice;
  }

  function setEmote(emoteNameOrId, { fadeIn = 0.22 } = {}) {
    if (!emoteNameOrId) {
      state.activeEmote = null;
      state.activeAction = null;
      state.activeActionLoop = false;
      state.activeActionClock = null;
      syncWeaponSlotsForClip(null);
      fadeToClip(resolveLocomotionClip(), { fadeIn, loop: true });
      return;
    }
    const name = resolveClipAlias(emoteNameOrId);
    state.activeEmote = name;
    const isOneShot = ONE_SHOT_CLIPS.has(name);
    playAction(name, {
      fadeIn,
      loop: !isOneShot,
      onComplete: isOneShot ? () => { state.activeEmote = null; } : null
    });
  }

  function setForm(nextForm, { animate = true, fadeIn = 0.10 } = {}) {
    const target = nextForm === 'dual' || nextForm === 'combat' ? nextForm : 'relaxed';
    const prev = state.form;
    state.form = target;
    state.activeEmote = null;

    if (!animate) {
      state.activeAction = null;
      state.activeActionClock = null;
      state.pendingDrawTarget = null;
      syncWeaponSlotsForClip(null);
      fadeToClip(resolveLocomotionClip(), { fadeIn, loop: true });
      return;
    }

    if (prev !== 'dual' && target === 'dual') playAction('DualDraw', { fadeIn });
    else if (prev === 'dual' && target === 'relaxed') playAction('DualSheathe', { fadeIn });
    else if (prev === 'relaxed' && target === 'combat') playAction('DrawSword', { fadeIn });
    else if (prev === 'combat' && target === 'relaxed') playAction('SheatheSword', { fadeIn });
    else {
      state.activeAction = null;
      state.activeActionClock = null;
      syncWeaponSlotsForClip(null);
      fadeToClip(resolveLocomotionClip(), { fadeIn: 0.2, loop: true });
    }
  }

  let lastAutoAttackType = 'none';
  function updatePose({
    speed = 0,
    walkPhase = 0,
    time = 0,
    combatReady = false,
    dualReady = false,
    attackType = 'none',
    wade = false,
    grounded = true,
    turnBank = 0,
    dt = 1 / 60
  } = {}) {
    if (dualReady && state.form !== 'dual' && !state.activeAction) setForm('dual', { animate: false });
    else if (combatReady && state.form === 'relaxed' && !state.activeAction) setForm('combat', { animate: false });
    else if (!combatReady && !dualReady && state.form !== 'relaxed' && !state.activeAction && !state.activeEmote) {
      setForm('relaxed', { animate: false });
    }

    if (attackType !== 'none' && attackType !== lastAutoAttackType) {
      const legacyMap = {
        attack: 'Slash1', slash1: 'Slash1', slash2: 'Slash2', slash3: 'Slash3',
        skill: state.form === 'dual' ? 'StarburstStream' : 'SkillHorizontal',
        parry: state.form === 'dual' ? 'DualParry' : 'Parry',
        dodge: 'DodgeStep',
        stagger: 'HitStagger'
      };
      const mapped = legacyMap[attackType];
      if (mapped) playAction(mapped, { fadeIn: 0.06, loop: attackType === 'parry' });
    } else if (attackType === 'none' && lastAutoAttackType === 'parry' && state.activeAction?.includes('Parry')) {
      state.activeAction = null;
      state.activeActionClock = null;
      fadeToClip(resolveLocomotionClip(), { fadeIn: 0.14, loop: true });
    }
    lastAutoAttackType = attackType;

    update(dt, { speed, walkPhase, time, wade, grounded, turnBank });
  }

  function update(dt = 1 / 60, {
    speed = state.speed,
    walkPhase = state.walkPhase,
    time = state.time + dt,
    wade = state.wade,
    grounded = state.grounded,
    turnBank = state.turnBank
  } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, dt));
    state.speed = speed;
    state.walkPhase = walkPhase;
    state.time = time;
    state.wade = wade;
    state.grounded = grounded;
    state.turnBank = turnBank;

    if (state.activeEmote && speed > 0.12) {
      setEmote(null, { fadeIn: 0.18 });
    }

    let isFrozenByHitstop = false;
    if (state.activeAction) {
      const stepRes = state.activeActionClock
        ? state.activeActionClock.advance(safeDt)
        : { prog: 1, cues: [], frozen: false };
      isFrozenByHitstop = stepRes.frozen;
      if (!isFrozenByHitstop) {
        state.activeActionTime += safeDt;
      }

      if (stepRes.cues?.length && typeof state.activeActionOnCue === 'function') {
        for (const c of stepRes.cues) state.activeActionOnCue(c);
      }

      const prog = stepRes.prog ?? (state.activeActionDuration > 0 ? Math.min(1, state.activeActionTime / state.activeActionDuration) : 1);

      if (state.pendingDrawTarget && !state.swapTriggered && prog >= state.pendingDrawTarget.atProg) {
        state.swapTriggered = true;
        const { side, toHand } = state.pendingDrawTarget;
        if (side === 'both') { attachSlot('right', toHand); attachSlot('left', toHand); }
        else attachSlot(side, toHand);
        applyVisibilityForForm();
      }

      if (!state.activeActionLoop && prog >= 0.999) {
        const doneCb = state.activeActionComplete;
        const fadeOut = state.activeActionFadeOut;
        state.activeAction = null;
        state.activeActionClock = null;
        state.activeActionComplete = null;
        state.activeActionOnCue = null;
        state.pendingDrawTarget = null;
        syncWeaponSlotsForClip(null);
        fadeToClip(resolveLocomotionClip(), { fadeIn: fadeOut, loop: true });
        if (typeof doneCb === 'function') doneCb();
      }
    } else if (!state.activeEmote) {
      const targetClip = resolveLocomotionClip();
      if (targetClip !== currentMainName) {
        fadeToClip(targetClip, { fadeIn: 0.16, loop: true });
      }
      if (currentMainAction && (targetClip === 'Walk' || targetClip === 'Run' || targetClip === 'Sprint')) {
        const ref = targetClip === 'Sprint' ? 1.15 : targetClip === 'Run' ? 0.72 : 0.35;
        currentMainAction.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / ref, 0.72, 1.35));
      }
    }

    if (mixer) {
      mixer.update(isFrozenByHitstop ? 0 : safeDt);
      const windAmp = state.speed > 0.1 ? 0.032 : 0.014;
      const windOsc = Math.sin(state.time * 3.1) * windAmp;
      for (let i = 0; i < coatBackBones.length; i++) {
        coatBackBones[i].rotation.x += windOsc * ((i % 3) * 0.25 + 0.35);
      }
    } else if (fallbackRig?.bones) {
      if (!isFrozenByHitstop) {
        state.fallbackBlend = Math.min(1, state.fallbackBlend + safeDt * 6.0);
      }
      const clipName = state.activeAction || resolveLocomotionClip();
      const clipProg = state.activeAction && state.activeActionDuration > 0
        ? Math.min(1, state.activeActionTime / state.activeActionDuration)
        : ((state.time % (FALLBACK_DURATIONS[clipName] || 1.2)) / (FALLBACK_DURATIONS[clipName] || 1.2));
      applyFallbackPose(fallbackRig.bones, {
        height: targetHeight,
        clipName,
        prevClipName: state.prevFallbackClip,
        blend: state.fallbackBlend,
        clipProg,
        speed: state.speed,
        walkPhase: state.walkPhase,
        time: state.time,
        form: state.form,
        wade: state.wade,
        turnBank: state.turnBank
      });
    }
  }

  function getBladeWorldSegment(side = 'right', outBase = new THREE.Vector3(), outTip = new THREE.Vector3()) {
    const slot = slots[side === 'left' ? 'left' : 'right'];
    if (!slot.bladeBase || !slot.bladeTip) return null;
    group.updateMatrixWorld(true);
    slot.bladeBase.getWorldPosition(outBase);
    slot.bladeTip.getWorldPosition(outTip);
    return { base: outBase, tip: outTip };
  }

  fadeToClip(resolveFormIdleClip(), { fadeIn: 0, loop: true });
  update(0, { speed: 0, walkPhase: 0, time: 0 });

  return {
    version: AVATAR_SYSTEM_VERSION,
    packageId: AVATAR_PACKAGE_ID,
    group,
    model,
    material,
    rigMode,
    animations,
    hasSkin: true,
    isProceduralRig: rigMode !== '46-bone',
    bones: sockets.bones,
    sockets,
    rightHandBone,
    leftHandBone,
    leftForeArmBone,
    rightHandSocket: sockets.rightHandSocket,
    leftHandSocket: sockets.leftHandSocket,
    leftForeArmSocket: sockets.leftForeArmSocket,
    backSocket,
    backSocketRight: sockets.backSocketRight,
    backSocketLeft: sockets.backSocketLeft,
    mixer,
    setForm,
    playAction,
    dispatchAction,
    triggerHitstop,
    setEmote,
    equipWeapon,
    setAvailableClips: (clips) => { state.availableSet = clips ? new Set(clips) : null; },
    update,
    updatePose,
    getBladeWorldSegment,
    getClipNames: () => Object.values(CLIP_CATALOG).flat(),
    getState: () => ({
      version: AVATAR_SYSTEM_VERSION,
      rigMode,
      form: state.form,
      activeAction: state.activeAction || currentMainName || state.locoClip,
      acalId: CLIP_TO_ACAL_ID[state.activeAction || currentMainName || state.locoClip] || null,
      activeEmote: state.activeEmote,
      rightInHand: slots.right.inHand,
      leftInHand: slots.left.inHand,
      holsteredForAction: state.holsteredForAction,
      rightProp: state.crystalActive ? 'polyhedron_crystal' : (state.potionActive ? 'healing_potion' : null),
      rightWeapon: slots.right.preset?.id || null,
      leftWeapon: slots.left.preset?.id || null
    }),
    dispose: () => {
      if (mixer) mixer.stopAllAction();
    }
  };
}
