// AI 協作，未人工審閱。海拔 −92 m 為湖水面，棧橋獨立於水面並延伸至外埠。
import { OAK, TILE, PLANK, LIME, GLASS } from '../../../src/city/batch.mjs'
import { dark, oak, pine, teal, clay, gold, linen, iron } from './craft.mjs'
export function shore(c, index) {
  const {
    p,
    near,
    ground,
    box,
    beam,
    q,
    post,
    turn,
    solid,
    deck,
    sign,
    barrel,
    crate,
    lamp,
    pennant,
  } = c
  function net(x, v, w, y) {
    if (!near) {
      for (const i of [-1, 1]) post(x + (i * w) / 2, v, y + 3.53, 0.18)
      box(x, y + 3.26, v, w + 0.41, 0.13, 0.17, pine)
    }
    const knot = (i, j) => [
      x + w * (i - 0.5),
      y + 3.13 - j * 2.31 - 0.41 * Math.sin(i * Math.PI),
      v + 0.22 * Math.sin(i * 6 + j * 1.8),
    ]
    for (let i = 0; i < 26; i++) {
      if (!near) {
        beam(knot(i / 26, 0), knot((i + 1) / 26, 0), 0.052, oak)
        if (!(i % 3))
          box(...knot(i / 26, 0), 0.16, 0.24, 0.16, i % 2 ? linen : clay)
      }
      if (!near && i % 2) continue
      const n = near ? 1 : 2
      for (let j = 0; j < 6; j++) {
        beam(
          knot(i / 26, j / 6),
          knot((i + n) / 26, (j + 1) / 6),
          near ? 0.014 : 0.024,
          teal,
        )
        beam(
          knot((i + n) / 26, j / 6),
          knot(i / 26, (j + 1) / 6),
          near ? 0.014 : 0.024,
          0x70553b,
        )
      }
    }
    // 只用迎向湖心的網架與一處岸上網架曬魚，留出補網區。
    if (near && (x > 0 || (p.type === 'net' && w > 6))) {
      // 網身向棚內凹入的區段留作曬架，避開外凸的網結。
      for (const [u, h, r, col] of [
        [0.017, 2.261, 0.76, linen],
        [0.108, 2.105, 0.91, 0x87bbca],
        [0.191, 2.338, 0.64, linen],
        [0.302, 2.191, 0.86, 0xa2c6c4],
        [0.397, 2.324, 0.71, linen],
      ]) {
        const a = x + u * 5.67,
          t = v + 0.157,
          b = y + h
        const at = (dx, dy, dz = 0) => [a + r * dx, b + r * dy, t + r * dz]
        beam([a, y + 3.26, v + 0.072], at(0, 0.308), 0.024, oak)
        // 綁住尾柄。沿脊背、腹側順序展開四段軀體。
        const sections = [
          [0.31, 0.031, 0.013],
          [0.104, 0.115, 0.041],
          [-0.155, 0.151, 0.057],
          [-0.341, 0.093, 0.043],
          [-0.485, 0.015, 0.007],
        ]
        const ring = ([dy, w, d]) => [
          at(-w, dy),
          at(0, dy, d),
          at(w, dy),
          at(0, dy, -d),
        ]
        for (let n = 1; n < sections.length; n++) {
          const a = ring(sections[n - 1]),
            b = ring(sections[n])
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4
            q(a[i], a[j], b[j], b[i], i === 1 || i === 2 ? col : 0x427885)
          }
          if (n === 4) q(...b, col)
        }
        for (const i of [-1, 1]) {
          q(
            at(0.029 * i, 0.265),
            at(0.158 * i, 0.533),
            at(0, 0.418),
            at(0, 0.276),
            clay,
          )
          q(
            at(0.027, -0.341, i * 0.046),
            at(0, -0.311, i * 0.046),
            at(-0.027, -0.341, i * 0.046),
            at(0, -0.37, i * 0.046),
            iron,
          )
        }
        box(a, b + 0.296 * r, t, 0.084 * r, 0.046 * r, 0.05 * r, gold)
      }
    }
    solid(x, y + 1.64, v, w, 3.35, 0.43)
  }
  function boat(x, v, y, k, color, rig = true) {
    const r = (i, j, h) => [
      x + j * (0.17 + 0.91 * Math.sin(i * Math.PI)) * (0.71 + h * 0.36) * k,
      y + k * (h + 0.48 * (2 * i - 1) ** 4),
      v + k * (i - 0.5) * 7.8,
    ]
    if (!near) {
      for (let i = 0; i < 10; i++) {
        const a = i / 10,
          b = (i + 1) / 10
        for (const j of [-1, 1]) {
          q(
            r(a, j, -0.48),
            r(b, j, -0.48),
            r(b, j, 0.46),
            r(a, j, 0.46),
            color,
            PLANK,
          )
          q(
            r(a, j, 0.46),
            r(b, j, 0.46),
            r(b, j, 0.78),
            r(a, j, 0.78),
            pine,
            PLANK,
          )
          beam(r(a, j, 0.81), r(b, j, 0.81), 0.108, dark, OAK, 0.12, true)
        }
        q(
          r(a, -1, 0.06),
          r(a, 1, 0.06),
          r(b, 1, 0.06),
          r(b, -1, 0.06),
          oak,
          PLANK,
        )
      }
      for (const i of [0, 1])
        q(r(i, -1, -0.47), r(i, 1, -0.47), r(i, 1, 0.78), r(i, -1, 0.78), dark)
      for (const i of [0.21, 0.46, 0.74])
        beam(r(i, -1, 0.53), r(i, 1, 0.53), 0.41, pine, OAK, 0.11, true)
      solid(x, y + 0.19, v, k * 2.1, k * 1.6, k * 7.8)
      if (rig) {
        beam([x, y, v], [x, y + 6 * k, v], 0.13, oak)
        beam(
          [x, y + 3.9 * k, v - 2 * k],
          [x, y + 5.56 * k, v + 2 * k],
          0.11,
          dark,
        )
        for (let i = 0; i < 6; i++) {
          const sail = (t, h) => [
            x + 0.42 * k * Math.sin(t * Math.PI),
            y + (1.45 + h * (2.6 + 1.33 * t)) * k,
            v + (t - 0.5) * 3.41 * k,
          ]
          q(
            sail(i / 6, 0),
            sail((i + 1) / 6, 0),
            sail((i + 1) / 6, 1),
            sail(i / 6, 1),
            i === 1 ? color : i === 2 || i === 3 ? 0x388bbd : linen,
          )
        }
      }
    } else
      for (const i of [-1, 1])
        beam(r(0.12, i, 0.96), r(0.8, i, 0.88), 0.068, pine)
  }
  if (p.type === 'net') {
    net(0, 0, p.w - 1.3, 0)
    barrel(-1, 1.1)
    crate(0.23, 1.16)
  } else if (p.type === 'boat') {
    boat(0, 0, 0.57, 0.64, teal, false)
    for (const i of [-1, 1])
      if (!near) {
        box(0, 0.12, i * 1.38, 2.61, 0.52, 0.18, dark)
        solid(0, 0.25, i * 1.38, 2.61, 0.55, 0.18)
      }
    barrel(2, 0)
    crate(-2.28, -0.61)
  } else {
    const pier = p.type === 'pier',
      a = pier ? 0 : -p.d / 2,
      b = pier ? 39 : p.d / 2,
      W = pier ? 2.41 : 1.45
    const y = pier ? 0 : 0.11
    function plankway(x, v, w, d) {
      if (!near) {
        box(x, y - 0.149, v, w, 0.298, d, oak, PLANK)
        deck(x, v, w, d, y)
      } else
        for (let i = 0; i < d - 0.01; i += 0.36)
          box(
            x,
            y - 0.012,
            v - d / 2 + i + 0.18,
            w + 0.04,
            0.054,
            0.345,
            i % 3 === 0 ? 0x996240 : 0x865735,
          )
    }
    plankway(0, (a + b) / 2, W * 2, b - a)
    for (let i = a + 1; i < b; i += 3.3) {
      for (const s of [-1, 1])
        if (!near) {
          const opening =
            pier &&
            (i > 34 ||
              (s === 1 && i >= 14 && i < 23) ||
              (s === -1 && i >= 24 && i < 33))
          if (!opening) {
            post(s * (W - 0.11), i, y + 1.04, 0.21, dark)
            if (
              i + 3.3 < b &&
              (!pier || i < 31) &&
              (!pier ||
                !(
                  (s === 1 && i > 10 && i < 14) ||
                  (s === -1 && i > 20 && i < 24)
                ))
            ) {
              beam(
                [s * (W - 0.11), y + 0.91, i],
                [s * (W - 0.11), y + 0.91, i + 3.3],
                0.103,
                pine,
              )
              solid(s * (W - 0.11), y + 0.46, i + 1.65, 0.14, 0.92, 3.3)
            }
          }
          if (pier && i > 5)
            beam(
              [s * (W - 0.11), -1.45, i],
              [s * (W - 1.2), -0.22, i],
              0.17,
              dark,
            )
        }
    }
    if (!pier) return
    const water = -92 - p.y
    for (const i of [-1, 1]) {
      const v = i === 1 ? 17.5 : 28
      plankway(i * (W + 4.2), v, 8.4, 9.3)
      for (const j of [-1, 1])
        for (const k of [4.78, 10.37])
          if (!near) post(i * k, v + j * 4.36, 0.73, 0.24)
      barrel(4.57 * i, v - 3.4, y)
      crate(i * 5.77, v - 3.42, y)
      net(i * 6.39, v + 3.42, 5.67, 0)
      if (i === 1) {
        for (const s of [-1, 1]) {
          if (!near) {
            for (const j of [-1, 1])
              post(7.55 + s * 2.56, v + j * 2.72, 3.42, 0.21)
            q(
              [7.55 + s * 3, 3.32, v - 3.01],
              [7.55 + s * 3, 3.32, v + 3.01],
              [7.55, 5.26, v + 3.01],
              [7.55, 5.26, v - 3.01],
              0x27689b,
              TILE,
            )
            box(7.55, 3.35, v + s * 2.72, 5.82, 0.18, 0.2, dark)
            box(10.12, 1.58, v, 0.15, 3.26, 5.44, pine, PLANK)
            solid(10.12, 1.58, v, 0.15, 3.26, 5.44)
            solid(7.55, 4.28, v, 6, 2, 6)
          }
        }
        lamp(5.09, 2.76, v - 2.68)
      }
      boat(i * 12.72, v, water, 0.98, i === 1 ? clay : 0x1c569b)
      if (!near)
        beam(
          [i * 10.37, 0.64, v - 4.36],
          [i * 12.69, water + 1.1, v - 3.53],
          0.055,
          oak,
        )
    }
    boat(4.6, 30, water, 0.85, teal, false)
    boat(-4.35, 16, water, 0.79, clay, false)
    if (!near) {
      for (const i of [-1, 1]) post(i * 2.21, 3, 4.61, 0.24)
      box(0, 4.29, 3, 5.36, 0.29, 0.32, dark)
      box(0, 1, 38.8, 4.78, 0.15, 0.15, dark)
      solid(0, 0.56, 38.8, 4.78, 1.15, 0.17)
      for (const i of [-1, 1]) post(i * 2.17, 38.8, 1.16)
      // 正面朝村內
      q(
        [1.45, 3.27, 2.81],
        [-1.45, 3.27, 2.81],
        [-1.45, 4.26, 2.81],
        [1.45, 4.26, 2.81],
        linen,
        8 + index,
        1,
        1,
      )
    }
    lamp(-1.77, 3.51, 3.18)
    lamp(1.77, 3.51, 3.18)
    pennant(-2.23, 38.8, 4.32, clay)
  }
}
