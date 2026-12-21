// AI 協作，未人工審閱。M11 空間測試代理。位置、世代與行為由 population 唯一管理。
import * as T from 'three'
import { speciesById, habitatsBySpecies, habitatById } from './habitats.mjs'
import { regionAt } from './regions.mjs'
import { model } from './wildlife/shapes.mjs'
import facing from '../records/facing.json' with { type: 'json' }

// 只修正 14 處姿勢。取最近扇區，轉向時直接切換，避免沿中間禁角插值。
const sectors = new Map()
for (const [key, limits] of Object.entries(facing.slots)) {
  const [id, slot] = key.split(':')
  if (!sectors.has(id)) sectors.set(id, [])
  sectors.get(id)[Number(slot)] = limits
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function pose(u) {
  const rule = sectors.get(u.habitat)?.[u.slot]
  if (!rule) return u.yaw
  const { yaw, alternate, half, trunk } = rule
  const base = trunk ? Math.atan2(u.x - trunk[0], trunk[1] - u.z) : 0
  let delta = wrap(u.yaw - base - yaw)
  if (alternate != null) {
    const other = wrap(u.yaw - base - alternate)
    if (Math.abs(other) < Math.abs(delta)) delta = other
  }
  if (Math.abs(delta) <= half) return u.yaw
  return u.yaw - delta + Math.sign(delta) * half
}

const states = {
  idle: '停留',
  patrol: '巡行',
  alert: '警戒',
  pursue: '追擊',
  flee: '逃離',
  return: '回棲',
  guard: '守庭',
}
const danger = (u) => u.state === 'alert' || u.state === 'pursue'
function direction(ctx, u) {
  const yaw = Math.atan2(u.x - ctx.player.x, ctx.player.z - u.z) - ctx.cam.yaw
  return [
    '↑ 前',
    '↗ 右前',
    '→ 右',
    '↘ 右後',
    '↓ 後',
    '↙ 左後',
    '← 左',
    '↖ 左前',
  ][((Math.round((yaw * 4) / Math.PI) % 8) + 8) % 8]
}

// 用巡走樣點擬合槽位切平面。直線路徑只沿行進方向取坡度，其他軸保持水平。
function incline(h, slot) {
  if (h.lift || h.aquatic || h.submerged) return null
  const [x, y, z] = h.slots[slot]
  let xx = 0,
    zz = 0,
    xz = 0,
    xy = 0,
    zy = 0
  for (const [a, b, c] of h.paths[slot]) {
    xx += (a - x) ** 2
    zz += (c - z) ** 2
    xz += (a - x) * (c - z)
    xy += (a - x) * (b - y)
    zy += (c - z) * (b - y)
  }
  const det = xx * zz - xz * xz
  if (xx + zz < 1e-6) return null
  const gx = det > 1e-5 ? (xy * zz - zy * xz) / det : xy / (xx + zz)
  const gz = det > 1e-5 ? (zy * xx - xy * xz) / det : zy / (xx + zz)
  const normal = new T.Vector3(-gx, 0, -gz).clampLength(0, 0.46)
  normal.y = 1
  return new T.Matrix4().makeRotationFromQuaternion(
    new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      normal.normalize(),
    ),
  )
}
export function install(ctx) {
  const pop = ctx.features.get('population')
  if (!pop) throw Error('wildlife 需要先安裝 population')
  const slopes = new Map()
  const root = new T.Group(),
    groups = new Map(),
    matrix = new T.Matrix4()
  // 第三人稱才檢查眼睛到角色的視線。只略過擋住中央的實例，保留生態及警示。
  const inverse = new T.Matrix4(),
    ray = new T.Ray(),
    box = new T.Box3()
  function occludes(u, eye, player, geometry) {
    const dx = eye.x - player.x,
      dz = eye.z - player.z
    if (
      dx * dx + dz * dz <= 0.75 ** 2 ||
      (u.x - player.x) * dx + (u.z - player.z) * dz <= 0
    )
      return false
    inverse.copy(matrix).invert()
    ray.origin.copy(eye).applyMatrix4(inverse)
    ray.direction
      .setFromMatrixColumn(ctx.camera.matrixWorld, 2)
      .negate()
      .transformDirection(inverse)
    return ray.intersectsBox(
      box.copy(geometry.boundingBox).expandByScalar(ctx.camera.near),
    )
  }
  root.name = '生物 · 空間代理'
  ctx.scene.add(root)
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    flatShading: true,
  })
  const hud = document.createElement('div')
  hud.id = 'wildlife-label'
  hud.style.cssText =
    'position:absolute;right:2.5vw;bottom:clamp(52px,11vh,98px);max-width:84vw;color:#fff3dc;background:#0b2128d9;border-left:3px solid #adc7ab;border-radius:3px;padding:.45em .85em;font-size:14px;letter-spacing:.04em;pointer-events:none'
  document.getElementById('hud').append(hud)
  let labels = true,
    drawn = 0,
    batches = 0,
    triangles = 0,
    warnings = 0,
    occluded = 0
  function group(s) {
    if (groups.has(s.id)) return groups.get(s.id)
    const capacity = habitatsBySpecies
      .get(s.id)
      .reduce((n, h) => n + h.slots.length, 0)
    const mesh = new T.InstancedMesh(model(s), material, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name = '代理 ' + s.id + ' ' + s.name
    mesh.count = 0
    mesh.receiveShadow = true
    mesh.castShadow = true
    root.add(mesh)
    groups.set(s.id, mesh)
    return mesh
  }
  function update({ eye, mode, player, layer }) {
    const walk = mode === 'walk'
    const current = walk ? layer : ctx.viewLayer
    const follow = walk ? eye.distanceTo(player) : 0
    drawn = batches = triangles = warnings = occluded = 0
    for (const g of groups.values()) g.count = 0
    let warning = null,
      closest = null,
      near = 12,
      threat = Infinity
    for (const u of pop.visible()) {
      if (u.layer !== current) continue
      const s = speciesById.get(u.species)
      const d = Math.hypot(u.x - eye.x, u.y - eye.y, u.z - eye.z)
      if (!danger(u) && d > Math.min(166, 16 + s.sizeM * 98)) continue
      const g = group(s)
      // +X 轉往 −Z 為 π/2。位置已包含水深、飛行和懸掛偏移。
      if (!slopes.has(u.habitat)) {
        const h = habitatById.get(u.habitat)
        slopes.set(
          h.id,
          h.slots.map((_, i) => incline(h, i)),
        )
      }
      const tilt = slopes.get(u.habitat)[u.slot]
      matrix.makeRotationY(Math.PI / 2 - pose(u))
      if (tilt) matrix.premultiply(tilt)
      matrix.setPosition(u.x, u.y, u.z)
      if (
        walk &&
        d < follow + 2 * g.geometry.boundingSphere.radius &&
        occludes(u, eye, player, g.geometry)
      )
        occluded++
      else {
        g.setMatrixAt(g.count++, matrix)
        drawn++
      }
      if (!walk) continue
      const range = Math.hypot(u.x - player.x, u.y - player.y, u.z - player.z)
      if (danger(u)) {
        warnings++
        if (range < threat) {
          warning = u
          threat = range
        }
      }
      if (range < near) {
        closest = u
        near = range
      }
    }
    for (const g of groups.values()) {
      g.visible = g.count > 0
      if (!g.visible) continue
      g.instanceMatrix.needsUpdate = true
      g.computeBoundingSphere()
      triangles += g.count * g.geometry.userData.triangles
      batches++
    }
    const u = warning || (labels && closest)
    hud.hidden = !u
    if (u) {
      const icon = warning ? (u.state === 'alert' ? '⚠ ' : '‼ ') : '◇ '
      const text =
        icon +
        states[u.state] +
        (warnings > 1 ? ' ×' + warnings : '') +
        '　' +
        speciesById.get(u.species).name +
        ' · ' +
        direction(ctx, u) +
        ' ' +
        Math.round(warning ? threat : near) +
        ' m　代理'
      if (text !== hud.textContent) {
        hud.textContent = text
        hud.style.borderLeftColor = warning ? '#f5ad56' : '#adc7ab'
      }
    }
  }
  function journal(region) {
    const p = ctx.player
    if (
      ctx.mode !== 'walk' ||
      regionAt(p.x, p.y, p.z, ctx.layer)?.id !== region.id
    )
      return null
    const names = new Set()
    for (const u of pop.visible()) {
      if (
        u.layer === ctx.layer &&
        Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) <= 40
      )
        names.add(speciesById.get(u.species).name)
    }
    return {
      rows: [
        ['附近 40 m', [...names].join('、') || '未發現'],
        ['辨識', '空間測試代理。12 m 內標示最近個體，警戒與追擊優先顯示。'],
      ],
      controls: [
        {
          label: '近處辨識',
          active: labels,
          toggle: () => {
            labels = !labels
          },
        },
      ],
    }
  }
  return {
    update,
    journal,
    pose,
    stats: () => ({
      drawn,
      batches,
      triangles,
      warnings,
      labels,
      occluded,
      cached: groups.size,
    }),
    dispose() {
      root.removeFromParent()
      for (const g of groups.values()) {
        g.geometry.dispose()
        g.dispose()
      }
      material.dispose()
      hud.remove()
    },
  }
}
