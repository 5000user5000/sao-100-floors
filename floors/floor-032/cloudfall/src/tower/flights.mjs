// AI 協作，原版已由層主審閱。共 4 圈，兩條通路逐格依剖面放樣。
import {at,step,flights,sectionSamples,elevation,roof,base,pylons} from './profile.mjs'
import {arch,lantern,scallop,fern} from './details.mjs'
import {slotEnd} from './contact.mjs'

function arcade(k,f,j){
  const a=f.a-step*j,r=f.r,h=elevation(f,j),w=f.w-.32
  const ax=k.local(a,r,h,Math.PI/2),{box}=ax
  for(const s of [-1,1]){
    box('shadow',s*w,-.26,0,.65,.85,1.5)
    box('granite',s*w,.59,0,.45,3.46,1.02)
    box('sand',s*w,4.05,0,.65,.24,1.32)
    box('patina',s*w,4.29,0,.73,.15,1.5)
    box('chalk',s*w,4.44,0,.66,.22,1.4)
    box('patina',s*w,1.28,0,.54,.15,1.25)
    if(!f.stairs&&j%8===0)scallop(k,ax,s*w,.42,.754,.21)
    if((s<0)===(j%8===0)){
      box('brass',s*w,2.58,.65,.19,.2,.58)
      lantern(k,ax,s*w,2.2,.91)
    }
  }
  // 每輪一至四道堰刻。牌下的護柱從兩個方向都能讀，刻度不侵入走廊。
  const cycle=Math.floor(j/32)
  for(const s of [-1,1]){
    box('patina',s*w,1.44,0,.47,.69,1.055)
    for(let i=0;i<=cycle;i++)box('brass',s*w,1.52+i*.153,0,.34,.051,1.087)
  }
  arch(k,ax,w-.28,4.66,2.76,.56,1.02)
  if(j%16===0){
    for(const s of [-1,1]){
      box('copper',s*w,6,0,.11,1.6,.13)
      k.beam('patina',ax.pos(0,7.81,0),ax.pos(s*w,5.8,0),.14)
    }
  }
}
function rail(k,f,j){
  const a=f.a-step*j
  const {w,r}=f
  const rows=[0,...(j%8===0?[j===0?.32:.18]:[]),.5,...(j%8===7?[j===127?.66:.82]:[]),1]
  for(let p=1;p<rows.length;p++){
    const start=rows[p-1],end=rows[p]
    if(j+start<.32||j+end>slotEnd)continue
    const b=a-step*end,c=a-step*start,y=elevation(f,j+end),z=elevation(f,j+start)
    for(const s of [-1,1]){
      const x=r+s*(w-.14)
      const line=(key,i,o,lo,hi)=>k.ring(key,b,c,x-i,x+o,y+lo,y+hi,false,1,z+lo,z+hi)
      line(f.stairs?'silt':'shadow',.18,.18,-.33,.31)
      line(j%16<8?'patina':'iron',.1,.1,.94,1.09)
      line('brass',.073,.073,1.09,1.123)
      for(const t of [start,(start+end)/2]){
        const u=a-step*t,h=elevation(f,j+t),major=t===0||t===.5
        const {box}=k.local(u,x,h)
        box(major?'slate':'patina',0,.1,0,major?.28:.092,.99,major?.28:.092)
        if(major)box('sand',0,1.07,0,.33,.11,.33)
      }
    }
  }
}
export function buildFlights(k){
  k.set('columns')
  for(const [i,[a,r]] of pylons.entries()){
    const {box}=k.local(a,r,base)
    box('shadow',0,0,0,1.15,1.7,1.15,'中央承重墩-'+i)
    box('silt',0,1.7,0,1,roof-base-1.7,1)
    for(let h=8;h<306;h+=19.375){
      box('copper',0,h,0,1.28,.25,1.28)
      box('sand',0,h+.25,0,1.22,.41,1.22)
    }
  }
  for(const f of flights){
    const {r,w,stairs}=f
    sectionSamples(f).forEach((rows,j)=>{
      k.set(f.id+Math.floor(j/16))
      for(const {u,v,b,h} of rows){
        const a=f.a-v*step,c=f.a-u*step
        const shade=.92+.14*k.random()
        const landing=h===b&&(v-u)>.16
        const repaired=landing&&j%16===0
        k.ring(repaired?'granite':stairs?'tile':'sand',a,c,r-w,r+w,h-1.18,h,stairs,shade,b-1.18,b)
        if(landing){
          // 深色補石與排水接縫在平台左右交替，保留中央通行面。
          const side=(j>>3)%2?1:-1,x=r+side*1.48
          k.ring(repaired?'slate':'silt',a,c,x-.55,x+.55,h-.07,h+.008)
          for(const edge of [-1,1])k.ring('deep',a,c,x+.52*edge-.021,x+.52*edge+.021,h+.008,h+.016)
        }
        if(stairs){
          k.ring('shadow',a,c,r-w+.1,r+w-.1,h-.168,h-.045,false)
        }else{
          for(const side of [-1,1]){
            const x=r+side*(w-.95)
            k.ring('wet',a,c,x-.5,x+.5,h-.03,h+.014,false,1,b-.03,b+.014)
            k.ring('brass',a,c,x-.037,x+.037,h+.014,h+.026,false,1,b+.014,b+.026)
            const p=r+side*(w-.33)
            k.ring('slate',a,c,p-.088,p+.088,h-.12,h+.092,false,1,b-.12,b+.092)
          }
        }
      }
      rail(k,f,j)
      if(j%4===0&&j>0&&j<124)arcade(k,f,j)
      if(j%2===1&&j>3){
        const h=elevation(f,j),a=f.a-j*step
        const foot=stairs?29:61.7
        k.beam('silt',at(a,foot,h-1.6),at(a,r,h-1.6),1.45,1)
        k.beam('shadow',at(a,foot,h-8),at(a,r,h-1.8),1.07,.82)
        if(j%6===1&&j<123)fern(k,at(a,r+(stairs?-w:w),h+.23),.94)
      }
    })
  }
}
