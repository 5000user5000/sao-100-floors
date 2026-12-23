// AI 協作，原版已由層主審閱。家具與碰撞共用資料，陳列小物只附在牆上、桌面及架內。
import {OAK,STONE,PLANK,BRASS} from './batch.mjs'
import {shopStyle,dress} from './counters.mjs'
const oak=0x855337,dark=0x4d3025,pine=0xc28a58,iron=0x454747,gold=0xe5ac50,ivory=0xe8d1a6
const crate=0xaa6d45
export function furnish(b){
  const parts=b.parts=[],A=b.w/2,B=b.d/2,{base,trim,top}=shopStyle(b)
  const part=(x,y,z,w,h,d,c,t=OAK)=>parts.push([x,y,z,w,h,d,c,t])
  function table(x,z,w,d,chairs=false){
    part(x,.87,z,w,.16,d,top,PLANK)
    for(const i of [-1,1])for(const j of [-1,1])part(x+i*(w/2-.14),.405,z+j*(d/2-.14),.134,.81,.134,dark)
    if(chairs)for(const i of [-1,1]){
      part(x,.46,z+i*(d/2+.53),w*.79,.14,.39,oak)
      for(const j of [-1,1])part(x+j*w*.29,.22,z+i*(d/2+.53),.18,.45,.28,dark)
    }
  }
  for(const s of [-1,1]){
    part(s*2.02,2.03,B+1.51,.29,4.06,.32,oak)
    part(s*2.02,.21,B+1.51,.56,.42,.6,0x988473,STONE)
    part(s*1.51,1.59,B,.28,3.18,.52,dark)
    part(s*(A-.21),2,0,.32,4,.27,oak)
    for(const u of [-1,1])part(s*(A-.23),2,u*(B-.19),.34,4,.28,dark)
  }
  part(0,3.14,B,3.26,.22,.45,dark)
  const role=b.role
  const civic=role==='guild',repair=role==='forge',bakery=role==='bakery',freight=role==='store'
  const food=role==='diner'||role==='inn'
  // 招募桌、餐桌、長木料與陳列櫃的淨寬各自計算，中線留步行通道。
  if(civic){
    const dir=b.peak==='P04'?1:-1
    table(dir*2.55,.52,2.72,1.19,true)
    table(-dir*2.7,.1,1.32,3.27)
  }else if(food){
    for(const sign of [-1,1]){
      table(sign*2.68,.47,2.27,role==='inn'?1.3:2.25,true)
    }
  }else if(freight){
    for(const sign of [-1,1])for(let j=0;j<5;j++){
      part(sign*(A-1.04),.19+j*.35,.22,1.28,.32,4.52,j%2?crate:pine,PLANK)
      for(const z of [-1.4,1.7])part(sign*(A-1.04),.19+j*.35,z,1.34,.36,.104,dark)
    }
  }else if(repair||bakery){
    table(2.42,-.34,1.65,2.01)
    table(-2.45,1.73,2.63,1.32)
  }else{
    for(const sign of [-1,1]){
      const x=sign*2.66
      part(x,.56,.27,1.26,1.12,3.44,base,PLANK)
      part(x,1.16,.27,1.39,.14,3.58,dark)
      for(const z of [-1.31,1.85])part(x,1.9,z,.114,1.61,.132,pine)
      part(x,2.71,.27,.13,.17,3.45,pine)
    }
  }
  part(0,.57,-B+1.74,4.55,1.14,.89,base,PLANK)
  part(0,1.2,-B+1.74,4.77,.13,1.01,top)
  for(const s of [-1,1]){
    for(const a of [.18,.93])part(s*1.12,a,-B+2.207,2.22,.085,.069,dark)
    for(const a of [.89,1.38,2.16])part(s*a,.565,-B+2.21,.08,1.14,.128,dark)
    part(s*1.148,.57,-B+2.26,.21,.21,.07,gold,BRASS)
  }
  if(!civic&&!repair&&!freight){
    // 收納櫃止於窗台下，檯面以上交給各店的掛具和展示。
    for(const x of [-1.91,1.91])part(x,.53,-B+.38,.145,1.06,.52,dark)
    part(0,.53,-B+.38,3.8,1.06,.54,base,PLANK)
  }
  if(role==='store'||role==='forge'||role==='bakery'){
    if(!freight)for(let j=0;j<3;j++){
      const x=A-.78,z=1.4+j*.61
      part(x,.48,z,1.27,.96,.55,crate,PLANK)
      part(x,.98,z,1.25,.11,.52,dark)
    }
    if(!freight){
      const x=-A+1.32,z=-B+1.16
      part(x,1.24,z,2.41,2.48,1.86,bakery?0xc09670:0x686764,STONE)
      part(x,.89,z+.94,1.66,1.12,.15,iron)
      part(x,.37,z+1.09,1.89,.15,.49,dark)
      part(x,1.5,z+.97,2.14,.15,.28,dark)
      for(let j=0;j<6;j++)part(x+j*.21-.52,.522,z+1.08,.191,.16+(j%3)*.088,.22,j%2?0xc64120:0xf88828,BRASS)
      part(x,3.22,z,1.29,1.75,1.37,bakery?0xae7448:0x4f524e,STONE)
    }
  }else{
    for(const s of [-1,1]){
      const x=s*(A-.12)
      part(x,2.23,1.66,.14,2.15,1.27,trim)
      for(const y of [1.23,3.25])part(x-s*.05,y,1.66,.13,.09,1.39,gold)
      part(x-s*.091,2.54,1.66,.083,.41,.42,ivory)
    }
  }
}
export function hall(g,b,lod){
  const {box,beam,q}=g.local(b),A=b.w/2,B=b.d/2
  if(lod===0){
    box(0,-.081,0,2*A,.162,2*B,oak,PLANK)
    box(0,4.21,0,2*A,.24,2*B,oak,PLANK)
    return
  }
  if(lod===1){
    for(const part of b.parts)box(...part)
    // 對齊外牆窗格，讓室內不透出零碎的外窗支架。
    for(const side of [-1,1]){
      const dz=B>4.55?3:2
      for(let j=0;j<dz;j++){
        const z=B*((2*j+1)/dz-1),x=side*(A-.049)
        box(x,1.98,z,.094,1.79,1.61,dark)
        box(x-side*.051,1.98,z,.033,1.56,1.38,0x688e93)
        for(const t of [-1,0,1])box(x-side*.096,1.98,z+t*.47,.083,1.57,.055,pine)
      }
      const z=-B+.045
      box(side*A*.66,1.98,z,1.78,1.84,.092,dark)
      box(side*A*.66,1.98,z+.06,1.51,1.56,.048,0x688e93)
      for(const t of [-1,0,1])box(side*A*.66+t*.5,1.98,z+.118,.066,1.64,.08,pine)
    }
    for(const v of [-B*.76,0,B*.76])box(0,3.92,v,b.w,.27,.24,dark)
    for(const i of [-1,1]){
      beam([i*2.01,2.37,B+1.5],[i*1.31,3.14,B+1.5],.15,oak)
      beam([i*1.31,3.14,B+1.5],[0,3.34,B+1.5],.15,oak)
      beam([i*(A-.1),2.85,0],[i*(A-1.2),3.91,0],.16,oak)
    }
    box(0,3.43,B+1.54,4.54,.24,.27,dark)
    box(0,3.67,B+1.01,4.82,.15,1.98,oak,PLANK)
    return
  }
  dress({box,beam,q},b)
}
