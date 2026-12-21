// 第 032 層 M11.10。AI 協作，待人工審閱。只提供 G 導引，不改移動、升降或通關。
import data from '../records/spire.json' with { type: 'json' }
import { regionAt } from './regions.mjs'
import { flights, step, phase, elevation } from '../../src/tower/profile.mjs'

const zones = Object.groupBy(data.points, (p) => p.region)
const story = new Map(data.history.map((s) => [s.point, s]))
const names = ['一', '二', '三', '四']
const toward = (yaw) =>
  ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][
    (Math.round((yaw * 4) / Math.PI) + 8) % 8
  ]
const dist = (p, [x, y, z]) => Math.hypot(p.x - x, p.y - y, p.z - z)

// 靠近底層的濾池也會穿過兩條螺旋的投影。先比真實高度，再用半徑認路。
function flightRows({ x, y, z }) {
  const r = Math.hypot(x, z),
    angle = Math.atan2(x, z)
  for (const f of flights) {
    if (Math.abs(r - f.r) > f.w) continue
    const u = phase(angle, f) / step
    const j = u + 32 * Math.round((y - (u * 310) / 128) / 77.5)
    if (j < -0.001 || j > 127.66 || Math.abs(elevation(f, j) - y) > 0.06)
      continue
    const heading = -angle - Math.PI / 2
    const cycle = Math.max(0, Math.floor((j + 0.001) / 32))
    const next = Math.min(128, 8 * (Math.floor((j + 0.001) / 8) + 1))
    const station =
      next === 128
        ? '前庭出口'
        : elevation(f, next).toFixed(1) + ' 公尺的歇腳坪'
    const rows = [
      [
        (f.stairs ? '檢修梯' : '寬水渠') + ' · 第' + names[cycle] + '圈',
        '朝' +
          toward(heading) +
          '上行，順彎到' +
          station +
          '。反向朝' +
          toward(heading + Math.PI) +
          '下行。',
      ],
    ]
    if (!f.stairs) {
      const watch = data.patrols.find(
        (p) => y >= p.range[0] - 3 && y <= p.range[1] + 3,
      )
      if (watch)
        rows.push([
          '留意' + watch.side,
          (watch.id.startsWith('H061') ? '巡渠獸' : '偏舵狸') +
            '在這段活動。看清空隙，沿坡道正中通過。',
        ])
    }
    return rows
  }
  return []
}

export function install(ctx) {
  const destinations = (region) => zones[region.id] ?? []
  function journal(region) {
    const points = destinations(region)
    if (!points.length) return null
    const rows = [],
      { player: p, layer } = ctx
    const local =
      ctx.mode === 'walk' && regionAt(p.x, p.y, p.z, layer)?.id === region.id
    if (local) {
      const point = points.reduce((a, b) =>
        dist(p, a.xyz) < dist(p, b.xyz) ? a : b,
      )
      if (dist(p, point.xyz) <= 7 && Math.abs(p.y - point.xyz[1]) < 1.5) {
        rows.push([point.name, point.clue + ' ' + point.detail])
        const past = story.get(point.id)
        if (past) rows.push(['舊跡', past.visible])
      }
      if (region.id === 'tower') rows.push(...flightRows(p))
    }
    if (region.id === 'city') {
      rows.push(
        [
          '三門進塔',
          '東走舊運材橋、北走公共礦道、西走引水坡。穿過雙拱，沿門廊直走到塔心。',
        ],
        ['折返', '在塔心找「東橋」「北脊」「水門」牌。任一門都能原路出塔。'],
      )
    } else if (region.id === 'tower') {
      rows.push(
        [
          '選路',
          '塔心東南的「引水渠」是寬坡。西北的石階通往檢修梯，梯段沒有敵對棲地。',
        ],
        [
          '辨高',
          '渠邊拱腳有半圓回水紋。兩路拱柱上的銅橫紋由一到四道，每圈升 77.5 公尺。',
        ],
        [
          '避讓',
          '巡渠獸靠外，偏舵狸靠內。沿寬坡中線錯身，或回塔心換梯。兩線在頂層南前庭再會，中途不跨欄。',
        ],
        ['回城', '下到塔心，東門回運材橋，北門回礦道，西側水門回舊引水坡。'],
      )
    } else {
      rows.push(
        [
          '會合',
          '在南前庭等人。過南橋進圓庭，外緣五公尺留給候援，保持南北中軸暢通。',
        ],
        [
          '北橋守衛',
          '橋東側是苔背。可單人到架前開啟場地演練，目標只有擋水架。本版不結算戰鬥，北閘關閉。',
        ],
        [
          '撤回',
          '回中軸往南過橋。從前庭往東下寬水渠，或沿西側迴廊到西北口下檢修梯。',
        ],
      )
    }
    return { title: '登塔', rows }
  }
  return {
    journal,
    destinations,
    stats: () => ({ points: data.points.length, paths: data.paths.length }),
  }
}
