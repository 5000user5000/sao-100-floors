// AI 協作，原版已由層主審閱。公設中距、宅院近距可卸載。避免分區卸載影響碰撞。
import * as T from 'three'
import {batch,surfaces} from '../city/batch.mjs'
import {plan} from './plots.mjs'
import {build,names,rotor} from './plaza.mjs'
import {privateSite} from './detail.mjs'
export function install(ctx){
  const {plots,pads,blocks,skipped,occupied,floor,blocked}=plan(ctx)
  const shared=surfaces(ctx,names),group=new T.Group(),cells=new Map()
  // 公設用水沿用街屋 PBR 管線，將窗格分支替換成按世界座標流動的水紋。
  const clock={value:0},compile=shared.mat.onBeforeCompile
  shared.mat.onBeforeCompile=shader=>{
    compile(shader)
    shader.uniforms.waterTime=clock
    shader.vertexShader='varying vec3 streamPos;\n'+shader.vertexShader.replace('wall=finish;','wall=finish;streamPos=position;')
    shader.fragmentShader='uniform float waterTime;varying vec3 streamPos;\n'+shader.fragmentShader.replace(/float crossbar=[^}]+/, `
      vec2 st=streamPos.xz*.37+streamPos.y*vec2(.1,.48);
      float ripple=texture2D(grain,st+vec2(-.29,.1)*waterTime).r;
      float glint=texture2D(grain,st*.8+vec2(.13,.12)*waterTime).g;
      relief=.056*ripple+.095*glint;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.93,.87),.65*smoothstep(.72,.91,ripple*.62+glint*.4));
      fade=.78+.44*glint;
    `)
  }
  group.name='山城生活';ctx.scene.add(group)
  for(const p of plots){
    const step=p.public?96:44,i=Math.floor(p.x/step),j=Math.floor(p.z/step)
    const key=step+':'+i+','+j
    if(!cells.has(key))cells.set(key,{x:(i+.5)*step,y:p.y,z:(j+.5)*step,range:p.public?281:76,items:[]})
    cells.get(key).items.push(p)
  }
  const wheel=plots.find(p=>p.id==='wheel')
  let blades,active=0,triangles=0
  if(wheel){
    const g=batch();rotor(g)
    blades=g.mesh(shared.mat,'汲水葉輪')
    blades.position.set(wheel.x+wheel.dz,wheel.y+3.54,wheel.z-wheel.dx)
    blades.rotation.order='YXZ';blades.rotation.y=Math.atan2(wheel.dx,wheel.dz)
    group.add(blades)
  }
  const last=new T.Vector3(1e5,0,0)
  function update({t,eye,force}){
    clock.value=t
    if(blades){
      blades.visible=eye.distanceToSquared(blades.position)<240**2
      blades.rotation.z=-t*.43
    }
    if(!force&&last.distanceToSquared(eye)<6)return
    last.copy(eye);active=0;triangles=0
    for(const c of cells.values()){
      if(eye.distanceToSquared(c)<(c.range+(c.mesh?23:0))**2){
        if(!c.mounted){
          const g=batch()
          for(const p of c.items)(p.public?build:privateSite)(ctx,g,p)
          c.mesh=g.mesh(shared.mat,c.range>100?'街心公設':'庭院與簷廊')
          if(c.mesh)group.add(c.mesh)
          c.mounted=true
        }
        active++;triangles+=(c.mesh?.geometry.index.count||0)/3
      }else if(c.mounted){
        if(c.mesh){group.remove(c.mesh);c.mesh.geometry.dispose();c.mesh=null}
        c.mounted=false
      }
    }
  }
  function dispose(){
    for(const obj of group.children)obj.geometry.dispose()
    group.removeFromParent();shared.dispose()
  }
  const sites=plots.filter(p=>p.public)
  const stats=()=>({windowBoxes:plots.reduce((n,p)=>n+(p.boxes?.length||0),0),flags:plots.filter(p=>p.kind==='flags').length,sites:sites.length,pads:pads.length,yards:plots.filter(p=>p.yard).length,fronts:plots.filter(p=>p.kind==='front').length,skipped,active,triangles})
  return {sites,plots,blocks,occupied,floor,blocked,update,dispose,stats}
}
