// ai_assisted: true · human_reviewed: false
import { readFileSync, writeFileSync } from 'node:fs'
import { inventory } from './inventory.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
writeFileSync(new URL('catalog/models.json', import.meta.url), JSON.stringify(inventory(), null, 2) + '\n')
writeFileSync(new URL('catalog/monsters.md', import.meta.url), read('../../floors/floor-032/monsters.md'))
