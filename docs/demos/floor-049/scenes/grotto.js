// Floor 049 · sheltered cave, looking downstream toward +Z.
// ai_assisted: true · human_reviewed: false
import {grotto,grottoFloor} from '../render/lowlands.js';
import {rng} from './hollow-layout.js';

export function buildGrotto(T,terrain,fog){
  const {x,mouth,back}=grotto,rand=rng(49314);
  const pos=[],rgb=[],kind=[],col=new T.Color();
  const normal=new T.Vector3(),edge=new T.Vector3();
  // Bake diffuse light from the mouth into each facet. The global day mix
  // still controls the whole cave, including the reflected light on wet stone.
  function face(a,b,c,tint,power=1,mode=0){
    normal.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    edge.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
    normal.cross(edge).normalize();
    const light=.29+.59*Math.abs(normal.y)+.36*Math.abs(normal.z+.36*normal.x);
    for(const [u,y,z] of [a,b,c]){
      const exposure=.33+.91*Math.max(0,Math.min(1,(z-back)/21));
      col.setHex(tint).multiplyScalar(power*(mode?1:exposure*light));
      pos.push(x+u,y,z);rgb.push(col.r,col.g,col.b);kind.push(mode);
    }
  }
  function quad(a,b,c,d,tint,power=1,mode=0){
    face(a,b,c,tint,power,mode);face(c,b,d,tint,power*.97,mode);
  }
  const profile=[[-1,-2],[-.96,.36],[-.73,.84],[-.32,1],[.25,.93],[.8,.74],[1,.29],[1,-2]];
  let prev;
  for(const [z,width,h,offset] of [
    [mouth-5,10,20,0],[mouth+2,6.6,12,0],[mouth,4.9,8,0],
    [109,6.2,9,.6],[102,7.4,8.4,-.8],[back,6.3,6,0]
  ]){
    const row=profile.map(([u,v],i)=>[offset+u*width,v<0?v:1+v*h,z+.48*Math.sin(i*4+z)]);
    if(prev)for(let i=0;i<row.length-1;i++)
      quad(prev[i],prev[i+1],row[i],row[i+1],0x475866,.76);
    prev=row;
  }
  for(let i=0;i<prev.length-1;i++)face(prev[i],prev[i+1],[0,0,back-2],0x354555);

  // Horizontal fractures share a footprint but shear as they rise.
  function slab(u,y,z,w,h,d,tint,slope=0,moss=false){
    const sides=6+Math.floor(rand()*3),phase=rand()*6,ring=[];
    for(let j=0;j<sides;j++){
      const a=phase+2*Math.PI*j/sides,r=.76+.31*rand();
      ring.push([Math.sin(a)*r,Math.cos(a)*r,rand()-.5]);
    }
    let last;
    for(const [level,size,shade] of [[-1,.88,.42],[.24,1,.71],[.79,.84,.99],[1,.68,1.29]]){
      const row=ring.map(([a,b,j])=>[u+w*(a*size+.12*level),y+h*(level+.19*j)+slope*b,z+d*b*size]);
      if(!last)for(let i=0;i<sides;i++)
        face(row[i],[u,y-h,z],row[(i+1)%sides],tint,.39);
      if(last)for(let i=0;i<sides;i++){
        const k=(i+1)%sides;
        quad(last[i],last[k],row[i],row[k],moss&&level===1?0x637837:tint,shade*(.73+rand()*.48));
      }
      last=row;
    }
    for(let i=0;i<sides;i++)face(last[i],[u,y+h*1.05,z],last[(i+1)%sides],moss?0x849f41:tint,1.32);
  }
  function fern(u,y,z,r){
    for(let j=0;j<9;j++){
      const a=j*2.4,len=r*(.6+rand()*.52),dx=Math.cos(a)*len,dz=Math.sin(a)*len;
      const tip=t=>[u+dx*t,y+len*(1.42*t-t*t),z+dz*t];
      for(let k=0;k<=6;k++){
        const t=k/7,p=tip(t),q=tip(t+.16),w=.18*Math.sin(t*2.9);
        face(p,q,[p[0]+.024*dz,p[1],p[2]-.024*dx],0x749446);
        if(!k)continue;
        for(const s of [-1,1])face(p,q,[q[0]+s*w*dz,q[1]+.048,q[2]-s*w*dx],j%3?0x699d36:0x9ac34e,1.21);
      }
    }
  }
  const stones=[0x556371,0x69727b,0x645f59,0x475563,0x736f68];
  const rock=()=>stones[Math.floor(rand()*stones.length)];
  for(const side of [-1,1]){
    for(let i=0;i<34;i++){
      const z=94+rand()*21,y=1.5+rand()*6;
      const w=1.8+rand()*1.9,u=side*(w+3.8+rand()*.66);
      slab(u,y,z,w,.53+rand()*1.14,1.7+rand()*3.2,rock(),side*(.26+rand()*.74),i%6===0);
    }
    for(let i=0;i<23;i++){
      const z=95+rand()*19,u=side*(4.6+rand()*.6),r=.63+rand()*.96;
      const h=.37+rand()*.96,y=grottoFloor(z);
      slab(u,y,z,r,h,r*1.18,rock(),.13,i%3!==0);
      if(i%3===1)fern(u*.93,y+h,z,.57+rand()*.58);
    }
    for(let i=0;i<85;i++){
      const z=95+rand()*20,u=side*(3.13+rand()*1.8),r=.055+rand()**2*.48;
      slab(u,grottoFloor(z),z,r,r*.8,r*.83,rock());
    }
  }
  for(let i=0;i<24;i++)
    slab((rand()-.5)*12,7.94+rand(),94+rand()*22,2+rand()*2,1.24+rand()*.65,2.8,rock(),rand()-.5);
  for(let i=0;i<12;i++)
    slab((rand()-.5)*11,1+rand()*5,93.6,2.4,1.6,2.1,rock(),.46,i%5===0);

  // The flat centre of the walking surface stays at the collision height.
  for(let z=91;z<141;z++){
    const width=z<115?8:4.6;
    const row=Array.from({length:15},(_,i)=>{
      const t=z+.44*(rand()-.5);
      return [width*(i-7)/7,grottoFloor(t)+.04*(rand()-.54),t];
    });
    if(z>91)for(let i=0;i<14;i++)quad(prev[i],prev[i+1],row[i],row[i+1],rock(),.83);
    prev=row;
  }
  quad([0,-.19,133],[56,-.19,133],[0,-.19,141],[56,-.19,141],0x57646a,.8);
  for(let i=0;i<64;i++){
    const u=rand()*6-2.6,z=95+rand()*20;
    slab(u,grottoFloor(z)-.06,z,.52+rand()*1.45,.08+rand()*.11,.5+rand()*1.28,rock(),.04);
  }
  const run=z=>-2.6+.63*Math.sin(z*.62);
  const level=z=>grottoFloor(z)+.096;
  for(let z=94;z<117;z+=.5){
    const u=run(z),width=1.19+.45*Math.cos(z*.62)+.25*rand();
    const row=[-1,0,1].map(s=>[u+s*width,level(z),z]);
    if(z>94)for(let i=0;i<2;i++)quad(prev[i],prev[i+1],row[i],row[i+1],0x309ca7,1,1);
    prev=row;
  }
  const drips=[];
  for(const z of [101,106,111]){
    const u=run(z),tip=4.9+rand()*.92;
    drips.push([u,tip,z]);
    for(let j=0;j<7;j++){
      const root=i=>[u+.42*Math.sin(i*Math.PI*2/7),7.65,z+.38*Math.cos(i*Math.PI*2/7)];
      face(root(j),root(j+1),[u,tip,z],0x998c79,1.35);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('wet',new T.Float32BufferAttribute(kind,1));
  const clock={value:0};
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> '049-grotto';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.caveTime=clock;
    shader.vertexShader='attribute float wet; varying float stream; varying vec3 stone;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      stream=wet; stone=position-vec3(${x.toFixed(2)},0.,100.);`);
    shader.fragmentShader='uniform float caveTime; varying float stream; varying vec3 stone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fissure=sin(dot(stone,vec3(4.3,6.4,3.7)))+.6*cos(dot(stone,vec3(8.,3.,7.)));
      float vein=fissure+stone.y*9.+stone.z*2.7+stone.x*3.+sin(stone.z*3.+stone.x)*1.4;
      float grain=sin(vein+sin(vein*2.2))*sin(vein*.42);
      if(stream>.5){
        float ripple=stone.z*12.-caveTime*3.+sin(stone.x*8.+stone.z*2.)*1.7;
        float wave=.67*sin(ripple)+.68*sin(ripple*1.4+stone.x*9.)+.43*sin(47.*stone.x+stone.z*6.+caveTime*2.2)+.31*sin(ripple*3.7);
        diffuseColor.rgb*=.54+.19*wave;
        diffuseColor.rgb+=vec3(.31,.52,.58)*smoothstep(1.29,1.89,wave);
        diffuseColor.rgb+=vec3(.09,.17,.19)*exp(-2.*abs(stone.x+2.27+wave*.18));
      }else{
        diffuseColor.rgb*=.96+grain*.13+.04*sin(vein*8.)+.07*fissure;
        diffuseColor.rgb*=.73+.27*smoothstep(1.45,2.45,stone.y)+.24*exp(-.5*abs(stone.x));
        float reflected=exp(-.49*abs(stone.x+2.6)-.52*abs(stone.y-1.6));
        diffuseColor.rgb+=vec3(.022,.105,.12)*reflected*(.8+.2*sin(caveTime*1.9+vein*.42));
      }`);
  };
  const shell=new T.Mesh(geo,mat);
  shell.name='Water curtain grotto';terrain.add(shell);fog.push(mat);
  const glint=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false});
  fog.push(glint);
  const bead=new T.SphereGeometry(.035,6,5),circle=new T.RingGeometry(.94,1,24);
  const drops=drips.map(([u,y,z])=>{
    const drop=new T.Mesh(bead,glint),ring=new T.Mesh(circle,glint);
    drop.position.set(x+u,y,z);drop.scale.y=2.1;
    ring.position.set(x+u,level(z)+.015,z);ring.rotation.x=-Math.PI/2;
    terrain.add(drop,ring);
    return {drop,ring,y,z};
  });
  return (time,day=0)=>{
    clock.value=time;
    const light=.026+day*1.13;
    mat.color.setRGB(light*.95,light,light*1.08);
    glint.color.setRGB(.63*light,.93*light,light);
    drops.forEach(({drop,ring,y,z},i)=>{
      const t=(time*.59+i*.37)%1;
      drop.position.y=y-(y-level(z))*(t/.54)**2;
      drop.visible=t<.54;
      ring.visible=t>=.54;
      ring.scale.setScalar(Math.max(.01,t-.54)*1.15);
    });
  };
}
