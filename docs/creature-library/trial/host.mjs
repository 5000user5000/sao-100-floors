// ai_assisted: true · human_reviewed: false
import * as T from 'three'
import * as kit from '../kit/bud-hare.mjs'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { download, verify, fileLimit } from './packet.mjs'
import {
  modelHash as digest,
  settings,
  version,
  encode,
  placement,
  readPlacement,
  intervals,
  intervalName,
  short,
  fromHash,
  filename,
  floors,
  snapshot,
} from '../kit/config.mjs'
import { shadows } from '../kit/contact.mjs'
const floor = document.body.dataset.floor,
  spec = floors[floor]
const other = floor === '032' ? '034' : '032'
const $ = id => document.getElementById(id),
  body = document.body.dataset
const report = (id, v) => {
  if ($(id).textContent !== v) $(id).textContent = v
}
const label = { calm: '放鬆', alert: '警戒', escape: '逃離', recover: '平復中', edge: '到達邊界' }
const motion = {
  idle: '休息',
  sniff: '嗅聞',
  listen: '豎耳傾聽',
  escape: '連跳避開',
  graze: '啃食嫩蕨',
  mushroom: '吃蕈',
}
const hint = {
  calm: '先靠近看牠豎耳，貼近看牠跳離，再退遠讓牠放鬆。',
  alert: '牠正在聆聽。貼近可觸發逃離，退遠後會逐漸放鬆。',
  escape: '牠沿通道跳離。與觀察者的距離會隨動作改變。',
  recover: '牠還在留意身邊的聲音，很快就會放鬆。',
  edge: '已到這段通道的邊界。按「重設位置」可再試一次。',
}
const canvas = $('view'),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.022, 1150)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let conf = settings(floor),
  renderer,
  world,
  shadow,
  controls,
  resize,
  pack,
  retained,
  herd,
  visitor = new T.Vector3()
let busy = true,
  dead = false,
  playing = !reduced.matches,
  last = 0,
  time = 0,
  raf,
  previousCount = 0,
  mode = 'home',
  status = '',
  origin = '尚未載入素材'
