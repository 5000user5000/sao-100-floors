/**
 * 第 56 層 帕尼村與巨樹古道 — 開始與按鈕
 * 職責：進入樓層、晝夜/音效/樓層誌按鈕
 * 來源：原單檔 index.html 第 6792–6813 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, AU, P, SFX, audioInit, camBlend, camFrom, camLook, camera, lookFrom, toast, toggleNight
 * 匯出（kernel 共享）：startGame
 */

let kernel;


/* ══════════ start / buttons ══════════ */
function startGame(){
  if(kernel.P.started)return;
  kernel.audioInit();kernel.SFX.ui();
  kernel.camFrom=kernel.camera.position.clone();kernel.lookFrom=kernel.camLook.clone();kernel.camBlend=0;
  kernel.P.started=true;
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur(); // 焦點離開按鈕，方向鍵/Space 回遊戲
  kernel.$("intro").classList.add("gone");
  ["plate","ftitle","help"].forEach(id=>kernel.$(id).classList.add("on"));
  setTimeout(()=>kernel.toast("第 56 層 · 帕尼村 — 西門外有東西在等",4),600);
  setTimeout(()=>kernel.$("help").style.opacity=.55,9000);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.startGame = startGame;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.$("enter").addEventListener("click",kernel.startGame);

/* 點擊後 blur：焦點不殘留在按鈕上，之後 Space/Enter 回到遊戲而非重觸按鈕 */
kernel.$("bNight").addEventListener("click",e=>{e.stopPropagation();e.currentTarget.blur();kernel.audioInit();kernel.toggleNight()});

kernel.$("bSound").addEventListener("click",e=>{
  e.stopPropagation();e.currentTarget.blur();kernel.audioInit();
  kernel.AU.on=!kernel.AU.on;
  if(kernel.AU.master)kernel.AU.master.gain.value=kernel.AU.on?.9:0;
  kernel.$("soundLab").textContent=kernel.AU.on?"音效":"靜音";
});

kernel.$("bLore").addEventListener("click",e=>{
  e.stopPropagation();e.currentTarget.blur();kernel.audioInit();
  if(!kernel.$("lore").classList.contains("on")){kernel.P.atkBuffered=false;kernel.P.jumpPrep=0}
  kernel.$("lore").classList.toggle("on");kernel.SFX.ui();
});

const bMap=kernel.$("bMap");
if(bMap)bMap.addEventListener("click",e=>{
  e.stopPropagation();e.currentTarget.blur();kernel.audioInit();
  if(kernel.expUI)kernel.expUI.showMap();
});

kernel.$("loreClose").addEventListener("click",e=>{
  e.stopPropagation();e.currentTarget.blur();kernel.$("lore").classList.remove("on");kernel.SFX.ui();
});
}
