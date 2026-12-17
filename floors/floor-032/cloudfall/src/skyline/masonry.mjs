// 虹瀑群峰 · 砌石與金屬構件。AI 協助，原版已由層主審閱。
import * as T from 'three'

const { sin, cos, PI } = Math
export const turn = 2 * PI
export const at = (a, r, y) => [r * sin(a), y, r * cos(a)]
const palette = {
  limestone: ['stone', 0xab9e86],
  foot: ['stone', 0x766f60],
  wall: ['stone', 0x8c8576],
  key: ['stone', 0xcdbfa0],
  wet: ['stone', 0x58615a],
  vault: ['stone', 0x615e54],
  iron: ['forge', 0x414342],
  seam: ['forge', 0x282f31],
  bronze: ['forge', 0xad8656],
  green: ['patina', 0x507e75],
  roof: ['patina', 0x395b59],
  pool: ['pool', 0x2f777a],
}
// 12 m repeat, 0.75 m courses. The same sampled relief drives the bump and albedo.
function courses(random) {
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let row = 0; row < 16; row++) {
    const joints = Array.from({ length: 8 }, (_, k) => 32 * k + Math.floor(8 * random()))
    const tone = joints.map(() => random() * 27)
    joints.push(n + joints[0])
    for (let k = 0; k < 8; k++)
      for (let x = joints[k]; x < joints[k + 1]; x++)
        for (let y = 0; y < 16; y++) {
          const i = ((row * 16 + y) * n + ((x + row * 15) % n)) * 4
          const edge = Math.min(y, 15 - y, x - joints[k], joints[k + 1] - 1 - x)
          const crack = edge < 1 ? 64 + 48 * random() : edge === 1 ? 9 : 0
          const veins = 8 * sin(x * 0.37 + sin(y * 0.21 + row) * 2) + 5 * sin(x * 0.6 + y * 0.47 + row)
          const v = 190 + tone[k] + 26 * random() + veins - crack
          pixels.set([v, v, v, 255], i)
        }
  }
  const t = new T.DataTexture(pixels, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.needsUpdate = true
  return t
}

