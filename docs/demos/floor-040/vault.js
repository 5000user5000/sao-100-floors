// F040 co-creation | AI assisted
// Original Floor 040 architecture, guardian rig and visual cues.
import * as T from 'three';
import {put,shape,box,sphere,paint,lit,beam,tile,batch} from './world.js';
import {warned,collapseSize,landings,pillars,sectorWidth,stairsHeight} from './encounter.mjs';

const V=T.Vector3,pi=Math.PI,tau=pi*2;
const ring=(g,m,x,y,z,r,w=.06)=>shape(g,new T.TorusGeometry(r,w,6,64),m,x,y,z);
const disc=(g,m,x,y,z,r,h,n=16)=>shape(g,new T.CylinderGeometry(r,r,h,n),m,x,y,z);
const group=(g,x,y,z)=>put(g,new T.Group(),x,y,z);
function floorRing(g,m,r){ring(g,m,0,.016,0,r,.028).rotation.x=-pi/2}
function vaultLight(scene){
  scene.background=new T.Color(0x112030);
  scene.fog=new T.Fog(0x1a2a40,14,59);
  scene.add(new T.HemisphereLight(0xcdeaff,0x88766b,1.25));
  const light=put(scene,new T.DirectionalLight(0xffeed1,2.12),-8,21,12);
  light.castShadow=true;light.shadow.mapSize.set(2048,2048);
  Object.assign(light.shadow.camera,{left:-24,right:24,bottom:-24,top:24,near:.1,far:76});
  light.shadow.normalBias=.035;light.shadow.bias=-.00025;
  put(scene,new T.DirectionalLight(0x67bfff,1.65),6,13,-9);
}
function palette(m){
  const gold=paint(0xc19a60,{metalness:.38,roughness:.4});
  const rock=tile(m.labyrinthStoneMat,1,1);
  rock.color.set(0x999da9);
  const paving=tile(m.plazaCobbleMat,10,10);paving.color.set(0x767987);
  return {gold,rock,paving,iron:m.wroughtIronMat,blue:lit(0x7bebff,true),fire:lit(0xffbc58,true),cloth:paint(0x722139)};
}
function doorway(g,t,x,y,z){
  const gate=group(g,x,y,z);
  for(const k of [-1,1]){
    box(gate,t.rock,3.65*k,3.9,0,1.3,8,1.5);
    box(gate,t.iron,1.46*k,3.4,0,2.9,6.8,.5);
    for(const h of [.42,2,4.7,6.38]){
      box(gate,t.gold,1.5*k,h,.3,2.8,.12,.1);
      for(let j=0;j<4;j++)sphere(gate,t.iron,k*(.51+j*.65),h,.38,.085,.085,.085);
    }
    box(gate,t.gold,k*2.88,3.4,.34,.15,6.8,.13);
    box(gate,t.blue,k*.09,3.4,.32,.045,6.8,.05);
  }
  box(gate,t.rock,0,7.35,0,6,1.15,1.55);
  for(const r of [1,1.18,2.36])ring(gate,t.gold,0,3.4,.5,r);
  box(gate,t.blue,0,3.4,.55,.75,.75,.18).rotation.z=pi/4;
  return gate;
}
function column(g,t,x,z,h,r){
  disc(g,t.rock,x,h/2,z,r,h,10);
  for(const y of [.35,1.2,h-1.4,h-.4]){
    disc(g,t.iron,x,y,z,r*1.17,.38);
    disc(g,t.gold,x,y+.21,z,r*1.19,.09);
  }
}
// Tower 23F: two offset, elevated inspection walks between cell galleries.
const flameTip=new T.ConeGeometry(.16,.55,7);
function flame(g,t,x,y,z){
  const sparks=new T.BufferGeometry(),coords=[];
  for(let i=0;i<7;i++)coords.push(.16*Math.sin(i*7),i*.135,.11*Math.cos(i*2));
  sparks.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const embers=put(g,new T.Points(sparks,new T.PointsMaterial({size:.041,color:0xffb449})),x,y+.78,z);
  embers.onBeforeRender=()=>{embers.rotation.y=performance.now()*.004;embers.position.y=y+.84+.18*Math.sin(performance.now()*.006+x)};
  disc(g,t.iron,x,y-.23,z,.093,.67);
  disc(g,t.gold,x,y+.06,z,.21,.13);
  sphere(g,t.fire,x,y+.37,z,.172,.35,.172);
  shape(g,flameTip,t.fire,x,y+.65,z).rotation.z=-.17;
}
function cellWall(g,t,x,z,a,n,levels,y=0){
  const wing=group(g,x,y,z);wing.rotation.y=a;
  const dark=paint(0x111621);
  for(let k=0;k<n;k++){
    const dx=(k-(n-1)/2)*4;
    for(let j=0;j<levels;j++){
      const b=4.2*j;
      box(wing,t.rock,dx,b+2,-.64,4,4.22,1);
      box(wing,dark,dx,b+1.7,-.06,3.05,3.4,.14);
      for(let v=-4;v<=4;v++)box(wing,t.iron,dx+v*.34,b+1.65,.09,.096,3.38,.13);
      box(wing,t.iron,dx,b+1.58,.15,3,.16,.1);
      box(wing,t.gold,dx+.86,b+1.58,.23,.22,.3,.08);
      box(wing,t.rock,dx-1.83,b+2,.23,.49,4.2,.57);
      box(wing,t.iron,dx,b+4,.24,4.1,.29,1.3);
      if((j+k)%3===0)flame(wing,t,dx-1.83,b+2.04,.65);
    }
  }
}
const chainGeometry=new T.TorusGeometry(.35,.079,6,14);
function chain(g,t,x,z,y,n,dx=0){
  g=group(g,x,y+n*.56,z);g.userData.swayWeight=.005;x=z=0;y=-n*.56;
  const geo=chainGeometry;
  for(let i=0;i<n;i++){
    const o=shape(g,geo,t.iron,x+dx*i,y+i*.56,z);
    o.scale.set(.76,1.12,1);
    o.rotation.order='ZXY';o.rotation.z=-Math.atan2(dx,.56);o.rotation.y=i%2?1.23:0;
  }
}
export function stairwell(materials){
  const scene=new T.Scene(),g=group(scene,0,0,0),t=palette(materials);
  vaultLight(scene);
  const lights=[],floor=tile(t.paving,1.8,1.8),slab=tile(t.rock,1.8,.32);
  const rail=(x,z,y,otherX,otherZ,otherY)=>{
    beam(g,t.iron,new V(x,y+.95,z),new V(otherX,otherY+.95,otherZ),.16);
    for(let j=0;j<=8;j++){
      const f=j/8;
      box(g,t.iron,x+(otherX-x)*f,y+(otherY-y)*f+.38,z+(otherZ-z)*f,.104,1.16,.104);
    }
  };
  for(const [i,[x,z]] of landings.entries()){
    const y=stairsHeight(x,z);
    box(g,floor,x,y-.35,z,6,.7,6);
    if(i>0&&i<5){
      const glow=lit(0xffcf75);lights.push(glow);
      ring(g,glow,x,y+.03,z,1.3,.035).rotation.x=-pi/2;
      const arrow=shape(g,new T.ConeGeometry(.34,.85,4),glow,x,y+.09,z);
      if(i%2)arrow.rotation.z=-pi/2;else arrow.rotation.x=-pi/2;
      const k=i%2?-1:1;
      column(g,t,x+k*2.64,z+k*2.64,17,.37);
      chain(g,t,x+k*2.06,z+k*2.06,y+1.5,16);
      flame(g,t,x+k*2,y+1.1,z+k*2);
      rail(x+3*k,z-3,y,x+3*k,z+3,y);
      rail(x-3,z+3*k,y,x+3,z+3*k,y);
    }
    if(i===5)break;
    const [xx,zz]=landings[i+1],rise=stairsHeight(xx,zz)-y;
    if(x===xx){
      const len=z-zz-6,n=rise?18:1;
      for(let k=0;k<n;k++){
        const u=(k+.5)/n;
        box(g,slab,x,y+rise*(k+1)/n-.31,z-3-u*len,6,.62,len/n+.008);
      }
      for(const k of [-3,3])rail(x+k,z-3,y,x+k,zz+3,y+rise);
    }else{
      const len=xx-x-6;box(g,floor,x+3+len/2,y-.35,z,len,.7,6);
      for(const k of [-3,3])rail(x+3,z+k,y,xx-3,z+k,y);
    }
  }
  for(const k of [-1,1]){
    cellWall(g,t,k*17.5,-4,-k*pi/2,10,6,-6);
    cellWall(g,t,0,-4+k*20,k>0?pi:0,9,6,-6);
  }
  box(g,t.iron,0,-6.5,-4,36,.8,41);
  for(let i=-4;i<=4;i++){
    box(g,t.iron,0,17,-4+i*4,36,.45,.53);
    if(i%2===0)box(g,t.rock,0,17.6,-4+i*4,36,.62,3.9);
  }
  doorway(g,t,12,6,-23);
  const lamp=put(scene,new T.PointLight(0xffaf5a,65,11),0,2,0);
  batch(g);
  return {scene,update(p,visited){
    lamp.position.set(p.x,p.y+3,p.z+1);
    lights.forEach((m,i)=>m.color.set(visited.has(i+1)?0x65ffda:0xffab3d));
  }};
}
export function chamber(materials,small){
  const scene=new T.Scene(),g=group(scene,0,0,0),t=palette(materials);
  vaultLight(scene);
  const r=small?8.5:21.5;
  const floor=tile(t.paving,small?5:13,small?7:13);
  box(g,floor,0,-.26,0,r*2+2,.52,r*2+5);
  const height=small?10:24;
  // The short, torchlit checkpoint and the warden's four galleries are separate rooms.
  for(const k of [-1,1]){
    cellWall(g,t,r*k,0,-k*pi/2,small?5:11,small?2:5);
    cellWall(g,t,0,(r+1)*k,k>0?pi:0,small?5:11,small?2:5);
    for(let j=-1;j<=1;j++){
      const z=j*r*.66;
      flame(g,t,k*(r-1.08),1.65,z);
      chain(g,t,k*(r-1.36),z,3,small?11:34);
    }
  }
  if(small){
    for(let z=-8;z<=8;z+=4){
      box(g,t.iron,0,8.93,z,18,.5,.54);
      for(const k of [-1,1]){
        beam(g,t.rock,new V(k*8,5.7,z),new V(k*4.5,9,z),.59);
        box(g,t.iron,k*3.9,.015,0,.25,.03,18);
      }
    }
    box(g,t.rock,0,9.55,0,19,.62,22);
    for(const k of [-1,1])put(scene,new T.PointLight(0xff8032,89,12),k*6.8,3,0);
  }else{
    const red=lit(0xff8043);
    for(const {x,z} of pillars){
      column(g,t,x,z,height,1);
      box(g,t.cloth,x,10,z+1,2.46,10,.08);
      ring(g,t.gold,x,12,z+1.1,.82,.12);
      box(g,t.gold,x,9.26,z+1.1,.23,4,.14);
      for(const y of [7.4,8.1])box(g,t.gold,x+.3,y,z+1.1,.72,.18,.13);
      chain(g,t,x,z,10,20,-Math.sign(x)*.32);
    }
    for(const k of [-1,1]){
      box(g,t.iron,15.5*k,17,0,13,.75,44);
      box(g,t.iron,0,17,15.5*k,44,.75,13);
      for(const x of [8,8.36,15.2])box(g,t.gold,x*k,.014,0,.088,.028,42);
      for(let j=-3;j<=3;j++)box(g,t.gold,0,.013,j*5,16,.026,.106);
      put(scene,new T.PointLight(0xff793a,205,19),k*9,5,-7);
    }
    for(const y of [16,17.1,18]){
      ring(g,y===17.1?red:t.iron,0,y,0,8,.23).rotation.x=pi/2;
    }
    for(let j=0;j<24;j++){
      const a=j*pi/12;
      box(g,t.iron,8*Math.cos(a),16.96,8*Math.sin(a),.22,2.48,.23);
    }
    for(const r of [4.1,4.35,7])floorRing(g,t.gold,r);
    for(let j=0;j<12;j++){
      const a=j*pi/6;
      box(g,t.gold,5.7*Math.sin(a),.022,5.7*Math.cos(a),.54,.044,.54).rotation.y=a+pi/4;
    }
    scene.background=new T.Color(0x93adc8);
    scene.fog=new T.Fog(0x334557,17,62);
  }
  const gate=doorway(g,t,0,0,-r+1.5);
  const portal=group(scene,0,0,-r+2.5);
  ring(portal,t.blue,0,2.85,0,2.72,.13);
  ring(portal,t.gold,0,2.85,0,2.45,.09);
  shape(portal,new T.CircleGeometry(2.44,56),new T.MeshBasicMaterial({
    color:0x5cf6ff,transparent:true,opacity:.55
  }),0,2.85,0);
  portal.visible=false;
  const key=put(scene,new T.PointLight(0xffcd95,72,14),0,6,0);
  put(scene,new T.PointLight(0x75ccff,115,14),0,5,-r+4);
  // Keep the animated exit outside of the static geometry batch.
  scene.add(gate);batch(g);
  return {scene,gate,portal,key};
}

