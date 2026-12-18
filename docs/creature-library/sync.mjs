// ai_assisted: true · human_reviewed: false
import { readFileSync, writeFileSync } from 'node:fs'
import { floorNames } from './catalog/data.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const names = floorNames(read('../../floors/INDEX.md'))
writeFileSync(new URL('catalog/floors.json', import.meta.url), JSON.stringify([...names], null, 2) + '\n')
writeFileSync(new URL('catalog/monsters.md', import.meta.url), read('../../floors/floor-032/monsters.md'))
