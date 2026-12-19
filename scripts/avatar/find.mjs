// ai_assisted: true, human_reviewed: false
import { readFileSync } from 'node:fs'
import { resolveMotion } from '../../docs/shared/avatar/catalog.mjs'
const m = JSON.parse(readFileSync(new URL('../../docs/shared/avatar/catalog.json', import.meta.url)))
const query = process.argv.slice(2).join(' ').trim()
const aliases = new Map([
  ['眨眼', 'blink'],
  ['微笑', 'smile'],
  ['行走', 'walk'],
  ['奔跑', 'run'],
  ['步行', 'walk'],
  ['戰鬥', 'combat'],
  ['移動', 'locomotion'],
  ['雙劍', 'dual'],
  ['生活', 'emotes'],
])
try {
  if (!query) throw Error('Provide a keyword or versioned key')
  if (/^[a-z]\d+$/i.test(query) || query.includes('@')) {
    console.log(JSON.stringify(resolveMotion(m, query), null, 2))
  } else {
    const term = aliases.get(query) ?? query.toLowerCase()
    const matches = (...fields) =>
      fields.some(
        (f) =>
          typeof f === 'string' &&
          (f.toLowerCase().includes(term) || f.toLowerCase().includes(query.toLowerCase())),
      )
    const result = {
      library: m.library.path,
      clips: m.clips.filter((c) => matches(c.name, c.zh, c.category)),
      assets: m.assets.filter((a) => matches(a.zh, a.path, a.preset, ...a.expressions)),
      routes: m.routes.filter((r) => matches(r.task, r.note, ...r.paths)),
      referenceOnly: m.legacy.filter((c) => matches(c.zh, c.name)).map((c) => resolveMotion(m, c.key)),
    }
    console.log(JSON.stringify(result, null, 2))
    if (
      !result.clips.length &&
      !result.assets.length &&
      !result.routes.length &&
      !result.referenceOnly.length
    )
      process.exitCode = 1
  }
} catch (error) {
  console.error(JSON.stringify({ error: error.message }))
  process.exitCode = 2
}
