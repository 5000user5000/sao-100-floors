// ai_assisted: true · human_reviewed: false
// Pure camera solver for the Floor 015 Boss Arena (no Three.js dependency).
// Lock-on keeps the over-the-shoulder framing, and gives way only so far that the hero stays in the picture.
// Unlocked mode keeps horizontal facing fixed (-Z) and smoothly lifts the camera
// over Crassus's carapace when the Boss sits between the camera and the player.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const BOSS_CAM_DEFAULTS = Object.freeze({
  lockDist: 7.6,
  lockPitch: 0.24,
  lockLift: 2.4,         // extra height when a wall leaves the camera no room behind the hero
  lockHeroDrop: 0.31,    // radians the hero's chest may sit below the middle of the picture (its edge is at 0.45)
  freeDist: 8.4,
  freePitch: 0.34,
  pivotLift: 2.0,
  chestHeight: 1.1,
  maxPitch: 1.12,        // steepest look-down (~64 deg); past that the hero is under the shell
  liftDist: 11.0,        // chest-to-camera distance once fully lifted
  sightMargin: 0.9,      // the sightline clears the shell by this much
  camClearance: 1.8,     // the camera itself stays this far above the shell
  maxCamY: 19.5,         // stay well below the 24m arena ceiling
  arenaRadius: 23.6,
  wallMargin: 0.9,
  posRate: 6.5,
  lookRate: 8.0,
  maxStepPerSec: 30.0    // <= 0.5m per 1/60s frame
});

/**
 * Height of Crassus above boss.y at a world point, 0 outside the body.
 * Fitted to the vertices of boss_crassus.glb: the shell peaks at 6.3 m just ahead of the origin and
 * reaches 4 m back; the claws and head reach 6 m forward at about 3 m. `boss.size` enlarges all of it.
 */
export function bossShellHeight(boss, x, z) {
  const yaw = boss.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw), k = boss.size || 1, wx = (x - boss.x) / k, wz = (z - boss.z) / k;
  const lx = wx * c - wz * s, lz = wx * s + wz * c;
  const q = Math.hypot(lx / 4.5, (lz + 0.4) / 3.8);
  const shell = q < 1 ? 3.7 + 2.7 * Math.pow(1 - q, 0.6) : 3.7 * (1 - smoothstep(1, 1.12, q));
  const f = Math.hypot(lx / 4.6, (lz - 2.4) / 4.0);
  // The gap between the two claws is open: a hero fighting face to face there is not covered by anything
  return k * Math.max(shell, 3.1 * (1 - smoothstep(0.92, 1.06, f)) * smoothstep(0.7, 1.5, Math.abs(lx)));
}

/** Lock-on looks at the Boss; when that would push the hero out through the bottom edge, look lower. */
function keepHeroInFrame(pos, look, player, playerVisualY, o) {
  const flat = Math.hypot(look.x - pos.x, look.z - pos.z);
  const hero = Math.atan2(pos.y - playerVisualY - o.chestHeight, Math.max(0.5, Math.hypot(player.x - pos.x, player.z - pos.z)));
  const down = Math.min(1.35, Math.max(Math.atan2(pos.y - look.y, flat), hero - o.lockHeroDrop));
  return { x: look.x, y: pos.y - Math.tan(down) * flat, z: look.z };
}

/**
 * Computes the target { position, lookAt } for the Boss arena camera.
 * In lock-on mode, `followPos` (from shared createFollowCamera) is kept unless a wall or the Boss itself is in the way.
 * In unlocked mode, keeps camera directly south (+Z) of player and lifts vertically over Crassus.
 */
