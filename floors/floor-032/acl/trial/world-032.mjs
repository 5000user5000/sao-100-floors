import { trail032 } from '../kit/terrain.mjs'
// ai_assisted: true · human_reviewed: false
import * as T from 'three'
import { valley, prepareSkylight } from '../../../../docs/demos/floor-032/world.js'
import { canTraverse } from '../../../../docs/demos/floor-032/state.js'
export async function buildWorld(scene, renderer, camera) {
  if (T.REVISION !== '187') throw Error('步道需要 Three.js r187。')
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  const light = await valley(scene, 'day', null, renderer, camera)
  prepareSkylight(scene, renderer)
  renderer.shadowMap.needsUpdate = true
  return {
    ...trail032(scene, canTraverse),
    describe: '032 · 巨木步道原始網格與通行判定，未接入螢溪生態。',
    info: {
      module: 'valley',
      trail: true,
      revision: T.REVISION,
      meshes: scene.children.filter(o => o.isMesh).length,
    },
    update(dt, t) {
      light(null, t)
    },
    dispose() {
      light.dispose()
    },
  }
}
