/**
 * Procedural 11-bone fallback pose evaluator for Kirito when `player_swordsman.glb`
 * (or any legacy auto-rigged avatar) is active instead of the 46-bone `player-run.glb`.
 *
 * Implements parity for every clip name exposed in `kirito-anims.glb` plus
 * continuous locomotion blending (`Idle`, `Walk`, `Run`, `Sprint`, `Wade`, `Jump`)
 * and one-shot combat/dual-blade/social actions.
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Resolve fallback clip durations (seconds) matching `kirito-anims.glb` timing.
 */
export const FALLBACK_DURATIONS = Object.freeze({
  Idle: 1.0,
  Walk: 1.0,
  Run: 0.75,
  Sprint: 0.67,
  Jump: 0.84,
  Wade: 1.0,
  DrawSword: 0.58,
  SheatheSword: 0.58,
  CombatIdle: 1.17,
  Slash1: 0.50,
  Slash2: 0.50,
  Slash3: 0.58,
  SkillHorizontal: 0.63,
  SkillSlant: 0.54,
  SkillVertical: 0.71,
  SkillThrust: 0.58,
  Parry: 0.50,
  ParryDeflect: 0.42,
  DodgeStep: 0.42,
  DodgeRoll: 0.58,
  HitStagger: 0.54,
  DualDraw: 0.67,
  DualSheathe: 0.67,
  DualIdle: 1.17,
  DualSlash: 0.63,
  DualParry: 0.50,
  StarburstStream: 1.67,
  SitBench: 1.50,
  SitGround: 1.67,
  LeanWall: 1.67,
  LeanRail: 1.67,
  ArmsCrossed: 1.50,
  TalkPoint: 1.33,
  Wave: 1.17,
  KneelInspect: 1.50,
  Victory: 1.42,
  // P1: Directional Gait, Dodge, SAO Mechanics & Styles
  WalkStart: 0.42,
  StopBrake: 0.46,
  WalkBackward: 0.84,
  StrafeLeft: 0.75,
  StrafeRight: 0.75,
  DodgeForward: 0.42,
  DodgeBackstep: 0.42,
  DodgeLeft: 0.42,
  DodgeRight: 0.42,
  SkillCharge: 0.84,
  SkillPostStiffness: 0.92,
  SwitchCall: 0.67,
  RapierFlurry: 0.63,
  IaidoSlash: 0.71,
  AxeHeavyCleave: 0.96,
  ShieldGuard: 0.84,
  ShieldBash: 0.58,
  UseCrystal: 0.75,
  DrinkPotion: 0.84,
  StatusParalysis: 1.00,
  LowHpKneel: 1.17,
  KnockdownGetup: 1.00,
  ClimbUp: 0.84,
  FallLoop: 0.67,
  LandHard: 0.50,
  // P2: World Life & NPC Interactions
  OpenSystemMenu: 1.17,
  HandoverItem: 1.00,
  BlacksmithHammer: 0.75,
  InspectChestOpen: 1.00,
  BrowseNoticeBoard: 1.33,
  GrassNap: 1.67,
  FishCastReel: 1.33,
  EatSnack: 1.17,
  CheerApplaud: 1.00,
  ShiverCold: 1.17
});

function captureState() {
  return {
    hipsY: 0, hipsX: 0, hipsZ: 0,
    hipsRx: 0, hipsRy: 0, hipsRz: 0,
    spineRx: 0, spineRy: 0, spineRz: 0,
    headRx: 0, headRy: 0, headRz: 0,
    lArmRx: 0, lArmRy: 0, lArmRz: 0,
    lForeRx: 0, lForeRz: 0,
    rArmRx: 0, rArmRy: 0, rArmRz: 0,
    rForeRx: 0, rForeRz: 0,
    lLegRx: 0, lLegRz: -0.052, lKneeRx: 0,
    rLegRx: 0, rLegRz: 0.052, rKneeRx: 0
  };
}

function blendStates(a, b, t, out) {
  for (const key in a) {
    out[key] = lerp(a[key], b[key], t);
  }
  return out;
}

