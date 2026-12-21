// ai_assisted: true · human_reviewed: false
// Exercise only disposable copies. Never load game or revision code.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const catalog = 'docs/creature-library/'
const registry = catalog + 'registry/registry.json'
const builder = 'scripts/build_acl_registry.mjs'
const manifest = 'docs/shared/models/manifest.json'
const baseline = JSON.parse(readFileSync(join(root, registry))).assets
const find = (assets, id) => assets.find(a => a.catalog_id === id)

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'acl-submission-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const paths = new Set([
    builder, catalog, manifest, 'systems/creatures/registry', 'floors/floor-032/monsters.md',
    ...['species', 'habitat-surface', 'habitat-below'].map(f => 'floors/floor-032/cloudfall/cloudrise/records/' + f + '.json'),
  ])
  for (const m of JSON.parse(readFileSync(join(root, catalog + 'catalog/models.json')))) {
    for (const path of [m.path, m.low?.path, m.source, m.preview]) if (path) paths.add('docs/' + path)
  }
  for (const row of baseline) {
    for (const s of row.sources) if (!s.path.startsWith('creature-library/')) paths.add('docs/' + s.path)
  }
  for (const path of paths) {
    assert.ok(resolve(dir, path).startsWith(dir + sep))
    cpSync(join(root, path), join(dir, path), { recursive: true, dereference: true })
  }

  const read = path => readFileSync(join(dir, path))
  const write = (path, data) => writeFileSync(join(dir, path), data)
  const run = (...args) => execFileSync(process.execPath, args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  const checkStale = () => {
    const r = spawnSync(process.execPath, [builder, '--check'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /sync\.mjs|Registry changed/)
  }
  const rebuild = () => {
    run(catalog + 'sync.mjs')
    run(builder)
    run(builder, '--check')
    return JSON.parse(read(registry)).assets
  }
  return { read, write, checkStale, rebuild }
}

test('GLB 投稿：蘆影狼的主檔與遠距版只登記一次', t => {
  const { read, write, checkStale, rebuild } = workspace(t)
  const data = JSON.parse(read(manifest))
  const id = 'monster_reedshade_wolf'
  const at = data.models.findIndex(m => m.id === id)
  assert.ok(at >= 0)
  const [wolf] = data.models.splice(at, 1)
  write(manifest, JSON.stringify(data))
  assert.equal(find(rebuild(), id), undefined)
  data.models.splice(at, 0, wolf)
  write(manifest, JSON.stringify(data))
  checkStale()
  const result = rebuild()
  assert.deepEqual(result, baseline)
  const row = find(result, id)
  assert.deepEqual(row.sources.filter(s => s.glb).map(s => s.glb.clips.length), [8, 0])
  assert.equal(row.level, 'L2')
})

test('程式投稿：灰燼獵犬保留兩處證據，錯誤更新位置會被拒絕', t => {
  const { read, write, checkStale, rebuild } = workspace(t)
  const file = catalog + 'procedural.mjs'
  const source = read(file).toString().replaceAll('\r\n', '\n')
  const id = 'proc_068_hound'
  const entry = source.match(/^  group\('068', 'hound\.js',[^]*?^  \]\)\n/m)?.[0]
  assert.ok(entry)
  write(file, source.replace(entry, ''))
  assert.equal(find(rebuild(), id), undefined)
  write(file, source.replace('function houndStep(', 'function missingHoundStep('))
  assert.throws(rebuild, /missingHoundStep/)
  write(file, source)
  checkStale()
  const result = rebuild()
  assert.deepEqual(result, baseline)
  const row = find(result, id)
  assert.equal(row.level, 'L3')
  assert.deepEqual(row.sources.map(s => s.path.split('/').pop()), ['hound.js', 'encounter.js'])
})

test('改版投稿：拾閘族沿用 ID，舊索引失效，其他資產不變', t => {
  const { read, write, checkStale, rebuild } = workspace(t)
  const id = 'monster_goblin'
  const prior = find(baseline, id)
  const paths = prior.sources.filter(s => s.glb).map(s => 'docs/' + s.path)
  if (process.env.ACL_TEST_PR495 === '1') {
    for (const path of paths) {
      write(path, execFileSync('git', ['show', 'db5a74204086a0c1c59276bda0c2e9f67051dbc7:' + path],
        { cwd: root, maxBuffer: 4 * 1024 * 1024 }))
    }
  } else {
    // Offline fixture: change only the JSON chunk metadata, retaining the full BIN chunk.
    const original = read(paths[0])
    const end = 20 + original.readUInt32LE(12)
    const data = JSON.parse(original.subarray(20, end))
    data.asset.generator = 'ACL submission test'
    const json = Buffer.from(JSON.stringify(data))
    const chunk = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)])
    const revised = Buffer.concat([original.subarray(0, 20), chunk, original.subarray(end)])
    revised.writeUInt32LE(revised.length, 8)
    revised.writeUInt32LE(chunk.length, 12)
    write(paths[0], revised)
  }
  checkStale()
  const result = rebuild()
  const row = find(result, id)
  assert.equal(row.asset_id, prior.asset_id)
  assert.notEqual(row.source_version, prior.source_version)
  assert.deepEqual(row.capabilities, prior.capabilities)
  assert.deepEqual(row.used_by_floors, prior.used_by_floors)
  assert.deepEqual(result.filter(r => r !== row), baseline.filter(r => r !== prior))
  t.diagnostic(row.source_version)
})
