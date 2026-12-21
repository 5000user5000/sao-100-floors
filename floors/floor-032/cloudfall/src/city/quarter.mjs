// AI 協作，原版已由層主審閱。街廓、屋址、門廊與碰撞共享同一組方向及足跡。
import * as T from 'three'
import {batch,surfaces,STONE,PAVE} from './batch.mjs'
import {house,label} from './houses.mjs'
import {courts,court} from './court.mjs'
import {furnish} from './interior.mjs'

const cell=x=>Math.floor(x/32)
function index(rows,bounds){
  const grid=new Map()
  for(const b of rows){
    const [x,z,X,Z]=bounds(b)
    for(let i=cell(x);i<=cell(X);i++)for(let j=cell(z);j<=cell(Z);j++){
      const k=i+j*512
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(b)
    }
  }
  return (x,z)=>grid.get(cell(x)+cell(z)*512)
}
function prepare(ctx,b,k){
  const {x,z,w,d,dx,dz}=b
  const samples=[]
  for(const u of [-w/2,0,w/2])for(const v of [-d/2,0,d/2])samples.push(ctx.height(x+u*dz+v*dx,z-u*dx+v*dz))
  // 城峰邊緣的窄凹地可能落在四角與中心之間；沿足跡每 40 cm 取樣。
  if(Math.max(...samples)-Math.min(...samples)>.15){
    const nx=Math.ceil(w/.4),nz=Math.ceil(d/.4)
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const u=w*(i/nx-.5),v=d*(j/nz-.5)
      samples.push(ctx.height(x+u*dz+v*dx,z-u*dx+v*dz))
    }
  }
  b.bot=Math.min(b.bot??Infinity,...samples)
  b.top=Math.max(b.top??-Infinity,...samples)
  b.role??='house';b.variant??=(k*7919+31137)%100000
  b.n??=Math.max(1,Math.round((b.h??5.6)/3.1))
  b.h=(b.open?4.35:Math.min(3.65,Math.max(3.1,(b.h??3.25)-(b.n-1)*2.95)))+(b.n-1)*2.95
  b.r=Math.hypot(w,d)/2
  b.y=b.top+(b.open?.36:.12)
  b.yaw=Math.atan2(-dx,dz)
  const at=(v,y)=>[x+dx*v,y??ctx.height(x+dx*v,z+dz*v),z+dz*v]
  b.door=at(d/2,b.y)
  const steps=[]
  let far=b.open?1.89:.36
  for(let count=0;count<10;count++){
    const [,,Z]=at(d/2+far),X=x+dx*(d/2+far)
    const bottom=ctx.height(X,Z)
    if(b.y-bottom<=(count+1)*.197){
      for(let j=0;j<=count;j++)steps.push({end:d/2+far-(count-j)*.35,y:b.y-(b.y-bottom)*j/(count+1)})
      break
    }
    far+=.35
  }
  if(!steps.length)steps.push({end:d/2+.36,y:b.y})
  b.steps=steps;b.half=b.open?2.4:1.12
  b.porch=at(steps.at(-1).end+1.15)
  if(b.open)furnish(b)
}
const inside=(l,x,z,r=0)=>{
  const u=x-l.x,v=z-l.z,t=u*l.u+v*l.v
  return t>=-r&&t<=l.len+r&&Math.abs(u*l.v-v*l.u)<=l.width+r
}
function space(ctx,buildings,lanes,yards=[]){
  const garden=index(yards,b=>[b.x-b.r-11,b.z-b.r-11,b.x+b.r+11,b.z+b.r+11])
  const lots=index(buildings,b=>[b.x-b.r-14,b.z-b.r-14,b.x+b.r+14,b.z+b.r+14])
  const roads=index(lanes,l=>{
    const X=l.x+l.len*l.u,Z=l.z+l.len*l.v
    return [Math.min(X,l.x)-14,Math.min(Z,l.z)-14,Math.max(X,l.x)+14,Math.max(Z,l.z)+14]
  })
  function occupied(x,z,r=0){
    if((r>8?yards:garden(x,z))?.some(b=>(b.x-x)**2+(b.z-z)**2<(b.r+r)**2))return true
    if((r>8?lanes:roads(x,z))?.some(l=>inside(l,x,z,r+.47)))return true
    return !!(r>8?buildings:lots(x,z))?.some(b=>{
      const u=Math.abs((x-b.x)*b.dz-(z-b.z)*b.dx),v=(x-b.x)*b.dx+(z-b.z)*b.dz
      return u<b.w/2+1+r&&Math.abs(v)<b.d/2+(b.arcade?2.58:1)+r||u<b.half+.64+r&&v>0&&v<b.steps.at(-1).end+2+r
    })
  }
  function floor(x,z,y,layer){
    if(layer!=='surface')return null
    const group=lots(x,z)
    if(!group)return null
    for(const b of group){
      const u=Math.abs((x-b.x)*b.dz-(z-b.z)*b.dx),v=(x-b.x)*b.dx+(z-b.z)*b.dz
      if(b.open&&u<=b.w/2&&Math.abs(v)<=b.d/2)return b.y
      if(u<=b.half&&v>=b.d/2)for(const s of b.steps)if(v<=s.end)return s.y
    }
    return null
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const beds=garden(x,z)
    if(beds)for(const c of beds){
      const u=(x-c.x)*c.dz-(z-c.z)*c.dx,v=(x-c.x)*c.dx+(z-c.z)*c.dz
      if(Math.abs(u)>c.w/2+.4+r||Math.abs(v)>c.d/2+.4+r)continue
      if(kind==='camera'&&y>c.y+1.12+r)continue
      for(const [a,,b,w,,d] of c.parts)if(Math.abs(u-a)<w/2+r&&Math.abs(v-b)<d/2+r)return true
    }
    const group=lots(x,z)
    if(!group)return false
    const cam=kind==='camera',bottom=y-(cam?r:0),top=y+(cam?r:1.74)
    for(const b of group){
      if(bottom>b.y+b.h+5||top<b.bot-.4)continue
      const u=(x-b.x)*b.dz-(z-b.z)*b.dx,v=(x-b.x)*b.dx+(z-b.z)*b.dz
      const U=Math.abs(u),V=Math.abs(v),A=b.w/2,B=b.d/2
      if(U>A+1+r||V>B+2.26+r)continue
      if(cam&&top>b.y+b.h-.72&&U<A+.72+r&&V<B+.72+r)return true
      if(cam&&top>b.y+(b.open?3.12:2.4)&&v>B-r&&v<B+2.26+r&&U<A)return true
      if(!b.open){
        if(b.arcade)for(const [a,c] of b.arcade)if(Math.abs(u-a)<.24+r&&Math.abs(v-c)<.24+r&&bottom<b.y+2.74)return true
        if(U<A+.19+r&&V<B+.19+r)return true
        continue
      }
      if(U<A+.2+r&&V<B+.2+r){
        if(top>b.y+4.03||U>A-.15-r||v< -B+.15+r||v>B-.12-r&&(U>1.46-r||top>b.y+3.04))return true
      }
      for(const [a,h,c,w,H,d] of b.parts){
        if(Math.abs(u-a)<w/2+r&&Math.abs(v-c)<d/2+r&&bottom<b.y+h+H/2&&top>b.y+h-H/2)return true
      }
    }
    return false
  }
  return {occupied,blocked,floor}
}
// 在原地形兩片三角形內各自裁切路面，共邊始終貼地，不覆蓋幹道的物理高度。
function pave(ctx,g,l,k){
  const {x,z,u,v,len,width}=l,X=x+u*len,Z=z+v*len
  function clip(points,sign){
    const output=[]
    let a=points.at(-1)
    if(!a)return output
    for(const b of points){
      const A=sign(...a),B=sign(...b)
      if(A*B<0)output.push(a.map((p,i)=>p+(b[i]-p)*A/(A-B)))
      if(B>=0)output.push(b)
      a=b
    }
    return output
  }
  const bands=[[-width,-width+.21,0x8d7a65],[-width+.21,width-.21,width<1.8?0xb39b80:0xc9b091],[width-.21,width,0x8d7a65]]
  const base=l.apron?.012:.017+.013*(k%13)/13
  function tile(tri){
    let poly=tri.map(([a,b])=>[(a-x)*u+(b-z)*v,(b-z)*u-(a-x)*v])
    poly=clip(clip(poly,a=>a+.22),a=>len+.22-a)
    if(!poly.length)return
    for(const [lo,hi,col] of bands){
      const p=clip(clip(poly,(_,b)=>b-lo),(_,b)=>hi-b)
      if(p.length<3)continue
      const points=p.map(([t,w])=>{const a=x+t*u-w*v,b=z+t*v+w*u;return [a,ctx.height(a,b)+base,b]})
      for(let i=2;i<points.length;i++)g.triangle(points[0],points[i-1],points[i],p[0],p[i-1],p[i],col,PAVE)
    }
  }
  for(let a=Math.floor((Math.min(x,X)-width-1)/4)*4;a<Math.max(x,X)+width+1;a+=4)
    for(let b=Math.floor((Math.min(z,Z)-width-1)/4)*4;b<Math.max(z,Z)+width+1;b+=4){
      if(!inside(l,a+2,b+2,3.3))continue
      tile([[a,b],[a,b+4],[a+4,b]]);tile([[a+4,b],[a,b+4],[a+4,b+4]])
    }
}
function threshold(g,b){
  const {box}=g.local(b)
  let front=b.d/2
  for(const s of b.steps){
    const h=s.y-b.bot+.24
    box(0,s.y-b.y-h/2,(s.end+front)/2,b.half*2,h,s.end-front,0xbba489,STONE)
    front=s.end
  }
}
export function buildQuarter(ctx,buildings,lanes=[],city=false){
  buildings.forEach((b,i)=>prepare(ctx,b,i))
  const paths=lanes.concat(buildings.flatMap(b=>b.apron?[b.apron]:[]))
  const yards=city?courts(ctx,buildings,space(ctx,buildings,paths)):[]
  if(city)for(const b of buildings){
    if(b.open||b.role==='house'||b.w<10.6||b.d>10.8||b.top-b.bot>.52||b.apron?.len<3.2)continue
    const positions=[-1,-.42,.42,1].map(i=>{
      const u=i*(b.w/2-.84),v=b.d/2+1.96
      const h=ctx.height(b.x+b.dz*u+b.dx*v,b.z-b.dx*u+b.dz*v)
      return [u,v,h-b.y-.08]
    })
    if(positions.every(([u,v])=>{
      const x=b.x+b.dz*u+b.dx*v,z=b.z-b.dx*u+b.dz*v
      const nearest=ctx.features.get('roads').nearest(x,z)
      return nearest.distance>nearest.width/2+.68&&!lanes.some(l=>inside(l,x,z,.62))&&!ctx.features.get('signs')?.occupied(x,z,.6)
    }))b.arcade=positions
  }
  const labels=[...new Set(buildings.map(label).filter(Boolean))]
  const shared=surfaces(ctx,labels),root=new T.Group()
  root.name='木骨街屋・山城';ctx.scene.add(root)
  const entries=buildings.filter(b=>b.open)
  const active=[],batches=[]
  function mount(cell){
    const g=batch(),{lod,homes,paths}=cell
    for(const b of homes){
      house(g,b,lod,labels)
      court(g,b,lod)
      if(!lod)threshold(g,b)
    }
    for(const [l,i] of paths)pave(ctx,g,l,i)
    const obj=g.mesh(shared.mat,['坡屋與巷道','樓板與窗廊','簷下細部'][lod])
    if(obj){root.add(obj);cell.obj=obj}
  }
  for(const [lod,step] of [225,74,39].entries()){
    const map=new Map()
    function find(x,y,z){
      const i=Math.floor(x/step),j=Math.floor(z/step),key=i+j*512
      if(!map.has(key))map.set(key,{lod,x:(i+.5)*step,y,z:(j+.5)*step,homes:[],paths:[]})
      return map.get(key)
    }
    for(const b of buildings)find(b.x,b.y,b.z).homes.push(b)
    if(!lod)paths.forEach((l,i)=>find(l.x,0,l.z).paths.push([l,i]))
    for(const cell of map.values()){
      if(!lod){mount(cell);batches.push(cell)}
      else active.push(cell)
    }
  }
  const last=new T.Vector3(1e5,0,0)
  let near=0,mid=0
  function update({eye,force}){
    if(!force&&last.distanceToSquared(eye)<7)return
    last.copy(eye);near=mid=0
    for(const cell of active){
      const distance=eye.distanceToSquared(cell),range=cell.lod===1?188:72
      if(distance<(range+(cell.obj?21:0))**2){
        if(!cell.obj)mount(cell)
        if(cell.lod===1)mid++;else near++
      }else if(cell.obj){
        root.remove(cell.obj);cell.obj.geometry.dispose();cell.obj=null
      }
    }
  }
  function dispose(){
    for(const obj of root.children)obj.geometry.dispose()
    root.removeFromParent();shared.dispose()
  }
  return {buildings,entries,lanes,yards,update,dispose,...space(ctx,buildings,paths,yards),
    stats:()=>({houses:buildings.length,yards:yards.length,arcades:buildings.filter(b=>b.arcade).length,halls:entries.length,lanes:lanes.length,near,mid,far:batches.length})}
}
