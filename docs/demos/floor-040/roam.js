// F040 co-creation | AI assisted
import {createBudget} from '../floor-001/frame-budget.js';
import {createAincradCinemaPipeline} from '../floor-001/aincrad-lighting.js';
import {hunting} from './hunting.js';
import {request,capacity,relocate,moveBonus} from './hunt.mjs';
import {mountHud,skillButtons,soundIcon,showArea} from './hud.js';
import * as T from 'three';
import {lensBlocked,surface} from './jaileum.mjs';
import {TownAudioEngine} from '../floor-001/town-audio.js';
import {door,advance,clamp,gate,join,district,fieldY,trails,city,prison,cliffs,places,walkable} from './jaileum.mjs';
import {buildWorld,createTownPBRMaterials} from './world.js';
import {interior} from './interior.js';
import {actor,prepareActors} from './humanoid.js';
import {beast} from './figures.js';
import {climate,weatherTypes} from './weather.mjs';
import {progress,battleRecord} from './practice.mjs';
import {gallery} from './gallery.js';
import {Score,proceduralAudio} from './score.mjs';
import {flightPose,turnView,fly} from './flight.mjs';
import {entrance} from './entry.js';
import {schedule,partyNames,residents,closestResident,avoidResidents,conversation} from './plaza.mjs';

