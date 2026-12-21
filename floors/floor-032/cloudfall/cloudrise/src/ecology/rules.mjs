// AI 協作，未人工審閱。只接受棲地清單核對過的槽位，離線抽樣與遊戲共用規則。
import { habitatById, speciesById, pilot } from '../habitats.mjs'
import { canSpawn } from '../risk/rules.mjs'

export const phases = [
  '雨後晨霧',
  '雷雨初晴',
  '午後水霧',
  '雨歇黃昏',
  '無風夜晚',
]
const favored = {
  '005': [3],
  '006': [0],
  '007': [1],
  '016': [3],
  '029': [1],
  '030': [2],
  '043': [4],
  '044': [4],
  '058': [0],
  '059': [0, 1, 3],
}
export const suitable = (species, phase) =>
  !favored[species] || favored[species].includes(phase)
export const totalRabbits = pilot.normal_slots.reduce((a, b) => a + b, 0)
export const quotas = (shifted) =>
  shifted ? pilot.shifted_slots : pilot.normal_slots
export function capacity(h, shifted) {
  return h.species === '035' ? quotas(shifted)[Number(h.id.at(-1)) - 1] : h.cap
}
function mediumOK(h, slot, y) {
  const ground = h.ground[slot]?.[1],
    water = h.water[slot]?.[1]
  if (!Number.isFinite(ground) || y < ground - 0.001) return false
  if (h.submerged)
    return Number.isFinite(water) && y + h.height <= water + 0.001
  if (h.aquatic === 'skim') return water > ground && y >= water
  if (h.aquatic === 'wade')
    return water > ground && y <= water && y + h.height >= water
  const base =
    h.species === '007' || h.species === '030'
      ? Math.max(ground, water)
      : ground
  return Math.abs(y - base - h.lift) < 0.001
}
const deny = (reason) => ({ ok: false, reason })
export function spawnRule({
  habitat,
  slot,
  player,
  layer,
  xyz,
  alive = 0,
  occupied = false,
  remaining = 0,
  eligible = true,
  shifted = false,
  areaAlive = 0,
  total035 = 0,
  closed = false,
} = {}) {
  const h = habitatById.get(habitat)
  if (!h || !Number.isInteger(slot) || !h.slots[slot]) return deny('slot')
  const origin = h.slots[slot],
    spec = speciesById.get(h.species)
  if (layer !== undefined && layer !== h.layer) return deny('layer')
  if (
    xyz !== undefined &&
    (!Array.isArray(xyz) ||
      xyz.length !== 3 ||
      origin.some((v, i) => v !== xyz[i]))
  )
    return deny('position')
  const [x, y, z] = origin
  if (!origin.every(Number.isFinite) || !mediumOK(h, slot, y))
    return deny('medium')
  if (spec.combat && !canSpawn(x, y, z, h.layer, h.radius))
    return deny('protected')
  if (player != null) {
    if (
      ![player.x, player.y, player.z].every(Number.isFinite) ||
      !['cave', 'tower', 'surface'].includes(player.layer)
    )
      return deny('player')
    if (
      h.layer === player.layer &&
      Math.abs(player.y - y) < Math.max(h.height, 2) + 0.5 &&
      (x - player.x) ** 2 + (z - player.z) ** 2 <= (h.radius + 1.25) ** 2
    )
      return deny('underfoot')
  }
  if (
    ![alive, areaAlive, total035].every((n) => Number.isInteger(n) && n >= 0) ||
    !Number.isFinite(remaining) ||
    remaining < 0
  )
    return deny('counts')
  if (occupied) return deny('occupied')
  if (!eligible) return deny('condition')
  if (remaining > 0) return deny('cooldown')
  if (
    spec.spawnMode === 'guardian' &&
    (closed || h.layer !== 'tower' || h.region !== 'court')
  )
    return deny('guardian')
  if (
    (spec.spawnMode === 'regional' ||
      spec.spawnMode === 'guardian' ||
      spec.category === '稀有生物') &&
    areaAlive
  )
    return deny('unique')
  if (alive >= capacity(h, shifted)) return deny('capacity')
  if (h.species === '035' && total035 >= totalRabbits) return deny('pressure')
  return {
    ok: true,
    reason: 'ok',
    habitat,
    slot,
    species: h.species,
    layer: h.layer,
    x,
    y,
    z,
  }
}

// 只從唯一個體的離場結算計數，不接受任意增量。
export function pressureClock() {
  const defeated = new Set()
  const period = pilot.window_minutes * 60
  let elapsed = 0,
    shifted = false,
    quiet = 0,
    windows = 0
  function record(unit, cause) {
    if (unit.habitat === 'H035-1' && cause === 'player') defeated.add(unit.id)
  }
  function advance(dt) {
    elapsed += dt
    while (elapsed + 1e-8 >= period) {
      elapsed = Math.max(0, elapsed - period)
      const n = defeated.size
      if (n >= pilot.unique_player_caused_defeats_to_shift) shifted = true
      quiet = shifted && n < pilot.recover_below ? quiet + 1 : 0
      if (quiet >= pilot.consecutive_quiet_windows) {
        shifted = false
        quiet = 0
      }
      defeated.clear()
      windows++
    }
  }
  return {
    record,
    advance,
    get shifted() {
      return shifted
    },
    status: () => ({
      shifted,
      quiet,
      windows,
      count: defeated.size,
      elapsed,
      targets: [...quotas(shifted)],
    }),
  }
}
