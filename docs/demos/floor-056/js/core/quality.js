/**
 * 第 56 層 帕尼村與巨樹古道 — 後製與畫質
 * 職責：Bloom 後製、視窗縮放、自適應畫質
 * 來源：原單檔 index.html 第 6758–6777 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：P, PR, SOFTWARE, camera, lerp, renderer, scene, sun
 * 匯出（kernel 共享）：adaptive, composer, useBloom
 */

let kernel;
let bloom, qualityStep, frameEMA, qualityTimer;


function resize(){
  const w=innerWidth,h=innerHeight;
  kernel.renderer.setPixelRatio(kernel.PR);kernel.renderer.setSize(w,h);
  kernel.camera.aspect=w/h;
  kernel.camera.fov=w<h?66:54;kernel.P.fov=kernel.camera.fov;
  kernel.camera.updateProjectionMatrix();
  if(kernel.composer){kernel.composer.setPixelRatio(kernel.PR);kernel.composer.setSize(w,h)}
}

function adaptive(dt){
  frameEMA=kernel.lerp(frameEMA,dt*1000,.04);
  qualityTimer+=dt;
  if(qualityTimer<3)return;
  qualityTimer=0;
  if(frameEMA>27&&qualityStep<3){
    qualityStep++;
    if(qualityStep===1)kernel.PR=Math.min(kernel.PR,1.35);
    if(qualityStep===2){kernel.PR=1.1;kernel.sun.shadow.mapSize.set(1536,1536);
      if(kernel.sun.shadow.map){kernel.sun.shadow.map.dispose();kernel.sun.shadow.map=null}}
    if(qualityStep===3){kernel.PR=1;kernel.useBloom=false;kernel.qualityDegraded=true}
    resize();
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.adaptive = adaptive;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ post, resize, adaptive quality ══════════ */
kernel.composer = null;
bloom = null;
kernel.useBloom = !kernel.SOFTWARE;

try{
  if(kernel.SOFTWARE)throw 0;
  kernel.composer=new kernel.THREE.EffectComposer(kernel.renderer);
  kernel.composer.addPass(new kernel.THREE.RenderPass(kernel.scene,kernel.camera));
  bloom=new kernel.THREE.UnrealBloomPass(new kernel.THREE.Vector2(innerWidth/2,innerHeight/2),.42,.75,.82);
  kernel.composer.addPass(bloom);
  kernel.composer.addPass(new kernel.THREE.OutputPass());
}catch(e){kernel.composer=null;kernel.useBloom=false}

addEventListener("resize",resize);
resize();

qualityStep = 0;
frameEMA = 16;
qualityTimer = 0;
}
