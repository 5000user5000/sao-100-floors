// The west shore beyond the café: 07 Sunset Lane runs between two rows of houses
// and drops to 06 Net Wharf in the cove north of the waterfall. Coordinates in metres.
// One spline drives the walking surface, the paving mesh and the clearing of older scenery.
const { sin, cos, atan2, hypot, PI: pi } = Math

// Lane centreline [x, z, y]. Land between the hill foot and the shore rocks is 0.5 to 3 m high.
// It climbs over the shoulder of the first hill and steps down again to the wharf.
const laneKnots = [
  [-34.5, 0.3, 0],
  [-41, -0.2, 0.5],
  [-47, -0.5, 2.5],
  [-53, -1.1, 2.8],
  [-58.4, -1.4, 2.2],
  [-61.2, -0.9, 1],
  [-62.6, -0.2, 0.35],
]
const LANE = 1.6

// Centripetal-free uniform Catmull-Rom, sampled about every half metre.
function spline(knots, step) {
  const out = []
  const P = (i) => knots[Math.max(0, Math.min(knots.length - 1, i))]
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]
    const n = Math.max(2, Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / step))
    for (let k = 0; k < n; k++) {
      const t = k / n,
        t2 = t * t,
        t3 = t2 * t
      out.push(
        [0, 1, 2].map(
          (j) =>
            0.5 *
            (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3),
        ),
      )
    }
  }
  out.push(knots[knots.length - 1])
  // Arc length and left-hand normal for each sample.
  let s = 0
  return out.map(([x, z, y], i) => {
    const [px, pz] = out[Math.max(0, i - 1)],
      [qx, qz] = out[Math.min(out.length - 1, i + 1)]
    if (i) s += hypot(x - out[i - 1][0], z - out[i - 1][1])
    const l = hypot(qx - px, qz - pz)
    return { x, z, y, s, nx: (qz - pz) / l, nz: -(qx - px) / l }
  })
}
const lane = spline(laneKnots, 0.5)

// Walking shapes. Zone 5 is 06 Net Wharf, zone 6 is 07 Sunset Lane.
const shapes = [{ zone: 6, rect: [-38, -23.5, -1.5, 9.2], y: 0, keep: true }]
for (let i = 0; i < lane.length - 1; i++) {
  const a = lane[i],
    b = lane[i + 1]
  shapes.push({ zone: 6, seg: [a.x, a.z, a.y], to: [b.x, b.z, b.y], w: LANE })
}
const LANDING = [-66.2, -58, -1.9, 2.6],
  PIER = [-61, -58, 2.6, 12.2],
  DECK = 0.35
shapes.push({ zone: 5, rect: LANDING, y: DECK }, { zone: 5, rect: PIER, y: DECK })

// 04 Lemon Terraces: three walled shelves on the slope behind the net hut. A stair climbs from the
// landing along the first retaining wall, and each shelf is reached by a flight cut into the next.
// Shelf heights sit just above the highest hillside under each one.
const TERR = [4.64, 6.66, 8.48]
const shelves = [
  [-74.5, -71.8, -3.9, -1.9, TERR[0]],
  [-74.5, -62.5, -6.5, -3.9, TERR[0]],
  [-74.5, -64.3, -9.1, -6.5, TERR[1]],
  [-72.7, -62.5, -11.7, -9.1, TERR[2]],
]
const flights = [
  [[-64.9, -2.7, DECK], [shelves[0][1], -2.7, TERR[0]]],
  [[-63.4, -6.4, TERR[0]], [-63.4, -8.8, TERR[1]]],
  [[-73.6, -9, TERR[1]], [-73.6, -11.4, TERR[2]]],
]
// 05 Mist Springs: a stone bathing deck on the scree below the mill, reached by a boardwalk
// that leaves the lighthouse causeway. Three warm pools steam on it.
const SPRING = [35.5, 47.5, 1.5, 7.6],
  SY = 1.3
