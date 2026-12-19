// AI 協助，原版已由層主審閱。根鬚交織、夾生的白蕈、成扇蕨群。
import {V,tau} from './workshop.mjs'
const {sin,cos}=Math
const bark=[0x62422f,0x946338,0x775836,0x5f4733,0x70503c,0x966f4c]
const frond=[0x6b8f47,0x3e965e,0x408a75,0x98b15a]
function fern(w,rnd,p,h,n){
 const angle=rnd()*tau
 for(let j=0;j<n;j++){
   const a=angle+j*2.4,dir=V(sin(a),0,cos(a)),across=V(cos(a),0,-sin(a))
   const c=frond[Math.floor(rnd()*4)],s=h*(.48+.6*rnd())
   const v=.62+rnd()*.44
   let prev=p
   for(let i=1;i<=5;i++){
     const t=i/5,k=p.clone().addScaledVector(dir,s*t*v)
     k.y+=t*s*(1.89-1.34*t)
     const d=s*.136*sin(t*2.3)
     for(const m of [1,-1]){
       const side=k.clone().addScaledVector(across,d*m).addScaledVector(dir,.09*s)
       const tip=k.clone().addScaledVector(dir,.23*s)
       side.y-=d*.37
       w.tri(prev,side,k,c,.03,m===1?.81:1.11)
       w.tri(k,tip,side,c,.03,m===1?1.01:1.32)
     }
     prev=k
   }
 }
}
const pearl=0xbdecd3,honey=0xffbd64,blue=0x59ded6
function cap(w,p,r,angle,c,rich){
 const reach=.46
 const u=Math.sin(angle),v=Math.cos(angle)
 const point=(f,h)=>V(p.x+r*f*u,p.y+h*r,p.z+r*f*v)
 const top=point(reach,1.84)
 w.lathe([[p,.21*r],[point(reach*.56,1.12),r*.088],[top,r*.13]],rich?6:4,0xd6ca9d,{lit:.23})
 const form=[[point(reach,1.83),r*.13],[point(reach,1.51),r,c,1.64],[point(reach,1.63),r*1.02,pearl,.59]]
 if(rich)form.push([point(reach,2.03),r*.69,c,.49])
 form.push([point(reach+.02,2.26),0,c,.8])
 w.lathe(form,rich?14:7,c,{phase:angle,crimp:.078,ratio:.83})
 if(rich){
   for(let j=0;j<8;j++){
     const a=j*tau/8
     const t=V(top.x+.85*r*sin(a),top.y-.29*r,top.z+.69*r*cos(a))
     w.tri(point(reach,1.68),t,top,pearl,1.42)
   }
   w.mist(point(reach,1.32),r*8.5,c,.29)
 }
}
export function colony(w,rnd,x,z,s,rich,tint=0){
 const c=tint||[pearl,blue,honey,pearl][Math.floor(rnd()*4)]
 const a=tau*rnd(),count=rich?13:5
 w.wash(x,z,s*1.87,c,.16,.83,a)
 w.wash(x,z,s*.71,0x1a1f1d,.54,.77,a)
 for(let i=0;i<count;i++){
   const t=a+i*2.4,d=i?s*(.43+.65*rnd()):0
   const px=x+sin(t)*d,pz=z+cos(t)*d,m=w.sample(px,pz)
   if(!m||m.water!=null||m.clearance<.18)continue
   const p=V(px,m.y-.036,pz)
   if(i&&i%2===0)fern(w,rnd,p,s*(.37+rnd()*.54),rich?9:4)
   else cap(w,p,s*(i?.07+.12*rnd():.165+.155*rnd()),t,c,rich||i===0)
   if(rich||i===0){
     for(let j=0;j<(rich?11:5);j++){
       const turn=tau*rnd(),span=s*(.08+.21*rnd()),rise=s*(.17+.31*rnd())
       const end=V(px+sin(turn)*span,p.y+rise,pz+cos(turn)*span)
       const side=V(cos(turn)*.035*s,0,-sin(turn)*.035*s)
       const mid=p.clone().lerp(end,.47);mid.y+=rise*.18
       const v=mid.clone().add(side),u=mid.clone().sub(side)
       w.tri(p,v,u,0x295446);w.tri(v,u,end,j%2?0x97b451:0x59a979)
     }
   }
 }
}
// 中軸樣條傳給碰撞處理。底層使用膨大的根頸，上層沿裂隙擺動。
export function trunk(x,y,z,h,r,seed){
 const a=tau*seed
 const nodes=[]
 for(let t of [0,.015,.04,.075,.124,.185,.255,.34,.45,.6,.74,.85,.93,.985,1]){
   const bend=Math.min(1,t*4)*sin(t*3.14)
   const wind=1.2+3*seed
   const p=V(x+r*bend*wind*cos(a+t*6),y+t*(h+.37)-.23,z+r*bend*wind*sin(a+t*8))
   const rad=r*(.55+.076*cos(t*15)+.34*Math.exp(-t*20)+.53*t**5)
   nodes.push([p,rad])
 }
 return nodes
}
export function root(w,rnd,data,r,hero){
 data=data.map(([p,d])=>[p.clone(),d])
 const [base]=data[0],height=data.at(-1)[0].y-base.y
 base.y-=.35+r*.65
 const {x,z}=base
 w.lathe(data,hero?14:9,bark[0],{crimp:.1})
 w.wash(x,z,r*1.7,0x141a1b,.76)
 const n=hero?10:3
 for(let i=0;i<n;i++){
   const c=bark[i%6],phase=tau*(i+.25*rnd())/n,swirl=4+rnd()*5
   const s=.18+rnd()*.18
   const branch=data.map(([p,d],j)=>{
     const t=j/data.length,a=phase+t*swirl+.16*sin(t*14)
     return [V(p.x+sin(a)*d*.89,p.y,p.z+cos(a)*d*.89),s*d*(1+.19*cos(t*22))]
   })
   w.lathe(branch,hero?7:5,c,{tilt:true,crimp:.12,phase})
   // 頂端分岔鬚根只在頂面以下生長，細端懸垂。
   const [start,rad]=branch[hero?9+i%5:11],hang=Math.min(start.y-base.y-6,height*(.26+rnd()*.31))
   const spread=r*(.64+rnd()*1.14)
   let fall=[]
   for(let j=0;j<=11;j++){
     const t=j/11,u=spread*(1-Math.exp(-t*5))
     const p=V(start.x+u*sin(phase)+.15*r*sin(t*17),start.y-hang*t,start.z+u*cos(phase)+.12*r*sin(t*11))
     fall.push([p,rad*(1-t*.96)*.46])
     if(hero&&j>0&&j<9&&rnd()<.55)fern(w,rnd,p,.22+r*.11,3)
   }
   w.lathe(fall,5,c,{tilt:true})
   if(!hero)continue
   // 低處生長一叢一叢的層架菌，寬扁的菌蓋側生在樹皮上。
   for(let j=1;j<6;j++){
     const t=rnd()*.85,angle=phase+(j+t)*swirl/branch.length+.16*sin((j+t)*14/branch.length)
     const p=branch[j][0].clone().lerp(branch[j+1][0],t)
     const d=branch[j][1]*.54
     const q=V(p.x+sin(angle)*d,p.y,p.z+cos(angle)*d)
     if(rnd()>.54){
       const size=r*(.13+.177*rnd()),count=2+Math.floor(rnd()*4)
       for(let k=0;k<count;k++){
         const t=k/count,b=size*(1-t*.63),u=(rnd()-.5)*size
         const f=(offset,h)=>V(q.x+sin(angle)*offset+cos(angle)*u,q.y+size*t+h,q.z+cos(angle)*offset-sin(angle)*u)
         const tint=i%3?blue:honey
         w.lathe([[f(-d,-b*.4),.18*b],[f(.27*b,0),b,tint,1.97],[f(.27*b,b*.09),1.01*b,pearl,.71],[f(.18*b,b*.19),.89*b,tint,.46],[f(.1*b,b*.35),0,tint,.18]],11,tint,{phase:angle,crimp:.081,ratio:.9})
         if(!k)w.mist(f(.85*b,0),b*6,tint,.39)
       }
     }else fern(w,rnd,q,.61+r*.32,8)
   }
   const stem=branch[2][0]
   const tendril=[[stem,branch[2][1]*.7]]
   for(let j=1;j<=8;j++){
     const t=j/8,angle=phase+.22*sin(t*6)
     const px=x+r*(.84+.84*t)*sin(angle),pz=z+r*(.84+.84*t)*cos(angle),m=w.sample(px,pz)
     if(!m||m.water!=null||m.clearance<.6)break
     tendril.push([V(px,m.y-.08+.09*sin(t*5),pz),r*(.11-.106*t)])
   }
   if(tendril.length>1)w.lathe(tendril,6,c,{tilt:true})
 }
}
// 橫穿兩株纏根的懸垂根毯，最低莖部距角色腳點逾 5 m。
export function canopy(w,rnd,A,B){
 const a=A[3][0],b=B[3][0]
 for(let j=0;j<4;j++){
   const arc=[]
   for(let i=0;i<=24;i++){
     const f=i/24,h=sin(f*Math.PI),k=j*2.32+f*7,p=a.clone().lerp(b,f)
     p.y+=h*(4.2+sin(k)*.63)
     p.z+=h*(cos(k)*.72-.93)
     arc.push([p,.48-.075*j])
     if(rnd()<.3)fern(w,rnd,p,1.06,6)
     if(j===1&&i>3&&i<22){
       const length=.85+rnd()*3.36
       const tail=[]
       for(let t=0;t<=12;t++){
         const q=p.clone()
         q.x+=.11*sin(t*.67);q.y-=length*t/12;q.z+=.16*sin(t*.51)
         tail.push([q,.041*(1-t/14)])
         if(rnd()<.52)fern(w,rnd,q,.27,3)
         if(t===10&&rnd()<.64)cap(w,q,.146,k,blue,true)
       }
       w.lathe(tail,5,0x574932,{tilt:true})
     }
   }
   w.lathe(arc,9,bark[j],{tilt:true,crimp:.11})
 }
}
