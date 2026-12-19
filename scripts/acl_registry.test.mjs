// ai_assisted: true · human_reviewed: false
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { build, output } from './build_acl_registry.mjs'
import { inventory } from '../docs/creature-library/inventory.mjs'

const registry = build()
const inventoryById = new Map(inventory().map(m => [m.id, m]))
const assets = registry.assets
const get = id => assets.find(a => a.catalog_id === id)

test('相同來源可重建，網站索引與試接包各收錄一次', () => {
  assert.deepEqual(JSON.parse(readFileSync(output)), registry)
  assert.deepEqual(assets.map(a => a.catalog_id), [...inventory().map(m => m.id), '035'])
  assert.equal(new Set(assets.map(a => a.asset_id)).size, assets.length)
  assert.equal(registry.human_reviewed, false)
})

test('來源、提交與作者分開，不能藉由盤點宣告授權或正式採用', () => {
  for (const row of assets) {
    assert.match(row.source_version, /^sha256:[a-f0-9]{64}$/)
    assert.match(row.file_addition.commit, /^[a-f0-9]{40}$/)
    assert.ok(row.file_addition.contributor)
    assert.ok(row.sources.length)
    assert.ok([null, 'L1', 'L2', 'L3'].includes(row.level))
    assert.deepEqual(row.used_by_floors, [])
    assert.ok(!row.capabilities.floor_verified && !row.capabilities.cross_floor_verified && !row.capabilities.rights_verified)
    for (const floor of row.applicable_floors) assert.ok(Number.isInteger(floor) && floor >= 1 && floor <= 100)
  }
  assert.equal(get('monster_perch').submission.pr, 459)
  assert.equal(get('monster_perch').author, null)
  assert.equal(get('vinish-sword-master').author, 'vinish.dev')
  assert.equal(get('boss-sakuga-rigged').license, null)
})

test('替身獨立於設計，程式動作和內嵌動畫均可查證', () => {
  assert.equal(get('proc_030_figure').level, null)
  assert.equal(get('proc_068_hound').level, 'L3')
  assert.equal(get('proc_068_hound').origin_floor, 68)
  assert.deepEqual(get('proc_068_hound').applicable_floors, [])
  assert.equal(get('monster_frenzied_boar').level, 'L1')
  assert.equal(get('monster_reedshade_wolf').capabilities.animation, 'embedded')
  assert.equal(get('boss-sakuga-rigged').level, 'L2')
  assert.deepEqual(get('boss-sakuga-rigged').capabilities.clips, [])
  assert.equal(get('tidal_shore_crab_baked').capabilities.animation, 'procedural')
})

test('試接樓層與設計適用層分開，包版號不覆蓋圖鑑引用', () => {
  const trial = get('035')
  assert.deepEqual(trial.trial_floors, [32, 34])
  assert.deepEqual(trial.applicable_floors, [32])
  assert.equal(trial.species_ref, 'creature:f032_species_035@0.1.0')
  assert.equal(trial.release_version, '0.3.0-rc.1')
  assert.equal(trial.capabilities.clips.length, 7)
})

test('主檔與遠距版的 GLB 資訊各自核對，動作不可繼承', () => {
  for (const row of assets) {
    const files = row.sources.filter(s => s.glb)
    if (row.capabilities.model !== 'glb') {
      assert.equal(files.length, 0)
      continue
    }
    assert.equal(files.filter(s => s.glb.detail === 'main').length, 1)
    for (const { glb, path } of files) {
      assert.ok(glb.triangles > 0 && glb.bytes > 0)
      assert.match(glb.sha256, /^[a-f0-9]{64}$/)
      const data = inventoryById.get(row.catalog_id)
      if (data) assert.equal(glb.sha256, (glb.detail === 'main' ? data : data.low).sha256, path)
    }
  }
  const wolf = get('monster_reedshade_wolf').sources
  assert.equal(wolf[0].glb.clips.length, 8)
  assert.deepEqual(wolf[1].glb.clips, [])
  assert.ok(wolf[1].glb.triangles < wolf[0].glb.triangles)
})

test('每一筆缺件有原因與追查方式。投稿者與聲明均不自動核准權利', () => {
  for (const row of assets) {
    const { review, author, submission } = row
    assert.equal(Boolean(review.author_basis), Boolean(author))
    assert.equal(Boolean(review.author_gap), !author)
    for (const field of ['author_next', 'rights_gap', 'rights_next']) assert.ok(review[field].trim())
    if (submission) {
      assert.ok(Number.isInteger(submission.pr))
      assert.equal(typeof submission.dual_license_checked, 'boolean')
    }
    assert.equal(row.capabilities.rights_verified, false)
  }
  assert.equal(get('tidal_shore_crab_baked').submission.pr, 301)
  assert.equal(get('tidal_shore_crab_baked').license, null)
  assert.match(get('boss-sakuga-rigged').review.rights_next, /Tripo/)
})

test('遠距版沿用造型關係，PR 修訂摘要不會取代目前檔案', () => {
  for (const row of assets.filter(a => a.lod)) {
    const [main, low] = row.sources.filter(s => s.glb)
    assert.equal(row.lod.main, main.path)
    assert.equal(row.lod.low, low.path)
    assert.equal(row.lod.retarget_verified, false)
    assert.equal(row.lod.same_joint_layout, Boolean(main.glb.rig_layout && main.glb.rig_layout === low.glb.rig_layout))
    if (row.revision) {
      assert.equal(row.revision.pr, 495)
      assert.equal(row.revision.matches, [main, low].every(s => row.revision.files[s.path] === s.glb.sha256))
    }
  }
  assert.equal(assets.filter(a => a.revision?.pr === 495).length, 3)
})

test('M11 棲地和代理只對照圖鑑，不新增正式資產或採用', () => {
  const { rows, purpose } = registry.floor032_proxies
  assert.equal(purpose, 'spatial_test_only')
  assert.equal(rows.length, 67)
  assert.equal(new Set(rows.flatMap(s => s.habitats)).size, 134)
  assert.equal(rows.filter(s => s.design).length, 66)
  assert.deepEqual(rows.find(s => s.id === '035').related_assets, [get('035').asset_id])
  assert.equal(rows.find(s => s.id === '067').design, null)
  assert.deepEqual(rows.find(s => s.id === '067').related_assets, [])
})

test('第 003 層環境蜘蛛保留一筆造型，鐘響反應不推定戰鬥驗收', () => {
  const spiders = assets.filter(a => a.catalog_id === 'proc_003_spider')
  assert.equal(spiders.length, 1)
  const [spider] = spiders
  assert.equal(spider.submission.pr, 168)
  assert.equal(spider.level, 'L3')
  assert.equal(spider.origin_floor, 3)
  assert.match(spider.sources[1].anchor, /muffled/)
  assert.equal(spider.capabilities.floor_verified, false)
})
