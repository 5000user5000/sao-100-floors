/**
 * ACAL (Aincrad Character Animation Library) & RFC-0004 Compatibility Layer
 *
 * Bridges docs/shared/avatar/ with:
 * - PR #384: 46-bone native <-> VRM Humanoid semantic profile (Root..Toe + 18 garment bones)
 * - PR #385: RFC-0004 semantic action ID mapping + outfit capability fallback (Set<clipId>)
 * - PR #406: timingFor + cueClock piecewise scaling, hitstop holdFrame, & crossed-frame cues
 * - PR #394: explicit 3-part SemVer metadata for deterministic cross-floor references
 */

export const AVATAR_SYSTEM_VERSION = '2.0.0';
export const AVATAR_PACKAGE_ID = 'avatar:kirito_multi_form_rig@2.0.0';

/**
 * PR #384 46-bone VRM-compatible bone profile & Three.js sanitized alias table.
 */
export const ACAL_BONE_PROFILE = Object.freeze({
  profile: 'ACAL/Kirito-46 v2.0.0',
  nativeOrder: [
    'Root', 'Pelvis', 'Spine', 'Chest', 'Neck', 'Head',
    'Clavicle.L', 'Arm.L', 'Forearm.L', 'Hand.L', 'Fingers.L', 'Thumb.L', 'Twist.L',
    'Clavicle.R', 'Arm.R', 'Forearm.R', 'Hand.R', 'Fingers.R', 'Thumb.R', 'Twist.R',
    'Thigh.L', 'Calf.L', 'Foot.L', 'Toe.L',
    'Thigh.R', 'Calf.R', 'Foot.R', 'Toe.R',
    'Back1.L', 'Back2.L', 'Back3.L', 'Back1.R', 'Back2.R', 'Back3.R',
    'Front1.L', 'Front2.L', 'Front3.L', 'Front1.R', 'Front2.R', 'Front3.R',
    'Side1.L', 'Side2.L', 'Side3.L', 'Side1.R', 'Side2.R', 'Side3.R'
  ],
  vrmMap: Object.freeze({
    Pelvis: 'hips',
    Spine: 'spine',
    Chest: 'chest',
    Neck: 'neck',
    Head: 'head',
    'Clavicle.L': 'leftShoulder',
    'Arm.L': 'leftUpperArm',
    'Forearm.L': 'leftLowerArm',
    'Hand.L': 'leftHand',
    'Clavicle.R': 'rightShoulder',
    'Arm.R': 'rightUpperArm',
    'Forearm.R': 'rightLowerArm',
    'Hand.R': 'rightHand',
    'Thigh.L': 'leftUpperLeg',
    'Calf.L': 'leftLowerLeg',
    'Foot.L': 'leftFoot',
    'Toe.L': 'leftToes',
    'Thigh.R': 'rightUpperLeg',
    'Calf.R': 'rightLowerLeg',
    'Foot.R': 'rightFoot',
    'Toe.R': 'rightToes'
  }),
  sockets: Object.freeze({
    rightHand: 'KiritoRightPalmSocket',
    leftHand: 'KiritoLeftPalmSocket',
    leftForeArm: 'KiritoLeftForeArmSocket',
    backRight: 'KiritoBackSocketR',
    backLeft: 'KiritoBackSocketL'
  })
});

/**
 * Bidirectional ACAL ID <-> Human-readable Clip Name table (PR #384 + PR #385).
 */
