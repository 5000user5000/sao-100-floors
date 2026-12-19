// AI 協作，未人工審閱。魚鰭、殼脊與蛇身皆為實體多面體。
import { sides, cream, ink, gold } from './form.mjs'

export function fish({ oval, eyes, tip }, id) {
  const c = {
    '004': 0x6f785b,
    '031': 0x508491,
    '033': 0x896134,
    '046': 0xffeac7,
  }[id]
  oval(c, 0.04, 0.181, 0, 0.371, 0.144, 0.105)
  oval(cream, 0.096, 0.127, 0, 0.286, 0.086, 0.094)
  if (id !== '046') eyes(0.312, 0.212, 0.063, 0.026)
  for (const k of sides) {
    tip(
      id === '031' ? 0xcf4d36 : c,
      [-0.214, 0.165, 0],
      [-0.56, 0.182 + 0.157 * k, 0],
      0.077,
      0.019,
    )
    tip(c, [0.129, 0.171, 0.061 * k], [-0.079, 0.076, 0.238 * k], 0.04, 0.086)
    if (id === '004')
      for (let i = 0; i < 3; i++)
        oval(
          gold,
          [0.086, 0.046, 0.007][i],
          0.162 - 0.023 * i,
          (0.109 + i * 0.041) * k,
          0.018,
          0.026,
          0.046,
        )
    if (id === '046' || id === '033')
      for (const j of sides)
        tip(
          c,
          [0.312, 0.118, k * 0.052],
          [0.478, 0.043, k * (0.085 + j * 0.057)],
          0.011,
        )
    if (id === '031')
      oval(0xd5e9ea, 0.016, 0.188, k * 0.095, 0.274, 0.022, 0.014)
    if (id === '033')
      for (let i = 0; i < 4; i++)
        tip(
          0x472b23,
          [0.176 - i * 0.082, 0.321, 0],
          [0.104 - i * 0.082, 0.237, k * 0.102],
          0.016,
        )
  }
}
export function shell({ oval, tip, tube }, id) {
  const c = id === '059' ? 0x44595d : 0x805534
  oval(c, 0, 0.221, 0, 0.353, 0.224, 0.194)
  if (id === '059') {
    for (const k of sides)
      oval(0x95a491, 0, 0.251, k * 0.125, 0.343, 0.241, 0.126)
    tube(c, [
      [0.175, 0.302, 0, 0],
      [0.257, 0.376, 0, 0.082],
      [0.282, 0.526, 0, 0.072],
      [0.417, 0.558, 0, 0.047],
      [0.43, 0.558, 0, 0],
    ])
  } else {
    oval(0xb09569, 0.071, 0.087, 0, 0.457, 0.094, 0.155)
    oval(id === '047' ? cream : 0x513027, -0.034, 0.401, 0, 0.261, 0.069, 0.051)
    for (const k of sides)
      tip(ink, [0.413, 0.14, 0.058 * k], [0.536, 0.323, k * 0.098], 0.022)
  }
  return 0.706
}
export function snake({ tube, oval, eyes }, id) {
  const c = id === '038' ? 0x553c36 : 0x84623e
  const vertical = id === '053',
    r = id === '038' ? 0.09 : 0.048
  const path = []
  let len = 0.145
  for (let i = 0; i <= 48; i++) {
    const t = i / 48,
      y = (1 - t) * 1.83,
      a = Math.sin(t * 11)
    const p = vertical
      ? [a * 0.132, y, 0.113 * Math.cos(t * 11)]
      : [0.411 - t, r + 0.01, 0.235 * a]
    const w = i === 0 || i === 48 ? 0 : r * (1 - t ** 4)
    if (i) len += Math.hypot(...p.map((v, j) => v - path[i - 1][j]))
    path.push([
      ...p,
      w,
      w * (id === '026' ? 1.72 : 1),
      i % 5 === 2 ? 0xdeb570 : c,
    ])
  }
  tube(c, path, 9)
  const [x, y, z] = path[0]
  oval(c, x + 0.022, y, z, 0.119, r * 1.14, r * 1.36)
  if (!vertical) eyes(x + 0.088, y + 0.015, r, 0.013)
  else
    for (const k of sides)
      oval(ink, x + 0.081, y + 0.023, z + k * r, 0.014, 0.012, 0.012)
  return len
}
