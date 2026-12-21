// ai_assisted: true · human_reviewed: false
// Project soft body and paw contact shadows onto the floor itself. Keep airborne feet unshadowed.
import * as T from 'three'
export function shadows(scene, ground, uneven = true) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d'),
    rad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  rad.addColorStop(0, '#fff')
  rad.addColorStop(0.55, '#ffffff68')
  rad.addColorStop(1, '#ffffff00')
  ctx.fillStyle = rad
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(c)
  const shapes = new Map()
  const pos = new T.Vector3(),
    aim = new T.Vector3()
  function add(a) {
    const group = ['Spine', 'FootL', 'FootR', 'PawL', 'PawR'].map((name, i) => {
      const disc = new T.Mesh(
        new T.PlaneGeometry(i ? 0.105 : 0.48, i ? (i > 2 ? 0.16 : 0.21) : 0.62, 6, 8).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0x11180f,
          map,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      )
      disc.renderOrder = 1
      disc.frustumCulled = false
      scene.add(disc)
      return { disc, bone: a.mesh.getObjectByName(name), i }
    })
    shapes.set(a, group)
  }
  function remove(a) {
    for (const { disc } of shapes.get(a)) {
      disc.removeFromParent()
      disc.geometry.dispose()
      disc.material.dispose()
    }
    shapes.delete(a)
  }
  return {
    sync(actors) {
      for (const a of shapes.keys()) if (!actors.includes(a)) remove(a)
      for (const a of actors) {
        if (!shapes.has(a)) add(a)
        for (const { disc, bone, i } of shapes.get(a)) {
          if (!i) pos.setFromMatrixPosition(bone.matrixWorld)
          else pos.set(0, i > 2 ? 0.0307 : 0.0728, i > 2 ? -0.0147 : -0.0167).applyMatrix4(bone.matrixWorld)
          aim.set(0, 1, 0).transformDirection(bone.matrixWorld)
          const angle = i ? Math.atan2(aim.x, aim.z) : a.group.rotation.y
          const c = Math.cos(angle),
            s = Math.sin(angle),
            verts = disc.geometry.attributes.position
          const h = ground(pos.x, pos.z)
          disc.position.set(pos.x, h + 0.001, pos.z)
          disc.rotation.y = angle
          if (uneven) {
            for (let k = 0; k < verts.count; k++) {
              const x = verts.getX(k),
                z = verts.getZ(k)
              verts.setY(k, ground(pos.x + c * x + s * z, pos.z - s * x + c * z) - h)
            }
            verts.needsUpdate = true
          }
          disc.material.opacity = i
            ? 0.64 * Math.max(0, 1 - Math.max(pos.y - h - 0.01, 0) * 12)
            : 0.48 * Math.max(0.15, 1 - Math.max(pos.y - h - 0.135, 0) * 5)
        }
      }
    },
    dispose() {
      for (const a of shapes.keys()) remove(a)
      map.dispose()
    },
  }
}
