// AI 協作，未人工審閱。水上吊腳屋沿木巷錯落，基樁下達湖床，架高住宅為外殼。
import {
  LIME,
  OAK,
  TILE,
  PLANK,
  GLASS,
  BRASS,
} from '../../../src/city/batch.mjs'
import { point } from './layout.mjs'
import { oak, pine, dark, iron, clay, linen, teal, gold } from './craft.mjs'

export function stiltLots(p) {
  const lots = []
  for (const [u, v, w, d, n] of [
    [-33, 43, 6, 6, 1],
    [-24, 44, 7.5, 7, 2],
    [-13.4, 42.2, 6.4, 5, 1],
    [9, 43, 7.2, 6, 1],
    [19, 45, 6.3, 7, 2],
    [27.8, 43, 6, 6, 1],
  ]) {
    const id = 'bay-' + lots.length
    const [x, z] = point(p, u, v),
      y = p.y + 0.07
    const at = (t) => {
      const [x, z] = point(p, u, v - t)
      return [x, p.y, z]
    }
    lots.push({
      id,
      place: 'fish',
      peak: 'fish',
      source: '水上木巷',
      x,
      y,
      z,
      u,
      v,
      dx: -p.dx,
      dz: -p.dz,
      role: 'house',
      open: false,
      w,
      d,
      r: Math.hypot(w, d) / 2,
      h: n * 2.94 + 0.27,
      n,
      porch: at(d / 2 + 1.5),
      door: at(d / 2),
      yaw: Math.atan2(p.dx, -p.dz),
      stilt: true,
    })
  }
  return lots
}
export function stiltStreet(c) {
  const {
    p,
    near,
    box,
    beam,
    q,
    ground,
    post,
    solid,
    deck,
    barrel,
    crate,
    lamp,
  } = c
  function platform(x, z, w, d) {
    if (!near) {
      box(x, -0.17, z, w, 0.34, d, oak, PLANK)
      deck(x, z, w, d, 0)
    } else {
      const n = Math.ceil(w / 0.38)
      for (let j = 0; j < n; j++)
        box(
          x - w / 2 + (w * (j + 0.5)) / n,
          -0.016,
          z,
          w / n - 0.018,
          0.057,
          d,
          j % 3 === 1 ? 0x956748 : 0x86533c,
        )
    }
  }
  function pier(x, z, h) {
    if (!near) {
      post(x, z, h, 0.26)
      box(x, h - 0.18, z, 0.31, 0.12, 0.31, iron)
    }
  }
  // 留住河心視線，兩側屋前留出攤板與通道。
  for (const s of [-1, 1]) {
    const length = s === 1 ? 30 : 35
    platform(s * (2.41 + length / 2), 36.5, length, 4.1)
    for (let j = 2; j < length; j += 4.7) {
      const x = s * (2.41 + j)
      pier(x, 34.68, 1.02)
      if (j + 4.7 < length && !near) {
        box(x + s * 2.35, 0.88, 34.68, 4.7, 0.112, 0.126, pine)
        solid(x + s * 2.35, 0.46, 34.68, 4.7, 0.94, 0.136)
      }
    }
  }
  for (const [i, b] of p.huts.entries()) {
    const { u: x, v: z, w, d, n, h } = b,
      A = w / 2,
      B = d / 2,
      F = z - B,
      E = z + B
    const color = [0x2b79aa, 0x204e7a, clay, 0x216295, 0x317e9f, 0x305779][i]
    const cloth = [0x388ad4, 0x29549c, 0xe8dbb2, clay, 0x438cb8, gold][i]
    platform(x, (38.55 + E + 0.42) / 2, w + 0.8, E + 0.42 - 38.55)
    if (!near) {
      box(x, h / 2, z, w, h, d, i % 2 ? 0xb07c50 : 0x915f45, PLANK)
      solid(x, h / 2, z, w, h, d)
      solid(x, h + 0.83, z, w + 1.12, 2.04, d + 1.1)
      for (const s of [-1, 1]) {
        const a = x + s * (A + 0.54)
        for (const j of [-1, 1]) {
          const v = z + j * B
          pier(x + s * A, v, h + 0.12)
          beam(
            [x + s * A, -1.77, v],
            [x + s * (A - 1.54), -0.27, v],
            0.17,
            pine,
          )
          // 柱腳在整段深水區固定，無懸空。
          box(x, h - 0.15, v, w, 0.27, 0.3, dark)
          box(x + s * A, h - 0.15, z, 0.27, 0.27, d, dark)
          if (n > 1) box(x, 3.12, v, w, 0.27, 0.31, teal)
        }
        const top = h + (n > 1 ? 1.96 : 2.42)
        q(
          [a, h - 0.2, F - 0.57],
          [a, h - 0.2, E + 0.57],
          [x, top, E + 0.57],
          [x, top, F - 0.57],
          color,
          TILE,
        )
        beam([a, h - 0.2, F - 0.57], [x, top, F - 0.57], 0.16, dark)
        for (const v of [F, E])
          q(
            [x - A, h - 0.21, v],
            [x + A, h - 0.21, v],
            [x, top, v],
            [x, top, v],
            i % 2 ? linen : pine,
            PLANK,
          )
        for (let t = 0; t < n; t++) {
          const y = 1.55 + t * 2.91
          for (const j of [-1, 1]) {
            box(x + s * 1.91, y, z + j * (B + 0.02), 1.17, 1.23, 0.09, dark)
            box(
              x + s * 1.91,
              y,
              z + j * (B + 0.074),
              0.97,
              1.06,
              0.05,
              0x58828c,
              GLASS,
            )
          }
          box(x + s * (A + 0.03), y, z, 0.09, 1.14, 1.91, iron, GLASS)
        }
      }
      box(x, 1.14, F - 0.12, 1.48, 2.28, 0.17, dark, PLANK)
      box(x, 1.09, F - 0.21, 1.23, 2.12, 0.095, color, PLANK)
      box(x + 0.39, 1.1, F - 0.32, 0.14, 0.14, 0.11, gold, BRASS)
      for (let j = 0; j < 6; j++) {
        const a = x - 1.32 + 0.44 * j
        q(
          [a, 2.65, F],
          [a + 0.44, 2.65, F],
          [a + 0.44, 2.35, F - 1.22],
          [a, 2.35, F - 1.22],
          j % 3 ? cloth : linen,
        )
      }
    } else
      for (const s of [-1, 1]) {
        beam(
          [x + s * 1.32, 1.94, F],
          [x + s * 1.32, 2.35, F - 1.19],
          0.081,
          dark,
        )
        box(x + s * 2, 0.93, F - 0.18, 1.34, 0.093, 0.37, pine)
        for (const j of [-1, 1])
          box(x + s * 1.91 + j * 0.56, 1.61, F - 0.17, 0.095, 1.29, 0.16, dark)
      }
    lamp(x - 1.48, 2.18, F - 0.72)
    if (i % 2) barrel(x - 2, F - 0.73, 0)
    else crate(x + 2, F - 0.73, 0)
  }
}

