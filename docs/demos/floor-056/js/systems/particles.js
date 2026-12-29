/**
 * 第 56 層 帕尼村與巨樹古道 — 粒子系統
 * 職責：火花、碎片、火、煙、螢火蟲、搖籃曲音符
 * 來源：原單檔 index.html 第 4695–4813 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：SOFTWARE, TAU, TREE, WELL, bigGlowPts, chimneys, clamp, fireSrc, glowC, glowPts, groundH, lerp, noteC, pick, rng, rr, scene, smokeC, tex
 * 匯出（kernel 共享）：FLY, NOTES, burst, fireLights, glowBig, glowSmall, noteData, spawnNote, updateAmbient, updateFire, updateImp, updateSmoke
 */

let kernel;
let IMP, impData, impHead, FIRE_N, FIRE, fireData, SMK_N, SMK, smkData, DUST, dustData, flyData, noteHead;



/* ══════════ particles ══════════ */
function pointsSys(n,texture,size,blending,opacity){
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(n*3),3));
  g.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(n*3),3));
  const m=new kernel.THREE.PointsMaterial({size:size,map:kernel.tex(texture,false),transparent:true,opacity:opacity==null?1:opacity,
    vertexColors:true,depthWrite:false,blending:blending||kernel.THREE.AdditiveBlending,sizeAttenuation:true});
  const p=new kernel.THREE.Points(g,m);p.frustumCulled=false;kernel.scene.add(p);
  return {p,g,m,n,pos:g.attributes.position.array,col:g.attributes.color.array};
}

let _burstC=null;
function burst(p,n,opt){
  opt=opt||{};const C=_burstC||(_burstC=new kernel.THREE.Color());
  for(let i=0;i<n;i++){const k=impHead=(impHead+1)%900,d=impData[k];
    const a=kernel.rr(0,kernel.TAU),e=kernel.rr(-1,1),sp=kernel.rr(opt.s0||2,opt.s1||7);
    IMP.pos[k*3]=p.x+(kernel.rng()-.5)*.2;IMP.pos[k*3+1]=p.y+(kernel.rng()-.5)*.2;IMP.pos[k*3+2]=p.z+(kernel.rng()-.5)*.2;
    d.vx=Math.cos(a)*sp*Math.sqrt(1-e*e)+(opt.vx||0);
    d.vy=e*sp+(opt.vy||1.5);
    d.vz=Math.sin(a)*sp*Math.sqrt(1-e*e)+(opt.vz||0);
    d.max=d.life=kernel.rr(.35,1)*(opt.life||1);d.g=opt.g==null?10:opt.g;d.drag=opt.drag||1.4;
    C.set(kernel.pick(opt.cols||[0xffd9a0,0xffa04a,0xfff3d8]));
    d.r=C.r;d.gg=C.g;d.b=C.b;}
}

function updateImp(dt){
  let any=false;
  for(let i=0;i<900;i++){const d=impData[i];if(d.life<=0)continue;any=true;
    d.life-=dt;
    if(d.life<=0){IMP.pos[i*3+1]=-999;continue}
    d.vy-=d.g*dt;const dr=Math.max(0,1-d.drag*dt);
    d.vx*=dr;d.vz*=dr;
    IMP.pos[i*3]+=d.vx*dt;IMP.pos[i*3+1]+=d.vy*dt;IMP.pos[i*3+2]+=d.vz*dt;
    const f=Math.min(1,d.life/(d.max*.55));
    IMP.col[i*3]=d.r*f;IMP.col[i*3+1]=d.gg*f;IMP.col[i*3+2]=d.b*f;}
  IMP.p.visible=any;
  if(any){IMP.g.attributes.position.needsUpdate=true;IMP.g.attributes.color.needsUpdate=true}
}

/* glows: lanterns/windows small, fires big */
function staticGlows(list,size,col,op){
  const s=pointsSys(Math.max(1,list.length),kernel.glowC,size,kernel.THREE.AdditiveBlending,op);
  const C=new kernel.THREE.Color(col);
  list.forEach((p,i)=>{s.pos.set([p.x,p.y,p.z],i*3);s.col.set([C.r,C.g,C.b],i*3)});
  s.g.attributes.position.needsUpdate=true;s.g.attributes.color.needsUpdate=true;
  return s;
}

