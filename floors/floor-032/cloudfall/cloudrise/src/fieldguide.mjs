// AI 協作，未人工審閱。只提供行旅簿觀察落點，不介入生物的生成與行為。
import { habitatsByRegion, speciesById } from './habitats.mjs'

export function install() {
  function destinations(region) {
    return (habitatsByRegion.get(region.id) ?? []).map((h) => {
      const [x, , z] = h.watch
      return {
        id: h.id,
        name: speciesById.get(h.species).name + ' · ' + h.name,
        xyz: h.watch,
        layer: h.layer,
        yaw: Math.atan2(h.xyz[0] - x, z - h.xyz[2]),
        group: '棲地觀察點',
        note: '生物依條件出現，定位不會刷新。',
      }
    })
  }
  return { destinations }
}
