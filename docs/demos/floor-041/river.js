// The mill stream from Mirror Lake to the harbour. The curve and the lake
// outline match coast-plan.svg. Water levels only ever fall towards the sea.
const curves = [
  [138, -127, 140, -110, 160, -108, 142, -93],
  [142, -93, 124, -78, 126.5, -86, 126, -75],
  [126, -75, 125.5, -64, 129, -44, 113, -29],
  [113, -29, 105, -21.5, 114, -4, 97, 9],
  [97, 9, 92.33, 12, 87.67, 15, 83, 18],
]
const lakePath = [
  [117, -148, 111, -161, 137, -165], [137, -165, 145.5, -170, 154, -175], [154, -175, 165.5, -170.5, 177, -166],
  [177, -166, 205, -157, 187, -137], [187, -137, 184, -129, 181, -121], [181, -121, 164, -105, 150, -122],
  [150, -122, 137.5, -123.5, 125, -125], [125, -125, 121, -136.5, 117, -148],
]
export const riverHalf = 2.75, lakeLevel = 40.12
const seaLevel = -1.06, reach = 3.4
const clamp = t => Math.min(1, Math.max(0, t))
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t) }

const points = []
for (const [ax, az, bx, bz, cx, cz, dx, dz] of curves) for (let i = 0; i < 160; i++) {
  const t = i / 160, u = 1 - t
  points.push([u ** 3 * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t ** 3 * dx,
    u ** 3 * az + 3 * u * u * t * bz + 3 * u * t * t * cz + t ** 3 * dz])
}
// Even half-metre stations, so the flow keeps one speed along every bend.
const stations = [[...points[0]]]
let carry = 0
for (let i = 1; i < points.length; i++) {
  const [x, z] = points[i - 1], [u, v] = points[i], length = Math.hypot(u - x, v - z)
  let at = .5 - carry
  for (; at <= length; at += .5) stations.push([x + (u - x) * at / length, z + (v - z) * at / length])
  carry = length - at + .5
}
stations.forEach((p, i) => {
  const a = stations[Math.max(0, i - 1)], b = stations[Math.min(stations.length - 1, i + 1)]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  p.push((b[0] - a[0]) / length, (b[1] - a[1]) / length)
})
const lake = lakePath.flatMap(([ax, az, bx, bz, cx, cz]) => Array.from({length: 12}, (_, i) => {
  const t = i / 12, u = 1 - t
  return [u * u * ax + 2 * u * t * bx + t * t * cx, u * u * az + 2 * u * t * bz + t * t * cz]
}))

const cells = new Map(), key = (x, z) => Math.floor(x / 8) * 512 + Math.floor(z / 8)
stations.forEach(([x, z], i) => {
  for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
    const id = key(x + 8 * u, z + 8 * v)
    if (!cells.has(id)) cells.set(id, [])
    cells.get(id).push(i)
  }
})
function nearest(x, z) {
  let best = 64, index = -1
  for (const i of cells.get(key(x, z)) ?? []) {
    const d = (x - stations[i][0]) ** 2 + (z - stations[i][1]) ** 2
    if (d < best) { best = d; index = i }
  }
  if (index < 0) return null
  // Refine along the tangent, so the bank does not step between stations.
  const [sx, sz, dx, dz] = stations[index], along = (x - sx) * dx + (z - sz) * dz
  return {s: Math.min(stations.length - 1, Math.max(0, index + 2 * along)), d: Math.abs((z - sz) * dx - (x - sx) * dz)}
}
// Metres inside the lake outline, or a negative distance to it.
function lakeDepth(x, z) {
  if (x < 104 || x > 204 || z < -182 || z > -104) return -99
  let inside = false, best = Infinity
  for (let i = 0; i < lake.length; i++) {
    const [ax, az] = lake[i], [bx, bz] = lake[(i + 1) % lake.length]
    if (az > z !== bz > z && x < ax + (z - az) * (bx - ax) / (bz - az)) inside = !inside
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))
    best = Math.min(best, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)))
  }
  return inside ? best : -best
}
export const riverDistance = (x, z) => Math.min((nearest(x, z)?.d ?? 99) - riverHalf, -lakeDepth(x, z))

