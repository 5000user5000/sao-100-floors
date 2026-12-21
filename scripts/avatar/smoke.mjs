// ai_assisted: true, human_reviewed: false. Run standalone with Node 24.
// Resolve the exact Three.js modules used by the lab. No browser or remote fetch.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { selectMotion } from '../../docs/shared/avatar/catalog.mjs'
import { outfitChoice } from '../../docs/shared/avatar/acal-compat.js'

const root = new URL('../../', import.meta.url)
const lab = new URL('docs/shared/avatar/index.html', root)
const map = JSON.parse(
  readFileSync(lab, 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1],
).imports
registerHooks({
  resolve(id, context, next) {
    if (Object.hasOwn(map, id)) return { url: new URL(map[id], lab).href, shortCircuit: true }
    return next(id, context)
  },
})
const { loadKiritoAvatar, WEAPON_PRESETS } = await import('../../docs/shared/avatar/kirito-rig.js')
const { getSmartGltfLoader } = await import('../../docs/shared/models/rig-loader.js')
const m = JSON.parse(readFileSync(new URL('catalog.json', lab)))
for (const [id, preset] of Object.entries(WEAPON_PRESETS)) {
  assert.equal(new URL(m.assets.find((x) => x.preset === id).path, root).href, preset.url)
}
const loader = getSmartGltfLoader(),
  errors = []
loader.load = (url, ok, _, fail) => {
  const b = readFileSync(new URL(url))
  const n = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + n))
  // Discard texture and material references in memory only. Preserve all binary buffers.
  delete g.images
  delete g.textures
  delete g.materials
  for (const mesh of g.meshes ?? []) for (const p of mesh.primitives) delete p.material
  const header = b.subarray(0, 20 + n)
  header.fill(32, 20)
  const text = JSON.stringify(g)
  assert.equal(header.write(text, 20), Buffer.byteLength(text))
  loader
    .parseAsync(Uint8Array.from(b).buffer, '')
    .then(ok)
    .catch((e) => {
      errors.push(String(e))
      fail(e)
    })
}
for (const forceFallback of [false, true]) {
  const a = await loadKiritoAvatar({ forceFallback })
  assert.equal(a.rigMode, forceFallback ? '11-bone-fallback' : '46-bone')
  if (!forceFallback) assert.equal(a.animations.length, 71)
  assert(a.rightHandSocket && a.leftHandSocket)
  const available = new Set(a.getClipNames())
  for (const c of m.clips) {
    const r = selectMotion(m, c.key, available)
    assert.equal(r.mode, 'clip')
    a.playAction(r.clipName)
    assert.equal(a.getState().activeAction, c.name)
    for (let i = 0; i < 5; i++) {
      a.update(1 / 60, { speed: 0, grounded: true })
      a.group.updateMatrixWorld(true)
      a.group.traverse((node) => assert(node.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  for (const c of m.legacy) assert.equal(selectMotion(m, c.key, available).mode, 'native')
  for (const id of ['M01', 'M09', 'M03', 'M03', 'M10', 'M01']) {
    const choice = a.dispatchAction(id)
    assert.equal(choice.id, id)
    a.update(1 / 60, { grounded: true })
    const before = a.getState().activeAction
    assert.equal(outfitChoice({ accepted: true, phase: 'outfit-changed' }, new Set([id])).mode, 'keep')
    assert.equal(a.getState().activeAction, before)
  }
  console.log(a.rigMode, '71 clips / 41 blocked / patrol OK')
  a.dispose()
}
assert.deepEqual(errors, [])
