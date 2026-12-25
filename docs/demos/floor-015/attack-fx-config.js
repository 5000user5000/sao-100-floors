// ai_assisted: true · human_reviewed: false
// Pure data & math configuration for Floor 015 player attack VFX (no Three.js dependency).
// Covers every move in HERO_MOVES (Boss arena) and every combat skill in SWORD_SKILLS (Open World).

import { bossShellHeight } from './boss-camera.js';

/** S33 createSwordTrail color & ribbon-start ('inner') presets for Boss arena weapons & moves. */
export const BOSS_TRAIL_COLORS = Object.freeze({
  sword:       { color: '#42ccff', inner: 0.16 },
  sword_heavy: { color: '#5ce0ff', inner: 0.10 },
  falchion:    { color: '#52c8ff', inner: 0.14 },
  hammer:      { color: '#e5ae4c', inner: 0.56 },
  hammer_slam: { color: '#f0bc5e', inner: 0.48 },
  rapier:      { color: '#f08eac', inner: 0.68 },
  rapier_fin:  { color: '#ffb3ca', inner: 0.62 },
  asuna:       { color: '#c48098', inner: 0.80 },
  charge:      { color: '#78e6ff', inner: 0.08 },
  counter:     { color: '#52dbff', inner: 0.10 },
  riposte:     { color: '#ffd985', inner: 0.68 },
  mist:        { color: '#cce6f5', inner: 0.58 }
});

/** Weapon-level physical & visual profiles (shared by Boss arena & Open World). */
export const WEAPON_PROFILES = Object.freeze({
  sword: {
    id: 'sword',
    bladeLen: 1.20,
    hiltOffset: 0.14,
    innerStart: 0.36,
    trailHex: 0x58d4ff,
    sparkHex: 0x7ce6ff,
    sparkSpeed: 8.5,
    sparkSpread: 0.42,
    dustScale: 0.85,
    style: 'slash'
  },
  falchion: {
    id: 'falchion',
    bladeLen: 1.26,
    hiltOffset: 0.14,
    innerStart: 0.34,
    trailHex: 0x6ecfff,
    sparkHex: 0x9ce2ff,
    sparkSpeed: 9.0,
    sparkSpread: 0.46,
    dustScale: 1.0,
    style: 'slash'
  },
  hammer: {
    id: 'hammer',
    bladeLen: 1.32,
    hiltOffset: 0.22,
    innerStart: 0.68,
    trailHex: 0xe8b65a,
    sparkHex: 0xf4c770,
    sparkSpeed: 7.2,
    sparkSpread: 0.72,
    dustScale: 1.45,
    style: 'blunt'
  },
  rapier: {
    id: 'rapier',
    bladeLen: 1.28,
    hiltOffset: 0.12,
    innerStart: 0.78,
    trailHex: 0xf09bb4,
    sparkHex: 0xffc6d7,
    sparkSpeed: 10.5,
    sparkSpread: 0.22,
    dustScale: 0.55,
    style: 'pierce'
  }
});

/**
 * Per-move VFX specification for every move in HERO_MOVES.
 * `windows`: normalized moveK [start, end] intervals when the blade trail is active (tightly around hits).
 * `mode`: 'ribbon' | 'thrust' | 'slam' | 'eddy' | 'mist' | 'charge' | 'counter' | 'riposte'
 */
/**
 * A drawn cut, for moves whose wrist turns too fast between blows to trace the blade itself.
 * `roll` tilts the plane (0 flat, 90 straight down), `from`/`to` are degrees with 0 ahead and + on the hero's right
 * (up, once the plane is tilted), `r` metres to the edge, `y` height of the centre.
 */
const ARC = (roll, from, to, r, y = 1.2, look = null) => Object.freeze({ roll, from, to, r, y, look });

