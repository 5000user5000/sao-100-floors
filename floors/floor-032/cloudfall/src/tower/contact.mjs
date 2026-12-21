// AI 協作，原版已由層主審閱。混合層只以相鄰腳底和連續塔門交接。回讀錯高度不可退回地表。
import {shellBlocked} from '../play/shell.mjs'
import {at,step,base,roof,flights,phase,elevation,pools,pylons,fork,branch} from './profile.mjs'

export const courtRadius=26,bridgeHalf=4.05,outerRadius=32.88,exitZ=-32,slotStart=124,slotEnd=127.66
export const entrySectors=[branch-.098,(branch+fork)/2,fork+.098]
const gate=(x,z)=>(z<0&&Math.abs(x)<5.55)||Math.abs(z)<5.55
const posts=[...pools,...pylons,...entrySectors.map(a=>[a,37,.83]),...[-1,1].map(s=>[-12*step+s*Math.atan(3.67/36.35),Math.hypot(3.67,36.35),.84]),...Array.from({length:8},(_,i)=>[(4*i+2)*step,23.15,1.54])].map(([a,r,w])=>{
  const [x,,z]=at(a,r,0)
  return [x,z,w]
})
function roofHole(k,d,t,pad=0){
  return t>=slotStart-pad/k.r/step&&t<slotEnd&&Math.abs(d-k.r)<k.w+.55+pad
}
export function contact(camera){
  function floor(x,z,y,layer){
    if(layer!=='tower'||x*x+z*z>97**2)return null
    const d=Math.hypot(x,z),a=Math.atan2(x,z)
    if(d>61&&!gate(x,z))return null
    let h=null,best=Infinity
    if(y<5) {h=base;best=Math.abs(y-base)}
    let deck=y>305&&d<=60.8
    for(const k of flights){
      if(Math.abs(d-k.r)>k.w+1)continue
      const pos=phase(a,k)/step
      if(roofHole(k,d,pos+128))deck=false
      if(Math.abs(d-k.r)>k.w+.18)continue
      const t=pos+32*Math.round((y-pos*roof/128)/77.5)
      if(t<0||t>128)continue
      const z0=elevation(k,t),gap=Math.abs(y-z0)
      if((gap<best||gap<.26)&&gap<6){h=z0;best=gap}
    }
    if(deck&&Math.abs(y-roof)<best)return roof
    return h
  }

  function blocked(x,y,z,r,layer,kind){
    if(layer==='cave'||x*x+z*z>111**2)return false
    const d=Math.hypot(x,z),cam=kind==='camera'
    if(cam&&camera.obstructed(x,y,z,r))return true
    if(layer==='surface'){
      if(d<77&&!cam)return true
      return shellBlocked(x,z,r)
    }
    if(layer!=='tower')return false
    if(y<7&&shellBlocked(x,z,r))return true
    if(d>69&&d<79&&y<10){
      const u=Math.max(Math.abs(x),Math.abs(z)),v=Math.min(Math.abs(x),Math.abs(z))
      if(v>4.69-r&&(Math.abs(u-71)<.63+r||Math.abs(u-77)<.63+r))return true
    }
    if(d>81&&!cam)return true
    if(d>60.4-r&&y>7)return true
    const a=Math.atan2(x,z)
    for(const k of flights){
      const lateral=Math.abs(d-k.r)
      if(lateral>k.w+1.5+r)continue
      const pos=phase(a,k)/step,u=pos+32*Math.round((y-pos*roof/128)/77.5)
      const t=128+pos
      if(y>roof-.15&&roofHole(k,d,t,r+.21)){
        if(t<slotStart||lateral>k.w-.36-r)return true
      }
      if(u<.32||u>=slotEnd)continue
      const h=elevation(k,u),dy=y-h
      if(y<4&&h>y+.26&&h<y+(cam?1.6:4.7)&&lateral<k.w+.15+r)return true
      if(dy>=-.22&&dy<7.8&&lateral>k.w-.72-r&&lateral<k.w+.07+r)return true
      if(cam&&lateral<k.w+r&&dy<0&&dy>-1.48)return true
    }
    if(y<10){
      for(let i=0;i<posts.length;i++){
        const [px,pz,w]=posts[i]
        if((x-px)**2+(z-pz)**2<(w+r)**2)return true
      }
    }
    if(y>309.7){
      // 池庭入口與出口僅開中軸，外環不能繞到閘門背面。
      if(d+r>59.45)return true
      if(d+r>courtRadius-.03&&d-r<outerRadius+.09){
        if(Math.abs(x)+r>bridgeHalf)return true
        if(z<exitZ+.5+r)return true
      }
      // 北橋封閘後的兩根石墩伸出外環，按背牆平面另擋，保留迴廊。
      if(z<exitZ&&z>exitZ-1.06-r&&Math.abs(x)<5.9+r)return true
      if(cam&&y+r>334&&d<33&&d>9)return true
    }
    return false
  }

  function layerAt(x,y,z,layer){
    if(layer==='cave'||Math.abs(y)>.3||!gate(x,z))return null
    const d=Math.hypot(x,z)
    if(layer==='surface'&&d>=76&&d<78)return 'tower'
    if(layer==='tower'&&d>79.5)return 'surface'
    return null
  }
  return {floor,blocked,layerAt}
}
