/**
 * 第 47 層 回憶之丘與繁花之城 — 環境動畫
 * 職責：噴泉、旗幟、花海波浪等環境動態
 * 來源：原單檔 index.html 第 5374–5374 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：GATE, M, MM, SHRINE, Snd, V3, anim, bellCd, bloomEvent, burst, clamp, cloudData, cloudMesh, damp, groundH, lanternPts, lerp, nightLights, nightT, openDialogue, player, quest, rr, setQuest, shatterAt, skyUni, toast, windUni, wishCd
 * 匯出（kernel 共享）：updateAmbient
 */

let kernel;



/* ---------- 環境動畫 ---------- */
function updateAmbient(t,dt){
  kernel.windUni.uTime.value=t;kernel.skyUni.uTime.value=t;
  // 雲
  kernel.cloudData.forEach((c,i)=>{
    c.x+=c.v*dt;if(c.x>380)c.x=-380;
    kernel.cloudMesh.setMatrixAt(i,kernel.M(c.x,c.y+Math.sin(t*.05+i)*1.4,c.z,c.ry,0,0,c.s,c.s*.72,c.s));
  });
  kernel.cloudMesh.instanceMatrix.needsUpdate=true;
  // 雲底 #B8C4E0（47 overlay；共用 sky-system 不改以維持三層一致，FBM 雲底未套用）
  if(kernel.cloudMesh.material&&kernel.cloudMesh.material.emissive){
    const n=kernel.nightT||0;
    kernel.cloudMesh.material.emissive.setRGB(.72+(.25-.72)*n,.77+(.30-.77)*n,.88+(.45-.88)*n);
  }
  // 噴泉
  if(kernel.anim.fountainWater){kernel.anim.fountainWater.map.offset.set(t*.018,t*.011)}
  if(window.__pond)window.__pond.material.map.offset.set(t*.006,-t*.004);
  const F=kernel.anim.fountain;
  F.seeds.forEach((s,i)=>{
    s.t+=dt*.92;if(s.t>1)s.t-=1;
    const tt=s.t*1.15;
    F.pos[i*3]=s.o[0]+Math.cos(s.a)*s.sp*tt;
    F.pos[i*3+1]=Math.max(.9,s.o[1]+s.up*tt-4.6*tt*tt);
    F.pos[i*3+2]=s.o[2]+Math.sin(s.a)*s.sp*tt;
  });
  F.pts.geometry.attributes.position.needsUpdate=true;
  // 轉移門
  kernel.anim.runeRing.rotation.y=t*.24;
  kernel.anim.gateCrystal.position.y=7.6+Math.sin(t*1.3)*.22;
  kernel.anim.gateCrystal.rotation.y=t*.55;
  kernel.anim.gateCurtain.material.uniforms.uTime.value=t;
  const gd=Math.hypot(kernel.player.pos.x-kernel.GATE.x,kernel.player.pos.z-kernel.GATE.z);
  kernel.anim.gateCurtain.material.uniforms.uOn.value=kernel.clamp(1.25-gd/26,.22,1);
  // 鐘
  kernel.anim.bellSwing=Math.max(0,kernel.anim.bellSwing-dt*.14);
  kernel.anim.bell.rotation.x=Math.sin(t*4.4)*.5*kernel.anim.bellSwing;
  kernel.bellCd=Math.max(0,kernel.bellCd-dt);kernel.wishCd=Math.max(0,kernel.wishCd-dt);
  // 旗幟波浪
  for(const b of kernel.anim.banners||[]){
    const p=b.m.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const bx=b.base[i*3],by=b.base[i*3+1];
      const f=kernel.clamp((bx-.05)/1.4,0,1);
      p.setZ(i,Math.sin(t*3.4+b.ph+bx*3.4+by*1.2)*.17*f+Math.sin(t*6.2+b.ph+by*4)*.05*f);
      p.setX(i,bx-Math.sin(t*3.4+b.ph+bx*2)*.05*f);
    }
    p.needsUpdate=true;b.m.geometry.computeVertexNormals();
  }
  if(kernel.updateArtPolish)kernel.updateArtPolish(t,dt); // 棚架飄落花瓣（InstancedMesh）
  // 花瓣
  const P=kernel.anim.petals;
  P.dat.forEach((s,i)=>{
    s.y-=s.sp*dt*.72;
    s.x+=(Math.sin(t*1.3+s.ph)*s.sw+1.15)*dt;
    s.z+=Math.cos(t*1.05+s.ph*1.7)*s.sw*.8*dt;
    const gy=kernel.groundH(s.x,s.z);
    if(s.y<gy+.08||Math.hypot(s.x-kernel.player.pos.x,s.z-kernel.player.pos.z)>58){
      s.x=kernel.player.pos.x+kernel.rr(-46,46);s.z=kernel.player.pos.z+kernel.rr(-46,46);
      s.y=kernel.groundH(s.x,s.z)+kernel.rr(5,17);
    }
    P.pos[i*3]=s.x+Math.sin(t*2.6+s.ph*3)*.35;
    P.pos[i*3+1]=s.y;P.pos[i*3+2]=s.z;
  });
  P.pts.geometry.attributes.position.needsUpdate=true;
  const PO=kernel.anim.pollen;
  PO.dat.forEach((s,i)=>{
    if(Math.hypot(s.x-kernel.player.pos.x,s.z-kernel.player.pos.z)>48){
      s.x=kernel.player.pos.x+kernel.rr(-40,40);s.z=kernel.player.pos.z+kernel.rr(-40,40);s.y=kernel.rr(.3,4.5)}
    PO.pos[i*3]=s.x+Math.sin(t*.7+s.ph)*1.4;
    PO.pos[i*3+1]=kernel.groundH(s.x,s.z)+s.y+Math.sin(t*1.3+s.ph*2)*.35;
    PO.pos[i*3+2]=s.z+Math.cos(t*.55+s.ph)*1.4;
  });
  PO.pts.geometry.attributes.position.needsUpdate=true;
  const FF=kernel.anim.fireflies;
  FF.dat.forEach((s,i)=>{
    const blink=Math.pow(Math.sin(t*s.sp*2.2+s.ph)*.5+.5,3);
    FF.pos[i*3]=s.x+Math.sin(t*.6*s.sp+s.ph)*2.4;
    FF.pos[i*3+1]=kernel.groundH(s.x,s.z)+s.y+Math.sin(t*1.4+s.ph*3)*.5-(blink<.06?40:0);
    FF.pos[i*3+2]=s.z+Math.cos(t*.5*s.sp+s.ph*1.3)*2.4;
  });
  FF.pts.geometry.attributes.position.needsUpdate=true;
  // 蝴蝶
  const B=kernel.anim.butterflies;
  B.dat.forEach((s,i)=>{
    const a=s.ph+t*s.sp;
    const x=s.cx+Math.cos(a)*s.r+Math.sin(t*.9+s.ph)*1.6;
    const z=s.cz+Math.sin(a)*s.r*.78+Math.cos(t*.7+s.ph)*1.6;
    const y=kernel.groundH(x,z)+s.h+Math.sin(t*2.6+s.ph*4)*.55;
    const heading=Math.atan2(-Math.sin(a)*Math.sign(s.sp),Math.cos(a)*.78*Math.sign(s.sp));
    const flap=Math.sin(t*s.fl+s.ph*7)*1.05;
    const base=kernel.M(x,y,z,heading,Math.sin(t*2.6+s.ph*4)*.2);
    B.wr.setMatrixAt(i,kernel.MM(base,kernel.M(0,0,0,0,0,flap)));
    B.wl.setMatrixAt(i,kernel.MM(base,kernel.M(0,0,0,0,0,-flap),kernel.M(0,0,0,0,0,0,-1,1,1)));
    B.bodies.setMatrixAt(i,base);
  });
  B.wl.instanceMatrix.needsUpdate=B.wr.instanceMatrix.needsUpdate=B.bodies.instanceMatrix.needsUpdate=true;
  kernel.anim.bees.dat.forEach((s,i)=>{
    const a=s.ph+t*s.sp;
    const x=s.cx+Math.cos(a)*s.r+Math.sin(t*5+s.ph)*.3;
    const z=s.cz+Math.sin(a*1.3)*s.r*.8;
    kernel.anim.bees.m.setMatrixAt(i,kernel.M(x,kernel.groundH(x,z)+1.15+Math.sin(t*7+s.ph*5)*.22,z,-a));
  });
  kernel.anim.bees.m.instanceMatrix.needsUpdate=true;
  // 鳥群（鐘聲驚飛）
  kernel.anim.birdScatter=Math.max(0,(kernel.anim.birdScatter||0)-dt);
  kernel.anim.birds.dat.forEach((s,i)=>{
    const a=t*.045+s.off*.035;
    const r=95+Math.sin(s.off*2.3)*22+(kernel.anim.birdScatter>0?-34:0);
    const x=Math.cos(a)*r+(i%5)*3.4-7, z=-40+Math.sin(a)*r*.82+Math.floor(i/5)*4;
    const y=42+Math.sin(s.off*3.1)*7+Math.sin(t*.8+s.ph)*1.6+(kernel.anim.birdScatter>0?10:0);
    kernel.anim.birds.m.setMatrixAt(i,kernel.M(x,y,z,-a,0,Math.sin(t*6.5+s.ph*6)*.34,1,1,1));
  });
  kernel.anim.birds.m.instanceMatrix.needsUpdate=true;
  // 靈魂之花
  const pn=kernel.anim.pneuma;
  pn.bloom=kernel.damp(pn.bloom,pn.target,.55,dt);
  const near=kernel.clamp(1-Math.hypot(kernel.player.pos.x-kernel.SHRINE.x,kernel.player.pos.z-kernel.SHRINE.z)/16,0,1);
  const open=pn.bloom*(.92+Math.sin(t*1.2)*.08)+ (pn.target?0:near*.13);
  for(const p of pn.petals){
    p.pivot.rotation.x=kernel.lerp(.12,p.layer?1.02:1.34,open)+Math.sin(t*1.6+p.ph)*.045;
  }
  pn.flower.rotation.y=Math.sin(t*.4)*.14;
  pn.flower.position.y=pn.y+1.4+Math.sin(t*1.5)*.025;
  pn.heart.material.emissiveIntensity=.5+open*2.4+Math.sin(t*2.6)*.4;
  pn.glow.material.opacity=.24+open*.62;
  const gs=2.2+open*3.4+Math.sin(t*2.2)*.3;pn.glow.scale.set(gs,gs,1);
  pn.light.intensity=4+open*30+kernel.nightT*12;
  pn.beam.material.uniforms.uTime.value=t;
  pn.beam.material.uniforms.uOn.value=kernel.bloomEvent?kernel.clamp(1.3-kernel.bloomEvent.t/9,0,1):pn.bloom*.24;
  if(pn.bloom>.4&&Math.random()<.4)
    kernel.burst(kernel.SHRINE.x+kernel.rr(-1.4,1.4),pn.y+2.4,kernel.SHRINE.z+kernel.rr(-1.4,1.4),2,0xffc4dc,.5,2.2,.7,1.2);
  // 綻放事件時間軸
  if(kernel.bloomEvent){
    kernel.bloomEvent.t+=dt;
    const bt=kernel.bloomEvent.t;
    if(bt>1.8&&kernel.bloomEvent.phase===0){
      kernel.bloomEvent.phase=1;
      kernel.anim.dragon.root.visible=true;
      kernel.anim.dragonState={mode:"circle",t:0,pos:new kernel.V3(kernel.SHRINE.x,pn.y+3,kernel.SHRINE.z)};
      kernel.burst(kernel.SHRINE.x,pn.y+3,kernel.SHRINE.z,120,0xa8ecd8,5,2,.3,2.6);
      kernel.shatterAt(kernel.SHRINE.x,pn.y+3,kernel.SHRINE.z,50,[0xa8ecd8,0xffffff,0xffc4dc,0xffe6a8],4.5);
      kernel.Snd.shatter();
      kernel.toast("使魔「琉璃」回來了","FAMILIAR REVIVED",4200);
    }
    if(bt>8.6&&kernel.bloomEvent.phase===1){
      kernel.bloomEvent.phase=2;kernel.quest.stage=3;
      kernel.setQuest("花之庭園","自由探索弗洛莉亞——夜晚的花田有螢火蟲");
      kernel.openDialogue("玲音","使魔馴獸師",[
        "琉璃……琉璃！你真的回來了……對不起，對不起，以後我絕對不會再讓你一個人衝在前面了。",
        "（羽龍蹭著她的臉頰，發出小小的、像風鈴一樣的叫聲。）",
        "謝謝你。Col 我知道你不會收——那至少讓我請你喝庭園旅館的花茶，還有，以後只要你來 47 層，琉璃跟我都會在。",
        "你看，從這裡能看到整座弗洛莉亞。花海、教堂的鐘塔、北邊的巨大花森林……失去的還能挽回的地方，真好。",
      ],null,kernel.anim.rei);
      kernel.bloomEvent=null;
    }
  }
  // 夜間燈光池：跟隨最近燈籠
  kernel.anim.lightT=(kernel.anim.lightT||0)-dt;
  if(kernel.anim.lightT<0){
    kernel.anim.lightT=.6;
    const sorted=kernel.lanternPts.slice().sort((a,b)=>
      Math.hypot(a.x-kernel.player.pos.x,a.z-kernel.player.pos.z)-Math.hypot(b.x-kernel.player.pos.x,b.z-kernel.player.pos.z));
    kernel.nightLights.forEach((L,i)=>{if(sorted[i*2])L.position.copy(sorted[i*2])});
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.updateAmbient = updateAmbient;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
