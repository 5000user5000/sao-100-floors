// AI 協作，原版已由層主審閱。原創山城索道，石座、木構、氧化銅及黃銅收邊。
import {hanger,lane,sill} from './line.mjs'
const oak=0x875638,dark=0x51392d,cream=0xe5ca98,copper=0x487671,brass=0xd7a256,iron=0x424342
const stone=0xa89882,glass=0x96cde1,side=[-1,1]
function lamp(a,x,y,v){
  const {box,rod}=a
  box('glow',0xffde86,x,y,v,.28,.42,.28)
  for(const k of side){
    box('iron',brass,x,y+k*.23,v,.39,.065,.39)
    for(const j of side)rod(iron,[x+k*.14,y-.22,v+j*.14],[x+k*.14,y+.22,v+j*.14],.019)
  }
}

export function depot(a,stop){
  const {box,rod,wheel,beam}=a
  const paint=stop.dir===1?copper:0x8d4831
  // 南鞍方向的上坡延伸至出簷，收短屋面並將末榀梁架置於端柱附近。
  const setback=stop.dir===-1?.62:0,eave=3.84-setback,ridge=-2.51-setback/2
  box('brick',stone,0,-.36,-5.2,10.4,.66,6.2)
  box('brick',stone,0,-.36,.55,3.92,.66,5.3)
  box('wood',dark,-5.23,3.51,-3.5,.25,.862,3.02)
  for(const v of [-4.69,-2.31]){
    rod(brass,[-5.22,3.86,v],[-5.22,5.22,v],.048)
    for(const h of [3.96,4.09,4.22])rod(brass,[-5.22,h,v],[-5.22,h+.08,v],.095)
  }
  const apron=stop.dir===1?6.03:3.65
  box('brick',stone,-5.2-apron/2,-.395,-3.5,apron,.64,2.6)
  for(const k of side)box('brick',cream,-5.2-apron/2,-.123,-3.5+k*1.22,apron,.13,.165)
  if(stop.dir===-1){
    box('brick',stone,-7.55,-.395,4.48,2.6,.64,13.36)
    for(const k of side)box('brick',cream,-7.55+k*1.22,-.123,4.48,.165,.13,13.36)
  }
  for(let i=0;i<31;i++){
    const z=i<20?3.2-(i+.5)*.265:-2.1-(i-19.5)*.29,w=i<20?3.92:10.4
    box('wood',i%4===1?0xab805e:0xbc9470,0,-.05,z,w,.1,i<20?.262:.287)
    for(const k of side)box('iron',iron,k*1.56,.004,z,.038,.01,.04)
  }
  // 站務室外牆、門窗、候車席。
  box('brick',cream,0,2.47,-6.66,10.36,5.03,3.25)
  box('wood',dark,0,5.09,-6.66,10.42,.32,3.46)
  for(let i=0;i<11;i++)box('wood',i%2?oak:dark,0,5.36+i*.26,-8.3,10.15-i*.91,.26,.15)
  for(const v of [-4.98,-8.33]){
    for(const u of [-4.97,-1.16,1.16,4.97])box('wood',oak,u,2.6,v,.24,5.21,.26)
    for(const h of [.34,3.15,4.84])box('wood',dark,0,h,v,10.52,.24,.23)
    const front=v> -6?1:-1
    for(let i=0;i<10;i++)box('wood',oak,(i-4.5)*.194,1.35,v+.035*front,.186,2.7,.12)
    for(const h of [.24,1.89,2.53]){
      box('iron',iron,0,h,v+.11*front,1.94,.106,.08)
      for(const k of side)rod(brass,[k*.81,h,v],[k*.81,h,v+.17*front],.036)
    }
    rod(brass,[.58,1.15,v],[.58,1.15,v+.23*front],.079)
    for(const k of side){
      const x=3.08*k
      box('wood',dark,x,1.99,v,2.68,1.87,.18)
      box('glass',glass,x,1.99,v+.104*front,2.53,1.73,.04)
      for(const q of [-1.27,-.43,.43,1.27])box('wood',oak,x+q,2,v+.14*front,.078,1.79,.091)
      for(const h of [1.1,2.17,2.88])box('wood',oak,x,h,v+.14*front,2.68,.09,.1)
      box('wood',cream,x,1.02,v+.16*front,2.88,.13,.36)
      for(const j of side)beam('wood',oak,[x+j*1.72,3.2,v],[x,4.76,v],.14)
    }
  }
  for(const k of side){
    const x=3.28*k
    for(const j of side)box('iron',iron,x+j*.87,.25,-4.45,.14,.48,.43)
    for(const h of [.46,.68,.85])box('wood',oak,x,h,h===.46?-4.43:-4.64,2.45,.116,h===.46?.52:.11)
    // 站外連續的石基柱、拱撐與檁條。
    for(const v of [-8.02,-5, -2,3]){
      box('brick',stone,5*k,.24,v,.68,1.76,.68)
      // 出站端內緣退 8 cm，避免車底包銅和窗下橫帶掃過帽石。
      box('brick',cream,(v===3?5.04:5)*k,1.11,v,v===3?.68:.76,.17,.76)
      box('wood',oak,5*k,3.22,v,.41,4.38,.41)
      for(const h of [1.33,4.64,5.08])box('iron',brass,5*k,h,v,.48,.125,.48)
      for(const dir of side)if(v+dir*1.4<3.2&&v+dir*1.4> -8.2)
        beam('wood',dark,[5*k,3.73,v],[5*k,5.24,v+dir*1.39],.199)
      if(v===-2||v===3)lamp(a,k*5.31,2.55,v)
      if(v===-2)lamp(a,k*5,2.55,v-.31)
    }
    for(const v of [-.78,1.59]){
      const dir=v<0?1:-1
      box('wood',paint,5*k,.51,v,.22,1.08,2.4)
      box('wood',dark,5*k,1.1,v,.34,.148,2.4)
      beam('wood',oak,[k*5,1.08,v+dir*1.14],[k*5,3.87,v-dir*1.26],.148)
    }
    box('wood',dark,5*k,5.26,ridge,.39,.36,12.64-setback)
    // 分離中段候車閘門，銅鉸與插銷朝向月台。
    for(const [v,w] of [[-1.5,1.15],[1.995,2.12]])box('wood',oak,k*1.92,.5,v,.115,1,w)
    for(let i=-3;i<=3;i++)box('wood',paint,k*1.92,.555,i*.234,.11,.85,.223)
    for(const y of [.2,.85]){
      box('iron',brass,k*1.837,y,-.556,.06,.088,.66)
      rod(iron,[k*1.823,y-.09,-.848],[k*1.823,y+.09,-.848],.042)
    }
    box('iron',brass,k*1.819,.67,.738,.073,.093,.4)
    for(const v of [-2.09,-.91,.91,3.07]){
      box('wood',dark,k*1.92,.56,v,.163,1.13,.16)
      box('iron',brass,k*1.92,1.14,v,.205,.09,.205)
    }
    box('iron',brass,k*1.92,1.025,.55,.154,.085,5.35)
    box('brick',stone,k*5,-.15,.5,.23,.59,5.03)
    box('wood',dark,k*5,1.48,.41,.157,.86,.157)
    for(const h of [.35,3.16,4.86])box('wood',dark,k*5.19,h,-6.52,.15,.19,3.23)
    for(const j of side)beam('wood',oak,[k*5.19,1.13,-6.52],[k*5.19,3.09,-6.52+j*1.43],.133)
    // 煞車鼓與導輪。索端沿站體折入後方機房。
    const u=k*lane
    wheel(u,hanger+sill-.79,-3.6,.79)
    rod(iron,[u,hanger+sill,-3.63],[u,hanger+sill,.04],.069)
    rod(iron,[u,hanger+sill-1.58,-3.63],[u,hanger+sill-1.58,-5.19],.069)
    for(const j of side)beam('iron',iron,[u+j*.34,hanger+sill-.79,-3.6],[u+j*.34,5.46,-3.6],.113)
    rod(brass,[u-.51,hanger+sill-.79,-3.6],[u+.51,hanger+sill-.79,-3.6],.111)
    // 左右坡屋面作實際出簷及層疊瓦當。
    const angle=-k*Math.atan2(3.13,5.93)
    box('tile',paint,k*2.965,6.99,ridge,6.74,.216,12.75-setback,angle)
    box('wood',oak,k*5.9,5.34,ridge,.196,.268,12.8-setback)
    for(let i=0;i<12;i++)box('iron',paint,k*(5.92-i*.49),5.49+i*.259,ridge,.098,.126,12.78-setback,angle)
    for(const v of [-8.87,-5.06,-3.58,0,eave]){
      beam('wood',dark,[5.98*k,5.22,v],[0,8.42,v],.24)
      beam('wood',oak,[0,v===eave?6.23:5.56,v],[2.61*k,6.99,v],.182)
    }
  }
  for(const v of [-8.87,-5.06,-3.58,0,eave]){
    if(v===eave){
      // 南鞍車頂隨陡坡抬高，橫梁退至簷內，保留兩側斜撐與屋脊的連接。
      const end=stop.dir===-1?2.64:v
      box('wood',dark,0,6.34,end,7.68,.286,.23)
      for(const k of side)beam('wood',dark,[k*3.8,6.34,end],[k*5,5.26,3],.23)
      if(end!==v)box('wood',oak,0,6.34,(end+v)/2,.25,.26,v-end)
    }else box('wood',dark,0,5.72,v,10.27,.286,.23)
    box('wood',oak,0,v===eave?7.32:6.95,v,.26,v===eave?2.27:2.95,.23)
  }
  for(const v of [eave+.05,-8.91]){
    rod(brass,[0,8.26,v],[0,9.37,v],.073)
    wheel(0,7.11,v,.67)
  }
  box('iron',paint,0,8.62,ridge,.41,.25,12.92-setback)
  box('wood',oak,0,.5,3.105,3.87,1,.161)
  box('iron',brass,0,1.03,3.105,4.01,.087,.192)
  return a.finish()
}

