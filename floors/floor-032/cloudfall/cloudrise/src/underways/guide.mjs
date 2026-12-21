// AI 協作，未人工審閱。投影到實際洞底折線。水平距離單位為公尺。
export const cardinal = (yaw) =>
  ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][
    ((Math.round((yaw * 4) / Math.PI) % 8) + 8) % 8
  ]
const interpolate = (a, b, k) => a + (b - a) * k
export function trail(meta, points, gates) {
  const portals = gates
    .filter((g) => g.path === meta.id)
    .map((g) =>
      points.findIndex(
        ([x, , z]) => Math.hypot(x - g.threshold[0], z - g.threshold[2]) < 0.01,
      ),
    )
  if (portals.some((i) => i < 1)) throw Error('洞口無法對齊 ' + meta.id)
  let layer = meta.startLayer,
    length = 0
  const spans = []
  for (let i = 1; i < points.length; i++) {
    const [x, y, z] = points[i - 1],
      [a, b, c] = points[i],
      dx = a - x,
      dz = c - z,
      len = Math.hypot(dx, dz)
    if (len > 1e-5) {
      spans.push({ x, y, z, dx, dz, b, len, layer, start: length })
      length += len
    }
    if (portals.includes(i)) layer = layer === 'cave' ? 'surface' : 'cave'
  }
  function project(p, layer) {
    let best = null
    for (const part of spans) {
      if (layer !== part.layer) continue
      const { x, z, dx, dz, len, start } = part
      const k = Math.max(
        0,
        Math.min(1, ((p.x - x) * dx + (p.z - z) * dz) / (len * len)),
      )
      if (
        layer === 'surface' &&
        Math.abs(p.y - interpolate(part.y, part.b, k)) > 5
      )
        continue
      const px = x + k * dx,
        pz = z + k * dz,
        gap = (px - p.x) ** 2 + (pz - p.z) ** 2
      if (best && gap >= best.gap) continue
      best = { gap, d: start + k * len, px, pz }
    }
    return best ? { ...best, gap: Math.sqrt(best.gap) } : null
  }
  function guide(p, layer, dir) {
    const here = project(p, layer)
    if (!here || here.gap > 18) return null
    const { d, gap, px, pz } = here
    const remain = dir > 0 ? length - d : d,
      dest = dir > 0 ? meta.to : meta.from
    const end = dir > 0 ? meta.endLayer : meta.startLayer
    if (remain < 1.6 && gap < 2 && end === layer)
      return { dest, arrived: true, remain, gap }
    // 路緣外先回中線。急彎處指到折點，再顯示下一段以免切入岩壁。
    let x = px,
      z = pz
    if (gap <= 2.4) {
      const look = d + dir * Math.min(remain, 7)
      const leg =
        spans.find((s) => s.start + s.len >= d + 0.65 * dir) ?? spans.at(-1)
      const f = Math.max(0, Math.min(1, (look - leg.start) / leg.len))
      x = leg.x + leg.dx * f
      z = leg.z + leg.dz * f
    }
    const yaw = Math.atan2(x - p.x, p.z - z)
    return {
      dest,
      gap,
      remain,
      face: cardinal(yaw),
      yaw,
      back: gap > 2.4,
      arrived: false,
    }
  }
  return { ...meta, length, project, guide }
}
