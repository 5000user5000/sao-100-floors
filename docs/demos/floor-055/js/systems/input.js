/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 輸入
 * 職責：鍵盤、滑鼠、手機觸控、二段跳與空中衝刺
 * 來源：原單檔 index.html 第 4280–4383 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, burst, canvas, clamp, closeDialogue, closePanels, dlgNPC, doInteract, initAudio, openPanel, panelOpen, player, scene, sfx, shake, soundOn, startAttack, toast, toggleNight, useHeal, windGain
 * 匯出（kernel 共享）：airRings, camDist, camPitch, camYaw, joyVec, jump, keys, startGame, started, touchRun
 */

let kernel;
let dragging, dragMoved, lastPX, lastPY, downT;


function jump(){
  var p=kernel.player;
  if(p.hp<=0||kernel.dlgNPC||kernel.panelOpen)return;
  if(p.grounded){p.vel.y=8.6;p.grounded=false;p.jumps=1;kernel.sfx("step");}
  else if(p.jumps===1){
    /* second jump: SAO-style air step with a ring of light */
    p.jumps=2;p.vel.y=7.8;kernel.sfx("chime");
    kernel.burst(p.pos.x,p.pos.y+0.15,p.pos.z,18,0x9fd4f0,3.2,0.4);
    airRing(p.pos.x,p.pos.y+0.1,p.pos.z,0x7fc8f0);
  }else if(p.jumps>=2&&p.dashT<=0){
    /* repeatable air dash: must finish the last one, costs stamina */
    if(p.stamina<30){kernel.sfx("alert");return;}
    p.stamina-=30;p.dashed=true;p.dashT=0.34;p.vel.y=Math.max(p.vel.y,1.2);
    var dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
    p.vel.x=dx*17;p.vel.z=dz*17;
    kernel.sfx("swing2");kernel.shake=Math.max(kernel.shake,0.14);
    airRing(p.pos.x,p.pos.y+1.0,p.pos.z,0xffc46a,true);
    kernel.burst(p.pos.x,p.pos.y+1.1,p.pos.z,22,0xffd9a0,2.4,1);
  }
}

function airRing(x,y,z,color,vertical){
  var m=new kernel.THREE.Mesh(new kernel.THREE.RingGeometry(0.42,0.62,30),
    new kernel.THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.95,
      side:kernel.THREE.DoubleSide,depthWrite:false,blending:kernel.THREE.AdditiveBlending}));
  m.position.set(x,y,z);
  if(vertical)m.rotation.y=kernel.player.yaw;else m.rotation.x=-Math.PI/2;
  kernel.scene.add(m);kernel.airRings.push({m:m,t:0.42});
}

function bindBtn(id,down,up){
  var b=kernel.$(id);
  b.addEventListener("pointerdown",function(e){e.preventDefault();kernel.initAudio();if(!kernel.started)kernel.startGame();b.classList.add("held");down&&down();});
  ["pointerup","pointerleave","pointercancel"].forEach(function(ev){
    b.addEventListener(ev,function(){b.classList.remove("held");up&&up();});});
}

