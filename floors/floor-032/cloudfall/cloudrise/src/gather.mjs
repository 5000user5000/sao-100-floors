// M11.6 本機試採，AI 協作，未人工審閱。所有狀態只留於本次遊戲。
import * as T from 'three'
import source from '../records/gather.json' with { type: 'json' }
import supply from '../records/supply.json' with { type: 'json' }
import { regionAt } from './regions.mjs'
import { buildSample } from './gather/models.mjs'

const sites = source.sites,
  byId = new Map(sites.map((p) => [p.id, p]))
const places = new Map(supply.places.map((p) => [p.id, p.name]))
const types = new Map(supply.types.map((p) => [p.id, p]))
const flows = new Map(supply.flows.flatMap((f) => f.sites.map((id) => [id, f])))
const supplyFor = (p) => flows.get(p.id)
for (const site of sites) {
  const flow = supplyFor(site)
  if (
    flow?.kind !== site.kind ||
    ![...flow.via, flow.to].every((id) => places.has(id))
  )
    throw Error('採集供應紀錄不完整 ' + site.id)
}
const deliveries = (p) =>
  [...supplyFor(p).via, supplyFor(p).to].map((id) => places.get(id)).join(' → ')
const dist = (p, xyz) => Math.hypot(xyz[0] - p.x, xyz[1] - p.y, xyz[2] - p.z)

function destinations(region) {
  return sites
    .filter((p) => p.region === region.id)
    .map((p) => {
      // 稍偏開第三人稱鏡頭，讓角色肩膀和採集物同框。保留站立點與資料原朝向。
      const reach = Math.hypot(p.xyz[0] - p.stand[0], p.xyz[2] - p.stand[2])
      return {
        id: p.id,
        name: p.name,
        group: '採集點',
        layer: p.layer,
        xyz: p.stand,
        yaw:
          p.yaw +
          (p.id === 'G004' ? 1 : -1) *
            Math.min(0.59, Math.asin(Math.min(1, 1.14 / reach))),
        note: p.action + ' · 預定送往' + places.get(supplyFor(p).to),
      }
    })
}
function card() {
  const n = document.createElement('div')
  n.id = 'gather-label'
  n.style.cssText =
    'position:absolute;left:2.6vw;bottom:clamp(61px,11vh,100px);font-size:clamp(12px,1.1vw,16px);line-height:1.6;max-width:min(42vw,330px);padding:.4em .85em;color:#ffefc7;background:#132938e3;border-left:3px solid #efcd84;border-radius:3px;pointer-events:none'
  n.hidden = true
  document.getElementById('hud').append(n)
  return n
}

