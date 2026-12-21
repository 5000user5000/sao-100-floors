// ai_assisted: true · human_reviewed: false
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scan, synchronize, checkCatalog } from './acl_scan.mjs'

const path = 'docs/shared/models/monsters/monster_crab.glb'
const bytes = readFileSync(new URL('../' + path, import.meta.url))
const sha256 = createHash('sha256').update(bytes).digest('hex')
const base = new Map([[path, createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')]])
const assets = [{ asset_id: 'crab', sources: [{ path: path.slice(5), glb: { sha256 } }] }]
const check = files => scan(files, assets, base)

test('未修改模型及其規格、缺件均可定位', () => {
  const r = check([[path, bytes]])
  assert.deepEqual(r.changes, [])
  assert.deepEqual(r.unregistered, [])
  assert.deepEqual(r.missingCredit, ['crab'])
  assert.deepEqual(r.missingLicense, ['crab'])
  assert.equal(r.models[0].joints, 40)
  assert.equal(r.models[0].clips.length, 9)
  assert.ok(r.models[0].triangles > 0 && r.models[0].materials > 0)
})

test('新增、未登記與內容重複可同時發生，檔名大小寫不影響副檔名辨識', () => {
  const other = 'docs/new.GLB'
  const r = check([[path, bytes], [other, bytes]])
  assert.deepEqual(r.changes, [{ path: other, delta: 'added', drift: false, ids: [] }])
  assert.deepEqual(r.duplicates, [[path, other]])
  assert.deepEqual(r.unregistered, [other])
  assert.equal(scan([[other, bytes]], [], new Map()).changes[0].delta, 'added')
})

test('換檔比對 Git 及登記摘要，已登記但找不到檔案時回報刪除', () => {
  const replacement = Buffer.from(bytes)
  replacement[replacement.length - 1] ^= 1
  const r = check([[path, replacement]])
  assert.deepEqual(r.changes, [{ path, delta: 'modified', drift: true, ids: ['crab'] }])
  assert.deepEqual(check([]).changes, [{ path, delta: 'deleted', drift: true, ids: ['crab'] }])
  assert.equal(scan([[path, replacement]], assets).changes[0].drift, true)
})

test('損壞 GLB 不阻斷其他檔案檢查', () => {
  const r = check([[path, bytes.subarray(0, 11)], ['docs/fine.glb', bytes]])
  assert.equal(r.invalid[0].path, path)
  assert.equal(r.models[1].sha256, sha256)
})

test('程式化候選只讀文字，已登記同檔案不隱藏新函式', () => {
  const code = Buffer.from('throw Error("never run")\nfunction makeRedWolf(){return new THREE.Group()}\nfunction createCombat(){}\nfunction drawCarpet(){}')
  const r = scan([['docs/demos/a.js', code]], [{ asset_id: 'other', sources: [{ path: 'demos/a.js' }] }])
  assert.deepEqual(r.candidates, [{ path: 'docs/demos/a.js', references: ['other'], hits: [{ line: 2, name: 'makeRedWolf' }] }])
})

test('實倉唯讀模式可核對全部登記 GLB，授權缺件僅提示', () => {
  const file = new URL('acl_scan.mjs', import.meta.url)
  const r = JSON.parse(execFileSync(process.execPath, [fileURLToPath(file), '--check', '--json']))
  assert.deepEqual(r.errors, [])
  assert.ok(r.models.some(m => m.path === path && m.ids.length))
  assert.ok(r.candidates.length)
})

test('低模、LOD 和版號僅按名稱建議關聯，不與其他物種混用', () => {
  const family = [path, 'docs/monster_crab_low.glb', 'docs/monster_crab-lod2.glb', 'docs/monster_crab_v1.2.glb']
  const files = [...family, 'docs/monster_crab_guard.glb'].map((name, i) => {
    const changed = Buffer.from(bytes)
    changed[changed.length - 1] ^= i
    return [name, changed]
  })
  const r = check(files)
  assert.deepEqual(r.relatedCandidates, [family])
  assert.deepEqual(r.duplicates, [])
})

test('網站模型清單落後時，即使物種文字一致也要報錯', () => {
  assert.deepEqual(checkCatalog(path => path.endsWith('models.json') ? '[]' : 'same'), ['Stale model catalog'])
})

test('第二步產生器失敗時還原所有網站輸出', t => {
  const dir = mkdtempSync(join(tmpdir(), 'acl-rollback-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const site = 'docs/creature-library/'
  for (const sub of [site + 'catalog', site + 'registry', 'scripts'])
    mkdirSync(join(dir, sub), { recursive: true })
  const files = ['catalog/models.json', 'catalog/monsters.md', 'registry/registry.json'].map(f => site + f)
  for (const f of files) writeFileSync(join(dir, f), f)
  const change = f => "import { writeFileSync } from 'node:fs'\nwriteFileSync('" + f + "', 'changed')\n"
  writeFileSync(join(dir, site + 'sync.mjs'), change(files[0]) + "writeFileSync('" + files[1] + "', 'changed')")
  writeFileSync(join(dir, 'scripts/build_acl_registry.mjs'), change(files[2]) + 'process.exit(1)')
  assert.throws(() => synchronize(dir), /Sync failed/)
  for (const f of files) assert.equal(readFileSync(join(dir, f), 'utf8'), f)
})
