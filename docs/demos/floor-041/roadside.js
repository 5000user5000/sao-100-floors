// Lamps, field walls and finger posts beside the planned roads. Everything
// stands on the verge, clear of doors, crossings and the walking raster.
export function dressRoads({kit, batch, ground, streetStart, free, streetAt, reserved, elevation, nearHouse, lines, mask, size, stops, crops}) {
  const {obj} = batch, {floor, hypot, atan2, sin, cos, PI} = Math
  const stone = [0xc9b494, 0xbca587, 0xd4c1a2], cap = 0xe5d5b5
  let seed = 3301, lamps = 0, walls = 0, signs = 0
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const placed = []
  function block(x, z, r) {
    const n = Math.ceil(r * 4), k = floor((z + 220) * 4) * size + floor((x + 240) * 4)
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (i * i + j * j <= 16 * r * r) mask[k + i + j * size] = 0
  }
  const open = (x, z, r) => free(x, z) && !streetAt(x, z) && !reserved(x, z, r) && lines.road(x, z) > .2 && lines.water(x, z) > 2 &&
    !stops.some(([, u, v]) => hypot(u - x, v - z) < 2.4)
  // The old town, the lookout and the orchard landing keep their own furniture.
  const harbour = (x, z) => x > -90 && x < -60 && z > -18 && z < -11 || x > -67 && x < 77 && z > -54 && z < 56 || x > -40 && x < 59 && z > 60 && z < 102
  const svg = 'http://www.w3.org/2000/svg'
  const roads = ground.slice(streetStart).filter(([d, , stroke, width]) => typeof d === 'string' && ['#b3b7a5', '#cea663'].includes(stroke) && width > 3)
  for (const [index, [d, , , width]] of roads.entries()) {
    const path = document.createElementNS(svg, 'path')
    path.setAttribute('d', d)
    const length = path.getTotalLength(), step = 1.9, count = floor(length / step)
    const points = Array.from({length: count + 1}, (_, i) => path.getPointAtLength(i * step))
    const verge = (i, side, off) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(count, i + 1)], l = hypot(b.x - a.x, b.y - a.y) || 1
      return [points[i].x - side * (b.y - a.y) / l * off, points[i].y + side * (b.x - a.x) / l * off, atan2(-(b.y - a.y), b.x - a.x)]
    }
    // One lamp every thirteen metres, on alternate sides.
    for (let i = 3 + index % 3, side = index % 2 ? 1 : -1; i < count; i++) {
      let done = false
      for (const s of [side, -side]) {
        const [x, z] = verge(i, s, width / 2 + .32)
        if (harbour(x, z) || !open(x, z, .5) || nearHouse(x, z, .35) || placed.some(([u, v]) => hypot(u - x, v - z) < 10.5)) continue
        const y = elevation(x, z)
        if (obj.detail) obj.detail.post(x, y - .05, z, 3.7)
        block(x, z, .3)
        placed.push([x, z])
        side = -s
        done = true
        lamps++
        break
      }
      if (done) i += 5
    }
    // Dry stone walls run beside open fields only, with gaps to walk through.
    for (const side of [-1, 1]) {
      let left = 0, rest = floor(random() * 9)
      const footings = []
      for (let i = 1; i < count; i++) {
        if (rest > 0) { rest--; continue }
        if (!left) left = 5 + floor(random() * 8)
        const [x, z] = verge(i, side, width / 2 + .95), [u, v] = verge(i + 1 > count ? i : i + 1, side, width / 2 + .95)
        const mx = (x + u) / 2, mz = (z + v) / 2, run = hypot(u - x, v - z)
        const fits = run > .6 && run < 2.7 && !harbour(mx, mz) && [[x, z], [mx, mz], [u, v]].every(([p, q]) => open(p, q, .8) &&
          !nearHouse(p, q, 4.4) && !crops[floor((q + 220) * 4) * size + floor((p + 240) * 4)] && lines.court(p, q) > .8) &&
          !placed.some(([p, q]) => hypot(p - mx, q - mz) < 1.5)
        if (fits) {
          const a = elevation(x, z), b = elevation(u, v)
          if (Math.abs(a - b) < 1.2) {
            const {block: bar} = kit.frame(mx, (a + b) / 2, mz, atan2(-(v - z), u - x)), roll = atan2(b - a, run)
            const long = hypot(run, b - a)
            bar(stone[floor(random() * 3)], 0, .14, 0, long + .1, .74, .4, roll)
            bar(cap, 0, .55, 0, long + .12, .11, .52, roll)
            for (let k = 0; k <= 5; k++) footings.push([x + (u - x) * k / 5, z + (v - z) * k / 5])
            walls++
          }
        }
        if (!--left) rest = 3 + floor(random() * 11)
      }
      // Block the ground afterwards, or each stone would refuse the next one.
      for (const [x, z] of footings) block(x, z, .3)
    }
    // A finger post where the road begins, turned along it.
    const [x, z, a] = verge(1, 1, width / 2 + .7)
    if (index % 3 === 0 && !harbour(x, z) && open(x, z, .6) && !nearHouse(x, z, .6) && !placed.some(([u, v]) => hypot(u - x, v - z) < 1.5)) {
      const y = elevation(x, z), {block: bar} = kit.frame(x, y, z, a)
      bar(0x6a4632, 0, 1.2, 0, .13, 2.5, .13)
      bar(0xe2a448, 0, 2.5, 0, .2, .1, .2)
      bar(0x1b6470, .48, 2.14, 0, 1, .27, .07)
      bar(0xffefd1, -.42, 1.8, 0, .86, .25, .07)
      block(x, z, .3)
      placed.push([x, z])
      signs++
    }
  }
  kit.flush()
  return {roadLamps: lamps, fieldWalls: walls, fingerPosts: signs}
}
