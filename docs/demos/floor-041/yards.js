// Shared ground and small back gardens behind the connected hill houses.
// Paint the courtyard floor from the lots themselves, so it follows every bend.
export function paveYards({ctx, parcels, streets, crops, mask, pixels, size}) {
  const {sin, cos, abs, max, min, hypot} = Math
  const x0 = -240, z0 = -220, width = size, height = size
  const near = new Float32Array(width * height).fill(99)
  for (const {x, z, w, d, a, row} of parcels) {
    // Detached houses keep their lawns, with a narrow worn apron.
    const reach = row ? 0 : 2.9
    const s = sin(a), c = cos(a), r = hypot(w, d) / 2 + 6
    for (let j = max(0, Math.floor((z - r - z0) * 4)); j < min(height, (z + r - z0) * 4); j++) {
      for (let i = max(0, Math.floor((x - r - x0) * 4)); i < min(width, (x + r - x0) * 4); i++) {
        const u = i / 4 + x0 - x, v = j / 4 + z0 - z
        const p = max(0, abs(u * c - v * s) - w / 2), q = max(0, abs(u * s + v * c) - d / 2)
        near[j * width + i] = min(near[j * width + i], hypot(p, q) + reach)
      }
    }
  }
  const image = ctx.getImageData(0, 0, width, height), data = image.data
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const k = j * size + i, n = 4 * k, distance = near[k]
    if (distance > 7 || streets[k] || crops[k] || data[n + 3] < 200 || data[n + 1] <= data[n] ||
        data[n + 2] > data[n]) // Streams are blue-green, lawns are not.
      continue
    const x = i / 4, z = j / 4
    const drift = sin(x * .71 + 1.9 * sin(z * .33)) + sin(z * .83 + 1.7 * sin(x * .41))
    const ragged = .32 * sin(x * 3.1 + z * 1.3) + .23 * sin(z * 4.7 - x * 2.1)
    // Broken outer edges and a few planted pockets keep the court from reading as a slab.
    if (distance > 5 + .8 * drift + ragged || distance > 1.7 && drift + ragged > 1.18) continue
    const tone = .95 + .035 * drift + .05 * sin(x * 9.7 + z * 7.3) * sin(z * 11.1)
    for (const [b, value] of [203, 187, 160].entries()) data[n + b] = pixels[4 * k + b] = value * tone
  }
  ctx.putImageData(image, 0, 0)
}

// Break up broad lawns with loose thickets, wild flowers and half-buried stone.
export function dressLawns({tree, batch, pixels, crops, free, streetAt, reserved, elevation, size, stops}) {
  const {leaf, cluster} = batch
  const {floor, hypot, sin, cos, PI} = Math
  let seed = 5167, clumps = 0
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const lawn = (x, z) => {
    if (!free(x, z) || streetAt(x, z)) return false
    const k = floor((z + 220) * 4) * size + floor((x + 240) * 4)
    return !crops[k] && pixels[4 * k + 1] > pixels[4 * k] + 12
  }
  // Small mixed groves with irregular outlines. tree() keeps roads and stops clear.
  for (let n = 0; n < 700; n++) {
    const x = random() * 460 - 230, z = random() * 420 - 205
    if (sin(x * .07 + 1.4 * sin(z * .06)) + cos(z * .08 - x * .03) < -.7 || !lawn(x, z)) continue
    const kind = random() < .62 ? 'oak' : random() < .6 ? 'cypress' : 'cherry'
    const count = 3 + floor(random() * 5)
    for (let i = 0; i < count; i++) {
      const a = random() * PI * 2, r = 1.2 + random() * 4.6, X = x + r * cos(a), Z = z + r * sin(a), s = .42 + random() * .38
      if (lawn(X, Z)) tree(random() < .8 ? kind : 'oak', X, Z, s)
    }
  }
  for (let n = 0; n < 2600; n++) {
    const x = random() * 460 - 230, z = random() * 440 - 210
    // A slow field leaves some meadows open instead of an even sprinkle.
    if (sin(x * .09 + 2 * sin(z * .05)) + cos(z * .11) < -.25) continue
    if (!lawn(x, z) || reserved(x, z, 1.4) || stops.some(([, u, v]) => hypot(u - x, v - z) < 4)) continue
    if (![0, 1, 2, 3].every(i => lawn(x + 1.5 * cos(i * PI / 2), z + 1.5 * sin(i * PI / 2)))) continue
    const count = 3 + floor(random() * 4), flower = ['pink', 'lemon', 'rose'][floor(random() * 3)]
    for (let i = 0; i < count; i++) {
      const a = random() * PI * 2, r = random() * 1.3, X = x + r * cos(a), Z = z + r * sin(a)
      const s = .34 + random() * .55, y = elevation(X, Z)
      leaf([0x55803c, 0x6f9143, 0x8a9a4e][i % 3], X, y + s * .28, Z, s * 1.25, s * .72, s, 0, a)
      if (i % 3 === 1) cluster(flower, X, y + s * .7, Z, s * 2.3, s * 1.6, a)
    }
    if (random() < .3) leaf(0xbda88b, x + .9, elevation(x + .9, z) + .05, z, .42, .24, .34, 0, random() * PI)
    clumps++
  }
  return clumps
}

