// AI 協作，原版已由層主審閱。外周由同一批裁切邊界建立，岩床下的連續鋼桁環。
import * as T from 'three'
import {radius} from '../../terrain/height.mjs'

export function closure(root,edge,uniforms){
  const verts=[],ix=[],shades=[]
  const paint=new T.Color()
  const beds=[[0,0,0x80806b],[.12,.34,0x847b67],[.29,.2,0x697270],
    [.67,.91,0x495051],[.85,.76,0x645e57],[1,0,0x303536]]
  const segments=2048
  // Use a common loop at the iron collar even though the rock edge has
  // irregular sample spacing. The final zipper uses every vertex of both loops.
  for(let i=0;i<edge.length;i++){
    const [x,y,z]=edge[i],a=Math.atan2(z,x)
    const j=i*beds.length,k=((i+1)%edge.length)*beds.length
    const flutes=9+3.7*Math.sin(276*a)+1.5*Math.sin(991*a)+3.2*Math.sin(76*a+Math.sin(121*a))
    for(let n=0;n<beds.length;n++){
      const [t,cut,tint]=beds[n]
      const offset=cut*(flutes+1.13*Math.sin(143*a+n))
      const r=1-offset/radius
      verts.push(x*r,y-(y+202)*t,z*r)
      if(n)ix.push(j+n-1,k+n-1,j+n,k+n-1,k+n,j+n)
      paint.set(tint).multiplyScalar(1.06-offset*.029)
      shades.push(paint.r,paint.g,paint.b)
    }
  }
  const begin=verts.length/3
  for(let i=0;i<segments;i++){
    const a=i*2*Math.PI/segments-Math.PI
    verts.push(radius*Math.cos(a),-205,radius*Math.sin(a))
    shades.push(.044,.052,.063)
  }
  const top=i=>(i%edge.length+1)*beds.length-1,bottom=i=>begin+i%segments
  const angle=i=>Math.atan2(edge[i%edge.length][2],edge[i%edge.length][0])+(i>=edge.length?Math.PI*2:0)
  for(let i=0,j=0;i<edge.length||j<segments;){
    if(j===segments||i<edge.length&&angle(i+1)<(j+1)*2*Math.PI/segments-Math.PI){
      ix.push(top(i),top(i+1),bottom(j));i++
    }else{ix.push(top(i),bottom(j+1),bottom(j));j++}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  g.setIndex(ix);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.95})
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.vertexShader='varying vec3 edgePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nedgePoint=position;')
    s.fragmentShader='varying vec3 edgePoint;uniform sampler2D mineral;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float longitude=atan(edgePoint.z,edgePoint.x)*.159154943;
      vec2 st=vec2(longitude*157.,edgePoint.y*.008);
      vec4 plate=texture2D(mineral,st);
      vec4 chip=texture2D(mineral,st*vec2(5.,8.)+plate.r*.36);
      float fault=texture2D(mineral,st*vec2(.54,4.7)+vec2(.01,.1)*plate.r).g;
      float joint=texture2D(mineral,st*vec2(2.,.73)+vec2(.024,.008)*chip.r).g;
      diffuseColor.rgb*=(.49+.79*plate.r+.63*chip.g+.59*(plate.g-.5))
        *(.42+.58*smoothstep(.12,.48,fault))*(.31+.69*smoothstep(.13,.48,joint));
    `)
  }
  const wall=new T.Mesh(g,mat)
  wall.name='玄岩層';root.add(wall)
  // Compound section. All annuli share exactly the same angular resolution.
  const p=[],colors=[],indices=[]
  const profile=[[3450,-205,0x485055],[3450,-211,0xb19b6e],[3446,-217,0x384143],
    [3446,-221,0x74634c],[3433,-228,0x252e32],[3421,-231,0x47585b],
    [3415,-254,0x252f36],[3415,-267,0x947049],[3428,-274,0x697170],
    [3428,-281,0x463e34],[3411,-285,0x2a3135],[3360,-314,0x827761],
    [3332,-316,0x354348],[3300,-332,0x1c292d],[3140,-351,0x887657],
    [2960,-370,0x34404b],[1900,-402,0x1f2c32]]
  for(let j=0;j<profile.length;j++){
    const [r,y,c]=profile[j]
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments-Math.PI,k=j*segments+i,l=j*segments+(i+1)%segments
      p.push(r*Math.cos(a),y,r*Math.sin(a))
      paint.set(c).multiplyScalar(i%8===0?.65:1)
      colors.push(paint.r,paint.g,paint.b)
      if(j)indices.push(k-segments,l-segments,k,l-segments,l,k)
    }
  }
  const centre=p.length/3
  p.push(0,-424,0);colors.push(.01,.016,.021)
  for(let i=0;i<segments;i++)indices.push(centre-segments+i,centre-segments+(i+1)%segments,centre)
  const base=new T.BufferGeometry()
  base.setAttribute('position',new T.Float32BufferAttribute(p,3))
  base.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  base.setIndex(indices);base.computeVertexNormals()
  const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.43,roughness:.57})
  const ring=new T.Mesh(base,steel)
  ring.name='承重環';root.add(ring)
  // Tapered bearing piers with diagonal braces and brass clamp bands.
  const piers=192,beam=new T.BoxGeometry(),ribPaint=new T.MeshStandardMaterial({metalness:.36,roughness:.64})
  const truss=new T.InstancedMesh(beam,ribPaint,piers*6)
  let cursor=0
  function strut(a,r,y,x,w,h,d,tilt,tint){
    const axis=new T.Matrix4().makeRotationY(-a)
    const m=new T.Matrix4().makeRotationX(tilt).scale(new T.Vector3(d,h,w))
    m.setPosition(r,y,x).premultiply(axis)
    truss.setMatrixAt(cursor,m);truss.setColorAt(cursor++,paint.set(tint))
  }
  for(let i=0;i<piers;i++){
    const a=i*Math.PI*2/piers
    strut(a,radius-38,-251,0,13,64,19,0,0x657174)
    strut(a,radius-31,-251,0,5,59,10,0,0x997746)
    for(const sign of [-1,1]){
      strut(a,radius-36,-250,sign*27,7,73,14,.84*sign,0x667072)
      strut(a,radius-35,-250+sign*19,0,17,5,23,0,0xb39d75)
    }
  }
  truss.name='翼撐與鉚箍';root.add(truss)
  return ()=>{for(const m of [wall,ring,truss]){root.remove(m);m.geometry.dispose();m.material.dispose();m.dispose?.()}}
}
