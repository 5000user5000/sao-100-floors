// AI 協作。M10.2 的外部世界適配，沿用 #407 原有角色、按鍵和動作。
import {makeRig} from './actor.mjs'
import {advanceMotion} from './motion.mjs'
import {shadeOutfit} from './valley.mjs'
import {createMarketInput} from '../../../../docs/demos/floor-032/controls.js'
function disposeGroup(root,final=true){
 root.removeFromParent()
 const released=new Set()
 const release=o=>{if(o&&!released.has(o)){released.add(o);o.dispose?.()}}
 root.traverse(o=>{
  release(o.geometry)
  release(o.skeleton)
  for(const m of [o.material].flat())if(m){
   for(const v of Object.values(m))if(v?.isTexture){release(v);if(final)v.image?.close?.()}
   release(m)
  }
 })
 if(final)root.clear()
}
export async function createExplorer({assets,readSlot=()=>null}){
 const rig=await makeRig(assets)
 const keys=createMarketInput(readSlot)
 const state={},local={}
 rig.equip({main_hand:'sword'})
 shadeOutfit(rig.group)
 function reset(position,yaw=0){
  keys.clear()
  rig.resetContacts?.()
  Object.assign(state,{motion:0,phase:0,facing:Math.PI-yaw,currentPace:0,pace:0,jump:0,vy:0,blocked:false})
  rig.group.position.set(position.x,position.y,position.z)
  rig.group.rotation.y=state.facing
 }
 reset({x:0,y:0,z:0})
 const jump=()=>{if(!state.jump&&!state.vy)state.vy=4}
 function step(dt,position,yaw,{ground,canTraverse}){
  state.blocked=false
  local.x=position.x;local.y=-position.z;local.yaw=yaw
  function advance(p,dx,dn){
   const n=Math.ceil(Math.hypot(dx,dn)/.085)
   for(let i=0;i<n;i++){
    const nx=p.x+dx/n, nz=-p.y-dn/n
    if(canTraverse(nx,-p.y,.32,p.x,-p.y))p.x=nx
    else if(Math.abs(dx)>1e-9)state.blocked=true
    if(canTraverse(p.x,nz,.32,p.x,-p.y))p.y=-nz
    else if(Math.abs(dn)>1e-9)state.blocked=true
   }
  }
  advanceMotion(state,local,keys.held,dt,advance)
  const x=local.x,z=-local.y,h=ground(x,z)
  if(Number.isFinite(h)){
   position.x=x;position.z=z
   const dx=.16*Math.cos(yaw),dz=.16*Math.sin(yaw)
   const a=ground(x+dx,z+dz),b=ground(x-dx,z-dz)
   let floor=[a,b].every(v=>Number.isFinite(v)&&Math.abs(v-h)<.16)?(a+b)*.5:h
   const edge=Math.abs(Math.abs(x-6.97)-4.19),bay=Math.abs(z-892.82)<4&&edge<1&&Math.abs(h)<.25
   if(bay){const r=Math.min(1,Math.max(0,(.67-edge)/.34));floor=Math.max(floor,r*r*(3-2*r)*.18)}
   position.y+=(floor-position.y)*(1-Math.exp(-dt*22))
   if(bay)position.y=Math.max(position.y,floor)
   // 崎嶇步道與斜坡的腳踝仍由 IK 對應細面，根節點限制跨石塊時的延遲。
   if(!bay)position.y=Math.min(h+.045,Math.max(h-.045,position.y))
  }else state.blocked=true
  state.pace=state.currentPace
  return state
 }
 function pose(time,position,surface){
  rig.group.position.set(position.x,position.y+state.jump,position.z)
  rig.group.rotation.y=state.facing
  rig.updatePose({speed:state.motion,time,walkPhase:state.phase,turnBank:0,jump:state.jump,velocity:state.currentPace})
  if(!state.jump)rig.followGround((x,n)=>{
   const h=surface(x,-n)
   return Number.isFinite(h)&&Math.abs(h-position.y)<.25?h:position.y
  })
 }
 return {rig,keys,jump,pose,reset,step,dispose(){keys.clear();disposeGroup(rig.group)}}
}