/** Where the blade of a drawn cut is at `u` (0..1): writes hilt and tip, quick at first and easing out. */
export function arcBlade(arc, u, x, y, z, yaw, hilt, tip) {
  const t = Math.min(1, Math.max(0, u)), e = 1 - Math.pow(1 - t, 1.5);
  const th = (arc.from + (arc.to - arc.from) * e) * Math.PI / 180, ro = arc.roll * Math.PI / 180;
  const fx = Math.sin(yaw), fz = Math.cos(yaw), cr = Math.cos(ro), sr = Math.sin(ro), sn = Math.sin(th), ahead = Math.cos(th);
  // A tilted plane through the hero's line of sight is edge-on to a camera behind them, so its middle is lifted outward
  const lift = 0.62 * Math.abs(sr) * (cr >= 0 ? 1 : -1), a = ahead * Math.cos(lift), n = ahead * Math.sin(lift);
  // The hero's right is (-cos, sin) of the yaw; the plane's normal leans the other way from the blade's side
  const side = sn * cr - n * sr, up = sn * sr + n * cr;
  const dx = fx * a - fz * side, dz = fz * a + fx * side, r = arc.r * (1 - 0.1 * (1 - ahead));
  const cx = x + fx * 0.3, cy = y + arc.y, cz = z + fz * 0.3;
  hilt.set(cx + dx * r * 0.3, cy + up * r * 0.3, cz + dz * r * 0.3);
  tip.set(cx + dx * r, cy + up * r, cz + dz * r);
}

/** The three plain swings of the open world. A rapier pokes instead. */
export const WORLD_LIGHT_ARCS = Object.freeze([ARC(8, -100, 105, 2.05, 1.2), ARC(-10, 105, -105, 2.1, 1.2), ARC(50, 100, -80, 2.2, 1.3)]);

/** Seconds a drawn cut of an open-world skill takes, starting at its hit. */
export const WORLD_ARC_SECONDS = 0.13;