export const ACAL_ID_TO_CLIP = Object.freeze({
  M01: 'Idle',
  M02: 'CombatIdle',
  M03: 'Walk',
  M04: 'Run',
  M05: 'Sprint',
  M06: 'WalkBackward',
  M07: 'StrafeLeft',
  M08: 'StrafeRight',
  M09: 'WalkStart',
  M10: 'StopBrake',
  M11: 'Jump',
  M12: 'Wade',
  M13: 'ClimbUp',
  M14: 'FallLoop',
  M15: 'LandHard',
  A01: 'Slash1',
  A02: 'Slash2',
  A03: 'Slash3',
  S01: 'SkillHorizontal',
  S02: 'SkillSlant',
  S03: 'SkillVertical',
  S04: 'SkillThrust',
  S05: 'SkillCharge',
  S06: 'SkillPostStiffness',
  S07: 'StarburstStream',
  D01: 'DrawSword',
  D02: 'SheatheSword',
  D03: 'DualDraw',
  D04: 'Parry',
  D05: 'DodgeForward',
  D06: 'DodgeBackstep',
  D07: 'DodgeLeft',
  D08: 'DodgeRight',
  D09: 'ParryDeflect',
  D10: 'DodgeRoll',
  D11: 'HitStagger',
  D12: 'ShieldGuard',
  D13: 'ShieldBash',
  D14: 'SwitchCall',
  D15: 'DualParry',
  E01: 'SitBench',
  E02: 'SitGround',
  E03: 'LeanWall',
  E04: 'LeanRail',
  E05: 'ArmsCrossed',
  E06: 'TalkPoint',
  E07: 'Wave',
  E08: 'KneelInspect',
  E09: 'Victory',
  E10: 'OpenSystemMenu',
  E11: 'HandoverItem',
  E12: 'BlacksmithHammer',
  E13: 'InspectChestOpen',
  E14: 'BrowseNoticeBoard',
  E15: 'GrassNap',
  E16: 'FishCastReel',
  E17: 'EatSnack',
  E18: 'CheerApplaud',
  E19: 'ShiverCold'
});

export const CLIP_TO_ACAL_ID = Object.freeze(
  Object.fromEntries(Object.entries(ACAL_ID_TO_CLIP).map(([id, name]) => [name, id]))
);

export function resolveClipAlias(nameOrAcalId) {
  if (!nameOrAcalId) return null;
  if (Object.prototype.hasOwnProperty.call(ACAL_ID_TO_CLIP, nameOrAcalId)) {
    return ACAL_ID_TO_CLIP[nameOrAcalId];
  }
  return String(nameOrAcalId);
}

const MOVEMENT_ACTIONS = new Set(['move.forward', 'move.left', 'move.back', 'move.right', 'move.pace']);
const GAIT_ACAL = Object.freeze({
  idle: 'M01', start: 'M09', walk: 'M03', run: 'M04',
  backward: 'M06', strafeLeft: 'M07', strafeRight: 'M08', stop: 'M10',
  jump: 'M11', wade: 'M12', climb: 'M13', fall: 'M14', land: 'M15'
});
const DODGE_ACAL = Object.freeze({
  front: 'D05', back: 'D06', left: 'D07', right: 'D08'
});

function ownField(obj, key) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  return Object.getOwnPropertyDescriptor(obj, key)?.value;
}

const EXTRA_DIRECT_CLIPS = new Set([
  'DualIdle', 'DualSlash', 'DualSheathe', 'CombatIdle',
  'RapierFlurry', 'IaidoSlash', 'AxeHeavyCleave',
  'UseCrystal', 'DrinkPotion', 'StatusParalysis', 'LowHpKneel', 'KnockdownGetup'
]);

/**
 * PR #385-compatible visualChoice resolver supporting RFC-0004 Action IDs & outfit fallback sets.
 * Accepts BOTH RFC host event objects (`{ accepted: true, phase: 'start', actionId, resolved }`)
 * AND direct string ACAL IDs (`M05`, `S01`, `D06`) or canonical clip names (`Sprint`, `DodgeBackstep`).
 */
