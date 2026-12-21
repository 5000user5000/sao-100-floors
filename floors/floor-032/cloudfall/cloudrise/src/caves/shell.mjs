// AI 協作，未人工審閱。以 128 m 分格，實體建立、釋放可視邊界內的洞壁。
import * as T from 'three'
import { pigment } from '../pigment/weights.mjs'
import { key, clamp, W } from '../../../src/caves/grid.mjs'
export function batch() {
  const pos = [],
    attr = [],
    ix = [],
    normal = []
  function point(x, y, z, d = 28, a = 0.7, f = 1) {
    pos.push(x, y, z)
    attr.push(d, a, f)
    return pos.length / 3 - 1
  }
  function quad(a, b, c, d) {
    ix.push(a, b, c, b, d, c)
  }
  function finish(parent, material, name, water = false) {
    if (!ix.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute(
      water ? 'depth' : 'cave',
      new T.Float32BufferAttribute(
        water ? attr.filter((v, i) => i % 3 === 0) : attr,
        water ? 1 : 3,
      ),
    )
    g.setAttribute('pigment', pigment(pos, 'cave'))
    g.setIndex(ix)
    g.computeVertexNormals()
    const ns = g.attributes.normal
    for (let k = 0; k < normal.length; k += 3)
      if (normal[k] != null)
        ns.setXYZ(k / 3, normal[k], normal[k + 1], normal[k + 2])
    const m = new T.Mesh(g, material)
    m.name = name
    m.receiveShadow = !water
    parent.add(m)
    return m
  }
  return { point, quad, ix, finish, normal }
}
// 使用地板與穹頂的實際三角面裁水，不以乾格的地面高度拉低水面。
// 頂點為 [東、水位、南、水深、與岩頂距離]，裁切交點保留同一個水面斜率。
function trim(face, plane) {
  const kept = []
  for (let i = 0; i < face.length; i++) {
    const a = face[i],
      b = face[(i + 1) % face.length]
    if (a[plane] >= 0) kept.push(a)
    if (a[plane] * b[plane] < 0) {
      const [inside, outside] = a[plane] > 0 ? [a, b] : [b, a]
      const t = inside[plane] / (inside[plane] - outside[plane])
      const p = inside.map((v, j) => v + (outside[j] - v) * t)
      p[plane] = 0
      kept.push(p)
    }
  }
  return kept
}
function waterFace(r, a, b, c) {
  if (a[3] <= 0 && b[3] <= 0 && c[3] <= 0) return
  const face = trim(trim([a, b, c], 3), 4)
  if (face.length < 3) return
  const ids = face.map(([x, h, z, d]) => r.point(x, h, z, d))
  for (let i = 1; i + 1 < ids.length; i++) r.ix.push(ids[0], ids[i], ids[i + 1])
}
export function shell(ctx, g, palette, x0, z0, group) {
  const { cells, y, top, dist, level, lips, gates } = g
  const b = batch(),
    r = batch(),
    base = new Int32Array(33 * 33).fill(-1)

  function add(x, z, k, f, i) {
    const a = clamp((top[k] - y[k]) / 16)
    const id = b.point(
      x,
      f[k],
      z,
      f === y ? dist[k] : 24,
      (f === y ? 0.81 : 0.39) + a * 0.28,
      1,
    )
    const slope = (d) => (top[k + d] ? f[k + d] : f[k]),
      sx = slope(-1) - slope(1),
      sz = slope(-W) - slope(W)
    const l = i / Math.hypot(sx, 8, sz)
    b.normal[id * 3] = l * sx
    b.normal[id * 3 + 1] = l * 8
    b.normal[id * 3 + 2] = l * sz
    return id
  }
  function corner(x, z, k, j) {
    if (base[j] !== -1) return base[j]
    base[j] = add(x, z, k, y, 1)
    add(x, z, k, top, -1)
    return base[j]
  }
  function seam(x, z, k, delta, dx, dz, to, cell = k) {
    if (cells[cell] === cells[to] || (cells[cell] === 1 && cells[to])) return
    const l = k + delta,
      X = x + dx,
      Z = z + dz,
      open = cells[cell] === 2
    if (open) {
      const p = gates[lips[cell] - 1]
      if ((x - p.x) * p.u + (z - p.z) * p.v === 0 && dx * p.u + dz * p.v === 0)
        return
    }
    const h = open ? ctx.height(x, z) : top[k],
      H = open ? ctx.height(X, Z) : top[l]
    const low = cells[to] ? top : y
    b.quad(
      b.point(x, low[k], z),
      b.point(X, low[l], Z),
      b.point(x, h, z),
      b.point(X, H, Z),
    )
  }
  for (let j = 0; j < 32; j++)
    for (let i = 0; i < 32; i++) {
      const x = x0 + i * 4,
        z = z0 + j * 4,
        k = key(x, z),
        n = i + j * 33
      if (!cells[k]) continue
      const a = corner(x, z, k, n),
        c = corner(x, z + 4, k + W, n + 33),
        d = corner(x + 4, z, k + 1, n + 1),
        e = corner(x + 4, z + 4, k + W + 1, n + 34)
      b.quad(a, c, d, e)
      if (cells[k] === 1) b.quad(a + 1, d + 1, c + 1, e + 1)
      seam(x, z, k, 1, 4, 0, k - W)
      seam(x, z, k, W, 0, 4, k - 1)
      seam(x + 4, z, k + 1, W, 0, 4, k + 1, k)
      seam(x, z + 4, k + W, 1, 4, 0, k + W, k)
      if (
        level[k] > y[k] ||
        level[k + 1] > y[k + 1] ||
        level[k + W] > y[k + W] ||
        level[k + W + 1] > y[k + W + 1]
      ) {
        const pt = (u, v, i) => [
          u,
          level[i],
          v,
          level[i] - y[i],
          top[i] - level[i],
        ]
        const south = pt(x, z + 4, k + W),
          east = pt(x + 4, z, k + 1)
        waterFace(r, pt(x, z, k), south, east)
        waterFace(r, south, pt(x + 4, z + 4, k + W + 1), east)
      }
    }
  b.finish(group, palette.rock, '潮石、岩棚與地層')
  r.finish(group, palette.water, '沉階水道', true)
}
