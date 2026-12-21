// AI 協作，未人工審閱。山路口的四件器具，以公尺建模。局部 +Z 朝向來路。
import * as T from 'three'
import catalog from '../../records/landmarks.json' with { type: 'json' }
const timber = 0x724127,
  oak = 0xb7763e,
  bronze = 0xc77f40,
  slate = 0x57616c,
  iron = 0x30434a
const brass = 0xf2be58,
  flax = 0xe3bb7a,
  teal = 0x34847f
function build(kind) {
  const positions = [],
    colors = [],
    indices = [],
    tint = new T.Color()
  function add(color, x, y, z, g, tilt = 0, roll = 0) {
    g.rotateX(tilt).rotateZ(roll).translate(x, y, z)
    const offset = positions.length / 3,
      p = g.attributes.position
    tint.setHex(color)
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i))
      colors.push(tint.r, tint.g, tint.b)
    }
    if (g.index) for (const j of g.index.array) indices.push(offset + j)
    else for (let i = 0; i < p.count; i++) indices.push(offset + i)
    g.dispose()
  }
  const box = (c, x, y, z, w, h, d, tilt, roll) =>
    add(c, x, y, z, new T.BoxGeometry(w, h, d), tilt, roll)
  const pot = (c, x, y, z, r, R, h, n = 12) =>
    add(c, x, y, z, new T.CylinderGeometry(R, r, h, n))
  const ring = (c, x, y, z, r, w) =>
    add(c, x, y, z, new T.TorusGeometry(r, w, 5, 16), Math.PI / 2)
  const stone = (c, x, y, z, r) =>
    add(c, x, y, z, new T.DodecahedronGeometry(r))
  // 兩處坡地讓柱腳伸入原地面，避免改平山坡。
  if (kind === 'bell') {
    for (const sign of [-1, 1]) {
      const x = sign * 0.63
      box(timber, x, 0.86, 0, 0.14, 2.54, 0.16)
      box(iron, x, 0.28, 0, 0.17, 0.18, 0.19)
      box(oak, x * 0.73, 1.77, 0, 0.085, 0.54, 0.09, 0, sign * -0.77)
      box(iron, x, 2.1, 0, 0.19, 0.065, 0.21)
      pot(brass, x, 2.19, 0, 0.112, 0.018, 0.12, 6)
    }
    box(oak, 0, 1.96, 0, 1.69, 0.134, 0.169)
    for (const i of [-1, 0, 1]) {
      const x = i * 0.35,
        y = i ? 1.44 : 1.23,
        k = i ? 0.8 : 1
      const cord = [0xd74a35, 0x46bfb2, 0xffcc48][i + 1]
      pot(cord, x, (y + 1.94) / 2, 0, 0.028, 0.028, 1.94 - y)
      box(cord, x, 1.97, 0, 0.079, 0.17, 0.19)
      box(cord, x + 0.057, 1.72, 0.033, 0.053, 0.35, 0.035, 0, 0.34)
      pot(bronze, x, y, 0, 0.147 * k, 0.072 * k, 0.224 * k)
      pot(brass, x, y - 0.118 * k, 0, 0.159 * k, 0.15 * k, 0.045 * k)
      ring(brass, x, y + 0.055 * k, 0, 0.105 * k, 0.012)
      stone(iron, x, y - 0.153 * k, 0, 0.056)
    }
  } else if (kind === 'resin') {
    for (const x of [-0.47, 0.47])
      for (const z of [-0.26, 0.26]) box(timber, x, 0.11, z, 0.13, 1.06, 0.13)
    box(oak, 0, 0.64, 0, 1.21, 0.13, 0.77)
    box(timber, 0, 0.5, 0.272, 1.1, 0.16, 0.086)
    // 斜放的雙柄刮刀與琥珀色樣桶。
    pot(0x965329, -0.18, 1.018, 0, 0.225, 0.29, 0.63, 16)
    for (const h of [0.765, 1.225, 1.335])
      ring(
        h > 1.3 ? flax : iron,
        -0.18,
        h,
        0,
        0.23 + (h - 0.765) * 0.107,
        0.024,
      )
    pot(0xfa992e, -0.18, 1.336, 0, 0.259, 0.249, 0.012, 16)
    for (let i = 0; i < 4; i++)
      stone(0xffbb42, -0.22 + i * 0.038, 1.355, 0.04 * Math.sin(i * 2), 0.055)
    box(0xaac6ce, 0.321, 1.1, 0.09, 0.145, 0.81, 0.039, 0, -0.28)
    box(iron, 0.42, 1.484, 0.09, 0.38, 0.068, 0.063, 0, -0.28)
    for (const s of [-1, 1])
      box(
        oak,
        0.42 + s * 0.161,
        1.484 - s * 0.046,
        0.09,
        0.131,
        0.094,
        0.09,
        0,
        -0.28,
      )
    box(flax, 0.31, 1.02, 0.09, 0.21, 0.058, 0.072, 0, -0.28)
  } else if (kind === 'sieve') {
    for (const x of [-0.58, 0.58])
      for (const z of [-0.315, 0.315]) {
        const top = 1.16 - z * 0.52
        box(iron, x, top / 2 - 0.066, z, 0.093, top + 0.132, 0.095)
        box(slate, x, 0.048, z, 0.19, 0.29, 0.21)
      }
    for (const x of [-0.595, 0.595]) box(oak, x, 1.15, 0, 0.1, 0.21, 1.06, 0.48)
    for (let j = -5; j <= 5; j++)
      box(slate, j * 0.103, 1.12, 0, 0.054, 0.043, 1, 0.48)
    for (let j = -3; j <= 3; j++)
      box(bronze, 0, 1.142 - j * 0.066, j * 0.127, 1.18, 0.034, 0.04)
    box(timber, 0, 1.399, -0.437, 1.21, 0.19, 0.09, 0.48)
    for (const i of [-1, 1]) {
      const x = i * 0.292
      pot(timber, x, 0.307, 0.1, 0.226, 0.274, 0.49, 8)
      ring(bronze, x, 0.546, 0.1, 0.267, 0.026)
      for (let j = 0; j < 9; j++) {
        const rock =
          i < 0 ? (j % 2 ? 0x628894 : 0x88c6c9) : j % 2 ? 0xab543b : 0xf48b3c
        stone(
          rock,
          x + 0.156 * Math.sin(j * 2.4),
          0.555 + (j % 3) * 0.038,
          0.1 + 0.147 * Math.cos(j * 2.4),
          0.097,
        )
        if (j < 5)
          stone(
            rock,
            x * 0.89 + 0.098 * Math.sin(j * 1.8),
            1.29 + j * 0.03,
            -j * 0.076,
            0.083,
          )
      }
    }
    box(iron, 0, 0.121, 0.1, 1.16, 0.11, 0.55)
    for (const x of [-0.58, 0.58]) box(iron, x, 0.12, 0, 0.11, 0.112, 0.667)
  } else if (kind === 'rain') {
    pot(slate, 0, 0.055, 0, 0.432, 0.391, 0.31, 8)
    for (const x of [-0.319, 0.319]) {
      pot(0x638643, x, 0.839, 0, 0.057, 0.045, 1.35, 8)
      for (let j = 0; j < 5; j++)
        ring(flax, x, 0.36 + j * 0.27, 0, 0.056, 0.012)
    }
    pot(teal, 0, 1.68, 0, 0.083, 0.485, 0.395, 16)
    pot(0x813e28, 0, 1.882, 0, 0.464, 0.463, 0.011, 16)
    ring(bronze, 0, 1.884, 0, 0.479, 0.032)
    pot(bronze, 0, 1.437, 0, 0.053, 0.087, 0.13)
    box(oak, 0, 1.484, 0, 0.77, 0.087, 0.104)
    pot(0xa8a858, 0, 0.715, 0, 0.151, 0.142, 1.04, 12)
    for (const y of [0.29, 0.71, 1.21]) ring(0xe3ba76, 0, y, 0, 0.149, 0.017)
    pot(iron, 0, 1.236, 0, 0.112, 0.112, 0.009)
    for (let i = 0; i < 10; i++)
      box(iron, 0, 0.38 + i * 0.078, 0.146, i % 5 ? 0.063 : 0.147, 0.015, 0.017)
  } else throw Error(kind)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

