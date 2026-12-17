// AI 協作，未人工審閱。每座工棚使用自己的正面、地面與碰撞座標。
import {
  OAK,
  BRASS,
  STONE,
  PLANK,
  TILE,
  LIME,
  GLASS,
} from '../../../src/city/batch.mjs'
import { point } from './layout.mjs'
export const dark = 0x493225,
  oak = 0x8a5431,
  pine = 0xb27948,
  stone = 0x8b806e,
  iron = 0x394348,
  gold = 0xce8a37,
  linen = 0xf1d9a0,
  teal = 0x30615e,
  clay = 0xab4d2c
const tau = 2 * Math.PI
export function workshop(ctx, p, g, near) {
  const { box, beam, q } = g.local(p)
  const rnd = ctx.rng(p.seed)
  const ground = (u, v) =>
    p.layer === 'cave' ? 0 : ctx.height(...point(p, u, v)) - p.y
  function solid(x, y, z, w, h, d) {
    if (!near) p.solids.push({ x, y, z, w, h, d })
  }
  function deck(u, z, w, d, y) {
    if (!near) p.decks.push({ u, z, w, d, y: p.y + y })
  }
  function post(x, z, y, w = 0.24, color = dark, base = ground(x, z) - 0.24) {
    beam([x, base, z], [x, y, z], w, color, OAK, w, true)
    if (near) box(x, y - 0.23, z, w + 0.035, 0.087, w + 0.035, iron, BRASS)
    solid(x, (y + base) * 0.5, z, w, y - base, w)
  }
  // 半徑可變的桶身、石基、穀倉和樹冠。
  function turn(x, z, levels, color, type = OAK, n = 10, twist = 0) {
    const rim = (i, [y, r]) => [
      x + r * Math.cos((tau * i) / n + twist),
      y,
      z + r * Math.sin((tau * i) / n + twist),
    ]
    for (let i = 0; i < n; i++)
      for (let j = 1; j < levels.length; j++) {
        const a = levels[j - 1],
          b = levels[j]
        q(rim(i, a), rim(i + 1, a), rim(i + 1, b), rim(i, b), color, type)
      }
  }
  function barrel(x, z, y = ground(x, z), r = 0.39) {
    const h = 2.65 * r
    if (!near) {
      turn(
        x,
        z,
        [
          [y - 0.11, r * 0.85],
          [y + h * 0.5, r],
          [y + h, r * 0.85],
          [y + h, 0],
        ],
        pine,
        PLANK,
      )
      solid(x, y + h * 0.5, z, 2 * r, h, 2 * r)
    } else
      for (const j of [0.19, 0.8])
        turn(
          x,
          z,
          [
            [y + h * j, 0.94 * r],
            [y + h * j + 0.07, 0.94 * r],
          ],
          iron,
          BRASS,
        )
  }
  function crate(x, z, y = ground(x, z), color = pine) {
    if (!near) {
      box(x, y + 0.33, z, 0.94, 0.8, 0.89, color, PLANK)
      solid(x, y + 0.33, z, 0.94, 0.8, 0.89)
    } else
      for (const i of [-1, 1]) {
        box(x + i * 0.37, y + 0.33, z, 0.088, 0.83, 0.92, dark)
        beam(
          [x - 0.37, y, z + i * 0.45],
          [x + 0.37, y + 0.68, z + i * 0.45],
          0.084,
          oak,
        )
      }
  }
  function bench(x, z, w, h = 0.5, base = ground(x, z)) {
    if (!near) {
      box(x, base + h, z, w, 0.16, 0.48, pine)
      for (const j of [-1, 1])
        box(
          x + j * w * 0.39,
          base + h * 0.5 - 0.095,
          z,
          0.19,
          h + 0.19,
          0.39,
          dark,
        )
      solid(x, base + h * 0.5, z, w, h + 0.1, 0.48)
    } else box(x, base + h * 0.55, z, w * 0.83, 0.11, 0.12, oak)
  }
  function sign(x, y, z, index, w = 2.4, anchor) {
    if (near) return
    // 支架和牌面共用遠景批次，卸載近景也保持接觸。牌背在 z−0.075。
    if (anchor)
      for (const side of [-1, 1]) {
        const u = x + side * w * 0.313
        const [level, depth] = anchor
        box(
          u,
          level,
          (depth + z - 0.035) / 2,
          0.156,
          0.168,
          z - 0.035 - depth,
          oak,
        )
        box(u, level, z - 0.104, 0.198, 0.51, 0.107, dark)
        beam([u, level, depth + 0.03], [u, level - 0.19, z - 0.11], 0.084, iron)
        box(u, level, z - 0.248, 0.184, 0.197, 0.059, iron, BRASS)
      }
    box(x, y, z, w + 0.13, 1.1, 0.15, dark)
    q(
      [x - w / 2, y - 0.5, z + 0.079],
      [x + w / 2, y - 0.5, z + 0.079],
      [x + w / 2, y + 0.5, z + 0.079],
      [x - w / 2, y + 0.5, z + 0.079],
      linen,
      8 + index,
      1,
      1,
    )
  }
  function lamp(x, y, z) {
    if (near) {
      for (const k of [-1, 1])
        for (const j of [-1, 1])
          box(x + k * 0.14, y, z + j * 0.14, 0.03, 0.49, 0.03, iron)
    } else {
      box(x, y + 0.46, z, 0.042, 0.64, 0.037, dark)
      box(x, y, z, 0.29, 0.41, 0.29, 0xffce68, BRASS)
      for (const k of [-1, 1]) box(x, y + k * 0.23, z, 0.4, 0.068, 0.4, iron)
    }
  }
  function pennant(x, z, h, c) {
    if (!near) {
      post(x, z, h, 0.13)
      const line = (u, v) => [
        x + u,
        h - v - 0.18 - 0.13 * Math.sin(u * 1.72),
        z + 0.27 * Math.sin(2.3 * u),
      ]
      for (let i = 0; i < 6; i++) {
        const a = i * 0.45,
          b = a + 0.45
        q(
          line(a, 0),
          line(b, 0),
          line(b, 0.85 - 0.16 * b),
          line(a, 0.85 - 0.16 * a),
          i === 1 ? linen : c,
        )
      }
    }
  }
  return {
    p,
    box,
    beam,
    q,
    ground,
    solid,
    deck,
    post,
    rnd,
    turn,
    barrel,
    crate,
    bench,
    sign,
    lamp,
    pennant,
    near,
  }
}