export function install(ctx) {
  const play = ctx.features.get('play')
  const root = new T.Group(),
    meshes = new Map(),
    sampled = new Set()
  const label = card()
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    side: T.DoubleSide,
  })
  root.name = '沿路採集 · 樣本'
  ctx.scene.add(root)
  function available() {
    return (
      ctx.mode === 'walk' &&
      !ctx.features.get('transit')?.riding &&
      !ctx.features.get('finish')?.active &&
      play.jumpHeight() <= 0.01
    )
  }
  function allowed(site) {
    if (!site || site.layer !== ctx.layer || !available()) return false
    const { x, y, z } = ctx.player,
      [a, b, c] = site.stand
    if (Math.hypot(x - a, z - c) > 1.1 || Math.abs(y - b) > 0.45) return false
    // 檢查同層、真實足高和腳下乾地，防止在牆後、岸外或不同高度直接操作。
    let previous = y
    for (let i = 0; i <= 6; i++) {
      const u = x + ((a - x) * i) / 6,
        v = z + ((c - z) * i) / 6
      const floor = play.walkable(u, v, previous, site.layer)
      if (
        !Number.isFinite(floor) ||
        Math.abs(floor - previous) > (i ? 0.26 : 0.055)
      )
        return false
      const water =
        site.layer === 'surface'
          ? ctx.features.get('water')?.sample(u, v)?.level
          : ctx.features.get('caves')?.sample(u, v)?.water
      if (water != null && water > floor + 0.01) return false
      previous = floor
    }
    return Math.abs(previous - b) <= 0.055
  }
  function nearest(limit = 12) {
    if (!available()) return null
    let nearest = null
    for (const site of sites) {
      if (site.layer !== ctx.layer) continue
      const d = dist(ctx.player, site.stand)
      if (d <= limit) {
        nearest = site
        limit = d
      }
    }
    return nearest
  }
  function set(id, value) {
    if (!allowed(byId.get(id)) || sampled.has(id) === value) return false
    if (value) sampled.add(id)
    else sampled.delete(id)
    ctx.force = true
    return true
  }
  function journal(region) {
    const local =
      regionAt(ctx.player.x, ctx.player.y, ctx.player.z, ctx.layer)?.id ===
      region.id
    const site = local && nearest(),
      rows = [],
      controls = []
    if (!site) {
      const names = sites
        .filter((p) => p.region === region.id)
        .map((p) => p.name)
      if (!names.length) return null
      rows.push(
        ['採集點', names.join('、')],
        ['試採', '選好目的地後，到同層乾地站位按 G 試採。'],
      )
    } else {
      const type = types.get(site.kind),
        flow = supplyFor(site)
      const held = sampled.has(site.id),
        can = allowed(site)
      rows.push(
        ['採集點', site.name + ' · ' + site.action],
        ['來源', site.note],
        ['運送規劃', deliveries(site)],
        ['加工', flow.process],
        ['替代來源', type.alternative],
      )
      if (can) {
        rows.push([
          '樣本',
          (held ? '已記錄。' : '可試採。') +
            '僅限本次遊玩，可在原處撤回，不結算交易。',
        ])
        controls.push({
          action: true,
          label: (held ? '撤回 · ' : '試採 · ') + site.name,
          toggle: () => set(site.id, !held),
        })
      } else
        rows.push([
          '站位',
          '距乾地操作點 ' +
            dist(ctx.player, site.stand).toFixed(1) +
            ' m，請走到站位。',
        ])
    }
    if (sampled.size)
      rows.push([
        '已試採',
        [...sampled].map((id) => byId.get(id).name).join('、'),
      ])
    return { rows, controls }
  }
  function load(site) {
    let mesh = meshes.get(site.id)
    if (!mesh) {
      const geometry = buildSample(site)
      mesh = new T.Mesh(geometry, material)
      mesh.position.fromArray(site.xyz)
      mesh.rotation.y = -site.yaw
      mesh.name = site.id + ' · ' + site.name
      mesh.castShadow = site.kind !== 'fish'
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      mesh.updateMatrix()
      meshes.set(site.id, mesh)
      root.add(mesh)
    }
    return mesh
  }
  let shown = [],
    triangles = 0
  function update({ eye, mode, layer, t }) {
    const current = mode === 'fly' ? ctx.viewLayer : layer
    shown.length = 0
    triangles = 0
    for (const site of sites) {
      const [x, y, z] = site.xyz
      if (
        site.layer !== current ||
        (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > 64 ** 2
      ) {
        const cached = meshes.get(site.id)
        if (cached) cached.visible = false
        continue
      }
      const mesh = load(site)
      mesh.visible = true
      if (site.kind === 'fish') {
        mesh.position.y = y + 0.009 * Math.sin(t * 3)
        mesh.updateMatrix()
      }
      shown.push(site.id)
      triangles += mesh.geometry.userData.triangles
    }
    const site = nearest()
    label.hidden = !site || !!ctx.features.get('arena')?.stats?.().enabled
    if (!label.hidden) {
      const s = sampled.has(site.id)
      const message = allowed(site)
        ? 'G ' + (s ? '撤回樣本' : '試採')
        : '距站位 ' + dist(ctx.player, site.stand).toFixed(1) + ' m'
      const caption = (s ? '✓ ' : '◇ ') + site.name + '　' + message
      if (label.textContent !== caption) label.textContent = caption
    }
  }
  function stats() {
    const p = nearest()
    return {
      active: allowed(p) ? p.id : null,
      near: p?.id ?? null,
      shown: [...shown],
      sampled: [...sampled],
      triangles,
      cached: meshes.size,
    }
  }
  function dispose() {
    for (const mesh of meshes.values()) mesh.geometry.dispose()
    meshes.clear()
    material.dispose()
    root.removeFromParent()
    label.remove()
  }
  return {
    destinations,
    journal,
    update,
    stats,
    dispose,
    canSample: (id) => allowed(byId.get(id)),
    sample: (id) => set(id, true),
    undo: (id) => set(id, false),
  }
}
