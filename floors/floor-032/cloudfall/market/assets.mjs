// AI 協助，原版已由層主審閱。M10 專用建置器。沿用同一份專案內的晨市與角色素材。
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const source = (name) =>
  readFileSync(new URL('../../../../docs/' + name, import.meta.url))
const floor = 'demos/floor-001/'
const common = (file) => source(floor + file).toString()
export function collectMarketAssets() {
  const files = [
    'demos/floor-032/market.v32',
    ...['player-run.glb', 'weapon_straight_sword.glb', 'weapon_rapier.glb'].map(
      (x) => floor + 'models/' + x,
    ),
  ]
  for (const src of ['castle_stone', 'oak_wood', 'plaster', 'dark_iron'])
    for (const map of ['diff', 'nor', 'rough'])
      files.push(floor + 'textures/pbr/' + src + '_' + map + '.webp')
  const enabled = JSON.parse(common('models/manifest.json')).enabled
  for (const f of files.filter((s) => s.endsWith('.glb')))
    assert(enabled.includes(f.split('/').at(-1)))
  return Object.fromEntries(files.map((f) => [f, source(f).toString('base64')]))
}
