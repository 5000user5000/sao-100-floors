// AI 協作，原版已由層主審閱。橋上、地面與橋下依高度分開。道路和欄杆共用公尺座標。
import {lerp} from './align.mjs'
import {profile} from './profile.mjs'
const cell=v=>Math.floor(v/24)
const key=(x,z)=>cell(x)+cell(z)*512
const clamp=t=>t<0?0:t>1?1:t
function register(grid,a,b,pad,item){
  for(let i=cell(Math.min(a[0],b[0])-pad);i<=cell(Math.max(a[0],b[0])+pad);i++)
    for(let j=cell(Math.min(a[2],b[2])-pad);j<=cell(Math.max(a[2],b[2])+pad);j++){
      const k=i+j*512
      if(!grid.has(k))grid.set(k,[])
      grid.get(k).push(item)
    }
}
function segment(a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2]
  return {x:a[0],z:a[2],y:a[1],dx,dz,dy:b[1]-a[1],inv:1/(dx*dx+dz*dz||1)}
}
const tOf=(s,x,z)=>((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv
const d2=(s,x,z,t)=>(s.x+t*s.dx-x)**2+(s.z+t*s.dz-z)**2
const none=[]
export function space(ctx,lines){
  const paths=new Map(),full=new Map(),solids=new Map(),all=[]
  const counts={barriers:0,feet:0},shape=profile(ctx,counts)
  for(const {road:{id,width,points},sections,inherited} of lines){
    for(let i=id==='L051'?points.findIndex(p=>p[0]<2118):1;i<points.length;i++){
      const a=points[i-1],b=points[i],s={...segment(a,b),width,id}
      all.push(s);register(full,a,b,18,s)
    }
    if(inherited)continue
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i],p=[a.x,a.y,a.z],q=[b.x,b.y,b.z]
      register(paths,p,q,6,{...segment(p,q),a,b,id})
    }
  }
  // 遠離路網的植栽也需要準確側距。用包圍盒排除整組無關折線。
  function hierarchy(items,axis=0){
    const xs=items.flatMap(s=>[s.x,s.x+s.dx]),zs=items.flatMap(s=>[s.z,s.z+s.dz])
    const box={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)}
    if(items.length<=10)return {...box,items}
    const half=items.length>>1
    items.sort(axis?(a,b)=>a.z-b.z:(a,b)=>a.x-b.x)
    return {...box,a:hierarchy(items.slice(0,half),1-axis),b:hierarchy(items.slice(half),1-axis)}
  }
  const tree=hierarchy(all)
  function nearest(x,z){
    let best=Infinity,hit
    function search(items){
      for(const s of items){
        const t=clamp(tOf(s,x,z)),r=d2(s,x,z,t)
        if(r<best){best=r;hit={id:s.id,width:s.width,distance:Math.sqrt(r),y:s.y+t*s.dy}}
      }
    }
    search(full.get(key(x,z))??none)
    function lowerBound(node){
      return Math.max(0,node.minX-x,x-node.maxX)**2+Math.max(0,node.minZ-z,z-node.maxZ)**2
    }
    function visit(node){
      if(node.items)return search(node.items)
      const a=lowerBound(node.a),b=lowerBound(node.b)
      if(Math.min(a,b)<best)visit(a<b?node.a:node.b)
      if(Math.max(a,b)<best)visit(a<b?node.b:node.a)
    }
    if(best>324)visit(tree)
    return hit
  }
  function occupied([x,y,z],id,r,above=2.3,below=2.3){
    for(const s of full.get(key(x,z))??none)if(s.id!==id){
      const t=clamp(tOf(s,x,z)),dy=s.y+s.dy*t-y
      if(dy<above&&dy> -below&&d2(s,x,z,t)<(s.width/2+r)**2)return true
    }
    return false
  }
  function obstacle(a,b,r,h,kind='barriers'){
    counts[kind]++
    register(solids,a,b,r+1,{...segment(a,b),r,h})
  }
  function surface(s,x,z){
    // 投影至斷面間，底邊採同一條接縫，避免彎道內緣掉回谷底。
    const a=s.a,b=s.b
    const u=(x-a.x)*a.nz-(z-a.z)*a.nx,v=(x-b.x)*b.nz-(z-b.z)*b.nx
    if(u< -1e-6||v>1e-6)return
    const t=clamp(u/(u-v||1))
    const offset=(x-s.x-t*s.dx)*lerp(a.nx,b.nx,t)+(z-s.z-t*s.dz)*lerp(a.nz,b.nz,t)
    if(Math.abs(offset)>lerp(a.w,b.w,t)+.002)return
    return s.y+(a.steps?Math.round(a.steps*t)/a.steps:t)*s.dy
  }
  function floor(x,z,lastY,layer){
    if(layer!=='surface')return null
    let best=null
    for(const s of paths.get(key(x,z))??none){
      const h=surface(s,x,z)
      if(h==null||h>lastY+.34&&h>ctx.height(x,z)+.28)continue
      if(best==null||best<h)best=h
    }
    return shape.floor(x,z,lastY,best)
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const camera=kind==='camera',bottom=y-(camera?r:0),top=y+(camera?r:1.73)
    if(shape.blocked(x,z,r,bottom,top))return true
    for(const s of solids.get(key(x,z))??none){
      const t=clamp(tOf(s,x,z)),h=s.y+t*s.dy
      if(bottom<h+s.h&&top>h&&d2(s,x,z,t)<(r+s.r)**2)return true
    }
    for(const s of paths.get(key(x,z))??none){
      if(Math.min(s.a.y,s.b.y)>top+1||Math.max(s.a.y,s.b.y)<bottom)continue
      const h=surface(s,x,z)
      if(h!=null&&bottom<h-.028&&top>h-((s.a.bridge||s.b.bridge)?.59:.18)&&
          (camera||y<h-.29))return true
    }
    return false
  }
  return {occupied,nearest,obstacle,counts,blocked,floor,support:shape.support,shoulder:shape.shoulder}
}
