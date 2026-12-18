// AI 協作，未人工審閱。鐵轍吊軌。與南鞍索道共用玩家、鏡頭、行車保護與存檔。
import { haulLine, first, last, span, railHeight } from './haul-line.mjs'
import { equipment } from './haul-models.mjs'
const ease = (x) => x * x * (3 - 2 * x)
const transfer = 1.6
export function createHaul(ctx, artisan) {
  const { player, features } = ctx,
    game = features.get('play')
  let line,
    model,
    trip,
    completed = 0,
    service = true,
    position = first,
    previous = ''
  // transit 比 caves 早安裝，等洞道和可走高度都在後才建立。
  function ready() {
    if (!line && features.has('caves')) {
      line = haulLine(features.get('caves'))
      model = equipment(line, artisan)
      ctx.scene.add(model.root)
      moveCars(first)
    }
    return !!line
  }
  function moveCars(d) {
    position = d
    for (const [index, car] of model.cars.entries()) {
      const t = index ? first + last - d : d
      car.position.fromArray(line.at(t, index))
      const [x, , z] = line.at(t - 1, index),
        [u, , v] = line.at(t + 1, index)
      car.rotation.y = Math.atan2(u - x, v - z)
    }
  }
  function nearby() {
    if (ctx.layer !== 'cave' || ctx.mode !== 'walk' || !ready()) return
    for (const stop of line.stops) {
      const [x, y, z] = stop.xyz,
        dx = player.x - x,
        dz = player.z - z
      if (Math.abs(player.y - y) > 4 || dx * dx + dz * dz > 15 ** 2) continue
      const p = line.axis(stop.d),
        u = dx * p.dz - dz * p.dx,
        v = dx * p.dx + dz * p.dz
      return {
        stop,
        board:
          Math.abs(v) <= 1.12 &&
          u >= -0.69 &&
          u <= 0.65 &&
          Math.abs(player.y - y) < 0.64,
      }
    }
  }
  const other = (s) => line.stops.find((t) => t !== s)
  function hint() {
    if (ctx.frozen || ctx.mode !== 'walk') return ''
    if (trip) return trip.stage === 'arrived' ? 'E 下車' : ''
    const at = nearby()
    if (!at?.board || game.jumpHeight()) return ''
    return service ? 'E 搭礦車往' + other(at.stop).name : '礦車停駛・步道開放'
  }
  function depart(stop) {
    game.save()
    player.yaw = ctx.cam.yaw = stop.yaw
    game.reset()
    trip = {
      from: stop,
      to: other(stop),
      origin: [player.x, player.y, player.z],
      d: stop.d,
      index: stop.d === position ? 0 : 1,
      stage: 'board',
      time: 0,
      v: 0,
    }
    ctx.notice('水力絞盤啟動・前往' + trip.to.name)
  }
  function interact() {
    if (ctx.frozen || ctx.mode !== 'walk' || features.get('finish')?.active)
      return false
    if (trip) {
      if (trip.stage === 'arrived') unload()
      else
        ctx.notice(
          trip.stage === 'exit'
            ? '正在下車'
            : '前往' + trip.to.name + '，靠站後可下車',
        )
      return true
    }
    const at = nearby()
    if (!at?.board) return false
    if (!service) ctx.notice('礦車停駛・可循舊軌旁的步道通行')
    else if (game.jumpHeight()) ctx.notice('站穩後再搭車')
    else depart(at.stop)
    return true
  }
  function setService(on) {
    service = Boolean(on)
    if (!trip || service || trip.stage === 'exit') return
    trip.to = line.stops[Number(trip.d > (first + last) / 2)]
    ctx.notice('礦車停駛・送往最近的' + trip.to.name)
  }
  function cancel() {
    if (!trip) return
    moveCars(position > (first + last) / 2 ? last : first)
    model.lift(trip.d, 0, 0)
    trip = null
  }
  function unload() {
    const [x, y, z] = trip.to.xyz
    const ground = game.walkable(x, z, y, 'cave')
    if (ground == null || Math.abs(ground - y) > 0.055) {
      ctx.notice('月台尚未就緒，請稍候')
      return
    }
    trip.stage = 'exit'
    trip.time = 0
  }
  function land() {
    const { from, to } = trip
    // 已連續移至月台原點，交回 play 驗證、恢復鏡頭與安全位置歷史。
    if (!ctx.jumpTo(...to.xyz, 'cave', to.yaw)) return
    if (from !== to) completed++
    game.save()
    ctx.notice(to.name + '・已下車' + (service ? '' : '，礦車停駛'))
  }
  function ride(dt) {
    if (!trip || ctx.frozen || ctx.mode !== 'walk') return
    trip.time += dt
    if (trip.stage === 'board' || trip.stage === 'exit') {
      const board = trip.stage === 'board',
        a = board ? trip.origin : trip.to.xyz,
        b = line.at(trip.d, trip.index)
      const progress = Math.min(1, trip.time / transfer),
        t = board ? progress : 1 - progress
      // 跨上側踏板、捲揚到同高、跨入籃內。下車反向。
      const ramp = (lo, hi) =>
        ease(Math.min(1, Math.max(0, (t - lo) / (hi - lo))))
      const k = ramp(0, 0.35),
        up = ramp(0.28, 0.71),
        inside = ramp(0.67, 1)
      const edge = line.axis(trip.d, 0.594)
      const stepY = line.ground(trip.d, 0.594) + 0.1
      const floor = stepY + (b[1] - stepY) * up
      model.lift(trip.d, floor, ramp(0, 0.2) - ramp(0.82, 1))
      player.x = a[0] + k * (edge.x - a[0]) + inside * (b[0] - edge.x)
      player.z = a[2] + k * (edge.z - a[2]) + inside * (b[2] - edge.z)
      player.y =
        a[1] + k * (floor - a[1]) + 0.07 * Math.sin(Math.PI * (k + inside)) ** 2
      if (progress === 1) {
        if (board) {
          trip.stage = 'run'
          trip.time = 0
        } else land()
      }
      return
    }
    if (trip.stage === 'arrived') {
      if (trip.time >= 3 || !service) unload()
      return
    }
    const delta = trip.to.d - trip.d,
      dir = Math.sign(delta)
    const target =
      dir * Math.min(line.limit(position), Math.sqrt(3.6 * Math.abs(delta)))
    // 停駛需折返時先收慢至靜止，兩車同步換向。
    trip.v += Math.max(-dt * 2, Math.min(dt * 2, target - trip.v))
    if (Math.abs(delta) <= Math.abs(trip.v) * dt + 0.00001) {
      trip.d = trip.to.d
      trip.time = 0
      trip.v = 0
      trip.stage = 'arrived'
      ctx.notice(trip.to.name + '・E 下車，稍後自動下車')
    } else trip.d += dt * trip.v
    moveCars(trip.index ? first + last - trip.d : trip.d)
    const p = model.cars[trip.index].position
    Object.assign(player, { x: p.x, y: p.y, z: p.z })
  }
  function blocked(x, y, z, r, layer, kind) {
    if (
      layer !== 'cave' ||
      z < -1224 ||
      z > -290 ||
      x < 72 ||
      x > 340 ||
      !ready()
    )
      return false
    const camera = kind === 'camera'
    // z 方向單調，鏡頭只需找兩條吊軌上對應的各一節。
    if (camera)
      for (const a of line.tracks) {
        if (z < a[0][2] || z > a.at(-1)[2]) continue
        let lo = 0,
          hi = a.length - 1
        while (lo + 1 < hi) {
          const k = (lo + hi) >> 1
          if (a[k][2] < z) lo = k
          else hi = k
        }
        const A = a[lo],
          B = a[hi],
          t = (z - A[2]) / (B[2] - A[2])
        if (
          Math.abs(x - A[0] - t * (B[0] - A[0])) < 0.08 + r &&
          Math.abs(y - A[1] - t * (B[1] - A[1]) - railHeight - 0.04) < 0.13 + r
        )
          return true
      }
    for (const p of line.posts) {
      if (Math.abs(z - p.z) > 0.3 + r) continue
      const w = (y > p.y + 0.37 ? 0.15 : 0.3) + r
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < w * w) return true
    }
    for (const s of line.stops) {
      const p = s.winch
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < (0.47 + r) ** 2) return true
    }
    for (const [i, c] of model.cars.entries()) {
      const a = c.position
      if (Math.abs(x - a.x) > 1.3 + r || Math.abs(z - a.z) > 1.3 + r) continue
      if (camera && (y > a.y + railHeight + r || y < a.y - 0.16 - r)) continue
      if (camera && trip?.index === i && y - a.y > 1.02 && y - a.y < 2.02)
        continue
      const dx = x - a.x,
        dz = z - a.z,
        s = Math.sin(c.rotation.y),
        b = Math.cos(c.rotation.y)
      if (
        Math.abs(dx * b - dz * s) < 0.58 + r &&
        Math.abs(dz * b + dx * s) < 0.93 + r
      )
        return true
    }
    return false
  }
  function update({ eye, layer, mode }) {
    if (!ready()) return
    model.update((mode === 'walk' ? layer : ctx.viewLayer) === 'cave', eye)
    if (trip) return
    const at = nearby(),
      key = at?.stop.id || ''
    if (key && key !== previous && !at.board)
      ctx.notice(
        at.stop.name +
          (service ? '・靠近吊籃搭車，沿舊軌可步行' : '・礦車停駛，步道開放'),
      )
    previous = key
  }
  function stats() {
    return {
      service,
      completed,
      riding: !!trip,
      stage: trip?.stage,
      arrived: trip?.stage === 'arrived',
      from: trip?.from.id,
      to: trip?.to.id,
      distance: trip?.d,
      length: span,
      car: trip?.index,
      speed: trip?.v,
    }
  }
  return {
    ride,
    cancel,
    hint,
    interact,
    update,
    setService,
    stats,
    blocked,
    get riding() {
      return !!trip
    },
    get stops() {
      return ready() ? line.stops : []
    },
    inspect: ctx.test ? () => ({ line, model }) : undefined,
    dispose() {
      model?.dispose()
    },
  }
}