let _fireC=null;
function updateFire(time,dt){
  const C=_fireC||(_fireC=new kernel.THREE.Color()); // 池化，零每幀配置
  for(let i=0;i<FIRE_N;i++){const d=fireData[i],s=kernel.fireSrc[d.src];
    d.t+=dt*d.sp*1.15;if(d.t>1){d.t-=1;d.a=kernel.rr(0,kernel.TAU);d.r=Math.pow(kernel.rng(),.6)}
    const t=d.t,rad=.42*s.s*d.r*(1-t*.75);
    FIRE.pos[i*3]=s.p.x+Math.cos(d.a+time*2.2)*rad+Math.sin(time*3.1+i)*.07*t+ t*t*1.1;
    FIRE.pos[i*3+1]=s.p.y+t*1.65*s.s;
    FIRE.pos[i*3+2]=s.p.z+Math.sin(d.a+time*2.2)*rad;
    C.setHSL(.13-t*.1,1,kernel.clamp(.78-t*.62,0,.8)).multiplyScalar((1-t)*1.7);
    FIRE.col[i*3]=C.r;FIRE.col[i*3+1]=C.g;FIRE.col[i*3+2]=C.b;}
  FIRE.g.attributes.position.needsUpdate=true;FIRE.g.attributes.color.needsUpdate=true;
}

function updateSmoke(time,dt,night){
  const base=kernel.lerp(.55,.16,night);
  for(let i=0;i<SMK_N;i++){const d=smkData[i],s=kernel.chimneys[d.src];
    d.t+=dt*d.sp;if(d.t>1)d.t-=1;
    const t=d.t;
    SMK.pos[i*3]=s.x+t*t*17+Math.sin(time*.7+d.ph+t*6)*1.1*t;
    SMK.pos[i*3+1]=s.y+t*8.5;
    SMK.pos[i*3+2]=s.z+t*3.4+Math.cos(time*.6+d.ph)*.8*t;
    const a=Math.sin(Math.min(1,t*1.15)*Math.PI)*base;
    SMK.col[i*3]=a*.96;SMK.col[i*3+1]=a*.98;SMK.col[i*3+2]=a*1.05;}
  SMK.g.attributes.position.needsUpdate=true;SMK.g.attributes.color.needsUpdate=true;
}

function spawnNote(p){
  const k=noteHead=(noteHead+1)%60,d=kernel.noteData[k];
  d.life=3.4;d.x=p.x+kernel.rr(-.5,.5);d.y=p.y;d.z=p.z+kernel.rr(-.5,.5);d.sp=kernel.rr(.7,1.15);d.ph=kernel.rr(0,9);
}

