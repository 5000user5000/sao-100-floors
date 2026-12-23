import * as T from './three.module.min.js'
import { residents, catActions } from './cats.js'
import {downloadAlbedo} from './assets/materials/building.js'
import { catalogue, components, previewLibrary } from './assets/registry.js'
import { detailLevel, edges } from './detail.js'
import { levelAt } from './assets/vegetation/trees.js'
import { surfaceAtlas } from './assets/materials/surfaces.js'

const $ = id => document.getElementById(id)
import {linkOptions} from './options.js'
const options = linkOptions(true)
const coast = document.querySelector('header a')
const coastURL = () => './' + (options.size ? '?' + options : '')
coast.href = coastURL()
const surfaces = surfaceAtlas()
const [atlas, limestone] = await Promise.all([
  surfaces.ready, new T.TextureLoader().loadAsync('./assets/limestone.webp').catch(()=>null),
])
if (limestone) limestone.colorSpace = T.SRGBColorSpace
const stage = $('stage'), get = previewLibrary(surfaces,limestone)
const scene = new T.Scene(), cam = new T.PerspectiveCamera(35,1,0.01,150)
const renderer = new T.WebGLRenderer({alpha:true,antialias:true})
stage.append(renderer.domElement)
const sun = new T.DirectionalLight(0xffefd4,2.45)
sun.position.set(4,9,5)
sun.castShadow = true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5})
sun.shadow.normalBias = 0.015
scene.add(sun,new T.HemisphereLight(0xfffefa,0xc6deed,1.35))
// Metal, glaze and glass need surroundings to reflect.
const probe = await new T.TextureLoader().loadAsync('./assets/materials/harbour-probe.webp').catch(()=>null)
if (probe) {
  probe.mapping = T.EquirectangularReflectionMapping
  probe.colorSpace = T.SRGBColorSpace
  scene.environment = probe
  scene.environmentIntensity = .7
}
const stand = new T.Group()
function disc(r,y,h,color) {
  const o = new T.Mesh(new T.CylinderGeometry(r,r,h,96),new T.MeshLambertMaterial({color}))
  o.position.y = y
  o.receiveShadow = true
  stand.add(o)
}
disc(1,-0.07,0.06,0x215065)
disc(1.005,-0.04,0.024,0xdba559)
disc(1,-0.013,0.038,0xf3f1dd)
disc(0.94,0.007,0.005,0xc19550)
disc(0.932,0.01,0.004,0xf8f7eb)
scene.add(stand)
const supportsLOD = item=>item.tree || Object.hasOwn(edges,item.id)
const selected = () => catalogue.find(a=>a.id===location.hash.slice(1).split('/')[0]) || catalogue[0]
let asset = selected(), form = 0, manual = -1, wire = false
let yaw, pitch, zoom, active, scale, target, drag
function reset() {
  yaw = asset.id==='cat' ? 0.34 : 0.52
  pitch = 0.29
  zoom = 1
  if (asset.id==='cat-sign') {
    yaw = .12
    pitch = .055
  }
}
function render() {
  const {width,height} = stage.getBoundingClientRect()
  renderer.setSize(width,height,false)
  cam.aspect = width/height
  const span = asset.id==='cat' ? (action==='jump' ? 3.55 : 3) : 2.05
  const radius = scale * Math.max(2.55,span/cam.aspect) / zoom
  cam.far = Math.max(150,radius+scale*2)
  cam.updateProjectionMatrix()
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*radius,target+Math.sin(pitch)*radius,Math.cos(yaw)*Math.cos(pitch)*radius)
  cam.lookAt(0,target,0)
  renderer.render(scene,cam)
}
function pressed(parent,index) {
  Array.from($(parent).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
}
function lightStage() {
  sun.position.set(4,9,5).multiplyScalar(Math.max(1,scale/4))
  const extent = scale*1.1
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent})
  sun.shadow.camera.far = Math.max(50,scale*6)
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = scale*.004
}
$('albedo').onclick=()=>downloadAlbedo(active,asset.id+'-'+form)
function show() {
  $('albedo').hidden=true
  if (asset.id==='cat') return showCat()
  const distance = Number($('distance').value)
  const lod = !supportsLOD(asset) ? 0 : manual!==-1 ? manual : asset.tree ? levelAt(distance) : detailLevel(asset.id,distance)
  $('distance').disabled = manual!==-1
  $('metres').textContent = (manual===-1 ? distance+' m  ·  ' : '')+'LOD '+lod
  pressed('lod',manual+1)
  pressed('forms',form)
  const item = get(asset.id,form,lod)
  if (active) scene.remove(active)
  active = item.model
  $('albedo').hidden=!active.userData.albedo
  scene.add(active)
  active.traverse(o=>{if(o.isMesh) o.material.wireframe=wire})
  const ref = get(asset.id,form,0).size
  target = ref.y*0.45
  scale = Math.max(ref.x,ref.y,ref.z)
  lightStage()
  // Inscribe the full footprint, including the café's outer planters.
  stand.scale.setScalar(Math.max(Math.hypot(ref.x,ref.z)*.52,scale*.36))
  stand.position.y = -0.012*stand.scale.x
  $('height').textContent = item.size.y.toFixed(2)+' m'
  $('tris').textContent = item.triangles.toLocaleString('en-US')
  render()
}
const thumbnails = new Map()
function thumbnail(id,i) {
  const key = id+i
  if (thumbnails.has(key)) return thumbnails.get(key)
  const {model,size} = get(id,i)
  scene.add(model)
  model.traverse(o=>{if(o.isMesh) o.material.wireframe=false})
  const span = Math.max(size.x,size.y,size.z)
  const view = new T.OrthographicCamera(-0.72,0.72,0.72,-0.72,0.01,Math.max(100,4*span))
  view.zoom = 1/span
  view.updateProjectionMatrix()
  view.position.set(span,span*.8+size.y/2,span*2)
  view.lookAt(0,size.y/2,0)
  renderer.render(scene,view)
  const url = renderer.domElement.toDataURL()
  scene.remove(model)
  thumbnails.set(key,url)
  return url
}
function button(parent,text,click,src) {
  const b = document.createElement('button')
  if (src) {
    const img = new Image()
    img.alt = ''
    img.src = src
    b.append(img)
  }
  b.append(text)
  b.onclick = click
  $(parent).append(b)
  return b
}
// Four seconds at 30 fps. Keep a fractional playhead for slow motion.
const requestedCat = Number(options.get('cat'))
let resident = residents[requestedCat] ? requestedCat : 0
let action = 'jump', frame = 0, previous, animation, clip, bench
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
const actions = Object.keys(catActions)
function drawClip() {
  const index = Math.floor(frame)
  $('frame').value = index
  $('frameNumber').textContent = (index+1)+' / 120'
  clip.pose(action,frame/30)
}
function advance(now) {
  frame = (frame + Math.min(0.1,(now-(previous ?? now))/1000)*30*Number($('rate').value))%120
  previous = now
  drawClip()
  renderer.render(scene,cam)
  animation = requestAnimationFrame(advance)
}
function playback(on) {
  playing = on
  $('play').textContent = on ? '暫停' : '播放'
  cancelAnimationFrame(animation)
  previous = undefined
  if (on) animation = requestAnimationFrame(advance)
}
function showCat() {
  const cat = residents[resident]
  $('resident').value = resident
  $('visit').textContent = '前往'+cat.area+'看'+cat.name+' ›'
  options.set('cat',resident)
  coast.href = $('visit').href = coastURL()
  pressed('actions',actions.indexOf(action))
  clip = get('cat',resident)
  active = clip.model
  scene.add(active)
  const jumping = action==='jump', chasing = action==='pounce'
  if (!bench) {
    bench = get('bench').model.clone()
    bench.position.x += 0.39
    bench.position.z -= 0.03
    scene.add(bench)
  }
  bench.visible = jumping
  stand.scale.setScalar(jumping ? 1.72 : chasing ? 1.06 : 0.56)
  stand.position.y = -0.012*stand.scale.x
  target = jumping ? 0.66 : chasing ? 0.34 : clip.size.y*0.48
  scale = jumping ? 1.54 : chasing ? 1.12 : clip.size.z*0.86
  lightStage()
  $('height').textContent = clip.size.y.toFixed(2)+' m'
  $('tris').textContent = clip.triangles.toLocaleString('en-US')
  drawClip()
  active.traverse(o=>{
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = true
      o.material.wireframe = wire
    }
  })
  bench.traverse(o=>{if(o.isMesh) o.material.wireframe=wire})
  render()
}
function switchCat(index) {
  resident = (index+residents.length)%residents.length
  showCat()
  history.replaceState(null,'','?'+options+'#cat')
}
residents.forEach(({name,en},i)=>$('resident').add(new Option(name+'  '+en,i)))
$('resident').onchange = e=>switchCat(Number(e.target.value))
$('previousCat').onclick = ()=>switchCat(resident-1)
$('nextCat').onclick = ()=>switchCat(resident+1)
actions.forEach(key=>{
  const b = button('actions',catActions[key][0],()=>{
    action = key
    frame = 0
    showCat()
  })
  b.dataset.action = key
})
$('play').onclick = ()=>playback(!playing)
$('restart').onclick = ()=>{frame=0; drawClip(); render(); playback(true)}
$('frame').oninput = e=>{
  playback(false)
  frame = Number(e.target.value)
  drawClip()
  render()
}
function choose() {
  cancelAnimationFrame(animation)
  if (bench) bench.visible = false
  asset = selected()
  const variant = Number(location.hash.split('/')[1])
  form = Number.isInteger(variant) && asset.forms?.[variant] ? variant : 0
  reset()
  if (active) scene.remove(active)
  stand.visible = renderer.shadowMap.enabled = false
  renderer.setSize(150,150,false)
  $('name').textContent = asset.name
  $('en').textContent = asset.en
  $('levels').hidden = !supportsLOD(asset)
  $('surface').hidden = !atlas || asset.tree || asset.id==='flowers'
  const isCat = asset.id==='cat'
  if (!isCat) {
    options.delete('cat')
    coast.href = coastURL()
  }
  $('catControls').hidden = !isCat
  $('variants').hidden = isCat
  if (isCat) {
    $('surface').hidden = true
    playback(playing)
  }
  $('forms').replaceChildren()
  if (!isCat) asset.forms.forEach((label,i)=>button('forms',label,()=>{
    form=i
    history.replaceState(null,'','#'+asset.id+(i?'/'+i:''))
    show()
  },thumbnail(asset.id,i)))
  $('parts').replaceChildren()
  $('assembly').hidden = !components[asset.id]
  for (const id of components[asset.id] ?? []) {
    const part = catalogue.find(entry=>entry.id===id)
    button('parts',part.name,()=>{
      $('search').value = ''
      $('search').oninput()
      location.hash = id
    },thumbnail(id,0))
  }
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===asset.id))
  const selectedButton = $('catalogue').querySelector('[aria-pressed=true]')
  if (selectedButton.hidden) {
    if(!supportsLOD(asset)) $('lod-only').checked=false
    $('search').value = ''
    $('search').oninput()
  }
  selectedButton.scrollIntoView({block:'nearest',inline:'nearest'})
  document.querySelector('aside').scrollTop = 0
  stand.visible = renderer.shadowMap.enabled = true
  show()
}
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
stand.visible = false
renderer.setSize(150,150,false)
let category
for(const {id,name,category:section} of catalogue) {
  if (category!==section) {
    const heading = document.createElement('h2')
    category = heading.textContent = section
    $('catalogue').append(heading)
  }
  button('catalogue',name,()=>{location.hash=id},thumbnail(id,0)).dataset.id=id
}
;['自動','0','1','2','3'].forEach((name,i)=>button('lod',name,()=>{manual=i-1;show()}))
$('search').placeholder = '搜尋 ' + catalogue.length + ' 項素材'
$('search').oninput = () => {
  const query = $('search').value.trim().toLowerCase()
  const matches = new Set()
  const buttons = $('catalogue').querySelectorAll('button')
  catalogue.forEach(({name,en,category,id},i)=>{
    const names = id==='cat' ? residents.map(c=>c.name+' '+c.en+' '+c.area).join(' ') : ''
    buttons[i].hidden = ($('lod-only').checked && !supportsLOD(catalogue[i])) || ![name,en,category,id,names].join(' ').toLowerCase().includes(query)
    if (!buttons[i].hidden) matches.add(category)
  })
  $('catalogue').querySelectorAll('h2').forEach(h=>h.hidden=!matches.has(h.textContent))
  $('empty').hidden = !!matches.size
}
$('lod-only').onchange = ()=>{
  $('search').oninput()
  const first=$('catalogue').querySelector('button:not([hidden])')
  if(first && $('lod-only').checked && !supportsLOD(asset)) {
    // Switch at once. A late hashchange would clear a search typed meanwhile.
    history.replaceState(null,'','#'+first.dataset.id)
    choose()
  }
}
$('surface').onclick = () => {
  surfaces.enabled.value = 1-surfaces.enabled.value
  $('surface').setAttribute('aria-pressed',!!surfaces.enabled.value)
  render()
}
$('distance').oninput = show
$('wire').onclick = () => {
  wire = !wire
  $('wire').setAttribute('aria-pressed',wire)
  show()
}
$('reset').onclick = ()=>{reset();render()}
function magnify(factor) {
  zoom = T.MathUtils.clamp(zoom*factor,0.55,3)
  render()
}
$('minus').onclick = ()=>magnify(0.85)
$('plus').onclick = ()=>magnify(1.17)
stage.onwheel = e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*0.001))}
stage.onpointerdown = e=>{
  stage.setPointerCapture(e.pointerId)
  drag = {x:e.clientX,y:e.clientY,yaw,pitch}
}
stage.onlostpointercapture = ()=>{drag=null}
stage.onpointermove = e=>{
  if (!drag) return
  yaw = drag.yaw-(e.clientX-drag.x)*0.012
  pitch = T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*0.01,0.04,1.47)
  render()
}
stage.onkeydown = e=>{
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key)) return
  e.preventDefault()
  if(e.key==='ArrowLeft') yaw-=0.2
  else if(e.key==='ArrowRight') yaw+=0.2
  else if(e.key==='ArrowUp') pitch=Math.min(1.47,pitch+0.15)
  else if(e.key==='ArrowDown') pitch=Math.max(0.04,pitch-0.15)
  else return magnify(e.key==='-' ? 0.85 : 1.17)
  render()
}
choose()
window.addEventListener('hashchange',choose)
new ResizeObserver(render).observe(stage)
