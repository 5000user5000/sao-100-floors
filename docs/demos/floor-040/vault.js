// Original Floor 040 architecture, guardian rig and visual cues.
import * as T from 'three';
import {put,shape,box,sphere,paint,lit,beam,tile,batch} from './world.js';
import {landings,pillars,sectorWidth,stairsHeight} from './encounter.mjs';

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
  light.castShadow=true;light.shadow.mapSize.set(1536,1536);
  Object.assign(light.shadow.camera,{left:-24,right:24,bottom:-24,top:24,near:.1,far:76});
  light.shadow.normalBias=.035;light.shadow.bias=-.00025;
  put(scene,new T.DirectionalLight(0x67bfff,1.65),6,13,-9);
}
function palette(m){
  const gold=paint(0xc19a60,{metalness:.38,roughness:.4});
  const rock=tile(m.labyrinthStoneMat,1,1);
  rock.color.set(0x999da9);
  const paving=tile(m.plazaCobbleMat,10,10);paving.color.set(0x767987);
  return {gold,rock,paving,iron:m.wroughtIronMat,blue:lit(0x7bebff),fire:lit(0xffbc58),cloth:paint(0x722139)};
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
export function stairwell(materials){
  const scene=new T.Scene(),g=group(scene,0,0,0),t=palette(materials);
  vaultLight(scene);
  const lights=[];
  const steps=tile(materials.labyrinthStoneMat,2,.35);steps.color.set(0xa8b2b9);
  for(const x of [-12,0,12]){
    const k=x===0?-1:1;
    for(let i=0;i<24;i++){
      const z=k*(9-(i+.5)*.75),y=stairsHeight(x,z);
      box(g,steps,x,y-.27,z,6,.54,.76);
      box(g,t.gold,x,y-.024,z+k*.361,5.95,.05,.032);
    }
    for(const side of [-1,1]){
      const edge=x+2.91*side;
      beam(g,t.iron,new V(edge,stairsHeight(x,9*k)+.83,9*k),new V(edge,stairsHeight(x,-9*k)+.83,-9*k),.12);
      for(let j=0;j<=6;j++){
        const z=9-j*3,y=stairsHeight(x,z);
        box(g,t.iron,edge,y+.38,z,.18,.96,.18);
        box(g,t.blue,edge,y+.94,z,.12,.07,.12);
      }
    }
  }
  const floor=tile(t.paving,1.65,1.65);
  for(const [i,[x,z]] of landings.entries()){
    const y=stairsHeight(x,z);
    box(g,floor,x,y-.51,z,6,1.02,6);
    if(i>0&&i<5){
      box(g,floor,x+(i%2?4.5:-4.5),y-.51,z,3,1.02,6);
      const dz=Math.sign(z);
      column(g,t,x,z+dz*2.9,6,.69);
      const signal=lit(0xffac38);
      lights.push(signal);
      for(let j=0;j<=i;j++)
        sphere(g,signal,x+.25*(j-i*.5),y+1.95,z+dz*2.23,.089,.089,.089);
      const circle=ring(g,signal,x,y+.04,z,1.7,.044);circle.rotation.x=-pi/2;
      const arrow=shape(g,new T.ConeGeometry(.38,.78,4),signal,x,y+.11,z);
      arrow.rotation.z=i%2?-pi/2:0;
      if(!(i%2))arrow.rotation.x=-dz*pi/2;
      arrow.scale.z=.12;
      if(i%2===0)arrow.scale.y=1;
      box(g,t.iron,x+1.55*(i%2?1:-1),y+.4,z+dz*2.8,2.5,.8,.28);
    }
  }
  doorway(g,t,12,12,-15);
  for(const side of [-1,1]){
    box(g,t.rock,0,7,side*18,42,36,1);
    box(g,t.rock,side*20,7,0,1,36,40);
    for(let i=-2;i<=2;i++){
      const z=i*7.5;
      column(g,t,side*17.5,z,25,1.2);
      box(g,t.blue,side*16.25,10,z,.08,20,.1);
    }
    for(let i=-1;i<=1;i++){
      const x=side*6;
      column(g,t,x,i*7.5,24,1);
      for(let j=-1;j<=1;j++)disc(g,t.gold,x,5+j*4,i*7.5,1.1,.12);
    }
  }
  // A recessed shaft below the flights.
  box(g,t.iron,0,-8,0,42,.8,42);
  for(let x=-16;x<=16;x+=4)box(g,t.blue,x,-7.56,0,.1,.1,32);
  const lamp=put(scene,new T.PointLight(0xffc37a,38,11),0,2,0);
  batch(g);
  return {scene,update(p,visited){
    lamp.position.set(p.x,p.y+3,p.z+1);
    lights.forEach((m,i)=>m.color.set(visited.has(i+1)?0x65ffda:0xffab3d));
  }};
}

export function chamber(materials,small){
  const scene=new T.Scene(),g=group(scene,0,0,0),t=palette(materials);
  vaultLight(scene);
  const r=small?8.5:21.5,h=small?11:22;
  const pavement=tile(t.paving,r*.47,r*.47);
  disc(g,pavement,0,-.18,0,small?12:r,.36,80);
  const dais=tile(materials.labyrinthStoneMat,6,6);
  dais.color.set(0x525d6c);
  disc(g,dais,0,-.032,0,r*.53,.074,56);
  for(const rad of [.16,.48,.5,.53,.78,.8])floorRing(g,t.gold,r*rad);
  for(let i=0;i<24;i++){
    const a=i*tau/24,x=Math.sin(a),z=Math.cos(a);
    const wall=group(g,r*x,0,r*z);wall.rotation.y=a;
    box(wall,t.rock,0,h/2,0,r*.27,h,1.15);
    for(const y of [1.6,h*.56,h*.91])box(wall,t.iron,0,y,0,r*.29,.45,1.62);
    if(i%2===0){
      column(wall,t,0,-.6,h,.6);
      if(i!==12){
        box(wall,t.cloth,0,h*.46,-1.35,2.3,h*.52,.06);
        box(wall,t.gold,0,h*.42,-1.4,1.07,1.07,.06).rotation.z=pi/4;
        box(wall,t.cloth,0,h*.42,-1.47,.74,.74,.05).rotation.z=pi/4;
        box(wall,t.gold,0,h*.2,-1.38,2.36,.09,.1);
      }
    }else{
      for(const j of [-1,0,1])
        box(wall,t.blue,j*.48,h*.5,-.66,.19,h*(j===0?.57:.48),.1);
      disc(wall,t.gold,0,1.3,-1.2,.62,.16);
      sphere(wall,t.fire,0,1.65,-1.2,.31,.56,.31);
    }
    box(g,t.gold,x*r*.64,.018,z*r*.64,.13,.016,r*.19).rotation.y=a;
    box(g,t.gold,x*r*.73,.02,z*r*.73,.34,.016,.34).rotation.y=a+pi/4;
  }
  for(const {x,z} of small?[]:pillars)column(g,t,x,z,h,1);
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
  const armor=paint(0x344458,{roughness:.33,metalness:.45});
  const brass=paint(0xc98a43,{metalness:.49,roughness:.34});
  const black=paint(0x131c2f),ruby=paint(0x811e29);
  const core=lit(0x80ebff);
  const scale=small?.62:1.13;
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
  return {root,pose(e,t){
    const load=e.mode==='wind'||e.mode==='turn';
    const a=load?1-e.left/e.duration:0;
    const swing=e.mode==='rest'?Math.max(0,1-(e.duration-e.left)*2.8):0;
    const turning=e.mode==='turn';
    const dir=turning?-1:1;
    core.color.set(e.flash>0?0xffffff:turning?0xff5929:load?0xffad30:e.phase===3?0xfc516e:0x70eeff);
    gem.rotation.y=t*2;
    wheels[0].scale.setScalar(1+Math.sin(t*4)*.045);
    body.rotation.y=dir*(a*.76-swing*1.2);
    body.rotation.x=swing*.29+(e.mode==='rest'?.19:0);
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
  const zone=group(scene,0,0,0);
  const sector=shape(zone,new T.RingGeometry(.12,1,60,1,pi/2-sectorWidth/2,sectorWidth),red,0,.052,0);
  sector.rotation.x=pi/2;sector.castShadow=false;
  const edge=shape(zone,new T.RingGeometry(.976,1,60,1,pi/2-sectorWidth/2,sectorWidth),lit(0xffb683),0,.062,0);
  edge.material.side=T.DoubleSide;edge.rotation.x=pi/2;edge.castShadow=false;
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
      zone.position.set(e.x,0,e.z);zone.scale.set(e.radius,1,e.radius);
      zone.rotation.y=e.yaw;
      red.opacity=.22+.4*(1-e.left/e.duration);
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
