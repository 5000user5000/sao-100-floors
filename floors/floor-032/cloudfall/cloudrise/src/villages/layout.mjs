// AI 協作，未人工審閱。設計以聚落中心為原點，方向向量指向正面。
// 街段採 world-kit 放樣種子。扣去路權、工場與保留地之後，再沿支巷增補屋址。
import lots from '../../../plans/lots.json' with { type: 'json' }

const district = {
  woods: {
    hall: ['木料行', 'store', 14, 4, -1, 0],
    roofs: [0x325837, 0x245649, 0x37624a, 0x654233],
    walls: [0xb08052, 0xc09669, 0xc7aa80],
    alleys: [
      ['杉木巷', 0, -26, 28, -20, 54, 4, 28, 28, 0, 21],
      ['林果坡', 0, 31, -34, 22, -52, 6, -43, -22, -4, -38],
      ['樹梢路', 28, 28, 41, 54, 13, 62, -3, 52],
    ],
    yards: [
      ['mill', '運材吊架', -15, -2, 1, 0.07, 10, 9],
      ['trees', '山梨園', -32, -3, 0.97, 0.3, 15, 18],
      ['patch', '芥菜畦', 24, -39, 0.1, 1, 16, 13],
      ['walk', '杉林棧道', 62, -14, -0.4, 0.9, 4, 36],
      ['trees', '林苗圃', -19, 43, 0.1, -1, 19, 12],
      ['logs', '剝皮場', -17, -17, 1, 0.18, 9, 10],
      ['stove', '炭工歇腳處', 36, 3, -1, -0.4, 7, 6],
      ['trees', '杉木林', 78, -8, -1, 0.4, 14, 23],
      ['trees', '杉木林', 51, -26, -1, 0.4, 12, 16],
    ],
  },
  farm: {
    hall: ['牧人食堂', 'diner', 1, 15, -0.07, -1],
    roofs: [0x998d37, 0x71783d, 0xac6230, 0xc69b3a],
    walls: [0xffe5af, 0xf3d7a1, 0xf5e5be],
    alleys: [
      ['羊毛巷', 0, 0, 25, 9, 46, 3, 54, -31, 21, -48, 8, -47],
      ['麥田路', 25, 9, 31, 34, 3, 51, -36, 40, -49, 15],
      ['果醬道', -37, 11, -43, -18, -18, -44, 6, -35],
    ],
    yards: [
      ['wind', '金麥風車', 19, -10, -0.89, 0.46, 13, 13],
      ['pen', '羊舍', -18, -13, 0.12, 1, 23, 22],
      ['hay', '曬草坪', -34, -5, 1, 0.1, 5, 8],
      ['patch', '青麥田', 35, -28, -0.2, 1, 19, 22],
      ['patch', '黃麥田', 68, -16, -0.99, -0.2, 19, 35],
      ['patch', '燕麥田', -63, -16, 1, 0.1, 27, 31],
      ['trees', '西梨園', -14, 33, 0.2, -1, 18, 13],
      ['pen', '南牧場', 10, 68, -0.13, -1, 38, 19],
      ['hay', '麥稈堆', 45, 23, -1, 0, 7, 11],
      ['trees', '李園', -58, 40, 1, -0.2, 21, 24],
    ],
  },
  fish: {
    hall: ['漁人旅宿', 'inn', -13, 14, 0.05, -1],
    roofs: [0x2264a2, 0x24496e, 0x427eb3, 0x246b88],
    walls: [0xdfebea, 0xe8d5a6, 0xbad1d7],
    alleys: [
      ['曬網道', 0, 0, 10, -7.5, 19.2, -14.4],
      ['魚籃街', -27, 4, 0, 4, 22, 6],
      ['魚乾巷', -4, -2, -7, -16, -25, -17],
    ],
    yards: [
      ['pier', '青灣漁埠', 19.2, -14.4, 0.8, -0.6, 5, 0],
      ['net', '曬網場', 5, -13, 0.9, 0.45, 9, 4],
      ['boat', '修船坪', 10, 13, 0.18, -1, 9, 6],
      ['net', '補網棚', 17, -4, -0.4, -0.92, 7, 4],
    ],
  },
  mine: {
    yards: [
      ['ore', '北脊司秤棚', -7, -13, 0.36, 0.93, 11, 9],
      ['cart', '秘銀車軌', 14, 10, -0.55, -0.83, 11, 6],
      ['stove', '運礦歇腳處', -16, -2, 1, 0.22, 6, 6],
    ],
  },
  camp: {
    yards: [
      ['hunt', '鹿角營棚', -7, -13, 0.42, 0.9, 11, 9],
      ['stove', '林間火塘', 0, 10, 0, -1, 7, 6],
      ['tent', '巡林帳', 10, 8, -0.89, -0.48, 6, 6],
      ['tent', '獸跡採集帳', -11, 14, 0.81, -0.59, 6, 6],
    ],
  },
  saddle: {
    yards: [
      ['wool', '南鞍剪毛棚', -12, 10, 0.54, -0.84, 10, 8],
      ['hay', '備草架', -1, 17, 0.33, -0.96, 5, 5],
    ],
  },
  look: {
    yards: [
      ['view', '觀瀑茶棚', 3, 8, -0.3, -1, 7, 5],
      ['scope', '測霧臺', 10, -3, -1, 0.28, 4, 5],
    ],
  },
  lab: {
    yards: [
      ['study', '水文研究站', 9, 10, -0.6, -0.8, 10, 8],
      ['tent', '岩樣帳', -10, -9, 0.68, 0.73, 7, 7],
      ['gauge', '古水尺', -1, -12, 0.16, 1, 6, 4],
    ],
  },
}
export const point = (p, u, v) => [
  p.x + p.dz * u + p.dx * v,
  p.z - p.dx * u + p.dz * v,
]
export const hit = (p, x, z, r = 0) =>
  Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx) < p.w / 2 + r &&
  Math.abs((x - p.x) * p.dx + (z - p.z) * p.dz) < p.d / 2 + r