export function lodge(c, index) {
  const {
    p,
    box,
    beam,
    q,
    ground,
    solid,
    post,
    turn,
    barrel,
    crate,
    bench,
    sign,
    lamp,
    pennant,
    near,
  } = c
  const { type } = p
  const small = type === 'view',
    mine = type === 'ore',
    wool = type === 'wool',
    lab = type === 'study',
    camp = type === 'hunt'
  const W = p.w / 2 - 0.8,
    D = p.d / 2 - 0.71,
    H = small ? 3.16 : mine ? 4.1 : 3.63,
    R = small ? 1.7 : mine ? 2.3 : 2
  const color = mine
    ? 0xa64c35
    : wool
      ? 0xb5a443
      : lab
        ? 0x505994
        : camp
          ? 0x446043
          : small
            ? 0x2c8e97
            : teal
  const cloth = camp || lab
  if (!near) {
    solid(0, H + R / 2, 0, 2 * W + 1, R + 0.24, 2 * D + 1)
    for (const i of [-1, 1]) {
      const a = i * (W + 0.56)
      q(
        [a, H, -D - 0.56],
        [a, H, D + 0.56],
        [0, H + R, D + 0.56],
        [0, H + R, -D - 0.56],
        color,
        cloth ? LIME : TILE,
      )
      box(a, H, 0, 0.17, 0.23, 2 * D + 1.25, dark)
      for (const j of [-1, 1]) {
        post(i * W, j * D, H, 0.29)
        beam([i * W, H - 1.14, j * D], [i * (W - 1.14), H, j * D], 0.18, oak)
        beam([i * W, H - 1.14, j * D], [i * W, H, j * (D - 1.14)], 0.18, oak)
        beam(
          [a, H, j * (D + 0.56)],
          [0, H + R, j * (D + 0.56)],
          0.178,
          dark,
          OAK,
          0.24,
          true,
        )
      }
      box(0, H, i * D, W * 2, 0.22, 0.26, oak)
      for (let n = 0; n < 5; n++) {
        const x = W * (n / 4 - 0.5),
          z = i * D
        const rise = R * (1 - Math.abs(x) / (W + 0.56))
        box(x, H + rise / 2, z, 0.15, rise, 0.16, dark)
      }
    }
    box(0, H + R, 0, 0.27, 0.27, 2 * D + 1.76, oak)
    box(
      0,
      H / 2 - 0.14,
      -D,
      2 * W,
      H + 0.28,
      0.19,
      cloth ? 0x817150 : mine ? stone : oak,
      cloth ? LIME : mine ? STONE : PLANK,
    )
    solid(0, H / 2, -D, 2 * W, H, 0.25)
    for (const i of [-1, 1]) {
      box(i * W, 0.57, 0, 0.17, 1.84, D * 2, color, PLANK)
      solid(i * W, 0.46, 0, 0.21, 2, D * 2)
    }
  } else {
    for (const i of [-1, 1]) {
      for (let j = -D; j <= D; j += 0.79)
        beam([i * W, H - 0.22, j], [0, H + R - 0.22, j], 0.13, pine)
      for (const j of [-1, 1])
        box(i * W, 1.55, j * D, 0.35, 0.18, 0.35, iron, BRASS)
      box(i * W, 1.5, 0, 0.3, 0.12, 2 * D, dark)
      beam([i * W, 0.24, -D + 0.13], [i * 0.48, H, -D + 0.13], 0.16, pine)
    }
  }
  sign(0, H + 0.09, D + 0.63, index, small ? 2.12 : 2.91, [H, D + 0.04])
  lamp(-W + 0.45, H - 0.68, D)
  // 室內桌面以棚的局部高度 1.02 m 為準，避免不平地面使樣本和秤臺浮起。
  bench(0, -D + 0.97, W * (mine ? 1.63 : lab ? 1.76 : 1.41), 0.94, 0)
  if (mine || lab) bench(W * 0.58, 0.22, W * 0.48)
  else if (camp) for (const i of [-1, 1]) bench(i * W * 0.64, 0.35, W * 0.49)
  else bench(-W * 0.56, 0.26, W * 0.55)
  if (!small) {
    pennant(W, -D, H + 2.05, color)
    crate(W - 1, -D + 1.85)
    if (mine) {
      crate(-W + 1, -D + 1.85)
      crate(-W + 1, -D + 1.85, ground(-W + 1, -D + 1.85) + 0.8)
      barrel(-W + 1, D - 1.43)
    } else if (camp) {
      barrel(W - 1, -D + 2.91)
      crate(-W + 1, D - 1.21)
    } else if (lab) {
      crate(-W + 1, -D + 1.85)
      barrel(-W + 1, D - 0.98)
    } else {
      barrel(W - 1, D - 0.98)
      barrel(W - 1.85, D - 1.2)
    }
  }
  if (!near) {
    // 後桌陳列只限制第三人稱鏡頭。從桌板上緣到瓶塞或陶杯口一併保留，
    // 避免相機鑽入小物間的空隙。角色仍只碰到原桌面與腳架。
    const sight = (p.sight = [])
    const guard = (x, z, w, d, lo, hi) => sight.push({ x, z, w, d, lo, hi })
    guard(0, -D + 0.97, 2.84, 0.48, 0.96, lab ? 1.63 : 1.33)
    if (mine) {
      // 秤柱、橫樑和左右吊盤各自佔位，覆蓋斜繫索，保留秤架兩旁的視野。
      guard(0, -D + 1, 0.18, 0.19, 0.95, 3.25)
      guard(0, -D + 1, 3.1, 0.15, 3.065, 3.175)
      // 司秤與兩只吊盤
      box(0, 2.1, -D + 1, 0.18, 2.3, 0.19, iron)
      box(0, 3.12, -D + 1, 3.1, 0.11, 0.15, gold, BRASS)
      for (const j of [-1, 1]) {
        guard(j * 1.38, -D + 1, 0.98, 0.98, 1.88, 2.11)
        guard(j * 1.38, -D + 1, 0.89, 0.05, 2.08, 3.12)
        for (const k of [-1, 1])
          beam(
            [j * 1.38, 3.12, -D + 1],
            [j * 1.38 + k * 0.42, 2.08, -D + 1],
            0.04,
            iron,
          )
        turn(
          j * 1.38,
          -D + 1,
          [
            [1.88, 0],
            [2.11, 0.49],
          ],
          gold,
          BRASS,
        )
      }
    }
    if (lab || camp) {
      // 包含圖板前方的立體曲線、背面四根支撐與靠牆的角撐。
      guard(0, -D + 0.225, 2.7, 0.45, 1.48, 3.12)
      guard(0, -D + 0.13, 2 * W, 0.17, 0.16, H)
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          box(i * 1.23, 2.3 + j * 0.73, -D + 0.19, 0.1, 0.1, 0.38, dark)
      box(0, 2.3, -D + 0.35, 2.7, 1.64, 0.08, linen)
    }
    if (wool) {
      const a = -W + 0.63
      // 貨架腳依各自地面埋入，托板頂高 0.74 m。前緣與長凳分開。
      for (const i of [-1, 1]) {
        const u = a + i * 0.467
        for (const j of [-1, 1]) {
          const v = -1 + j * 0.782,
            base = ground(u, v) - 0.16
          box(u, (0.67 + base) / 2, v, 0.141, 0.67 - base, 0.143, dark)
        }
        box(u, 0.528, -1, 0.147, 0.133, 1.78, oak)
        beam([u, 0.17, -1.78], [u, 0.56, -0.22], 0.088, pine)
      }
      box(a, 0.656, -1, 1.18, 0.168, 1.84, pine, PLANK)
      for (let i = 0; i < 4; i++) {
        box(
          a,
          1 + i * 0.52,
          -1,
          1.13,
          0.52,
          1.76,
          i % 2 ? linen : 0xdec8a9,
          LIME,
        )
        box(a, 1 + i * 0.52, -1, 1.16, 0.52, 0.08, oak)
      }
      solid(a, 1.41, -1, 1.18, 2.82, 1.84)
    }
  }
}