export const BOSS_MOVE_FX = Object.freeze({
  light: Object.freeze({
    sword: Object.freeze([
      { mode: 'ribbon', look: 'sword', windows: [[0.26, 0.52]], tipExt: 0.32, width: 1.0, sparkScale: 0.9, dust: 0.0 },
      { mode: 'ribbon', look: 'sword', windows: [[0.26, 0.52]], tipExt: 0.32, width: 1.0, sparkScale: 0.9, dust: 0.0 },
      { mode: 'ribbon', look: 'sword', windows: [[0.26, 0.52]], tipExt: 0.38, width: 1.08, sparkScale: 1.0, dust: 0.0 },
      { mode: 'ribbon', look: 'sword_heavy', windows: [[0.31, 0.45]], arcs: [ARC(62, 100, -70, 2.25)], tipExt: 0.55, width: 1.22, sparkScale: 1.25, dust: 0.65, finisher: true }
    ]),
    falchion: Object.freeze([
      { mode: 'ribbon', look: 'falchion', windows: [[0.26, 0.52]], tipExt: 0.36, width: 1.04, sparkScale: 0.95, dust: 0.0 },
      { mode: 'ribbon', look: 'falchion', windows: [[0.26, 0.52]], tipExt: 0.36, width: 1.04, sparkScale: 0.95, dust: 0.0 },
      { mode: 'ribbon', look: 'falchion', windows: [[0.26, 0.52]], tipExt: 0.42, width: 1.12, sparkScale: 1.05, dust: 0.0 },
      { mode: 'ribbon', look: 'sword_heavy', windows: [[0.31, 0.45]], arcs: [ARC(62, 100, -70, 2.25)], tipExt: 0.58, width: 1.26, sparkScale: 1.3, dust: 0.75, finisher: true }
    ]),
    hammer: Object.freeze([
      { mode: 'ribbon', look: 'hammer', windows: [[0.34, 0.56]], tipExt: 0.14, width: 0.65, sparkScale: 1.1, dust: 0.75, debris: 10 },
      { mode: 'ribbon', look: 'hammer', windows: [[0.34, 0.56]], tipExt: 0.14, width: 0.65, sparkScale: 1.1, dust: 0.75, debris: 10 },
      { mode: 'slam', look: 'hammer_slam', windows: [[0.42, 0.58]], tipExt: 0.20, width: 0.72, sparkScale: 1.35, dust: 1.2, debris: 18, slamRadius: 2.8, finisher: true }
    ]),
    rapier: Object.freeze([
      { mode: 'thrust', look: 'rapier', windows: [[0.38, 0.50]], sparkScale: 0.85, dust: 0.0 },
      { mode: 'thrust', look: 'rapier', windows: [[0.38, 0.50]], sparkScale: 0.85, dust: 0.0 },
      { mode: 'ribbon', look: 'rapier', windows: [[0.27, 0.48]], tipExt: 0.24, width: 0.68, sparkScale: 0.9, dust: 0.0 },
      { mode: 'thrust', look: 'rapier_fin', windows: [[0.24, 0.34], [0.43, 0.53], [0.62, 0.74]], sparkScale: 1.1, dust: 0.0, finisher: true }
    ])
  }),
  skill: Object.freeze({
    sword: {
      mode: 'ribbon', look: 'sword_heavy',
      // 4 distinct cuts: first 3 brisk & tight, 4th vertical cleave brightest + ground dust
      windows: [[0.10, 0.24], [0.30, 0.44], [0.50, 0.64], [0.71, 0.84]],
      arcs: [ARC(24, -100, 100, 2.2), ARC(-20, 110, -115, 2.25), ARC(48, -100, 82, 2.35), ARC(52, 100, -78, 2.8, 1.35, 'charge')],
      tipExt: 0.56, finalTipExt: 0.78, finalDust: 1.15, finalCrack: 0.75, sparkScale: 1.25
    },
    falchion: {
      mode: 'ribbon', look: 'sword_heavy',
      windows: [[0.10, 0.24], [0.30, 0.44], [0.50, 0.64], [0.71, 0.84]],
      arcs: [ARC(24, -100, 100, 2.2), ARC(-20, 110, -115, 2.25), ARC(48, -100, 82, 2.35), ARC(52, 100, -78, 2.8, 1.35, 'charge')],
      tipExt: 0.58, finalTipExt: 0.80, finalDust: 1.2, finalCrack: 0.8, sparkScale: 1.3
    },
    hammer: {
      // Airborne windup has ZERO trail/VFX; everything detonates at the 0.62 slam impact
      mode: 'slam', look: 'hammer_slam',
      windows: [[0.50, 0.66]], tipExt: 0.16,
      slamRadius: 4.4, crackRadius: 3.4, debris: 24, dust: 1.55, sparkScale: 1.35
    },
    rapier: {
      // 5 crisp short needle thrusts + 1 deep piercing finisher right at 0.84
      mode: 'thrust', look: 'rapier', finalLook: 'rapier_fin',
      windows: [[0.14, 0.22], [0.26, 0.34], [0.38, 0.46], [0.50, 0.58], [0.62, 0.70], [0.82, 0.93]],
      sparkScale: 1.15
    }
  }),
  second: Object.freeze({
    sword: {
      // Eddy Turn: two swirling hollow-center rings following the spin + exit slash
      id: 'eddy_turn', mode: 'eddy', look: 'sword_heavy',
      windows: [[0.18, 0.35], [0.40, 0.57], [0.70, 0.83]],
      arcs: [ARC(5, -70, 230, 2.05, 0.95), ARC(-6, -70, 235, 2.4, 1.15), ARC(38, 100, -100, 2.5)],
      tipExt: 0.65, dust: 0.95, sparkScale: 1.25
    },
    falchion: {
      id: 'eddy_turn', mode: 'eddy', look: 'falchion',
      windows: [[0.18, 0.35], [0.40, 0.57], [0.70, 0.83]],
      arcs: [ARC(5, -70, 230, 2.05, 0.95), ARC(-6, -70, 235, 2.4, 1.15), ARC(38, 100, -100, 2.5)],
      tipExt: 0.68, dust: 1.0, sparkScale: 1.3
    },
    hammer: {
      // Anchor Drop: 3 escalating heavy slams, 3rd noticeably bigger
      id: 'anchor_drop', mode: 'slam', look: 'hammer_slam',
      windows: [[0.14, 0.25], [0.42, 0.53], [0.75, 0.85]], tipExt: 0.18,
      arcs: [ARC(66, 100, -34, 1.75), ARC(114, 100, -34, 1.85), ARC(64, 100, -60, 2.4)],
      slamScales: [0.72, 0.96, 1.48], slamRadius: 4.6, crackRadius: 3.8, debris: 26, dust: 1.6, sparkScale: 1.4
    },
    rapier: {
      // Mist Step: fast-fading thin mist behind dash, clean horizontal exit cut at 0.80
      id: 'mist_step', mode: 'mist', look: 'mist', exitLook: 'rapier_fin',
      windows: [[0.34, 0.45], [0.70, 0.83]], tipExt: 0.45,
      arcs: [null, ARC(10, -115, 110, 2.15, 1.15)],
      mistWindow: [0.10, 0.52], sparkScale: 1.15
    }
  }),
  charge: Object.freeze({
    // Breaker Blow: progressive blade glow while holding, glint at full, big vertical cleave on release
    mode: 'charge', look: 'charge',
    windows: [[0.24, 0.41]], tipExt: 0.92,
    arcs: [ARC(130, 100, -80, 3.2, 1.45)],
    finalDust: 1.35, finalCrack: 1.05, sparkScale: 1.45
  }),
  counter: Object.freeze({
    // Wavestep Cut: low & wide sweep distinguishable from normal swings
    mode: 'counter', look: 'counter',
    windows: [[0.26, 0.46]], tipExt: 0.68,
    arcs: [ARC(4, 125, -125, 2.7, 0.85)],
    dust: 0.9, sparkScale: 1.25
  }),
  riposte: Object.freeze({
    // Seam Riposte: razor-thin bright linear piercing thrust
    mode: 'riposte', look: 'riposte',
    windows: [[0.36, 0.50]],
    sparkScale: 1.4
  }),
  dodge: Object.freeze({
    forward: { dustStyle: 'roll', count: 8 },
    back:    { dustStyle: 'step', count: 5 },
    left:    { dustStyle: 'step', count: 5 },
    right:   { dustStyle: 'step', count: 5 }
  })
});

