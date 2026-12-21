// M10.1 · 雲堰。AI 協助，原版已由層主審閱。外殼保留半徑 39–59，中心集水筒 r≤37。
// M10.9 在其間安裝雙螺旋、連接三處門洞及前庭，另驗證角色和相機。
import * as T from 'three'
import { at, turn, yard } from './skyline/masonry.mjs'

const pitch = turn / 16
const gates = [4, 8, 12] // 0 面南，4 東，8 北，12 西
function arcade(k) {
  const { span, belt, arch } = k
  const tiers = [
    // sill, spring, rise, top, intrados half angle, depth of stonework
    [0, 27, 17, 52, 0.12, 69],
    [52, 107, 23, 137, 0.118, 65],
    [137, 156, 10, 173, 0.105, 63],
    [173, 227, 16, 251, 0.113, 64],
    [251, 275, 12, 295, 0.114, 66],
    [295, 298, 8, 310, 0.109, 71],
  ]
  for (let j = 0; j < 16; j++) {
    const a = j * pitch
    const isGate = gates.includes(j)
    for (let n = 0; n < tiers.length; n++) {
      const [base, spring, rise, top, h, r] = tiers[n],
        low = base || -1.2
      const inner = 61
      const thick = n === 0 ? 2.8 : 1.65
      arch(a, inner, r + 1, h, spring, rise, thick, top - 0.35, 12)
      for (const side of [-1, 1]) {
        const ends = (p, q) => (side < 0 ? [a - q, a - p] : [a + p, a + q])
        span('wall', ...ends(h, pitch / 2), inner, r, low, spring)
        span('wall', ...ends(h + thick / (r + 1), pitch / 2), inner, r + 0.15, spring, top - 0.35)
        span('limestone', ...ends(h, h + thick / (r + 1)), r - 0.5, r + 1, low, spring)
        span('key', ...ends(h - 0.006, h + thick / (r + 1) + 0.012), r - 0.6, r + 1.6, spring - 1.1, spring)
      }
      // Recessed bronze screens remain behind the tall openings. Ground-floor gate axes stay clear.
      if (!n && !isGate) {
        span('foot', a - h, a + h, 61.1, 66.3, low, 21)
        span('wet', a - h, a + h, 65.8, 67.1, 20, 21.8)
      }
      if (n === 1 || n === 3) {
        span('vault', a - h, a + h, 60.9, 61.4, base, base + 12)
        span('seam', a - h, a + h, 60.8, 61.6, base + 10, base + 13)
        for (const u of [-0.055, 0, 0.055]) {
          span('iron', a + u - 0.008, a + u + 0.008, 61, 62.2, base + 12, spring + rise)
        }
        for (const y of [base + 26, spring - 4]) span('bronze', a - h, a + h, 61.5, 62.7, y, y + 0.66)
      }
      if (!n && isGate) {
        // Recesses covered by a second freestanding gate arch out to the atlas landing.
        const outer = 90.61
        for (const side of [-1, 1]) {
          const l = side < 0 ? a - 0.148 : a + 0.078,
            r = side < 0 ? a - 0.078 : a + 0.148
          span('foot', l, r, 68.5, outer, low, 14)
          span('limestone', l - 0.005, r + 0.005, 69, outer + 1, 13, 14.5)
          span('wet', l - 0.01, r + 0.01, 68, outer + 1, low, 3.2)
        }
        arch(a, 68.5, outer, 0.078, 14.5, 11.5, 3.4, null, 18)
        arch(a, outer - 0.6, outer + 1, 0.067, 14.5, 10.5, 1.24, null, 14)
      }
    }
  }
  for (const [y, r] of [
    [52, 70],
    [137, 66],
    [173, 65],
    [251, 69],
    [295, 73],
    [310, 75],
  ]) {
    belt('vault', 61, r - 1, y - 5, y - 3.2)
    belt('limestone', 60.9, r, y - 3.2, y - 1.4)
    belt('iron', 61, r + 0.6, y - 1.4, y - 0.7)
    belt('key', 61, r + 0.2, y - 0.7, y)
  }
  for (let n = 0; n < 16; n++)
    if (!gates.includes(n)) span('wet', (n - 0.5) * pitch, (n + 0.5) * pitch, 61.5, 70, -1.2, 4.8)
}