// 柱腳、屋脊和門楣均從同一棚架座標延伸。
export function trim(c) {
  const { p, box, beam, q, post, solid, turn, lamp, near } = c
  const { type } = p,
    W = p.w / 2 - 0.8,
    D = p.d / 2 - 0.71
  if (type === 'ore') {
    if (!near) {
      for (const i of [-1, 1]) {
        const x = i * (W - 0.21)
        post(x, D + 0.46, 7.8, 0.31, iron)
        beam([x, 7.58, D + 0.46], [x * 0.49, 4.21, D + 0.46], 0.18, iron)
        beam([x, 4.21, D + 0.46], [x * 0.49, 7.58, D + 0.46], 0.18, iron)
        box(x * 0.49, 5.94, D + 0.46, 0.15, 3.57, 0.18, iron)
        box(x, 1.21, D + 0.46, 0.58, 2.57, 0.61, stone, STONE)
        solid(x, 1.21, D + 0.46, 0.61, 2.57, 0.61)
        for (let j = 0; j < 4; j++)
          box(x, 2.91 + j * 0.41, D + 0.46, 0.37, 0.16, 0.36, gold, BRASS)
      }
      box(0, 7.61, D + 0.46, p.w, 0.41, 0.48, iron, BRASS)
      box(0, 7.04, D + 0.44, 0.23, 0.23, 0.99, iron)
      box(W - 0.22, 7.45, D + 0.79, 0.16, 0.16, 0.41, dark)
      box(0, 7.92, D + 0.46, p.w, 0.18, 0.53, gold, BRASS)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          b = a + Math.PI / 8
        beam(
          [0.91 * Math.cos(a), 7.04 + 0.91 * Math.sin(a), D + 0.84],
          [0.91 * Math.cos(b), 7.04 + 0.91 * Math.sin(b), D + 0.84],
          0.14,
          oak,
        )
        if (i % 2 === 0)
          beam(
            [0, 7.04, D + 0.84],
            [0.91 * Math.cos(a), 7.04 + 0.91 * Math.sin(a), D + 0.84],
            0.086,
            iron,
          )
      }
    }
    lamp(W - 0.22, 6.61, D + 0.9)
  } else if (type === 'hunt') {
    if (!near) {
      // 皮革門簾、分叉鹿角。布檐垂至前柱。
      box(0, 4.34, D + 0.45, 0.23, 0.21, 0.87, dark)
      for (const i of [-1, 1]) {
        const x = i * W
        q(
          [x, 3.67, D + 0.11],
          [x * 0.68, 3.67, D + 0.11],
          [x * 0.86, 1.86, D + 0.22],
          [x, 0.24, D + 0.11],
          0x596240,
        )
        beam([0, 4.28, D + 0.84], [i * 1.99, 5.06, D + 0.84], 0.16, linen)
        beam(
          [i * 1.99, 5.06, D + 0.84],
          [i * 2.34, 5.93, D + 0.84],
          0.12,
          linen,
        )
        for (let j = 0; j < 3; j++)
          beam(
            [i * (0.68 + j * 0.45), 4.55 + j * 0.18, D + 0.84],
            [i * (0.56 + j * 0.54), 5.27 + j * 0.21, D + 0.84],
            0.094,
            linen,
          )
        for (let j = 0; j < 3; j++) {
          const z = -D + j * 2.5
          q(
            [x, 3.64, z],
            [x, 3.64, z + 2.54],
            [x + i * 0.73, 1.52, z + 2.54],
            [x + i * 0.73, 1.52, z],
            0x636537,
          )
        }
      }
    }
  } else if (type === 'wool') {
    if (!near) {
      for (const i of [-1, 1]) {
        const x = i * W
        box(x, 2.7, D + 0.22, 0.68, 1.92, 0.09, clay)
        for (let n = 0; n < 4; n++)
          box(x, 1.81 + 0.34 * n, D + 0.28, 0.63, 0.09, 0.034, linen)
        box(x, 1.43, D + 0.12, 0.61, 0.13, 0.59, pine)
      }
      for (const x of [1.53, 3.96])
        box(x, 3.5, D - 0.05, 0.09, 0.29, 0.09, dark)
      for (let j = 0; j < 7; j++) {
        const x = 1.83 + j * 0.31
        turn(
          x,
          D - 0.05,
          [
            [2.66, 0],
            [2.84, 0.15],
            [3.27, 0.14],
            [3.44, 0.04],
          ],
          j % 2 ? linen : 0xd8974e,
          LIME,
          7,
        )
      }
      box(2.76, 3.41, D - 0.05, 2.63, 0.08, 0.08, oak)
      // 前簷上方的半圓氣窗
      for (let j = 0; j < 11; j++) {
        const a = (Math.PI * j) / 10
        beam(
          [0, 4.28, D + 0.55],
          [1.08 * Math.cos(a), 4.28 + 1.08 * Math.sin(a), D + 0.55],
          0.08,
          pine,
        )
      }
    }
  } else if (type === 'view') {
    if (!near) {
      // 觀瀑亭的六角風帽和掛鈴
      turn(
        0,
        0,
        [
          [4.16, 0.87],
          [5.32, 0.87],
          [5.32, 1.24],
          [6.98, 0.09],
        ],
        teal,
        TILE,
        6,
      )
      for (const i of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const x = i * (W - 0.18 - j * 0.24)
          box(x, 2.74, D + 0.06, 0.03, 0.83, 0.03, dark)
          turn(
            x,
            D + 0.06,
            [
              [2.03 + j * 0.067, 0.098],
              [2.39, 0.061],
              [2.42, 0.02],
            ],
            gold,
            BRASS,
            7,
          )
        }
      }
    }
  } else if (type === 'study') {
    if (!near) {
      for (const i of [-1, 1]) {
        box(i * W, 2.43, D + 0.21, 0.48, 2.31, 0.13, teal)
        box(i * W, 2.44, D + 0.29, 0.19, 1.76, 0.1, 0x8dcccf, GLASS)
        box(i * W, 1.21, D + 0.14, 0.66, 0.23, 0.52, gold, BRASS)
        for (let j = 0; j < 3; j++) {
          const z = D - (j + 1) * 1.73
          // 半牆頂高 1.49 m，雙木柱和斜托承接高 2.08 m 的層板底面。
          for (const k of [-1, 1]) {
            const t = z + k * 0.53
            box(i * (W - 0.02), 1.76, t, 0.108, 0.74, 0.113, oak)
            beam(
              [i * (W - 0.02), 1.63, t],
              [i * (W - 0.519), 2.11, t],
              0.089,
              dark,
            )
          }
          box(i * (W - 0.28), 2.14, z, 0.64, 0.12, 1.37, pine)
          solid(i * (W - 0.28), 2.44, z, 0.64, 0.72, 1.37)
          // 依水樣批次留下空位，分開圓肩罐和窄口瓶。
          const samples =
            i === 1
              ? [
                  [
                    [-0.44, 0.52],
                    [-0.074, 0.33],
                    [0.31, 0.43],
                  ],
                  [
                    [0.15, 0.36],
                    [0.51, 0.37],
                  ],
                  [
                    [-0.37, 0.42],
                    [0.17, 0.57],
                  ],
                ]
              : [
                  [
                    [-0.24, 0.41],
                    [0.19, 0.5],
                  ],
                  [
                    [-0.4, 0.51],
                    [0.084, 0.35],
                    [0.41, 0.34],
                  ],
                  [[-0.22, 0.58]],
                ]
          for (const [k, t] of samples[j]) {
            const x = i * (W - 0.28),
              s = z + k,
              h = 2.2 + t,
              r = t < 0.4 ? 0.126 : 0.15
            turn(
              x,
              s,
              [
                [2.2, r],
                [h - 0.13, r],
                [h - 0.064, 0.062],
                [h - 0.039, 0.062],
              ],
              t < 0.4 ? 0xb77027 : 0x4d8d8a,
              GLASS,
              8,
            )
            turn(
              x,
              s,
              [
                [h - 0.04, 0.069],
                [h, 0.076],
                [h, 0],
              ],
              pine,
              OAK,
              8,
            )
          }
        }
      }
    }
  }
}
