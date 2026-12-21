// AI 協作，未人工審閱。空間演練只用固定場地資料，不改任何角色或生物。
import * as T from 'three'

export const colors = {
  stand: '#ffdc85',
  ally: '#86ccff',
  dodge: '#ccadff',
  retreat: '#72f1c1',
  target: '#ff8966',
}
export const hitPoint = (a) => (a.species === '067' ? a.target : a.xyz)
export const facing = (a) =>
  Math.atan2(hitPoint(a)[0] - a.stand[0], a.stand[2] - hitPoint(a)[2])
export const paths = (a) => [
  ['ally', a.routes.ally],
  ['dodge', a.routes.dodge],
  ['retreat', a.routes.retreat],
  ['ally', a.routes.pass],
]

// 橙色扇形朝向主手，沿半徑的數值是水平示意。圖鑑沒有指定攻擊角度。
export function sector(a) {
  const [x, y, z] = a.xyz,
    yaw = facing(a) + Math.PI
  const spread = ((a.mode === 'melee' ? 32 : 15) * Math.PI) / 180
  const arc = []
  for (let i = -12; i <= 12; i++) {
    const t = yaw + (spread * i) / 12
    arc.push([x + Math.sin(t) * a.reach, a.stand[1], z - Math.cos(t) * a.reach])
  }
  return [[x, y, z], ...arc]
}

