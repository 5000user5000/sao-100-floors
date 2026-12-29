/**
 * 第 47 層 回憶之丘與繁花之城 — 特效池
 * 職責：碎裂多邊形、火花、花粉彈
 * 來源：原單檔 index.html 第 4375–4472 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：M, Snd, TAU, V3, anim, cam, clamp, dlgState, groundH, pick, player, quest, resolveCollisions, rr, scene, softC, spawnDmg, tex, toast, updateHUD
 * 匯出（kernel 共享）：FX, buildFX, burst, damagePlayer, shatterAt, updateFX, warpTo
 */

let kernel;
let _fxM,_fxQ,_fxE,_fxP,_fxS;const _burstC={c:null,cc:null}; /* burst 暫存 Color，避免每粒子 clone 配置 */ /* updateFX 預配置暫存，避免每幀 new Matrix4/Quaternion/Euler/Vector3 */
function _fxTemps(){if(!_fxM){_fxM=new kernel.THREE.Matrix4();_fxQ=new kernel.THREE.Quaternion();_fxE=new kernel.THREE.Euler();_fxP=new kernel.V3();_fxS=new kernel.V3()}return _fxM}


function buildFX(){
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array([0,.16,0,-.14,-.1,0,.15,-.08,0]),3));
  g.computeVertexNormals();
  const im=new kernel.THREE.InstancedMesh(g,new kernel.THREE.MeshBasicMaterial({side:kernel.THREE.DoubleSide,transparent:true,opacity:.95}),420);
  im.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);im.frustumCulled=false;kernel.scene.add(im);
  kernel.FX.shardMesh=im;
  const c=new kernel.THREE.Color();
  for(let i=0;i<420;i++){kernel.FX.shards.push({t:9,pos:new kernel.V3(),vel:new kernel.V3(),rot:kernel.rr(0,9),rv:kernel.rr(-9,9),s:1});
    im.setColorAt(i,c.set(0x9fe0ff));im.setMatrixAt(i,kernel.M(0,-99,0))}
  const N=600;
  kernel.FX.sparkDat=Array.from({length:N},()=>({t:9,life:1,pos:new kernel.V3(0,-99,0),vel:new kernel.V3(),grav:0}));
  const sg=new kernel.THREE.BufferGeometry();
  const sparkPos=new Float32Array(N*3);for(let i=0;i<N;i++)sparkPos[i*3+1]=-99; /* 初始藏好，updateFX 才能跳過非活躍粒子 */
  sg.setAttribute("position",new kernel.THREE.BufferAttribute(sparkPos,3));
  sg.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(N*3),3));
  kernel.FX.sparks=new kernel.THREE.Points(sg,new kernel.THREE.PointsMaterial({size:.16,map:kernel.tex(kernel.softC,false),vertexColors:true,
    transparent:true,depthWrite:false,blending:kernel.THREE.AdditiveBlending}));
  kernel.FX.sparks.frustumCulled=false;kernel.scene.add(kernel.FX.sparks);
  kernel.FX.sparkI=0;kernel.FX.shardI=0;
}

function burst(x,y,z,n,col,speed,life,grav,up){
  if(!_burstC.c){_burstC.c=new kernel.THREE.Color();_burstC.cc=new kernel.THREE.Color()}
  const c=_burstC.c.set(col),cols=kernel.FX.sparks.geometry.attributes.color;
  for(let i=0;i<n;i++){
    const s=kernel.FX.sparkDat[kernel.FX.sparkI],idx=kernel.FX.sparkI;kernel.FX.sparkI=(kernel.FX.sparkI+1)%kernel.FX.sparkDat.length;
    const a=kernel.rr(0,kernel.TAU),e=kernel.rr(-.5,1.1),sp=(speed||3)*kernel.rr(.35,1.15);
    s.t=0;s.life=(life||.8)*kernel.rr(.6,1.25);s.grav=grav===undefined?-4:grav;
    s.pos.set(x+kernel.rr(-.15,.15),y+kernel.rr(-.15,.15),z+kernel.rr(-.15,.15));
    s.vel.set(Math.cos(a)*Math.cos(e)*sp,Math.sin(e)*sp+(up||0),Math.sin(a)*Math.cos(e)*sp);
    const cc=_burstC.cc.copy(c).offsetHSL(kernel.rr(-.03,.03),0,kernel.rr(-.08,.14));
    cols.setXYZ(idx,cc.r,cc.g,cc.b);
  }
  cols.needsUpdate=true;
}

