import {frameMeter} from './frame-meter.js'
import { cafeX, marketX, plazaHalfWidth, groveX, onQuay } from './plaza.js'
import { springView } from './valley.js'
import { landmarkStops } from './landmarks.js'
import { setupPlan } from './plan.js'
import { railPins, railPath, stations } from './rail.js'
import { coastalCats, catActions } from './cats.js'
import * as T from './three.module.min.js'
import { fleet } from './fleet.js'
import { coastLight, createCityLight, setupLighting, fogDensity, loadEnvironment } from './lighting.js'
import { buildAir } from './air.js'
import { keeper } from './mio.js'
import { lighthouseGround, causeway, northGround, southGround } from './scenery.js'
import { districtGround, districtBlocked } from './districts.js'
import {stage, milestone, paint, pause, progressive, prebuilt, districtData} from './startup.js'
import {debug, englishUI, requestedHour, requestedView, requestedCat, destination, linkOptions, statsRequested, settingsRequested} from './options.js'
import {lightingPanel} from './lighting-panel.js'
import {paintLamplight} from './lamplight.js'
import {createTown} from './town-scene.js'
import {prepareMaterials} from './materials.js'
import {linkPrograms} from './programs.js'

stage('navigation and modules')
const $ = (s) => document.querySelector(s),
  pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos,
  V = T.Vector3
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(63, 1, 0.065, 1200)
let r
try {
  r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
} catch (e) {
  $('#err').textContent = englishUI
    ? 'WebGL 2 is unavailable. Enable hardware acceleration and reload.'
    : '此瀏覽器無法啟動 WebGL 2。請開啟硬體加速，再重新載入。'
  throw e
}
document.body.prepend(r.domElement)
const resize = () => {
  cam.aspect = innerWidth / innerHeight
  cam.fov = cam.aspect < 1 ? 78 : 62
  cam.updateProjectionMatrix()
  r.setPixelRatio(Math.min(1.55, devicePixelRatio, 2000 / innerWidth))
  r.setSize(innerWidth, innerHeight)
}
resize()
window.onresize = resize
loadEnvironment(scene)
await paint()
const town = await createTown(scene, cam, name => (stage(name), paint()), createCityLight())
const {populate, foliage, coast, trees, garden, batches, twilight, texture, rnd,
  hallBays, hallPosts, hallRows, stallRows, quayBeds, quayLamps,
  sky, water, ground, dust, prior, mirrorCam, reflect,
  animateDistricts, animateHarbour, seaBreeze} = town
const lighting = setupLighting(scene, cam, r, twilight, sky, water)
const {setHour, districtShadows} = lighting
let extension = {free:()=>false, height:()=>0, animate:()=>{}}
const loading = {pause, prebuilt, districtData}
if (!progressive) extension = await populate(loading)
foliage()
stage('foliage')
const sail = fleet({ T, scene, texture, twilight })
const {emitOuter, bounce, roughStone} = prepareMaterials(scene, town, stage)
paintLamplight(scene, town.detail.groups)
let hour = 0
// The button names the light it switches to.
const lightLabel = () => (englishUI ? ['Dusk', 'Night', 'Day'] : ['黃昏', '夜晚', '白晝'])[hour]
function changeLight(next = (hour + 1) % 3) {
  hour = next
  setHour(hour, air)
  panel.setDusk(hour > 0)
  prior.makeScale(0, 0, 0)
  $('#light').classList.toggle('on', hour > 0)
  $('#light').textContent = lightLabel()
}
$('#light').onclick = () => changeLight()
const panel = lightingPanel(englishUI, resetControls, values => {
  lighting.updateSettings(values)
  prior.makeScale(0,0,0)
})
// Ground routes obey pedestrian clearance. Only authored jumps cross furniture.
const { cats, animateCats, syncHerd, cueJump } = coastalCats({
  T, scene, cam, rnd,
  walkable: (x, z) => free(x, z) && surfaceY(x, z) < 0.05,
})

// First person walkthrough and map view
// The nine landmarks, 01 to 09.
const [sanctuary, temple, windmill, observatory, monastery, theatre] = landmarkStops.map(([, ...point]) => point)
const views = [
  [-0.3, 9, 0.004, 0.17],
  sanctuary,
  temple,
  windmill,
  springView,
  observatory,
  monastery,
  [126.9, 213, 1.998, .34],
  theatre,
]
// The harbour town keeps its own places in the travel menu.
const townStops = [
  ['三拱咖啡屋', 'Café', cafeX(-17.9), 8.45, -0.25, 0.148],
  ['玻璃市集', 'Market', marketX(7.91), 8.85, -1.006, 0.106],
  ['檸檬梯田', 'Terraces', -58.4, -10, -1.53, 0.02],
  ['晾網埠', 'Net Wharf', -42.4, 28.12, -2.14, 0.015],
  ['晚霞巷', 'Sunset lane', -46.2, 2.65, -0.064, 0.21],
]
let yaw = 0,
  pitch = 0,
  pos = new V(),
  air = false,
  hidden = false,
  keys = {},
  joy = [0, 0],
  drag = null,
  stick = null,
  active = 0
