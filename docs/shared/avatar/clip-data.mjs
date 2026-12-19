// Extracted from kirito-rig.js for the shared catalog. AI-assisted, human_reviewed: false.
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

export const BARE_HAND_CLIPS = new Set([
  'DrinkPotion', 'UseCrystal', 'ClimbUp', 'KnockdownGetup',
  'SitBench', 'SitGround', 'LeanWall', 'LeanRail', 'ArmsCrossed',
  'TalkPoint', 'Wave', 'KneelInspect', 'OpenSystemMenu', 'HandoverItem',
  'BlacksmithHammer', 'InspectChestOpen', 'BrowseNoticeBoard', 'GrassNap',
  'FishCastReel', 'EatSnack', 'CheerApplaud', 'ShiverCold'
]);
