// M11.2 AI 協作，未人工審閱。只供地表外觀。地名與碰撞仍用原本的精確查詢。
import { weightsAt } from '../regions.mjs'
import { extent, radius } from '../../../terrain/height.mjs'

// Linear RGB. Turf and exposed rock, then petal / dry leaf cover.
export const palettes = {
  market: [[0.27, 0.202, 0.085], [0.34, 0.245, 0.168], 0, 0],
  city: [[0.25, 0.21, 0.09], [0.36, 0.292, 0.195], 0, 0],
  pasture: [[0.36, 0.401, 0.065], [0.29, 0.263, 0.168], 0, 0],
  falls: [[0.06, 0.196, 0.153], [0.128, 0.275, 0.282], 0, 0],
  fish: [[0.092, 0.185, 0.138], [0.12, 0.198, 0.249], 0, 0],
  creek: [[0.035, 0.154, 0.083], [0.074, 0.143, 0.115], 0, 0],
  woods: [[0.026, 0.076, 0.035], [0.078, 0.103, 0.081], 0, 0],
  mine: [[0.266, 0.077, 0.042], [0.36, 0.103, 0.062], 0, 0],
  sky: [[0.62, 0.692, 0.748], [0.41, 0.475, 0.536], 0, 0],
  headwater: [[0.121, 0.213, 0.199], [0.131, 0.208, 0.318], 0, 0],
  orchard: [[0.203, 0.278, 0.081], [0.265, 0.256, 0.175], 0, 0],
  quarry: [[0.201, 0.175, 0.121], [0.23, 0.211, 0.2], 0, 0],
  blossom: [[0.19, 0.26, 0.115], [0.375, 0.31, 0.285], 1, 0],
  amber: [[0.285, 0.143, 0.038], [0.256, 0.202, 0.154], 0, 1],
}
const pitch = 32
export const side = (2 * extent) / pitch + 1
let grid
function cells() {
  if (grid) return grid
  grid = []
  const solid = new Map()
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const x = i * pitch - extent,
        z = j * pitch - extent
      const k = Math.min(1, (radius - 0.01) / Math.hypot(x, z))
      let cell = weightsAt(x * k, 0, z * k)
      if (cell.length === 1) {
        const region = cell[0].region
        if (!solid.has(region)) solid.set(region, cell)
        cell = solid.get(region)
      }
      grid.push(cell)
    }
  return grid
}
// 地形兩張共 396 KiB 色圖，線性插值。以原高程與坡度紋理保留谷底、露頭與水線。
export function layers() {
  const turf = new Uint8Array(side * side * 4),
    cliff = new Uint8Array(turf.length)
  let k = 0
  for (const cell of cells()) {
    const a = [0, 0, 0, 0],
      b = [0, 0, 0, 0]
    for (const { region, weight } of cell) {
      const p = palettes[region.id]
      if (!p) throw Error('缺地表配色 ' + region.id)
      for (let i = 0; i < 3; i++) {
        a[i] += weight * p[0][i]
        b[i] += weight * p[1][i]
      }
      a[3] += weight * p[2]
      b[3] += weight * p[3]
    }
    for (let i = 0; i < 4; i++, k++) {
      turf[k] = Math.round(255 * a[i])
      cliff[k] = Math.round(255 * b[i])
    }
  }
  return { turf, cliff }
}
// 同一位置和種子永遠取得同一色系。區界混生，避免把兩個互補色混成一片灰。
export function groveAt({ x, z, c, s, tint }) {
  const u = (x + extent) / pitch,
    v = (z + extent) / pitch,
    i = Math.floor(u),
    j = Math.floor(v)
  const a = (c + 1) * 0.5,
    b = (s + 1) * 0.5
  const cell =
    cells()[i + (u - i > a ? 1 : 0) + side * (j + (v - j > b ? 1 : 0))]
  let t = (tint * 17.523 + a * 3.123) % 1
  for (const { region, weight } of cell) {
    t -= weight
    if (t <= 0) return region.id
  }
  return cell[0].region.id
}
