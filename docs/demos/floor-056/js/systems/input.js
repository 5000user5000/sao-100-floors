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

const isUIControl=t=>!!(t&&t.closest&&t.closest("button,input,textarea,select,a,[contenteditable='true'],[role='button']"));
const isEditable=t=>!!(t&&(t.isContentEditable||
  (t.closest&&t.closest("input,textarea,[contenteditable]:not([contenteditable='false'])"))));
addEventListener("keydown",e=>{
  if(isEditable(e.target))return; /* LINK START 自訂 ID 等輸入框打字：Space/Enter/E/Q/N 全不穿透遊戲 */
  if(isUIControl(e.target)&&(e.code==="Space"||e.code==="Enter"))return; /* 焦點在 UI 按鈕：讓瀏覽器正常啟動，不攔跳躍 */
  if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault(); // 方向鍵移動同 WASD（combat moveInput）
  if(e.repeat)return;
  /* 擴充按鍵路由：節奏命中/地圖/Esc 關面板（UI 焦點排除已在上方處理） */
  if(kernel.P.started&&typeof kernel.expansionKey==="function"&&kernel.expansionKey(e.code))return;
  kernel.keys[e.code]=true;
  if(!kernel.P.started&&(e.code==="Enter"||e.code==="Space")){kernel.startGame();return}
  if(e.code==="Space")kernel.queueJump();
  if((e.code==="ShiftLeft"||e.code==="ShiftRight")&&kernel.P.started&&!kernel.P.grounded)kernel.startAirDash();
  if(e.code==="KeyE")kernel.doInteract();
  if(e.code==="KeyN")kernel.toggleNight();
  if(e.code==="KeyF"||e.code==="KeyJ")kernel.queueAttack();
  if(e.code==="KeyQ"&&kernel.bossGuard)kernel.bossGuard(true);
  if(e.code==="KeyC"&&kernel.bossDodge)kernel.bossDodge();
  if(e.code==="Escape"){document.getElementById("lore").classList.remove("on");
    if(typeof kernel.closeDialogue==="function")kernel.closeDialogue()}
});

addEventListener("keyup",e=>{kernel.keys[e.code]=false;
  if(e.code==="KeyQ"&&kernel.bossGuard)kernel.bossGuard(false)});

drag = null;

kernel.canvas.addEventListener("pointerdown",e=>{
  kernel.audioInit();
  if(drag)return; /* 鏡頭拖曳已有擁有者，第二指不覆蓋 */
  drag={x:e.clientX,y:e.clientY,moved:0,t:performance.now(),id:e.pointerId,btn:e.button,type:e.pointerType};
  try{kernel.canvas.setPointerCapture(e.pointerId)}catch(_){}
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
  if(!drag||e.pointerId!==drag.id)return;
  /* 輕點揮劍只認滑鼠；手機觸控走攻擊按鈕，拖曳轉鏡頭不誤揮 */
  if(kernel.P.started&&drag.type==="mouse"&&e.pointerType==="mouse"&&drag.btn===0&&drag.moved<7&&performance.now()-drag.t<350)kernel.queueAttack();
  drag=null;
});

const endDrag=e=>{if(drag&&e.pointerId===drag.id)drag=null};
kernel.canvas.addEventListener("pointercancel",endDrag);
kernel.canvas.addEventListener("lostpointercapture",endDrag);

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
  el.addEventListener("pointerdown",e=>{if(id!==null)return;id=e.pointerId;try{el.setPointerCapture(id)}catch(_){}kernel.audioInit();set(e);e.preventDefault()});
  el.addEventListener("pointermove",e=>{if(e.pointerId===id)set(e)});
  const end=e=>{if(e.pointerId!==id)return;id=null;kernel.joy.x=kernel.joy.y=0;kernel.joy.on=false;knob.style.transform=""};
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);el.addEventListener("lostpointercapture",end);
  kernel.resetJoy=()=>{id=null;kernel.joy.x=kernel.joy.y=0;kernel.joy.on=false;knob.style.transform=""};
  const bind=(id2,fn)=>{const b=document.getElementById(id2);
    b.addEventListener("pointerdown",e=>{e.preventDefault();kernel.audioInit();fn(b)})};
  bind("bAtk",()=>kernel.queueAttack());
  bind("bJmp",()=>kernel.queueJump());
  bind("bUse",()=>kernel.doInteract());
  bind("bRun",b=>{if(kernel.P.started&&!kernel.P.grounded){kernel.startAirDash();return}   // in the air it is the dash button
    kernel.touchSprint=!kernel.touchSprint;b.classList.toggle("on",kernel.touchSprint)});
})();

/* 切頁/失焦清除輸入狀態，防止回來後持續移動 */
const clearInput=()=>{kernel.keys={};drag=null;if(kernel.resetJoy)kernel.resetJoy();kernel.touchSprint=false};
addEventListener("blur",clearInput);
document.addEventListener("visibilitychange",()=>{if(document.hidden)clearInput()});
}
