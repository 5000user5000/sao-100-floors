// AI 協作，原版已由層主審閱。實體石柱、晶簇、岩棚、垂掛的石筍束。柱身隨上下盤之間的淨空生長。
import { batch } from './shell.mjs'
import { noise, clamp, key } from './grid.mjs'
import seeds from '../../plans/cavern.json' with { type: 'json' }
import groves from '../../plans/groves.json' with { type: 'json' }
const cell = (x, z) => Math.floor(x / 32) + Math.floor(z / 32) * 1024
const tau = Math.PI * 2
const layers = {
  roof: [
    [0, 1],
    [0.16, 0.88],
    [0.41, 0.58],
    [0.68, 0.34],
    [0.9, 0.14],
    [1, 0.015],
  ],
  stalagmite: [
    [0, 1],
    [0.22, 0.89],
    [0.51, 0.56],
    [0.83, 0.32],
    [1, 0.09],
  ],
  column: [
    [0, 1],
    [0.05, 0.92],
    [0.12, 0.72],
    [0.27, 0.6],
    [0.31, 0.48],
    [0.43, 0.54],
    [0.64, 0.39],
    [0.78, 0.55],
    [0.91, 0.76],
    [1, 1],
  ],
  shelf: [
    [0, 1],
    [0.25, 0.94],
    [0.29, 0.86],
    [0.58, 0.86],
    [0.63, 0.67],
    [0.92, 0.69],
    [1, 0.09],
  ],
  rubble: [
    [0, 0.97],
    [0.35, 1],
    [0.79, 0.63],
    [1, 0.22],
  ],
}
export function karst(ctx, g) {
  const rnd = ctx.rng(329910),
    solids = new Map(),
    tiles = new Map()
  const avoid = ['lab', 'hall', 'bed', 'lake', 'dock', 'ledge', 'slope'].map((k) => g.nodes.get(k))
  let count = 0,
    reused = 0
  function space(x, z, r) {
    for (const [a, , b] of avoid) if ((x - a) ** 2 + (z - b) ** 2 < (36 + r) ** 2) return false
    if ((x + 628) ** 2 + (z + 506) ** 2 < (17 + r) ** 2) return false
    if (Math.abs(x + 1120) < 40 + r && Math.abs(z + 50) < 29 + r) return false
    if (g.lips[key(x, z)]) return false
    return true
  }
  function set(p, solid) {
    const { x, z, r } = p,
      k = Math.floor(x / 128) + Math.floor(z / 128) * 1024
    if (!tiles.has(k)) tiles.set(k, [])
    tiles.get(k).push(p)
    count++
    if (!solid) return
    const a = r + 3
    for (let i = Math.floor((x - a) / 32); i <= Math.floor((x + a) / 32); i++)
      for (let j = Math.floor((z - a) / 32); j <= Math.floor((z + a) / 32); j++) {
        const c = i + j * 1024
        if (!solids.has(c)) solids.set(c, [])
        solids.get(c).push(p)
      }
  }
  function occupied(x, z, r = 0) {
    const h = Math.max(0, r - 2)
    for (let i = Math.floor((x - h) / 32); i <= Math.floor((x + h) / 32); i++)
      for (let j = Math.floor((z - h) / 32); j <= Math.floor((z + h) / 32); j++) {
        if (solids.get(i + j * 1024)?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r) ** 2)) return true
      }
    return false
  }
  function place(x, z, r, type, ratio) {
    const m = g.sample(x, z)
    if (!m || !space(x, z, r) || m.clearance < r || !Number.isFinite(m.ceiling)) return false
    const ext = m.ceiling - m.y
    if (ext < 5.1 || (type !== 'roof' && occupied(x, z, r * 0.79))) return false
    if (r > 3)
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6,
          q = g.sample(x + r * Math.cos(a), z + r * Math.sin(a))
        if (!q || !Number.isFinite(q.ceiling) || q.clearance < 1) return false
      }
    const h =
      type === 'column'
        ? ext
        : type === 'roof'
          ? Math.min(ext - 4.2, ratio * ext)
          : Math.min(ext * 0.73, r * ratio)
    if (m.water && m.water - m.y > h - 0.5) return false
    if (type === 'roof' && h < 1) return false
    const y = type === 'roof' ? m.ceiling - h : m.y
    set({ x, y, z, r, h, type, seed: rnd() * 1e6 }, type !== 'roof' && h > 0.29)
    return true
  }
  for (const { trees } of [...seeds, ...groves.filter((a) => a.key === 'hollow')])
    for (const [x, z, h] of trees) if (place(x, z, 0.3 + rnd() * h * 0.25, 'rubble', 0.66 + rnd() * 0.52)) reused++
  for (let i = 0; i < 83000; i++) {
    const x = -2840 + 3450 * rnd(),
      z = -1850 + rnd() * 3400
    const m = g.sample(x, z)
    if (!m) continue
    const e = m.ceiling - m.y,
      n = noise(x, z, 161),
      a = rnd()
    if (a < 0.125 && e > 14) {
      const r = Math.min(e * 0.17, 3 + 7 * rnd()) * (0.91 + 0.31 * n)
      place(x, z, r, n > 0.18 && rnd() < 0.54 ? 'shelf' : 'column', 2.6 + rnd() * 1.6)
    } else if (a < 0.39) {
      const r = 1.1 + 4.2 * rnd()
      if (place(x, z, r, 'roof', 0.12 + 0.53 * rnd()))
        for (let j = 0; j < 4; j++) {
          const t = rnd() * tau,
            d = r * (0.55 + rnd())
          place(x + Math.cos(t) * d, z + Math.sin(t) * d, r * (0.14 + 0.46 * rnd()), 'roof', 0.05 + 0.43 * rnd())
        }
    } else if (a < 0.58) {
      const r = 0.74 + rnd() ** 2 * 2.8
      if (place(x, z, r, 'stalagmite', 1.1 + rnd() * 3.6))
        for (let j = 0; j < 5; j++) {
          const t = rnd() * tau,
            d = r * (1 + rnd() * 1.5)
          place(
            x + Math.cos(t) * d,
            z + Math.sin(t) * d,
            r * (0.15 + 0.49 * rnd()),
            'stalagmite',
            1 + rnd() * 2.37,
          )
        }
    } else if (a > 0.81 && n > -0.38) {
      place(x, z, 0.41 + 2.4 * rnd() ** 2, 'rubble', 0.56 + rnd())
    }
  }
  // 各入口由斷層肩石和不規則石兜收邊。中央保留 > 8 m，露天槽內側向下探底。
  for (const { x, z, u, v, len, id } of g.gates) {
    for (const side of [-1, 1])
      for (let n = 0; n <= len + 4; n += 2.5 + rnd() * 1.8) {
        const l = side * (7.9 + rnd() * 0.6),
          X = x + u * n + v * l,
          Z = z + v * n - u * l
        const base = g.sample(x + u * n + v * side * 6.8, z + v * n - u * side * 6.8)?.y ?? ctx.height(X, Z)
        const r = 1.65 + rnd() * 1.25
        set(
          {
            x: X,
            z: Z,
            y: base - 0.76,
            h: ctx.height(X, Z) - base + 1.36 + (n / len) * (2.5 + rnd() * 2.3),
            r,
            type: 'shelf',
            gate: true,
            seed: rnd() * 1e6,
          },
          true,
        )
      }
    for (let n = -7; n <= 7; n += 1.6) {
      const d = len + 0.5 + rnd() * 1.3,
        X = x + u * d + v * n,
        Z = z + v * d - u * n
      const t = g.sample(X, Z)
      if (!t) continue
      const base = Math.max(t.y + 4.2, t.ceiling - 1 - rnd() * 1.8)
      set(
        {
          x: X,
          z: Z,
          y: base,
          h: ctx.height(X, Z) - base + 1.4 + rnd() * 1.45,
          r: 1.8 + rnd(),
          type: 'roof',
          gate: true,
          seed: rnd() * 1e6,
        },
        true,
      )
    }
  }
  function blocked(x, y, z, r, layer, kind) {
    const a = solids.get(cell(x, z))
    if (!a) return false
    for (const p of a) {
      if (
        (layer === 'surface' && !p.gate) ||
        y - r >= p.y + p.h ||
        y + (kind === 'camera' ? r : 1.78) < p.y - p.r * 0.4
      )
        continue
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r) ** 2) return true
    }
    return false
  }
  function mount(u, v, group, palette) {
    const points = tiles.get(u + v * 1024)
    if (!points) return
    const b = batch()
    for (const p of points) {
      const { x, y, z, r, h, type, gate } = p,
        rand = ctx.rng(p.seed)
      const ring = layers[type],
        down = type === 'roof',
        full = type === 'column'
      const n = full ? 11 : r > 1.8 ? 9 : 6,
        heading = rand() * tau,
        drift = (rand() - 0.5) * 0.36,
        twist = (rand() - 0.5) * 0.5
      const bulge = Array.from({ length: n }, () => 0.68 + 0.32 * rand())
      let base
      for (let i = 0; i < ring.length; i++) {
        const [a, s] = ring[i],
          t = down ? 1 - a : a
        for (let j = 0; j < n; j++) {
          const angle = heading + (j * tau) / n + t * twist
          const radius = r * s * bulge[j] * (0.86 + 0.14 * rand())
          const X = x + Math.cos(angle) * radius + Math.sin(t * Math.PI) * drift * r,
            Z = z + Math.sin(angle) * radius
          const q = gate ? null : g.sample(X, Z)
          let Y = y + t * h + Math.min(h * 0.11, r * 0.48) * (rand() - 0.5)
          if (!i && q) Y = down ? q.ceiling + 0.044 : q.y - 0.09
          if (full && i === ring.length - 1 && q) Y = q.ceiling + 0.045
          if (q) Y = Math.max(q.y - 0.14, Math.min(q.ceiling + 0.12, Y))
          if (!Number.isFinite(Y)) Y = y + t * h
          const a0 = b.point(X, Y, Z, 30, i === 0 ? 0.33 : 0.72 + 0.45 * rand(), 1.2)
          if (!i && !j) base = a0
        }
        if (i)
          for (let j = 0; j < n; j++) {
            const prev = base + (i - 1) * n,
              k = prev + j,
              l = prev + ((j + 1) % n)
            if (down) b.quad(k, l, k + n, l + n)
            else b.quad(k, k + n, l, l + n)
          }
      }
      if (gate && down) for (let j = 1; j < n - 1; j++) b.ix.push(base, base + j, base + j + 1)
      if (!full) {
        const i = base + (ring.length - 1) * n
        for (let j = 1; j < n - 1; j++) b.ix.push(i, i + j, i + j + 1)
      }
    }
    // 細碎頁岩沿著雨蝕窄溝聚成帶狀，路心保留平整腳點。
    const rnd = ctx.rng(93812 + 1024 * v + u)
    for (let j = 0; j < 280; j++) {
      const a = (u + rnd()) * 128,
        c = (v + rnd()) * 128,
        m = g.sample(a, c)
      if (
        !m ||
        m.water !== null ||
        m.grade > 0.52 ||
        m.clearance < -4.3 ||
        (m.clearance > 5 && rnd() < 0.88) ||
        m.bridge ||
        (Math.abs(a + 1120) < 41 && Math.abs(c + 50) < 9) ||
        (Math.abs(a + 1038) < 30 && Math.abs(c + 585) < 30)
      )
        continue
      const heading = rnd() * tau,
        span = 0.7 + rnd() * 3
      for (let i = 0; i < 14; i++) {
        const s = (rnd() - 0.5) * span,
          x = a + s * Math.cos(heading) + rnd() * 0.7,
          z = c + s * Math.sin(heading) + rnd() * 0.7
        const h = g.sample(x, z)
        if (!h || h.water || h.clearance < -4.9) continue
        const r = 0.026 + 0.22 * rnd() ** 3,
          H = r * (0.42 + 0.35 * rnd()),
          y = h.y
        const first = b.point(x - 0.18 * r, y + H, z, 36, 0.72 + rnd() * 0.4, 1)
        for (let k = 0; k < 5; k++) {
          const t = heading + (k * tau) / 5,
            dx = Math.cos(t) * r,
            dz = Math.sin(t) * r * 0.74
          const q = g.sample(x + dx, z + dz)
          b.point(x + dx, (q?.y ?? y) - 0.016, z + dz, 24, 0.63, 1)
          b.ix.push(first, first + 1 + ((k + 1) % 5), first + 1 + k)
        }
      }
    }
    const mesh = b.finish(group, palette.rock, '石乳、石柱與鹽花')
    if (mesh) mesh.castShadow = true
  }
  return { blocked, mount, occupied, count, reused }
}