export function cabin(a,j){
  const {box,rod,wheel,beam}=a
  const paint=j?0xa45234:0x3c8076
  box('wood',oak,0,-.085,0,2.52,.17,2.84)
  for(const h of [-.15,2.38]){
    const cap=h>=2.38
    box(cap?'wood':'iron',cap?paint:brass,0,h,0,cap?2.72:2.57,cap?.19:.062,cap?3:2.9)
  }
  for(const k of side){
    for(const h of [.73,2.22]){
      box('iron',brass,0,h,k*1.411,2.57,.062,.075)
      box('iron',brass,k*1.25,h,0,.075,.062,2.76)
    }
    box('wood',paint,0,.354,k*1.39,2.53,.707,.09)
    box('glass',glass,0,1.46,k*1.394,2.41,1.5,.026)
    box('glass',glass,k*1.22,1.46,0,.026,1.5,2.68)
    box('wood',paint,k*1.218,.354,0,.09,.707,2.82)
    for(const j of side){
      box('wood',dark,k*1.22,1.17,j*1.38,.102,2.33,.101)
      box('iron',brass,k*1.264,1.12,j*1.38,.045,2.39,.05)
      box('wood',dark,k*1.25,1.136,j*.643,.067,2.29,.061)
      beam('iron',iron,[k*1.05,2.42,j*1.21],[0,3.37,0],.09)
      for(const h of [.13,.59])rod(brass,[k*.98,h,j*1.39],[k*.98,h,j*1.46],.041)
    }
    box('iron',brass,0,.54,k*1.447,2.31,.034,.031)
    box('iron',brass,0,.17,k*1.447,2.31,.034,.031)
    box('iron',brass,0,.36,k*1.47,.334,.334,.051,Math.PI/4)
    box('wood',paint,0,.36,k*1.504,.201,.201,.045,Math.PI/4)
    wheel(0,hanger+.215,k*.395,.215)
  }
  for(const k of side){
    box('iron',iron,k*.15,3.597,0,.084,1.08,.153)
    box('iron',iron,k*.15,hanger+.21,0,.13,.117,1.07)
  }
  return a.finish()
}

