// AI 協作，原版已由層主審閱。海拔 −92 m 為湖水面，棧橋獨立於水面並延伸至外埠。
import {OAK,TILE,PLANK,LIME,GLASS} from '../city/batch.mjs'
import {dark,oak,pine,teal,clay,gold,linen,iron} from './craft.mjs'
export function shore(c,index){
  const {p,near,ground,box,beam,q,post,turn,solid,deck,sign,barrel,crate,lamp,pennant}=c
  function net(x,v,w,y){
    if(!near){
      for(const i of [-1,1])post(x+i*w/2,v,y+3.53,.18)
      box(x,y+3.26,v,w+.41,.13,.17,pine)
    }
    const knot=(i,j)=>[x+w*(i-.5),y+3.13-j*2.31-.41*Math.sin(i*Math.PI),v+.22*Math.sin(i*6+j*1.8)]
    for(let i=0;i<26;i++){
      if(!near){
        beam(knot(i/26,0),knot((i+1)/26,0),.052,oak)
        if(!(i%3))box(...knot(i/26,0),.16,.24,.16,i%2?linen:clay)
      }
      if(!near&&i%2)continue
      const n=near?1:2
      for(let j=0;j<6;j++){
        beam(knot(i/26,j/6),knot((i+n)/26,(j+1)/6),near?.014:.024,teal)
        beam(knot((i+n)/26,j/6),knot(i/26,(j+1)/6),near?.014:.024,0x70553b)
      }
    }
    // 只用迎向湖心的網架與一處岸上網架曬魚，留出補網區。
    if(near&&(x>0||p.type==='net'&&w>6)){
      // 網身向棚內凹入的區段留作曬架，避開外凸的網結。
      for(const [u,h,r,col] of [[.017,2.261,.76,linen],[.108,2.105,.91,0x87bbca],[.191,2.338,.64,linen],[.302,2.191,.86,0xa2c6c4],[.397,2.324,.71,linen]]){
        const a=x+u*5.67,t=v+.157,b=y+h
        const at=(dx,dy,dz=0)=>[a+r*dx,b+r*dy,t+r*dz]
        beam([a,y+3.26,v+.072],at(0,.308),.024,oak)
        // 綁住尾柄。沿脊背、腹側順序展開四段軀體。
        const sections=[[.31,.031,.013],[.104,.115,.041],[-.155,.151,.057],[-.341,.093,.043],[-.485,.015,.007]]
        const ring=([dy,w,d])=>[at(-w,dy),at(0,dy,d),at(w,dy),at(0,dy,-d)]
        for(let n=1;n<sections.length;n++){
          const a=ring(sections[n-1]),b=ring(sections[n])
          for(let i=0;i<4;i++){
            const j=(i+1)%4
            q(a[i],a[j],b[j],b[i],i===1||i===2?col:0x427885)
          }
          if(n===4)q(...b,col)
        }
        for(const i of [-1,1]){
          q(at(.029*i,.265),at(.158*i,.533),at(0,.418),at(0,.276),clay)
          q(at(.027,-.341,i*.046),at(0,-.311,i*.046),at(-.027,-.341,i*.046),at(0,-.37,i*.046),iron)
        }
        box(a,b+.296*r,t,.084*r,.046*r,.05*r,gold)
      }
    }
    solid(x,y+1.64,v,w,3.35,.43)
  }
  function boat(x,v,y,k,color,rig=true){
    const r=(i,j,h)=>[x+j*(.17+.91*Math.sin(i*Math.PI))*(.71+h*.36)*k,y+k*(h+.48*(2*i-1)**4),v+k*(i-.5)*7.8]
    if(!near){
      for(let i=0;i<10;i++){
        const a=i/10,b=(i+1)/10
        for(const j of [-1,1]){
          q(r(a,j,-.48),r(b,j,-.48),r(b,j,.46),r(a,j,.46),color,PLANK)
          q(r(a,j,.46),r(b,j,.46),r(b,j,.78),r(a,j,.78),pine,PLANK)
          beam(r(a,j,.81),r(b,j,.81),.108,dark,OAK,.12,true)
        }
        q(r(a,-1,.06),r(a,1,.06),r(b,1,.06),r(b,-1,.06),oak,PLANK)
      }
      for(const i of [0,1])q(r(i,-1,-.47),r(i,1,-.47),r(i,1,.78),r(i,-1,.78),dark)
      for(const i of [.21,.46,.74])beam(r(i,-1,.53),r(i,1,.53),.41,pine,OAK,.11,true)
      solid(x,y+.19,v,k*2.1,k*1.6,k*7.8)
      if(rig){
        beam([x,y,v],[x,y+6*k,v],.13,oak)
        beam([x,y+3.9*k,v-2*k],[x,y+5.56*k,v+2*k],.11,dark)
        for(let i=0;i<6;i++){
          const sail=(t,h)=>[x+.42*k*Math.sin(t*Math.PI),y+(1.45+h*(2.6+1.33*t))*k,v+(t-.5)*3.41*k]
          q(sail(i/6,0),sail((i+1)/6,0),sail((i+1)/6,1),sail(i/6,1),i===1?color:linen)
        }
      }
    }else for(const i of [-1,1])beam(r(.12,i,.96),r(.8,i,.88),.068,pine)
  }
  if(p.type==='net'){
    net(0,0,p.w-1.3,0)
    barrel(-1,1.1);crate(.23,1.16)
  }else if(p.type==='boat'){
    boat(0,0,.57,.64,teal,false)
    for(const i of [-1,1])if(!near){
      box(0,.12,i*1.38,2.61,.52,.18,dark)
      solid(0,.25,i*1.38,2.61,.55,.18)
    }
    barrel(2,0);crate(-2.28,-.61)
  }else{
    const pier=p.type==='pier',a=pier?0:-p.d/2,b=pier?39:p.d/2,W=pier?2.41:1.45
    const y=pier?0:.11
    function plankway(x,v,w,d){
      if(!near){
        box(x,y-.149,v,w,.298,d,oak,PLANK)
        deck(x,v,w,d,y)
      }else for(let i=0;i<d-.01;i+=.36)box(x,y-.012,v-d/2+i+.18,w+.04,.054,.345,i%3===0?0x996240:0x865735)
    }
    plankway(0,(a+b)/2,W*2,b-a)
    for(let i=a+1;i<b;i+=3.3){
      for(const s of [-1,1])if(!near){
        const opening=pier&&(i>34||s===1&&i>=14&&i<23||s===-1&&i>=24&&i<33)
        if(!opening){
          post(s*(W-.11),i,y+1.04,.21,dark)
          if(i+3.3<b&&(!pier||i<31)&&(!pier||!(s===1&&i>10&&i<14||s===-1&&i>20&&i<24))){
            beam([s*(W-.11),y+.91,i],[s*(W-.11),y+.91,i+3.3],.103,pine)
            solid(s*(W-.11),y+.46,i+1.65,.14,.92,3.3)
          }
        }
        if(pier&&i>5)beam([s*(W-.11),-1.45,i],[s*(W-1.2),-.22,i],.17,dark)
      }
    }
    if(!pier)return
    const water=-92-p.y
    for(const i of [-1,1]){
      const v=i===1?17.5:28
      plankway(i*(W+4.2),v,8.4,9.3)
      for(const j of [-1,1])for(const k of [4.78,10.37])if(!near)post(i*k,v+j*4.36,.73,.24)
      barrel(4.57*i,v-3.4,y);crate(i*5.77,v-3.42,y)
      net(i*6.39,v+3.42,5.67,0)
      if(i===1){
        for(const s of [-1,1]){
          if(!near){
            for(const j of [-1,1])post(7.55+s*2.56,v+j*2.72,3.42,.21)
            q([7.55+s*3,3.32,v-3.01],[7.55+s*3,3.32,v+3.01],[7.55,5.26,v+3.01],[7.55,5.26,v-3.01],teal,TILE)
            box(7.55,3.35,v+s*2.72,5.82,.18,.2,dark)
            box(10.12,1.58,v,.15,3.26,5.44,pine,PLANK)
            solid(10.12,1.58,v,.15,3.26,5.44)
            solid(7.55,4.28,v,6,2,6)
          }
        }
        lamp(5.09,2.76,v-2.68)
      }
      boat(i*12.72,v,water,.98,i===1?clay:teal)
      if(!near)beam([i*10.37,.64,v-4.36],[i*12.69,water+1.1,v-3.53],.055,oak)
    }
    boat(4.6,30,water,.85,teal,false);boat(-4.35,16,water,.79,clay,false)
    if(!near){
      for(const i of [-1,1])post(i*2.21,3,4.61,.24)
      box(0,4.29,3,5.36,.29,.32,dark)
      box(0,1,38.8,4.78,.15,.15,dark)
      solid(0,.56,38.8,4.78,1.15,.17)
      for(const i of [-1,1])post(i*2.17,38.8,1.16)
      // 正面朝村內
      q([1.45,3.27,2.81],[-1.45,3.27,2.81],[-1.45,4.26,2.81],[1.45,4.26,2.81],linen,8+index,1,1)
    }
    lamp(-1.77,3.51,3.18);lamp(1.77,3.51,3.18)
    pennant(-2.23,38.8,4.32,clay)
  }
}
