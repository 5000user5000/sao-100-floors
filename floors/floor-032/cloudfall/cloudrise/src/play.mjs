// 第 032 層 · M10.2。AI 協作，未人工審閱。
import { mountMarket, createExplorer } from '../../market/runtime.mjs'
import { proposeMigration } from '../../market/migrate.mjs'
import { collision, tile, layers } from '../../src/play/collision.mjs'
import { slotFor } from './play/slot.mjs'

import { poseOnLine, releasePose } from '../../src/ascent-pose.mjs'
const interval = 1 / 120
export async function install(ctx) {
  const { player } = ctx
  const market = await mountMarket({ ...ctx, height: ctx.height })
  const actor = await createExplorer({ assets: ctx.assets })
  ctx.scene.add(actor.rig.group)
  const geo = collision(ctx, market)
  ctx.ground = (x, z, y, layer) => geo.floor(x, z, y, layer)
  const surface = (x, z) => geo.floor(x, z, player.y, ctx.layer, true)
  const snapshot = () => ({ ...player, layer: ctx.layer })
  const history = []
  let accumulated = 0,
    air = 0,
    elapsed = 0,
    blocked = false,
    unready = false,
    waiting = 0
  let steps = 0,
    crossings = 0,
    recoveries = 0,
    changes = 0,
    droppedTime = 0,
    marketLoads = 1,
    marketReleases = 0
  const home = { x: 6.97, y: 0, z: 994.82, yaw: 0, layer: 'surface' }
  function reset() {
    releasePose(actor)
    actor.reset(player, player.yaw)
    accumulated = air = waiting = 0
    blocked = unready = false
  }
  function valid(d) {
    const { x, y, z, yaw, layer } = d
    if (![x, y, z, yaw].every(Number.isFinite) || !layers.has(layer))
      return false
    if (Math.abs(yaw) > 1e8) return false
    const h = geo.floor(x, z, y, layer)
    const bay =
      layer === 'surface' &&
      Math.abs(z - 892.82) < 4 &&
      Math.abs(Math.abs(x - 6.97) - 4.19) < 1
    return Math.abs(y - h) <= (bay ? 0.205 : 0.055) && geo.valid(x, h, z, layer)
  }
  const slot = slotFor(ctx, valid)
  function save() {
    if (
      ctx.mode !== 'walk' ||
      ctx.features.get('finish')?.active ||
      ctx.features.get('transit')?.riding ||
      !geo.ready(player.x, player.z)
    )
      return false
    elapsed = 0
    return slot.store(snapshot())
  }
  let previousDistance = Infinity
  function stream(x, y, z, approach = false) {
    const d = Math.hypot(x - 6.97, z - 906, y)
    const wanted = d < (market.resident ? 580 : 495)
    if (!wanted && !market.resident)
      market.preheat(
        ctx,
        approach && d < 501 && d < previousDistance,
        approach && d < 502,
      )
    previousDistance = d
    if (wanted !== market.resident) {
      market.setResident(wanted)
      if (wanted) marketLoads++
      else marketReleases++
    }
  }
  function place(d) {
    if (!valid(d) || (!geo.ready(d.x, d.z) && !geo.prepare(d.x, d.z)))
      return false
    const carrier = ctx.features.get('transit')
    if (carrier?.riding) carrier.cancel?.()
    ctx.features.get('finish')?.cancel?.()
    const { x, y, z, yaw, layer } = d
    stream(x, y, z)
    Object.assign(player, { x, y, z, yaw })
    ctx.layer = layer
    ctx.cam.yaw = yaw
    ctx.force = true
    reset()
    history.length = 0
    history.push(snapshot())
    ctx.features.get('sanctuary')?.arrive?.()
    return true
  }
  function teleport(x, y, z, layer = 'surface', yaw = 0) {
    if (![x, y, z, yaw].every(Number.isFinite) || !layers.has(layer))
      return false
    return place({ x, y: geo.floor(x, z, y, layer), z, layer, yaw })
  }
  function resume() {
    const d = slot.read((p) => geo.prepare(p.x, p.z))
    if (d && place(d)) return true
    if (!teleport(home.x, home.y, home.z, home.layer, home.yaw))
      throw Error('轉移門未就緒')
    return true
  }
  function recover() {
    const last = history.slice().reverse()
    const far = (p) => !(Math.hypot(p.x - player.x, p.z - player.z) < 1)
    const target =
      last.find((p) => far(p) && valid(p)) ?? last.find(valid) ?? home
    const ok =
      ctx.jumpTo(target.x, target.y, target.z, target.layer, target.yaw) ||
      ctx.warp('gate')
    if (ok) {
      recoveries++
      ctx.notice('已返回安全落腳點')
    } else ctx.notice('區域尚未就緒，請稍候再試')
    return ok
  }
  function previewLegacy(raw, source = 'file') {
    return proposeMigration(
      raw,
      (x, z) => geo.floor(x, z, 0, 'surface'),
      source,
    )
  }
  function importLegacy(raw, source = 'file', options = {}) {
    if (options.confirm !== true || ctx.mode !== 'walk') return false
    const m = previewLegacy(raw, source)
    if (m.requiresReview && !options.acceptRelocation) return false
    const d = { ...m.position, yaw: m.yaw, layer: 'surface' }
    if (!valid(d) || !geo.prepare(d.x, d.z) || !slot.store(d, m.original))
      return false
    return ctx.jumpTo(d.x, d.y, d.z, d.layer, d.yaw)
  }
  function move(dt, t) {
    const carrier = ctx.features.get('transit')
    if (carrier?.riding) {
      // 索道只保留上車前的有效站位。抵達後由站台重新驗證落腳點。
      carrier.ride(dt, t)
      actor.pose(t, player, () => player.y)
      return
    }
    const ridge = ctx.features.get('finish')
    if (ridge?.active) {
      accumulated += dt
      let n = 0
      unready = blocked = false
      while (accumulated + 1e-10 >= interval && n++ < 12 && ridge.active) {
        accumulated -= interval
        const cell = tile(player.x, player.z)
        if (
          !geo.ready(player.x, player.z) &&
          !geo.prepare(player.x, player.z)
        ) {
          unready = true
          break
        }
        ridge.move(interval)
        if (cell !== tile(player.x, player.z)) crossings++
        steps++
      }
      if (ridge.active) poseOnLine(actor, t, player, ridge.active)
      else {
        history.push(snapshot())
        if (history.length > 12) history.shift()
        actor.pose(t, player, surface)
      }
      return
    }
    if (!valid(snapshot())) {
      if (!recover()) throw Error('無可用落腳點')
    }
    const { x, z } = player
    if (!geo.ready(x, z) && !geo.prepare(x, z)) {
      blocked = unready = true
      actor.keys.clear()
      return
    }
    unready = blocked = false
    accumulated += dt
    let n = 0
    while (accumulated + 1e-10 >= interval && n++ < 6) {
      accumulated -= interval
      const cell = tile(player.x, player.z)
      geo.begin()
      const state = actor.step(interval, player, ctx.cam.yaw, geo.stepper)
      if (geo.layer !== ctx.layer) {
        ctx.layer = geo.layer
        changes++
        ctx.force = true
      }
      if (cell !== tile(player.x, player.z)) crossings++
      unready ||= geo.unready
      air = state.jump
      blocked ||= state.blocked
      steps++
    }
    if (accumulated >= interval) {
      droppedTime += accumulated - (accumulated % interval)
      accumulated %= interval
    }
    if (!valid(snapshot())) recover()
    const prev = history.at(-1)
    if (
      !air &&
      (!prev ||
        prev.layer !== ctx.layer ||
        Math.hypot(prev.x - player.x, prev.z - player.z) > 3)
    ) {
      history.push(snapshot())
      if (history.length > 12) history.shift()
    }
    if (blocked && Math.hypot(x - player.x, z - player.z) < 0.0001) {
      const before = waiting
      waiting += dt
      if (before < 2 && waiting >= 2)
        ctx.notice('前方無法通過。按 M 可返回上次安全點。')
    } else if (n) waiting = 0
    actor.pose(t, player, surface)
    elapsed += dt
    if (elapsed >= 1) save()
  }
  function update({ focus, t }) {
    stream(
      focus.x,
      focus.y,
      focus.z,
      ctx.mode === 'walk' && ctx.layer === 'surface',
    )
    market.update(t)
  }
  function stats() {
    const cell = tile(player.x, player.z)
    return {
      cell,
      surface: ctx.layer + ':' + cell,
      ready: geo.ready(player.x, player.z),
      blocked,
      unready,
      steps,
      crossings,
      recoveries,
      changes,
      droppedTime,
      air,
      market: market.resident,
      marketLoads,
      marketReleases,
      ground: ctx.ground(player.x, player.z),
      save: slot.stats(),
    }
  }
  function dispose() {
    market.dispose()
    actor.dispose()
    ctx.ground = ctx.height
  }
  return {
    keys: actor.keys,
    jump() {
      if (!ctx.features.get('finish')?.active) actor.jump()
    },
    reset,
    move,
    cameraClear: geo.cameraClear,
    setVisible(b) {
      actor.rig.group.visible = b
    },
    jumpHeight: () => air,
    teleport,
    resume,
    save,
    stats,
    update,
    dispose,
    recover,
    slot: slot.key,
    previewLegacy,
    importLegacy,
    testFoot: ctx.test ? walkable : undefined,
    walkable,
  }
  function walkable(x, z, lastY, layer = 'surface', radius = 0.32) {
    const y = geo.floor(x, z, lastY, layer)
    return geo.valid(x, y, z, layer, radius) ? y : null
  }
}
