// AI 協作，未人工審閱。當次離線遊戲的生態代理，不處理傷害、掉落、通行或存檔。
import { speciesById, nearestSite } from './habitats.mjs'
import { regionAt } from './regions.mjs'
import { createPopulation } from './ecology/population.mjs'
import { phases } from './ecology/rules.mjs'
export { spawnRule } from './ecology/rules.mjs'

export function install(ctx) {
  const get = (name) => ctx.features.get(name)
  const safety = get('sanctuary'),
    play = get('play'),
    water = get('water'),
    caves = get('caves')
  const { player } = ctx
  const position = () => ({
    x: player.x,
    y: player.y,
    z: player.z,
    layer: ctx.layer,
  })
  function sample(h, { x, y, z }) {
    const w = h.layer === 'surface' ? water.sample(x, z) : null
    if (h.aquatic) {
      if (!w || w.depth <= 0 || w.bed > y + 0.001) return null
      if (
        (h.submerged && w.level < y + h.height) ||
        (h.aquatic === 'wade' && w.level < y) ||
        (h.aquatic === 'skim' && w.level > y)
      )
        return null
      return y
    }
    if (h.species === '007' || h.species === '030')
      return Math.max(ctx.height(x, z), w?.level ?? -Infinity) + h.lift
    if (w?.depth > 0) return null
    if (h.layer === 'cave') {
      const m = caves.sample(x, z)
      if (h.submerged)
        return m?.water != null &&
          m.y <= y &&
          m.water >= y + h.height &&
          !m.bridge
          ? y
          : null
      if (m?.water != null) return null
    }
    const floor = play.walkable(x, z, y - h.lift, h.layer, h.radius)
    return floor == null ? null : floor + h.lift
  }
  const model = createPopulation({
    random: ctx.rng(320411),
    sample,
    canTarget: (u, r) => safety.canTarget(u, r),
  })
  let pending = null,
    last = null
  const dist = (u) => Math.hypot(u.x - player.x, u.y - player.y, u.z - player.z)
  function nearest(limit = Infinity, filter = () => true) {
    let best = null
    for (const unit of model.visible()) {
      if (unit.layer !== ctx.layer || !filter(unit)) continue
      const d = dist(unit)
      if (d <= limit) {
        best = unit
        limit = d
      }
    }
    return best
  }
  function retire(id, cause = 'player') {
    const unit = model.visible().find((u) => u.id === id)
    if (
      !['player', 'observe'].includes(cause) ||
      !unit ||
      unit.layer !== ctx.layer ||
      ctx.mode !== 'walk' ||
      ctx.frozen ||
      dist(unit) > 12
    )
      return false
    if (!model.retire(id, cause)) return false
    last = unit
    return true
  }
  function step(dt) {
    const p = position()
    const eye =
      ctx.mode === 'fly'
        ? {
            x: ctx.camera.position.x,
            y: ctx.camera.position.y,
            z: ctx.camera.position.z,
            layer: ctx.viewLayer,
          }
        : p
    return model.step(dt, p, eye)
  }
  function update({ dt }) {
    if (ctx.frozen) return
    step(dt)
    if (pending) {
      const { id, combat } = pending
      pending = null
      const ok = retire(id, combat ? 'player' : 'observe')
      ctx.notice(
        ok
          ? combat
            ? '代理已退場，開始計時，無獎勵。'
            : '本次觀察結束，離開視野後計時。'
          : '保護中或距離過遠，已取消測試。',
      )
    }
  }
  function journal(region) {
    if (
      ctx.mode !== 'walk' ||
      regionAt(player.x, player.y, player.z, ctx.layer)?.id !== region.id
    )
      return null
    const status = model.stats(),
      { pressure } = status
    const rows = [
      [
        '生態模擬',
        status.weather + (status.manual ? '（固定條件）' : '（每 90 秒切換）'),
      ],
    ]
    const controls = phases.map((name, i) => ({
      label: name,
      active: status.manual && status.phase === i,
      toggle: () =>
        model.setPhase(status.manual && status.phase === i ? null : i),
    }))
    const site = nearestSite(player.x, player.y, player.z, ctx.layer)
    if (site) {
      const s = speciesById.get(site.species),
        count = model.status(site.id)
      const d = Math.round(
        Math.hypot(
          site.watch[0] - player.x,
          site.watch[1] - player.y,
          site.watch[2] - player.z,
        ),
      )
      rows.push([
        '最近棲地',
        site.name + ' · ' + s.name + '，距觀察點 ' + d + ' m',
      ])
      if (d < 120)
        rows.push([
          '棲地數量',
          count.alive +
            ' 隻，目標 ' +
            count.target +
            ' 隻' +
            (!count.eligible ? '，等待合適條件' : ''),
        ])
    }
    const unit = nearest(12)
    if (unit) {
      const s = speciesById.get(unit.species)
      rows.push(['近處代理', s.name + ' · ' + s.cue])
      if (unit.state === 'guard')
        rows.push(['守層者', '僅標出集水庭站位。試煉目標為擋水架。'])
      else if (unit.finished) rows.push(['觀察結束', '離開視野後才開始計時。'])
      else {
        rows.push([
          '測試操作',
          '關閉行旅簿後執行一次，不造成傷害或提供獎勵。保護中無法測試擊退。',
        ])
        controls.push({
          label: (s.combat ? '試退場 · ' : '結束觀察 · ') + s.name,
          active: pending?.id === unit.id,
          toggle: () => {
            pending =
              pending?.id === unit.id ? null : { id: unit.id, combat: s.combat }
          },
        })
      }
    }
    if (last) {
      const entry = model
        .status(last.habitat)
        .waiting.find(([slot]) => slot === last.slot)
      if (entry)
        rows.push([
          '上次退場',
          speciesById.get(last.species).name +
            ' · 尚需 ' +
            Math.ceil(entry[1]) +
            ' 秒',
        ])
    }
    if (region.id === 'creek' || region.id === 'blossom' || pressure.shifted)
      rows.push([
        '螢溪試點',
        '本窗回水灣 ' +
          pressure.count +
          ' 隻，三處目標 ' +
          pressure.targets.join('／') +
          (pressure.shifted ? '，貂群偏西巡行，東水車增加補位。' : '。'),
      ])
    return { rows, controls }
  }
  return {
    visible: model.visible,
    stats: model.stats,
    status: model.status,
    nearest,
    retire,
    defeat: (id) => retire(id),
    journal,
    update,
    ...(ctx.test ? { step, setPhase: model.setPhase } : {}),
  }
}
