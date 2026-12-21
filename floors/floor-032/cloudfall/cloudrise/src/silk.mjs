// AI 協作，未人工審閱。只顯示既有生態代理的近距蛛絲，不提供碰撞或移動。
import * as T from 'three'
import { habitatById } from './habitats.mjs'

export function install(ctx) {
  const pop = ctx.features.get('population')
  const ore = ctx.features
    .get('villages')
    .landmarks.find((p) => p.place === 'mine' && p.type === 'ore')
  const forest = ctx.scene.getObjectByName('雲上風草與螢溪古林')
  const roads = ctx.features.get('roads')
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(256 * 6), 3).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute('position', pos)
  const mat = new T.LineBasicMaterial({
    color: 0xdceff5,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  })
  const mesh = new T.LineSegments(geo, mat)
  mesh.name = '司秤棚垂絲與運材坡低網'
  mesh.frustumCulled = false
  ctx.scene.add(mesh)
  const cache = new Map()
  let count = 0,
    connected = 0,
    unattached = 0
  function line(a, b) {
    pos.setXYZ(count++, ...a)
    pos.setXYZ(count++, ...b)
  }
  // villages/craft.mjs lodge，司秤棚正面橫梁底面。兩股固定短線匯入一條垂絲。
  function beam(u) {
    if (!ore) return false
    const [x, , z] = habitatById.get(u.habitat).slots[u.slot]
    const offset = (x - ore.x) * ore.dz - (z - ore.z) * ore.dx
    const edge = ore.d / 2 - 0.71
    if (Math.abs(offset) > 0.5 * ore.w - 1.2) return false
    const at = (v) => [
      ore.x + ore.dz * v + ore.dx * edge,
      ore.y + 4.1 - 0.105,
      ore.z - ore.dx * v + ore.dz * edge,
    ]
    const middle = [x, u.y + 0.86, z]
    if (
      middle[1] >= at(offset)[1] ||
      Math.hypot(x - at(offset)[0], z - at(offset)[2]) > 1
    )
      return false
    line(at(offset - 0.34), middle)
    line(at(offset + 0.34), middle)
    line(middle, [u.x, u.y + 0.009, u.z])
    return true
  }
  // 已載入的地被實例矩陣保留真實草根與碎石位置。按棲地槽鎖定支點，不跟著蜘蛛滑動。
  function anchors(u) {
    const id = u.habitat + ':' + u.slot
    if (cache.has(id)) return cache.get(id)
    const [x, , z] = habitatById.get(u.habitat).slots[u.slot]
    const candidates = []
    for (const m of forest.children) {
      if (
        !m.visible ||
        !m.isInstancedMesh ||
        !/^(grass|fern|bush|gravel|aster|reed|yellow)[01]$/.test(m.name)
      )
        continue
      const a = m.instanceMatrix.array
      for (let i = 0; i < m.count; i++) {
        const k = i * 16,
          dx = a[k + 12] - x,
          dz = a[k + 14] - z,
          d2 = dx * dx + dz * dz
        if (d2 < 1.1 ** 2 || d2 > 2.85 ** 2) continue
        const road = roads.nearest(a[k + 12], a[k + 14])
        if (road.distance - road.width * 0.5 < 2) continue
        const lift = Math.min(
          m.name.startsWith('gravel') ? 0.055 : 0.16,
          0.24 * a[k + 5],
        )
        candidates.push({
          kind: m.name.slice(0, -1),
          point: [a[k + 12], a[k + 13] + lift, a[k + 14]],
          angle: Math.atan2(dz, dx),
          d2,
        })
      }
    }
    candidates.sort((a, b) => a.d2 - b.d2)
    const selected = []
    for (const c of candidates) {
      if (selected.some((v) => Math.cos(c.angle - v.angle) > 0.52)) continue
      selected.push(c)
      if (selected.length === 3) break
    }
    cache.set(id, selected)
    return selected
  }
  function web(u) {
    const pins = anchors(u)
    if (!pins.length) return false
    const heart = [u.x, u.y + 0.23, u.z],
      rim = []
    for (const { point } of pins) {
      let a = heart
      for (const t of [0.35, 0.66, 1]) {
        const b = point.map((n, i) => n * t + heart[i] * (1 - t))
        if (t !== 1)
          b[1] = Math.max(ctx.height(b[0], b[2]) + 0.04, b[1] - 0.028)
        if (t === 0.66) rim.push(b)
        line(a, b)
        a = b
      }
    }
    for (let i = 1; i < rim.length; i++)
      if (Math.cos(pins[i].angle - pins[i - 1].angle) > -0.65)
        line(rim[i - 1], rim[i])
    return true
  }
  function update({ eye, mode, layer }) {
    count = connected = unattached = 0
    if ((mode === 'fly' ? ctx.viewLayer : layer) === 'surface') {
      for (const u of pop.visible()) {
        if (
          u.layer !== 'surface' ||
          (u.species !== '006' && u.species !== '025')
        )
          continue
        if (eye.distanceToSquared(u) > (u.species === '006' ? 10 : 19) ** 2)
          continue
        if (u.species === '006' ? beam(u) : web(u)) connected++
        else unattached++
      }
    }
    mesh.visible = !!count
    geo.setDrawRange(0, count)
    if (count) pos.needsUpdate = true
  }
  return {
    update,
    stats: () => ({ connected, unattached, lines: count / 2 }),
    dispose() {
      mesh.removeFromParent()
      geo.dispose()
      mat.dispose()
      cache.clear()
    },
    ...(ctx.test ? { cache, mesh } : {}),
  }
}
