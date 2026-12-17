// AI 協作，未人工審閱。圖集的樹皮、木料和石塊保留原色，枝葉使用線性反射色。
import { groveAt } from '../season/palette.mjs'
import { field } from '../../../src/forest/terrain.mjs'
const flowering = [
  [0.72, 0.106, 0.255],
  [0.91, 0.277, 0.42],
  [0.86, 0.184, 0.346],
  [0.89, 0.442, 0.51],
  [0.68, 0.225, 0.38],
]
const turning = [
  [0.56, 0.054, 0.012],
  [0.69, 0.15, 0.015],
  [0.54, 0.09, 0.018],
  [0.77, 0.29, 0.028],
  [0.36, 0.038, 0.012],
]
const spring = [
  [0.093, 0.171, 0.064],
  [0.11, 0.21, 0.074],
  [0.12, 0.226, 0.102],
]
const pine = [
  [0.046, 0.099, 0.046],
  [0.052, 0.127, 0.098],
  [0.076, 0.146, 0.079],
]
// 各地闊葉、灌木和草穗。岸林偏灰綠，北脊保留深色松針和鏽色矮木。
const leaf = {
  market: [
    [0.116, 0.171, 0.041],
    [0.325, 0.19, 0.029],
    [0.42, 0.209, 0.035],
  ],
  city: [
    [0.153, 0.217, 0.049],
    [0.231, 0.24, 0.057],
    [0.387, 0.245, 0.037],
  ],
  pasture: [
    [0.128, 0.211, 0.07],
    [0.239, 0.292, 0.06],
    [0.255, 0.266, 0.041],
  ],
  falls: [
    [0.054, 0.178, 0.149],
    [0.043, 0.215, 0.147],
    [0.106, 0.25, 0.188],
  ],
  fish: [
    [0.052, 0.163, 0.147],
    [0.081, 0.16, 0.155],
    [0.169, 0.237, 0.17],
  ],
  creek: [
    [0.024, 0.116, 0.067],
    [0.034, 0.204, 0.105],
    [0.045, 0.197, 0.136],
  ],
  woods: [
    [0.021, 0.068, 0.032],
    [0.037, 0.091, 0.055],
    [0.059, 0.113, 0.054],
  ],
  mine: [
    [0.099, 0.076, 0.047],
    [0.127, 0.095, 0.03],
    [0.195, 0.064, 0.032],
  ],
  sky: [
    [0.087, 0.114, 0.113],
    [0.142, 0.185, 0.185],
    [0.246, 0.293, 0.305],
  ],
  headwater: [
    [0.035, 0.097, 0.116],
    [0.058, 0.136, 0.159],
    [0.067, 0.145, 0.146],
  ],
  orchard: [
    [0.103, 0.172, 0.036],
    [0.164, 0.22, 0.029],
    [0.22, 0.275, 0.066],
    [0.39, 0.391, 0.182],
  ],
  quarry: [
    [0.067, 0.091, 0.059],
    [0.122, 0.132, 0.072],
    [0.165, 0.153, 0.089],
  ],
}
const herb = {
  market: [0.32, 0.277, 0.088],
  city: [0.322, 0.302, 0.096],
  pasture: [0.43, 0.481, 0.08],
  falls: [0.097, 0.31, 0.231],
  fish: [0.159, 0.269, 0.184],
  creek: [0.069, 0.248, 0.104],
  woods: [0.071, 0.154, 0.062],
  mine: [0.315, 0.158, 0.052],
  sky: [0.368, 0.419, 0.427],
  headwater: [0.133, 0.233, 0.227],
  orchard: [0.288, 0.35, 0.082],
  quarry: [0.261, 0.217, 0.109],
  blossom: [0.245, 0.35, 0.123],
  amber: [0.42, 0.22, 0.056],
}
function paint(p, tree) {
  const { x, z, type, tint } = p
  const id = groveAt(p)
  const patch = field(x, z, tree ? 33 : 5)
  const t = 0.45 * patch + 0.55 * tint
  const pick = (list) =>
    list[Math.min(list.length - 1, Math.floor(t * list.length))]
  if (tree) {
    if (type === 'fir' || type === 'ancient')
      return pick(['sky', 'woods', 'headwater'].includes(id) ? leaf[id] : pine)
    if (id === 'blossom') return t > 0.175 ? pick(flowering) : pick(spring)
    if (id === 'amber') return t > 0.19 ? pick(turning) : pick(pine)
    return pick(leaf[id] ?? spring)
  }
  if (type === 'bush') {
    if (id === 'blossom' && t > 0.375) return pick(flowering)
    if (id === 'amber' && t > 0.41) return pick(turning)
    return pick(leaf[id] ?? spring)
  }
  if (type === 'fern') {
    if (id === 'amber' && t > 0.45) return [0.27, 0.159, 0.029]
    if (!leaf[id]) return [0.108, 0.218, 0.081]
    return t > 0.58 ? herb[id] : pick(leaf[id])
  }
  if (id === 'amber' && t <= 0.43) return [0.242, 0.235, 0.068]
  return herb[id]
}

export function foliage(p, color) {
  const { type, tint, wet } = p
  const tree =
    type === 'elm' || type === 'cedar' || type === 'fir' || type === 'ancient'
  const herb =
    type === 'grass' || type === 'reed' || type === 'bush' || type === 'fern'
  if (!tree && !herb) return
  // 類型與種子不變，靜態樹及裝卸中的地被只需查色一次。
  const palette = (p.leaves ??= paint(p, tree))
  const scale = (0.8 + 0.41 * tint) * (herb && p.y < -72 ? 0.68 : 1)
  color
    .setRGB(
      palette[0] * (1.13 - 0.28 * wet),
      palette[1],
      palette[2] * (0.84 + 0.35 * wet),
    )
    .multiplyScalar(scale)
}
