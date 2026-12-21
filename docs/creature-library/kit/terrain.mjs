// ai_assisted: true · human_reviewed: false
// Optional adapters belong to the two local scene hosts, never to the animal itself.
import * as T from 'three'
export function trail032(scene, canTraverse) {
  if (
    typeof scene?.userData?.surface !== 'function' ||
    typeof scene?.userData?.ground !== 'function' ||
    typeof canTraverse !== 'function'
  )
    throw Error('請先載入 032 的 valley 與通行判定。')
  const ground = (x, z) => {
    // The authored mesh uses north = −Z. Use the road surface, avoiding the player's boot offset.
    const floor = scene.userData.surface(x, -z)
    const h = scene.userData.ground(x, -z)
    return floor > -0.139 ? floor : h + 0.014
  }
  return { ground, clear: (x, z, r) => z < -106 && canTraverse(x, -z, r) }
}
export function gate034(town, FENCE_R) {
  if (!town?.group || !Number.isFinite(FENCE_R) || FENCE_R <= 0)
    throw Error('請先載入 034 的城鎮與安全區半徑。')
  const solids = [...town.colliders]
  // Include the real instanced rocks and tree trunks around the authored external arrival points.
  const mat = new T.Matrix4(),
    p = new T.Vector3(),
    rot = new T.Quaternion(),
    scale = new T.Vector3()
  town.group.updateWorldMatrix(true, true)
  town.group.traverse(m => {
    if (!m.isInstancedMesh) return
    const tree = m.geometry.type === 'CylinderGeometry' && m.count === 340
    const rock = m.geometry.type === 'DodecahedronGeometry' && m.count === 130
    if (!tree && !rock) return
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, mat)
      mat.premultiply(m.matrixWorld).decompose(p, rot, scale)
      solids.push({ x: p.x, z: p.z, r: Math.max(scale.x, scale.y, scale.z) * (tree ? 0.26 : 1) })
    }
  })
  // The gate roads are separate merged meshes above the base ground. Sample each landing on the
  // actual receiver, never the safe-ring VFX, town geometry or decorative instance scatter.
  const roads = []
  town.group.traverse(m => {
    if (m.isMesh && m.renderOrder === 1 && m.receiveShadow && !m.material.transparent) roads.push(m)
  })
  if (!roads.length) throw Error('此快照找不到城門石板。')
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.65)
  function ground(x, z) {
    ray.ray.origin.set(x, 0.6, z)
    const hit = ray.intersectObjects(roads, false)[0]
    return hit ? Math.max(0, hit.point.y) : 0
  }
  function clear(x, z, r) {
    if (Math.hypot(x, z) < FENCE_R + 2 + r || Math.hypot(x, z) > 375 - r) return false
    if (solids.some(c => Math.hypot(c.x - x, c.z - z) < r + c.r)) return false
    for (const b of town.boxColliders) {
      const dx = x - b.x,
        dz = z - b.z,
        c = Math.cos(b.ry),
        s = Math.sin(b.ry)
      if (Math.abs(dx * c - dz * s) < b.hw + r && Math.abs(dx * s + dz * c) < b.hd + r) return false
    }
    return true
  }
  return {
    ground,
    clear,
    info: {
      wall: FENCE_R,
      roads: roads.length,
      solids: solids.length,
      scatter: solids.length - town.colliders.length,
      boxes: town.boxColliders.length,
    },
  }
}
