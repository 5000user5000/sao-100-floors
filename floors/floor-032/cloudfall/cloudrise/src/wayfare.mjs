// AI 協作，未人工審閱。行旅簿讀取既有乾地與實際車況，不接管 E、角色或存檔。
import data from '../records/wayfare.json' with { type: 'json' }

const groups = {
  cable: '索道月台',
  haul: '礦車站',
  rest: '休息處',
  transfer: '轉向路口',
  shortcut: '捷徑路口',
}
const byRegion = Object.groupBy(data.points, (p) => p.region)
const byId = new Map(data.points.map((p) => [p.id, p]))

export function install(ctx) {
  const transit = ctx.features.get('transit')
  function available(region) {
    return (byRegion[region.id] ?? []).filter(
      (p) => p.kind !== 'haul' || transit?.haul,
    )
  }
  function destinations(region) {
    return available(region).map((p) => ({
      id: p.id,
      name: p.name,
      layer: p.layer,
      xyz: p.xyz,
      yaw: p.yaw,
      group: groups[p.kind],
      note: p.note,
    }))
  }
  function journal(region) {
    const points = available(region)
    const rows = []
    const cable = transit?.stats().service,
      haul = transit?.haul?.stats().service
    if (region.id === 'market') {
      rows.push(
        [
          '往北脊',
          '走天瀑環廊、曬索坪與舊運材橋。由東門穿過塔基，從北門進公共礦道。',
        ],
        [
          '往牧村',
          '過轉移門沿 L007 到主城站，搭索道或走林內棧道到南鞍驛站，接 L044。',
        ],
      )
    }
    if (points.some((p) => p.pair)) {
      rows.push([
        '乘車',
        '站穩等提示，按 E 上車。停靠後按 E 下車，也可等自動下車。',
      ])
    }
    for (const p of points) {
      if (!p.pair) {
        rows.push([p.name, p.note])
        continue
      }
      const rail = p.kind === 'haul'
      const service =
        (rail ? '礦車' : '索道') + ((rail ? haul : cable) ? '通行' : '停駛')
      rows.push(
        [p.name, service + ' · 往' + byId.get(p.pair).name + '。' + p.note],
        ['步行替代', p.alternative],
      )
    }
    if (region.id === 'ore')
      rows.push([
        '辨認',
        '找水力絞盤和吊軌。沉階湖的礦車窄徑與地面殘軌只能步行。',
      ])
    if (region.id === 'city')
      rows.push([
        '轉乘',
        '主城站回轉移門、晨市，往東橋穿塔基。出北門下坡至北門礦站，礦車往井下礦站。',
      ])
    if (region.id === 'pasture')
      rows.push([
        '往北脊',
        '可由南鞍搭索道回主城，再經晨市、東橋和塔基轉礦車。全程步行循西稜、松風坡、磨石稜、避雨口。',
      ])
    if (points.some((p) => p.kind === 'rest'))
      rows.push(['歇腳', '可在設施旁停留。安全狀態以角色所在位置為準。'])
    return rows.length ? { title: '交通', rows } : null
  }
  return { destinations, journal }
}
