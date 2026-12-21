// AI 協作，未人工審閱。現場線索只讀角色位置，山峰到訪沿用 F 輿圖。
import discoveries from '../records/discoveries.json' with { type: 'json' }
import summits from '../records/summits.json' with { type: 'json' }
import { regionAt } from './regions.mjs'
import { landmarks } from './exploration/landmarks.mjs'

const { points } = discoveries,
  { peaks } = summits
const all = [...points, ...peaks]
const byRegion = Object.groupBy(all, (p) => p.region)
const byLayer = Object.groupBy(all, (p) => p.layer)
const peakIds = new Set(peaks.map((p) => p.id))
const isPeak = (p) => peakIds.has(p.id)
const name = (p) =>
  isPeak(p) && !p.name.includes(p.id) ? p.id + ' ' + p.name : p.name
const dist2 = ({ x, y, z }, { xyz: [a, b, c] }) =>
  (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2
const direction = (yaw) =>
  ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][
    ((Math.round((yaw * 4) / Math.PI) % 8) + 8) % 8
  ]
const toward = ({ x, z }, { xyz: [a, , c] }) =>
  direction(Math.atan2(a - x, z - c))
const layerTitles = { surface: '地表', tower: '塔內', cave: '地底' }

export function install(ctx) {
  const scenery = landmarks(ctx)
  const label = document.createElement('div')
  label.id = 'explore-label'
  label.style.cssText =
    'position:absolute;left:2.6vw;top:clamp(139px,18vh,152px);max-width:min(330px,80vw);color:#fff3cd;background:#112a32dc;border-left:3px solid #dfb467;padding:5px 10px;border-radius:2px;font-size:clamp(12px,1.1vw,15px);pointer-events:none'
  label.hidden = true
  document.getElementById('hud').append(label)
  const { player } = ctx
  const walking = () =>
    ctx.mode === 'walk' &&
    !ctx.features.get('transit')?.riding &&
    !ctx.features.get('finish')?.active
  function close() {
    if (!walking() || ctx.features.get('play').jumpHeight() > 0.01) return null
    let nearest = null,
      best = 6 ** 2
    for (const p of byLayer[ctx.layer]) {
      if (Math.abs(p.xyz[1] - player.y) > 2) continue
      const d = dist2(player, p)
      if (d < best && (!isPeak(p) || d < 5 ** 2)) {
        nearest = p
        best = d
      }
    }
    return nearest
  }
  function destinations(region) {
    // 小型採集物沿用試採鏡位，避開角色肩背。
    const samples = ctx.features.get('gather').destinations(region)
    return (byRegion[region.id] ?? []).map((p) => ({
      id: 'explore:' + p.id,
      name: name(p),
      layer: p.layer,
      xyz: p.xyz,
      yaw: samples.find((s) => s.id === p.source)?.yaw ?? p.yaw,
      group: isPeak(p) ? '山頂' : '沿途發現',
      note: isPeak(p)
        ? (ctx.ink.bagged(p.id) ? '已到訪。' : '') +
          p.clue +
          p.access +
          '定位在峰頂。'
        : [p.kind, p.clue, p.access].filter(Boolean).join(' · '),
    }))
  }
  function journal(region) {
    const here =
      walking() &&
      regionAt(player.x, player.y, player.z, ctx.layer)?.id === region.id
    const local = byRegion[region.id] ?? [],
      near = here && close(),
      rows = []
    if (near) {
      const face = near.target
        ? toward(player, { xyz: near.target })
        : direction(near.yaw)
      rows.push(
        ['現場', name(near) + ' · ' + near.kind + ' · 朝' + face + '看'],
        ['細看', near.detail],
      )
      const branch =
        near.peak ?? (peakIds.has(near.source) ? near.source : null)
      if (branch)
        rows.push([
          '岔路',
          '此處接上 ' + branch + '。按 F 選「山徑」查看走法。',
        ])
    }
    const other = local.filter((p) => !isPeak(p) && p !== near)
    if (here) other.sort((a, b) => dist2(player, a) - dist2(player, b))
    for (const p of other.slice(0, 2)) {
      const hint =
        here && p.layer === ctx.layer
          ? toward(player, p) +
            '方直線 ' +
            Math.round(Math.sqrt(dist2(player, p))) +
            ' m'
          : layerTitles[p.layer]
      rows.push([name(p), hint + ' · ' + p.clue])
    }
    const summits = local.filter(isPeak)
    if (summits.length) {
      const count = summits.filter((p) => ctx.ink.bagged(p.id)).length
      rows.push([
        '山頂',
        '本區已到訪 ' +
          count +
          ' / ' +
          summits.length +
          '。在「目的地」查峰名與接路線索，按 F 選「山徑」看登山口。',
      ])
    }
    if (!near)
      rows.push([
        '找線索',
        '在「目的地」選沿途發現，跟著羅盤找路。走到站位再按 G 看現場細節。',
      ])
    return { title: '探索', rows }
  }
  let current = null
  function update({ eye, layer, mode }) {
    scenery.update(eye, mode === 'walk' ? layer : ctx.viewLayer)
    const p = close()
    if (current === p) return
    current = p
    label.hidden = !p
    label.textContent = p ? 'G　探索 · ' + name(p) : ''
  }
  return {
    update,
    journal,
    destinations,
    blocked: scenery.blocked,
    stats: () => ({
      points: points.length,
      peaks: peaks.length,
      near: current?.id ?? null,
      shown: scenery.shown(),
    }),
    dispose() {
      label.remove()
      scenery.dispose()
    },
  }
}
