// AI 協作，原版已由層主審閱。依洞內折線投影棄置路床、回填枕木與支徑的連續線索。
// 沿途全是埋入岩面的磨耗痕，不建立新的可走高度面。
import {V} from './workshop.mjs'
const {hypot,cos,sin,abs}=Math
export const themes={
  L015:{side:1,metal:0xd1a477,accent:0xffbd67,pitch:1.16},
  mine:{side:-1,metal:0xb7885b,accent:0xf38c45,pitch:1.42},
  plum:{side:-1,metal:0xcecca8,accent:0xe7f5bd,pitch:2.7},
  cut:{side:1,metal:0xa37c4c,accent:0xf4ba65,pitch:3.2},
  rim:{side:1,metal:0xad5641,accent:0xd68a62,pitch:2.37},
  dike:{side:-1,metal:0xd5e2ee,accent:0xbdeadb,pitch:2.1},
  riftway:{side:1,metal:0x4a9388,accent:0x66cdb4,pitch:3.12},
  rill:{side:1,metal:0x687a7b,accent:0x6fc1eb,pitch:1.72}
}
export function chain(id,points){
  let D=0
  const legs=[]
  for(let i=1;i<points.length;i++){
    const [x,,z]=points[i-1],[a,,b]=points[i],d=hypot(a-x,b-z)
    if(d<.001)continue
    legs.push({x,z,dx:(a-x)/d,dz:(b-z)/d,d:D,len:d})
    D+=d
  }
  function at(d,u=0){
    const l=legs.find(l=>d<=l.d+l.len)??legs.at(-1)
    const {dx,dz}=l
    return {x:l.x+dx*(d-l.d)-u*dz,z:l.z+dz*(d-l.d)+u*dx,dx,dz}
  }
  return {id,D,legs,at}
}

