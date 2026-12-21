// AI 協作，未人工審閱。只讀場地、站位與生態。啟用不移動玩家、不觸發敵對行為。
import source from '../records/arenas.json' with { type: 'json' }
import { speciesById } from './habitats.mjs'
import { sketch, facing } from './arena/geometry.mjs'
import { panel } from './arena/panel.mjs'

const phases = [
  ['windup', '預備', 1.8],
  ['swing', '揮擊', 1.1],
  ['dodge', '側閃', 1.6],
  ['retreat', '撤回', 2.5],
]
const duration = phases.reduce((t, p) => t + p[2], 0)
const name = (a) =>
  a.species === '067' ? '擋水架' : speciesById.get(a.species).name
const meters = (p, [x, y, z]) => Math.hypot(p.x - x, p.y - y, p.z - z)
const valid = source.arenas.filter(
  (a) => a.weapon <= 2 && a.routes.approach?.length,
)
const byLayer = Object.groupBy(valid, (a) => a.layer)
const byRegion = Object.groupBy(valid, (a) => a.region)
function destinations(region) {
  return (byRegion[region.id] ?? []).map((a) => ({
    id: 'arena:' + a.id,
    group: '演練站位',
    name: name(a) + ' · ' + a.name,
    layer: a.layer,
    xyz: a.stand,
    yaw: facing(a),
    note: a.kind + '場地。可在下方開啟場地演練，依固定站位試走。',
  }))
}
function nearest(ctx, previous) {
  let choice = null,
    range = 16
  for (const a of byLayer[ctx.layer] ?? []) {
    const d = meters(ctx.player, a.stand)
    if (d > range || Math.abs(a.stand[1] - ctx.player.y) > 5) continue
    choice = a
    range = d
  }
  // 後撤時保留同一場地，走到另一站位時優先切換。
  if (
    range > 0.8 &&
    previous?.layer === ctx.layer &&
    meters(ctx.player, previous.stand) <= 16 &&
    Math.abs(previous.stand[1] - ctx.player.y) <= 5
  )
    return previous
  return choice
}
function stage(t) {
  for (const [phase, phaseName, total] of phases) {
    if (t < total)
      return { phase, phaseName, remaining: total - t, progress: t / total }
    t -= total
  }
  return {
    phase: 'windup',
    phaseName: '預備',
    remaining: phases[0][2],
    progress: 0,
  }
}
export function install(ctx) {
  const guide = panel(),
    pop = ctx.features.get('population')
  let enabled = false,
    active = null,
    marks = null,
    elapsed = 0,
    lastPaint = -1,
    live = false,
    reason = 'off'
  function reset() {
    marks?.dispose()
    active = marks = null
    live = false
    elapsed = 0
    lastPaint = -1
    guide.hide()
  }
  function toggle() {
    enabled = !enabled
    reason = enabled ? 'waiting' : 'off'
    if (!enabled) reset()
  }
  function journal(region) {
    const rows = [
      ['場地演練', '固定站位的空間示意，不會觸發攻擊、傷害或獎勵。'],
    ]
    if (enabled) {
      rows.push([
        '找站位',
        byRegion[region.id]?.length
          ? '從目的地選「演練站位」，可用羅盤或開發定位。'
          : '本區沒有演練站位，可改選其他地區。',
      ])
      rows.push([
        '讀圖',
        '圖上方朝接敵點，白箭頭是玩家視角。橙色扇面示意威脅方向，藍色虛線示意同伴錯身。',
      ])
      rows.push([
        '接敵',
        '岸邊和空中以橙色虛線標出生物進場。等牠接近再揮擊，金線只連接站位與近身目標。',
      ])
      if (active?.region === region.id)
        rows.push([
          '目前演練',
          name(active) +
            ' · ' +
            active.kind +
            ' · ' +
            active.party.length +
            ' 人試排',
        ])
    }
    return { rows, controls: [{ label: '場地演練', active: enabled, toggle }] }
  }
  function update({ dt, mode, t }) {
    if (!enabled) return
    if (
      mode !== 'walk' ||
      ctx.features.get('transit')?.riding ||
      ctx.features.get('finish')?.active
    ) {
      reason = 'suspended'
      if (active) reset()
      guide.hide()
      return
    }
    const a = nearest(ctx, active)
    if (a !== active) {
      reset()
      if (a) {
        active = a
        marks = sketch(a)
        ctx.scene.add(marks.group)
      }
    }
    if (!a) {
      if (reason !== 'distant')
        guide.draw(null, { message: '靠近同層演練站位 16 公尺內。' })
      reason = 'distant'
      return
    }
    reason = 'active'
    live = pop
      .visible()
      .some(
        (u) =>
          u.habitat === a.habitat && u.slot === a.slot && u.layer === a.layer,
      )
    if (!ctx.frozen) elapsed = (elapsed + dt) % duration
    const info = stage(elapsed)
    marks.update(info)
    if (lastPaint < 0 || t - lastPaint >= 0.05 || (dt === 0 && !ctx.frozen)) {
      guide.draw(a, { ...info, name: name(a), live }, ctx.player, ctx.cam.yaw)
      lastPaint = t
    }
  }
  function stats() {
    const base = {
      enabled,
      visible: !!active,
      reason,
      live,
      elapsed,
      id: active?.id ?? null,
    }
    if (!active) return base
    const {
      habitat,
      species,
      slot,
      layer,
      kind,
      stand,
      ally,
      dodge,
      retreat,
      xyz,
      target,
      weapon,
      reach,
      source,
      mode,
    } = active
    return {
      ...base,
      habitat,
      species,
      slot,
      layer,
      kind,
      stand,
      ally,
      dodge,
      retreat,
      xyz,
      target,
      weapon,
      reach,
      source,
      mode,
      ...stage(elapsed),
    }
  }
  return {
    journal,
    destinations,
    stats,
    update,
    dispose() {
      reset()
      guide.dispose()
    },
  }
}
