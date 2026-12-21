// AI 協作，未人工審閱。僅裝修 M10 匯入的街屋，取 #407 山牆網格，保留原正面。
// e 東、n 北。沿山牆底邊配對內外兩面，原攤位後的特殊店屋另有不同簷高與屋深。
import * as T from 'three'
function houses(root) {
  const pairs = new Map()
  for (const o of root.children) {
    if (![3, 43, 55].includes(o.userData.part)) continue
    const {
      index,
      attributes: { position: p },
    } = o.geometry
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2)
      if (
        Math.abs(p.getZ(a) - p.getZ(b)) < 8 ||
        p.getX(a) !== p.getX(b) ||
        p.getX(a) !== p.getX(c)
      )
        continue
      const eave = p.getY(a)
      if (eave < 6 || eave !== p.getY(b) || p.getY(c) < eave + 3) continue
      const n = -p.getZ(c),
        x = p.getX(c),
        id = Math.sign(x) + '/' + n.toFixed(2)
      if (!pairs.has(id))
        pairs.set(id, { n, eave, ridge: p.getY(c), walls: [] })
      pairs.get(id).walls.push(x)
    }
  }
  const result = []
  for (const { n, eave, ridge, walls } of pairs.values()) {
    if (walls.length !== 2) throw Error('晨市山牆配對異常 ' + n)
    const [front, back] = walls.sort((a, b) => Math.abs(a) - Math.abs(b))
    result.push({ n, eave, ridge, front, back, side: Math.sign(back) })
  }
  if (result.length !== 14) throw Error('晨市街屋網格版本變更')
  return result
}
// 將參數直線截在有向平面的範圍內。
function interval(lo, hi, p, d, min, max) {
  if (Math.abs(d) < 1e-7) return p < min || p > max ? [1, 0] : [lo, hi]
  const a = (min - p) / d,
    b = (max - p) / d
  return [Math.max(lo, Math.min(a, b)), Math.min(hi, Math.max(a, b))]
}
const stone = 0x9c8972,
  oak = 0x603923,
  frame = 0x754628,
  shutters = [0xba5329, 0x36605a, 0xc46a39, 0x995032]
