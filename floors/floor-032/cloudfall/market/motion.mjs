// AI 協作。離線介面改編自 #407 (0637add) 的 floor-001 與 floor-032，來源見 README。
const clamp = (v, a, b) => Math.min(Math.max(v, a), b)
export function advanceMotion(s, p, held, dt, advance) {
  let { facing, motion, phase, currentPace, jump, vy } = s
  const x = p.x,
    y = p.y,
    c = Math.cos(p.yaw),
    b = Math.sin(p.yaw)
  const w = held('forward') - held('backward'),
    a = held('right') - held('left'),
    run = held('sprint')
  const speed = held('walk') ? 1.65 : run ? 8.4 : 4.6
  const desired = Math.PI - p.yaw - Math.atan2(a, w)
  if (w || a) {
    const angle = Math.atan2(
      Math.sin(desired - facing),
      Math.cos(desired - facing),
    )
    // Keep quick reversals within a planted pivot, even after a slow frame.
    facing += clamp(angle * (1 - Math.exp(-dt * 23)), -dt * 13, dt * 13)
    // Push off from the nearer supporting leg. Start the stride with a short
    // weight transfer instead of warping from idle into a mid-air running pose.
    if (motion < 0.001) {
      const halfStep = Math.round(phase / Math.PI - 0.18)
      phase = (halfStep + 0.18) * Math.PI
    }
    const pace = Math.min(0.6, speed / 6)
    const drive = Math.min(1, motion / pace + 7.5 * dt)
    const step = dt * speed * drive * Math.max(0, Math.cos(desired - facing))
    // Follow the requested heading on sharp reversals, avoiding cumulative side drift.
    const travel =
      Math.abs(angle) > 0.14 || (!held('lookLeft') && !held('lookRight'))
        ? desired
        : facing
    advance(p, Math.sin(travel) * step, -Math.cos(travel) * step)
  }
  const dist = Math.hypot(x - p.x, y - p.y)
  phase += (dist * 2 * Math.PI) / (speed === 1.65 ? 1.32 : run ? 3.32 : 2.75)
  if (jump || vy > 0) {
    // Integrate constant gravity over the entire step, independent of refresh rate.
    jump = Math.max(0, jump + (vy - 5 * dt) * dt)
    if (jump < 1e-8) jump = 0
    vy = jump ? vy - 10 * dt : 0
  }
  const desiredMotion = dist > 0.0001 ? Math.min(0.6, speed / 6) : 0
  motion += Math.min(
    4.2 * dt,
    (desiredMotion - motion) * (1 - Math.exp(-dt * (desiredMotion ? 18 : 10))),
  )
  if (dist > 0.0001) currentPace = speed

  Object.assign(s, { facing, motion, phase, currentPace, jump, vy })
}
