// 第 032 層 M10.10，AI 協作，原版已由層主審閱。只隨實際攀行軌跡載入可見的繩梯。
import * as T from 'three'
import {ladder,span,approaches,anchor} from './ascent/ladder.mjs'
import {surface} from './ascent/surface.mjs'

// 碰撞只查同高度帶的柱芯。格界兩側預先登錄，鏡頭縮臂和角色步進不需遍歷所有山峰。
function obstacles(ctx,tracks,paths){
  const grid=new Map(),cores=[],cell=x=>Math.floor(x/8)
  for(const line of tracks)for(const lower of [true,false])for(const sign of [-1,1]){
    const c=anchor(ctx.height,line,paths.get(line.id),lower,sign)
    if(!c)continue
    cores.push(c)
    const {x,z}=c.p
    for(let i=cell(x-c.radius);i<=cell(x+c.radius);i++)for(let j=cell(z-c.radius);j<=cell(z+c.radius);j++){
      const key=i+j*1024
      if(!grid.has(key))grid.set(key,[])
      grid.get(key).push(c)
    }
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const camera=kind==='camera'
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const list=grid.get(i+j*1024)
      if(!list)continue
      for(const {p,top,ground,radius} of list){
        if(y-(camera?r:0)>top||y+(camera?r:1.74)<ground)continue
        const dy=camera?Math.max(ground-y,y-top,0):0
        const limit=radius+(dy>0?Math.sqrt(Math.max(0,r*r-dy*dy)):r)
        if((x-p.x)**2+(z-p.z)**2<limit*limit)return true
      }
    }
    return false
  }
  return {blocked,cores}
}

export function install(ctx){
  const {tracks,routes}=ctx.features.get('finish'),cells=[],root=new T.Group()
  const paths=approaches(routes)
  const {blocked,cores}=obstacles(ctx,tracks,paths)
  const skin=surface(ctx.rng(321010))
  const metrics={posts:cores.length,lines:tracks.length,loaded:0,detailed:0,triangles:0,built:0,released:0}
  for(const line of tracks)for(let part=0;part*span<line.length;part++){
    const start=part*span,end=Math.min(line.length,start+span)
    const [x,y,z]=line.at((start+end)/2)
    cells.push({line,part,x,y,z,mesh:null,level:0})
  }
  root.name='山徑・雙繩與木踏條'
  ctx.scene.add(root)
  function switchLevel(cell,level){
    const {line,part,mesh}=cell
    if(mesh){
      metrics.released++
      metrics.loaded--
      if(cell.level===2)metrics.detailed--
      metrics.triangles-=mesh.geometry.index.count/3
      root.remove(mesh)
      mesh.geometry.dispose()
      cell.mesh=null
    }
    cell.level=level
    if(!level)return
    const near=level===2,g=ladder(ctx,line,part,near,paths.get(line.id))
    const obj=new T.Mesh(g,skin.material)
    obj.name='固定攀索 '+line.id+'/'+part
    obj.castShadow=near
    obj.receiveShadow=true
    obj.matrixAutoUpdate=false
    root.add(obj)
    cell.mesh=obj
    metrics.built++
    metrics.loaded++
    if(near)metrics.detailed++
    metrics.triangles+=g.index.count/3
  }
  const last=new T.Vector3(Infinity,Infinity,Infinity)
  function update({mode,focus,layer,force}){
    const visible=(mode==='fly'?ctx.viewLayer:layer)==='surface'
    if(!force&&visible===root.visible&&last.distanceToSquared(focus)<.49)return
    last.copy(focus)
    root.visible=visible
    for(const cell of cells){
      const d=(focus.x-cell.x)**2+(focus.y-cell.y)**2+(focus.z-cell.z)**2
      // 各 12.96 公尺一格，按三維距離卸載，避免整面垂直峭壁常駐。
      const level=(!visible||d>(cell.level?155:138)**2)?0:d<(cell.level===2?24:19)**2?2:1
      if(cell.level!==level)switchLevel(cell,level)
    }
  }
  function dispose(){
    for(const cell of cells)if(cell.level)switchLevel(cell,0)
    root.removeFromParent()
    skin.dispose()
  }
  return {update,dispose,blocked,anchors:ctx.test?cores:undefined,stats:()=>({...metrics,cells:cells.length})}
}