const tabs = [...document.querySelectorAll('#places button')]
let closeCat = -1,
  orbit = 0.78,
  elev = 0.154
const catButton = document.createElement('button'),
  catLabel = document.createElement('button'),
  catJump = document.createElement('button'),
  catTools = document.createElement('nav')
catTools.id = 'catTools'
catJump.id = 'catJump'
catJump.title = 'J'
catJump.onclick = () => cueJump(cats[closeCat])
catLabel.setAttribute('aria-label', englishUI ? 'Next cat' : '下一隻貓')
catButton.id = 'catButton'
catButton.title = 'C'
catLabel.id = 'catLabel'
$('#air').after(catButton)
catTools.append(catLabel, catJump)
document.body.append(catTools)
const hint = $('#hint')
const standardHint = () =>
  englishUI
    ? 'WASD Move · Drag to look · Shift Run<br>1–9 Places · F Fly · V Views · M Aerial · L Light · H Hide UI'
    : 'WASD 移動　拖曳環視　Shift 快走<br>1–9 切換地點　F 飛行　V 取景　M 鳥瞰　L 時段　H 淨景'
const galleryLink = $('header a + a')
const gallery = new URL('./showcase.html', location.href)
gallery.search = linkOptions().toString()
if (englishUI) {
  galleryLink.textContent = 'Asset gallery'
}
catButton.textContent = englishUI ? 'Cats' : '看貓'
catTools.hidden = true
function inspectCat(index = 0) {
  mode(false)
  closeCat = (index + cats.length) % cats.length
  const cat = cats[closeCat]
  cat.clearance = undefined
  cat.follow = cat.root.position.clone()
  // Watch from the open side of the bench or aisle. Keep this bearing when the cat turns.
  orbit = cat.home.perch?.view ?? 0.65
  elev = 0.24
  const link = new URL(gallery)
  link.searchParams.set('cat', closeCat)
  galleryLink.href = link + '#cat'
  $('#walk').classList.remove('on')
  catButton.classList.add('on')
  $('#stick').style.visibility = 'hidden'
  catTools.hidden = hidden
  catCamera(0)
  hint.innerHTML = englishUI
    ? 'Drag to orbit · ← → Switch cats · J Jump<br>C Walk · L Light · H Hide UI'
    : '拖曳環視　← → 切換貓咪　J 跳躍<br>C 步行　L 時段　H 淨景'
}
const followTarget = new V()
function catCamera(dt) {
  const cat = cats[closeCat], { home, act, follow: p } = cat
  const action = catActions[act][englishUI ? 1 : 0]
  const caption = englishUI ? `${home.en} · ${home.areaEn} · ${action}  ›` : `${home.name} · ${home.area} · ${action}　›`
  if (catLabel.textContent !== caption) catLabel.textContent = caption
  const prompt = home.perch ? cat.perched ? ['跳下來','Jump down'] : ['跳上去','Jump up'] : ['撲蝶','Pounce']
  const label = cat.requested ? (englishUI ? 'Ready…' : '準備中…') : prompt[englishUI ? 1 : 0]
  if (catJump.textContent !== label) catJump.textContent = label
  catJump.disabled = !!(cat.jump || cat.requested)
  // Wide shots hold the arc in view. On phones follow the moving cat
  // more closely so neither end of the leap leaves the narrow frame.
  const portrait = cam.aspect < 0.85
  const target = followTarget.copy(cat.root.position)
  if (cat.jump) {
    const { from, to } = cat.jump
    target.set((from.x + to.x) / 2, (from.y + to.y) / 2 + 0.23, (from.z + to.z) / 2)
    if (portrait) target.lerp(cat.root.position, 0.7)
  }
  p.lerp(target, 1 - Math.exp(-dt * (portrait ? 13 : 7)))
  const gaze = orbit
  const radius = cat.jump ? 2.15 : cat.perched ? 1.38 : 1.48 * cat.size
  cat.radius = T.MathUtils.lerp(cat.radius ?? radius, radius, 1 - Math.exp(-dt * 6))
  const R = cat.radius
  let dx = R * sin(gaze),
    dz = R * cos(gaze)
  let limit = 1
  for (let i = 1; i <= 15; i++)
    if (!cat.jump && !cat.perched && !free(p.x + (dx * i) / 15, p.z + (dz * i) / 15)) {
      limit = Math.max(0.39, (i - 1) / 15)
      break
    }
  cat.clearance =
    cat.clearance === undefined
      ? limit
      : Math.min(limit, cat.clearance + (limit - cat.clearance) * (1 - Math.exp(-dt * 5)))
  const d = cat.clearance
  const rise = portrait ? 0.32 : 0
  cam.position.set(p.x + dx * d, p.y + 0.285 * cat.size + R * (elev + rise) + (1 - d) * 0.72, p.z + dz * d)
  cam.lookAt(p.x, p.y + 0.249 * cat.size, p.z)
}
catLabel.onclick = () => inspectCat(closeCat + 1)
catButton.onclick = () => (closeCat < 0 ? inspectCat() : mode(false))
function select(i) {
  active = i
  tabs.forEach((b, k) => b.classList.toggle('on', i === k))
}
const WALK_SPEED = 10.2,
  RUN_SPEED = 18