export function supports(a,t){
  const {box,rod,beam,wheel}=a
  const cap=t.y+hanger
  const lintel=cap+1.38
  const base=Math.max(...t.feet.map(f=>f.top))
  for(const f of t.feet){
    const v=f.v-t.d
    box('brick',stone,f.u,(f.bottom+f.top)/2,v,2.2,f.top-f.bottom,2.2)
    box('brick',cream,f.u,f.top,v,2.25,.24,2.25)
    box('iron',iron,f.u,f.top+.17,v,1.76,.24,1.76)
    box('iron',iron,f.u,(f.top+base)/2+.17,v,1.03,base-f.top+.34,1.03)
  }
  const n=Math.ceil((cap-base)/6)
  function corner(i,j,l){
    const q=l/n
    return [i*(t.width+(5.85-t.width)*q),base+(lintel-.19-base)*q,j*(t.depth+(1.1-t.depth)*q)]
  }
  for(const i of side)for(const j of side){
    beam('iron',0x526059,corner(i,j,0),corner(i,j,n),.53)
    for(let l=0;l<n;l++){
      beam('iron',0x876347,corner(i,j,l),corner(i,-j,l+1),.211)
      if(j===1)beam('iron',iron,corner(i,j,l+1),corner(i,-j,l+1),.285)
    }
  }
  for(const k of side){
    box('iron',iron,0,lintel,k*1.1,12.68,.58,.49)
    beam('iron',iron,[k*5.85,cap-.78,0],[k*4.72,lintel-.06,0],.32)
    for(const j of side){
      wheel(k*(lane+.39),cap+.04,j*.56,.295)

      box('iron',brass,k*(lane+.39),cap+.58,j*.56,.143,1.21,.168)
    }
    box('iron',iron,k*(lane+.39),lintel-.03,0,.35,.37,2.48)
    box('iron',brass,k*5.86,lintel+.35,0,.32,.21,2.73)
  }
  return a.finish()
}

export function cables(a,line){
  for(const k of side){
    for(let i=1;i<line.points.length;i++){
      const start=line.points[i-1][0],end=line.points[i][0]
      const n=Math.ceil((end-start)/7)
      const at=d=>[k*lane,line.level(d)+hanger,d]
      for(let j=0;j<n;j++)a.rod(iron,at(start+(end-start)*j/n),at(start+(end-start)*(j+1)/n),.072)
    }
  }
  return a.finish()
}
