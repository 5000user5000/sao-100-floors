// ai_assisted: true, human_reviewed: false
// AI 協作，未人工審閱。使用 A 版帶高差編碼的四公尺地形格。
import { riskAt } from '../src/risk/rules.mjs'
import { regionAt, subAt } from '../src/regions.mjs'
const $ = (id) => document.getElementById(id)
const clamp = (x, l, h) => Math.max(l, Math.min(h, x))
const unpack = async (s) =>
  new Response(
    new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))])
      .stream()
      .pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
async function relief(g, colors, layer) {
  const y = new Int16Array(await unpack(g.delta)),
    ids = new Uint8Array(await unpack(g.codes)),
    w = g.w,
    h = g.h
  g.y = y
  g.ids = ids
  for (let i = 0; i < y.length; i++) if (i % w) y[i] += y[i - 1]
  const pal = [
    [0, 0, 0],
    ...colors.map((c) =>
      c
        .slice(1)
        .match(/../g)
        .map((s) => parseInt(s, 16)),
    ),
  ]
  const risk = (g.risk = document.createElement('canvas'))
  risk.width = w
  risk.height = h
  const rc = risk.getContext('2d')
  rc.strokeStyle = '#79331899'
  rc.lineWidth = 1.4
  rc.beginPath()
  for (let j = 0; j < h; j += 4)
    for (let i = 0; i < w; i += 4) {
      const m = j * w + i
      if (
        ids[m] &&
        riskAt(g.x0 + i * g.step, y[m] * 0.01, g.z0 + j * g.step, layer)?.kind === 'high'
      ) {
        rc.moveTo(i - 2, j + 2)
        rc.lineTo(i + 2, j - 2)
      }
    }
  rc.stroke()
  g.maps = [0, 1].map((theme) => {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d'),
      img = ctx.createImageData(w, h),
      out = img.data
    for (let i = 0; i < y.length; i++) {
      if (!ids[i]) continue
      const color = ids[i] > 127 ? [53, 123, 160] : theme ? pal[ids[i] & 127] : [134, 157, 141]
      const dx = (y[i + 1] - y[i]) / 440,
        dz = (y[i + w] - y[i]) / 440
      const light = 100 * ((0.85 + 0.56 * (dx + dz)) / Math.hypot(1, dx, dz) - 0.85)
      const iso = Math.floor(y[i] / 1600),
        shade =
          light -
          (iso !== Math.floor(y[i + 1] / 1600) || iso !== Math.floor(y[i + w] / 1600) ? 19 : 0) +
          (i % 7) -
          3
      for (let j = 0; j < 3; j++)
        out[i * 4 + j] = color[j] * 0.75 + [225, 221, 185][j] * 0.25 + shade
      out[i * 4 + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    return cv
  })
}
export async function makeMap(data, state, pick) {
  const cv = $('map'),
    c = cv.getContext('2d'),
    colors = data.records.filter((v) => v.group === 'region').map((v) => v.color)
  await Promise.all([relief(data.surface, colors, 'surface'), relief(data.cave, colors, 'cave')])
  let w,
    h,
    k = 0,
    x = 0,
    z = 0,
    pending = false,
    targets = [],
    pin = null
  const proj = ([a, , b]) => [w / 2 + (a - x) * k, h / 2 + (b - z) * k]
  const world = ([u, v]) => [x + (u - w / 2) / k, z + (v - h / 2) / k]
  const within = ([u, v], p = 15) => u > -p && v > -p && u < w + p && v < h + p
  const screen = (e) => {
    const r = cv.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const checked = (t) => state.active.has(t)
  const theme = (v) => v.topics.find((t) => checked(t))
  const current = (v) =>
    v.layer === state.layer && (v.layer !== 'tower' || state.level < 0 || v.level === state.level)
  const queue = () => {
    if (!pending) {
      pending = true
      requestAnimationFrame(draw)
    }
  }
  const rsize = () => {
    const d = Math.min(devicePixelRatio, 2)
    w = cv.clientWidth
    h = cv.clientHeight
    cv.width = w * d
    cv.height = h * d
    c.setTransform(d, 0, 0, d, 0, 0)
    if (!k) k = Math.min(w, h) / 7300
    queue()
  }
  function focus(points, cap = 14) {
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[2]),
      l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...zs),
      b = Math.max(...zs)
    x = (l + r) / 2
    z = (t + b) / 2
    k = Math.min(cap, (0.78 * w) / (r - l || 0.001), (0.78 * h) / (b - t || 0.001))
    pin = null
    queue()
  }
  function fit() {
    pin = null
    if (state.layer === 'surface') {
      x = z = 0
      k = Math.min(w, h) / 7300
      queue()
    } else focus(data.lines.filter((v) => v.layer === state.layer).flatMap((v) => v.points))
  }
  function pan(a, b, scale = k) {
    x = a
    z = b
    k = clamp(scale, 0.02, 35)
    queue()
  }
  function zoom(f, u = w / 2, v = h / 2) {
    const [a, b] = world([u, v]),
      s = clamp(k * f, 0.02, 35)
    pan(a + ((x - a) * k) / s, b + ((z - b) * k) / s, s)
  }
  function probe(a, b) {
    const g = data[state.layer]
    if (!g) return { info: '塔內 · 迷宮，請依標記查層高' }
    const i = Math.round((a - g.x0) / g.step),
      j = Math.round((b - g.z0) / g.step),
      n = j * g.w + i
    if (i < 0 || j < 0 || i >= g.w || j >= g.h || !g.ids[n]) return { info: '無本層地形格' }
    const y = g.y[n] * 0.01,
      l = state.layer,
      r = regionAt(a, y, b, l),
      s = subAt(a, y, b, l)
    return {
      info: r
        ? r.name + ' · ' + s.name + ' · Y≈' + y.toFixed(1) + ' m · ' + riskAt(a, y, b, l).name
        : '邊界外',
      y,
    }
  }
  function readout(a, b) {
    $('coord').textContent = 'X ' + a.toFixed(1) + '　Z ' + b.toFixed(1) + '　' + probe(a, b).info
  }
  function dot(u, v, r, fill, stroke = '#132d35', weight = 1.3) {
    c.beginPath()
    c.arc(u, v, r, 0, Math.PI * 2)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.lineWidth = weight
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  function line(points, ink, width, dash = [], fill = false) {
    c.beginPath()
    for (const p of points) c.lineTo(...proj(p))
    c.lineWidth = width
    c.strokeStyle = ink
    c.setLineDash(dash)
    if (fill) {
      c.fillStyle = ink
      c.fill()
    }
    c.stroke()
    c.setLineDash([])
  }
  function draw() {
    pending = false
    targets = []
    c.clearRect(0, 0, w, h)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const g = data[state.layer],
      zone = state.layer === 'tower'
    if (g) {
      c.drawImage(
        g.maps[+checked(1)],
        ...proj([g.x0 - g.step / 2, 0, g.z0 - g.step / 2]),
        g.w * g.step * k,
        g.h * g.step * k,
      )
      if (checked(2))
        c.drawImage(
          g.risk,
          ...proj([g.x0 - g.step / 2, 0, g.z0 - g.step / 2]),
          g.w * g.step * k,
          g.h * g.step * k,
        )
    } else {
      const [u, v] = proj([0, 0, 0])
      if ([0, -1].includes(state.level))
        dot(u, v, 55 * k, checked(1) ? '#5a888d' : '#48646a', '#a9bfb9')
      if ([5, -1].includes(state.level))
        dot(u, v, 26 * k, checked(1) ? '#80a2ac' : '#586570', '#e6d292')
    }
    const jump = [10, 25, 50, 100, 250, 500, 1000, 2000, 4000].find((m) => m * k >= 75) || 5000
    const [l, t] = world([0, 0]),
      [r, b] = world([w, h])
    c.strokeStyle = '#ccf5ea1c'
    c.lineWidth = 0.75
    c.beginPath()
    for (let n = Math.ceil(l / jump); n <= r / jump; n++) {
      const u = proj([n * jump, 0, 0])[0]
      c.moveTo(u, 0)
      c.lineTo(u, h)
    }
    for (let n = Math.ceil(t / jump); n <= b / jump; n++) {
      const v = proj([0, 0, n * jump])[1]
      c.moveTo(0, v)
      c.lineTo(w, v)
    }
    c.stroke()
    if (state.layer === 'surface' && k > 0.65 && (checked(0) || checked(6)))
      for (const p of data.buildings) {
        const [u, v] = proj(p.xyz)
        if (!within([u, v], k * 20)) continue
        c.save()
        c.translate(u, v)
        c.rotate(-Math.atan2(p.dx, p.dz))
        c.fillStyle = p.open ? '#fcf7e0' : '#806448'
        c.strokeStyle = '#5b493f'
        c.fillRect((-p.w * k) / 2, (-p.d * k) / 2, p.w * k, p.d * k)
        c.strokeRect((-p.w * k) / 2, (-p.d * k) / 2, p.w * k, p.d * k)
        c.restore()
      }
    for (const e of data.lines) {
      if (!current(e) || theme(e) === undefined) continue
      if (e.group === 'buffer') line(e.points, '#7cf1be70', Math.max(2, 2 * e.r * k))
      if (e.group === 'road') {
        const ink = zone ? (e.id === 'L182' ? '#ffbd6a' : '#f4ecd2') : '#fff2d2'
        line(e.points, '#3a413fbd', zone ? 4 : clamp(k * 5, 2.8, 9))
        line(e.points, ink, zone ? 2 : clamp(k * 4, 1.15, 7))
      }
      if (e.group === 'lake') line(e.points, '#357d99', 1, [], true)
      if (e.group === 'river') line(e.points, '#4faed0', clamp(9 * k, 1.5, 12))
      if (e.group === 'transit') line(e.points, '#412861', 3, [6, 3])
    }
    const live = data.records.filter((v) => current(v) && theme(v) !== undefined)
    for (const p of live.filter((v) => v.r)) {
      if (p.group === 'stop' && !checked(6)) continue
      const [u, v] = proj(p.xyz),
        s = p.r * k
      if (p.buffer) dot(u, v, s + p.buffer * k, '#e6f5b455', '#e6f5b4')
      dot(
        u,
        v,
        s,
        p.group === 'elite' ? '#c4483933' : p.group === 'stop' ? '#e6f5b455' : '#00735455',
        p.group === 'elite' ? '#ad3725' : p.group === 'stop' ? '#e6f5b4' : '#8af5c1',
      )
    }
    const selected = state.sel,
      visible = selected && theme(selected) !== undefined
    if (visible) {
      for (const part of selected.parts ?? []) {
        if (!current(part)) continue
        line(part.points, '#19323f', 5)
        line(part.points, part.mode && part.mode !== 'walk' ? '#ee9df4' : '#ffe088', 3)
      }
      if (current(selected) && selected.target) dot(...proj(selected.target), 6, '#63e5ff')
      if (current(selected) && selected.entry) dot(...proj(selected.entry), 6, '#fff2ca')
    }
    const frames = [
      [0, 0, 60, 80],
      [w - 95, 0, w, 142],
      [0, h - 80, 155, h],
    ]
    function label(txt, u, v) {
      c.font = '600 14px "PingFang TC", sans-serif'
      const len = c.measureText(txt).width
      for (const dx of [9, -len - 9]) {
        const l = u + dx - 3,
          t = v - 10,
          r = l + len + 6,
          b = t + 21
        if (
          l < 2 ||
          r > w - 2 ||
          t < 0 ||
          b > h - 36 ||
          frames.some((q) => l < q[2] && r > q[0] && t < q[3] && b > q[1])
        )
          continue
        c.lineWidth = 4
        c.strokeStyle = '#17343be6'
        c.fillStyle = '#fff9df'
        c.strokeText(txt, l + 3, v + 5)
        c.fillText(txt, l + 3, v + 5)
        frames.push([l, t, r, b])
        return
      }
    }
    const dots = new Set(),
      labels = []
    const order = {
      region: 0,
      stop: 1,
      wayfare: 2,
      gather: 2,
      history: 2,
      under: 3,
      spire: 3,
      discovery: 4,
      slot: 5,
      peak: 6,
      sub: 7,
    }
    live.sort((a, b) => (order[a.group] ?? 8) - (order[b.group] ?? 8))
    const shownNames = new Set()
    for (const p of live) {
      const [u, v] = proj(p.xyz),
        [i, j] = [Math.round(u / 14), Math.round(v / 14)],
        key = i + ',' + j
      if (
        !within([u, v]) ||
        (p.quiet && k < 1.5) ||
        p.group === 'road' ||
        p.group === 'journey' ||
        p.group === 'density'
      )
        continue
      if (
        (p.group === 'place' && !checked(6) && !checked(3) && k < 1) ||
        ((p.group === 'sub' || p.group === 'node') && k < 0.45) ||
        (p.group === 'peak' && !checked(5) && k < 0.7)
      )
        continue
      if (dots.has(key)) continue
      dots.add(key)
      targets.push({ u, v, p })
      const paint =
        p.group === 'slot'
          ? p.combat
            ? '#ff8271'
            : '#f4f7db'
          : p.group === 'region' && checked(1)
            ? p.color
            : state.colors[theme(p)]
      if (p.group === 'peak') {
        c.fillStyle = paint
        c.strokeStyle = '#103237'
        c.lineWidth = 1.4
        c.beginPath()
        c.moveTo(u, v - 6)
        c.lineTo(u - 5, v + 4)
        c.lineTo(u + 5, v + 4)
        c.closePath()
        c.fill()
        c.stroke()
      } else dot(u, v, p.group === 'region' ? 6.3 : 4.1, paint)
      if (
        p !== selected &&
        (p.group === 'region' || k > 0.5 || zone || state.layer === 'cave' || live.length < 80)
      ) {
        const label =
          p.group === 'peak' ? p.id : p.group === 'slot' ? p.name.split(' · ')[0] : p.name
        if (!shownNames.has(label)) {
          labels.push([label, u, v])
          shownNames.add(label)
        }
      }
    }
    if (visible && current(selected)) {
      const [u, v] = proj(selected.xyz)
      dot(u, v, 11, null, '#16383e', 4)
      dot(u, v, 11, null, '#fff6c6', 2.3)
      label(selected.name, u, v - 19)
      targets.unshift({ u, v, p: selected })
    }
    for (const row of labels) label(...row)
    if (pin) {
      const [u, v] = proj(pin)
      dot(u, v, 9, null, '#fff', 3)
      dot(u, v, 4, '#14313a')
    }
    const unit = [1000, 500, 250, 100, 50, 25, 10, 5, 2, 1].find((m) => m * k < 118) || 1
    $('measure').children[0].textContent = unit + ' m'
    $('measure').children[1].style.width = unit * k + 'px'
    $('scale').textContent = (100 / k).toFixed(1) + ' m / 100 px'
    cv.dataset.view = JSON.stringify([x, z, k])
    cv.dataset.layer = state.layer
    cv.dataset.level = state.level
    readout(x, z)
  }
  const touches = new Map()
  let start = null,
    spread = null
  cv.onpointerdown = (e) => {
    if (e.button !== 0) return
    cv.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, screen(e))
    start = { at: screen(e), x, z, moved: touches.size > 1 }
  }
  cv.onpointermove = (e) => {
    const [u, v] = screen(e)
    if (!touches.has(e.pointerId)) {
      readout(...world([u, v]))
      return
    }
    touches.set(e.pointerId, [u, v])
    if (touches.size === 2) {
      const [[a, b], [p, q]] = [...touches.values()],
        size = Math.hypot(a - p, b - q)
      if (spread && size > 0) zoom(size / spread, (a + p) / 2, (b + q) / 2)
      spread = size
      return
    }
    if (!start) return
    const dx = u - start.at[0],
      dz = v - start.at[1]
    if (Math.hypot(dx, dz) > 4) start.moved = true
    if (start.moved) pan(start.x - dx / k, start.z - dz / k)
  }
  cv.onpointerup = (e) => {
    if (start && !start.moved) {
      const [u, v] = screen(e),
        [a, b] = world([u, v])
      const near = targets.find((t) => Math.hypot(t.u - u, t.v - v) < 10)
      pin = near ? null : [a, 0, b]
      pick(a, b, near?.p)
      queue()
    }
    touches.delete(e.pointerId)
    start = null
    spread = null
  }
  cv.onpointercancel = (e) => {
    touches.delete(e.pointerId)
    start = null
    spread = null
  }
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(e.deltaY < 0 ? 1.26 : 1 / 1.26, ...screen(e))
    },
    { passive: false },
  )
  cv.onkeydown = (e) => {
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (a) pan(x + (a[0] * 65) / k, z + (a[1] * 65) / k)
    else if (e.key === 'Enter') pick(x, z)
    else if (e.key === '+' || e.key === '=') zoom(1.6)
    else if (e.key === '-') zoom(0.625)
    else if (e.key === 'Home') fit()
    else return
    e.preventDefault()
  }
  $('plus').onclick = () => zoom(1.65)
  $('minus').onclick = () => zoom(1 / 1.65)
  $('fit').onclick = fit
  new ResizeObserver(rsize).observe(cv)
  rsize()
  return {
    draw: queue,
    focus,
    fit,
    probe,
    mark(a, b) {
      pin = [a, 0, b]
      pan(a, b, Math.max(k, 1.8))
    },
    clear() {
      pin = null
    },
  }
}
