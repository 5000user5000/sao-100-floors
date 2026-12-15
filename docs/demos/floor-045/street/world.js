// Floor 045 — original procedural scenery. MIT. AI-assisted, v0.3.
import * as T from '../../floor-041/three.module.min.js';
import {eye,walk,run,height,move,obstacle,columns,decks,gates,rise,steps} from './space.mjs';
const $ = id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera( viewFov(),1,.055,300);
function viewFov(){return innerWidth<innerHeight?73:59}
const renderer=new T.WebGLRenderer({antialias:true});
document.body.prepend(renderer.domElement);
function size(){
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight; camera.fov=viewFov(); camera.updateProjectionMatrix();
}
window.onresize=size;size();
scene.background=new T.Color(0x76cdff);
scene.fog=new T.FogExp2(0xfff4d8,.014);
const sun=new T.DirectionalLight(0xffebc4,2.05),sky=new T.HemisphereLight(0xfffaff,0x8abccc,1.82);
sun.position.set(-40,56,20);scene.add(sun,sky);
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:140});
sun.shadow.normalBias=.025;
const pi=Math.PI,tau=pi*2,{sin,cos}=Math;
let seed=45;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const pick=a=>a[Math.floor(rand()*a.length)];
const cube=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(.5,0),pole=new T.CylinderGeometry(.5,.5,1,12),roof=new T.ConeGeometry(.5,1,8);
const matte=new T.MeshStandardMaterial({roughness:.82,flatShading:true});
const batches=new Map(),stamp=new T.Object3D();
function place(geo,color,x,y,z,w,h,d,ry=0,rz=0,rx=0){
  stamp.position.set(x,y,z);stamp.rotation.set(rx,ry,rz,'YXZ');stamp.scale.set(w,h,d);stamp.updateMatrix();
  if(!batches.has(geo))batches.set(geo,[]);
  batches.get(geo).push([stamp.matrix.clone(),new T.Color(color)]);
}
const box=(...a)=>place(cube,...a),rock=(...a)=>place(ball,...a),post=(...a)=>place(pole,...a);
function mesh(geo,material,x,y,z,parent=scene){
  const m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m;
}
const stone=0xffe3b6,brass=0xd98e34,ink=0x234d57,teal=0x118e91,wood=0x91452b;
const leaves=[0x347d4c,0x509b48,0x88b944,0x95c956],flowers=[0xff4075,0xffa83b,0xff919b,0xffefe3];
function shrub(x,y,z,r){
  rock(pick(leaves),x,y,z,r*2,r*1.25,r*2);
  for(let j=0;j<14;j++){
    const a=rand()*tau;
    rock(pick(flowers),x+cos(a)*r*.77,y+rand()*r*.54,z+sin(a)*r*.77,r*.35,r*.32,r*.35);
  }
}
function tree(x,y,z,r){
  post(wood,x,y+r,z,.29,2*r,.29);
  for(let j=0;j<11;j++)rock(pick(leaves),x+(rand()-.5)*r,y+r*(1.6+rand()),z+(rand()-.5)*r,r*1.25,r*1.6,r*1.4);
}
// Terraced cliffs and suspended streams.
const falls=[];
function waterfall(x,y,z,w,gated=false){
  const mat=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float time;void main(){
      float j=fract(sin(floor(v.x*53.)*13.34)*428.41);
      float f=smoothstep(.1,.95,sin(v.y*15.+time*(4.+j)+j*32.));
      gl_FragColor=vec4(mix(vec3(.36,.83,.96),vec3(1.),.3+.42*f+.25*j),.86);}`});
  const m=mesh(new T.PlaneGeometry(w,y+1),mat,x,(y-1)/2,z);falls.push({m,gated});
}
for(let i=0;i<80;i++){
  const a=tau*i/80,r=48+rand()*14,h=6+rand()*20;
  rock(0x7994a7,cos(a)*r,h*.2,sin(a)*r,22,h*2,20);
  rock(0xffffff,cos(a)*85,23+rand()*15,sin(a)*85,27,6,18);
}
for(let s of [-1,1]){
  for(let i=0;i<12;i++){
    const x=s*(9+i*2.6),h=13+rand()*11;
    post(0x857f72,x,h/2-2,-34,7,h,8);
    rock(0x659943,x,h-2,-34,8,4,10);
    tree(x,h-2,-33,1.6);
    if(i%3===0) waterfall(x,h-1,-29.8,3.5);
  }
}
function tower(x,z,h,r){
  post(stone,x,h/2-1,z,r,h+2,r);
  for(let y=2;y<h;y+=3){
    post(brass,x,y+1,z,r+.2,.16,r+.2);
    for(let k=0;k<8;k++){
      let a=k*pi/4;
      box(ink,x+sin(a)*r*.5,y,z+cos(a)*r*.5,.66,1.58,.11,a);
      box(0xffcc68,x+sin(a)*(r*.5+.06),y,z+cos(a)*(r*.5+.06),.35,1.24,.08,a);
    }
  }
  post(stone,x,h,z,r+.6,.5,r+.6);place(roof,teal,x,h+r*.61,z,r+1,r*1.22,r+1);
  post(brass,x,h+r*1.22,z,.11,2,.11);rock(brass,x,h+r*1.22+1,z,.45,.7,.45);
}
// Two raised quays. The parapets, steps and shop doors use the same datum as the camera.
function rail(x,z,length,alongZ=false) {
  const y=height(x,z);
  const w=alongZ ? .09:length,d=alongZ?length:.09;
  obstacle(x,z,w,d);
  for(const h of [.38,.94,1.04])box(h>1?brass:ink,x,y+h,z,w,.07,d);
  const n=Math.ceil(length/1.5);
  for(let i=0;i<=n;i++){
    const t=length*(i/n-.5);
    post(ink,x+(alongZ?0:t),y+.52,z+(alongZ?t:0),.115,1.04,.115);
  }
}
for(const s of [-1,1]){
 tower(8.6*s,-20,10,3);tower(16*s,-22,15,4);
 // Landings, sloping pavement and a continuous raised stone embankment.
 for(let j=-17;j<16;j++){
  const z=j+.5,y=height(s*12,z),angle=Math.atan(height(12,j)-height(12,j+1));
  box(0x998774,s*12,(y-2.16)/2,z,4,2+y-.16,1);
  for(let i=0;i<4;i++){
    box(pick([0xf7dcb2,0xeed1a1,0xffeaca]),s*(10.5+i),y-.1,z,.992,.2,.997/Math.cos(angle),0,0,angle);
  }
  if(z< -1 || z>5){
   if(z> -13.5 || z< -16.5){
    obstacle(s*10.16,z,.32,1);
    box(stone,s*10.16,y+.28,z,.32,.65,1.01,0,0,angle);
    box(ink,s*10.16,y+.99,z,.12,.1,1.01,0,0,angle);
    post(brass,s*10.16,y+.75,z,.085,.46,.085);
   }
  }
 }
 for(let n=0;n<steps;n++){
  const x=s*(7+(n+.5)*3/steps),y=rise*(n+1)/steps;
  box(stone,x,y/2-1,-15,3/steps,2+y,3);
  box(0x9f7653,x-s*.164,y+.002,-15,.035,.005,3);
 }
 for(let z of [-16.46,-13.54]){
  box(ink,s*8.5,1.64,z,Math.hypot(3,rise),.085,.08,0,s*Math.atan(rise/3));
  for(let n=0;n<=4;n++)post(brass,s*(7+.75*n),.53+n*.3,z,.08,1.06,.08);
 }
 rail(s*12,-16.92,3.9);rail(s*12,15.92,3.9);
 // Each bay is 4 m across. A single 1.30 × 2.30 m doorway anchors the scale.
 for(let i=0;i<13;i++){
  const z=i*4-24,ground=height(12,z),levels=2+Math.floor(rand()*2),h=ground+levels*3.25;
  const paint=pick([stone,0xffb483,0xffd7ae,0xf2a285]),trim=pick([0x137679,0xb84428,0x2b5470]);
  box(paint,s*17,h/2-1,z,6,h+2,4);
  box(ink,s*17,h,z,6.6,.24,4.05);
  place(roof,trim,s*17,h+1.27,z,7.5,2.55,5.5);
  box(wood,s*13.95,h*.5,z+1.94,.16,h,.13);
  for(let n=1;n<levels;n++){
   const y=ground+3.25*n;
   box(wood,s*13.94,y,z,.18,.16,4);
   for(let j of [-1,1]){
    box(ink,s*13.91,y+1.48,z+j,.15,1.6,1.02);
    for(let side of [-1,1])box(0xffd88c,s*13.81,y+1.5,z+j+side*.215,.07,1.32,.36);
    box(wood,s*13.78,y+1.63,z+j,.12,.075,.98);
    box(stone,s*13.79,y+.67,z+j,.43,.14,1.25);
    if(n===1)for(let a=-1;a<=1;a++)shrub(s*13.66,y+.83,z+j+a*.32,.21);
   }
  }
  const y=ground;
  box(ink,s*13.92,y+1.15,z,.16,2.3,1.3);
  box(wood,s*13.81,y+1.1,z,.1,2.2,1.1);
  box(0x90e7dd,s*13.74,y+1.64,z,.05,.71,.78);
  rock(brass,s*13.66,y+1,z+.39,.12,.12,.12);
  obstacle(s*13.85,z,.44,1.38);
  for(let j=0;j<10;j++){
   const color=j%2?0xffefca:trim;
   box(color,s*13.31,y+2.8,z-1.62+j*.36,1.55,.06,.36,0,s*.21);
   box(color,s*12.57,y+2.55,z-1.62+j*.36,.07,.2,.36);
  }
 }
 for(const z of [8,13]){
  box(stone,s*10.96,.32,z,1.04,.64,1.1);tree(s*10.96,.6,z,1.32);
  shrub(s*10.96,.83,z,.64);obstacle(s*10.96,z,1.14,1.14);
 }
 // Bench faces the canal; seat at 45 cm.
 for(const z of [10.5,-15]){
  const x=s*13.14,y=height(x,z);
  for(let n=0;n<3;n++)box(wood,x+.15*(n-1),y+.41,z,.135,.08,1.75);
  for(let n=0;n<2;n++)box(wood,x+s*.22,y+.68+n*.17,z,.065,.13,1.75);
  for(let k of [-1,1])box(ink,x,y+.21,z+k*.67,.4,.42,.085);
  obstacle(x,z,.5,1.75);
 }
}
// Market rotunda with a ribbed glass dome.
const arch=new T.TorusGeometry(1,.095,6,18,pi);
for(const [x,z,a] of columns){
 post(stone,x,2.5,z,.5,5,.5);post(brass,x,4.8,z,.74,.46,.74);
 post(ink,x,.45,z,.68,.9,.68);
 place(arch,stone,5.8*sin(a+pi/12),3.35,-15+5.8*cos(a+pi/12),1.53,1.53,1.53,a+pi/12);
}
post(teal,0,5,-15,13,.42,13);post(brass,0,5.31,-15,13.2,.17,13.2);
for(let i=0;i<24;i++){
 const a=i*pi/12;
 place(new T.SphereGeometry(1,2,12,a,pi/12,0,pi/2),[0x37b8ad,0x67dfd2,0x1596ab][i%3],0,5.36,-15,6,5.25,6);
 place(arch,brass,0,5.36,-15,6.05,5.32,.65,a);
}
tower(0,-15,11.4,1.55);
waterfall(0,8,-25,7,true);box(ink,0,3,-26,10,10,1);
const water=mesh(new T.PlaneGeometry(90,90,120,120),new T.MeshStandardMaterial({color:0x13babb,roughness:.27,flatShading:true}),0,-.92,0);
water.rotation.x=-pi/2;
const pos=water.geometry.attributes.position;
for(let i=0;i<pos.count;i++)pos.setZ(i,rand()*.14);
water.geometry.computeVertexNormals();
for(let i=0;i<800;i++)box(0x96f4e8,rand()*34-17,-.786,rand()*40-20,rand()*.66+.09,.009,.028);
const lamps=[];
for(const [x,z,w,d] of decks)box(0xb59475,x,-.85,z,w,1.58,d);
for(let i=-10;i<10;i++)for(let j=-20;j<22;j++){
 if(!decks.some(([x,z,w,d])=>Math.abs(i+.5-x)<w/2&&Math.abs(j+.5-z)<d/2))continue;
 // Stagger half-metre paving joints for a human-scale walking surface.
 for(let n=0;n<2;n++)box(pick([0xf7dcb2,0xeed1a1,0xffeaca,0xe8cca7]),i+.5,-.07,j+.25+n*.5,.994,.14,.494);
 if(Math.abs(i+.5)===1.5) box(teal,(i+.5)*1.22,.006,j+.5,.11,.014,.99);
}
rail(0,21.92,15.9);rail(0,-19.92,13.9);
for(let s of [-1,1]){
 rail(s*7.94,19,5.8,true);rail(s*5.5,16.08,4.9);rail(s*5,-10.1,3.9);
 rail(s*2.87,-9.49,.98,true);rail(s*2.87,-2,1.96,true);
 rail(s*2.87,5.5,.94,true);rail(s*2.87,15.5,.94,true);
 obstacle(s*2.84,-5,.54,9.98);obstacle(s*2.84,10.5,.54,11);
 for(let j of [-9,-6,-3,6,9,12,15]){
  let x=s*2.86;
  box(stone,x,.46,j,.48,.93,.48);box(brass,x,.95,j,.56,.11,.56);
  if(j!==-3&&j!==15){
   box(ink,x,1.02,j+1.5,.13,.1,3);box(stone,x,.21,j+1.5,.45,.42,3);
   for(let k=0;k<5;k++)shrub(x,.48,j+.3+k*.59,.4);
  }
  if(j===12||j===-6){
   post(ink,x,2,j,.12,2.2,.12);
   post(brass,x,3.06,j,.49,.13,.49);
   const lamp=mesh(new T.OctahedronGeometry(.4),new T.MeshBasicMaterial({color:0xffe999}),x,3.59,j);
   lamp.scale.y=1.5;lamps.push(lamp);
   place(roof,teal,x,4.26,j,.86,.52,.86);
   box(ink,x+s*.89,3.45,j,2,.1,.11);
   for(let k=0;k<9;k++)box(k%2?0xed723f:0xf69453,x+s*(.42+.145*k),2.43,j,.15,1.96-.11*Math.abs(k-4),.045);
   box(0xffdf7e,x+s,2.5,j,.56,.56,.065,0,pi/4);
  }
 }
 for(let z of [-1,5])for(let i=4;i<=9;i++){
  obstacle(s*i,z,1,.53);box(ink,s*i,1,z,1,.09,.11);post(brass,s*i,.75,z,.08,.5,.08);
  box(stone,s*i,.24,z,1,.52,.43);shrub(s*i,.6,z,.49);
 }
 for(let z of [-18.22,-11.78]){
  box(stone,s*6.35,.32,z,1.29,.64,3.44);
  obstacle(s*6.35,z,1.29,3.44);
  for(const offset of [-1,0,1])shrub(s*6.35,.97,z+offset,.7);
 }
 tree(s*5,0,-12,1.25);obstacle(s*5,-12,.4,.4);
 tower(s*9.95,21,7,3);
}
const wheel=new T.Group();scene.add(wheel);wheel.position.set(6.55,1.96,-4.5);
const timber=new T.MeshStandardMaterial({color:wood});
for(let i=0;i<16;i++){
 const a=i*pi/8;
 if(i<8){
  const spoke=mesh(cube,timber,0,0,0,wheel);
  spoke.scale.set(.14,5.75,.25);
  spoke.rotation.z=a;
 }
 const paddle=mesh(cube,timber,2.88*cos(a),2.88*sin(a),0,wheel);
 paddle.scale.set(.63,.17,1.3);paddle.rotation.z=a;
}
for(let s of [-1,1])mesh(new T.TorusGeometry(2.7,.16,6,32),timber,0,0,s*.45,wheel);
box(wood,6.55,1.96,-4.5,.42,.42,4);
for(const z of [-3,-6])box(ink,6.55,.43,z,.4,3.6,.4);
const stations=gates.map(([x,z,name])=>{
 box(ink,x,.54,z,.72,1.1,.72);box(brass,x,1.1,z,.87,.09,.87);
 const marker=mesh(new T.OctahedronGeometry(.38),new T.MeshBasicMaterial({color:0xffac20}),x,1.9,z);
 marker.scale.y=1.55;
 return {x,z,name,marker,on:false};
});
for(const [geo,rows] of batches){
 const m=new T.InstancedMesh(geo,matte,rows.length);
 rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
 m.castShadow=m.receiveShadow=true;scene.add(m);
}
// A red fish of projected light crosses the entry path, as in the floor story.
const fish=new T.Group();scene.add(fish);
const glass=new T.MeshBasicMaterial({color:0xe34526,transparent:true,opacity:.76,depthWrite:false});
const body=mesh(new T.SphereGeometry(1,20,8),glass,0,0,0,fish);
body.scale.set(.29,.003,.12);
const tail=mesh(new T.ConeGeometry(.14,.22,3),glass,-.34,0,0,fish);
tail.rotation.z=-pi/2;tail.scale.x=.02;
const petals=Array.from({length:120},()=>[rand()*27-13,rand()*11,rand()*35-18]);
const pollen=new T.BufferGeometry().setFromPoints(petals.map(p=>new T.Vector3(...p)));
scene.add(new T.Points(pollen,new T.PointsMaterial({color:0xfff3a5,size:.06})));
let yaw=0,pitch=0,clock=0,near,done=false,timer,audio,gain;
const keys=new Set(),pad=$('pad'),stick=pad.firstElementChild,stickDir=new T.Vector2();
function reset(){camera.position.set(0,eye,15);yaw=0;pitch=.018}
reset();$('home').onclick=reset;
function notify(msg){
 clearTimeout(timer);$('message').textContent=msg;$('message').hidden=false;
 timer=setTimeout(()=>$('message').hidden=true,3000);
}
function chime(hz){
 if(!audio)return;
 const o=audio.createOscillator(),v=audio.createGain();
 o.frequency.value=hz;v.gain.setValueAtTime(.12,audio.currentTime);
 v.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+2);
 o.connect(v).connect(gain);o.start();o.stop(audio.currentTime+2);
}
$('sound').onclick=async function(){
 if(!audio){
  audio=new AudioContext();gain=audio.createGain();gain.connect(audio.destination);
  const buf=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
  const data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(rand()-.5)*.13;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter();
  src.buffer=buf;src.loop=true;filter.frequency.value=680;src.connect(filter).connect(gain);src.start();
 }
 const on=this.ariaPressed!=='true';this.ariaPressed=String(on);
 $('waves').setAttribute('d',on?'M16 9q3 3 0 6M19 6q6 6 0 12':'m17 10 5 5m0-5-5 5');
 gain.gain.value=on?1:0;if(on){await audio.resume();chime(880)}
};
$('light').onclick=function(){
 const dusk=this.ariaPressed!=='true';this.ariaPressed=String(dusk);
 scene.background.set(dusk?0xf79c80:0x76cdff);scene.fog.color.set(dusk?0xffae81:0xfff4d8);
 sun.color.set(dusk?0xff9853:0xffebc4);sky.color.set(dusk?0xb9a8f5:0xfffaff);
 sky.intensity=dusk ? .86:1.82;sun.position.y=dusk?17:56;renderer.shadowMap.needsUpdate=true;
 lamps.forEach(m=>m.material.color.set(dusk?0xffbb44:0xffe999));
};
function interact(){
 if(!near)return;
 near.on=true;near.marker.material.color.set(0x56ffbe);
 done=stations.every(s=>s.on);chime(done?1046:659);
 notify(done?'三閘齊開，市場後方的瀑布恢復了！':near.name+'已開啟');
 near=null;
}
$('action').onclick=interact;
window.onkeydown=e=>{keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)interact()};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear();updateStick(0,0)};
function drag(target,move,stop){
 let id;
 target.onpointerdown=e=>{
  if(id!=null)return;
  id=e.pointerId;target.setPointerCapture(id);let x=e.clientX,y=e.clientY;
  target.onpointermove=f=>{if(f.pointerId===id){move(f.clientX-x,f.clientY-y,f);x=f.clientX;y=f.clientY}};
 };
 target.onlostpointercapture=()=>{id=null;target.onpointermove=null;stop?.()};
}
drag(renderer.domElement,(x,y)=>{yaw-=x*.005;pitch=T.MathUtils.clamp(pitch-y*.005,-1.12,1.12)});
function updateStick(x,y){
 stickDir.set(x,y).clampLength(0,1);stick.style.transform='translate('+stickDir.x*35+'px,'+stickDir.y*35+'px)';
}
drag(pad,(x,y,e)=>{const b=pad.getBoundingClientRect();updateStick((e.clientX-b.left-57)/35,(e.clientY-b.top-57)/35)},()=>updateStick(0,0));
let jogging=false;
$('pace').onclick=function(){
 jogging=!jogging;this.ariaPressed=String(jogging);
 this.textContent=jogging?'跑':'走';
 notify(jogging?'慢跑 · 3.9 m/s':'步行 · 1.65 m/s');
};
const velocity=new T.Vector2(),origin=new T.Vector2();
function frame(){
 const dt=Math.min(.06,watch.getDelta());clock+=dt;
 const p=camera.position,k=code=>Number(keys.has(code));
 yaw+=(k('ArrowLeft')-k('ArrowRight'))*dt*1.75;
 const v=velocity.set(k('KeyD')-k('KeyA'),k('KeyS')-k('KeyW')+k('ArrowDown')-k('ArrowUp')).add(stickDir).clampLength(0,1);
 const speed=(jogging||k('ShiftLeft')||k('ShiftRight'))?run:walk;
 v.rotateAround(origin,-yaw).multiplyScalar(dt*speed);
 move(p,v.x,v.y);
 camera.rotation.set(pitch,yaw,0,'YXZ');
 fish.position.set(2.16*sin(clock*.74),.013,10.7+.65*cos(clock*.74));
 fish.rotation.y=Math.atan2(.65*sin(clock*.74),2.16*cos(clock*.74));
 tail.position.z=.06*sin(clock*7);
 wheel.rotation.z=clock*(stations[1].on ? .55:.2);
 water.position.z=sin(clock*.75)*.55;
 falls.forEach(({m,gated})=>{m.material.uniforms.time.value=clock;if(gated)m.visible=done});
 pollen.attributes.position.array.forEach((_,i,a)=>{if(i%3===1)a[i]=(petals[(i-1)/3][1]+11-clock*.55%11)%11});
 pollen.attributes.position.needsUpdate=true;
 near=null;
 let target;
 stations.forEach(s=>{
  s.marker.position.y=1.98+sin(clock*2)*.12;s.marker.rotation.y=clock;
  s.distance=Math.hypot(p.x-s.x,p.z-s.z);
  if(!s.on&&(!target||s.distance<target.distance))target=s;
  if(!s.on&&s.distance<2.15)near=s;
 });
 $('action').hidden=!near;
 if(near&&$('action').textContent!=='開啟 · '+near.name)$('action').textContent='開啟 · '+near.name;
 const count=stations.filter(s=>s.on).length;
 const angle=target?Math.atan2(target.x-p.x,p.z-target.z)+yaw:0;
 const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/pi)%8+8)%8];
 const area=Math.abs(p.x)>=10?(p.x>0?'東岸工坊':'西岸花街'):
   p.z< -10?(Math.abs(p.x)<7?'琉璃市場':'花園階梯'):
   p.z>5?'轉移門廣場':'十字橋';
 if($('area').textContent!==area)$('area').textContent=area;
 const text=done?'✓ 千瀑開花　3 / 3':'開啟水閘 '+count+'/3　'+arrow+' '+target.name+' '+Math.ceil(target.distance)+' m';
 if($('goal').textContent!==text)$('goal').textContent=text;
 renderer.render(scene,camera);
}
const watch=new T.Clock();
renderer.setAnimationLoop(frame);
