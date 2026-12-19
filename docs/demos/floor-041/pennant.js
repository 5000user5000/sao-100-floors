// The flared cross is symmetric, so the reverse uses the same cloth texture.
export function guildPennant(T, scene, texture, x = 64, z = 30) {
  const width = 2.95, height = 1.96
  const map = texture(512, (c) => {
    // Draw in cloth proportions so the crest keeps its long, pointed foot.
    const w = 512 * width / height
    c.scale(height / width, 1)
    c.fillStyle = '#fffaf0'
    c.fillRect(0, 0, w, 512)
    c.strokeStyle = '#bd1023'
    c.lineWidth = 13
    c.strokeRect(7, 7, w - 14, 498)
    c.lineWidth = 3
    c.strokeRect(23, 23, w - 46, 466)
    c.translate(w / 2, 50)
    c.fillStyle = '#d3091f'
    c.beginPath()
    c.moveTo(-42, 7)
    c.quadraticCurveTo(0, -6, 42, 7)
    c.bezierCurveTo(-26, 82, 61, 145, 133, 65)
    c.quadraticCurveTo(155, 107, 133, 150)
    c.bezierCurveTo(80, 92, -21, 146, 34, 190)
    c.bezierCurveTo(10, 237, 13, 321, 33, 370)
    c.lineTo(0, 411)
    c.lineTo(-33, 370)
    c.bezierCurveTo(-13, 321, -10, 237, -34, 190)
    c.bezierCurveTo(21, 146, -80, 92, -133, 150)
    c.quadraticCurveTo(-155, 107, -133, 65)
    c.bezierCurveTo(-61, 145, 26, 82, -42, 7)
    c.fill()
  })
  const material = new T.MeshLambertMaterial({ map, side: T.DoubleSide, emissiveMap: map, emissive: 0x888888 })
  const cloth = new T.PlaneGeometry(1, 1, 32, 8)
  const flag = new T.Mesh(cloth, material)
  flag.position.set(x, 31.9, z + 0.04)
  flag.rotation.y = -Math.PI / 2
  const { position, uv } = cloth.attributes
  position.setUsage(T.DynamicDrawUsage)
  cloth.boundingSphere = new T.Sphere(new T.Vector3(1.7, -1, 0), 2.5)
  scene.add(flag)
  return (t) => {
    const gust = 0.61 + 0.27 * Math.sin(t * 1.13) + 0.12 * Math.sin(2.61 * t)
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i)
      const a = u * 8.1 - t * 4.6 + 0.54 * v
      const fold = Math.sin(a) + 0.23 * Math.sin(2.27 * a - t + v)
      position.setXYZ(i,
        u * (width - 0.16 * (1 - gust)) - 0.046 * u * Math.sin(2 * a),
        -height * v - u * (0.54 - 0.33 * gust) + u * u * 0.095 * Math.sin(a + 1.4),
        u * (0.38 * gust * fold + 0.28 * Math.sin(1.57 * t)))
    }
    position.needsUpdate = true
    cloth.computeVertexNormals()
  }
}
