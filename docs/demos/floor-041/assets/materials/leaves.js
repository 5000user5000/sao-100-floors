import * as T from '../../three.module.min.js'

// Shared cutout. The white corner also textures solid branches and lemons.
export function leafMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')
  let seed = 41
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < 65; i++) {
    const a = i * 2.4, r = Math.sqrt(rand()) * 93
    const x = 128 + r * Math.cos(a), y = 128 + r * Math.sin(a)
    const light = 181 + rand() * 43 - 0.38 * (y - 128)
    for (let j = 0; j < 24; j++) {
      const t = j * 2.4, d = Math.sqrt(rand()) * 24
      const v = Math.min(255, light + rand() * 48 - Math.sin(t) * 24)
      c.fillStyle = 'rgb(' + [v, v, Math.min(255, v * 0.93 + 16)] + ')'
      c.beginPath()
      c.ellipse(x + d * Math.cos(t), y + d * Math.sin(t), 5 + rand() * 8, 3 + rand() * 3, t + 0.35, 0, Math.PI * 2)
      c.fill()
    }
  }
  c.fillStyle = 'white'
  c.fillRect(0, 0, 12, 12)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshLambertMaterial({map, vertexColors:true, side:T.DoubleSide, alphaTest:0.42})
  // Shade the crown as a volume. Intersecting sprays should not read as
  // sheets of paper when the sun grazes the back side of a card.
  mat.onBeforeCompile = shader => {
    const chunk = '#include <normal_fragment_begin>'
    shader.fragmentShader = shader.fragmentShader.replace(chunk, chunk + `
      if (vMapUv.x > 0.06) {
        vec2 leaf = vMapUv - vec2(0.53, 0.5);
        vec3 sky = mat3(viewMatrix) * vec3(0., 1., 0.);
        normal = normalize(sky * (0.6 + leaf.y) + vec3(leaf.x, leaf.y, 0.74));
      }
    `)
  }
  return mat
}