const panes = [
  [0x35434b, 0x78959b],
  [0x785338, 0xe8b766],
  [0x414447, 0x99aeb0],
  [0x3d4e52, 0x709297],
]
export function furnish(root, lanes, face) {
  const homes = houses(root)
  // #407 固定匯入色票，沿用讀檔端的線性補償。只重染灰泥、條紋棚布與旗串，保留深木與青綠。
  const stucco = new Map([
    [0xe4cfa4, 0xffa968],
    [0xe4ca96, 0xffce86],
    [0xc4b28d, 0xd89563],
    [0xc4ad81, 0xc77c4c],
    [0x92382c, 0xef6724],
    [0xeac478, 0xffaf56],
    [0xc9822c, 0xea702e],
  ])
  const canvas = new Map([
    [0xa44429, 0xfa853c],
    [0x9a3f26, 0xe67936],
    [0xa9462a, 0xff8e40],
    [0x8b3922, 0xcf6331],
  ])
  const paint = {
    3: stucco,
    5: new Map([
      [0xe0b848, 0xffb962],
      [0xb5452c, 0xff7429],
    ]),
    11: canvas,
  }
  const dye = new T.Color()
  for (const mesh of root.children) {
    const swatches = paint[mesh.userData.part]
    if (!swatches) continue
    const attr = mesh.geometry.attributes.color
    for (let i = 0; i < attr.count; i++) {
      const original = dye
        .fromBufferAttribute(attr, i)
        .multiplyScalar(1 / 1.39)
        .getHex()
      const replacement = swatches.get(original)
      if (replacement === undefined) continue
      dye.setHex(replacement).multiplyScalar(1.39)
      attr.setXYZ(i, dye.r, dye.g, dye.b)
    }
    attr.needsUpdate = true
  }
  let windows = 0,
    boxes = 0,
    returns = 0
  for (const [i, home] of homes.entries()) {
    const { n, eave, ridge, front, back, side } = home
    const half = Math.abs(front - back) / 2
    // 一面後山牆和兩道側牆，前沿不回摺到原攤位。
    wall(back, n, side, 0, 4.1, true, i)
    for (const s of [-1, 1])
      wall((front + back) / 2, n + 4.1 * s, 0, s, half, false, i + 3 * s + 4)
    function wall(x, z, dx, dz, w, gable, seed) {
      const point = (u, y, d) =>
        new T.Vector3(x + u * dz + d * dx, y, -z + u * dx - d * dz)
      // 分段避開實際切口，依突出厚度分別計算，避免斜牆一側懸空。
      function spans(depth) {
        let spans = [[-w, w]]
        for (const l of lanes)
          if (l.arch) {
            const u = (x - l.x) * l.u + (z - l.n) * l.v,
              v = (z - l.n) * l.u - (x - l.x) * l.v
            const du = dz * l.u - dx * l.v,
              dv = -dx * l.u - dz * l.v
            const shift = depth * (dz * l.u - dx * l.v),
              along = depth * (dx * l.u + dz * l.v)
            const ends = interval(
              -w,
              w,
              u,
              du,
              l.start - Math.max(along, 0),
              l.end - Math.min(0, along),
            )
            const [a, b] = interval(
              ...ends,
              v,
              dv,
              -l.w - 0.06 - Math.max(shift, 0),
              l.w + 0.06 - Math.min(0, shift),
            )
            if (a >= b) continue
            spans = spans
              .flatMap(([p, q]) => [
                [p, Math.min(a, q)],
                [Math.max(p, b), q],
              ])
              .filter(([p, q]) => q - p > 0.15)
          }
        return spans
      }
      function rect(a, b, h, k, d, c, mat = 1) {
        face(mat, c, [
          point(a, h, d),
          point(b, h, d),
          point(b, k, d),
          point(a, k, d),
        ])
      }
      // 窗框、石腳與木骨有實際厚度，隱藏靠牆底面。
      function trim(a, b, h, k, d, c, mat = 1, base = 0) {
        rect(a, b, h, k, d, c, mat)
        for (const u of [a, b])
          face(mat, c, [
            point(u, h, d),
            point(u, h, base),
            point(u, k, base),
            point(u, k, d),
          ])
        for (const y of [h, k])
          face(mat, c, [
            point(a, y, d),
            point(b, y, d),
            point(b, y, base),
            point(a, y, base),
          ])
      }
      function brace(a, h, b, k, r = 0.075, d = 0.125) {
        const t = r / Math.hypot(b - a, k - h),
          u = (k - h) * t,
          v = (a - b) * t
        const p = (x, y, side) => point(x + u * side, y + v * side, d)
        face(1, oak, [p(a, h, 1), p(b, k, 1), p(b, k, -1), p(a, h, -1)])
        for (const s of [-1, 1])
          face(1, oak, [
            p(a, h, s),
            p(b, k, s),
            point(b + s * u, k + s * v, 0),
            point(a + s * u, h + s * v, 0),
          ])
      }
      function window(center, h, r, k, style, space) {
        windows++
        const [lo, hi] = panes[style % 4],
          c = shutters[(i + Math.floor(i / 3)) % 4]
        const a = center - r,
          b = center + r
        rect(a - 0.12, b + 0.12, h - 0.1, k + 0.1, 0.045, 0x37291e)
        rect(a, b, h, k, 0.058, [lo, lo, hi, hi], 2)
        for (const x of [a - 0.04, b + 0.04])
          trim(x - 0.052, x + 0.052, h - 0.07, k + 0.11, 0.156, frame)
        trim(a - 0.156, b + 0.156, k, k + 0.107, 0.18, oak)
        trim(a - 0.162, b + 0.162, h - 0.14, h, 0.235, 0x947252, 0)
        const mullions = r > 0.58 ? [-r / 3, r / 3] : [0]
        for (const j of mullions)
          rect(center + j - 0.021, center + j + 0.021, h, k, 0.098, oak)
        for (const t of [0.36, 0.72])
          rect(a, b, h + (k - h) * t - 0.021, h + (k - h) * t + 0.021, 0.1, oak)
        if (space > r + 0.72 && style % 3 !== 1)
          for (const s of [-1, 1]) {
            const x = center + s * (r + 0.35)
            trim(x - 0.18, x + 0.18, h, k, 0.101, c)
            for (const dy of [0.18, k - h - 0.23])
              rect(x - 0.18, x + 0.18, h + dy, h + dy + 0.066, 0.13, frame)
            for (const offset of [-0.06, 0.06])
              rect(x + offset - 0.007, x + offset + 0.007, h, k, 0.112, oak)
          }
        if (gable && style % 5 === 1) {
          boxes++
          trim(a - 0.032, b + 0.032, h - 0.29, h - 0.1, 0.395, 0x9b5c38)
          trim(a - 0.057, b + 0.057, h - 0.14, h - 0.077, 0.407, frame)
          for (const sign of [-1, 1])
            trim(
              center + sign * 0.36 - 0.05,
              center + sign * 0.36 + 0.05,
              h - 0.43,
              h - 0.29,
              0.323,
              oak,
            )
          const blooms = [0xd2855f, 0xe3b658, 0xeab9bb]
          for (let j = 0; j < 11; j++) {
            const u = a + ((b - a) * (j + 0.5)) / 11,
              y = h + 0.045 + 0.07 * Math.sin(2.4 * j + style)
            const d = 0.28 + 0.05 * Math.cos(j)
            face(2, j % 2 ? 0x44643a : 0x62743d, [
              point(u - 0.04, h - 0.095, d),
              point(u + 0.04, h - 0.095, d),
              point(u + 0.12, y, d + 0.07),
              point(u - 0.103, y - 0.04, d + 0.07),
            ])
            if (j % 2)
              face(2, blooms[(j + style) % 3], [
                point(u - 0.049, y, d + 0.08),
                point(u, y - 0.049, d + 0.08),
                point(u + 0.048, y, d + 0.08),
                point(u, y + 0.058, d + 0.08),
              ])
          }
        }
      }
      const openings = spans(0.28)
      for (const [a, b] of openings) {
        const left = gable && a === -w ? a - 0.25 : a - 0.012,
          right = gable && b === w ? b + 0.25 : b + 0.012
        trim(left, right, -0.61, 0.72, 0.251, stone, 0)
        trim(left, right, 0.69, 0.79, 0.275, 0xb6a085, 0)
        trim(a, b, 3.53, 3.772, 0.222, oak)
      }
      // 補上跨越洞口的承重梁，讓截斷的橫材收進門柱。
      if (openings.length !== 1 || openings[0][0] > -w || openings[0][1] < w)
        trim(-w, w, 4.16, 4.34, 0.136, oak)
      for (const h of eave > 8 ? [6.95, eave] : [eave])
        trim(-w, w, h - 0.12, h + 0.11, 0.219, oak)
      const rows = [
        [0.79, 3.54, spans(0.41)],
        [3.77, 6.83, [[-w, w]]],
      ]
      if (eave > 8) rows.push([7.06, eave - 0.13, [[-w, w]]])
      for (const [j, [bottom, top, bounds]] of rows.entries()) {
        for (const [a, b] of bounds) {
          const len = b - a
          if (len < 0.27) continue
          const count = Math.max(
              1,
              Math.round(len / (seed % 3 === 0 ? 3.6 : 2.73)),
            ),
            width = len / count
          const lintel =
            j === 1 && openings.some(([a, b]) => b - a < w * 2 - 0.1)
          const low = lintel ? 4.34 : bottom
          if (!gable) {
            // #407 的側面舊立柱位於牆心及左右各 3 公尺，讓窗格落在兩柱之間。
            for (const s of [a + 0.09, b - 0.09])
              trim(s - 0.081, s + 0.081, low, top, 0.173, oak)
            for (const s of [-3, 0, 3])
              if (s > a + 0.24 && s < b - 0.24)
                trim(s - 0.116, s + 0.116, low, top, 0.148, oak)
            for (const s of [-1, 1]) {
              const p = Math.max(a, s < 0 ? -3 : 0),
                q = Math.min(b, s < 0 ? 0 : 3)
              const width = q - p,
                style = seed * 3 + j * 7 + s
              if (width > 1.88)
                window(
                  (p + q) / 2,
                  low + 0.57,
                  Math.min(0.67, width / 2 - 0.32),
                  top - 0.64,
                  style,
                  width / 2,
                )
              else if (width > 0.87)
                brace(p + 0.15, low + 0.08, q - 0.15, top - 0.1)
              if (j > 0 && s * 3 > a && s * 3 < b && s * 3.8 > a && s * 3.8 < b)
                brace(s * 3.05, top - 0.95, s * 3.78, top - 0.08, 0.062)
            }
            continue
          }
          for (let k = 0; k <= count; k++) {
            const s = a + 0.092 + ((len - 0.184) * k) / count
            trim(s - 0.087, s + 0.087, low, top, 0.167, oak)
          }
          for (let k = 0; k < count; k++) {
            const center = a + (k + 0.5) * width,
              style = seed * 7 + j * 3 + k + 1
            if (width < 1.65) {
              if (width > 1.08)
                brace(
                  center - width * 0.5 + 0.11,
                  low + 0.06,
                  center + width * 0.5 - 0.11,
                  top - 0.06,
                )
              continue
            }
            const radius = Math.min(
              width * 0.5 - 0.3,
              count === 2 ? 0.77 : 0.565,
            )
            const h = low + (lintel ? 0.47 : 0.54)
            window(center, h, radius, top - 0.59, style, width / 2)
          }
        }
      }
      if (gable) {
        const peak = ridge - 0.145,
          foot = eave + 0.095
        trim(-0.09, 0.09, foot, peak, 0.157, oak)
        if (seed % 3 === 1)
          trim(-1.82, 1.82, foot + 1.48, foot + 1.6, 0.119, oak)
        for (const sign of [-1, 1]) {
          brace(sign * 4.02, foot, 0, peak, 0.092)
          brace(sign * 2.65, foot, sign * 0.02, peak - 0.48, 0.07, 0.105)
          if (seed % 2 === 0)
            trim(
              sign * 1.29 - 0.056,
              sign * 1.29 + 0.056,
              foot,
              eave + 1.5,
              0.14,
              frame,
            )
        }
      }
    }
    // 斜向洞口可能在拱券外才離開最後一面側牆。補其剖開的短端，並讓
    // 木柱、石腳與原梁端實際相交。距軸保持在原切口的可通行半寬之外。
    for (const l of lanes)
      if (l.arch)
        for (const sign of [-1, 1]) {
          const b = sign * (l.w - 0.022)
          const line = interval(
            l.arch[1] - 0.018,
            l.end,
            l.x - b * l.v,
            l.u,
            Math.min(front, back) - 0.217,
            Math.max(front, back) + 0.217,
          )
          const [a, c] = interval(
            ...line,
            l.n + b * l.u,
            l.v,
            n - 4.311,
            n + 4.311,
          )
          if (c - a < 0.02) continue
          returns++
          const p = (s, y, d) =>
            new T.Vector3(
              l.x + s * l.u - (b - sign * d) * l.v,
              y,
              -l.n - s * l.v - (b - sign * d) * l.u,
            )
          const seal = (start, end, h, k, d, mat, color) =>
            face(mat, color, [
              p(start, h, d),
              p(end, h, d),
              p(end, k, d),
              p(start, k, d),
            ])
          seal(a, c, -0.57, 4.121, 0, 0, 0xe59f6c)
          seal(a, c, -0.57, 0.79, 0.02, 0, stone)
          seal(a, c, 3.53, 3.77, 0.034, 1, oak)
          seal(Math.max(a, c - 0.16), c, 0.78, 4.12, 0.05, 1, oak)
        }
  }
  root.userData.facades = { houses: homes.length, windows, boxes, returns }
}