// 只在切換場地時重建。面和線分開合批，以便提示時序和釋放。
function brush() {
  const pos = [],
    rgb = []
  let tint
  const point = (p) => {
    pos.push(...p)
    rgb.push(...tint)
  }
  function triangle(a, b, c) {
    point(a)
    point(b)
    point(c)
  }
  function line(a, b, width) {
    const x = b[0] - a[0],
      z = b[2] - a[2],
      l = Math.hypot(x, z)
    if (l < 1e-5) {
      const shift = (p, k) => [p[0] + k, p[1], p[2]]
      triangle(shift(a, width), shift(a, -width), shift(b, width))
      triangle(shift(b, width), shift(a, -width), shift(b, -width))
      return
    }
    const v = (p, k) => [p[0] + (k * z) / l, p[1], p[2] - (k * x) / l]
    triangle(v(a, width), v(a, -width), v(b, width))
    triangle(v(b, width), v(a, -width), v(b, -width))
  }
  function route(points, r = 0.035) {
    for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], r)
  }
  function marker([x, y, z], n, r) {
    const pts = Array.from({ length: n + 1 }, (_, i) => [
      x + r * Math.sin((i * 2 * Math.PI) / n),
      y,
      z - r * Math.cos((i * 2 * Math.PI) / n),
    ])
    route(pts, 0.041)
  }
  function arrow(a, b, r = 0.14) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      d = Math.hypot(dx, dz)
    if (d < 0.01) return
    const p = (k) => [
      b[0] + ((k * dz - 1.55 * dx) * r) / d,
      b[1],
      b[2] - ((k * dx + 1.55 * dz) * r) / d,
    ]
    triangle(b, p(1), p(-1))
  }
  function mesh(name) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
        forceSinglePass: true,
      }),
    )
    m.name = name
    return m
  }
  return {
    triangle,
    route,
    marker,
    arrow,
    mesh,
    color: (c) => {
      tint = new T.Color(colors[c]).toArray()
    },
  }
}
export function sketch(a) {
  const group = new T.Group()
  group.name = '場地演練 ' + a.id
  const trail = brush(),
    stroke = brush(),
    area = brush()
  const lift = ([x, y, z]) => [x, y + 0.13, z]
  for (const [color, pts] of paths(a)) {
    if (!pts?.length) continue
    const route = pts.map(lift)
    trail.color(color)
    trail.route(route)
    if (route.length > 1)
      trail.arrow(route[Math.max(0, route.length - 3)], route.at(-1))
  }
  for (const [key, n] of [
    ['stand', 36],
    ['ally', 4],
    ['dodge', 3],
    ['retreat', 6],
  ]) {
    trail.color(key)
    trail.marker(lift(a[key]), n, 0.32)
  }
  // 藍色同伴點包含多人站位。首位和第一名同伴已有主標記。
  trail.color('ally')
  for (const spot of a.party.slice(2)) trail.marker(lift(spot), 4, 0.26)
  const incoming = a.routes.approach
  if (incoming.length > 1) {
    // 空中和岸邊的橙色虛線只標出生位至接敵點，與主手距離分開。
    trail.color('target')
    const approach = incoming.map(lift)
    for (let i = 0; i < approach.length - 1; i += 5)
      trail.route(approach.slice(i, i + 4), 0.029)
    trail.arrow(approach[Math.max(0, approach.length - 4)], approach.at(-1))
  }
  const hand = [a.stand[0], a.stand[1] + 1.16, a.stand[2]]
  stroke.color('stand')
  if (a.weapon <= 2) stroke.route([hand, a.target], 0.026)
  if (a.weapon <= 2) stroke.arrow(hand, a.target, 0.118)
  stroke.marker(a.target, 4, 0.135)
  if (a.species === '067') {
    // 示意擋水架下緣，獨立於守層者本體。用金色立框避免誤把苔背作為揮擊目標。
    const [x, y, z] = a.target,
      angle = facing(a)
    const frame = (u, v) => [
      x + u * Math.cos(angle),
      y + v,
      z + u * Math.sin(angle),
    ]
    const board = (x0, y0, x1, y1) => {
      stroke.triangle(frame(x0, y0), frame(x0, y1), frame(x1, y0))
      stroke.triangle(frame(x1, y0), frame(x0, y1), frame(x1, y1))
    }
    for (const u of [-0.79, -0.39, 0.39, 0.79])
      board(u - 0.024, 0, u + 0.024, 1.08)
    for (const v of [0, 0.94]) board(-0.88, v, 0.88, v + 0.075)
  }
  const arc = sector(a).map(lift)
  area.color('target')
  for (let i = 2; i < arc.length; i++) area.triangle(arc[0], arc[i - 1], arc[i])
  trail.color('target')
  trail.route(arc.slice(1), 0.026)
  trail.arrow(arc[0], arc[13])
  const base = trail.mesh('演練站位與路徑'),
    fan = area.mesh('試排範圍'),
    swing = stroke.mesh('武器方向')
  group.add(base, fan, swing)
  base.material.opacity = 0.91
  const cursor = new T.Mesh(
    new T.OctahedronGeometry(0.093),
    new T.MeshBasicMaterial({ toneMapped: false }),
  )
  cursor.name = '演練動向'
  group.add(cursor)
  function follow(route, p, c) {
    const n = Math.min(1, p) * (route.length - 1),
      i = Math.floor(n),
      u = n - i
    const a = route[i],
      b = route[i + 1] ?? a
    cursor.position.set(
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u + 0.16,
      a[2] + (b[2] - a[2]) * u,
    )
    cursor.material.color.set(colors[c])
  }
  return {
    group,
    update({ phase, progress }) {
      cursor.visible = phase !== 'windup' || incoming.length > 1
      if (phase === 'windup') follow(incoming, progress, 'target')
      else if (phase === 'swing') follow([hand, a.target], progress, 'stand')
      else if (phase === 'dodge')
        follow(a.routes.dodge, Math.sin(progress * Math.PI), 'dodge')
      else follow(a.routes.retreat, progress, 'retreat')
      fan.material.opacity =
        phase === 'windup' ? 0.23 : phase === 'dodge' ? 0.36 : 0.058
      swing.material.opacity =
        phase === 'swing' ? 1 : a.species === '067' ? 0.72 : 0.24
    },
    dispose() {
      group.removeFromParent()
      for (const m of group.children) {
        m.geometry.dispose()
        m.material.dispose()
      }
    },
  }
}
