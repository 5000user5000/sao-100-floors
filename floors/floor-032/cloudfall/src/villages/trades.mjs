// AI 協作，原版已由層主審閱。工場按木、纖維、石料分組。道路保留全幅。
import {OAK,PLANK,STONE,TILE,LIME,BRASS,GLASS} from '../city/batch.mjs'
import {oak,pine,dark,stone,iron,linen,teal,clay,gold} from './craft.mjs'

export function wheel({box,beam,q}){
  for(let i=0;i<4;i++){
    const a=.54+i*Math.PI/2
    const b=(u,v,z=0)=>[v*Math.cos(a)-u*Math.sin(a),v*Math.sin(a)+u*Math.cos(a),z]
    beam(b(0,0),b(0,8.6),.24,dark,OAK,.23,true)
    for(let j=0;j<7;j++){
      const r=2.5+j*.84
      beam(b(0,r),b(1.69,r,.24),.096,oak,OAK,.12,true)
      q(b(.1,r),b(.1,r+.82),b(1.57,r+.82,.21),b(1.57,r,.21),j===5?clay:linen)
    }
    beam(b(1.58,2.53,.22),b(1.58,8.49,.22),.1,pine)
  }
  box(0,0,.02,.92,.92,.72,iron)
  box(0,0,.38,.51,.51,.17,gold,BRASS)
}
export function trades(c,index){
  const {p,box,beam,q,ground,solid,deck,post,turn,barrel,crate,bench,sign,lamp,pennant,near,rnd}=c
  const {type}=p
  if(type==='wind'){
    if(!near){
      turn(0,0,[[-.48,4.25],[1,4.25],[1.3,3.96],[5.84,3.38]],stone,STONE,14)
      turn(0,0,[[5.8,3.36],[12.7,2.7]],0xf0d6a7,LIME,14)
      turn(0,0,[[12.44,3.3],[14.56,2.4],[16.58,.18]],clay,TILE,14)
      turn(0,0,[[5.46,3.66],[5.83,3.7],[5.83,2.56],[12.45,2.82],[12.54,3.3]],oak,OAK,14)
      box(0,10.36,3.58,.73,.73,2.81,dark)
      box(0,1.37,4.03,1.85,3.04,.54,dark,PLANK)
      box(0,1.33,4.32,1.46,2.61,.09,pine,PLANK)
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a)
        beam([x*3.4,5.7,z*3.4],[x*2.82,12.54,z*2.82],.17,dark)
        if(i%2===0)box(x*3.12,8.32,z*3.12,.69,1.43,.69,iron,GLASS)
        solid(x*1.91,5.8,z*1.91,4.19,13,4.19)
      }
    }
    sign(0,3.59,4.04,index,2.4,[3.53,3.28])
    barrel(-2.73,3.82);crate(-3.74,3.56)
    pennant(0,0,17.56,teal)
  }else if(type==='mill'||type==='logs'){
    const mill=type==='mill'
    if(mill){
      if(!near){
        for(const i of [-1,1]){
          for(const j of [-1,1]){
            const a=i*3.74,z=j*1.88
            post(a,z,7.21,.38)
            beam([a,4.43,z],[a-i*2.1,7.16,z],.27,oak)
            beam([a,3.73,z],[a,7.16,-z],.24,pine)
            box(a,1,z,.48,.21,.48,iron,BRASS)
          }
          box(0,7.12,i*1.88,8.88,.43,.41,dark)
          box(0,7.48,i*1.88,8.91,.18,.49,iron,BRASS)
        }
        for(const i of [-1,1]){
          box(i*1.68,7.73,0,.41,.32,5,oak)
          box(i*1.68,7.42,0,.37,.55,.51,iron)
          for(const j of [-1,1])
            beam([i*1.68,7.42,0],[i*1.68,3.57,j*.32],.063,oak)
          box(i*1.68,3.29,0,.19,.17,.85,dark)
        }
        box(0,8.05,0,3.85,.16,.34,dark)
      }
      pennant(3.72,1.88,9.1,clay)
      sign(0,6.52,1.91,index)
    }
    function log(x,y,z,l,r){
      if(!near){
        for(let i=0;i<9;i++){
          const v=(s,k)=>[x+s,y+r*Math.cos(k*.698132),z+r*Math.sin(k*.698132)]
          q(v(-l,i),v(l,i),v(l,i+1),v(-l,i+1),i%2?oak:dark,OAK)
          for(const j of [-1,1])q(v(j*l,i),v(j*l,i+1),[x+j*l,y,z],[x+j*l,y,z],pine)
        }
      }else for(const i of [-1,1])box(x+i*l*.77,y,z,.11,r*1.99,r*1.99,0x805334)
    }
    if(mill)log(0,3.69,0,3.06,.35)
    const n=mill?3:6,z0=mill?-3:0
    for(let j=0;j<n-1;j++)for(let k=0;k<n-j;k++)log(.26*rnd(),.26+j*.5,z0+(k-(n-j-1)*.5)*.59,2.53+.38*rnd(),.29)
    solid(.13,(n-1)*.25,z0,6,(n-1)*.5,.59*n)
    barrel(-3.78,3.08);bench(2.38,3.35,2.22,.83)
    if(near&&mill){
      const y=ground(2.38,3.35)+.91
      // 榫樣、牽線量尺、散落的薄刨花。
      box(2.742,y+.031,3.38,1.303,.062,.267,0xe9ba78)
      box(2.031,y+.031,3.38,.127,.053,.093,0xe9ba78)
      box(2.672,y+.015,3.184,1.255,.03,.076,dark)
      for(let i=0;i<21;i++)box(2.084+i*.059,y+.032,3.18,.009,.005,i%5?.029:.063,linen)
      for(let j=0;j<5;j++){
        const x=1.403+.106*j,z=3.414-.163*(j%2)
        const point=(i,k)=>[x+.041*Math.sin(i),y+.041*(1-Math.cos(i)),z+k*.023+.007*i]
        for(let i=-3;i<6;i++)q(point(i,-1),point(i,1),point(i+1,1),point(i+1,-1),j%2?linen:pine)
      }
    }
  }else if(type==='tent'){
    const h=3.49
    if(!near){
      for(const i of [-1,1]){
        const x=i*2.38
        q([x,-.32,-2.39],[x,-.32,2.39],[0,h,2.39],[0,h,-2.39],i<0?0xa37d42:linen,LIME)
        for(const j of [-1,1])beam([0,h,j*2.39],[x,-.23,j*2.39],.13,dark)
        q([x,-.24,2.36],[i*.79,0,2.36],[0,h,2.36],[0,h,2.36],teal)
      }
      q([-2.38,-.17,-2.38],[2.38,-.17,-2.38],[0,h,-2.38],[0,h,-2.38],oak)
      box(0,h,0,.18,.18,5.42,dark)
      box(0,.1,0,4.57,.22,4.71,oak,PLANK)
      solid(0,h*.5,0,4.67,h,4.8)
      box(0,.27,0,1.05,.14,3.6,clay)
    }
    crate(1.49,2.81)
    lamp(0,h-.62,2.65)
  }else if(type==='cart'){
    for(const j of [-1,1]){
      if(!near){
        box(0,.21,j*.69,10,.13,.15,iron,BRASS)
        box(0,.96,j*.81,3.18,.91,.13,oak,PLANK)
        box(1.56*j,.96,0,.14,.91,1.63,pine,PLANK)
        for(const i of [-1,1]){
          box(j*1.18,.54,i*.72,.67,.55,.28,iron,BRASS)
          box(j*1.18,1.03,i*.9,.16,1,.1,iron)
        }
      }
    }
    if(!near){
      for(let i=0;i<15;i++)turn((i%5-2)*.51,(Math.floor(i/5)-1)*.49,[[.74,.29],[1.39,.32],[1.52+rnd()*.41,.08]],i%3===0?0x8facc3:0x635f5f,STONE,6,rnd())
      for(let i=-5;i<=5;i++)box(i,.036,0,.19,.24,1.93,dark)
      solid(0,.87,0,3.39,1.79,1.88)
    }
    crate(-3.81,-1.91);barrel(-2.79,-1.95)
  }else if(type==='stove'){
    if(!near){
      for(let i=0;i<13;i++)box(Math.sin(i*.483)*.83,.12,Math.cos(i*.483)*.83,.38,.41,.38,stone,STONE)
      for(const j of [-1,1]){
        beam([j*1.29,-.11,0],[j*1.29,2.23,0],.11,oak)
        beam([j*.49,.14,-.3],[-j*.49,.31,.26],.25,dark)
      }
      box(0,2.05,0,2.86,.12,.12,dark)
      box(0,1.73,0,.05,.61,.05,iron)
      turn(0,0,[[.81,.14],[1.1,.52],[1.42,.49],[1.42,0]],iron,BRASS)
      solid(0,.87,0,2.68,2.1,1.81)
    }
    for(const i of [-1,1])bench(0,i*2.13,3.9)
    barrel(2.66,1.65)
  }else if(type==='scope'){
    if(!near){
      for(const k of [-1,1]){
        post(-.61,1.36*k,1.8,.19)
        post(.17,1.36*k,1.8,.18)
        beam([-.61,1.7,1.36*k],[.17,1.7,1.36*k],.15,oak)
        beam([-.35,.43,1.36*k],[.21,1.74,0],.12,iron)
      }
      beam([-.24,1.56,1.48],[-.24,1.56,-1.48],.18,pine)
      beam([.38,1.51,.14],[-1.52,1.69,-.38],.25,gold,BRASS)
      beam([-1.48,1.69,-.38],[-1.72,1.72,-.45],.36,iron,BRASS)
      solid(-.22,.79,0,1.02,2,2.93)
    }
  }else if(type==='gauge'){
    for(const i of [-1,1]){
      if(!near){
        post(i*1.78,0,5.05,.53,stone)
        box(i*1.78,2.47,.29,.25,4.41,.08,linen)
        for(let j=0;j<19;j++)box(i*1.78, .42+j*.22,.34,j%4?.1:.23,.053,.04,iron)
      }
      lamp(i*1.21,4.17,.38)
    }
    if(!near)box(0,4.87,0,4.67,.45,.63,stone,STONE)
    if(!near)for(const i of [-1,1])box(i*.81,4.53,0,.079,.54,.081,iron)
    sign(0,3.81,.03,index)
  }
}
