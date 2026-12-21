// ai_assisted: true · human_reviewed: false
import * as T from 'three'
export function contacts(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  shade.addColorStop(0, '#fff')
  shade.addColorStop(0.55, '#ffffff68')
  shade.addColorStop(1, '#ffffff00')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 96, 96)
  const texture = new T.CanvasTexture(canvas)
  const tile = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const patches = []
  function clear() {
    for (const { disc } of patches) {
      disc.removeFromParent()
      disc.material.dispose()
    }
    patches.length = 0
  }
  return {
    clear,
    bind(actors) {
      clear()
      for (const a of actors) {
        for (const [i, name] of ['Spine', 'FootL', 'FootR', 'PawL', 'PawR'].entries()) {
          const disc = new T.Mesh(
            tile,
            new T.MeshBasicMaterial({ map: texture, color: 0x1d2014, transparent: true, depthWrite: false })
          )
          disc.renderOrder = 1
          disc.scale.set(i ? 0.094 : 0.395, 1, i ? (i > 2 ? 0.145 : 0.207) : 0.57)
          scene.add(disc)
          patches.push({ disc, bone: a.mesh.getObjectByName(name), i })
        }
      }
    },
    sync() {
      const point = new T.Vector3(),
        aim = new T.Vector3()
      for (const { disc, bone, i } of patches) {
        if (i === 0) point.setFromMatrixPosition(bone.matrixWorld)
        else point.set(0, i > 2 ? 0.0307 : 0.0728, i > 2 ? -0.0147 : -0.0167).applyMatrix4(bone.matrixWorld)
        aim.set(0, 1, 0).transformDirection(bone.matrixWorld)
        disc.position.set(point.x, 0.00026, point.z)
        disc.rotation.y = i ? Math.atan2(aim.x, aim.z) : 0
        disc.material.opacity = i
          ? 0.67 * Math.max(0, 1 - Math.max(point.y - 0.01, 0) * 12)
          : 0.4 * Math.max(0.15, 1 - Math.max(point.y - 0.135, 0) * 5)
      }
    },
    dispose() {
      clear()
      texture.dispose()
      tile.dispose()
    },
  }
}
