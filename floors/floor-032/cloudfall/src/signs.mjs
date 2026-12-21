// 第 032 層 · M10.4 山路導引。AI 協作，尚原版已由層主審閱。
import {survey,protection} from './signs/route.mjs'
import {workshop} from './signs/workshop.mjs'

export function install(ctx){
  const zone=protection(ctx.atlas)
  const {points,missing}=survey(ctx,zone)
  const {update,dispose,stats}=workshop(ctx,points)
  const kinds={},cells=new Map(),cell=x=>Math.floor(x/16)
  for(const p of points){
    kinds[p.kind]=(kinds[p.kind]??0)+1
    for(let i=cell(p.x-3);i<=cell(p.x+3);i++)for(let j=cell(p.z-3);j<=cell(p.z+3);j++){
      const k=i+j*512
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(p)
    }
  }
  function occupied(x,z,r=0){
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const group=cells.get(i+j*512)
      if(group)for(const p of group)if((x-p.x)**2+(z-p.z)**2<(r+p.radius)**2)return true
    }
    return false
  }
  function blocked(x,y,z,r,layer,kind){
    if(layer!=='surface')return false
    const group=cells.get(cell(x)+cell(z)*512)
    if(!group)return false
    const camera=kind==='camera',top=y+(camera?r:1.74),base=y-(camera?r:0)
    for(const p of group){
      if(top<p.y-.12||base>p.y+(p.top??(p.niche?1.8:1.04)))continue
      const u=x-p.x,v=z-p.z
      const along=Math.abs(p.dx*u+p.dz*v),across=Math.abs(p.dx*v-p.dz*u)
      if(p.kind==='seat'){
        if(along<1.44+r&&across<(p.niche?.86:.34)+r)return true
      }else if((u*u+v*v<(r+.26)**2)||
        (p.kind!=='lamp'&&top>p.y+(p.kind==='guide'?1.27:p.kind==='border'?1.38:p.deck?1.43:.64)&&
          base<p.y+p.top-.49&&along<.165+r&&across<p.radius-.08+r))return true
    }
    return false
  }
  return {zone,occupied,blocked,update,dispose,points:ctx.test?points:undefined,missing,
    stats:()=>({...kinds,...stats(),missing:missing.length})}
}
