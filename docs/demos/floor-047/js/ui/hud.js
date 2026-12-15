/**
 * 第 47 層 回憶之丘與繁花之城 — HUD 與對話介面
 * 職責：名牌、泡泡、傷害數字、對話
 * 來源：原單檔 index.html 第 4303–4369 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, Snd, V3, camera, clamp, player, rr
 * 匯出（kernel 共享）：advanceDialogue, dlgState, dmgPool, flashZone, makeLabel, openDialogue, placeLabel, project, setQuest, spawnDmg, toast, updateHUD, zoneCur, zoneT
 */

let kernel;
let labelLayer, fxLayer, _pv;


function makeLabel(cls){
  const d=document.createElement("div");d.className=cls;d.style.display="none";
  labelLayer.appendChild(d);return d;
}

function project(x,y,z){
  _pv.set(x,y,z).project(kernel.camera);
  if(_pv.z>1||_pv.z<-1)return null;
  return [(_pv.x*.5+.5)*innerWidth,(-_pv.y*.5+.5)*innerHeight,_pv.z];
}

function placeLabel(el,x,y,z,maxD){
  const d=Math.hypot(x-kernel.player.pos.x,z-kernel.player.pos.z);
  if(d>(maxD||34)){el.style.display="none";return false}
  const p=kernel.project(x,y,z);
  if(!p||p[0]<-90||p[0]>innerWidth+90||p[1]<-60||p[1]>innerHeight+60){el.style.display="none";return false}
  el.style.display="block";
  el.style.left=p[0]+"px";el.style.top=p[1]+"px";
  el.style.opacity=kernel.clamp(1.25-d/(maxD||34),0,1);
  el.style.zIndex=String(100-Math.min(99,d|0));
  return true;
}

function spawnDmg(x,y,z,text,cls){
  const d=document.createElement("div");d.className="dmg "+(cls||"");d.textContent=text;
  fxLayer.appendChild(d);
  kernel.dmgPool.push({d,x:x+kernel.rr(-.3,.3),y,z,t:0,vy:2.3});
}

function toast(main,sub,ms){
  const d=document.createElement("div");d.className="toast";
  d.innerHTML=(sub?"<small>"+sub+"</small>":"")+main;
  kernel.$("toasts").appendChild(d);
  setTimeout(()=>{d.classList.add("out");setTimeout(()=>d.remove(),450)},ms||2900);
  while(kernel.$("toasts").children.length>3)kernel.$("toasts").firstChild.remove();
}

function openDialogue(name,title,lines,onDone,npc){
  kernel.dlgState={name,title,lines:lines.slice(),i:0,chars:0,onDone,npc};
  kernel.$("dlgname").innerHTML=name+(title?"<span>"+title+"</span>":"");
  kernel.$("dlg").classList.add("on");
  kernel.$("dlgtext").textContent="";
  kernel.Snd.ui();
}

function advanceDialogue(){
  if(!kernel.dlgState)return;
  const line=kernel.dlgState.lines[kernel.dlgState.i];
  if(kernel.dlgState.chars<line.length){kernel.dlgState.chars=line.length;kernel.$("dlgtext").textContent=line;return}
  kernel.dlgState.i++;kernel.dlgState.chars=0;kernel.Snd.ui();
  if(kernel.dlgState.i>=kernel.dlgState.lines.length){
    const cb=kernel.dlgState.onDone;kernel.dlgState=null;
    kernel.$("dlg").classList.remove("on");
    if(cb)cb();
  }
}

function cancelDialogue(){ /* Esc 取消：關閉但不執行 onDone（退出意圖≠讀完） */
  if(!kernel.dlgState)return;
  kernel.dlgState=null;
  kernel.$("dlg").classList.remove("on");
}

function setQuest(t,d){kernel.$("questt").textContent=t;kernel.$("questd").textContent=d}

function updateHUD(){
  const f=kernel.clamp(kernel.player.hp/kernel.player.maxhp,0,1);
  kernel.$("hpfill").style.width="calc("+(f*100)+"% - 4px)";
  kernel.$("hpfill").className=f<.35?"low":"";
  kernel.$("hpnum").textContent=Math.max(0,Math.round(kernel.player.hp)).toLocaleString()+" / "+kernel.player.maxhp.toLocaleString();
  kernel.$("colnum").textContent=kernel.player.col.toLocaleString();
  const st=kernel.$("stfill");if(st){st.style.width=kernel.clamp(kernel.player.stamina,0,100)+"%";
    st.className=kernel.player.stamina<30?"low":""}
}

function flashZone(name,sub){
  kernel.$("zfname").textContent=name;kernel.$("zfsub").textContent=sub||"47TH FLOOR";
  kernel.$("zoneflash").style.opacity=1;kernel.zoneT=2.6;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeLabel = makeLabel;
  kernel.project = project;
  kernel.placeLabel = placeLabel;
  kernel.spawnDmg = spawnDmg;
  kernel.toast = toast;
  kernel.openDialogue = openDialogue;
  kernel.advanceDialogue = advanceDialogue;
  kernel.cancelDialogue = cancelDialogue;
  kernel.setQuest = setQuest;
  kernel.updateHUD = updateHUD;
  kernel.flashZone = flashZone;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- UI：名牌 / 泡泡 / 傷害數字 / 對話 ---------- */
labelLayer = kernel.$("labels");
fxLayer = kernel.$("fx");

_pv = new kernel.V3();

kernel.dmgPool = [];

kernel.dlgState = null;

kernel.$("dlg").addEventListener("pointerdown",e=>{e.stopPropagation();kernel.advanceDialogue()});

kernel.zoneCur = "";
kernel.zoneT = 0;
}