/**
 * Per-skill VFX specification for every skill in world-data.js SWORD_SKILLS.
 * Calibrated for Open World's golden-angle bloom pipeline (thin bright edge, <= 1.5% near-white pixels).
 */
export const WORLD_SKILL_FX = Object.freeze({
  sonic_leap: {
    id: 'sonic_leap', style: 'dash_slash', trailHex: 0x4ca8f5,
    glyphScale: 0.72,
    dust: 0.85, sparkCount: 16, wakeDust: true,
    arcs: [ARC(38, 100, -100, 2.4)]
  },
  rage_spike: {
    id: 'rage_spike', style: 'thrust', trailHex: 0x66d8f5,
    glyphScale: 0.78,
    dust: 0.75, sparkCount: 18, wakeDust: true
  },
  vorpal_strike: {
    id: 'vorpal_strike', style: 'heavy_thrust', trailHex: 0xe63250,
    glyphScale: 0.86,
    dust: 1.05, sparkCount: 24, wakeDust: true
  },
  vertical_arc: {
    id: 'vertical_arc', style: 'vertical_slash', trailHex: 0x6bc4f0,
    glyphScale: 0.72,
    dust: 0.65, sparkCount: 16,
    arcs: [ARC(62, 100, -65, 2.3, 1.3), ARC(128, 100, -70, 2.5, 1.35)]
  },
  horizontal_arc: {
    id: 'horizontal_arc', style: 'horizontal_slash', trailHex: 0x4eaef2,
    glyphScale: 0.74,
    dust: 0.70, sparkCount: 16,
    arcs: [ARC(6, -115, 110, 2.35, 1.1), ARC(-8, 115, -115, 2.5, 1.2)]
  },
  sharp_nail: {
    id: 'sharp_nail', style: 'claw_combo', trailHex: 0xe84d3a,
    glyphScale: 0.68,
    dust: 0.55, sparkCount: 15,
    arcs: [ARC(35, 100, -100, 2.05), ARC(-32, -100, 100, 2.15), ARC(56, 100, -80, 2.4, 1.3)]
  },
  meteor_break: {
    id: 'meteor_break', style: 'slam', trailHex: 0xe8b65a,
    glyphScale: 0.70,
    dust: 1.45, crackRadius: 3.1, debris: 18, sparkCount: 22, wakeDust: true,
    arcs: [ARC(66, 100, -50, 2.0, 1.3), ARC(116, 100, -60, 2.4, 1.4)]
  },
  guard: {
    id: 'guard', style: 'parry', trailHex: 0xf0c265,
    glyphScale: 0.70,
    dust: 0.35, sparkCount: 20
  },
  horizontal_square: {
    id: 'horizontal_square', style: 'square_burst', trailHex: 0x6bd8f2,
    glyphScale: 0.72,
    dust: 0.80, sparkCount: 18,
    arcs: [ARC(4, 115, -110, 2.3, 1.05), ARC(-6, -115, 110, 2.35, 1.2), ARC(10, 115, -115, 2.4, 1.1), ARC(-4, -130, 125, 2.7, 1.2)]
  },
  starburst_stream: {
    id: 'starburst_stream', style: 'star_burst', trailHex: 0x52a8f5,
    glyphScale: 0.74,
    dust: 0.95, sparkCount: 20, wakeDust: true,
    arcs: [ARC(30, 100, -100, 2.1), ARC(-34, -100, 100, 2.15), ARC(58, 100, -70, 2.2, 1.3), ARC(-14, -115, 110, 2.25), ARC(125, 100, -75, 2.4, 1.3), null]
  }
});