export function guardian(scene,small){
  const root=group(scene,0,0,0),body=group(root,0,2.2,0);
  const armor=paint(small?0x8b352e:0x283141,{roughness:.33,metalness:.45});
  const brass=paint(0xc98a43,{metalness:.49,roughness:.34});
  const black=paint(0x131c2f),ruby=paint(0x811e29);
  const core=lit(0x80ebff);
  const scale=small?.83:1.13;
  root.scale.setScalar(scale);
  const face=group(body,0,1.82,.23);
  disc(body,black,0,.02,0,.64,.86,8);
  disc(body,brass,0,.06,0,.69,.17,8);
  shape(body,new T.CylinderGeometry(1.08,.65,1.3,8),armor,0,.83,0);
  sphere(body,ruby,0,.75,-.53,1.22,1.18,.48);
  for(const k of [-1,1]){
    box(body,brass,k*.48,1.05,.72,.25,1.18,.21).rotation.z=k*-.92;
    box(body,ruby,k*.38,-.54,.43,.6,1.05,.13).rotation.z=k*.19;
    box(face,brass,k*.36,.32,0,.2,.95,.26).rotation.z=-k*.48;
    box(face,brass,k*.22,-.13,.32,.17,.52,.16).rotation.z=k*-.31;
  }
  disc(face,black,0,0,0,.45,.7,8);
  disc(face,brass,0,.25,0,.49,.13,8);
  box(face,core,0,.05,.45,.62,.075,.095);
  ring(body,brass,0,.82,.91,.43,.105);
  const gem=shape(body,new T.OctahedronGeometry(.36),core,0,.82,.97);
  gem.scale.y=1.24;
  const wheels=[1.35,1.48].map(r=>ring(body,brass,0,1.47,-.62,r,.056));
  for(let j=0;j<16;j++){
    const a=j*pi/8;
    box(body,brass,1.5*Math.sin(a),1.47+1.5*Math.cos(a),-.62,.16,.33,.19).rotation.z=-a;
  }
  if(small){
    wheels.forEach(o=>o.visible=false);
    for(const k of [-1,1])sphere(face,lit(0xffc633),k*.17,.09,.46,.086,.067,.063);
    for(let i=-2;i<=2;i++)box(face,armor,i*.102,-.15,.46,.061,.27,.078);
  }else{
    for(let i=-2;i<=2;i++)box(face,brass,i*.17,.62,.075,.13,.6-.08*Math.abs(i),.11);
  }
  const joints=[-1,1].map(k=>{
    const leg=group(root,k*.53,1.96,0),ankle=group(leg,0,-1.66,0);
    disc(leg,black,0,-.78,0,.33,1.54);
    disc(leg,armor,0,-1.13,0,.428,.97,8);
    disc(leg,brass,0,-.78,0,.464,.138,8);
    box(ankle,armor,0,0,.17,.86,.57,1.14);
    box(ankle,brass,0,-.14,.76,.9,.11,.12);
    const arm=group(body,k*1.17,1.19,0);
    sphere(arm,brass,0,0,0,.63,.56,.64);
    disc(arm,armor,0,.11,0,.68,.38,8);
    disc(arm,black,0,-.64,0,.32,.89);
    const fist=group(arm,0,-.95,0);
    disc(fist,armor,0,-.5,0,.51,1.03,8);
    for(const y of [-.05,-.96])disc(fist,brass,0,y,0,.547,.14,8);
    box(fist,black,0,-1.25,0,.81,.59,.84);
    for(let i=0;i<3;i++)box(fist,core,(i-1)*.205,-.52,.465,.05,.62,.08);
    return {k,leg,ankle,arm,fist};
  });
  // F040 co-creation | AI assisted. Each plate separates in its parent frame.
  const pieces=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.geometry.type==='TorusGeometry'||mesh.geometry.type==='OctahedronGeometry')mesh.castShadow=false;
    const i=pieces.length,theta=i*2.39996;
    const mat=mesh.material=mesh.material.clone();
    pieces.push({mesh,mat,alpha:mat.opacity,transparent:mat.transparent,
      pos:mesh.position.clone(),rot:mesh.quaternion.clone(),
      v:new V(Math.sin(theta)*(2+i%3),1+i%5,Math.cos(theta)*3)});
  });
  return {root,fracture(t){
    for(const {mesh,mat,pos,rot,v,alpha,transparent} of pieces){
      mesh.position.copy(pos).addScaledVector(v,t);
      mesh.position.y-=3*t*t;
      mesh.quaternion.copy(rot);mesh.rotateZ(t*v.x);mesh.rotateX(t*v.z);
      mat.transparent=transparent||t>0;mat.opacity=alpha*(1-t*t);
    }
  },pose(e,t){
    const load=warned(e);
    const a=load?1-e.left/e.duration:0;
    const swing=e.mode==='rest'?Math.max(0,1-(e.duration-e.left)*2.8):0;
    const turning=e.mode==='turn';
    const dir=turning?-1:1;
    core.color.set(e.flash>0?0xffffff:turning?0xff5929:load?0xffad30:e.phase===3?0xfc516e:0x70eeff);
    gem.rotation.y=t*2;
    wheels[0].scale.setScalar(1+Math.sin(t*4)*.045);
    body.rotation.y=dir*(a*.76-swing*1.2);
    body.rotation.x=e.mode==='down'?1.23:swing*.29+(e.mode==='rest'?.19:0);
    body.position.y=2.2+.05*Math.sin(t*3)+a*.16;
    for(const {k,leg,ankle,arm,fist} of joints){
      arm.rotation.z=k*(.24+(dir===k?a*1.18+swing*.81:0));
      arm.rotation.x=-.14+(dir===k?.6*a-swing*1.4:-.27);
      fist.rotation.x=-.47-a*.34;
      leg.rotation.x=k*Math.sin(e.stride)*e.pace*.26;
      ankle.rotation.y=k*.16+(turning?.75:0);
    }
  }};
}
export function effects(scene){
  const red=new T.MeshBasicMaterial({color:0xff4927,side:T.DoubleSide,transparent:true,opacity:.38,depthWrite:false});
  // Diagonal stripes remain readable without any red/green distinction.
  const pattern=document.createElement('canvas');pattern.width=pattern.height=64;
  const ink=pattern.getContext('2d');ink.fillStyle='#fff';ink.fillRect(0,0,64,64);
  ink.fillStyle='#555';
  for(let i=-64;i<128;i+=32){
    ink.beginPath();ink.moveTo(i,0);ink.lineTo(i+10,0);ink.lineTo(i+74,64);ink.lineTo(i+64,64);ink.fill();
  }
  red.map=new T.CanvasTexture(pattern);red.map.wrapS=red.map.wrapT=T.RepeatWrapping;red.map.repeat.set(4,4);
  const zone=group(scene,0,0,0);
  const sector=shape(zone,new T.RingGeometry(.12,1,60,1,pi/2-sectorWidth/2,sectorWidth),red,0,.052,0);
  sector.rotation.x=pi/2;sector.castShadow=false;
  const edge=shape(zone,new T.RingGeometry(.976,1,60,1,pi/2-sectorWidth/2,sectorWidth),lit(0xffb683),0,.062,0);
  edge.material.side=T.DoubleSide;edge.rotation.x=pi/2;edge.castShadow=false;
  const markers=Array.from({length:5},()=>{
    const mark=new T.Group();scene.add(mark);
    const disk=shape(mark,new T.CircleGeometry(1,48),red,0,.065,0);
    const rim=shape(mark,new T.RingGeometry(.94,1,48),edge.material,0,.074,0);
    for(const m of [disk,rim]){m.rotation.x=-pi/2;m.castShadow=false}
    return mark;
  });
  const stripe=group(scene,0,0,0);
  const strip=shape(stripe,new T.PlaneGeometry(3.2,16),red,0,.07,8);
  strip.rotation.x=-pi/2;strip.castShadow=false;
  for(const x of [-1.56,1.56])box(stripe,edge.material,x,.08,8,.08,.02,16);
  const trail=(color,r,width)=>{
    const m=new T.MeshBasicMaterial({color,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false});
    const pivot=group(scene,0,0,0);
    const slash=shape(pivot,new T.RingGeometry(r-width,r,44,1,.3,pi-.6),m,0,0,0);
    slash.rotation.x=pi/2;slash.castShadow=false;
    return {pivot,m,life:0};
  };
  const them=trail(0xff9339,4.3,.22),us=trail(0x75faff,2.24,.135);
  const cover=ring(scene,lit(0x72ffff),0,.05,0,1.04,.048);cover.rotation.x=pi/2;
  const particles=Array.from({length:78},(_,i)=>{
    const obj=shape(scene,new T.OctahedronGeometry(.12),lit(i%3?0x86ecff:0xffcd87),0,0,0);
    obj.castShadow=false;obj.visible=false;
    return {obj,v:new V(),life:0};
  });
  let head=0;
  return {
    burst(x,z,count){
      for(let i=0;i<count;i++){
        const q=particles[head++%particles.length];
        q.life=count>30?1.4:.42;
        q.v.set((Math.random()-.5)*8,Math.random()*6,(Math.random()-.5)*8);
        q.obj.position.set(x,1+Math.random()*(count>30?3:1),z);
      }
    },
    sweep(u,foe){
      const trail=foe?them:us;
      trail.pivot.position.set(u.x,foe?1.34:1.05,u.z);
      trail.pivot.rotation.order='YXZ';
      trail.pivot.rotation.set(0,u.yaw,foe?.11:-.3);
      trail.pivot.scale.setScalar(foe?u.radius/5:1);
      trail.life=.25;
    },
    update(dt,f){
      const e=f.enemy;
      zone.visible=!f.result&&(e.mode==='wind'||e.mode==='turn');
      const cells=e.mode==='cave'?e.cells:e.mode==='stomp'?[e]:[];
      markers.forEach((m,i)=>{
        m.visible=!f.result&&!!cells[i];
        if(m.visible){
          m.position.set(cells[i].x,0,cells[i].z);
          const r=e.mode==='stomp'?6.3:collapseSize(e);m.scale.set(r,1,r);
        }
      });
      stripe.visible=!f.result&&e.mode==='chain';
      stripe.position.set(e.x,0,e.z);stripe.rotation.y=e.yaw;
      zone.position.set(e.x,0,e.z);zone.scale.set(e.radius,1,e.radius);
      zone.rotation.y=e.yaw;
      const contrast=document.body.classList.contains('highContrast');
      red.color.set(contrast?0xffd22d:0xff4927);
      edge.material.color.set(contrast?0xffffff:0xffb683);
      red.opacity=(contrast?.43:.22)+.4*(1-e.left/e.duration);
      cover.visible=f.cover>0;cover.position.set(f.ally.x,.08,f.ally.z);
      for(const s of [them,us]){
        s.life-=dt;s.pivot.visible=s.life>0;
        s.m.opacity=Math.max(0,s.life*3.7);s.pivot.rotation.z+=dt*1.8;
      }
      for(const q of particles){
        q.life-=dt;q.obj.visible=q.life>0;
        if(!q.obj.visible)continue;
        q.v.y-=8*dt;q.obj.position.addScaledVector(q.v,dt);
        q.obj.scale.setScalar(Math.min(1,q.life*3));q.obj.rotation.z+=dt*5;
      }
    }
  };
}
