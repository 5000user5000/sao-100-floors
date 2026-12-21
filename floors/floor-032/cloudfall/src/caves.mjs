// AI 協作，原版已由層主審閱。僅供 M10 離線。控制與存檔沿用 play。
import * as T from 'three'
import { survey, finishWater, clamp, key, X, Z, W, N } from './caves/grid.mjs'
import { rooms } from './caves/plan.mjs'
import { materials, aperture } from './caves/stone.mjs'
import { bridge } from './caves/bridge.mjs'
import { karst } from './caves/karst.mjs'
import { horizon } from './caves/horizon.mjs'
import { shell } from './caves/shell.mjs'
export function install(ctx) {
  const g = survey(ctx, true),
    { nodes, gates, cells, lips } = g
  const crossing = bridge(g),
    sample = (x, z) => crossing.apply(g.sample(x, z), x, z)
  const stones = karst(ctx, g),
    palette = materials(ctx),
    door = aperture(ctx, gates)
  finishWater(g)
  const { scene, hemi, sun } = ctx
  const root = new T.Group()
  root.name = '風化岩與地下水道'
  scene.add(root)
  const active = new Map(),
    prepared = new Map(),
    span = 128
  const keyTile = (u, v) => u + v * 1024
  let revision = 0,
    created = 0,
    disposed = 0,
    lit = 0,
    hatch = -1
  const sky = scene.fog.color.clone(),
    smoke = new T.Color(0x214454)
  const curtain = horizon(root, g)
  const lantern = new T.PointLight(0xffdeb1, 0, 8, 2)
  lantern.name = '行旅提燈'
  scene.add(lantern)
  const home = hemi.color.clone(),
    ground = hemi.groundColor.clone(),
    deep = new T.Color(0x9bcfec),
    below = new T.Color(0x5694a0)
  const intensity = [sun.intensity, hemi.intensity, scene.environmentIntensity]
  function light(a) {
    if (a === lit) return
    lit = a
    scene.fog.color.copy(sky).lerp(smoke, a)
    sun.intensity = intensity[0] * (1 - 0.88 * a)
    hemi.intensity = intensity[1] * (1 - 0.38 * a)
    scene.environmentIntensity = intensity[2] * (1 - 0.77 * a)
    hemi.color.copy(home).lerp(deep, a)
    hemi.groundColor.copy(ground).lerp(below, a)
  }
  function release(group) {
    group.removeFromParent()
    for (const m of group.children) m.geometry.dispose()
    disposed++
  }
  // 隱藏格也有完整幾何並掛在 root。切換時沿用同一份網格，不重算、不重複計數。
  function buildTile(k, u, v) {
    const x0 = u * span,
      z0 = v * span,
      group = new T.Group()
    shell(ctx, g, palette, x0, z0, group)
    stones.mount(u, v, group, palette)
    if (u === -9 && v === -1) crossing.mount(group, palette)
    group.name = '地底 ' + u + ',' + v
    created++
    root.add(group)
    return { group, x: x0 + 64, z: z0 + 64 }
  }
  // 正常的視距需求永遠同步完成。只有尚未進入視距的額外格才限每幀一格。
  function fill(cx, cz, r, ahead) {
    for (let u = Math.floor((cx - r) / span); u <= Math.floor((cx + r) / span); u++)
      for (let v = Math.floor((cz - r) / span); v <= Math.floor((cz + r) / span); v++) {
        const x0 = u * span,
          z0 = v * span,
          k = keyTile(u, v)
        if (
          active.has(k) ||
          (x0 + 64 - cx) ** 2 + (z0 + 64 - cz) ** 2 > r * r ||
          x0 < X ||
          z0 < Z ||
          x0 >= X + 4 * (W - 1) ||
          z0 >= Z + 4 * (N / W - 1)
        )
          continue
        const tile = prepared.get(k)
        if (ahead) {
          if (tile) continue
          const next = buildTile(k, u, v)
          next.group.visible = false
          prepared.set(k, next)
          return
        }
        if (tile) {
          prepared.delete(k)
          tile.group.visible = true
        }
        active.set(k, tile ?? buildTile(k, u, v))
        revision++
      }
  }
  function update({ t, focus, eye, mode, layer }) {
    const cave = (mode === 'walk' ? layer : ctx.viewLayer) === 'cave'
    const { x, z } = focus
    let id = -1,
      d = Infinity,
      along = 0
    for (let i = 0; i < gates.length; i++) {
      const p = gates[i],
        u = x - p.x,
        v = z - p.z,
        r = Math.hypot(u, v)
      if (r < d) {
        d = r
        id = i
        along = u * p.u + v * p.v - p.len
      }
    }
    hatch = d < 230 ? id : -1
    door.select(hatch)
    const amount = cave ? clamp((Math.max(along, d - 47) + 6) / 46) : 0
    light(amount)
    if (amount > 0) scene.fog.density += (0.0085 - scene.fog.density) * amount
    palette.time.value = t
    if (mode === 'walk') palette.walker.value.copy(focus)
    else palette.walker.value.set(0, -500, 0)
    lantern.intensity = amount * (mode === 'walk' ? 5.8 : 2.2)
    lantern.position.copy(eye).lerp(focus, 0.47)
    lantern.position.y += 0.43
    const enable = cave || hatch !== -1
    root.visible = enable
    const radius = cave ? 306 : id === 2 || id === 3 ? 218 : 155
    const centerX = cave ? x : gates[id].x,
      centerZ = cave ? z : gates[id].z
    // 從露天槽入口就連續拉開洞內視距，不在角色經過岩頂或全暗時切換。
    const depth = cave ? T.MathUtils.smoothstep(along + gates[id].len, 0, gates[id].len + 10) : 0
    const reach = Math.max(amount, depth)
    palette.reach.value.set(centerX, centerZ, 38 + 31 * reach, 143 + 144 * reach)
    // 只在步行接近入口時提前建格。230 m 外圍與坡腳各有一段回程緩衝，
    // 折返只切換可見性。跨過緩衝或離開洞口時釋放多餘格。
    const walk = mode === 'walk' && layer === 'surface'
    const p = gates[id]
    const lateral = Math.abs((x - p.x) * p.v - (z - p.z) * p.u)
    const keepMouth = (walk || (mode === 'walk' && cave)) && d < 32 && lateral < 26
    const keep = keepMouth ? 413 : walk && d < 258 ? radius + 130 : 0
    const started = created
    for (const [k, a] of active) {
      const distance = (a.x - centerX) ** 2 + (a.z - centerZ) ** 2
      if (enable && distance <= (radius + 130) ** 2) continue
      active.delete(k)
      revision++
      if (keep && distance <= keep ** 2) {
        a.group.visible = false
        prepared.set(k, a)
      } else release(a.group)
    }
    if (enable) fill(centerX, centerZ, radius + 91, false)
    for (const [k, a] of prepared)
      if (!keep || (a.x - p.x) ** 2 + (a.z - p.z) ** 2 > keep ** 2) {
        release(a.group)
        prepared.delete(k)
      }
    if (walk && created === started) {
      if (d >= 230 && d < 250) fill(centerX, centerZ, radius + 91, true)
      // 306 m 視距加半格對角與 8 m 側移餘量。
      else if (d < 24 && lateral < 18) fill(centerX, centerZ, 406, true)
    }
    if (enable) curtain.refresh(active, revision)
  }
  function gate(x, z) {
    if (x < X || x >= X + 4 * (W - 1) || z < Z || z >= Z + 4 * (N / W - 1)) return null
    const p = gates[lips[key(x, z)] - 1]
    if (!p) return null
    const u = x - p.x,
      v = z - p.z
    return { p, d: u * p.u + v * p.v, l: Math.abs(u * p.v - v * p.u) }
  }
  // 角色與鏡頭可能分站露天槽兩端。相機只在實際挖空的 16 m 槽口使用洞底，
  // 越過坡腳則檢查地表。帶頂岩層仍由原本所在的樓層決定，塔內不介入。
  function cameraLayer(x, z, layer) {
    if (layer === 'tower' || !lips[key(x, z)]) return null
    const a = gate(x, z)
    if (!a || a.l > 8.4 || a.d < -16 || a.d > a.p.len + 1) return null
    if (a.l >= 8) return layer
    if (a.d <= 0) return 'surface'
    if (a.d < a.p.len && cells[key(x, z)] === 2) return 'cave'
    return layer
  }
  function layerAt(x, y, z, layer) {
    if (layer === 'tower') return null
    const a = gate(x, z)
    if (!a || a.l >= 7.66 || Math.abs(a.d) > 0.24) return null
    return a.d >= 0 ? 'cave' : 'surface'
  }
  function floor(x, z, lastY, layer) {
    if (layer !== 'cave') return null
    const m = sample(x, z)
    if (m) return m.y
    const a = gate(x, z)
    if (a && a.d <= 0 && a.d > -16 && a.l < 8) return ctx.height(x, z)
    return null
  }
  function blocked(x, y, z, r, layer, kind) {
    if (layer === 'tower') return false
    if (crossing.blocked(x, y, z, r, layer, kind) || stones.blocked(x, y, z, r, layer, kind)) return true
    const a = gate(x, z)
    if (layer === 'surface') return !!a && (kind === 'camera' ? a.d > 0 : a.d >= 0) && a.d < a.p.len && a.l < 8 + r
    const m = sample(x, z)
    if (!m) return !(a && a.d <= 0 && a.l < 8 && (kind === 'camera' || a.d === 0))
    if (
      kind === 'player'
        ? m.grade > 0.835 || (m.water !== null && m.water > y + 0.34) || m.ceiling < y + 2.9
        : y + r >= m.ceiling || (m.water !== null && y - r < m.water)
    )
      return true
    if (!(a && a.d <= r && a.l < 8 - r)) {
      for (const d of [-r, r]) if (!cells[key(x + d, z)] || !cells[key(x, z + d)]) return true
    }
    return false
  }
  function point([x, h, z]) {
    return [x, sample(x, z)?.y ?? ctx.height(x, z), z]
  }
  function waypoints(id) {
    const route = g.paths.get(id)
    if (!route) return null
    return route.points.map(point)
  }
  const names = new Set([
    'dock',
    'hall',
    'bed',
    'slope',
    'lake',
    'ledge',
    'lab',
    'shaft',
    ...rooms.map((a) => a[0]),
    ...gates.map((a) => a.id),
    'quay',
  ])
  function arrival(id) {
    if (!names.has(id)) return null
    const p = gates.find((a) => a.id === id)
    if (p) {
      const x = p.x - 4 * p.u,
        z = p.z - 4 * p.v
      return [x, ctx.height(x, z), z, 'surface', Math.atan2(p.u, -p.v)]
    }
    const yaw =
      { dock: -0.63, bed: 1.13, hall: -0.77, lab: 2.41, slope: -2.24, lake: 0.12, quay: 0.12, shaft: 2.85 }[id] ??
      0
    return [...point(nodes.get(id === 'quay' ? 'lake' : id)), id === 'shaft' ? 'surface' : 'cave', yaw]
  }
  function view(id) {
    const a = arrival(id)
    if (!a || a[3] !== 'cave') return null
    const [x, y, z, , angle] = a
    return { eye: [x, y + 2.35, z], aim: [x + Math.sin(angle) * 19, y + 3.3, z - Math.cos(angle) * 19] }
  }
  function chart() {
    const places = rooms
      .filter(([id]) => !ctx.nodes.has(id))
      .map(([id, name]) => ({ id, name, xyz: point(nodes.get(id)), kind: 'room' }))
    places.push({ id: 'quay', name: '舊埠', xyz: point(nodes.get('lake')), kind: 'room' })
    for (const p of gates) places.push({ id: p.id, name: p.name, xyz: [p.x, p.h, p.z], kind: 'exit' })
    const lines = []
    for (const { id, name, kind } of g.paths.values())
      if (kind !== 'main')
        lines.push({
          id,
          name,
          spur: kind === 'spur',
          kind: kind === 'exit' ? 'exit' : 'link',
          points: waypoints(id),
        })
    for (const [id, name, points] of g.rivers) lines.push({ id, name, points, kind: 'stream' })
    return { lines, places }
  }
  function dispose() {
    for (const a of active.values()) release(a.group)
    active.clear()
    for (const a of prepared.values()) release(a.group)
    prepared.clear()
    root.removeFromParent()
    lantern.removeFromParent()
    curtain.dispose()
    light(0)
    door.dispose()
    palette.dispose()
  }
  const tileName = (a) => [Math.floor(a.x / span), Math.floor(a.z / span)].join(',')
  function stats() {
    return {
      loaded: [...active.values(), ...prepared.values()].map(tileName),
      prepared: [...prepared.values()].map(tileName),
      created,
      disposed,
      lit,
      hatch,
      formations: stones.count,
      seeded: stones.reused,
    }
  }
  return {
    occupied: stones.occupied,
    update,
    dispose,
    stats,
    arrival,
    view,
    chart,
    waypoints,
    sample,
    cameraLayer,
    layerAt,
    floor,
    blocked,
  }
}
