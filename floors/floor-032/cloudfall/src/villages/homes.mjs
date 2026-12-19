// AI 協作，原版已由層主審閱。水上吊腳屋沿木巷錯落，基樁下達湖床，架高住宅為外殼。
import {LIME,OAK,TILE,PLANK,GLASS,BRASS} from '../city/batch.mjs'
import {point} from './layout.mjs'
import {oak,pine,dark,iron,clay,linen,teal,gold} from './craft.mjs'

export function stiltLots(p){
  const lots=[]
  for(const [u,v,w,d,n] of [[-33,43,6,6,1],[-24,44,7.5,7,2],[-13.4,42.2,6.4,5,1],[9,43,7.2,6,1],[19,45,6.3,7,2],[27.8,43,6,6,1]]){
    const id='bay-'+lots.length
    const [x,z]=point(p,u,v),y=p.y+.07
    const at=t=>{const [x,z]=point(p,u,v-t);return [x,p.y,z]}
    lots.push({id,place:'fish',peak:'fish',source:'水上木巷',x,y,z,u,v,dx:-p.dx,dz:-p.dz,role:'house',open:false,
      w,d,r:Math.hypot(w,d)/2,h:n*2.94+.27,n,porch:at(d/2+1.5),door:at(d/2),yaw:Math.atan2(p.dx,-p.dz),stilt:true})
  }
  return lots
}
export function stiltStreet(c){
  const {p,near,box,beam,q,ground,post,solid,deck,barrel,crate,lamp}=c
  function platform(x,z,w,d){
    if(!near){
      box(x,-.17,z,w,.34,d,oak,PLANK)
      deck(x,z,w,d,0)
    }else{
      const n=Math.ceil(w/.38)
      for(let j=0;j<n;j++)box(x-w/2+w*(j+.5)/n,-.016,z,w/n-.018,.057,d,j%3===1?0x956748:0x86533c)
    }
  }
  function pier(x,z,h){
    if(!near){
      post(x,z,h,.26)
      box(x,h-.18,z,.31,.12,.31,iron)
    }
  }
  // 留住河心視線，兩側屋前留出攤板與通道。
  for(const s of [-1,1]){
    const length=s===1?30:35
    platform(s*(2.41+length/2),36.5,length,4.1)
    for(let j=2;j<length;j+=4.7){
      const x=s*(2.41+j)
      pier(x,34.68,1.02)
      if(j+4.7<length&&!near){
        box(x+s*2.35,.88,34.68,4.7,.112,.126,pine)
        solid(x+s*2.35,.46,34.68,4.7,.94,.136)
      }
    }
  }
  for(const [i,b] of p.huts.entries()){
    const {u:x,v:z,w,d,n,h}=b,A=w/2,B=d/2,F=z-B,E=z+B
    const color=[teal,0x38515b,clay,0x346271,0x3e6b65,0x66504b][i]
    const cloth=[clay,0x396575,0x938153,clay,0x41717a,gold][i]
    platform(x,(38.55+E+.42)/2,w+.8,E+.42-38.55)
    if(!near){
      box(x,h/2,z,w,h,d,i%2?0xb07c50:0x915f45,PLANK)
      solid(x,h/2,z,w,h,d)
      solid(x,h+.83,z,w+1.12,2.04,d+1.1)
      for(const s of [-1,1]){
        const a=x+s*(A+.54)
        for(const j of [-1,1]){
          const v=z+j*B
          pier(x+s*A,v,h+.12)
          beam([x+s*A,-1.77,v],[x+s*(A-1.54),-.27,v],.17,pine)
          // 柱腳在整段深水區固定，無懸空。
          box(x,h-.15,v,w,.27,.3,dark)
          box(x+s*A,h-.15,z,.27,.27,d,dark)
          if(n>1)box(x,3.12,v,w,.27,.31,teal)
        }
        const top=h+(n>1?1.96:2.42)
        q([a,h-.2,F-.57],[a,h-.2,E+.57],[x,top,E+.57],[x,top,F-.57],color,TILE)
        beam([a,h-.2,F-.57],[x,top,F-.57],.16,dark)
        for(const v of [F,E])q([x-A,h-.21,v],[x+A,h-.21,v],[x,top,v],[x,top,v],i%2?linen:pine,PLANK)
        for(let t=0;t<n;t++){
          const y=1.55+t*2.91
          for(const j of [-1,1]){
            box(x+s*1.91,y,z+j*(B+.02),1.17,1.23,.09,dark)
            box(x+s*1.91,y,z+j*(B+.074),.97,1.06,.05,0x58828c,GLASS)
          }
          box(x+s*(A+.03),y,z,.09,1.14,1.91,iron,GLASS)
        }
      }
      box(x,1.14,F-.12,1.48,2.28,.17,dark,PLANK)
      box(x,1.09,F-.21,1.23,2.12,.095,color,PLANK)
      box(x+.39,1.1,F-.32,.14,.14,.11,gold,BRASS)
      for(let j=0;j<6;j++){
        const a=x-1.32+.44*j
        q([a,2.65,F],[a+.44,2.65,F],[a+.44,2.35,F-1.22],[a,2.35,F-1.22],j%3?cloth:linen)
      }
    }else for(const s of [-1,1]){
      beam([x+s*1.32,1.94,F],[x+s*1.32,2.35,F-1.19],.081,dark)
      box(x+s*2,.93,F-.18,1.34,.093,.37,pine)
      for(const j of [-1,1])box(x+s*1.91+j*.56,1.61,F-.17,.095,1.29,.16,dark)
    }
    lamp(x-1.48,2.18,F-.72)
    if(i%2)barrel(x-2,F-.73,0)
    else crate(x+2,F-.73,0)
  }
}

