// AI 協助，原版已由層主審閱。沉階湖撤離路，船印、舊灶、繫纜孔、石龕與朝著來路的掌印。
// 實體先登記三維碰撞和支點，黏附裝飾只在分格載入時建造。
import {V,tau} from './workshop.mjs'
const {cos,sin,PI}=Math
const chalk=0xc8b89a,slate=0x6b6e64,cedar=0x895a36,rust=0xb77943,tarnish=0x457269
const gold=0xf5c66b,rope=0xbda271
function lamp(w,p,s){
 const f=y=>V(p.x,p.y+y*s,p.z)
 w.lathe([[f(-.5),0],[f(-.43),s*.31],[f(.31),s*.27],[f(.45),0]],8,0xffb951,{lit:2.23})
 for(let t of [-.45,.41])w.lathe([[f(t-.06),0],[f(t),s*.43],[f(t+.054),s*.42],[f(t+.21),s*.08]],8,tarnish)
 for(let j=0;j<4;j++){
   const a=tau*j/4,x=p.x+cos(a)*s*.31,z=p.z+sin(a)*s*.31
   w.rod(V(x,f(-.41).y,z),V(x,f(.45).y,z),s*.035,rust)
 }
 w.mist(p,s*6,0xffa041,.46);w.wash(p.x,p.z,3.15*s,0xffa34e,.22)
}
function ropeRun(w,a,b,sag,r=.041){
 const points=[]
 for(let i=0;i<=12;i++){
   const t=i/12,p=a.clone().lerp(b,t)
   p.y-=sag*4*t*(1-t)
   points.push([p,r])
 }
 w.lathe(points,5,rope,{tilt:true})
}
function ship(w,o,theta){
 // 浮雕圓章。船首朝向不同，兩處各保留一圈鏽蝕刻痕。
 const at=(x,y,t=0)=>V(o.x+x*cos(theta)-t*sin(theta),o.y+y,o.z+x*sin(theta)+t*cos(theta))
 w.rod(at(0,0,-.11),at(0,0),.61,tarnish,.57,24)
 let chain=[]
 for(let i=0;i<=28;i++){
   const a=i*tau/28
   const p=at(.57*cos(a),.57*sin(a))
   chain.push([p,.041]);w.tri(at(0,0),p,at(.57*cos(a+tau/28),.57*sin(a+tau/28)),0x466058)
 }
 w.lathe(chain,6,rust,{tilt:true,lit:.21})
 for(let i=0;i<14;i++){
   const a=i*tau/14
   w.rod(at(.43*cos(a),.43*sin(a),.02),at(.5*cos(a),.5*sin(a),.02),.01,gold,.014,5,.39)
 }
 w.tri(at(-.05,.36,.03),at(-.31,-.07,.03),at(-.05,-.07,.03),gold,.33)
 w.tri(at(.01,.26,.03),at(.23,-.07,.03),at(.01,-.07,.03),gold,.33)
 w.quad(at(-.35,-.11,.04),at(.34,-.11,.04),at(.18,-.26,.04),at(-.21,-.26,.04),gold,.46)
}
function palm(w,x,z,a){
 const dot=(u,v,r,d,hue)=>{
   const px=x+cos(a)*u-sin(a)*v,pz=z+sin(a)*u+cos(a)*v
   w.wash(px,pz,r*1.08,0xb7b189,.32,d,a,true)
   w.wash(px,pz,r,hue,.9,d,a,true)
 }
 dot(0,0,.92,.79,0x253232)
 for(let i=-2;i<=2;i++)dot(i*.48,.79-.083*i*i,.195,1.32,0x254340)
 for(let i=-2;i<5;i++){
   let u=.23+(i%2)*.11,v=.26+i*.43
   dot(u,v,.066,1.63,0x958972);dot(u,v-.14,.05,.74,0x958972)
 }
}
function jug(w,x,y,z,s,c){
 const ring=(a,b)=>[V(x,y+s*a,z),s*b]
 w.lathe([ring(0,.27),ring(.23,.41),ring(.59,.45),ring(.84,.25),ring(.94,.2),ring(1,.25),ring(1.05,.24),ring(1.06,.17),ring(.77,.17),ring(.77,0)],12,c,{crimp:.03})
 w.lathe([ring(.59,.46),ring(.65,.42)],12,chalk)
 const bend=[]
 for(let i=0;i<=7;i++){
   const a=PI*i/7
   bend.push([V(x+s*(.24+.31*sin(a)),y+s*(.68+.26*cos(a)),z),s*.038])
 }
 w.lathe(bend,5,c,{tilt:true})
}
export function relics({sample,space,box,draw,stair}){
 const y=(x,z)=>sample(x,z).y
 function pier(id,x,z,theta,s){
   const top=y(x,z)+s*1.26
   const at=(a,b,h)=>V(x+s*(a*cos(theta)-b*sin(theta)),top+s*h,z+s*(a*sin(theta)+b*cos(theta)))
   const timber=(a,b,h,u,v,d,c=cedar)=>box(id,at(a,b,h),s*u,s*v,s*d,c,theta)
   for(let i=-1;i<=1;i++)for(let j of [-1,1]){
     const p=at(i*2.51,j*1.23,0),lo=y(p.x,p.z)
     const t=(lo-top)/s
     timber(i*2.51,j*1.23,t-.46,.76,.74,.69,slate)
     const height=i===0?.65: j===1?4.42:2.76
     timber(i*2.51,j*1.23,t+.21,.4,.4,height-t-.21)
     timber(i*2.51,j*1.23,height-.13,.48,.48,.19,tarnish)
     draw(id,p.x,p.z,w=>{
       w.wash(p.x,p.z,s*1.32,0x15191b,.75)
       for(let k=0;k<6;k++)w.lathe([[at(i*2.51,j*1.23,.19+.052*k),s*.296],[at(i*2.51,j*1.23,.24+.052*k),s*.30]],9,rope)
       if(!i)lamp(w,at(0,j*1.23,1.07),s*.78)
     })
   }
   for(let j of [-1,1]){
     timber(0,j*.88,-.44,6.08,.34,.24)
     timber(0,j*1.23,j===1?3.87:2.24,6.32,.34,.36,cedar)
   }
   for(let i=-7;i<=7;i++)timber(i*.392,0,-.2,.378,2.95-.16*cos(i*47),.2,i%2?0x805238:0xa7754e)
   // 高水線下的石砌繫纜臺，用連續實體封住矮樑下方。
   const depth=id==='quay'?3.28:1.97
   timber(0,0,-depth,5.1,2.2,depth-.45,slate)
   timber(0,1.23,3.16,1.37,.24,.74,0x765136)
   if(id==='dry'){
     // 撤離後留在乾地的繫纜柱、捲繩與刻劃的計數牌。
     for(const i of [-1,1]){
       const q=at(i*2.51,3.1,0),base=y(q.x,q.z)
       const loc=(x,z,h)=>V(q.x+x*cos(theta)-z*sin(theta),base+h,q.z+x*sin(theta)+z*cos(theta))
       box(id,loc(0,0,-.45),1.04,1.02,.79,slate,theta)
       box(id,loc(0,0,.32),.46,.47,1.19,cedar,theta)
       box(id,loc(0,0,1.45),.57,.55,.13,tarnish,theta)
       draw(id,q.x,q.z,w=>{
         w.wash(q.x,q.z,1.26,0x131a1c,.65)
         for(let k=0;k<6;k++)w.lathe([[loc(0,0,.84+.056*k),.32],[loc(0,0,.895+.056*k),.328]],10,rope)
         ropeRun(w,loc(0,0,.97),at(i*2.51,1.23,.37),.39,.065)
         w.block(loc(0,.263,.37),.33,.06,.43,chalk,theta,.09)
         for(let j=0;j<4;j++)w.rod(loc(-.098+.063*j,.301,.45),loc(-.096+.063*j,.301,.68),.012,slate)
         w.rod(loc(-.126,.301,.51),loc(.115,.301,.61),.014,slate)
       })
     }
     // 乾碼頭留下的捲揚滑輪與半幅撕裂遮帆。高簷避開掌印及人行區。
     space(at(1.28,1.38,2.04),1.45*s,.49*s,2.1*s,theta)
     for(let j=0;j<5;j++)space(at(-.48,.957-.48*j,3.82-.294*j),4.38*s,.49*s,.57*s,theta)
     draw(id,x,z,w=>{
       const axis=V(-sin(theta),0,cos(theta))
       const wheel=(x,h,r)=>{
         const A=t=>at(x,1.42+t,h)
         w.lathe([[A(-.161),0],[A(-.161),s*r],[A(-.084),s*r],[A(-.08),s*r*.87],[A(.08),s*r*.87],[A(.084),s*r],[A(.16),s*r],[A(.16),0]],20,tarnish,{axisOverride:axis})
         w.rod(A(-.24),A(.24),.13*s,rust)
         for(let j=0;j<8;j++){
           const a=j*tau/8
           w.rod(A(.16),at(x+r*.86*cos(a),1.58,h+r*.86*sin(a)),s*.033,gold)
         }
       }
       wheel(1.26,3.43,.579);wheel(1.26,2.38,.281)
       for(let i of [-1,1])w.rod(at(1.26+.535*i,1.42,3.59),at(1.26+.254*i,1.42,2.31),.054*s,rope)
       w.rod(at(1.26,1.42,3.44),at(1.26,1.18,4.13),.107*s,rust)
       for(let i=0;i<9;i++){
         const panel=(u,t)=>at(-2.6+.465*u,1.23-2.46*t,4.29-1.56*t-.21*sin(t*PI)+.069*cos(u*2))
         const c=i%3===0?0xc9a37a:i%2?0x376660:0x58817a
         for(let j=0;j<6;j++)w.quad(panel(i,j/6),panel(i+1,j/6),panel(i+1,(j+1)/6),panel(i,(j+1)/6),c,.21)
         const a=panel(i,0),b=panel(i+1,0),p=a.clone(),q=b.clone()
         p.y-=s*(.19+.16*cos(i));q.y-=s*(.28+.14*sin(i*3))
         w.quad(a,b,q,p,c,.25)
       }
     })
     const hand=at(.19,3.93,0)
     draw(id,x,z,w=>palm(w,hand.x,hand.z,theta))
   }
   draw(id,x,z,w=>{
     ship(w,at(0,1.44,3.59),theta)
     w.wash(x,z,s*3.7,0x201c1c,.76,.6,theta)
     for(let i of [-1,1]){
       w.rod(at(2.51*i,1.23,2.79),at(1.33*i,1.23,3.87),s*.14,cedar)
       w.rod(at(2.51*i,-1.23,2.62),at(2.51*i,1.23,4),s*.1,rust)
       ropeRun(w,at(2.51*i,1.23,3.94),at(2.51*i,-1.23,2.62),.78)
     }
     ropeRun(w,at(-2.51,-1.23,2.1),at(2.51,-1.23,2.1),1.1)
     for(let j=0;j<=8;j++)ropeRun(w,at(-2.5,-1.23,2.14-j*.106),at(2.5,-1.23,2.14-j*.106),.84,.014)
     for(let i=1;i<25;i++){
       const f=i/25,h=2.14-.84*f*(1-f)*4
       w.rod(at(5*f-2.5,-1.23,h),at(5*f-2.5,-1.23,h-.86),.012,rope)
     }
     lamp(w,at(-1.34,1.23,3.07),1.17*s)
     w.rod(at(-1.34,1.23,3.71),at(-1.34,1.23,3.97),s*.037,rust)
     for(let j=0;j<3;j++)jug(w,at(1.16+j*.55,.53,0).x,top,at(1.16+j*.55,.53,0).z,s*(.49+.22*cos(j*3)),[rust,chalk,cedar][j])
     if(id==='dry'){
       for(let j=0;j<7;j++){
         const ring=[]
         for(let i=0;i<=24;i++){
           const a=tau*i/24
           ring.push([at(-1.51+.47*sin(a),.12+.47*cos(a),.031+j*.055),.036*s])
         }
         w.lathe(ring,5,rope,{tilt:true})
       }
     }else{
       for(let i=0;i<6;i++){
         const x=-1.84+i*.66,h=1.1+.24*sin(i*13)
         const p=at(x,-1.16,2.05),q=at(x+.43,-1.16,2.05),r=at(x+.42,-1.07,h),u=at(x,-1.07,h-.17)
         w.quad(p,q,r,u,i%2?0x8e6c4c:0x53837e)
       }
     }
   })
 }
 pier('dry',-1703,298,-.56,1.25)
 pier('quay',-636,-487,-.17,.86)
 function stove(id,x,z,theta){
   const h=y(x,z)
   const p=(a,b,c)=>V(x+a*cos(theta)-b*sin(theta),h+c,z+a*sin(theta)+b*cos(theta))
   const brick=(a,b,c,width,depth,height,color)=>box(id,p(a,b,c),width,depth,height,color,theta)
   brick(0,0,-1.14,3.26,1.48,1.33,slate)
   for(let i=-1;i<=1;i++){
     brick(i,.05,.19,.96,1.18,.52,i?0x9e6743:slate)
     brick(i,-.66,.19,1,.31,1.1,i?0xaf825c:slate)
     brick(i,-.66,1.29,1.02,.37,.14,chalk)
   }
   brick(0,.05,.71,3.28,1.5,.24,chalk)
   brick(-1,-.55,1.44,.65,.62,.87,slate)
   brick(-1,-.55,2.31,.79,.74,.18,rust)
   space(p(.86,0,.95),.57,.58,.71,theta)
   space(p(1.2,-.66,1.43),.42,.42,.69,theta)
   draw(id,x,z,w=>{
     w.wash(x,z,2.93,0x181914,.76,.6,theta)
     for(let i of [-1,0]){
       w.block(p(i,.65,.25),.66,.06,.39,0x201d19,theta,.48)
       w.block(p(i,.71,.21),.78,.32,.07,rust,theta)
       w.lathe([[p(i,.05,.95),.39],[p(i,.05,1.01),.4],[p(i,.05,1.02),.29],[p(i,.05,.97),.28],[p(i,.05,.97),0,0x211d19]],14,0x765740)
     }
     const jar=p(.86,0,.95)
     jug(w,jar.x,jar.y,jar.z,.7,0xb06441);lamp(w,p(1.2,-.66,1.76),.63)
   })
 }
 stove('bed',-1382,84,1.29)
 stove('lake',-660,-457,-1.34)
 stove('quay',-635,-492,1.18)
 function alcove(id,x,z,theta){
   const h=y(x,z),a=cos(theta),b=sin(theta)
   const p=(dx,dz,t)=>V(x+dx*a-dz*b,h+t,z+dx*b+dz*a)
   for(let i=-1;i<=1;i+=2){
     box(id,p(i*2,0,-1.61),1.51,1.66,1.91,slate,theta)
     for(let j=0;j<5;j++)box(id,p(i*2,0,.3+j*.49),j===4?1.34:1.06,1.27,.48,j%2?0x818171:0x978871,theta)
     box(id,p(i*2,1.04,-1.74),.86,.96,2.56,slate,theta)
     space(p(i*2,1.04,.82),.66,.66,1.04,theta)
   }
   // 拱券的每一塊楔石由同一圓心出發，兩面收邊。按楔石高度加入相機碰撞。
   for(let i=0;i<13;i++){
     const start=i*PI/13+.004,end=(i+1)*PI/13-.004
     const corner=(t,r,z)=>p(cos(t)*r,z,2.74+r*sin(t))
     const A=corner(start,1.5,-.58),B=corner(end,1.5,-.58),C=corner(end,2.55,-.58),D=corner(start,2.55,-.58)
     const E=corner(start,1.5,.58),F=corner(end,1.5,.58),G=corner(end,2.55,.58),H=corner(start,2.55,.58)
     const k=(start+end)/2,q=corner(k,2,0)
     space(q,Math.abs(sin(k))*.59+Math.abs(cos(k))*1.03,1.15,1.1,theta,-.55)
     draw(id,x,z,w=>{
       const c=i===6?chalk:i%2?0xb49773:0x8e8272
       for(let face of [[A,B,C,D],[H,G,F,E],[A,E,F,B],[D,C,G,H],[D,H,E,A],[B,F,G,C]])w.quad(...face,c)
     })
   }
   draw(id,x,z,w=>{
     const hand=p(0,1.5,0)
     palm(w,hand.x,hand.z,theta)
     for(let i of [-1,1]){
       const v=p(2*i,0,0);w.wash(v.x,v.z,2.12,0x141c1c,.76)
       lamp(w,p(i*2,1.04,1.31),.99)
     }
   })
 }
 alcove('slope',-548,17,-2.17)
 alcove('ledge',-1286,-507,.24)
 // 水尺立於乾濕交界的實岸。舊階向東逐級下降到水中，石面和碰撞用同一標高。
 const x=-630,z=-506,h=y(x,z)
 box('gauge',V(x,h-.52,z),.49,.61,4.47,0x9d8059)
 box('gauge',V(x,h+3.95,z),.66,.78,.26,tarnish)
 space(V(x,h+4.21,z),.69,.69,1.07)
 box('gauge',V(x,h-.47,z),.84,.87,.73,slate)
 draw('gauge',x,z,w=>{
   for(let j=0;j<19;j++){
     w.block(V(x-.25,h+.4+j*.184,z),.053,j%5?.26:.52,.046,j%5?chalk:gold,0,.05,.26)
     w.block(V(x,h+.4+j*.184,z+.308),j%5?.18:.39,.055,.046,j%5?chalk:gold,0,.05,.26)
   }
   lamp(w,V(x,h+4.7,z),.94)
 })
 for(let j=0;j<19;j++){
   const u=-635.1+j*.335,v=-504
   const top=Math.max(y(u-.1675,v),y(u-.1675,v+.54),y(u-.1675,v-.54))+.015
   stair(u,v,.335,1.52,top)
   draw('gauge',u,v,w=>w.block(V(u,top-.53,v),.333,1.52,.53,j%3?0x978e7c:0xaca189,0,.022))
 }
}
