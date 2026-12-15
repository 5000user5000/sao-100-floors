/**
 * 第 56 層 帕尼村與巨樹古道 — 輸入
 * 職責：鍵盤、滑鼠拖曳、手機搖桿與觸控按鈕
 * 來源：原單檔 index.html 第 5186–5224 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：P, audioInit, canvas, clamp, closeDialogue, doInteract, queueAttack, queueJump, startAirDash, startGame, toggleNight
 * 匯出（kernel 共享）：joy, keys, touchSprint
 */

let kernel;
let drag;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ input ══════════ */
kernel.keys = {};
kernel.joy = {x:0,y:0,on:false};

kernel.touchSprint = false;

addEventListener("keydown",e=>{
  if(["Space","ArrowUp","ArrowDown"].includes(e.code))e.preventDefault();
  if(e.repeat)return;kernel.keys[e.code]=true;
  if(!kernel.P.started&&(e.code==="Enter"||e.code==="Space")){kernel.startGame();return}
  if(e.code==="Space")kernel.queueJump();
  if((e.code==="ShiftLeft"||e.code==="ShiftRight")&&kernel.P.started&&!kernel.P.grounded)kernel.startAirDash();
  if(e.code==="KeyE")kernel.doInteract();
  if(e.code==="KeyN")kernel.toggleNight();
  if(e.code==="KeyF"||e.code==="KeyJ")kernel.queueAttack();
  if(e.code==="Escape"){document.getElementById("lore").classList.remove("on");
    if(typeof kernel.closeDialogue==="function")kernel.closeDialogue()}
});

addEventListener("keyup",e=>kernel.keys[e.code]=false);

drag = null;

kernel.canvas.addEventListener("pointerdown",e=>{
  kernel.audioInit();
  drag={x:e.clientX,y:e.clientY,moved:0,t:performance.now(),id:e.pointerId,btn:e.button};
  kernel.canvas.setPointerCapture(e.pointerId);
});

kernel.canvas.addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  drag.moved+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;
  if(kernel.P.started){
    kernel.P.camTheta-=dx*.0052;
    kernel.P.camPitch=kernel.clamp(kernel.P.camPitch+dy*.0042,-.32,1.05);
  }
});

kernel.canvas.addEventListener("pointerup",e=>{
  if(drag&&kernel.P.started&&drag.btn===0&&drag.moved<7&&performance.now()-drag.t<350)kernel.queueAttack();
  drag=null;
});

kernel.canvas.addEventListener("pointercancel",()=>drag=null);

kernel.canvas.addEventListener("contextmenu",e=>e.preventDefault());

addEventListener("wheel",e=>{kernel.P.camDistT=kernel.clamp(kernel.P.camDistT+e.deltaY*.006,3.4,11)},{passive:true});

if(matchMedia("(pointer:coarse)").matches||innerWidth<760)document.body.classList.add("touch");

(function(){
  const el=document.getElementById("joy"),knob=document.getElementById("joyKnob");
  let id=null;
  function set(e){
    const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let dx=(e.clientX-cx)/(r.width/2),dy=(e.clientY-cy)/(r.height/2);
    const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
    kernel.joy.x=dx;kernel.joy.y=dy;kernel.joy.on=Math.hypot(dx,dy)>.12;
    knob.style.transform="translate("+(dx*34)+"px,"+(dy*34)+"px)";
  }
  el.addEventListener("pointerdown",e=>{id=e.pointerId;el.setPointerCapture(id);kernel.audioInit();set(e);e.preventDefault()});
  el.addEventListener("pointermove",e=>{if(e.pointerId===id)set(e)});
  const end=e=>{if(e.pointerId!==id)return;id=null;kernel.joy.x=kernel.joy.y=0;kernel.joy.on=false;knob.style.transform=""};
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);
  const bind=(id2,fn)=>{const b=document.getElementById(id2);
    b.addEventListener("pointerdown",e=>{e.preventDefault();kernel.audioInit();fn(b)})};
  bind("bAtk",()=>kernel.queueAttack());
  bind("bJmp",()=>kernel.queueJump());
  bind("bUse",()=>kernel.doInteract());
  bind("bRun",b=>{if(kernel.P.started&&!kernel.P.grounded){kernel.startAirDash();return}   // in the air it is the dash button
    kernel.touchSprint=!kernel.touchSprint;b.classList.toggle("on",kernel.touchSprint)});
})();
}