const at = () => spec.sites[conf.site]
const actors = () => herd?.actors || []
const initial = location.hash === '#empty'
const first = () => actors()[0]
const key = (id, value) => {
  $(id).value = String(value)
}
const put = (id, items) => $(id).replaceChildren(...items.map(([v, name]) => new Option(name, v)))
function form() {
  for (const k of ['site', 'count', 'respawn']) key(k, conf[k])
  report(
    'point',
    `X ${at().x}　Z ${at().z}　／　${conf.respawn ? '重生以場景秒數計算' : '手動重設位置可回場'}`
  )
  $('back').href = 'import.html' + short(conf)
}
function lock() {
  const loaded = herd && !busy && !dead
  const can = loaded && herd.count
  for (const id of ['leave', 'near', 'close', 'distance']) $(id).disabled = !can
  $('toggle').disabled = !world || busy || dead
  for (const id of ['remove', 'reset', 'far', 'save', 'load', 'settings']) $(id).disabled = !loaded
  $('reload').disabled = !retained || busy || dead
  $('import').disabled = busy || dead || !world
  for (const id of ['home', 'wide']) $(id).disabled = !world || busy || dead
}
function error(e) {
  $('error').hidden = !e
  report('error', e ? e.message || '無法讀取檔案。' : '')
  if (e) report('status', e.message || '無法讀取檔案。')
}
function play(flag) {
  playing = flag
  last = 0
  report('toggle', playing ? '暫停' : '繼續')
}
function saveRoute() {
  const next = short(conf)
  if (location.hash !== next) {
    try {
      history.replaceState(null, '', next)
    } catch {
      location.hash = next
    }
  }
}
function move(n) {
  const a = first()?.position || at(),
    d = at()
  visitor.set(a.x - Math.sin(d.yaw) * n, 0, a.z - Math.cos(d.yaw) * n)
}
function midpoint() {
  const members = actors().map(a => a.position)
  if (!members.length) return at()
  const mid = k => {
    const v = members.map(a => a[k])
    return (Math.min(...v) + Math.max(...v)) * 0.5
  }
  return { x: mid('x'), z: mid('z') }
}
function frame(id) {
  mode = id
  const wide = id === 'wide'
  const d = at(),
    center = midpoint()
  const anchor = new T.Vector3(center.x, world.ground(center.x, center.z) + (wide ? 0.62 : 0.228), center.z)
  const angle = d.yaw + (wide ? 0.14 : conf.count === 1 ? 0.72 : 0.46)
  const factor = Math.max(
    1,
    (wide || conf.count === 1 ? 1.28 : conf.count === 2 ? 1.56 : 1.76) / camera.aspect
  )
  const r = (wide ? 5.4 : conf.count === 1 ? 1.25 : conf.count === 2 ? 1.84 : 2.38) * factor
  camera.position.set(
    anchor.x + Math.sin(angle) * r,
    anchor.y + r * (wide ? 0.22 : 0.202),
    anchor.z + Math.cos(angle) * r
  )
  controls.target.copy(anchor)
  controls.update()
  $('home').setAttribute('aria-pressed', String(!wide))
  $('wide').setAttribute('aria-pressed', String(wide))
}
function reposition() {
  // The near camera follows root motion without resetting an orbit chosen by the viewer.
  if (mode !== 'home' || !herd?.count) return
  const a = midpoint()
  const delta = new T.Vector3(a.x, world.ground(a.x, a.z) + 0.228, a.z).sub(controls.target)
  camera.position.add(delta)
  controls.target.add(delta)
}
function updateStatus() {
  const group = actors(),
    a = group[0]
  const state = a?.state || (herd ? 'waiting' : 'empty')
  report('state', label[state] || (herd ? '等待回場' : '空場景'))
  report('motion', motion[a?.clip] || '')
  report('countLabel', group.length + ' 隻')
  const d = a?.distanceTo(visitor) ?? Math.hypot(visitor.x - at().x, visitor.z - at().z)
  key('distance', d)
  report('meters', d.toFixed(1) + ' m')
  for (const b of document.querySelectorAll('[data-range]'))
    b.setAttribute('aria-pressed', String(!!a && Math.abs(d - Number(b.dataset.range)) < 0.05))
  const pending = herd?.pending.find(v => v !== null)
  const note =
    pending === undefined
      ? status
      : pending === -1
        ? '已暫離，按「重設位置」可手動回場。'
        : pending === 0
          ? '請退遠至出生點 4.5 m 以外。'
          : '等待回場，剩 ' + pending + ' 秒' + (playing ? '。' : '，計時已暫停。')
  if (!busy && $('error').hidden) report('status', note)
  const prompt = herd
    ? playing
      ? hint[state] || '等待重生。退遠可讓牠回到安全位置。'
      : '已暫停。按「繼續」或選擇距離可恢復動作。'
    : retained
      ? '已卸載這一層的生物，按「重新載入」可恢復。'
      : '選擇同樓層的 ZIP，核對通過後才會載入芽角兔。'
  report('hint', prompt)
  if (group.length !== previousCount) {
    previousCount = group.length
    lock()
  }
  // Expose a small read-only snapshot for integration checks, including the root-motion distance.
  const items = group.map(h => {
    return { offset: +h.progress.toFixed(4), bones: h.root.isBone === true }
  })
  Object.assign(body, {
    count: group.length,
    state,
    actors: JSON.stringify(items),
    births: JSON.stringify(herd?.births || []),
    objects: scene.children.filter(o => o.name === 'ACL.035').length,
  })
}
function render(dt = 0) {
  if (!world || dead) return
  if (dt > 0) {
    time += dt
    herd?.update(dt, visitor)
  }
  world.update(dt, time)
  shadow.sync(actors())
  reposition()
  controls.update()
  renderer.render(scene, camera)
  updateStatus()
}
function animate(now) {
  if (dead) return
  try {
    const dt = last ? Math.min(0.25, Math.max(0, (now - last) / 1000)) : 0
    last = now
    if (!document.hidden && !busy && playing) render(dt)
    raf = requestAnimationFrame(animate)
  } catch (e) {
    fatal(e)
  }
}
function release() {
  herd?.dispose()
  pack?.dispose()
  herd = null
  pack = null
  shadow?.sync([])
  body.ready = 'empty'
  delete body.digest
  play(false)
  lock()
}
function fatal(e) {
  dead = true
  cancelAnimationFrame(raf)
  release()
  teardown()
  body.ready = 'failed'
  $('cover').hidden = false
  report('cover', '無法載入場景。請核對檔案及 WebGL 2 支援。')
  error(e)
  lock()
}
function teardown() {
  resize?.disconnect()
  controls?.dispose()
  shadow?.dispose()
  world?.dispose()
  renderer?.dispose()
}
function create(next, sourcePack) {
  const d = spec.sites[next.site]
  return kit.mount({
    scene,
    pack: sourcePack,
    x: d.x,
    z: d.z,
    yaw: d.yaw,
    count: next.count,
    respawn: next.respawn,
    ground: world.ground,
    clear: world.clear,
  })
}
function ready(next, msg) {
  conf = next
  form()
  move(6)
  frame(mode)
  play(!reduced.matches)
  status = msg
  error(null)
  saveRoute()
  Object.assign(body, { ready: 'yes', digest, config: JSON.stringify(conf) })
  report('origin', origin)
  lock()
  render()
}
function change(next, msg) {
  const fresh = create(next, pack)
  herd?.dispose()
  herd = fresh
  ready(next, msg)
}
async function load(source, request, description) {
  if (dead || busy) return
  busy = true
  lock()
  error(null)
  report('status', '正在比對版本與校驗模型…')
  let newPack
  try {
    const packet = await source()
    if (dead) return
    let next = request || settings(floor, packet.item)
    const bytes = packet.model
    newPack = await kit.load(bytes)
    if (dead) {
      newPack.dispose()
      return
    }
    if (request && document.documentElement.classList.contains('compact'))
      next = fromHash(location.hash, floor)
    const fresh = create(next, newPack)
    release()
    herd = fresh
    pack = newPack
    retained = { model: bytes }
    newPack = null
    origin = description
    ready(next, description + ' · ' + next.count + ' 隻')
  } catch (e) {
    newPack?.dispose()
    if (!dead) {
      form()
      error(e)
    }
  } finally {
    busy = false
    if (!dead) {
      lock()
      render()
    }
  }
}
function setSize() {
  const w = canvas.clientWidth || 1,
    h = canvas.clientHeight || 1
  if (
    Math.abs(camera.aspect - w / h) < 0.0001 &&
    renderer.domElement.width === Math.floor(w * renderer.getPixelRatio())
  )
    return
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  if (world) {
    frame(mode)
    render()
  }
}
function bind() {
  $('home').onclick = () => {
    frame('home')
    render()
  }
  $('wide').onclick = () => {
    frame('wide')
    render()
  }
  $('toggle').onclick = () => {
    play(!playing)
    render()
  }
  const moveTo = n => {
    move(n)
    play(true)
    render()
  }
  $('distance').oninput = e => moveTo(e.target.valueAsNumber)
  for (const b of document.querySelectorAll('[data-range]'))
    b.onclick = () => moveTo(Number(b.dataset.range))
  $('settings').onchange = () => {
    try {
      const next = settings(floor, {
        site: +$('site').value,
        count: +$('count').value,
        respawn: +$('respawn').value,
      })
      change(next, '此頁已更新，其他樓層維持原設定。')
    } catch (e) {
      form()
      error(e)
    }
  }
  $('reset').onclick = () => {
    try {
      change(conf, '已重設位置。')
    } catch (e) {
      error(e)
    }
  }
  $('leave').onclick = () => {
    error(null)
    if (herd.leave(herd.pending.indexOf(null))) {
      status = conf.respawn ? '芽角兔已回場。' : '已暫離，按「重設位置」可手動回場。'
      play(true)
      render()
    }
  }
  $('remove').onclick = () => {
    error(null)
    release()
    history.replaceState(null, '', '#empty')
    status = '已移除全部生物與重生計時。'
    render()
  }
  $('reload').onclick = () => load(async () => retained, conf, '重新載入同版')
  $('save').onclick = () => {
    download(filename(conf) + '.json', encode(placement(conf)), 'application/json')
    error(null)
    status = '已匯出本機設定。'
    render()
  }
  $('load').onclick = () => $('config').click()
  $('config').onchange = async e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file || busy || dead) return
    busy = true
    lock()
    try {
      if (file.size > 4096) throw Error('請選擇本機匯出的設定 JSON。')
      const result = readPlacement(await file.text(), floor)
      if (!dead) change(settings(floor, result), '已套用設定檔。')
    } catch (e) {
      error(e)
    } finally {
      busy = false
      lock()
    }
  }
  $('import').onclick = () => $('package').click()
  $('package').onchange = async e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    await load(
      async () => {
        if (file.size > fileLimit || file.size < 100)
          throw Error('試接包大小不符。請選擇本機取得的原始 ZIP。')
        return verify(new Uint8Array(await file.arrayBuffer()), floor)
      },
      null,
      '已匯入 ZIP'
    )
  }
  canvas.addEventListener('keydown', e => {
    if (e.key === 'Home') {
      frame('home')
      e.preventDefault()
      render()
      return
    }
    const orb = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    if (e.key === 'ArrowLeft') orb.theta -= 0.12
    else if (e.key === 'ArrowRight') orb.theta += 0.12
    else if (e.key === 'ArrowUp') orb.phi -= 0.1
    else if (e.key === 'ArrowDown') orb.phi += 0.1
    else if (['=', '+'].includes(e.key)) orb.radius *= 0.9
    else if (e.key === '-') orb.radius *= 1.1
    else return
    e.preventDefault()
    camera.position.setFromSpherical(orb).add(controls.target)
    render()
  })
  controls.addEventListener('change', () => {
    if (!playing && !dead && world) renderer.render(scene, camera)
  })
  window.addEventListener('hashchange', () => {
    // The compact frame receives *only* canonical settings for its own scene.
    if (!document.documentElement.classList.contains('compact') || busy || dead || !herd) return
    try {
      const next = fromHash(location.hash, floor)
      if (short(next) !== short(conf)) change(next, '預覽設定已更新。')
    } catch (e) {
      error(e)
    }
  })
  document.addEventListener('visibilitychange', () => {
    last = 0
  })
  window.addEventListener('pagehide', e => {
    if (!e.persisted) {
      dead = true
      cancelAnimationFrame(raf)
      release()
      teardown()
    }
  })
  canvas.addEventListener('webglcontextlost', () => {
    if (!dead) fatal(Error('顯示環境中斷，請重新開啟場景。'))
  })
}
async function start() {
  let startupError
  if (!initial)
    try {
      conf = fromHash(location.hash, floor)
    } catch (e) {
      startupError = e
    }
  body.floor = floor
  body.ready = 'building'
  put(
    'site',
    spec.sites.map((s, i) => [i, s.name])
  )
  put(
    'respawn',
    intervals.map(n => [n, intervalName(n)])
  )
  form()
  report('switch', '切至 ' + other + ' ' + floors[other].title + ' ↗')
  $('switch').href = 'scene.html?floor=' + other
  report('version', `芽角兔 ${version} · Three.js r${T.REVISION} · 相容基準 ${snapshot.slice(0, 8)}`)
  report('digest', '芽角兔 SHA-256　' + digest)
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  setSize()
  controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minDistance = 0.54
  controls.maxDistance = 20
  controls.maxPolarAngle = Math.PI * 0.49
  controls.minPolarAngle = 0.14
  const { buildWorld } = floor === '032' ? await import('./world-032.mjs') : await import('./world-034.mjs')
  world = await buildWorld(scene, renderer, camera)
  body.info = JSON.stringify(world.info)
  shadow = shadows(scene, world.ground, floor === '032')
  report('scope', world.describe)
  frame('home')
  move(6)
  resize = new ResizeObserver(setSize)
  resize.observe(canvas)
  bind()
  busy = false
  release()
  status = '請選擇原始試接包 ZIP。'
  error(startupError)
  render()
  $('cover').hidden = true
  if (!initial && !startupError) {
    await load(async () => ({}), conf, '已載入試接範例')
  }
  raf = requestAnimationFrame(animate)
}
start().catch(fatal)