const pools = [
  [38.7, 4.3, 1.3],
  [42.3, 4.3, 1.5],
  [45.4, 4.3, 1],
]
const BOARDWALK = [[37, 12.1, 1.36], [38.5, 7.4, SY]]
// The boardwalk is kept out of the clearing so the causeway coping it joins stays whole.
shapes.push({ zone: 4, rect: SPRING, y: SY }, { zone: 4, seg: BOARDWALK[0], to: BOARDWALK[1], w: 0.85, keep: true })
// Where the boardwalk crosses the causeway's north rail, measured along the causeway.
export const railGap = { side: -1, from: 10.1, to: 12.2 }

// Planked step-off between the landing and the foot of the first flight.
const FOOT = [-65.7, -64.1, -2.75, -1.8]
shapes.push({ zone: 5, rect: FOOT, y: DECK })
for (const [x0, x1, z0, z1, y] of shelves) shapes.push({ zone: 3, rect: [x0, x1, z0, z1], y })
// Paved cross-walks run through the beds where a flight leaves from the back of a shelf or arrives there.
const crosses = [[], [[-64.2, -62.5]], [[-74.5, -72.7], [-65.7, -64.3]], [[-72.7, -71.2]]]
for (const [a, b] of flights) shapes.push({ zone: 3, seg: a, to: b, w: 0.9 })

// New houses: [x, z, width, depth, floors, facing]. Facing 0 looks south, pi looks north.
const houses = [
  [-45, -6.2, 5.6, 4.6, 3, 0],
  [-51, -6.7, 5.4, 4.6, 2, 0],
  [-57, -6.8, 5.2, 4.4, 3, 0],
  [-43.6, 4.3, 5.2, 4.4, 2, pi],
  [-49.2, 3.6, 5.6, 4.4, 3, pi],
]
const HUT = [-69, 0.65, 4.2, 3.4]

const circles = [],
  boxes = []
let solids = []

function heightIn(s, x, z) {
  if (s.seg) {
    const [ax, az, ay] = s.seg,
      [bx, bz, by] = s.to
    const dx = bx - ax,
      dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    const d = hypot(x - ax - dx * t, z - az - dz * t)
    return d <= s.w ? { y: ay + (by - ay) * t, d } : null
  }
  const [x0, x1, z0, z1] = s.rect
  // The landing and pier share an edge. It must be walkable even on an exact grid step.
  return x >= x0 && x <= x1 && z >= z0 && z <= z1 ? { y: s.y, d: 0 } : null
}

// The district surface under a point, or null where there is none. Where path segments overlap,
// the nearest centreline sets the height, so a bend does not lift the walker above the treads;
// against a flat floor the higher surface wins, and the floor wins a tie.
export function districtGround(x, z) {
  let path = null,
    floor = null
  for (const s of shapes) {
    const h = heightIn(s, x, z)
    if (!h) continue
    if (s.seg) {
      if (!path || h.d < path.d) path = { y: h.y, d: h.d, zone: s.zone }
    } else if (!floor || h.y > floor.y) floor = { y: h.y, zone: s.zone }
  }
  const best = floor && (!path || floor.y >= path.y - 0.01) ? floor : path
  return best && { y: best.y, zone: best.zone }
}

export function districtBlocked(x, z) {
  return (
    circles.some(([cx, cz, r]) => hypot(x - cx, z - cz) < r) ||
    boxes.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) ||
    solids.some(([cx, cz, r]) => hypot(x - cx, z - cz) < r)
  )
}

// Ground the new street and its houses occupy, widened by a margin.
function occupied(x, z, margin) {
  if (x > -34 && x < 33) return false
  for (const s of shapes) {
    if (s.keep) continue
    if (s.seg) {
      const [ax, az] = s.seg,
        [bx, bz] = s.to
      const dx = bx - ax,
        dz = bz - az
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      if (hypot(x - ax - dx * t, z - az - dz * t) < s.w + margin) return true
    } else {
      const [x0, x1, z0, z1] = s.rect
      if (x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin) return true
    }
  }
  return [...houses, [HUT[0], HUT[1], HUT[3], HUT[2]]].some(
    ([hx, hz, w, d]) => Math.abs(x - hx) < w / 2 + margin && Math.abs(z - hz) < d / 2 + margin,
  )
}
// Boulders the coast would have scattered on the new street are left out when it is built.
export const clearRock = (x, z, r) => occupied(x, z, r * 0.7)
// Hillside shrubs, crowns and cypresses that stood here before the street was laid.
export const districtClearing = (x, y, z) => y < 13 && occupied(x, z, 0.6)