let flying = false,
  walkYaw = 0,
  walkPitch = 0,
  lift = 0
const flyButton = $('#fly'),
  vertical = $('#vertical')
// Survey views set the starting pose of the existing free camera.
// Walk mode always restores the last safe position on the paving or bridge.
const surveys = [
  [3.26, 2.34, 12, -1.36, 0.176, '檸檬港灣', 'Lemon quay'],
  [-11.5, 7.42, 37, -0.284, -0.017, '港灣全景', 'Harbour'],
  [143, 9, 210, 1.29, .23, '三環燈塔', 'Lighthouse', 'light'],
  [139, 28, -72, 1.36, -0.27, '水車磨坊', 'Watermill', 'mill'],
  [8, 13.51, 3.27, -0.17, 0.092, '屋頂花園', 'Roof gardens'],
  [cafeX(-7.53), 2.95, 2.18, 1.001, 0.084, '三拱咖啡屋', 'Café terrace', 'cafe'],
  [0.08, 1.68, 3.92, pi, 0.086, '望海棧橋', 'Fishing pier'],
  [-18, 28, 48, 0.615, -0.558, '晚霞巷與晾網埠', 'Sunset lane', 'west'],
  [-35, 20, 0, 0.82, -0.55, '檸檬梯田', 'Lemon terraces', 'orchard'],
  [-26, 10, 44, 0.76, -0.47, '晾網埠', 'Net Wharf', 'wharf'],
  [168, 36, -61, -0.4, -0.59, '霧泉里', 'Mist springs', 'springs'],
  [0, 16.9, -46.6, pi, -0.28, '山城眺台', 'Hill lookout'],
  [25, 26, 106, -0.29, -0.69, '南岸吊橋', 'South crossing'],
  [33, 29, 47, 0.68, -0.39, '海岸鳥瞰', 'Bay aerial'],
  [marketX(14), 4.55, 13.6, -0.245, -0.23, '市集外廊', 'Market frontage', 'market'],
  [marketX(8), 1.75, -3, -pi / 2, -0.032, '玻璃市集', 'Market hall', 'hall'],
  [137, 50, -162, -0.85, -0.25, '鏡湖觀瀑台', 'Mirror Lake lookout', 'falls'],
  [150, 49, -154, -0.16, -0.15, '翡翠瀑布', 'Emerald Falls', 'streams'],
  [109, 32, 218, -1.713, -.21, '燈塔公會旗', 'Guild pennant', 'flag'],
  [-126,36,48,1.02,-.59,'漁人港','Fishermen’s harbour','port'],
  [-169,59,-109,.48,-.49,'薰衣草與風車','Lavender fields','farm'],
  [-20,53,-60,0,-.61,'千階山城','Hilltown','hill'],
  [146,33,-69,.75,-.32,'霧溪拱橋','Mist brook viaduct','rail'],
  [136,37,69,-.89,-.47,'白岩東岬','Marble cape','cape'],
  [-175,13,98,2.52,-.36,'月牙海灣','Crescent beach','beach'],
  [-37,17,144,-2.37,-.42,'水上別墅','Lagoon villas','lagoon'],
  [135,40,185,-.55,-.55,'白貓島','Whitecat Island','island'],
  [170,17,185,1.99,-.21,'引航燈橋','Lantern bridge','beacon'],
  [-4.34, 5.64, -4.62, -.44, -.40, '傳送門近景', 'Gate detail', 'gate-detail'],
  [0, 3.6, 1.3, 0, .06, '傳送門全景', 'Transfer gate', 'gate'],
]
if (debug) surveys.push([-9.9, .72, 1.3, 2.34, -.75, '石灰岩地磚', 'Limestone paving', 'stone'])
let survey = -1
const surveyButton = document.createElement('button')
surveyButton.id = 'survey'
surveyButton.title = 'V'
surveyButton.textContent = englishUI ? 'Scenic view' : '取景'
surveyButton.hidden = true
vertical.before(surveyButton)
const flightHints = () =>
  englishUI
    ? 'WASD Fly · Drag to look · Shift Boost<br>E Rise · Q Descend · V Scenic view · F Walk'
    : 'WASD 飛行　拖曳環視　Shift 加速<br>E 上升　Q 下降　V 取景　F 返回步行'
function nextSurvey() {
  if (!flying) flyMode()
  survey = (survey + 1) % surveys.length
  const [x, y, z, a, p, name, label] = surveys[survey]
  cam.position.set(x, y, z)
  yaw = survey === 0 && cam.aspect < 1 ? -1.69 : a
  pitch = p
  surveyButton.textContent = (englishUI ? label : name) + '  ›'
  prior.makeScale(0, 0, 0)
}
surveyButton.onclick = nextSurvey

