// AI 協作，未人工審閱。分格建材質時只查一次 8 m 格點，快取隨批次釋放。
// 洞層用三個通道傳地層比例。地表水用同樣的三個通道傳水體的線性色。
import { weightsAt } from '../regions.mjs'
import { Uint8BufferAttribute } from 'three'

const mineral = { root: [1, 0, 0], lake: [0, 1, 0], ore: [0, 0, 1] }
const basin = {
  falls: [0.015, 0.34, 0.41],
  headwater: [0.04, 0.18, 0.36],
  creek: [0.012, 0.26, 0.135],
  fish: [0.015, 0.18, 0.32],
  woods: [0.021, 0.16, 0.108],
  pasture: [0.09, 0.24, 0.14],
}
const neutral = [0.025, 0.19, 0.18]

export function pigment(pos, layer) {
  const map = layer === 'cave' ? mineral : basin
  const bytes = new Uint8Array(pos.length),
    grid = new Map()
  for (let i = 0; i < pos.length; i += 3) {
    const x = Math.round(pos[i] / 8),
      z = Math.round(pos[i + 2] / 8),
      key = x + z * 2048
    let rgb = grid.get(key)
    if (!rgb) {
      rgb = [0, 0, 0]
      const weights = weightsAt(x * 8, pos[i + 1], z * 8, layer)
      for (const { region, weight } of weights) {
        const dye = map[region.id] ?? neutral
        for (let j = 0; j < 3; j++) rgb[j] += weight * dye[j]
      }
      if (!weights.length) rgb = layer === 'cave' ? mineral.root : neutral
      rgb = rgb.map((c) => Math.round(255 * c))
      grid.set(key, rgb)
    }
    bytes.set(rgb, i)
  }
  return new Uint8BufferAttribute(bytes, 3, true)
}