export function buildDistricts({ T, scene, box, cyl, rod, ball, cluster, swags, rim, obj, cone, paving, kit }) {
  let seed = 4141
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const chalk = 0xffefd4,
    navy = 0x183e54,
    honey = 0xd49744,
    oak = 0x955432,
    rope = 0xd7ac70,
    red = 0xdc4931,
    plinth = 0xd2b892
  const { house, flush, plank, pile, crate, lobsterPot, lifeRing, waveTile } = kit
  solids = kit.solids.filter(([x, z, r, top]) => {
    const g = districtGround(x, z)
    // Anything standing where the districts were cleared is gone, so it no longer blocks.
    return g && top > g.y + 0.4 && r > 0.2 && (x < -34 || x > 33) && !occupied(x, z, 0.6)
  })

  // A strip of quads between two offset curves of the centreline.
  function strip(samples, a, b, mat, uv, casts = true) {
    const pos = [],
      uvs = [],
      idx = []
    samples.forEach((p, i) => {
      for (const [k, [off, dy]] of [a, b].entries()) {
        const x = p.x + p.nx * off,
          z = p.z + p.nz * off,
          y = p.y + dy
        pos.push(x, y, z)
        uvs.push(...uv(p, x, y, z, k))
      }
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    g.setIndex(idx)
    g = g.toNonIndexed()
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.receiveShadow = true
    m.castShadow = casts
    scene.add(m)
    return m
  }
  // Same slabs as the square, aligned in world space so the joint at the café is seamless.
  const slab = paving.clone()
  slab.repeat.set(1, 1)
  slab.needsUpdate = true
  const border = waveTile.clone()
  border.repeat.set(1, 1)
  border.needsUpdate = true
  slab.anisotropy = border.anisotropy = 8
  // The lane starts 4 mm above the quay paving; the depth bias keeps it on top at a distance.
  const slabMat = new T.MeshLambertMaterial({ map: slab, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const borderMat = new T.MeshLambertMaterial({ map: border, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const masonry = new T.MeshLambertMaterial({ map: slab, color: 0xe6cfae, side: T.DoubleSide })
  // Height is folded into v so the risers pick up a band of slab instead of one stretched texel.
  const world = (p, x, y, z) => [(x + 40) / 8, (10 - z + y) / 8]
  // Steep stretches are drawn as flights of 16 cm risers; walking follows the smooth ramp beneath.
  // Risers count from the deck, and the flight stops one step above it so no tread lies on the planks.
  const RISE = 0.16
  const steps = []
  for (const p of lane) {
    const y = p.x < -58 ? DECK + Math.round((p.y - DECK) / RISE) * RISE : Math.round(p.y / RISE) * RISE
    if (p.x < -58 && y <= DECK) break
    if (steps.length && steps[steps.length - 1].y !== y) steps.push({ ...p, y: steps[steps.length - 1].y })
    steps.push({ ...p, y })
  }
  const last = steps[steps.length - 1]
  if (last.x < -58) steps.push({ ...last, y: DECK })
  // Slab and border sit side by side at one height, so no two faces share a plane.
  const EDGE = LANE - 0.62
  strip(steps, [EDGE, 0.004], [-EDGE, 0.004], slabMat, world, false)
  for (const k of [1, -1])
    strip(steps, [k * LANE, 0.004], [k * EDGE, 0.004], borderMat, (p, x, y, z, j) => [(p.s + y) / 1.65, j ? 0.93 : 0.07], false)
  for (const k of [1, -1]) strip(steps, [k * LANE, 0], [k * LANE, -3.6], masonry, (p, x, y) => [p.s / 6, y / 6])
  // A garden wall holds back the hillside on the inland side of the climb.
  const bank = steps.filter((p) => p.x < -40.5 && p.x > -61)
  strip(bank, [-LANE, 0], [-LANE, 1.05], masonry, (p, x, y) => [p.s / 6, y / 6])
  strip(bank, [-LANE - 0.4, 0], [-LANE - 0.4, 1.05], masonry, (p, x, y) => [p.s / 6, y / 6])
  strip(bank, [-LANE + 0.04, 1.07], [-LANE - 0.44, 1.07], new T.MeshLambertMaterial({ color: chalk }), () => [0, 0])
  for (const p of bank)
    if (Math.round(p.s * 2) % 7 === 0)
      cluster(p.s % 3 < 1.5 ? 'lemon' : 'pink', p.x - p.nx * (LANE + 0.5), p.y + 1.5, p.z - p.nz * (LANE + 0.5), 2, 1.6, atan2(p.nx, p.nz), 0.1)

  // Seaward parapet where the south row opens onto the cove.
  const open = steps.filter((p) => p.x < -51.6 && p.x > -61.8)
  strip(open, [LANE, 0], [LANE, 0.78], masonry, (p, x, y) => [p.s / 6, y / 6])
  strip(open, [LANE + 0.34, 0], [LANE + 0.34, 0.78], masonry, (p, x, y) => [p.s / 6, y / 6])
  strip(open, [LANE - 0.04, 0.8], [LANE + 0.38, 0.8], new T.MeshLambertMaterial({ color: chalk }), () => [0, 0])
  for (const p of open)
    if (Math.round(p.s * 2) % 5 === 0)
      cluster('pink', p.x + p.nx * (LANE + 0.3), p.y + 1.05, p.z + p.nz * (LANE + 0.3), 1.5, 1.1, atan2(p.nx, p.nz), 0.2)

  // Lamp posts in the pattern of the harbour piles: navy shaft, honey bands, lantern and cap.
  function lamp(x, y, z) {
    cyl(x, y + 0.12, z, 0.2, 0.24, navy)
    cyl(x, y + 1.6, z, 0.073, 3.1, navy)
    for (const h of [0.5, 0.64, 2.84, 3.03, 3.68]) cyl(x, y + h, z, 0.133, 0.072, honey)
    cyl(x, y + 3.35, z, 0.206, 0.56, 0xffde91)
    for (const s of [-1, 1]) for (const t of [-1, 1]) cyl(x + s * 0.151, y + 3.35, z + t * 0.151, 0.019, 0.61, navy)
    cyl(x, y + 3.025, z, 0.27, 0.08, navy)
    obj(cone, navy, x, y + 3.82, z, 0.376, 0.424, 0.376)
    ball(honey, x, y + 4.06, z, 0.077, 0.1, 0.077)
    circles.push([x, z, 0.26])
  }
  for (const s of [5, 15, 25]) {
    const p = lane.find((q) => q.s >= s)
    const side = s === 15 ? 1 : -1
    lamp(p.x + side * p.nx * (LANE - 0.3), p.y, p.z + side * p.nz * (LANE - 0.3))
  }

  // Houses take the lane's height at their door and stand on a plinth down to the rock.
  const near = (x) => lane.reduce((b, p) => (Math.abs(p.x - x) < Math.abs(b.x - x) ? p : b))
  for (const [x, z, w, d, floors, face] of houses) {
    // Facades run parallel to the lane; the normal points south, towards the sea.
    const p = near(x),
      a = face + atan2(p.nx, p.nz)
    const y = p.y + 0.05
    box(plinth, x, (y - 2.4) / 2 + 0.02, z, w + 0.5, y + 2.4, d + 0.5, 0, a)
    house(x, y, z, w, d, floors, a, true)
    const front = face ? -1 : 1
    cluster('pink', x + w * 0.36, y + 2.7, z + front * (d / 2 + 0.25), 2.4, 2.2, a, 0.12)
    ball(0xf1e5cf, x - w * 0.3, y + 0.42, z + front * (d / 2 + 0.45), 0.4, 0.44, 0.4)
    cluster('pink', x - w * 0.3, y + 0.95, z + front * (d / 2 + 0.45), 1.1, 0.9, a, 0)
  }
  flush()

  // A bougainvillea pergola over the lane where both rows close in.
  {
    const p = lane.find((q) => q.x <= -46.3)
    for (const k of [-1, 1]) cyl(p.x + k * p.nx * (LANE + 0.15), p.y + 1.45, p.z + k * p.nz * (LANE + 0.15), 0.09, 2.9, navy)
    const A = [p.x + p.nx * (LANE + 0.15), p.y + 2.9, p.z + p.nz * (LANE + 0.15)],
      B = [p.x - p.nx * (LANE + 0.15), p.y + 2.9, p.z - p.nz * (LANE + 0.15)]
    rod(A, B, 0.07, navy)
    for (let i = 0; i <= 6; i++) {
      const f = i / 6
      cluster('pink', A[0] + (B[0] - A[0]) * f, 3.1 + p.y + 0.25 * sin(f * pi), A[2] + (B[2] - A[2]) * f, 1.9, 1.3, atan2(p.nx, p.nz), 0.4 * (f - 0.5))
    }
  }

  // 06 Net Wharf: planked landing, a pier on piles and the drying nets.
  const [lx0, lx1, lz0, lz1] = LANDING,
    [px0, px1, pz0, pz1] = PIER
  for (let z = lz0 + 0.15, i = 0; z < lz1; z += 0.3, i++) {
    const a = 2 + rand() * 3
    plank(lx0 + a / 2, DECK, z, a - 0.013, 0.295, i)
    plank(lx0 + a + (lx1 - lx0 - a) / 2, DECK, z, lx1 - lx0 - a - 0.013, 0.295, i + 1)
  }
  for (let z = pz0 + 0.15, i = 0; z < pz1; z += 0.3, i++) plank((px0 + px1) / 2, DECK, z, px1 - px0 - 0.013, 0.295, i)
  box(0x654023, (lx0 + lx1) / 2, DECK - 0.62, (lz0 + lz1) / 2, lx1 - lx0, 0.9, lz1 - lz0)
  for (const x of [px0 + 0.17, px1 - 0.17]) box(oak, x, DECK - 0.32, (pz0 + pz1) / 2, 0.23, 0.26, pz1 - pz0)
  for (let z = pz0 + 0.4; z <= pz1; z += 3.2)
    for (const x of [px0 - 0.1, px1 + 0.1]) {
      pile(x, z, Math.abs(z - pz0 - 6.8) < 0.1 && x > px0)
      circles.push([x, z, 0.22])
    }
  for (const x of [px0 - 0.1, px1 + 0.1])
    for (let z = pz0 + 0.4; z + 3.2 <= pz1; z += 3.2) swags([x, 1.09, z], [x, 1.09, z + 3.2], 0.29, 12, false)
  lifeRing(px1 + 0.1, 1.71 + DECK, pz0 + 3.6)
  // The lane comes down onto the landing's north-east corner, so only the west corner has a pile.
  pile(lx0 + 0.3, lz0 + 0.3)
  circles.push([lx0 + 0.3, lz0 + 0.3, 0.22])
  lobsterPot(-64.6, DECK + 0.05, 1.6, 0.23)
  lobsterPot(-64.6, DECK + 0.684, 1.6, 0.04)
  lobsterPot(-63.2, DECK + 0.05, 1.9, -0.39)
  crate(-58.75, DECK, 1.95, 0.2, true)
  boxes.push([-65.3, -62.4, 0.9, 2.6], [-59.45, -58, 1.3, 2.6])

  // Drying net strung between two posts, in the same weave as the harbour pier.
  function netDrape(x, z, a, width) {
    const C = cos(a),
      S = sin(a)
    const P = (u, v, w) => [x + C * u + S * w, DECK + v, z - S * u + C * w]
    for (const s of [-1, 1]) {
      const [px, , pz] = P((s * width) / 2, 0, 0)
      cyl(px, DECK + 1.31, pz, 0.059, 2.69, oak)
      for (let i = 0; i < 4; i++) cyl(px, DECK + 2.38 + i * 0.052, pz, 0.076, 0.048, i % 2 ? navy : rope)
      circles.push([px, pz, 0.2])
    }
    const net = (j, i) => {
      const u = j / 20,
        v = i / 10
      return P((u - 0.5) * (width - 0.33 * v), 2.39 - 1.62 * v - 0.31 * sin(pi * u) + 0.11 * v * sin(9 * u), 0.047 * sin(u * 8 + v * 3) - 0.08 * v)
    }
    rod(net(0, 0), net(20, 0), 0.036, rope)
    for (let j = 0; j <= 20; j++) {
      if (j % 2 === 0) ball(j % 4 ? chalk : red, ...net(j, 0), 0.068, 0.087, 0.068)
      for (let i = 0; i <= 10; i++) {
        if (i < 10) rod(net(j, i), net(j, i + 1), 0.0085, 0x855e38)
        if (j < 20) rod(net(j, i), net(j + 1, i), i === 0 ? 0.021 : 0.008, rope)
      }
    }
  }
  netDrape(-65.6, 0.4, pi / 2, 3.66)
  boxes.push([-65.84, -65.36, -1.43, 2.23])

  const [fx0, fx1, fz0, fz1] = FOOT
  for (let z = fz0 + 0.15, i = 0; z < fz1; z += 0.3, i++) plank((fx0 + fx1) / 2, DECK, z, fx1 - fx0 - 0.013, 0.295, i + 3)
  box(0x654023, (fx0 + fx1) / 2, DECK - 0.62, (fz0 + fz1) / 2, fx1 - fx0, 0.9, fz1 - fz0)

  // The net hut on the rocks behind the landing.
  const [hx, hz, hw, hd] = HUT
  box(plinth, hx, -1, hz, hd + 0.5, 2.4, hw + 0.5)
  house(hx, 0.2, hz, hw, hd, 1, pi / 2, true)
  cluster('pink', hx + hd / 2 + 0.2, 2.2, hz - 1.2, 2.2, 2, pi / 2, 0.1)

  // 04 Lemon Terraces. Stone shelves with a paved walk along the front and a raised bed of lemon trees behind.
  const line = ([ax, az, ay], [bx, bz, by]) => {
    const l = hypot(bx - ax, bz - az),
      n = Math.ceil(l / 0.3)
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, y: ay + (by - ay) * t, s: l * t, nx: (bz - az) / l, nz: -(bx - ax) / l }
    })
  }
  function flight(samples, w) {
    const base = samples[0].y,
      out = []
    for (const p of samples) {
      const y = base + Math.round((p.y - base) / RISE) * RISE
      if (out.length && out[out.length - 1].y !== y) out.push({ ...p, y: out[out.length - 1].y })
      out.push({ ...p, y })
    }
    // Treads ride 2 cm high so the first one never shares a plane with the planks or slabs it starts from.
    const inner = w - 0.4
    strip(out, [inner, 0.02], [-inner, 0.02], slabMat, world, false)
    for (const k of [1, -1])
      strip(out, [k * w, 0.02], [k * inner, 0.02], borderMat, (p, x, y, z, j) => [(p.s + y) / 1.65, j ? 0.93 : 0.07], false)
    for (const k of [1, -1]) strip(out, [k * w, 0], [k * w, -4], masonry, (p, x, y) => [p.s / 6, y / 6])
  }
  for (const [a, b] of flights) flight(line(a, b), 0.8)
  const soil = 0x8a6440
  for (const [i, [x0, x1, z0, z1, y]] of shelves.entries()) {
    const w = x1 - x0,
      d = z1 - z0,
      cx = (x0 + x1) / 2
    box(plinth, cx, (y - 3) / 2, (z0 + z1) / 2, w, y + 3, d)
    if (i === 0) {
      // The stair head: parapets on its open sides.
      box(chalk, cx, y + 0.3, z1 - 0.15, w, 0.6, 0.3)
      box(chalk, x0 + 0.15, y + 0.3, (z0 + z1) / 2, 0.3, 0.6, d)
      boxes.push([x0, x1, z1 - 0.3, z1], [x0, x0 + 0.3, z0, z1])
      continue
    }
    // Paved walk along the front, raised beds behind it, broken by the cross-walks.
    const walk = line([x0, z1 - 0.7, y], [x1, z1 - 0.7, y])
    strip(walk, [0.7, 0.004], [-0.7, 0.004], slabMat, world, false)
    let from0 = x0
    for (const [a, b] of [...crosses[i], [x1, x1]]) {
      if (a - from0 > 0.1) {
        box(soil, (from0 + a) / 2, y - 0.08, (z0 + z1 - 1.4) / 2, a - from0, 0.4, d - 1.4)
        box(plinth, (from0 + a) / 2, y + 0.06, z1 - 1.48, a - from0, 0.16, 0.16)
      }
      if (b > a) strip(line([(a + b) / 2, z1 - 1.4, y], [(a + b) / 2, z0, y]), [(b - a) / 2, 0.004], [-(b - a) / 2, 0.004], slabMat, world, false)
      from0 = b
    }
    // Parapet along the front edge, open where a flight arrives from below.
    const open = i === 1 ? [-71.8, x0] : [x0, x0]
    const from = Math.max(x0, open[0])
    box(chalk, (from + x1) / 2, y + 0.28, z1 - 0.15, x1 - from, 0.56, 0.3)
    boxes.push([from, x1, z1 - 0.3, z1])
    // A row of lemon trees in the bed, clear of the flights.
    for (let x = x0 + 1.3; x < x1 - 0.9; x += 2.4) {
      if (crosses[i].some(([a, b]) => x > a - 0.8 && x < b + 0.8)) continue
      const z = z0 + 0.9 + rand() * 0.3
      cyl(x, y + 0.55, z, 0.09, 1.1, 0x6b4a2e)
      for (let k = 0; k < 3; k++) cluster('lemon', x, y + 1.7 + 0.12 * k, z, 2.1 - 0.2 * k, 1.6, (k * pi) / 3 + rand(), 0)
      circles.push([x, z, 0.35])
    }
    for (const x of [x0 + 0.5, x1 - 0.5]) {
      if (crosses[i].some(([a, b]) => x > a - 0.5 && x < b + 0.5)) continue
      ball(0xf1e5cf, x, y + 0.4, z1 - 0.55, 0.34, 0.4, 0.34)
      cluster('pink', x, y + 0.9, z1 - 0.55, 1, 0.8, 0, 0)
      circles.push([x, z1 - 0.55, 0.36])
    }
  }
  lamp(-66.2, TERR[0], -5.7)
  lamp(-69.4, TERR[2], -10.9)

  // 05 Mist Springs.
  {
    const [x0, x1, z0, z1] = SPRING,
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2
    box(plinth, cx, (SY - 2) / 2, cz, x1 - x0, SY + 2, z1 - z0)
    strip(line([x0, cz, SY], [x1, cz, SY]), [(z1 - z0) / 2 - 0.62, 0.004], [-(z1 - z0) / 2 + 0.62, 0.004], slabMat, world, false)
    // Wave border round the deck, as on the quay.
    for (const [a, b] of [
      [[x0, z1 - 0.31, SY], [x1, z1 - 0.31, SY]],
      [[x1, z0 + 0.31, SY], [x0, z0 + 0.31, SY]],
    ])
      strip(line(a, b), [0.31, 0.004], [-0.31, 0.004], borderMat, (p, x, y, z, j) => [p.s / 1.65, j ? 0.93 : 0.07], false)
    // Seaward balustrade with a gap where the boardwalk arrives.
    const [bx] = BOARDWALK[1]
    for (const [a, b] of [
      [x0, bx - 0.95],
      [bx + 0.95, x1],
    ]) {
      box(chalk, (a + b) / 2, SY + 0.5, z1 - 0.12, b - a, 0.12, 0.24)
      for (let x = a + 0.15; x < b; x += 0.42) cyl(x, SY + 0.24, z1 - 0.12, 0.07, 0.44, chalk)
      boxes.push([a, b, z1 - 0.3, z1])
    }
    box(chalk, x0 + 0.12, SY + 0.5, cz, 0.24, 0.12, z1 - z0)
    box(chalk, x1 - 0.12, SY + 0.5, cz, 0.24, 0.12, z1 - z0)
    boxes.push([x0, x0 + 0.3, z0, z1], [x1 - 0.3, x1, z0, z1])
    // Pools ringed with pebbles, milky warm water inside.
    for (const [x, z, r] of pools) {
      cyl(x, SY + 0.1, z, r, 0.05, 0x9fded6)
      cyl(x, SY + 0.06, z, r * 0.55, 0.05, 0x7fcfc8)
      const n = Math.round((2 * pi * r) / 0.34)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * pi + rand() * 0.1,
          s = 0.2 + rand() * 0.06
        ball(i % 5 ? 0xd9cbb8 : 0xbfae9c, x + (r + 0.08) * cos(a), SY + 0.12, z + (r + 0.08) * sin(a), s, 0.16, s)
      }
      circles.push([x, z, r + 0.2])
    }
    // Lanterns, towels on a rack and a bench facing the sea.
    lamp(x0 + 0.7, SY, z0 + 0.7)
    lamp(x1 - 0.7, SY, z0 + 0.7)
    lamp(40.9, SY, z1 - 0.7)
    for (const [x, c] of [
      [44.2, chalk],
      [44.7, 0xe6a184],
      [45.2, 0x9fc6d8],
    ])
      box(c, x, SY + 0.75, z0 + 0.45, 0.42, 0.7, 0.04)
    rod([43.8, SY + 1.12, z0 + 0.45], [45.6, SY + 1.12, z0 + 0.45], 0.03, navy)
    for (const x of [43.8, 45.6]) cyl(x, SY + 0.56, z0 + 0.45, 0.04, 1.12, navy)
    boxes.push([43.7, 45.7, z0, z0 + 0.7])
    box(oak, 41.2, SY + 0.42, z0 + 0.5, 1.6, 0.08, 0.45)
    for (const x of [40.6, 41.8]) box(navy, x, SY + 0.2, z0 + 0.5, 0.08, 0.4, 0.4)
    boxes.push([40.4, 42, z0, z0 + 0.75])
    cluster('pink', x0 + 0.6, SY + 1.1, cz, 1.4, 1.4, pi / 2, 0)
    cluster('pink', x1 - 0.6, SY + 1.1, cz + 1, 1.4, 1.4, pi / 2, 0)
    // Boardwalk on piles from the causeway.
    const walkway = line(...BOARDWALK)
    const l = walkway[walkway.length - 1].s
    const ang = atan2(BOARDWALK[1][0] - BOARDWALK[0][0], BOARDWALK[1][1] - BOARDWALK[0][1])
    for (let s = 0.15, i = 0; s < l; s += 0.3, i++) {
      const p = walkway.find((q) => q.s >= s)
      box(i % 3 ? 0xc99566 : 0xd9a878, p.x, p.y - 0.04, p.z, 1.6, 0.08, 0.28, 0, ang)
    }
    for (let s = 0.6; s < l; s += 2.2)
      for (const k of [1, -1]) {
        const p = walkway.find((q) => q.s >= s)
        cyl(p.x + k * p.nx * 0.85, p.y / 2 - 0.5, p.z + k * p.nz * 0.85, 0.1, p.y + 1, oak)
      }
  }
  flush()

  // Steam: soft sprites rise from each pool and fade.
  const puff = document.createElement('canvas')
  puff.width = puff.height = 64
  const g = puff.getContext('2d'),
    grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const puffMap = new T.CanvasTexture(puff)
  const steam = []
  for (const [x, z, r] of pools)
    for (let i = 0; i < 8; i++) {
      const sprite = new T.Sprite(new T.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, opacity: 0 }))
      sprite.userData = { x: x + (rand() - 0.5) * r, z: z + (rand() - 0.5) * r, phase: rand(), speed: 0.12 + rand() * 0.08 }
      scene.add(sprite)
      steam.push(sprite)
    }
  return function animateDistricts(t) {
    for (const s of steam) {
      const { x, z, phase, speed } = s.userData
      const life = (t * speed + phase) % 1
      s.position.set(x + 0.4 * sin(t * 0.5 + phase * 9) * life, SY + 0.2 + life * 2.6, z)
      s.scale.setScalar(0.9 + life * 2.2)
      s.material.opacity = 0.3 * sin(pi * life)
    }
  }
}
