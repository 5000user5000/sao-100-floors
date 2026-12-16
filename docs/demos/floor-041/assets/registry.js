import * as T from '../three.module.min.js'
import { coastalCats, residents } from '../cats.js'
import { species, forms, treeLibrary } from './vegetation/trees.js'
import { stoneSteps } from './architecture/stairs.js'
import { streetLamp } from './street/lamp.js'
import { fishingGear } from './maritime/gear.js'
import { leafMaterial } from './materials/leaves.js'

export const catalogue = [
  ...Object.entries(species).map(([id,[name,en]]) => ({id,name,en,category:'植栽',forms,tree:true})),
  {id:'cat',name:'海岸貓咪',en:'Coastal cats',category:'動物',forms:residents.map(c=>c.name)},
  {id:'steps',name:'花岸石階',en:'Garden steps',category:'建築',forms:['短階','長階']},
  {id:'lamp',name:'海港街燈',en:'Harbour lamp',category:'街景',forms:['標準']},
  {id:'crate',name:'果商木箱',en:'Fruit crate',category:'漁港',forms:['滿箱','空箱']},
  {id:'trap',name:'捕蝦籠',en:'Lobster pot',category:'漁港',forms:['標準']},
]

// Preview adapter for the same parametric builders used by scenery and districts.
// Cache the previews, so browsing and generating thumbnails never rebuild them.
export function previewLibrary() {
  const getTree = treeLibrary(), cache = new Map()
  const cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(1,12,9)
  const cylinder = new T.CylinderGeometry(1,1,1,16), cone = new T.ConeGeometry(1,1,16)
  const materials = new Map()
  const foliage = leafMaterial()
  foliage.vertexColors = false
  const spray = new T.PlaneGeometry()
  const uv = spray.attributes.uv
  for (let i=0;i<uv.count;i++) uv.setX(i,0.065+uv.getX(i)*0.93)
  for (const color of [0xec5583,0x529843]) {
    const mat = foliage.clone()
    mat.color.setHex(color)
    materials.set(color,mat)
  }
  function build(id, form, lod) {
    if (species[id]) {
      const {geometry,material} = getTree(id,form,lod)
      return new T.Mesh(geometry,material)
    }
    const group = new T.Group()
    function obj(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
      if (!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}))
      const mesh = new T.Mesh(g,materials.get(color))
      mesh.position.set(x,y,z)
      mesh.scale.set(w,h,d)
      mesh.rotation.set(rx,ry,rz)
      group.add(mesh)
      return mesh
    }
    const box = (...a) => obj(cube,...a), ball = (...a) => obj(sphere,...a)
    const cyl = (x,y,z,r,h,c) => obj(cylinder,c,x,y,z,r,h,r)
    function rod(a,b,r,c) {
      const p = new T.Vector3(...a), q = new T.Vector3(...b)
      const mesh = cyl(...p.clone().lerp(q,0.5).toArray(),r,p.distanceTo(q),c)
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    }
    const rim = (x,y,z,r,t,c,rx=0,ry=0) => obj(new T.TorusGeometry(r,t,6,24),c,x,y,z,1,1,1,rx,ry)
    const frame = () => ({p:(x,y,z)=>[x,y,z],block:(c,x,y,z,w,h,d,roll)=>box(c,x,y,z,w,h,d,0,0,roll)})
    let seed = 41
    const rand = () => (seed=seed*16807%2147483647)/2147483647
    const cluster = (kind,x,y,z,w,h) => {
      for(let i=0;i<3;i++) obj(spray,kind==='pink' ? 0xec5583 : 0x529843,x,y,z,w,h,1,i*0.5,i*1.1)
    }
    const gear = fishingGear({frame,ball,leaf:ball,rod,rim,rand})
    // Match the slats and arms of the waterfront bench used by Tide.
    if (id==='bench') {
      const x=0, pi=Math.PI, wood=0x945230, iron=0x243d53, gold=0xd09039
      for (let j = 0; j < 4; j++) box(0xb0723e, x, 0.43, 8.09 + j * 0.135, 1.94, 0.075, 0.12)
      for (let j = 0; j < 3; j++) box(wood, x, 0.63 + j * 0.157, 8.017, 1.94, 0.13, 0.07)
      for (let q of [-0.77, 0.77]) {
        box(iron, x + q, 0.51, 8, 0.063, 1.02, 0.069)
        box(iron, x + q, 0.214, 8.57, 0.067, 0.43, 0.064)
        rim(x + q, 0.557, 8.32, 0.25, 0.027, iron, 0, pi / 2)
      }
      for (let s of [-1, 1]) {
        let u = x + s * 0.77
        for (let y of [0.635, 0.79, 0.95]) ball(gold, u, y, 8.068, 0.026, 0.026, 0.026)
        box(iron, u, 0.798, 8.31, 0.079, 0.058, 0.643)
      }
    }
    if (id==='steps') stoneSteps({box,cyl,ball,rod,cluster})(0,0,0,form?3:1.5,form?5:3,2.4)
    if (id==='lamp') streetLamp({cyl,ball,obj,cone})(0,0,0)
    if (id==='crate') gear.crate(0,0,0,0,!form)
    if (id==='trap') gear.lobsterPot(0,0,0,0)
    return group
  }
  // A single rig supplies both the thumbnail and the live turntable.
  let herd
  const catModel = new T.Group()
  function catPreview(form) {
    herd ??= coastalCats({T,scene:catModel})
    const pose = (act,t) => herd.previewCat(form,act,t)
    pose('stand',0.45)
    const bounds = new T.Box3()
    let triangles = 0
    catModel.traverseVisible(o=>{
      if (!o.isMesh || o.material.transparent || o.count===0) return
      // Recompute the standing bounds after the shared rig changes coats.
      if (o.isInstancedMesh) o.computeBoundingBox()
      else o.geometry.computeBoundingBox()
      bounds.expandByObject(o)
      triangles += (o.geometry.index ?? o.geometry.attributes.position).count/3 * (o.isInstancedMesh ? o.count : 1)
    })
    return {model:catModel, size:bounds.getSize(new T.Vector3()), triangles, pose}
  }
  return (id, form=0, lod=0) => {
    if (id==='cat') return catPreview(form)
    const key = [id,form,lod].join('/')
    if (!cache.has(key)) {
      const model = build(id,form,lod)
      let triangles = 0
      model.traverse(o => {
        if (!o.isMesh) return
        o.castShadow = true
        o.receiveShadow = !species[id]
        triangles += (o.geometry.index ?? o.geometry.attributes.position).count/3
      })
      const bounds = new T.Box3().setFromObject(model)
      const size = bounds.getSize(new T.Vector3())
      model.position.copy(bounds.getCenter(new T.Vector3())).negate()
      model.position.y = -bounds.min.y
      cache.set(key,{model,size,triangles})
    }
    return cache.get(key)
  }
}
