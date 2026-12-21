// ai_assisted: true, human_reviewed: false
// AI 協作，未人工審閱。M11.11 地圖可共用，座標依序東、高、南，公尺。
export const index = (a) => new Map(a.map((p) => [p.id, p]))
// 已知洞口只在首或末段，保留原折線在洞口中心換層，含反行。
export function splitRoad(e, reverse = false) {
  const end = e.points.length - 1,
    a = +(e.startLayer !== e.layer),
    b = end - (e.endLayer !== e.layer)
  const parts = []
  const push = (i, j, layer) => {
    if (j > i) parts.push({ id: e.id, points: e.points.slice(i, j + 1), layer })
  }
  push(0, a, e.startLayer)
  push(a, b, e.layer)
  push(b, end, e.endLayer)
  if (reverse) for (const p of parts.reverse()) p.points.reverse()
  return parts
}
function pickupPath(e, p) {
  const pts = e.points,
    i = p.fromIndex,
    n = Math.floor(i),
    t = i - n
  const points = [t ? pts[n].map((x, j) => x * (1 - t) + pts[n + 1][j] * t) : pts[n]]
  const dir = p.reverse ? -1 : 1
  for (let j = (p.reverse ? Math.ceil(i) : n) + dir; dir * (j - p.toIndex) <= 0; j += dir)
    points.push(pts[j])
  return { layer: p.layer, id: e.id, points }
}
export function townData({ space, civic, doorsteps, supply, gather }) {
  const doors = index(doorsteps.entries),
    sites = index(gather.sites),
    nodes = index(space.nodes)
  const segments = index(space.segments)
  const goods = index(supply.types),
    flows = index(supply.flows),
    roads = index(supply.roads)
  const places = []
  for (const kind of ['buildings', 'facilities', 'camps', 'hubs'])
    for (const p of civic[kind] ?? []) {
      const front = doors.get(p.id)
      places.push({
        ...p,
        kind,
        front,
        region: front?.region ?? p.region,
        open: kind === 'buildings' && p.open === true,
        center: front?.center ?? p.xyz,
        stand: front?.xyz ?? null,
      })
    }
  const catalog = index(places)
  for (const p of supply.places)
    if (!catalog.has(p.id)) {
      const n = nodes.get(p.id)
      if (!n) throw Error('缺少交接點 ' + p.id)
      const hub = {
        ...p,
        kind: 'hubs',
        label: p.name,
        center: n.xyz,
        xyz: n.xyz,
        stand: null,
        open: false,
        category: '交接路口',
        status: '路口',
        services: [],
      }
      places.push(hub)
      catalog.set(p.id, hub)
    }
  const routes = supply.pickups.map((p) => {
    const s = sites.get(p.site),
      f = flows.get(p.flow),
      stops = [...f.via, f.to]
    const pickup = [
      { layer: s.layer, id: s.id, points: s.approach.slice().reverse() },
      ...p.segments.map((x) => pickupPath(segments.get(x.id), x)),
    ]
    // 保留實際試採進出腳高，不補直線。收貨點與原路口之間只保留 ID。
    if (pickup.length > 1) pickup[1].points[0] = pickup[0].points.at(-1)
    const legs = f.roads.flatMap((id) =>
      id ? roads.get(id).segments.flatMap((x) => splitRoad(segments.get(x.id), x.reverse)) : [],
    )
    return { site: s, kind: s.kind, stops, parts: [...pickup, ...legs] }
  })
  return { places, catalog, nodes, goods, routes }
}