export function createRiver(base) {
  // Take the lowest ground across the channel, then never let it rise again.
  const levels = stations.map(([x, z, dx, dz]) => lakeDepth(x, z) > .4 ? lakeLevel :
    Math.max(seaLevel, Math.min(...[-2.75, -1.4, 0, 1.4, 2.75].map(v => base(x - dz * v, z + dx * v))) - .55))
  for (let i = 1; i < levels.length; i++) levels[i] = Math.min(levels[i], levels[i - 1])
  let eased = levels.map((_, i) => {
    let sum = 0, count = 0
    for (let j = Math.max(0, i - 6); j <= Math.min(levels.length - 1, i + 6); j++) { sum += levels[j]; count++ }
    return sum / count
  })
  eased = eased.map((level, i) => Math.min(level, levels[i] + .25))
  for (let i = 1; i < eased.length; i++) eased[i] = Math.min(eased[i], eased[i - 1])
  // Break a steep run into short falls with a level pool below each one.
  const drops = []
  for (let i = 0; i < eased.length;) {
    if (eased[i] - eased[Math.min(eased.length - 1, i + 8)] < 1.15) { i++; continue }
    let end = i
    while (end < eased.length - 1 && end - i < 13 && eased[i] - eased[end] < 3) end++
    const top = eased[i], low = eased[end]
    if (top - low < .8) { i = end + 1; continue }
    for (let j = i; j <= end; j++) eased[j] = top + (low - top) * smooth((j - i) / 3)
    drops.push({i: i + 3, height: top - low})
    i = end
  }
  const level = s => {
    const i = Math.floor(s), t = s - i
    return eased[i] + ((eased[i + 1] ?? eased[i]) - eased[i]) * t
  }
  function height(x, z) {
    let y = base(x, z)
    const depth = lakeDepth(x, z)
    if (depth > -1) y = Math.min(y, lakeLevel + .25 - 1.5 * smooth((depth + .6) / 3.4))
    const near = nearest(x, z)
    if (!near || near.d > riverHalf + reach || depth > -.6 && near.d > riverHalf) return y
    const w = level(near.s)
    if (near.d <= riverHalf) return Math.min(y, w - .85 + .97 * smooth((near.d - 1.1) / (riverHalf - 1.1)))
    return w + .12 + (Math.max(y, w + .3) - w - .12) * smooth((near.d - riverHalf) / reach)
  }
  return {height, stations, levels: eased, drops, lake}
}

// The surface is a ribbon with its own metres along and across the stream, so
// ripples follow the bends. The bed and the banks stay part of the terrain.
export function riverWater({T, scene, river, clock, noise, twilight, cityLight}) {
  const {stations, levels, lake} = river
  const position = [], flow = [], index = [], across = 10
  let first = 0
  while (levels[first] === lakeLevel && levels[first + 8] === lakeLevel) first++
  first = Math.max(0, first - 6)
  for (let i = first; i < stations.length; i++) {
    const [x, z, dx, dz] = stations[i]
    const fall = Math.max(0, levels[Math.max(0, i - 1)] - levels[Math.min(levels.length - 1, i + 1)])
    // Foam gathers just below each drop and thins out through the pool.
    let foam = 0
    for (const drop of river.drops) {
      const past = (i - drop.i) * .5
      if (past > -2 && past < 5) foam = Math.max(foam, Math.min(1, drop.height / 2) * (past < 0 ? 1 + past / 2 : 1 - past / 5))
    }
    for (let k = 0; k <= across; k++) {
      const v = (k / across * 2 - 1) * (riverHalf + .3)
      position.push(x - dz * v, levels[i] - (i < first + 4 ? .015 : 0), z + dx * v)
      flow.push(i * .5, v, Math.min(1, fall * 1.4), foam)
      if (i > first && k) {
        const a = position.length / 3 - 1, b = a - across - 1
        index.push(b - 1, a - 1, a, b - 1, a, b)
      }
    }
  }
  const start = position.length / 3
  const shape = T.ShapeUtils.triangulateShape(lake.map(([x, z]) => new T.Vector2(x, z)), [])
  for (const [x, z] of lake) { position.push(x, lakeLevel, z); flow.push(x, z, -1, 0) }
  for (const [a, b, c] of shape) index.push(start + a, start + b, start + c)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(position.map((_, i) => i % 3 === 1 ? 1 : 0), 3))
  geometry.setAttribute('flow', new T.Float32BufferAttribute(flow, 4))
  geometry.setIndex(index)
  const material = new T.MeshStandardMaterial({color: 0xffffff, roughness: .16, metalness: 0, transparent: true, depthWrite: false, side: T.DoubleSide})
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {riverTime: clock, riverNoise: {value: noise}, riverDusk: twilight})
    shader.vertexShader = 'attribute vec4 flow;varying vec4 stream;varying vec3 riverPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n stream=flow;riverPoint=position;')
    shader.fragmentShader = `
      varying vec4 stream;varying vec3 riverPoint;
      uniform float riverTime,riverDusk;uniform sampler2D riverNoise;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      bool still=stream.z<-.5;
      float rush=still ? 0. : stream.z, side=still ? 0. : abs(stream.y)/${riverHalf.toFixed(2)};
      // Two layers drift past each other. Fast water stretches them lengthwise.
      float speed=still ? .12 : 1.1;
      vec2 course=still ? riverPoint.xz : vec2(stream.y,stream.x);
      vec2 stretch=mix(vec2(.11,.085),vec2(.23,.035),rush);
      vec3 ripplesA=texture2D(riverNoise,course*stretch-vec2(0.,riverTime*speed*stretch.y)).rgb-.5;
      vec3 ripplesB=texture2D(riverNoise,course*stretch*2.3+vec2(.37,-riverTime*speed*1.45*stretch.y*2.3)).rgb-.5;
      vec2 chop=ripplesA.rg+.6*ripplesB.gb;
      float shallow=still ? 0. : smoothstep(.45,1.,side+ripplesA.b*.3);
      vec3 body=mix(vec3(.016,.27,.31),vec3(.08,.42,.39),shallow);
      body+=vec3(.05,.17,.165)*(ripplesA.g+ripplesB.r);
      float lace=smoothstep(.05,.24,ripplesB.g+.7*ripplesA.b);
      float edge=still ? 0. : smoothstep(.83,1.,side+.22*ripplesB.r)*.34;
      float foam=clamp(rush*(.8+lace*.5+ripplesA.r)+stream.w*(lace*1.2+.4)+edge*(.4+lace),0.,1.);
      if(still) foam=0.;
      diffuseColor.rgb=mix(body,vec3(.82,.93,.94),foam);
      diffuseColor.a=mix(mix(.95,.62,shallow),.97,foam);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=normalize(normal+(viewMatrix*vec4(chop.x,0.,chop.y,0.)).xyz*mix(.2,.5,rush));
    `).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.8,foam);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.05+.17*foam)+riverDusk*(vec3(.012,.085,.13)*(.8+chop.x+chop.y)+vec3(.05,.10,.13)*foam);')
    cityLight?.apply(shader, 'riverPoint', twilight)
  }
  const water = new T.Mesh(geometry, material)
  water.name = 'Mill stream'
  water.receiveShadow = true
  water.renderOrder = 1
  scene.add(water)
  return water
}

