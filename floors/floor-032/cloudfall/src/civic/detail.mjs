// AI 協作，原版已由層主審閱。沿用街廓的材質與頂點格式，所有尺寸以公尺計。
import {OAK,LIME,STONE,PLANK,BRASS} from '../city/batch.mjs'
export const oak=0x805237,beamwood=0x573727,slate=0x78756a,red=0xb04f34,green=0x447774,
  brass=0xc5934d,wool=0xe3ce9e,iron=0x433b33,earth=0x523b29,tau=Math.PI*2
const hues=[0xb04d34,0x577268,0x9d683a,0x416478,0x885569,0xbf8a3c]
const berries=[0xe4ac47,0xb64530,0x9dae55,0xe18a34]
export function draw(ctx,g,p){
  const {box,beam,q,p:point}=g.local(p),rnd=ctx.rng(p.seed),ink=hues[p.seed%6]
  function tri(a,b,c,color,type=LIME,u=[0,0],v=[.4,0],w=[.2,.4]){
    g.triangle(point(...a),point(...b),point(...c),u,v,w,color,type)
  }
  function vessel(x,y,z,profile,col,t=LIME,n=10){
    const ring=(a,[h,r])=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)]
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=(i+1)*tau/n
      for(let j=1;j<profile.length;j++){
        const lo=profile[j-1],hi=profile[j]
        if(!hi[1])tri(ring(a,lo),ring(b,lo),ring(b,hi),col,t)
        else q(ring(a,lo),ring(b,lo),ring(b,hi),ring(a,hi),col,t,undefined,undefined,.77)
      }
    }
  }
  function line(a,b,w,color,t=OAK){beam(a,b,w,color,t,w,true)}
  function garland(x,y,z,w,n,sag=.37,dry=false){
    const at=i=>[x+w*(i/n-.5),y-sag*Math.sin(i*Math.PI/n),z]
    for(let i=0;i<n;i++){
      line(at(i),at(i+1),.025,beamwood)
      const a=at(i+.08),b=at(i+.92),m=at(i+.5),color=[ink,wool,red,green,brass][i%5]
      if(!dry)tri(a,b,[m[0]+.05,m[1]-.48-rnd()*.16,z+.10],color)
      else{
        const d=.48+rnd()*.43
        const end=v=>[v[0]+.04,v[1]-d,z+.16]
        const middle=v=>[v[0],v[1]-d*.61,z+.034]
        q(a,b,middle(b),middle(a),color)
        q(middle(a),middle(b),end(b),end(a),color)
        const trim=v=>[v[0]+.038,v[1]-d+.05,z+.156]
        q(trim(a),trim(b),end(b),end(a),i%2?red:wool)
      }
    }
  }
  function plant(x,y,z,s,bloom=false){
    const h=s*(.53+rnd()*.47),a0=rnd()*tau
    for(let k=0;k<9;k++){
      const a=a0+2.4*k,u=Math.cos(a),v=Math.sin(a),r=(.35+.29*rnd())*s,l=s*(.28+.56*rnd())
      const tip=[x+r*u,y+l,z+r*v],base=[x,y,z]
      const side=i=>[x+.43*r*u+i*.115*v*s,y+l*.72,z+.43*r*v-i*.115*u*s]
      const color=[0x4a713a,0x697f38,0x779a48,0x3c6841,0x92a752][k%5]
      q(base,side(1),tip,side(-1),color,LIME,undefined,undefined,.42)
    }
    if(bloom){
      const c=[0xeac155,0xcd6347,0xe3d59d,0xa96b94][p.seed%4]
      line([x,y,z],[x,y+h,z],.022,0x54733e)
      for(let i=0;i<5;i++){
        const a=i*tau/5,u=.14*s*Math.cos(a),v=.14*s*Math.sin(a)
        q([x,y+h,z],[x+.7*u-.52*v,y+h+.06,z+.7*v+.52*u],[x+u,y+h+.075,z+v],[x+.7*u+.52*v,y+h+.06,z+.7*v-.52*u],c)
      }
    }
  }
  function bed(x,y,z,w,d,count,flowers=false,near=true){
    box(x,y+.071,z,w,.658,d,oak,PLANK)
    box(x,y+.406,z,w-.14,.024,d-.14,earth,LIME)
    for(const side of [-1,1])for(const sign of [-1,1])box(x+side*(w/2-.06),y+.072,z+sign*(d/2-.04),.11,.776,.16,beamwood)
    const rows=d>1?3:1
    for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
      const a=x+w*((i+.55-.14*rnd())/count-.5),b=z+d*((j+.43+.14*rnd())/rows-.5)
      if(near)plant(a,y+.414,b,.39+rnd()*.26,flowers||i%4===0)
      else vessel(a,y+.4,b,[[0,.16],[.21,.27],[.44,0]],i%2?0x688640:0x7a9a52,LIME,5)
    }
  }
  function tub(x,y,z,scale=1,fruit=-1,near=true){
    const v=(profile,c,t)=>vessel(x,y,z,profile.map(([a,b])=>[a*scale,b*scale]),c,t)
    v([[0,.29],[.46,.37],[.48,.32],[.30,.28],[.30,0]],0xb48146,PLANK)
    for(const i of [.095,.38])v([[i,.298+.18*i],[i+.038,.304+.18*i]],beamwood,OAK)
    if(fruit<0){
      for(let i=0;i<9;i++){
        const pt=k=>[x+.339*scale*Math.cos(k*Math.PI/9),y+scale*(.44+.46*Math.sin(k*Math.PI/9)),z]
        line(pt(i),pt(i+1),.041,oak)
      }
      return
    }
    if(!near){v([[.33,.31],[.56,0]],berries[fruit],LIME);return}
    for(let i=0;i<9;i++){
      const a=i*tau/7,r=i<7?.21:.07,h=(i<7?.41:.53)*scale
      vessel(x+scale*r*Math.cos(a),y+h,z+scale*r*Math.sin(a),[[-.076,.062],[0,.10],[.108,.049],[.126,0]].map(([h,r])=>[h*scale,r*scale]),berries[fruit],LIME,6)
    }
  }
  function boxseat(x,z,w,side=false){
    const part=(u,h,v,a,b,c,color=oak,t=OAK)=>box(x+(side?v:u),h,z+(side?u:v),side?c:a,b,side?a:c,color,t)
    for(const s of [-1,1])part(s*(w/2-.25),.19,0,.28,.72,.44,slate,STONE)
    part(0,.54,0,w,.16,.6,oak,PLANK)
  }
  return {box,q,line,tri,vessel,garland,bed,tub,plant,boxseat,ink,rnd}
}
export function privateSite(ctx,g,p){
  const {box,line,garland,tub,bed,plant,ink,rnd}=draw(ctx,g,p)
  if(p.kind==='sill'){
    for(const {u,v,h} of p.boxes){
      const timber=[0x885534,0x944833,0x785342][p.seed%3]
      box(u,h-.19,v,1.46,.33,.39,timber,PLANK)
      box(u,h-.019,v,1.38,.025,.33,earth,LIME)
      for(const s of [-1,1]){
        box(u+s*.57,h-.2,v,.065,.35,.425,iron)
        line([u+s*.57,h-.63,.03],[u+s*.57,h-.33,v+.12],.081,beamwood)
      }
      for(let j=-2;j<=2;j++){
        const x=u+.283*j
        plant(x,h,v+.058,.31+.14*rnd(),true)
        plant(x,h,v+.115,.25,true)
        if((j+p.seed)%2===0){
          line([x,h-.02,v+.12],[x+.03,h-.42,v+.29],.018,0x436534)
          for(const t of [0,1,2])plant(x+.03,h-.18-.123*t,v+.238+.036*t,.16,false)
        }
      }
    }
  }else if(p.kind==='flags'){
    const h=4.94
    for(const s of [-1,1]){
      const x=s*p.half
      box(x,2.22,0,.146,5.64,.146,beamwood)
      box(x,.22,0,.36,1.15,.36,slate,STONE)
      for(const y of [.85,3.37,4.91])box(x,y,0,.21,.13,.21,brass,BRASS)
      box(x,5.12,0,.26,.19,.26,oak)
      line([x,3.3,0],[x-.64*s,3.3,0],.092,oak)
      line([x,2.93,0],[x-.42*s,3.3,0],.065,oak)
      box(x-.53*s,2.91,0,.26,.71,.26,0xe0b368,LIME)
      for(const y of [2.56,3.2])box(x-.53*s,y,0,.34,.087,.34,iron)
    }
    garland(0,h,0,p.half*2,Math.ceil(p.half*3.48),.57)
  }else if(p.kind==='front'){
    const b=p.house,h=b.h-(b.n-1)*2.95
    if(b.n>1&&b.variant%4!==0){
      const a=(b.variant%2?.52:.73)*b.w/2
      if(b.role==='house'&&b.variant%3){
        garland(0,h+1.12,.87,a*1.75,Math.ceil(a*1.31),.12,true)
      }else{
        for(const s of [-1,1]){
          const x=s*(a-.47)
          box(x,h+.94,.97,.98,.31,.39,0x935a42,PLANK)
          for(let j=-1;j<=1;j++)plant(x+.31*j,h+1.08,.96,.41,true)
        }
      }
    }else if(b.role==='house'){
      for(const s of [-1,1]){
        const a=b.w*(b.w>12?.4:1/3)*s
        box(a,.74,-.24,1.28,.28,.38,0x9f5a40,PLANK)
        for(let i=-1;i<=1;i++)plant(a+.35*i,.86,-.24,.37,true)
      }
    }else{
      for(const s of [-1,1]){
        const a=s*(b.w/2-.81),z=b.arcade?1.53:-.06
        line([a,2.64,-.5],[a,2.64,z],.069,beamwood)
        line([a,2.64,z],[a,2.16,z],.032,beamwood)
        box(a,2.05,z,.23,.47,.23,ink,LIME)
        for(const h of [1.81,2.29])box(a,h,z,.28,.071,.28,brass,BRASS)
      }
    }
  }else if(p.kind==='dry'){
    for(const s of [-1,1])box(1.48*s,1.04,0,.11,3.13,.11,oak)
    garland(0,2.56,0,2.96,4,.21,true)
  }else if(p.kind==='crate'){
    for(let j=-1;j<=1;j++){
      box(j,.18,0,.91,.87,.76,oak,PLANK)
      for(const s of [-1,1])box(j+.35*s,.18,0,.097,.89,.78,beamwood)
      if(j||rnd()>.28)tub(j,.612,0,.87,j+1,false)
    }
  }else{
    bed(0,0,0,3.08,.79,7,p.kind==='flower')
    if(p.kind==='vine'){
      for(const s of [-1,1])box(1.42*s,1.08,0,.11,2.91,.12,beamwood)
      for(let i=0;i<4;i++)box(0,1.15+.37*i,0,3.17,.09,.11,oak)
      for(let i=0;i<9;i++)plant(.30*i-1.23,.98+.27*(i%4),.03,.58,true)
    }
  }
}