export function layout(ctx) {
  const roads = ctx.features.get('roads'),
    water = ctx.features.get('water'),
    rnd = ctx.rng(326190)
  const lanes = [],
    buildings = [],
    landmarks = [],
    spaces = []
  const pick = (a) => a[Math.floor(rnd() * a.length)]
  for (const [
    place,
    { hall, roofs, walls, alleys = [], yards },
  ] of Object.entries(district)) {
    const [X, Y, Z] = ctx.nodes.get(place),
      layer = place === 'lab' ? 'cave' : 'surface'
    spaces.push({
      place,
      x: X,
      y: Y,
      z: Z,
      r: hall ? 7 : 5,
      layer,
      name: lots[place].name,
    })
    for (const [type, name, u, v, a, b, w, d] of yards) {
      const l = Math.hypot(a, b),
        x = X + u,
        z = Z + v
      const p = {
        place,
        layer,
        type,
        name,
        x,
        z,
        y: layer === 'cave' ? Y : ctx.height(x, z),
        dx: a / l,
        dz: b / l,
        w,
        d,
        seed: Math.floor(rnd() * 1e6),
      }
      if (type === 'pier') {
        p.y += 0.145
        const [x, z] = point(p, 0, 21)
        spaces.push({ place, layer, name, x, z, y: p.y, r: 24 })
      }
      landmarks.push(p)
    }
    const street = (name, x, z, X, Z, width) => {
      const len = Math.hypot(X - x, Z - z)
      return {
        name,
        peak: place,
        place,
        x,
        z,
        width,
        len,
        u: (X - x) / len,
        v: (Z - z) / len,
      }
    }
    // 順著棚前或曬場的入口鋪路，在主路邊緣收口。
    if (layer === 'surface')
      for (const p of landmarks.filter((p) => p.place === place)) {
        if (place === 'woods' && p.type === 'stove') continue
        if (
          ![
            'mill',
            'ore',
            'view',
            'wool',
            'hunt',
            'cart',
            'stove',
            'tent',
            'walk',
          ].includes(p.type)
        )
          continue
        const [x, z] = point(p, 0, p.type === 'walk' ? p.d / 2 : p.d / 2 + 0.36)
        if (p.type === 'walk') {
          lanes.push(street('杉林口', x, z, X + 54, Z + 4, 1.36))
          continue
        }
        const start = p.type === 'stove' ? 2.6 : 3.3,
          dist = Math.hypot(X - x, Z - z)
        if (dist > start + 0.41)
          lanes.push(
            street(
              p.name + '小徑',
              x,
              z,
              X + ((x - X) * start) / dist,
              Z + ((z - Z) * start) / dist,
              p.type === 'tent' ? 1.08 : 1.43,
            ),
          )
      }
    if (!hall) continue
    for (const [name, ...p] of alleys)
      for (let i = 2; i < p.length; i += 2)
        lanes.push(
          street(
            name,
            X + p[i - 2],
            Z + p[i - 1],
            X + p[i],
            Z + p[i + 1],
            place === 'fish' ? 1.28 : 1.69,
          ),
        )
    function home(x, z, a, b, w, d, source, open = false) {
      const l = Math.hypot(a, b),
        dx = a / l,
        dz = b / l
      const obj = { x, z, dx, dz, w, d, place, peak: place, open, source }
      const r = Math.hypot(w, d) / 2
      if (Math.hypot(x - X, z - Z) > 90 || Math.hypot(x - X, z - Z) < r + 5)
        return false
      const heights = []
      for (const u of [-w / 2, 0, w / 2])
        for (const v of [-d / 2, 0, d / 2]) {
          const [x, z] = point(obj, u, v),
            y = ctx.height(x, z)
          heights.push(y)
          if (water.sample(x, z)?.bank || water.sample(x, z)?.depth > 0)
            return false
        }
      if (Math.max(...heights) - Math.min(...heights) > (open ? 0.65 : 0.86))
        return false
      if (place === 'fish') {
        for (const u of [-w / 2 - 0.68, 0, w / 2 + 0.68])
          for (const v of [-d / 2 - 0.68, 0, d / 2 + 0.68]) {
            if (ctx.height(...point(obj, u, v)) > Math.max(...heights) + 0.08)
              return false
          }
      }
      for (const p of buildings)
        if (Math.hypot(x - p.x, z - p.z) < p.r + r + 1.45) return false
      for (const p of landmarks) if (hit(p, x, z, r + 1.05)) return false
      if (ctx.features.get('signs').occupied(x, z, r + 1)) return false
      const nearest = roads.nearest(x, z)
      if (nearest.distance < nearest.width / 2 + r + 1.06) return false
      let streetDist = nearest.distance - nearest.width / 2
      for (const p of lanes) {
        const t = Math.min(
          p.len,
          Math.max(0, (x - p.x) * p.u + (z - p.z) * p.v),
        )
        const dist = Math.hypot(x - p.x - p.u * t, z - p.z - p.v * t) - p.width
        if (dist < Math.min(w, d) / 2 + 0.89) return false
        if (!open && dist < r + (place === 'fish' ? -0.65 : 0.25)) return false
        streetDist = Math.min(streetDist, dist)
      }
      const [sx, sz] = point(obj, 0, d / 2)
      const path = Math.max(0.4, streetDist - d / 2 + 0.2)
      const role = open
        ? hall[1]
        : place === 'woods' && rnd() < 0.55
          ? 'store'
          : rnd() < 0.16
            ? 'shop'
            : 'house'
      buildings.push({
        ...obj,
        role,
        name: open ? hall[0] : undefined,
        r,
        id: place + '-' + buildings.length,
        n: open ? 2 : rnd() < (place === 'fish' ? 0.5 : 0.23) ? 2 : 1,
        roof: pick(roofs),
        plaster: pick(walls),
        variant: Math.floor(rnd() * 1e5),
        apron: {
          ...street(
            '門前',
            sx,
            sz,
            sx + path * dx,
            sz + path * dz,
            open ? 2.2 : 1,
          ),
          apron: true,
        },
      })
      return true
    }
    const [title, , u, v, dx, dz] = hall
    if (!home(X + u, Z + v, dx, dz, 10.5, 8.2, title, true))
      throw Error('村廳位置衝突 ' + title)
    for (const p of lots[place].sites) {
      for (let i = 0; i < 5; i++) {
        if (
          home(
            p.x - p.dx * i,
            p.z - p.dz * i,
            p.dx,
            p.dz,
            Math.max(p.w, 6),
            Math.max(p.d, 5.7),
            p.id,
          )
        )
          break
      }
    }
    if (place === 'fish') {
      for (const [u, v, a, b] of [
        [-30, 14, 0, -1],
        [22, 15, -0.35, -1],
        [-25, -11, 0, 1],
        [-11, -11, 0, 1],
        [-23, -24, 0, 1],
        [-9, -25, 0.23, 1],
        [13, -23, 0.9, 0.6],
        [15, -29, 0.63, 0.8],
        [24, -6, -1, 0],
      ])
        home(X + u, Z + v, a, b, 5.86, 5.42, '漁舍')
      for (let v = -28; v < 21; v += 1.2)
        for (let u = -33; u < 25; u += 1.2)
          if (v < -4 || u < 0)
            home(X + u, Z + v, 0.08, v < 0 ? 1 : -1, 5.4, 5.1, '灣岸宅')
    }
    for (const line of lanes.filter((p) => p.place === place))
      for (const side of [-1, 1]) {
        for (let i = 4; i < line.len - 1; i += 2.8) {
          const t = line.width + 6.7 + rnd() * 1.3
          const dx = -line.v * side,
            dz = line.u * side
          if (
            home(
              line.x + line.u * i - dx * t,
              line.z + line.v * i - dz * t,
              dx,
              dz,
              6 + rnd() * 3,
              5.4 + rnd() * 2,
              line.name,
            )
          )
            i += 7
        }
      }
  }
  // 既有橋面與支路高差過大時，保留橋墩與護欄，巷尾在路肩前收口。
  // 放樣時使用原長度以避免房屋填入緩衝空地。房屋通行另以角色從路口驗證。
  for (const line of lanes) {
    const { u, v } = line
    const obstructed = (t) => {
      const x = line.x + u * t,
        z = line.z + v * t,
        h = ctx.height(x, z)
      const y = roads.floor(x, z, h, 'surface') ?? h
      return roads.blocked(x, y, z, 0.48, 'surface', 'player')
    }
    for (let i = 0; i < 2; i++) {
      let length = 0
      while (
        length < line.len - 0.8 &&
        obstructed(i ? line.len - length : length)
      )
        length += 0.15
      if (length) {
        length = Math.min(line.len - 0.8, length + 0.39)
        line.len -= length
        if (!i) {
          line.x += u * length
          line.z += v * length
        }
      }
    }
  }
  return { lanes, buildings, landmarks, spaces }
}
