// M11.1 分區查詢。AI 協助，未人工審閱。xyz 為東、高、南公尺。
import data from '../records/regions.json' with { type: 'json' }
import { makeRegionIndex } from './regions-core.mjs'
export const { regions, subregions, groups, boundary } = data
export const { regionAt, subAt, weightsAt } = makeRegionIndex(data)

// 傳入 ctx.land(x,z) 的完整 byte。地表露頭仍在 surface，絕不能用 band 取代 layer。
export function bandFor(land, layer = 'surface') {
  if (layer === 'cave') return '地底'
  if (layer === 'tower') return '迷宮'
  if (layer !== 'surface' || !Number.isInteger(land) || land < 0 || land > 255)
    return null
  const k = land & 15
  return k >= 1 && k <= 5 ? data.ecology.bands[k] : null
}