export function visualChoice(host, availableSet = null) {
  if (typeof host === 'string') {
    if (Object.prototype.hasOwnProperty.call(ACAL_ID_TO_CLIP, host)) {
      return validateAvailability(ACAL_ID_TO_CLIP[host], host, availableSet);
    }
    if (Object.prototype.hasOwnProperty.call(CLIP_TO_ACAL_ID, host) || EXTRA_DIRECT_CLIPS.has(host)) {
      return validateAvailability(host, CLIP_TO_ACAL_ID[host] || null, availableSet);
    }
    return { mode: 'native' };
  }
  if (ownField(host, 'accepted') !== true || ownField(host, 'phase') !== 'start') {
    return { mode: 'keep' };
  }
  const action = ownField(host, 'actionId');
  const resolved = ownField(host, 'resolved');
  let acalId = null;

  if (MOVEMENT_ACTIONS.has(action)) {
    acalId = GAIT_ACAL[resolved] || null;
  } else if (action === 'move.sprint') {
    if (resolved === 'sprint') acalId = 'M05';
    else if (resolved === 'backstep') acalId = 'D06';
    else if (resolved === 'roll') acalId = 'D10';
    else if (resolved === 'dodge') acalId = DODGE_ACAL[ownField(host, 'direction')] || 'D05';
  } else if (action === 'move.jump') {
    acalId = resolved === 'land' ? 'M15' : resolved === 'fall' ? 'M14' : 'M11';
  } else if (action === 'move.drop') {
    acalId = resolved === 'climb' ? 'M13' : 'M14';
  } else if (action === 'combat.attack') {
    if (resolved === 'basic') {
      const stage = ownField(host, 'stage');
      if (Number.isInteger(stage) && stage >= 1 && stage <= 3) acalId = `A0${stage}`;
    } else if (resolved === 'rapier') acalId = null; // direct clip override handled below
  } else if (action === 'combat.skill') {
    acalId = resolved === 'charge' ? 'S05' : resolved === 'post' ? 'S06' : resolved === 'vertical' ? 'S03' : resolved === 'thrust' ? 'S04' : resolved === 'slant' ? 'S02' : 'S01';
  } else if (action === 'combat.burst') {
    acalId = 'S07';
  } else if (action === 'combat.parry') {
    acalId = resolved === 'deflect' ? 'D09' : resolved === 'shield' ? 'D12' : resolved === 'dual' ? 'D15' : 'D04';
  } else if (action === 'party.switch') {
    acalId = 'D14';
  } else if (action === 'item.gadget') {
    if (resolved === 'crystal') return validateAvailability('UseCrystal', null, availableSet);
    if (resolved === 'potion') return validateAvailability('DrinkPotion', null, availableSet);
  } else if (action === 'world.interact') {
    if (resolved === 'handover') acalId = 'E11';
    else if (resolved === 'chest') acalId = 'E13';
    else if (resolved === 'board') acalId = 'E14';
    else if (resolved === 'menu') acalId = 'E10';
  }

  // Fallback for direct semantic resolved names (e.g. RapierFlurry, AxeHeavyCleave)
  const clipName = acalId ? ACAL_ID_TO_CLIP[acalId] : (typeof resolved === 'string' ? resolved : null);
  if (!clipName) return { mode: 'native' };
  return validateAvailability(clipName, acalId, availableSet);
}

function validateAvailability(clipName, acalId, availableSet) {
  if (!availableSet) return { mode: 'clip', id: acalId || clipName, clipName };
  try {
    const has = (k) => k && Set.prototype.has.call(availableSet, k);
    if (has(clipName) || has(acalId)) {
      return { mode: 'clip', id: acalId || clipName, clipName };
    }
  } catch {
    return { mode: 'native' };
  }
  return { mode: 'native' };
}

/**
 * 24-FPS / 60-FPS normalized timing & frame event cue table for Sword Skills & actions (PR #406 compatible).
 * Frame numbers are authored in 24 FPS matching kirito-anims.glb, converted cleanly to seconds / normalized progress.
 */