// Boulders hold the outside of each bend and frame every fall. Reeds and
// flowers fill the quiet stretches between them.
export function dressBanks({kit, batch, river, elevation, clear, plant}) {
  const {leaf, cluster} = batch
  let seed = 7717, count = 0
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const {stations, levels, drops} = river
  const at = (i, v) => {
    const [x, z, dx, dz] = stations[Math.min(stations.length - 1, Math.max(0, i))]
    return [x - dz * v, z + dx * v]
  }
  for (let i = 16; i < stations.length; i += 2) for (const side of [-1, 1]) {
    if (levels[i] >= lakeLevel - .02) continue
    const out = riverHalf + .1 + random() * 1.1, [x, z] = at(i, side * out), roll = random()
    if (!clear(x, z, .5)) continue
    const y = elevation(x, z), a = random() * Math.PI * 2
    if (roll < .42) {
      const r = .28 + random() * random() * .85
      kit.rock(x, y - .12 * r, z, r, .6 + random() * .45, a)
      count++
    } else if (roll < .74) {
      for (let k = 0; k < 4; k++) {
        const s = .5 + random() * .55
        leaf([0x3f7040, 0x5b8a3f, 0x7c9a4a][k % 3], x + (random() - .5) * .9, y + s * .55, z + (random() - .5) * .9, .14, s, .14, .18 * (random() - .5), a)
      }
    } else if (roll < .86) cluster(roll < .8 ? 'grove' : 'pink', x, y + .45, z, 1.7, 1.15, a)
  }
  for (const {i, height} of drops) for (const side of [-1, 1]) {
    const [x, z] = at(i - 2, side * (riverHalf - .1)), r = .75 + random() * .5
    kit.rock(x, levels[Math.max(0, i - 3)] - .7, z, r, 1.15 + random() * .35, random() * 6)
    const [u, v] = at(i, side * (riverHalf + .1))
    kit.rock(u, levels[i] - .35, v, r * .8, .9 + height * .12, random() * 6)
    // One low boulder splits the lip, so a fall never reads as a flat sheet.
    if (side > 0) {
      const [m, n] = at(i - 3, (random() - .5) * 2.4)
      kit.rock(m, levels[Math.max(0, i - 4)] - .55, n, .55, 1.15, random() * 6)
    }
    count += 2
  }
  for (let i = 40; i < stations.length; i += 23) {
    const [x, z] = at(i, (i % 2 ? 1 : -1) * (riverHalf + 2.6 + random()))
    if (levels[i] < lakeLevel - .02 && clear(x, z, 1.5)) plant('oak', x, elevation(x, z) - .1, z, .55 + random() * .35)
  }
  return count
}
