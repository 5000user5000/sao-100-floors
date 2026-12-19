// ai_assisted: true · human_reviewed: false
// Geometry, terrain, vegetation and daylight stay outside the creature module.
import * as T from 'three'
function random32(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0
    return n / 4294967296
  }
}
const { min, max, pow, sin, cos, PI, abs } = Math
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const col = c => new T.Color(c)
const mix = (a, b, t) => col(a).lerp(col(b), t)
const clamp = x => max(0, min(1, x))
const step = (a, b, x) => {
  let t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function patch(x, z) {
  return (
    0.54 +
    0.18 * sin(x * 6 + sin(z * 7)) +
    0.11 * cos(z * 9 - x * 4) +
    0.06 * sin(22 * x + 13 * z) +
    0.04 * cos(36 * z + 27 * x)
  )
}
function h(x, z) {
  let r = abs(x),
    edge = step(0.35, 1, r)
  const brook = step(-0.58, -0.85, x) * step(-2.4, -1.8, x)
  return (
    -(brook * 0.13) +
    edge * (0.04 * patch(x, z) + 0.012 * sin(z * 8)) +
    step(1.25, 5, r) * (0.7 + 0.28 * sin(z * 2 + x))
  )
}
function groundTexture() {
  const N = 512,
    bytes = new Uint8Array(N * N * 4),
    rng = random32(1210)
  const field = Float32Array.from({ length: N * N }, () => rng() - 0.5)
  const sample = (x, y) => field[(x & 511) + ((y & 511) << 9)]
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let n = sample(x, y) * 0.2
      for (let s = 1; s <= 6; s++) {
        const k = 1 << s,
          u = x / k,
          v = y / k,
          a = Math.floor(u),
          b = Math.floor(v)
        const f = (i, j) => sample((i * k) % N, (j * k) % N)
        n +=
          0.19 *
          ((1 - u + a) * (f(a, b) * (1 - v + b) + f(a, b + 1) * (v - b)) +
            (u - a) * (f(a + 1, b) * (1 - v + b) + f(a + 1, b + 1) * (v - b)))
      }
      const k = 4 * (x + y * N)
      bytes[k] = max(80, min(255, 206 + n * 134))
      bytes[k + 1] = max(80, min(255, 209 + n * 136))
      bytes[k + 2] = max(65, min(255, 199 + n * 112))
      bytes[k + 3] = 255
    }
  const tex = new T.DataTexture(bytes, N, N)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(12, 16)
  tex.needsUpdate = true
  tex.generateMipmaps = true
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.anisotropy = 4
  return tex
}
function batch(group, geometry, material, list, receive = true) {
  if (!list.length) return
  const obj = new T.Object3D(),
    mesh = new T.InstancedMesh(geometry, material, list.length)
  list.forEach(([x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0], i) => {
    obj.position.set(x, y, z)
    obj.scale.set(sx, sy, sz)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
    mesh.setColorAt(i, color?.isColor ? color : col(color))
  })
  mesh.receiveShadow = receive
  group.add(mesh)
  return mesh
}
function foliage(fern = false) {
  const pos = [],
    colors = [],
    idx = []
  const point = (x, y, z, c) => {
    pos.push(x, y, z)
    colors.push(...c.toArray())
    return pos.length / 3 - 1
  }
  const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c)
  if (!fern) {
    for (let j = 0; j < 4; j++) {
      let t = j / 3,
        w = 0.5 * (1 - 0.9 * t * t)
      for (const side of [-1, 1])
        point(side * w, t - 0.15 * t * t, t * t * 0.39, mix(0x66886b, 0xfffbd0, t))
      if (j) quad(2 * j - 2, 2 * j - 1, 2 * j, 2 * j + 1)
    }
  } else {
    const centre = t => [0, 1.2 * t - 0.88 * t * t, t * 0.89]
    for (let j = 0; j <= 14; j++) {
      const t = j / 14,
        [, y, z] = centre(t),
        u = point(-0.011 * (1 - 0.9 * t), y, z, col(0xc2d294))
      point(0.011 * (1 - 0.9 * t), y, z, col(0xf8f4bf))
      if (j) quad(u - 2, u - 1, u, u + 1)
      if (j < 2) continue
      for (const s of [-1, 1]) {
        const len = 0.195 * pow(Math.sin(t * 0.98 * PI), 0.69) + 0.012
        const a = point(0, y, z, col(0x699074)),
          b = point(len * s * 0.47, y + 0.025, z + len * 0.12, col(0xa1b881))
        const c = point(len * s * 0.53, y + 0.04, z + 0.055 + len * 0.14, col(0xfffcd8)),
          d = point(s * len, y + 0.023, z + 0.046 + len * 0.28, col(0xf1ffbd))
        quad(a, b, c, d)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
function grove(world, treePlane) {
  const rng = random32(35035),
    uni = (lo, hi) => lo + rng() * (hi - lo),
    turn = () => rng() * 2 * PI
  const trees = [],
    canopy = [],
    banks = [],
    pebbles = [],
    light = [],
    grass = [],
    ferns = [],
    stems = [],
    petals = [],
    centres = []
  const plain = new T.MeshLambertMaterial(),
    green = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const rolls = new T.PlaneGeometry(12, 16, 208, 266).rotateX(-PI / 2)
  const p = rolls.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      a = patch(x, z)
    p.setY(i, h(x, z))
    const path = step(0.036, 0.36, abs(x + 0.029 * sin(z * 12))) + a * 0.64 - 0.16
    const c = mix(0x967247, 0x6c9046, clamp(path)).lerp(col(0x35563c), clamp(0.8 - a) * 0.65)
    c.multiplyScalar(
      (0.6 + 0.48 * a + 0.23 * sin(x * 9 - z * 3.7) + 0.16 * cos(9 * z + x * 16)) *
        (1 - 0.54 * step(0.4, 1.8, abs(x)))
    )
    colors.push(...c.toArray())
  }
  rolls.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  rolls.computeVertexNormals()
  const plane = new T.Mesh(
    rolls,
    new T.MeshStandardMaterial({ map: groundTexture(), vertexColors: true, roughness: 0.97 })
  )
  plane.receiveShadow = true
  world.add(plane)
  const water = new T.Mesh(
    new T.PlaneGeometry(1.7, 16),
    new T.MeshStandardMaterial({ color: 0x397f7d, roughness: 0.7, metalness: 0 })
  )
  water.rotation.x = -PI / 2
  water.position.set(-1.39, -0.042, 0)
  world.add(water)
  for (let i = 0; i < 520; i++) {
    light.push([
      uni(-1.82, -0.7),
      -0.041,
      uni(-7, 7),
      uni(0.003, 0.023),
      0.0006,
      uni(0.01, 0.14),
      mix(0x6eb1ac, 0xf0f6d8, rng() ** 3),
      0,
      uni(-0.22, 0.21),
    ])
  }
  for (let i = 0; i < 340; i++) {
    const r = uni(1.8, 7),
      a = turn(),
      x = cos(a) * r,
      z = sin(a) * r
    if (abs(x) < 1.65 || (x < 0.07 && x > -2.1 && abs(z) < 4.2)) continue
    const width = uni(0.048, 0.164),
      height = uni(2.1, 5),
      y = h(x, z)
    trees.push([
      x,
      y + 0.42 * height,
      z,
      width,
      height,
      width,
      mix(0x102b27, 0x493929, rng()),
      uni(-0.15, 0.15),
      turn(),
      uni(-0.14, 0.14),
    ])
    for (let j = 0; j < 3; j++)
      canopy.push([
        x + uni(-0.49, 0.49),
        y + uni(1.55, 2.85),
        z + uni(-0.67, 0.67),
        uni(0.4, 1.6),
        uni(0.44, 1),
        uni(0.45, 1.4),
        mix(0x114942, 0x91ab4f, rng()),
        rng(),
        turn(),
      ])
    for (let j = 0; j < 9; j++)
      canopy.push([
        x + uni(-0.45, 0.45),
        y + uni(-0.11, 0.17),
        z + uni(-0.58, 0.58),
        uni(0.08, 0.3),
        uni(0.04, 0.28),
        uni(0.065, 0.27),
        mix(0x14453b, 0x587335, rng() ** 1.8),
        rng(),
        turn(),
      ])
  }
  for (let i = 0; i < 300; i++) {
    const z = uni(-6, 6),
      x = (i % 2 ? -0.71 : -1.89) + uni(-0.14, 0.14),
      r = 0.025 + 0.14 * rng() ** 2
    banks.push([
      x,
      h(x, z) - 0.014,
      z,
      r,
      r * uni(0.4, 1.1),
      r * uni(0.4, 1.3),
      mix(0x2c4843, 0x86916f, rng()),
      rng() * 0.4,
      turn(),
    ])
  }
  for (let i = 0; i < 1800; i++) {
    const z = uni(-5, 5),
      x = uni(-0.64, 0.76),
      r = (0.003 + 0.023 * rng() ** 3) * (0.35 + 0.65 * step(0.15, 0.36, abs(x)))
    pebbles.push([
      x,
      h(x, z) - r * 0.1,
      z,
      r,
      r * uni(0.15, 0.42),
      r * uni(0.52, 1.06),
      mix(0x524931, 0xc2ac7a, rng()),
      0.23,
      turn(),
    ])
  }
  for (let j = 0; j < 1820; j++) {
    const x = uni(-0.66, 1.12),
      z = uni(-4.5, 4.5)
    if (abs(x) < 0.19 && rng() < 0.91) continue
    const size = uni(0.01, 0.105) * (0.18 + 0.82 * step(0.14, 0.51, abs(x))) * (0.65 + 0.54 * patch(x, z)),
      t = turn()
    for (let k = 0; k < 8; k++) {
      let u = x + uni(-0.025, 0.025),
        v = z + uni(-0.027, 0.027),
        d = size * uni(0.5, 1.3),
        a = t + k * 0.8
      grass.push([
        u,
        h(u, v) - 0.003,
        v,
        d * uni(0.11, 0.25),
        d,
        d,
        mix(0x3c743d, 0xc1c967, rng()),
        uni(-0.2, 0.87),
        a,
        uni(-0.32, 0.32),
      ])
    }
    if (j % 7 === 0 && abs(x) > 0.31 && size > 0.035) {
      const y = h(x, z),
        height = size * 1.36,
        fc = rng() < 0.7 ? 0xfdf3d5 : 0xadcfff
      stems.push([x, y + height * 0.5, z, 0.0009, height, 0.0009, 0x418348])
      centres.push([x, y + height, z, 0.004, 0.003, 0.004, 0xffbd35])
      for (let k = 0; k < 6; k++) {
        let a = t + (k * PI) / 3
        petals.push([
          x + sin(a) * 0.006,
          y + height,
          z + cos(a) * 0.006,
          0.0034,
          0.002,
          0.0066,
          fc,
          -0.2,
          a,
          0.2,
        ])
      }
    }
  }
  for (let j = 0; j < 116; j++) {
    let x = j % 2 ? uni(-0.63, -0.39) : uni(0.43, 1.11),
      z = uni(-4.8, 4.8)
    const s = uni(0.12, 0.31),
      a = turn()
    if (x > 0.36 && z > -0.22 && z < 0.92) continue
    for (let k = 0; k < 6; k++) {
      let r = s * uni(0.73, 1.07)
      ferns.push([
        x,
        h(x, z),
        z,
        r,
        r * uni(0.85, 1.25),
        r,
        mix(0x146745, 0x8db042, rng()),
        uni(-0.65, 0.18),
        a + k * 1.047,
        uni(-0.25, 0.25),
      ])
    }
  }
  for (let j = 0; j < 460; j++) {
    const x = uni(-2.54, -1.86),
      z = uni(-6, 6),
      s = uni(0.08, 0.38)
    ferns.push([x, h(x, z), z, s, s * 1.3, s, mix(0x155840, 0x839835, rng()), uni(-1.16, -0.22), turn()])
  }
  const rock = new T.IcosahedronGeometry(1, 1),
    chip = new T.IcosahedronGeometry(1, 0)
  const canopyMaterial = plain.clone()
  canopyMaterial.clippingPlanes = [treePlane]
  batch(world, new T.CylinderGeometry(0.63, 1, 1, 9), canopyMaterial, trees, false)
  batch(world, chip, canopyMaterial, canopy, false)
  batch(world, rock, plain, banks)
  batch(world, chip, plain, pebbles)
  batch(world, chip, new T.MeshBasicMaterial(), light, false)
  batch(world, foliage(), green, grass)
  batch(world, foliage(true), green, ferns)
  batch(world, new T.CylinderGeometry(0.65, 1, 1, 4), plain, stems)
  batch(world, chip, plain, petals)
  batch(world, chip, plain, centres)
}
export function habitat(scene) {
  const world = new T.Group()
  const treePlane = new T.Plane()
  scene.add(world)
  grove(world, treePlane)
  const key = new T.DirectionalLight(0xffefd8, 2.8),
    sky = new T.HemisphereLight(0xeaf6ff, 0xb9bea0, 1.14),
    rim = new T.DirectionalLight(0xffe3af, 2.85)
  rim.position.set(-1, 0.83, -0.86)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, {
    left: -0.85,
    right: 0.85,
    bottom: -0.85,
    top: 0.85,
    near: 0.05,
    far: 6,
  })
  key.shadow.normalBias = 0.001
  key.shadow.bias = -0.00012
  key.shadow.radius = 3.6
  scene.add(key, key.target, sky, rim)
  scene.background = col(0x99c9bd)
  scene.fog = new T.Fog(0x83b4a6, 1.5, 7.3)
  let wet = false
  function update(t, z, rain) {
    key.position.set(0.65, 2.65, z + 1.34)
    key.target.position.z = z
    if (wet !== rain) {
      wet = rain
      key.color.setHex(wet ? 0xd9e9ff : 0xffefd8)
      key.intensity = wet ? 1.84 : 2.8
      sky.color.setHex(wet ? 0xd4f3ff : 0xeaf6ff)
      sky.intensity = wet ? 1.48 : 1.14
      rim.color.setHex(wet ? 0xbdeeff : 0xffe3af)
      scene.fog.color.setHex(wet ? 0x86adae : 0x83b4a6)
      scene.fog.far = wet ? 5.3 : 7.3
    }
  }
  return { world, key, update, treePlane }
}
