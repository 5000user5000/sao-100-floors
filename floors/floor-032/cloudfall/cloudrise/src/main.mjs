import { installTouch, touchMode } from './touch.mjs'
// 第 32 層 · 本機整合。AI 協助，未人工審閱。
import * as T from 'three'
import {
  createHeight,
  extent,
  size,
  step,
  radius,
} from '../../terrain/height.mjs'
import { modules } from 'virtual:scenes'
import { streetMap } from '../../src/street-map.mjs'
import { interfaceFor } from './ui.mjs'
import { daylight } from '../../src/daylight.mjs'
import { flight } from '../../src/camera.mjs'

const $ = (id) => document.getElementById(id)
const progress = (label, n) => {
  $('loading').textContent = label
  $('progress').value = n
}
import { fetchPack, decodeHeight } from './mobile-assets.mjs'
async function read(pack, key) {
  if (__MOBILE__ && pack[key].shared) {
    return Object.fromEntries(await Promise.all(pack[key].shared.map(async name => {
      const response = await fetch('../../../' + name)
      if (!response.ok) throw Error('無法取得 ' + name)
      return [name, new Uint8Array(await response.arrayBuffer())]
    })))
  }
  if (__MOBILE__ && pack[key].url) {
    const response = await fetchPack(pack[key], reportDownload)
    return key === 'height.bin' ? decodeHeight(await response.arrayBuffer(), size) : response.json()
  }
  const str = atob(pack[key])
  delete pack[key]
  const buffer = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) buffer[i] = str.charCodeAt(i)
  const decompressed = new Blob([buffer])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
  const result = new Response(decompressed)
  return key.endsWith('.json') ? result.json() : result.arrayBuffer()
}
let downloaded = 0, total = 0
function reportDownload(bytes) {
  downloaded += bytes
  const ratio = Math.min(1, downloaded / total)
  progress('下載地形資料 ' + Math.floor(ratio * 100) + '%', 2 + 13 * ratio)
}
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function fail(e) {
  const message = String(e?.message ?? e)
  window.bootError = message
  $('boot').hidden = false
  progress('載入中斷。請使用支援 WebGL 2 的新版瀏覽器開啟。' + message, 0)
  console.error(e?.stack || message)
}
async function start() {
  const canvas = $('world')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.03
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.info.autoReset = false
  const gl = renderer.getContext(),
    glinfo = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = glinfo
    ? gl.getParameter(glinfo.UNMASKED_RENDERER_WEBGL)
    : gl.getParameter(gl.RENDERER)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    fail('GPU 連線中斷，請重新整理')
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.08, 16000)
  const sun = new T.DirectionalLight(0xffe3b9, 2.3),
    hemi = new T.HemisphereLight(0xe6f2ff, 0x958771, 1.63)
  const sunlight = new T.Vector3(-0.69, 0.66, -0.33).normalize()
  sun.position.copy(sunlight).multiplyScalar(130)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -31,
    right: 31,
    top: 31,
    bottom: -31,
    near: 1,
    far: 310,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.bias = -0.00019
  sun.shadow.normalBias = 0.036
  scene.add(sun, sun.target, hemi)
  scene.background = new T.Color(0xb3cfdb)
  const pack = JSON.parse($('pack').textContent)
  $('pack').remove()
  if (__MOBILE__) total = pack['height.bin'].size + (pack['market.json'].size || 0)
  progress('展開山稜與河谷…', 15)
  const [atlas, h, landData, paths, water, assets] = await Promise.all(
    [
      'atlas.json',
      'height.bin',
      'land.bin',
      'roads.json',
      'water.json',
      'market.json',
    ].map((k) => (pack[k] ? read(pack, k) : null)),
  )
  const raw = new Int16Array(h),
    landRaw = new Uint8Array(landData),
    height = createHeight(h)
  if (raw.length !== size ** 2 || landRaw.length !== raw.length)
    throw Error('地形資料長度不符')
  const land = (x, z) =>
    Math.max(Math.abs(x), Math.abs(z)) > extent
      ? 0
      : landRaw[
          Math.round((x + extent) / step) +
            Math.round((z + extent) / step) * size
        ]
  const nodes = new Map(atlas.nodes.map((n) => [n.id.slice(6), n.xyz]))
  const stage = __STAGE__,
    tag = __BUILD__,
    features = new Map()
  const ctx = {
    scene,
    camera,
    canvas,
    renderer,
    sun,
    hemi,
    sunlight,
    atlas,
    nodes,
    roads: paths.roads,
    water,
    height,
    raw,
    landRaw,
    land,
    stage,
    tag,
    features,
    rng,
    ground: height,
    assets,
    player: { x: 6.97, y: 0.035, z: 994.82, yaw: 0 },
    cam: { yaw: 0, pitch: 0.245, distance: 4.2 },
    mode: 'fly',
    layer: 'surface',
    worldEdge: radius,
    frozen: false,
    force: true,
    test: location.hash.includes('test'),
    scale: Math.min(touchMode ? 1 : 1.35, devicePixelRatio),
    target: null,
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / Math.max(h, 1)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(ctx.scale)
    renderer.setSize(w, h, false)
    ctx.force = true
  }
  addEventListener('resize', resize)
  resize()
  daylight(ctx)
  ctx.streets = streetMap(ctx)
  const ui = interfaceFor(ctx)
  ctx.notice = ui.notice
  ctx.resize = resize
  const controller = flight(ctx, ui)
  const { shot, visit, warp, jumpTo } = controller
  Object.assign(ctx, { shot, visit, warp, jumpTo })
  const names = {
    skyline: '築起集水庭',
    relief: '鋪展五帶與岩層',
    play: '準備旅人與晨市',
    water: '連接溪谷',
    roads: '鋪設橋樑與棧道',
    city: '點亮藏風谷',
    villages: '連接村莊',
    forest: '佈置林間與山徑',
    caves: '進入地底',
    tower: '升起迷宮塔',
    finish: '準備出發',
  }
  Object.assign(names, {
    ascent: '固定岩壁攀索',
    transit: '接上南鞍索道',
    signs: '刻上山道里程',
    civic: '準備晨市與街坊',
  })
  for (const [key, install] of Object.entries(modules)) {
    progress(
      (names[key] || '編入沿途見聞') + '…',
      25 + Math.floor((64 * features.size) / Object.keys(modules).length),
    )
    await new Promise(requestAnimationFrame)
    const feature = await install(ctx)
    features.set(key, feature || {})
  }
  ctx.streets.gather()
  let t = 0,
    last = 0,
    frameCount = 0,
    paused = false
  const focus = new T.Vector3()
  const state = {
    t: 0,
    dt: 0,
    eye: camera.position,
    focus,
    player: ctx.player,
    mode: ctx.mode,
    layer: ctx.layer,
    force: true,
  }
  const keylight = new T.Vector3()
  function render(dt = 0, draw = true) {
    t += dt
    controller.update(dt, t)
    const { mode, player, layer } = ctx
    if (mode === 'walk') focus.set(player.x, player.y, player.z)
    else focus.copy(camera.position)
    const above = focus.y - (height(focus.x, focus.z) || 0)
    sun.shadow.intensity =
      0.9 * (mode === 'walk' ? 1 : 1 - T.MathUtils.smoothstep(above, 14, 64))
    const close = sun.shadow.intensity > 0
    if (sun.castShadow !== close) sun.castShadow = close
    keylight.set(
      Math.round(focus.x * 8) / 8,
      Math.round(focus.y * 8) / 8,
      Math.round(focus.z * 8) / 8,
    )
    sun.target.position.copy(keylight)
    sun.position.copy(keylight).addScaledVector(sunlight, 130)
    Object.assign(state, { t, dt, mode, layer, force: ctx.force })
    ctx.frame = state
    ctx.force = false
    for (const f of features.values()) f.update?.(state)
    // 離線固定步進試走允許跳過部分 GPU 輸出，角色、碰撞、鏡頭和載入照常處理。
    if (ctx.test && !draw) return
    renderer.info.reset()
    renderer.render(scene, camera)
    if (++frameCount % 4 === 0 || state.force) ui.refresh(state)
  }
  function status() {
    const { mode, layer, player } = ctx
    return {
      tag,
      stage,
      mode,
      layer,
      frameCount,
      t,
      player: { ...player },
      eye: camera.position.toArray(),
      look: camera.getWorldDirection(new T.Vector3()).toArray(),
      ...renderer.info.memory,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      gpu,
      gl: gl.getError(),
      features: Object.fromEntries(
        [...features].map(([key, m]) => [key, m.stats?.() ?? {}]),
      ),
    }
  }
  function loop(ms) {
    try {
      const dt = last ? Math.max(0, Math.min((ms - last) / 1000, 0.1)) : 0
      last = ms
      if (!paused && !document.hidden) render(ctx.frozen ? 0 : dt)
      requestAnimationFrame(loop)
    } catch (e) {
      fail(e)
    }
  }
  ctx.render = render
  if (stage >= 2) controller.resume()
  else controller.overview()
  if (touchMode) installTouch(ctx)
  ui.refresh(state)
  render()
  window.m10 = {
    ready: true,
    status,
    ctx,
    shot,
    visit,
    warp,
    jumpTo,
    render,
    hide: ui.hide,
    overview: controller.overview,
    pause: (b) => {
      paused = b
      last = 0
    },
  }
  $('boot').hidden = true
  canvas.focus({ preventScroll: true })
  requestAnimationFrame(loop)
}
start().catch(fail)
