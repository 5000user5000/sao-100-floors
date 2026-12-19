// ai_assisted: true, human_reviewed: false
// node tools/build-atlas.mjs [相片資料夾]。每個主區或山峰可選配一張以 ID 命名的 .png 或 .jpg。
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { build } from './.deps/node_modules/esbuild/lib/main.js'
import { unpack } from './terrain.mjs'
import { prepare } from '../cloudrise/atlas/features.mjs'
import { band, towerFloor } from '../cloudrise/atlas/levels.mjs'

const gallery = process.argv[2] && path.resolve(process.argv[2])
if (gallery) assert(fs.statSync(gallery).isDirectory(), '請指定相片資料夾')
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const dir = 'cloudrise/atlas/',
  out = 'dist/11-cloudrise'
const sources = {}
const hash = (b) => createHash('sha256').update(b).digest('hex')
function read(file) {
  const bytes = fs.readFileSync(file)
  sources[file] = hash(bytes)
  return bytes
}
const json = (file) => JSON.parse(read(file))
const d = {}
for (const key of 'regions civic doorsteps safety habitat-surface habitat-below species arenas supply gather wayfare summits discoveries underways spire'.split(
  ' ',
))
  d[key] = json('cloudrise/records/' + key + '.json')
// 欄位 track 指向共用的實走折線，保留不同路線的起訖與分段秒數。
d.times = json(dir + 'journeys.json')
for (const r of d.times.routes) for (const s of r.segments) s.points = d.times.tracks[s.track]
d.density = json(dir + 'intervals.json')

// 洞橋的模組引用 Three.js。沿用遊戲的本機相依，只計算地形，不啟動繪圖器。
const hook = registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'three')
      return {
        shortCircuit: true,
        url: new URL('./.deps/node_modules/three/build/three.module.js', import.meta.url).href,
      }
    return next(spec, ctx)
  },
})
const { terrain } = await import('../cloudrise/atlas/space.mjs').finally(() => hook.deregister())
const bytes = unpack('height')
read('terrain/height.br')
read('terrain/sha256.json')
const { surface, cave, space, haul } = terrain(bytes, json, d.civic)
const a = prepare({ ...d, space, haul })
// 原型道路以所屬路段判圈，避免斜坡兩端恰好在不同高度帶。無路段的探索線僅接受同層實測折線。
const trips = new Map(d.times.routes.map((r) => [r.id, r.segments]))
for (const v of a.records)
  for (const [i, part] of (v.parts ?? []).entries()) {
    if (part.layer !== 'tower') continue
    if (v.group === 'journey') {
      const edges = trips.get(v.id)[i].edges
      assert.equal(edges.length, 1, v.uid)
      part.id = edges[0].replace(/^-/, '')
    }
    if (part.id) {
      const road = a.lines.find((l) => l.id === part.id && l.layer === 'tower')
      assert(road, v.uid)
      part.level = towerFloor(part.id)
      assert.equal(part.level, road.level, v.uid)
    } else {
      assert.equal(v.group, 'discovery', v.uid)
      part.level = v.level
    }
    if (v.group === 'journey' || v.group === 'discovery') {
      assert(
        part.points.length &&
          part.points.every((p) => Number.isFinite(p[1]) && band(p[1]) === part.level),
        v.uid,
      )
    }
    assert(Number.isInteger(part.level) && part.level >= 0 && part.level <= 5, v.uid)
  }
const photos = {}
if (gallery)
  for (const v of a.records) {
    if (!v.photo) continue
    assert(/^[a-zA-Z0-9_-]+$/.test(v.photo))
    for (const ext of ['png', 'jpg']) {
      const name = v.photo + '.' + ext,
        file = path.join(gallery, name)
      if (!fs.existsSync(file)) continue
      const image = fs.readFileSync(file)
      const signature = ext === 'png' ? '89504e470d0a1a0a' : 'ffd8ff'
      assert(
        image.subarray(0, signature.length / 2).toString('hex') === signature,
        '相片格式不符 ' + name,
      )
      photos[v.photo] =
        'data:image/' + (ext === 'png' ? 'png' : 'jpeg') + ';base64,' + image.toString('base64')
      sources['photos/' + name] = hash(image)
      break
    }
  }
const counts = Object.fromEntries(
  Object.entries(Object.groupBy(a.records, (v) => v.group)).map(([k, v]) => [k, v.length]),
)
assert.deepEqual(counts, {
  region: 19,
  sub: 118,
  node: 44,
  road: 325,
  place: 790,
  protect: 14,
  stop: 4,
  elite: 15,
  slot: 430,
  arena: 106,
  gather: 24,
  wayfare: 16,
  journey: 15,
  peak: 85,
  discovery: 34,
  density: 12,
  under: 47,
  history: 4,
  spire: 27,
})
assert.deepEqual(
  [a.records.length, a.lines.length, surface.count, cave.count],
  [2129, 354, 2336984, 443051],
)
const js = await build({
  entryPoints: [dir + 'main.mjs'],
  bundle: true,
  minify: true,
  metafile: true,
  format: 'iife',
  charset: 'utf8',
  write: false,
  target: 'es2022',
})
for (const file of [
  ...Object.keys(js.metafile.inputs),
  'tools/build-atlas.mjs',
  'tools/terrain.mjs',
  dir + 'space.mjs',
  dir + 'features.mjs',
  dir + 'town.mjs',
  'src/caves/grid.mjs',
  'src/caves/shell.mjs',
  'src/caves/bridge.mjs',
  'src/caves/plan.mjs',
  'src/roads/align.mjs',
  'src/tower/profile.mjs',
  'terrain/height.mjs',
  'cloudrise/src/transit/haul-line.mjs',
])
  read(file)
const tpl = read(dir + 'page.html')
  .toString()
  .replace('/* CSS */', () => read(dir + 'style.css').toString())
const meta = {
  ai_assisted: true,
  human_reviewed: false,
  version: '11-cloudrise',
  counts,
  images: Object.keys(photos).length,
  sources,
}
const html = tpl
  .replace('<!-- DATA -->', () =>
    JSON.stringify({ ...a, surface, cave, meta, photos }).replaceAll('<', '\\u003c'),
  )
  .replace('/* JS */', () => js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'))
assert(!html.includes('/Users/'))
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(out + '/atlas.html', html)
console.log(
  out + '/atlas.html',
  Buffer.byteLength(html),
  hash(html),
  a.records.length + ' 筆',
  meta.images + ' 張相片',
)
