// AI 協作，原版已由層主審閱。灰泥縫、劈石倒角、鐵釘、刨木與車轍以公尺排版。
// 一種材質共用近中遠批次。高差漸層為收邊暗部，照明沿用全圖日照。
import * as T from 'three'
import {noise} from '../relief/surface.mjs'
export const SLAB=0,BOARD=1,DUST=2,WALL=3,WOOD=4,IRON=5,ROCK=6,EARTH=7,SETTS=8
function finish(tex){
  const m=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,roughness:.88})
  m.onBeforeCompile=s=>{
    s.uniforms.roadNoise={value:tex}
    s.vertexShader='attribute vec3 road; varying vec3 pave;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pave=road;')
    s.fragmentShader='varying vec3 pave; uniform sampler2D roadNoise;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=pave.xy;
      vec4 grain=texture2D(roadNoise,st*.34);
      vec4 cloud=texture2D(roadNoise,st*.056);
      vec4 scratch=texture2D(roadNoise,st*vec2(.47,.036));
      float distant=smoothstep(30.,180.,length(vViewPosition));
      float wear=.57+grain.g*.43+cloud.r*.56;
      float rough=.017*grain.g+.002*grain.a;
      vec3 dye=vec3(1.);
      if(pave.z<.5||abs(pave.z-3.)<.5||pave.z>7.5){
        bool wall=pave.z>2.;
        vec2 unit=pave.z>7.5?vec2(.48,.29):wall?vec2(1.38,.63):vec2(1.04,.57);
        vec2 p=(st+.047*(grain.rg-.5)+.012*(grain.ba-.5))/unit;
        p.x+=mod(floor(p.y),2.)*.5;
        vec2 edge=(.5-abs(fract(p)-.5))*unit;
        float cut=min(edge.x,edge.y)-.15*max(0.,.11-edge.x-edge.y);
        vec3 tile=texture2D(roadNoise,(floor(p)+.5)/512.,-8.).rgb;
        float lip=smoothstep(.008,.032,cut);
        float ridge=smoothstep(.024,.058,cut);
        wear*=mix((.32+.92*lip-.26*ridge)*(.79+tile.b*.44),1.,distant);
        rough+=mix(.058*lip-.036*ridge,.08,distant);
        dye+=vec3(.15,-.04,-.14)*(tile.g-.5);
        dye*=mix(vec3(.54,.65,.43),vec3(1.),smoothstep(.08,.33,cloud.r+.1*lip));
      } else if(pave.z>6.5){
        // 彎道及岔路口的壓實土，含碎礫和斑駁土色，不在交會中央切斷車轍。
        wear*=.68+.32*grain.a+.49*grain.b;
        dye*=mix(vec3(.72,.75,.55),vec3(1.),smoothstep(.13,.48,cloud.r));
        float gravel=smoothstep(.62,.78,grain.g)*smoothstep(.55,.9,grain.r);
        wear-=.24*gravel;
        rough+=.022*gravel;
      } else if(abs(pave.z-2.)<.5){
        float rut=abs(abs(st.x+.09*(cloud.r-.5))-.93);
        float border=smoothstep(1.96,3.52,abs(st.x)+.75*(grain.r-.4)+.84*(cloud.r-.5));
        dye=mix(vec3(1.),vec3(.5,.68,.38),border);
        wear*=.7+.32*grain.a+.5*grain.b-.17*(1.-smoothstep(.04,.16,rut));
        rough+=grain.a*.003;
      } else if(pave.z<1.5||abs(pave.z-4.)<.5){
        float timber=1.-smoothstep(.49,.77,scratch.b);
        wear*=.45+.75*scratch.r+.34*scratch.g+.16*timber;
        if(pave.z<1.5){
          float plank=st.y+.005*grain.b,idx=floor(plank/.278);
          vec2 f=abs(fract(vec2(st.x/3.4+mod(idx,3.)*.33,plank/.278))-.5);
          float gap=min((.5-f.x)*3.4,(.5-f.y)*.278);
          float lip=smoothstep(.003,.013,gap);
          float bolt=smoothstep(.009,.021,length((f-vec2(.474,.195))*vec2(3.4,.278)));
          wear*=mix((.28+lip-.25*smoothstep(.011,.025,gap))*(.8+.4*fract(idx*.736))*(.27+.73*bolt),1.,distant);
          rough+=.025*lip;
        }
      } else wear*=.76+.51*grain.b;
      diffuseColor.rgb*=dye*wear;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
      vec3 rx=cross(sy,normal), ry=cross(normal,sx);
      float det=dot(sx,rx);
      vec3 slope=sign(det)*(dFdx(rough)*rx+dFdy(rough)*ry);
      normal=normalize((abs(det)+.00000001)*normal-.32*(1.-distant)*slope);
    `)
  }
  return m
}
const colors=new Map()
function rgb(c){
  if(!colors.has(c))colors.set(c,new T.Color(c).toArray())
  return colors.get(c)
}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
export function yard(ctx){
  const tex=noise(ctx.rng(320407)),mat=finish(tex),root=new T.Group(),groups=new Map(),parts=[]
  root.name='橋梁與路網'
  let triangles=0,visible=0
  function batch(x,z,lod){
    const step=[448,240,96][lod],id=lod*65536+Math.floor(x/step)*128+Math.floor(z/step)
    if(!groups.has(id))groups.set(id,{lod,pos:[],col:[],uv:[],index:[]})
    return groups.get(id)
  }
  // 只暫存固定長度批次，避免全圖裝飾共用龐大 JS 陣列。
  function upload(g){
    if(!g.index.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3))
    geo.setAttribute('color',new T.Uint8BufferAttribute(g.col,3,true))
    geo.setAttribute('road',new T.Float32BufferAttribute(g.uv,3))
    geo.setIndex(g.index)
    triangles+=g.index.length/3
    const obj=new T.Mesh(geo,mat)
    geo.computeBoundingSphere()
    obj.name=['路基及受力結構','護欄與梁架','石緣與鐵件'][g.lod]
    obj.receiveShadow=true;obj.castShadow=true
    root.add(obj)
    parts.push({obj,lod:g.lod,sphere:geo.boundingSphere})
    for(const a of ['pos','col','uv','index'])g[a]=[]
  }
  function face(a,b,c,d,color,type=ROCK,lod=0,u=0,v=0,w=distance(a,b),h=distance(a,d),dark=1){
    const g=batch(a[0],a[2],lod),i=g.pos.length/3,[r,j,k]=rgb(color)
    g.pos.push(...a,...b,...c,...d)
    for(let q=0;q<4;q++){
      const t=q>=2?255*dark:255
      g.col.push(r*t,j*t,k*t)
    }
    g.uv.push(u,v,type,u+w,v,type,u+w,v+h,type,u,v+h,type)
    g.index.push(i,i+1,i+2,i,i+2,i+3)
    if(i>=54000)upload(g)
  }
  // 共用路口採同一平面投影，三角網內不重設磚縫。
  function triangle(a,b,c,color,type,uv){
    const g=batch(a[0],a[2],0),i=g.pos.length/3,[r,s,t]=rgb(color)
    for(const p of [a,b,c]){
      g.pos.push(...p)
      g.col.push(r*255,s*255,t*255)
      g.uv.push(...uv(p),type)
    }
    g.index.push(i,i+1,i+2)
    if(i>=54000)upload(g)
  }
  function beam(a,b,size,color,type=WOOD,lod=1,depth=size,register){
    const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const u=new T.Vector3(0,1,0)
    if(Math.abs(dir.y)>.999)u.set(1,0,0)
    u.cross(dir).normalize().multiplyScalar(.5*size)
    const v=new T.Vector3().crossVectors(dir,u).normalize().multiplyScalar(.5*depth)
    const corners=p=>[-1,1,1,-1].map((s,i)=>new T.Vector3().fromArray(p).addScaledVector(u,s).addScaledVector(v,i<2?-1:1).toArray())
    const q=corners(a),r=corners(b)
    for(let i=0;i<4;i++){const n=(i+1)%4;face(q[i],q[n],r[n],r[i],color,type,lod)}
    register?.(q,r)
    face(...r,color,type,lod);face(...q.reverse(),color,type,lod)
  }
  function mount(){
    for(const g of groups.values())upload(g)
    groups.clear()
    ctx.scene.add(root)
  }
  function update({eye}){
    visible=0
    for(const {obj,lod,sphere} of parts){
      const d=eye.distanceTo(sphere.center)-sphere.radius
      obj.visible=lod===0||d<(lod===1?490:103)
      obj.castShadow=d<70
      if(obj.visible)visible++
    }
  }
  function dispose(){root.removeFromParent();for(const p of parts)p.obj.geometry.dispose();mat.dispose();tex.dispose()}
  return {face,beam,triangle,mount,dispose,update,metrics:()=>({batches:parts.length,visible,triangles})}
}
