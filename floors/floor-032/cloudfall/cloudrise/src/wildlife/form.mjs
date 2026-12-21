// AI 協作，未人工審閱。空間代理以局部 +X 為前，+Y 為上。每物種共用一份彩色網格。
import * as T from 'three'

export const sides = [-1, 1],
  cream = 0xffe8bf,
  ink = 0x241c21,
  gold = 0xf9ad45
const axes = {
  翼展: 'z',
  足展: 'z',
  殼寬: 'z',
  站高: 'y',
  蹲高: 'y',
  肩高: 'y',
}
export function form() {
  const xyz = [],
    rgb = [],
    index = [],
    tint = new T.Color()
  const vec = (x, y, z) => new T.Vector3(x, y, z)
  // 每圈沿曲線法向放樣。半徑為零的末端只取單點。
  function tube(c, points, n = 7) {
    let prev, v
    for (let i = 0; i < points.length; i++) {
      const [x, y, z, r, s = r, color = c] = points[i],
        p = vec(x, y, z)
      const dir = vec(...points[Math.min(i + 1, points.length - 1)])
        .sub(vec(...points[Math.max(0, i - 1)]))
        .normalize()
      if (!v || Math.abs(v.dot(dir)) > 0.97)
        v = Math.abs(dir.z) < 0.9 ? vec(0, 0, 1) : vec(0, 1, 0)
      const u = v.clone().cross(dir).normalize()
      v = dir.clone().cross(u)
      tint.setHex(color)
      const ring = []
      for (let j = 0; j < (r ? n : 1); j++) {
        const a = (2 * Math.PI * j) / n
        const q = p
          .clone()
          .addScaledVector(u, r * Math.cos(a))
          .addScaledVector(v, s * Math.sin(a))
        ring.push(xyz.length / 3)
        xyz.push(q.x, q.y, q.z)
        rgb.push(tint.r, tint.g, tint.b)
      }
      if (prev) {
        for (let j = 0; j < n; j++) {
          const a = prev[j % prev.length],
            b = prev[(j + 1) % prev.length],
            d = ring[j % ring.length],
            e = ring[(j + 1) % ring.length]
          if (a !== b) index.push(a, b, d)
          if (d !== e) index.push(b, e, d)
        }
      }
      prev = ring
    }
  }
  function oval(c, x, y, z, l, h, w, n = 8) {
    tube(
      c,
      [
        [-1, 0],
        [-0.72, 0.69],
        [-0.34, 0.94],
        [0.22, 0.98],
        [0.7, 0.71],
        [1, 0],
      ].map(([a, b]) => [x + a * l, y, z, b * h, b * w]),
      n,
    )
  }
  function tip(c, a, b, r, s = r) {
    const root = a.map((x, i) => x + (b[i] - x) * 0.14)
    tube(c, [
      [...a, 0],
      [...root, r, s],
      [...b, 0],
    ])
  }
  function eyes(x, y, z, r) {
    for (const k of sides) {
      oval(ink, x, y, k * z, r, r * 1.16, r * 0.7, 6)
      oval(
        0xfffbdd,
        x + r * 0.38,
        y + r * 0.46,
        k * (z + r * 0.49),
        r * 0.35,
        r * 0.34,
        r * 0.26,
        5,
      )
    }
  }
  function finish(s, ref, height) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute(
      'color',
      new T.Uint8BufferAttribute(
        rgb.map((v) => Math.round(255 * v)),
        3,
        true,
      ),
    )
    g.setIndex(index)
    g.computeBoundingBox()
    const b = g.boundingBox,
      size = b.getSize(vec()),
      axis = axes[s.dimension] ?? 'x'
    const measure = ref ?? size[axis]
    if (!(measure > 0)) throw Error('無尺寸 ' + s.id)
    const scale = s.sizeM / measure
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2)
    g.scale(scale, scale, scale)
    // 保留主要量度，以棲地淨高限制非主軸厚度。肩高以上只調整角耳和附屬毛。
    const top = g.boundingBox.max.y
    if (top > height && !['站高', '蹲高'].includes(s.dimension)) {
      const start = s.dimension === '肩高' ? s.sizeM : 0
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i)
        if (y > start)
          p.setY(i, start + ((y - start) * (height - start)) / (top - start))
      }
      g.computeBoundingBox()
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.userData = {
      id: s.id,
      dimension: s.dimension,
      referenceM: measure * scale,
      xyzM: g.boundingBox.getSize(vec()).toArray(),
      triangles: index.length / 3,
    }
    return g
  }
  return { tube, oval, tip, eyes, finish }
}
