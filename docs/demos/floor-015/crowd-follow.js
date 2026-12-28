// ai_assisted: true · human_reviewed: false
// How the body of a passer-by walks after his place on the route: a smoothed velocity, never past the goal, round obstacles on
// one side at a time. All rates are per second, so 30, 45 and 120 frames a second give the same walk.
const FAST = 1.9, GAIN = 4;
const FAN = [0.5, 1, 1.5];

/**
 * Moves `m` ({_wx, _wz, _vx, _vz, _side, _sideT}) towards (goalX, goalZ) for `dt` seconds.
 * @param {(x: number, z: number, fromX: number, fromZ: number) => boolean} clear whether he may step there
 */
export function followStep(m, goalX, goalZ, dt, clear) {
  const x = m._wx, z = m._wz, dx = goalX - x, dz = goalZ - z, dist = Math.hypot(dx, dz);
  const pace = Math.min(FAST, dist * GAIN), ease = 1 - Math.exp(-dt * 8);
  const put = (vx, vz) => {
    if (!clear(x + vx * dt, z + vz * dt, x, z)) return false;
    m._vx = vx; m._vz = vz; m._wx = x + vx * dt; m._wz = z + vz * dt;
    return true;
  };
  const go = (vx, vz) => put(m._vx + (vx - m._vx) * ease, m._vz + (vz - m._vz) * ease);
  const stand = () => { const k = Math.exp(-dt * 10); m._vx *= k; m._vz *= k; if (!put(m._vx, m._vz)) m._vx = m._vz = 0; };

  m._sideT = Math.max(0, m._sideT - dt);
  if (dist < 0.02) { stand(); return; }
  const yaw = Math.atan2(dx, dz);
  // The way is judged a stride ahead: a check of this frame's few centimetres alone would flip from frame to frame
  const open = (a, d) => clear(x + Math.sin(a) * d, z + Math.cos(a) * d, x, z);
  const reach = Math.min(0.35, dist);
  if (m._sideT <= 0 && open(yaw, reach)) { m._side = 0; if (go(dx / dist * pace, dz / dist * pace)) return; }
  const first = m._side || 1, slow = Math.min(pace, 1.1);
  for (const side of m._sideT > 0 ? [first] : [first, -first]) {
    for (const f of FAN) {
      const a = yaw + side * f;
      if (!open(a, 0.35)) continue;
      if (side !== m._side) { m._side = side; m._sideT = 0.7; }
      if (go(Math.sin(a) * slow, Math.cos(a) * slow)) return;
    }
  }
  stand();
}