export function computeBossCameraTarget({
  player,
  boss,
  lockOn = false,
  bossAlive = true,
  followPos = null,
  playerVisualY = player.y,
  opts = {}
}) {
  const o = { ...BOSS_CAM_DEFAULTS, ...opts };

  // Lock-on mode: keep existing framing unchanged
  if (lockOn && bossAlive) {
    const yaw = Math.atan2(player.x - boss.x, player.z - boss.z);
    const cp = Math.cos(o.lockPitch);
    const pos = followPos
      ? { x: followPos.x, y: followPos.y, z: followPos.z }
      : {
          x: player.x + Math.sin(yaw) * cp * o.lockDist,
          y: playerVisualY + o.pivotLift + Math.sin(o.lockPitch) * o.lockDist,
          z: player.z + Math.cos(yaw) * cp * o.lockDist
        };
    const look = {
      x: player.x * 0.24 + boss.x * 0.76,
      y: boss.y + 2.8 * (boss.size || 1),
      z: player.z * 0.24 + boss.z * 0.76
    };
    // With a wall behind him the camera cannot back off, so what it loses in distance it gains in height
    const room = clamp(Math.hypot(pos.x - player.x, pos.z - player.z) / (cp * o.lockDist), 0, 1);
    pos.y += o.lockLift * (1 - smoothstep(0.35, 0.85, room));
    const over = boss.under ? 0 : bossShellHeight(boss, pos.x, pos.z);
    if (over > 0) pos.y = Math.max(pos.y, boss.y + over + o.camClearance);
    return { position: pos, lookAt: keepHeroInFrame(pos, look, player, playerVisualY, o), liftWeight: 0, hidden: false };
  }

  // Unlocked mode: fixed -Z facing (camera strictly south of player, no horizontal twist).
  // Only the pitch and the distance change, so WASD never swings around.
  const chestY = playerVisualY + o.chestHeight;
  const baseDz = Math.cos(o.freePitch) * o.freeDist;
  const baseDy = o.pivotLift + Math.sin(o.freePitch) * o.freeDist - o.chestHeight;
  const basePitch = Math.atan2(baseDy, baseDz);
  const baseDist = Math.hypot(baseDz, baseDy);

  let pitch = basePitch;
  let hidden = false;
  const solid = bossAlive && !boss.under;
  if (solid) {
    for (let s = 0.25; s <= baseDz; s += 0.25) {
      const h = bossShellHeight(boss, player.x, player.z + s);
      if (h <= 0) continue;
      const need = Math.atan2(boss.y + h + o.sightMargin - chestY, s);
      if (need > o.maxPitch) hidden = true;
      // The shell right above the hero counts in gradually, so stepping under it does not kick the camera
      pitch = Math.max(pitch, basePitch + (Math.min(o.maxPitch, need) - basePitch) * smoothstep(0.2, 1.2, s));
    }
    if (bossShellHeight(boss, player.x, player.z) + boss.y > playerVisualY + 1.7) hidden = true;
  }
  const liftWeight = clamp((pitch - basePitch) / (o.maxPitch - basePitch), 0, 1);
  const dist = baseDist + (o.liftDist - baseDist) * liftWeight;
  let dz = Math.cos(pitch) * dist;
  let cy = chestY + Math.sin(pitch) * dist;

  // Keep camera inside circular arena wall along +Z without changing X
  const maxR = o.arenaRadius - o.wallMargin;
  const maxZAtX = Math.sqrt(Math.max(0, maxR * maxR - player.x * player.x));
  let squeeze = 1; // below 1 when the south wall keeps the camera from backing off
  if (player.z + dz > maxZAtX) {
    const free = Math.max(2.6, maxZAtX - player.z);
    squeeze = Math.min(1, free / dz);
    dz = free;
  }

  const cx = player.x;
  const cz = player.z + dz;
  if (solid) {
    const under = bossShellHeight(boss, cx, cz);
    if (under > 0) cy = Math.max(cy, boss.y + under + o.camClearance);
  }
  cy = Math.min(o.maxCamY, cy);

  // Smoothly pull lookAt closer to player as camera lifts, so player stays well-centered in frame
  const lookAheadZ = 5.0 * (1 - 0.78 * liftWeight) * squeeze * squeeze;
  const look = {
    x: player.x,
    y: playerVisualY + 2.2 - 0.9 * liftWeight,
    z: player.z - lookAheadZ
  };

  return { position: { x: cx, y: cy, z: cz }, lookAt: look, liftWeight, hidden };
}

/**
 * Stateful smoothed Boss camera stepper (pure math, unit-testable at any dt).
 */
export function createBossCameraState(opts = {}) {
  const o = { ...BOSS_CAM_DEFAULTS, ...opts };
  let pos = null;
  let look = null;

  return {
    reset() {
      pos = null;
      look = null;
    },
    get current() {
      return { position: pos, lookAt: look };
    },
    step(input, dt) {
      const target = computeBossCameraTarget({ ...input, opts: o });
      if (!pos || !look || dt <= 0) {
        pos = { ...target.position };
        look = { ...target.lookAt };
        return { position: { ...pos }, lookAt: { ...look }, target };
      }
      const ap = 1 - Math.exp(-o.posRate * dt);
      const al = 1 - Math.exp(-o.lookRate * dt);
      let dx = (target.position.x - pos.x) * ap;
      let dy = (target.position.y - pos.y) * ap;
      let dz = (target.position.z - pos.z) * ap;
      const stepDist = Math.hypot(dx, dy, dz);
      const maxStep = o.maxStepPerSec * dt;
      if (stepDist > maxStep && stepDist > 1e-6) {
        const scale = maxStep / stepDist;
        dx *= scale;
        dy *= scale;
        dz *= scale;
      }
      pos.x += dx;
      pos.y += dy;
      pos.z += dz;

      look.x += (target.lookAt.x - look.x) * al;
      look.y += (target.lookAt.y - look.y) * al;
      look.z += (target.lookAt.z - look.z) * al;

      // The eased view lags behind a charge, so the hero is kept in frame once more on what is actually shown
      const shown = input.lockOn && input.bossAlive !== false
        ? keepHeroInFrame(pos, look, input.player, input.playerVisualY ?? input.player.y, o)
        : { ...look };
      return { position: { ...pos }, lookAt: shown, target };
    }
  };
}