const $=id=>document.getElementById(id);
$('typeSize').oninput=e=>document.documentElement.style.setProperty('--fontScale',Number(e.target.value)/100);
$('contrast').onchange=e=>document.body.classList.toggle('highContrast',e.target.checked);
for(const dialog of document.querySelectorAll('dialog')){
  const show=dialog.showModal.bind(dialog);
  let previous;
  dialog.showModal=()=>{
    previous=document.activeElement;
    show();
    const first=[...dialog.querySelectorAll('button:not(:disabled)')].find(el=>el.getClientRects().length);
    first?.focus({preventScroll:true});
  };
  dialog.addEventListener('close',()=>{
    if(!document.querySelector('dialog[open]')&&previous?.isConnected)previous.focus({preventScroll:true});
  });
}
$('playerName').textContent=partyNames.player;
const world=$('world'),panel=$('panel'),sheet=$('mapSheet');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.055,430);
const renderer=new T.WebGLRenderer({canvas:world,antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
const budget=createBudget(renderer,(w,h)=>{
  camera.aspect=w/h;camera.updateProjectionMatrix();
});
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
// One low-resolution radiance probe, shared by exterior and interiors.
const probe=new T.Scene();probe.background=new T.Color(0x8294ac);
const dome=new T.Mesh(new T.SphereGeometry(6,24,12),new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true}));
const pos=dome.geometry.attributes.position,colors=[];
for(let i=0;i<pos.count;i++){
  const sky=new T.Color(0x49404a).lerp(new T.Color(0xc1defb),Math.max(0,pos.getY(i)/6));
  if(pos.getY(i)>2&&pos.getX(i)<-4)sky.multiplyScalar(3);
  colors.push(...sky.toArray());
}
dome.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));probe.add(dome);
function radiance(){
  const bake=new T.PMREMGenerator(renderer);
  const ibl=bake.fromScene(probe,.08,.1,12);
  bake.dispose();return ibl;
}
let ibl=radiance();
scene.environment=ibl.texture;
// The shared renderer calls scene, quarter-size extraction, blur, then composite.
// Supply only luminous geometry for extraction, using the scene depth to mask walls.
function createLighting(){
  const masks=new WeakMap(),pixel=new T.Vector2();
  const depth={value:null},resolution={value:pixel};
  function maskFor(scene){
    if(masks.has(scene))return masks.get(scene);
    const mask=new T.Scene(),pairs=[];
    mask.background=new T.Color(0);
    scene.traverse(source=>{
      if(!source.isMesh||!source.material.userData.halo)return;
      const mat=source.material.clone();
      mat.onBeforeCompile=shader=>{
        shader.uniforms.sceneDepth=depth;shader.uniforms.maskSize=resolution;
        shader.fragmentShader='uniform sampler2D sceneDepth;uniform vec2 maskSize;\n'+
          shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          'if(gl_FragCoord.z>texture2D(sceneDepth,gl_FragCoord.xy/maskSize).x+0.00008)discard;');
      };
      const copy=source.isInstancedMesh?new T.InstancedMesh(source.geometry,mat,source.count):new T.Mesh(source.geometry,mat);
      if(source.isInstancedMesh)copy.instanceMatrix=source.instanceMatrix;
      copy.matrixAutoUpdate=false;mask.add(copy);pairs.push([source,copy]);
    });
    const result={mask,pairs};masks.set(scene,result);return result;
  }
  let pending=null;
  const adapter={
    capabilities:renderer.capabilities,
    get toneMapping(){return renderer.toneMapping},
    set toneMapping(value){renderer.toneMapping=value},
    getDrawingBufferSize:v=>renderer.getDrawingBufferSize(v),
    setRenderTarget:target=>renderer.setRenderTarget(target),
    render(scene,eye){
      const target=renderer.getRenderTarget();
      if(eye===camera&&target?.depthTexture){
        depth.value=target.depthTexture;pending=scene;
      }else if(pending&&target){
        const {mask,pairs}=maskFor(pending);pending=null;
        for(const [source,copy] of pairs){
          copy.matrix.copy(source.matrixWorld);copy.matrixWorldNeedsUpdate=true;
          copy.visible=true;
          for(let p=source;p;p=p.parent)if(!p.visible){copy.visible=false;break}
        }
        pixel.set(target.width,target.height);renderer.render(mask,camera);return;
      }
      renderer.render(scene,eye);
    }
  };
  return createAincradCinemaPipeline(adapter,camera);
}
let cinema=createLighting();
function renderScene(view,mood='day'){
  view.environment=ibl.texture;
  if(!cinema){renderer.render(view,camera);return}
  cinema.setMood(mood);cinema.render(view);
}
const updateWorld=buildWorld(scene,wind,mats);
try{await prepareActors()}catch(err){console.warn('角色載入失敗，使用備用模型',err)}
const player=actor(),keys=new Set(),audio=proceduralAudio(new TownAudioEngine()),score=new Score(),weather=climate();
scene.add(player.root);
let locked=false;
const quest=progress(),world_flags=quest.flags;
const nearSwitch=()=>Math.hypot(p.x+62,p.s-250.5)<3.6;
let p,yaw,pitch,distance,time=0,stride=0,walk=0,drag=null,pinch=0,sound=false,toast;
function moveTo(i){
  vx=vs=0;relocate(hunt);field.clear();
  keys.clear();drag=null;nearest=null;
  clearTimeout(toast);$('notice').textContent='';
  const [name,s,x=0,angle=0,tilt=.19]=places[i];
  locked=i===9&&!world_flags.key;
  if(typeof s==='string'){dungeon.enter(s);return}
  p={x,s,y:fieldY(x,s)};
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
skillButtons();
const field=hunting(scene,cursor,score),hunt=field.h,mobs=hunt.mobs;
const dungeon=interior({quest,renderScene,environment:ibl.texture,health:hunt,renderer,camera,mats,keys,menu,town:audio,score,book,exit:()=>moveTo(0)});
const display=gallery(renderer,()=>{drag=null;keys.clear();dungeon.syncAudio(sound)});
function inspect(i){
  keys.clear();drag=null;score.enable(false);audio.setMuted(true);display.show(i);
}
function setSound(enabled){
  sound=enabled;
  if(sound){audio.init();score.start(audio.ctx)}
  dungeon.syncAudio(sound);soundIcon(sound);
}
$('sound').onclick=()=>setSound(!sound);
const entry=entrance({renderer,scene,camera,audio,finish(enabled,boss){
  keys.clear();setSound(enabled);
  if(boss)dungeon.enter('boss');
}});
$('reset').onclick=()=>dungeon.pause();
$('home').onclick=()=>moveTo(0);
$('models').onclick=()=>inspect(0);
$('sky').onclick=()=>menu('戶外天候','光照、風與能見度會隨天候轉變。',[
  ['自動變化',()=>weather.select('auto')],...weatherTypes.map(w=>[w.label,()=>weather.select(w.id)])
]);
$('clearQuest').onclick=()=>{
  sheet.close();
  menu('清除主線存檔','會重設銅鑰匙、塔門與攻略進度。等級、Col、裝備及最佳時間都會保留。',[
    ['取消',()=>{}],['確定清除主線',()=>{quest.reset();moveTo(0)}]
  ]);
};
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
  const [words,options]=conversation(person.id,book.crystals,skyLabel,world_flags);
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
    if(key==='kobold'||key==='slime')inspect(key==='kobold'?2:3);
    else if(key==='prison'||key==='tower')moveTo(key==='tower'?12:7);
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
    if(entry.active||speaker||p.s>21||Math.abs(p.x)>15){button.hidden=true;continue}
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
let nearest=null;
function population(dt){
  for(const {person,r,tip} of pool){
    r.root.visible=Math.hypot((flight||p).x-person.x,(flight||p).s-person.s)<45||speaker===person;
    if(!r.root.visible)continue;
    r.root.position.set(person.x,0,-person.s);
    const dx=p.x-person.x,dz=person.s-p.s;
    const speaking=speaker===person;
    const angle=person.walking&&!speaking?person.direction:speaking?-Math.sign(person.x)*1.1:Math.hypot(dx,dz)<4.8?
      Math.atan2(dx,dz):-Math.sign(person.x)*.86;
    const delta=angle-r.root.rotation.y;
    r.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(speaking?1:1-Math.exp(-dt*7));
    tip.visible=!speaking&&!flight;
    const nod=speaking?Math.sin(Math.min(1,time-greetAt)*Math.PI):0;
    r.pose(time+person.model,time*3,+person.walking,null,0,nod);
  }
  nearest=field.render(p,locked,dt,flight);
}
function strike(move='slash',auto=false){
  if(!request(hunt,p,locked,move,auto)){
    clearTimeout(toast);$('notice').textContent='靠近小地圖橘點　／　15 m 內可鎖定';
    toast=setTimeout(()=>$('notice').textContent='',1700);
  }
}
$('huntButton').onclick=()=>{
  if(hunt.auto){hunt.auto=false;hunt.queue='';if(!hunt.move)hunt.target=null}
  else strike('slash',true);
};
const terrainMaps=new WeakMap();
function paintTerrain(tile,big,pad){
  const {scale,image}=tile,w=image.width=tile.w+pad*2,h=image.height=tile.h+pad*2;
  const c=image.getContext('2d');
  const pt=(x,s)=>big?[w/2+x*scale,h-58-s*scale]:[w/2+(x-tile.x)*scale,h/2+(tile.s-s)*scale];
  c.fillStyle='#0d2230';c.fillRect(0,0,w,h);
  c.strokeStyle='#1b3948';c.lineWidth=1;
  for(let i=-300;i<door+70;i+=20){
    c.beginPath();c.moveTo(...pt(i,door+60));c.lineTo(...pt(i,-50));c.stroke();
    c.beginPath();c.moveTo(...pt(-280,i));c.lineTo(...pt(280,i));c.stroke();
  }
  const rect=(a,b,d,e,col)=>{
    c.fillStyle=col;c.fillRect(...pt(a,e),(b-a)*scale,(e-d)*scale);
  };
  rect(-26,26,-10,66,'#778491');rect(-95,95,66,466,'#71675c');rect(-16,16,466,505,'#82766a');
  for(const r of cliffs)rect(...r,'#293e4a');
  for(const r of [...city,...prison])rect(...r,'#172c39');
  rect(-72,-52,222,252,'#8b5242');
  const line=(path,color,width)=>{
    c.beginPath();for(const [x,s] of path)c.lineTo(...pt(x,s));
    c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.stroke();
  };
  for(const [i,path] of trails.entries())line(path,i===1?'#ff9561':i?'#acbbb8':'#f4d08b',big?(i<2?4:2):(i<2?9:5));
}
function map(canvas,big=false){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const focus=flight||p;
  const scale=big?(h-105)/door:4.15;
  const pt=(x,s)=>big?[w/2+x*scale,h-58-s*scale]:[w/2+(x-focus.x)*scale,h/2+(focus.s-s)*scale];
  c.clearRect(0,0,w,h);
  let tile=terrainMaps.get(canvas);
  const size=big?0:256;
  if(!tile||tile.scale!==scale||tile.w!==w||tile.h!==h||
      (!big&&(Math.abs(tile.x-focus.x)*scale>size||Math.abs(tile.s-focus.s)*scale>size))){
    tile={image:document.createElement('canvas'),scale,w,h,x:focus.x,s:focus.s};
    terrainMaps.set(canvas,tile);
    paintTerrain(tile,big,size);
  }
  c.drawImage(tile.image,big?0:(tile.x-focus.x)*scale-size,big?0:(focus.s-tile.s)*scale-size);
  function dot(x,s,r,color){
    c.beginPath();c.arc(...pt(x,s),r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  const line=(path,color,width)=>{
    c.beginPath();for(const [x,s] of path)c.lineTo(...pt(x,s));
    c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.stroke();
  };
  if(!world_flags.key)line([[0,3],[0,94]],'#ff9561',big?4:9);
  else if(!world_flags.tower&&p.x< -30&&p.s>=155&&p.s<=258)
    line([[-62,249],[-62,161],[-31,161],[16,161]],'#f4d08b',big?4:9);
  if(locked)line([[-66,222],[-58,222]],'#ff4938',6);
  for(const [,s,x=0] of places)if(typeof s==='number'){
    dot(x,s,big?5:6,'#162a35');dot(x,s,big?3:4,'#ffe1a4');
  }
  for(const b of mobs){
    if(!b.wait)dot(b.x,b.s,big?4.5:7,'#ff8f63');
  }
  if(!big)for(const person of residents)dot(person.x,person.s,6,'#96ef96');
  if(big){
    c.font='bold 18px sans-serif';c.textAlign='left';
    for(const [i,[col,name]] of [['#f4d08b','往迷宮塔'],['#ff9561','往監獄遺跡']].entries()){
      c.fillStyle=col;c.fillRect(22,23+i*32,24,4);c.fillText(name,56,32+i*32);
    }
    c.font='bold 23px sans-serif';c.lineWidth=6;c.textBaseline='middle';
    for(const [a,x,s,offset] of [['迷宮塔',0,door,184],['風蝕石林',-39,439,-171],
        ['斷層迴路',0,357,211],['岩壁迷宮',16,268,175],
        ['露天囚室',-62,242,-135],['監獄遺跡',-62,191,-135],['北側裂谷',81,193,114],
        ['荒原岔口',-31,141,-165],['寒風荒原',0,95,189],
        ['西門廣場',0,55,-175],['轉移門廣場',0,4,185]]){
      const [u,v]=pt(x,s),dir=Math.sign(offset);
      line([[x,s],[x+(offset-dir*(a.length*12+9))/scale,s]],'#72928e',2);
      c.textAlign='center';
      c.strokeStyle='#102532';c.lineWidth=6;c.strokeText(a,u+offset,v);
      c.fillStyle='#fff4da';c.fillText(a,u+offset,v);
    }
  }
  if(quest.destination!==null){
    const [,s,x=0]=places[quest.destination];
    const [u,v]=pt(x,world_flags.key?s:250.5);
    c.save();c.translate(u,v);c.rotate(Math.PI/4);
    for(const [size,color] of [[11,'#182833'],[8,'#fff'],[5,world_flags.key?'#bc7311':'#cc4c19']]){
      c.fillStyle=color;c.fillRect(-size,-size,2*size,2*size);
    }
    c.restore();
  }
  if(flight)dot(p.x,p.s,9,'#ffdc85');
  c.save();c.translate(...pt(focus.x,focus.s));c.rotate(-(flight?flight.yaw:yaw));
  c.beginPath();c.moveTo(0,-18);c.lineTo(12,13);c.lineTo(0,8);c.lineTo(-12,13);c.closePath();
  c.strokeStyle='#173446';c.lineWidth=4;c.stroke();c.fillStyle='#ffffff';c.fill();c.restore();
}
for(const [i,[name,s]] of places.entries()){
  const b=document.createElement('button');
  b.textContent=String(i+1).padStart(2,'0')+'　'+name+(i===5?' · 練等':'');
  if(typeof s==='string')b.textContent+=' · 練習';
  b.onclick=()=>{sheet.close();moveTo(i)};
  $('stops').append(b);
}
mountHud({book,partyNames,openShop:field.shop.open,onOpen(){keys.clear();drag=tap=null;fingers.clear()},openMap(){
  map($('plan'),true);
  if(quest.destination!==null)$('pageNote').textContent='◆ 主線　·　'+quest.hint(locked,nearSwitch(),p.s>=join,p.s<=gate);
  [...$('stops').children].forEach((button,i)=>{
    button.classList.toggle('here',places[i][0]===district(p));
    button.classList.toggle('objective',i===quest.destination);
    if(i===quest.destination)button.setAttribute('aria-label',button.textContent+'，主線目的地');
    else button.removeAttribute('aria-label');
  });
}});
$('quest').onclick=()=>$('places').click();
let flight=null;
const eye=camera.clone();
function homeView(){
  const speed=flight?.speed;
  flight=flightPose(camera.position,camera.getWorldDirection(new T.Vector3()),dungeon.active);
  if(speed)flight.speed=speed;
}
function toggleFlight(){
  if(entry.active||speaker||panel.open||sheet.open||display.active||dungeon.finished)return;
  keys.clear();drag=null;pinch=0;tap=null;fingers.clear();
  if(flight){
    flight=null;
    document.body.classList.remove('quietFlight');
    if(dungeon.active)dungeon.syncAudio(sound);
  }else{
    dungeon.left(false);dungeon.moveKey();homeView();
    if(dungeon.active)dungeon.syncAudio(false);
  }
  document.body.classList.toggle('flying',!!flight);
  $('places').disabled=!!flight||dungeon.active;
  $('flight').setAttribute('aria-pressed',String(!!flight));
  $('flight').title=flight?'退出飛行 G':'自由飛行 G';
  $('flight').setAttribute('aria-label',$('flight').title);
  $('flight').blur();
}
$('flight').onclick=toggleFlight;
$('flyHome').onclick=homeView;
$('flySpeed').onclick=()=>{
  const speeds=flight.inside?[1,4,8,16]:[4,12,24,48];
  flight.speed=speeds.find(v=>v>flight.speed)||speeds[0];
};
$('flyHide').onclick=()=>document.body.classList.toggle('quietFlight');
function flightFrame(dt){
  const speed=fly(flight,keys,dt);
  eye.aspect=camera.aspect;eye.zoom=1;eye.updateProjectionMatrix();
  eye.position.set(flight.x,flight.y,-flight.s);
  eye.rotation.set(flight.elevation,flight.yaw,0,'YXZ');
  $('flyData').textContent=(flight.inside?'室內暫停　':'')+'高度 '+flight.y.toFixed(1)+' m';
  $('flySpeed').textContent=Math.round(speed)+' m/s';
  if(!flight.inside){
    map($('radar'));
    $('height').textContent='距角色 '+Math.round(eye.position.distanceTo(player.root.position))+' m';
  }
  renderer.render(flight.inside?dungeon.scene:scene,eye);
}
function action(){
  if(dungeon.active)dungeon.interact();
  else if(p.s>=join){
    if(!world_flags.key){
      menu('塔門上鎖','需要監獄遺跡的銅鑰匙。進入露天囚室，在對面牆下拉動青色拉桿。',[
        ['前往遺跡入口',()=>moveTo(7)],['留在塔前',()=>{}]
      ]);return;
    }
    if(quest.advance('tower')){
      menu('塔門開啟','銅鑰匙轉動，門閂落下。下次可以直接通過。',[
        ['進入火炬廊',()=>dungeon.enter('stairs',true)],['留在塔前',()=>{}]
      ]);
    }else dungeon.enter(world_flags.guard?'hall':'stairs',true);
  }
  else if(locked&&nearSwitch()){
    locked=false;quest.advance('key');clearTimeout(toast);$('notice').textContent='取得銅鑰匙　·　鐵閘開啟，前往迷宮塔';
    toast=setTimeout(()=>$('notice').textContent='',2400);
  }
  else if(district(p)==='西門咖啡座')menu('西門咖啡座','鐵窗後原本是牢房。露台正對西門廣場，從這裡可以看見穿過外閘的旅人。',[
    ['走回廣場',()=>moveTo(4)],['留在露台',()=>{}]
  ]);
  else if(district(p)==='牢房商店街')$('wallet').click();
  else if(p.s<=gate){
    const person=closestResident(p);
    if(person)speak(person);else directory();
  }
  else strike('combo',hunt.auto);
}
$('action').onclick=action;
function useDose(){
  clearTimeout(toast);$('notice').textContent=field.shop.use();
  toast=setTimeout(()=>$('notice').textContent='',1800);
}
$('quickHeal').onclick=useDose;
const movement=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'];
addEventListener('keydown',e=>{
  if(entry.active){entry.key(e);return}
  if(talk.open){if(!e.repeat&&e.code==='KeyE')leave();return}
  if(panel.open||sheet.open)return;
  if(movement.includes(e.code)||e.code==='Space')e.preventDefault();
  if(display.active){if(!e.repeat)display.key(e.code);return}
  if(e.code==='KeyG'&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();if(!e.repeat)toggleFlight();return;
  }
  if(flight){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat)toggleFlight();return}
    if(!e.repeat&&e.code==='KeyH')$('flyHide').click();
    if(!e.repeat&&e.code==='KeyR')homeView();
    keys.add(e.code);return;
  }
  if(dungeon.active){
    if(movement.includes(e.code))dungeon.moveKey();
    if(e.code==='Escape')e.preventDefault();
    if(!e.repeat)dungeon.key(e.code);
  }else if(!e.repeat){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='KeyJ'&&p.s>gate)strike();
    if(e.code==='KeyN'&&p.s<=gate)directory();
    if(e.code==='KeyM')$('places').click();
    if(e.code==='KeyB')$('wallet').click();
    if(e.code==='KeyF')useDose();
    if(e.code==='Escape'){e.preventDefault();$('system').click()}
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
  if(e.pointerType==='touch'&&fingers.size>=2)return;
  world.setPointerCapture(e.pointerId);
  tap=flight?[e.clientX,e.clientY]:!dungeon.active&&!display.active&&e.button===0&&!fingers.size?[e.clientX,e.clientY]:null;
  if(!flight&&dungeon.fighting&&e.button===0&&e.pointerType==='mouse'){dungeon.left(true);return}
  drag=[e.clientX,e.clientY];fingers.set(e.pointerId,drag);pinch=0;
};
function zoom(d){
  if(flight)flight.speed=clamp(flight.speed*Math.exp(-d*.0018),1,flight.inside?24:60);
  else if(display.active)display.zoom(d);
  else if(dungeon.active)dungeon.zoom(d);
  else distance=clamp(distance+d*.004,1.9,6.8);
}
world.onwheel=e=>zoom(e.deltaY);
world.onpointermove=e=>{
  if(!drag||!fingers.has(e.pointerId))return;
  if(tap&&Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>7)tap=null;
  const pos=[e.clientX,e.clientY],dx=pos[0]-drag[0],dy=pos[1]-drag[1];
  fingers.set(e.pointerId,pos);drag=pos;
  if(fingers.size>=2){
    tap=null;
    const [a,b]=fingers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(pinch)zoom((pinch-d)*3);pinch=d;return;
  }
  if(flight)turnView(flight,dx,dy);
  else if(display.active)display.drag(dx,dy);
  else if(dungeon.active)dungeon.drag(dx,dy);
  else {yaw-=dx*.006;pitch=clamp(pitch+dy*.005,-.48,1.03)}
};
world.onpointerup=e=>{
  if(!tap||!fingers.has(e.pointerId))return;
  tap=null;
  if(flight){document.body.classList.remove('quietFlight');return}
  if(p.s>gate){field.pick(e,camera,p,locked);return}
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
world.onpointercancel=world.onlostpointercapture=e=>{
  fingers.delete(e.pointerId);drag=fingers.values().next().value||null;pinch=0;
  dungeon.left(false);dungeon.release();
};
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{dungeon.moveKey();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
  b.onlostpointercapture=()=>keys.delete(b.dataset.key);
}
let vx=0,vs=0;
function move(dt,ground){
  const key=(a,b)=>+(keys.has(a)||keys.has(b));
  const side=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
  const forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
  const speed=(key('ShiftLeft','ShiftRight')?10:5.5)*moveBonus(hunt.stats)*ground.speed;
  const len=Math.hypot(forward,side)||1;
  const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*dt*speed/len;
  const ds=(forward*Math.cos(yaw)+side*Math.sin(yaw))*dt*speed/len;
  if(!dt)return;
  const traction=1-Math.exp(-dt*36*ground.friction**1.5);
  vx+=(dx/dt-vx)*traction;vs+=(ds/dt-vs)*traction;
  const next=advance(p,vx*dt,vs*dt,locked);
  if(!world_flags.key&&p.s<224&&next.s>=224&&Math.abs(next.x+62)<10){
    locked=true;clearTimeout(toast);$('notice').textContent='鐵閘落下　·　前往對面拉下青色拉桿';
    toast=setTimeout(()=>$('notice').textContent='',3400);
  }
  if(next.s<=gate)avoidResidents(next);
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
  const zoom=dungeon.fighting?clamp(camera.aspect*1.18,.64,1):dungeon.active?1:clamp(camera.aspect*1.34,.62,1);
  if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
  if(flight&&dungeon.active){flightFrame(dt);return}
  if(dungeon.active){dungeon.draw(dt);showArea();return}
  if(panel.open||sheet.open||document.hidden)dt=0;
  time+=dt;
  const air=weather.update(entry.active?0:dt,flight||p);wind.value+=dt*air.wind/2;
  if(!speaker)schedule(air.hour,dt);
  const ground=surface(p,air.rain);
  if(!speaker&&!flight&&!entry.active)move(dt,ground);else {walk=0;vx=vs=0}
  air.dust=walk*(1-air.rain)*(['gravel','dust'].includes(ground.kind)?1:0);
  skyLabel=air.label;
  if(!flight&&!entry.active&&!speaker&&dt>0){
    const x=p.x,s=p.s;
    if(!field.combat(p,locked,dt,walk>.01,keys.has('KeyJ'))){
      moveTo(0);hunt.hp=capacity(hunt.stats);
      menu('返回安全區','體力耗盡，已回到轉移門廣場。經驗值與 Col 全數保留。',[
        ['再去寒風荒原',()=>moveTo(5)],['留在廣場',()=>{}]]);
    }else if(hunt.target){
      const m=hunt.target;
      const face=Math.atan2(m.x-p.x,p.s-m.s);
      player.root.rotation.y=face;
      const gap=Math.hypot(x-p.x,s-p.s);
      if(gap>.001){walk=1;stride+=2*gap}
      if(!drag&&(walk<.01||gap>.001)){
        // Keep the target visible over the player's shoulder in melee.
        const turn=face-Math.PI-yaw+.62;
        yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*8));
        pitch+=((innerWidth<550?.4:.34)-pitch)*(1-Math.exp(-dt*6));
      }
    }
  }
  player.root.position.set(p.x,p.y,-p.s);
  player.pose(time,stride,walk,hunt.target||hunt.mobs.some(m=>m.aggro)?hunt:null,air.wind);air.flags=world_flags;population(dt);updateWorld(time,flight||p,air,p,locked);
  if(flight){flightFrame(dt);return}
  const inTown=p.s<=gate;
  $('zone').textContent=district(p);
  if(!entry.active)showArea();
  const hint=quest.hint(locked,nearSwitch(),p.s>=join,p.s<=gate);
  if($('nextGoal').textContent!==hint)$('nextGoal').textContent=hint;
  $('conditions').textContent=(inTown?'圈內　SAFE AREA':'圈外　FIELD')+'　·　'+air.label+' '+Math.floor(air.hour)+' 時 '+air.temp.toFixed(1)+'°C';
  $('height').textContent='X '+p.x.toFixed(1)+'  ·  Z '+(-p.s).toFixed(1);
  const person=inTown?closestResident(p):null;
  $('action').textContent=locked?(nearSwitch()?'E　拉下拉桿':'E　三連擊　／　拉桿距離 '+Math.round(Math.hypot(p.x+62,p.s-250.5))+' m'):district(p)==='西門咖啡座'?'E　查看露台':district(p)==='牢房商店街'?'E　開啟商城':inTown?(person?'E　和'+person.name+'交談':'E　廣場交談'):p.s>=join?(world_flags.tower?'E　進入迷宮':world_flags.key?'E　開啟塔門':'E　查看鎖孔'):'E　三連擊';
  map($('radar'));
  aim.set(p.x,p.y+1.37+clamp((21-p.s)/14,0,1)*.45,-p.s);
  const d=distance*Math.cos(pitch);
  camera.position.set(p.x+d*Math.sin(yaw),aim.y+distance*Math.sin(pitch),-p.s+d*Math.cos(yaw));
  camera.position.y=Math.max(p.y+.33,camera.position.y);
  // Sample the sightline in the same geometry as walking. Flight ignores walls.
  for(let i=1;i<=28;i++){
    const a=i/28,x=p.x+(camera.position.x-p.x)*a,s=p.s+(-camera.position.z-p.s)*a;
    if(lensBlocked(x,s,aim.y+(camera.position.y-aim.y)*a)||!walkable(x,s,.25,locked)){
      camera.position.lerp(aim,1-(i-1)/28);
      break;
    }
  }
  camera.position.y=Math.max(camera.position.y,fieldY(camera.position.x,-camera.position.z)+.48);
  camera.lookAt(aim);
  if(entry.active)entry.shot(now,aim);
  if(speaker){
    const range=2.15*camera.zoom;
    camera.position.set(speaker.x-Math.sign(speaker.x)*range*.89,1.5,-speaker.s+range*.45);
    camera.lookAt(speaker.x,1.08,-speaker.s);
  }
  nameplates();field.updateLabels(camera);
  if(sound){
    score.listen(camera,false,nearest?.r.root.position);
    if(nearest&&dt>0)score.wildlife(nearest.index,player.root.position.distanceTo(nearest.r.root.position));
    score.set(inTown?'plaza':p.s>465?'tower':p.x< -48&&p.s>173&&p.s<260?'ruins':'wasteland');score.weather(air);score.footstep(walk>.1,ground.kind);
    audio.setZone(inTown?'town':'plains');

  }
  renderScene(scene,air.mood);
}
moveTo(0);
let last=performance.now();
const monitor=new URLSearchParams(location.search).get('perf')==='1';
const readout=document.createElement('output');
let start=last,frames=0;
if(monitor){
  readout.id='performance';document.body.append(readout);
  renderer.info.autoReset=false;
}
let lost=false,paused=false,freezeAt=0;
function visibility(){
  const stop=document.hidden||lost;
  if(paused===stop)return;
  paused=stop;last=performance.now();budget.reset();
  if(stop){freezeAt=last;keys.clear();fingers.clear();drag=tap=null;vx=vs=0}
  else entry.resume(last-freezeAt);
  dungeon.suspend(stop);
  if(audio.ctx&&audio.ctx.state!=='closed'){
    if(stop)audio.ctx.suspend().catch(()=>{});
    else if(sound||entry.active)audio.ctx.resume().catch(()=>{});
  }
}
document.addEventListener('visibilitychange',visibility);
world.addEventListener('webglcontextlost',event=>{
  event.preventDefault();lost=true;$('lost').hidden=false;visibility();
});
world.addEventListener('webglcontextrestored',()=>{
  // Three restores its internal state first. Rebuild generated buffers too.
  try{
    cinema?.dispose();ibl.dispose();ibl=radiance();
    cinema=createLighting();
    lost=false;$('lost').hidden=true;visibility();
  }catch(error){
    $('lost').textContent='繪圖重建失敗，請重新整理頁面。';console.error(error);
  }
});
function frame(now){
  if(paused||document.hidden){last=now;requestAnimationFrame(frame);return}
  if(monitor)renderer.info.reset();
  budget.sample(now);draw(clamp((now-last)/1000,0,.09),now);last=now;
  if(monitor)frames++;
  if(monitor&&now-start>=600){
    const {render,memory}=renderer.info;
    const heap=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576)+' MiB JS':'JS heap N/A';
    readout.textContent=Math.round(1000*frames/(now-start))+' FPS · '+render.calls+' draws · '+render.triangles+
      ' tris · '+heap+' · '+memory.geometries+' geo / '+memory.textures+' tex · '+renderer.getPixelRatio().toFixed(2)+'×';
    frames=0;start=now;
  }
  requestAnimationFrame(frame);
}
draw(0,last);$('loading').remove();requestAnimationFrame(frame);
