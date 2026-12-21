// AI 協作，未人工審閱。M10.4 兩站固定往復索道。以原控制器管理鍵鼠與安全存檔。
import { createHaul } from './transit/haul.mjs'
import * as T from 'three'
import { layout, lane } from '../../src/transit/line.mjs'
import { workshop, plaque } from '../../src/transit/workshop.mjs'
import { cabin, cables, depot, supports } from '../../src/transit/models.mjs'

export function install(ctx) {
  const line = layout(ctx)
  const { stops, length, level, pos } = line
  const { artisan, dispose } = workshop(ctx)
  const root = new T.Group()
  root.name = '藏風谷・南鞍固定索道'
  root.position.set(stops[0].x, 0, stops[0].z)
  root.rotation.y = Math.atan2(line.s, line.c)
  root.add(cables(artisan('牽引索'), line))
  const buildings = stops.map((stop) => {
    const hall = depot(artisan(stop.name), stop)
    hall.add(plaque(stop))
    hall.scale.z = stop.dir
    hall.position.set(0, stop.y, stop.d)
    root.add(hall)
    return hall
  })
  for (const tower of line.towers) {
    const truss = supports(artisan('跨谷索塔'), tower)
    truss.position.z = tower.d
    root.add(truss)
  }
  const cars = [0, 1].map((j) => cabin(artisan(j ? '赤松' : '青簷'), j))
  root.add(...cars)
  ctx.scene.add(root)

  const game = ctx.features.get('play'),
    { player } = ctx
  const haul = createHaul(ctx, artisan)
  let service = true,
    trip = null,
    prompt = '',
    completed = 0
  function setCars(d) {
    cars[0].position.set(-lane, level(d), d)
    cars[1].position.set(lane, level(length - d), length - d)
  }
  setCars(0)
  function cancel() {
    if (haul.riding) return haul.cancel()
    if (!trip) return
    setCars(cars[0].position.z < length / 2 ? 0 : length)
    trip = null
    prompt = ''
  }
  function land() {
    const { to, from } = trip
    trip = null
    prompt = ''
    for (const stop of [to, from]) {
      if (!ctx.jumpTo(...line.arrival(stop.id))) continue
      setCars(cars[0].position.z < length / 2 ? 0 : length)
      game.save()
      if (stop === to && to !== from) completed++
      ctx.notice(stop.name + '・已下車' + (service ? '' : '，索道停駛'))
      prompt = 'board'
      return
    }
    // 兩站皆在換區時暫停於車內，重試前保持半空存檔防護。
    trip = {
      from,
      to,
      index: cars[0].position.z === to.d ? 0 : 1,
      d: to.d,
      dwell: 0,
      speed: 0,
    }
    ctx.notice('月台尚未就緒，請稍候')
  }
  function setService(enabled) {
    haul.setService(enabled)
    service = Boolean(enabled)
    prompt = ''
    if (!service && trip) {
      trip.to = stops[Number(trip.d > length / 2)]
      trip.speed = 0
      ctx.notice('索道停駛，先送往' + trip.to.name)
    }
  }
  function nearby() {
    if (ctx.mode !== 'walk' || ctx.layer !== 'surface') return
    const stop = stops.find(
      (p) =>
        Math.abs(player.z - p.z) < 13 &&
        Math.abs(player.x - p.x) < 13 &&
        Math.abs(player.y - p.y) < 0.38,
    )
    if (!stop) return
    const [u, d] = line.local(player.x, player.z),
      v = (d - stop.d) * stop.dir
    const board = Math.abs(u) < 1.94 && v >= -3.8 && v < 3.2
    return { stop, board }
  }
  function hint() {
    if (haul.riding || ctx.layer === 'cave') return haul.hint()
    if (ctx.frozen || ctx.mode !== 'walk') return ''
    if (trip) return trip.dwell != null ? 'E 下車' : ''
    const at = nearby()
    if (!service || !at?.board || game.jumpHeight()) return ''
    return 'E 搭乘索道往' + stops.find((stop) => stop !== at.stop).name
  }
  function interact() {
    if (haul.riding || ctx.layer === 'cave') return haul.interact()
    if (ctx.frozen || ctx.mode !== 'walk') return false
    if (trip) {
      if (trip.dwell != null) land()
      else ctx.notice('正前往' + trip.to.name + '，到站後可下車')
      return true
    }
    const location = nearby()
    if (!location?.board) return false
    if (!service) {
      ctx.notice('索道停駛，林內棧道仍可通行')
      return true
    }
    if (game.jumpHeight()) {
      ctx.notice('請先站穩再上車')
      return true
    }
    const from = location.stop,
      to = stops.find((s) => s !== from)
    game.save()
    game.reset()
    const index = cars[0].position.z === from.d ? 0 : 1
    trip = { from, to, index, d: from.d, speed: 0, dwell: null }
    ride(0)
    ctx.notice('前往' + to.name + '　拖曳環顧・C 切換視角')
    return true
  }
  function ride(dt) {
    if (haul.riding) return haul.ride(dt)
    if (!trip || ctx.mode !== 'walk' || ctx.frozen) return
    if (trip.dwell != null) {
      trip.dwell += dt
      if (trip.dwell >= 3 || !service) land()
      return
    }
    const delta = trip.to.d - trip.d
    const remaining = Math.abs(delta)
    // 兩端加速、煞停，中段等速。停駛時依實際位置重選最近站。
    trip.speed = Math.min(23, trip.speed + dt * 4.6, Math.sqrt(9.2 * remaining))
    const step = trip.speed * dt
    if (remaining <= step + 0.00001) {
      trip.d = trip.to.d
      trip.dwell = 0
      ctx.notice(trip.to.name + '　E 下車・稍後自動下車')
    } else trip.d += Math.sign(delta) * step
    setCars(trip.index ? length - trip.d : trip.d)
    const [x, z] = pos(trip.index ? lane : -lane, trip.d)
    Object.assign(player, { x, y: level(trip.d), z })
  }
  function blocked(x, y, z, r, layer, kind) {
    if (layer === 'cave') return haul.blocked(x, y, z, r, layer, kind)
    if (line.blocked(x, y, z, r, layer, kind)) return true
    if (
      kind !== 'camera' ||
      layer !== 'surface' ||
      z < stops[0].z - 6 ||
      z > stops[1].z + 6
    )
      return false
    // 透過既有縮臂檢查保留玻璃後的遠景。視線將穿過車頂或裙板時縮入車窗內側。
    if (trip) {
      const [u, d] = line.local(x, z)
      const pos = cars[trip.index].position
      if (Math.abs(u - pos.x) > 1.52 || Math.abs(d - pos.z) > 1.66) return false
      return y - pos.y > 2.07 || y - pos.y < 0.89
    }
    if (z > stops[0].z + 5 && z < stops[1].z - 5) return false
    const [u, d] = line.local(x, z)
    return cars.some(
      ({ position: p }) =>
        Math.abs(u - p.x) < 1.34 + r &&
        Math.abs(d - p.z) < 1.46 + r &&
        y - p.y < 2.48 + r &&
        y - p.y > -0.18 - r,
    )
  }
  function update(frame) {
    haul.update(frame)
    const { eye } = frame
    for (let i = 0; i < stops.length; i++) {
      const p = stops[i]
      buildings[i].visible = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 < 1480 ** 2
    }
    if (trip) return
    const at = nearby()
    const state = !at ? '' : !service ? 'off' : at.board ? 'board' : 'entry'
    if (prompt === state) return
    prompt = state
    // 中央月台由 hint() 持續顯示目的地。
    if (state === 'entry') ctx.notice(at.stop.name + '　請由西側進入中央月台')
    if (state === 'off') ctx.notice('索道停駛，請改走林內棧道')
  }
  function stats() {
    return {
      riding: !!trip || haul.riding,
      haul: haul.stats(),
      service,
      completed,
      to: trip?.to.id,
      arrived: trip?.dwell != null,
      distance: trip?.d,
      length,
      car: trip?.index,
      towers: line.towers.length,
      feet: line.towers.length * 4,
    }
  }
  return {
    haul,
    get vehicle() {
      return haul.riding ? '礦車' : '索道'
    },
    get riding() {
      return !!trip || haul.riding
    },
    ride,
    cancel,
    interact,
    hint,
    update,
    stats,
    setService,
    arrival: line.arrival,
    occupied: line.occupied,
    floor: line.floor,
    blocked,
    dispose() {
      haul.dispose()
      for (const hall of buildings) {
        const sign = hall.children.at(-1)
        sign.material.map.dispose()
        sign.material.dispose()
      }
      dispose()
      root.removeFromParent()
    },
  }
}
