// ai_assisted: true. Camera and lighting belong to the preview scene.
import { habitat } from './habitat.mjs'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
export function stage(canvas, { simple = false } = {}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.94
  renderer.localClippingEnabled = true
  renderer.info.autoReset = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.024, 25)
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer),
    env = pmrem.fromScene(room, 0.03)
  room.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.18
  const garden = habitat(scene),
    sight = new T.Vector3(),
    boundary = new T.Vector3()
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = false
  controls.rotateSpeed = 0.71
  controls.zoomSpeed = 0.83
  controls.maxPolarAngle = Math.PI * 0.46
  controls.minPolarAngle = 0.47
  controls.minDistance = 0.52
  controls.maxDistance = 8
  const frame = new T.WebGLRenderTarget(1, 1, {
    samples: 2,
    depthTexture: new T.DepthTexture(1, 1),
    type: T.HalfFloatType,
  })
  const fullscreen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    tColor: { value: frame.texture },
    tDepth: { value: frame.depthTexture },
    center: { value: 1 },
    span: { value: 0.24 },
    screen: { value: new T.Vector2(1, 1) },
  }
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
      varying vec2 p;
      uniform sampler2D tColor,tDepth;
      uniform float center; uniform float span;
      uniform vec2 screen;
      float depthAt(vec2 uv){float d=texture2D(tDepth,uv).x;return (.024*25.)/(25.-d*(25.-.024));}
      void main(){
        vec3 c=texture2D(tColor,p).rgb;
        float z=depthAt(p);
        float r=clamp((abs(z-center)-span)/(.45+z*.24),0.,1.)*screen.y*.010;
        if(r>.5){
          vec2 dir=vec2(1.,0.);float count=1.;
          for(int i=0;i<22;i++){
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
            vec2 t=p+(dir*sqrt((float(i)+.5)/22.)*r)/screen;
            float w=smoothstep(-.28,-.03,depthAt(t)-min(z,center+.32));
            c+=texture2D(tColor,t).rgb*w;count+=w;
          }
          c/=count;
        }
        vec2 st=p-.5;
        c*=1.-.32*dot(st,st);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    })
  )
  fullscreen.add(quad)
  let detailed = !simple && renderer.extensions.has('EXT_color_buffer_float'),
    needsReset = true
  let count = 1
  function reset(target = controls.target, n = count) {
    count = n
    const extra = (count - 1) * 1.34
    const width = count === 1 ? 1.21 : 1.42 + extra * 1.75
    const dist = Math.max(
      1.27 + extra * 0.55,
      width / camera.aspect + 0.22 * Math.max(0, 1 - 1 / camera.aspect)
    )
    controls.target.copy(target)
    const dir = count === 1 ? [0.74, 0.19, 0.65] : [0.94, 0.29, 0.13]
    camera.position.fromArray(dir).normalize().multiplyScalar(dist).add(target)
    controls.update()
    uniforms.span.value = 0.25 + extra * 0.36
    const radius = count === 1 ? 0.85 : 2.4
    Object.assign(garden.key.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius })
    garden.key.shadow.camera.updateProjectionMatrix()
    needsReset = false
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const ratio = Math.min(devicePixelRatio || 1, 1.55, Math.sqrt(1150000 / (w * h)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    frame.setSize(canvas.width, canvas.height)
    uniforms.screen.value.set(canvas.width, canvas.height)
    const was = camera.aspect
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (needsReset || Math.abs(Math.log(camera.aspect / was)) > 0.15) reset()
  }
  function draw(target, t, rain = false) {
    camera.position.add(target).sub(controls.target)
    controls.target.copy(target)
    controls.update()
    garden.update(t, target.z, rain)
    // Keep nearby trees on the far side of the sightline for every orbit.
    sight.subVectors(target, camera.position).setY(0).normalize()
    boundary.copy(target).addScaledVector(sight, -1.15)
    garden.treePlane.setFromNormalAndCoplanarPoint(sight, boundary)
    scene.fog.near = controls.getDistance() + 0.18
    scene.fog.far = scene.fog.near + 5.8
    renderer.info.reset()
    uniforms.center.value = controls.getDistance()
    renderer.setRenderTarget(detailed ? frame : null)
    renderer.render(scene, camera)
    if (detailed) {
      renderer.setRenderTarget(null)
      renderer.render(fullscreen, ortho)
    }
  }
  function dispose() {
    controls.dispose()
    env.dispose()
    frame.dispose()
    garden.key.shadow.dispose()
    for (const parent of [scene, fullscreen])
      parent.traverse(o => {
        if (!o.isMesh) return
        o.geometry.dispose()
        if (o.isInstancedMesh) o.dispose()
        o.material.map?.dispose()
        o.material.dispose()
      })
    renderer.dispose()
  }
  resize()
  return { renderer, scene, camera, controls, draw, resize, reset, dispose }
}
