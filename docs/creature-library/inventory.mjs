// ai_assisted: true · human_reviewed: false
import { readFileSync, accessSync } from 'node:fs'
import { procedural } from './procedural.mjs'
import { createHash } from 'node:crypto'

const file = path => new URL('../' + path, import.meta.url)
const read = path => readFileSync(file(path))

function stripDocs(path) {
  if (typeof path !== 'string' || !path.startsWith('docs/')) throw Error('預期 docs/ 相對路徑：' + path)
  return path.slice(5)
}

// Read only the model container. Runtime behaviour and approval cannot be inferred from it.
function inspect(path) {
  const bytes = read(path)
  if (bytes.length < 20 || bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length || bytes.toString('ascii', 16, 20) !== 'JSON')
    throw Error('無效的 GLB：' + path)
  const chunkLength = bytes.readUInt32LE(12)
  if (chunkLength % 4 || 20 + chunkLength > bytes.length) throw Error('無效的 GLB JSON 區塊：' + path)
  const gltf = JSON.parse(bytes.subarray(20, 20 + chunkLength))
  if (!gltf.meshes?.some(mesh => mesh.primitives.length)) throw Error('缺少網格：' + path)
  return {
    path,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    joints: new Set(gltf.skins?.flatMap(s => s.joints)).size,
    clips: (gltf.animations || []).map((clip, i) => clip.name || '#' + (i + 1)),
  }
}

const demo = (floor, name, asset, license, source, note) => ({
  id: asset.split('/').pop().replace('.glb', ''), name, ranges: [floor], license, note,
  source: 'demos/floor-' + floor + '/' + source,
  ...inspect('demos/floor-' + floor + '/' + asset),
})

export function inventory() {
  const manifest = JSON.parse(read('shared/models/manifest.json'))
  const models = manifest.models.filter(m => m.category === 'monsters').map(m => ({
    id: m.id, name: m.name_zh.split('（')[0], aliases: [m.name_zh, m.name_en],
    ranges: m.floors_usable, license: m.license, source: 'shared/models/README.md',
    preview: stripDocs(m.preview_path),
    ...(['monster_goblin', 'monster_lockguard', 'monster_perch'].includes(m.id) && { revision: 495 }),
    ...inspect(stripDocs(m.path)),
    ...(m.low_detail_path && { low: inspect(stripDocs(m.low_detail_path)) }),
  }))
  models.push(
    demo('001', '狗頭人領主・伊爾方', 'models/boss_illfang.glb', 'CC BY-SA 4.0', 'models/README.md', '守層 Boss'),
    demo('001', '廢墟狗頭人哨兵', 'models/minion_kobold_sentinel.glb', 'CC BY-SA 4.0', 'models/README.md', '隨從'),
    demo('010', '一文字', 'models/vinish-sword-master.glb', 'vinish.dev · CC BY 4.0', 'models/vinish-CREDITS.txt', 'Boss · Sword Master'),
    demo('015', '潮間帶岸蟹', 'assets/models/tidal_shore_crab_baked.glb', '待核對', 'world-ecology.js', '場景程式控制橫移'),
    demo('028', '黑岩狼王・朔牙', 'models/boss-sakuga-rigged.glb', 'Tripo 授權待確認', 'models/CREDITS.txt', '由 wolf-rig.js 驅動動作'),
  )
  // assets/models/manifest.yaml also declares this minion for floors 002–010.
  models.find(m => m.id === 'minion_kobold_sentinel').ranges = ['001', '002-010']
  for (const m of models) {
    if (!/^[a-z0-9_-]+$/.test(m.id)) throw Error(m.id)
    accessSync(file(m.source))
    if (m.preview) accessSync(file(m.preview))
  }
  models.push(...procedural())
  if (new Set(models.map(m => m.id)).size !== models.length) throw Error('模型 ID 重複')
  return models
}
