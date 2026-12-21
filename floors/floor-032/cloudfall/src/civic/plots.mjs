// AI 協作，原版已由層主審閱。放樣在既有路網及街廓完成之後。碰撞與渲染共用局部座標。
import {roots} from '../city/plan.mjs'
export function at(p,u,v){
  return [p.x+u*p.dz+v*p.dx,p.z-u*p.dx+v*p.dz]
}
export function plan(ctx){
  const [city,roads,signs,transit,water]=['city','roads','signs','transit','water'].map(k=>ctx.features.get(k))
  const plots=[],blocks=[],pads=[],hash=new Map(),skipped=[]
  const key=(x,z)=>Math.floor(x/24)+512*Math.floor(z/24)
  function insert(o){
    const r=o.r+9
    for(let x=o.x-r;x<=o.x+r+24;x+=24)for(let z=o.z-r;z<=o.z+r+24;z+=24){
      const k=key(x,z)
      if(!hash.has(k))hash.set(k,[])
      hash.get(k).push(o)
    }
  }
  const range=(x,z,r)=>r>8?plots:hash.get(key(x,z))
  const occupied=(x,z,r=0)=>!!range(x,z,r)?.some(p=>!p.block&&(x-p.x)**2+(z-p.z)**2<(p.r+r)**2)
  function free(x,z,r,checkCity=true){
    if(Math.abs(x-6.97)<(z>912?22:11)+r&&z+r>790&&z-r<1008)return false
    if(roots.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+r))return false
    if(checkCity&&city.occupied(x,z,r)||signs.occupied(x,z,r+.35)||transit.occupied(x,z,r+.3)||water.sample(x,z)?.depth>0)return false
    const rd=roads.nearest(x,z)
    return rd.distance>=r+rd.width/2+1.05&&!occupied(x,z,r+.32)
  }
  function add(o){
    o.seed??=plots.length*1931+332
    o.y=ctx.height(o.x,o.z)
    plots.push(o);insert(o)
    return o
  }
  function solid(p,u,v,w,d,h,base=-.52,round=false,turn=0){
    const [x,z]=at(p,u,v),b={x,z,dx:p.dx,dz:p.dz,w:w/2,d:d/2,lo:p.y+base,hi:p.y+h,r:Math.hypot(w,d)/2,round,block:true,owner:p.id}
    if(turn){
      const angle=Math.atan2(p.dx,p.dz)+turn
      b.dx=Math.sin(angle);b.dz=Math.cos(angle)
    }
    blocks.push(b);insert(b)
  }
  // 節點的偏移量以各路口保留區為界。調整地形或路網會重新檢查。
  function site(id,node,u,v,r,yaw=0){
    const [X,,Z]=ctx.nodes.get(node),x=X+u,z=Z+v
    if(!free(x,z,r)){skipped.push(id);return null}
    const p=add({id,node,x,z,r,dx:Math.sin(yaw),dz:Math.cos(yaw),public:true})
    const h=[]
    for(let j=0;j<32;j++)for(const a of [.25,.54,.84,1])h.push(ctx.height(x+a*r*Math.cos(Math.PI*j/16),z+a*r*Math.sin(Math.PI*j/16)))
    p.low=Math.min(...h);p.high=Math.max(...h);p.y=p.high+.047
    p.pad=r-.04;pads.push(p)
    return p
  }
  for(const [node,a,b,r,yaw] of [['gate',3,16,4.35,-2.65],['root',12,-12,5.5,-.75],['hill',-9,8,5.65,2.28],['home',11,12,5.55,-2.37],['station',-7,-12,5.25,1.05]]){
    const p=site('spring-'+node,node,a,b,r,yaw)
    if(!p)continue
    solid(p,0,0,3.08,3.08,3.24,0,true)
    for(const s of [-1,1])solid(p,s*(r-1.05),0,.65,2.4,1.15)
  }
  for(const [id,node,a,b,yaw] of [['oven','forge',0,11,Math.PI],['clothes','hill',5,-11,0],['bell','easttown',-9,9,2.32],['logs','root',-9,15,2.88],['port','station',-12,14,2.26],['pears','view',-14,10,2.75],['herbs','garden',-13,-5,.83]]){
    const p=site(id,node,a,b,5.42,yaw)
    if(!p)continue
    if(id==='bell'){
      for(const a of [-1,1])for(const b of [-1,1])solid(p,2.5*a,2.5*b,.52,.52,4.3)
      solid(p,0,0,6.5,6.5,6.4,3.1)
      solid(p,0,0,2.5,2.5,4.2,0,true)
    }else{
      solid(p,0,-1.55,5.8,2.52,3.83)
      solid(p,-3.76,.82,1.14,2.62,1.23)
      solid(p,3.76,.82,1.14,2.62,1.23)
    }
  }
  const view=site('view','view',16,-18,4.8,-.856)
  if(view){
    for(let j=0;j<=12;j++){
      const a=(j-6)*Math.PI/10
      if(j===5||j===7){
        solid(view,4.13*Math.sin(a),-4.13*Math.cos(a),.42,.42,3.84)
      }
      if(j<12&&j!==5&&j!==6){
        const t=a+Math.PI/20
        solid(view,4.08*Math.sin(t),-4.08*Math.cos(t),1.34,.15,1.14,0,false,-t)
        solid(view,3.98*Math.sin(t),-3.98*Math.cos(t),1.51,1.34,3.91,3.3,false,-t)
      }
      if(Math.abs(j-6)<2)continue
      solid(view,4.13*Math.sin(a),-4.13*Math.cos(a),.42,.42,3.84)
    }
    solid(view,0,-3.93,2.68,.15,1.14,0)
    solid(view,0,-3.93,2.68,.43,3.99,3.19)
  }
  const wheel=site('wheel','wheel',1,-11,5.92,.07)
  if(wheel){
    solid(wheel,.28,.46,9.31,3.69,1.05)
    solid(wheel,1,0,6.4,1.98,6.75)
    solid(wheel,-3.85,0,2.43,2.6,8.8)
    solid(wheel,-1.54,0,5.29,1.41,7.65,6.58)
    for(const s of [-1,1])solid(wheel,1,s*1.42,1.98,.61,3.9)
  }
  for(const [i,[a,b]] of [[10,4],[13,17],[1,-14]].entries()){
    const p=site('garden'+i,'garden',a,b,5.62,[.12,-.14,.72][i])
    if(!p)continue
    for(const s of [-1,1])for(const t of [-1,1])solid(p,2.14*s,1.69*t,3.28,1.57,1.22)
    for(const s of [-1,1])solid(p,2.54*s,-3.57,.26,.26,3.12)
    solid(p,0,-3.57,5.56,1.03,3.14,2.46)
  }
  for(const b of city.buildings){
    const {peak,id,variant:seed,dx,dz}=b
    if(b.court){
      const [x,z]=at(b.court,-.63,-1.36)
      const w=3.16,r=1.74
      if(free(x,z,r,false)){
        const p=add({id,peak,x,z,dx,dz,r,seed,yard:true,kind:b.role==='store'?'crate':['dry','flower','veg','vine','veg','dry','flower'][seed%7]})
        p.y=Math.max(...[-1.54,0,1.54].flatMap(u=>[-.4,.4].map(v=>ctx.height(...at(p,u,v)))))
        if(p.kind==='dry'){
          for(const s of [-1,1])solid(p,1.48*s,0,.16,.16,2.62)
          solid(p,0,0,w,.31,2.53,1.39)
        }else solid(p,0,0,w,.86,p.kind==='vine'?2.58:1.2)
      }
    }
    if(b.open&&['bakery','guild','inn','diner'].includes(b.role)){
      for(const u of [5,-5,6,-6,7,-7,8,-8,9,-9,10,-10])for(const v of [5,6,4,3,7,2,1,0,15,16]){
        if(plots.some(p=>p.id==='table-'+id))break
        const [x,z]=at(b,u,b.d/2+v)
        if(!free(x,z,2.67))continue
        const hh=[-2,0,2].flatMap(a=>[-1,1].map(c=>ctx.height(x+dz*a+dx*c,z-dx*a+dz*c)))
        if(Math.max(...hh)-Math.min(...hh)>.28)continue
        const p=add({id:'table-'+id,peak,x,z,r:2.67,dx,dz,seed,kind:'table',role:b.role,public:true})
        p.y=Math.max(...[-2,0,2].flatMap(a=>[-1,1].map(c=>ctx.height(...at(p,a,c)))))
        solid(p,0,0,4.15,2.59,1.28)
      }
    }
    // 東側拱廊後的首排街屋與守橋旅店。固定在窗台下方，不占門廊與幹道。
    const sill=b.x>18&&b.x<112&&b.z>860&&b.z<975&&b.peak==='P01'&&b.role!=='house'
    if(sill){
      const [x,z]=at(b,0,b.d/2)
      const p=add({id:'sill-'+id,peak,x,z,r:.53,dx,dz,seed,kind:'sill',house:b,boxes:[]})
      p.y=b.y
      for(const side of [-1,1]){
        const u=side*b.w*(b.w>12?.4:1/3),v=.37
        const [X,Z]=at(p,u,v)
        const rd=roads.nearest(X,Z)
        if(rd.distance<rd.width/2+1.07||signs.occupied(X,Z,.89)||Math.abs(X-6.97)<21.3)continue
        const h=b.open?1.09:.67
        p.boxes.push({u,v,h})
        solid(p,u,v,1.51,.4,h+.46,h-.36)
      }
    }
    if(!b.open&&seed%5!==0){
      const [x,z]=at(b,0,b.d/2+.5)
      const p=add({id:'front-'+id,peak,x,z,r:.82,dx,dz,seed,kind:'front',house:b})
      p.y=b.y
    }
  }
  // 旗串只架在兩側都有空肩的支街，旗底高於 3.6 m。立柱與橫索分離。
  const banners=[]
  for(const l of city.lanes){
    if(l.len<23||l.width<1.52)continue
    for(const t of [.45,.65,.27,.81]){
      const x=l.x+l.u*l.len*t,z=l.z+l.v*l.len*t,half=l.width+1.16
      if(banners.some(p=>Math.hypot(x-p.x,z-p.z)<43))continue
      const p={x,z,dx:l.u,dz:l.v}
      if(![-half,half].every(u=>free(...at(p,u,0),.46)))continue
      const h=[-half,0,half].map(u=>ctx.height(...at(p,u,0)))
      if(Math.max(...h)-Math.min(...h)>.32)continue
      const road=roads.nearest(x,z)
      if(road.distance<half+road.width/2+1.8)continue
      if(signs.occupied(x,z,half)||transit.occupied(x,z,half)||occupied(x,z,half))continue
      Object.assign(p,{id:'flags-'+banners.length,peak:l.peak,kind:'flags',r:half+.32,half})
      add(p);banners.push(p)
      for(const u of [-half,half])solid(p,u,0,.35,.35,5.27)
      solid(p,0,0,half*2,.15,4.82,3.63)
      break
    }
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const group=hash.get(key(x,z))
    if(!group)return false
    const low=y-(kind==='camera'?r:0),high=y+(kind==='camera'?r:1.74)
    for(const b of group){
      if(!b.block||low>b.hi||high<b.lo)continue
      const u=x-b.x,v=z-b.z
      if(b.round?u*u+v*v<(b.w+r)**2:Math.abs(u*b.dz-v*b.dx)<b.w+r&&Math.abs(u*b.dx+v*b.dz)<b.d+r)return true
    }
    return false
  }
  function floor(x,z,y,layer){
    if(layer!=='surface')return null
    const group=hash.get(key(x,z))
    if(!group)return null
    for(const p of group){
      if(!p.pad)continue
      const d=Math.hypot(p.x-x,p.z-z)
      if(d<p.pad)return ctx.height(x,z)+Math.min(1,(p.pad-d)*1.25)*(p.y-ctx.height(x,z))
    }
    return null
  }
  // 往天瀑的視廊保留至峰緣，後續樹木不得遮住環廊主要視線。
  function preserve(x,z,r=0){
    const a=x-78.73,b=z-943.82,t=.756*a-.655*b
    return t>0&&t<350&&Math.abs(.655*a+.756*b)<r+5+t*.055||occupied(x,z,r)
  }
  return {plots,blocks,pads,occupied:preserve,blocked,floor,skipped}
}
