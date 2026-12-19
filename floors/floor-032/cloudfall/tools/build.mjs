// AI 協助 · 建置離線版與網站版，無玩家或伺服器資料。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { brotliDecompressSync, gzipSync } from 'node:zlib'
import { build } from './.deps/node_modules/esbuild/lib/main.js'
import { unpack } from './terrain.mjs'
const base = fileURLToPath(new URL('..', import.meta.url))
process.chdir(base)
const pages = process.argv[2] === '--pages'
const mobile = pages || process.argv[2] === '--mobile'
const cloudrise = mobile || process.argv[2] === '--cloudrise'
if (process.argv.length > (cloudrise ? 3 : 2))
  throw Error('node tools/build.mjs [--cloudrise|--mobile|--pages]')
const src = cloudrise ? 'cloudrise/src' : 'src'
const tag = cloudrise ? '11-cloudrise' : '11-cloudfall',
  stage = 11
const out = pages ? 'dist/pages' : mobile ? 'dist/mobile' : 'dist/' + tag,
  hash = (b) => createHash('sha256').update(b).digest('hex')

const read = (f) => fs.readFileSync(f),
  fingerprints = {}
const record = (name, b) => {
  fingerprints[name] = { sha256: hash(b), size: b.length }
  return b
}
// 重用快取時也要驗證樹包。建置遊戲本身不連線或自動下載檔案。
if (cloudrise) {
  const source = 'cloudrise/trees.json'
  const { pack } = JSON.parse(record(source, read(source)))
  const file = 'tools/.deps/tevy/tevy-png-v2.json'
  if (
    !fs.existsSync(file) ||
    fs.statSync(file).size !== pack.bytes ||
    hash(read(file)) !== pack.sha256
  )
    throw Error('樹木素材缺漏或驗證失敗，請先執行 node tools/cloudrise-trees.mjs')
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
if (cloudrise)
  entry.push(
    'sanctuary',
    'canopy',
    'population',
    'wildlife',
    'fieldguide',
    'silk',
    'arena',
    'gather',
    'wayfare',
    'neighborhood',
    'exploration',
    'underways',
    'spire',
  )
const { collectMarketAssets } = await import('../market/assets.mjs')
const packed = await collectMarketAssets()
for (const [key, value] of Object.entries(packed))
  record('asset/' + key, Buffer.from(value, 'base64'))
assets['market.json'] = gzipSync(JSON.stringify(packed)).toString('base64')
// 手機 HTTP 版將大檔分開快取。高度沿用原始無損差值編碼。
const files = {}
function publish(key, bytes) {
  const name = key + '-' + hash(bytes).slice(0, 20) + (pages ? '.bin' : '.gz')
  files[name] = bytes
  return { url: './' + name, size: bytes.length }
}
if (mobile) {
  assets['height.bin'] = publish('height', gzipSync(brotliDecompressSync(read('terrain/height.br'))))
  assets['market.json'] = pages ? { shared: Object.keys(packed) } : publish('market', Buffer.from(assets['market.json'], 'base64'))
}
const plugins = [
  {
    name: 'world',
    setup(b) {
      // 共用場景也會引用有 M11 版本的子模組，例如晨市立面與洞壁材質。
      if (mobile) {
        b.onLoad({ filter: /tevy-png-v2\.json$/ }, async ({ path }) => {
          const data = pages ? (await import('./pages-assets.mjs')).pagesTrees(read(path)) : read(path)
          const ref = publish('trees', gzipSync(data))
          return { loader: 'json', contents: JSON.stringify(ref) }
        })
      }
      if (cloudrise) {
        b.onResolve(
          { filter: /^\..*\.mjs$/ },
          ({ resolveDir, path: request }) => {
            const relative = path.relative(
              base,
              path.resolve(resolveDir, request),
            )
            if (!/^(src|market)[/\\]/.test(relative)) return
            const override = path.resolve('cloudrise', relative)
            if (fs.existsSync(override)) return { path: override }
          },
        )
      }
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
  entryPoints: [src + '/main.mjs'],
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
  define: { __PAGES__: String(pages), __MOBILE__: String(mobile), __STAGE__: String(stage), __BUILD__: JSON.stringify(tag) },
})
for (const f of Object.keys(result.metafile.inputs))
  if (fs.existsSync(f)) record(f, read(f))
const source = (name) => record(name, read(name)).toString()
const html = source(src + '/shell.html')
  .replace('<!--APP_MANIFEST-->', pages ? '<link rel="manifest" href="./game.webmanifest">' : '')
  .replace('connect-src data:', mobile ? "connect-src 'self' data:" : 'connect-src data:')
  .replace(
    '/*STYLES*/',
    () =>
      source('src/ui.css') + (cloudrise ? '\n' + source(src + '/ui.css') + '\n' + source('../../../docs/shared/aincrad-hud/hud.css') + '\n' + source(src + '/touch.css') : ''),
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
for (const [name, data] of Object.entries(files)) fs.writeFileSync(out + '/' + name, data)
if (mobile && !pages) fs.writeFileSync(out + '/index.html.gz', gzipSync(bytes))
fs.writeFileSync(out + '/index.html', bytes)
const manifest = {
  ai_assisted: true,
  human_reviewed: !cloudrise,
  ...(!cloudrise && { reviewed_revision: '8611442' }),
  tag,
  stage,
  entry,
  sha256: hash(bytes),
  size: bytes.length,
  files: fingerprints,
  ...(mobile && { assets: Object.keys(files) }),
}
fs.writeFileSync(out + '/manifest.json', JSON.stringify(manifest, null, 2))
console.log(out, manifest.size, manifest.sha256)
