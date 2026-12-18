// ai_assisted: true · human_reviewed: false
// Trial offsets are tied to the two host scenes at the compatibility baseline.
export const version = '0.3.0-rc.1'
export const reference = 'creature:f032_species_035@0.1.0'
export const snapshot = '36f184b41958be7fb0cce88969c1423d5dde51ce'
export const modelHash = '9a2323886d78a259261754468517177af3be7457c99c0eab7eea9813bdaa01a1'
export const floors = Object.freeze({
  '032': {
    engine: '187',
    title: '巨木步道',
    count: 1,
    respawn: 5,
    sites: [
      { name: '林蔭石徑', x: 0, z: -121, yaw: 0 },
      { name: '步道北段', x: 0, z: -144, yaw: 0 },
    ],
  },
  '034': {
    engine: '170',
    title: '城外獸道',
    count: 3,
    respawn: 12,
    sites: [
      { name: '獸道草原入口', x: 0, z: -195, yaw: Math.PI },
      { name: '疏林入口', x: -134, z: -134, yaw: -Math.PI * 0.75 },
    ],
  },
})
export const intervals = [0, 5, 12, 45, 75]
export function settings(floor, { count, site, respawn } = {}) {
  if (typeof floor !== 'string' || !Object.hasOwn(floors, floor)) throw Error('請選擇可試接的樓層。')
  const f = floors[floor]
  if (count === undefined) count = f.count
  if (site === undefined) site = 0
  if (respawn === undefined) respawn = f.respawn
  if (
    ![1, 2, 3].includes(count) ||
    !Number.isInteger(site) ||
    !Object.hasOwn(f.sites, site) ||
    !intervals.includes(respawn)
  )
    throw Error('數量、位置或重生時間不在試接範圍。')
  return Object.freeze({ floor, site, count, respawn })
}
export function placement(options) {
  const s = settings(options.floor, options)
  const f = floors[s.floor]
  return Object.freeze({
    schema: 'acl/trial-placement/v1',
    reference,
    version,
    sha256: modelHash,
    snapshot,
    trial: true,
    human_reviewed: false,
    ai_assisted: true,
    adopted: false,
    ...s,
    engine: 'three-r' + f.engine,
    position: { ...f.sites[s.site] },
  })
}
export const encode = obj => JSON.stringify(obj, null, 2) + '\n'
// Canonical bytes also reject duplicate fields, unexpected overrides or forged approvals.
export function readPlacement(text, expectedFloor) {
  if (typeof text !== 'string' || text.length > 4096) throw Error('設定檔大小超出限制。')
  let obj
  try {
    obj = JSON.parse(text)
  } catch {
    throw Error('設定檔格式錯誤，請從素材庫重新匯出。')
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj.schema !== 'acl/trial-placement/v1')
    throw Error('請選擇「匯出設定」產生的 JSON。')
  if (expectedFloor && obj.floor !== expectedFloor)
    throw Error('這份設定屬於其他樓層，請切換到正確的場景。')
  if (obj.version !== version || obj.sha256 !== modelHash || obj.snapshot !== snapshot)
    throw Error('版本或摘要不同，請重新取得同一版。')
  const current = placement(obj)
  if (text !== encode(current)) throw Error('設定內容已改變，請使用原始匯出檔。')
  return current
}
export const short = s =>
  `#v=${version}&floor=${s.floor}&site=${s.site}&count=${s.count}&respawn=${s.respawn}`
export function fromHash(hash, floor) {
  if (!hash) return settings(floor)
  const q = new URLSearchParams(hash.slice(1))
  const s = settings(q.get('floor'), {
    site: Number(q.get('site')),
    count: Number(q.get('count')),
    respawn: Number(q.get('respawn')),
  })
  if (hash !== short(s) || (floor && s.floor !== floor)) throw Error('試接連結不適用，請回素材庫重新選擇。')
  return s
}
export const filename = s => `ACL-035-${version}-F${s.floor}`
export const intervalName = n => (n ? n + ' 秒' : '手動回場')
