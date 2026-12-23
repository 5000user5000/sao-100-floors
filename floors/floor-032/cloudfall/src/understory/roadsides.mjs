// AI 協助，原版已由層主審閱。路肩造景按全洞折線、乾地與已建設施篩選，保留主路及交會淨空。
import {V} from './workshop.mjs'
import {themes,chain,roadbed} from './traces.mjs'
import {trackside,wagon} from './haulage.mjs'
const {hypot,atan2,abs}=Math
function separation(x,z,legs){
  let distance=1e6
  for(const p of legs){
    const u=x-p.x,v=z-p.z,t=Math.max(0,Math.min(p.len,u*p.dx+v*p.dz))
    distance=Math.min(distance,(u-p.dx*t)**2+(v-p.dz*t)**2)
  }
  return Math.sqrt(distance)
}
export function roadsides(ctx,ids,{draw,space,sites,trunks}){
  const c=ctx.features.get('caves'),lines=ids.map(id=>chain(id,c.waypoints(id)))
  const legs=lines.flatMap(l=>l.legs),posts=[],spans={},rnd=ctx.rng(32159)
  const [lab,,zl]=ctx.nodes.get('lab')
  const occupied=sites.slice()
  function fits(p,r,h){
    const {x,z}=p,m=c.sample(x,z)
    if(!m||m.bridge||m.water!=null||!Number.isFinite(m.ceiling)||m.ceiling-m.y<h+1||c.occupied(x,z,r))return
    if(hypot(x-lab,z-zl)<36+r||hypot(x+1699,z-304.1)<5+r||hypot(x+1120,z+50)<44+r)return
    if(occupied.some(a=>(a.x-x)**2+(a.z-z)**2<(hypot(a.w,a.d)+r+.92)**2))return
    if(trunks.some(a=>(a.x-x)**2+(a.z-z)**2<(a.r*1.3+r)**2))return
    if(posts.some(a=>(a.x-x)**2+(a.z-z)**2<(a.r+r+2)**2))return
    const safe=separation(x,z,legs)-r
    if(safe<3.36)return
    let depth=0
    for(let i=0;i<10;i++){
      const u=x+r*Math.cos(i*.6283),v=z+r*Math.sin(i*.6283),q=c.sample(u,v)
      if(!q||q.water!=null||q.bridge||q.ceiling<m.y+h+.26||abs(m.y-q.y)>.63*r+.05)return
      depth=Math.max(depth,m.y-q.y)
    }
    return {y:m.y,safe,depth}
  }
  const rail=lines.find(l=>l.id==='L015')
  const pivot=rail.legs.find(p=>p.z>-915)
  let trolley=null
  for(let k of [14,18,21,12,26,30,32])for(let s of [-1,1]){
    if(trolley)break
    const loc=rail.at(pivot.d+k,7.98*s),test=fits(loc,3,6.32)
    if(!test)continue
    const {x,z,dx,dz}=loc
    trolley={...loc,...test,id:'coal',y:test.y+1.59,ground:test.y,angle:atan2(dz,dx),r:3,h:4.1,side:s,d:pivot.d+k}
    posts.push(trolley)
    space(V(x,trolley.y-3,z),4.98,2.42,3.1,trolley.angle)
    space(V(x,trolley.y,z),3.07,1.88,2.57,trolley.angle)
    for(let i of [-1,1])space(V(x+dx*i*2+dz*.98,trolley.y,z+dz*i*2-dx*.98),.34,.34,3.78,trolley.angle)
    space(V(x,trolley.y+3.55,z),5.44,2.94,.43,trolley.angle)
    draw('coal',x,z,w=>wagon(w,trolley))
  }
  for(const line of lines){
    const {id,D}=line,theme=themes[id]
    if(!theme)continue
    spans[id]=roadbed(line,ctx,draw,occupied)
    const mining=id==='L015'||id==='mine',primary=id==='L015'
    const start=primary?65:id==='mine'?13:10,stop=D-(primary?64:8)
    let last,rank=0
    for(let target=start;target<=stop;target+=mining?16+rnd()*12:22+rnd()*15){
      const gantry=mining&&(rank++%3!==1),side=theme.side
      const h=({plum:1.99,riftway:3.34,dike:1.08+1.31*rnd(),cut:1.54+.27*rnd(),rill:2.13,rim:1.93})[id]??(gantry?4.3+rnd()*.7:2.91+rnd()*.42)
      const r=({plum:.73,riftway:.55,dike:.93,cut:.68,rill:.79,rim:.97})[id]??.53
      let q
      retry: for(let j of [0,2,-2,5,-5])for(let a of [side,-side]){
        const d=target+j,p=line.at(d,a*(4.98+(gantry?.46:0)))
        const support=fits(p,r,h+.52)
        if(!support)continue
        const {x,z,dx,dz}=p
        const reach=gantry?2.18:1.07
        if(mining){
          const tip=c.sample(x+dz*a*reach,z-dx*a*reach)
          if(!tip||!Number.isFinite(tip.ceiling)||tip.ceiling<support.y+h+.3||tip.y>support.y+h-2.16)continue
        }
        q={...p,...support,id,d,r,h,side:a,gantry,angle:atan2(dz,dx),seed:rnd()}
        break retry
      }
      if(!q)continue
      const {x,y,z,dx,dz,angle}=q
      if(mining){
        const t=gantry?2.18:1.07
        space(V(x,y-.64,z),.72,.72,1.01,angle)
        space(V(x,y+.32,z),.39,.42,h-.3,angle)
        space(V(x+dz*t*.38*q.side,y+h-.28,z-dx*t*.38*q.side),.36,t*1.34,.31,angle)
        space(V(x+dz*t*.91*q.side,y+h-(gantry?1.95:1.38),z-dx*t*.91*q.side),gantry?.8:.59,gantry?.8:.59,gantry?1.82:1.25,angle)
        if(last&&last.side===q.side&&dSafe(q,last,c)){
          q.wire=V(last.x-last.dz*last.side*.29,last.y+last.h-.13,last.z+last.dx*last.side*.29)
        }
      }else{
        const size=({rim:1.4,riftway:.65,dike:1.33,plum:1.36,rill:1.17,cut:.92})[id]
        space(V(x,y-.68,z),size,({rill:.89,rim:1.38,dike:1.04})[id]??size,h+.99,angle)
      }
      posts.push(q)
      last=q
      draw(id,x,z,w=>trackside(w,q))
    }
  }
  return {posts,spans,trolley}
}
function dSafe(a,b,c){
  if(a.d-b.d>31)return false
  for(let i=0;i<=15;i++){
    const f=i/15,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f
    const m=c.sample(x,z),h=(a.y+a.h)*(1-f)+(b.y+b.h)*f-2.5*f*(1-f)
    if(!m||h-m.y<2.9||m.ceiling<h+.18||c.occupied(x,z,.22))return false
  }
  return true
}
