import {cliffStone,slateMask} from '../render/cliff-stone.js';
import {falls as eastFalls,stream,width} from '../render/lowlands.js';
import {basinBlock} from '../render/basin.js';
import {inField,pathWear,sites,hitsSite} from '../render/wilds.js';
// Broken slate buttresses, conifer groves and an east-valley spring.
import {groves,channel,randomStream,steps,bluffs,start,end,bankOffset} from '../render/ravine.js';

import {buildTreeTools} from './ravine-trees.js';
import {buildCrags} from './ravine-crags.js';
import {buildFalls} from './ravine-falls.js';
import {buildApron} from './ravine-apron.js';

export function buildRavine(ctx,apronY){
  const {THREE:T,terrain:tr,spec,group,material,noiseTex}=ctx;
  const rand=randomStream(49073), cells=new Map(), chunks=[];
  const height=(x,z)=>tr.valleyHeight(x,z,spec);
  const colour=new T.Color();
  let cell;
  function select(x,z,lod=0){
    const size=lod?56:96;
    const gx=Math.floor(x/size),gz=Math.floor(z/(lod?size:120));
    const key=lod+':'+gx+':'+gz;
    if(!cells.has(key)) cells.set(key,{p:[],c:[],lod,cx:(gx+.5)*size,cz:(gz+.5)*size});
    cell=cells.get(key);
  }
  function tri(a,b,c,hex,k=1){
    cell.p.push(...a,...b,...c);
    colour.setHex(hex).multiplyScalar(k);
    for(let i=0;i<3;i++) cell.c.push(colour.r,colour.g,colour.b);
  }
  // Irregular horizontal sections share a fracture line from foot to cap.
  function mass(x,y,z,w,h,d,profile,hex,cap,count=7,lean=0,drift=0){
    const phase=rand()*6.28, ring=[];
    for(let i=0;i<count;i++){
      const a=phase+i*6.283185/count, r=.77+rand()*.23;
      ring.push([Math.cos(a)*r,Math.sin(a)*r,rand()-.5]);
    }
    let last;
    for(const [t,scale,shade] of profile){
      const next=ring.map(([u,v,j])=>[x+w*(u*scale+t*lean),y+h*(t+j*.09*scale),z+d*(v*scale+t*drift)]);
      if(last) for(let i=0;i<count;i++){
        const k=(i+1)%count, value=shade*(.85+rand()*.26);
        tri(last[i],next[i],last[k],hex,value);
        if(scale) tri(last[k],next[i],next[k],hex,value*.96);
      }
      last=next;
    }
    if(cap) for(let i=0;i<count;i++) tri(last[i],[x+lean*w,y+h,z+d*drift],last[(i+1)%count],cap,.86+rand()*.22);
  }
  const slate=[[0,.92,.48],[.32,1,.66],[.85,.83,.98],[.97,.61,1.15]];
  const {tree,pine}=buildTreeTools({tri});
  for(const {x,z,height:h,radius:r,rock} of groves){
    const y=z>115 && apronY ? apronY(x,z) : height(x,z);
    if(rock){
      select(x,z);
      mass(x,y-.65,z,r,h,r*.88,slate,0x676975,0x738044);
    }else{
      // Both resolutions use the same cell centre, avoiding gaps at switch-over.
      select(x,z,1); tree(x,y,z,h,r);
      select(x,z,2); tree(x,y,z,h,r,true);
    }
  }
  buildCrags({select,mass,tri,pine,height,rand:randomStream(4958),length:tr.valleyLength(spec),bluffs});
  const falls=buildFalls(ctx,{mass,tri,select,height});
  buildApron({mass,tri,select,pine,ground:apronY??height,length:tr.valleyLength(spec)});
  for(let x=start+16;x<end-16;x+=1.2+rand()*2.3){
    for(const side of [-1,1]){
      const z=channel(x)+bankOffset(x,side*(3.5+rand()*3.8));
      select(x,z);
      const size=.23+rand()*.65;
      mass(x,height(x,z)-.2,z,size,size*.73,size*.77,slate,0x62616a,rand()<.6?0x72863b:0x777477,6);
      // Tufts in uneven patches leave clear gravel on the inside bends.
      for(let j=0;j<7;j++){
        const u=x+rand()*3,v=z+side*rand()*4,ground=height(u,v)-.085;
        const tint=rand()<.5?0x758c37:0x9caa56;
        for(let k=0;k<5;k++){
          const a=k*2.4,dx=.051*Math.cos(a),dz=.051*Math.sin(a);
          tri([u-dz,ground,v+dx],[u+dx*6,ground+.21+rand()*.5,v+dz*6],
            [u+dz,ground,v-dx],tint,.72+rand()*.45);
        }
      }
    }
  }
  for(const {x,z} of steps){
    select(x,z);
    mass(x,-.46,z,.89,.58,.62,slate,0x716959,0xb0a78b,8);
  }
  // Dense pockets of ferns and flowering spikes at the approaches to the
  // stepping stones. A separate seed keeps tree shapes stable when editing them.
  const flower=randomStream(4925);
  for(const {x,z} of steps){
    if(Math.abs(z-channel(x))<3.45) continue;
    const side=Math.sign(z-channel(x));
    select(x,z);
    for(let j=0;j<38;j++){
      const u=x+(j%2?1:-1)*(1.4+flower()*4),v=channel(u)+bankOffset(u,side*(4.9+flower()*1.7));
      const y=height(u,v)-.05,scale=.52+flower()*.6;
      for(let k=0;k<7;k++){
        const a=k*2.4+u,dx=Math.cos(a)*scale,dz=Math.sin(a)*scale;
        const root=[u,y,v],tip=[u+dx*.63,y+scale*.31,v+dz*.63];
        const l=[u+dx*.26-dz*.09,y+scale*.4,v+dz*.26+dx*.09];
        const r=[u+dx*.26+dz*.09,y+scale*.4,v+dz*.26-dx*.09];
        tri(root,l,r,0x49702b,.85);
        tri(l,tip,r,0x8db24b,.83+flower()*.42);
      }
      if(j%3===0){
        const top=y+.85*scale;
        tri([u-.026,y,v],[u+.026,y,v],[u,top,v],0x5d783d,1);
        for(let i=0;i<6;i++){
          const a=i*2.4,b=top-i*.055;
          tri([u-.05,b,v],[u+.05,b,v],[u+.12*Math.cos(a),b+.11,v+.12*Math.sin(a)],i<2?0xffdfbc:0xb78fef,1.4);
        }
      }
    }
  }
  // Flowering grass in the southern glades. Gaps follow the low swales,
  // leaving the settlement, the carrier route and the fords unobstructed.
  const meadow=randomStream(491180), ground=apronY??height;
  for(let x=42;x<2710;x+=10+meadow()*12){
    if(x>1080 && x<1730) continue;
    for(let z=98;z<274;z+=12+meadow()*10){
      const patch=Math.cos(x/65+z/33)+Math.sin(z/27-x/85);
      if(patch<.17) continue;
      const bloom=meadow()<.47 ? 0xf4c55a : 0xbca6eb;
      for(let i=0;i<46;i++){
        const u=x+(meadow()-.5)*24, v=z+(meadow()-.5)*18;
        if(basinBlock(u,v) || pathWear(u,v)>52 || inField(u,v)) continue;
        const y=ground(u,v)-.07, h=.28+meadow()*.5;
        select(u,v);
        for(let k=0;k<4;k++){
          const a=k*2.4+u, dx=Math.cos(a)*h, dz=Math.sin(a)*h;
          tri([u-.12*dz,y,v+.12*dx],[u+dx*.67,y+h,v+dz*.67],
            [u+.12*dz,y,v-.12*dx],k%2?0x84a344:0x526e37,.8+meadow()*.47);
        }
        if(i%3===0){
          const head=[u,y+h*1.18,v];
          tri([u-.035,y,v],[u+.035,y,v],head,0x607437);
          for(let k=0;k<5;k++){
            const a=k*1.257, dx=.145*Math.cos(a), dz=.145*Math.sin(a);
            tri(head,[u+dx-dz*.56,head[1]+.08,v+dz+dx*.56],
              [u+dx+dz*.56,head[1]+.08,v+dz-dx*.56],bloom,1.3);
          }
        }
      }
    }
  }
  // Flowering banks and the slate spoil around the hoist.
  // Only light ground cover goes here. Hard scenery uses the footprint list.
  const border=randomStream(49052);
  for(const site of sites){
    if(['lake','cave','mill','training'].includes(site.kind)) continue;
    const mine=site.kind==='mine';
    for(let j=0;j<980;j++){
      const side=j%2?1:-1;
      const x=site.x+side*(6+border()*21);
      const z=site.z-17+border()*36;
      if(pathWear(x,z)>32 || hitsSite(x,z)) continue;
      const drift=Math.cos(x*.62+z*.23)+Math.sin(z*.47-x*.15);
      if(drift<-.24) continue;
      const y=ground(x,z)-.06;
      select(x,z);
      if(mine){
        const w=.12+border()*.46;
        const apex=[x,y+w*.68,z], edge=[[x-w,y,z],[x,y,z+w*.64],[x+w,y,z],[x,y,z-w]];
        for(let i=0;i<4;i++) tri(edge[i],apex,edge[(i+1)%4],j%7?0x625e60:0xaf7442,.67+.13*i);
      }else{
        const h=.4+border()*.49;
        const hue=j%2?0x668b33:0x92a73e;
        const tip=[x+.12,y+h,z];
        for(let i=0;i<3;i++){
          const a=i*2.1+x, dx=Math.sin(a),dz=Math.cos(a);
          tri([x-.11*dz,y,z+.11*dx],[x+.11*dz,y,z-.11*dx],
            [x+dx*.34,y+h*.86,z+dz*.34],hue,.76+border()*.43);
        }
        if(j%3===0){
          for(let i=0;i<5;i++){
            const a=i*1.257, dx=.17*Math.sin(a),dz=.17*Math.cos(a);
            tri(tip,[tip[0]+dx-dz*.61,y+h+.09,z+dz+dx*.61],
              [tip[0]+dx+dz*.61,y+h+.09,z+dz-dx*.61],j%2?0xf6cb78:0xde9cb6,1.24);
          }
        }
      }
    }
  }
  // Fern skirts at the tree line break up the transition to the open grass.
  for(const q of groves){
    if(q.z<120) continue;
    for(let i=0;i<13;i++){
      const a=i*2.4, r=q.radius+meadow()*4;
      const x=q.x+r*Math.cos(a), z=q.z+r*Math.sin(a);
      const y=ground(x,z)-.07, h=.32+meadow()*.54;
      select(x,z);
      for(let j=0;j<6;j++){
        const b=a+j*2.4, dx=h*Math.cos(b), dz=h*Math.sin(b);
        const l=[x+dx*.4-dz*.15,y+h*.75,z+dz*.4+dx*.15];
        const rr=[x+dx*.4+dz*.15,y+h*.75,z+dz*.4-dx*.15];
        tri([x,y,z],l,rr,0x507b3a);
        tri(l,[x+dx,y+h*.56,z+dz],rr,j%2?0x7da545:0x92ab48);
      }
    }
  }
  const fault=randomStream(49763);
  const bed=apronY??height;
  for(let i=0;i<48;i++){
    const a=2.27+fault()*1.56,r=.55+fault()**2*3.4;
    const x=eastFalls.x+41*Math.cos(a)+fault()*4,z=eastFalls.z+33*Math.sin(a);
    select(x,z);
    mass(x,bed(x,z)-r*.52,z,r*1.55,r,r,slate,0x716e6a,0x948b7a,7,.3);
  }
  const mat=material.clone();
  mat.vertexColors=true; mat.side=T.DoubleSide;
  mat.onBeforeCompile=(shader,renderer)=>{
    material.onBeforeCompile.call(mat,shader,renderer);
    cliffStone(shader,slateMask,noiseTex);
  };
  mat.customProgramCacheKey=()=> '049-ravine';
  for(const {p,c,lod,cx,cz} of cells.values()){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    // Pack linear colours only after shading. Positions stay full precision.
    const rgb=new Uint8Array(c.length);
    for(let i=0;i<c.length;i++) rgb[i]=Math.round(Math.min(1,c[i])*255);
    geo.setAttribute('color',new T.BufferAttribute(rgb,3,true));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);
    mesh.receiveShadow=true;
    group.add(mesh);chunks.push({mesh,lod,cx,cz});
    p.length=c.length=0;
  }
  cells.clear();
  const water=new T.MeshLambertMaterial({color:0x399a9e,transparent:true,opacity:.81,depthWrite:false});
  const clock={value:0};
  water.customProgramCacheKey=()=> '049-shallows';
  water.onBeforeCompile=shader=>{
    shader.uniforms.springTime=clock;
    shader.uniforms.springNoise={value:noiseTex};
    shader.fragmentShader='uniform float springTime; uniform sampler2D springNoise;\n'+shader.fragmentShader.replace('#include <map_fragment>','').replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec2 uvStream=vMapUv;
      float ripples=texture2D(springNoise,vec2(uvStream.x*.16-springTime*.11,uvStream.y*.87)).r;
      float fringe=smoothstep(.58,1.,abs(uvStream.y)*.25);
      float eddy=texture2D(springNoise,vec2(uvStream.x*.07-springTime*.036,uvStream.y*.24+ripples*.25)).g;
      diffuseColor.rgb=mix(vec3(.026,.13,.19),vec3(.09,.38,.32),smoothstep(.32,.72,eddy)+fringe*.21);
      diffuseColor.rgb*=.46+1.15*ripples;
      diffuseColor.rgb+=vec3(.29,.45,.4)*smoothstep(.59,.72,ripples+.13*fringe);
      diffuseColor.a*=1.-.42*fringe;`);
  };
  // UVs use metres along the channel. The ends disappear beneath rising gravel.
  water.map=noiseTex;
  const geo=new T.BufferGeometry(), p=[], uv=[], idx=[];
  // One continuous surface from the plunge pool through the shallow fords.
  for(let x=eastFalls.x;x<=Math.ceil(end/8)*8;x+=x<48?2:8){
    const t=T.MathUtils.smoothstep(x,-22,44);
    const center=stream(x)*(1-t)+channel(x)*t;
    const i=p.length/3;
    for(const dz of [-4,4]){
      const offset=dz*.25*(width(x)+1.1)*(1-t)+bankOffset(x,dz)*t;
      p.push(x,.085-.113*t,center+offset);
      uv.push(x,dz);
    }
    if(i) idx.push(i-2,i-1,i,i,i-1,i+1);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  group.add(new T.Mesh(geo,water));
  return (t,x,z,visibility)=>{
    falls(t,x,z,visibility);
    clock.value=t;
    for(const {mesh:m,lod,cx,cz} of chunks){
      if(lod && (lod===1)!==(Math.hypot(cx-x,cz-z)<160)){m.visible=false;continue;}
      const {center,radius}=m.geometry.boundingSphere;
      m.visible=Math.hypot(center.x-x,center.z-z)<radius+Math.max(55,visibility*1.32);
    }
  };
}
