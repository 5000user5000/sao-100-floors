import * as T from 'three';
import {TownAudioEngine} from '../floor-001/town-audio.js';
import {profile,fork,join,door,advance,clamp,gate,extent,district,meadowY,lakes,bell,mirror,piers,spires,mill,trails,barriers} from './routes.mjs';
import {buildWorld,createTownPBRMaterials} from './world.js';
import {interior} from './interior.js';
import {actor,prepareActors} from './humanoid.js';
import {beast} from './figures.js';
import {climate,weatherTypes} from './weather.mjs';
import {battleRecord} from './practice.mjs';
import {gallery} from './gallery.js';
import {Score} from './score.mjs';
import {entrance} from './entry.js';
import {partyNames,residents,closestResident,avoidResidents,conversation} from './plaza.mjs';

const $=id=>document.getElementById(id);
$('playerName').textContent=partyNames.player;
const world=$('world'),panel=$('panel'),sheet=$('mapSheet');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.055,430);
const renderer=new T.WebGLRenderer({canvas:world,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
function resize(){
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,1850/innerWidth));
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
// The shared town loader resolves PBR files relative to the document.
// Restrict the redirect to the synchronous material construction.
function townMaterials(wind){
  const data=$('pbr040'),packed=data?JSON.parse(data.textContent):{};
  data?.remove();
  T.DefaultLoadingManager.setURLModifier(url=>{
    const match=/^\.\/textures\/pbr\/([\w.-]+\.webp)(?:\?.*)?$/.exec(url);
    if(!match)return url;
    return packed[match[1]]||'../floor-001/'+url.slice(2);
  });
  try{return createTownPBRMaterials(wind)}
  finally{T.DefaultLoadingManager.setURLModifier(undefined)}
}
const wind={value:0},mats=townMaterials(wind);
const updateWorld=buildWorld(scene,wind,mats);
try{await prepareActors()}catch(err){console.warn('角色載入失敗，使用備用模型',err)}
const player=actor(),keys=new Set(),audio=new TownAudioEngine(),score=new Score(),weather=climate();
scene.add(player.root);
const places=[
  ['轉移門廣場',3],['林緣城門',19],
  ['高地草原',39,0,.05,.03],['風車丘',47,-13,.43,-.18],
  ['湖畔花野',69,30,-.08,.16],['古拱遺跡',108,-20,-.2,-.145],
  ['金葉鐘丘',173,-33,.47,-.18],['碧鏡湖',225,52,-.13,.005],
  ['五拱水道',281,5,.02,-.16],['赤岩隘口',359,-5,-.2,-.05],
  ['岩橋',fork+11,0,.18,.079,'bridge'],['溪谷',fork+13,0,.16,.26,'creek'],
  ['迷宮塔前',join+5],['迴轉石階','stairs'],['守門廳','guard'],['守層王房','boss']
];
let p,yaw,pitch,distance,time=0,stride=0,walk=0,drag=null,pinch=0,sound=false,toast;
function moveTo(i){
  keys.clear();drag=null;nearest=null;
  clearTimeout(toast);$('notice').textContent='';
  const [name,s,x=0,angle=0,tilt=.19,lane=null]=places[i];
  if(typeof s==='string'){dungeon.enter(s);return}
  const q=lane?profile(s,lane):{x,y:meadowY(x,s)};
  p={x:q.x,s,y:q.y,lane};
  yaw=angle;pitch=i===0?.04:tilt;distance=i===0?5.5:5.8;
  player.root.rotation.y=Math.PI+yaw;
  $('zone').textContent=name;
}
function menu(title,text,options){
  keys.clear();drag=null;
  $('heading').textContent=title;$('report').textContent=text;
  $('options').replaceChildren();
  for(const [label,fn] of options){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=()=>{panel.close();fn()};$('options').append(b);
  }
  panel.showModal();
}
const book=battleRecord();
const dungeon=interior({renderer,camera,mats,keys,menu,town:audio,score,book,exit:()=>moveTo(0)});
const display=gallery(renderer,()=>{drag=null;keys.clear();dungeon.syncAudio(sound)});
function inspect(i){
  keys.clear();drag=null;score.enable(false);audio.setMuted(true);display.show(i);
}
function setSound(enabled){
  sound=enabled;
  if(sound){audio.init();score.start(audio.ctx)}
  dungeon.syncAudio(sound);$('sound').textContent=sound?'關閉聲音':'開啟聲音';
}
$('sound').onclick=()=>setSound(!sound);
const entry=entrance({renderer,scene,camera,audio,finish(enabled,boss){
  keys.clear();setSound(enabled);
  if(boss)dungeon.enter('boss');
}});
$('reset').onclick=()=>dungeon.active?dungeon.pause():moveTo(0);
$('models').onclick=()=>inspect(0);
$('sky').onclick=()=>menu('戶外天候','光照、風與能見度會隨天候轉變。',[
  ['自動變化',()=>weather.select('auto')],...weatherTypes.map(w=>[w.label,()=>weather.select(w.id)])
]);
const talk=$('talk'),names=$('townNames');
let speaker=null,greetAt=0,skyLabel='',tap=null;
function cursor(g,color,h){
  const tip=new T.Mesh(new T.ConeGeometry(.085,.145,4),new T.MeshBasicMaterial({color}));
  tip.rotation.x=Math.PI;tip.position.y=h;g.add(tip);return tip;
}
const pool=residents.map(person=>{
  const r=actor(person.model),button=document.createElement('button');
  scene.add(r.root);r.root.position.set(person.x,0,-person.s);
  r.root.rotation.y=-Math.sign(person.x)*.86;
  const tip=cursor(r.root,0x8fee55,1.98);
  button.textContent=person.name;
  const job=document.createElement('span');job.textContent=' · '+person.job;button.append(job);
  button.hidden=true;
  button.onclick=()=>speak(person);names.append(button);
  return {person,r,button,tip};
});
function directory(){
  menu('轉移門廣場','選一位交談，也可以直接點選街上的人名。',[
    ...residents.map(person=>[person.name+'　／　'+person.job,()=>speak(person)]),
    ['離開',()=>{}]
  ]);
}
function leave(){
  keys.clear();drag=tap=null;speaker=null;
  player.root.visible=true;document.body.classList.remove('talking');
  talk.close();
}
$('leaveTalk').onclick=leave;
talk.oncancel=e=>{e.preventDefault();leave()};
function speak(person){
  if(entry.active||dungeon.active||display.active||p.s>gate)return;
  keys.clear();drag=tap=null;fingers.clear();
  speaker=person;greetAt=time;
  document.body.classList.add('talking');player.root.visible=false;
  $('speaker').textContent=person.name;$('trade').textContent=person.job;
  const [words,options]=conversation(person.id,book.crystals,skyLabel);
  $('words').textContent=words;
  const responses=$('responses');responses.replaceChildren();
  function option(label,fn){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=fn;responses.append(b);
  }
  for(const [label,key] of options)option(label,()=>{
    if(key==='normal'||key==='extra'){
      book.reserveCrystal(key==='extra');
      $('words').textContent=key==='extra'?'收好了。每場練習開場有三枚，受傷時按 F 使用。':'好，幫你改回每場兩枚。';
      responses.replaceChildren();option('謝謝，回到廣場',leave);
      responses.firstChild.focus();if(sound)audio.playNpcPing();return;
    }
    leave();
    if(key==='wolf'||key==='boar')inspect(key==='wolf'?2:3);
    else if(key==='bridge'||key==='creek')moveTo(places.findIndex(place=>place[5]===key));
    else dungeon.enter(key);
  });
  option('再見',leave);
  talk.showModal();responses.firstChild.focus({preventScroll:true});
  if(sound)audio.playNpcPing();
}
const projected=new T.Vector3();
function nameplates(){
  const active=closestResident(p);
  camera.updateMatrixWorld();
  const boxes=[];
  const compact=innerWidth<650;
  for(const {person,button} of pool){
    if(entry.active||speaker||p.s>gate){button.hidden=true;continue}
    projected.set(person.x,2.14,-person.s).project(camera);
    let x=(projected.x+1)*innerWidth/2;
    let y=(1-projected.y)*innerHeight/2;
    const edge=compact?32:72;
    if(Math.abs(projected.z)>=1||x<0||x>innerWidth||y>innerHeight-52){
      button.hidden=true;continue;
    }
    x=clamp(x,edge+3,innerWidth-edge-3);
    for(const [a,b] of boxes)if(Math.abs(x-a)<edge*2+8&&Math.abs(y-b)<33)y=b-34;
    if(y<32){button.hidden=true;continue}
    boxes.push([x,y]);
    button.style.left=x+'px';button.style.top=y+'px';button.hidden=false;
    button.classList.toggle('close',active===person);
  }
}
const mobs=[];
for(const [lane,s,offset,phase,wolf=lane==='bridge'] of [
  ['bridge',fork+19,0,0],['bridge',fork+46,0,1],['creek',fork+20,0,.3],
  ['creek',fork+23,1.65,2],['creek',fork+49,-1,3],
  [null,196,-44,.2,false],[null,227,15,3,true],[null,270,35,1,false],
  [null,294,-33,1,true],[null,343,8,2,false],[null,387,6,.5,true],
  [null,58,-15,1,false],[null,95,-30,.1,true],[null,72,21,.7,false],[null,118,9,2,true]]){
  const r=beast(wolf?'wolf':'boar');
  scene.add(r.root);const tip=cursor(r.root,0xff603e,1.91);
  mobs.push({r,lane,s,offset,phase,tip,index:wolf?2:3});
}
let nearest=null;
function population(dt){
  nearest=null;let closest=12;
  for(const {person,r,tip} of pool){
    const dx=p.x-person.x,dz=person.s-p.s;
    const speaking=speaker===person;
    const angle=speaking?-Math.sign(person.x)*1.1:Math.hypot(dx,dz)<4.8?
      Math.atan2(dx,dz):-Math.sign(person.x)*.86;
    const delta=angle-r.root.rotation.y;
    r.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(speaking?1:1-Math.exp(-dt*7));
    tip.visible=!speaking;
    const nod=speaking?Math.sin(Math.min(1,time-greetAt)*Math.PI):0;
    r.pose(time+person.model,0,0,null,0,nod);
  }
  for(const b of mobs){
    const cycle=(time*(b.index===2?.50:.39)+b.phase)%(2*Math.PI);
    const travel=Math.min(cycle/4.7,1),angle=travel*2*Math.PI-Math.PI/2;
    const s=b.s+Math.sin(angle)*2.45;
    const pause=cycle>4.7?Math.sin((cycle-4.7)*Math.PI/(Math.PI*2-4.7)):0;
    const ground=u=>b.lane?profile(u,b.lane):{x:0,y:meadowY(b.offset,u)};
    const q=ground(s),q2=ground(s+.1);
    const r=b.r;
    r.root.position.set(q.x+b.offset,q.y,-s);
    const dir=Math.atan2((q2.x-q.x)*10,-1)+(Math.cos(angle)<0?Math.PI:0);
    r.root.rotation.order="YXZ";
    r.root.rotation.x=Math.atan((q2.y-q.y)*10)*Math.cos(r.root.rotation.y);
    r.root.rotation.y+=Math.atan2(Math.sin(dir-r.root.rotation.y),Math.cos(dir-r.root.rotation.y))*Math.min(1,dt*5);
    const dist=player.root.position.distanceTo(r.root.position);
    const alert=b.index===2?clamp((6-dist)/3,0,1):0;
    r.pose(time+b.phase,time*4+b.phase,Math.abs(Math.cos(angle)),Math.max(pause,alert));
    b.tip.position.y=1.85+.05*Math.sin(time*2);
    if(p.lane===b.lane&&dist<closest){closest=dist;nearest=b}
  }
}
function map(canvas,big=false){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const scale=big?(h-105)/door:4.15;
  const pt=(x,s)=>big?[w/2+x*scale,h-58-s*scale]:[w/2+(x-p.x)*scale,h/2+(p.s-s)*scale];
  c.clearRect(0,0,w,h);
  c.fillStyle='#0d2230';c.fillRect(0,0,w,h);
  c.strokeStyle='#1b3948';c.lineWidth=1;
  for(let i=-300;i<door+70;i+=20){
    c.beginPath();c.moveTo(...pt(i,door+60));c.lineTo(...pt(i,-50));c.stroke();
    c.beginPath();c.moveTo(...pt(-280,i));c.lineTo(...pt(280,i));c.stroke();
  }
  c.beginPath();
  for(let s=gate;s<=fork;s+=2)c.lineTo(...pt(-extent(s),s));
  for(let s=fork;s>=gate;s-=2)c.lineTo(...pt(extent(s),s));
  c.closePath();c.fillStyle='#245049';c.fill();c.strokeStyle='#50846c';c.lineWidth=2;c.stroke();
  function dot(x,s,r,color){
    c.beginPath();c.arc(...pt(x,s),r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  for(const l of lakes)dot(l.x,l.s,l.r*scale,'#3796ac');
  for(const b of [...piers,...spires])dot(b.x,b.s,b.r*scale,b.h?'#b97050':'#bfc6ad');
  const line=(path,color,width)=>{
    c.beginPath();for(const [x,s] of path)c.lineTo(...pt(x,s));
    c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.stroke();
  };
  for(const [i,path] of trails.entries())line(path,i?'#bfba87':'#f0d192',i?3:6);
  line([[0,0],[0,gate]],'#f0d192',10);line([[0,join],[0,door]],'#f0d192',10);
  for(const lane of ['creek','bridge']){
    const points=[];
    for(let s=fork;s<=join;s++)points.push([profile(s,lane).x,s]);
    line(points,lane==='bridge'?'#efcb83':'#7cdbde',6);
  }
  for(const [x,s] of [[0,3],[0,gate],[mill.x,mill.s],[32,69],[-16,126],[bell.x,bell.s],[52,225],[0,322],[0,380],[0,fork],[0,door]]){
    dot(x,s,8,'#162a35');dot(x,s,5,'#ffe1a4');
  }
  for(const b of mobs){
    const v=b.r.root.position;dot(v.x,-v.z,big?4.5:6,'#ff8f63');
  }
  if(!big)for(const person of residents)dot(person.x,person.s,6,'#96ef96');
  if(big){
    c.font='bold 23px sans-serif';c.lineWidth=6;c.textBaseline='middle';
    for(const [a,x,s,offset] of [['迷宮塔',0,door,30],['岩橋',-9,fork+17,-103],['溪谷',9,fork+17,103],
        ['赤岩隘口',0,380,181],['五拱水道',0,322,-178],
        ['碧鏡湖',mirror.x,mirror.s,126],['金葉鐘丘',bell.x,bell.s,-132],
        ['古拱遺跡',-16,126,-117],['高地草原',0,105,158],['風車丘',-32,76,-90],
        ['湖畔花野',32,69,96],['林緣城門',0,gate,100],['轉移門廣場',0,3,-114]]){
      const [u,v]=pt(x,s),dir=Math.sign(offset);
      line([[x,s],[x+(offset-dir*(a.length*12+9))/scale,s]],'#72928e',2);
      c.textAlign=a==='迷宮塔'?'left':'center';
      c.strokeStyle='#102532';c.lineWidth=6;c.strokeText(a,u+offset,v);
      c.fillStyle='#fff4da';c.fillText(a,u+offset,v);
    }
  }
  c.save();c.translate(...pt(p.x,p.s));c.rotate(-yaw);
  c.beginPath();c.moveTo(0,-18);c.lineTo(12,13);c.lineTo(0,8);c.lineTo(-12,13);c.closePath();
  c.strokeStyle='#173446';c.lineWidth=4;c.stroke();c.fillStyle='#ffffff';c.fill();c.restore();
}
for(const [i,[name]] of places.entries()){
  const b=document.createElement('button');
  b.textContent=String(i+1).padStart(2,'0')+'　'+name;b.onclick=()=>{sheet.close();moveTo(i)};
  $('stops').append(b);
}
$('places').onclick=()=>{keys.clear();map($('plan'),true);sheet.showModal()};
$('closeMap').onclick=()=>sheet.close();
function action(){
  if(dungeon.active)dungeon.interact();
  else if(p.s>=join)dungeon.enter('stairs');
  else if(p.s<=gate){
    const person=closestResident(p);
    if(person)speak(person);else directory();
  }
  else if(nearest)inspect(nearest.index);
  else $('places').click();
}
$('action').onclick=action;
const movement=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
addEventListener('keydown',e=>{
  if(entry.active){entry.key(e);return}
  if(talk.open){if(!e.repeat&&e.code==='KeyE')leave();return}
  if(panel.open||sheet.open)return;
  if(movement.includes(e.code)||e.code==='Space')e.preventDefault();
  if(display.active){if(!e.repeat)display.key(e.code);return}
  if(dungeon.active){
    if(movement.includes(e.code))dungeon.moveKey();
    if(e.code==='Escape')e.preventDefault();
    if(!e.repeat)dungeon.key(e.code);
  }else if(!e.repeat){
    if(e.code==='KeyN'&&p.s<=gate)directory();
    if(e.code==='KeyM')$('places').click();
    if(e.code==='KeyV')inspect(0);
    if(e.code==='KeyT')$('sky').click();
    if(e.code==='KeyE')action();
    if(e.code==='KeyQ'){yaw=0;pitch=.11}
  }
  if(!panel.open&&!sheet.open&&!talk.open&&!display.active)keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
const fingers=new Map();
addEventListener('blur',()=>{drag=null;keys.clear();fingers.clear()});
world.oncontextmenu=e=>e.preventDefault();
world.onpointerdown=e=>{
  world.setPointerCapture(e.pointerId);
  tap=!dungeon.active&&!display.active&&p.s<=gate&&e.button===0&&!fingers.size?[e.clientX,e.clientY]:null;
  if(dungeon.fighting&&e.button===0&&e.pointerType==='mouse'){dungeon.left(true);return}
  drag=[e.clientX,e.clientY];fingers.set(e.pointerId,drag);pinch=0;
};
function zoom(d){
  if(display.active)display.zoom(d);
  else if(dungeon.active)dungeon.zoom(d);
  else distance=clamp(distance+d*.004,1.9,6.8);
}
world.onwheel=e=>zoom(e.deltaY);
world.onpointermove=e=>{
  if(!drag||!fingers.has(e.pointerId))return;
  if(tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>7)tap=null;
  const pos=[e.clientX,e.clientY],dx=pos[0]-drag[0],dy=pos[1]-drag[1];
  fingers.set(e.pointerId,pos);drag=pos;
  if(fingers.size===2){
    const [a,b]=fingers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(pinch)zoom((pinch-d)*3);pinch=d;return;
  }
  if(display.active)display.drag(dx,dy);
  else if(dungeon.active)dungeon.drag(dx,dy);
  else {yaw-=dx*.006;pitch=clamp(pitch+dy*.005,-.48,1.03)}
};
world.onpointerup=e=>{
  if(!tap||!fingers.has(e.pointerId))return;
  tap=null;
  const ray=new T.Raycaster();
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
  let hit=null,depth=Infinity;
  for(const {person,r} of pool){
    const point=r.root.position.clone();point.y=.96;
    const at=ray.ray.intersectBox(new T.Box3().setFromCenterAndSize(point,new T.Vector3(1,2,1)),new T.Vector3());
    if(at&&camera.position.distanceTo(at)<depth){
      hit=person;depth=camera.position.distanceTo(at);
    }
  }
  if(hit)speak(hit);
};
world.onlostpointercapture=e=>{
  fingers.delete(e.pointerId);drag=fingers.values().next().value||null;pinch=0;
  dungeon.left(false);dungeon.release();
};
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{dungeon.moveKey();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
  b.onlostpointercapture=()=>keys.delete(b.dataset.key);
}
function move(dt){
  const key=(a,b)=>+(keys.has(a)||keys.has(b));
  const side=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
  const forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
  const speed=key('ShiftLeft','ShiftRight')?10:5.5;
  const len=Math.hypot(forward,side)||1;
  const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*dt*speed/len;
  const ds=(forward*Math.cos(yaw)+side*Math.sin(yaw))*dt*speed/len;
  const next=advance(p,dx,ds);
  if(next.s<=gate)avoidResidents(next);
  if(Math.abs(next.s-7)<2.4||Math.abs(next.s-15.8)<2.4)next.x=clamp(next.x,-7.5,7.5);
  const d=Math.hypot(next.x-p.x,next.s-p.s);
  walk=Math.min(1,d/Math.max(.001,dt*speed));
  if(d>.001){
    const a=Math.atan2(next.x-p.x,p.s-next.s)-player.root.rotation.y;
    player.root.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*15);
    stride+=d*2;
  }
  const safe=p.s<=gate;
  p=next;
  if(safe!==(p.s<=gate)){
    clearTimeout(toast);$('notice').textContent=p.s<=gate?'進入圈內　 /　SAFE AREA':'離開圈內　 /　FIELD';
    toast=setTimeout(()=>$('notice').textContent='',1650);
  }
}
const aim=new T.Vector3();
function draw(dt,now){
  if(entry.project(now))return;
  if(display.active){display.draw(dt);return}
  const zoom=dungeon.active?1:clamp(camera.aspect*1.34,.62,1);
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
  if(dungeon.active){dungeon.draw(dt);return}
  if(panel.open||sheet.open)dt=0;
  time+=dt;if(!speaker)move(dt);else walk=0;
  const air=weather.update(entry.active?0:dt,p);wind.value+=dt*air.wind/2;
  skyLabel=air.label;
  player.root.position.set(p.x,p.y,-p.s);
  player.pose(time,stride,walk,null,air.wind);population(dt);updateWorld(time,p,air);
  const inTown=p.s<=gate;
  $('zone').textContent=district(p);
  $('conditions').textContent=(inTown?'圈內　SAFE AREA':'圈外　FIELD')+'　·　'+air.label;
  $('height').textContent='F 40　 /　'+p.y.toFixed(1)+' m';
  const person=inTown?closestResident(p):null;
  $('action').textContent=inTown?(person?'E　和'+person.name+'交談':'E　廣場交談'):p.s>=join?'E　進入迷宮':nearest?(nearest.index===2?'E　霜鬃岩狼':'E　銅角山豬'):'E　選擇區域';
  map($('radar'));
  aim.set(p.x,p.y+1.37+clamp((21-p.s)/14,0,1)*.45,-p.s);
  const d=distance*Math.cos(pitch);
  camera.position.set(p.x+d*Math.sin(yaw),aim.y+distance*Math.sin(pitch),-p.s+d*Math.cos(yaw));
  camera.position.y=Math.max(p.y+.33,camera.position.y);
  if(p.lane)camera.position.y=Math.max(camera.position.y,profile(-camera.position.z,p.lane).y+.55);
  // Avoid seeing through the back of a gate while orbiting next to it.
  if(Math.abs(camera.position.x)<3.45){
    if(p.s>=join)camera.position.z=Math.max(camera.position.z,-door+.45);
    if(p.s<=gate&&p.s>=-3.9)camera.position.z=Math.min(camera.position.z,3.65);
  }
  if(p.s>gate&&p.s<=fork){
    camera.position.y=Math.max(camera.position.y,meadowY(camera.position.x,-camera.position.z)+.6);
    for(const obstacle of barriers){
      if(lakes.includes(obstacle))continue;
      for(let i=1;i<=14;i++){
        const t=i/14,x=p.x+(camera.position.x-p.x)*t,s=p.s+(-camera.position.z-p.s)*t;
        if(Math.hypot(x-obstacle.x,s-obstacle.s)<obstacle.r){
          camera.position.lerp(aim,1-(i-1)/14);break;
        }
      }
    }
  }
  camera.lookAt(aim);
  if(entry.active)entry.shot(now,aim);
  if(speaker){
    const range=2.15*camera.zoom;
    camera.position.set(speaker.x-Math.sign(speaker.x)*range*.89,1.5,-speaker.s+range*.45);
    camera.lookAt(speaker.x,1.08,-speaker.s);
  }
  nameplates();
  if(sound){
    if(nearest&&dt>0)score.wildlife(nearest.index,player.root.position.distanceTo(nearest.r.root.position));
    score.set(p.lane||(inTown?'town':['湖畔花野','碧鏡湖'].includes(district(p))?'creek':'bridge'));score.weather(air);score.footstep(walk>.1);
    audio.setZone(inTown?'town':'plains');
    audio.setFountainProximity(p.lane==='creek'?1:p.lane==='bridge'?.15:clamp(1-Math.min(...lakes.map(l=>Math.hypot(p.x-l.x,p.s-l.s)-l.r))/20,0,1));
  }
  renderer.render(scene,camera);
}
moveTo(0);
let last=performance.now();
function frame(now){draw(Math.min(.09,(now-last)/1000),now);last=now;requestAnimationFrame(frame)}
draw(0,last);$('loading').remove();requestAnimationFrame(frame);
