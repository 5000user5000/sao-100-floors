/**
 * 第 56 層 帕尼村與巨樹古道 — 玩家本體
 * 職責：玩家狀態、劍光軌跡、空中衝刺殘影
 * 來源：原單檔 index.html 第 4952–5015 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, V3, clamp, glowC, groundH, lerp, makeSwordsman, reduced, scene, tex
 * 匯出（kernel 共享）：P, TRAIL_N, damp, dampAngle, easeIO, rig, shedDashGhost, spring, trailPts, updateDashGhosts, updateTrail
 */

let kernel;
let easeOut, trailGeo, trail, dashGhosts, dashGhostHead;let _trailC,_trailW; /* 劍光暫存Color */


function damp(a,b,l,dt){return kernel.lerp(a,b,1-Math.exp(-l*dt))}

function dampAngle(a,b,l,dt){let d=((b-a+Math.PI*3)%kernel.TAU)-Math.PI;return a+d*(1-Math.exp(-l*dt))}

function spring(s,target,k,d,dt){s.v+=((target-s.x)*k-s.v*d)*dt;s.x+=s.v*dt;return s.x}

function updateTrail(dt){
  if(kernel.skillVfx&&kernel.skillVfx.ready){trail.visible=false;return} /* 共用劍光取代自製緞帶 */
  for(let i=kernel.trailPts.length-1;i>=0;i--){kernel.trailPts[i].age+=dt;if(kernel.trailPts[i].age>.17)kernel.trailPts.splice(i,1)}
  const pos=trailGeo.attributes.position.array,col=trailGeo.attributes.color.array;
  if(!_trailC){_trailC=new kernel.THREE.Color();_trailW=new kernel.THREE.Color(0xeaffff)}
  const C=_trailC.set(kernel.weaponTrailColor||0x53d8ec),W=_trailW; /* 暫存重用，不每幀new Color */
  for(let i=0;i<kernel.TRAIL_N;i++){
    const s=kernel.trailPts[Math.min(i,kernel.trailPts.length-1)];
    if(!s||kernel.trailPts.length<2){pos.fill(0,i*6,i*6+6);col.fill(0,i*6,i*6+6);continue}
    pos.set([s.base.x,s.base.y,s.base.z,s.tip.x,s.tip.y,s.tip.z],i*6);
    const f=Math.max(0,1-s.age/.17)*1.5;
    col.set([C.r*f*.35,C.g*f*.35,C.b*f*.35,W.r*f,W.g*f,W.b*f],i*6);
  }
  trail.visible=kernel.trailPts.length>=2;
  trailGeo.attributes.position.needsUpdate=true;
  trailGeo.attributes.color.needsUpdate=true;
}

function shedDashGhost(){
  const g=dashGhosts[dashGhostHead=(dashGhostHead+1)%dashGhosts.length];
  g.sp.position.set(kernel.P.pos.x-kernel.P.dashDir.x*.25,kernel.P.pos.y+.95,kernel.P.pos.z-kernel.P.dashDir.z*.25);
  g.sp.scale.set(1.15,1.9,1);g.sp.visible=true;g.life=.34;
}

function updateDashGhosts(dt){
  for(const g of dashGhosts){
    if(g.life<=0)continue;
    g.life-=dt;
    const f=kernel.clamp(g.life/.34,0,1);
    g.sp.material.opacity=(kernel.reduced?.16:.5)*f*f;
    g.sp.scale.set(1.15+(1-f)*.9,1.9-(1-f)*.55,1);
    if(g.life<=0)g.sp.visible=false;
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.damp = damp;
  kernel.dampAngle = dampAngle;
  kernel.spring = spring;
  kernel.updateTrail = updateTrail;
  kernel.shedDashGhost = shedDashGhost;
  kernel.updateDashGhosts = updateDashGhosts;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ player + procedural animation ══════════
   No clips: a layered pose system. Gait phase is driven by distance
   travelled (no foot sliding), state weights are damped so nothing
   snaps, starts/stops/jumps carry anticipation and follow-through,
   turns lean, and cape / hair / scarf ride their own springs.      */
kernel.rig = kernel.makeSwordsman();
kernel.scene.add(kernel.rig.root);

kernel.rig.armR.sh.rotation.order="YXZ";
kernel.rig.armL.sh.rotation.order="YXZ";

kernel.rig.chest.rotation.order="YXZ";
kernel.rig.hips.rotation.order="YXZ";

kernel.P = {
  pos:new kernel.V3(-15.5,0,3.2),vel:new kernel.V3(),yaw:-Math.PI/2,vy:0,grounded:true,
  camTheta:Math.PI/2+.32,camPitch:.3,camDist:7.6,camDistT:7.6, // 出生鏡頭拉遠抬高，廣場全景不被前景擋
  phase:0,speed:0,moveW:0,airW:0,crouch:0,jumpPrep:0,landSpring:{x:0,v:0},
  capeSpring:{x:0,v:0},capeRoll:{x:0,v:0},hairSpring:{x:0,v:0},
  leanSpring:{x:0,v:0},turnRate:0,accel:0,prevSpeed:0,stepMark:0,
  atk:-1,atkT:0,atkIdx:0,atkBuffered:false,atkHit:false,atkW:0,
  headYaw:0,headPitch:0,idleT:0,sprintW:0,fov:54,shake:0,started:false,introT:0,
  hp:100,maxHp:100,invuln:0,lastDamage:-99,hurtT:0,noise:4,supportKind:"ground",
  support:null,loot:{},lookoutSeen:false,sprinting:false,
  dashT:0,dashW:0,dashDir:{x:0,z:1},dashFxT:0,
  stamina:100,maxStamina:100,stamDelay:0,stamWarnT:0,
};

kernel.P.pos.y=kernel.groundH(kernel.P.pos.x,kernel.P.pos.z);

kernel.easeIO = t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;

easeOut = t=>1-Math.pow(1-t,3);


/* sword trail ribbon */
kernel.TRAIL_N = 18;
kernel.trailPts = [];

trailGeo = new kernel.THREE.BufferGeometry();

trailGeo.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(kernel.TRAIL_N*2*3),3));

trailGeo.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(kernel.TRAIL_N*2*3),3));

(function(){const idx=[];for(let i=0;i<kernel.TRAIL_N-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  trailGeo.setIndex(idx)})();

trail = new kernel.THREE.Mesh(trailGeo,new kernel.THREE.MeshBasicMaterial({vertexColors:true,transparent:true,
  blending:kernel.THREE.AdditiveBlending,side:kernel.THREE.DoubleSide,depthWrite:false}));

trail.frustumCulled=false;
kernel.scene.add(trail);

/* air-dash afterimages: a short chain of wind sprites shed along the path,
   stretched along the dash, fading in a third of a second */
dashGhosts = [];

for(let i=0;i<16;i++){
  const sp=new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial({map:kernel.tex(kernel.glowC,false),
    color:0x9fe4f4,transparent:true,opacity:0,depthWrite:false,
    blending:kernel.THREE.AdditiveBlending}));
  sp.visible=false;kernel.scene.add(sp);dashGhosts.push({sp:sp,life:0});
}

dashGhostHead = 0;
}