// 各村簷下的農作、曬魚板與劈柴，保留門前通路。
export function daily(g, b) {
  const { box, q, beam } = g.local(b),
    v = b.d / 2,
    phase = b.variant
  const palette = [clay, teal, 0xd7a541, 0xc68a44]
  for (const s of [-1, 1]) {
    const x = (s * b.w) / 3,
      y = b.open ? 1.08 : 0.66
    if (b.place === 'fish') {
      const z = v + 0.28
      box(x, y, z, 1.34, 0.21, 0.37, teal)
      for (let j = 0; j < 4; j++) {
        const a = x - 0.43 + j * 0.3
        beam([a, y, z], [a, y - 0.13, z + 0.21], 0.09, iron)
        q(
          [a, y - 0.07, z + 0.18],
          [a + 0.086, y - 0.32, z + 0.16],
          [a, y - 0.43, z + 0.16],
          [a - 0.08, y - 0.3, z + 0.16],
          0xd0d5c8,
        )
        q(
          [a, y - 0.41, z + 0.16],
          [a + 0.08, y - 0.54, z + 0.16],
          [a - 0.08, y - 0.54, z + 0.16],
          [a - 0.08, y - 0.54, z + 0.16],
          teal,
        )
      }
    } else if (b.place === 'woods' && (phase % 3 === 0 || s < 0)) {
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 2; k++)
          box(
            x + 0.04 * Math.cos(j),
            y - 0.59 + 0.146 * j,
            v + 0.126 + 0.168 * k,
            1.34 - (j % 2) * 0.11,
            0.126,
            0.153,
            j % 2 ? oak : pine,
          )
      for (const k of [-1, 1])
        box(x + k * 0.46, y - 0.32, v + 0.236, 0.094, 0.59, 0.41, dark)
    } else {
      box(x, y, v + 0.16, 1.39, 0.23, 0.34, s === 1 ? pine : oak)
      for (let j = 0; j < 10; j++) {
        const a = x - 0.61 + j * 0.13,
          c = palette[(phase + (s === 1 ? 0 : 1)) % 4]
        const h = y + 0.31 + 0.12 * Math.sin(j * 1.76 + phase)
        beam([a, y, v + 0.22], [a, h, v + 0.25], 0.038, 0x577132)
        box(a, h, v + 0.22, 0.14, 0.123, 0.156, j % 3 ? c : linen)
        q(
          [a - 0.16, y + 0.14, v + 0.34],
          [a + 0.14, y + 0.14, v + 0.34],
          [a + 0.164, h - 0.07, v + 0.23],
          [a - 0.11, h - 0.09, v + 0.21],
          0x647837,
        )
      }
    }
  }
}

