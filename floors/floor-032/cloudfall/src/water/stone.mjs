// AI 協作，原版已由層主審閱。濕岸節理、侵蝕岩脊與分群散石。
import {crags} from './crag.mjs'
import * as T from 'three'
export function stone(root,ctx,{queue,field,wall},uniforms,rnd){
  const bins=new Map(),lookup=(x,z)=>Math.floor(x/16)+512*Math.floor(z/16)
  const rock=new T.MeshStandardMaterial({roughness:.69,vertexColors:true})
  rock.onBeforeCompile=shader=>{
    shader.uniforms.grain=uniforms.grain
    shader.vertexShader='varying vec3 vStone;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vStone=position;
      #ifdef USE_INSTANCING
      vStone=(instanceMatrix*vec4(position,1.)).xyz;
      #endif
      #include <project_vertex>
    `)
    shader.fragmentShader='uniform sampler2D grain; varying vec3 vStone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 plane=vec2(vStone.x-.65*vStone.z,vStone.y+vStone.z*.42);
      vec3 weight=normalize(cross(dFdx(vStone),dFdy(vStone)));
      weight*=weight;
      vec4 veins=weight.x*texture2D(grain,vStone.yz*.15)+weight.y*texture2D(grain,vStone.xz*.15)+weight.z*texture2D(grain,vStone.xy*.15);
      vec4 split=weight.x*texture2D(grain,vStone.zy*.025)+weight.y*texture2D(grain,vStone.xz*.025)+weight.z*texture2D(grain,vStone.xy*.025);
      float layer=sin(vStone.y*1.27+.29*vStone.z+split.r*14.);
      diffuseColor.rgb*=.32+.5*veins.g+.73*split.r+.08*layer;
      float stain=texture2D(grain,vec2(plane.x*.018,plane.y*.003)).r;
      float seam=smoothstep(.023,.09,abs(split.g-.15)+.056*veins.b);
      diffuseColor.rgb*=(.57+.89*stain)*(.61+.39*seam);
      #ifndef USE_INSTANCING
      float weathered=smoothstep(64.,102.,vStone.y);
      vec3 fault=vec3(.046,.32,-.089);
      float line=fract(dot(fault,vStone)+.22*split.r+.24*veins.r);
      float crack=smoothstep(.01,.13,min(line,1.-line));
      float damp=(1.-smoothstep(2.,8.,abs(vStone.y-110.)+split.r*3.))
        *smoothstep(.30,.65,stain);
      float moss=smoothstep(.39,.68,split.r+.12*veins.r-.04)*smoothstep(.06,.68,weight.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.81,.97,.69),weathered*moss);
      diffuseColor.rgb*=1.-weathered*(.3*(1.-crack)+.34*damp);
      #endif
    `)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(wall.flatMap(p=>[p.x,p.bed-(p.lift?0:.009),p.z]),3))
  g.setAttribute('color',new T.Float32BufferAttribute(wall.flatMap(p=>p.bed<ctx.water.falls[0].points[0][1]+.8?[.072,.08,.077]:[.14,.132,.106]),3))
  g.computeVertexNormals()
  // 南端斜坡的共邊窄面受光過強時看似亮縫，混合相鄰岩面法線。
  const normals=g.getAttribute('normal'),average=new Map(),unit=new T.Vector3()
  wall.forEach((p,i)=>{
    if(!average.has(p))average.set(p,new T.Vector3())
    average.get(p).add(unit.fromBufferAttribute(normals,i))
  })
  for(const v of average.values())v.normalize()
  wall.forEach((p,i)=>{
    unit.fromBufferAttribute(normals,i).lerp(average.get(p),.74).normalize()
    normals.setXYZ(i,unit.x,unit.y,unit.z)
  })
  const ridge=new T.Mesh(g,rock)
  ridge.name='瀑口西岸岩脊';ridge.receiveShadow=true;root.add(ridge)
  const crag=crags(root,ctx,rock,ctx.rng(320310))
  const batches=new Map()
  const blockedByRoad=(x,z)=>!!(ctx.land(x,z)&(32|64))
  function put(x,z,r,y){
    if(blockedByRoad(x,z)||ctx.land(x+r,z)&64||ctx.land(x-r,z)&64||ctx.land(x,z+r)&64||ctx.land(x,z-r)&64)return
    const h=ctx.height(x,z)
    if(!Number.isFinite(h)||h>y+r*.8||h<y-r*1.44)return
    const k=Math.floor(x/384)+32*Math.floor(z/384)
    if(!batches.has(k))batches.set(k,[])
    const stone={x,z,r,h,tall:r*(.41+.46*rnd()),yaw:rnd()*6.28,shade:.58+.74*rnd()}
    batches.get(k).push(stone)
    if(stone.tall<.19)return
    for(let i=Math.floor((x-r-1)/16);i<=Math.floor((x+r+1)/16);i++)
      for(let j=Math.floor((z-r-1)/16);j<=Math.floor((z+r+1)/16);j++){
        const key=i+j*512
        if(!bins.has(key))bins.set(key,[])
        bins.get(key).push(stone)
      }
  }
  for(const key of queue){
    const p=field.get(key)
    if(p.lift||p.y-p.bed>1.64||rnd()>.31)continue
    const r=.58+3.65*rnd()**2
    put(p.x,p.z,r,p.y)
    for(let i=0;i<8;i++){
      const a=rnd()*6.28,d=r*(.5+rnd()*2)
      put(p.x+d*Math.cos(a),p.z+d*Math.sin(a),r*(.08+.65*rnd()**2),p.y)
    }
  }
  const shapes=[]
  for(let j=0;j<4;j++){
    const shape=new T.IcosahedronGeometry(1,1)
    const p=shape.attributes.position,color=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=.92+.082*Math.sin(3*x+4*z-1.51*y+j)
      const h=Math.min(y,.68+.15*x-.05*z)+.14*y
      p.setXYZ(i,x*s,h,z*s*(.68+.08*j))
      const t=(.44+Math.max(0,h)*.72)*(.9+.23*Math.cos(5*z+j))
      color.push(.118*t,.124*t,.113*t)
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(color,3))
    shape.computeVertexNormals()
    shapes.push(shape)
  }
  const patches=[],dummy=new T.Object3D(),color=new T.Color()
  let total=0
  for(const [k,list] of batches){
    const mesh=new T.InstancedMesh(shapes[Math.abs(k)%4],rock,list.length)
    for(const [i,{x,z,r,h,tall,yaw,shade}] of list.entries()){
      dummy.scale.set(r,tall,r)
      dummy.position.set(x,h,z)
      dummy.rotation.set(.21*Math.sin(x),yaw,.19*Math.sin(z))
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
      mesh.setColorAt(i,color.setRGB(shade,shade,shade))
    }
    total+=list.length
    mesh.name='河蝕礫岸 '+k;mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    patches.push(mesh);root.add(mesh)
  }
  function blocked(x,y,z,r,kind){
    const bin=bins.get(lookup(x,z))
    if(crag(x,y,z,r,kind))return true
    if(!bin)return false
    return bin.some(b=>y-(kind==='camera'?r:0)<b.h+b.tall&&y+r+(kind==='player'?1.7:0)>b.h-b.r&&
      (x-b.x)**2+(z-b.z)**2<(r+.87*b.r)**2)
  }
  return {total,blocked,update(eye){
    for(const m of patches)m.visible=eye.distanceTo(m.boundingSphere.center)<m.boundingSphere.radius+480
  }}
}