function ribs(ctx, k) {
  const { loft, span, tube } = k
  for (let j = 0; j < 16; j++) {
    const a = (j + 0.5) * pitch
    const major = j % 2 === 0
    const [x, , z] = at(a, 82, 0)
    const foot = ctx.height(x, z) - 1.8
    const outline = [
      [foot, major ? 97 : 86, 6.6],
      [8, major ? 96 : 85, 6.5],
      [16, major ? 92 : 83, 5.5],
      [48, major ? 79 : 75, 4.5],
      [72, major ? 73 : 69, 3.95],
      [132, major ? 69 : 66, 3.4],
      [164, major ? 69 : 66, 3.2],
      [229, major ? 71 : 67, 3.5],
      [260, major ? 75 : 70, 4.1],
      [291, major ? 82 : 73, 5],
      [309.7, major ? 82 : 74, 5],
    ]
    const shape = ([y, r, w], outer, front) => [a - w / r, a + w / r, front ? r - 1.2 : 61, r + outer, y]
    for (let m = 1; m < outline.length; m++) {
      const p = outline[m - 1],
        q = outline[m]
      loft(m < 4 ? 'foot' : 'wall', shape(p, 0, false), shape(q, 0, false))
      const narrow = ([y, r, w]) => [y, r, w * 0.52]
      loft('limestone', shape(narrow(p), 0.9, true), shape(narrow(q), 0.9, true))
    }
    for (const [y, r, w] of outline.slice(1, -1)) {
      const h = w / r + 0.008
      span('iron', a - h, a + h, r - 3, r + 1.5, y - 0.56, y + 0.6)
    }
    if (!major) continue
    // Rising collector fins and paired, offset descents. The highest lip stays below the canopy.
    const tip = [357, 326, 339, 365, 333, 350, 340, 324][j / 2]
    const points = [
      [309.5, 68, 82, 5.6],
      [318, 68, 81, 4.7],
      [tip - 4, 72, 77, 1.2],
      [tip, 74, 76, 0.42],
    ]
    for (let n = 1; n < points.length; n++) {
      const cut = ([y, i, o, w]) => [a - w / o, a + w / o, i, o, y]
      loft(n === 1 ? 'foot' : 'roof', cut(points[n - 1]), cut(points[n]))
    }
    span('limestone', a - 0.076, a + 0.076, 67, 82, 316, 317)
    span('bronze', a - 0.073, a + 0.073, 67.6, 81.6, 317, 318.2)
    span('bronze', a - 0.022, a + 0.022, 71.6, 77.4, tip - 4.1, tip - 3.5)
    for (const side of [-1, 1]) {
      tube(
        'green',
        [at(a + side * 0.064, 81.5, 318), at(a + side * 0.03, 78, tip - 5), at(a, 76, tip)],
        0.42,
        6,
      )
    }
    const drop = outline
      .slice(1)
      .reverse()
      .map(([y, r]) => at(a, r + 2.2, y))
    tube(
      'green',
      [at(a, 74, 312), at(a, 82, 312), ...drop, at(a, 100, 5.2), at(a, 104, 5.2), at(a, 105, 4.4)],
      1.18,
      10,
    )
    tube('pool', [at(a, 105, 4.4), at(a, 105.4, 3.4), at(a, 105.65, 1.3)], 0.82, 8)
    for (const [y, r] of outline.slice(1)) {
      span('bronze', a - 0.022, a + 0.022, r, r + 3.7, y - 0.62, y + 0.62)
    }
    // Flying struts transfer the outward thrust of the open upper basin to the piers.
    for (const side of [1, -1]) {
      const path = [
        [0.01, 81, 306],
        [0.047, 84, 291],
        [0.102, 82, 269],
        [0.153, 75, 255],
        [0.19, 67, 250],
      ]
      tube(
        'iron',
        path.map(([u, r, y]) => at(a + side * u, r, y)),
        1.42,
        8,
      )
    }
    // Individual settling cisterns terminate the downpipes without creating a common slab.
    span('wet', a - 0.046, a + 0.046, 95, 109, ctx.height(x, z) - 2, 1.3)
    span('pool', a - 0.039, a + 0.039, 96, 108, 1.29, 1.46)
    for (const s of [-1, 1]) span('foot', a + s * 0.042 - 0.005, a + s * 0.042 + 0.005, 95, 109, 1, 2.1)
    span('foot', a - 0.046, a + 0.046, 108, 109, 1, 2.1)
  }
}

function collector(k,walkable) {
  const { arch, belt, span, loft } = k
  for (let j = 0; j < 8; j++) {
    const a = (j * turn) / 8
    span('foot', a + 0.224, a + turn / 8 - 0.224, 23, 32, -1, 17)
    arch(a, 23, 32, 0.224, 17, 9, 2.5, 32, 10)
    span('vault', a + 0.3, a + turn / 8 - 0.3, 23, 32, 17, 32)
    span('vault', a - turn / 16, a + turn / 16, 24, 30, 32, 294)
    span('iron', a - 0.056, a + 0.056, 27, 32, 32, 299)
    loft('foot', [a - turn / 16, a + turn / 16, 18, 30, 294], [a - turn / 16, a + turn / 16, 10, 37, 307])
  }
  for (const y of [32, 92, 175, 245, 295]) belt('iron', 22, 33, y - 2, y, 32)
  belt('foot', 0.03, 37, 307, 309)
  // 第九階段由 tower 建設可行走的集水庭。保留下方砌體，避免兩份庭面爭深。
  belt('limestone', 0.03, 36.8, 309, walkable?309.92:310)
  if(walkable)return
  k.center('bronze', 1.15, 310.015)
  for (const r of [8, 16, 23, 30, 36]) belt('bronze', r - 0.28, r, 309.98, 310.04)
  for (let i = 0; i < 16; i++) {
    const a = i * pitch
    span('wet', a - 0.132, a + 0.132, 25, 29, 310, 310.17)
    span('pool', a - 0.121, a + 0.121, 25.4, 28.7, 310.16, 310.22)
    span('bronze', a - 0.008, a + 0.008, 8, 22.8, 310, 310.05)
  }
}

export function install(ctx) {
  const root = new T.Group()
  root.name = '雲堰 · 迷宮塔外殼'
  const k = yard(root, ctx.rng(32019))
  arcade(k)
  ribs(ctx, k)
  collector(k,ctx.stage>=9)
  const { triangles, dispose } = k.bake()
  ctx.scene.add(root)
  return {
    root,
    stats: () => ({ triangles, batches: root.children.length, terrace: 310 }),
    dispose() {
      ctx.scene.remove(root)
      dispose()
    },
  }
}