// 首層套用共用旅宿結構。只替換用餐區的兩組桌椅，門柱、櫃臺、靠牆收納均保留。
// parts 同時供近景繪圖與碰撞使用，必須在首幀載入中距網格前處理。
export function berths(b) {
  if (!b.open || b.place !== 'fish' || b.role !== 'inn') return
  b.parts = b.parts.filter(
    ([x, y, z]) =>
      !(
        Math.abs(x) > 1.45 &&
        Math.abs(x) < 4.11 &&
        y < 1.41 &&
        z > -0.96 &&
        z < 1.98
      ),
  )
  const part = (x, y, z, w, h, d, c, t = OAK) =>
    b.parts.push([x, y, z, w, h, d, c, t])
  for (const s of [-1, 1]) {
    const x = s * 3.33,
      z = s === 1 ? 0.21 : -0.19
    // 高床、薄被、枕套和床尾條紋。
    part(x, 0.255, z, 1.58, 0.51, 2.56, dark, PLANK)
    part(x, 0.565, z, 1.44, 0.18, 2.42, linen, LIME)
    part(x, 0.728, z + 0.31, 1.5, 0.16, 1.76, s === 1 ? teal : 0x517488, LIME)
    part(x, 0.776, z - 0.84, 1.08, 0.25, 0.56, 0xf8eed5, LIME)
    part(x, 0.83, z - 1.24, 1.6, 1.1, 0.13, oak, PLANK)
    for (const i of [-1, 1]) {
      part(x, 0.81, z + 0.83 + 0.135 * i, 1.51, 0.028, 0.061, linen, LIME)
      part(x + i * 0.74, 0.83, z - 1.24, 0.13, 1.66, 0.19, dark)
      part(x + i * 0.74, 1.68, z - 1.24, 0.168, 0.095, 0.214, gold, BRASS)
    }
    const a = z + 1.79
    part(x, 0.36, a, 1.76, 0.72, 0.86, oak, PLANK)
    part(x, 0.764, a, 1.81, 0.108, 0.91, teal, PLANK)
    for (const i of [-1, 1])
      part(x + i * 0.59, 0.45, a, 0.097, 0.75, 0.925, iron, BRASS)
    part(x, 0.581, a + 0.44, 0.225, 0.26, 0.079, gold, BRASS)
    part(x, 0.86, a + s * 0.23, 1.01, 0.09, 0.31, linen, LIME)
    part(x, 0.956, a + s * 0.23, 0.96, 0.105, 0.3, 0xc9c5aa, LIME)
  }
}