function evalLocomotionState({ H, relaxZ, speed, walkPhase, time, form, wade }) {
  const s = captureState();
  const baseH = 0.50 * H;
  const mv = clamp(speed, 0, 1.3);
  const runB = smoothstep(0.45, 0.90, mv);
  const sprB = smoothstep(0.92, 1.25, mv);
  const p = walkPhase;
  const sL = Math.sin(p);
  const sR = -sL;
  const cL = Math.cos(p);
  const cR = -cL;
  const br = Math.sin(time * 2.1);

  if (mv < 0.04) {
    if (form === 'dual') {
      s.hipsY = baseH - 0.08 * H + br * 0.004;
      s.hipsRy = 0.24;
      s.spineRx = 0.22 + br * 0.015;
      s.spineRy = -0.14;
      s.headRx = -0.22;
      s.headRy = -0.08;
      s.lLegRx = -0.42; s.lKneeRx = 0.55; s.lLegRz = -0.14;
      s.rLegRx = 0.24; s.rKneeRx = 0.36; s.rLegRz = 0.14;
      s.rArmRz = relaxZ + 0.16; s.rArmRx = 0.08; s.rArmRy = -0.18; s.rForeRx = -0.45;
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.58; s.lArmRy = -0.35; s.lForeRx = -0.85;
      return s;
    }
    if (form === 'combat') {
      s.hipsY = baseH - 0.045 * H + br * 0.003;
      s.hipsRy = 0.36;
      s.spineRx = 0.15 + br * 0.012;
      s.spineRy = -0.16;
      s.headRx = -0.14;
      s.headRy = -0.18;
      s.lLegRx = -0.30; s.lKneeRx = 0.42; s.lLegRz = -0.10;
      s.rLegRx = 0.20; s.rKneeRx = 0.26; s.rLegRz = 0.11;
      s.rArmRz = relaxZ * 0.72; s.rArmRx = -0.34; s.rArmRy = 0.14; s.rForeRx = -0.58; s.rForeRz = -0.08;
      s.lArmRz = -relaxZ * 0.52; s.lArmRx = -0.46; s.lArmRy = -0.32; s.lForeRx = -0.96;
      return s;
    }
    s.hipsY = baseH + br * 0.002;
    s.spineRx = 0.03 + br * 0.008;
    s.headRx = -0.02 - br * 0.006;
    s.headRy = Math.sin(time * 0.7) * 0.05;
    s.lArmRz = -relaxZ; s.lArmRx = 0.02; s.lForeRx = -0.16;
    s.rArmRz = relaxZ; s.rArmRx = 0.02; s.rForeRx = -0.16;
    return s;
  }

  const wadeBlend = wade ? 1 : 0;
  const amp = lerp(0.32, 0.72, runB) + sprB * 0.18;
  const kneeAmp = lerp(0.45, 1.05, runB) + wadeBlend * 0.32;
  const bounce = (cL * cL - 0.5) * 0.04 * H * clamp(mv, 0, 1);

  s.hipsY = baseH - (0.015 + 0.035 * runB + 0.03 * sprB + 0.03 * wadeBlend) * H + bounce;
  s.hipsX = -sL * 0.014 * H;
  s.hipsRy = -sL * (0.08 + 0.05 * runB);
  s.hipsRz = sL * 0.022;

  s.spineRx = 0.06 + runB * 0.14 + sprB * 0.14 + wadeBlend * 0.08;
  s.spineRy = sL * (0.10 + 0.07 * runB);
  s.headRx = -s.spineRx * 0.74;
  s.headRy = -s.spineRy * 0.45;

  s.lLegRx = -(sL * amp + 0.05);
  s.lKneeRx = Math.max(0, Math.cos(p - 0.38)) * kneeAmp + Math.max(0, Math.sin(p - 0.48)) * 0.16;
  s.rLegRx = -(sR * amp + 0.05);
  s.rKneeRx = Math.max(0, Math.cos(p + Math.PI - 0.38)) * kneeAmp + Math.max(0, Math.sin(p + Math.PI - 0.48)) * 0.16;

  const armAmp = lerp(0.28, 0.68, runB) + sprB * 0.16;
  const armBend = -(0.22 + runB * 0.48 + sprB * 0.25);

  s.lArmRz = -relaxZ - (form === 'dual' ? 0.06 : 0.02);
  s.lArmRx = form === 'dual' ? -0.45 + sL * 0.26 : sL * armAmp;
  s.lForeRx = form === 'dual' ? -0.78 : armBend - Math.max(0, -sL) * 0.24;

  s.rArmRz = relaxZ + (form !== 'relaxed' ? 0.08 : 0.02);
  s.rArmRx = form !== 'relaxed' ? -0.26 + sR * 0.22 : sR * armAmp;
  s.rForeRx = form !== 'relaxed' ? -0.48 : armBend - Math.max(0, -sR) * 0.24;
  return s;
}

