// Floor 049 · field landmarks. ai_assisted: true · human_reviewed: false
import {buildTraining} from './training-yard.js';
import {buildLake} from './lake.js';
import {buildJetty} from './jetty.js';
import {buildCave} from './lakeside-cave.js';
import {buildHarvest} from './harvest.js';
import {buildWheat} from './wheat.js';
import {sites} from '../render/wilds.js';
import {randomStream} from '../render/ravine.js';

// Bake each site into one vertex-colour batch. Only the sails need a pivot.
export function buildWilds(T,terrain,ridge=false){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const boxGeo=new T.BoxGeometry(), rockGeo=new T.DodecahedronGeometry(1);
  const colour=new T.Color(), v=new T.Vector3(), up=new T.Vector3(0,1,0);
  const wood=0x593322, oak=0x99623b, iron=0x383640, brass=0xd69a43, linen=0xf2d293;
  const stone=[0x897d70,0xb6a281,0xab9983,0x8a8381];
  let wheel,fields,water;
  for(const site of sites){
    const {x,z,kind}=site, rand=randomStream(4930+x);
    if(kind==='training' && !ridge) continue;
    const ground=(u,d)=>terrain.userData.apronY(x+u,z+d)-base;
    const base=terrain.userData.apronY(x,z)+(kind==='training'?.12:0);
    const positions=[], colours=[];
    function flush(label){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,material);
      mesh.name=label; mesh.position.set(x,base,z);
      terrain.add(mesh);
      positions.length=colours.length=0;
      return mesh;
    }
    function part(hex,u,y,d,w,h,l,q,geo=boxGeo){
      colour.setHex(hex);
      const a=geo.attributes.position, index=geo.index;
      for(let i=0;i<(index?.count??a.count);i++){
        v.fromBufferAttribute(a,index?index.getX(i):i);
        v.set(v.x*w,v.y*h,v.z*l);
        if(q) v.applyQuaternion(q);
        positions.push(u+v.x,y+v.y,d+v.z);
        colours.push(colour.r,colour.g,colour.b);
      }
    }
    const rot=(rx,ry,rz)=>new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
    function beam(col,a,b,w,l=w){
      const dir=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=dir.length();
      part(col,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,l,new T.Quaternion().setFromUnitVectors(up,dir.normalize()));
    }
    function vine(u,y,d,len){
      for(let j=0;j<len;j++){
        const r=.17+rand()*.19;
        part(j%3?0x507538:0x92a448,u+.24*Math.sin(j*2),y-j*.29,d,r,.34,r,rot(j,0,j),rockGeo);
      }
    }
    function crate(u,d,size){
      const y=ground(u,d)+size*.42;
      part(oak,u,y,d,size,size,size);
      for(const side of [-1,1]){
        part(wood,u,y+side*size*.39,d,size+.08,.1,size+.08);
        part(wood,u+side*size*.43,y,d,.12,size+.04,size+.06);
      }
      beam(wood,[u-size*.4,y-size*.38,d-size*.51],[u+size*.4,y+size*.38,d-size*.51],.11);
    }
    if(kind==='training'){
      part(0xc79961,0,-.06,0,44.5,.14,32.5);
      buildTraining(T,terrain,part,ground);
    }
    if(kind==='lake'){
      water=buildLake(T,terrain,part,ground);
      buildJetty(T,terrain,part,ground);
    }
    if(kind==='cave'){
      buildCave(T,terrain,part,ground);
      // Rock spurs fan out to either side of the mouth and merge with the
      // mountain. Leave the centre and the shoreline approach unobstructed.
      const needle=new T.ConeGeometry(1,1,7);
      for(const side of [-1,1]){
        for(let i=0;i<60;i++){
          const u=side*(15+rand()*62);
          const d=7+Math.abs(u)*.36+rand()*25;
          const y=ground(u,d),w=3+rand()*7;
          part([0x595763,0x717071,0x655c56][i%3],u,y,d,w,w*1.63,w*.85,rot(.09,i,.08),rockGeo);
          if(i%3===1)continue;
          const h=8+rand()*15,base=y+w*1.18;
          part(wood,u,base,d,.5,h*.77,.5);
          for(let j=0;j<3;j++)part([0x254637,0x366039,0x51763b][j],u,base+h*(.29+j*.215),d,
            h*(.29-j*.061),h*.65,h*(.29-j*.061),null,needle);
        }
        for(let i=0;i<42;i++){
          const u=side*(8+rand()*16),d=-1.6+rand()*5, y=ground(u,d);
          const size=.48+rand()*1.55;
          part(i%2?0x536e34:0x899d42,u,y+.43*size,d,size,size*.87,size,rot(.3,i,.4),rockGeo);
        }
      }
      needle.dispose();
    }
    if(kind==='arches'){
      // Independent footings under a level semicircular arch.
      for(const side of [-1,1]){
        const u=side*5;
        for(const d of [0,8,16,24]){
          const y=ground(u,d), h=d===0?6.7-y:1.4+rand()*5;
          const n=Math.ceil(h/.83), w=d===0?2:1.32;
          part(stone[0],u,y,d,w+.67,1.15,w+.72);
          for(let i=0;i<n;i++) part(stone[(i+d)%4],u,y+(i+.5)*h/n,d,w,h/n-.026,w+.3,rot(0,(rand()-.5)*.085,0));
          part(stone[1],u,y+h,d,w+.56,.44,w+.64);
          part(0x7e9641,u,y+h+.24,d,w+.41,.13,w+.53);
          vine(u+.4,y+h+.25,d-w/2-.26,4+Math.floor(rand()*8));
        }
        for(const h of [1,5.9,6.35]) part(0x685549,u,h,0,2.28,.22,2.52);
        part(0x395a64,u,4.1,-1.2,1.14,3,.1);
        part(brass,u,4.5,-1.28,.56,.56,.06,rot(0,0,.785));
      }
      for(let j=0;j<19;j++){
        const a=(j+.5)*Math.PI/19, key=j===9;
        part(key?0xe0bb78:stone[j%4],5*Math.cos(a),6.85+5*Math.sin(a),0,key?2.54:2,.857,key?2.9:2.38,rot(0,0,a));
        if(j%3===0) vine(5.4*Math.cos(a),6.9+5.4*Math.sin(a),-1.32,5+Math.floor(12*rand()));
      }
    }
    if(kind==='mill'){
      fields=buildWheat(T,terrain,part);
      buildHarvest(T,terrain,part);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6, c=Math.cos(a), s=Math.sin(a);
        const wall=(col,r,y,w,h,t,tilt=0)=>part(col,s*r,y,c*r,w,h,t,new T.Quaternion().setFromAxisAngle(up,a).multiply(rot(tilt,0,0)));
        wall(0x8e7963,4,1.5,2.32,7,.5);
        wall(0xe2c79e,3.95,9,2.22,10,.33);
        for(const y of [4.3,9.1,13.65]) wall(wood,4.15,y,2.36,.35,.41);
        wall(wood,4.12,9,.19,9.6,.22);
        wall(0x442d2b,4.28,7,1.07,2,.18);
        wall(0xfab852,4.4,7,.78,1.62,.1);
        wall(wood,4.47,7,.08,1.67,.08);
        wall(0xa84128,2.4,16,2.58,6.65,.31,-.855);
      }
      for(let j=0;j<3;j++) for(let i=0;i<20;i++){
        const a=(i+j*.5)*Math.PI/10, u=Math.sin(a)*4.16,d=Math.cos(a)*4.16;
        if(Math.abs(u)<1.38 && d<0) continue;
        part(stone[(j+i)%4],u,j*.81+.23,d,1.29,.78,.46,rot(0,a,0));
      }
      part(wood,0,1.6,-4.28,2.05,3.8,.46);
      part(oak,0,1.5,-4.58,1.55,3.5,.16);
      part(brass,.42,1.42,-4.74,.17,.17,.17,null,rockGeo);
      for(const k of [-1,1]) part(wood,k*.9,1.43,-4.63,.18,3.3,.24);
      part(wood,0,3.12,-4.63,2.3,.23,.54);
      part(iron,0,13,-4.4,1.05,1.05,2.8);
      flush(kind);
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2, c=Math.cos(a),s=Math.sin(a);
        const blade=(col,u,y,w,h,d)=>part(col,u*c-y*s,u*s+y*c,d,w,h,.16,rot(0,0,a));
        blade(wood,0,5,.33,10,0);
        blade(linen,1.05,6.25,1.95,7.25,.1);
        blade(0xb84428,1.05,9.35,2.05,.84,-.03);
        for(let j=3;j<=10;j++) blade(oak,1,j,2.45,.115,-.12);
        blade(wood,2,6.38,.14,7.5,-.1);
      }
      part(brass,0,0,0,1.15,1.15,1,null,rockGeo);
      wheel=flush('Mill sails'); wheel.position.set(x,base+13,z-5.5);
      continue;
    }
    if(kind==='camp'){
      for(const side of [-1,1]){
        const u=side*8,y=ground(u,0);
        for(const k of [-1,1]){
          beam(side<0?0x9f4833:0x38716a,[u,y+4,0],[u+3*k,y-1.1,0],.18,6);
          for(const dz of [-3,3]) beam(wood,[u,y+4.3,dz],[u+3*k,ground(u+3*k,dz)-.2,dz],.18);
          part(linen,u+k*.95,y+1.45,-2.91,1.0,2.9,.15,rot(0,0,k*.34));
        }
        part(wood,u,y+4,0,.24,.23,7.6);
        crate(u,-2.9,1.15);
      }
      const h=ground(0,6);
      for(let k=0;k<10;k++) part(stone[k%4],Math.cos(k*.628),h+.18,6+Math.sin(k*.628),.48,.34,.42,null,rockGeo);
      for(const side of [-1,1]) beam(wood,[side*1.2,h,6],[-side*.18,h+2.65,6],.11);
      part(iron,0,h+.84,6,.68,.57,.68,null,rockGeo);
      part(0xff982c,0,h+.27,6,.55,.28,.55,null,rockGeo);
    }
    if(kind==='mine'){
      for(const side of [-1,1]){
        const u=4*side;
        for(const d of [-3,3]) beam(wood,[u,ground(u,d)-.4,d],[u,15,d],.82);
        for(const y of [4,9,14]){
          part(oak,u,y,0,1,.6,7.6);
          for(const k of [-1,1]) beam(wood,[u,y-5,3*k],[u,y,-3*k],.37);
        }
        part(iron,0,14,side*3,10,.65,1.04);
      }
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6;
        part(oak,2.75*Math.sin(a),15.7+2.75*Math.cos(a),-3.64,1.52,.46,.58,rot(0,0,-a));
        beam(wood,[0,15.7,-3.64],[2.75*Math.sin(a),15.7+2.75*Math.cos(a),-3.64],.19);
      }
      part(brass,0,15.7,-3.95,1,1,.6,null,rockGeo);
      // Timbers carry twin rails down the cutting. Follow the grade of
      // each sleeper rather than extending a horizontal track into the air.
      for(let i=-27;i<32;i++){
        const u=-10, h=ground(u,i);
        part(wood,u,h+.015,i,2.55,.095,.23);
        for(const k of [-1,1]){
          const px=u+.81*k;
          beam(iron,[px,ground(px,i)+.095,i],[px,ground(px,i+1)+.095,i+1],.105);
        }
      }
      const cy=ground(-10,8);
      part(iron,-10,cy+.94,8,2.45,1.2,3.06);
      for(const k of [-1,1]){
        part(oak,-10,cy+1.44,8+k*1.5,2.67,.19,.17);
        for(const dz of [-1,1]) part(wood,-10+k*1.16,cy+.47,8+dz,.36,.49,.48,null,rockGeo);
      }
      for(let j=0;j<18;j++) part(j%4?0x685759:0xb57842,-11+rand()*2,cy+1.53,7+rand()*2,.51,.28+rand()*.38,.53,rot(j,j,0),rockGeo);
      crate(9,4,1.7); crate(11,4,1.5);
    }
    flush(kind);
  }
  boxGeo.dispose(); rockGeo.dispose();
  return {material,crop:fields.crop,fieldMaterials:[...fields.materials,water.material],update(t,camera){
    wheel.rotation.z=.47+t*.17;
    water.update(t);
    fields.update(t,camera);
  }};
}
