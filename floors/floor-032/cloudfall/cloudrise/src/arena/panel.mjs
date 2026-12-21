// AI 協作，未人工審閱。提示圖固定以站位朝目標為上，白箭頭表示玩家位置和視角。
import { colors, paths, sector, facing, hitPoint } from './geometry.mjs'

const modes = { melee: '定點', shore: '靠岸', air: '低掠' }
const legend = [
  ['stand', '○ 揮擊'],
  ['ally', '◇ 同伴'],
  ['dodge', '△ 側閃'],
  ['retreat', '⬡ 撤回'],
]
export function panel() {
  const canvas = document.createElement('canvas')
  canvas.id = 'arena-guide'
  canvas.width = 496
  canvas.height = 302
  canvas.style.cssText =
    'position:absolute;left:2.6vw;bottom:clamp(58px,10vh,100px);width:min(248px,42vw,50vh);pointer-events:none'
  canvas.hidden = true
  document.getElementById('hud').append(canvas)
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  function text(str, x, y, color = '#f3f6ef', size = 12) {
    g.fillStyle = color
    g.font = '500 ' + size + 'px "PingFang TC",sans-serif'
    g.fillText(str, x, y)
  }
  function draw(a, info, player, yaw) {
    canvas.hidden = false
    g.clearRect(0, 0, 248, 151)
    g.fillStyle = '#0b202dde'
    g.strokeStyle = '#decb9c8a'
    g.lineWidth = 1
    g.beginPath()
    g.roundRect(0.5, 0.5, 247, 150, 8)
    g.fill()
    g.stroke()
    if (!a) {
      text('場地演練　·　等候進場', 15, 29, colors.stand, 15)
      text(info.message, 15, 58)
      text('在 G 行旅簿選取演練站位，', 15, 90)
      text('用羅盤指引，或確認開發定位。', 15, 110)
      text('關閉演練請再按 G', 15, 136, '#adcbcd', 11)
      return
    }
    const { name, phase, phaseName, remaining, progress } = info
    text('演練　' + name, 12, 22, colors.stand, 14)
    const range = Math.hypot(player.x - a.stand[0], player.z - a.stand[2])
    const note =
      range > 1.5
        ? '距站位 ' + range.toFixed(1) + ' m'
        : (info.live ? '試排' : '空位') + ' · ' + (modes[a.mode] ?? '站位')
    text(note, 162, 22, '#c2d8d9', 11)
    const phaseLabel =
      a.routes.approach.length > 1 && phase === 'windup' ? '接近' : phaseName
    text(
      phaseLabel + '　' + remaining.toFixed(1) + ' 秒',
      125,
      48,
      '#fff5df',
      14,
    )
    g.fillStyle = '#7e9fa452'
    g.fillRect(126, 56, 109, 3)
    g.fillStyle =
      phase === 'dodge' || phase === 'windup' ? colors.target : colors.stand
    g.fillRect(126, 56, 109 * progress, 3)
    text('揮距 ' + a.weapon.toFixed(1) + ' m', 126, 77)
    text('試排半徑 ' + a.reach.toFixed(1) + ' m', 126, 94, colors.target)
    legend.forEach(([key, value], i) =>
      text(
        value,
        126 + (i % 2) * 58,
        116 + Math.floor(i / 2) * 18,
        colors[key],
      ),
    )
    const arc = sector(a),
      routes = paths(a)
    const points = [
      a.stand,
      ...arc,
      a.target,
      a.ally,
      a.dodge,
      a.retreat,
      ...routes.flatMap(([, r]) => r ?? []),
    ]
    const angle = facing(a),
      cos = Math.cos(angle),
      sin = Math.sin(angle)
    const orient = ([x, , z]) => [
      (x - a.stand[0]) * cos + (z - a.stand[2]) * sin,
      (z - a.stand[2]) * cos - (x - a.stand[0]) * sin,
    ]
    const unit = points.map(orient)
    const bounds = (i) => [
      Math.min(...unit.map((p) => p[i])),
      Math.max(...unit.map((p) => p[i])),
    ]
    const [x0, x1] = bounds(0),
      [z0, z1] = bounds(1)
    const scale = 88 / Math.max(x1 - x0, z1 - z0, 1)
    const pos = (p) => {
      const [x, z] = orient(p)
      return [
        62 + (x - (x0 + x1) / 2) * scale,
        87 + (z - (z0 + z1) / 2) * scale,
      ]
    }
    g.save()
    g.beginPath()
    g.roundRect(9, 33, 106, 108, 6)
    g.clip()
    g.fillStyle = '#061921ae'
    g.fillRect(9, 33, 106, 108)
    function line(pts, c, fill = false, width = 1.6) {
      g.beginPath()
      pts.forEach((p, i) => (i ? g.lineTo(...pos(p)) : g.moveTo(...pos(p))))
      g.lineWidth = width
      g.strokeStyle = colors[c]
      if (fill) {
        g.closePath()
        g.fillStyle = colors[c] + '39'
        g.fill()
      }
      g.stroke()
    }
    if (a.routes.approach.length > 1) {
      g.setLineDash([3, 3])
      line([a.source, a.xyz], 'target', false, 1.5)
      g.setLineDash([])
    }
    line(arc, 'target', true, 1)
    for (const corner of a.party.slice(2)) {
      const [x, y] = pos(corner)
      g.strokeStyle = colors.ally
      g.strokeRect(x - 2, y - 2, 4, 4)
    }
    for (const [key, p] of routes) {
      if (!p?.length) continue
      if (p === a.routes.pass) g.setLineDash([2, 3])
      line(p, key)
      g.setLineDash([])
    }
    line([a.stand, a.target], 'stand', false, phase === 'swing' ? 3 : 1.5)
    for (const [key, n] of [
      ['stand', 20],
      ['ally', 4],
      ['dodge', 3],
      ['retreat', 6],
      ['target', 4],
    ]) {
      const [x, y] = pos(key === 'target' ? hitPoint(a) : a[key])
      g.beginPath()
      for (let i = 0; i < n; i++)
        g.lineTo(
          x + 4 * Math.sin((2 * Math.PI * i) / n),
          y - 4 * Math.cos((2 * Math.PI * i) / n),
        )
      g.closePath()
      g.strokeStyle = colors[key]
      g.fillStyle = '#142637'
      g.fill()
      g.stroke()
    }
    const [x, y] = pos([player.x, player.y, player.z])
    g.translate(Math.max(15, Math.min(108, x)), Math.max(40, Math.min(134, y)))
    g.rotate(yaw - angle)
    g.beginPath()
    g.moveTo(0, -7)
    g.lineTo(4, 4)
    g.lineTo(0, 2)
    g.lineTo(-4, 4)
    g.closePath()
    g.fillStyle = '#ffffff'
    g.strokeStyle = '#00242e'
    g.lineWidth = 1.2
    g.fill()
    g.stroke()
    g.restore()
  }
  return {
    draw,
    hide: () => {
      canvas.hidden = true
    },
    dispose: () => canvas.remove(),
  }
}