export function landmarks(ctx) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.84,
  })
  const props = catalog.props.map((p) => {
    const mesh = new T.Mesh(build(p.kind), mat)
    mesh.name = p.id + ' · ' + p.name
    mesh.position.fromArray(p.xyz)
    mesh.rotation.y = -p.bearing
    mesh.castShadow = mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false
    mesh.updateMatrix()
    ctx.scene.add(mesh)
    return {
      mesh,
      p,
      b: mesh.geometry.boundingBox,
      cos: Math.cos(p.bearing),
      sin: Math.sin(p.bearing),
    }
  })
  function update(eye, layer) {
    for (const { mesh } of props)
      mesh.visible =
        layer === 'surface' && eye.distanceToSquared(mesh.position) < 124 ** 2
  }
  function blocked(x, y, z, r, layer, kind) {
    if (layer !== 'surface') return false
    for (let i = 0; i < props.length; i++) {
      const q = props[i],
        a = q.mesh.position,
        dx = x - a.x
      if (Math.abs(dx) > 1 + r) continue
      const dz = z - a.z
      if (Math.abs(dz) > 1 + r) continue
      const { min, max } = q.b
      if (
        y - a.y - r > max.y ||
        y - a.y + (kind === 'camera' ? r : 1.73) < min.y
      )
        continue
      const u = q.cos * dx + q.sin * dz,
        w = q.cos * dz - q.sin * dx
      if (u > min.x - r && u < max.x + r && w > min.z - r && w < max.z + r)
        return true
    }
    return false
  }
  return {
    update,
    blocked,
    shown: () => props.filter((q) => q.mesh.visible).map((q) => q.p.id),
    dispose() {
      for (const { mesh } of props) {
        mesh.removeFromParent()
        mesh.geometry.dispose()
      }
      mat.dispose()
    },
  }
}