/** Resolves the BOSS_MOVE_FX entry for a given (kind, weaponKey, chainIdx). */
export function getBossMoveFx(kind, weaponKey = 'sword', chainIdx = 0) {
  const w = WEAPON_PROFILES[weaponKey] ? weaponKey : 'sword';
  if (kind === 'light') {
    const arr = BOSS_MOVE_FX.light[w] || BOSS_MOVE_FX.light.sword;
    return arr[Math.max(0, Math.min(arr.length - 1, chainIdx | 0))];
  }
  if (kind === 'skill') return BOSS_MOVE_FX.skill[w] || BOSS_MOVE_FX.skill.sword;
  if (kind === 'second') return BOSS_MOVE_FX.second[w] || BOSS_MOVE_FX.second.sword;
  if (kind === 'charge') return BOSS_MOVE_FX.charge;
  if (kind === 'counter') return BOSS_MOVE_FX.counter;
  if (kind === 'riposte') return BOSS_MOVE_FX.riposte;
  return BOSS_MOVE_FX.light.sword[0];
}

/** True only during the active swing window(s) of a move (never during windup or follow-through). */
export function isInTrailWindow(fxSpec, k) {
  if (!fxSpec?.windows || !Number.isFinite(k)) return false;
  for (let i = 0; i < fxSpec.windows.length; i++) {
    const w = fxSpec.windows[i];
    if (k >= w[0] && k <= w[1]) return true;
  }
  return false;
}

/** Returns which hit-window index `k` falls into (or -1). */
export function activeWindowIndex(fxSpec, k) {
  if (!fxSpec?.windows || !Number.isFinite(k)) return -1;
  for (let i = 0; i < fxSpec.windows.length; i++) {
    const w = fxSpec.windows[i];
    if (k >= w[0] && k <= w[1]) return i;
  }
  return -1;
}

/**
 * How far out Crassus really is at blade height, every 45 degrees from the way it faces (metres at size 1).
 * Measured by raycasting the posed model: `bossShellHeight` covers the claws from above, so walking it from the
 * front stops about two metres short, in the open gap under the shell.
 */
const HULL_AT_BLADE = Object.freeze([2.95, 2.65, 4.3, 4.3, 3.5, 3.9, 4.3, 2.65]);
function hullRadius(boss, ang) {
  const k = boss?.size || 1, turn = (ang - (boss?.yaw || 0)) / (Math.PI / 4), t = ((turn % 8) + 8) % 8;
  const i = Math.floor(t) % 8, u = t - Math.floor(t);
  return k * (HULL_AT_BLADE[i] * (1 - u) + HULL_AT_BLADE[(i + 1) % 8] * u);
}

/**
 * Computes the exact contact point & outward surface normal on Crassus's carapace
 * facing the attacking player, using bossShellHeight(boss, x, z) from boss-camera.js.
 * Pure math (zero Three.js allocations).
 */
