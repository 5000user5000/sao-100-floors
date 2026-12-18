// ai_assisted: true. A plain host for importing the local creature package.
// The buttons move the observer. Only the actor's own senses can decide how to react.
import { contacts } from './contact.mjs'
import { stage } from './stage.mjs'

const $ = id => document.getElementById(id)
import * as kit from '../kit/bud-hare.mjs'
import * as T from 'three'
const canvas = $('view')
const name = {
  calm: '放鬆',
  alert: '警戒',
  edge: '留在邊界',
  escape: '逃離',
  recover: '平復中',
  hop: '單一動作',
}
const motion = {
  idle: '休息',
  sniff: '嗅聞',
  listen: '豎耳傾聽',
  escape: '連跳避開',
  hop: '短跳',
  graze: '啃食嫩蕨',
  mushroom: '吃蕈',
}
const description = {
  calm: '先靠近，再貼近，觀察牠的耳朵和步伐。',
  alert: '牠已察覺你。貼近可觸發逃離，退遠讓牠放鬆。',
  edge: '已到活動邊界。請退遠或重設位置。',
  escape: '牠正沿小徑跳離。觀察距離隨牠的位置改變。',
  recover: '牠會先聽一會兒，再回到休息狀態。',
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let world,
  shadow,
  pack,
  center,
  visitor,
  actors = [],
  resize,
  frameId,
  dead = false,
  busy = false
let action = 'hop'
const endFrame = () => kit.frames[action]
let hop = false,
  playing = false,
  changed = true,
  lastTime = null,
  ticks = 0,
  elapsed = 0
const report = (el, text) => {
  if (el.textContent !== text) el.textContent = text
}
const enable = active => {
  $('controls').disabled = !active
  $('camera').disabled = !active
  $('remove').disabled = !active
}
function play(value) {
  changed = true
  playing = value
  lastTime = null
  ticks = 0
  $('symbol').setAttribute('d', playing ? 'M4 3h4v14H4ZM12 3h4v14h-4Z' : 'M5 3L17 10L5 17Z')
  report($('playLabel'), playing ? '暫停' : hop && actors[0]?.frame === endFrame() ? '重播' : '播放')
}
function fail(error) {
  if (dead) return
  dead = true
  Object.assign(document.body.dataset, { ready: 'failed', state: 'failed', count: 0 })
  delete document.body.dataset.frame
  delete document.body.dataset.position
  play(false)
  cancelAnimationFrame(frameId)
  resize?.disconnect()
  enable(false)
  $('settings').disabled = true
  report($('state'), '無法試載')
  report($('motion'), '')
  report($('result'), '試載失敗')
  $('load').hidden = false
  const msg = error?.message || ''
  report(
    $('load'),
    /模型|指紋|版本|動作|毛色|核對|bud-hare|顯示環境/.test(msg)
      ? msg
      : '無法載入。請確認瀏覽器支援 WebGL 2，並開啟硬體加速。'
  )
  pack?.dispose()
  actors = []
  pack = null
  shadow?.dispose()
  world?.dispose()
}
function updateCenter() {
  if (!actors.length) return
  const start = actors[0].position,
    end = actors.at(-1).position
  center.set(-0.04, 0.205, (start.z + end.z) / 2)
}
function updateLabels() {
  const a = actors[0]
  if (!a) return
  const s = a.state
  report($('state'), name[s])
  report($('motion'), motion[a.clip])
  document.body.dataset.state = s
  document.body.dataset.frame = a.frame
  document.body.dataset.clip = a.clip
  document.body.dataset.position = a.position.z.toFixed(4)
  document.body.dataset.count = actors.length
  if (hop) {
    $('scrub').value = a.frame
    report($('counter'), a.frame + ' / ' + endFrame())
  } else {
    const distance = a.distanceTo(visitor)
    $('distance').value = distance
    report($('meters'), distance.toFixed(1) + ' m')
    const hint = s === 'alert' && !a.brain.armed ? '牠仍有戒心。先退遠，再靠近試試。' : description[s]
    report($('tip'), playing ? hint : '已暫停。按「播放」觀察習性，或選距離直接開始。')
    for (const btn of document.querySelectorAll('[data-range]')) {
      const active = Math.abs(distance - Number(btn.dataset.range)) < 0.05
      btn.dataset.active = String(active)
    }
  }
}
function moveObserver(distance) {
  const anchor = actors[0].position
  visitor.set(anchor.x, 0, anchor.z - distance)
}
function draw() {
  updateCenter()
  shadow.sync()
  world.draw(center, elapsed)
  changed = false
}
function advance() {
  if (hop) {
    const frame = actors[0].frame + 1
    for (const a of actors) a.inspect(frame, action)
    if (frame === endFrame()) play(false)
  } else {
    for (const a of actors) a.tick(visitor)
  }
  elapsed += 1 / kit.FPS
  changed = true
}
function loop(t) {
  if (dead) return
  try {
    if (playing && !document.hidden && actors.length) {
      if (lastTime !== null) ticks += Math.min(0.25, (t - lastTime) / 1000) * kit.FPS
      lastTime = t
      while (playing && ticks >= 1) {
        ticks--
        advance()
      }
    }
    if (changed && !document.hidden) {
      updateLabels()
      draw()
    }
    frameId = requestAnimationFrame(loop)
  } catch (e) {
    fail(e)
  }
}
function home() {
  updateCenter()
  world.reset(center, actors.length || 1)
  changed = true
}
function select(manual, run) {
  hop = manual
  $('scrub').max = endFrame()
  for (const a of actors) {
    a.reset()
    if (hop) a.inspect(1, action)
  }
  $('nature').setAttribute('aria-pressed', String(!hop))
  $('hop').setAttribute('aria-pressed', String(hop))
  $('manual').hidden = !hop
  $('natural').hidden = hop
  moveObserver(6)
  play(run)
  updateLabels()
  home()
}
function configure() {
  if (!pack) return
  for (const a of actors) a.dispose()
  actors = []
  const count = Number($('count').value)
  const z = Number($('origin').value)
  for (let i = 0; i < count; i++) {
    const origin = [0, 0, z + (i - (count - 1) / 2) * 1.34]
    const a = pack.create({ origin, runway: count > 1 ? 0.78 : 2.34 })
    world.scene.add(a.group)
    actors.push(a)
  }
  shadow.bind(actors)
  enable(true)
  select(false, !reduce.matches)
  $('load').hidden = true
  report($('result'), '已載入 ' + pack.count + ' 隻，起點中心 Z = ' + z.toFixed(1) + ' m')
  document.body.dataset.ready = 'yes'
}
function release() {
  play(false)
  enable(false)
  pack?.dispose()
  shadow.clear()
  pack = null
  actors = []
  document.body.dataset.ready = 'removed'
  document.body.dataset.state = 'removed'
  delete document.body.dataset.frame
  delete document.body.dataset.position
  document.body.dataset.count = 0
  report($('state'), '未載入')
  report($('motion'), '')
  report($('result'), '場景中沒有生物。可重新載入。')
  changed = true
}
async function reload() {
  if (busy || dead) return
  busy = true
  $('settings').disabled = true
  if (pack) release()
  report($('load'), '正在核對模型與動作…')
  $('load').hidden = false
  try {
    const next = await kit.load()
    if (dead) {
      next.dispose()
      return
    }
    pack = next
    configure()
    $('settings').disabled = false
  } catch (e) {
    fail(e)
  } finally {
    busy = false
  }
}
function bind() {
  world.controls.addEventListener('change', () => (changed = true))
  $('nature').onclick = () => select(false, true)
  $('hop').onclick = () => {
    action = $('clipPick').value = 'hop'
    select(true, true)
  }
  $('clipPick').onchange = () => {
    action = $('clipPick').value
    select(true, true)
  }
  $('play').onclick = () => {
    if (hop && actors[0].frame === endFrame()) select(true, true)
    else play(!playing)
  }
  $('reset').onclick = () => select(hop, false)
  $('camera').onclick = home
  const changeDistance = value => {
    moveObserver(value)
    if (!playing) play(true)
    updateLabels()
  }
  $('distance').oninput = e => changeDistance(e.target.valueAsNumber)
  for (const b of document.querySelectorAll('[data-range]'))
    b.onclick = () => changeDistance(Number(b.dataset.range))
  $('scrub').oninput = e => {
    for (const a of actors) a.inspect(e.target.valueAsNumber, action)
    play(false)
    updateLabels()
    changed = true
  }
  $('count').onchange = $('origin').onchange = configure
  $('remove').onclick = release
  $('reload').onclick = reload
  canvas.addEventListener('webglcontextlost', () => {
    if (!dead) fail(Error('顯示環境已中斷。請重新開啟頁面。'))
  })
  canvas.addEventListener('keydown', e => {
    if (dead || !actors.length) return
    const { controls, camera } = world
    const orbit = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    if (e.key === 'Home') {
      home()
      e.preventDefault()
      return
    }
    if (e.key === 'ArrowLeft') orbit.theta -= 0.12
    else if (e.key === 'ArrowRight') orbit.theta += 0.12
    else if (e.key === 'ArrowUp') orbit.phi -= 0.1
    else if (e.key === 'ArrowDown') orbit.phi += 0.1
    else if (e.key === '+' || e.key === '=') orbit.radius *= 0.9
    else if (e.key === '-') orbit.radius *= 1.1
    else return
    e.preventDefault()
    camera.position.setFromSpherical(orbit).add(controls.target)
    controls.update()
  })
  resize = new ResizeObserver(() => {
    world.resize()
    changed = true
  })
  resize.observe(canvas.parentElement)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) play(false)
  })
  addEventListener('pagehide', e => {
    if (e.persisted) {
      play(false)
      return
    }
    if (dead) return
    dead = true
    cancelAnimationFrame(frameId)
    resize.disconnect()
    pack?.dispose()
    shadow.dispose()
    world.dispose()
  })
}
async function init() {
  center = new T.Vector3()
  visitor = new T.Vector3()
  world = stage(canvas)
  shadow = contacts(world.scene)
  bind()
  await reload()
  if (!dead) frameId = requestAnimationFrame(loop)
}
init().catch(fail)
