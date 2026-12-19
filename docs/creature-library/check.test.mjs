// ai_assisted: true · human_reviewed: false
// Offline checks. Run from any working directory with Node 22+.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inventory } from './inventory.mjs'
import { modelRows, siteTitles, articles, filter, floorNames, matchFloors, shelves } from './catalog/data.mjs'
import { card, detail } from './catalog/cards.mjs'
import { FPS, Senses, frames } from './kit/senses.mjs'
import {
  version,
  reference,
  modelHash,
  floors,
  settings,
  placement,
  readPlacement,
  encode,
  fromHash,
  short,
  intervals,
} from './kit/config.mjs'
import { archive, sha, template, verify, fileLimit, sources } from './trial/packet.mjs'
import { recipe } from './trial/recipe.mjs'

const read = name => readFileSync(new URL(name, import.meta.url))
const text = name => read(name).toString('utf8').replaceAll('\r\n', '\n')
const kit = name => new Uint8Array(read('kit/' + name))
const index = JSON.parse(text('catalog/entries.json'))
const draft = text('catalog/monsters.md')
const rows = articles(draft, index)
const titles = floorNames(text('../../floors/INDEX.md'))
test('發布資料與樓層原稿同步，若有變更請執行 node docs/creature-library/sync.mjs', () => {
  assert.deepEqual(JSON.parse(text('catalog/models.json')), inventory())
  assert.ok(draft === text('../../floors/floor-032/monsters.md'))
})

const hare = rows.find(row => row.ref === reference)
const { files } = await template(undefined, kit)
const zip = floor => archive(files, settings(floor))