function evalClipState({ clipName, prog, H, relaxZ, time }) {
  const s = captureState();
  const baseH = 0.50 * H;
  const p = clamp(prog, 0, 1);
  const sw = Math.sin(p * Math.PI);
  const br = Math.sin(time * 2.0) * 0.02;

  switch (clipName) {
    case 'Jump': {
      s.hipsY = baseH + sw * 0.06 * H;
      s.spineRx = 0.14;
      s.headRx = -0.12;
      s.lLegRx = -0.58; s.lKneeRx = 0.72;
      s.rLegRx = 0.18; s.rKneeRx = 0.48;
      s.lArmRz = -relaxZ - 0.32; s.lArmRx = -0.45; s.lForeRx = -0.65;
      s.rArmRz = relaxZ + 0.32; s.rArmRx = 0.15; s.rForeRx = -0.45;
      return s;
    }
    case 'DrawSword': {
      const pull = smoothstep(0.05, 0.45, p);
      const clear = smoothstep(0.42, 0.82, p);
      const settle = smoothstep(0.75, 1.0, p);
      s.hipsY = baseH - 0.04 * H * smoothstep(0.2, 0.9, p);
      s.spineRy = lerp(-0.32, 0.18, clear);
      s.rArmRz = relaxZ * lerp(0.5, 0.1, pull * (1 - clear)) + clear * 0.18;
      s.rArmRx = -lerp(0.1, 2.35, pull * (1 - settle)) - settle * 0.34;
      s.rArmRy = lerp(0.1, -0.45, pull * (1 - clear)) + clear * 0.18;
      s.rForeRx = -lerp(0.2, 1.45, pull * (1 - clear)) - clear * 0.55;
      s.lArmRz = -relaxZ * 0.65; s.lArmRx = -0.42; s.lForeRx = -0.82;
      return s;
    }
    case 'SheatheSword': {
      const rev = 1 - p;
      return evalClipState({ clipName: 'DrawSword', prog: rev, H, relaxZ, time });
    }
    case 'Slash1':
    case 'Slash2': {
      const dir = clipName === 'Slash2' ? -1 : 1;
      s.hipsY = baseH - 0.08 * H * sw;
      s.spineRx = 0.18 * sw + 0.12;
      s.spineRy = dir * (0.42 - p * 0.88);
      s.lLegRx = -0.38 - 0.16 * sw; s.lKneeRx = 0.56;
      s.rLegRx = 0.24 + 0.12 * sw; s.rKneeRx = 0.32;
      s.rArmRz = relaxZ * 0.25 + 0.32 * sw;
      s.rArmRx = dir > 0 ? (-1.85 + p * 2.05) : (-0.85 - sw * 0.65);
      s.rArmRy = dir * (-0.55 + p * 1.15);
      s.rForeRx = -0.42;
      s.lArmRz = -relaxZ * 0.7; s.lArmRx = -0.35 + sw * 0.35; s.lForeRx = -0.75;
      return s;
    }
    case 'Slash3':
    case 'SkillVertical': {
      const rise = smoothstep(0.0, 0.38, p);
      const cleave = smoothstep(0.35, 0.72, p);
      s.hipsY = baseH + rise * (1 - cleave) * 0.04 * H - cleave * 0.10 * H;
      s.spineRx = -0.18 * rise * (1 - cleave) + cleave * 0.36;
      s.lLegRx = -0.36 - cleave * 0.28; s.lKneeRx = 0.45 + cleave * 0.38;
      s.rLegRx = 0.22 + cleave * 0.18; s.rKneeRx = 0.28;
      s.rArmRz = relaxZ * 0.2;
      s.rArmRx = lerp(-0.35, -2.55, rise) + cleave * 2.15;
      s.rForeRx = -lerp(0.6, 0.35, cleave);
      s.lArmRz = -relaxZ * 0.4;
      s.lArmRx = lerp(-0.45, -2.35, rise) + cleave * 1.95;
      s.lForeRx = -0.52;
      return s;
    }
    case 'SkillHorizontal': {
      s.hipsY = baseH - 0.09 * H * sw;
      s.spineRx = 0.22 * sw + 0.10;
      s.spineRy = -0.68 + p * 1.38;
      s.lLegRx = -0.42; s.lKneeRx = 0.62;
      s.rLegRx = 0.28; s.rKneeRx = 0.36;
      s.rArmRz = relaxZ * 0.05 - sw * 0.45;
      s.rArmRx = -1.32;
      s.rArmRy = -0.82 + p * 1.68;
      s.rForeRx = -0.24;
      s.lArmRz = -relaxZ * 0.7; s.lArmRx = -0.25 + sw * 0.45; s.lForeRx = -0.65;
      return s;
    }
    case 'SkillSlant': {
      s.hipsY = baseH - 0.08 * H * sw;
      s.spineRx = 0.26 * sw + 0.08;
      s.spineRy = -0.48 + p * 1.05;
      s.lLegRx = -0.44; s.lKneeRx = 0.60;
      s.rLegRx = 0.24; s.rKneeRx = 0.30;
      s.rArmRz = relaxZ * 0.15;
      s.rArmRx = -2.25 + p * 1.85;
      s.rArmRy = -0.52 + p * 1.12;
      s.rForeRx = -0.32;
      s.lArmRz = -relaxZ * 0.6; s.lArmRx = -0.35; s.lForeRx = -0.70;
      return s;
    }
    case 'SkillThrust': {
      const lunge = smoothstep(0.15, 0.55, p) * (1 - smoothstep(0.65, 1.0, p));
      s.hipsY = baseH - lunge * 0.11 * H;
      s.hipsZ = lunge * 0.12 * H;
      s.spineRx = 0.15 + lunge * 0.24;
      s.spineRy = 0.35 * lunge;
      s.headRx = -0.25 * lunge;
      s.lLegRx = -0.34 - lunge * 0.42; s.lKneeRx = 0.45 + lunge * 0.48;
      s.rLegRx = 0.24 + lunge * 0.24; s.rKneeRx = 0.24;
      s.rArmRz = relaxZ * 0.22;
      s.rArmRx = lerp(-0.22, -1.48, lunge);
      s.rForeRx = -lerp(1.25, 0.08, lunge);
      s.lArmRz = -relaxZ * 0.8; s.lArmRx = 0.45 * lunge; s.lForeRx = -0.35;
      return s;
    }
    case 'Parry': {
      s.hipsY = baseH - 0.06 * H;
      s.spineRx = 0.14; s.spineRy = -0.24;
      s.headRy = 0.22;
      s.lLegRx = -0.36; s.lKneeRx = 0.48;
      s.rLegRx = 0.22; s.rKneeRx = 0.28;
      s.rArmRz = relaxZ * 0.22; s.rArmRx = -0.92; s.rArmRy = 0.62; s.rForeRx = -0.95;
      s.lArmRz = -relaxZ * 0.35; s.lArmRx = -0.82; s.lArmRy = -0.52; s.lForeRx = -1.05;
      return s;
    }
    case 'ParryDeflect': {
      s.hipsY = baseH - 0.05 * H;
      s.spineRy = lerp(-0.24, 0.48, sw);
      s.rArmRz = relaxZ * 0.18; s.rArmRx = lerp(-0.92, -1.45, sw); s.rArmRy = lerp(0.62, -0.58, sw);
      s.rForeRx = -lerp(0.95, 0.32, sw);
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.45; s.lForeRx = -0.65;
      return s;
    }
    case 'DodgeStep': {
      s.hipsY = baseH - sw * 0.11 * H;
      s.hipsZ = -sw * 0.08 * H;
      s.spineRx = 0.26 * sw + 0.10;
      s.lLegRx = -0.46 - sw * 0.20; s.lKneeRx = 0.70;
      s.rLegRx = 0.34 + sw * 0.24; s.rKneeRx = 0.42;
      s.rArmRz = relaxZ + 0.18 * sw; s.rArmRx = 0.28 * sw; s.rForeRx = -0.65;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.72; s.lForeRx = -0.95;
      return s;
    }
    case 'DodgeRoll': {
      const tuck = smoothstep(0.05, 0.25, p) * (1 - smoothstep(0.75, 0.98, p));
      s.hipsY = baseH - 0.20 * H * tuck;
      s.hipsRx = p * Math.PI * 2;
      s.spineRx = 0.45 * tuck;
      s.headRx = 0.35 * tuck;
      s.lLegRx = -1.35 * tuck; s.lKneeRx = 1.85 * tuck;
      s.rLegRx = -1.35 * tuck; s.rKneeRx = 1.85 * tuck;
      s.rArmRz = relaxZ * 0.4; s.rArmRx = -1.05 * tuck; s.rForeRx = -1.55 * tuck;
      s.lArmRz = -relaxZ * 0.4; s.lArmRx = -1.05 * tuck; s.lForeRx = -1.55 * tuck;
      return s;
    }
    case 'HitStagger': {
      const k = Math.sin(clamp(p * 1.25, 0, 1) * Math.PI);
      s.hipsY = baseH - 0.04 * H * k;
      s.hipsZ = -0.10 * H * k;
      s.spineRx = -0.34 * k;
      s.headRx = -0.22 * k;
      s.lArmRz = -relaxZ - 0.48 * k; s.lArmRx = -0.30 * k; s.lForeRx = -0.45;
      s.rArmRz = relaxZ + 0.48 * k; s.rArmRx = -0.25 * k; s.rForeRx = -0.40;
      s.lLegRx = -0.20; s.lKneeRx = 0.30;
      s.rLegRx = 0.24; s.rKneeRx = 0.36;
      return s;
    }
    case 'DualDraw': {
      const pull = smoothstep(0.05, 0.45, p);
      const clear = smoothstep(0.45, 0.82, p);
      s.hipsY = baseH - 0.08 * H * clear;
      s.spineRx = 0.16 * clear;
      const up = -lerp(0.2, 2.3, pull * (1 - clear)) - clear * 0.55;
      s.rArmRz = relaxZ * (1 - clear * 0.3) + clear * 0.25;
      s.lArmRz = -relaxZ * (1 - clear * 0.3) - clear * 0.25;
      s.rArmRx = up; s.lArmRx = up;
      s.rForeRx = -lerp(0.4, 1.5, pull * (1 - clear)) - clear * 0.55;
      s.lForeRx = s.rForeRx;
      return s;
    }
    case 'DualSheathe': {
      return evalClipState({ clipName: 'DualDraw', prog: 1 - p, H, relaxZ, time });
    }
    case 'DualSlash': {
      const w = Math.sin(p * Math.PI * 2);
      s.hipsY = baseH - 0.09 * H;
      s.spineRx = 0.22;
      s.spineRy = w * 0.52;
      s.lLegRx = -0.42; s.lKneeRx = 0.58;
      s.rLegRx = 0.26; s.rKneeRx = 0.36;
      s.rArmRz = relaxZ * 0.2 + Math.abs(w) * 0.25;
      s.lArmRz = -relaxZ * 0.2 - Math.abs(w) * 0.25;
      s.rArmRx = -1.25 + w * 0.65; s.rArmRy = w * 0.55; s.rForeRx = -0.45;
      s.lArmRx = -1.25 - w * 0.65; s.lArmRy = w * 0.55; s.lForeRx = -0.45;
      return s;
    }
    case 'DualParry': {
      s.hipsY = baseH - 0.08 * H;
      s.spineRx = 0.20;
      s.lLegRx = -0.38; s.lKneeRx = 0.52;
      s.rLegRx = 0.24; s.rKneeRx = 0.34;
      s.rArmRz = relaxZ * 0.15; s.rArmRx = -1.18; s.rArmRy = 0.68; s.rForeRx = -1.05;
      s.lArmRz = -relaxZ * 0.15; s.lArmRx = -1.28; s.lArmRy = -0.68; s.lForeRx = -1.05;
      return s;
    }
    case 'StarburstStream': {
      s.hipsY = baseH - 0.10 * H;
      s.spineRx = 0.26;
      if (p < 0.38) {
        const k = Math.sin(p / 0.38 * Math.PI * 3.0);
        s.spineRy = k * 0.56;
        s.rArmRx = -1.35 + k * 0.65; s.rArmRy = k * 0.65; s.rForeRx = -0.36; s.rArmRz = relaxZ * 0.18;
        s.lArmRx = -1.35 - k * 0.65; s.lArmRy = k * 0.65; s.lForeRx = -0.36; s.lArmRz = -relaxZ * 0.18;
      } else if (p < 0.64) {
        const sp = (p - 0.38) / 0.26;
        s.hipsRy = sp * Math.PI * 2;
        s.rArmRz = -0.35; s.lArmRz = 0.35;
        s.rArmRx = -1.45; s.lArmRx = -1.45;
        s.rForeRx = -0.25; s.lForeRx = -0.25;
      } else {
        const fin = smoothstep(0.64, 0.80, p);
        s.hipsY = baseH - 0.12 * H;
        s.spineRx = lerp(-0.1, 0.38, fin);
        s.lLegRx = -0.58; s.lKneeRx = 0.78;
        s.rLegRx = 0.32; s.rKneeRx = 0.42;
        s.rArmRz = lerp(-0.2, relaxZ * 0.25, fin);
        s.lArmRz = lerp(0.2, -relaxZ * 0.25, fin);
        s.rArmRx = lerp(-2.35, -1.42, fin);
        s.lArmRx = lerp(-2.35, -1.42, fin);
        s.rArmRy = 0.44 * fin; s.lArmRy = -0.44 * fin;
        s.rForeRx = -0.32; s.lForeRx = -0.32;
      }
      return s;
    }
    case 'SitBench': {
      s.hipsY = 0.29 * H;
      s.spineRx = -0.04 + br * 0.4;
      s.headRx = 0.04; s.headRy = Math.sin(time * 0.8) * 0.08;
      s.lLegRx = -1.36; s.lKneeRx = 1.42;
      s.rLegRx = -1.36; s.rKneeRx = 1.42;
      s.lArmRz = -relaxZ * 0.75; s.lArmRx = -0.45; s.lForeRx = -0.78;
      s.rArmRz = relaxZ * 0.75; s.rArmRx = -0.45; s.rForeRx = -0.78;
      return s;
    }
    case 'SitGround': {
      s.hipsY = 0.11 * H;
      s.spineRx = 0.12 + br * 0.5;
      s.headRy = 0.08;
      s.lLegRx = -1.28; s.lKneeRx = 1.48; s.lLegRz = -0.15;
      s.rLegRx = -1.42; s.rKneeRx = 1.45; s.rLegRz = 0.42;
      s.lArmRz = -relaxZ * 0.65; s.lArmRx = -0.68; s.lForeRx = -0.88;
      s.rArmRz = relaxZ + 0.15; s.rArmRx = 0.25; s.rForeRx = -0.18;
      return s;
    }
    case 'LeanWall': {
      s.hipsY = baseH - 0.02 * H;
      s.spineRx = -0.14 + br * 0.3;
      s.headRx = 0.16; s.headRy = -0.14;
      s.lLegRx = -0.12; s.lKneeRx = 0.08;
      s.rLegRx = 0.26; s.rKneeRx = 0.92;
      s.lArmRz = -relaxZ * 0.35; s.lArmRx = -0.78; s.lArmRy = -0.72; s.lForeRx = -1.42;
      s.rArmRz = relaxZ * 0.35; s.rArmRx = -0.72; s.rArmRy = 0.72; s.rForeRx = -1.48;
      return s;
    }
    case 'LeanRail': {
      s.hipsY = baseH - 0.02 * H;
      s.spineRx = 0.38 + br * 0.4;
      s.headRx = -0.34;
      s.lArmRz = -relaxZ * 0.65; s.lArmRx = -0.72; s.lForeRx = -0.95;
      s.rArmRz = relaxZ * 0.65; s.rArmRx = -0.72; s.rForeRx = -0.95;
      return s;
    }
    case 'ArmsCrossed': {
      s.hipsY = baseH - 0.01 * H;
      s.spineRx = 0.02 + br * 0.3;
      s.hipsRy = 0.16; s.spineRy = -0.10;
      s.lLegRx = -0.05; s.rLegRx = 0.06;
      s.lArmRz = -relaxZ * 0.35; s.lArmRx = -0.78; s.lArmRy = -0.72; s.lForeRx = -1.42;
      s.rArmRz = relaxZ * 0.35; s.rArmRx = -0.72; s.rArmRy = 0.72; s.rForeRx = -1.48;
      return s;
    }
    case 'TalkPoint': {
      const g = Math.sin(p * Math.PI * 2);
      s.hipsY = baseH;
      s.spineRx = 0.05; s.spineRy = -0.16;
      s.rArmRz = relaxZ * 0.45; s.rArmRx = -0.95 - g * 0.24; s.rForeRx = -0.45 + g * 0.25;
      s.lArmRz = -relaxZ * 0.65; s.lArmRx = -0.25; s.lForeRx = -0.82;
      return s;
    }
    case 'Wave': {
      const wv = Math.sin(p * Math.PI * 4) * 0.28;
      s.hipsY = baseH;
      s.spineRz = 0.05;
      s.lArmRz = 0.72; s.lArmRx = -1.15; s.lForeRx = -0.85 - wv;
      s.rArmRz = relaxZ; s.rArmRx = 0.02; s.rForeRx = -0.16;
      return s;
    }
    case 'KneelInspect': {
      s.hipsY = 0.26 * H;
      s.spineRx = 0.42;
      s.headRx = 0.12;
      s.lLegRx = -1.28; s.lKneeRx = 1.48;
      s.rLegRx = 0.12; s.rKneeRx = 1.48;
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.82; s.lForeRx = -0.85;
      s.rArmRz = relaxZ * 0.70; s.rArmRx = -0.96 + br; s.rForeRx = -0.28;
      return s;
    }
    case 'Victory': {
      const hold = smoothstep(0.0, 0.25, p);
      s.hipsY = baseH - 0.02 * H * (1 - hold);
      s.spineRx = -0.10 * hold; s.spineRy = -0.12 * hold;
      s.headRx = -0.08 * hold;
      s.rArmRz = lerp(relaxZ * 0.7, -0.18, hold);
      s.rArmRx = lerp(-0.34, -2.55, hold);
      s.rForeRx = lerp(-0.58, -0.22, hold);
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.42; s.lForeRx = -0.95;
      return s;
    }
    case 'WalkStart':
    case 'StopBrake':
      return evalLocomotionState({ H, relaxZ, speed: 0.28, walkPhase: p * Math.PI, time, form: 'relaxed', wade: false });
    case 'WalkBackward':
      return evalLocomotionState({ H, relaxZ, speed: 0.34, walkPhase: -p * Math.PI * 2, time, form: 'combat', wade: false });
    case 'StrafeLeft':
    case 'StrafeRight': {
      const ds = clipName === 'StrafeLeft' ? 1 : -1;
      const step = Math.sin(p * Math.PI * 2);
      s.hipsY = baseH - 0.06 * H; s.hipsRz = ds * 0.08;
      s.spineRx = 0.14; s.spineRz = -ds * 0.06;
      s.lLegRz = -0.06 - step * 0.18; s.lKneeRx = 0.35 + Math.max(0, Math.cos(p * Math.PI * 2)) * 0.25;
      s.rLegRz = 0.06 - step * 0.18; s.rKneeRx = 0.35 + Math.max(0, -Math.cos(p * Math.PI * 2)) * 0.25;
      s.rArmRz = relaxZ * 0.72; s.rArmRx = -0.34; s.rForeRx = -0.58;
      s.lArmRz = -relaxZ * 0.52; s.lArmRx = -0.46; s.lForeRx = -0.96;
      return s;
    }
    case 'DodgeForward':
      return evalClipState({ clipName: 'DodgeStep', prog: p, H, relaxZ, time });
    case 'DodgeBackstep': {
      s.hipsY = baseH - 0.08 * H * sw; s.hipsZ = -0.14 * H * sw;
      s.spineRx = -0.14 * sw; s.lLegRx = -0.25 * sw; s.lKneeRx = 0.48 * sw;
      s.rArmRz = relaxZ * 0.5; s.rArmRx = -0.58; s.rForeRx = -0.82;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.58; s.lForeRx = -0.82;
      return s;
    }
    case 'DodgeLeft':
    case 'DodgeRight': {
      const ds = clipName === 'DodgeLeft' ? 1 : -1;
      s.hipsY = baseH - 0.10 * H * sw; s.hipsX = ds * 0.14 * H * sw;
      s.hipsRz = ds * 0.22 * sw; s.spineRz = -ds * 0.16 * sw;
      s.rArmRz = relaxZ * 0.7; s.rArmRx = -0.34; s.rForeRx = -0.58;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.46; s.lForeRx = -0.96;
      return s;
    }
    case 'SkillCharge': {
      s.hipsY = baseH - 0.10 * H; s.hipsRy = 0.55; s.spineRx = 0.18; s.spineRy = 0.35;
      s.headRy = -0.52; s.lLegRx = -0.45; s.lKneeRx = 0.62; s.rLegRx = 0.28;
      s.rArmRz = -0.25; s.rArmRx = -0.75; s.rArmRy = -0.72; s.rForeRx = -0.95;
      s.lArmRz = -relaxZ * 0.4; s.lArmRx = -0.72; s.lForeRx = -0.92;
      return s;
    }
    case 'SkillPostStiffness': {
      s.hipsY = baseH - 0.11 * H; s.spineRx = 0.42 + br * 0.6; s.headRx = -0.24;
      s.lLegRx = -0.44; s.lKneeRx = 0.62; s.rLegRx = 0.28;
      s.rArmRz = relaxZ * 0.45; s.rArmRx = -0.22; s.rForeRx = -0.22;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.35; s.lForeRx = -0.48;
      return s;
    }
    case 'SwitchCall': {
      s.hipsY = baseH - 0.08 * H * sw; s.hipsX = -0.10 * H * sw; s.headRy = -0.55 * sw;
      s.lArmRz = -relaxZ - 0.55 * sw; s.lArmRx = -0.95 * sw; s.lForeRx = -0.45;
      s.rArmRz = relaxZ * 0.65; s.rArmRx = -0.45; s.rForeRx = -0.75;
      return s;
    }
    case 'RapierFlurry': {
      const stab = Math.abs(Math.sin(p * Math.PI * 3));
      s.hipsY = baseH - 0.10 * H; s.spineRx = 0.24; s.spineRy = 0.45; s.headRy = -0.42;
      s.rArmRz = relaxZ * 0.25; s.rArmRx = lerp(-0.55, -1.52, stab); s.rForeRx = lerp(-1.15, -0.08, stab);
      s.lArmRz = -relaxZ - 0.3; s.lArmRx = 0.48; s.lForeRx = -0.35;
      s.lLegRx = -0.48; s.lKneeRx = 0.68; s.rLegRx = 0.28;
      return s;
    }
    case 'IaidoSlash': {
      const cut = smoothstep(0.22, 0.55, p);
      s.hipsY = baseH - lerp(0.14, 0.08, cut) * H; s.spineRx = 0.30;
      s.spineRy = lerp(-0.35, 0.68, cut);
      s.rArmRz = relaxZ * 0.15 - cut * 0.35; s.rArmRx = -1.25; s.rArmRy = lerp(0.85, -0.82, cut); s.rForeRx = -lerp(1.25, 0.18, cut);
      s.lArmRz = -relaxZ * 0.6; s.lArmRx = -0.35 + cut * 0.5; s.lForeRx = -0.75;
      return s;
    }
    case 'AxeHeavyCleave': {
      const up = smoothstep(0.0, 0.35, p);
      const smash = smoothstep(0.35, 0.68, p);
      s.hipsY = baseH - smash * 0.12 * H;
      s.spineRx = lerp(-0.18, 0.42, smash);
      const armAng = lerp(-0.55, -2.55, up) + smash * 2.15;
      s.rArmRz = relaxZ * 0.2; s.rArmRx = armAng; s.rForeRx = -0.38;
      s.lArmRz = -relaxZ * 0.2; s.lArmRx = armAng; s.lForeRx = -0.38;
      return s;
    }
    case 'ShieldGuard':
    case 'ShieldBash': {
      const bash = clipName === 'ShieldBash' ? sw : 0;
      s.hipsY = baseH - 0.08 * H; s.spineRx = 0.18 + bash * 0.20; s.spineRy = -0.25 + bash * 0.35;
      s.lArmRz = -relaxZ * 0.3; s.lArmRx = -1.15 - bash * 0.35; s.lArmRy = -0.45; s.lForeRx = -1.10 + bash * 0.35;
      s.rArmRz = relaxZ * 0.75; s.rArmRx = -0.32 + bash * 0.25; s.rForeRx = -0.65;
      s.lLegRx = -0.40; s.lKneeRx = 0.55; s.rLegRx = 0.26;
      return s;
    }
    case 'UseCrystal':
    case 'DrinkPotion': {
      s.hipsY = baseH; s.spineRx = -0.06 * sw; s.headRx = -0.22 * sw;
      s.rArmRz = relaxZ * 0.35; s.rArmRx = lerp(-0.1, clipName === 'UseCrystal' ? -1.95 : -1.55, sw);
      s.rForeRx = lerp(-0.2, clipName === 'DrinkPotion' ? -1.45 : -0.55, sw);
      return s;
    }
    case 'StatusParalysis': {
      const vib = Math.sin(p * Math.PI * 10) * 0.06;
      s.hipsY = baseH - 0.05 * H; s.spineRx = 0.12; s.spineRz = vib; s.headRx = -0.14; s.headRz = -vib;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.38; s.lForeRx = -0.82;
      s.rArmRz = relaxZ * 0.5; s.rArmRx = -0.38; s.rForeRx = -0.82;
      return s;
    }
    case 'LowHpKneel':
      return evalClipState({ clipName: 'KneelInspect', prog: p, H, relaxZ, time });
    case 'KnockdownGetup': {
      const rise = smoothstep(0.15, 0.9, p);
      s.hipsY = lerp(0.12, 0.48, rise) * H;
      s.hipsRx = lerp(-1.32, 0.0, rise);
      s.spineRx = lerp(0.25, 0.12, rise);
      s.lLegRx = lerp(-0.4, -0.3, rise); s.lKneeRx = 0.5;
      return s;
    }
    case 'ClimbUp': {
      const c = Math.sin(p * Math.PI * 2);
      s.hipsY = baseH; s.headRx = -0.28;
      s.lArmRz = -relaxZ * 0.4; s.lArmRx = -1.65 - c * 0.48; s.lForeRx = -0.85 + c * 0.35;
      s.rArmRz = relaxZ * 0.4; s.rArmRx = -1.65 + c * 0.48; s.rForeRx = -0.85 - c * 0.35;
      s.lLegRx = -0.65 + c * 0.35; s.lKneeRx = 0.95;
      s.rLegRx = -0.65 - c * 0.35; s.rKneeRx = 0.95;
      return s;
    }
    case 'FallLoop': {
      const fl = Math.sin(p * Math.PI * 2) * 0.22;
      s.hipsY = baseH + 0.08 * H; s.spineRx = 0.15;
      s.lArmRz = -0.45; s.lArmRx = -0.85 + fl; s.rArmRz = 0.45; s.rArmRx = -0.85 - fl;
      s.lLegRx = -0.48; s.lKneeRx = 0.72; s.rLegRx = -0.24; s.rKneeRx = 0.42;
      return s;
    }
    case 'LandHard':
      return evalClipState({ clipName: 'DodgeStep', prog: 1 - p, H, relaxZ, time });
    case 'OpenSystemMenu': {
      const slide = smoothstep(0.15, 0.55, p);
      s.rArmRz = relaxZ * 0.4; s.rArmRx = lerp(-1.45, -0.75, slide); s.rForeRx = -0.65;
      s.lArmRz = -relaxZ; s.lForeRx = -0.18;
      return s;
    }
    case 'HandoverItem': {
      s.spineRx = 0.12 * sw; s.headRx = 0.10 * sw;
      s.rArmRz = relaxZ * 0.55; s.rArmRx = -0.82 * sw; s.rArmRy = 0.25; s.rForeRx = -0.55;
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.76 * sw; s.lArmRy = -0.25; s.lForeRx = -0.55;
      return s;
    }
    case 'BlacksmithHammer': {
      const hit = Math.abs(Math.sin(p * Math.PI * 2));
      s.hipsY = baseH - 0.06 * H; s.spineRx = 0.18 + hit * 0.18;
      s.rArmRz = relaxZ * 0.3; s.rArmRx = lerp(-2.15, -0.65, hit); s.rForeRx = -0.65;
      s.lArmRz = -relaxZ * 0.5; s.lArmRx = -0.72; s.lForeRx = -0.85;
      return s;
    }
    case 'InspectChestOpen': {
      s.hipsY = baseH - 0.10 * H * sw; s.spineRx = 0.38 * sw;
      s.rArmRz = relaxZ * 0.55; s.rArmRx = -0.95 * sw; s.rForeRx = -0.55;
      s.lArmRz = -relaxZ * 0.55; s.lArmRx = -0.95 * sw; s.lForeRx = -0.55;
      return s;
    }
    case 'BrowseNoticeBoard': {
      s.headRx = -0.10 + br * 0.5;
      s.rArmRz = relaxZ * 0.45; s.rArmRx = -1.15; s.rForeRx = -1.45;
      s.lArmRz = -relaxZ * 0.9; s.lForeRx = -0.45;
      return s;
    }
    case 'GrassNap': {
      s.hipsY = 0.12 * H; s.hipsRx = -1.42; s.headRx = 0.15;
      s.rArmRz = -0.2; s.rArmRx = -2.25; s.rForeRx = -1.45;
      s.lArmRz = 0.2; s.lArmRx = -2.25; s.lForeRx = -1.45;
      s.lLegRx = -0.65; s.lKneeRx = 1.25;
      return s;
    }
    case 'FishCastReel': {
      const cast = smoothstep(0.25, 0.52, p);
      s.spineRx = lerp(-0.12, 0.14, cast);
      s.rArmRz = relaxZ * 0.45; s.rArmRx = lerp(-1.55, -0.75, cast); s.rForeRx = -0.65;
      s.lArmRz = -relaxZ * 0.45; s.lArmRx = -0.82; s.lForeRx = -0.85 + Math.sin(p * Math.PI * 4) * 0.15;
      return s;
    }
    case 'EatSnack':
      return evalClipState({ clipName: 'DrinkPotion', prog: p, H, relaxZ, time });
    case 'CheerApplaud': {
      const cl = Math.abs(Math.sin(p * Math.PI * 3));
      s.rArmRz = relaxZ * 0.4 - cl * 0.18; s.rArmRx = -0.75; s.rForeRx = -0.95; s.rArmRy = 0.45 * (1 - cl);
      s.lArmRz = -relaxZ * 0.4 + cl * 0.18; s.lArmRx = -0.75; s.lForeRx = -0.95; s.lArmRy = -0.45 * (1 - cl);
      return s;
    }
    case 'ShiverCold': {
      const sh = Math.sin(p * Math.PI * 8) * 0.05;
      const base = evalClipState({ clipName: 'ArmsCrossed', prog: p, H, relaxZ, time });
      base.hipsY -= 0.02 * H;
      base.spineRx = 0.24;
      base.spineRz = sh;
      base.headRx = 0.18;
      base.headRy += sh * 2.4;
      return base;
    }
    case 'CombatIdle':
      return evalLocomotionState({ H, relaxZ, speed: 0, walkPhase: 0, time, form: 'combat', wade: false });
    case 'DualIdle':
      return evalLocomotionState({ H, relaxZ, speed: 0, walkPhase: 0, time, form: 'dual', wade: false });
    case 'Walk':
      return evalLocomotionState({ H, relaxZ, speed: 0.36, walkPhase, time, form: 'relaxed', wade: false });
    case 'Run':
      return evalLocomotionState({ H, relaxZ, speed: 0.72, walkPhase, time, form: 'relaxed', wade: false });
    case 'Sprint':
      return evalLocomotionState({ H, relaxZ, speed: 1.15, walkPhase, time, form: 'relaxed', wade: false });
    case 'Wade':
      return evalLocomotionState({ H, relaxZ, speed: 0.42, walkPhase, time, form: 'relaxed', wade: true });
    default:
      return evalLocomotionState({ H, relaxZ, speed: 0, walkPhase: 0, time, form: 'relaxed', wade: false });
  }
}

