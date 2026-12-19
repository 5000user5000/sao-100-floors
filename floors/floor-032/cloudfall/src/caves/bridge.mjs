// AI 協作，原版已由層主審閱。L022 的三孔石拱橋，橋下為不可行走的地下河。
import { batch } from './shell.mjs'
import { key, clamp } from './grid.mjs'
export const bridgeX = -1120,
  bridgeZ = -50
export function bridge(g) {
  const { y, level } = g
  const deck = (u) => -147.95 + 1.13 * Math.sin((Math.PI * (u + 39)) / 78) - 0.007 * u
  const route = (x, z) => Math.abs(x - bridgeX) < 39 && Math.abs(z - bridgeZ) < 4.1
  // 台座以外的河床從兩側河水接回。路面與橋下不可用相同座標切換。
  for (let u = -44; u <= 44; u += 4)
    for (let v = -30; v <= 30; v += 4) {
      const x = bridgeX + u,
        z = bridgeZ + v,
        k = key(x, z)
      const edge = clamp((44 - Math.abs(u)) / 8),
        blend = clamp((25 - Math.abs(v)) / 12) * (v < 10 ? 1 : clamp((39 - u) * 0.13 - clamp((u - 21) / 8)))
      const water = -150.96 + 0.015 * v
      const h = deck(u) - 0.03 - 0.32 * Math.max(0, Math.abs(v) - 5)
      const valley = clamp((34 - Math.abs(u + 0.88 * v)) / 10)
      const bed = h + valley * (-154.4 - h)
      y[k] += (bed - y[k]) * edge * blend
      // 橋臺兩端以同一橫斷面接地，保留 5 mm 埋入，避免橋面邊緣懸空。
      if (Math.abs(u) >= 36 && Math.abs(u) <= 40 && Math.abs(v) <= 6) y[k] = deck(u) - 0.005
      if (edge * blend > 0) level[k] = water
    }
  const piers = [-36, -12, 12, 36]
  function blocked(x, y, z, r, layer, kind) {
    if (layer !== 'cave') return false
    const u = x - bridgeX,
      v = Math.abs(z - bridgeZ)
    if (Math.abs(u) > 39 + r || v > 4.54 + r) return false
    const h = deck(u)
    if (y < h - 0.29) return true
    if (Math.abs(u) > 36 + r || v < 3.64 - r) return false
    return y - r < h + 0.91
  }
  function apply(m, x, z) {
    if (!m || !route(x, z)) return m
    return { ...m, y: deck(x - bridgeX), water: null, grade: 0.055, bridge: true }
  }
  function mount(group, palette) {
    const b = batch()
    const put = (x, y, z, a = 0.92) => b.point(bridgeX + x, y, bridgeZ + z, 36, a, 0.06)
    function segment(u, v, base, top, l, r, a) {
      const A = put(u, base(u), l, a),
        B = put(v, base(v), l, a),
        C = put(u, top(u), l, a),
        D = put(v, top(v), l, a)
      const E = put(u, base(u), r, a),
        F = put(v, base(v), r, a),
        G = put(u, top(u), r, a),
        H = put(v, top(v), r, a)
      b.quad(A, C, B, D)
      b.quad(E, F, G, H)
      b.quad(C, G, D, H)
      b.quad(A, B, E, F)
      b.quad(A, E, C, G)
      b.quad(B, D, F, H)
    }
    const arch = (x) => deck(x) - 0.38 - 4.86 * (1 - Math.sqrt(Math.max(0, 1 - (((x + 36) % 24) / 12 - 1) ** 2)))
    for (let n = -72; n < 72; n++) {
      const u = n * 0.5
      segment(u, u + 0.5, arch, (x) => deck(x) - 0.09, -4.1, 4.1, 0.86)
      for (const side of [-1, 1]) segment(u, u + 0.493, arch, (x) => arch(x) + 0.37, side * 4, side * 4.24, 1.29)
    }
    for (let n = -39; n < 39; n++) {
      for (let j = 0; j < 6; j++)
        segment(
          n,
          n + 0.993,
          (x) => deck(x) - 0.15,
          deck,
          -4.1 + (j * 8.2) / 6,
          -4.11 + ((j + 1) * 8.2) / 6,
          0.96 + 0.26 * Math.sin(j * 17.5 + n * 5),
        )
      if (Math.abs(n + 0.5) > 36) continue
      for (const s of [-1, 1]) {
        segment(n, n + 0.99, deck, (x) => deck(x) + 0.64, s * 3.7, s * 4.1, 0.84)
        segment(
          n,
          n + 0.99,
          (x) => deck(x) + 0.64,
          (x) => deck(x) + 0.81,
          s * 3.64,
          s * 4.18,
          1.19,
        )
      }
    }
    for (const u of piers) {
      segment(
        u - 1.2,
        u + 1.2,
        () => -155.5,
        (x) => deck(x) - 0.84,
        -4.4,
        4.4,
        0.73,
      )
      for (const side of [-1, 1]) {
        segment(u - 0.49, u + 0.49, deck, (x) => deck(x) + 1.12, side * 3.62, side * 4.22, 1.26)
      }
    }
    const m = b.finish(group, palette.rock, '渡根橋・三孔青石拱')
    m.castShadow = true
  }
  return { apply, mount, blocked }
}