function shatterAt(x,y,z,n,cols,speed){
  const c=new kernel.THREE.Color();
  for(let i=0;i<n;i++){
    const s=kernel.FX.shards[kernel.FX.shardI],idx=kernel.FX.shardI;kernel.FX.shardI=(kernel.FX.shardI+1)%kernel.FX.shards.length;
    const a=kernel.rr(0,kernel.TAU),e=kernel.rr(-.2,1.2),sp=(speed||4.5)*kernel.rr(.3,1.2);
    s.t=0;s.life=kernel.rr(.9,1.7);s.s=kernel.rr(.7,2.1);
    s.pos.set(x+kernel.rr(-.6,.6),y+kernel.rr(-.8,.9),z+kernel.rr(-.6,.6));
    s.vel.set(Math.cos(a)*Math.cos(e)*sp,Math.sin(e)*sp+2.2,Math.sin(a)*Math.cos(e)*sp);
    kernel.FX.shardMesh.setColorAt(idx,c.set(kernel.pick(cols||[0x9fe0ff,0xd8f4ff,0x6fc4e8,0xffffff])));
  }
  if(kernel.FX.shardMesh.instanceColor)kernel.FX.shardMesh.instanceColor.needsUpdate=true;
}

function updateFX(dt){
  _fxTemps();
  let shardDirty=false;
  kernel.FX.shards.forEach((s,i)=>{
    if(s.t>3)return;
    shardDirty=true;
    s.t+=dt;
    if(s.t>s.life){_fxE.set(0,0,0);_fxQ.setFromEuler(_fxE);
      kernel.FX.shardMesh.setMatrixAt(i,_fxM.compose(_fxP.set(0,-99,0),_fxQ,_fxS.set(1,1,1)));s.t=9;return}
    s.vel.y-=6.5*dt;s.vel.multiplyScalar(1-1.4*dt);
    s.pos.addScaledVector(s.vel,dt);s.rot+=s.rv*dt;
    const sc=s.s*kernel.clamp((s.life-s.t)/.35,0,1);
    _fxE.set(s.rot*1.3,s.rot,s.rot*.7);_fxQ.setFromEuler(_fxE);
    kernel.FX.shardMesh.setMatrixAt(i,_fxM.compose(_fxP.set(s.pos.x,s.pos.y,s.pos.z),_fxQ,_fxS.set(sc,sc,sc)));
  });
  if(shardDirty)kernel.FX.shardMesh.instanceMatrix.needsUpdate=true;
  const p=kernel.FX.sparks.geometry.attributes.position;
  let sparkDirty=false;
  kernel.FX.sparkDat.forEach((s,i)=>{
    if(s.t>=3)return; /* 非活躍粒子不寫入、不標 needsUpdate */
    sparkDirty=true;s.t+=dt;
    if(s.t>s.life){s.pos.y=-99;s.t=9}
    else{s.vel.y+=s.grav*dt;s.pos.addScaledVector(s.vel,dt)}
    p.setXYZ(i,s.pos.x,s.pos.y,s.pos.z);
  });
  if(sparkDirty)p.needsUpdate=true;
  // 花粉彈
  for(let i=kernel.FX.projectiles.length-1;i>=0;i--){
    const pr=kernel.FX.projectiles[i];pr.t+=dt;
    pr.vel.y-=3.2*dt;pr.pos.addScaledVector(pr.vel,dt);
    pr.mesh.position.copy(pr.pos);
    pr.mesh.rotation.y+=dt*9;pr.mesh.rotation.x+=dt*7;
    if(Math.random()<.8)kernel.burst(pr.pos.x,pr.pos.y,pr.pos.z,1,0xffd23e,.4,.5,0);
    const d=Math.hypot(pr.pos.x-kernel.player.pos.x,pr.pos.z-kernel.player.pos.z);
    if(d<.75&&Math.abs(pr.pos.y-(kernel.player.y+1.2))<1.2){
      kernel.damagePlayer(pr.dmg,pr.pos);kernel.burst(pr.pos.x,pr.pos.y,pr.pos.z,26,0xffc94d,3.4,.8,-2);
      kernel.scene.remove(pr.mesh);kernel.FX.projectiles.splice(i,1);continue;
    }
    if(pr.t>3.4||pr.pos.y<kernel.groundH(pr.pos.x,pr.pos.z)){
      kernel.burst(pr.pos.x,pr.pos.y+.2,pr.pos.z,16,0xe8c96a,2.4,.7,-2);
      kernel.scene.remove(pr.mesh);kernel.FX.projectiles.splice(i,1);
    }
  }
}

