// MIT · AI-assisted · Floor 045 scale study
import * as T from '../floor-041/three.module.min.js';
import {R,eye,roofY,places,height,ground,walk,clamp} from './map.mjs';
import {build} from './landscape.js';

const $=id=>document.getElementById(id);
const scene=new T.Scene();
const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
const canvas=renderer.domElement;
document.body.append(canvas);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
const sun=new T.DirectionalLight(0xfff3d2,1.85);
sun.position.set(-2200,3800,1700);
scene.add(new T.HemisphereLight(0xfff9eb,0x9abed6,1.68),sun);
const ceiling=build(scene);
const atlas=new T.OrthographicCamera(-1,1,1,-1,1,20000);
const pov=new T.PerspectiveCamera(63,1,.095,8000);
const fog=new T.FogExp2(0xd1e4e7,.00042);
const cursor=new T.Vector3(),center=new T.Vector3(0,55,0);
const keys=new Set(),stick=new T.Vector2(),fingers=new Map();
let mode='map',yaw=0,tilt=0,zoom=1,span=1,place=0,fast=false,rise=0;
let named=true,gridOn=false,spacing=100,frames=0,elapsed=0,last=performance.now();
const grid=new T.Group();
scene.add(grid);
function updateGrid(step){
 if(spacing===step&&grid.children.length)return;
 spacing=step;
 for(const m of [...grid.children]){m.geometry.dispose();m.material.dispose();grid.remove(m)}
 const pts=[];
 for(let a=-Math.floor((R-1)/step)*step;a<R;a+=step){
  const b=Math.sqrt(R*R-a*a);
  pts.push(a,275,-b,a,275,b,-b,275,a,b,275,a);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 grid.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:0x112f3f,transparent:true,opacity:.42,depthTest:false})));
}
let cachedMap;
function resize(){
 cachedMap=null;
 const w=innerWidth,h=innerHeight;
 renderer.setSize(w,h);pov.aspect=w/h;pov.fov=w<h?75:63;pov.updateProjectionMatrix();
 span=R*2/Math.min(w*.91,h*.79)/zoom;
 Object.assign(atlas,{left:-w*span/2,right:w*span/2,top:h*span/2,bottom:-h*span/2});
 atlas.updateProjectionMatrix();
 const step=span>3.4?500:span>.57?100:10;
 if(gridOn)updateGrid(step);
 const length=[10,20,50,100,200,500,1000,2000].find(n=>n/span>=58)||2000;
 $('scale').style.width=length/span+'px';$('scale').textContent=length>=1000?length/1000+' km':length+' m';
 $('grid').textContent=gridOn?'格線 '+step+' m':'格線';
}
function setZoom(v){zoom=clamp(v,1,105);resize()}
function resetMap(){center.set(0,55,0);setZoom(1)}
function spawn(index){
 place=index;
 const [,x,z,angle]=places[index];
 cursor.set(x,height(x,z)+eye,z);
 yaw=angle;tilt=.015;
}
function stop(){
 keys.clear();fingers.clear();stick.set(0,0);rise=0;
 $('pad').firstElementChild.style.transform='';
}
function switchMode(next){
 stop();
 cachedMap=null;
 if(next==='walk')spawn(place);
 if(next==='fly'){
  if(mode==='map')cursor.set(center.x,Math.max(215,ground(center.x,center.z)+42),center.z);
  else if(mode==='walk')cursor.y+=65;
  yaw=0;tilt=-.55;
  if(Math.hypot(cursor.x,cursor.z)<165){
   cursor.set(0,220,510);tilt=-.22;
  }
 }
 if(next==='map')resetMap();
 mode=next;document.body.className=mode;
 grid.visible=gridOn&&mode==='map';ceiling.visible=mode!=='map';
 scene.fog=mode==='map'?null:fog;
 for(const b of document.querySelectorAll('[data-mode]'))b.ariaPressed=String(b.dataset.mode===mode);
 $('hint').textContent=mode==='map'?'拖曳平移 · 滾輪縮放 · 點地名落地':mode==='fly'?'WASD 移動 · Q / E 升降 · 拖曳轉向':'WASD 移動 · Shift 慢跑 · 拖曳轉向';
 $('speed').textContent=mode==='fly'?'高速':'慢跑';
 $('speed').ariaPressed='false';fast=false;
 $('grid').hidden=mode!=='map';
 $('reset').textContent=mode==='map'?'歸位':'返回';
}
function land(i){
 place=i;
 if($('dest').open)$('dest').close();
 switchMode('walk');
}
const labels=places.map(([name,x,z,,desc],i)=>{
 const row=document.createElement('button');
 row.innerHTML=name+'<span>X '+x+'　Z '+z+'</span>';
 row.title=desc;row.onclick=()=>land(i);$('list').append(row);
 const tag=document.createElement('button');tag.textContent=name;tag.onclick=()=>land(i);
 $('labels').append(tag);return tag;
});
const point=new T.Vector3();
function annotate(camera){
 const taken=[];
 // Order landmarks before adjacent shops. Hide overlapping tags on narrow screens.
 for(const i of [6,0,11,13,9,12,8,4,3,5,10,7,14,1,2]){
  const tag=labels[i],[name,x,z]=places[i];
  const dist=Math.hypot(cursor.x-x,cursor.z-z);
  if(!named||(mode!=='map'&&(dist<18||dist>1750))){tag.hidden=true;continue}
  point.set(x,ground(x,z)+(mode==='map'?3:Math.min(68,dist*.17)),z).project(camera);
  const a=(1+point.x)*innerWidth/2,b=(1-point.y)*innerHeight/2;
  const w=name.length*7+13;
  const covered=taken.some(([x,y,r])=>Math.abs(a-x)<r+w&&Math.abs(b-y)<35);
  tag.hidden=covered||point.z>1||point.z< -1||a<w||a>innerWidth-w||
    b<84||b>innerHeight-55||(a>innerWidth-w-86&&b<380);
  if(!tag.hidden){
   tag.style.left=a+'px';tag.style.top=b+'px';taken.push([a,b,w]);
  }
 }
}
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>switchMode(b.dataset.mode);
$('tags').onclick=()=>{$('tags').ariaPressed=String(named=!named)};
$('grid').onclick=()=>{
 gridOn=!gridOn;grid.visible=gridOn;$('grid').ariaPressed=String(gridOn);resize();
};
$('speed').onclick=()=>{$('speed').ariaPressed=String(fast=!fast)};
$('jump').onclick=()=>{stop();$('dest').showModal()};
$('close').onclick=()=>$('dest').close();
$('reset').onclick=()=>switchMode('map');
$('plus').onclick=()=>setZoom(zoom*1.6);
$('minus').onclick=()=>setZoom(zoom/1.6);
window.onresize=resize;window.onblur=stop;
window.onkeydown=e=>{if(!$('dest').open)keys.add(e.code)};
window.onkeyup=e=>keys.delete(e.code);
canvas.onwheel=e=>{if(mode==='map')setZoom(zoom*Math.exp(-e.deltaY*.0015))};
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
};
canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
canvas.onpointermove=e=>{
 const p=fingers.get(e.pointerId);if(!p)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(mode==='map'){
  if(fingers.size===2){
   const other=[...fingers.values()].find(q=>q!==p);
   const before=p.distanceTo(other);
   if(before>1)setZoom(zoom*Math.hypot(e.clientX-other.x,e.clientY-other.y)/before);
  }else{
   center.x=clamp(center.x-dx*span,-R,R);
   center.z=clamp(center.z-dy*span,-R,R);
  }
 }else{
  yaw-=dx*.005;tilt=clamp(tilt-dy*.005,-1.5,1.5);
 }
 p.set(e.clientX,e.clientY);
};
const pad=$('pad');
function steer(e){
 const b=pad.getBoundingClientRect();
 stick.set((e.clientX-b.left-55)/35,(e.clientY-b.top-55)/35).clampLength(0,1);
 pad.firstElementChild.style.transform='translate('+stick.x*35+'px,'+stick.y*35+'px)';
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)};
pad.onlostpointercapture=()=>{stick.set(0,0);pad.firstElementChild.style.transform=''};
for(const id of ['up','down']){
 $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);rise=id==='up'?1:-1};
 $(id).onlostpointercapture=()=>rise=0;
}
const dir=new T.Vector2(),zero=new T.Vector2(),key=s=>+keys.has(s);
function travel(dt){
 const quick=fast||key('ShiftLeft')||key('ShiftRight');
 const speed=mode==='fly'?(quick?320:88):(quick?3.9:1.65);
 yaw+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.65;
 dir.set(key('KeyD')-key('KeyA'),key('KeyS')-key('KeyW')+key('ArrowDown')-key('ArrowUp'))
    .add(stick).clampLength(0,1).rotateAround(zero,-yaw).multiplyScalar(dt*speed);
 if(mode==='walk'){
  walk(cursor,dir.x,dir.y);
  cursor.y=T.MathUtils.damp(cursor.y,height(cursor.x,cursor.z)+eye,24,dt);
 }else{
  cursor.x+=dir.x;cursor.z+=dir.y;
  const ratio=Math.max(1,Math.hypot(cursor.x,cursor.z)/(R+230));
  cursor.x/=ratio;cursor.z/=ratio;
  cursor.y=clamp(cursor.y+(key('KeyE')-key('KeyQ')+rise)*dt*speed,ground(cursor.x,cursor.z)+4,roofY-6);
 }
 pov.position.copy(cursor);pov.rotation.set(tilt,yaw,0,'YXZ');
}
function frame(now){
 const dt=Math.min(.1,(now-last)/1000);elapsed+=(now-last)/1000;last=now;frames++;
 const map=mode==='map',camera=map?atlas:pov;
 if(map){
  const signature=[center.x,center.z,named].join(',');
  if(cachedMap===signature){elapsed=0;frames=0;return}
  cachedMap=signature;
  atlas.position.set(center.x,8000,center.z+.001);atlas.lookAt(center);
 }else if(!$('dest').open)travel(dt);
 renderer.render(scene,camera);
 if(elapsed>.1||map)annotate(camera);
 if(map||elapsed>.45||!$('fps').textContent){
  const p=map?center:cursor;
  const closest=places.reduce((a,b)=>Math.hypot(a[1]-p.x,a[2]-p.z)<Math.hypot(b[1]-p.x,b[2]-p.z)?a:b);
  $('name').textContent=map?'直徑 5.6 km · 24.63 km²':closest[0];
  $('coords').textContent='X '+Math.round(p.x)+'　Y '+(map?ground(p.x,p.z):p.y).toFixed(1)+'　Z '+Math.round(p.z);
  $('fps').textContent=map?'北 ↑　中心地面':(mode==='fly'?'自由飛行':'視點高度')+' · '+Math.round(frames/Math.max(.01,elapsed))+' FPS';
  elapsed=0;frames=0;
 }
}
spawn(0);switchMode('map');renderer.setAnimationLoop(frame);
