// AI 協作，未人工審閱。四格共用材質，分高度批次。模型與碰撞共用右手公尺座標。
import * as T from 'three'
import { rain } from '../../../src/tower/rain.mjs'
import { at, TAU } from '../../../src/tower/profile.mjs'

const colors = {
  granite: 0x6b898b,
  chalk: 0xc8d0c2,
  shadow: 0x465858,
  silt: 0x507275,
  sand: 0xa6b8ad,
  lichen: 0x53633e,
  deep: 0x35433f,
  wet: 0x415554,
  slate: 0x587476,
  tile: 0x80a1a0,
  wood: 0x754435,
  brass: 0xcf9852,
  copper: 0xac673a,
  patina: 0x298278,
  iron: 0x373c3e,
  verdigris: 0x62aca2,
  mist: 0xb2e9dd,
  leaf: 0x518144,
  frond: 0x91ac5e,
  lamp: 0xffb24b,
  water: 0x36838d,
  film: 0x91b5a7,
}
// 集水庭的亮灰石板、氧化銀邊和淺色水道沿用塔身批次與 UV。
const silver = {
  ...colors,
  granite: 0xb7bec3,
  chalk: 0xebece8,
  shadow: 0x707887,
  silt: 0x89979e,
  sand: 0xd6d5c9,
  slate: 0x8798a4,
  tile: 0xb6c9d0,
  brass: 0xd9cbab,
  copper: 0x9e9283,
  patina: 0x69959f,
  verdigris: 0x99c4c9,
  water: 0x538fa7,
}
const types = {
  brass: 'metal',
  copper: 'metal',
  patina: 'metal',
  iron: 'metal',
  verdigris: 'metal',
  leaf: 'leaves',
  frond: 'leaves',
  lamp: 'glow',
  mist: 'glow',
  water: 'wet',
  film: 'film',
}
const { sin, cos } = Math
function texture(random) {
  const n = 512,
    data = new Uint8Array(n * n * 4)
  for (let j = 0; j < 16; j++) {
    const seams = Array.from({ length: 8 }, (_, i) =>
        Math.floor(i * 64 + random() * 15),
      ),
      offset = (j % 2) * 32
    seams.push(n + seams[0])
    for (let s = 0; s < 8; s++) {
      const value = 188 + random() * 39
      for (let x = seams[s]; x < seams[s + 1]; x++)
        for (let y = 0; y < 32; y++) {
          const i = 4 * ((32 * j + y) * n + ((x + offset) % n)),
            noise = random()
          const b = Math.min(x - seams[s], seams[s + 1] - 1 - x, y, 31 - y)
          const strata =
            sin(0.19 * x + sin(0.21 * y + 2 * s) * 0.76 + 0.36 * y + j) * 6 +
            sin(0.7 * x + y * 0.17) * 3
          const v = Math.min(
            255,
            value +
              strata +
              noise * 30 -
              (b < 1 ? 82 : b < 2 ? 28 : noise < 0.025 ? 56 : 0),
          )
          data.set([v, v, v, 255], i)
        }
    }
  }
  const t = new T.DataTexture(data, n, n)
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = t.needsUpdate = true
  t.anisotropy = 4
  return t
}