function damagePlayer(dmg,from){
  if(kernel.bossDamageIntercept&&kernel.bossDamageIntercept(dmg,from))return;
  if(kernel.player.hurtT>0||kernel.dlgState)return;
  kernel.player.hp-=dmg;kernel.player.hurtT=.65;kernel.Snd.hurt();kernel.updateHUD();
  kernel.spawnDmg(kernel.player.pos.x,kernel.player.y+2.1,kernel.player.pos.z,"-"+dmg,"hurt");
  kernel.burst(kernel.player.pos.x,kernel.player.y+1.2,kernel.player.pos.z,18,0xff8a7a,3,.6,-3);
  kernel.cam.shake=Math.min(.5,kernel.cam.shake+.28);
  if(from){const dx=kernel.player.pos.x-from.x,dz=kernel.player.pos.z-from.z,l=Math.hypot(dx,dz)||1;
    kernel.player.vel.x+=dx/l*5;kernel.player.vel.z+=dz/l*5}
  if(kernel.player.hp<=0){
    kernel.player.hp=kernel.player.maxhp*.55;
    kernel.toast("在花香中醒來——被送回了弗洛莉亞廣場","YOU ARE SAFE");
    kernel.warpTo(0,29,Math.PI);kernel.updateHUD();
  }
}

function warpTo(x,z,yaw){
  kernel.burst(kernel.player.pos.x,kernel.player.y+1.2,kernel.player.pos.z,40,0x8ad4f2,3.4,1,1.5,2);
  kernel.player.pos.set(x,0,z);kernel.resolveCollisions(kernel.player.pos,.38); /* 瞬移後立即解碰撞，不卡進牆裡 */
  kernel.player.y=kernel.groundH(kernel.player.pos.x,kernel.player.pos.z);kernel.player.vy=0;kernel.player.vel.set(0,0,0);
  if(yaw!==undefined){kernel.player.yaw=yaw;kernel.cam.yaw=yaw+Math.PI}
  kernel.player.sitting=null;
  kernel.burst(kernel.player.pos.x,kernel.player.y+1.2,kernel.player.pos.z,46,0x8ad4f2,3.4,1.1,1.5,2);
  kernel.Snd.warp();
  if(kernel.quest.stage===1&&kernel.anim.rei){kernel.anim.rei.pos.set(kernel.player.pos.x+1.6,0,kernel.player.pos.z+1.2);
    kernel.resolveCollisions(kernel.anim.rei.pos,.34)}
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildFX = buildFX;
  kernel.burst = burst;
  kernel.shatterAt = shatterAt;
  kernel.updateFX = updateFX;
  kernel.damagePlayer = damagePlayer;
  kernel.warpTo = warpTo;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 特效池：碎裂多邊形 / 火花 / 花粉彈 ---------- */
kernel.FX = {shards:[],sparks:null,projectiles:[]};
}
