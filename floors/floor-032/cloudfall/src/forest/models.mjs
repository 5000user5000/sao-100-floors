// AI 協作，原版已由層主審閱。每個原型一次建好，頂點帶局部風動權重。
import * as T from 'three'
import { TAU } from './terrain.mjs'
const V = (...a) => new T.Vector3(...a)
export function model(ctx, name, lod = 0) {
  const rnd = ctx.rng(3073 + name.charCodeAt(0) * 11)
  const pos = [],
    uv = [],
    wind = [],
    rgb = [],
    index = []
  function vertex(i, v, x, y, l, w = 0) {
    pos.push(...v.toArray())
    rgb.push(l, l, l)
    wind.push(w)
    uv.push(((i % 4) + 0.04 + 0.92 * x) / 4, 1 - (Math.floor(i / 4) + 0.96 - 0.92 * y) / 4)
    return wind.length - 1
  }
  function quad(i, o, a, width, h, pitch, l, w, base = 0) {
    const u = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(width * 0.5)
    const v = V(-Math.sin(a) * Math.sin(pitch), Math.cos(pitch), Math.cos(a) * Math.sin(pitch)).multiplyScalar(h)
    const k = vertex(i, o.clone().sub(u), 0, 0, l * 0.63, base)
    vertex(i, o.clone().add(u), 1, 0, l * 0.68, base)
    vertex(i, o.clone().add(u).add(v), 1, 1, l, w)
    vertex(i, o.clone().sub(u).add(v), 0, 1, l * 1.07, w)
    index.push(k, k + 2, k + 1, k, k + 3, k + 2)
  }
  function branch(a, b, r, R, n = 5, i = 0, l = 0.71, cap = false) {
    const d = b.clone().sub(a).normalize(),
      e = V(1, 0, 0)
    if (Math.abs(d.x) > 0.89) e.set(0, 1, 0)
    const u = e.cross(d).normalize(),
      v = u.clone().cross(d)
    let prior
    for (let j = 0; j <= n; j++) {
      const t = (j / n) * TAU,
        dir = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t))
      const m = 0.91 + 0.22 * rnd()
      const k = vertex(i, a.clone().addScaledVector(dir, r), j / n, 0, l * 0.64 * m)
      vertex(i, b.clone().addScaledVector(dir, R), j / n, 1, l * m)
      if (j) index.push(prior, prior + 1, k, k, prior + 1, k + 1)
      prior = k
      if (j && cap) {
        const p = vertex(13, b, 0.5, 0.5, 1)
        vertex(13, b.clone().addScaledVector(dir, R), 0.5 + 0.48 * Math.cos(t), 0.5 + 0.48 * Math.sin(t), 1)
        const T = t - TAU / n
        vertex(
          13,
          b
            .clone()
            .addScaledVector(u, R * Math.cos(T))
            .addScaledVector(v, R * Math.sin(T)),
          0.5 + 0.48 * Math.cos(T),
          0.5 + 0.48 * Math.sin(T),
          1,
        )
        index.push(p, p + 1, p + 2)
      }
    }
  }
  // 三圈共用接點、法線、樹皮紋理和亮度，避免幹底到樹腰的水平接縫。
  function stem(rings, n, l) {
    // 沿用原上下兩段的紋理取樣數，維持枝葉與板根使用的亂數序列。
    const grain = Array.from({ length: n + 1 }, () => 0.92 + 0.16 * rnd())
    const upper = Array.from({ length: n === 18 ? 15 : n + 1 }, () => 0.92 + 0.16 * rnd())
    let prior
    for (let i = 0; i < rings.length; i++) {
      const [center, radius] = rings[i]
      const k = wind.length
      for (let j = 0; j <= n; j++) {
        const a = (j * TAU) / n
        const axis = V(-Math.sin(a), 0, Math.cos(a))
        const h = (center.y + 0.11) / 0.45
        const light =
          l * (0.58 + 0.42 * h) * (grain[j] * (1 - h) + upper[Math.round((j * (upper.length - 1)) / n)] * h)
        vertex(0, center.clone().addScaledVector(axis, radius), j / n, h, light)
        if (i && j) index.push(prior + j - 1, k + j - 1, prior + j, prior + j, k + j - 1, k + j)
      }
      prior = k
    }
  }
  // 板根在地表附近向外張，下端再折入樹基下方的岩土。
  // 三個橢圓截面連續共邊，沿用原兩段三角形數、兩端紋理取樣與根冠種子序列。
  const tips = []
  function buttress(dir, reach, depth, foot, rise = null) {
    const ancientRoot = rise !== null,
      n = 6
    const side = V(dir.z, 0, -dir.x)
    const lower = Array.from({ length: n + 1 }, () => 0.92 + 0.16 * rnd())
    if (!ancientRoot) rise = 0.074 + 0.057 * rnd()
    const upper = Array.from({ length: ancientRoot ? n + 2 : n + 1 }, () => 0.92 + 0.16 * rnd())
    const rings = [
      [foot, depth, 0.0038, 0.0048, 0.31],
      [
        reach,
        ancientRoot ? 0.028 : 0.006 + 0.008 * dir.x,
        reach - (ancientRoot ? 0.029 : 0.019),
        ancientRoot ? 0.012 : 0.008,
        0.44,
      ],
      [ancientRoot ? 0.021 : 0.012, rise, 0.012, 0.008, 0.49],
    ]
    const start = wind.length
    tips.push({ start, count: n + 1, kind: ancientRoot ? 'ridge' : 'root' })
    for (let i = 0; i < rings.length; i++) {
      const [distance, y, wide, thick, light] = rings[i]
      for (let j = 0; j <= n; j++) {
        const a = (TAU * j) / n
        const loc = dir
          .clone()
          .multiplyScalar(distance + Math.cos(a) * wide)
          .addScaledVector(side, Math.sin(a) * thick)
        loc.y = y
        const shade = (lower[j % n] * (2 - i) + upper[j % n] * i) * 0.5
        const k = vertex(0, loc, j / n, i / 2, light * shade)
        if (i && j) index.push(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k)
      }
    }
  }
  function crag(o, w, h, d, n, moss) {
    const points = []
    for (let j = 0; j < n; j++) {
      const t = (j * TAU) / n,
        r = 0.7 + rnd() * 0.3
      points.push([Math.cos(t) * w * r, Math.sin(t) * d * r, 0.41 + rnd() * 0.32])
    }
    for (let j = 0; j < n; j++) {
      const [x, z, y] = points[j],
        [X, Z, Y] = points[(j + 1) % n]
      const p = (x, y, z) => o.clone().add(V(x, y * h, z))
      const a = p(x, -0.78, z),
        b = p(X, -0.78, Z),
        c = p(X, Y, Z),
        d = p(x, y, z)
      const e = p(x * 0.62, 0.84 + y * 0.2, z * 0.52),
        f = p(X * 0.62, 0.84 + Y * 0.2, Z * 0.52)
      const k = vertex(1, a, 0, 0, 0.21)
      vertex(1, b, 1, 0, 0.21)
      vertex(1, c, 1, 1, 0.55)
      vertex(1, d, 0, 1, 0.56)
      vertex(1, e, 0, 0, 0.68)
      vertex(1, f, 1, 0, 0.75)
      index.push(k, k + 3, k + 1, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 4, k + 5, k + 2)
      const i = moss ? 12 : 1
      vertex(i, e, 0, 0, 0.77)
      vertex(i, f, 1, 0, 0.7)
      vertex(i, p(0, 1.04, 0), 0.5, 1, 0.93)
      index.push(k + 6, k + 8, k + 7)
    }
  }
  const fir = name === 'fir',
    ancient = name === 'ancient',
    cedar = name === 'cedar' || ancient
  if (fir || cedar || name === 'elm') {
    if (lod === 2) {
      quad(fir ? 5 : cedar ? 6 : 4, V(0, -0.044, 0), 0, fir ? 0.54 : 0.77, 1.085, 0, 1, 0)
      quad(0, V(0, -0.36, 0), 0, 0.041, 0.68, 0, 0.45, 0)
    } else {
      const near = lod === 0
      const split = V(fir ? 0.004 : 0.013, 0.34, 0),
        tip = V(fir ? 0.005 : 0.045, 0.885, 0.01)
      if (ancient) {
        stem(
          [
            [V(0, -0.104, 0), 0.047],
            [V(0, 0.14, 0.005), 0.032],
            [split, 0.022],
          ],
          near ? 18 : 7,
          0.58,
        )
        if (near)
          for (let q = 0; q < 10; q++) {
            const angle = q * 2.4,
              radial = V(Math.cos(angle), 0, Math.sin(angle)),
              side = V(radial.z, 0, -radial.x)
            const rise = 0.122 + rnd() * 0.083
            const reach = 0.042 + rnd() * 0.005
            buttress(radial, reach, -0.079, 0.039, rise)
            // 沿根脊攀附的小蕨與苔葉。
            for (let k = 0; k < 5; k++) {
              const root = radial
                .clone()
                .multiplyScalar(0.045)
                .setY(0.018 + rnd() * 0.019)
              root.addScaledVector(side, 0.009 * (rnd() - 0.5))
              const size = 0.014 + 0.015 * rnd()
              quad(k % 2 ? 7 : 14, root, angle - 1.57, size * 0.53, size, 0.44 + rnd() * 0.79, 0.64, 0.0006)
            }
          }
      } else if (near) {
        const knee = V(-0.002, 0.113, 0.003)
        stem(
          [
            [V(0, -0.11, 0), 0.033],
            [knee, 0.024],
            [split, 0.019],
          ],
          11,
          0.71,
        )
        for (let j = 0; j < 12; j++) {
          const a = (j * TAU) / 12,
            dir = V(Math.cos(a), 0, Math.sin(a)),
            z = 0.018 + 0.086 * rnd()
          tips.push({ start: wind.length, count: 5, stride: 2, kind: 'flare' })
          branch(
            dir.clone().multiplyScalar(0.024).setY(-0.078),
            dir.clone().multiplyScalar(0.019).setY(z),
            0.007,
            0.003,
            4,
            0,
            0.46,
          )
        }
      } else branch(V(0, -0.11, 0), split, 0.029, 0.019, 5)
      branch(split, tip, 0.019, 0.004, near ? 8 : 4)
      if (near)
        for (let j = 0; j < 7; j++) {
          const a = j * 2.4,
            r = 0.055 + 0.071 * rnd()
          const dir = V(Math.cos(a), 0, Math.sin(a))
          // 取用與原來一致的下段樹皮變化，再決定生長高度。
          const reach = 0.022 + 0.146 * r
          buttress(dir, reach, -0.066, 0.025 + 0.054 * r)
        }
      const n = ancient ? 35 : fir ? 30 : cedar ? 21 : 18
      for (let j = 0; j < n; j++) {
        const a = 2.4 * j + 0.21 * rnd(),
          t = j / n
        const r =
          (ancient ? 1.17 : 1) *
          (0.66 + 0.46 * rnd()) *
          (fir ? 0.185 * (1 - t) + 0.02 : 0.19 * Math.sqrt(1 - t * t))
        const y = 0.068 * rnd() + (fir ? 0.28 : cedar ? 0.42 : 0.36) + t * (fir ? 0.62 : cedar ? 0.46 : 0.495)
        const o = split.clone().lerp(tip, Math.max(0, (y - 0.42) * 1.72))
        if (ancient && near && j % 2 === 0) {
          // 林下陰濕附生藤，沿側枝向下垂落。
          const vine = V(Math.cos(a) * r * 0.88, y - 0.018, Math.sin(a) * r * 0.88)
          branch(o, vine, 0.003, 0.001, 4, 0, 0.57)
          for (let q = 0; q < 6; q++) {
            const tip = vine.clone().add(V(0.005 * Math.sin(q), -0.02 - 0.012 * rnd(), 0.005 * Math.cos(j + q)))
            branch(vine, tip, 0.001, 0.001, 3, 12, 0.68)
            quad(14, tip, q, 0.022, 0.022, -0.61, 0.74, 0.0009)
            vine.copy(tip)
          }
        }
        const crown = V(Math.cos(a) * r, y, Math.sin(a) * r)
        if (near || j % 3 === 0) branch(o, crown, 0.011 * (1 - t * 0.68), 0.003, near ? 5 : 3)
        const size = (ancient ? 1.1 : 1) * (fir ? 0.265 - 0.16 * t : cedar ? 0.236 : 0.28) * (0.84 + 0.3 * rnd())
        const l = (ancient ? 0.69 : fir ? 0.88 : 1) * (0.64 + 0.48 * t + 0.19 * rnd())
        const angle = 1.15 * rnd()
        for (let k = 0; k < (near ? 5 : 2); k++) {
          const b = a + 1.57 + k * 2.4,
            w = size * (k > 1 ? 0.67 : 1.15),
            h = size * (cedar ? 0.64 : 0.78)
          const root = crown.clone()
          if (k >= 2) {
            root.x += Math.cos(b) * size * 0.31
            root.y += (k === 3 ? 0.29 : -0.085) * size
            root.z += Math.sin(b) * size * 0.29
            branch(crown, root, 0.0037, 0.001, 3)
          }
          root.y -= size * (fir ? 0.37 : 0.24)
          quad(
            fir ? 3 : 2,
            root,
            b,
            w,
            h,
            k === 0 ? -1.28 : k === 1 ? angle * 0.46 : Math.sin(b) * 1.12,
            l,
            0.007,
            0.0018,
          )
        }
      }
    }
  } else if (name === 'rock' || name === 'moss') {
    crag(V(), 0.79, 1, 0.61, lod ? 5 : 8, name === 'moss')
    if (!lod) crag(V(0.32, 0, 0.26), 0.29, 0.53, 0.34, 5, name === 'moss')
  } else if (name === 'log') {
    branch(V(-2.05, 0.204, 0), V(2.05, 0.237, 0), 0.288, 0.22, 10, 0, 0.59, true)
    branch(V(0.9, 0.25, 0), V(0.5, 0.6, 0.23), 0.135, 0.073, 6, 0, 0.61, true)
  } else if (name === 'stump') {
    branch(V(0, -0.27, 0), V(-0.043, 0.91, 0), 0.451, 0.332, 10, 0, 0.58, true)
    for (let j = 0; j < 6; j++)
      branch(V(0.59 * Math.cos(j), -0.18, 0.59 * Math.sin(j)), V(0, 0.54, 0), 0.16, 0.13)
  } else if (name === 'shroom') {
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4,
        h = 0.43 + rnd() * 0.5,
        o = V(0.57 * Math.cos(a), h, 0.5 * Math.sin(a))
      branch(V(o.x, -0.26, o.z), o, 0.083, 0.06, 5, 15)
      branch(o, o.clone().add(V(0, 0.15, 0)), 0.29, 0.11, 9, 13, 1.5, true)
    }
  } else if (name === 'fern') {
    const blades = lod ? 6 : 12
    for (let j = 0; j < blades; j++) {
      const a = j * 2.4,
        r = 0.34 + 0.31 * rnd(),
        h = 0.4 + 0.63 * rnd()
      const dir = V(Math.cos(a), 0, Math.sin(a)),
        side = V(dir.z, 0, -dir.x)
      const rise = (t) =>
        dir
          .clone()
          .multiplyScalar(r * t * t)
          .setY(h * t * (1.85 - t) - 0.081)
      const n = lod ? 1 : 4
      for (let k = 0; k < n; k++) {
        const A = rise(k / n),
          B = rise((k + 1) / n)
        const w = (lod ? 0.27 : 0.162) * (1 - (k / n) * 0.46)
        const l = 0.52 + (0.63 * k) / n,
          b = 0.048
        const id = vertex(7, A.clone().addScaledVector(side, -w), 0, k / n, l, (k / n) * b)
        vertex(7, A.clone().addScaledVector(side, w), 1, k / n, l, (k / n) * b)
        const W = (lod ? 0.27 : 0.162) * (1 - ((k + 1) / n) * 0.46)
        vertex(7, B.clone().addScaledVector(side, W), 1, (k + 1) / n, l + 0.25, ((k + 1) / n) * b)
        vertex(7, B.clone().addScaledVector(side, -W), 0, (k + 1) / n, l + 0.25, ((k + 1) / n) * b)
        index.push(id, id + 2, id + 1, id, id + 3, id + 2)
      }
    }
  } else if (name === 'gravel') {
    for (let j = 0; j < 6; j++)
      crag(V(rnd() - 0.5, -0.07, rnd() - 0.5), 0.18, rnd() * 0.35 + 0.17, 0.21, 5, j === 4)
  } else {
    const slot = { fern: 7, grass: 8, yellow: 9, aster: 10, reed: 11, bush: 14 }[name]
    const n = name === 'bush' ? 7 : 4
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        d = (name === 'bush' ? 0.31 : 0.47) * rnd()
      quad(
        slot,
        V(Math.cos(a) * d, -0.19, Math.sin(a) * d),
        a,
        1.59,
        0.72 + rnd() * 0.65,
        j * 0.13,
        0.82 + 0.28 * rnd(),
        name === 'bush' ? 0.042 : 0.106,
      )
    }
  }
  // 近地補長短葉片，使草叢底部、側面不會出現直切邊。
  if (['grass', 'reed', 'aster', 'yellow'].includes(name) && !lod) {
    for (let j = 0; j < 31; j++) {
      const a = rnd() * TAU,
        r = rnd() * 0.71,
        h = 0.29 + rnd() * 0.52
      const dir = V(Math.cos(a), 0, Math.sin(a)),
        u = V(dir.z, 0, -dir.x)
      const root = dir.clone().multiplyScalar(r).setY(-0.084),
        tip = root.clone().addScaledVector(dir, 0.19).setY(h)
      const k = vertex(name === 'reed' ? 11 : 8, root, 0.48, 0.03, 0.36)
      vertex(name === 'reed' ? 11 : 8, root.clone().addScaledVector(u, 0.061), 0.52, 0.03, 0.36)
      vertex(name === 'reed' ? 11 : 8, tip, 0.49, 0.73, 1.21, 0.1)
      index.push(k, k + 1, k + 2)
    }
  }
  const g = new T.BufferGeometry()
  if (tips.length) g.userData.tips = tips
  const herb = ['grass', 'reed', 'aster', 'yellow', 'bush', 'fern', 'shroom'].includes(name)
  g.setAttribute('soft', new T.Float32BufferAttribute(new Float32Array(wind.length).fill(+herb), 1))
  for (const [id, arr, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['wind', wind, 1],
    ['color', rgb, 3],
  ])
    g.setAttribute(id, new T.Float32BufferAttribute(arr, n))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
