/**
 * 第 56 層 帕尼村與巨樹古道 — HUD 工具
 * 職責：提示、字幕、傷害數字等介面小工具
 * 來源：原單檔 index.html 第 5248–5269 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：V3, rr, scene
 * 匯出（kernel 共享）：$, damageNum, dmgPool, subtitle, toast
 */

let kernel;
let subTimer, toastTimer, dmgHead;


function subtitle(who,text,dur){
  const el=kernel.$("sub");el.innerHTML=(who?"<small>"+who+"</small>":"")+text;
  el.style.opacity=1;clearTimeout(subTimer);
  subTimer=setTimeout(()=>el.style.opacity=0,(dur||3.4)*1000);
}

function toast(text,dur){
  const el=kernel.$("toast");el.textContent=text;el.classList.add("on");
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("on"),(dur||3)*1000);
}

function damageNum(p,text,crit){
  const d=kernel.dmgPool[dmgHead=(dmgHead+1)%8],g=d.c.getContext("2d");
  g.clearRect(0,0,256,96);g.textAlign="center";g.textBaseline="middle";
  g.font=(crit?"900 58px":"700 44px")+" 'Noto Sans TC',sans-serif";
  g.lineWidth=8;g.strokeStyle="rgba(6,12,18,.92)";g.strokeText(text,128,48);
  g.fillStyle=crit?"#ffd75e":"#eaf6fc";g.fillText(text,128,48);
  if(crit){g.font="700 19px 'Noto Sans TC',sans-serif";g.fillStyle="#ff9a4a";g.fillText("CRITICAL",128,84)}
  d.t.needsUpdate=true;
  d.s.position.copy(p).add(new kernel.V3(kernel.rr(-.4,.4),.7,0));
  d.s.scale.set(crit?2.6:1.9,crit?.98:.71,1);
  d.s.visible=true;d.life=1.15;d.vy=1.7;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.subtitle = subtitle;
  kernel.toast = toast;
  kernel.damageNum = damageNum;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ HUD helpers ══════════ */
kernel.$ = id=>document.getElementById(id);

subTimer = 0;
toastTimer = 0;

/* floating damage numbers */
kernel.dmgPool = [];

for(let i=0;i<8;i++){
  const c=document.createElement("canvas");c.width=256;c.height=96;
  const t=new kernel.THREE.CanvasTexture(c);t.colorSpace=kernel.THREE.SRGBColorSpace;
  const s=new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}));
  s.scale.set(1.9,.71,1);s.visible=false;kernel.scene.add(s);
  kernel.dmgPool.push({s,c,t,life:0,vy:0});
}

dmgHead = 0;
}
