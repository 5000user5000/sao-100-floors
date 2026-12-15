/**
 * 第 56 層 帕尼村與巨樹古道 — 相機
 * 職責：跟隨相機、碰撞拉近、震動
 * 來源：原單檔 index.html 第 6715–6717 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：P, V3, camera, cameraClearPoint, damp, easeIO, groundH, reduced, rr
 * 匯出（kernel 共享）：camBlend, camFrom, camLook, lookFrom, updateCamera
 */

let kernel;


function updateCamera(dt,time){
  if(!kernel.P.started){
    const t=time*.055;
    kernel.camera.position.set(
      6+Math.sin(t)*5-Math.min(5,time*.18),
      6.2+Math.sin(time*.11)*1.0,
      15.5+Math.cos(t*.8)*3.2);
    kernel.camLook.set(-27+Math.sin(time*.07)*5,5.4+Math.sin(time*.09)*.8,-4);
    kernel.camera.lookAt(kernel.camLook);
    return;
  }
  kernel.P.camDist=kernel.damp(kernel.P.camDist,kernel.P.camDistT,6,dt);
  const target=kernel.P.pos.clone().add(new kernel.V3(0,1.60,0));
  const cp=Math.cos(kernel.P.camPitch),sp=Math.sin(kernel.P.camPitch);
  let want=target.clone().add(new kernel.V3(
    Math.sin(kernel.P.camTheta)*cp,sp+.12,Math.cos(kernel.P.camTheta)*cp).multiplyScalar(kernel.P.camDist));
  if(kernel.camBlend>=1&&typeof kernel.cameraClearPoint==="function")want=kernel.cameraClearPoint(target,want);
  want.y=Math.max(want.y,kernel.groundH(want.x,want.z)+.55);
  if(kernel.camBlend<1&&kernel.camFrom){
    kernel.camBlend=Math.min(1,kernel.camBlend+dt/1.5);
    const e=kernel.easeIO(kernel.camBlend);
    kernel.camera.position.copy(kernel.camFrom).lerp(want,e);
    kernel.camLook.copy(kernel.lookFrom).lerp(target,e);
  }else{
    kernel.camera.position.x=kernel.damp(kernel.camera.position.x,want.x,14,dt);
    kernel.camera.position.y=kernel.damp(kernel.camera.position.y,want.y,10,dt);
    kernel.camera.position.z=kernel.damp(kernel.camera.position.z,want.z,14,dt);
    kernel.camLook.copy(target);
  }
  if(kernel.P.shake>.003&&!kernel.reduced){
    kernel.camLook.x+=kernel.rr(-1,1)*kernel.P.shake*.22;kernel.camLook.y+=kernel.rr(-1,1)*kernel.P.shake*.18;
    kernel.camera.position.y+=kernel.rr(-1,1)*kernel.P.shake*.1;
  }
  kernel.P.shake*=Math.exp(-7*dt);
  kernel.camera.lookAt(kernel.camLook);
  const wantFov=(kernel.P.fov||54)+kernel.P.sprintW*10+kernel.P.atkW*2.5+(kernel.reduced?0:kernel.P.dashW*6.5);
  if(Math.abs(kernel.camera.fov-wantFov)>.05){
    kernel.camera.fov=kernel.damp(kernel.camera.fov,wantFov,5,dt);kernel.camera.updateProjectionMatrix();
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.updateCamera = updateCamera;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ camera ══════════ */
kernel.camBlend = 0;
kernel.camFrom = null;
kernel.lookFrom = null;

kernel.camLook = new kernel.V3(-24,5,-2);
}
