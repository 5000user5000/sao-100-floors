// AI 協作，未人工審閱。L015 的 d 依洞道水平累距，u 為自豎井往塔門左手側。
export const first = 278,
  last = 1240,
  span = last - first,
  railHeight = 2.68
const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const ease = (x) => x * x * (3 - 2 * x)
export function haulLine(cave) {
  const route = cave.waypoints('L015')
  let total = 0
  const legs = []
  for (let i = 1; i < route.length; i++) {
    const [x, , z] = route[i - 1],
      [X, , Z] = route[i],
      len = Math.hypot(X - x, Z - z)
    if (!len) continue
    legs.push({ x, z, d: total, dx: (X - x) / len, dz: (Z - z) / len })
    total += len
  }
  function raw(d) {
    let lo = 0,
      hi = legs.length
    while (lo + 1 < hi) {
      const i = (lo + hi) >> 1
      if (legs[i].d <= d) lo = i
      else hi = i
    }
    const p = legs[lo]
    return [p.x + p.dx * (d - p.d), p.z + p.dz * (d - p.d)]
  }
  // 在折角前後取平均切線，使吊軌與車廂平順過彎。
  function axis(d, u = 0) {
    const [x, z] = raw(d),
      [ax, az] = raw(d - 7),
      [bx, bz] = raw(d + 7)
    const len = Math.hypot(bx - ax, bz - az),
      dx = (bx - ax) / len,
      dz = (bz - az) / len
    return { x: x + u * dz, z: z - u * dx, dx, dz }
  }
  const lane = (d, index = 0) =>
    1.54 +
    (index ? 1 : -1) *
      0.77 *
      ease(clamp((46 - Math.abs(d - (last + first) / 2)) / 32, 0, 1))
  const ground = (d, u) => {
    const { x, z } = axis(d, u)
    return cave.sample(x, z).y
  }
  const stops = ['haulShaft', 'haulTower'].map((id, i) => {
    const d = i ? last : first,
      dir = i ? -1 : 1,
      { x, z, dx, dz } = axis(d)
    const xyz = [x, ground(d, 0), z]
    return {
      id,
      name: i ? '北門礦站' : '井下礦站',
      d,
      dir,
      xyz,
      layer: 'cave',
      yaw: Math.atan2(dir * dx, -dir * dz),
      approach: [xyz],
    }
  })
  // 吊架從上方跨過橫坡，吊籃地板保持水平。兩個方向共線，僅在中段有交會岔線。
  const tracks = [0, 1].map((index) => {
    const margin = 16
    const edge = Array.from({ length: span + 2 * margin + 1 }, (_, i) => {
      const d = i + first - margin,
        u = lane(d, index)
      return Math.max(ground(d, u - 0.62), ground(d, u + 0.62))
    })
    return Array.from({ length: span + 1 }, (_, i) => {
      const d = i + first,
        { x, z } = axis(d, lane(d, index)),
        k = i + margin
      // 先留籃底淨空，再作加權平均，限制尖峰及谷底處的鉛直加速度。
      let y = 0
      for (let j = -5; j <= 5; j++) {
        let envelope = -Infinity
        for (let t = -9; t <= 9; t++)
          envelope = Math.max(envelope, edge[k + j + t] - 0.02 * t * t)
        y += (envelope * (6 - Math.abs(j))) / 36
      }
      return [x, y + 0.58, z]
    })
  })
  function at(d, index = 0) {
    const a = tracks[index],
      pos = clamp(d - first, 0, span),
      i = Math.min(span - 1, Math.floor(pos))
    return a[i].map((x, j) => x + (a[i + 1][j] - x) * (pos - i))
  }
  // 水車捲揚，彎坡限速。共索兩車依較慢的一方行駛。
  const limits = tracks[0].map((_, i) => {
    let cap = 12
    for (const [index, t] of tracks.entries()) {
      const k = index ? span - i : i
      if (k < 2 || k > span - 2) continue
      const a = t[k - 2],
        b = t[k],
        c = t[k + 2]
      const bend = Math.hypot(...b.map((v, j) => (a[j] + c[j] - 2 * v) / 4))
      cap = Math.min(cap, Math.sqrt(2.1 / Math.max(0.0001, bend)))
    }
    return cap
  })
  for (const dir of [1, -1]) {
    for (let i = dir === 1 ? 1 : span - 1; i >= 0 && i <= span; i += dir)
      limits[i] = Math.min(limits[i], Math.sqrt(limits[i - dir] ** 2 + 3.2))
  }
  const limit = (d) => limits[Math.round(clamp(d - first, 0, span))]
  const posts = []
  for (let d = first + 3; d < last; d += 11) {
    if (Math.abs(d - 382) < 4 || last - d < 5) continue
    const p = axis(d, 3.11)
    posts.push({ ...p, d, y: ground(d, 3.11) })
  }
  return { at, axis, stops, tracks, posts, limit, lane, ground }
}
