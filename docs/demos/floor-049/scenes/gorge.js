// Floor 049. Scenery shared by the high and low views. human_reviewed: false
import {stationLots,crossing,freightLine,rng,ridgeZ} from './hollow-layout.js';
import {buildViaduct} from './viaduct.js';
import {court,ropeway} from '../render/north.js';
import {buildFreight} from './freight.js';

function waystation(B,height){
  const {west:x,z,y}=crossing;
  // Farm court and covered storehouses on either side of the pass road.
  B.box(0x92816c,x,y-.24,z-25,15,.46,54);
  for(const [dx,dz,w,d,h] of stationLots){
    const u=x+dx,v=z+dz;
    B.box(0x867768,u,y-2,v,w+3,4,d+3);
    B.box(0xe7bd85,u,y+h/2,v,w,h,d);
    for(const s of [-1,1]){
      const face=v+s*(d*.5+.1);
      for(let j=0;j<=4;j++){
        const a=u-w/2+w*j/4;
        B.box(0x573c32,a,y+h*.5,face,.4,h,.36);
        if(j<4) B.box(0x523d37,a+w/8,y+h*.51,face,w*.14,h*.53,.38);
      }
      for(let j=0;j<7;j++) B.box(j%2?0xb34f2d:0xa04426,u,y+h+j*.64,v+s*(1-j/7)*(d*.5+1),w+3-j*.39,.82,d/7+1.06);
    }
    B.box(0x61372c,u,y+h+4.55,v,w+1,.6,1.7);
  }
  const random=rng(49386);
  for(let i=0;i<48;i++){
    const u=x+(i%2?-1:1)*(42+random()*13),v=z-random()*55,h=8+random()*11;
    if(v<z-33 || Math.abs(u-ropeway.x)<12) continue;
    const floor=height(u,v);
    B.cyl(u,floor+h*.32,v,h*.038,h*.74,0x65452c);
    B.cone(i%2?0x426b3a:0x657e39,u,floor+h*.64,v,h*.25,h*.85);
  }
}
export function span(T,group,height,B){
  waystation(B,height);
  // The northwest arena occupies the pass above the meadow. Combat stays in its own scene.
  const stone=0xa3907e,brass=0xd59d46,iron=0x49404a;
  const {x:cx,z:cz,y:cy}=court;
  for(const [r,h,tint] of [[32,0,stone],[27,.035,iron],[26,.07,brass],[25,.1,0x917258],[18,.13,brass],[17,.16,0xb99a6e],[9,.19,iron],[8,.22,brass]])
    B.cyl(cx,cy+h-.55,cz,r,1.1,tint);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,dx=Math.sin(a),dz=Math.cos(a);
    B.rod([cx+dx*9,cy+.19,cz+dz*9],[cx+dx*17,cy+.19,cz+dz*17],.12,brass);
    if(i===0 || i===8)continue;
    const px=cx+dx*30,pz=cz+dz*30;
    const tall=i%4===0 || [1,7,9,31].includes(i);
    const h=tall?11:5;
    B.cyl(px,cy+h/2,pz,tall?2.4:1.6,h,stone);
    B.cyl(px,cy+h,pz,tall?2.65:1.85,.66,iron);
    B.cyl(px,cy+h+.51,pz,tall?2.33:1.65,.38,brass);
    if(tall)B.cone(0xaf4a29,px,cy+h+2.4,pz,2.72,3.7);
    if(i!==7 && i!==31){
      const end=[cx+30*Math.sin(a+Math.PI/16),cy+4,cz+30*Math.cos(a+Math.PI/16)];
      for(let j=0;j<5;j++)B.rod([px,cy+.5+j*.87,pz],[end[0],cy+.5+j*.87,end[2]],.62,j===4?brass:iron);
    }
  }
  const {east,west,y,startZ,z}=crossing;
  return buildViaduct(T,group,new T.Vector3(east,y,startZ),new T.Vector3(west,y,z),height);
}

