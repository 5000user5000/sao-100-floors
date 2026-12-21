// AI 協作，未人工審閱。以公尺製作各類採集物，+Z 朝操作位置。沿用既有頂點色網格工具。
import { form } from '../wildlife/form.mjs'
const tau = Math.PI * 2
const bark = 0x694027,
  clay = 0xa65a38,
  wax = 0xf9d57a,
  flax = 0xd7ad64,
  ink = 0x293939
const stone = 0x58647a
const bunch = (count, r, y, fn) => {
  for (let i = 0; i < count; i++)
    fn(Math.sin((i * tau) / count) * r, y, Math.cos((i * tau) / count) * r, i)
}
// 同一實物的構件合成一次 draw，不用外部紋理或額外光源。
export function buildSample(site) {
  const { tube, oval, tip, finish } = form()
  function pot(c, x, z, profile, n = 12) {
    tube(
      c,
      profile.map(([h, r, t = c]) => [x, h, z, r, r, t]),
      n,
    )
  }
  function band(c, x, y, z, r, w, n = 12) {
    pot(
      c,
      x,
      z,
      [
        [y - w, r - 0.008],
        [y - w * 0.6, r],
        [y + w * 0.6, r],
        [y + w, r - 0.008],
      ],
      n,
    )
  }
  function basket() {
    pot(
      0x996337,
      0,
      0,
      [
        [0, 0],
        [0.005, 0.218],
        [0.24, 0.309],
        [0.26, 0.29],
        [0.19, 0.253],
        [0.18, 0],
      ],
      18,
    )
    for (let i = 0; i < 8; i++)
      band(
        i % 2 ? 0xc69250 : 0xaa7941,
        0,
        0.031 + 0.03 * i,
        0,
        0.24 + i * 0.011,
        0.011,
        18,
      )
    bunch(12, 0.232, 0.012, (x, y, z) =>
      tube(
        flax,
        [
          [x, y, z, 0.012],
          [x * 1.345, 0.25, z * 1.345, 0.011],
        ],
        5,
      ),
    )
    band(0xe8bd78, 0, 0.254, 0, 0.325, 0.019, 18)
  }
  function stoppered(x, z, s, c, lid) {
    const levels = [
      [0, 0],
      [0.01, 0.139],
      [0.065, 0.172],
      [0.254, 0.168],
      [0.293, 0.146],
      [0.32, 0.07],
      [0.38, 0.075],
      [0.38, 0],
    ]
    pot(
      c,
      x,
      z,
      levels.map(([h, r]) => [h * s, r * s]),
    )
    band(lid, x, 0.372 * s, z, 0.09 * s, 0.021 * s)
    pot(
      bark,
      x,
      z,
      [
        [0.38, 0.067],
        [0.421, 0.074],
        [0.428, 0],
      ].map(([h, r]) => [h * s, r * s]),
    )
    band(lid, x, 0.23 * s, z, 0.177 * s, 0.014 * s)
    // 以紙籤、包繩與封蠟標記樣本。
    tube(
      0xf1e0ba,
      [
        [x - 0.056 * s, 0.13 * s, z + 0.16 * s, 0],
        [x - 0.05 * s, 0.13 * s, z + 0.16 * s, 0.06 * s, 0.009 * s],
        [x + 0.05 * s, 0.13 * s, z + 0.16 * s, 0.06 * s, 0.009 * s],
        [x + 0.056 * s, 0.13 * s, z + 0.16 * s, 0],
      ],
      4,
    )
    oval(lid, x, 0.13 * s, z + 0.174 * s, 0.021 * s, 0.023 * s, 0.005, 6)
  }
  function sprig(x, z, height, index, blossom) {
    const dx = x * 1.19 + 0.05 * Math.sin(index * 9),
      dz = z * 1.23
    tube(
      0x4e7338,
      [
        [x, 0, z, 0.012],
        [x, height * 0.48, z, 0.01],
        [dx, height, dz, 0.006],
      ],
      5,
    )
    for (let i = 0; i < 5; i++) {
      const a = 2.4 * i + index,
        b = height * (0.16 + i * 0.135),
        l = 0.145 - i * 0.012
      const u = x + (dx - x) * i * 0.11,
        v = z + (dz - z) * i * 0.11
      tube(
        i % 2 ? 0x80b544 : 0x44936a,
        [
          [u, b, v, 0],
          [
            u + Math.sin(a) * l * 0.52,
            b + 0.027,
            v + Math.cos(a) * l * 0.52,
            0.034,
            0.026,
          ],
          [u + Math.sin(a) * l, b + 0.075, v + Math.cos(a) * l, 0],
        ],
        5,
      )
    }
    if (blossom) {
      const c = [0xf4759a, 0xffe8d4, 0xe64c7d, 0xffacbd][index % 4]
      bunch(6, 0.057, height, (u, y, v) =>
        oval(c, dx + u, y + 0.035, dz + v, 0.049, 0.037, 0.044, 5),
      )
      oval(0xffc451, dx, height + 0.067, dz, 0.042, 0.032, 0.04, 6)
    } else {
      for (let i = 0; i < 4; i++)
        oval(
          i % 2 ? 0xa9a0ff : 0xe2bdff,
          dx + 0.018 * Math.sin(i * 3),
          height - 0.04 + i * 0.029,
          dz,
          0.035 - i * 0.004,
          0.028,
          0.021,
          6,
        )
    }
  }
  function timber(x, y, z, r, length, slope, c) {
    // 中軸端點與端面分開 2 mm，避免首圈切線為零、木身退化。
    tube(
      c,
      [
        [x - length - 0.002, y - slope, z, 0],
        [x - length, y - slope, z, r, r, flax],
        [x - length + 0.017, y - slope, z, r * 1.06],
        [x + 0.04, y + 0.012, z + 0.013, r],
        [x + length - 0.02, y + slope, z, r * 0.85],
        [x + length, y + slope, z, r * 0.84, r * 0.84, flax],
        [x + length + 0.002, y + slope, z, 0, 0, bark],
      ],
      9,
    )
  }
  switch (site.kind) {
    case 'wood':
      if (site.action === '挑取邊料') {
        // 木場整捆短料，讓繩結和切口露出地被。
        for (let i = 0; i < 5; i++) {
          const count = i % 2 ? 2 : 3
          for (let j = 0; j < count; j++)
            timber(
              0,
              0.09 + i * 0.156,
              (j - (count - 1) * 0.5) * 0.186,
              0.09,
              0.33 + 0.012 * Math.cos(i + j),
              0.006,
              i % 2 ? bark : 0x985132,
            )
        }
        for (const x of [-0.215, 0.205])
          tube(
            flax,
            [
              [x, 0.03, -0.255, 0.017],
              [x, 0.754, -0.255, 0.018],
              [x, 0.812, -0.17, 0.018],
              [x, 0.812, 0.18, 0.018],
              [x, 0.753, 0.26, 0.017],
              [x, 0.02, 0.25, 0.017],
            ],
            6,
          )
      } else {
        // 交錯疊放的落枝，末端保留分岔。
        for (let i = 0; i < 9; i++) {
          const k = i % 2 ? 1 : -1
          timber(
            0.025 * Math.cos(i * 2),
            0.068 + 0.067 * i,
            0.114 * Math.cos(i * 2.8),
            0.059,
            0.331 - 0.005 * i,
            k * 0.01 * i,
            i % 2 ? bark : 0xa56838,
          )
        }
        tip(0xb26236, [0.024, 0.597, -0.101], [0.225, 0.788, -0.075], 0.047)
        tip(bark, [-0.23, 0.599, -0.078], [-0.311, 0.747, -0.018], 0.036)
      }
      break
    case 'ore':
    case 'stone':
    case 'resin': {
      const resin = site.kind === 'resin',
        ore = site.kind === 'ore'
      if (resin) timber(0, 0.1, -0.095, 0.1, 0.349, 0.012, bark)
      bunch(7, 0.189, 0.098, (x, y, z, i) => {
        const h = 0.064 + 0.063 * (1 + Math.sin(i * 5))
        oval(
          resin ? 0x855125 : i % 2 ? stone : 0x799095,
          x,
          h * 0.78,
          z,
          0.135,
          h,
          0.146,
          5,
        )
      })
      if (ore || resin) {
        const light = resin ? 0xffe47d : 0xb8fff7,
          c = resin ? 0xff960e : 0x4fa4b9
        bunch(7, 0.124, 0.112, (x, y, z, i) => {
          const h = 0.32 + 0.107 * Math.cos(5 * i)
          tube(
            c,
            [
              [x, y, z, 0.069],
              [x * 1.4, h, z * 1.33, 0.076, 0.068, c],
              [x * 1.6, h + 0.068, z * 1.43, 0.05, 0.047, light],
              [x * 1.7, h + 0.108, z * 1.48, 0, 0, light],
            ],
            resin ? 7 : 5,
          )
        })
      } else {
        for (let i = 0; i < 5; i++)
          oval(
            i % 2 ? 0xb6c7bd : 0x8698a2,
            -0.041 * Math.cos(i),
            0.16 + i * 0.064,
            0,
            0.27 - 0.017 * i,
            0.06,
            0.17 - 0.015 * i,
            7,
          )
      }
      break
    }
    case 'herb':
    case 'bloom': {
      const flower = site.kind === 'bloom',
        stall = site.plan === 'bloom-stall'
      if (stall) basket()
      bunch(7, stall ? 0.16 : 0.212, 0, (x, y, z, i) =>
        sprig(x, z, (stall ? 0.58 : 0.38) + 0.126 * Math.cos(i * 2), i, flower),
      )
      sprig(0, 0, stall ? 0.73 : 0.62, 7, flower)
      break
    }
    case 'fruit':
      basket()
      for (let i = 0; i < 3; i++)
        bunch(
          [8, 5, 1][i],
          [0.216, 0.144, 0][i],
          0.25 + 0.116 * i,
          (x, y, z, j) => {
            const skin = [0xe6bb4d, 0xf7cc48, 0xbab94c][(i + j) % 3]
            pot(
              skin,
              x,
              z,
              [
                [y - 0.066, 0],
                [y - 0.055, 0.065],
                [y, 0.084],
                [y + 0.074, 0.047],
                [y + 0.107, 0.037],
                [y + 0.12, 0],
              ],
              9,
            )
            tip(bark, [x, y + 0.095, z], [x - 0.024, y + 0.175, z], 0.008)
            tip(
              0x51884a,
              [x, y + 0.125, z],
              [x + 0.078, y + 0.153, z + 0.012],
              0.021,
              0.009,
            )
          },
        )
      break
    case 'fungus':
      bunch(7, 0.214, 0, (x, y, z, i) => {
        const h =
            (site.layer === 'cave' ? 0.19 : 0.475) + 0.094 * Math.cos(i * 7.64),
          r = 0.099 + 0.028 * Math.cos(i * 7.64)
        const cap = site.layer === 'cave' ? 0xffefd6 : 0xb65032
        pot(
          0xfaddaa,
          x,
          z,
          [
            [0, 0.069],
            [h * 0.61, 0.039],
            [h, 0.048],
            [h + 0.01, r, 0xddb190],
            [h + 0.026, r, cap],
            [h + 0.083, r * 0.64, cap],
            [h + 0.096, 0, cap],
          ],
          10,
        )
      })
      break
    case 'fish':
      // 乾岸垂釣，浮標與兩道水紋置於真實水位。
      for (const r of [0.29, 0.48]) {
        const ring = []
        for (let i = 0; i <= 30; i++)
          ring.push([
            Math.cos((tau * i) / 30) * r,
            0.024,
            Math.sin((tau * i) / 30) * r,
            0.011,
          ])
        tube(0xc6ebe0, ring, 4)
      }
      pot(0xe55637, 0, 0, [
        [0, 0.102],
        [0.061, 0.122],
        [0.14, 0.109],
        [0.16, 0.101, 0xffe9ae],
        [0.225, 0.043, 0xffe9ae],
        [0.24, 0.024],
        [0.43, 0.016],
        [0.44, 0],
      ])
      oval(wax, 0, 0.447, 0, 0.041, 0.046, 0.04, 7)
      break
    case 'honey':
      stoppered(-0.117, -0.094, 1.14, 0xc97716, 0xffcf4d)
      stoppered(0.134, 0.13, 0.79, 0xf9a62b, 0xf5d786)
      break
    case 'fiber':
      basket()
      if (site.plan === 'fiber-net') {
        for (let i = 0; i < 7; i++)
          band(
            i % 2 ? 0x568c8c : 0xb0cdc2,
            0.043 * Math.cos(i * 3),
            0.24 + i * 0.041,
            0,
            0.248 - i * 0.009,
            0.025,
            16,
          )
      } else {
        for (let i = 0; i < 18; i++)
          oval(
            i % 2 ? 0xf5ead4 : 0xe2cfaf,
            0.207 * Math.cos(i * 2.4),
            0.27 + 0.139 * Math.sin(i * 2),
            0.174 * Math.sin(i * 2.4),
            0.125,
            0.114,
            0.119,
            7,
          )
        oval(0xf6efdc, 0.045, 0.451, 0.031, 0.16, 0.137, 0.141, 8)
      }
      break
    case 'local':
      stoppered(-0.138, 0.05, 1.27, 0x3baab5, 0xbddeef)
      stoppered(0.147, -0.035, 0.78, 0x70d3d7, 0xd7eff2)
      break
    default:
      throw Error('尚未定義採集物 ' + site.kind)
  }
  const g = finish({ id: site.id, sizeM: 1, dimension: '公尺' }, 1, 1)
  const p = g.attributes.position
  let radius = 0
  for (let i = 0; i < p.count; i++)
    radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i)))
  const scale = Math.min(
    (site.radius * 0.96) / radius,
    0.92 / g.boundingBox.max.y,
    1.15,
  )
  g.scale(scale, scale, scale)
  g.userData.radius = radius * scale
  g.userData.xyzM = g.boundingBox.getSize(g.boundingBox.max.clone()).toArray()
  return g
}
