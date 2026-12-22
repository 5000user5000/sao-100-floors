import * as T from './three.module.min.js'

// Rendering links each new program and waits for it before the next one. Start
// every link first, so the driver can use its own threads, and then wait once.
// The reflection clips at the waterline, which needs a second set of programs.
export async function linkPrograms(renderer, scene, camera) {
  const target = new T.WebGLRenderTarget(1,1), empty = new T.Scene()
  const planes = renderer.clippingPlanes, waits = []
  for (const clip of [[], [new T.Plane(new T.Vector3(0,1,0),0)]]) {
    renderer.clippingPlanes = clip
    renderer.setRenderTarget(target)
    // compile() takes the clipping planes of the latest render.
    renderer.render(empty,camera)
    for (const material of renderer.compile(scene,camera))
      waits.push(renderer.properties.get(material).currentProgram)
  }
  renderer.clippingPlanes = planes
  renderer.setRenderTarget(null)
  target.dispose()
  const pending = new Set(waits), start = performance.now()
  // A timer keeps the loading bar moving. Never hold up the scene for a driver
  // that does not report completion.
  while (performance.now()-start<20000) {
    for (const program of pending) if (program.isReady()) pending.delete(program)
    if (!pending.size) break
    await new Promise(resolve=>setTimeout(resolve,10))
  }
}
