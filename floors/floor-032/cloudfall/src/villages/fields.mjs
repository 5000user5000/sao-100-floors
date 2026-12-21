// AI 協作，原版已由層主審閱。田埂、梨樹、牧場與杉林採用本格點高程。
import {OAK,LIME,PLANK,TILE} from '../city/batch.mjs'
import {dark,oak,pine,teal,clay,gold,linen} from './craft.mjs'

export function fields(c,index){
  const {p,near,ground,box,beam,q,post,turn,solid,sign,barrel,bench,rnd}=c
  const A=p.w/2-.54,B=p.d/2-.54
  function fence(x,z,X,Z,count){
    for(let j=0;j<=count;j++){
      const u=x+(X-x)*j/count,v=z+(Z-z)*j/count,y=ground(u,v)
      if(j<count)post(u,v,y+1.27,.15,oak)
      if(j===count)break
      const a=u+(X-x)/count,b=v+(Z-z)/count,h=ground(a,b)
      for(const k of [.48,1.01])beam([u,y+k,v],[a,h+k,b],.12,pine)
      solid((u+a)/2,(y+h)/2+.61,(v+b)/2,.11+Math.abs(u-a),1.22,.11+Math.abs(v-b))
    }
  }
  if(p.type==='pen'){
    if(!near){
      fence(-A,-B,A,-B,8);fence(A,-B,A,B,7);fence(-A,B,-A,-B,7)
      fence(-1.71,B,-A,B,4);fence(A,B,1.71,B,4);post(1.71,B,1.38,.16)
      for(const i of [-1,1]){
        for(const j of [-1,1]){
          post(i*5,-B+3.59+j*2.48,3.51)
          beam([i*5,2.5,-B+3.59+j*2.48],[i*3.8,3.51,-B+3.59+j*2.48],.15,oak)
        }
        q([-5.54,3.43,-B+3.59+i*3.08],[5.54,3.43,-B+3.59+i*3.08],[5.54,5.83,-B+3.59],[-5.54,5.83,-B+3.59],clay,TILE)
        box(0,3.48,-B+3.59+i*2.48,10.66,.23,.25,dark)
      }
      box(0,1.59,-B+1.11,10.1,3.64,.21,pine,PLANK)
      solid(0,1.59,-B+1.11,10.1,3.64,.21)
      solid(0,4.5,-B+3.59,11.08,2.2,6.16)
      for(let i=-2;i<=2;i++){
        const z=-B+3.82
        box(i*1.94,.37,z,1.91,.74,.87,oak,PLANK)
        box(i*1.94,.78,z,1.84,.14,.75,0xcb9f4b)
      }
      solid(0,.42,-B+3.82,9.7,.84,.87)
    }
    sign(0,3.39,-B+6.25,index);barrel(-4.19,-B+5.61)
    bench(A-2,1,2.78)
  }else if(p.type==='trees'){
    const conifer=p.name==='杉木林',step=conifer?4.8:4.18
    for(let i=-A+1.4;i<A-.42;i+=step)for(let j=-B+1.1;j<B-.43;j+=step){
      const x=i+(rnd()-.5)*(conifer?3.12:1.69),z=j+(rnd()-.5)*(conifer?3.21:1.96)
      const h=ground(x,z),k=conifer?.49+rnd()*.85:.77+rnd()*.46
      const color=conifer?(rnd()<.55?0x375139:0x425e41):rnd()<.5?0x758333:0x647835
      if(!near)post(x,z,h+(conifer?11:3.91)*k,conifer?.27+k*.18:.24)
      if(conifer){
        const width=.72+rnd()*.5
        if(!near)for(let m=0;m<5;m++)turn(x,z,[[h+(2+m*1.93)*k,.33],[h+(1.9+m*1.93)*k,(3.16-m*.42)*width],[h+(6.14+m*1.93)*k,0]],color,LIME,9,m)
        continue
      }
      for(let t=0;t<4;t++){
        // 果實從遠景葉冠的下緣取點。近景枝梗穿入該葉團內部，不再繞主幹等距排果。
        const angle=t*1.71,u=x+.86*Math.cos(angle),v=z+.86*Math.sin(angle),y=h+(2.53+.41*t)*k
        if(!near){
          beam([x,h+k,z],[u,y,v],.16,oak)
          turn(u,v,[[y-k*.79,.49],[y,1.24*k],[y+.73*k,1.06*k],[y+k*1.22,0]],t===2?0x859340:color,LIME,7,t*.4)
        }else for(let j=-1;j<=1;j++){
          const a=angle+j*.73+.15*Math.sin(x+z+j),f=.32+.31*(.5+.5*Math.sin(z+j*3+t))
          // 七角形內切半徑。最低一圈寬 0.49 m，第二圈寬 1.24 k。
          const r=(.49*(1-f)+1.24*k*f)*.932
          const X=u+r*Math.cos(a),Z=v+r*Math.sin(a),Y=y-k*.79*(1-f)-.105
          const size=.076+.024*(.5+.5*Math.sin(a+x))
          beam([X,Y+.04,Z],[u+r*.76*Math.cos(a),Y+.32,v+r*.76*Math.sin(a)],.028,oak)
          turn(X,Z,[[Y-size,0],[Y-size*.46,size],[Y+size*.55,size*.87],[Y+size,0]],j===0?0xae4829:0xdf9430,LIME,6)
        }
      }
    }
  }else if(p.type==='patch'){
    const veg=p.place==='woods',green=p.name==='青麥田',width=veg?1.2:.82
    for(let u=-A+.55;u<A;u+=width)for(let v=-B;v<B;v+=1.5){
      const x=u,y=Math.min(B,v+1.51)
      const a=ground(u,v),b=ground(u,y),h=veg?.21:green?.51:.77
      const col=veg?0x59702d:green?0x989b45:p.name==='黃麥田'?0xc19843:0xd2ad59
      if(!near){
        // 低矮的田壟只露出根部。前後斷面按列錯開，避免連片硬折面。
        const bed=(t,H)=>[x+.11*Math.sin(t+u),H+h*(.31+.16*Math.sin(t*2+u)),t]
        q([x-width*.47,a+.032,v],[x-width*.47,b+.032,y],bed(y,b),bed(v,a),col)
        q([x+width*.47,a+.032,v],[x+width*.47,b+.032,y],bed(y,b),bed(v,a),col)
      }else for(let i=0;i<12;i++){
        const U=x+(rnd()-.5)*width,Z=v+rnd()*(y-v),Y=ground(U,Z)
        const H=Y+h*(.81+.51*rnd()),lean=(rnd()-.35)*.24,side=(rnd()-.4)*.19
        const tint=i%3?col:veg?0x8ca53c:green?0xb6bc65:0xecd177
        const k=rnd()*Math.PI,u=.094*Math.cos(k),w=.094*Math.sin(k)
        q([U-u,Y,Z-w],[U+u,Y,Z+w],[U+lean+.28*u,H,Z+side+.28*w],[U+lean-.28*u,H,Z+side-.28*w],tint)
        if(i%3===1&&!veg){
          q([U-lean*.3,Y+h*.28,Z-.04],[U+.14,Y+h*.28,Z+.04],[U+lean+.16,H-.09,Z+side],[U+lean+.12,H-.08,Z+side],col)
          q([U+lean-.022,H-.04,Z+side],[U+lean+.022,H-.04,Z+side],[U+lean+.083,H+.12,Z+side+.027],[U+lean+.047,H+.12,Z+side+.027],green?0xc2b65c:0xf0d380)
        }
      }
    }
  }else{
    for(let j=0;j<3;j++){
      const z=(j-1)*1.42
      for(let i=0;i<3;i++){
        const x=(i-1)*1.26
        if(!near)for(let k=0;k<2+(i===1?1:0);k++){
          box(x,.31+k*.69,z,1.21,.68,1.37,j===1?0xc1953b:0xd4ae51)
          for(const side of [-1,1])box(x+side*.36,.31+k*.69,z,.061,.7,1.39,oak)
        }
      }
    }
    solid(0,.91,0,3.84,2.14,4.31)
  }
}
