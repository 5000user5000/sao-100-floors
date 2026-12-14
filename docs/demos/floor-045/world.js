// Floor 045 — original procedural scenery. MIT. AI-assisted, v0.2.
import * as T from '../floor-041/three.module.min.js';
const $ = id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera( viewFov(),1,.055,300);
function viewFov(){return innerWidth<innerHeight?79:60}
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
for(const s of [-1,1]){
 tower(8*s,-17,10,3);tower(16*s,-22,15,4);
 for(let i=0;i<13;i++){
  const z=i*4-24,x=(17+rand()*3)*s,h=4+rand()*6;
  box(pick([stone,0xffb483,0xffd7ae,0xfc9f78]),x,h/2-1,z,6,h+2,4);
  box(ink,x,h,z,6.6,.3,4.3);place(roof,pick([teal,0x207784,0xb84e35]),x,h+1.6,z,8,3.3,6);
  for(let y=1;y<h-1;y+=2.65){
   box(wood,x-3*s,y-1,z,.48,.16,4);
   for(let j of [-1,1])box(ink,x-3*s,y,z+j,.14,1.57,.86);
  }
  if(Math.abs(z)>4)tree(12*s,-.6,z,1.6);
 }
}
// Market rotunda with a ribbed glass dome.
const arch=new T.TorusGeometry(1,.095,6,18,pi);
for(let k=0;k<12;k++){
 const a=(k+.5)*pi/6,x=sin(a)*6,z=cos(a)*6-15;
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
const paths=[[0,3,6,30],[0,2,26,6],[0,-15,14,10],[0,19,17,6]];
for(const [x,z,w,d] of paths)box(0xb59475,x,-.85,z,w,1.58,d);
for(let i=-13;i<13;i++)for(let j=-20;j<22;j++){
 if(!paths.some(([x,z,w,d])=>Math.abs(i+.5-x)<w/2&&Math.abs(j+.5-z)<d/2))continue;
 box(pick([0xf7dcb2,0xeed1a1,0xffeaca,0xe8cca7]),i+.5,-.07,j+.5,.985,.14,.985);
 if(Math.abs(i+.5)===1.5) box(teal,(i+.5)*1.22,.006,j+.5,.11,.014,.99);
}
const lamps=[];
for(let s of [-1,1]){
 for(let j of [-9,-6,-3,6,9,12,15]){
  let x=s*2.86;
  box(stone,x,.46,j,.48,.93,.48);box(brass,x,.95,j,.56,.11,.56);
  if(j!==-3&&j!==15){
   box(ink,x,.71,j+1.5,.16,.12,3);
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
 for(let z of [-1,5])for(let i=4;i<=12;i++){
  box(stone,s*i,.24,z,1,.52,.43);shrub(s*i,.6,z,.49);
 }
 for(let i=-2;i<=2;i++){
  box(stone,s*6.35,.32,-15+i*1.7,1.4,.64,1.65);
  shrub(s*6.35,.97,-15+i*1.7,1);
 }
 tree(s*5,0,-12,1.25);
 tower(s*9,21,7,3);
}
const wheel=new T.Group();scene.add(wheel);wheel.position.set(10,2.05,-4.5);
const timber=new T.MeshStandardMaterial({color:wood});
for(let i=0;i<16;i++){
 let a=i*pi/8;
 mesh(cube,timber,0,0,0,wheel).scale.set(.14,5.75,.25);
 wheel.children.at(-1).rotation.z=a;
 const paddle=mesh(cube,timber,2.88*cos(a),2.88*sin(a),0,wheel);
 paddle.scale.set(.63,.17,1.3);paddle.rotation.z=a;
}
for(let s of [-1,1])mesh(new T.TorusGeometry(2.7,.16,6,32),timber,0,0,s*.45,wheel);
box(wood,10,2.05,-4.5,.42,.42,4);
for(const z of [-3,-6])box(ink,10,.48,z,.4,3.6,.4);
const stations=[[-10,2,'花槽村支渠'],[10,2,'研磨工坊'],[0,-12.5,'市場總閘']].map(([x,z,name])=>{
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
const petals=Array.from({length:120},()=>[rand()*27-13,rand()*11,rand()*35-18]);
const pollen=new T.BufferGeometry().setFromPoints(petals.map(p=>new T.Vector3(...p)));
scene.add(new T.Points(pollen,new T.PointsMaterial({color:0xfff3a5,size:.06})));
let yaw=0,pitch=0,clock=0,near,done=false,timer,audio,gain;
const keys=new Set(),pad=$('pad'),stick=pad.firstElementChild,stickDir=new T.Vector2();
function reset(){camera.position.set(0,1.67,15);yaw=0;pitch=.055}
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
window.onblur=()=>{keys.clear();stickDir.set(0,0)};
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
function walkable(x,z){
 return paths.some(([a,b,w,d])=>Math.abs(x-a)<w/2-.5&&Math.abs(z-b)<d/2-.5)
 &&!stations.some(s=>Math.hypot(s.x-x,s.z-z)<.85)
 && !(Math.abs(x)>1.03&&Math.abs(z+9.2)<.62)&&Math.hypot(x,z+15)>1.1 && !(z< -10&&Math.abs(x)>4.1);
}
function frame(){
 const dt=Math.min(.06,watch.getDelta());clock+=dt;
 const p=camera.position,k=code=>Number(keys.has(code));
 yaw+=(k('ArrowLeft')-k('ArrowRight'))*dt*1.75;
 const v=new T.Vector2(k('KeyD')-k('KeyA'),k('KeyS')-k('KeyW')+k('ArrowDown')-k('ArrowUp')).add(stickDir).clampLength(0,1);
 v.rotateAround(new T.Vector2(),-yaw).multiplyScalar(dt*5);
 if(walkable(p.x+v.x,p.z))p.x+=v.x;
 if(walkable(p.x,p.z+v.y))p.z+=v.y;
 camera.rotation.set(pitch,yaw,0,'YXZ');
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
  if(!s.on&&s.distance<3)near=s;
 });
 $('action').hidden=!near;
 if(near&&$('action').textContent!=='開啟 · '+near.name)$('action').textContent='開啟 · '+near.name;
 const count=stations.filter(s=>s.on).length;
 const angle=target?Math.atan2(target.x-p.x,p.z-target.z)+yaw:0;
 const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/pi)%8+8)%8];
 const text=done?'✓ 千瀑開花　3 / 3':'開啟水閘 '+count+'/3　'+arrow+' '+target.name+' '+Math.ceil(target.distance)+' m';
 if($('goal').textContent!==text)$('goal').textContent=text;
 renderer.render(scene,camera);
}
const watch=new T.Clock();
renderer.setAnimationLoop(frame);