import * as T from 'three'
import {makeValley} from './valley.mjs'
import {E,S,include,trim,arcade,extension,approach,cameraClear} from './links.mjs'
export async function mountMarket({scene,assets,daylight='day',height=()=>0}){
 const root=new T.Group()
 root.name='晨市 • #407'
 root.position.set(E,0,S)
 let v=await makeValley(assets,root,include,trim)
 arcade(root,v.surfaces,height)
 scene.add(root)
 root.updateMatrixWorld(true)
 const original=(x,n)=>Math.abs(x)<=6.3&&n>=-39.75&&n<=158.75
 function get(e,n,exact){
  if(!v||Math.abs(e)>32||n< -46.25||n>170)return null
  const link=extension(e,n,height)
  if(link!==null&&Math.abs(e)>5.1)return link
  const pass=approach(e,n)
  if(pass===null)return null
  if(!original(e,n))return 0
  const h=(exact?v.road.surface:v.road.height)(e,n)
  if(!Number.isFinite(h))return null
  if(n>106&&n<160){
   const f=T.MathUtils.smoothstep(n,106,107)*(1-T.MathUtils.smoothstep(n,156.25,158.6))
   return h*f
  }
  return Math.max(0,h)
 }
 const ground=(x,z)=>get(x-E,S-z,false)
 const surface=(x,z)=>get(x-E,S-z,true)
 const canTraverse=(x,z,r=.32)=>v?approach(x-E,S-z,r):null
 v.night.value=daylight==='night'?1:0
 v.lamps.value=daylight==='night'?1:.28
 v.amplitude.value=1
 let resident=true
 // 只在回城時分攤同一組材質與網格的上傳。不提早掛上主街，不多開 render 或 RAF。
 // 一般不透明網格共用的陰影材質會留存上一張 map，卸載後下一個陰影批次可能重傳它。
 // 晨市有貼圖的不透明投影物件各自沿用原陰影參數，改用晨市自己的共用深度材質。
 const depth=new T.MeshDepthMaterial()
 const batch=new T.Group()
 const meshes=root.children.filter(o=>o.isMesh).map(o=>{
  const m=o.material
  if(o.castShadow&&m.map&&!m.alphaTest&&!m.displacementMap&&!o.customDepthMaterial)o.customDepthMaterial=depth
  const probe=new T.Mesh(o.geometry,o.material)
  probe.userData.range={...o.geometry.drawRange}
  probe.receiveShadow=o.receiveShadow
  probe.frustumCulled=false
  return probe
 })
 const textures=[...new Set(meshes.flatMap(o=>Object.values(o.material).filter(v=>v?.isTexture)))]
 let queued=0
 function clearBatch(){
  if(!batch.parent)return
  for(const o of batch.children)Object.assign(o.geometry.drawRange,o.userData.range)
  batch.removeFromParent()
  batch.clear()
 }
 function preheat(ctx,incoming,near){
  clearBatch()
  if(!near){
   if(queued)disposeGroup(root,false)
   queued=0
   return
  }
  if(!incoming)return
  if(queued===0){
   ctx.renderer.compile(root,ctx.camera,scene)
   queued++
   return
  }
  if(queued<=textures.length){
   ctx.renderer.initTexture(textures[queued-1])
   queued++
   return
  }
  // 既有 WebGLRenderer 在 drawRange 前上傳屬性和材質。零個三角形，無螢幕或陰影占用。
  const start=queued-1-textures.length
  if(start>=meshes.length)return
  for(let i=start;i<Math.min(start+4,meshes.length);i++){
   const o=meshes[i]
   o.geometry.setDrawRange(0,0)
   batch.add(o)
   queued++
  }
  scene.add(batch)
 }
 // 遠距釋放獨佔的 GPU buffer、貼圖和材質。保留 CPU 網格與高度格供下一輪。
 function setResident(wanted){
  if(!v)return false
  if(resident===!!wanted)return resident
  clearBatch()
  queued=0
  if(wanted){
   scene.add(root)
   root.updateMatrixWorld(true)
  }else {
   depth.dispose()
   disposeGroup(root,false)
  }
  resident=!!wanted
  return resident
 }
 function update(time){if(v&&resident)v.wind.value=time}
 function dispose(){
  if(!v)return
  clearBatch()
  depth.dispose()
  meshes.length=textures.length=0
  disposeGroup(root)
  v=null
  resident=false
 }
 return {root,ground,surface,canTraverse,cameraClear,update,dispose,setResident,preheat,get resident(){return resident}}
}
