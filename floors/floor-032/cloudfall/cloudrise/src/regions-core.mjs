// AI 協助，待人工審閱。Node 和遊戲共用的純座標查詢，無場景、網路或瀏覽器相依。
// 圓邊界位移為零，內部為平滑低頻位移。先對座標和種子套用同一變換。
export function warp(x, z, radius) {
  const fade = 1 - (x * x + z * z) / (radius * radius)
  return [
    x + fade * (60 * Math.sin(z / 239) + 19 * Math.sin((x + z) / 95)),
    z + fade * (54 * Math.sin(x / 203) + 16 * Math.sin((x - z) / 97)),
  ]
}
export function makeRegionIndex({ regions, subregions, boundary }) {
  const { radius, courtMinY, blendM } = boundary
  const main = new Map(regions.map((r) => [r.id, r]))
  const surface = [],
    cave = [],
    tower = [],
    court = []
  for (const sub of subregions) {
    const [x, y, z] = sub.xyz,
      region = main.get(sub.region)
    const list =
      sub.layer === 'tower'
        ? region.id === 'court'
          ? court
          : tower
        : sub.layer === 'surface'
          ? surface
          : cave
    const [u, v] = sub.layer === 'tower' ? [x, z] : warp(x, z, radius)
    list.push({ region, sub, u, v, y })
  }
  function query(x, y, z, layer, mix) {
    const high = layer === 'tower',
      list =
        layer === 'surface'
          ? surface
          : layer === 'cave'
            ? cave
            : high
              ? y >= courtMinY
                ? court
                : tower
              : null
    if (
      !list ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      x * x + z * z > radius * radius
    )
      return mix ? [] : null
    const [u, v] = high ? [x, z] : warp(x, z, radius)
    let best = Infinity,
      choice = null
    const scores = mix ? new Map() : null
    for (const site of list) {
      const dx = site.u - u,
        dz = site.v - v,
        dy = high ? (site.y - y) * 2 : 0
      const d = dx * dx + dz * dz + dy * dy
      if (d < best) {
        best = d
        choice = site
      }
      if (mix && d < (scores.get(site.region) ?? Infinity))
        scores.set(site.region, d)
    }
    if (!mix) return choice
    // 同區多個次區僅採最近距離，避免分得較細的區域獲得額外權重。
    const weights = []
    let total = 0
    for (const [region, d] of scores) {
      const t = 1 - (Math.sqrt(d) - Math.sqrt(best)) / blendM[layer]
      if (t <= 0) continue
      const weight = t * t * (3 - 2 * t)
      total += weight
      weights.push({ region, weight })
    }
    for (const w of weights) w.weight /= total
    return weights.sort((a, b) => b.weight - a.weight)
  }
  return {
    regionAt: (x, y, z, layer = 'surface') =>
      query(x, y, z, layer, false)?.region ?? null,
    subAt: (x, y, z, layer = 'surface') =>
      query(x, y, z, layer, false)?.sub ?? null,
    weightsAt: (x, y, z, layer = 'surface') => query(x, y, z, layer, true),
  }
}
