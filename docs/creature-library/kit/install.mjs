// ai_assisted: true · human_reviewed: false
// Keep these Three imports on the same import map / dependency as the receiving floor.
import * as THREE from 'three'
import * as kit from './bud-hare.mjs'
import { readPlacement } from './config.mjs'
import { shadows } from './contact.mjs'
export async function attach({
  scene,
  ground,
  clear,
  x,
  z,
  yaw = 0,
  count = 1,
  respawn = 0,
  contact = true,
  uneven = true,
}) {
  const pack = await kit.load()
  let shade, herd
  try {
    herd = kit.mount({ scene, pack, ground, clear, x, z, yaw, count, respawn })
    if (contact) shade = shadows(scene, ground, uneven)
    shade?.sync(herd.actors)
    return {
      update(dt, observer) {
        herd.update(dt, observer)
        shade?.sync(herd.actors)
      },
      leave(index = 0) {
        const ok = herd.leave(index)
        shade?.sync(herd.actors)
        return ok
      },
      get count() {
        return herd.count
      },
      get actors() {
        return herd.actors
      },
      dispose() {
        shade?.dispose()
        herd.dispose()
        pack.dispose()
      },
    }
  } catch (error) {
    shade?.dispose()
    herd?.dispose()
    pack.dispose()
    throw error
  }
}
export async function usePlacement({ scene, ground, clear, floor, text }) {
  if (!floor) throw Error('請由場景指定目標樓層。')
  if (text === undefined) {
    const res = await fetch(new URL('./placement.json', import.meta.url))
    if (!res.ok) throw Error('找不到同包 placement.json。')
    text = (await res.text()).replaceAll('\r\n', '\n')
  }
  const p = readPlacement(text, floor)
  if (p.engine !== 'three-r' + THREE.REVISION) throw Error('引擎版本與樓層設定不符。')
  return attach({
    scene,
    ground,
    clear,
    uneven: floor === '032',
    x: p.position.x,
    z: p.position.z,
    yaw: p.position.yaw,
    count: p.count,
    respawn: p.respawn,
  })
}