// Preview controls keep the same base colour and camera for each comparison.
const comparisons = new Map()
if (debug) {
  const bar = document.createElement('nav')
  bar.id = 'material-preview'
  bar.setAttribute('aria-label', englishUI ? 'Material comparison' : '材質比較')
  $('header').append(bar)
  const closeup = document.createElement('button')
  closeup.textContent = englishUI ? 'Paving' : '地磚近景'
  closeup.onclick = () => {
    survey = surveys.length - 2
    nextSurvey()
  }
  bar.append(closeup)
  function compare(key, label, apply) {
    const button = document.createElement('button')
    button.textContent = key + ' ' + label
    button.setAttribute('aria-pressed', 'true')
    button.classList.add('on')
    button.onclick = () => {
      const enabled = button.classList.toggle('on')
      button.setAttribute('aria-pressed', String(enabled))
      apply(enabled)
    }
    comparisons.set('Key' + key, button)
    bar.append(button)
  }
  compare('B', englishUI ? 'Normals' : '凹凸', on => { ground.material.normalScale.setScalar(+on) })
  compare('T', englishUI ? 'Roughness' : '粗糙度', on => { roughStone.value = +on })
  compare('G', englishUI ? 'Bounce' : '反彈光', on => { bounce.value = +on })
}

function flyMode() {
  if (flying) {
    mode(false)
    return
  }
  const view = cam.getWorldDirection(new V())
  mode(false)
  walkYaw = yaw
  walkPitch = pitch
  yaw = Math.atan2(-view.x, -view.z)
  pitch = Math.asin(T.MathUtils.clamp(view.y, -1, 1))
  flying = true
  $('#walk').classList.remove('on')
  flyButton.classList.add('on')
  vertical.hidden = hidden
  surveyButton.hidden = hidden
  hint.innerHTML = flightHints()
}
flyButton.onclick = flyMode
for (const b of vertical.children) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    lift = Number(b.value)
  }
  b.onlostpointercapture = b.onpointerup = b.onpointercancel = () => (lift = 0)
}
// Project the four stations and rail route onto the nine-district overview.
const pins = document.createElement('div')
pins.id = 'pins'
document.body.append(pins)
{
  const route = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  route.setAttribute('aria-hidden', 'true')
  for (const stroke of ['#513255','#ffebc8']) {
    const line = document.createElementNS(route.namespaceURI, 'polyline')
    line.setAttribute('stroke', stroke)
    route.append(line)
  }
  pins.append(route)
  for (const [name, x, z, angle] of stations) {
    const pin = document.createElement('button')
    pin.textContent = name
    pin.onclick = () => visit(x, z, angle)
    pins.append(pin)
  }
}
function frameBay() {
  cam.position.set(0, 70 + 405 / Math.max(0.4, Math.min(1, cam.aspect)), 20.01)
  cam.lookAt(0, 0, 20)
  cam.updateMatrixWorld()
  const project = point => {
    const v = new V(...point).project(cam)
    return [(1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2]
  }
  const points = railPath.map(point => project(point).join(',')).join(' ')
  for (const line of pins.firstChild.children) line.setAttribute('points', points)
  railPins.forEach((point, i) => {
    const [x, y] = project(point)
    const pin = pins.children[i + 1]
    pin.style.left = x + 'px'
    pin.style.top = y + 'px'
    pin.textContent = innerWidth < 650 ? String(i + 1) : stations[i][0]
    pin.title = stations[i][0]
    pin.setAttribute('aria-label', pin.title)
  })
}
window.addEventListener('resize', () => {
  if (air) frameBay()
})
function mode(a) {
  if (flying) {
    yaw = walkYaw
    pitch = walkPitch
  }
  flying = false
  lift = 0
  vertical.hidden = true
  surveyButton.hidden = true
  flyButton.classList.remove('on')
  hint.innerHTML = a ? (englishUI ? 'Click to travel · M Walk' : '九區全圖　點選地面移動　M 返回') : standardHint()
  closeCat = -1
  galleryLink.href = gallery
  catTools.hidden = true
  catButton.classList.remove('on')
  air = a
  $('#air').classList.toggle('on', air)
  $('#walk').classList.toggle('on', !air)
  $('#stick').style.visibility = a ? 'hidden' : ''
  pins.hidden = !a || hidden
  scene.fog.density = fogDensity(a, twilight.value)
  joy = [0, 0]
  if (air) frameBay()
}
function warp(i) {
  if (!extension.stops && i) return
  mode(false)
  prior.makeScale(0, 0, 0)
  let [x, z, y, p] = views[i]
  pos.set(x, 1.62, z)
  yaw = y
  pitch = p
  select(i)
}
function visit(x, z, angle = 0, tilt = -0.09) {
  mode(false)
  pos.set(x, 1.62, z)
  yaw = angle
  pitch = tilt
  select(landmarkAt(x, z))
}
const plan = setupPlan(() => flying ? cam.position : pos, resetControls, englishUI)
function setupTravel() {
  const menu = $('#fastTravel')
  menu.add(new Option(englishUI ? 'Fast travel' : '快速移動', ''))
  menu.ariaLabel = menu.options[0].textContent
  const town = document.createElement('optgroup')
  town.label = englishUI ? 'Harbour town' : '港灣小鎮'
  townStops.forEach(([name, label], i) => town.append(new Option(englishUI ? label : name, 'town' + i)))
  menu.append(town)
  const groups = new Map([[0, englishUI ? 'Districts' : '各區入口'], [9, englishUI ? 'Railway' : '山谷鐵路'],
    [13, englishUI ? 'Landmarks' : '自然與建築'], [22, englishUI ? 'Coast and bridges' : '海岸與橋梁']])
  let group
  extension.stops.forEach(([name], i) => {
    if(groups.has(i)) {
      group = document.createElement('optgroup')
      group.label = groups.get(i)
      menu.append(group)
    }
    group.append(new Option(name, i))
  })
  menu.onchange = () => {
    if (menu.value.startsWith('town')) visit(...townStops[Number(menu.value.slice(4))].slice(2))
    else if (menu.value !== '') visit(...extension.stops[Number(menu.value)].slice(1))
    menu.value = ''
    menu.blur()
  }
  menu.hidden = false
}
tabs.forEach((b, i) => (b.onclick = () => warp(i)))
$('#air').onclick = () => mode(true)
$('#walk').onclick = () => mode(false)
function toggle() {
  hidden = !hidden
  pins.hidden = !air || hidden
  vertical.hidden = hidden || !flying
  surveyButton.hidden = hidden || !flying
  catTools.hidden = hidden || closeCat < 0
  for (let s of ['header', 'footer', '#stick']) $(s).hidden = hidden
  document.querySelectorAll('header,footer,#stick').forEach((e) => (e.style.display = hidden ? 'none' : ''))
}
$('#hide').onclick = toggle
onkeydown = (e) => {
  if (plan.open || train.open) return
  if (e.code==='KeyP' && !e.ctrlKey && !e.metaKey && !e.altKey){
    if(!e.repeat) meter.toggle()
    return
  }
  if (e.code === 'KeyO' && !e.ctrlKey && !e.metaKey && !e.altKey && mio.panel.hidden) {
    if (!e.repeat) panel.toggle()
    return
  }
  if (e.target.closest?.('#lighting-panel,select')) return
  if (!mio.panel.hidden) {
    if (e.code === 'Escape') mio.leave.click()
    return
  }
  keys[e.code] = true
  if (e.repeat) return
  if (/^Digit[1-9]$/.test(e.code)) warp(Number(e.code.slice(-1)) - 1)
  if (
    !['ArrowLeft', 'ArrowRight'].includes(e.code) &&
    ['KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code) &&
    (air || closeCat >= 0)
  )
    mode(false)
  if (e.code === 'KeyL') changeLight()
  comparisons.get(e.code)?.click()
  if (e.code === 'KeyM') mode(!air)
  if (e.code === 'KeyH' || (hidden && e.code === 'Escape')) toggle()
  if (e.code === 'KeyF') flyMode()
  if (e.code === 'KeyV') nextSurvey()
  if (flying && e.code === 'Escape') mode(false)
  if (e.code === 'KeyR') warp(0)
  if (e.code === 'KeyC') closeCat < 0 ? inspectCat() : mode(false)
  if (e.code === 'KeyJ' && closeCat >= 0) cueJump(cats[closeCat])
  if (closeCat >= 0 && (e.code === 'ArrowRight' || e.code === 'ArrowLeft'))
    inspectCat(closeCat + (e.code === 'ArrowRight' ? 1 : -1))
  if (closeCat >= 0 && e.code === 'Escape') mode(false)
}
onkeyup = (e) => (keys[e.code] = false)
function resetControls() {
  keys = {}
  drag = null
  joy = [0, 0]
  lift = 0
}
window.onblur = resetControls
const canvas = r.domElement
canvas.onpointerdown = (e) => {
  if (hidden && !flying) {
    toggle()
    return
  }
  if (air) {
    const ray = new T.Raycaster()
    ray.setFromCamera({ x: 2 * e.clientX / innerWidth - 1, y: 1 - 2 * e.clientY / innerHeight }, cam)
    const target = new V()
    for (let i = 0; i < 6; i++) {
      ray.ray.at((target.y - ray.ray.origin.y) / ray.ray.direction.y, target)
      target.y = surfaceY(target.x, target.z)
    }
    if (free(target.x, target.z)) visit(target.x, target.z)
  }
  if (air) return
  canvas.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY, e.pointerId]
  if (hidden) drag.tap = true
}
canvas.onpointermove = (e) => {
  if (drag && e.pointerId === drag[2] && !air) {
    if (closeCat >= 0) {
      orbit -= (e.clientX - drag[0]) * 0.007
      elev = T.MathUtils.clamp(elev + (e.clientY - drag[1]) * 0.004, -0.105, 1.44)
    } else {
      yaw -= (e.clientX - drag[0]) * 0.005
      pitch = T.MathUtils.clamp(
        pitch - (e.clientY - drag[1]) * 0.004,
        flying ? -1.563 : -1.32,
        flying ? 1.563 : 1.2,
      )
    }
    drag = [e.clientX, e.clientY, e.pointerId]
  }
}
canvas.onpointerup = () => {
  if (drag?.tap) toggle()
  drag = null
}
canvas.onpointercancel = () => (drag = null)
let pad = $('#stick')
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId)
  stick = e.pointerId
  pad.onpointermove(e)
}
pad.onpointermove = (e) => {
  if (e.pointerId !== stick) return
  let b = pad.getBoundingClientRect(),
    x = e.clientX - b.left - 51,
    y = e.clientY - b.top - 51,
    k = Math.max(32, Math.hypot(x, y))
  joy = [x / k, -y / k]
  $('#dot').style.transform = 'translate(' + joy[0] * 32 + 'px,' + -joy[1] * 32 + 'px)'
}
pad.onpointerup = pad.onpointercancel = () => {
  joy = [0, 0]
  stick = null
  $('#dot').style.transform = ''
}
const blocks = [
  [4.01, 4.85, 9, 9.95],
  [-4.63, -3.67, 8.99, 9.98],
  [19.12, 20.08, 8.95, 10],
  [-39, -28.9, 7.42, 8.65],
  [cafeX(-22), cafeX(-8), -11, -7.01],
  [-4.8, 4.8, -10, -5.3],
  [marketX(8.65), marketX(25.35), stallRows[0] - 0.97, stallRows[0] + 1.07],
  [marketX(8.65), marketX(25.35), -9.7, stallRows[1] + 1.07],
  [marketX(26.19), marketX(27.11), 1.74, 2.66],
  [cafeX(-21), cafeX(-17), -0.91, 1.65],
  [cafeX(-15), cafeX(-11), -0.91, 1.65],
]
for (let x of [-21.15, -17.05, -12.95, -8.85].map(cafeX)) blocks.push([x - 0.72, x + 0.72, -3.72, -2.28])
for (let x of [-22, -8.3].map(cafeX)) {
  // Leave a gap between the pots and trees, plus the main walk to the south.
  blocks.push([x - 0.68, x + 0.68, 1.65, 2.99], [x - 0.68, x + 0.68, 3.92, 5.22])
}
for (let x of quayBeds) blocks.push([x - 1.3, x + 1.3, 9.25, 10])
for (let x of [-23, -7, 6, 24]) blocks.push([x - 1.25, x + 1.25, 7.63, 8.93])
for (let x of hallBays) for (let z of hallRows) blocks.push([x - 1.65, x + 1.65, z - 0.78, z + 0.78])
for (let x of hallPosts) blocks.push([x - 0.29, x + 0.29, 2.85, 3.57])
blocks.push([cafeX(-10.61), cafeX(-9.18), 0.35, 1.22])
for (let s of [-1, 1]) {
  const x = s * groveX
  blocks.push([x - 1.15, x + 1.15, -7.48, -5.78], [s * 4.5 - 0.63, s * 4.5 + 0.63, -7.28, -5.22])
}
blocks.push([-1.6, 1.6, -48, -47.04])
for (let x of [-21.3, -8.65].map(cafeX)) blocks.push([x - 0.4, x + 0.4, -8.98, -5.93])
for (let x of [-22, -17, -11, -8].map(cafeX)) blocks.push([x - 0.61, x + 0.61, -2.59, -1.41])
for (let x of quayLamps) blocks.push([x - 0.31, x + 0.31, 9.19, 10])
blocks.push(
  [4.65, 6.78, 21.94, 23.99],
  [-5.88, -3.82, 24.886, 26.8],
  [-1.94, -0.64, 18.04, 19.36],
  [0.63, 1.94, 14.65, 15.94],
  [-6.79, -3.17, 21.98, 23.86],
  [-6.79, -5.4, 23.8, 24.8],
  [4.42, 6.85, 24.84, 26.8],
)
function free(x, z) {
  if (lighthouseGround(x,z) !== null) return true
  if (extension.free(x, z)) return true
  const deck = (Math.abs(x) < 1.52 && z >= 9.3 && z < 26.24) || (Math.abs(x) < 6.26 && z > 22.49 && z < 26.24)
  return (
    (onQuay(x, z) || deck || northGround(x, z) !== null || southGround(x, z) !== null ||
      causeway(x, z).inside || districtGround(x, z) !== null) &&
    !blocks.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) &&
    !districtBlocked(x, z)
  )
}
// Walking height: the bridge deck, then the district paving, else the square at sea level.
function surfaceY(x, z) {
  const reef = lighthouseGround(x,z)
  if (reef !== null) return reef
  const bridge = causeway(x, z)
  if (bridge.inside) return bridge.y
  return northGround(x, z) ?? southGround(x, z) ?? districtGround(x, z)?.y ?? extension.height(x, z)
}
// Terrace edges and parapets: refuse a step that would climb or drop more than a stair riser.
const passable = (x, z, y) => free(x, z) && Math.abs(surfaceY(x, z) - y) < 0.45
function zoneAt(x, z) {
  if (lighthouseGround(x,z) !== null) return 7
  if (extension.free(x, z)) {
    if (x > 164 && x < 191 && z > -96 && z < -64) return 4
    return -1
  }
  const district = districtGround(x, z)
  if (district && !onQuay(x, z)) return district.zone
  if (causeway(x, z).inside && x > 27.2) return -1
  if (z > 9.32) return 0
  return x < -plazaHalfWidth ? 1 : x > plazaHalfWidth ? 2 : 0
}
// Which numbered landmark the visitor has reached, or -1 between them.
function landmarkAt(x, z) {
  const zone = zoneAt(x, z)
  if (zone === 0 || zone === 4 || zone === 7) return zone
  return views.findIndex(([u, v], i) => i !== 0 && i !== 4 && i !== 7 && Math.hypot(x - u, z - v) < 14)
}
const mio = keeper(T, englishUI, twilight)
// Short ferry transfer between the square's pier and the outer promenade.
const ferry = $('#ferry')
const train = $('#train')
function currentStation() {
  return stations.findIndex(([, x, z]) => Math.hypot(pos.x - x, pos.z - z) < 3.2)
}
function chooseStation(origin) {
  resetControls()
  $('#trainTitle').textContent = stations[origin][0] + (englishUI ? ' · Choose destination' : '　選擇目的地')
  const route = $('#trainRoute')
  route.replaceChildren()
  stations.forEach(([name, ...point], i) => {
    const b = document.createElement('button')
    b.disabled = i === origin
    b.textContent = name + (b.disabled ? (englishUI ? ' · Here' : '　本站') : '')
    b.onclick = () => {
      train.close()
      visit(...point)
    }
    route.append(b)
  })
  $('#trainClose').textContent = englishUI ? 'Cancel' : '取消'
  train.showModal()
}
ferry.onclick = () => {
  const origin = currentStation()
  if (origin >= 0) return chooseStation(origin)
  const returning = pos.z > 60
  warp(0)
  if (returning) pos.set(0, 1.62, 23.7)
  else {
    pos.set(-14, 1.62, 69)
    yaw = pi
    pitch = 0.24
  }
}
// A thin beam returns to the chair beside the square after the trial.
const beacon = new T.Mesh(
  new T.CylinderGeometry(0.11, 0.04, 1, 12),
  new T.MeshBasicMaterial({ color: 0xffe38e, transparent: true, opacity: 0.38, depthWrite: false, blending: T.AdditiveBlending }),
)
const lantern = new V(116, 26, 218), chair = new V(6, 0.8, 8)
beacon.position.lerpVectors(lantern, chair, 0.5)
beacon.scale.y = lantern.distanceTo(chair)
beacon.quaternion.setFromUnitVectors(new V(0, 1, 0), lantern.clone().sub(chair).normalize())
scene.add(beacon)
// While building districts, render on input instead of submitting an
// identical camera view after every yield. Resume animation on publication.
let assembling = false, firstFrame = true
const loadingCamera = new T.Matrix4()
let last = performance.now()
const meter=frameMeter(r,englishUI,statsRequested,debug,lighting.cascades)
function tick(now) {
  let t = now * 0.001,
    dt = Math.min(0.09, (now - last) * 0.001)
  last = now
  if (!mio.panel.hidden) {
    meter.begin()
    mio.animate(t, dt, cam)
    illustrate(mio.room)
    meter.end(mio.room)
    requestAnimationFrame(tick)
    return
  }
  beacon.visible = mio.cleared
  if (!air && closeCat < 0) {
    let dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy[0],
      dz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy[1]
    const fast = keys.ShiftLeft || keys.ShiftRight
    cam.rotation.set(pitch, yaw, 0, 'YXZ')
    if (flying) {
      const up = (keys.KeyE || keys.Space ? 1 : 0) - (keys.KeyQ ? 1 : 0) + lift
      const delta = new V(dx, 0, -dz).applyQuaternion(cam.quaternion)
      delta.y += up
      const distance = (fast ? 36 : WALK_SPEED) * dt
      cam.position.addScaledVector(delta, distance / Math.max(1, delta.length()))
    } else {
      const distance = ((fast ? RUN_SPEED : WALK_SPEED) * dt) / Math.max(1, Math.hypot(dx, dz))
      // Keep thin railings solid even when running at low frame rates.
      const steps = Math.max(1, Math.ceil(distance / 0.16))
      const vx = (distance * (dx * cos(yaw) - dz * sin(yaw))) / steps
      const vz = (-distance * (dx * sin(yaw) + dz * cos(yaw))) / steps
      for (let step = 0; step < steps; step++) {
        if (passable(pos.x + vx, pos.z, surfaceY(pos.x, pos.z))) pos.x += vx
        if (passable(pos.x, pos.z + vz, surfaceY(pos.x, pos.z))) pos.z += vz
      }
      cam.position.copy(pos)
      cam.position.y += surfaceY(pos.x, pos.z)
      const place = landmarkAt(pos.x, pos.z)
      if (active !== place) select(place)
    }
  }
  if (assembling && closeCat < 0 && !r.shadowMap.needsUpdate) {
    cam.updateMatrix()
    if (loadingCamera.equals(cam.matrix) && mirrorCam.aspect === cam.aspect) {
      requestAnimationFrame(tick)
      return
    }
    loadingCamera.copy(cam.matrix)
  }
  meter.begin()
  const walking = !hidden && !flying && !air && closeCat < 0
  mio.enter.hidden = !walking || active !== 7 || Math.hypot(pos.x-116,pos.z-218) >= 13
  const atPier = Math.abs(pos.x) < 6.3 && pos.z > 21 && pos.z < 27
  const origin = currentStation()
  const atFerry = atPier || (Math.abs(pos.x + 14) < 3 && pos.z >= 68 && pos.z < 73)
  ferry.hidden = !walking || (!atFerry && origin < 0)
  if (!ferry.hidden) {
    const label = origin >= 0
      ? (englishUI ? 'Board train' : stations[origin][0] + '　搭乘列車')
      : atPier
        ? (englishUI ? 'Ferry to South Shore' : '搭渡船往南岸吊橋')
        : (englishUI ? 'Ferry to Square' : '搭渡船回白貓廣場')
    if (ferry.textContent !== label) ferry.textContent = label
  }
  animateCats(t)
  if (closeCat >= 0) catCamera(dt)
  syncHerd()
  sky.position.copy(cam.position)
  water.material.uniforms.t.value = t
  sail(t)
  animateHarbour(t)
  extension.animate(t)
  seaBreeze(t)
  animateAir(t)
  coast(t, cam)
  animateDistricts(t)
  sky.material.uniforms.t.value = t
  dust.position.y = 0.53 + 0.23 * sin(t * 1.4)
  trees.update(cam)
  town.detail.update(cam)
  if (firstFrame) stage('animation and trees')
  districtShadows(air, flying, extension)
  reflect(r, air, flying)
  const reflectionTriangles=r.info.render.triangles
  if (firstFrame) stage('reflections and shadows')
  illustrate(scene)
  meter.end(scene,reflectionTriangles)
  firstFrame = false
  requestAnimationFrame(tick)
}
const animateAir = buildAir({ T, scene, cam, renderer: r, twilight })
if (requestedHour > 0) changeLight(requestedHour)
const illustrate = coastLight(r, cam, twilight, lighting.settings, town.noiseField, sky.material.uniforms.t)
warp(0)
if (progressive) {
  for (const tab of tabs.slice(1)) tab.disabled = true
}
stage('lighting and controls')
await paint()
trees.update(cam)
town.detail.update(cam)
await linkPrograms(r,scene,cam)
stage('shader programs')
last = performance.now()
tick(last)
assembling = progressive
loadingCamera.copy(cam.matrix)
stage('main render submission')
$('#err').remove()
// Let the first frame reach the compositor before starting outer districts.
await new Promise(resolve=>requestAnimationFrame(resolve))
milestone('playable')
function openLinkedSettings() {
  if (settingsRequested()) panel.show()
}
window.addEventListener('hashchange', openLinkedSettings)
openLinkedSettings()
if (progressive) {
  batches.clear()
  garden.clear()
  try {
    extension = await populate(loading)
  } catch (error) {
    assembling = false
    throw error
  }
  foliage()
  stage('outer foliage')
  await pause()
  emitOuter()
  paintLamplight(scene, town.detail.groups)
  await linkPrograms(r,scene,cam)
  stage('outer programs')
  for (const tab of tabs) tab.disabled = false
  assembling = false
  stage('outer instances')
  r.shadowMap.needsUpdate = true
  prior.makeScale(0,0,0)
  await new Promise(resolve=>requestAnimationFrame(resolve))
}
milestone('complete')
setupTravel()
// ?debug exposes the camera for layout checks and screenshots.
if (debug)
  window.f041 = {
    lighting,
    renderStats:r.info.render,
    detailStats:town.detail.stats,
    walkSpeed: WALK_SPEED,
    treeCounts: trees.counts,
    stops: extension.stops,
    districtStats: extension.stats,

    cam,
    pos,
    warp,
    free,
    passable,
    surfaceY,
    zoneAt,
    landmarkAt,
    cats,
    animateCats,
    animateAir,
    hills: coast.kit.hills,
    solids: coast.kit.solids,
    look(x, y, z, a, p) {
      if (!flying) flyMode()
      cam.position.set(x, y, z)
      yaw = a
      pitch = p
    },
  }
