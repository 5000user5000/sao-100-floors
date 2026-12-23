// AI 協作，未經人工審閱。只讀兩套選址結果，遊戲、導覽和離線抽樣共用。
import source from '../records/species.json' with { type: 'json' }
import surface from '../records/habitat-surface.json' with { type: 'json' }
import below from '../records/habitat-below.json' with { type: 'json' }

export const { species, pilot } = source
export const speciesById = new Map(species.map((v) => [v.id, v]))
export const habitats = [...surface.habitats, ...below.habitats].sort((a, b) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
)
export const habitatById = new Map(habitats.map((v) => [v.id, v]))
export const habitatsBySpecies = new Map(
  species.map((p) => [p.id, habitats.filter((h) => h.species === p.id)]),
)
export const habitatsByRegion = new Map()
for (const site of habitats) {
  if (!habitatsByRegion.has(site.region)) habitatsByRegion.set(site.region, [])
  habitatsByRegion.get(site.region).push(site)
}
// 點位座標為物體底部或代理模型的參考高度，角色位置另用 watch。
export function nearestSite(x, y, z, layer = 'surface', filter) {
  let best = Infinity,
    found = null
  for (const h of habitats) {
    if (h.layer !== layer || (filter && !filter(h, speciesById.get(h.species))))
      continue
    const a = h.watch
    const d = (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2
    if (d < best) {
      best = d
      found = h
    }
  }
  return found
}
