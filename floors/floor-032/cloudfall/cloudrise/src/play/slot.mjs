// AI 協作。只訪問這份離線版具名的 M11 槽。正式站、其他版本和晨市舊檔均不掃描。
import { tile, layers } from '../../../src/play/collision.mjs'

export function slotFor(ctx, check) {
  const key = 'm11.032.' + ctx.tag + (ctx.test ? '.test' : '.walk')
  const backup = key + '.previous'
  let current,
    previous,
    writable = true,
    reason = 'new',
    writes = 0
  function fail(message) {
    writable = false
    reason = message
    ctx.notice(message + '。本次探索暫不寫入。')
    return false
  }
  function decode(raw) {
    if (!raw) return null
    try {
      const d = JSON.parse(raw)
      if (
        d.version !== 1 ||
        d.build !== ctx.tag ||
        !layers.has(d.layer) ||
        ![d.x, d.y, d.z, d.yaw].every(Number.isFinite) ||
        d.surface !== d.layer + ':' + tile(d.x, d.z)
      )
        return null
      return check(d) ? d : null
    } catch {
      return null
    }
  }
  function read(canRestore = () => true) {
    try {
      current = localStorage.getItem(key)
      previous = localStorage.getItem(backup)
      const fresh = decode(current)
      if (fresh && canRestore(fresh)) {
        reason = 'current'
        return fresh
      }
      const prior = decode(previous)
      const fallback = prior && canRestore(prior) ? prior : null
      if (current !== null || previous !== null) {
        // 保留兩份原始字串，不讓 pagehide / 自動儲存把壞檔或較新格式洗掉。
        fail(
          fallback
            ? '本版存檔異常，已採用上次有效位置'
            : '本版存檔不相容，從轉移門出發',
        )
      }
      return fallback
    } catch {
      fail('無法讀取本機存檔')
      return null
    }
  }
  function store(d, legacy) {
    if (!writable || !check(d)) return false
    const { x, y, z, yaw, layer } = d
    const raw = JSON.stringify({
      version: 1,
      build: ctx.tag,
      x,
      y,
      z,
      yaw,
      layer,
      surface: layer + ':' + tile(x, z),
    })
    try {
      if (
        localStorage.getItem(key) !== current ||
        localStorage.getItem(backup) !== previous
      )
        return fail('另一分頁已變更本版存檔')
      if (legacy) {
        const name = key + '.legacy'
        const original = localStorage.getItem(name)
        if (original !== null && original !== legacy) return false
        if (original === null) localStorage.setItem(name, legacy)
      }
      if (current === raw) return true
      if (current !== null) {
        localStorage.setItem(backup, current)
        previous = current
      }
      localStorage.setItem(key, raw)
      current = raw
      writes++
      return true
    } catch {
      return fail('儲存空間不可用')
    }
  }
  return { key, read, store, stats: () => ({ key, writes, writable, reason }) }
}