export function plantYards({kit, batch, plant, parcels, free, streetAt, reserved, elevation, mask, size, stops, shade}) {
  const {cyl, rod, leaf, cluster} = batch
  const {floor, hypot, PI} = Math
  const stone = 0xcbb490, chalk = 0xf0e0c4, wood = 0x7a5138, soil = 0x69513b
  let seed = 9041, placed = 0
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const open = (x, z) => free(x, z) && !streetAt(x, z) && !reserved(x, z, .6) &&
    !stops.some(([, u, v]) => hypot(x - u, z - v) < 2)
  function block(x, z, r) {
    const n = Math.ceil(r * 4), k = floor((z + 220) * 4) * size + floor((x + 240) * 4)
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (i * i + j * j <= 16 * r * r) mask[k + i + j * size] = 0
  }
  // Every probe must be level enough for a wall, bed or line to sit on.
  function level(p, points) {
    const heights = []
    for (const [u, v] of points) {
      const [x, , z] = p(u, 0, v)
      if (!open(x, z)) return null
      heights.push(elevation(x, z))
    }
    const low = Math.min(...heights), high = Math.max(...heights)
    return high - low < 1.05 ? {low, high} : null
  }
  for (const [index, lot] of parcels.filter(lot => lot.row).entries()) {
    const {x, z, w, d, a} = lot, back = -d / 2 - 1.65
    const {p} = kit.frame(x, 0, z, a)
    for (let attempt = 0; attempt < 4; attempt++) {
      const kind = (index + attempt) % 4
      const span = kind === 1 || kind === 2 ? 1.35 : .7
      const grade = level(p, [-span, 0, span].flatMap(u => [-.55, .55].map(v => [u, back + v])))
      if (!grade) continue
      const [X, , Z] = p(0, 0, back), y = grade.high, deep = grade.high - grade.low + .5
      const {block: bar, p: at} = kit.frame(X, y, Z, a)
      if (kind === 0) {
        // Tree in a square stone curb.
        bar(stone, 0, .15 - deep / 2, 0, 1.55, deep + .3, 1.55)
        bar(soil, 0, .31, 0, 1.26, .05, 1.26)
        plant(random() < .5 ? 'cherry' : 'oak', X, y + .2, Z, .55 + random() * .2)
        block(X, Z, .85)
      } else if (kind === 1) {
        // Two kitchen beds.
        for (const s of [-1, 1]) {
          bar(wood, s * .78, .14 - deep / 2, 0, 1.3, deep + .28, 1.05)
          bar(soil, s * .78, .29, 0, 1.14, .05, .9)
          for (let i = 0; i < 6; i++) {
            const [lx, ly, lz] = at(s * .78 + (i % 3 - 1) * .36, .43, i < 3 ? -.22 : .22)
            leaf(i % 2 ? 0x6f963f : 0x4c7a3a, lx, ly, lz, .17, .19, .17)
          }
          const [bx, , bz] = p(s * .78, 0, back)
          block(bx, bz, .62)
        }
      } else if (kind === 2) {
        // Washing line with a few bright sheets.
        for (const s of [-1, 1]) {
          const [lx, , lz] = at(s * 1.35, 0, 0), ground = elevation(lx, lz)
          cyl(lx, (ground + y + 2.1) / 2, lz, .05, y + 2.1 - ground, wood)
          block(lx, lz, .25)
        }
        rod(at(-1.35, 2.02, 0), at(1.35, 2.02, 0), .014, chalk)
        const colours = [0xfff5e2, 0xd95f43, 0x3b7fa6, 0xf0b54c]
        for (let i = 0; i < 4; i++) {
          const h = .62 + .3 * random()
          bar(colours[(i + index) % 4], (i - 1.5) * .6, 2 - h / 2, 0, .47, h, .025)
        }
      } else {
        // Low garden seat, pots and flowers.
        bar(stone, 0, .2 - deep / 2, 0, 1.7, deep + .4, .46)
        bar(chalk, 0, .43, 0, 1.82, .09, .56)
        for (const s of [-1, 1]) {
          const [lx, ly, lz] = at(s * .62, .62, 0)
          cyl(lx, ly, lz, .16, .3, 0xb45b38)
          leaf(0x47783a, lx, ly + .25, lz, .24, .22, .24)
          cluster(s > 0 ? 'pink' : 'lemon', lx, ly + .36, lz, .72, .55, a)
        }
        block(X, Z, .8)
      }
      shade(X, Z, 1.5, 1.2, -a)
      placed++
      break
    }
  }
  kit.flush()
  return placed
}
