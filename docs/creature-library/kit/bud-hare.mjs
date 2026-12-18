// ai_assisted: true. No user data, network, floor state or renderer required to create an actor.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Hare } from './actor.mjs'
import { frames, FPS } from './senses.mjs'
import { modelHash, version } from './config.mjs'
export { T as THREE, FPS, frames, version }
export { mount } from './mount.mjs'
export async function digest(bytes) {
  if (!globalThis.crypto?.subtle)
    throw Error('這個瀏覽器無法核對素材，請在本機使用支援 Web Crypto 的瀏覽器。')
  const buffer = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(buffer), n => n.toString(16).padStart(2, '0')).join('')
}
function drop(scenes) {
  const items = new Set()
  for (const scene of scenes)
    scene.traverse(o => {
      if (!o.isMesh) return
      items.add(o.geometry)
      if (o.skeleton) items.add(o.skeleton)
      for (const m of [o.material].flat()) {
        items.add(m)
        for (const t of Object.values(m)) if (t?.isTexture) items.add(t)
      }
    })
  for (const i of items) {
    i.dispose()
    if (i.isTexture) i.image?.close?.()
  }
}
export async function load(bytes) {
  if (!['187', '170'].includes(T.REVISION)) throw Error('這版僅供 Three.js r170 或 r187 試接。')
  if (bytes === undefined) {
    const res = await fetch(new URL('./bud-hare.glb', import.meta.url))
    if (!res.ok) throw Error('找不到同版 bud-hare.glb。')
    bytes = new Uint8Array(await res.arrayBuffer())
  }
  if (!(bytes instanceof Uint8Array) || (await digest(bytes)) !== modelHash)
    throw Error('模型指紋不符，請還原同版檔案。')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene, animations } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    ''
  )
  try {
    if (scene.getObjectByName('Rabbit035')?.userData.version !== version) throw Error('模型版本不同。')
    scene.traverse(o => {
      if (!o.isSkinnedMesh) return
      o.castShadow = o.receiveShadow = true
      o.frustumCulled = false
      if (o.material.map) o.material.map.anisotropy = 4
    })
    const clips = new Map(animations.map(clip => [clip.name, clip]))
    for (const [name, length] of Object.entries(frames)) {
      const c = clips.get(name)
      if (!c || c.tracks.length !== 87 || Math.abs(c.duration - (length - 1) / FPS) > 1e-5)
        throw Error('動作未通過長度核對。')
    }
    let released = false
    const actors = new Set()
    return {
      create(options = {}) {
        if (released) throw Error('請先重新載入素材。')
        const a = new Hare(scene, clips, options, x => actors.delete(x))
        actors.add(a)
        return a
      },
      get count() {
        return actors.size
      },
      dispose() {
        if (released) return
        released = true
        for (const a of actors) a.dispose()
        drop([scene])
      },
    }
  } catch (error) {
    drop([scene])
    throw error
  }
}
