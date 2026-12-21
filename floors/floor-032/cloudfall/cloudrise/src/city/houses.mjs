// AI 協作，未人工審閱。屋脊、屋架與屋身分層，加載距離由 quarter.mjs 決定。
import {
  OAK,
  LIME,
  STONE,
  TILE,
  GLASS,
  PLANK,
  BRASS,
} from '../../../src/city/batch.mjs'
import { craft } from '../../../src/city/landmarks.mjs'
import { hall } from '../../../src/city/interior.mjs'
const tints = {
  P01: [0xb55e32, 0xca793a, 0x527570, 0x9c4b31, 0xd99440],
  P02: [0xcb9237, 0xc08631, 0x52726a, 0xd9a642],
  P03: [0x916040, 0xb36c37, 0xb98942, 0x70744f],
  P04: [0x4b7474, 0x937049, 0xba7a34, 0xd1a35a],
  P05: [0x756553, 0x517978, 0xa45734, 0xc58e42],
  P06: [0x9d5935, 0xce972e, 0x526260, 0xc88d48],
}
const wood = 0x5c392b,
  dark = 0x382720,
  sand = 0xd0ac74,
  copper = 0xc38b42,
  gray = 0x80705d
const accent = {
  store: 0x765939,
  shop: 0xa1482d,
  bell: 0x487481,
  guild: 0x246568,
  inn: 0x963938,
  forge: 0x415262,
  diner: 0xc38a3a,
  bakery: 0x67915b,
}
const titles = {
  store: '貨棧',
  shop: '雜貨',
  bell: '風鈴',
  guild: '會所',
  inn: '旅宿',
  forge: '工房',
  diner: '食堂',
  bakery: '麵包',
}
export function label(b) {
  return b.name || titles[b.role]
}
export function house(g, b, lod, labels) {
  const { box, q, beam } = g.local(b)
  const { h, n, variant: k, role, open } = b,
    A = b.w / 2,
    B = b.d / 2
  const pick = (a, d = 1) => a[Math.floor(k / d) % a.length]
  const roof = b.roof ?? pick(tints[b.peak] ?? tints.P02, 9)
  const plaster =
    b.plaster ??
    pick(
      [0xf8c863, 0xe1bf82, 0xffe18b, 0xe9ad56, 0xf7cf81, 0xf5d995, 0xebb957],
      17,
    )
  const shutters = pick([0x617262, 0x98623b, 0x8e4a38, 0x506567, 0x4b615b], 73)
  const frame = pick([0x4f3327, 0x6f4831, 0x563e31, 0x76513b], 7)
  const banner = accent[role] ?? shutters
  const shop = role !== 'house' && role in accent
  const first = h - (n - 1) * 2.95
  const turned = role === 'store' || (!open && k % 5 <= 1),
    W = turned ? B : A,
    D = turned ? A : B
  const hip = open
    ? 0
    : k % 7 === 0 || (role === 'bell' && !open)
      ? 0.46
      : k % 7 === 1
        ? 0.22
        : 0
  const rise = W * pick([0.66, 0.79, 0.91, 1.04, 0.83], 23),
    slope = rise / W,
    e = 0.68
  const r = (x, y, z) => (turned ? [z, y, -x] : [x, y, z])
  const ridge = () =>
    beam(
      r(0, h + rise, -D * (1 - hip) - 0.47),
      r(0, h + rise, D * (1 - hip) + 0.47),
      0.24,
      dark,
      OAK,
      0.25,
      true,
    )
  craft({ box, beam, q }, b, lod, roof, rise)
  if (lod === 0) {
    const base = b.bot - b.y - 0.35
    for (const i of [-1, 1]) {
      // 石腳及四面牆。公共廳正牆分件，門洞全深度留空。
      const skin = (x1, x2, y1, y2, z, c, t) =>
        q(
          [x1, y1, z],
          [x2, y1, z],
          [x2, y2, z],
          [x1, y2, z],
          c,
          t,
          undefined,
          undefined,
          0.7,
        )
      const front = (a, c) => {
        skin(a, c, base, 0.53, i * B, gray, STONE)
        skin(
          a,
          c,
          0.53,
          h,
          i * B,
          role === 'store' ? 0xa97b58 : plaster,
          role === 'store' ? PLANK : LIME,
        )
      }
      if (open && i === 1) {
        front(-A, -1.5)
        front(1.5, A)
        skin(-1.5, 1.5, 3.12, h, B, plaster, LIME)
      } else front(-A, A)
      const side = (a, c, color, type) =>
        q(
          [i * A, a, -B],
          [i * A, a, B],
          [i * A, c, B],
          [i * A, c, -B],
          color,
          type,
          undefined,
          undefined,
          0.73,
        )
      side(base, 0.63, gray, STONE)
      side(
        0.63,
        h,
        role === 'store' ? 0x946143 : plaster,
        role === 'store' ? PLANK : LIME,
      )
      const z = i * D,
        top = h + rise
      if (!hip)
        q(r(-W, h, z), r(W, h, z), r(0, top, z), r(0, top, z), plaster, LIME)
      else
        q(
          r(-W - e, h - e * slope, z + i * e),
          r(W + e, h - e * slope, z + i * e),
          r(0, top, z * (1 - hip)),
          r(0, top, z * (1 - hip)),
          roof,
          TILE,
        )
      const edge = D + e,
        peak = hip ? D * (1 - hip) : D + e
      q(
        r(i * (W + e), h - e * slope, -edge),
        r(i * (W + e), h - e * slope, edge),
        r(0, top, peak),
        r(0, top, -peak),
        roof,
        TILE,
      )
      if (hip)
        q(
          r(-W, h, z),
          r(W, h, z),
          r(0, top, z * (1 - hip)),
          r(0, top, z * (1 - hip)),
          dark,
          OAK,
        )
    }
    if ((!open || role !== 'forge') && (open || k % 5 !== 0)) {
      const [x, , z] = r(W * 0.46, 0, -D * 0.28),
        y = h + rise * 0.54
      const top = y + 1.33 + (role === 'forge' ? 2.12 : 0)
      box(x, (top + y - 1.25) / 2, z, 0.73, top - y + 1.25, 0.79, gray, STONE)
      box(x, top, z, 0.94, 0.18, 0.99, dark)
    }
    if (open) hall(g, b, lod)
    // 近處仍以立體窗框補強，遠側二層也保留木骨和窗洞剪影。
    for (const side of [-1, 1]) {
      for (let j = 0; j < n; j++) {
        const y = first + j * 2.95 - 0.13
        const cross = (p1, p2, p3, p4, c) => q(p1, p2, p3, p4, c, OAK)
        const z = side * (B + 0.014),
          x = side * (A + 0.014)
        cross(
          [-A, y - 0.12, z],
          [A, y - 0.12, z],
          [A, y + 0.12, z],
          [-A, y + 0.12, z],
          frame,
        )
        cross(
          [x, y - 0.12, -B],
          [x, y - 0.12, B],
          [x, y + 0.12, B],
          [x, y + 0.12, -B],
          frame,
        )
        for (const k of [-1, 1]) {
          const a =
              k *
              (A > 6
                ? 0.8 * A
                : side === 1 || A > 4.55
                  ? (A * 2) / 3
                  : A * 0.5),
            m = k * (B > 4.55 ? (B * 2) / 3 : B * 0.5)
          const t = j === 0 ? (open ? 1.98 : 1.56) : y - 1.44
          if (j !== 0 || !open || a > 1.96 || a < -1.96)
            cross(
              [a - 0.51, t - 0.51, z],
              [a + 0.51, t - 0.51, z],
              [a + 0.51, t + 0.51, z],
              [a - 0.51, t + 0.51, z],
              dark,
              GLASS,
            )
          cross(
            [x, t - 0.5, m - 0.52],
            [x, t - 0.5, m + 0.52],
            [x, t + 0.5, m + 0.52],
            [x, t + 0.5, m - 0.52],
            dark,
            GLASS,
          )
        }
      }
    }
    return
  }
  if (lod === 1) {
    ridge()
    for (const i of [-1, 1]) {
      const edge = i * (W + e),
        y = h - e * slope
      beam(r(edge, y, -D - e), r(edge, y, D + e), 0.145, frame, OAK, 0.22, true)
      for (const j of [-1, 1]) {
        const end = j * (D + e)
        beam(
          r(edge, y, end),
          r(0, h + rise, hip ? j * D * (1 - hip) : end),
          0.18,
          dark,
          OAK,
          0.235,
          true,
        )
        box(i * A, h / 2, j * B, 0.26, h + 0.13, 0.27, frame)
      }
      if (!hip) {
        beam(r(0, h, i * D), r(0, h + rise, i * D), 0.2, frame)
        for (const s of [-1, 1])
          beam(
            r(s * W * 0.7, h, i * D),
            r(0, h + rise * 0.82, i * D),
            0.17,
            frame,
          )
      }
    }
    for (let j = 0; j < n; j++) {
      const y = first + j * 2.95
      for (const i of [-1, 1]) {
        box(0, y - 0.13, i * B, b.w + 0.28, 0.27, 0.27, frame)
        box(i * A, y - 0.13, 0, 0.27, 0.27, b.d - 0.1, frame)
      }
    }
  }
  // 四個立面共用窗框。每一面以正立面為基準向右旋轉。
  for (let side = 0; side < 4; side++) {
    const a = side % 2 ? B : A,
      z = side % 2 ? A : B
    const p = (u, y, t = 0) =>
      [
        [u, y, z + t],
        [z + t, y, -u],
        [-u, y, -z - t],
        [-z - t, y, u],
      ][side]
    const bar = (x, y, t, w, h, d, color, type = OAK) =>
      box(...p(x, y, t), side % 2 ? d : w, h, side % 2 ? w : d, color, type)
    const flat = (x, y, t, w, h, color, type = OAK) =>
      q(
        p(x - w / 2, y - h / 2, t),
        p(x + w / 2, y - h / 2, t),
        p(x + w / 2, y + h / 2, t),
        p(x - w / 2, y + h / 2, t),
        color,
        type,
        1,
        1,
        0.66,
      )
    const bins = a > 6 ? 5 : side === 0 ? 3 : a > 4.55 ? 3 : 2
    for (let j = 0; j < n; j++) {
      const base = j === 0 ? 0 : first + (j - 1) * 2.95,
        level = j === 0 ? first : 2.95
      for (let i = 0; i < bins; i++) {
        const left = ((i * 2) / bins - 1) * a,
          right = left + (2 * a) / bins,
          u = (left + right) / 2
        if (lod === 1 && i > 0 && (side !== 0 || !open || j > 0)) {
          bar(left, base + level / 2, 0.02, 0.157, level, 0.18, frame)
          if ((i + j + k) % 3 === 0)
            beam(
              p(left, base + 0.11, 0.03),
              p(left + 0.91, base + 1.03, 0.03),
              0.115,
              frame,
            )
        }
        if (
          j === 0 &&
          side === 0 &&
          (i === Math.floor(bins / 2) || (open && a < 4.5))
        )
          continue
        const y = base + (j > 0 ? 1.38 : open ? 1.98 : 1.56),
          w = Math.min(1.43, (right - left) * 0.61),
          l = j === 0 && shop ? 1.53 : 1.23
        if (lod === 1) {
          flat(u, y, 0.043, w + 0.23, l + 0.25, dark)
          flat(
            u,
            y,
            0.055,
            w,
            l,
            (i + j + side + k) % 3 === 0 ? 0xdf9147 : 0x263535,
            GLASS,
          )
          bar(u, y - l / 2 - 0.127, 0.17, w + 0.39, 0.115, 0.39, frame)
        } else if (side === 0 || j === 0) {
          for (const s of [-1, 1]) {
            bar(u + s * (w / 2 + 0.042), y, 0.105, 0.112, l + 0.13, 0.14, frame)
            if ((k + j + side) % 3 && a / bins > w * 0.5 + 0.45) {
              bar(
                u + s * (w / 2 + 0.29),
                y,
                0.105,
                0.31,
                l,
                0.12,
                shutters,
                PLANK,
              )
              for (const sign of [-1, 1])
                bar(
                  u + s * (w / 2 + 0.29),
                  y + sign * 0.36,
                  0.18,
                  0.31,
                  0.067,
                  0.044,
                  dark,
                )
            }
          }
          bar(u, y, 0.083, 0.062, l, 0.07, sand)
          bar(u, y + l / 2 + 0.1, 0.16, w + 0.35, 0.13, 0.33, frame)
          if (j === 0 && shop && !open) {
            q(
              p(u - w * 0.64, y + l / 2 + 0.2, 0.02),
              p(u + w * 0.64, y + l / 2 + 0.2, 0.02),
              p(u + w * 0.64, y + l / 2 + 0.01, 0.54),
              p(u - w * 0.64, y + l / 2 + 0.01, 0.54),
              banner,
            )
          }
        }
      }
    }
  }
  if (lod === 1) {
    if (!open) {
      box(0, 1.15, B + 0.07, 1.32, 2.3, 0.12, shutters, PLANK)
      for (const s of [-1, 1])
        box(0.765 * s, 1.175, B + 0.14, 0.183, 2.35, 0.26, frame)
      box(0, 2.4, B + 0.12, 1.85, 0.18, 0.3, dark)
    }
    if (shop && !open && !b.arcade) {
      const w = A * 0.83
      q(
        [-w, 2.76, B],
        [w, 2.76, B],
        [w, 2.45, B + 1.35],
        [-w, 2.45, B + 1.35],
        banner,
      )
      box(0, 2.36, B + 1.33, w * 2, 0.19, 0.09, banner)
      for (const s of [-1, 1])
        beam([s * w, 2.14, B], [s * w, 2.44, B + 1.35], 0.1, frame)
    }
    if (n > 1 && (open || k % 4 !== 0)) {
      const w = A * (k % 2 === 0 ? 0.73 : 0.52),
        y = first + 0.05
      box(0, y, B + 0.68, 2 * w, 0.21, 1.36, frame, PLANK)
      box(0, y + 1.03, B + 1.29, 2 * w + 0.15, 0.133, 0.16, frame)
      for (const s of [-1, 1]) {
        box(s * w, y + 1.03, B + 0.65, 0.135, 0.13, 1.3, frame)
        beam(
          [s * w * 0.82, y - 0.74, B],
          [s * w * 0.82, y - 0.085, B + 1.21],
          0.148,
          frame,
        )
      }
      const bars = Math.ceil(w * 4.3)
      for (let i = 0; i <= bars; i++)
        box(
          w * ((i / bars) * 2 - 1),
          y + 0.5,
          B + 1.29,
          0.09,
          0.91,
          0.11,
          i % 3 ? frame : shutters,
          OAK,
          false,
        )
    }
  }
  if (lod === 2) {
    if (!open) {
      for (const y of [0.37, 1.84])
        box(0, y, B + 0.155, 1.29, 0.131, 0.055, dark)
      box(0.46, 1.08, B + 0.21, 0.104, 0.15, 0.136, copper, BRASS)
    }
    if (shop) {
      const w = open ? 2.26 : 1.53,
        y = open ? 3.67 : b.arcade ? 2.84 : 2.95,
        z = B + (open ? 2.12 : b.arcade ? 2.28 : 1.46)
      // 承托與牌面同一近景批次，遠離時一起卸下。木榫埋入簷梁與牌背，
      // 不改牌面、廊下淨高或門廊碰撞。三村採用同一組局部尺寸。
      for (const side of [-1, 1]) {
        const x = side * w * 0.35
        if (open || b.arcade) {
          const h = open ? 3.67 : 2.753
          box(x, h, z - 0.19, 0.124, 0.125, 0.31, frame)
          box(x, h, z - 0.106, 0.145, 0.149, 0.055, copper, BRASS)
        } else {
          box(x, 2.62, B + 1.34, 0.098, 0.44, 0.16, frame)
          box(x, 2.491, B + 1.34, 0.128, 0.052, 0.188, copper, BRASS)
          beam([x, 2.554, B + 0.94], [x, 2.795, B + 1.326], 0.074, frame)
        }
      }
      box(0, y, z, w + 0.1, w * 0.5 + 0.1, 0.16, dark)
      q(
        [-w / 2, y - w / 4, z + 0.09],
        [w / 2, y - w / 4, z + 0.09],
        [w / 2, y + w / 4, z + 0.09],
        [-w / 2, y + w / 4, z + 0.09],
        sand,
        8 + labels.indexOf(label(b)),
        1,
        1,
      )
    }
    for (const i of [-1, 1]) {
      for (let u = -D; u <= D; u += 0.79) {
        beam(
          r(i * W, h - 0.18, u),
          r(i * (W + e), h - e * slope - 0.13, u),
          0.1,
          wood,
          OAK,
          0.14,
          true,
        )
      }
    }
    if (role === 'bell' || b.peak === 'P05') {
      for (let j = 0; j < 4; j++) {
        const x = A * 0.66 + 0.18 * j,
          y = first - 0.59 - 0.14 * (j % 3)
        beam([x, first - 0.1, B + 0.3], [x, y, B + 0.3], 0.024, dark)
        box(x, y, B + 0.3, 0.115, 0.23, 0.13, copper, BRASS)
        box(x, y - 0.28, B + 0.3, 0.08, 0.27, 0.025, banner)
      }
    }
  }
  if (open) hall(g, b, lod)
}