$('#err')?.remove()
const back = document.querySelector('header a')
if (back) back.href = (englishUI ? '../../en/' : '../../') + '?floor=41#atlas'
if (englishUI) {
  document.documentElement.lang = 'en'
  if (back) back.setAttribute('aria-label', 'Return to the atlas')
  if (back) back.firstElementChild.textContent = '‹ 041  /  Atlas'
  ;['Walk', 'Fly', 'Aerial', 'Cats', lightLabel(), 'Hide UI'].forEach(
    (label, i) => (document.querySelectorAll('header nav:first-of-type button:not(#lighting-open)')[i].textContent = label),
  )
  ;['Gate', 'Sanctuary', 'Temple', 'Windmill', 'Springs', 'Observatory', 'Monastery', 'Lighthouse', 'Theatre'].forEach(
    (label, i) => (tabs[i].lastChild.textContent = label),
  )
  $('#hint').innerHTML = standardHint()
}
// Stable links to inspection views also work without exposing the debug camera.
const viewIndex = surveys.findIndex(view => view[7] === requestedView)
const requestedStop = extension.stops.find(([name]) => name === destination)
if (requestedCat !== null && cats[requestedCat]?.home) inspectCat(Number(requestedCat))
else if (requestedStop) visit(...requestedStop.slice(1))
else if (requestedView === 'map') mode(true)
else if (viewIndex >= 0) {
  survey = viewIndex - 1
  nextSurvey()
}
