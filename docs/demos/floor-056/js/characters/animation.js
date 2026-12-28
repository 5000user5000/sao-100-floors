/**
 * 第 56 層 帕尼村與巨樹古道 — 人物動畫
 * 職責：步態、呼吸、攻擊、披風與髮束次級擺動
 * 來源：原單檔 index.html 第 5026–5055 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：P, TAU, clamp, damp, easeIO, lerp, rig, spring
 * 匯出（kernel 共享）：SWINGS, animatePlayer
 */

let kernel;


function sampleSwing(sw,t){
  const k=sw.keys;let i=0;
  while(i<k.length-2&&t>k[i+1][0])i++;
  const a=k[i],b=k[i+1],f=kernel.clamp((t-a[0])/(b[0]-a[0]),0,1);
  const e=(b[0]-a[0])<.24?f*f*(3-2*f)*.35+f*.65:kernel.easeIO(f);   // cuts stay snappy
  const out=[];for(let j=1;j<a.length;j++)out.push(kernel.lerp(a[j],b[j],e));
  return out;
}

function animatePlayer(dt,time,lookTarget){
  const sp=kernel.P.speed;
  kernel.P.moveW=kernel.damp(kernel.P.moveW,sp>.35?1:0,7,dt);
  kernel.P.airW=kernel.damp(kernel.P.airW,kernel.P.grounded?0:1,9,dt);
  kernel.P.sprintW=kernel.damp(kernel.P.sprintW,sp>6.2?1:0,4.5,dt);
  kernel.P.atkW=kernel.damp(kernel.P.atkW,kernel.P.atk>=0?1:0,kernel.P.atk>=0?22:9,dt);
  kernel.P.dashW=kernel.damp(kernel.P.dashW,kernel.P.dashT>0?1:0,kernel.P.dashT>0?16:6.5,dt);
  kernel.P.idleT+=dt*(1-kernel.P.moveW);
  const mw=kernel.P.moveW*(1-kernel.P.airW),ph=kernel.P.phase;
  const runF=kernel.clamp(sp/11.1,0,1);
  const amp=(.42+runF*.58)*mw;
  const sL=Math.sin(ph),sR=Math.sin(ph+Math.PI);
  /* ── legs: swing, knee lift through the pass, toe-off ── */
  function legPose(L,s,p){
    const swing=Math.sin(p),pass=Math.max(0,-Math.cos(p));       // 1 while leg travels forward
    let hipX=-swing*amp-.04;
    let knee=(.12+pass*(.75+runF*.85)+Math.max(0,swing)*.14)*mw+.05;
    // airborne: lead leg reaches, trail leg folds
    const airHip=L.s>0?-.62:.34,airKnee=L.s>0?.55:1.25;
    const rise=kernel.clamp(kernel.P.vy/7,-1,1);
    hipX=kernel.lerp(hipX,airHip-rise*.18*L.s,kernel.P.airW);
    knee=kernel.lerp(knee,airKnee,kernel.P.airW);
    // dash: lead knee drives up, trail leg streams straight behind
    hipX=kernel.lerp(hipX,L.s>0?-.88:.68,kernel.P.dashW);
    knee=kernel.lerp(knee,L.s>0?1.15:.12,kernel.P.dashW);
    // crouch / landing squash shared by both legs
    const sq=kernel.P.crouch+kernel.P.landSpring.x;
    hipX-=sq*.85;knee+=sq*1.5;
    L.hip.rotation.x=hipX;
    L.hip.rotation.z=L.s*(.035+mw*.02)+kernel.P.turnRate*.05;
    L.knee.rotation.x=knee;
  }
  legPose(kernel.rig.legL,-1,ph);legPose(kernel.rig.legR,1,ph+Math.PI);
  /* ── hips: natural weight transfer, not a waddle ──
     Lateral sway was full-strength at any speed (hips ±3.5cm, pelvis roll
     4°, pelvis/chest counter-twist 17°) and the bob had a cusp twice a
     stride, which read as rocking side to side. Now sway scales with
     speed, roll/twist are roughly halved, and the bob is a smooth cosine:
     highest as the legs pass, lowest in double support. */
  const swayF=mw*(.32+.68*runF);
  const bob=Math.cos(ph*2)*(.016+runF*.034)*mw+Math.sin(time*1.5)*.006*(1-mw);
  const dip=kernel.P.crouch*.34+kernel.P.landSpring.x*.4;
  kernel.rig.hips.position.y=.96+bob-dip+kernel.P.airW*.05; // 骨盆 y0.96（Gemini 比例）
  kernel.rig.hips.position.x=Math.sin(ph)*.024*swayF+Math.sin(kernel.P.idleT*.4)*.01*(1-mw);
  kernel.rig.hips.rotation.z=Math.sin(ph)*.045*swayF-kernel.P.turnRate*.1+Math.sin(kernel.P.idleT*.4)*.016*(1-mw);
  kernel.rig.hips.rotation.y=-Math.sin(ph)*.068*mw*(.5+.5*runF);
  kernel.rig.hips.rotation.x=.04+runF*.07*mw+kernel.P.crouch*.3+kernel.P.dashW*.16;
  /* ── torso: lean by speed + acceleration spring, twist against pelvis, breath ── */
  kernel.spring(kernel.P.leanSpring,kernel.clamp(kernel.P.accel*.028,-.16,.2),26,6.5,dt);
  const breath=Math.sin(time*1.5)*.016*(1-mw*.6)+Math.sin(time*3.1)*.006;
  // upright at a walk; the deep forward lean belongs to sprint and dash
  let chestX=.035+mw*(.025+runF*.09)+kernel.P.sprintW*.13+kernel.P.leanSpring.x+breath
             +kernel.P.crouch*.42+kernel.P.landSpring.x*.5
             -kernel.P.airW*.1+kernel.clamp(-kernel.P.vy*.02,-.12,.16)*kernel.P.airW+kernel.P.dashW*.44;
  let chestY=Math.sin(ph)*.088*mw*(.5+.5*runF)+Math.sin(kernel.P.idleT*.27)*.05*(1-mw);
  let chestZ=-Math.sin(ph)*.016*swayF-kernel.P.turnRate*.22;              // lean into the turn
  /* ── arms: counter-swing; sword arm heavier, shield arm guards ── */
  const armAmp=(.25+runF*.55)*mw;   // in phase with the legs, quieter at a walk
  let aL={x:Math.sin(ph)*armAmp-.14,y:0,z:-.2-mw*.06,el:-.55-Math.max(0,Math.sin(ph))*.5*mw-runF*.3*mw};
  let aR={x:Math.sin(ph+Math.PI)*armAmp*.62-.1,y:0,z:.2+mw*.05,el:-.42-Math.max(0,sR)*.3*mw};
  aL.x+=breath*1.4;aR.x+=breath*1.2;
  aL.z-=Math.sin(time*1.5)*.02*(1-mw);aR.z+=Math.sin(time*1.5)*.02*(1-mw);
  // airborne: arms windmill out for balance
  aL.x=kernel.lerp(aL.x,-1.5+kernel.clamp(kernel.P.vy*.08,-.5,.5),kernel.P.airW);aL.z=kernel.lerp(aL.z,-.85,kernel.P.airW);aL.el=kernel.lerp(aL.el,-.35,kernel.P.airW);
  aR.x=kernel.lerp(aR.x,-2.2+kernel.clamp(kernel.P.vy*.06,-.4,.4),kernel.P.airW);aR.z=kernel.lerp(aR.z,.6,kernel.P.airW);aR.el=kernel.lerp(aR.el,-.5,kernel.P.airW);
  // dash: both arms swept back by the wind, sword trailing
  aL.x=kernel.lerp(aL.x,.82,kernel.P.dashW);aL.z=kernel.lerp(aL.z,-.34,kernel.P.dashW);aL.el=kernel.lerp(aL.el,-.18,kernel.P.dashW);
  aR.x=kernel.lerp(aR.x,.58,kernel.P.dashW);aR.z=kernel.lerp(aR.z,.3,kernel.P.dashW);aR.el=kernel.lerp(aR.el,-.3,kernel.P.dashW);
  let swordX=2.9+Math.sin(ph+Math.PI)*.14*mw-kernel.P.airW*.5+kernel.P.dashW*.55;
  /* ── attack layer ── */
  if(kernel.P.atkW>.01&&kernel.P.atk>=0){
    const sw=kernel.SWINGS[kernel.P.atkIdx],k=sampleSwing(sw,kernel.clamp(kernel.P.atkT/(sw.dur/(kernel.weaponStats?kernel.weaponStats().speedMul:1)),0,1));
    const w=kernel.P.atkW;
    aR.x=kernel.lerp(aR.x,k[0],w);aR.y=kernel.lerp(aR.y,k[1],w);aR.z=kernel.lerp(aR.z,k[2],w);aR.el=kernel.lerp(aR.el,k[3],w);
    chestY=kernel.lerp(chestY,k[4],w);chestX=kernel.lerp(chestX,k[5],w);
    kernel.rig.hips.position.y-=k[6]*w;
    kernel.rig.hips.rotation.y=kernel.lerp(kernel.rig.hips.rotation.y,k[4]*.55,w);
    aL.x=kernel.lerp(aL.x,k[7],w);aL.el=kernel.lerp(aL.el,-.8,w);
    swordX=kernel.lerp(swordX,k[8],w);
    // legs brace: lead leg plants, trail leg drives
    kernel.rig.legL.hip.rotation.x=kernel.lerp(kernel.rig.legL.hip.rotation.x,-.5-k[6],w*.85);
    kernel.rig.legL.knee.rotation.x=kernel.lerp(kernel.rig.legL.knee.rotation.x,.75+k[6]*1.6,w*.85);
    kernel.rig.legR.hip.rotation.x=kernel.lerp(kernel.rig.legR.hip.rotation.x,.42,w*.85);
    kernel.rig.legR.knee.rotation.x=kernel.lerp(kernel.rig.legR.knee.rotation.x,.3,w*.85);
  }
  kernel.rig.chest.rotation.set(chestX,chestY,chestZ);
  kernel.rig.spine.rotation.set(chestX*.35,chestY*.4,chestZ*.4);
  kernel.rig.armL.sh.rotation.set(aL.x,aL.y,aL.z);kernel.rig.armL.el.rotation.x=aL.el;
  kernel.rig.armR.sh.rotation.set(aR.x,aR.y,aR.z);kernel.rig.armR.el.rotation.x=aR.el;
  kernel.rig.sword.rotation.set(swordX,0,-.12);
  /* ── head: stabilised, looks where you are going / what matters ── */
  let wantYaw=0,wantPitch=-chestX*.55+runF*.08;
  if(lookTarget){
    const d=lookTarget.clone().sub(kernel.P.pos);
    let rel=Math.atan2(d.x,d.z)-kernel.P.yaw;
    rel=((rel+Math.PI*3)%kernel.TAU)-Math.PI;
    if(Math.abs(rel)<1.5){wantYaw=kernel.clamp(rel,-.78,.78);
      wantPitch=kernel.clamp(-Math.atan2(d.y-1.6,Math.hypot(d.x,d.z))*.8,-.5,.45)}
  }else if(mw<.3){wantYaw=Math.sin(kernel.P.idleT*.31)*.34+Math.sin(kernel.P.idleT*.13)*.2;
    wantPitch+=Math.sin(kernel.P.idleT*.23)*.07}
  kernel.P.headYaw=kernel.damp(kernel.P.headYaw,wantYaw-chestY*.8,5.5,dt);
  kernel.P.headPitch=kernel.damp(kernel.P.headPitch,wantPitch,5.5,dt);
  // head stays level: cancel the chest roll instead of adding gait wobble
  kernel.rig.neck.rotation.set(kernel.P.headPitch,kernel.P.headYaw,-chestZ*.85-kernel.rig.hips.rotation.z*.5);
  /* ── secondary motion: cape + hair springs, cloth wave ── */
  kernel.spring(kernel.P.capeSpring,kernel.clamp(sp*.088,0,.98)+kernel.P.airW*.55-kernel.clamp(kernel.P.vy*.05,-.3,.35)+kernel.P.crouch*-.2,30,5.2,dt);
  kernel.spring(kernel.P.capeRoll,kernel.clamp(-kernel.P.turnRate*.85,-.8,.8)+Math.sin(ph)*.032*swayF,24,4.6,dt);
  kernel.spring(kernel.P.hairSpring,kernel.clamp(sp*.05,0,.4)+kernel.P.landSpring.x*1.4+kernel.P.airW*.25,60,6,dt);
  kernel.rig.cape.rotation.x=.14+kernel.P.capeSpring.x+Math.sin(time*2.2)*.03*(1-mw);
  kernel.rig.cape.rotation.z=kernel.P.capeRoll.x;
  kernel.rig.cape.rotation.y=kernel.P.capeRoll.x*.6;
  if(kernel.rig.hair){kernel.rig.hair.rotation.x=kernel.P.hairSpring.x*.22+Math.sin(time*2.6)*.008;
    kernel.rig.hair.rotation.z=kernel.P.capeRoll.x*.10}
  if(kernel.rig.flow){kernel.rig.flow.rotation.x=kernel.P.hairSpring.x*.85+Math.sin(time*2.9+1)*.03*(1-mw*.5);
    kernel.rig.flow.rotation.z=kernel.P.capeRoll.x*.4+Math.sin(ph)*.03*mw}
  const cp=kernel.rig.cape.geometry.attributes.position;
  const flutter=.35+sp*.16+kernel.P.airW*1.2;
  for(let i=0;i<cp.count;i++){
    const x=cp.getX(i),y=cp.getY(i),t=kernel.clamp(-y/1.28,0,1);
    cp.setZ(i,-t*t*.16
      +Math.sin(time*(3+flutter*2.2)-t*6.5+x*4.5)*.055*t*flutter
      +Math.sin(time*7.3-t*11-x*7)*.02*t*flutter
      -Math.abs(x)*Math.abs(x)*.35*(1-t*.5));
  }
  cp.needsUpdate=true;
  kernel.rig.cape.geometry.computeVertexNormals();
  kernel.rig.root.position.copy(kernel.P.pos);
  kernel.rig.root.rotation.y=kernel.P.yaw;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.animatePlayer = animatePlayer;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* attack keyframes: [t, shX,shY,shZ, elX, chestY,chestX, dip, lArmX, swordX] */
kernel.SWINGS = [
 {dur:.56,heavy:false,keys:[
   [0,   -.15,0,.18,-.4, 0,.05,0, -.1,2.9],
   [.26, -2.62,-.55,.85,-.85, .58,-.1,.07, -.7,3.3],      // wind-up, coiled right
   [.47, -.62,.3,-.3,-.1, -.5,.36,.15, .55,2.75],          // diagonal cut
   [.7,   .3,.45,-.5,-.35, -.66,.42,.12, .8,2.6],          // follow-through
   [1,   -.15,0,.18,-.4, 0,.05,0, -.1,2.9]]},
 {dur:.52,heavy:false,keys:[
   [0,    .3,.45,-.5,-.35, -.66,.42,.12, .8,2.6],
   [.22, -1.35,.95,-.75,-1.15, -.8,.14,.1, .4,3.5],        // gathered across the body
   [.45, -1.62,-.7,.95,-.08, .62,.2,.13, -.9,2.8],         // backhand sweep
   [.72, -1.1,-.9,1.15,-.3, .78,.12,.08, -1.1,2.65],
   [1,   -.15,0,.18,-.4, 0,.05,0, -.1,2.9]]},
 {dur:.78,heavy:true,keys:[
   [0,   -.15,0,.18,-.4, 0,.05,0, -.1,2.9],
   [.3,  -3.05,-.15,.3,-.95, .22,-.22,-.05, -1.6,3.6],     // overhead, rising on the toes
   [.38, -3.15,-.15,.3,-1.05, .26,-.26,-.06, -1.8,3.7],    // held breath
   [.56, -.35,.1,-.05,-.06, -.18,.58,.24, .5,2.7],         // the fall
   [.78,  .15,.15,-.2,-.25, -.3,.5,.2, .75,2.6],
   [1,   -.15,0,.18,-.4, 0,.05,0, -.1,2.9]]},
];
}