// The loading track stays above the crops until the load is clear of the
// upper benches. Its outer end is open for the descending trolley.
export function dock(T,group,B,height){
  const {x,head,foot}=freightLine, y=crossing.y+3.6, low=height(x,foot)+5;
  const iron=0x3e3940, gold=0xc48847, timber=0x955832;
  const run=ridgeZ.rail-head, mid=head+run/2;
  B.box(iron,x,y-.59,mid-6,6,1.1,run-8.4);
  for(let i=0;i<run-10;i++)B.box(i%3?0xb88558:0x98613e,x,y-.06,head-1.5+i,6.3,.12,.97);
  for(const side of [-1,1]){
    const px=x+side*2.91;
    for(const h of [.58,1.13]){
      B.rod([px,y+h,head-1],[px,y+h,ridgeZ.rail-12],.085,gold);
      B.rod([px,y+h,ridgeZ.rail-12],[px,crossing.y+h,ridgeZ.rail],.085,gold);
    }
    for(let z=head-1;z<ridgeZ.rail-12;z+=3)B.cyl(px,y+.54,z,.105,1.22,iron);
    for(let z=head;z<ridgeZ.rail-12;z+=8){
      B.rod([px,y-1,z],[px,y-3.4,z+4],.18,iron);
      B.rod([px,y-3.4,z+4],[px,y-1,z+8],.18,iron);
      B.box(iron,px,y-3.4,z+4,.48,.41,8);
    }
    for(const z of [head+5,head+34,head+61]){
      const base=height(px,z)-3;
      if(base>=y-3)continue;
      B.cyl(px,(base+y-1)/2,z,.66,y-1-base,iron);
      B.rod([px,y-9,z],[px,y-1,z+7],.3,gold);
    }
  }
  for(let j=0;j<12;j++)B.box(timber,x,crossing.y+.15*(j+1),ridgeZ.rail-.5-j,6,.30*(j+1),1);
  for(const z of [head+7,head+11,head+21]){
    B.box(timber,x+1.78,y+.63,z,1.4,1.26,1.5);
    for(const d of [-.48,.48])B.box(iron,x+1.78+d,y+.64,z,.09,1.32,1.53);
  }
  B.box(0x83766a,x,low-4,foot,8,8,5);
  B.box(0xc2aa84,x,low-.18,foot,8.6,.36,5.3);
  const town=buildFreight(T,group,new T.Vector3(x,y,head),new T.Vector3(x,low,foot));
  // Separate loading line from the station to the east-bank freight landing.
  const {x:a,z:b,endX:u,endZ:v}=ropeway, top=crossing.y+5, base=height(u,v)+10;
  B.box(iron,a,top-1,b-31,8,1.7,70);
  for(let i=0;i<70;i++)B.box(timber,a,top-.09,b+3.5-i,8.4,.18,.96);
  for(const side of [-1,1]){
    const px=a+side*3.8;
    B.rod([px,top+1,b+3],[px,top+1,b-66],.1,gold);
    for(let i=0;i<70;i+=5)B.cyl(px,top+.52,b+3-i,.12,1.08,iron);
    B.rod([px,top-1,b+2],[px,top-51,b-45],1.05,iron);
    B.rod([px,top-51,b-45],[px,top-1,b-45],.93,iron);
  }
  B.box(0x927d6b,u,base-12,v,13,24,10);
  B.box(gold,u,base-.25,v,14,.5,11);
  // Change direction above the ramp so the second cable clears the road.
  const relay=new T.Vector3(-344,246,-6);
  const relayGround=height(relay.x,relay.z);
  B.box(iron,relay.x,(relayGround+relay.y)/2,relay.z,5,relay.y-relayGround,6);
  B.box(gold,relay.x,relay.y-.3,relay.z,10,.6,11);
  const ridge=buildFreight(T,group,new T.Vector3(a,top,b),new T.Vector3(-344,246,-9));
  const slope=buildFreight(T,group,new T.Vector3(-344,246,-3),new T.Vector3(u,base,v));
  return {update(dt){town.update(dt);ridge.update(dt);slope.update(dt);}};
}

// Retain the settlement clearings and existing ground interaction anchors.
// Low wooded outcrops replace the four steel shafts and overhead trusses.
export function shadeGrove(B,tr,spec){
  const sites=tr.pillarSites(spec), rand=rng(4913), nests=[];
  const cx=sites.reduce((v,p)=>v+p.x,0)/sites.length, cz=sites.reduce((v,p)=>v+p.z,0)/sites.length;
  for(const p of sites){
    const {x,z,footY:y,radius:r}=p;
    const apo=r*Math.cos(Math.PI/24);
    for(let i=0;i<17;i++){
      const a=i*Math.PI*2/17, dx=Math.cos(a), dz=Math.sin(a);
      B.rock(i%2?0x666575:0x77716c,x+dx*(r-6),y+1,z+dz*(r-6),8.5,a);
      const h=10+rand()*18,px=x+dx*r*.56,pz=z+dz*r*.56;
      B.cyl(px,y+h*.5,pz,.9,h,0x584230);
      for(let k=0;k<4;k++)B.rock([0x35653d,0x748534,0x608542,0x49764a][k],
        px+4*Math.cos(a+k),y+h-2+k*1.5,pz+4*Math.sin(a+k),5+rand()*3,a);
    }
    B.rock(0x63605a,x,y+2,z,r*.88);
    const out=Math.atan2(z-cz,x-cx);
    for(const th of [out-.55,out+.55]){
      const dx=Math.cos(th),dz=Math.sin(th);
      const ax=x+dx*(apo+2.2),az=z+dz*(apo+2.2),ay=y+tr.STRUCTURE.lowBraceY-1;
      const hx=ax+2.3*dx,hz=az+2.3*dz;
      B.rod([x,y+8,z],[ax-6*dx,ay-1,az-6*dz],2.1,0x513c31);
      B.rod([ax-6*dx,ay-1,az-6*dz],[ax,ay,az],.93,0x513c31);
      for(let j=0;j<6;j++)B.rock(j%2?0x63843e:0x436837,ax-5*dx+Math.cos(j)*5,ay+3+rand()*3,az-5*dz+Math.sin(j)*5,4.8,j);
      nests.push({ax,ay,az,hx,hz,hy:tr.surfaceY(hx,hz,spec)+7,th,apo,p});
    }
  }
  return nests;
}