function startGame(){
  if(kernel.started)return;kernel.started=true;kernel.initAudio();
  var i=kernel.$("intro");i.style.transition="opacity .6s, transform .6s";
  i.style.opacity="0";i.style.transform="translate(-50%,16px)";
  setTimeout(function(){i.style.display="none"},650);
  kernel.toast("第 55 層　格朗札姆","鋼鐵之城 · 血盟騎士團總部",3.6);
  kernel.sfx("chime");
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.jump = jump;
  kernel.startGame = startGame;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ input ============ */
kernel.keys = {};
kernel.camYaw = Math.PI+0.22;
kernel.camPitch = 0.07;
kernel.camDist = 11.5;

kernel.joyVec = {x:0,y:0};
kernel.touchRun = false;
kernel.started = false;

window.addEventListener("keydown",function(e){
  if(e.repeat)return;
  kernel.keys[e.code]=true;kernel.initAudio();
  if(!kernel.started)kernel.startGame();
  if(e.code==="KeyE"||e.code==="Enter")kernel.doInteract();
  if(e.code==="KeyJ")kernel.startAttack();
  if(e.code==="KeyQ")kernel.useHeal();
  if(e.code==="KeyN")kernel.toggleNight();
  if(e.code==="Space"){kernel.jump();e.preventDefault();}
  if(e.code==="Escape"){kernel.closePanels();kernel.closeDialogue();}
  if(e.code==="KeyF")kernel.$("stats").style.display=kernel.$("stats").style.display==="block"?"none":"block";
});

window.addEventListener("keyup",function(e){kernel.keys[e.code]=false});

kernel.airRings = [];

dragging = false;
dragMoved = 0;
lastPX = 0;
lastPY = 0;
downT = 0;

kernel.canvas.addEventListener("pointerdown",function(e){
  kernel.initAudio();
  if(e.pointerType==="touch")document.body.classList.add("touch");
  dragging=true;dragMoved=0;lastPX=e.clientX;lastPY=e.clientY;downT=performance.now();
  kernel.canvas.setPointerCapture(e.pointerId);
});

kernel.canvas.addEventListener("pointermove",function(e){
  if(!dragging)return;
  var dx=e.clientX-lastPX,dy=e.clientY-lastPY;
  lastPX=e.clientX;lastPY=e.clientY;dragMoved+=Math.abs(dx)+Math.abs(dy);
  kernel.camYaw-=dx*0.0052;kernel.camPitch=kernel.clamp(kernel.camPitch+dy*0.0042,-0.12,1.05);
});

kernel.canvas.addEventListener("pointerup",function(e){
  dragging=false;
  if(dragMoved<7&&performance.now()-downT<320&&e.pointerType==="mouse"&&kernel.started)kernel.startAttack();
});

kernel.canvas.addEventListener("wheel",function(e){
  kernel.camDist=kernel.clamp(kernel.camDist+e.deltaY*0.01,5,15);
},{passive:true});

/* joystick */
(function(){
  var joy=kernel.$("joy"),knob=kernel.$("joyKnob"),active=null;
  function setKnob(dx,dy){knob.style.transform="translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px))"}
  joy.addEventListener("pointerdown",function(e){active=e.pointerId;joy.setPointerCapture(e.pointerId);move(e);kernel.initAudio();});
  joy.addEventListener("pointermove",function(e){if(e.pointerId===active)move(e)});
  function end(e){if(e.pointerId===active){active=null;kernel.joyVec.x=0;kernel.joyVec.y=0;setKnob(0,0)}}
  joy.addEventListener("pointerup",end);joy.addEventListener("pointercancel",end);
  function move(e){
    var r=joy.getBoundingClientRect();
    var dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    var d=Math.hypot(dx,dy),max=42;
    if(d>max){dx*=max/d;dy*=max/d;}
    kernel.joyVec.x=dx/max;kernel.joyVec.y=dy/max;setKnob(dx,dy);
  }
})();

bindBtn("btnAtk",function(){kernel.startAttack()});

bindBtn("btnJump",function(){kernel.jump()});

bindBtn("btnAct",function(){kernel.doInteract()});

bindBtn("btnRun",function(){kernel.touchRun=true},function(){kernel.touchRun=false});

kernel.$("btnMap").addEventListener("click",function(){kernel.initAudio();kernel.openPanel("panelInfo")});

kernel.$("btnSound").addEventListener("click",function(){
  kernel.soundOn=!kernel.soundOn;kernel.$("btnSound").textContent="聲音："+(kernel.soundOn?"開":"關");
  if(kernel.windGain)kernel.windGain.gain.value=kernel.soundOn?0.12:0;
});

kernel.$("startBtn").addEventListener("click",kernel.startGame);
}
