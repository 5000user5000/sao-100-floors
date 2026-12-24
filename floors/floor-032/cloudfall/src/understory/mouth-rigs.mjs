// AI 協作，原版已由層主審閱。以原岩肩的阻擋體積反查可用的鎖固範圍。
// 全部金工與木作置於原岩柱範圍，不延伸或改寫既有碰撞。
import {V,tau} from './workshop.mjs'
const {sin,cos,max,abs}=Math
const brass=0xd8a352,wood=0x955333,rope=0xd0ac75,iron=0x414646,bone=0xdacb9e
export function anchor(c,g,s,deep){
 let best
 const scale=deep?.6:1
 const aim=deep?g.len-4:8
 const tilt=deep?.16:.28
 for(let d=aim-2;d<aim+(deep?2:5);d+=.36){
   let l=0
   const f=g.ground(d,s*5.8)
   const h=deep?f.y+2.45:max(f.y+1.62,g.y-.34)
   // 沿著兩側石柱的內緣尋找一小塊連續岩面，外沿貼近通道方向。
   for(let i=-5;i<=5;i++){
      const t=1.16*scale*i/5
      let a=4.92
      for(;a<7.8;a+=.052){
        const p=g.at(d+t,a*s,h)
        if(c.occupied(p.x,p.z,-.065)&&c.blocked(p.x,h+1.22*scale,p.z,.002,'cave','camera')
            &&c.blocked(p.x,h-1.36*scale,p.z,.002,'cave','camera'))break
      }
      l=max(l,a+t*tilt)
   }
   const score=l+abs(d-aim)*.085
   if(l>7.08||best&&score>=best.score)continue
   best={d,s,l,h,scale,score,tilt,deep}
 }
 return best
}
export function rig(w,g,p){
 const {d,s,l,h,scale:k,tilt,deep}=p,{id,colors:[glow,paint]}=g
 // u 沿路向，v 指向岩肩，h 是機件的相對高度。
 const P=(u,y,v=0)=>g.at(d+k*u,s*(l+k*(v-u*tilt)),h+k*y)
 const axis=V(-s*g.v,0,s*g.u),theta=Math.atan2(g.v,g.u)
 const bar=(A,B,r,c=wood,l=0)=>w.rod(P(...A),P(...B),r*k,c,r*k,7,l)
 const box=(u,y,v,a,b,t,c,l=0)=>w.block(P(u,y,v),a*k,t*k,b*k,c,theta,.097,l)
 const plate=(a,b,y,t,c)=>w.quad(P(a,y,t),P(b,y,t),P(b,y+.18,t),P(a,y+.18,t),c)
 function circle(u,y,r,t,c,width=.04){
   const loop=[]
   for(let i=0;i<=28;i++){
     const a=tau*i/28
     loop.push([P(u+r*cos(a),y+r*sin(a),t),k*width])
   }
   w.lathe(loop,6,c,{tilt:true,lit:.13})
 }
 const pin=(u,y,v=.22)=>{
   const a=P(u,y,v),b=P(u,y,(8.44-l)/k+u*tilt)
   w.rod(a,b,.089*k,iron)
   ;(p.pins??=[]).push([a.toArray(),b.toArray()])
 }
 function lantern(u,y,a){
    const F=b=>P(u,y+a*b,a*.29)
    const band=(t,r,s,c)=>w.lathe([[F(t),r*k*a],[F(t+.052),s*k*a],[F(t+.11),0]],8,c)
    w.lathe([[F(-.36),.12*k*a],[F(-.32),.207*k*a],[F(.24),.202*k*a],[F(.37),0]],8,glow,{lit:3.52})
    band(-.41,.24,.24,iron)
    band(.23,.285,.223,paint)
    band(.32,.12,.09,brass)
    for(let j of [-1,1])bar([u+.18*j*a,y-.34*a,.19*a],[u+.18*j*a,y+.255*a,.19*a],.021,iron)
    bar([u,y+.39*a,.29*a],[u,y+.39*a,1.17],.043,brass)
    bar([u,y-.38*a,.29*a],[u,y-.38*a,1.14],.054,iron)
    w.mist(F(0),5.32*k*a,glow,.59)
 }
 const wheel=(u,y,r,blade=false)=>{
   bar([u,y,.13],[u,y,1.23],.142,iron)
   circle(u,y,r,.21,blade?paint:brass,.068)
   circle(u,y,r*.85,.32,wood,.045)
   for(let j=0;j<10;j++){
     const a=j*tau/10
     bar([u,y,.21],[u+r*sin(a),y+r*cos(a),.21],.047,j%2?brass:wood)
     if(blade){
       const B=(a,f,t)=>P(u+f*r*sin(a),y+f*r*cos(a),t)
       w.quad(B(a,1.22,.14),B(a+.38,1.22,.14),B(a+.38,.8,.26),B(a,.8,.26),j%2?0x548e88:paint,.19)
     }
   }
   w.lathe([[P(u,y,.075),0],[P(u,y,.096),.106*k],[P(u,y,.22),.12*k]],9,brass,{axisOverride:axis})
 }
 // 岩縫中的雙榫與斜撐伸到兩側連續石背。
 for(let j of [-1,1]){
   const a=.82*j
   bar([a,-1.19,.49],[a,1.03,.49],.128,wood)
   for(let y of [-1.01,deep?.96:id==='silt'?-.06:.36]){
     pin(a,y)
     box(a,y-.077,.38,.269,.154,.19,paint,.12)
   }
 }
 for(let y of [-1.06,.94])bar([-.97,y,.445],[.97,y,.445],.12,wood)
 if(deep){
   for(let j of [-1,1]){
     bar([-.1,.02,.18],[.48,j*.57,.18],.083,paint,.52)
     bar([.68,0,.18],[.48,j*.57,.18],.083,brass)
   }
   lantern(-.51,.03,1.33)
   return
 }

 if(id==='silt'){
   for(let j=0;j<5;j++){
     const u=-.65+.33*j,H=.69-.23*((j+(s+1))%3)
     const v=u-.08*cos(j*3),a=.93
     bar([u,-1.05,.35],[u+.07,-.29,.22],.076,0x376242)
     bar([u+.07,-.29,.22],[v,a,.29],.041,0x689256)
     for(let i=0;i<5;i++){
       const x=u+.07*cos(i*1.17),y=.79-i*.32
       const a=P(x,y,.26),b=P(x+.1,y-.23,.21)
       w.tri(a,b,P(x+(i%2?-.16:.19),y-.07,.14),0x608438,.13)
     }
     bar([u-.12,-1,.32],[u,H,.26],.065,0x5a7546)
     for(let i=0;i<3;i++){
       const v=u+(i-1)*.073,a=H-.53*i+.064*sin(j*2.3),r=(.187-.033*i)*k
       bar([u,a-.24,.29],[v,a-.051,.23],.034,0xb6d398)
       w.lathe([[P(v,a-.09,.23),0],[P(v,a-.067,.23),r],[P(v,a,.23),r*.94],[P(v,a+.14,.23),0]],8,0x61b997,{lit:1.18})
       w.mist(P(v,a,.15),1.35,glow,.17)
     }
   }
 }else if(id==='mist'){
   for(let j=0;j<6;j++){
     const u=-.43+.23*j,h=.82-.14*cos(j*2.1)
     bar([u,.93,.26],[u,h-.31,.26],.018,rope)
     bar([u,h-.31,.26],[u,h-.92-.17*j,.26],.067,j%2?brass:paint,.29)
     box(u,h-1.06-.17*j,.26,.116,.192,.05,bone)
   }
   lantern(-.77,.49,.94)
 }else if(id==='brine'){
   for(let j=0;j<8;j++){
     const u=-.53+.176*j,H=.44+.45*cos(j*2.11)
     w.lathe([[P(u,-1,.32),.13],[P(u*1.31,H-.23,.24),.118],[P(u*1.31,H,.24),0]],5,j%2?0xabccbd:0x6da0ae,{tilt:true,lit:.18})
   }
   lantern(-.73,.56,.96)
 }else if(id==='snow'){
   for(let j=0;j<4;j++){
      const u=-.45+j*.33
      box(u,-.98,.37,.31,1.09+.51*cos(j*1.92),.36,j%2?bone:0xb6ae8d)
      bar([u,-.92,.163],[u,-.52,.163],.027,iron)
      bar([u,-.52,.163],[u+.14,-.36,.163],.027,iron)
   }
   bar([-.67,-.44,.13],[.73,-.44,.13],.075,paint)
   lantern(-.72,.46,1.04)
 }else if(id==='reed'){
   for(let j of [-1,1]){
     const u=.62*j
     box(u,-.82,.39,.166,1.65,.25,wood)
     bar([u,-.08,.13],[u,.1,.67],.13,iron)
   }
   bar([-.9,0,.33],[.96,0,.33],.168,wood)
   for(let i=-6;i<=6;i++)bar([.076*i,0,.33],[.076*i+.069,0,.33],.244,rope)
   bar([-.24,0,.106],[-.24,-.92,.17],.041,rope)
   bar([.81,0,.19],[.91,.55,.19],.064,brass)
   bar([.91,.55,.19],[1.12,.55,.19],.064,wood)
   lantern(-.66,.58,1.04)
 }else if(id==='sluice'){
   wheel(.1,-.12,.7,true)
   box(-.74,-1,.3,.177,1.94,.136,paint)
   for(let j=0;j<11;j++)box(-.73,-.88+.117*j,.19,j%3?.11:.21,.041,.069,bone,.34)
   lantern(-.69,.57,.96)
 }else if(id==='upper'){
   for(let j of [-1,1]){
     bar([.74*j,-.93,.25],[0,.92,.25],.112,paint)
     bar([.63*j,-.83,.16],[.21*j,.18,.16],.045,brass)
   }
   for(let i=0;i<3;i++)plate(-.42+.09*i,.42-.09*i,-.86+.26*i,.13,iron)
   lantern(0,.38,1.1)
 }else{
   wheel(.17,.18,.622)
   for(let i of [-1,1])bar([.17+.622*i,.18,.22],[.17+.49*i,-1.13,.22],.042,rope)
   for(let j=0;j<3;j++)box(-.81,-.89+.16*j,.28,.239,.088,.181,paint,.24)
   lantern(-.78,.24,1.13)
 }
}
