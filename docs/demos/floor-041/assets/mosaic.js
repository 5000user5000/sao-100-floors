export function waveMosaic(texture,pick) {
  const {sin,cos,PI:pi}=Math
  return texture(2048, (c, n) => {
    c.fillStyle = '#fff4d4'
    c.fillRect(0, 0, n, n)
    c.translate(1024, 1024)
    c.scale(2, 2)
    function ring(r, w, color) {
      c.lineWidth = w
      c.beginPath()
      c.arc(0, 0, r, 0, 7)
      c.strokeStyle = color
      c.stroke()
    }
    for (let i = 0; i < 6; i++) {
      c.rotate(pi / 3)
      c.fillStyle = '#154777'
      c.beginPath()
      c.moveTo(0, 0)
      c.bezierCurveTo(192, -43, 184, 196, 416, 84)
      c.bezierCurveTo(348, 184, 210, 232, 132, 100)
      c.quadraticCurveTo(80, 20, 0, 0)
      c.fill()
      for (let k = 0; k < 3; k++) {
        c.beginPath()
        c.arc(262, 96, 57 - k * 15, 0.2, 5.65)
        c.strokeStyle = ['#1e66a1', '#fff4d4', '#438fb1'][k]
        c.lineWidth = 14
        c.stroke()
      }
      c.beginPath()
      c.moveTo(31, 5)
      c.bezierCurveTo(216, -6, 140, 175, 409, 83)
      c.strokeStyle = '#52aab2'
      c.lineWidth = 6
      c.stroke()
    }
    for (let [r, w, col] of [
      [49, 45, '#d3a357'],
      [34, 50, '#133965'],
      [23, 3, '#fff2d0'],
      [424, 6, '#dc9f46'],
      [441, 12, '#2f81a8'],
      [472, 43, '#143d73'],
      [497, 7, '#c79048'],
      [509, 6, '#236697'],
    ])
      ring(r, w, col)
    for (let i = 0; i < 90; i++) {
      c.rotate((2 * pi) / 90)
      c.fillStyle = '#ffefd4'
      c.beginPath()
      c.moveTo(455, 0)
      c.lineTo(472, -13)
      c.lineTo(489, 0)
      c.lineTo(472, 13)
      c.fill()
      c.fillStyle = '#e1a248'
      c.fillRect(468, -4, 8, 8)
    }
    for (let j = 6; j < 515; j += 6) {
      ring(j, 0.77, '#ad9a7dbb')
      for (let a = 0; a < 6.28; a += 6 / j) {
        c.beginPath()
        c.moveTo(j * cos(a), j * sin(a))
        c.lineTo((j + 6) * cos(a), (j + 6) * sin(a))
        c.lineWidth = 0.7
        c.strokeStyle = '#bea987bc'
        c.stroke()
        c.fillStyle = pick(['#fffcdd4a', '#311e1426', '#74463138', '#fffef92c', '#23385c2e'])
        c.save()
        c.rotate(a)
        c.fillRect(j + 0.48, 0.55, 4.95, 4.94)
        c.restore()
      }
    }
  })
}
