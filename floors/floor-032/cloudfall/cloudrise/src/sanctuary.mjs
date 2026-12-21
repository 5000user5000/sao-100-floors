// AI 協作，未人工審閱。原地復原、撤退和搭乘索道皆不可交戰，保護不寫入存檔。
import { riskAt, canPursue, canSpawn, limits } from './risk/rules.mjs'
import { regionAt } from './regions.mjs'
export function install(ctx) {
  const { player } = ctx
  let grace = 0,
    escape = 0,
    rest = 0
  const riding = () => !!ctx.features.get('transit')?.riding
  const climbing = () => !!ctx.features.get('finish')?.active
  const current = () => riskAt(player.x, player.y, player.z, ctx.layer)
  const clear = () =>
    ctx.mode === 'walk' &&
    !riding() &&
    !climbing() &&
    current()?.protected === false
  const canFight = () => !ctx.frozen && !grace && !escape && clear()
  function arrive() {
    grace = limits.arrivalSeconds
    escape = 0
  }
  function retreat() {
    if (!clear() || rest || grace) return false
    escape = limits.retreatSeconds
    rest = limits.retreatCycle
    return true
  }
  function update({ dt, mode }) {
    if (mode !== 'walk' || ctx.frozen || !dt) return
    const tick = (n) => (n <= dt + 1e-8 ? 0 : n - dt)
    grace = tick(grace)
    escape = tick(escape)
    rest = tick(rest)
  }
  function label() {
    if (climbing()) return '攀登中・保護'
    if (riding())
      return (ctx.features.get('transit').vehicle ?? '索道') + '行駛中・保護'
    const here = current()
    if (!here) return '區域未就緒'
    if (here.kind === 'safe') return here.place + here.name
    if (here.kind === 'buffer') return '緩衝區・停追'
    if (escape) return here.name + '・撤退 ' + Math.ceil(escape) + ' 秒'
    if (grace) return here.name + '・保護 ' + Math.ceil(grace) + ' 秒'
    return here.name
  }
  function journal(region) {
    const local =
      ctx.mode === 'walk' &&
      regionAt(player.x, player.y, player.z, ctx.layer)?.id === region.id
    if (!local) {
      const point = riskAt(...region.xyz, region.layer)
      return { rows: [['代表點', point?.name ?? '區域未就緒']] }
    }
    const rows = [['所在位置', label()]]
    if (climbing() || riding())
      rows.push(['避戰', '移動期間暫停交戰，回到地面後依落腳處判定。'])
    else if (!clear())
      rows.push([
        '避戰',
        '保護範圍內不交戰。跨出安全圈後，緩衝區仍會中止追擊。',
      ])
    else {
      rows.push([
        '撤退',
        '可原路折返，不必清怪。撤退後 ' +
          limits.retreatSeconds +
          ' 秒停止交戰，每 ' +
          limits.retreatCycle +
          ' 秒可用一次。',
      ])
      if (grace) rows.push(['保護', '暫停交戰，倒數結束後可主動撤退。'])
      else if (rest && !escape)
        rows.push(['準備中', '還需 ' + Math.ceil(rest) + ' 秒才能再次撤退。'])
      else
        return {
          rows,
          controls: [
            {
              label: '撤退避戰',
              active: !!escape,
              toggle: () => {
                if (escape) escape = 0
                else retreat()
              },
            },
          ],
        }
    }
    return { rows }
  }
  function canTarget(from, radius = 0) {
    return (
      canFight() && canPursue(from, { ...player, layer: ctx.layer }, radius)
    )
  }
  function stats() {
    return {
      risk: current(),
      grace,
      escape,
      rest,
      riding: riding(),
      climbing: climbing(),
      canFight: canFight(),
    }
  }
  return {
    riskAt,
    canSpawn,
    canPursue,
    arrive,
    retreat,
    canTarget,
    canFight,
    update,
    label,
    journal,
    stats,
  }
}