export function yard(root, rng) {
  const groups = new Map(),
    tint = new T.Color()
  const tex = courses(rng)
  const mats = {
    stone: { roughness: 0.89, map: tex, bumpMap: tex, bumpScale: 0.12 },
    forge: { metalness: 0.54, roughness: 0.54 },
    patina: { metalness: 0.32, roughness: 0.52 },
    pool: { roughness: 0.21, metalness: 0.08 },
  }
  const normal = new T.Vector3(),
    ab = new T.Vector3(),
    ac = new T.Vector3()
  function face(id, p, q, r, s, shade = 1) {
    const [kind, color] = palette[id]
    if (!groups.has(kind)) groups.set(kind, { xyz: [], rgb: [], uv: [], index: [] })
    const { xyz, rgb, uv, index } = groups.get(kind)
    ab.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    ac.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])
    normal.crossVectors(ab, ac).normalize()
    const offset = xyz.length / 3
    tint.setHex(color).multiplyScalar(shade)
    const horizontal = Math.abs(normal.y) > 0.72
    const ang = Math.atan2(normal.x, normal.z)
    const a = horizontal ? 1 : cos(ang),
      b = horizontal ? 0 : -sin(ang)
    for (const v of s ? [p, q, r, s] : [p, q, r]) {
      xyz.push(...v)
      rgb.push(tint.r, tint.g, tint.b)
      uv.push((a * v[0] + b * v[2]) / 12, (horizontal ? v[2] : v[1]) / 12)
    }
    index.push(offset, offset + 1, offset + 2)
    if (s) index.push(offset, offset + 2, offset + 3)
  }
  // Sections [left angle, right angle, inside radius, outside radius, elevation].
  const section = ([l, r, i, o, y]) => [at(l, o, y), at(r, o, y), at(r, i, y), at(l, i, y)]
  function block(id, base, cap, ends = true, sides = true) {
    const [a, b, c, d] = base,
      [e, f, g, h] = cap
    face(id, a, b, f, e)
    face(id, d, h, g, c, 0.66)
    if (sides) {
      face(id, b, c, g, f, 0.82)
      face(id, a, e, h, d, 0.82)
    }
    if (ends) face(id, e, f, g, h, 1.07)
    if (ends !== null) face(id, a, d, c, b, 0.53)
  }
  const loft = (id, p, q) => block(id, section(p), section(q))
  function span(id, l, r, i, o, b, t) {
    loft(id, [l, r, i, o, b], [l, r, i, o, t])
  }
  function belt(id, i, o, b, t, steps = 64) {
    for (let j = 0; j < steps; j++) {
      const base = [(turn * j) / steps, (turn * (j + 1)) / steps, i, o]
      block(id, section([...base, b]), section([...base, t]), true, false)
    }
  }
  function tube(id, points, radius, segments = 8) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      false,
      'centripetal',
    )
    const g = new T.TubeGeometry(path, 2 * (points.length - 1), radius, segments, false)
    const a = g.getAttribute('position')
    for (let j = 0; j < a.count - segments - 1; j++)
      if ((j + 1) % (segments + 1)) {
        const v = (k) => [a.getX(k), a.getY(k), a.getZ(k)]
        face(id, v(j), v(j + 1), v(j + segments + 2), v(j + segments + 1))
      }
    g.dispose()
  }
  // Discrete voussoirs, relieved intrados, optional matching masonry up to the cornice.
  function arch(angle, i, o, half, spring, rise, thick, ceiling, steps = 14) {
    const pt = (u, outer) => [
      angle + (half + (outer * thick) / o) * sin(u),
      spring + (rise + outer * thick) * cos(u),
    ]
    const slice = ([a, y], [b, z], ri, ro) => [at(a, ro, y), at(b, ro, z), at(b, ri, z), at(a, ri, y)]
    for (let n = 0; n < steps; n++) {
      const u = PI * (n / steps - 0.5),
        v = u + PI / steps
      const a = pt(u, 0),
        b = pt(v, 0),
        c = pt(u, 1),
        d = pt(v, 1)
      const key = Math.abs(n + 0.5 - steps * 0.5) < 1
      block(
        key ? 'key' : n % 3 ? 'limestone' : 'wall',
        slice(a, b, i, o + (key ? 0.48 : 0)),
        slice(c, d, i, o + (key ? 0.48 : 0)),
        !ceiling,
        true,
      )
      if (ceiling)
        block(
          'wall',
          slice(c, d, i, o - 0.85),
          slice([c[0], ceiling], [d[0], ceiling], i, o - 0.85),
          null,
          false,
        )
    }
  }
  function center(id, r, y) {
    for (let i = 0; i < 16; i++) {
      const a = (turn * i) / 16,
        b = (turn * (i + 1)) / 16
      face(id, at(a, r, y), at(b, r, y), [0, y, 0])
      face(id, at(a, r, y - 0.2), at(b, r, y - 0.2), at(b, r, y), at(a, r, y))
    }
  }
  function bake() {
    let triangles = 0
    for (const [kind, { xyz, rgb, uv, index }] of groups) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(index)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      const m = new T.MeshStandardMaterial({ vertexColors: true, ...mats[kind] })
      // Depth and dampness are baked into the vertex tint. Upper lips retain warm highlights.
      if (kind === 'stone') {
        const pos = g.attributes.position,
          col = g.attributes.color
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i),
            r = Math.hypot(pos.getX(i), pos.getZ(i))
          const shade = 0.52 + 0.48 * T.MathUtils.smoothstep(y, 0, 23)
          const recess = r > 25 && r < 62 && y < 306 ? 0.69 : 1
          col.setXYZ(
            i,
            col.getX(i) * shade * recess,
            col.getY(i) * Math.pow(shade, 0.82) * recess,
            col.getZ(i) * Math.pow(shade, 0.75) * recess,
          )
        }
      }
      const mesh = new T.Mesh(g, m)
      mesh.name = '集水庭 · ' + kind
      mesh.receiveShadow = true
      mesh.castShadow = kind !== 'pool'
      root.add(mesh)
      triangles += index.length / 3
    }
    groups.clear()
    return {
      triangles,
      dispose() {
        for (const m of root.children) {
          m.geometry.dispose()
          m.material.dispose()
        }
        root.clear()
        tex.dispose()
      },
    }
  }
  return { span, belt, loft, tube, arch, bake, center }
}
