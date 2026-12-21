// AI 協作，原版已由層主審閱。塔頂天窗、濾水薄層、石欄與封存上塔口。
import {step,TAU,at,flights,roof} from './profile.mjs'
import {arch,scallop,lantern,fern} from './details.mjs'
import {slotStart,slotEnd,exitZ,bridgeHalf,courtRadius,outerRadius} from './contact.mjs'

// 橋側為直線 x=±4.05，環渠兩端各半徑須分別求交，不能共用一個扇形切角。
// 截面端點埋在兩道直欄的中央，連接處保留半欄寬搭接。細分避免內弦伸進庭面。
function basinRings(k){
  const cut=bridgeHalf+.31,n=68
  function strip(key,inner,outer,base,top){
    const point=(r,i,y,side)=>{
      const end=Math.asin(cut/r)
      return at(side+end+i*(Math.PI-2*end)/n,r,roof+y)
    }
    for(const side of [0,Math.PI])for(let j=0;j<n;j++){
      const layer=y=>[point(outer,j,y,side),point(outer,j+1,y,side),
        point(inner,j+1,y,side),point(inner,j,y,side)]
      k.block(key,layer(base),layer(top),j===0||j===n-1)
    }
  }
  strip('silt',courtRadius,32.8,0,.11)
  strip('water',26.35,32.58,.11,.19)
  strip('slate',courtRadius,26.47,0,1.05)
  strip('chalk',courtRadius,26.49,1.05,1.2)
  strip('silt',32.51,outerRadius,0,1.2)
}

function deck(k){
  const y=roof,cut=(a,t)=>a-(t-128)*step
  const rim=(a,b,r)=>{
    k.ring('shadow',a,b,r-.16,r+.16,y,y+.79)
    k.ring('chalk',a,b,r-.2,r+.2,y+.79,y+.99)
    k.ring('brass',a,b,r-.16,r+.16,y+.99,y+1.04)
  }
  k.disk('tile',0,y,0,21,128)
  k.band('sand',21,26,y-.43,y)
  k.band('slate',26,37,y-.44,y)
  const cutoffs=[37,...flights.slice().reverse().flatMap(f=>[f.r-f.w-.55,f.r+f.w+.55]),61.5]
  for(let n=1;n<cutoffs.length;n++){
    const l=cutoffs[n-1],r=cutoffs[n]
    const f=flights.find(q=>q.r>l&&q.r<r)
    if(!f){k.band('granite',l,r,y-1.48,y);continue}
    const end=cut(f.a,slotEnd),start=cut(f.a,slotStart)
    k.band('granite',l,r,y-1.48,y,120,start,TAU+end)
    for(const t of [l-.11,r+.11]){
      for(let i=0;i<12;i++){
        const u=end+(start-end)*i/12
        rim(u,u+(start-end)/12,t)
      }
    }
    k.ring('shadow',start,start+.009,l-.14,r+.14,y,y+.81)
    k.ring('chalk',start-.001,start+.01,l-.19,r+.19,y+.81,y+1.02)
  }
  for(let j=0;j<128;j++)rim(j*TAU/128,(j+1)*TAU/128,59.7)
  for(const r of [5,10,16,20.9,25.6,33.3,36]){
    k.band('brass',r-.103,r+.103,y-.01,y+.018)
    k.band('deep',r+.11,r+.157,y-.01,y+.014)
  }
  for(let i=0;i<32;i++){
    const a=i*step
    k.ring('patina',a-.003,a+.003,5.06,20.8,y,y+.012)
    for(const s of [-1,1]){
      k.beam('brass',at(a,19.9,y+.023),at(a+s*.06,18.32,y+.023),.088,.026)
      k.beam('brass',at(a,16.44,y+.023),at(a+s*.06,18.32,y+.023),.088,.026)
    }
  }
  basinRings(k)
  // 遮蓋舊筒頂皮的 8 cm 空隙，中央薄水與乾石環的差小於 3 cm。
  k.band('slate',.01,21,y-.16,y-.009)
  k.disk('film',0,y+.035,0,15.94,128)
  const start=Math.sqrt(courtRadius**2-bridgeHalf**2)
  const end=Math.sqrt(outerRadius**2-bridgeHalf**2)
  const length=end-start
  for(const z of [-1,1]){
    const {box}=k.local(z>0?0:Math.PI,(start+end)/2,y)
    box('sand',0,-.05,0,2*(bridgeHalf+.24),.09,length+.52)
    for(const s of [-1,1]){
      box('shadow',s*(bridgeHalf+.31),0,0,.57,1.1,length)
      box('sand',s*(bridgeHalf+.31),1.1,0,.62,.16,length)
      box('brass',s*3.79,.035,0,.11,.021,length+.4)
    }
  }
}