// 各村簷下的農作、曬魚板與劈柴，保留門前通路。
export function daily(g,b){
  const {box,q,beam}=g.local(b),v=b.d/2,phase=b.variant
  const palette=[clay,teal,0xd7a541,0xc68a44]
  for(const s of [-1,1]){
    const x=s*b.w/3,y=b.open?1.08:.66
    if(b.place==='fish'){
      const z=v+.28
      box(x,y,z,1.34,.21,.37,teal)
      for(let j=0;j<4;j++){
        const a=x-.43+j*.3
        beam([a,y,z],[a,y-.13,z+.21],.09,iron)
        q([a,y-.07,z+.18],[a+.086,y-.32,z+.16],[a,y-.43,z+.16],[a-.08,y-.3,z+.16],0xd0d5c8)
        q([a,y-.41,z+.16],[a+.08,y-.54,z+.16],[a-.08,y-.54,z+.16],[a-.08,y-.54,z+.16],teal)
      }
    }else if(b.place==='woods'&&(phase%3===0||s<0)){
      for(let j=0;j<4;j++)for(let k=0;k<2;k++)box(x+.04*Math.cos(j),y-.59+.146*j,v+.126+.168*k,1.34-(j%2)*.11,.126,.153,j%2?oak:pine)
      for(const k of [-1,1])box(x+k*.46,y-.32,v+.236,.094,.59,.41,dark)
    }else{
      box(x,y,v+.16,1.39,.23,.34,s===1?pine:oak)
      for(let j=0;j<10;j++){
        const a=x-.61+j*.13,c=palette[(phase+(s===1?0:1))%4]
        const h=y+.31+.12*Math.sin(j*1.76+phase)
        beam([a,y,v+.22],[a,h,v+.25],.038,0x577132)
        box(a,h,v+.22,.14,.123,.156,j%3?c:linen)
        q([a-.16,y+.14,v+.34],[a+.14,y+.14,v+.34],[a+.164,h-.07,v+.23],[a-.11,h-.09,v+.21],0x647837)
      }
    }
  }
}

// 首層套用共用旅宿結構。只替換用餐區的兩組桌椅，門柱、櫃臺、靠牆收納均保留。
// parts 同時供近景繪圖與碰撞使用，必須在首幀載入中距網格前處理。
export function berths(b){
  if(!b.open||b.place!=='fish'||b.role!=='inn')return
  b.parts=b.parts.filter(([x,y,z])=>!(Math.abs(x)>1.45&&Math.abs(x)<4.11&&y<1.41&&z>-.96&&z<1.98))
  const part=(x,y,z,w,h,d,c,t=OAK)=>b.parts.push([x,y,z,w,h,d,c,t])
  for(const s of [-1,1]){
    const x=s*3.33,z=s===1?.21:-.19
    // 高床、薄被、枕套和床尾條紋。
    part(x,.255,z,1.58,.51,2.56,dark,PLANK)
    part(x,.565,z,1.44,.18,2.42,linen,LIME)
    part(x,.728,z+.31,1.5,.16,1.76,s===1?teal:0x517488,LIME)
    part(x,.776,z-.84,1.08,.25,.56,0xf8eed5,LIME)
    part(x,.83,z-1.24,1.6,1.1,.13,oak,PLANK)
    for(const i of [-1,1]){
      part(x,.81,z+.83+.135*i,1.51,.028,.061,linen,LIME)
      part(x+i*.74,.83,z-1.24,.13,1.66,.19,dark)
      part(x+i*.74,1.68,z-1.24,.168,.095,.214,gold,BRASS)
    }
    const a=z+1.79
    part(x,.36,a,1.76,.72,.86,oak,PLANK)
    part(x,.764,a,1.81,.108,.91,teal,PLANK)
    for(const i of [-1,1])part(x+i*.59,.45,a,.097,.75,.925,iron,BRASS)
    part(x,.581,a+.44,.225,.26,.079,gold,BRASS)
    part(x,.86,a+s*.23,1.01,.09,.31,linen,LIME)
    part(x,.956,a+s*.23,.96,.105,.3,0xc9c5aa,LIME)
  }
}
