// AI 協作，原版已由層主審閱。線腳、楔石、回水刻痕、銅燈與巢蕨。
import {TAU} from './profile.mjs'

export function arch(k,ax,half,spring,rise,width,depth,count=13){
  const {pos}=ax
  const point=(j,b,v)=>pos((half+width*b)*Math.sin(j),spring+(rise+width*b)*Math.cos(j),v)
  const slice=(a,b,w,d)=>[point(a,w,d),point(b,w,d),point(b,w,-d),point(a,w,-d)]
  for(let j=0;j<count;j++){
    const a=(j/count-.5)*Math.PI,b=((j+1)/count-.5)*Math.PI,key=j===(count-1)/2
    const d=depth*.5+(key?.11:j%2===0?.035:0)
    k.block(key?'chalk':j%3===1?'sand':'granite',slice(a,b,0,d),slice(a,b,key?1.2:1,d),true,.88+k.random()*.16)
  }
}
export function scallop(k,ax,x,h,z,r){
  // 深色內壁配合亮銅下緣的半圓回水刻痕。
  const point=(u,w,v)=>ax.pos(x+w*Math.sin(u),h-w*Math.cos(u),z+v)
  for(let i=0;i<10;i++){
    const a=(i*.1-.5)*Math.PI,b=a+Math.PI*.1
    k.beam('iron',point(a,r,0),point(b,r,0),r*.32,.023)
    k.beam('verdigris',point(a,r*.92,.015),point(b,r*.92,.015),r*.095,.02)
  }
}
export function lantern(k,{box},u,h,v,s=1){
  box('iron',u,h-.34*s,v,.37*s,.09*s,.37*s)
  box('lamp',u,h-.25*s,v,.254*s,.5*s,.254*s)
  box('brass',u,h+.25*s,v,.41*s,.07*s,.41*s)
  box('patina',u,h+.32*s,v,.28*s,.12*s,.28*s)
  for(const side of [-1,1])box('copper',u+side*.136*s,h-.27*s,v,.025*s,.54*s,.3*s)
}
export function fern(k,[x,y,z],size){
  const {random}=k
  for(let i=0;i<17;i++){
    const a=i*2.4+random()*.4,r=size*(.25+random()*.81),h=size*(.52+random()*.55)
    const point=(t,w)=>{
      const b=a+.18*Math.sin(t*4+i),u=r*t**1.7
      const d=w*size*.089*Math.sin(Math.PI*t)**.7
      return [x+u*Math.sin(b)+d*Math.cos(b),y+h*Math.sin(t*2)-Math.abs(d)*.62,z+u*Math.cos(b)-d*Math.sin(b)]
    }
    const tint=i%4?'leaf':'frond'
    for(let j=0;j<5;j++)for(const s of [-1,1]){
      const p=j/5,q=(j+1)/5
      k.face(tint,point(p,0),point(q,0),point(q,s),point(p,s),(.45+.14*j)*(s===1?.78:1))
    }
  }
}
