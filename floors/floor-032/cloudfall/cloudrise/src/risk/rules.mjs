// AI 協作，未人工審閱。Node、場景及圖層共用；位置是腳底，半徑水平向外擴張。
import data from '../../records/safety.json' with { type: 'json' }
import dens from '../../records/lairs.json' with { type: 'json' }
import haulStops from '../../records/haul-stops.json' with { type: 'json' }
export const stationBuffers = [...data.stops, ...haulStops.stops]
export const dangerSites = [...dens.elite, ...data.elite]
export const limits = data.limits
const names = {
  safe: '安全圈',
  buffer: '緩衝區',
  normal: '普通區',
  high: '高危區',
  elite: '菁英區',
  maze: '迷宮',
}
const layers = ['surface', 'cave', 'tower']
const regions = Object.fromEntries(
  layers.map((layer) => [
    layer,
    {
      circles: data.circles.filter((c) => c.layer === layer),
      stops: stationBuffers.filter((c) => c.layer === layer),
      elite: dangerSites.filter((c) => c.layer === layer),
      roads: data.roads
        .filter((c) => c.layer === layer)
        .map((r) => {
          const xs = r.points.map((p) => p[0]),
            zs = r.points.map((p) => p[1])
          return {
            ...r,
            x0: Math.min(...xs),
            x1: Math.max(...xs),
            z0: Math.min(...zs),
            z1: Math.max(...zs),
          }
        }),
    },
  ]),
)
function valid(x, y, z, layer, r) {
  return (
    layers.includes(layer) &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(z) &&
    Number.isFinite(r) &&
    r >= 0 &&
    r <= data.worldRadius &&
    x * x + z * z <= (data.worldRadius - r) ** 2
  )
}
function near(x, z, a, b, c, d, r) {
  const dx = c - a,
    dz = d - b,
    den = dx * dx + dz * dz
  const t = den
    ? Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / den))
    : 0
  return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 <= r * r + 1e-8
}
// 兩條線段最短距離必為交點或某一端到另一段之距離，含平行與退化線段。
function crosses(x, z, u, v, a, b, c, d, r) {
  if (
    near(x, z, a, b, c, d, r) ||
    near(u, v, a, b, c, d, r) ||
    near(a, b, x, z, u, v, r) ||
    near(c, d, x, z, u, v, r)
  )
    return true
  const side = (x, z, u, v, a, b) => (u - x) * (b - z) - (v - z) * (a - x)
  return (
    side(x, z, u, v, a, b) * side(x, z, u, v, c, d) < 0 &&
    side(a, b, c, d, x, z) * side(a, b, c, d, u, v) < 0
  )
}
function roadHit(roads, x, z, r, u = x, v = z) {
  for (const road of roads) {
    const w = r + road.radius
    if (
      Math.min(x, u) > road.x1 + w ||
      Math.max(x, u) < road.x0 - w ||
      Math.min(z, v) > road.z1 + w ||
      Math.max(z, v) < road.z0 - w
    )
      continue
    for (let i = 1; i < road.points.length; i++) {
      const [a, b] = road.points[i - 1],
        [c, d] = road.points[i]
      if (crosses(x, z, u, v, a, b, c, d, w)) return road
    }
  }
}
function result(kind, site) {
  return {
    kind,
    name: names[kind],
    id: site?.id ?? null,
    place: site?.name ?? null,
    protected: kind === 'safe' || kind === 'buffer',
  }
}
export function riskAt(x, y, z, layer = 'surface', radius = 0) {
  if (!valid(x, y, z, layer, radius)) return null
  if (layer === 'tower')
    return {
      ...result('maze'),
      place: y >= 309.75 ? '塔頂集水庭' : '迷宮塔水渠',
    }
  const { circles, stops, roads, elite } = regions[layer]
  let buffer
  for (const c of circles) {
    const d = (x - c.xyz[0]) ** 2 + (z - c.xyz[2]) ** 2
    if (d <= (c.radius + radius) ** 2 + 1e-8) return result('safe', c)
    if (d <= (c.radius + radius + c.buffer) ** 2 + 1e-8) buffer = c
  }
  if (buffer) return result('buffer', buffer)
  for (const c of stops)
    if (
      (x - c.xyz[0]) ** 2 + (z - c.xyz[2]) ** 2 <=
      (c.radius + radius) ** 2 + 1e-8
    )
      return result('buffer', c)
  const lane = roadHit(roads, x, z, radius)
  if (lane) return result('buffer', lane)
  for (const c of elite)
    if (
      Math.abs(y - c.xyz[1]) <= c.vertical &&
      (x - c.xyz[0]) ** 2 + (z - c.xyz[2]) ** 2 <= (c.radius + radius) ** 2
    )
      return result('elite', c)
  return result(
    (layer === 'surface' ? y >= limits.highland : y <= limits.deep)
      ? 'high'
      : 'normal',
  )
}
// 此處只檢查敵對區域，實際落點仍需比對地面、水深、玩家、主路與個體淨空。
export function canSpawn(x, y, z, layer = 'surface', radius = 0) {
  return riskAt(x, y, z, layer, radius)?.protected === false
}
// 支援 {x,y,z,layer} 或 {xyz,layer}。跨層或穿越緩衝皆放棄整步，不在邊界內截停。
export function canPursue(from, to, radius = 0) {
  const layer = from?.layer
  if (!layers.includes(layer) || layer !== to?.layer) return false
  const [x, y, z] = Array.isArray(from.xyz)
    ? from.xyz
    : [from.x, from.y, from.z]
  const [u, h, v] = Array.isArray(to.xyz) ? to.xyz : [to.x, to.y, to.z]
  if (!valid(x, y, z, layer, radius) || !valid(u, h, v, layer, radius))
    return false
  const { circles, stops, roads } = regions[layer]
  const hit = (c) =>
    near(c.xyz[0], c.xyz[2], x, z, u, v, radius + c.radius + (c.buffer ?? 0))
  return (
    !circles.some(hit) &&
    !stops.some(hit) &&
    !roadHit(roads, x, z, radius, u, v)
  )
}
