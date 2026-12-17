// AI 協作，原版已由層主審閱。弧面依天瀑控制點，碎簾沿側風與不同拋距偏移。
import {crestShader} from './crest.mjs'
import * as T from 'three'
export function plunge(root,{points},lipZ,uniforms,rnd){
  const [X,top,Z]=points[0],[x,base,z]=points.at(-1)
  const path=new T.CatmullRomCurve3(points.map(([a,b,c])=>new T.Vector3(a,b,c)))
  const pos=[],attr=[],ix=[]
  function ribbon(center,width,lead,primary=false){
    const across=primary?56:6,along=80,seed=rnd()*60
    const start=pos.length/3,twist=(rnd()-.5)*4.6
    for(let j=0;j<=along;j++){
      const f=j/along,point=path.getPoint(f)
      const drop=top-point.y,dist=Math.sqrt(drop/(top-base))
      const spread=dist*(1+.06*Math.sin(seed+dist*14))
      for(let i=0;i<=across;i++){
        const t=i/across-.5
        const u=center+width*t
        const r=spread*(1.9*Math.sin(.56*u+dist*9)+.7*Math.cos(1.7*u+dist*21))
        const dx=u*(1+.13*spread)+twist*dist*dist+.48*r
        const dy=j===0?0:r*.32-dist**8*2.7
        pos.push(X+dx,point.y+dy,point.z+lead*spread+r+(lipZ-Z-.16)*Math.exp(-f*36))
        attr.push(t*2,primary?1:0,seed+u,Math.sqrt(drop+4.6)-2.145)
        if(i&&j){
          const d=start+j*(across+1)+i
          ix.push(d-across-2,d-1,d,d-across-2,d,d-across-1)
        }
      }
    }
  }
  ribbon(2.7,66.2,0,true)
  for(let i=0;i<23;i++)ribbon((i+.4*rnd())*2.68-29,2.1+4.6*rnd(),(i%3===0?-1:1)*(2.8+9*rnd()))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('ribbon',new T.Float32BufferAttribute(attr,4))
  g.setIndex(ix)
  const curtain=new T.Mesh(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      attribute vec4 ribbon;
      varying vec4 uvw;
      varying vec3 p;
      uniform float time;
      void main(){
        uvw=ribbon;p=position;
        float t=uvw.w*.076;
        p.x+=.8*t*sin(uvw.z*.35+3.*uvw.w-time*2.7);
        p.z+=.53*t*cos(uvw.z*.52+3.*uvw.w-time*2.5);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float time,density;
      uniform vec3 haze;
      varying vec4 uvw;
      varying vec3 p;
      ${crestShader}
      void main(){
        float d=length(p-cameraPosition);
        float u=uvw.z,w=uvw.w,mainFlow=uvw.y;
        float phase=w-time*2.22;
        vec4 n=texture2D(grain,vec2(u*.029,phase*.12));
        vec4 v=texture2D(grain,vec2(u*.073,phase*.39)+.041*n.r);
        vec4 a=texture2D(grain,vec2(u*.016,w*.025-time*.016));
        float mass=(.47*n.r+.22*v.g+.31*a.r);
        float foam=smoothstep(.23,.83,mass+.16*smoothstep(0.,12.,w));
        vec3 silk=mix(vec3(.052,.245,.253),vec3(.96,1.32,1.43),foam);
        silk*=.6+.35*a.r+.47*v.b;
        silk=mix(vec3(.027,.157,.165),silk,smoothstep(0.,1.2,w+.5*n.r));

        float edge=1.-smoothstep(mix(.15,.80,mainFlow),1.,abs(uvw.x));
        float opacity=mix(.61*smoothstep(.21,.65,mass),.22+.59*smoothstep(.20,.63,mass),mainFlow);
        float broken=mix(1.,smoothstep(.19,.48,mass+.11*a.g),smoothstep(1.,8.,w));
        opacity*=edge*broken;
        opacity*=1.-smoothstep(.48,.83,abs(uvw.x))*smoothstep(.65,4.,w)*.36;
        silk*=.61+.44*smoothstep(.27,.67,a.r)+.26*n.b;
        silk=crestWater(silk,p);
        // 遠方的泡沫在單一像素內混合，保留受光水氣的亮度與完整輪廓。
        float farMist=smoothstep(680.,2200.,d);
        silk=mix(silk,vec3(1.64,1.84,1.86)*(.89+.24*a.r),farMist*.84);
        silk=mix(silk,haze,1.-exp(-pow(density*d*(1.-.22*farMist),2.)));
        opacity=mix(opacity,max(opacity,.91*edge),farMist*mainFlow);
        float head=1.-smoothstep(3.,21.,p.z-lip.z);
        opacity=mix(opacity,max(opacity,.96),head*mainFlow);
        opacity=mix(mainFlow,opacity,smoothstep(.03,.61,w));
        gl_FragColor=vec4(silk,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  curtain.name='天瀑 · 飛流';curtain.renderOrder=2;root.add(curtain)

  // 水霧使用朝向相機的散射薄雲，水滴按重力作彈道飛行。
  const clouds=new T.InstancedBufferGeometry()
  clouds.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  clouds.setIndex([0,1,2,0,2,3])
  const jets=[],motion=[]
  for(let i=0;i<1050;i++){
    const vapor=i<150
    jets.push(x+(rnd()-.5)*69,base-.6,z+(rnd()-.5)*16,vapor?6+21*rnd():.023+.118*rnd())
    motion.push((rnd()-.65)*13,5+rnd()*13,(rnd()-.24)*16,rnd())
  }
  clouds.instanceCount=jets.length/4
  clouds.setAttribute('jet',new T.InstancedBufferAttribute(new Float32Array(jets),4))
  clouds.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(motion),4))
  clouds.boundingSphere=new T.Sphere(new T.Vector3(x,base,z),115)
  const spray=new T.Mesh(clouds,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 jet,motion;
      uniform float time;
      varying vec4 cloud;
      varying vec3 p;
      void main(){
        float mist=step(1.,jet.w);
        float life=mix(motion.y/4.905,3.+motion.w*3.,mist);
        float t=fract(motion.w+time/life);
        float age=t*life;
        p=jet.xyz+age*motion.xyz*mix(1.,.37,mist);
        p.y-=4.905*age*age*(1.-mist);
        float size=jet.w*mix(1.,.4+t,mist);
        vec4 eye=viewMatrix*vec4(p,1.);
        vec2 spread=position.xy*size*vec2(1.,mix(2.,.82,mist));
        eye.xy+=spread;
        p+=vec3(spread,0.)*mat3(viewMatrix);
        gl_Position=projectionMatrix*eye;
        cloud=vec4(position.xy,t,mist);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform vec3 sunlight;
      uniform float time,density;
      uniform vec3 haze;
      varying vec4 cloud;
      varying vec3 p;
      void main(){
        float r=dot(cloud.xy,cloud.xy);
        if(r>=1.)discard;
        float n=texture2D(grain,.25*cloud.xy+.015*p.xy-.026*time).r;
        // 水滴只在相對背陽約 40–42 度的視線出現散色。
        float theta=dot(normalize(cameraPosition-p),sunlight);
        vec3 separation=(theta-vec3(.743,.755,.768))/.0105;
        vec3 spectrum=exp(-separation*separation);
        float band=max(spectrum.x,max(spectrum.y,spectrum.z))*cloud.w;
        vec3 color=vec3(.79,.94,1.06)*(1.-.59*band)+.79*spectrum*cloud.w;
        color=mix(color,haze,1.-exp(-pow(length(cameraPosition-p)*density,2.)));
        float alpha=(1.-r)*sin(cloud.z*3.14159)*mix(.92,.39*n*(1.-r),cloud.w);
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  spray.name='天瀑 · 虹霧與濺沫';spray.renderOrder=3
  root.add(spray)
  return {curtain,spray}
}
