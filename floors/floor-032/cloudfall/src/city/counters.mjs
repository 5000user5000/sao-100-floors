// AI 協作，原版已由層主審閱。店內近景全部併入原簷下批次，不建獨立 mesh、光源或貼圖。
import {OAK,LIME,PLANK,BRASS} from './batch.mjs'
import {workshops} from './workshops.mjs'
import {hospitality} from './hospitality.mjs'
import {registries} from './registries.mjs'

const styles={
  // 櫃身、軟裝、桌面、吊燈雙側間距
  forge:[0x484c50,0x9a4930,0x955d40,1.64],
  inn:[0x6b3226,0xa63638,0xc69260,1.46],
  guild:[0x205458,0x268986,0xae7c53,1.79],
  bakery:[0x688150,0x59854e,0xe9b975,1.86],
  store:[0xb8773a,0x8b3423,0xcd9250,0],
  exchange:[0x713d37,0xae6224,0xc58657,1.42],
  bell:[0x283e52,0x4b839a,0x986136,0],
  diner:[0x405f52,0xc05536,0xe1b683,1.22],
  shop:[0x342e49,0x6e5685,0x543947,1.54],
  woods:[0x436349,0x638255,0xdeac70,1.41],
  farm:[0x7a482f,0x467289,0xe0b381,1.8],
  fish:[0x376268,0x345d79,0xbb8f66,0]
}
export function shopStyle(b){
  const id=b.peak==='P04'&&b.role==='guild'?'exchange':b.peak in styles?b.peak:b.role
  const [base,trim,top,lights]=styles[id]??styles.store
  return {id,base,trim,top,lights}
}
const tau=2*Math.PI,ivory=0xffe2ae,oak=0x885332,dark=0x44281e,brass=0xe4a64c,iron=0x3b3937
export function dress({box,beam,q},b){
  const {id,base,trim,top,lights}=shopStyle(b)
  const A=b.w/2,W=-b.d/2,Z=W+1.74,Y=1.265
  // 繞 Y 軸放樣，第一層直接接觸承托面。布器、陶器和銅器沿用室內材質。
  function pot(x,y,z,r,profile,c,t=LIME,n=8,scale=1){
    const pt=(i,[h,w])=>[x+r*w*Math.cos(tau*i/n)*scale,y+h*r,z+r*w*Math.sin(tau*i/n)]
    for(let i=0;i<n;i++)for(let j=1;j<profile.length;j++){
      const a=profile[j-1],d=profile[j]
      q(pt(i,a),pt(i+1,a),pt(i+1,d),pt(i,d),c,t)
    }
  }
  function disk(x,y,z,r,c,inner=0,n=12,t=OAK){
    const p=(i,a)=>[x+a*Math.cos(tau*i/n),y+a*Math.sin(tau*i/n),z]
    for(let i=0;i<n;i++)q(p(i,r),p(i+1,r),p(i+1,inner),p(i,inner),c,t)
  }
  function jar(x,y,z,r,c){
    pot(x,y,z,r,[[0,.62],[.91,1],[1.52,.41],[1.83,.47],[1.83,0]],c,BRASS)
    pot(x,y,z,r,[[1.61,.47],[1.74,.49]],brass,BRASS)
  }
  function sprig(x,y,z,r,c=0x678348){
    for(const i of [-2,-1,0,1,2]){
      const u=Math.sin(i*1.4),v=Math.cos(i*1.4),h=r*(1.3+.25*i)
      q([x,y,z],[x+(.45*u+.24*v)*r,y+h*.52,z+(.45*v-.24*u)*r],
        [x+r*u,y+h,z+r*v],[x+(.45*u-.24*v)*r,y+h*.52,z+(.45*v+.24*u)*r],i%2?c:0x9aa94c)
    }
  }
  // 所有靠牆陳列都從牆面起算，避免掛件或層板與牆壁分離。
  function panel(x,y,w,h,c,t=PLANK){
    box(x,y,W+.056,w,h,.12,c,t)
    for(const s of [-1,1])box(x,y+s*h/2,W+.077,w+.16,.105,.17,dark)
    return W+.116
  }
  function shade(i){
    const x=lights?i*lights:0,z=lights?-.62:i*1.22
    beam([x,4.1,z],[x,3.31,z],.035,iron)
    pot(x,2.96,z,.19,[[0,0],[0,.52],[.45,1],[1.49,.95],[1.97,.48],[1.97,0]],0xffc460,BRASS,6)
    pot(x,3.22,z,.32,[[0,.88],[0,1],[.16,1],[.62,.2],[.62,0]],i===1||!lights?base:trim,BRASS,8)
    pot(x,2.93,z,.114,[[0,0],[.34,1]],brass,BRASS,6)
  }
  function runner(x,w,c=trim,length=.81){
    const z=Z+.545,y=Y+.007,l=y-length
    box(x,Y+.0035,z-.48,w,.007,.96,c,LIME)
    const band=(a,b,d,e,t,off=0)=>q([a,d,z+off],[b,d,z+off],[b,e,z+off],[a,e,z+off],t)
    band(x-w/2,x+w/2,l,y,c)
    for(const i of [-1,1])band(x+i*w*.44,x+i*w*.39,l,y,ivory,.002)
    for(const h of [.045,.115])band(x-w/2,x+w/2,l+h,l+h+.03,ivory,.004)
    return y
  }
  // 門內織毯直接貼地，最高 12 mm，不建立碰撞或改寫腳下坡面。
  if(['inn','fish','guild','shop'].includes(id)){
    const w=id==='guild'?1.76:id==='fish'?2.72:2.1
    const z=.6,d=id==='fish'?2.79:3.46
    box(0,.004,z,w,.008,d,id==='shop'?base:trim,LIME)
    for(const i of [-1,1]){
      box(i*(w/2-.115),.009,z,.047,.004,d-.14,ivory,LIME)
      for(const t of [.12,.205])box(0,.009,z+i*(d/2-t),w-.29,.004,.037,ivory,LIME)
    }
    if(id!=='fish')for(const j of [-1,0,1]){
      const v=z+j*.86
      q([-.33,.011,v],[0,.011,v-.36],[.33,.011,v],[0,.011,v+.36],id==='shop'?trim:base)
    }
  }
  for(const i of [-1,1])shade(i)
  const g={box,beam,q,A,W,Z,Y,id,base,trim,top,ivory,dark,brass,oak,iron,pot,disk,jar,sprig,panel,runner}
  if(id==='guild'||id==='exchange')registries(g)
  else if(['bakery','inn','fish','diner','farm'].includes(id))hospitality(g)
  else workshops(g)
}