function updateAmbient(time,dt,night,focus){
  for(let i=0;i<340;i++){const d=dustData[i];
    d.x+=d.sp*dt;d.z+=Math.sin(time*.8+d.ph)*dt*1.4;
    if(d.x>focus.x+65){d.x=focus.x-65;d.z=focus.z+kernel.rr(-60,60)}
    DUST.pos[i*3]=d.x;DUST.pos[i*3+1]=kernel.groundH(d.x,d.z)+d.y+Math.sin(time*1.3+d.ph)*.6;DUST.pos[i*3+2]=d.z;
    const a=kernel.lerp(.5,.14,night);
    DUST.col[i*3]=a;DUST.col[i*3+1]=a*.92;DUST.col[i*3+2]=a*.78;}
  DUST.g.attributes.position.needsUpdate=true;DUST.g.attributes.color.needsUpdate=true;
  for(let i=0;i<150;i++){const d=flyData[i];
    kernel.FLY.pos[i*3]=d.x+Math.sin(time*.5+d.ph)*2.4;
    kernel.FLY.pos[i*3+1]=kernel.groundH(d.x,d.z)+d.h+Math.sin(time*1.1+d.ph*2)*.55;
    kernel.FLY.pos[i*3+2]=d.z+Math.cos(time*.42+d.ph)*2.4;
    const a=night*Math.pow(Math.max(0,Math.sin(time*1.7+d.ph*3)),3)*1.6;
    kernel.FLY.col[i*3]=a*.75;kernel.FLY.col[i*3+1]=a;kernel.FLY.col[i*3+2]=a*.45;}
  kernel.FLY.g.attributes.position.needsUpdate=true;kernel.FLY.g.attributes.color.needsUpdate=true;
  for(let i=0;i<60;i++){const d=kernel.noteData[i];if(d.life<=0)continue;
    d.life-=dt;if(d.life<=0){kernel.NOTES.pos[i*3+1]=-999;continue}
    d.y+=dt*.85*d.sp;d.x+=Math.sin(time*2+d.ph)*dt*.7-dt*1.1;   // drift west, toward the canyon
    kernel.NOTES.pos[i*3]=d.x;kernel.NOTES.pos[i*3+1]=d.y;kernel.NOTES.pos[i*3+2]=d.z+Math.cos(time*1.6+d.ph)*.3;
    const a=Math.min(1,d.life/1.2)*1.3;
    kernel.NOTES.col[i*3]=a*.62;kernel.NOTES.col[i*3+1]=a*.9;kernel.NOTES.col[i*3+2]=a;}
  kernel.NOTES.g.attributes.position.needsUpdate=true;kernel.NOTES.g.attributes.color.needsUpdate=true;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.burst = burst;
  kernel.updateImp = updateImp;
  kernel.updateFire = updateFire;
  kernel.updateSmoke = updateSmoke;
  kernel.spawnNote = spawnNote;
  kernel.updateAmbient = updateAmbient;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* impact pool: sparks, straw, polygon shards, dust */
IMP = pointsSys(900,kernel.glowC,.17);
impData = [];

for(let i=0;i<900;i++){impData.push({life:0,max:1,vx:0,vy:0,vz:0,g:9,drag:1,r:1,gg:1,b:1});IMP.pos[i*3+1]=-999}

impHead = 0;

kernel.glowSmall = staticGlows(kernel.glowPts,1.9,0xffb95a,.5);

kernel.glowBig = staticGlows(kernel.bigGlowPts,5.2,0xff9a44,.62);

/* fire */
FIRE_N = kernel.fireSrc.length*34;

FIRE = pointsSys(FIRE_N,kernel.glowC,.42);
fireData = [];

for(let i=0;i<FIRE_N;i++)fireData.push({src:i%kernel.fireSrc.length,t:kernel.rng(),a:kernel.rr(0,kernel.TAU),r:Math.pow(kernel.rng(),.6),sp:kernel.rr(.7,1.5)});

/* chimney smoke, drifting east on the mountain wind */
SMK_N = kernel.chimneys.length*22;

SMK = pointsSys(SMK_N,kernel.smokeC,2.6,kernel.THREE.NormalBlending,.5);
smkData = [];

for(let i=0;i<SMK_N;i++)smkData.push({src:i%kernel.chimneys.length,t:kernel.rng(),sp:kernel.rr(.05,.085),ph:kernel.rr(0,9)});

/* wind-borne dust + night fireflies + lullaby notes */
DUST = pointsSys(340,kernel.glowC,.09,kernel.THREE.AdditiveBlending,.55);
dustData = [];

for(let i=0;i<340;i++)dustData.push({x:kernel.rr(-60,60),y:kernel.rr(.4,11),z:kernel.rr(-60,60),sp:kernel.rr(2.2,6),ph:kernel.rr(0,9)});

kernel.FLY = pointsSys(150,kernel.glowC,.16);
flyData = [];

for(let i=0;i<150;i++){const c=kernel.pick([[kernel.TREE.x,kernel.TREE.z+8],[-14,-14],[13,15],[-18,18],[24,-16],[-10,-38]]);
  flyData.push({x:c[0]+kernel.rr(-9,9),z:c[1]+kernel.rr(-9,9),ph:kernel.rr(0,20),h:kernel.rr(.6,3.2)})}

kernel.NOTES = pointsSys(60,kernel.noteC,.55);
kernel.noteData = [];

for(let i=0;i<60;i++){kernel.noteData.push({life:0,ph:kernel.rr(0,9),x:0,y:0,z:0,sp:1});kernel.NOTES.pos[i*3+1]=-999}

noteHead = 0;

/* real point lights, spent only where they matter */
kernel.fireLights = [];

(kernel.SOFTWARE?[[-32.2,3.4,5.4],[kernel.WELL.x+1,3,kernel.WELL.z]]:
  [[-32.2,3.4,5.4],[-32.2,3.4,-5.4],[kernel.WELL.x+1,3,kernel.WELL.z],[-4,3,-10],[kernel.TREE.x+4,8,kernel.TREE.z+10]]).forEach(p=>{
  const L=new kernel.THREE.PointLight(0xff9a4a,14,11,1.6);L.position.set(p[0],p[1],p[2]); // Gemini：燈籠點光 distance11 decay1.6，收斂夜間光斑
  kernel.scene.add(L);kernel.fireLights.push(L)});
}
