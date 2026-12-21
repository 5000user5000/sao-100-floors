// AI 協作，未人工審閱。沿用 G 的照準與二次確認，這裡只供查詢。
import { regionAt, regions } from './regions.mjs'
import doors from '../records/doorsteps.json' with { type: 'json' }
import civic from '../records/civic.json' with { type: 'json' }
import supply from '../records/supply.json' with { type: 'json' }

const index = (rows) => new Map(rows.map((p) => [p.id, p]))
const { entries } = doors
const steps = index(entries),
  people = index(civic.residents)
const places = index([
  ...civic.buildings,
  ...civic.facilities,
  ...civic.camps,
  ...civic.hubs,
])
const flows = index(supply.flows),
  types = index(supply.types),
  zones = index(regions)
const unique = (values) => [...new Set(values)].filter(Boolean).join('、')
const title = (p) =>
  p.label === '杉木林' ? p.label + ' · ' + p.street : p.label
const openPlace = (d) => d.open || d.kind !== 'building'
const keyOf = (id) => steps.get(id)?.region ?? places.get(id)?.region
const featured = civic.residents.filter((p) => p.source === '樓層原案')
const planning = '店務、分貨與住戶工作為規劃。交易、租住與常駐人物尚未實裝。'
const where = (p) => (p.address ? p.districtName + ' · ' + p.address : p.street)
const scope = (d) =>
  d.open
    ? '公共首層可進'
    : d.kind === 'building'
      ? '預留用途，室內未開放'
      : d.reason
const job = (r) =>
  r.source === '樓層原案' ? r.name + '（' + r.job + '）' : r.job
const work = (p) => unique(p.workers.map((id) => people.get(id)?.job))
const nameAt = (id) =>
  places.get(id)?.label ?? supply.places.find((s) => s.id === id)?.name

// 只列供應表上直接相鄰的一段。目的地可指向另一區，以站位區名查找。
function dispatch(p) {
  const legs = new Map()
  for (const id of p.flows) {
    const f = flows.get(id)
    if (!f) continue
    const route = [...f.via, f.to],
      i = route.indexOf(p.id)
    if (i < 0) continue
    const to = route[i + 1],
      other = to ?? route[i - 1]
    if (!other) continue
    if (!legs.has(other)) legs.set(other, { to, materials: [] })
    legs.get(other).materials.push(types.get(f.kind).name)
  }
  return [...legs]
    .map(([id, { to, materials }]) => {
      const zone = zones.get(keyOf(id))
      const target = (zone ? zone.name + '／' : '') + nameAt(id)
      return unique(materials) + (to ? '送往' : '來自') + target
    })
    .join('　')
}

function destination(d) {
  const p = places.get(d.id)
  const group = d.open
    ? '公共首層'
    : d.kind === 'camp'
      ? '沿途據點'
      : d.kind === 'facility'
        ? '作業與分貨'
        : '附近門前'
  const jobs = work(p)
  const materials = unique(p.materials.map((k) => types.get(k)?.name))
  const plan = [jobs, p.services.join('、'), materials]
    .filter(Boolean)
    .join(' · ')
  const note = [scope(d), where(p), plan && '規劃 ' + plan, p.use]
    .filter(Boolean)
    .join('。')
    .replace(/。+/g, '。')
  return {
    id: d.id,
    name: title(p),
    group,
    layer: d.layer,
    xyz: d.xyz,
    yaw: d.yaw,
    note,
  }
}

export function install(ctx) {
  const areas = new Map()
  for (const d of entries) {
    const p = places.get(d.id)
    if (!p || p.layer !== d.layer || p.open !== d.open)
      throw Error('城鎮資料不符 ' + d.id)
    if (!d.xyz || !d.access) continue
    if (!areas.has(d.region)) areas.set(d.region, [])
    areas.get(d.region).push(d)
  }
  function nearby(region) {
    const fly = ctx.mode === 'fly',
      p = fly ? ctx.camera.position : ctx.player,
      layer = fly ? ctx.viewLayer : ctx.layer
    if (regionAt(p.x, p.y, p.z, layer)?.id !== region.id) return []
    const distance = (d) =>
      Math.hypot(p.x - d.xyz[0], p.y - d.xyz[1], p.z - d.xyz[2])
    return (areas.get(region.id) ?? [])
      .filter((d) => d.layer === layer)
      .map((d) => ({ d, metres: distance(d) }))
      .filter((v) => v.metres <= 35)
      .sort((a, b) => a.metres - b.metres)
  }
  function destinations(region) {
    const fixed = (areas.get(region.id) ?? []).filter(openPlace)
    const adjacent = nearby(region)
      .filter((v) => !openPlace(v.d))
      .slice(0, 4)
      .map((v) => v.d)
    return [...fixed, ...adjacent].map(destination)
  }
  function journal(region) {
    const area = areas.get(region.id)
    if (!area) return null
    const rows = [],
      closest = nearby(region)
    if (closest.length) {
      const { d, metres } = closest[0],
        p = places.get(d.id)
      rows.push(
        ['最近', title(p) + ' · ' + metres.toFixed(1) + ' m · ' + scope(d)],
        ['用途規劃', p.use],
      )
      const offering = unique([
        ...p.services,
        ...p.materials.map((k) => types.get(k)?.name),
      ])
      if (offering) rows.push(['服務物產', offering])
      const staff = p.workers.map((id) => people.get(id)).map(job)
      if (staff.length) rows.push(['工作規劃', unique(staff)])
      const home = p.residents
        .map((id) => people.get(id))
        .map((r) => job(r) + '赴' + nameAt(r.work))
      if (home.length) rows.push(['住戶規劃', unique(home)])
      const route = dispatch(p)
      if (route) rows.push(['分貨規劃', route])
      if (closest.length > 1)
        rows.push([
          '周邊',
          closest
            .slice(1, 5)
            .map(
              ({ d, metres }) =>
                title(places.get(d.id)) + ' ' + Math.round(metres) + ' m',
            )
            .join('、'),
        ])
    }
    const halls = area.filter((d) => d.open).map((d) => places.get(d.id))
    if (halls.length)
      rows.push([
        '可進首層',
        halls
          .map((p) => p.label + '（' + p.services.slice(0, 2).join('、') + '）')
          .join('、'),
      ])
    const transfers = area.filter(
      (d) => !d.open && openPlace(d) && places.get(d.id).flows.length,
    )
    if (transfers.length)
      rows.push([
        '分貨據點',
        transfers.map((d) => title(places.get(d.id))).join('、'),
      ])
    for (const r of featured.filter((r) => keyOf(r.work) === region.id)) {
      const home = places.get(r.home)
      rows.push([
        '人物規劃',
        r.name +
          ' · ' +
          r.job +
          '，在' +
          nameAt(r.work) +
          '工作，住' +
          where(home) +
          '。',
      ])
    }
    rows.push(
      [
        '查詢',
        '上方可選目的地查看服務規劃。羅盤顯示直線方向。' +
          (area.some((d) => !openPlace(d))
            ? '「附近門前」列出同區 35 m 內最近四處未開放房屋。'
            : ''),
      ],
      ['範圍', planning],
    )
    return { title: '街坊', rows }
  }
  return {
    entries,
    destinations,
    journal,
    stats: () => ({
      entries: entries.length,
      halls: entries.filter((d) => d.open).length,
      destinations: entries.filter(openPlace).length,
      regions: areas.size,
    }),
  }
}