export function stone(root, random) {
  const surface = texture(random)
  const material = (options) =>
    new T.MeshStandardMaterial({ vertexColors: true, ...options })
  const time = { value: 0 }
  const mats = {
    film: rain(time),
    stone: material({
      roughness: 0.84,
      map: surface,
      bumpMap: surface,
      bumpScale: 0.067,
    }),
    metal: material({ metalness: 0.46, roughness: 0.48 }),
    wet: material({ roughness: 0.14, metalness: 0.16 }),
    leaves: material({ side: T.DoubleSide, roughness: 0.9 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  }
  const rock = mats.stone
  rock.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 towerPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n towerPosition=position;',
      )
    shader.fragmentShader =
      'varying vec3 towerPosition;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 towerP=towerPosition;
      float towerD=length(towerP.xz);
      float tideMark=.13*sin(.83*towerP.z-.91*towerP.x)+.085*sin(3.13*towerP.x+.6*towerP.z);
      float mist=.52+.26*sin(.41*towerP.x+.5*towerP.y+.17*towerP.z)+.22*sin(.61*towerP.z-.9*towerP.y+.07*towerP.x);
      diffuseColor.rgb*=mix(vec3(.79,.85,.83),vec3(1.07,1.,.91),mist);
      if(towerP.y>309.96&&towerP.y<310.1&&towerD<26.){
        float soaked=1.-smoothstep(14.,17.5,towerD+tideMark*3.);
        float dry=1.-smoothstep(24.5,26.,towerD+tideMark);
        diffuseColor.rgb*=mix(vec3(.38,.57,.56),vec3(1.,1.,1.),(1.-.59*soaked)*dry);
        diffuseColor.rgb+=vec3(.26,.19,.076)*(1.-smoothstep(4.,11.,length(towerP.xz-vec2(-2.6,3.7))+tideMark));
      }
    `,
      )
  }
  const tint = new T.Color(),
    n = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3()
  const batches = new Map(),
    tiles = new Map(),
    feet = []
  let group, level
  function set(k) {
    level = k
    group = null
  }
  function choose(p, key) {
    const cell = Math.floor(p[0] / 128) + ',' + Math.floor(p[2] / 128)
    const id = cell + '/' + level + '/' + (types[key] || 'stone')
    if (!batches.has(id)) {
      if (!tiles.has(cell)) {
        const g = new T.Group()
        g.name = '塔格 ' + cell
        tiles.set(cell, g)
        root.add(g)
      }
      batches.set(id, {
        cell,
        level,
        kind: types[key] || 'stone',
        xyz: [],
        rgb: [],
        uv: [],
        index: [],
        name: id,
      })
    }
    group = batches.get(id)
  }
  function face(key, p, q, r, s = null, shade = 1) {
    choose(p, key)
    const { xyz, rgb, uv, index } = group,
      i = xyz.length / 3
    u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2])
    v.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])
    n.crossVectors(u, v).normalize()
    const flat = Math.abs(n.y) > 0.7,
      angle = Math.atan2(n.x, n.z)
    tint
      .setHex((level === 'crown' ? silver : colors)[key])
      .multiplyScalar(shade)
    const vertices = s ? [p, q, r, s] : [p, q, r]
    for (const p of vertices) {
      xyz.push(...p)
      rgb.push(tint.r, tint.g, tint.b)
      uv.push(
        (flat ? p[0] : cos(angle) * p[0] - sin(angle) * p[2]) / 8,
        (flat ? p[2] : p[1]) / 8,
      )
    }
    index.push(i, i + 1, i + 2)
    if (s) index.push(i, i + 2, i + 3)
  }
  // 點序沿局部東向、向心方向。橫向連續砌體可略過接觸端面。
  function block(key, [a, b, c, d], [e, f, g, h], side = true, shade = 1) {
    face(key, a, b, f, e, shade * 0.87)
    face(key, d, h, g, c, shade * 0.72)
    if (side) {
      face(key, b, c, g, f, shade * 0.8)
      face(key, a, e, h, d, shade * 0.8)
    }
    face(key, e, f, g, h, shade * 1.04)
    face(key, a, d, c, b, shade * 0.58)
  }
  function ring(key, a, b, i, o, y, h, end = true, shade = 1, y2 = y, h2 = h) {
    const layer = (l, r) => [at(a, o, l), at(b, o, r), at(b, i, r), at(a, i, l)]
    block(key, layer(y, y2), layer(h, h2), end, shade)
  }
  function band(key, i, o, y, h, steps = 128, a = 0, b = TAU) {
    for (let j = 0; j < steps; j++)
      ring(
        key,
        a + ((b - a) * j) / steps,
        a + ((b - a) * (j + 1)) / steps,
        i,
        o,
        y,
        h,
        j === 0 || j === steps - 1,
      )
  }
  // 局部 x 沿角度增加，z 沿半徑外。亦供石拱的切向橫剖使用。
  function local(a, r, y = 0, yaw = 0) {
    const [x, , z] = at(a, r, y),
      s = sin(a + yaw),
      c = cos(a + yaw)
    const pos = (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c]
    function box(key, u, b, v, w, h, d, tag) {
      const layer = (q) => [
        pos(u - w / 2, q, v + d / 2),
        pos(u + w / 2, q, v + d / 2),
        pos(u + w / 2, q, v - d / 2),
        pos(u - w / 2, q, v - d / 2),
      ]
      const lo = layer(b),
        hi = layer(b + h)
      block(key, lo, hi)
      if (tag) feet.push({ tag, lo, hi })
    }
    return { pos, box }
  }
  function beam(key, p, q, w, d = w) {
    const t = new T.Vector3()
      .fromArray(q)
      .sub(new T.Vector3().fromArray(p))
      .normalize()
    const normal = new T.Vector3(
      Math.abs(t.y) > 0.98 ? 1 : 0,
      Math.abs(t.y) > 0.98 ? 0 : 1,
      0,
    )
    const x = new T.Vector3()
      .crossVectors(t, normal)
      .normalize()
      .multiplyScalar(w / 2)
    const z = new T.Vector3()
      .crossVectors(x, t)
      .normalize()
      .multiplyScalar(d / 2)
    const layer = (p) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([i, j]) => [
        p[0] + i * x.x + j * z.x,
        p[1] + i * x.y + j * z.y,
        p[2] + i * x.z + j * z.z,
      ])
    block(key, layer(p), layer(q))
  }
  function disk(key, x, y, z, r, count = 48) {
    const p = (a) => [x + r * sin(a), y, z + r * cos(a)]
    for (let i = 0; i < count; i++)
      face(key, p((i * TAU) / count), p(((i + 1) * TAU) / count), [x, y, z])
  }
  function bake() {
    let triangles = 0
    const params = []
    for (const b of batches.values()) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(b.xyz, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.rgb, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
      g.setIndex(b.index)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      g.computeBoundingBox()
      const m = new T.Mesh(g, mats[b.kind])
      m.receiveShadow = b.kind !== 'glow'
      m.castShadow = b.kind === 'stone' || b.kind === 'metal'
      m.name = b.name
      tiles.get(b.cell).add(m)
      triangles += b.index.length / 3
      params.push({ m, bounds: g.boundingBox, level: b.level })
    }
    batches.clear()
    function update({ eye, t }) {
      time.value = t
      const dist = eye.x ** 2 + eye.z ** 2
      for (const { m, bounds, level } of params) {
        m.visible =
          level === 'crown' ||
          (dist < 460 ** 2 &&
            bounds.min.y < eye.y + 88 &&
            bounds.max.y > eye.y - 88)
        if (m.visible && dist < 95 ** 2 && bounds.distanceToPoint(eye) > 115)
          m.visible = false
      }
    }
    function dispose() {
      params.forEach(({ m }) => m.geometry.dispose())
      for (const m of Object.values(mats)) m.dispose()
      surface.dispose()
      tiles.clear()
      root.clear()
    }
    return { triangles, tiles, update, dispose }
  }
  return { set, block, face, band, ring, beam, local, disk, bake, feet, random }
}
