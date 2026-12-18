import { gate034 } from '../kit/terrain.mjs'
// ai_assisted: true · human_reviewed: false
import * as T from 'three'
import { buildTown, FENCE_R } from '../../../../docs/demos/floor-034/town.js'
import { createEcologyState } from '../../../../docs/demos/floor-034/ecology.js'
export async function buildWorld(scene, renderer) {
  if (T.REVISION !== '170') throw Error('城外入口需要 Three.js r170。')
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const town = buildTown(T, scene, () => {})
  town.setCityQuality('medium')
  town.setZoneBands(createEcologyState())
  const { ground, clear, info } = gate034(town, FENCE_R)
  // Local bounce for the shaded observer-facing coat. It is identical in the empty-scene baseline.
  const bounce = new T.DirectionalLight(0xfff4df, 1.0)
  bounce.position.set(-2, 4, -6)
  scene.add(bounce)
  return {
    ground,
    clear,
    describe: '034 · 既有城外落點，未建造獵區或改動城鎮生態。',
    info: { module: 'buildTown', revision: T.REVISION, ...info },
    update(dt) {
      town.update(dt)
    },
    dispose() {},
  }
}