test('001–100 可依名稱、全形數字或層數查詢', () => {
  assert.equal(titles.size, 100)
  assert.equal(matchFloors(titles, '第３２層')[0], '032')
  assert.equal(matchFloors(titles, '１')[0], '001')
  assert.deepEqual(matchFloors(titles, '藏風谷'), ['032'])
  assert.deepEqual(matchFloors(titles, '101'), [])
})
test('66 份原稿包括一筆開發中，不列守層者、正式可用或試接樓層', () => {
  const all = shelves(rows)
  assert.equal(all.library.length, 0)
  assert.deepEqual(
    all.working.map(r => r.id),
    ['035']
  )
  assert.equal(hare.name, '芽角兔')
  assert.equal(rows.length, 66)
  assert.equal(new Set(rows.map(r => r.id)).size, 66)
  assert.ok(rows.every(r => Number(r.id) >= 1 && Number(r.id) <= 66 && Object.keys(r.facts).length === 4))
  for (const floor of titles.keys()) assert.equal(filter(rows, { floor }).length, floor === '032' ? 66 : 0)
})
test('圖鑑編號錯置、重複作品或未核定的上架狀態會被擋下', () => {
  assert.throws(() => articles(draft.replace('035　芽角兔', '035　異名'), index))
  assert.throws(() => articles(draft, { ...index, entries: [...index.entries, index.entries[0]] }))
  assert.throws(() => articles(draft, { ...index, entries: [{ ...hare, status: 'ready' }] }))
})
test('優先顯示同名物種，再列出相關物種，可同時查收益、骨架和棲地', () => {
  const result = filter(rows, { q: '芽角兔' })
  assert.ok(result.length > 1)
  assert.equal(result[0], hare)
  assert.deepEqual(filter(rows, { q: '螢溪 柔皮', filters: { zone: '深林', rig: '小獸骨架' } }), [hare])
  assert.deepEqual(filter(rows, { q: '０３５ 芽角兔' }), [hare])
  assert.equal(filter(rows, { q: '芽角兔', floor: '034' }).length, 0)
})
test('交接單與原稿一律顯示為文字', () => {
  const injected = '</textarea><img src=x onerror=alert(1)>'
  const html = detail({ ...hare, behavior: injected }, new Set(), injected)
  assert.ok(!html.includes('<img'))
  assert.ok(html.includes('&lt;/textarea&gt;'))
})
test('封面與八張圖版都是 500 KB 以內的 WebP', () => {
  for (const name of ['ridge', ...Array.from({ length: 8 }, (_, i) => 'plate-' + (i + 1))]) {
    const data = read('art/' + name + '.webp')
    assert.ok(data.length < 500000)
    assert.equal(data.toString('ascii', 8, 12), 'WEBP')
  }
})
test('單一內嵌模型的指紋、大小、骨架、材質和七段動作長度一致', async () => {
  const bytes = read('kit/bud-hare.glb')
  assert.equal(await sha(bytes), modelHash)
  assert.ok(bytes.length < 3000000)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.ok(gltf.buffers.every(b => !b.uri))
  assert.ok(gltf.images.length === 3 && gltf.images.every(i => !i.uri && i.mimeType === 'image/webp'))
  assert.deepEqual(
    gltf.skins.map(s => s.joints.length),
    [29, 29]
  )
  const metadata = gltf.nodes.find(n => n.name === 'Rabbit035').extras
  assert.equal(metadata.version, version)
  assert.equal(metadata.human_reviewed, false)
  assert.deepEqual(gltf.animations.map(a => a.name).sort(), Object.keys(frames).sort())
  for (const clip of gltf.animations) {
    assert.equal(clip.channels.length, 87)
    const duration = Math.max(...clip.samplers.map(s => gltf.accessors[s.input].max[0]))
    assert.ok(Math.abs(duration - (frames[clip.name] - 1) / FPS) < 1e-5)
  }
})
test('警戒、跳離、空中不可打斷，遠離後恢復', () => {
  const brain = new Senses()
  brain.advance(3)
  assert.equal(brain.clip, 'listen')
  brain.advance(1)
  for (let i = 1; i < frames.escape; i++) {
    brain.advance(6)
    assert.equal(brain.clip, 'escape')
  }
  brain.advance(6)
  assert.equal(brain.state, 'recover')
  for (let i = 0; i < 2 * FPS; i++) brain.advance(6)
  assert.equal(brain.state, 'calm')
})
test('前方受阻、通道不足或持續貼近不會連跳', () => {
  for (const conditions of [
    [false, true],
    [true, false],
  ]) {
    const b = new Senses()
    b.advance(1, ...conditions)
    assert.notEqual(b.state, 'escape')
  }
  const b = new Senses()
  for (let i = 0; i <= frames.escape; i++) b.advance(1)
  assert.equal(b.state, 'alert')
  b.advance(3)
  b.advance(1)
  assert.equal(b.state, 'escape')
})
test('兩個場景共 60 組設定可往返連結、JSON 和 ZIP', async () => {
  let total = 0
  for (const floor of Object.keys(floors))
    for (const site of [0, 1])
      for (const count of [1, 2, 3])
        for (const respawn of intervals) {
          const s = settings(floor, { count, site, respawn })
          const expected = placement(s)
          assert.deepEqual(fromHash(short(s), floor), s)
          assert.deepEqual(readPlacement(encode(expected), floor), expected)
          const imported = await verify(archive(files, s), floor, kit)
          assert.deepEqual(imported.item, expected)
          assert.equal(await sha(imported.model), modelHash)
          total++
        }
  assert.equal(total, 60)
})
test('拒絕跨樓層、重複鍵、未支援的落點、數量、秒數與偽造核可', async () => {
  const s = settings('032'),
    item = placement(s)
  for (const value of [{ site: -1 }, { site: 2 }, { count: '1' }, { count: 4 }, { respawn: 1 }])
    assert.throws(() => settings('032', value))
  assert.throws(() => settings('__proto__'))
  assert.throws(() => fromHash(short(s) + '&count=3'))
  assert.throws(() => fromHash(short(s), '034'))
  assert.throws(() => readPlacement(encode(item).replace('{', '{"count":1,'), '032'))
  for (const change of [
    { version: 'next' },
    { sha256: '' },
    { adopted: true },
    { human_reviewed: true },
    { position: { x: 1 } },
  ])
    assert.throws(() => readPlacement(encode({ ...item, ...change }), '032'))
  await assert.rejects(verify(zip('032'), '034', kit), /其他樓層/)
})
test('截斷、多餘內容、過大或竄改過的 ZIP 無法匯入', async () => {
  const original = zip('034')
  for (const pos of [0, 18, 34, 111, files['bud-hare.glb'].length + 128, original.length - 1]) {
    const copy = original.slice()
    copy[pos] ^= 1
    await assert.rejects(verify(copy, '034', kit))
  }
  for (const bad of [
    original.slice(0, -1),
    new Uint8Array(fileLimit + 1),
    new Uint8Array(original.length + 1),
  ]) {
    if (bad.length === original.length + 1) bad.set(original)
    await assert.rejects(verify(bad, '034', kit))
  }
})
test('兩層 ZIP 共用全部來源，只更換末筆放置設定和 ZIP 目錄', () => {
  assert.deepEqual(Object.keys(files), ['bud-hare.glb', ...sources])
  const length = Object.entries(files).reduce((n, [k, v]) => n + 30 + k.length + v.length, 0)
  assert.deepEqual(zip('032').slice(0, length), zip('034').slice(0, length))
})
test('兩個實際入口仍可唯一定位試接步驟與引擎版本', () => {
  for (const [floor, spec] of Object.entries(floors)) {
    const folder = '../demos/floor-' + floor + '/'
    const r = recipe(floor)
    const main = text(folder + r.entry)
    for (const marker of [r.tick, r.start]) assert.equal(main.split(marker).length, 2, marker)
    assert.ok(text(folder + 'index.html').includes('three@0.' + spec.engine + '.0/'))
  }
})

