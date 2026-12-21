// AI 協作，原版已由層主審閱。煤花廳轉運台、廢線燈架與舊路工法。
import {V,tau} from './workshop.mjs'
import {themes} from './traces.mjs'
const {sin,cos}=Math
const iron=0x445353,brass=0xd29b58,wood=0x955737,stone=0x7b796d,teal=0x409584
function lantern(w,p,s,c){
  const point=h=>V(p.x,p.y+s*h,p.z)
  w.lathe([[point(-.49),0],[point(-.38),.24*s],[point(.29),.28*s],[point(.43),0]],8,c,{lit:2.65})
  for(const h of [-.47,.34])w.lathe([[point(h-.07),.12*s],[point(h),s*.37],[point(h+.16),s*.13],[point(h+.18),0]],8,iron)
  for(let i=0;i<5;i++){
    const a=tau*i/5,x=p.x+sin(a)*s*.28,z=p.z+cos(a)*s*.28
    w.rod(V(x,p.y-s*.43,z),V(x,p.y+s*.4,z),s*.022,brass)
  }
  w.mist(p,s*6.3,c,.47)
  w.wash(p.x,p.z,s*3.58,c,.23)
}
function local({x,y,z,dx,dz}){
  return (u,h,t=0)=>V(x+u*dx-t*dz,y+h,z+u*dz+t*dx)
}
export function trackside(w,q){
  const {x,z,side,h,angle,id,seed}=q
  const P=local(q),{metal,accent}=themes[id]
  const post=(u,y,t,width,height,c,d=width,l=0)=>w.block(P(u,y,t),width,d,height,c,angle,.12,l)
  const tube=(u,h,t,r,H,c,n=8)=>w.lathe([[P(u,h,t),r],[P(u,h+H,t),r*.92],[P(u,h+H,t),0]],n,c)
  const rope=(u,y,t,r,c)=>w.lathe([[P(u,y,t),r],[P(u,y+.053,t),r*1.014]],10,c)
  const cap=(y,r,c,n=7)=>w.lathe([[P(0,y,0),r],[P(0,y+.1,0),r*.95],[P(0,y+.16,0),r*.63],[P(0,y+.16,0),0]],n,c,{crimp:.073})
  const inside=-side
  w.wash(x,z,1.49,0x101815,.61,.89,angle)
  if(id==='mine'||id==='L015'){
    const fork=q.gantry,r=side
    post(0,-.64,0,.72,1.01,stone)
    post(0,.32,0,.34,h-.32,wood,.38)
    for(let k of [.41,.71,h-.27])post(0,k,0,.393,.106,iron,.42)
    for(let k of [.85,1.19,1.53])post(0,k,0,.36,.112,accent,.405,.55)
    const reach=fork?2.18:1.07
    post(0,h-.26,-r*reach*.38,.31,.27,wood,reach*1.34)
    w.rod(P(0,h-(fork?1.84:1.01)),P(0,h-.18,-r*reach*.73),.12,wood,.15,5)
    const f=P(0,h-(fork?1.34:.89),-r*reach*.91)
    w.rod(P(0,h-.17,-r*reach*.91),f,.029,iron)
    lantern(w,f,fork?1.12:.82,accent)
    if(fork){
      post(0,h-.8,.49*r,.14,.59,brass,.09,.23)
      for(let j=0;j<3;j++)post(0,h-.54+j*.18,.33*r,.158,.064,iron,.56)
      w.rod(P(-.17,h-.18,.28*r),P(.17,h-.18,.28*r),.079,brass)
    }
    if(q.wire){
      const a=P(0,h-.13,side*.29),b=q.wire
      const chain=[]
      for(let i=0;i<=12;i++){
        const t=i/12,d=a.clone().lerp(b,t);d.y-=t*(1-t)*2.5
        chain.push([d,.032])
      }
      w.lathe(chain,5,iron,{tilt:true})
    }
  }else if(id==='cut'){
    post(0,-.74,0,.89,1.2,stone)
    tube(0,.31,0,.31,h-.36,wood)
    post(0,h-.22,0,1.15,.19,iron,.41)
    for(let k=0;k<6;k++)rope(0,.64+k*.068,0,.35,0xbb985d)
    const loop=[]
    for(let i=0;i<=21;i++){
      const t=tau*i/21
      loop.push([P(.37*sin(t),h-.62+.48*cos(t),inside*.3),.049])
    }
    w.lathe(loop,6,brass,{tilt:true})
    lantern(w,P(0,h+.19),.56,accent)
  }else if(id==='riftway'){
    post(0,-.68,0,.65,1.04,stone)
    tube(0,.3,0,.108,h-.29,wood)
    post(0,h-.15,-.26*side,.127,.14,brass,1.49)
    for(let i=0;i<5;i++){
      const t=i*side*-.18,H=h-.85-.38*cos(i*.94)
      w.rod(P(0,h-.1,t),P(0,H,t),.016,iron)
      tube(0,H-.68,t,.061,.69,i%2?teal:brass)
      w.rod(P(-.17,H-.79,t),P(.17,H-.79,t),.036,accent,.019,5,.6)
    }
    for(let j=0;j<2;j++){
      let A=P(0,h-.24-.49*j),B=P(0,h-.64-.49*j)
      for(let i=1;i<=6;i++){
        const f=i/6,t=sin(f*6+j)*.19
        const C=P(f*1.42,h-.24-.49*j-f*.15,t),D=P(f*1.42,h-.64-.49*j+f*.25,t)
        w.quad(A,B,D,C,j?0x337973:accent,.39);A=C;B=D
      }
    }
    lantern(w,P(0,h+.22),.54,accent)
  }else if(id==='rill'){
    // 斷渠閘跡，垂直滑槽與高水位藍痕。
    post(0,-.64,0,1.14,.99,stone,.85)
    for(let i of [-1,1])post(.36*i,.31,0,.25,h-.36,stone,.67)
    for(let i=0;i<5;i++)post(0,.31+i*.22,0,.62,.21,wood,.24)
    w.rod(P(0,1.08),P(0,h+.34),.051,iron)
    post(0,h-.18,0,1.17,.21,metal,.78);post(0,h+.26,0,.71,.088,brass,.18)
    for(let j of [1,-1])for(let i=0;i<4;i++)post(.37*j,.55+.18*i,.34*inside,.21,.066,accent,.069,.76)
    lantern(w,P(-.36,h+.31),.51,accent)
  }else if(id==='rim'){
    // 陶管斷面，灰泥封口，成對隔圈。
    post(0,-.69,0,1.38,1.11,stone,.92)
    for(let j of [-1,1]){
      const X=t=>P(t,.73,j*.37)
      w.lathe([[X(-.69),.25],[X(-.7),.36],[X(-.55),.36],[X(-.54),.32],[X(.55),.32],[X(.69),.345],[X(.69),.23],[X(-.69),.24,0x463731]],12,j===1?metal:0xbc7951,{axisOverride:V(q.dx,0,q.dz)})
    }
    post(0,1.03,0,1.31,.17,0xa89a86,1.26)
    for(let j of [-1,1])post(.37*j,1.21,0,.45,.27,metal,.71)
    lantern(w,P(0,1.79),.7,accent)
  }else if(id==='dike'){
    post(0,-.68,0,1.33,.99,0x8d999c,.97)
    for(let i=0;i<11;i++){
      const a=i*2.4,t=i?.51:.04,H=i?h*(.47+.31*sin(a*6)):h
      const s=P(t*sin(a),.17,t*cos(a))
      const e=P(t*1.28*sin(a),H,t*1.24*cos(a))
      w.lathe([[s,.216],[e,.137],[V(e.x,e.y+.29,e.z),.028]],5,i%2?metal:0x9fc4c7,{tilt:true,lit:.31})
    }
    w.mist(P(0,h),2.1,accent,.17)
  }else{
    // 石灰層疊小龕
    tube(0,-.68,0,.64,1.04,0x8c8e79,6)
    for(let i=0;i<6;i++)cap(.31+.146*i,.68-i*.061,i%2?metal:0xe2d6b7,6)
    for(let i of [-1,1])tube(.229*i,1.16,0,.073,.45,stone)
    cap(1.59,.441,metal);cap(1.74,.22,metal)
    lantern(w,P(0,1.39),.36,accent)
  }
}

