// SPDX-License-Identifier: MIT
// ai_assisted: true, human_reviewed: false
// Catalog keys are explicit. Only Avatar v2 clip names can leave this boundary.
export function resolveMotion(catalog, key) {
  if (typeof key !== 'string' || !key.includes('/')) throw Error('Source required: avatar@2/ or legacy@0.2/')
  const exact = catalog.clips.find((c) => c.key === key || (c.id && key === 'avatar@2/' + c.id))
  if (exact) return { status: 'listed', key: exact.key, name: exact.name, direct: exact.direct }
  const old = catalog.legacy.find((c) => c.key === key)
  if (!old) throw Error('Unknown source or motion: ' + key)
  // A semantic replacement still needs outfit approval and retiming.
  return {
    status: old.target ? 'review' : 'unavailable',
    key,
    name: null,
    requested: old.name,
    candidate: old.target ? 'avatar@2/' + old.target : null,
  }
}

export function selectMotion(catalog, key, available) {
  const result = resolveMotion(catalog, key)
  if (!result.name) return { mode: 'native', reason: result.status }
  try {
    if (Set.prototype.has.call(available, result.name)) return { mode: 'clip', clipName: result.name }
  } catch {
    // Only explicit clip names in a real Set approve an outfit.
  }
  return { mode: 'native', reason: 'outfit-unconfirmed' }
}
