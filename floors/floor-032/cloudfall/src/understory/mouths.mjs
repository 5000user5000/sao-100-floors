// AI 協作，原版已由層主審閱。僅在洞口既有地表與岩肩附著裝飾，不登記新通行面或碰撞。
import {mouths} from '../caves/plan.mjs'
import {V,tau,workshop} from './workshop.mjs'
import {anchor,rig} from './mouth-rigs.mjs'
const {sin,cos,abs,min,max,floor}=Math
// 燈芯、釉色、岩砂、草尖、苔根
const pigments={
 adit:[0xffb33c,0xd0893d,0x625753,0xbb9945,0x606231],
 silt:[0x9cfbcc,0x379c89,0x567a68,0x70b05a,0x245c44],
 upper:[0xff8b4b,0xb34c31,0x68483a,0x9ba343,0x4e692a],
 sluice:[0x88e9ff,0x398faa,0x77857d,0x86ab66,0x4d783e],
 reed:[0xffd788,0xbf833a,0x8a734e,0xc5a359,0x7f733c],
 mist:[0xa8eceb,0x5b8e91,0x85937c,0x91a86a,0x547752],
 snow:[0xffca5e,0xc97337,0xc0b694,0xbebb72,0x807f45],
 brine:[0xbee8ff,0x638f9d,0xc9dbd5,0xcbaa6b,0x8d7545]
}
function margins(w,g,rnd,log){
 const {id,len,at,ground,colors}=g
 const [,paint,stone,leaf,root]=colors
 const reeds=id==='reed',wet=id==='silt'||reeds||id==='mist'
 // 卵礫裙貼合每個邊角，底部埋入真實三角面。門檻正中央不鋪面。
 function grit(d,l,r,c,shape=1){
   if(d+r>=len||d>0&&abs(abs(l)-8)<r)return
   const p=ground(d,l)
   if(!p)return
   const phase=rnd()*tau,h=min(.146,r*(.18+.35*rnd()))
   let a=[],b=[]
   for(let i=0;i<6;i++){
     const t=phase+tau*i/6,q=r*(.73+.3*rnd()),dx=q*cos(t),dz=q*sin(t)*shape
     const P=ground(d+dx,l+dz),Q=ground(d+dx*.65,l+dz*.65)
     if(!P||!Q)return
     P.y-=.031;Q.y+=h*(.42+.31*rnd())
     a.push(P);b.push(Q)
   }
   const v=.65+.57*rnd()
   p.y+=h
   for(let i=0;i<6;i++){
     const j=(i+1)%6
     w.quad(a[i],b[i],b[j],a[j],c,0,v*.77)
     w.tri(b[i],p,b[j],c,0,v)
   }
   log.shale++
 }
 function tuft(d,l,size){
   const p=ground(d,l)
   if(!p)return
   p.y-=.025
   for(let j=0;j<13;j++){
     const a=j*2.4+rnd()*.5,h=size*(.37+rnd()*.66),u=cos(a),v=sin(a)
     const k=(r,y,o)=>V(p.x+size*(r*u-v*o),p.y+y*h,p.z+size*(r*v+u*o))
     const L=k(0,0,-.046),R=k(0,0,.046),A=k(.22,.62,-.054),B=k(.22,.62,.054)
     w.quad(L,R,B,A,root,0,.73+rnd()*.4)
     w.tri(A,B,k(.37+rnd()*.32,.74+rnd()*.37,0),j%3?leaf:root)
   }
   if(reeds&&size>.42){
     const q=V(p.x+.09,p.y+1.4*size,p.z+.034)
     w.rod(p,q,.015,leaf,.012,4)
     w.rod(q,V(q.x+.018,q.y+.26*size,q.z),.039,0x8c4928,.036,6)
   }
   log.tufts++
 }
 for(let s of [-1,1]){
   for(let i=0;i<80;i++){
     const edge=i<38,d=edge?(rnd()+rnd()-1)*4.1:rnd()*(len+2)-5
     const t=edge?2.44+4.85*rnd():3.84+2.35*rnd()
     const n=3+floor(6*rnd()),v=rnd()
     for(let j=0;j<n;j++){
       let f=d+(rnd()-.5)*1.18,l=max(2.05,t+(rnd()-.5)*1.12)
       if(l>7.35&&f>0)continue
       const r=(.039+.34*rnd()**2)*min(1,(l-1.7)*.49)
       if(v<.46&&l>3.22&&j<4)tuft(f,l*s,(.14+.39*rnd())*(wet?1.34:.81))
       else grit(f,l*s,r,j%3?stone:j%2?root:0x665d52,.56+rnd()*.4)
     }
   }
   // 散落的料砂在岩槽邊界聚積，寬度順著局部坡腳變化。最靠近中心處仍留 2.6 m 淨寬。
   for(let i=0;i<17;i++){
     const l=1.57+i*.277+rnd()*.14,a=(rnd()-.5)*(.39+.14*l)
     for(let j=0;j<9;j++){
       const d=a+(rnd()-.5)*(.39+.28*l)
       const r=(.04+.105*rnd())*min(1,l*.38)
       grit(d,(l+.29*(rnd()-.5))*s,r,j%3?stone:0x947752,.52+.41*rnd())
     }
   }
   // 鑿痕、鹽皮及隨機殘磚，讓碎石在草坡與槽底之間過渡。
   for(let i=0;i<56;i++){
     const d=rnd()*5-3,l=1.86+rnd()*2.6
     grit(d,s*l,.045+.091*rnd(),i%3?stone:0x86755d)
   }
   for(let i=0;i<22;i++){
     const d=rnd()*9-4,l=6.35+rnd()*3.34
     if(d>0&&l<8.55)continue
     tuft(d,l*s,.31+.52*rnd())
     for(let j=0;j<4;j++)grit(d+(rnd()-.5)*.78,(l+rnd()*.56)*s,rnd()*.37,stone)
   }
   if(id==='adit'||id==='upper'||id==='sluice'||id==='snow'){
     const timber=id==='upper'||id==='adit'
     for(let i=0;i<22;i++){
       const d=i*.73-2.27,l=s*(3.24+.18*sin(i*.63))
       if(rnd()<.16)continue
       const width=timber?.135:.29,span=timber?.64:.345,off=(rnd()-.5)*.118
       const pts=[[-span,-width],[-span,width],[span,width],[span,-width]].map(([a,b])=>ground(d+a,l+b+a*off))
       if(pts.some(p=>!p))continue
       const c=timber?i%2?0x865939:0x734627:id==='snow'?stone:0x70958e
       const q=ground(d,l);q.y+=.052
       for(const p of pts)p.y+=.021
       for(let j=0;j<4;j++){
         const a=pts[j],b=pts[(j+1)%4]
         w.tri(a,b,q,c)
         w.quad(a,b,V(b.x,b.y-.18,b.z),V(a.x,a.y-.18,a.z),c)
       }
       if(timber)grit(d,l,.066,paint)
     }
   }
 }
}
export function entrances(ctx,scene,materials){
 const c=ctx.features.get('caves'),active=new Map(),records=[]
 const gates=mouths.map(([id,name,x,z,u,v,len],i)=>{
   const at=(d,l,y)=>V(x+d*u-l*v,y,z+d*v+l*u)
   const ground=(d,l)=>{
     const p=at(d,l,0)
     if(d>0&&d<len&&abs(l)<8){
       const m=c.sample(p.x,p.z)
       if(!m||m.water!==null)return null
       p.y=m.y
     }else p.y=ctx.height(p.x,p.z)
     return p
   }
   return {id,name,x,z,u,v,len,at,ground,i,colors:pigments[id],y:ctx.height(x,z)}
 })
 function setup(g,near){
   const w=workshop(materials,c.sample)
   const log={id:g.id,near,shale:0,tufts:0,anchors:[]}
   if(near)margins(w,g,ctx.rng(41191+g.i),log)
   else for(let s of [-1,1])for(let deep of [false,true]){
     const p=anchor(c,g,s,deep)
     if(!p)continue
     rig(w,g,p)
     log.anchors.push(p)
   }
   const group=w.assemble()
   group.name=(near?'入口碎石與草叢 ':'岩肩引燈 ')+g.id
   scene.add(group)
   if(ctx.test)records[g.i*2+Number(near)]=log
   return group
 }
 function release(k,a){
    for(const m of a.children)m.geometry.dispose()
    a.removeFromParent();active.delete(k)
 }
 function update({focus,mode,layer}){
   if((mode==='walk'?layer:ctx.viewLayer)==='tower'){
     for(const [k,a] of active)release(k,a)
     return
   }
   for(const g of gates){
     const r=(focus.x-g.x)**2+(focus.z-g.z)**2+(focus.y-g.y)**2
     for(let i=0;i<2;i++){
       const k=g.i*2+i,a=active.get(k)
       if(!a&&r<(i?64:119)**2)active.set(k,setup(g,!!i))
       if(a&&r>(i?78:137)**2)release(k,a)
     }
   }
 }
 return {update,records,dispose(){for(let [k,a] of active)release(k,a)}}
}