export function applyFallbackPose(bones, {
  height = 1.74,
  relaxZ = 0.36,
  clipName = 'Idle',
  prevClipName = 'Idle',
  blend = 1,
  clipProg = 0,
  speed = 0,
  walkPhase = 0,
  time = 0,
  form = 'relaxed',
  wade = false,
  turnBank = 0
} = {}) {
  if (!bones?.hips) return;
  const H = height;

  const evalFor = (name) => {
    if (name === 'Idle' || name === 'CombatIdle' || name === 'DualIdle' || name === 'Walk' || name === 'Run' || name === 'Sprint' || name === 'Wade') {
      if (name === 'Idle' || name === 'CombatIdle' || name === 'DualIdle') {
        const f = name === 'DualIdle' ? 'dual' : name === 'CombatIdle' ? 'combat' : form;
        return evalLocomotionState({ H, relaxZ, speed, walkPhase, time, form: f, wade });
      }
      return evalLocomotionState({
        H, relaxZ,
        speed: name === 'Sprint' ? 1.15 : name === 'Run' ? 0.74 : name === 'Wade' ? 0.45 : 0.38,
        walkPhase, time, form, wade: name === 'Wade' || wade
      });
    }
    return evalClipState({ clipName: name, prog: clipProg, H, relaxZ, time });
  };

  const target = evalFor(clipName);
  const s = blend < 0.999 && prevClipName && prevClipName !== clipName
    ? blendStates(evalFor(prevClipName), target, clamp(blend, 0, 1), captureState())
    : target;

  bones.hips.position.set(s.hipsX, s.hipsY, s.hipsZ);
  bones.hips.rotation.set(s.hipsRx, s.hipsRy, s.hipsRz - turnBank * 0.06 * clamp(speed, 0, 1));
  bones.spine?.rotation.set(s.spineRx, s.spineRy, s.spineRz - turnBank * 0.05 * clamp(speed, 0, 1));
  bones.head?.rotation.set(s.headRx, s.headRy, s.headRz);
  bones.leftArm?.rotation.set(s.lArmRx, s.lArmRy, s.lArmRz);
  bones.leftForeArm?.rotation.set(s.lForeRx, 0, s.lForeRz);
  bones.rightArm?.rotation.set(s.rArmRx, s.rArmRy, s.rArmRz);
  bones.rightForeArm?.rotation.set(s.rForeRx, 0, s.rForeRz);
  bones.leftUpperLeg?.rotation.set(s.lLegRx, 0, s.lLegRz);
  bones.leftLowerLeg?.rotation.set(s.lKneeRx, 0, 0);
  bones.rightUpperLeg?.rotation.set(s.rLegRx, 0, s.rLegRz);
  bones.rightLowerLeg?.rotation.set(s.rKneeRx, 0, 0);
}
