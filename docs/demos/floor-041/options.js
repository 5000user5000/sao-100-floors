const query = new URLSearchParams(location.search)
export const debug = query.has('debug') && query.get('debug') !== '0'
export const englishUI = query.get('lang') === 'en'
export const requestedView = query.get('view')
export const requestedCat = query.get('cat')
export const destination = query.get('stop')
export const directLink = [requestedView, requestedCat, destination].some(value => value !== null)
export const startup = query.get('startup')
export const buildLayout = query.has('buildLayout')
export const bake = query.get('bake') === '1'

export function linkOptions(includeDestination = false) {
  const options = new URLSearchParams()
  if (englishUI) options.set('lang', 'en')
  if (debug) options.set('debug', '1')
  if (includeDestination) {
    for (const key of ['cat', 'view', 'stop']) {
      if (query.has(key)) options.set(key, query.get(key))
    }
  }
  return options
}