// 每節首、末及中間四等分點檢查軌距兩端。舊路基側傾超過 1:10 時僅留上坡側殘軌。
function crossSlope(c,{x,z,dx,dz},step,half){
 let steepest=0
 for(let i=-2;i<=2;i++){
  const t=step*i/4,X=x+dx*t,Z=z+dz*t
  const lo=c.sample(X+dz*half,Z-dx*half),hi=c.sample(X-dz*half,Z+dx*half)
  if(!lo||!hi||lo.water!=null||hi.water!=null||lo.bridge||hi.bridge)return null
  const grade=(hi.y-lo.y)/(2*half)
  if(abs(grade)>abs(steepest))steepest=grade
 }
 return steepest
}
function trace(w,id,q,seed,step){
 const {x,z,dx,dz}=q,{accent,metal,side}=themes[id]
 const profile=(d,u,h=0)=>{
   const a=x+dx*d-dz*u,b=z+dz*d+dx*u,m=w.sample(a,b)
   if(!m||m.bridge||m.water!=null||!Number.isFinite(m.ceiling))return null
   return V(a,m.y+h,b)
 }
 // 矮條帶逐段貼合岩面，窄邊收進地坪。避免在跨格面上以深度偏移粗略覆蓋。
 function strip(a,b,u,r,h,color,lit=0,shift=0){
   const count=Math.max(1,Math.ceil(Math.max(abs(b-a),abs(shift))/.47))
   let prev
   for(let i=0;i<=count;i++){
     const f=i/count,t=a+(b-a)*f,v=u+f*shift
     const p=profile(t,v-r,h),l=profile(t,v+r,h)
     if(!p||!l)return
     const below=p.clone(),under=l.clone()
     below.y-=.22;under.y-=.22
     if(prev){
       const [A,B,C,D]=prev
       w.quad(A,B,l,p,color,lit)
       w.quad(A,p,below,C,color,.01,.61)
       w.quad(l,B,D,under,color,.01,.66)
     }
     if(!i||i===count)w.quad(p,l,under,below,color,0,.59)
     prev=[p,l,below,under]
   }
 }
 const a=-step/2,b=step/2
 if(id==='L015'||id==='mine'){
   const branch=id==='mine',half=branch?.46:.56
   if(seed>(branch?.18:.08)){
     for(let j=0;j<4;j++){
       if(q.single){
         const missing=q.single>0?j:3-j
         if(!missing||(missing===1&&seed<.62))continue
       }
       const width=.447,t=(j-1.5)*width
       const P=profile(-.126,t-width/2,.023),Q=profile(.126,t-width/2,.023),R=profile(.126,t+width/2,.023),S=profile(-.126,t+width/2,.023)
       if(!P||!Q||!R||!S)continue
       const c=seed>.58?0x995838:0x774a31
       w.quad(P,Q,R,S,c,.16)
       for(let [i,k] of [[P,S],[Q,R],...(j===0?[[P,Q]]:j===3?[[S,R]]:[])]){
         w.quad(i,k,V(k.x,k.y-.18,k.z),V(i.x,i.y-.18,i.z),c)
       }
     }
   }
   for(const s of [-1,1]){
     if(q.single ? s!==q.single : q.broken&&s>0)continue
     const u=s*half
     strip(a-.001,b+.001,u,.103,.035,0x664732,.081)
     strip(a,b,u,.049,.064,metal,.43)
     if(seed>.18&&seed<.73)strip(-.079,.079,u+.107*s,.035,.043,0x7d8373,.28)
   }
 }else if(id==='rill'){
   // 溢流槽與銅套箍，乾段沒有虛造水面。
   strip(a,b,0,.33,.011,0x293942)
   for(const s of [-1,1])strip(a+.026,b-.026,s*.351,.098,.06,metal,.18)
   if(seed>.58)strip(a+.07,a+.18,0,.43,.078,0x997253,.29)
 }else if(id==='rim'){
   for(let i=0;i<3;i++){
     const d=a+i*step/3
     strip(d,d+.68,-.12,.19,.046,i===1?0xc77954:metal,.22,.095)
     if(seed>.39)strip(d+.12,d+.81,.37,.18,.027,0x854835,.27,.095)
   }
 }else if(id==='dike'||id==='plum'){
   const salt=id==='dike'
   for(let i=0;i<3;i++){
     const t=a+step/3*i
     const v=side*(seed-.5)*.48+i*.096
     strip(t+.01,t+step*.31,v,.19+seed*.136,.048,metal,salt?.51:.21,(.5-seed)*.2)
     if(seed>.35)strip(t,t+step*.28,v-.57,.095,.027,salt?0x91abb6:0xb9a780,.21)
   }
 }else if(id==='cut'){
   strip(a,b,.28,.053,.021,0x926448,.16)
   if(seed>.11)strip(-.5,.51,-.12,.17,.025,metal,.14,(seed-.5)*.19)
 }else{
   // 風隙斜紋，銅綠嵌在深色風化紋中。
   strip(a+.04,b-.04,0,.11,.036,metal,.24)
   for(let s of [-1,1])strip(-.6,.37,s*.62,.071,.026,0x6c9488,.24,-s*.43)
 }
 if(seed>.76){
   const base=side*(id==='mine'||id==='L015'?1.12:.79)
   for(let s of [-1,1])strip(-.26,.26,base+s*.19,.044,.036,accent,.48,-s*.19)
 }
}
export function roadbed(line,ctx,draw,sites){
  const {id,D,legs}=line,{side,pitch}=themes[id]
  const mine=id==='L015'||id==='mine'
  const c=ctx.features.get('caves'),random=ctx.rng(id.charCodeAt(0)*619+Math.floor(D))
  const [x0,,z0]=ctx.nodes.get('lab')
  const spans=[]
  for(const l of legs){
    const n=Math.max(1,Math.round(l.len/pitch)),step=l.len/n
    const offset=side*(mine?2.43:2.99)
    for(let i=0;i<n;i++){
      const d=l.d+(i+.5)*step
      if(id==='L015'?(d<54||d>D-58):d<5.6||d>D-5.6)continue
      const q={dx:l.dx,dz:l.dz,x:l.x+l.dx*(i+.5)*step-offset*l.dz,z:l.z+l.dz*(i+.5)*step+offset*l.dx}
      const {x,z}=q,m=c.sample(x,z)
      if(!m||m.water!=null||!Number.isFinite(m.ceiling)||m.bridge||hypot(x-x0,z-z0)<36)continue
      if(sites.some(p=>(x-p.x)**2+(z-p.z)**2<(1.21+Math.max(p.w,p.d))**2))continue
      const seed=random()
      if(mine){
        const grade=crossSlope(c,q,step,id==='mine'?.46:.56)
        if(grade==null)continue
        q.grade=grade
        q.single=abs(grade)>.1?Math.sign(grade):0
        q.broken=seed<(id==='mine'?.065:.018)
      }
      draw(id,x,z,w=>trace(w,id,q,seed,step))
      spans.push(mine?{d,grade:q.grade,dual:!q.single&&!q.broken}:d)
    }
  }
  return spans
}
