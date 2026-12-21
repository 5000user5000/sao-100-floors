// AI 協作，未人工審閱。僅近中距離替換 tevy 原模組，沿用森林根點、方向與實體。
import * as T from 'three'
import { load } from './canopy/load.mjs'
import { groveAt } from './season/palette.mjs'
export async function install(ctx) {
  const start = performance.now()
  let models = __MOBILE__ ? new Map() : await load()
  let loadMs = __MOBILE__ ? 0 : performance.now() - start
  let loading = false, retryAt = 0
  async function requestTrees() {
    loading = true
    const begin = performance.now()
    try {
      models = await load()
      loadMs = performance.now() - begin
      ctx.force = true
    } catch (error) {
      console.warn('保留原森林，稍後重試', error)
      retryAt = performance.now() + 15000
    } finally {
      loading = false
    }
  }
  const root = new T.Group()
  root.name = 'tevy · 春花山谷與秋色山林'
  ctx.scene.add(root)
  const matrix = new T.Matrix4(),
    composed = new T.Matrix4(),
    color = new T.Color()
  const species = new WeakMap()
  function choose(p) {
    const region = groveAt(p)
    if (!['blossom', 'amber'].includes(region) || p.type === 'ancient')
      return null
    if (p.type === 'fir') return 'norway-spruce'
    return region === 'blossom' ? 'cherry-blossom-tree' : 'sugar-maple'
  }
  function replace(p, d2) {
    if (d2 > 68 ** 2) return false
    if (!species.has(p)) species.set(p, choose(p))
    const slug = species.get(p)
    if (!slug) return false
    // 載入中沿用森林原有樹木與碰撞，完成後強制刷新靜止鏡頭。
    if (__MOBILE__ && !models.size) {
      if (!loading && performance.now() > retryAt) void requestTrees()
      return false
    }
    const lod =
      d2 < 21 ** 2 && slug !== 'norway-spruce'
        ? 0
        : d2 < (slug === 'norway-spruce' ? 26 : 32) ** 2
          ? 1
          : 2
    models.get(slug + lod).points.push(p)
    return true
  }
  let active = {},
    triangles = 0
  function commit() {
    active = {}
    triangles = 0
    for (const model of models.values()) {
      const { slug, key, points, parts, batch, height, lod } = model
      const n = points.length
      if (!n) {
        for (const mesh of batch) mesh.visible = false
        continue
      }
      active[key] = n
      if (!batch.length || batch[0].instanceMatrix.count < n) {
        for (const mesh of batch) {
          mesh.removeFromParent()
          mesh.dispose()
        }
        batch.length = 0
        for (const { geometry, material } of parts) {
          const mesh = new T.InstancedMesh(
            geometry,
            material,
            2 ** Math.ceil(Math.log2(n)),
          )
          mesh.name = key + '/' + material.name
          mesh.castShadow = lod < 2
          mesh.receiveShadow = true
          mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
          root.add(mesh)
          batch.push(mesh)
        }
      }
      for (let i = 0; i < n; i++) {
        const p = points[i]
        const cherry = slug === 'cherry-blossom-tree'
        const sy = cherry ? (3.5 + 0.47 * p.h) / height : p.h / height
        const sx = (cherry ? 0.65 + 0.025 * p.h : sy) * p.stretch
        const sz = cherry ? 0.65 + 0.025 * p.h : sy
        matrix.set(
          sx * p.c,
          0,
          -sz * p.s,
          p.x,
          0,
          sy,
          0,
          p.y - 0.04,
          sx * p.s,
          0,
          sz * p.c,
          p.z,
          0,
          0,
          0,
          1,
        )
        for (let j = 0; j < parts.length; j++) {
          const { material, local } = parts[j],
            mesh = batch[j]
          mesh.setMatrixAt(i, composed.multiplyMatrices(matrix, local))
          const t = 0.5 + 0.5 * p.s
          if (material.alphaTest > 0 && cherry)
            color.setRGB(1.53 + 0.19 * t, 0.46 + 0.48 * t, 0.84 + 0.23 * t)
          else if (material.alphaTest > 0 && slug === 'sugar-maple')
            color.setRGB(1.38 + 0.14 * t, 1.23 + 1.73 * t, 1.03 + 0.34 * t)
          else if (material.alphaTest > 0)
            color.setRGB(2.03, 2.23 + 0.32 * t, 2.42 + 0.5 * t)
          else color.setScalar(1.28 + 0.32 * t)
          mesh.setColorAt(i, color)
        }
      }
      for (const mesh of batch) {
        mesh.count = n
        mesh.visible = true
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
        mesh.computeBoundingSphere()
        triangles += (n * mesh.geometry.index.count) / 3
      }
      points.length = 0
    }
  }
  function dispose() {
    const materials = new Set(),
      maps = new Set()
    for (const { parts, batch } of models.values()) {
      for (const mesh of batch) mesh.dispose()
      for (const { geometry, material } of parts) {
        geometry.dispose()
        materials.add(material)
        maps.add(material.map)
        maps.add(material.normalMap)
      }
    }
    for (const material of materials) material.dispose()
    for (const t of maps) t.dispose()
    root.removeFromParent()
  }
  return {
    replace,
    commit,
    dispose,
    stats: () => ({ loadMs, active, triangles }),
    ...(ctx.test ? { root } : {}),
  }
}
