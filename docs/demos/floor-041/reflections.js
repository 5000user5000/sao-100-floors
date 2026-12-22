import * as T from './three.module.min.js'

const V = T.Vector3

// The sea and the glazed square each keep a small mirrored view of the town.
export function createReflections({ scene, cam, twilight }) {
  // Mirror the visible skyline into a reduced-resolution target and perturb its projection.
  // Fine fasteners and fine plant meshes are smaller than one texel in the
  // blurred reflection. The main camera retains them, including in free flight.
  const reflectedDetails = []
  const mirrorRT = new T.WebGLRenderTarget(640, 360, { depthBuffer: true }),
    mirrorCam = cam.clone(),
    vp = new T.Matrix4()
  // The reflecting surfaces, which must not appear in their own mirror.
  const surfaces = {}
  // Capture a lightly blurred reflection of the lamps and façades on the glazed tiles.
  // Keep this pass small. The texture is reused while the camera is stationary.
  const prior = new T.Matrix4(),
    clip = new T.Plane(new V(0, 1, 0), 1.12)
  const wetRT = new T.WebGLRenderTarget(512, 288, { depthBuffer: true }),
    wetVP = new T.Matrix4(),
    wetPlane = new T.Plane(new V(0, 1, 0), -0.06)
  let reflectionStamp = -1000,
    reflectionState = -1
  function captureSurface(r, target, matrix, plane, y) {
    mirrorCam.position.copy(cam.position)
    mirrorCam.position.y = 2 * y - cam.position.y
    let f = cam.getWorldDirection(new V())
    f.y *= -1
    mirrorCam.up.set(0, -1, 0)
    mirrorCam.lookAt(f.add(mirrorCam.position))
    mirrorCam.aspect = cam.aspect
    mirrorCam.projectionMatrix.copy(cam.projectionMatrix)
    mirrorCam.updateMatrixWorld()
    matrix.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse)
    // Three only clips built-in materials when rendering the reflection.
    r.setRenderTarget(target)
    r.clippingPlanes = [plane]
    r.render(scene, mirrorCam)
    r.clippingPlanes = []
    r.setRenderTarget(null)
  }
  function reflect(r, air, flying) {
    cam.updateMatrixWorld()
    const time = performance.now(),
      isDusk = twilight.value
    if (
      prior.equals(cam.matrixWorld) &&
      mirrorCam.aspect === cam.aspect &&
      reflectionState === isDusk &&
      time - reflectionStamp < 900
    )
      return
    if (isDusk === reflectionState && time - reflectionStamp < 48) return
    reflectionStamp = time
    reflectionState = isDusk
    prior.copy(cam.matrixWorld)
    let v = cam.getWorldDirection(new V())
    const { water, ground, disk } = surfaces
    water.visible = false
    for (const part of reflectedDetails) part.visible = false
    if (air || v.z > -0.58 || cam.position.z > 10 || flying) captureSurface(r, mirrorRT, vp, clip, -1.12)
    if (
      !air &&
      Math.abs(cam.position.x) < 35 &&
      cam.position.z < 11 &&
      cam.position.y < 3 &&
      v.y < 0.6 &&
      !(cam.position.z > 7 && v.z > 0.62)
    ) {
      ground.visible = disk.visible = false
      captureSurface(r, wetRT, wetVP, wetPlane, 0)
      ground.visible = disk.visible = true
    }
    for (const part of reflectedDetails) part.visible = true
    water.visible = true
  }
  return { surfaces, mirrorRT, mirrorCam, vp, wetRT, wetVP, prior, reflectedDetails, reflect }
}
