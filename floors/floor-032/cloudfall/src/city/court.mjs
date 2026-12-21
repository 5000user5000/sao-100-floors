// AI 協作，原版已由層主審閱。山坡住宅在平緩面留院，長屋外沿留廊柱。
import {OAK,STONE,TILE} from './batch.mjs'
import {roots} from './plan.mjs'
const timber=0x674232,slate=0x777161,iron=0x494a40,brass=0xba8941
export function courts(ctx,buildings,space){
  const yard=[],road=ctx.features.get('roads'),signs=ctx.features.get('signs'),transit=ctx.features.get('transit')
  for(const b of buildings){
    if(b.role!=='house'&&b.role!=='store')continue
    const {dx,dz}=b,d=4.48,w=Math.min(b.w,7.4)
    const u=b.d/2+d/2,x=b.x-u*dx,z=b.z-u*dz
    const r=Math.hypot(w,d)/2
    if(roots.some(t=>Math.hypot(t.x-x,t.z-z)<r+t.r)||yard.some(t=>Math.hypot(t.x-x,t.z-z)<r+t.r+1.1))continue
    const route=road.nearest(x,z)
    if(route.distance<r+route.width/2+1||transit?.occupied(x,z,r)||signs?.occupied(x,z,r))continue
    if(buildings.some(p=>p!==b&&Math.hypot(x-p.x,z-p.z)<p.r+r+2.35))continue
    if(Math.abs(b.y-ctx.height(x,z))>.42)continue
    const parts=[],sample=(a,c)=>ctx.height(x+a*dz+c*dx,z-a*dx+c*dz)
    let bad=false
    for(const a of [-w/2,0,w/2])for(const c of [-d/2,0,d/2]){
      if(Math.abs(b.y-sample(a,c))>.58||c<=0&&space.occupied(x+a*dz+c*dx,z-a*dx+c*dz,.6))bad=true
    }
    if(bad)continue
    const y=sample(0,0)
    const part=(a,h,c,W,H,D,color=timber,type=OAK)=>parts.push([a,h,c,W,H,D,color,type])
    const post=(a,c)=>{
      const low=sample(a,c)-y-.13,high=.99
      part(a,(low+high)/2,c,.17,high-low,.17)
      part(a,high,c,.25,.104,.25,slate,STONE)
    }
    // 一側留足兩公尺開口，玩家能從巷口繞到後院。
    for(const sign of [-1,1]){
      const a=sign*w/2
      post(a,-d/2);post(a,0)
      for(const h of [.4,.8])part(a,h,-d/4,.093,.115,d/2)
      if(sign>0){
        post(a,d/2-.4)
        for(const h of [.4,.8])part(a,h,d/4-.2,.093,.115,d/2-.4)
      }
    }
    post(0,-d/2)
    for(const h of [.4,.8])part(0,h,-d/2,w,.11,.12)
    if(b.variant%3){
      const q=w/2-.97
      for(const c of [-.89,.97])part(q,.22,c,.35,.64,.33,slate,STONE)
      part(q,.52,0,.65,.16,2.32)
      part(q+.29,.77,0,.114,.47,2.3)
    }
    const court={x,y,z,w,d,r,dx,dz,parts,peak:b.peak,home:b.id}
    yard.push(court);b.court=court
  }
  return yard
}
export function court(g,b,lod){
  const yard=b.court
  if(yard&&lod===1){
    const {box}=g.local(yard)
    for(const part of yard.parts)box(...part)
  }
  if(!b.arcade||lod!==1)return
  const {beam,box,q}=g.local(b),A=b.w/2,B=b.d/2
  for(const [u,v,h] of b.arcade){
    box(u,(h+2.65)/2,v,.224,2.65-h,.224,timber)
    box(u,h+.21,v,.47,.64,.47,slate,STONE)
    box(u,2.58,v,.35,.125,.35,brass)
    for(const i of [-1,1])beam([u,1.94,v],[u+i*.69,2.68,v],.119,timber)
  }
  box(0,2.72,B+1.96,b.w,.24,.25,timber)
  q([-A,3.06,B],[A,3.06,B],[A,2.82,B+2.16],[-A,2.82,B+2.16],0x795347,TILE)
  box(0,2.78,B+2.16,b.w,.127,.14,iron)
}
