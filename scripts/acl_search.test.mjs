// ai_assisted: true · human_reviewed: false
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

function run(...args) {
  return spawnSync(process.execPath, ['scripts/acl_search.mjs', ...args], { encoding: 'utf8' })
}
function json(...args) {
  const r = run(...args, '--json')
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}
test('別名、路徑和外部驅動保留來源，未知權利不會變成可用', () => {
  assert.ok(json('--query','FRENZY BOAR').results.some(a => a.asset_id === 'monster_frenzied_boar'))
  const [wolf] = json('--query','docs/demos/floor-028/wolf-rig.js','--floor','028','--animation','procedural').results
  assert.equal(wolf.asset_id, 'boss_sakuga_rigged')
  assert.equal(wolf.license, null)
  assert.match(wolf.status, /未確認/)
})
test('查詢不把試接當採用，也不讓替身通過等級篩選', () => {
  const [kit] = json('--format','kit','--floor','034','--behavior').results
  assert.ok(kit.trial_floors.includes(34))
  assert.ok(!kit.used_by_floors.includes(34))
  assert.ok(json('--type','針葉狼','--format','placeholder').results.length)
  assert.deepEqual(json('--format','placeholder','--min-level','L1').results, [])
  assert.ok(json('--verified').results.every(a => a.level === 'L5' && a.capabilities.rights_verified))
})
test('搜尋主檔能力時保留無動畫的遠距版，交件仍須審校', () => {
  const d = json('--id','monster_crab','--format','glb','--animation','walk','--license','CC','--rig','--handoff')
  assert.deepEqual(d.results[0].sources[1].glb.clips, [])
  assert.match(d.checklist,/human_reviewed: false/)
  const file = json('--file',d.results[0].locations[1])
  assert.ok(file.related.includes('monster_crab'))
  assert.equal(file.model.sha256,d.results[0].sources[1].glb.sha256)
})
test('所有來源路徑存在，無命中與參數錯誤分開', () => {
  for (const a of json().results) for (const p of a.locations) assert.ok(existsSync(p.replace(/:\d+$/, '')), p)
  assert.deepEqual(json('--query','never_registered_example').results, [])
  for (const args of [['--floor','101'],['--min-level','L10'],['--handoff'],['--file','README.md'],['--id','missing']])
    assert.equal(run(...args).status, 2)
})
test('程式交件只擷取候選位置並核對已有登記', () => {
  const d = json('--file','docs/demos/floor-003/world.js')
  assert.ok(d.related.includes('proc_003_spider'))
  assert.ok(d.hits.some(h => h.name === 'spiderMat'))
  assert.match(d.sha256,/^[0-9a-f]{64}$/)
})
