/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 晝夜
 * 職責：天色與夜間氛圍
 * 來源：原單檔 index.html 第 4386–4427 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, MAT, V3, hemi, initAudio, lerp, nightLights, renderer, rim, scene, sfx, skyUni, smooth, startGame, started, sun, toast
 * 匯出（kernel 共享）：applySky, nightT, nightTarget, toggleNight
 */

let kernel;
let PAL;


function toggleNight(){
  kernel.nightTarget=kernel.nightTarget?0:1;
  kernel.$("btnNight").textContent=kernel.nightTarget?"迎接黎明":"夜幕降臨";
  if(kernel.nightTarget)kernel.toast("夜幕降臨","西山方向傳來低吼——白龍 X'rphan 是夜行性的。",3.6);
  else kernel.toast("黎明","鉛灰的雲層後透出冷光，商隊開始套車。",3);
  kernel.sfx("chime");
}

function applySky(){
  var a=PAL.day,b=PAL.night,k=kernel.smooth(kernel.nightT);
  kernel.skyUni.uTop.value.copy(a.top).lerp(b.top,k);
  kernel.skyUni.uMid.value.copy(a.mid).lerp(b.mid,k);
  kernel.skyUni.uBot.value.copy(a.bot).lerp(b.bot,k);
  kernel.skyUni.uNight.value=k;
  kernel.scene.fog.color.copy(a.fog).lerp(b.fog,k);
  kernel.scene.fog.near=kernel.lerp(a.fogN,b.fogN,k);kernel.scene.fog.far=kernel.lerp(a.fogF,b.fogF,k);
  kernel.sun.color.copy(a.sun).lerp(b.sun,k);
  kernel.sun.intensity=kernel.lerp(a.sunI,b.sunI,k);
  kernel.hemi.intensity=kernel.lerp(a.hemiI,b.hemiI,k);
  kernel.rim.intensity=kernel.lerp(a.rimI,b.rimI,k);
  kernel.renderer.toneMappingExposure=kernel.lerp(a.exp,b.exp,k);
  kernel.sun.userData.off=(kernel.sun.userData.off||new kernel.V3()).copy(a.sunPos).lerp(b.sunPos,k);
  kernel.skyUni.uSunDir.value.copy(kernel.sun.userData.off).normalize();
  kernel.nightLights.forEach(function(l){l.intensity=k*52});
  kernel.MAT.lampGlow.emissiveIntensity=1.3+k*1.8;
  kernel.MAT.glass.emissiveIntensity=0.3+k*0.7;
  var mins=Math.round(kernel.lerp(16*60+40,22*60+15,k));
  kernel.$("clock").textContent=String(Math.floor(mins/60)).padStart(2,"0")+":"+String(mins%60).padStart(2,"0")+
    (k>0.5?"　龍醒之夜":"　鉛灰冷風");
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.toggleNight = toggleNight;
  kernel.applySky = applySky;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ day / night ============ */
kernel.nightT = 0;
kernel.nightTarget = 0;

kernel.$("btnNight").addEventListener("click",function(){kernel.initAudio();if(!kernel.started)kernel.startGame();kernel.toggleNight()});

PAL = {
  day:{top:new kernel.THREE.Color(0x5f7d99),mid:new kernel.THREE.Color(0xa9bccb),bot:new kernel.THREE.Color(0xdccfb6),
    fog:new kernel.THREE.Color(0xb2c0cb),sun:new kernel.THREE.Color(0xffe0b8),sunI:2.7,hemiI:0.72,rimI:0.7,exp:1.13,
    sunPos:new kernel.V3(66,42,34),fogN:78,fogF:360},
  night:{top:new kernel.THREE.Color(0x0a1424),mid:new kernel.THREE.Color(0x16263c),bot:new kernel.THREE.Color(0x2a3444),
    fog:new kernel.THREE.Color(0x16202e),sun:new kernel.THREE.Color(0x9fc0e8),sunI:0.85,hemiI:0.3,rimI:0.5,exp:1.05,
    sunPos:new kernel.V3(-58,66,-42),fogN:52,fogF:280}
};


/* compass */
(function(){
  var inner=kernel.$("compassInner"),marks=[["北",0],["東北",45],["東",90],["東南",135],["南",180],["西南",225],["西",270],["西北",315]];
  var html="";
  for(var rep=-1;rep<=1;rep++)marks.forEach(function(m){
    html+='<i style="left:'+((m[1]+rep*360)*1.6)+'px;'+(m[0].length===1?"font-weight:800;color:#fff":"color:#9db4c4;font-size:9.5px")+'">'+m[0]+"</i>";
  });
  inner.innerHTML=html;
})();
}
