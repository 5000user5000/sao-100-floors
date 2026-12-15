import * as T from './three.module.min.js'
import { catalogue, previewLibrary } from './assets/registry.js'
import { levelAt } from './assets/vegetation/trees.js'

const $ = id => document.getElementById(id)
const stage = $('stage'), get = previewLibrary()
const scene = new T.Scene(), cam = new T.PerspectiveCamera(35,1,0.01,150)
const renderer = new T.WebGLRenderer({alpha:true,antialias:true})
stage.append(renderer.domElement)
const sun = new T.DirectionalLight(0xffefd4,2.45)
sun.position.set(4,9,5)
sun.castShadow = true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5})
sun.shadow.normalBias = 0.015
scene.add(sun,new T.HemisphereLight(0xfffefa,0xc6deed,1.95))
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
const selected = () => catalogue.find(a=>a.id===location.hash.slice(1)) || catalogue[0]
let asset = selected(), form = 0, manual = -1, wire = false
let yaw, pitch, zoom, active, scale, target, drag
function reset() {
  yaw = 0.52
  pitch = 0.29
  zoom = 1
}
function render() {
  const {width,height} = stage.getBoundingClientRect()
  renderer.setSize(width,height,false)
  cam.aspect = width/height
  cam.updateProjectionMatrix()
  const radius = scale * Math.max(2.55,2.05/cam.aspect) / zoom
  cam.position.set(Math.sin(yaw)*Math.cos(pitch)*radius,target+Math.sin(pitch)*radius,Math.cos(yaw)*Math.cos(pitch)*radius)
  cam.lookAt(0,target,0)
  renderer.render(scene,cam)
}
function pressed(parent,index) {
  Array.from($(parent).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
}
function show() {
  const distance = Number($('distance').value)
  const lod = !asset.tree ? 0 : manual===-1 ? levelAt(distance) : manual
  $('distance').disabled = manual!==-1
  $('metres').textContent = (manual===-1 ? distance+' m  ·  ' : '')+'LOD '+lod
  pressed('lod',manual+1)
  pressed('forms',form)
  const item = get(asset.id,form,lod)
  if (active) scene.remove(active)
  active = item.model
  scene.add(active)
  active.traverse(o=>{if(o.isMesh) o.material.wireframe=wire})
  const ref = get(asset.id,form,0).size
  target = ref.y*0.45
  scale = Math.max(ref.x,ref.y,ref.z)
  stand.scale.setScalar(Math.max(ref.x*0.54,ref.z*0.54,scale*0.36))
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
  const view = new T.OrthographicCamera(-0.72,0.72,0.72,-0.72,0.01,100)
  view.zoom = 1/span
  view.updateProjectionMatrix()
  view.position.set(5,4+size.y/2,10)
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
function choose() {
  asset = selected()
  form = 0
  reset()
  if (active) scene.remove(active)
  stand.visible = renderer.shadowMap.enabled = false
  renderer.setSize(150,150,false)
  $('name').textContent = asset.name
  $('en').textContent = asset.en
  $('levels').hidden = !asset.tree
  $('forms').replaceChildren()
  asset.forms.forEach((label,i)=>button('forms',label,()=>{form=i; show()},thumbnail(asset.id,i)))
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===asset.id))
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
