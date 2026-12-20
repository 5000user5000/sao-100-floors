// AI 協作，原版已由層主審閱。所有外部高度以腳底為準。每次解析保留所屬高度面。
import {shellBlocked} from './shell.mjs'
import {step,extent,size} from '../../terrain/height.mjs'

const gradient2=Math.tan(40*Math.PI/180)**2
const maxStep=.26
export const layers=new Set(['surface','cave','tower'])
export const tile=(x,z)=>Math.floor(x/128)+','+Math.floor(z/128)
export function collision(ctx,market){
  const {features,raw,worldEdge,player}=ctx
  const relief=features.get('relief')
  // 以實際三角面決定坡限，與角色速度及按鍵方向無關。
  function gentle(x,z){
    const X=(x+extent)/step,Z=(z+extent)/step,i=Math.floor(X),j=Math.floor(Z)
    const k=i+j*size,b=raw[k+1],c=raw[k+size]
    const a=raw[k+(X-i+Z-j<=1?0:size+1)]
    return (a-b)**2+(a-c)**2<=gradient2*(100*step)**2
  }
  const inside=(x,z,r=.38)=>x*x+z*z<=(worldEdge-r)**2
  function floor(x,z,y=player.y,layer=ctx.layer,exact=false){
    if(!inside(x,z,0)||!layers.has(layer))return NaN
    if(layer==='surface'){
      const h=exact?market.surface(x,z):market.ground(x,z)
      if(h!=null)return h
    }
    // 後置模組可覆蓋較早的地面。非地表層沒有原始地形退路。
    let h=null
    for(const f of features.values())if(f.floor)h=f.floor(x,z,y,layer)??h
    return h??(layer==='surface'?ctx.height(x,z):NaN)
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer==='surface'){
      if(ctx.stage<9&&features.has('skyline')&&shellBlocked(x,z,r))return true
      if(kind==='player'?market.canTraverse(x,z,r)===false:!market.cameraClear(x,y,z,r))return true
    }
    for(const f of features.values())if(f.blocked?.(x,y,z,r,layer,kind))return true
    return false
  }
  function cameraClear(x,y,z,r=.15,layer=ctx.layer,anchor=player.y){
    if(!Number.isFinite(y)||!inside(x,z,r))return false
    // 露天槽的鏡頭可跨過角色所在的高度面。中心保留完整碰撞半徑，
    // 近裁切四角分別查坡面、側牆、洞頂和岩石，不能用中心的層替代。
    const portal=features.get('caves')?.cameraLayer
    const at=portal?.(x,z,layer)
    if(at){
      if(!(floor(x,z,anchor,at)<=y-r)||blocked(x,y,z,r,at,'camera'))return false
      const d=r*.78
      for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
        const u=x+d*i,v=z+d*j,l=portal(u,v,layer)??layer
        if(!(floor(u,v,anchor,l)<=y-r)||blocked(u,y,v,0,l,'camera'))return false
      }
      return true
    }
    const h=floor(x,z,anchor,layer)
    if(!(h<=y-r)||blocked(x,y,z,r,layer,'camera'))return false
    if(layer==='surface'){
      // 補查近裁切面的四角，陡壁斜切鏡頭時中心一點無法擋住地形。
      const d=r*.78
      for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
        if(ctx.height(x+d*i,z+d*j)>y-r)return false
      }
    }
    return true
  }
  function valid(x,y,z,layer,r=.32){
    if(!Number.isFinite(y)||!inside(x,z)||!layers.has(layer))return false
    if(layer==='surface'&&y===ctx.height(x,z)&&!gentle(x,z))return false
    return !blocked(x,y,z,r,layer,'player')
  }
  function nextLayer(x,z,y,layer){
    for(const f of features.values()){
      const result=f.layerAt?.(x,y,z,layer)
      if(result!=null&&result!==layer)return result
    }
    return layer
  }
  function prepare(x,z){
    return inside(x,z)&&relief.prepare(x,z)&&relief.ready(x,z)
  }
  function ready(x,z){
    return relief.ready(x,z)
  }
  // 原控制器將一次步進分成 X 再 Z，下一個候選位置要使用上次成功的高度面。
  let layer,height,unready
  function begin(){
    layer=ctx.layer
    unready=false
    height=floor(player.x,player.z)
  }
  function canTraverse(x,z,r){
    if(!inside(x,z))return false
    if(!ready(x,z)){unready=true;return false}
    const next=nextLayer(x,z,height,layer),y=floor(x,z,height,next)
    if(!(Math.abs(y-height)<=maxStep)||!valid(x,y,z,next,r))return false
    height=y
    layer=next
    return true
  }
  function ground(x,z){return floor(x,z,height,layer)}
  const stepper={canTraverse,ground}
  return {floor,ready,prepare,valid,cameraClear,begin,stepper,get unready(){return unready},get layer(){return layer}}
}