function lanternRoof(k){
  const y=roof
  // 立柱退到 26m 外側；大拱與開窗的屋蓋底標高 334。
  for(let j=0;j<16;j++){
    const a=(2*j+1)*step
    // 靠橋的四柱沿池底向外錯開，柱基和線腳皆退到橋欄外。
    const corner=Math.abs(Math.sin(a))<.2
    const axis=corner?a+.027*Math.sign(Math.sin(2*a)):a
    const {box,pos}=k.local(axis,29,y)
    box('shadow',0,.11,0,2.7,2.09,4.8)
    box('sand',0,2.2,0,2.96,.44,5)
    box('slate',0,2.64,0,2.17,12.36,3.9)
    for(const s of [-1,1]){
      box('chalk',s*.91,2.62,-1.97,.39,12.38,.58)
      box('patina',s*.91,6,-2.27,.17,8.98,.16)
    }
    box('granite',0,15,0,2.54,1,4.57)
    box('brass',0,16,0,3.21,.2,5.46)
    box('chalk',0,16.2,0,3.1,.4,5.23)
    box('iron',0,7,-2.23,.17,1,.71)
    lantern(k,{box},0,6.3,-2.47,1.9)
    if(j%2===0){
      fern(k,pos(.24,2.62,-1.76),1.08)
      fern(k,pos(-1,2.64,-1.23),.94)
    }
    const ax=k.local(a-step,28.45,y)
    arch(k,ax,4.27,16.6,5.76,1.03,3.85,17)
    const m=at(a,28,roof+24.8),p=at(a,10.4,roof+29.5)
    k.beam('patina',m,p,.93,.71)
    k.beam('brass',at(a,28,roof+25.23),at(a,10.4,roof+29.94),.28,.16)
    for(const s of [-1,1]){
      k.beam('copper',at(a,28.8,roof+25.02),at(a+s*step,10.4,roof+29.75),.32)
    }
  }
  for(const [key,i,o,l,h] of [
    ['slate',26.21,32.4,23.28,24.47],['chalk',25.92,32.7,24.47,24.92],['brass',25.9,32.93,24.92,25.16],
    ['patina',10,10.9,29.13,30.6],['brass',9.91,11,29,29.3]
  ])k.band(key,i,o,y+l,y+h,64)
  for(let j=0;j<96;j++){
    const a=j*TAU/96,b=(j+1)*TAU/96
    if(j%3===0){
      k.beam('brass',at(a,10.4,y+24.079),at(a,25.94,y+24.079),.36,.155)
      k.beam('sand',at(a,14.4,y+24.076),at(a+step,18.8,y+24.076),.19,.132)
      k.beam('sand',at(a,14.4,y+24.076),at(a-step,18.8,y+24.076),.19,.132)
    }
    // 天窗保留直徑 20 公尺的實際開口。
    k.ring('patina',a,b,10.35,25.99,y+24.18,y+24.34,false,.94+.06*Math.sin(j))
  }
}

function sluice(k){
  const ax=k.local(0,exitZ,roof),{box}=ax
  for(const s of [-1,1]){
    box('silt',s*4.98,0,0,1.57,9.1,1.8,'閘墩'+s)
    box('sand',s*4.98,9.1,0,1.84,.4,2.1)
    box('copper',s*4.98,2.2,0,1.79,.23,1.87)
    lantern(k,ax,s*4.98,3.03,1,1.7)
    box('patina',s*2.02,0,-.085,4.03,9.51,.66)
    for(let j=0;j<5;j++)box('copper',s*(.26+j*.82),0,.263,.15,9.44,.095)
    for(let j=0;j<3;j++)box('iron',s*2.04,1+j*3.38,.334,4.1,.31,.08)
  }
  // 背面是巡檢迴廊的一部分。兩扇合縫處以覆銅中梃遮光，橫閂連回砌體。
  box('copper',0,0,-.14,.19,9.51,.76)
  for(const h of [1.17,4.62,8.12]){
    box('iron',0,h,-.524,8.71,.36,.26)
    for(const s of [-1,1]){
      box('brass',s*3.64,h-.14,-.67,.29,.64,.15)
      box('copper',s*.26,h-.08,-.69,.19,.52,.11)
    }
  }
  for(const s of [-1,1]){
    for(const x of [.97,1.97,2.97])box('copper',s*x,0,-.45,.087,9.47,.077)
    for(const h of [1.54,4.99])k.beam('patina',ax.pos(s*.22,h,-.49),ax.pos(s*3.76,h+3.09,-.49),.21,.147)
  }
  arch(k,ax,4.07,9.5,4.13,1.49,2.07,15)
  for(let j=-6;j<=6;j++){
    const a=j*Math.PI/14
    k.beam('brass',ax.pos(0,9.55,0),ax.pos(4.14*Math.sin(a),9.5+4.21*Math.cos(a),0),.13,.32)
  }
  for(let i=0;i<32;i++){
    const a=i*TAU/32,b=(i+1)*TAU/32
    const p=(u,r)=>ax.pos(Math.sin(u)*r,4.66+Math.cos(u)*r,.43)
    k.beam(i%4?'brass':'verdigris',p(a,2.62),p(b,2.62),.144,.14)
    if(i%2===0){
      for(let s of [-1,1])k.beam('copper',p(a,1.16),p(a+s*step,2.62),.097,.12)
    }
  }
  box('iron',0,4.33,.66,8.26,.63,.34)
  box('brass',0,3.8,.97,1.32,1.51,.27)
  scallop(k,ax,0,4.82,1.114,.48)
}
export function crown(k){
  k.set('crown')
  deck(k)
  lanternRoof(k)
  sluice(k)
}
