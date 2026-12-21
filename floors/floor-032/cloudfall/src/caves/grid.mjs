// AI 協作，原版已由層主審閱。單一地底高度層，與地表共用 4 m 格及 NE-SW 對角。
// 遮罩以格為單位，地坪、頂面、水面與角色腳點使用完全相同的三角片。
import { blueprint, rooms } from './plan.mjs'
export const step = 4,
  W = 961,
  N = W * 1025,
  X = -3072,
  Z = -2048
export const key = (x, z) => Math.floor((x - X) / 4) + Math.floor((z - Z) / 4) * W
export const clamp = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t
function hash(x, z) {
  let k = Math.imul(x, 0x7feb352d) ^ Math.imul(z, 0x9e3779b9)
  k = Math.imul(k ^ (k >>> 16), 0x846ca68b)
  return ((k ^ (k >>> 16)) >>> 0) / 2147483648 - 1
}
export function noise(x, z, s) {
  x /= s
  z /= s
  const i = Math.floor(x),
    j = Math.floor(z),
    a = x - i,
    b = z - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
function area(x0, z0, x1, z1, fn) {
  for (let z = Math.ceil(z0 / 4) * 4; z <= z1; z += 4)
    for (let x = Math.ceil(x0 / 4) * 4, k = key(x, z); x <= x1; x += 4, k++) fn(x, z, k)
}
function trace(points, r, fn) {
  for (let i = 1; i < points.length; i++) {
    const [a, h, b] = points[i - 1],
      [c, l, d] = points[i],
      u = c - a,
      v = d - b,
      s = 1 / (u * u + v * v)
    area(Math.min(a, c) - r, Math.min(b, d) - r, Math.max(a, c) + r, Math.max(b, d) + r, (x, z, k) => {
      const t = clamp(((x - a) * u + (z - b) * v) * s),
        dd = (x - a - t * u) ** 2 + (z - b - t * v) ** 2
      if (dd <= r * r) fn(k, Math.sqrt(dd), mix(h, l, t), x, z)
    })
  }
}
function relax(y, grade) {
  const rise = grade * 4,
    diag = rise * Math.SQRT2
  for (let k = W + 1; k < N - W - 1; k++)
    y[k] = Math.min(y[k], y[k - W] + rise, y[k - 1] + rise, y[k - W - 1] + diag, y[k - W + 1] + diag)
  for (let k = N - W - 2; k > W; k--)
    y[k] = Math.min(y[k], y[k + W] + rise, y[k + 1] + rise, y[k + W + 1] + diag, y[k + W - 1] + diag)
}
// 水道用原有河心與湖岸的實測水位播種。依 4 m 格上的八向距離推到自然乾岸；
// 洞內原有主路保留乾地。只接受沿 NE–SW 三角網由原濕地可達的連片水域。
export function finishWater({ cells, y, dist, level }) {
  const pressure = new Float32Array(N).fill(999)
  const limit = new Float32Array(N).fill(999)
  const queue = new Int32Array(N),
    live = new Uint8Array(N)
  // 橋下的河床在最後一次鑿槽後才確定。橋面有自己的通行層，水道可從下方穿過。
  for (let k = 0; k < N; k++) {
    if (!cells[k]) continue
    if (level[k] > y[k]) pressure[k] = -level[k]
    if (dist[k] <= 7) {
      const x = X + (k % W) * 4,
        z = Z + Math.floor(k / W) * 4
      if (Math.abs(x + 1120) > 35 || Math.abs(z + 50) > 15) limit[k] = y[k] - 0.15
    }
  }
  relax(pressure, 0.075)
  relax(limit, 0.06)
  let take = 0,
    put = 0
  function fill(k) {
    if (live[k] || level[k] <= y[k]) return
    live[k] = 1
    queue[put++] = k
  }
  for (let k = 0; k < N; k++) {
    const seed = cells[k] && level[k] > y[k]
    level[k] = Math.min(-pressure[k], limit[k])
    if (seed) fill(k)
  }
  // 每個有效格有四個頂點。只沿實際存在的三角形邊走，包括岩壁上的末排頂點。
  while (take < put) {
    const k = queue[take++]
    if (cells[k] || cells[k - W]) fill(k + 1)
    if (cells[k - 1] || cells[k - W - 1]) fill(k - 1)
    if (cells[k] || cells[k - 1]) fill(k + W)
    if (cells[k - W] || cells[k - W - 1]) fill(k - W)
    if (cells[k - 1]) fill(k + W - 1)
    if (cells[k - W]) fill(k + 1 - W)
  }
  // 未與河道相連的低地保持乾燥，不讓水淹過分水嶺。
  for (let k = 0; k < N; k++) if (!live[k] && level[k] > y[k]) level[k] = -512
}
export function survey(ctx, deferWater = false) {
  const b = blueprint(ctx),
    { paths, gates, rivers, nodes } = b
  const field = (v = 0) => new Float32Array(N).fill(v)
  const y = field(),
    top = field(),
    level = field(-512),
    dist = field(260),
    room = field(-1e4),
    vault = field(),
    channel = field(999)
  const cap = field(),
    cells = new Uint8Array(N),
    lips = new Uint8Array(N),
    slots = new Uint8Array(N)
  for (const [id, name, x, z, rx, rz, h] of rooms) {
    area(x - rx * 1.18, z - rz * 1.18, x + rx * 1.18, z + rz * 1.18, (a, c, k) => {
      const q = 1 - Math.sqrt(((a - x) / rx) ** 2 + ((c - z) / rz) ** 2)
      room[k] = Math.max(room[k], q * Math.min(rx, rz))
      vault[k] = Math.max(vault[k], h * Math.sqrt(clamp(q * 1.8)))
    })
  }
  for (const { points } of paths.values())
    trace(points, 200, (k, d, h) => {
      if (d < dist[k]) {
        dist[k] = d
        y[k] = h
      }
    })
  for (const [, , points] of rivers)
    trace(points, 40, (k, d, h) => {
      if (d < channel[k]) {
        channel[k] = d
        level[k] = h
      }
    })
  // 舊埠在實際湖西岸，湖面 -165。中央露天盆地留作地層窗，河向東北灌入深潭。
  const [lab, , lz] = nodes.get('lab')
  area(X, Z, X + (W - 1) * 4, Z + (N / W - 1) * 4, (x, z, k) => {
    const d = dist[k],
      s = ctx.height(x, z)
    cap[k] = s - 11
    if ((room[k] < -90 && d > 92) || Math.hypot(x, z) > 3436 || z < Z + 24 || x < X + 24 || x > 720) {
      y[k] = 999
      return
    }
    const wave = noise(x, z, 119),
      vein = noise(x, z, 52),
      chip = noise(x, z, 13)
    const mask = room[k] + wave * 59 + vein * 26 + chip * 7
    let width = 44 + 22 * wave + 9 * vein + 3 * chip
    if (x > -420 && z > -394) width *= 0.52
    const rim = Math.max(mask, width - d)
    if ((rim < 0 && d > 12) || (d > 68 && noise(x + 0.56 * z, z, 77) + noise(x, z, 28) * 0.29 > 0.786)) {
      y[k] = 999
      return
    }
    cells[k] = 1
    const rough = clamp((d - 7) / 44)
    const base = -147 + Math.max(0, x + 1080) * 0.018 + Math.max(0, -z - 750) * 0.037
    let h = mix(y[k], base, clamp((d - 38) / 146)) + (23 * wave + 8 * vein + 1.25 * chip) * rough
    const lake = (Math.hypot((x + 503) / 121, (z + 530) / 134) - 1) * 121 + 6 * vein + 3 * chip
    const shore = channel[k] - 10 - 4 * vein
    if (lake < 28 && (lake < shore || lake < 0)) {
      channel[k] = lake + 10
      level[k] = -165
    }
    if (level[k] > -500) {
      const off = Math.max(Math.min(lake, shore), 14 - d)
      h = mix(h, level[k] + Math.max(-9, 0.37 * off), clamp((19 - off) / 15))
      if (d < 10) h = Math.max(h, level[k] + 0.8)
    }
    const labR = Math.hypot(x - lab, z - lz)
    if (labR < 54) h = mix(-156, h, clamp((labR - 33) / 21))
    y[k] = h
    vault[k] =
      (10 + vault[k] * (0.81 + 0.31 * wave + 0.22 * vein) + 7 * vein + 3 * chip + 13 * clamp(rim / 68)) *
      clamp(0.2 + rim / 27)
  })
  // 先從表面向下限制淨空，再用雙向距離變換約束突降與分水嶺，保留道路可行坡度。
  relax(cap, 0.44)
  for (let k = 0; k < N; k++) if (cells[k]) y[k] = Math.min(y[k], cap[k])
  relax(y, 0.45)
  // 離路的高差往外逐步釋放，避免上方山脊或接近外緣的高度拉低入口。
  for (const { x: a, z: b, u, v, len, h, id } of gates) {
    const slope = id === 'adit' ? 0.46 : id === 'mist' ? 0.48 : id === 'silt' ? 0.09 : id === 'reed' ? 0.13 : 0.294
    area(a - 180, b - 180, a + 180, b + 180, (x, z, k) => {
      const t = (x - a) * u + (z - b) * v,
        l = (x - a) * v - (z - b) * u
      const drop = Math.max(0, t - len - 6) * (0.64 - slope) + Math.max(0, Math.abs(l) - 9) * 0.48
      if (t >= 0 && cells[k]) y[k] = Math.min(cap[k], Math.max(y[k], h - slope * t - drop))
    })
  }
  for (let k = 0; k < N; k++) if (cells[k]) top[k] = Math.min(cap[k] + 9, y[k] + Math.max(6, vault[k]))
  // 露天槽四周不和其他洞室相交。開口斷面完全吻合地表格，內側沿主軸下降。
  for (let i = 0; i < gates.length; i++) {
    const { x: a, z: b, u, v, len, h, id } = gates[i]
    const grade = id === 'adit' ? 0.46 : id === 'mist' ? 0.48 : id === 'silt' ? 0.09 : id === 'reed' ? 0.13 : 0.294
    area(a - 80, b - 80, a + 80, b + 80, (x, z, k) => {
      const t = (x - a) * u + (z - b) * v,
        l = (x - a) * v - (z - b) * u
      const s = t + 2 * (u + v),
        p = Math.abs(l + 2 * (v - u))
      if (s >= -24 && s < len + 12 && p <= 26) {
        cells[k] = s >= 0 && p < 8 ? (s < len ? 2 : 1) : 0
        lips[k] = i + 1
      }
      if (t < 0 || t > len + 40 || Math.abs(l) > 16) return
      const f = clamp((t - len - 8) / 32),
        surface = ctx.height(x, z)
      const base = mix(surface, h, clamp(t / 12)) - grade * t
      y[k] = mix(Math.min(base, t >= len ? surface - 7 : surface), y[k], f)
      top[k] = Math.min(surface - 0.5, y[k] + mix(7.4 - 0.027 * l * l, Math.max(6, top[k] - y[k]), f))
      if (t <= len) {
        slots[k] = i + 1
        level[k] = -512
      }
    })
  }
  // 以洞口向內的坡度上限修平兩面匯合處。外緣不得把無效格的高度帶入洞內。
  const high = field(999)
  for (let k = 0; k < N; k++) if (cells[k] || slots[k]) high[k] = -y[k]
  relax(high, 0.535)
  for (let k = 0; k < N; k++)
    if (cells[k] && !slots[k] && y[k] < -high[k]) {
      y[k] = Math.min(-high[k], ctx.height(X + (k % W) * 4, Z + Math.floor(k / W) * 4) - 5.9)
      top[k] = Math.max(top[k], y[k] + 5.2)
    }
  // 這份初始河床遮罩只用於穩定舊有岩柱、岩棚的放樣種子和決定濕格。
  for (let k = 0; k < N; k++)
    if (level[k] > -500 && cells[k]) {
      const x = X + (k % W) * 4,
        z = Z + Math.floor(k / W) * 4
      if (Math.hypot((x + 503) / 121, (z + 530) / 134) < 1.26) level[k] = -165
    }
  // 舊版的乾格只參與地貌種子，不作水面頂點。最終水位在橋下鑿槽後由 finishWater 求出。
  const bank = level.slice()
  for (let k = 0; k < N; k++)
    if (cells[k]) {
      const x = X + (k % W) * 4,
        z = Z + Math.floor(k / W) * 4
      if (Math.hypot((x + 503) / 121, (z + 530) / 134) < 1.49) level[k] = -165
      else if (level[k] < -500) {
        for (const d of [1, -1, W, -W, W + 1, -W - 1, W - 1, -W + 1])
          if (bank[k + d] > -500) {
            level[k] = Math.min(y[k] - 0.02, bank[k + d])
            break
          }
      }
      level[k] = Math.min(level[k], top[k] - 0.08)
    }
  // 只將有效頂點組成三角面。垂直接縫沿邊界封閉，由洞口另行接到地表。
  for (let k = 0; k < N; k++)
    if (cells[k]) {
      for (const d of [0, 1, W, W + 1])
        if (top[k + d] === 0 || (y[k + d] + 4.5 > top[k + d] && cells[k] !== 2)) {
          cells[k] = 0
          break
        }
    }
  function sample(x, z) {
    if (x < X || z < Z || x >= X + 4 * (W - 1) || z >= Z + 4 * (N / W - 1)) return null
    const k = key(x, z),
      cell = cells[k]
    if (!cell) return null
    const u = ((x - X) / 4) % 1,
      v = ((z - Z) / 4) % 1,
      flip = u + v > 1
    const a = flip ? k + W + 1 : k,
      c = k + 1,
      e = k + W,
      wa = flip ? u + v - 1 : 1 - u - v,
      wc = flip ? 1 - v : u,
      we = flip ? 1 - u : v
    const at = (f) => f[a] * wa + f[c] * wc + f[e] * we
    const floor = at(y),
      stream = at(level)
    return {
      y: floor,
      water: stream > floor ? Math.min(stream, at(top)) : null,
      ceiling: cell === 2 ? Infinity : at(top),
      clearance: at(dist) - 6.5,
      k,
      grade: Math.hypot(y[c] - y[a], y[e] - y[a]) / 4,
    }
  }
  const result = { ...b, y, top, level, dist, cells, lips, slots, sample }
  if (!deferWater) finishWater(result)
  return result
}
