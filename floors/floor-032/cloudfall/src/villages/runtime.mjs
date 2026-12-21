// AI 協作，原版已由層主審閱。工場、作物和棧橋以同一份局部座標繪製、註冊碰撞。
// 洞穴只提供營地資產，通行地面和入洞由 caves 提供。
import * as T from 'three'
import {batch,surfaces} from '../city/batch.mjs'
import {buildQuarter} from '../city/quarter.mjs'
import {layout,point,hit} from './layout.mjs'
import {workshop,lodge,trim} from './craft.mjs'
import {trades,wheel} from './trades.mjs'
import {fields} from './fields.mjs'
import {stiltLots,stiltStreet,daily,berths} from './homes.mjs'
import {shore} from './shore.mjs'
import {life} from './life.mjs'

export function install(ctx){
  const data=layout(ctx),{buildings,lanes,spaces,landmarks}=data
  const town=buildQuarter(ctx,buildings,lanes)
  town.entries.forEach(berths)
  const pier=landmarks.find(p=>p.type==='pier')
  pier.huts=stiltLots(pier)
  const gangway=(name,a,b,width)=>{
    const [x,z]=point(pier,...a),[X,Z]=point(pier,...b),len=Math.hypot(X-x,Z-z)
    return {name,place:'fish',peak:'fish',x,z,len,width,u:(X-x)/len,v:(Z-z)/len,deck:true}
  }
  data.buildings=buildings.concat(pier.huts)
  data.lanes=lanes.concat(gangway('青灣漁埠',[0,0],[0,38],2.4),gangway('水上木巷',[-37.33,36.5],[32.33,36.5],2.06))
  for(const b of pier.huts)spaces.push({place:'fish',name:'水上木巷',x:b.x,y:b.y,z:b.z,layer:'surface',r:b.r+3})
  const labels=[...new Set(landmarks.filter(p=>['ore','study','view','hunt','wool','mill','wind','gauge','pier','pen'].includes(p.type)).map(p=>p.name))]
  const shared=surfaces(ctx,labels),groups=new Map(),root=new T.Group()
  const grid=new Map(),key=(x,z)=>Math.floor(x/32)*512+Math.floor(z/32)
  let rotor
  root.name='三村五據點・農林漁牧'
  ctx.scene.add(root)
  for(const p of landmarks){
    p.solids=[];p.decks=[]
    if(!groups.has(p.place))groups.set(p.place,{items:[],layer:p.layer})
    groups.get(p.place).items.push(p)
    if(p.type==='wind'){
      const g=batch()
      wheel(g.local({x:0,y:0,z:0,dx:0,dz:1}))
      rotor=g.mesh(shared.mat,'金麥風車・木骨帆翼')
      const [x,z]=point(p,0,4.82)
      rotor.position.set(x,p.y+10.36,z)
      root.add(rotor)
    }
    const r=p.type==='pier'?73:Math.hypot(p.w,p.d)*.5+9
    for(let i=Math.floor((p.x-r)/32);i<=Math.floor((p.x+r)/32);i++)
      for(let j=Math.floor((p.z-r)/32);j<=Math.floor((p.z+r)/32);j++){
        const k=i*512+j
        if(!grid.has(k))grid.set(k,[])
        grid.get(k).push(p)
      }
  }
  function mount(group,near){
    const g=batch()
    for(const p of group.items){
      const c=workshop(ctx,p,g,near),index=labels.indexOf(p.name)
      if(['ore','view','study','hunt','wool'].includes(p.type)){lodge(c,index);trim(c);if(near)life(c)}
      else if(['pier','net','walk','boat'].includes(p.type)){
        shore(c,index)
        if(p.type==='pier')stiltStreet(c)
      }
      else if(['trees','patch','pen','hay'].includes(p.type))fields(c,index)
      else trades(c,index)
    }
    if(near)for(const b of buildings)if(b.place===group.place)daily(g,b)
    const mesh=g.mesh(shared.mat,group.place+(near?'・近景':'・作業場'))
    if(mesh)root.add(mesh)
    return mesh
  }
  for(const [place,group] of groups){
    const [x,y,z]=ctx.nodes.get(place)
    Object.assign(group,{place,x,y,z})
    group.far=mount(group,false)
  }
  const wind=landmarks.find(p=>p.type==='wind'),bearing=Math.atan2(wind.dx,wind.dz)
  function update(frame){
    town.update(frame)
    const {eye,t}=frame
    rotor.rotation.set(0,bearing,-t*.24,'YXZ')
    rotor.visible=eye.distanceToSquared(rotor.position)<1700**2
    for(const g of groups.values()){
      const d=(eye.x-g.x)**2+(eye.y-g.y)**2+(eye.z-g.z)**2
      g.far.visible=d<1600**2
      if(d<132**2&&!g.near)g.near=mount(g,true)
      else if(d>160**2&&g.near){g.near.removeFromParent();g.near.geometry.dispose();g.near=null}
    }
  }
  function occupied(x,z,r=0){
    if(town.occupied(x,z,r))return true
    const local=r>8?landmarks:grid.get(key(x,z))
    if(!local)return false
    if(local.includes(pier)){
      const u=(x-pier.x)*pier.dz-(z-pier.z)*pier.dx,v=(x-pier.x)*pier.dx+(z-pier.z)*pier.dz
      if(v>=34-r&&v<=39+r&&u>=-38-r&&u<=33+r)return true
    }
    if(spaces.some(p=>p.layer==='surface'&&(x-p.x)**2+(z-p.z)**2<(p.r+r)**2))return true
    return local.some(p=>p.layer==='surface'&&hit(p,x,z,r+.65))
  }
  function floor(x,z,y,layer){
    const h=town.floor(x,z,y,layer)
    if(h!=null)return h
    const local=grid.get(key(x,z))
    if(local)for(const p of local){
      if(p.layer!==layer||!p.decks.length)continue
      const u=(x-p.x)*p.dz-(z-p.z)*p.dx,v=(x-p.x)*p.dx+(z-p.z)*p.dz
      for(const deck of p.decks)if(Math.abs(u-deck.u)<=deck.w/2&&Math.abs(v-deck.z)<=deck.d/2)return deck.y
    }
    return null
  }
  function blocked(x,y,z,r,layer,kind){
    if(town.blocked(x,y,z,r,layer,kind))return true
    const local=grid.get(key(x,z))
    if(!local)return false
    for(const p of local){
      if(p.layer!==layer||!p.solids.length)continue
      if(p.type!=='pier'&&!hit(p,x,z,r+2))continue
      const u=(x-p.x)*p.dz-(z-p.z)*p.dx,v=(x-p.x)*p.dx+(z-p.z)*p.dz
      const h=y-p.y,cam=kind==='camera'
      if(cam&&p.sight)for(const b of p.sight){
        if(h+r>b.lo&&h-r<b.hi&&Math.abs(u-b.x)<b.w/2+r&&Math.abs(v-b.z)<b.d/2+r)return true
      }
      for(const b of p.solids){
        if(Math.abs(u-b.x)>=b.w/2+r||Math.abs(v-b.z)>=b.d/2+r)continue
        if(h+(cam?r:1.74)>b.y-b.h/2&&h-(cam?r:0)<b.y+b.h/2)return true
      }
    }
    return false
  }
  function dispose(){
    town.dispose()
    for(const m of root.children)m.geometry.dispose()
    root.removeFromParent()
    shared.dispose()
  }
  return {...data,entries:town.entries,update,occupied,floor,blocked,dispose,
    stats:()=>({...town.stats(),houses:data.buildings.length,lanes:data.lanes.length,landmarks:landmarks.length,active:[...groups.values()].filter(g=>g.near).map(g=>g.place)})}
}