export const CLIP_CUE_DATA = Object.freeze({
  DrawSword:       { total: 14, fps: 24, events: [{ frame: 5, name: 'swapToHand' }, { frame: 9, name: 'active' }] },
  SheatheSword:    { total: 14, fps: 24, events: [{ frame: 9, name: 'swapToBack' }] },
  DualDraw:        { total: 16, fps: 24, events: [{ frame: 6, name: 'swapToHand' }, { frame: 10, name: 'active' }] },
  DualSheathe:     { total: 16, fps: 24, events: [{ frame: 11, name: 'swapToBack' }] },
  Slash1:          { total: 12, fps: 24, events: [{ frame: 3, name: 'active' }, { frame: 6, name: 'hit' }, { frame: 8, name: 'recovery' }] },
  Slash2:          { total: 12, fps: 24, events: [{ frame: 3, name: 'active' }, { frame: 6, name: 'hit' }, { frame: 8, name: 'recovery' }] },
  Slash3:          { total: 14, fps: 24, events: [{ frame: 4, name: 'active' }, { frame: 8, name: 'hit' }, { frame: 10, name: 'recovery' }] },
  SkillHorizontal: { total: 15, fps: 24, events: [{ frame: 4, name: 'active' }, { frame: 8, name: 'hit' }, { frame: 11, name: 'recovery' }] },
  SkillSlant:      { total: 13, fps: 24, events: [{ frame: 3, name: 'active' }, { frame: 7, name: 'hit' }, { frame: 10, name: 'recovery' }] },
  SkillVertical:   { total: 17, fps: 24, events: [{ frame: 5, name: 'active' }, { frame: 10, name: 'hit' }, { frame: 13, name: 'recovery' }] },
  SkillThrust:     { total: 14, fps: 24, events: [{ frame: 4, name: 'active' }, { frame: 8, name: 'hit' }, { frame: 11, name: 'recovery' }] },
  ParryDeflect:    { total: 10, fps: 24, events: [{ frame: 1, name: 'active' }, { frame: 4, name: 'hit' }, { frame: 7, name: 'recovery' }] },
  DualSlash:       { total: 15, fps: 24, events: [{ frame: 4, name: 'active' }, { frame: 8, name: 'hit' }, { frame: 11, name: 'hit' }, { frame: 12, name: 'recovery' }] },
  StarburstStream: {
    total: 40, fps: 24,
    events: [
      { frame: 4, name: 'hit' }, { frame: 8, name: 'hit' }, { frame: 12, name: 'hit' },
      { frame: 17, name: 'hit' }, { frame: 22, name: 'hit' },
      { frame: 26, name: 'active' }, { frame: 31, name: 'hit' }, { frame: 35, name: 'recovery' }
    ]
  },
  RapierFlurry:    { total: 15, fps: 24, events: [{ frame: 3, name: 'hit' }, { frame: 6, name: 'hit' }, { frame: 9, name: 'hit' }, { frame: 12, name: 'recovery' }] },
  IaidoSlash:      { total: 17, fps: 24, events: [{ frame: 2, name: 'active' }, { frame: 5, name: 'hit' }, { frame: 10, name: 'recovery' }] },
  AxeHeavyCleave:  { total: 23, fps: 24, events: [{ frame: 7, name: 'active' }, { frame: 13, name: 'hit' }, { frame: 17, name: 'recovery' }] },
  ShieldBash:      { total: 14, fps: 24, events: [{ frame: 2, name: 'active' }, { frame: 5, name: 'hit' }, { frame: 9, name: 'recovery' }] },
  UseCrystal:      { total: 18, fps: 24, events: [{ frame: 6, name: 'active' }, { frame: 12, name: 'crystalActivate' }] },
  BlacksmithHammer:{ total: 18, fps: 24, events: [{ frame: 6, name: 'hit' }] },
  HandoverItem:    { total: 24, fps: 24, events: [{ frame: 8, name: 'extend' }, { frame: 16, name: 'release' }] },
  OpenSystemMenu:  { total: 28, fps: 24, events: [{ frame: 5, name: 'menuSwipeStart' }, { frame: 11, name: 'menuOpened' }, { frame: 17, name: 'menuTap' }] }
});

