// AI 協作，原版已由層主審閱。塔基三門、濾池、導渠與筒井。
import {step,TAU,at,base,gateAngles,pools,fork,branch} from './profile.mjs'
import {entrySectors} from './contact.mjs'
import {arch,lantern,scallop,fern} from './details.mjs'

function entry(k){
  for(const [j,a] of gateAngles.entries()){
    const key=['sand','tile','slate'][j],ax=k.local(a,75,base)
    ax.box(key,0,-.41,0,10.03,.41,28.7)
    // 三處石檻收邊，平嵌在原有門廊，外側沿用道路／洞區的標高。
    for(let row=0;row<3;row++)for(let u=-3;u<=3;u++){
      const worn=(7+j*3+row*5+u*2)%4
      const stone=Math.abs(u)===3?(j===2?'wet':'silt'):['tile','slate','sand','granite'][worn]
      ax.box(stone,u*1.423,-.07,12.1+row*.88,1.402,.078+.002*worn,.854)
    }
    for(let s of [-1,1]){
      for(let i=0;i<8;i++)ax.box('iron',s*4.72,.015,12+i*.297,.35,.012,.096)

      ax.box('brass',s*4.42,0,0,.11,.022,28.67)
      for(const y of [-1,1]){
        const f=k.local(a,74+y*3,base)
        f.box('shadow',s*5.09,-.75,0,.72,1.98,1.19)
        f.box('sand',s*5.09,1.23,0,.59,6.47,.95)
        f.box('brass',s*5.09,7.7,0,.92,.21,1.3)
        f.box('granite',s*5.09,7.91,0,.97,.29,1.4)
        f.box('iron',s*5.09,4.72,.89,.13,.13,1)
        lantern(k,f,s*5.09,4.15,1.31,1.38)
      }
    }
    for(const y of [-1,1])arch(k,k.local(a,74+y*3,base),4.77,8.2,4.13,.74,1.07,17)
  }
}
function forked(k){
  for(const [i,a] of entrySectors.entries()){
    const {box}=k.local(a,37,base)
    box('shadow',0,0,0,1.14,.87,1.22,'岔口立柱'+i)
    box('sand',0,.87,0,.82,4.87,.92)
    box('copper',0,1.31,0,.97,.18,1)
    box('chalk',0,5.74,0,1.1,.32,1.36)
    box('patina',0,6.06,0,1.18,.21,1.48)
    box('iron',0,3,-.76,.15,.15,1)
    lantern(k,{box},0,2.63,-1.16,1.06)
    if(i>0)scallop(k,k.local(a,37,base,Math.PI),0,.59,.613,.4)
  }
  for(let a of [fork,branch]){
    const ax=k.local(a,36.8,base)
    arch(k,ax,3.14,6.27,3.84,.69,1.01)
    if(a===fork){
      for(let i=0;i<6;i++){
        const t=32.6+i*3.16
        for(const side of [-1,1]){
          const p=at(a+side*.044,t,base+.024),q=at(a,t+1.2,base+.024)
          k.beam('verdigris',p,q,.114,.027)
        }
      }
    }
  }
}
function filterPools(k){
  for(const [a,d,r] of pools){
    const ax=k.local(a,d,base),{pos}=ax
    const p=(u,w,y)=>pos(Math.sin(u)*w,y,Math.cos(u)*w)
    const [x,y,z]=pos(0,.69,0)
    k.disk('water',x,y,z,r-.28,32)
    for(let i=0;i<32;i++){
      const u=TAU*i/32,v=TAU*(i+1)/32
      const layer=(i,o,y)=>[p(u,o,y),p(v,o,y),p(v,i,y),p(u,i,y)]
      k.block('wet',layer(r-.42,r-.1,0),layer(r-.42,r-.1,.86),false)
      k.block(i%3?'sand':'granite',layer(r-.45,r,.86),layer(r-.45,r,1.08))
      if(i%4===0)k.beam('patina',p(u,r-.32,.9),p(u,r-.32,1.23),.18)
      if(i%7===0)fern(k,p(u,r-.21,1.08),.77+k.random()*.7)
    }
    for(const s of [-1,1]){
      ax.box('copper',s*.6,.68,0,.11,.05,(r-.29)*2)
      for(let i=0;i<7;i++)ax.box('wood',0,.73,(i-3)*.43,1.97,.08,.28)
    }
  }
}
export function basin(k){
  k.set('basin')
  k.disk('granite',0,base,0,61.36,128)
  k.band('slate',.01,61.36,-.4,base-.012)
  for(const r of [3.7,6.8,14,21.8,33.7,40.6,51.2,60]){
    k.band('wet',r-.32,r+.32,base,base+.012)
    k.band('brass',r-.084,r+.084,base+.01,base+.026)
  }
  for(let j=0;j<8;j++){
    const a=j*step*4
    const ax=k.local(a,15,base)
    for(const s of [-1,1]){
      ax.box(j===1?'patina':'slate',s*2.64,0,0,.31,.014,20)
      ax.box('brass',s*2.64,.014,0,.079,.017,20)
      k.beam('brass',at(a,6.65,base+.023),at(a+s*.21,11,base+.023),.16,.029)
      k.beam('brass',at(a,13.96,base+.023),at(a+s*.21,11,base+.023),.16,.029)
    }
    const lamp=k.local(a+2*step,23.15,base)
    lamp.box('shadow',0,0,0,2.6,1.07,1.42)
    lamp.box('sand',0,1.07,0,2.76,.23,1.56)
    fern(k,lamp.pos(-.59,1.3,0),1.58)
    fern(k,lamp.pos(.76,1.3,-.04),1.04)
    lamp.box('patina',0,1.3,0,.49,3.65,.49)
    lamp.box('brass',0,4.95,-.4,.23,.24,1.38)
    lantern(k,lamp,0,4.29,-1.03,1.65)
  }
  for(let i=0;i<16;i++){
    const a=TAU*i/16
    k.beam('patina',at(a,23,30),at(a,3.5,35),.6)
    k.beam('brass',at(a,3.5,35),at(a,3.5,15),.071)
    lantern(k,k.local(a,3.5,14.37),0,0,0,1.75)
  }
  k.band('patina',3.23,3.74,14.94,15.52)
  k.band('brass',3.12,3.84,15.52,15.71)
  k.band('silt',0,26,35,36)
  entry(k)
  forked(k)
  filterPools(k)
}
