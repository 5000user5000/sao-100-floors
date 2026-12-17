// AI 協助 · 僅產生本機離線版本，無玩家或伺服器資料。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { build } from './.deps/node_modules/esbuild/lib/main.js'
import { unpack } from './terrain.mjs'
const base = fileURLToPath(new URL('..', import.meta.url))
process.chdir(base)
const tag = '11-cloudfall',
  stage = 11
const out = 'dist/' + tag,
  hash = (b) => createHash('sha256').update(b).digest('hex')

const read = (f) => fs.readFileSync(f),
  fingerprints = {}
const record = (name, b) => {
  fingerprints[name] = { sha256: hash(b), size: b.length }
  return b
}
const entities = [
  'atlas/atlas.json',
  'terrain/height.bin',
  'terrain/land.bin',
  'terrain/roads.json',
  'terrain/water.json',
]
const assets = {}
for (const name of entities) {
  const data = name.endsWith('.bin')
    ? unpack(path.basename(name, '.bin'))
    : read(name)
  record(name, data)
  if (name.endsWith('.json')) JSON.parse(data)
  assets[path.basename(name)] = gzipSync(data, { level: 7 }).toString('base64')
}
const entry = [
  'relief',
  'skyline',
  'play',
  'water',
  'roads',
  'transit',
  'signs',
  'city',
  'civic',
  'villages',
  'forest',
  'caves',
  'understory',
  'tower',
  'finish',
  'ascent',
]
const { collectMarketAssets } = await import('../market/assets.mjs')
const packed = await collectMarketAssets()
for (const [key, value] of Object.entries(packed))
  record('asset/' + key, Buffer.from(value, 'base64'))
assets['market.json'] = gzipSync(JSON.stringify(packed)).toString('base64')
const plugins = [
  {
    name: 'world',
    setup(b) {
      b.onResolve({ filter: /^virtual:scenes$/ }, () => ({
        path: 'scenes',
        namespace: 'world',
      }))
      b.onLoad({ filter: /.*/, namespace: 'world' }, () => ({
        resolveDir: base,
        contents:
          entry
            .map(
              (m) =>
                'import {install as ' + m + '} from "./src/' + m + '.mjs";',
            )
            .join('\n') +
          '\nexport const modules={' +
          entry.join(',') +
          '};',
      }))
    },
  },
]
const modules = path.resolve('tools/.deps/node_modules')
const result = await build({
  entryPoints: ['src/main.mjs'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  charset: 'utf8',
  metafile: true,
  write: false,
  nodePaths: [modules],
  alias: { three: modules + '/three' },
  plugins,
  define: { __STAGE__: String(stage), __BUILD__: JSON.stringify(tag) },
})
for (const f of Object.keys(result.metafile.inputs))
  if (fs.existsSync(f)) record(f, read(f))
const html = record('src/shell.html', read('src/shell.html'))
  .toString()
  .replace('/*STYLES*/', () =>
    record('src/ui.css', read('src/ui.css')).toString(),
  )
  .replace(
    '<!--BUNDLE-->',
    () =>
      '<script type="application/json" id="pack">' +
      JSON.stringify(assets) +
      '</script>\n<script>' +
      result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
      '<\/script>',
  )
const bytes = Buffer.from(html)
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(out + '/index.html', bytes)
const manifest = {
  ai_assisted: true,
  human_reviewed: true,
  reviewed_revision: '8611442',
  tag,
  stage,
  entry,
  sha256: hash(bytes),
  size: bytes.length,
  files: fingerprints,
}
fs.writeFileSync(out + '/manifest.json', JSON.stringify(manifest, null, 2))
console.log(out, manifest.size, manifest.sha256)
