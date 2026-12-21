// 第 032 層 · M10.3 虹瀑群峰。AI 協作，原版已由層主審閱。
import * as T from 'three'
import {noise} from './relief/surface.mjs'
import {basin} from './water/basin.mjs'
import {surface,waterMaterial} from './water/surface.mjs'
import {plunge} from './water/plunge.mjs'
import {stone} from './water/stone.mjs'

export function install(ctx){
  const root=new T.Group(),rnd=ctx.rng(320311)
  root.name='虹瀑群峰 · 天瀑、螢溪與湖岸'
  const data=basin(ctx),fall=ctx.water.falls[0],[x,y,z]=fall.points.at(-1)
  const tex=noise(rnd)
  const uniforms={lip:{value:new T.Vector3(fall.points[0][0],fall.points[0][1],data.lipZ)},sunlight:{value:ctx.sunlight},grain:{value:tex},time:{value:0},landing:{value:new T.Vector2(x,z)},
    density:{value:ctx.scene.fog.density},haze:{value:ctx.scene.fog.color}}
  surface(root,waterMaterial(ctx,uniforms),data.faces)
  const rocks=stone(root,ctx,data,uniforms,rnd)
  const {spray}=plunge(root,fall,data.lipZ,uniforms,rnd)
  ctx.scene.add(root)
  const triangles=data.faces.length/3,drop=fall.points[0][1]-y
  const sample=data.at
  // 上傳後僅保留共享格點資料供物理取樣。
  data.faces.length=data.wall.length=data.queue.length=0
  // 由 checks/water/arrival.mjs 依坡度、2 m 淨空與真實傳送測試篩選。
  // bend 是地圖的獨立中繼，沿用原點。river 才是該河段岸邊。
  const shore=new Map([
    ['head',[1197.43977,-2162.33073,.77081]],
    ['creek',[-1254.50526,1018.57419,-2.65919]],
    ['pool',[2144.26725,-407.8381,.0751]],
    ['lip',[2142.06438,-881.24417,1.8812]],
    ['bend',[-327.58,1644.85,.00117]],
    ['fish',[1707.58,1784.24,1.34375]],
    ['river',[-328.82697,1130.03891,3.05032]]
  ])
  function arrival(key){
    const dst=shore.get(key)
    if(!dst)return null
    const [x,z,yaw]=dst
    return [x,ctx.ground(x,z,ctx.height(x,z),'surface'),z,'surface',yaw]
  }
  function floor(x,z,lastY,layer){
    if(layer!=='surface')return null
    const p=sample(x,z)
    return p?.bank?p.bed:null
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const p=sample(x,z)
    if(p){
      if(p.bank&&y-(kind==='camera'?r:0)<p.bed-.001)return true
      if(kind==='camera'&&p.depth>0&&y-r<=p.level)return true
      if(kind==='player'&&(p.depth>0&&y<p.level-.45||p.steep&&y<p.bed+.05))return true
    }
    return rocks.blocked(x,y,z,r,kind)
  }
  function update({t,eye}){
    uniforms.time.value=t;uniforms.density.value=ctx.scene.fog.density
    rocks.update(eye)
    spray.visible=Math.hypot(eye.x-x,eye.y-y,eye.z-z)<1550
  }
  function dispose(){
    const all=new Set([tex])
    root.traverse(m=>{
      if(m.geometry)all.add(m.geometry)
      if(m.material)all.add(m.material)
      if(m.isInstancedMesh)all.add(m)
    })
    for(const m of all)m.dispose()
    ctx.scene.remove(root)
  }
  return {sample,arrival,floor,blocked,update,dispose,stats:()=>({drop,triangles,stones:rocks.total,fordMax:.45})}
}
