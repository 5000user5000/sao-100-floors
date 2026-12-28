// North wall spring. ai_assisted: true, human_reviewed: false
// Rock faces share the ravine batches. All the moving water uses one mesh.
import {randomStream} from '../render/ravine.js';

export function buildFalls({THREE:T,group,noiseTex,material},{mass,tri,select,height}){
  const rand=randomStream(490408), pos=[], flow=[], indices=[];
  const rock=[[0,1,.52],[.32,.92,.69],[.81,.91,.95],[.98,.7,1.16]];
  select(400,-90);

  // Each ledge intersects the slope at its back. Its lip stops just behind
  // the falling sheets, leaving a shadowed recess underneath.
  function ledge(cx,y,front,back,w){
    let prev;
    for(let i=0;i<=12;i++){
      const x=cx+w*(i/6-1),z=front-rand()*(.9+1.45*Math.abs(i/6-1)), top=y-.23-rand()*.16;
      const next=[[x,height(x,z)-3,z-.9],[x,top-2.3,z-1.32],[x,top-.68,z],
        [x,top,z+.16],[x,top,back]];
      if(prev) for(let j=0;j<4;j++){
        const c=[0x394049,0x292f3b,0x777674,0x3a6967][j];
        tri(prev[j],next[j],next[j+1],c,.85+rand()*.3);
        tri(prev[j],next[j+1],prev[j+1],c,.86+rand()*.31);
      }
      prev=next;
    }
  }
  ledge(396,82,-102,-119,11);
  ledge(400,54,-85,-104,14);
  ledge(400,30.6,-76.7,-86,10);

  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const x=400+side*(17+rand()*17), z=-90-i*5.6;
      const width=5+rand()*6, h=13+rand()*27;
      mass(x,height(x,z)-17,z,width,h+17,width*.91,rock,
        i%2?0x586171:0x615d67,0x718443,8,-side*.16);
    }
    for(const [cx,y,z,w] of [[396,82,-108,8],[400,54,-92,11],[400,30.6,-81.3,8.4]]){
      for(let i=0;i<5;i++){
        const x=cx+side*(w+rand()*2.6), zz=z+rand()*1.5;
        mass(x,y-11,zz,2.6+rand()*2,12+rand()*6,3.45,rock,
          0x53565c,0x7a9141,7,.21*side);
      }
    }
    for(let i=0;i<6;i++){
      const x=400+side*(3.9+i), z=-78.1-rand()*.24;
      mass(x,25.7,z,1.48,5.2+rand(),1.6,rock,0x4d545e,0x6d823c);
    }
  }

  // Per-vertex values: across (-1..1), travel time (0..1), water kind,
  // seed. Smaller strips reuse the same animated material as the main falls.
  function strip(kind,rows,point,seed=rand()){
    for(let j=0;j<=rows;j++){
      const t=j/rows, i=pos.length/3;
      for(const s of [-1,1]){
        pos.push(...point(s,t));
        flow.push(s,t,kind,seed);
      }
      if(j) indices.push(i-2,i-1,i,i,i-1,i+1);
    }
  }
  function pool(cx,y,z0,z1,w){
    strip(1,8,(s,t)=>[cx+s*w*(1-.12*Math.sin(t*6)),y,z0+(z1-z0)*t]);
  }
  pool(396,82,-119,-101.74,6);
  pool(400,54,-104,-84.73,10);
  pool(400,30.6,-86,-76.4,8.2);
  function drop(x,y,z,bottom,run,w,drift){
    const height=y-bottom;
    // Constant horizontal launch velocity and gravity give a parabolic profile.
    const sheet=(offset,width,dz,seed)=>strip(0,18,(s,t)=>[
      x+offset+drift*t+s*width*(1-.27*t+.30*t*t*t)+.11*Math.sin(8*t+seed*12)*t,
      y-height*t*t,z+run*t+dz*(.1+.9*t)
    ],seed);
    sheet(0,w,0,rand());
    for(let i=0;i<14;i++) sheet((rand()-.5)*w*2.46,.05+rand()*.27,.13+rand()*.67,rand());
    const cx=x+drift, impact=z+run;
    strip(2,8,(s,t)=>[cx+s*w*(1.55+.4*t),bottom+.07,impact-1+t*3.67]);
    for(let i=0;i<7;i++){
      const a=rand()*.9-.45,u=cx+(rand()-.5)*w*2.45,v=impact+rand()*1.1;
      const high=.8+rand()*1.9;
      strip(3,1,(s,t)=>[u+s*2.8,bottom+t*high,v+s*a+.4*t]);
    }
  }
  drop(396,82,-101.74,54,5,4.85,1.25);
  drop(397.8,54,-84.73,30.6,4.6,4,1);
  drop(405.1,54,-84.73,30.6,4.25,1.6,-.34);
  // Three shallow spillways separate at the lip and rejoin in the runoff
  // painted into the slope. Stagger the ends and feather them into the gravel.
  for(const side of [-1,0,1]){
    const span=side===0?11.8:10.65+side*.25;
    strip(4,26,(s,t)=>{
      const z=-76.4+span*t, creek=Math.max(0,(z+69)/24);
      const centre=400+Math.sin(8*creek)*creek*3;
      const split=side*(1.88+.31*Math.sin(7*t)-1.12*t*t);
      const width=(side===0?1.48:1.19)*(1-t*.53+.14*Math.sin(t*13+side));
      const x=centre+split+s*width+.27*Math.sin(t*14)*t;
      const y=height(x,z)+.27;
      return [x,y+Math.max(0,30.6-height(x,-76.4)-.27)*(1-t)**4,z];
    });
  }
  // Low viewing angles hide the pools. Let the spray blow over each rim.
  for(const [cx,y,z,w] of [[398,54,-84,9],[400,30.6,-76,6],[400,16.4,-68,3]]){
    for(let j=0;j<10;j++){
      const x=cx+(rand()-.5)*w*1.72, rise=1.5+rand()*2.7, offset=rand()*.9;
      strip(3,2,(s,t)=>[x+s*2.45,y-.74+t*rise+offset*1.65+.37*s,z+offset+.5*t]);
    }
  }

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const time={value:0};
  const water=new T.MeshLambertMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
  water.forceSinglePass=true;
  water.customProgramCacheKey=()=> '049-cascades-v1';
  water.onBeforeCompile=shader=>{
    shader.uniforms.fallsTime=time;
    shader.uniforms.fallsNoise={value:noiseTex};
    shader.uniforms.fallsDay=material.userData.uniforms.noon;
    shader.vertexShader='attribute vec4 flow; varying vec4 vFalls; varying vec3 vFallPos;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vFalls=flow;
        vFallPos=position;`);
    shader.fragmentShader='uniform float fallsTime, fallsDay; uniform sampler2D fallsNoise; varying vec4 vFalls; varying vec3 vFallPos;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float u=vFalls.x, v=vFalls.y, seed=vFalls.w;
        float phase=v-fallsTime*(.34+.06*seed);
        vec2 uv=vec2(vFallPos.x*.27+seed,phase*.56);
        float grain=texture2D(fallsNoise,uv).g;
        float lace=texture2D(fallsNoise,uv*vec2(3.8,1.3)).b;
        float edge=1.-smoothstep(.63,1.,abs(u));
        vec3 white=vec3(.76,.97,1.)*(1.+1.65*fallsDay);
        if(vFalls.z<.5 || vFalls.z>3.5){
          float lines=smoothstep(.31,.7,.52*grain+.48*lace+.08*v);
          diffuseColor.rgb=mix(vec3(.075,.45,.63),white,lines);
          diffuseColor.a=(.24+.76*lines)*(.18+.82*edge);
          if(vFalls.z>3.5){
            diffuseColor.a*=edge*(1.-smoothstep(.68,.99,v+.12*(grain-.5)));
          }
        }else if(vFalls.z<1.5){
          float ripple=texture2D(fallsNoise,vFallPos.xz*.22+vec2(0.,-.12*fallsTime)).r;
          diffuseColor.rgb=mix(vec3(.026,.19,.25),vec3(.29,.65,.64),ripple);
          diffuseColor.a=.91;
        }else if(vFalls.z<2.5){
          float arc=length(vec2(u,v-.26));
          float ring=smoothstep(.61,.93,sin(26.*arc-5.*fallsTime+2.*grain));
          diffuseColor.rgb=white;
          diffuseColor.a=edge*(1.-smoothstep(.3,1.,v))*(.52+.34*ring+.2*lace);
        }else{
          float mist=texture2D(fallsNoise,vec2(u*.17+seed,v*.31-.16*fallsTime)).r;
          diffuseColor.rgb=white;
          diffuseColor.a=(1.-u*u)*smoothstep(.0,.37,v)*(1.-smoothstep(.14,1.,v))*
            smoothstep(.18,.77,mist)*.74;
        }`);
  };
  const mesh=new T.Mesh(geo,water);
  mesh.name='North wall cascades';
  group.add(mesh);
  return (t,x,z,visibility)=>{
    mesh.visible=Math.hypot(x-400,z+86)<Math.max(55,visibility*1.32)+26;
    time.value=t;
  };
}
