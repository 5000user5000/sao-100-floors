// AI 協作，未人工審閱。洞路只讀角色與路網。不經手移動、角色存檔或生成。
import data from '../records/underways.json' with { type: 'json' }
import { regionAt } from './regions.mjs'
import { trail, cardinal } from './underways/guide.mjs'
const places = Object.groupBy(data.points, (p) => p.region)
const id = (p) => 'underways:' + p.id
const routes = [...data.paths, ...data.trunk]
const byId = new Map(routes.map((r) => [r.id, r]))
function destinations(region) {
  return (places[region.id] ?? []).map((p) => ({
    id: id(p),
    name: p.name,
    layer: p.layer,
    xyz: p.xyz,
    yaw: p.yaw,
    group: '洞路 · ' + p.kind,
    note: p.clue + ' ' + p.access,
  }))
}
export function install(ctx) {
  const cave = ctx.features.get('caves'),
    { player: p } = ctx
  const roads = routes.map((r) => {
    const points = cave.waypoints(r.id)
    // 四條出口支路原始折線以坡腳為起點。補上洞外 4 m 的實際接路點。
    if (r.kind === 'exit') {
      const gate = data.gates.find((g) => g.path === r.id)
      points.unshift(cave.arrival(gate.id).slice(0, 3))
    }
    return trail(r, points, data.gates)
  })
  let selected = null,
    near = null,
    tracking = null
  const hud = document.createElement('div')
  hud.id = 'underways-guide'
  hud.hidden = true
  hud.style.cssText =
    'position:fixed;right:2.6vw;bottom:23%;max-width:min(380px,92vw);font:15px/1.55 "PingFang TC",sans-serif;color:#fff4cb;padding:6px 11px;background:#122633e8;border-right:3px solid #85d2ce;border-radius:3px;pointer-events:none'
  document.getElementById('hud').append(hud)
  const walking = () =>
    ctx.mode === 'walk' &&
    !ctx.features.get('transit')?.riding &&
    !ctx.features.get('finish')?.active
  const local = () =>
    walking() ? regionAt(p.x, p.y, p.z, ctx.layer)?.id : null
  function close(list) {
    let point = null,
      best = 11 ** 2
    for (const q of list) {
      if (q.layer !== ctx.layer) continue
      const [x, y, z] = q.xyz
      if (Math.abs(y - p.y) > 4) continue
      const d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2
      if (d < best) {
        point = q
        best = d
      }
    }
    return point
  }
  function available() {
    return roads
      .map((r) => ({ r, q: r.project(p, ctx.layer) }))
      .filter(({ q }) => q && q.gap <= 9)
      .sort((a, b) => a.q.gap - b.q.gap)
  }
  function pick(r, dir) {
    if (!walking() || !available().some((e) => e.r === r)) return
    selected = { r, dir }
  }
  function journal(region) {
    const list = places[region.id]
    if (!list) return null
    const rows = [],
      controls = [],
      here = local() === region.id
    const q = here ? close(list) : null
    const ecology = data.ecology[region.id]
    if (here && selected) {
      const { r, dir } = selected
      controls.push({
        label: '停止沿線提示',
        action: true,
        toggle: () => {
          selected = null
        },
      })
      rows.push([
        '引路中',
        r.name + ' → ' + (dir > 0 ? r.to : r.from) + '。' + r.detail,
      ])
    }
    if (here)
      for (const { r, q: a } of available()) {
        for (const dir of [1, -1]) {
          if ((dir > 0 ? r.length - a.d : a.d) < 1.6 && a.gap < 2) continue
          if (selected?.r === r && selected.dir === dir) continue
          controls.push({
            label: r.name + ' → ' + (dir > 0 ? r.to : r.from),
            action: true,
            toggle: () => pick(r, dir),
          })
        }
      }
    if (q) {
      rows.push([q.name, q.clue + ' ' + q.detail])
      if (q.history) rows.push(['由來', q.history])
      if (
        q.origin &&
        Math.hypot(q.origin[0] - q.xyz[0], q.origin[2] - q.xyz[2]) > 1
      )
        rows.push(['回路', q.access])
    }
    if (controls.length)
      rows.push([
        '看路',
        '選一個方向後按 G 關閉，右下角會提示轉向。再按 G 可改道或停止。',
      ])
    else
      rows.push([
        '看路',
        '在目的地選洞路，依接路說明到現場。沿路按 G 可選去向。羅盤顯示直線，轉彎請跟沿線提示。',
      ])
    if (!ecology) {
      for (const g of list) rows.push([g.name, g.clue + g.detail])
      return { title: '洞路', rows, controls }
    }
    if (region.id === 'ore') {
      rows.push(
        [
          '辨車',
          ctx.features.get('transit').haul.stats().service
            ? '公共礦道留半幅步行。兩站有絞盤、吊籃，按 E 搭車。'
            : '礦車停駛，沿公共礦道走。',
        ],
        ['岔路', '煤花廳殘軌往沉階湖，只能步行。路邊廢礦車不載客。'],
        [
          '棲地',
          '本區沒有預設棲地。梳趾壁蛛在舊河床側壁，雙囊鼴見於根廳及岩棚附近的白蕈床。',
        ],
      )
    } else {
      rows.push(
        ['遷徙', data.migration.detail],
        [
          '避戰',
          region.id === 'root'
            ? '避開岸邊石耳蟹和舊河床側壁。跟中線過渡根橋，也可從乾碼頭走舊埠涵道到根廳。'
            : '井繩蛇在舊埠外垂根。沿湖岸路回岩棚，轉研究營地。沿路中線行走，別往側灣下水。',
        ],
        [
          '棲地',
          ecology.habitats.length +
            ' 處，' +
            ecology.slots +
            ' 個位置。' +
            ecology.species.join('、') +
            '。實際出現依生態條件。',
        ],
      )
    }
    rows.push(
      [
        '採集',
        ecology.gather
          .map((s) => s.name + ' · ' + byId.get(s.road).name)
          .join('，') + '。站穩後在「採集」試採。',
      ],
      ['水岸', '水線可能中斷或轉為伏流。涉水前折返，橋下河槽沒有步道。'],
    )
    return { title: '洞路', rows, controls }
  }
  function update() {
    const active = walking() && ctx.layer !== 'tower'
    near = active ? close(data.points) : null
    tracking =
      active && selected ? selected.r.guide(p, ctx.layer, selected.dir) : null
    if (selected && (!tracking || tracking.arrived)) selected = null
    let msg = ''
    if (tracking && !tracking.arrived) {
      const { dest, face, remain, back, gap, yaw } = tracking
      const angle = yaw - ctx.cam.yaw
      const turn = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
        ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
      ]
      msg =
        turn +
        ' ' +
        face +
        '　' +
        (back
          ? '回路中線 ' + Math.ceil(gap) + ' m'
          : dest + ' · 沿路 ' + Math.ceil(remain) + ' m')
    } else if (near) msg = 'G　洞路 · ' + near.name
    if (hud.textContent !== msg) hud.textContent = msg
    hud.hidden = !msg || ctx.frozen
  }
  const stats = () => ({
    points: data.points.length,
    routes: roads.length,
    near: near?.id ?? null,
    guide: selected?.r.id ?? null,
    direction: selected?.dir,
  })
  return {
    journal,
    destinations,
    update,
    stats,
    dispose() {
      hud.remove()
    },
  }
}
