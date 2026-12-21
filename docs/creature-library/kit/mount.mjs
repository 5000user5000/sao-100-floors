// ai_assisted: true · human_reviewed: false
// One instance per host. Caller owns the scene, clock, static walkable corridor and reward rules.
import * as T from 'three'
import { FPS, STRIDE } from './senses.mjs'
export function mount({ scene, pack, x, z, yaw = 0, count = 1, respawn = 0, ground, clear }) {
  if (
    !(scene instanceof T.Scene) ||
    !pack ||
    typeof pack.create !== 'function' ||
    ![x, z, yaw].every(Number.isFinite) ||
    ![1, 2, 3].includes(count) ||
    !Number.isInteger(respawn) ||
    respawn < 0 ||
    respawn > 3600 ||
    typeof ground !== 'function' ||
    typeof clear !== 'function'
  )
    throw Error('請核對引擎、座標、生成設定與地面函式。')
  scene.updateWorldMatrix(true, false)
  if (!scene.matrixWorld.equals(new T.Matrix4()))
    throw Error('請直接掛在採公尺、未縮放且未位移的場景根節點。')
  const dx = Math.sin(yaw),
    dz = Math.cos(yaw),
    runway = 2 * STRIDE
  const plane = (a, b) => {
    const h = ground(a, b)
    if (!Number.isFinite(h)) throw Error('場景無法提供有效地面。')
    return h
  }
  // Parallel lanes spaced 0.94 m, including a landing buffer. No pathfinding assumed.
  const slots = (count === 3 ? [0, -0.94, 0.94] : count === 2 ? [-0.47, 0.47] : [0]).map(offset => ({
    x: x + dz * offset,
    z: z - dx * offset,
    actor: null,
    returnIn: null,
    births: 0,
  }))
  function check(lane) {
    const h = plane(lane.x, lane.z)
    for (let i = -2; i <= 18; i++) {
      const a = lane.x + dx * i * 0.1,
        b = lane.z + dz * i * 0.1
      if (clear(a, b, 0.31) !== true || Math.abs(plane(a, b) - h) > 0.12)
        throw Error('此位置沒有足夠的平坦空間，請更換地點。')
    }
    return h
  }
  function spawn(lane) {
    const y = check(lane)
    const a = pack.create({ origin: [lane.x, y, lane.z], yaw, runway })
    lane.actor = a
    lane.returnIn = null
    lane.births++
    a.group.name = 'ACL.035'
    scene.add(a.group)
    // Stagger calm behaviour, never the sense thresholds or the speed of a stride.
    for (let t = 0; t < slots.indexOf(lane) * 19; t++) a.tick({ x: x - dx * 9, z: z - dz * 9 })
  }
  let closed = false,
    carry = 0
  function live() {
    if (closed) throw Error('已卸載，請重新掛入。')
  }
  function dispose() {
    if (closed) return
    closed = true
    for (const slot of slots) {
      slot.actor?.dispose()
      slot.actor = null
      slot.returnIn = null
    }
  }
  try {
    slots.forEach(spawn)
  } catch (error) {
    dispose()
    throw error
  }
  const actors = () => slots.flatMap(s => (s.actor ? [s.actor] : []))
  return {
    get actors() {
      return actors()
    },
    get count() {
      return actors().length
    },
    get births() {
      return slots.map(s => s.births)
    },
    get pending() {
      return slots.map(s => (s.actor ? null : s.returnIn === null ? -1 : Math.ceil(s.returnIn / FPS)))
    },
    leave(i = 0) {
      live()
      const slot = slots[i]
      if (!Number.isInteger(i) || !slot?.actor) return false
      slot.actor.dispose()
      slot.actor = null
      slot.returnIn = respawn ? respawn * FPS : null
      return true
    },
    update(dt, observer) {
      live()
      if (
        !Number.isFinite(dt) ||
        dt < 0 ||
        dt > 1 ||
        !Number.isFinite(observer?.x) ||
        !Number.isFinite(observer?.z)
      )
        throw Error('請提供有效的秒數及觀察者世界座標。')
      carry += dt * FPS
      while (carry + 1e-9 >= 1) {
        carry = Math.max(0, carry - 1)
        for (const slot of slots) {
          const a = slot.actor
          if (!a) {
            if (slot.returnIn === null) continue
            if (slot.returnIn > 0) slot.returnIn--
            if (slot.returnIn === 0 && Math.hypot(slot.x - observer.x, slot.z - observer.z) >= 4.5)
              spawn(slot)
            continue
          }
          a.tick(observer)
          const p = a.position
          a.group.position.y = plane(p.x, p.z)
          a.group.updateWorldMatrix(true, true)
        }
      }
    },
    dispose,
  }
}
