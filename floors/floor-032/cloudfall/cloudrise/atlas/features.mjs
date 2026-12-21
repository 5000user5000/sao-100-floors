// ai_assisted: true, human_reviewed: false
// AI 協作，未人工審閱。由紀錄建立跨主題索引，原始 ID 另存，僅 UI 鍵加前綴。
import { townData, index, splitRoad } from './town.mjs'
import { band, towerFloor } from './levels.mjs'
import { riskAt, stationBuffers, dangerSites } from '../src/risk/rules.mjs'
import { regionAt } from '../src/regions.mjs'
import assert from 'node:assert/strict'

const pos = (v) => v?.map((n) => Number(n.toFixed(2))).join(' / ')
const note = (...s) => s.filter(Boolean).join('　')
const stamp = (t) => {
  const cs = Math.round(t * 100)
  return Math.floor(cs / 6000) + ' 分 ' + ((cs % 6000) / 100).toFixed(2) + ' 秒'
}
export function prepare(d) {
  const town = townData(d),
    records = [],
    lines = [],
    areas = index(d.regions.regions),
    roads = index(d.space.segments)
  const named = (k) => town.nodes.get(k)?.name ?? town.catalog.get(k)?.label ?? k
  const groups = index(d.regions.groups),
    species = index(d.species.species)
  function add(group, p, topics, kind, name, body, extra = {}) {
    const xyz = extra.xyz ?? p.xyz,
      layer = p.layer
    assert(
      xyz?.length === 3 &&
        xyz.every(Number.isFinite) &&
        ['surface', 'tower', 'cave'].includes(layer) &&
        name,
      group + ':' + p.id,
    )
    const region = p.region ?? regionAt(...xyz, layer)?.id
    const v = {
      uid: group + ':' + p.id,
      id: p.id,
      group,
      name,
      kind,
      xyz,
      layer,
      region,
      topics,
      body: body.filter(Boolean),
      level: layer === 'tower' ? band(xyz[1]) : -1,
      ...extra,
    }
    if (v.color != null) assert.match(v.color, /^#[0-9a-f]{6}$/i)
    records.push(v)
    return v
  }
  function line(e, topics, group, extra = {}) {
    lines.push({
      id: e.id,
      layer: e.layer,
      level: e.layer === 'tower' ? towerFloor(e.id) : -1,
      points: e.points,
      topics,
      group,
      ...extra,
    })
  }
  for (const p of areas.values()) {
    add(
      'region',
      p,
      [0, 1],
      '主區',
      p.name,
      [
        groups.get(p.group)?.name + ' · ' + p.landmark,
        '景觀色　' + p.color + '　' + p.climate + '。' + p.vegetation + '。',
        p.use,
        '鄰區　' + p.neighbors.map((n) => areas.get(n).name).join('、'),
        {
          blossom: '近中景為櫻花樹，低谷沿溪辨認粉紅樹冠。',
          amber: '近中景為糖楓與挪威雲杉，沿山徑辨認橘紅葉和深綠針葉。',
        }[p.id] ?? '景觀提示　' + p.landmark + '　／　' + p.climate + '。' + p.vegetation + '。',
        '鄰近線索　' + p.creatures.join('、') + '。實際分布請查棲地。',
      ],
      {
        region: p.id,
        color: p.color,
        photo: p.id,
        alias: { blossom: '粉紅花谷 粉谷 櫻色', amber: '橘色山林 橘林 秋林' }[p.id],
      },
    )
  }
  for (const p of d.regions.subregions)
    add('sub', p, [0], '次區', p.name, ['分區參考點，邊緣植被與地色會逐漸過渡。'])
  for (const p of d.space.nodes) {
    if (/^world:(ladder|canal)\d+$/.test(p.id)) continue
    add('node', p, [0], '路口', p.name, ['連接　' + p.edges.join('、')])
  }
  for (const e of [...d.space.segments, ...d.space.caves.paths]) {
    const parts =
      e.layer === 'tower' ? [{ layer: e.layer, id: e.id, points: e.points }] : splitRoad(e)
    for (const part of parts) line(part, [0, 4], 'road')
    const main = parts.find((x) => x.layer === e.layer) ?? parts[0]
    add(
      'road',
      { ...e, layer: main.layer, xyz: main.points[Math.floor(main.points.length / 2)] },
      [0, 4],
      e.kind === '露天' ? '地表道路' : '路段',
      e.name ?? named(e.from) + ' → ' + named(e.to),
      [
        e.length ? '全段 ' + Math.round(e.length) + ' m' : '洞區支路',
        e.id === 'L015'
          ? '兩端在地表，中段是公共礦道。'
          : e.id === 'L182'
            ? '兩條登塔路共用，僅計一次。'
            : null,
      ],
      { quiet: true, parts, level: main.layer === 'tower' ? towerFloor(e.id) : -1 },
    )
  }
  for (const e of d.space.tower.lines) line({ ...e, layer: 'tower' }, [0, 4], 'road')
  for (const e of d.space.water.lakes)
    line({ id: e.id, points: e.outline, layer: 'surface' }, [0, 1], 'lake')
  for (const e of [...d.space.water.channels, ...d.space.water.falls])
    line({ ...e, layer: 'surface' }, [0, 1], 'river')
  for (const e of d.space.caves.rivers) line({ ...e, layer: 'cave' }, [0, 1], 'river')
  for (const p of town.places) {
    const at = p.stand ?? p.center,
      main = p.kind === 'buildings'
    const status = p.open ? '公共首層可進' : main ? '室內未開放' : p.status
    add(
      'place',
      p,
      [0, 6, ...(p.services?.length || p.materials?.length ? [3] : [])],
      p.category,
      p.label,
      [
        note(p.districtName, p.street, status),
        p.use,
        p.services?.length ? '服務　' + p.services.join('、') : null,
        '中心　' + pos(p.center),
        p.stand ? '門前或室外落點　' + pos(at) : '只標示交接路口。',
      ],
      {
        xyz: at,
        quiet: main && !p.open,
        open: p.open,
        alias: note(p.sign, p.job, p.name, p.status),
      },
    )
  }
  for (const p of d.safety.circles)
    add(
      'protect',
      p,
      [6],
      '安全圈',
      p.name,
      [
        '中心半徑 ' +
          p.radius +
          ' m，外加 ' +
          p.buffer +
          ' m 緩衝帶。敵對生物不可在保護範圍內生成。',
      ],
      { r: p.radius, buffer: p.buffer },
    )
  for (const p of stationBuffers)
    add('stop', p, [6, 4], '站心緩衝', p.name, ['以站心為準，半徑 ' + p.radius + ' m 內停追。'], {
      r: p.radius,
    })
  for (const p of d.safety.roads)
    line({ ...p, points: p.points.map(([x, z]) => [x, 0, z]) }, [6], 'buffer', { r: p.radius })
  for (const p of dangerSites)
    add(
      'elite',
      p,
      [2],
      '菁英警戒',
      p.name,
      ['水平 ' + p.radius + ' m，高差 ' + p.vertical + ' m 內核對。安全圈與緩衝優先。'],
      { r: p.radius },
    )
  for (const p of [...d['habitat-surface'].habitats, ...d['habitat-below'].habitats]) {
    const sp = species.get(p.species)
    p.slots.forEach((xyz, i) => {
      const risk = riskAt(...xyz, p.layer)
      assert(!sp.combat || !risk.protected, p.id)
      add(
        'slot',
        { ...p, id: p.id + '#' + (i + 1), region: p.slotRegions?.[i] },
        [2],
        sp.combat ? '戰鬥棲地' : '生活棲地',
        sp.name + ' · ' + p.name,
        [
          sp.category + ' · ' + p.medium + ' · ' + risk.name,
          '候選點 ' +
            (i + 1) +
            ' / ' +
            p.slots.length +
            '，棲地上限 ' +
            p.cap +
            '。不代表固定出現。',
          sp.behavior,
          sp.cue,
          '觀察位　' + pos(p.watch),
          p.notes,
        ],
        {
          xyz,
          alias: note(p.id, p.species, sp.band),
          combat: sp.combat,
          risk: risk.kind,
          habitat: p.id,
        },
      )
    })
  }
  for (const p of d.arenas.arenas)
    add(
      'arena',
      p,
      [2],
      p.kind + '演練',
      species.get(p.species).name + ' · ' + p.name,
      [
        '角色站位　' + pos(p.stand),
        '側移　' + pos(p.dodge),
        '撤退　' + pos(p.retreat),
        '僅供空間演練。',
      ],
      { xyz: p.stand, quiet: true, alias: p.habitat },
    )
  for (const r of town.routes) {
    const p = r.site,
      g = town.goods.get(r.kind)
    add(
      'gather',
      p,
      [3],
      g.name,
      p.name,
      [
        p.action + '。' + p.note,
        '乾地操作位　' + pos(p.stand),
        '採集物或浮標　' + pos(p.xyz),
        '送往　' + r.stops.map(named).join(' → '),
        g.rule,
        g.alternative,
        '沿路送至交接路口，同站交接不另畫線。',
      ],
      { xyz: p.stand, target: p.xyz, parts: r.parts, alias: g.uses.join(' ') },
    )
  }
  for (const p of d.wayfare.points)
    add('wayfare', p, [4], '轉乘與休息', p.name, [p.note, p.alternative, p.edges?.join('、')])
  line({ id: 'haul', layer: 'cave', points: d.haul.points }, [4], 'transit')
  const mode = { walk: '步行', cable: '索道', haul: '礦車' }
  for (const p of d.times.routes) {
    const from = named(p.from),
      to = p.id === 'hunt' ? '收傘蛛觀察點' : named(p.to)
    const first = p.segments[0],
      last = p.segments.at(-1)
    assert(Math.abs(p.segments.reduce((a, v) => a + v.sec, 0) - p.sec) < 0.05, p.id)
    const ride = p.segments.some((s) => s.mode !== 'walk')
    add(
      'journey',
      { ...p, xyz: first.points[0], layer: first.startLayer },
      [4],
      ride ? '轉乘' : '全程步行',
      p.name,
      [
        from + ' → ' + to + '　' + stamp(p.sec),
        '起點　' + pos(first.points[0]),
        '終點　' + pos(last.points.at(-1)),
        '一般步速的遊戲實測，含接近月台與上下車，不含人工反應時間。' + p.tag,
        {
          dock: '首次進洞在 4 分 54.95 秒，終點在乾碼頭。',
          east: '9 分 46.20 秒抵東門，續走 L005 至塔基。',
          hunt: '含離開主路到觀察點的 3.30 秒。',
          mineHaul: '比 18 分鐘目標上限多 9.06 秒。',
        }[p.id],
      ],
      {
        alias: from + ' ' + to,
        quiet: true,
        from: p.from,
        to: p.to,
        ride,
        time: stamp(p.sec),
        parts: p.segments.map((s) => ({
          layer: s.layer,
          mode: s.mode,
          points: s.points,
          caption:
            (mode[s.mode] ?? s.mode) +
            ' · ' +
            ([s.from, s.to]
              .map((id) => d.wayfare.points.find((k) => k.id === id)?.name)
              .filter(Boolean)
              .join(' → ') ||
              s.edges.join('、') ||
              '月台接駁') +
            ' · ' +
            stamp(s.sec),
        })),
      },
    )
  }
  for (const s of d.times.routes.flatMap((p) => p.segments))
    if (s.mode === 'cable') {
      line({ ...s, id: 'cable' }, [4], 'transit')
      break
    }
  for (const p of d.summits.peaks) {
    const { up, down } = p.profile,
      conn = p.connection,
      track = d.space.peaks.find((s) => s.id === p.id)
    const remote = d.density.remote.find((t) => t.id === p.id)
    add(
      'peak',
      p,
      [5, 0],
      p.kind,
      p.name,
      [
        p.facing + '望 · ' + p.terrain + ' · ' + p.road,
        p.detail,
        p.clue,
        Math.abs(p.xyz[1] - p.fTop[1]) > 0.01 ? '實際腳底比 F 山徑終點高 0.022 m。' : null,
        '接路　' +
          named(conn.from) +
          ' → ' +
          named(conn.to) +
          '，沿線 ' +
          Math.round(conn.along) +
          ' m。',
        '登山口　' + pos(p.entry),
        p.access,
        '累升 ' +
          up +
          ' m，累降 ' +
          down +
          ' m。' +
          (p.climbs.length ? '攀索 ' + p.climbs.length + ' 段。' : '全程步行。'),
        remote ? '偏峰間隔估算 ' + stamp(remote.after) + '，含攀索。' : null,
      ],
      {
        photo: p.id,
        parts: [{ points: track.points, layer: 'surface' }],
        entry: p.entry,
        alias: p.terrain,
      },
    )
  }
  for (const p of d.discoveries.points) {
    const check = d.density.checks.find((t) => t.id === p.id)
    add(
      'discovery',
      p,
      p.kind === '舊跡' ? [5, 7] : [5],
      p.kind,
      p.name,
      [p.clue, p.detail, p.access, '短線實走 ' + check.sec + ' 秒 · ' + p.road],
      { parts: [{ layer: p.layer, points: p.approach }] },
    )
  }
  for (const p of d.density.routes) {
    const e = roads.get(p.roads[0])
    add(
      'density',
      { ...p, layer: e.startLayer, xyz: e.points[0] },
      [5],
      '探索間隔',
      p.name,
      [
        '路程估算 ' + stamp(p.estimate) + '，最長空段約 ' + stamp(p.max) + '。',
        '最長空段　' + p.longest.join('、'),
        '超出建議的空段 ' + p.over + ' 處。步行估算另列，實走時間看交通。',
      ],
      { quiet: true, parts: p.roads.flatMap((id) => splitRoad(roads.get(id))) },
    )
  }
  const m = d.underways.migration
  for (const p of d.underways.points) {
    const old = p.kind === '遺跡' || p.id === 'U047'
    add('under', p, old ? [7, 5, 0] : [0, 5], p.kind, p.name, [
      p.clue,
      p.detail,
      p.access,
      old ? '舊時 · ' + m.history + '。今日可循現存水岸與橋面探看。' : null,
    ])
  }
  add(
    'history',
    { ...d.underways.points.find((v) => v.id === 'U042'), id: 'migration' },
    [7],
    '先民遷徙',
    m.name,
    [m.history, m.detail, '沿今日舊路追索。當年水位和隊伍未重演。'],
    { parts: m.roads.flatMap((k) => splitRoad(roads.get(k.slice(1)), true)) },
  )
  for (const p of d.spire.points) {
    const story = d.spire.history.find((s) => s.point === p.id)
    add(
      'spire',
      p,
      story || p.kind === 'relic' ? [7, 0, 5] : [0, 5],
      '登塔',
      p.name,
      [
        p.clue,
        p.detail,
        story?.visible,
        story?.source,
        story?.return,
        p.kind === 'court' ? '庭徑 52 m，外圈 5 m。保留集結與撤回，北橋封閘未開。' : null,
      ],
      { alias: note(p.refs?.join(' '), p.kind === 'court' ? 'Boss 首領 苔背' : '') },
    )
  }
  const stories = [
    ['bridge', '舊運材橋', '舊運材路如今是東橋捷徑。由市集東拱門經曬索坪過橋，從東門進塔。'],
    [
      'shaft',
      '礦道與新吊軌',
      '舊軌與煤車是舊日採礦痕跡。今天沿公共礦道可步行，乘車要到井下礦站或北門礦站。',
    ],
    [
      'market',
      '群峰上的新家',
      '《最後一個過橋的人》第六章。從沉階湖遷到群峰，今日市集和住宅由橋與街道連接。',
    ],
  ]
  for (const [id, name, text] of stories)
    add('history', town.nodes.get('world:' + id), [7], '聚落變遷', name, [text])
  assert.equal(new Set(records.map((v) => v.uid)).size, records.length)
  assert.equal(lines.filter((e) => e.id === 'L182').length, 1)
  return {
    records,
    lines,
    buildings: d.space.buildings.map(({ xyz, w, d, dx, dz, open }) => ({
      xyz,
      w,
      d,
      dx,
      dz,
      open,
    })),
  }
}
