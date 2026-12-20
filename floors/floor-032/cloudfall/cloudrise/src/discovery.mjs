// AI 協助。本機輿圖跟隨行走記錄，分離地下及地表，開發檢視不改存檔。
// 只以本版 M11 的鍵儲存足跡。儲存空間不可用仍允許整段遊玩。
import { courtRadius } from '../../src/tower/contact.mjs'

export function discover(ctx) {
  const { stage, tag, test, nodes, atlas } = ctx
  const key = 'm11.032.' + tag + (test ? '.test' : '.walk') + '.ink'
  const areas = atlas.peaks
    .slice(0, 6)
    .map((p) => ({ x: p.xyz[0], z: p.xyz[2], r: p.terraceRadius }))
  const underground = new Set([
    'dock',
    'bed',
    'hall',
    'slope',
    'lake',
    'ledge',
    'lab',
  ])
  const towers = new Map([
    ['tower', courtRadius],
    ['foyer', 16],
    ['hub', 85],
  ])
  const places = new Set(),
    trails = new Set(),
    summits = new Set()
  let blocked = false,
    current = '',
    last = null,
    dirty = false
  try {
    last = localStorage.getItem(key)
    const v = JSON.parse(last || 'null')
    if (v) {
      if (
        v.version !== 1 ||
        !Array.isArray(v.trails) ||
        v.trails.length > 42000 ||
        !Array.isArray(v.places) ||
        v.places.length > 50
      )
        throw Error('ink')
      if (stage >= 10 && Array.isArray(v.summits))
        for (const k of v.summits.slice(0, 85))
          if (atlas.peaks.some((p) => p.id === k)) summits.add(k)
      for (const k of v.places) if (nodes.has(k)) places.add(k)
      for (const n of v.trails)
        if (Number.isInteger(n) && n >= 0 && n < 3 * 16384) trails.add(n)
    }
  } catch {
    blocked = true
  }
  function flush() {
    if (dirty && !blocked) {
      try {
        if (last !== localStorage.getItem(key)) {
          blocked = true
          return
        }
        const next = JSON.stringify({
          version: 1,
          trails: [...trails],
          places: [...places],
          ...(stage >= 10 ? { summits: [...summits] } : {}),
        })
        localStorage.setItem(key, next)
        last = next
        dirty = false
      } catch {
        blocked = true
      }
    }
  }
  addEventListener('pagehide', flush)
  function atTowerPlace(name) {
    const { x, y, z } = ctx.player,
      [u, h, v] = nodes.get(name)
    return (
      ctx.layer === 'tower' &&
      Math.abs(y - h) <= 1.2 &&
      Math.hypot(x - u, z - v) <= towers.get(name)
    )
  }
  function visit() {
    if (stage < 4 || ctx.mode !== 'walk') return
    const { x, y, z } = ctx.player,
      layer = ctx.layer
    const a = Math.floor(x / 64) + 64,
      b = Math.floor(z / 64) + 64
    const i =
      a + b * 128 + (layer === 'cave' ? 16384 : layer === 'tower' ? 32768 : 0)
    // 橋和庭內共用 4 m 格。先依實體半徑和高度判定三個塔內地標，再略過重複的足跡格。
    if (layer === 'tower') {
      if (!trails.has(i)) {
        trails.add(i)
        dirty = true
      }
      for (const name of towers.keys()) {
        if (!places.has(name) && atTowerPlace(name)) {
          places.add(name)
          dirty = true
        }
      }
      flush()
      return
    }
    const here = i + '-' + Math.floor(y / 32)
    if (
      stage >= 10 &&
      layer === 'surface' &&
      !ctx.features.get('finish')?.active
    ) {
      for (const r of ctx.features.get('finish')?.routes || []) {
        if (summits.has(r.id)) continue
        const [u, h, v] = r.points.at(-1)
        if (Math.abs(u - x) < 6 && Math.hypot(u - x, h - y, v - z) < 5) {
          summits.add(r.id)
          dirty = true
        }
      }
    }
    if (current === here) {
      if (dirty) flush()
      return
    }
    current = here
    if (!trails.has(i)) {
      trails.add(i)
      dirty = true
    }
    for (const n of atlas.nodes.slice(0, 44)) {
      const name = n.id.slice(6)
      if (places.has(name)) continue
      if (
        towers.has(name) ||
        layer !== (underground.has(name) ? 'cave' : 'surface')
      )
        continue
      const [a, h, b] = n.xyz
      if (Math.hypot(x - a, y - h, z - b) < 173) {
        places.add(name)
        dirty = true
      }
    }
    flush()
  }
  let mask
  function shade(target, pt, scale) {
    const pixels = target.canvas.width
    if (!mask) {
      mask = document.createElement('canvas')
      mask.width = mask.height = pixels
    }
    const c = mask.getContext('2d')
    c.save()
    c.fillStyle = '#102933'
    c.fillRect(0, 0, pixels, pixels)
    c.globalCompositeOperation = 'destination-out'
    c.filter = 'blur(' + Math.min(27, Math.max(6, 30 * scale)) + 'px)'
    c.lineJoin = c.lineCap = 'round'
    c.lineWidth = 180 * scale
    const depth = ctx.mapLayer === 'cave'
    if (!depth)
      for (const r of ctx.roads) {
        if (
          ![
            'L001',
            'L006',
            'L007',
            'L017',
            'L018',
            'L032',
            'L033',
            'L034',
            'L035',
            'L036',
            'L037',
          ].includes(r.id)
        )
          continue
        c.beginPath()
        for (const [x, , z] of r.points) c.lineTo(...pt(x, z))
        c.stroke()
      }
    c.beginPath()
    const disk = (x, z, r) => {
      const [u, v] = pt(x, z),
        d = r * scale
      if (
        u + d < 0 ||
        v + d < 0 ||
        u - d > c.canvas.width ||
        v - d > c.canvas.height
      )
        return
      c.moveTo(u + d, v)
      c.arc(u, v, d, 0, Math.PI * 2)
    }
    if (!depth) for (const { x, z, r } of areas) disk(x, z, r)
    for (const n of trails) {
      if (n >= 32768) continue
      if (stage >= 8 && depth !== (n >= 16384 && n < 32768)) continue
      const x = ((n % 128) - 63.5) * 64,
        z = ((Math.floor(n / 128) % 128) - 63.5) * 64
      disk(x, z, n < 16384 ? 196 : 105)
    }
    c.fill()
    c.restore()
    target.save()
    target.globalAlpha = 0.965
    target.drawImage(mask, 0, 0)
    target.restore()
  }
  const city = new Set([
    ...atlas.peaks.slice(0, 6).map((p) => p.cityNode.slice(6)),
    'gate',
    'forge',
    'inn',
    'view',
    'garden',
  ])
  function sight([x, , z]) {
    const a = Math.floor(x / 64) + 64,
      b = Math.floor(z / 64) + 64
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        if (trails.has(a + i + (b + j) * 128)) return true
    return false
  }
  return {
    areas,
    visit,
    shade,
    atTowerPlace,
    bagged: (id) => summits.has(id),
    get collected() {
      return summits.size
    },
    full: stage < 4,
    known(k) {
      const trail = ctx.features.get('finish')?.paths.get(k)
      if (trail)
        return (
          this.full ||
          summits.has(k) ||
          sight(trail.points[0]) ||
          sight(trail.points.at(-1))
        )
      const p = ctx.publicHalls.get(k)?.parent ?? k
      return this.full || places.has(p) || city.has(p)
    },
  }
}