export function computeBossHitPoint(player, boss, out = null) {
  const res = out || { x: 0, y: 0, z: 0, nx: 0, ny: 0.2, nz: 1 };
  const px = player?.x ?? 0;
  const py = (player?.y ?? 0) + 1.18;
  const pz = player?.z ?? 6;
  const bx = boss?.x ?? 0;
  const by = boss?.y ?? 0;
  const bz = boss?.z ?? 0;

  const dx = bx - px;
  const dz = bz - pz;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) {
    res.x = bx;
    res.y = by + Math.max(1.2, Math.min(3.5, py - by));
    res.z = bz + 3.2;
    res.nx = 0; res.ny = 0.2; res.nz = 1;
    return res;
  }

  const ux = dx / dist;
  const uz = dz / dist;

  // On the ground the blade meets the underside and flank of the shell
  if (py - by < 3.2 * (boss?.size || 1)) {
    const r = Math.min(hullRadius(boss, Math.atan2(-ux, -uz)) + 0.12, Math.max(0.5, dist - 0.95));
    const nl = Math.hypot(1, 0.22) || 1;
    res.x = bx - ux * r;
    res.z = bz - uz * r;
    res.y = Math.max(by + 0.75, Math.min(by + 2.1 * (boss?.size || 1), py + 0.95));
    res.nx = -ux / nl; res.ny = 0.22 / nl; res.nz = -uz / nl;
    return res;
  }

  // From the platforms: march from player chest toward Boss center to find the FIRST point intersecting Crassus's solid carapace
  let hitX = null;
  let hitZ = null;
  let hitShellH = 0;
  const step = 0.16;
  const maxD = dist + 0.5;
  for (let s = 0.35; s <= maxD; s += step) {
    const sx = px + ux * s;
    const sz = pz + uz * s;
    const sh = bossShellHeight(boss, sx, sz);
    if (sh >= 0.95) {
      hitX = sx;
      hitZ = sz;
      hitShellH = sh;
      break;
    }
  }

  if (hitX === null) {
    // Fallback: pull back along the player-to-boss ray to an outer shell radius (~3.4m from center)
    const fallbackDist = Math.max(0.5, dist - 3.4);
    hitX = px + ux * fallbackDist;
    hitZ = pz + uz * fallbackDist;
    hitShellH = Math.max(2.6, bossShellHeight(boss, hitX, hitZ));
  }

  // Clamp hit Y to player's blade height within the vertical span of Crassus's carapace at (hitX, hitZ)
  const minY = by + 0.75;
  const maxY = by + Math.max(minY, hitShellH - 0.10);
  const hitY = Math.max(minY, Math.min(maxY, py + 0.12));

  // Outward normal faces back toward the player with slight upward lift
  const nLen = Math.hypot(-ux, 0.22, -uz) || 1;
  res.x = hitX;
  res.y = hitY;
  res.z = hitZ;
  res.nx = -ux / nLen;
  res.ny = 0.22 / nLen;
  res.nz = -uz / nLen;
  return res;
}

/**
 * Computes the impact point on the surface of a world monster or training dummy
 * facing the player, at the height of the blade.
 */
export function computeWorldHitPoint(playerPos, targetPos, targetRadius = 0.62, bladeY = null, out = null) {
  const res = out || { x: 0, y: 0, z: 0, nx: 0, ny: 0.2, nz: 1 };
  const px = playerPos?.x ?? 0;
  const pz = playerPos?.z ?? 0;
  const tx = targetPos?.x ?? 0;
  const ty = targetPos?.y ?? 0;
  const tz = targetPos?.z ?? 0;

  const dx = px - tx;
  const dz = pz - tz;
  const dist = Math.hypot(dx, dz);
  const ux = dist > 1e-4 ? dx / dist : 0;
  const uz = dist > 1e-4 ? dz / dist : 1;
  const pull = Math.min(targetRadius, Math.max(0, dist * 0.45));

  res.x = tx + ux * pull;
  res.z = tz + uz * pull;
  const minY = ty + 0.55;
  const maxY = ty + 1.85;
  const desiredY = Number.isFinite(bladeY) ? bladeY : (ty + 1.15);
  res.y = Math.max(minY, Math.min(maxY, desiredY));

  const nLen = Math.hypot(ux, 0.2, uz) || 1;
  res.nx = ux / nLen;
  res.ny = 0.2 / nLen;
  res.nz = uz / nLen;
  return res;
}

/**
 * Picks ground dust/splash medium automatically from impact elevation & water level:
 * - 'water' (0xbfe6f2) when at/below water surface
 * - 'platform' (0xc2b299) on elevated timber/stone platforms (Phase 3 +5.5m)
 * - 'salt' (0xd9d2c2) on dry salt crust / stone ground
 */
export function resolveGroundMedium(groundY, waterLevel = 0.2, onPlatform = false) {
  if (onPlatform || groundY >= 4.5) {
    return { kind: 'platform', colorHex: 0xc2b299, chipHex: 0x9c8262, isWater: false };
  }
  if (waterLevel > 0.25 && groundY <= waterLevel + 0.18) {
    return { kind: 'water', colorHex: 0xbfe6f2, chipHex: 0xdff5fc, isWater: true };
  }
  return { kind: 'salt', colorHex: 0xd9d2c2, chipHex: 0xe6e0d2, isWater: false };
}
