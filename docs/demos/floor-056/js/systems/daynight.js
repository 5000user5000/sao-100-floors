/**
 * 第 56 層 帕尼村與巨樹古道 — 晝夜
 * 職責：天色、燈光與夜間氛圍切換
 * 來源：原單檔 index.html 第 6686–6690 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, P, V3, discMat, fireLights, glowBig, glowSmall, hemi, lerp, night, renderer, rim, scene, skyU, sun
 * 匯出（kernel 共享）：applyDayNight
 */

let kernel;
let DAY, NIGHT;


function applyDayNight(time){
  const n=kernel.night;
  kernel.scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog,n);
  kernel.scene.fog.near=kernel.lerp(58,34,n);kernel.scene.fog.far=kernel.lerp(265,195,n);
  kernel.sun.color.copy(DAY.sun).lerp(NIGHT.sun,n);
  kernel.sun.intensity=kernel.lerp(3.1,.7,n);
  const dir=DAY.sunPos.clone().lerp(NIGHT.sunPos,n).normalize();
  kernel.sun.position.copy(kernel.P.pos).addScaledVector(dir,105);
  kernel.sun.target.position.copy(kernel.P.pos);
  kernel.hemi.color.copy(DAY.hemiS).lerp(NIGHT.hemiS,n);
  kernel.hemi.groundColor.copy(DAY.hemiG).lerp(NIGHT.hemiG,n);
  kernel.hemi.intensity=kernel.lerp(.92,.4,n);
  kernel.rim.intensity=kernel.lerp(.5,.22,n);
  kernel.scene.environmentIntensity=kernel.lerp(.5,.16,n);
  kernel.skyU.uNight.value=n;kernel.skyU.uTime.value=time;
  kernel.MAT.window.emissiveIntensity=kernel.lerp(.8,2.5,n);
  kernel.MAT.crystal.emissiveIntensity=kernel.lerp(.38,1.2,n);
  kernel.glowSmall.m.opacity=kernel.lerp(.42,.95,n);
  kernel.glowBig.m.opacity=kernel.lerp(.55,1,n);
  kernel.discMat.color.copy(DAY.disc).lerp(NIGHT.disc,n);
  kernel.renderer.toneMappingExposure=kernel.lerp(1.24,1.22,n);
  kernel.fireLights.forEach((L,i)=>{
    L.intensity=(kernel.lerp(11,34,n))*(1+Math.sin(time*11+i*7)*.14+Math.sin(time*23+i*3)*.09)});
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.applyDayNight = applyDayNight;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ day / night ══════════ */
DAY = {fog:new kernel.THREE.Color(0x93a2b0),sun:new kernel.THREE.Color(0xffd7a8),sunPos:new kernel.V3(-.72,.42,.3),
  hemiS:new kernel.THREE.Color(0xaebfd0),hemiG:new kernel.THREE.Color(0x4c4336),disc:new kernel.THREE.Color(0x828f9c)};

NIGHT = {fog:new kernel.THREE.Color(0x0d1725),sun:new kernel.THREE.Color(0x8fb4e0),sunPos:new kernel.V3(.55,.72,-.42),
  hemiS:new kernel.THREE.Color(0x2a3c55),hemiG:new kernel.THREE.Color(0x1a1611),disc:new kernel.THREE.Color(0x39465a)};
}
