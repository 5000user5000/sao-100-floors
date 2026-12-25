// ai_assisted: true · human_reviewed: false
// Pure camera solver for the Floor 015 Boss Arena (no Three.js dependency).
// Lock-on keeps the existing over-the-shoulder framing.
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
  freeDist: 8.4,
  freePitch: 0.34,
  pivotLift: 2.0,
  bossRadius: 5.0,       // horizontal clearance around Crassus's carapace
  bossBlendPad: 2.2,     // smooth ramp band outside bossRadius
  bossShellHeight: 5.6,  // carapace top above boss.y
  bossClearance: 0.9,    // extra vertical margin above carapace for sightline
  camClearance: 2.0,     // extra vertical margin when camera itself is over Boss
  maxCamY: 19.5,         // stay well below the 24m arena ceiling
  arenaRadius: 23.6,
  wallMargin: 0.9,
  posRate: 6.5,
  lookRate: 8.0,
  maxStepPerSec: 30.0    // <= 0.5m per 1/60s frame
});

/**
 * Computes the target { position, lookAt } for the Boss arena camera.
 * In lock-on mode, `followPos` (from shared createFollowCamera) is preserved verbatim.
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
      y: boss.y + 2.8,
      z: player.z * 0.24 + boss.z * 0.76
    };
    return { position: pos, lookAt: look, liftWeight: 0 };
  }

  // Unlocked mode: fixed -Z facing (camera strictly south of player, no horizontal twist)
  const cp = Math.cos(o.freePitch);
  const sp = Math.sin(o.freePitch);
  let dz = cp * o.freeDist;
  const baseY = playerVisualY + o.pivotLift + sp * o.freeDist;

  // Keep camera inside circular arena wall along +Z without changing X
  const maxR = o.arenaRadius - o.wallMargin;
  const maxZAtX = Math.sqrt(Math.max(0, maxR * maxR - player.x * player.x));
  if (player.z + dz > maxZAtX) {
    dz = Math.max(2.6, maxZAtX - player.z);
  }

  const cx = player.x;
  const cz = player.z + dz;
  let cy = baseY;
  let liftWeight = 0;

  if (bossAlive && !boss.under) {
    // 2D horizontal segment from player (px, pz) to camera (cx, cz)
    const segZ = cz - player.z;
    const t = segZ > 1e-5 ? clamp((boss.z - player.z) / segZ, 0, 1) : 0;
    const nearX = player.x;
    const nearZ = player.z + segZ * t;
    const dSeg = Math.hypot(nearX - boss.x, nearZ - boss.z);
    const dCam = Math.hypot(cx - boss.x, cz - boss.z);
    const dMin = Math.min(dSeg, dCam);

    // Smooth blend weight: 0 when clearly away from Boss, 1 when Boss overlaps sightline or camera
    liftWeight = 1 - smoothstep(o.bossRadius - 0.8, o.bossRadius + o.bossBlendPad, dMin);

    if (liftWeight > 1e-4) {
      const bossTop = boss.y + o.bossShellHeight;
      const sightClearY = bossTop + o.bossClearance;
      const playerChestY = playerVisualY + 1.1;

      // Height needed so the ray from camera -> player chest passes over bossTop at parameter t
      let neededY = baseY;
      if (dSeg < o.bossRadius + o.bossBlendPad && t > 0.05) {
        const rayNeeded = playerChestY + (sightClearY - playerChestY) / Math.max(t, 0.34);
        if (rayNeeded > neededY) neededY = rayNeeded;
      }
      // Height needed so the camera itself stays strictly above Crassus's carapace
      if (dCam < o.bossRadius + o.bossBlendPad) {
        const camNeeded = bossTop + o.camClearance;
        if (camNeeded > neededY) neededY = camNeeded;
      }

      neededY = Math.min(o.maxCamY, neededY);
      cy = baseY + (neededY - baseY) * liftWeight;
    }
  }

  // Smoothly pull lookAt closer to player as camera lifts, so player stays well-centered in frame
  const lookAheadZ = 5.0 * (1 - 0.78 * liftWeight);
  const lookY = playerVisualY + 2.2 - 0.9 * liftWeight;
  const look = {
    x: player.x,
    y: lookY,
    z: player.z - lookAheadZ
  };

  return { position: { x: cx, y: cy, z: cz }, lookAt: look, liftWeight };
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

      return { position: { ...pos }, lookAt: { ...look }, target };
    }
  };
}
