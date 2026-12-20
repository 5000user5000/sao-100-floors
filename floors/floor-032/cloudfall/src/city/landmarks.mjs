// AI 協作，原版已由層主審閱。屋頂輪廓和店面辨識，室內器物見 counters.mjs。
import {STONE,OAK,GLASS,TILE} from './batch.mjs'
const iron=0x373332,brass=0xcc9951,oak=0x774632,slate=0x4c6262,red=0xa44839,cotton=0xedd1a2
const tau=Math.PI*2
export function craft({box,beam,q},b,lod,roof,rise){
  const {role,h,w,d,open,variant:k}=b,A=w/2,B=d/2
  function vessel(x,y,z,r,profile,c,t=OAK,n=8){
    const at=(i,j)=>[x+r*profile[j][1]*Math.cos(tau*i/n),y+profile[j][0]*r,z+r*profile[j][1]*Math.sin(tau*i/n)]
    for(let i=0;i<n;i++){
      for(let j=1;j<profile.length;j++)q(at(i,j-1),at(i+1,j-1),at(i+1,j),at(i,j),c,t)
    }
  }
  function finial(x,y,z,a,s,c,n=8){
    const pt=i=>[x+a*Math.cos(tau*i/n),y,z+a*Math.sin(tau*i/n)]
    for(let i=0;i<n;i++)q(pt(i),pt(i+1),[x,y+s,z],[x,y+s,z],c,TILE)
  }
  const peak=h+rise
  if(!lod){
    if(role==='guild'&&open||role==='bell'||role==='inn'&&open){
      const x=0,z=role==='guild'?B*.36:0
      const a=role==='inn'?.88:open?1.28:.72
      const y=peak+(open?2.25:1.19)
      vessel(x,y-a*3,z,a,[[0,.81],[3,.81],[3.06,1.12]],role==='bell'?oak:0xe1c393)
      if(open)vessel(x,y-a*.88,z,a,[[0,.82],[.56,.82]],slate)
      finial(x,y,z,a*1.23,2.28*a,role==='inn'?red:slate)
      beam([x,y+1.6*a,z],[x,y+3.45*a,z],.092,brass)
      if(open)q([x,y+2.4*a,z],[x+1.18*a,y+2.72*a,z],[x+1.58*a,y+3.26*a,z],[x,y+3.32*a,z],role==='guild'?0x33847d:red)
    }
    if(role==='forge'&&open){
      const x=-A+.84
      box(x,(peak+5.6)/2,-B*.62,1.42,peak-2.6,1.44,0x78594c,STONE)
      for(let i=0;i<3;i++)box(x,peak+.48*i+.49,-B*.62,1.74-i*.08,.23,1.79-i*.08,iron)
    }
    return
  }
  if(lod===1){
    if(open&&role==='guild'){
      for(const i of [-1,1]){
        const x=i*(A-.58),z=B+.16
        box(x,7.17,z,1.02,4.63,.092,0x255e62)
        for(const j of [-1,1])box(x+j*.43,7.17,z+.08,.036,4.56,.05,brass)
        q([x-.52,4.9,z],[x,4.29,z],[x+.52,4.9,z],[x,5.5,z],0x255e62)
        for(const j of [-1,1])beam([x+j*.35,6.1,z+.103],[x,7.4,z+.103],.08,brass)
      }
    }
    if(open&&['diner','inn','bakery','shop'].includes(role)){
      const c={inn:red,bakery:0x698052,diner:0xad732b,shop:slate}[role]
      for(const side of [-1,1]){
        const span=A-2.18
        for(let j=0;j<7;j++){
          const a=side*(2.21+j*span/7),x=a+side*span/7
          q([a,3.32,B],[x,3.32,B],[x,2.87,B+1.39],[a,2.87,B+1.39],j%2?cotton:c)
          q([a,2.87,B+1.39],[x,2.87,B+1.39],[(a+x)/2,2.59,B+1.39],[(a+x)/2,2.59,B+1.39],j%2?cotton:c)
        }
      }
    }
    const front=!open&&role!=='store'&&k%5>1&&k%7>1
    if(front&&(k%3===0||role==='shop')){
      const z=B+.03,y=h+rise*.39
      q([-.55,y-.51,z],[.55,y-.51,z],[.55,y+.51,z],[-.55,y+.51,z],0x53615f,GLASS,1,1)
      box(0,y-.57,z,1.49,.13,.48,oak)
      for(const i of [-1,1])beam([0,y+.88,z+.2],[i*.88,y+.35,z+.2],.135,oak)
    }
    if(!open&&role!=='store'&&k%5>1&&w>11){
      const z=B*.1,y=peak-.98
      for(const i of [-1,1]){
        const x=i*A*.54
        box(x,y-.95,z,1.98,1.9,2.17,0xe4c69f)
        finial(x,y,z,1.76,1.46,roof,4)
        q([x-.57,y-1.17,z+1.10],[x+.57,y-1.17,z+1.10],[x+.57,y-.09,z+1.10],[x-.57,y-.09,z+1.10],iron,GLASS,1,1)
      }
    }
    return
  }
}