test('官網樓名支援前綴和缺層檢查', () => {
  const data = JSON.parse(text('../floors-data.json'))
  const names = siteTitles(data)
  assert.equal(names.size, 100)
  assert.equal(names.get('077'), titles.get('077'))
  assert.throws(() => siteTitles(data.slice(1)))
})

test('模型按主檔分類，遠距版不重複列，來源樓層範圍不代表正式採用', () => {
  const models = modelRows(inventory())
  const all = shelves([...rows, ...models])
  assert.equal(all.working.length, models.length + 1)
  assert.equal(all.guide.length, 66)
  assert.deepEqual(all.library, [])
  assert.ok(!models.some(m => m.id.endsWith('_low')))
  const [wolf] = filter(models, { q: '蘆影狼', filters: { stage: '內建動作' } })
  assert.ok(wolf.model.low)
  assert.ok(wolf.floors.includes('075') && !wolf.floors.includes('076'))
  assert.equal(filter(models, { q: '裂帆鱸', floor: '032' }).length, 0)
  assert.equal(filter(models, { q: '裂帆鱸', floor: '024' }).length, 1)
  assert.equal(filter(models, { q: '朔牙' })[0].stage, '已有骨架')
  assert.equal(filter(models, { q: '狂暴野豬' })[0].stage, '已有模型')
})

test('程式來源可定位，沒有 GLB 下載或跨層認證，變體與替身合併搜尋', () => {
  const models = modelRows(inventory())
  const scripts = filter(models, { filters: { format: '樓層程式' } })
  assert.ok(scripts.length > 0)
  for (const row of scripts) {
    assert.deepEqual(row.floors, [row.id.split('_')[1]])
    assert.equal(row.status, 'working')
    assert.equal(row.model.sources.length, 2)
    const html = card(row, new Set([row.id]), true)
    assert.match(html, /aria-pressed="true"/)
    assert.doesNotMatch(html, /\.glb|import\.html|preview\.html|undefined/)
    for (const { path, line, anchor } of row.model.sources) {
      assert.ok(path.startsWith('demos/floor-' + row.floors[0] + '/'))
      assert.ok(text('../' + path).split('\n')[line - 1].includes(anchor))
      assert.ok(html.includes(path + '#L' + line))
    }
  }
  const query = q => filter(scripts, { q }).map(r => r.id)
  assert.deepEqual(query('血狼首領'), ['proc_028_pack'])
  assert.deepEqual(query('雪原狼王'), query('雪原白狼'))
  assert.deepEqual(query('雨針松鼠'), ['proc_030_figure'])
  assert.equal(filter(scripts, { floor: '030', filters: { stage: '共用替身' } }).length, 1)
  assert.equal(filter(scripts, { floor: '032', q: '血狼' }).length, 0)
  assert.equal(filter(models, { filters: { format: '共用 GLB' } }).some(r => r.model.sources), false)
})