/**
 * PR #406 timingFor + cueClock evaluator supporting piecewise startup/active/recovery scaling & hitstop freezes.
 */
export function createClipCueClock(clipName, { duration = null, holdSeconds = 0, holdFrame = null } = {}) {
  const def = CLIP_CUE_DATA[clipName];
  const baseFps = def?.fps || 24;
  const totalFrames = def?.total || 24;
  const baseDur = duration || (totalFrames / baseFps);
  const events = def?.events || [];

  let hitFrame = holdFrame;
  if (hitFrame === null) {
    const firstHit = events.find((e) => e.name === 'hit');
    hitFrame = firstHit ? firstHit.frame : Math.floor(totalFrames * 0.5);
  }
  const freezeDur = Math.max(0, holdSeconds);
  const animDur = Math.max(0.05, baseDur);
  const totalDur = animDur + freezeDur;
  const freezeAtSec = (hitFrame / totalFrames) * animDur;

  let elapsed = 0;
  let lastEvalSec = -1e-4;
  let externalHitstopLeft = 0;

  function sampleAnimSeconds(tSec) {
    if (freezeDur <= 0 || tSec < freezeAtSec) return tSec;
    if (tSec < freezeAtSec + freezeDur) return freezeAtSec;
    return tSec - freezeDur;
  }

  return {
    totalDuration: totalDur,
    triggerHitstop(sec = 0.08) {
      externalHitstopLeft = Math.max(externalHitstopLeft, Math.max(0, sec));
    },
    advance(dt) {
      if (externalHitstopLeft > 0) {
        externalHitstopLeft = Math.max(0, externalHitstopLeft - dt);
        return { animSec: sampleAnimSeconds(elapsed), cues: [], frozen: true, prog: Math.min(1, elapsed / totalDur) };
      }
      elapsed = Math.min(totalDur, elapsed + Math.max(0, dt));
      const animSec = sampleAnimSeconds(elapsed);
      const prevAnimSec = lastEvalSec < 0 ? -1e-4 : sampleAnimSeconds(lastEvalSec);
      lastEvalSec = elapsed;

      const cues = [];
      for (const ev of events) {
        const evSec = (ev.frame / totalFrames) * animDur;
        if (evSec > prevAnimSec && evSec <= animSec + 1e-6) {
          cues.push({ ...ev, seconds: evSec });
        }
      }
      return { animSec, cues, frozen: false, prog: Math.min(1, elapsed / totalDur) };
    }
  };
}

// AI-assisted, human_reviewed: false. #385: opt-in for confirmed outfit IDs.
// A missing Set means no permission. Never re-dispatch on an outfit update.
export function outfitChoice(host, available) {
  try {
    if (ownField(host, 'accepted') !== true || ownField(host, 'phase') !== 'start') {
      return {mode: 'keep'};
    }
    const action = ownField(host, 'actionId');
    const resolved = ownField(host, 'resolved');
    const direction = ownField(host, 'direction');
    const stage = ownField(host, 'stage');
    const supported =
      (MOVEMENT_ACTIONS.has(action) && typeof resolved === 'string' && Object.hasOwn(GAIT_ACAL, resolved)) ||
      (action === 'move.sprint' && (resolved === 'sprint' || resolved === 'backstep' ||
        (resolved === 'dodge' && typeof direction === 'string' && Object.hasOwn(DODGE_ACAL, direction)))) ||
      (action === 'combat.attack' && resolved === 'basic' && Number.isInteger(stage) && stage >= 1 && stage <= 3) ||
      (action === 'combat.parry' && resolved === 'parry');
    if (supported) {
      const choice = visualChoice({accepted:true, phase:'start', actionId:action, resolved, direction, stage});
      if (choice.mode === 'clip' && Set.prototype.has.call(available, choice.id)) {
        return {mode:'clip', id:choice.id};
      }
    }
  } catch {
    // Invalid records and non-Sets cannot confirm compatibility.
  }
  return {mode:'native'};
}