export function wagon(w,q){
 const P=local(q),{angle}=q
 const board=(u,h,t,W,H,D,c,l=0)=>w.block(P(u,h,t),W,D,H,c,angle,.064,l)
 board(0,-3,0,4.98,2.88,2.42,stone)
 for(let j=-6;j<=6;j++)board(j*.389,-.17,0,.37,.17,2.62,j%2?0x906345:wood)
 for(let side of [-1,1]){
   board(0,0,side*.56,5.17,.107,.13,iron)
   board(0,.104,side*.56,5.17,.042,.153,0x97856a,.32)
   board(side*2.32,.0,0,.19,.27,1.56,wood)
   board(0,.69,side*.36,3.07,.17,.18,iron)
   for(let i of [-1,1]){
      const axle=t=>P(i*.91,.496,side*t)
      w.rod(axle(0),axle(.82),.08,iron)
      w.lathe([[axle(.44),0],[axle(.44),.36],[axle(.51),.36],[axle(.51),.35],[axle(.637),.35],[axle(.65),.26],[axle(.59),.22],[axle(.635),.10],[axle(.77),.096],[axle(.77),0]],20,iron,{axisOverride:V(-side*q.dz,0,side*q.dx)})
      const ring=[]
      for(let j=0;j<=24;j++){
         const a=j*tau/24
         ring.push([P(i*.91+.297*cos(a),.496+.297*sin(a),side*.646),.029])
         if(j%4===0&&j!==24)w.rod(axle(.648),ring.at(-1)[0],.033,0x917755)
      }
      w.lathe(ring,6,brass,{tilt:true,lit:.16})
      w.rod(axle(.63),axle(.71),.125,brass)
   }
 }
 board(0,.826,0,2.98,.17,1.45,wood)
 for(let i=0;i<5;i++){
   const u=1.16+i*.075,t=.58+i*.06
   for(let j of [-1,1]){
     board(0,.99+i*.221,j*t,2*u+.14,.234,.136,i===4?iron:wood)
     board(j*u,.99+i*.221,0,.128,.234,2*t,i===4?iron:0xaf754a)
   }
 }
 for(let j of [-1,1])for(let k of [-1,0,1]){
   w.rod(P(k*1.13,.88,j*.638),P(k*1.42,2.13,j*.93),.094,iron,.09,6)
   for(let i of [0,1])w.rod(P(k*(1.14+i*.24),1.08+i*.9,j*(.65+i*.26)),P(k*(1.14+i*.24),1.08+i*.9,j*(.79+i*.26)),.049,brass)
 }
 for(let i=0;i<18;i++){
   const u=sin(i*2.47)*1.06,t=cos(i*13.47)*.43,h=2.11+.16*cos(i*1.24)
   w.lathe([[P(u,1.77,t),.43],[P(u,h,t),.32],[P(u,h+.21,t),.027]],5,i%4?0x39414a:0x776046,{crimp:.14})
 }
 // 避車龕的斜撐、捲揚繩輪及棚簷。
 for(let j of [-1,1]){
   board(j*2,-.1,-.98,.3,3.77,.29,wood)
   board(j*2,3.54,-.04,.29,.24,2.92,wood)
   w.rod(P(j*2,2.59,-.98),P(j*2,3.63,.87),.096,wood)
   for(let i=0;i<5;i++)board(j*2,.76+i*.13,-.98,.34,.055,.341,brass)
   w.rod(P(j*2,3.61,.89),P(j*2,2.92,.89),.034,iron)
   lantern(w,P(j*2,2.92,.89),.89,0xffba61)
 }
 for(let i=-5;i<=5;i++)board(i*.49,3.76+.012*(i%2),0,.504,.15,2.9,0x43706b)
 board(0,3.12,-.96,4.51,.31,.34,wood)
 w.wash(q.x,q.z,3.96,0x131a17,.65,.64,angle)
}
