// AI 協作，原版已由層主審閱。實際地表與路網優先於世界工具的設計高程。
import groves from '../../plans/groves.json' with { type: 'json' }
import { roots } from '../city/plan.mjs'
export const TAU = Math.PI * 2,
  clamp = (x) => Math.max(0, Math.min(x, 1))
const fade = (x) => x * x * (3 - 2 * x)
function hash(i, j) {
  let k = Math.imul(i, 0x7feb352d) ^ Math.imul(j, 0x9e3779b9)
  k = Math.imul(k ^ (k >>> 16), 0x846ca68b)
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296
}
export function field(x, z, s) {
  x = x / s + 71.456
  z = z / s + 36.173
  const i = Math.floor(x),
    j = Math.floor(z),
    a = fade(x - i),
    b = fade(z - j)
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) +
    (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  )
}
const key = (x, z, s = 32) => Math.floor(x / s) + Math.floor(z / s) * 1024
function mark(grid, x, z, r, p) {
  for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++)
    for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) {
      const k = i + j * 1024
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(p)
    }
}
// 洞口擴建在此加 [x,z,半徑]，一併清除樹、石、草與碰撞。
export const mouths = [[272,-1440,31],[-1290,992,25],[8,-126,29],[-128,-8,29],[-1024,756,26],[-684,-1384,26],[-2410,-1420,29],[-2538,576,29]]
const portals = 'creek shaft water north east dock hall slope ledge lab bed lake'.split(' ')
export const band = (y) => (y <= -146 ? '地底' : y < -53 ? '深林' : y < 87 ? '群峰' : y < 166 ? '雲上' : '天穹')
export function forestPlan(ctx) {
  const { height, land, features, nodes } = ctx,
    roads = features.get('roads'),
    water = features.get('water')
  const avoid = ['city', 'civic', 'villages', 'signs', 'transit'].map((id) => features.get(id))
  const civic = features.get('civic')
  const nearRoad = new Set(),
    reserves = new Map(),
    solids = new Map(),
    chunks = new Map()
  const counters = { sources: {}, species: {}, bands: {}, street: 0 }
  const trees = [],
    rocks = [],
    wood = []
  for (const road of ctx.roads)
    if (road.mode !== 'tunnel')
      for (let n = 1; n < road.points.length; n++) {
        const [x, , z] = road.points[n - 1],
          [X, , Z] = road.points[n]
        const count = Math.ceil(Math.hypot(X - x, Z - z) / 20)
        for (let a = 0; a <= count; a++) {
          const k = key(x + ((X - x) * a) / count, z + ((Z - z) * a) / count)
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) nearRoad.add(k + i + j * 1024)
        }
      }
  const keep = (x, z, r) => mark(reserves, x, z, r + 9, { x, z, r })
  for (const b of roots) keep(b.x, b.z, b.r)
  for (const [id, [x, , z]] of nodes)
    if (!id.startsWith('canal')) keep(x, z, portals.includes(id) ? (id === 'lab' ? 28 : 16) : 7)
  for (const id of ['head', 'creek', 'pool', 'lip', 'bend', 'fish', 'river']) {
    const [x, , z] = water.arrival(id)
    keep(x, z, 3.5)
  }
  for (const m of mouths) keep(...m)
  const viewLines = [
    [79.9, 1.57, 942.8],
    [1749, 31, -279],
    [167, 146, 2460],
  ].map(([x, y, z]) => {
    const dx = 2174 - x,
      dz = -871 - z
    return { x, y, z, dx, dz, q: 1 / (dx * dx + dz * dz) }
  })
  function free(x, z, r, h, y, soft = false) {
    if (
      x * x + z * z < (101 + r) ** 2 ||
      x * x + z * z > (3449 - r) ** 2 ||
      (Math.abs(x - 6.97) < (z > 911 ? 22 : 11) + r && z + r > 789 && z - r < 1009)
    )
      return false
    const k = key(x, z)
    if (reserves.get(k)?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (r + p.r) ** 2)) return false
    if (nearRoad.has(k)) {
      const road = roads.nearest(x, z)
      if (road.distance < road.width * 0.5 + 0.83 + r) return false
    }
    for (const a of avoid)
      if (a?.occupied(x, z, r)) {
        // 觀景窗前，公設的預留扇面內仍可種低草。依所有實際佔地再檢查。
        if (
          !soft ||
          a !== civic ||
          h > 0.78 ||
          civic.plots.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r) ** 2)
        )
          return false
      }
    if (h > 1)
      for (const l of viewLines) {
        const u = x - l.x,
          v = z - l.z,
          t = (u * l.dx + v * l.dz) * l.q
        if (
          t >= 0 &&
          t <= 1 &&
          (u - t * l.dx) ** 2 + (v - t * l.dz) ** 2 < (3 + 1.34 * r + 73 * t) ** 2 &&
          y + h > l.y - 2 + (-46 - l.y) * t
        )
          return false
      }
    return true
  }
  function collision(x, y, z, r, layer, kind) {
    if (layer !== 'surface') return false
    const points = solids.get(key(x, z))
    if (!points) return false
    const low = kind === 'camera' ? y - r : y,
      high = y + (kind === 'camera' ? r : 1.74)
    for (const p of points) {
      if (low > p.top || high < p.y - p.r || Math.abs(x - p.x) > p.r + r + p.axis) continue
      const a = x - p.x,
        b = z - p.z,
        s = p.axis ? Math.min(p.axis, Math.max(-p.axis, p.c * a + p.s * b)) : 0
      if ((a - s * p.c) ** 2 + (b - s * p.s) ** 2 < (p.r + r) ** 2) return true
    }
    return false
  }
  function register(p, dest) {
    const k = key(p.x, p.z, 64)
    if (!chunks.has(k)) chunks.set(k, [])
    chunks.get(k).push(p)
    mark(solids, p.x, p.z, p.r + p.axis + 6, p)
    dest.push(p)
    counters.species[p.type] = (counters.species[p.type] ?? 0) + 1
    if (dest === trees) {
      const b = band(p.y)
      counters.bands[b] = (counters.bands[b] ?? 0) + 1
      if (p.source === 'street') counters.street++
    }
  }
  function slope(x, z) {
    const a = height(x + 1, z) - height(x - 1, z),
      b = height(x, z + 1) - height(x, z - 1)
    return Math.sqrt(a * a + b * b) * 0.5
  }
  function biome(x, y, z) {
    const wet = clamp(0.21 - y * 0.0028 + field(z, -x, 151) * 0.54 + (land(x, z) & 16 ? 0.32 : 0))
    const patch = 0.47 * field(x, z, 218) + 0.31 * field(-z, x, 53) + 0.22 * field(x, z, 16)
    const shade = clamp((patch - 0.632 + 0.31 * wet) * 4.1) * clamp((172 - y) / 90) * clamp((y + 149) / 25)
    return { wet, patch, shade }
  }
  function tryPlant(rnd, x, z, source = '', hint = 0) {
    const y = height(x, z)
    if (x * x + z * z > 3447 ** 2 || (y < -145 && rnd() > 0.3)) return
    const { wet, shade } = biome(x, y, z),
      street = source === 'street'
    let type = ''
    if (source === 'scree') type = 'rock'
    if (!type && !street && rnd() > (source ? 0.24 + 0.74 * shade : 0.008 + 0.82 * shade)) {
      if ((source && source !== 'alpine') || rnd() > 0.024 + clamp((y - 90) / 90) * 0.13) return
      type = 'rock'
    }
    const incline = slope(x, z),
      sample = water.sample(x, z)
    if (sample || incline > 1.08) return
    const a = rnd() * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      variety = rnd()
    if (type || incline > 0.735 || y > 164 || y < -145 || (!street && rnd() < 0.062)) {
      if (street) return
      type = 'rock'
      if (source !== 'scree' && incline < 0.27 && y < 98 && y > -140 && shade > 0.3)
        type = rnd() < 0.6 ? 'stump' : 'log'
    } else {
      type = street
        ? 'elm'
        : rnd() < clamp(0.14 + (y - 40) * 0.008 + (field(z, x, 120) - 0.5) * 0.85)
          ? 'fir'
          : wet > 0.59 && rnd() < 0.67
            ? 'cedar'
            : 'elm'
    }
    const tree = type === 'elm' || type === 'fir' || type === 'cedar'
    const h = tree
      ? street
        ? 5.8 + 4 * rnd()
        : (7 + 11 * wet + 5 * shade) * (variety * 0.61 + 0.59) * (hint ? 0.75 + 0.045 * hint : 1)
      : type === 'rock'
        ? hint && source === 'scree'
          ? hint
          : 0.45 + rnd() ** 2 * (incline + 1.52 + (y > 153 ? 2.8 : 0))
        : type === 'log'
          ? 0.56
          : 0.65 + rnd() * 0.55
    const r = tree ? h * 0.029 : type === 'rock' ? h * 0.84 : type === 'log' ? 0.31 : 0.45
    const axis = type === 'log' ? 2.05 : 0
    const extent = tree ? Math.min(7.9, h * (type === 'fir' ? 0.21 : 0.345)) : r + axis
    if (!free(x, z, extent, h * 1.15, y)) return
    const gap = tree ? Math.max(3.2, h * 0.228) : extent
    if (solids.get(key(x, z))?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + p.axis + gap) ** 2)) return
    if (axis && Math.max(...[-axis, axis].map((d) => Math.abs(height(x + c * d, z + s * d) - y))) > 0.15) return
    const p = {
      type,
      x,
      y,
      z,
      c,
      s,
      axis,
      h,
      r,
      wet,
      shade,
      source,
      top: y + (tree ? h * 0.65 : h),
      tint: rnd(),
      stretch: 0.73 + rnd() * 0.41,
    }
    if (type === 'rock') p.top = y + h * (0.56 + 0.44 * p.tint) * 1.04
    register(p, tree ? trees : type === 'rock' ? rocks : wood)
    return true
  }
  // 道路沿溪谷進入低層。路外老林用多年生大喬木、次冠層與幼樹混成。
  const glades = [
    ['L019', 0.52, -31],
    ['L031', 0.47, 34],
    ['L030', 0.38, 48],
    ['L046', 0.081, 45],
  ].map(([id, f, d]) => {
    const a = ctx.roads.find((l) => l.id === id).points,
      n = Math.round(a.length * f),
      [x, , z] = a[n]
    const u = a[n + 1][0] - x,
      v = a[n + 1][2] - z,
      b = d / Math.hypot(u, v)
    return { id, x: x - b * v, z: z + b * u }
  })
  const grove = ctx.rng(7372)
  for (const g of glades) {
    for (let j = 0; j < 2350; j++) {
      const giant = j < 86,
        a = grove() * TAU,
        d = Math.sqrt(grove()) * 123
      const x = g.x + Math.cos(a) * d,
        z = g.z + Math.sin(a) * d,
        y = height(x, z)
      if (y > -69 || y < -143 || slope(x, z) > (giant ? 0.36 : 0.63) || water.sample(x, z)) continue
      const { wet, shade } = biome(x, y, z)
      if (14 + field(x, z, 31) * 138 < d) continue
      const h = giant ? 31 + grove() * 14 : 6 + grove() ** 1.4 * 15,
        r = h * (giant ? 0.045 : 0.029)
      if (!free(x, z, h * 0.37, h * 1.14, y) || occupied(x, z, giant ? 14 : 4.2)) continue
      const bearing = grove() * TAU,
        type = giant ? 'ancient' : grove() < 0.57 ? 'cedar' : 'elm'
      register(
        {
          type,
          x,
          y,
          z,
          r,
          h,
          c: Math.cos(bearing),
          s: Math.sin(bearing),
          wet,
          shade,
          axis: 0,
          source: g.id,
          top: y + h * 0.69,
          tint: grove() * 0.71,
          stretch: 0.88 + grove() * 0.25,
        },
        trees,
      )
    }
  }
  function occupied(x, z, r) {
    for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++)
      for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++)
        if (solids.get(i + 1024 * j)?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + r) ** 2)) return true
    return false
  }
  for (const zone of groves) {
    const { key: id } = zone
    if (zone.layer !== 'surface') continue
    const rnd = ctx.rng(3299 + zone.trees.length)
    counters.sources[id] = 0
    for (const [x, z, h] of zone.trees) if (tryPlant(rnd, x, z, id, h)) counters.sources[id]++
  }
  const urban = ctx.rng(320721)
  for (const name of ['city', 'villages']) {
    for (const l of features.get(name).lanes)
      for (let d = urban() * 5; d < l.len; d += 3 + urban() * 6) {
        for (const side of [-1, 1]) {
          const w = side * (l.width + 3 + urban() * 10)
          tryPlant(urban, l.x + d * l.u + w * l.v, l.z + d * l.v - w * l.u, 'street')
        }
      }
  }
  // 山城的廣場外栽遮蔭樹，保留人行面和視線。
  for (const p of civic.sites)
    for (let i = 0; i < 43; i++) {
      const a = TAU * urban(),
        r = p.r + 3 + urban() * 19
      tryPlant(urban, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 'street')
    }
  for (let i = -54; i < 54; i++)
    for (let j = -54; j < 54; j++) {
      if ((i + 0.5) ** 2 + (j + 0.5) ** 2 > 55 ** 2) continue
      const rnd = ctx.rng(3096 + i + j * 359)
      for (let n = 0; n < 100; n++) tryPlant(rnd, (i + rnd()) * 64, (j + rnd()) * 64)
    }
  // 風蝕脊線向背風側跌落成石帶，近地不向坡下伸出浮石。
  const wind = ctx.rng(70419)
  for (const p of rocks.slice()) {
    if (p.h < 1.55 || p.y < 110 || p.tint < 0.47) continue
    for (let j = 0; j < 12; j++) {
      const d = (wind() - 0.5) * p.h * 5,
        w = (wind() - 0.5) * 3.9
      const x = p.x + 0.91 * d - 0.41 * w,
        z = p.z + 0.41 * d + 0.91 * w
      if (Math.abs(height(x, z) - p.y) < 1.85) tryPlant(wind, x, z, 'scree', 0.33 + wind() ** 2 * p.h * 0.7)
    }
  }
  return { glades, free, biome, slope, trees, rocks, wood, solids, chunks, blocked: collision, counters }
}
