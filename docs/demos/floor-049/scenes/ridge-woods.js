// Only seen from the ridge. The valley scene owns the detailed close trees.
import {cliffStone,slateMask} from '../render/cliff-stone.js';
import {groves,bluffs,randomStream,start,end,channel,bankOffset} from '../render/ravine.js';
import {buildCrags} from './ravine-crags.js';
import {feederX} from '../render/lowlands.js';
import {nearTrail,court,ropeway} from '../render/north.js';
import {lakeRadius,lake,cave} from '../render/basin.js';
import {nearSpan,freightLine,crossing} from './hollow-layout.js';

export function ridgeWoods(T,terrain,tr,spec,town,hollow,fields,noiseTex){
  const {X0,X1,Z}=town, {hx0,hx1,hz0,hz1}=hollow;
  const clearings=[
    [crossing.west-55,crossing.west+58,crossing.z-70,crossing.z+14],
    [X0-30,X1+30,Z.rail-12,Z.deckEnd+10],
    [fields.x0-6,fields.x1+6,fields.zBot-34,Z.rail],
    [hx0-30,hx1+30,hz0-30,hz1+30],
    [freightLine.x-6,freightLine.x+6,freightLine.foot-8,Z.rail],
  ];
  const rand=randomStream(49258), p=[], c=[], ids=[];
  const hue=new T.Color();
  const palette=[0x355c3d,0x57783e,0x4d6d42,0x275246,0x708144];
  function tree(x,y,z,h){
    const base=p.length/3, w=h*(.18+rand()*.12);
    if((x<4 && x> -765 && z>38 && z<352) || (z> -490 && z<131 && Math.abs(x-feederX(z))<w+18))return;
    if(Math.hypot(x-court.x,z-court.z)<40+w)return;
    if(Math.abs(x-ropeway.x)<w+6 && z>=ropeway.z-70 && z<=ropeway.z+6)return;
    const t=(z-ropeway.z)/(ropeway.endZ-ropeway.z);
    if(t>=0 && t<=1 && Math.abs(x-ropeway.x-t*(ropeway.endX-ropeway.x))<w+5)return;
    if(z< -330 && (nearTrail(x,z,w+3) || lakeRadius(x,z)<1.08+w/65 ||
      (Math.abs(x-cave.x)<w+36 && Math.abs(z-cave.z)<46) ||
      (Math.abs(x-lake.x+20)<w+12 && Math.abs(z-lake.z+75)<38)))return;
    // Windgrass Plain opens into a meadow below the northwestern tree line.
    if(z< -366 && z> -618 && x> -156 && x<205 && Math.sin(x*.82+z*2.23)<.97)return;
    hue.setHex(palette[Math.floor(rand()*palette.length)]);
    // Test the sampled centre and full crown, not the triangle's first vertex.
    for(const [left,right,near,far] of clearings){
      if(x+w>=left && x-w<=right && z+w>=near && z-w<=far) return;
    }
    if(nearSpan(x,z,w+15) || Math.abs(z-tr.roadZ(x))<w+14) return;
    // Beyond the city approaches use one compact crown, retaining the same
    // outline radius. These trees are only seen across the gorge.
    if(z<470 || x<X0-175 || x>X1+160){
      p.push(x,y+h,z); c.push(hue.r*1.6,hue.g*1.6,hue.b*1.5);
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5+x;
        p.push(x+w*Math.cos(a),y-h*.14,z+w*Math.sin(a));
        c.push(hue.r*.42,hue.g*.48,hue.b*.51);
        ids.push(base,base+1+(j+1)%5,base+1+j);
      }
      return;
    }
    // Separate silhouettes for the broadleaf canopy and the higher firs.
    // Keep this distant layer indexed and batched, with roots sunk into the slope.
    const broad=y<555 && Math.sin(x*27+z*13)>.2;
    const bands=broad ? [[.2,.28],[.46,1],[.79,.86]] : [[.06,1],[.51,.42],[.39,.79],[.77,.24],[.66,.46]];
    const trunk=h*.041;
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3;
      p.push(x+trunk*Math.cos(a),y-h*.21,z+trunk*Math.sin(a));
      c.push(.09,.055,.027);
    }
    p.push(x,y+h*.48,z); c.push(.22,.13,.058);
    for(let i=0;i<3;i++) ids.push(base+i,base+3,base+(i+1)%3);
    const tip=base+4;
    p.push(x,y+h,z); c.push(hue.r*1.7,hue.g*1.7,hue.b*1.42);
    for(let k=0;k<bands.length;k++){
      const [lift,spread]=bands[k], ring=tip+1+k*5;
      const shade=broad?.53+lift:.46+lift+(k%2?.42:0);
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5+x+k*.22;
        const radius=w*spread*(.92+.08*Math.sin(x+j*7));
        p.push(x+radius*Math.cos(a),y+h*(lift+.042*Math.sin(z+j)),z+radius*Math.sin(a));
        c.push(hue.r*shade,hue.g*shade,hue.b*shade);
        const u=ring+j,v=ring+(j+1)%5;
        if(k>0) ids.push(u-5,u,v-5,v-5,u,v);
        if(k===bands.length-1) ids.push(u,tip,v);
      }
    }
  }
  for(const q of groves) if(!q.rock) tree(q.x,q.z>115 || q.z< -300 ? terrain.userData.apronY(q.x,q.z) : tr.valleyHeight(q.x,q.z,spec),q.z,q.height);
  // Anchor clusters directly on triangles. Mountain slopes are coarser
  // than the height sampler and would otherwise leave roots in mid-air.
  const horizon=terrain.getObjectByName('Ridge horizon');
  for(const mesh of [terrain,horizon]){
    const {index,attributes:{position:v}}=mesh.geometry;
    const far=mesh===horizon;
    for(let k=0;k<index.count;k+=3){
      const i=index.array[k],j=index.array[k+1],l=index.array[k+2];
      const x=v.getX(i),z=v.getZ(i),y=v.getY(i);
      if(y<52 || Math.abs(z+34)<70 || y>630) continue;
      if(far && (z<850 || z>1250 || x<-1100 || x>1120)) continue;
      const thicket=Math.sin(x/44+z/77)+Math.cos(z/26)+Math.sin((x-z)/102);
      const density=far ? .54+.27*thicket : (.035+.29*thicket)*(z>610?.38:1);
      if(rand()>density) continue;
      const samples=far ? 3 : 1;
      for(let n=0;n<samples;n++){
        const a=rand(),b=(1-a)*rand(),d=1-a-b;
        const u=x*a+v.getX(j)*b+v.getX(l)*d, w=z*a+v.getZ(j)*b+v.getZ(l)*d;
        const ground=y*a+v.getY(j)*b+v.getY(l)*d;
        if(w>335 && w<508 && Math.abs(v.getY(l)-y)>18) continue;
        tree(u,ground,w,far ? 11+rand()*17 : 8+rand()*18);
      }
    }
  }
  // Clumps around the two shoulders, with breaks wherever the slope is
  // exposed. Use the rendered surface rather than a separate height field.
  const canopy=randomStream(490261);
  for(let j=0;j<265;j++){
    const x=-420+canopy()*3130, z=canopy()<.49 ? -475+canopy()*362 : 300+canopy()*193;
    for(let n=0;n<25;n++){
      const a=n*2.4,d=Math.sqrt(canopy())*57;
      const u=x+Math.cos(a)*d,v=z+Math.sin(a)*d*.64;
      const y=terrain.userData.apronY(u,v);
      if(y<16 || (u>crossing.west-70 && u<crossing.west+83 && v<crossing.z+32))continue;
      tree(u,y,v,10+canopy()*22);
    }
  }
  // A shallow ribbon in the distant view follows the same spring banks as
  // the animated water seen from the valley floor.
  for(let x=Math.floor(start/8)*8;x<=end+4;x+=8){
    const i=p.length/3;
    for(const side of [-1,1]){
      p.push(x,-.028,channel(x)+bankOffset(x,side*4));
      c.push(.033,.29,.30);
    }
    if(x>start) ids.push(i-2,i-1,i,i,i-1,i+1);
  }
  // Render the valley builder's cliff silhouettes from the town. Discard
  // leaf-sized detail and keep the unfinished viaduct corridor clear.
  let hidden=false;
  buildCrags({
    height:(x,z)=>tr.valleyHeight(x,z,spec), length:tr.valleyLength(spec),
    rand:randomStream(4958),bluffs,
    select(x,z){
      hidden=nearSpan(x,z,26);
    },
    mass(){}, // close-up bushes
    pine(x,y,z,h){ if(!hidden) tree(x,y,z,h); },
    tri(a,b,d,hex,k=1){
      if(hidden || Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1.3) return;
      const i=p.length/3;
      hue.setHex(hex).multiplyScalar(k);
      for(const point of [a,b,d]){
        p.push(...point);
        c.push(hue.r,hue.g,hue.b);
      }
      ids.push(i,i+1,i+2);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.setIndex(ids);geo.computeVertexNormals();
  const woods=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  woods.material.onBeforeCompile=shader=>cliffStone(shader,slateMask,noiseTex);
  woods.material.customProgramCacheKey=()=> '049-ridge-stone';
  terrain.add(woods);
  return woods;
}
