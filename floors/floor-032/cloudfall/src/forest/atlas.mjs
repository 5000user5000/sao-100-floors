// AI 協作，原版已由層主審閱。枝梢、樹皮、碎石和花序由固定種子繪製。每格周圍留出透明緩衝。
import * as T from 'three'
import { TAU } from './terrain.mjs'
export function paint(ctx) {
  const r = ctx.rng(3272),
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1536
  const c = canvas.getContext('2d')
  function cell(i) {
    c.setTransform(1, 0, 0, 1, 384 * (i % 4), 384 * Math.floor(i / 4))
    c.beginPath()
    c.rect(4, 4, 376, 376)
    c.save()
    c.clip()
    c.translate(192, 373)
    c.scale(360, -360)
  }
  function line(x, y, X, Y, w, color) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.stroke()
  }
  function dot(x, y, w, h, a, color) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, a, 0, TAU)
    c.fill()
  }
  function hue(red, green, blue, m) {
    return 'rgb(' + [red * m, green * m, blue * m].join(',') + ')'
  }
  for (const i of [0, 1, 12, 13, 15]) {
    cell(i)
    c.fillStyle = ['#bba68f', '#c6c2b6'][i] ?? (i === 12 ? '#677338' : i === 13 ? '#dac392' : '#e2dfd2')
    c.fillRect(-1, -1, 2, 3)
    for (let n = 0; i !== 15 && n < 6000; n++) {
      let x = r() - 0.5,
        y = r(),
        d = 0.003 + 0.025 * r() ** 4
      const col = r() < 0.49 ? 'rgba(37,26,18,.29)' : 'rgba(247,239,195,.22)'
      if (i === 0) {
        const a = 0.8 * r()
        x += 0.007 * Math.sin(15 * y + 6 * x)
        line(x, y, x + 0.015 * (a - 0.4), y + d * 2.9, d * 0.47, col)
      } else if (i === 13) {
        const t = n * 0.003
        line(
          0.5 * Math.cos(t),
          0.5 + 0.5 * Math.sin(t),
          0.5 * Math.cos(t + 0.004),
          0.5 + 0.5 * Math.sin(t + 0.004),
          0.001,
          col,
        )
        if (n % 500 === 0) dot(0, 0.5, (0.04 * n) / 500, (0.04 * n) / 500, 0, 'rgba(97,49,22,.05)')
      } else dot(x, y, d, 0.53 * d, -0.3 + r() * 0.2, col)
    }
    c.restore()
  }
  function crown(i) {
    const conifer = i === 5,
      cedar = i === 6
    const color = (m) => (conifer ? hue(62, 94, 71, m) : cedar ? hue(72, 109, 72, m) : hue(103, 131, 65, m))
    line(0, -0.01, 0, 0.75, 0.047, '#6b5141')
    const N = conifer ? 37 : cedar ? 23 : 17
    for (let j = 0; j < N; j++) {
      const t = j / N,
        a = j * 2.4
      const width = (0.61 + 0.48 * r()) * (conifer ? 0.37 * (1 - t) : 0.295 * Math.sqrt(1 - t * t))
      const y = (conifer ? 0.28 : cedar ? 0.42 : 0.36) + (conifer ? 0.675 : cedar ? 0.44 : 0.485) * t + r() * 0.04
      const x = Math.cos(a) * width
      line(0, y - 0.12, x, y, 0.012, '#664931')
      for (let k = 0; k < 11; k++) {
        const theta = r() * TAU
        const v = (conifer ? 0.051 + 0.044 * (1 - t) : 0.125) * r()
        const X = x + Math.cos(theta) * v,
          Y = y + Math.sin(theta) * v * (cedar ? 0.51 : 0.94)
        const m = (conifer ? 0.041 + 0.035 * (1 - t) : 0.064) * (0.61 + 0.64 * r())
        const b = 0.71 + 0.35 * t + (0.16 * (Y - y)) / 0.06 + r() * 0.23
        for (let n = 0; n < 66; n++) {
          const d = r() ** 0.55,
            u = r() * TAU,
            dx = m * Math.cos(u) * d,
            dy = m * Math.sin(u) * d * (cedar ? 0.63 : 0.82)
          dot(
            X + dx,
            Y + dy,
            0.008 + r() * 0.013,
            0.006 + r() * 0.009,
            u,
            color(b + (0.25 * dy) / m + 0.25 * r() - 0.12 * d),
          )
        }
      }
    }
  }
  function spray(i) {
    const pine = i === 3
    const tone = (m) => (pine ? hue(74, 104, 79, m) : i === 14 ? hue(94, 127, 73, m) : hue(100, 132, 68, m))
    for (let j = 0; j < 13; j++) {
      const a = 2.4 * j,
        t = j / 13,
        x = Math.cos(a) * (0.39 - 0.21 * t),
        y = 0.19 + 0.72 * t
      line(0, 0, x, y, 0.009, '#584733')
      for (let k = 0; k < 9; k++) {
        let u = 0.4 + 0.06 * k,
          X = x * u + (k % 2 ? 1 : -1) * (0.04 + r() * 0.08),
          Y = y * u + 0.09 * r()
        line(x * (u - 0.14), y * (u - 0.14), X, Y, 0.004, '#514929')
        for (let n = 0; n < (pine ? 13 : 6); n++) {
          const a = r() * TAU,
            b = 0.02 + r() * 0.027
          dot(
            X + b * Math.cos(a),
            Y + b * Math.sin(a),
            b,
            pine ? 0.006 : b * 0.56,
            a,
            tone(0.52 + 0.42 * r() + Y * 0.43),
          )
        }
      }
    }
  }
  for (const i of [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14]) {
    cell(i)
    if (i === 2 || i === 3 || i === 14) spray(i)
    else if (i < 7) crown(i)
    else if (i === 7) {
      line(0, 0, 0, 0.97, 0.012, '#8ba344')
      for (let n = 1; n <= 25; n++) {
        const y = n / 26,
          w = 0.39 * Math.sin(y * 3) ** 0.63
        for (const b of [-1, 1]) {
          c.fillStyle = hue(105, 155, 82, 0.57 + y * 0.47 + r() * 0.19)
          c.beginPath()
          c.moveTo(0, y)
          c.quadraticCurveTo(b * w * 0.47, y + 0.016, b * w, y + w * 0.35)
          c.quadraticCurveTo(b * w * 0.47, y + w * 0.27, 0, y + 0.023)
          c.fill()
          line(0, y + 0.012, b * w, y + w * 0.35, 0.002, '#93a963')
        }
      }
    } else {
      const flowers = i === 9 || i === 10
      for (let j = 0; j < (flowers ? 26 : 54); j++) {
        const x = r() * 0.62 - 0.31,
          d = r() * 0.28 - 0.14,
          h = (0.42 + 0.53 * r()) * (1 - Math.abs(x))
        const grass = (m) => (i === 11 ? hue(171, 149, 67, m) : hue(160, 168, 90, m))
        for (let k = 1; k <= 8; k++) {
          const t = k / 8
          line(
            x + d * (t - 0.125) ** 2,
            h * (t - 0.125),
            x + d * t * t,
            h * t,
            0.022 * (1.1 - t),
            grass(0.42 + t * 0.61 + r() * 0.17),
          )
        }
        if (flowers && j % 2)
          for (let n = 0; n < 7; n++) {
            const a = (n * TAU) / 7
            dot(
              x + d + 0.023 * Math.cos(a),
              h + 0.023 * Math.sin(a),
              0.025,
              0.015,
              a,
              i === 9 ? '#ffd668' : j % 3 ? '#bea2e8' : '#fff8e2',
            )
            dot(x + d, h, 0.015, 0.015, a, '#c77420')
          }
        if (i === 11 && j % 3 === 1) dot(x + d, h, 0.017, 0.077, -d * 3, '#dfbe78')
      }
    }
    c.restore()
  }
  // 生長葉片保留可解析的細長紋理。
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
