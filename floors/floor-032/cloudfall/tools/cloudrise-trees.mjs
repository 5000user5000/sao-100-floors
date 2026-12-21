// AI 協作，未人工審閱。建置時以 Three.js 的 Basis 轉碼器處理 tevy v1 模型。
// node tools/cloudrise-trees.mjs [--offline [素材目錄]]，重現 M11 使用 Node 24.21.0。
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const manifest = JSON.parse(readFileSync(new URL('../cloudrise/trees.json', import.meta.url)))
const cache = new URL('./.deps/tevy/', import.meta.url)
const offline = process.argv[2] === '--offline'
const sourceDir = process.argv[3]
if (process.argv.length > (offline ? 4 : 2) || sourceDir === '') {
  throw Error('Usage: node tools/cloudrise-trees.mjs [--offline [source-directory]]')
}
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

// Three.js 的 package 是 ESM，內附轉碼器卻使用 CommonJS。僅在載入這一個檔案時指定格式。
function loadBasis() {
  const dir = new URL('./.deps/node_modules/three/examples/jsm/libs/basis/', import.meta.url)
  const script = new URL('basis_transcoder.js', dir)
  const hook = registerHooks({
    load(url, context, next) {
      return next(url, url === script.href ? { ...context, format: 'commonjs' } : context)
    },
  })
  try {
    return createRequire(dir)('./basis_transcoder.js')()
  } finally {
    hook.deregister()
  }
}

function verifiedFile(path, { bytes, sha256 }) {
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat?.isFile() || stat.size !== bytes) return
  const data = readFileSync(path)
  if (hash(data) === sha256) return data
}

function save(path, data) {
  mkdirSync(cache, { recursive: true })
  const temp = new URL(randomUUID() + '.tmp', cache)
  writeFileSync(temp, data, { flag: 'wx' })
  renameSync(temp, path)
}

async function modelBytes(slug, file) {
  const { lod, url, bytes, sha256 } = file
  assert.match(slug, /^(cherry-blossom-tree|sugar-maple|norway-spruce)$/)
  assert([0, 1, 2].includes(lod))
  assert.equal(url, 'https://tevy.dev/models/' + slug + '/v1/lod' + lod + '.glb')
  assert(Number.isSafeInteger(bytes) && bytes > 0 && bytes <= 4 * 1024 * 1024)
  if (offline) {
    const path = join(sourceDir, slug, 'lod' + lod + '.glb')
    const local = verifiedFile(path, file)
    if (!local) throw Error('Missing or invalid GLB: ' + path)
    return local
  }

  console.log('Downloading', url)
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
    headers: { 'Accept-Encoding': 'identity' },
  })
  assert.equal(response.status, 200, 'HTTP ' + response.status + ' for ' + url)
  const data = Buffer.alloc(bytes)
  let offset = 0
  for await (const chunk of response.body) {
    assert(offset + chunk.length <= bytes, 'Oversized GLB: ' + url)
    data.set(chunk, offset)
    offset += chunk.length
  }
  assert.equal(offset, bytes, 'Truncated GLB: ' + url)
  assert.equal(hash(data), sha256, 'Wrong GLB checksum: ' + url)
  return data
}

function pngTexture(source, basis, PNG) {
  const file = new basis.KTX2File(new Uint8Array(source))
  try {
    assert(file.isValid() && file.startTranscoding())
    const rgba32 = 13
    const data = Buffer.alloc(file.getImageTranscodedSizeInBytes(0, 0, 0, rgba32))
    assert(file.transcodeImage(data, 0, 0, 0, rgba32, 0, -1, -1))
    return PNG.sync.write(
      { width: file.getWidth(), height: file.getHeight(), data },
      { deflateLevel: 3 },
    )
  } finally {
    file.close()
    file.delete()
  }
}

// 僅處理清單內通過雜湊核對的 GLB。保留原幾何、節點和材質，貼圖改成內嵌 PNG。
function transcode(bytes, basis, PNG) {
  const length = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.subarray(20, 20 + length))
  const bin = bytes.subarray(length + 28)
  // 糖楓提供夏、秋兩組葉片，場景只顯示秋葉。
  if (gltf.nodes.some((node) => node.name.startsWith('leaves_autumn'))) {
    for (const scene of gltf.scenes) {
      scene.nodes = scene.nodes.filter((i) => !/^leaves(_lod\d)?$/.test(gltf.nodes[i].name))
    }
  }
  for (const image of gltf.images) {
    const view = gltf.bufferViews[image.bufferView]
    assert.equal(view.buffer, 0)
    const start = view.byteOffset ?? 0
    const source = bin.subarray(start, start + view.byteLength)
    image.mimeType = 'image/png'
    image.uri = 'data:image/png;base64,' + pngTexture(source, basis, PNG).toString('base64')
    delete image.bufferView
    source.fill(0)
  }
  for (const texture of gltf.textures) {
    texture.source = texture.extensions.KHR_texture_basisu.source
    delete texture.extensions
  }
  for (const key of ['extensionsRequired', 'extensionsUsed']) {
    gltf[key] = gltf[key].filter((name) => name !== 'KHR_texture_basisu')
  }
  gltf.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64')
  const packed = gzipSync(JSON.stringify(gltf), { level: 2 })
  // gzip 第十個位元組由建置平台決定。固定為原版的 OS 值，讓同一包能跨平台核對。
  packed[9] = 0x13
  return packed.toString('base64')
}

async function buildPack() {
  const { PNG } = await import('./.deps/node_modules/pngjs/lib/png.js')
  const basis = await loadBasis()
  basis.initializeBasis()
  const trees = {}
  for (const model of manifest.models) {
    const files = {}
    for (const file of model.files) {
      files[file.lod] = transcode(await modelBytes(model.slug, file), basis, PNG)
    }
    trees[model.slug] = { height: model.height, files }
  }
  const json = JSON.stringify({ ai_assisted: true, human_reviewed: false, trees }) + '\n'
  assert.equal(hash(json), manifest.pack.sha256, 'Tree pack mismatch. Use Node 24.21.0.')
  assert.equal(Buffer.byteLength(json), manifest.pack.bytes)
  return json
}

// 只快取完整的樹包。明確指定素材目錄時，即使快取有效也要重新驗證並轉碼。
assert.equal(manifest.license, 'CC0-1.0')
const dest = new URL('tevy-png-v2.json', cache)
const valid = Boolean(verifiedFile(dest, manifest.pack))
if (offline && !sourceDir && !valid) throw Error('Missing or invalid cached tevy-png-v2.json')
if (sourceDir || !valid) {
  const json = await buildPack()
  if (!valid) save(dest, json)
}
console.log('tevy-png-v2.json', manifest.pack.bytes, 'bytes, SHA-256', manifest.pack.sha256)
