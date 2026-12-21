// AI 協作，未人工審閱。每個槽只保留一個世代。遠區不逐幀行走，冷卻使用群體外的獨立時鐘。
import { habitats, habitatById, speciesById } from '../habitats.mjs'
import { canPursue } from '../risk/rules.mjs'
import {
  spawnRule,
  capacity,
  suitable,
  phases,
  pressureClock,
} from './rules.mjs'

const range = 160
const distance2 = (a, b) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2
function inView(point, layer, eye, margin = 0) {
  if (layer !== eye.layer) return false
  const [x, y, z] = point
  return (
    (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 <=
    (range + margin) ** 2
  )
}
function delay(spec, random) {
  const [min, max] = spec.respawnSeconds
  return min + Math.floor(random() * (max - min + 1))
}
function waypoint(unit, h, player, shifted) {
  const route = h.paths[unit.slot]
  if (unit.state === 'return') return h.slots[unit.slot]
  if (unit.state === 'pursue' || unit.state === 'flee') {
    // 洞塔的巡線為折返路，不能以環形路徑的角度推算索引。
    let best = -Infinity,
      point
    for (const p of route) {
      const score =
        ((p[0] - player.x) ** 2 + (p[2] - player.z) ** 2) *
        (unit.state === 'flee' ? 1 : -1)
      if (score > best) {
        best = score
        point = p
      }
    }
    return point
  }
  // 獵壓時西根採脂林的一組只走各自西半環，不跨入東側。
  if (shifted && h.id === 'H040-1' && unit.slot < 2) {
    const west = route.filter((p) => p[0] <= h.slots[unit.slot][0] + 0.001)
    return west[unit.index % west.length]
  }
  return route[unit.index % route.length]
}
function move(unit, h, dt, player, shifted, canTarget, sample) {
  const s = speciesById.get(unit.species)
  if (s.spawnMode === 'guardian') return
  const near = player.layer === unit.layer ? distance2(unit, player) : Infinity
  const old = unit.state
  const fleeing = !s.combat || s.category === '溫和獵物'
  const aggro = old === 'pursue' || old === 'alert'
  const reachable =
    near <
      (h.radius + (fleeing ? (old === 'flee' ? 8 : 5) : aggro ? 12 : 8)) ** 2 &&
    Math.abs(player.y - unit.y) < h.height + 2
  const chase =
    reachable &&
    !fleeing &&
    canTarget(unit, h.radius) &&
    canPursue(unit, player, h.radius)
  if (chase) {
    if (!aggro) {
      unit.warning = 0.85
      unit.state = 'alert'
    } else if ((unit.warning -= dt) <= 0) unit.state = 'pursue'
  } else if (fleeing && reachable) unit.state = 'flee'
  else if (aggro || old === 'flee') unit.state = 'return'
  else if (old === 'idle' && (unit.pause -= dt) <= 0) unit.state = 'patrol'
  if (!dt || unit.state === 'idle' || unit.state === 'alert') return
  const [x, y, z] = waypoint(unit, h, player, shifted)
  const d = Math.hypot(x - unit.x, z - unit.z)
  const active = unit.state === 'pursue' || unit.state === 'flee'
  if (d < 0.01) {
    if (active) return
    unit.index++
    if (unit.state === 'return' || unit.index % 4 === 0) {
      unit.state = 'idle'
      unit.pause = 0.7 + unit.slot * 0.21
    }
    return
  }
  const t = Math.min(1, (dt * (active ? 1.15 : 0.48) * Math.min(2, h.roam)) / d)
  const next = {
    x: unit.x + (x - unit.x) * t,
    y: unit.y + (y - unit.y) * t,
    z: unit.z + (z - unit.z) * t,
    layer: unit.layer,
  }
  // 玩家可自由穿行，代理本身不主動向腳底擠入。
  if (
    near < Infinity &&
    distance2(next, player) < (h.radius + 0.65) ** 2 &&
    distance2(next, player) < near
  )
    return
  if (s.combat && !canPursue(unit, next, h.radius)) {
    unit.state = 'return'
    return
  }
  const level = sample(h, next)
  if (!Number.isFinite(level) || Math.abs(level - next.y) > 0.35) {
    unit.state = 'return'
    unit.index++
    return
  }
  unit.yaw = Math.atan2(next.x - unit.x, unit.z - next.z)
  unit.x = next.x
  unit.y = level
  unit.z = next.z
}

export function createPopulation({
  random = Math.random,
  sample = (_, p) => p.y,
  canTarget = () => false,
} = {}) {
  const sites = habitats.map((h) => ({
    h,
    units: new Map(),
    waiting: new Map(),
    serial: 0,
    offset: 0,
  }))
  const bySite = new Map(sites.map((site) => [site.h.id, site]))
  const units = new Map(),
    cooling = new Set(),
    finished = new Set(),
    pressure = pressureClock()
  let phase = 0,
    phaseTime = 0,
    manual = false,
    clock = 0,
    births = 0,
    departures = 0
  let shown = [],
    nearby = [],
    scan = null,
    rescan = true,
    attempt = 0
  function setPhase(n) {
    if (n === null) {
      manual = false
      return
    }
    if (!Number.isInteger(n) || !phases[n]) throw Error('未知生態條件')
    phase = n
    manual = true
    phaseTime = 0
    rescan = true
  }
  function tick(dt) {
    clock += dt
    const prev = pressure.shifted
    pressure.advance(dt)
    if (prev !== pressure.shifted) rescan = true
    // 跨天候邊界時分段消耗秒數。條件型只在可活動時推進。
    while (dt > 0) {
      const slice = manual ? dt : Math.min(dt, 90 - phaseTime)
      for (const site of cooling) {
        const s = speciesById.get(site.h.species)
        if (s.conditionClock && !suitable(s.id, phase)) continue
        for (const [slot, left] of site.waiting) {
          if (left <= slice + 1e-8) {
            site.waiting.delete(slot)
            rescan = true
          } else site.waiting.set(slot, left - slice)
        }
        if (!site.waiting.size) cooling.delete(site)
      }
      dt -= slice
      if (!manual && (phaseTime += slice) >= 90 - 1e-8) {
        phaseTime = 0
        phase = (phase + 1) % phases.length
        rescan = true
      }
    }
  }
  function depart(unit, cause) {
    const site = bySite.get(unit.habitat),
      s = speciesById.get(unit.species)
    if (!units.has(unit.id) || !s.respawnSeconds) return false
    pressure.record(unit, cause)
    units.delete(unit.id)
    site.units.delete(unit.slot)
    site.waiting.set(unit.slot, delay(s, random))
    cooling.add(site)
    site.offset = (unit.slot + 1) % site.h.slots.length
    departures++
    return true
  }
  function retire(id, cause = 'player') {
    const unit = units.get(id)
    if (
      !unit ||
      !shown.includes(unit) ||
      !['player', 'predation', 'observe'].includes(cause)
    )
      return false
    const s = speciesById.get(unit.species)
    if (s.spawnMode === 'guardian') return false
    if (!s.combat) {
      if (cause !== 'observe' || unit.finished) return false
      unit.finished = true
      finished.add(unit)
      return true
    }
    if (
      cause === 'observe' ||
      (cause === 'player' &&
        !canTarget(unit, habitatById.get(unit.habitat).radius))
    )
      return false
    if (!depart(unit, cause)) return false
    shown = shown.filter((u) => u !== unit)
    return true
  }
  const rabbitTotal = () =>
    [1, 2, 3].reduce((n, i) => {
      const site = bySite.get('H035-' + i)
      return n + site.units.size + site.waiting.size
    }, 0)
  function fill(site, player, eye) {
    const { h, units: local, waiting } = site
    const spec = speciesById.get(h.species)
    const shifted = pressure.shifted
    const n = h.slots.length,
      cap = capacity(h, shifted)
    for (let i = 0; i < n && local.size + waiting.size < cap; i++) {
      const slot = (site.offset + i) % n
      if (!inView(h.slots[slot], h.layer, eye)) continue
      const decision = spawnRule({
        habitat: h.id,
        slot,
        player,
        alive: local.size + waiting.size,
        occupied: local.has(slot),
        remaining: waiting.get(slot) ?? 0,
        shifted,
        total035: h.species === '035' ? rabbitTotal() : 0,
        areaAlive: local.size,
        eligible: suitable(h.species, phase),
      })
      if (!decision.ok) continue
      const { x, y, z, species, habitat, layer } = decision
      const id = habitat + ':' + slot + ':' + ++site.serial
      const initial = sample(h, decision)
      if (!Number.isFinite(initial) || Math.abs(initial - y) > 0.08) continue
      const unit = {
        id,
        habitat,
        species,
        slot,
        x,
        y,
        z,
        layer,
        yaw: random() * Math.PI * 2,
        state: spec.spawnMode === 'guardian' ? 'guard' : 'idle',
        pause: random() * 1.6,
        index: Math.floor(random() * 12),
        activity: 15 + random() * 15,
        finished: false,
      }
      local.set(slot, unit)
      units.set(id, unit)
      births++
    }
  }
  function step(dt, player, eye = player) {
    if (!Number.isFinite(dt) || dt < 0 || dt > 86400)
      throw Error('生態秒數超出範圍')
    tick(dt)
    if (!scan || eye.layer !== scan.layer || distance2(scan, eye) > 8 ** 2) {
      scan = { x: eye.x, y: eye.y, z: eye.z, layer: eye.layer }
      nearby = sites.filter(({ h }) => inView(h.xyz, h.layer, eye, 55))
      rescan = true
    }
    // 變天只隱藏觀察代理。必須已結束活動且真的離開觀察範圍才起算。
    for (const unit of finished) {
      if (eye.layer === unit.layer && distance2(unit, eye) <= range ** 2)
        continue
      finished.delete(unit)
      depart(unit, 'observe')
    }
    for (const unit of shown) {
      if (eye.layer === unit.layer && distance2(unit, eye) <= range ** 2)
        continue
      if (['alert', 'pursue', 'flee'].includes(unit.state))
        unit.state = 'return'
    }
    const fillNow = rescan || clock >= attempt
    if (fillNow) {
      attempt = clock + 0.5
      rescan = false
    }
    shown = []
    for (const site of nearby) {
      const { h } = site
      if (fillNow) fill(site, player, eye)
      if (!suitable(h.species, phase)) continue
      for (const unit of site.units.values()) {
        if (distance2(unit, eye) > range ** 2) continue
        if (
          !unit.finished &&
          !speciesById.get(h.species).combat &&
          (unit.activity -= dt) <= 0
        ) {
          unit.finished = true
          finished.add(unit)
        }
        move(
          unit,
          h,
          Math.min(dt, 0.1),
          player,
          pressure.shifted,
          canTarget,
          sample,
        )
        shown.push(unit)
      }
    }
    return shown
  }
  function status(id) {
    const site = bySite.get(id)
    if (!site) return null
    return {
      id,
      alive: site.units.size,
      waiting: [...site.waiting.entries()],
      target: capacity(site.h, pressure.shifted),
      eligible: suitable(site.h.species, phase),
      ids: [...site.units.values()].map((u) => u.id),
    }
  }
  function stats() {
    return {
      clock,
      phase,
      weather: phases[phase],
      manual,
      visible: shown.length,
      alive: units.size,
      births,
      departures,
      cooling: cooling.size,
      pressure: pressure.status(),
    }
  }
  return { step, retire, setPhase, status, stats, visible: () => shown }
}
