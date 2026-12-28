/**
 * 第 056 層 — 共用模型圖鑑 shared/models 道具/地標點綴（Jimmy 2026-12-19 核准）
 * 職責：延遲載入 2–4 個英雄級 GLB 點綴場景，不取代既有建築/玩法、不複製共用檔。
 * 路徑以部署 docs/demos/floor-056/ 為準，js/world 退四層到 docs/shared/models。
 * 模型含 EXT_meshopt_compression，必須用共用 getSmartGltfLoader（shared/models/rig-loader.js，
 * 失敗時退 floor-001/glb-rig-loader.js）。fail-soft：?nomodels 關閉；單一模型失敗只略過該件，
 * 場景照常。尺寸以包圍盒正規化到目標高度（公尺），落地用本層 groundH（無則 y=0）。
 *
 * 2026-12-27 修復第 1 項：市集 3 位膠囊假人換共用商人 NPC GLB
 * （npcs/npc_potion_crystal_merchant、npc_intel_ranger、npc_blacksmith_marla，
 * 引用 ../../../../shared/models/ 不複製檔案）。授權 CC BY-SA 4.0：
 * 原作者與 AI 協作標註見 docs/shared/models/README.md，本層 README 同步署名。
 * 載入成功才 crowdHide 對應程序化人物；失敗保留程序化人物（非膠囊）。
 * 每件約 2.5MB，逐件延遲載入、90m 外距離隱藏，避免首幀與遠景成本。
 *
 * 2026-12-27 精緻化：env 中世紀套組引用（../floor-001/models/env/，
 * 經 ../floor-001/env-model-loader.js loadEnvGlb，不複製檔案）：
 * env_market_cart（市集東側）、env_blacksmith_stall（鐵匠鋪旁）、
 * env_bench_planter（廣場井邊）。授權 CC BY-SA 4.0，署名見本層 README。
 * 程序 fallback 先行（1 mesh/件）、GLB 非同步升級後隱藏 fallback；
 * 載入失敗保留 fallback。GLB 依材質合併、靜態 bucket 跨 flush 合併，
 * 壓 draw calls（量測見 README 精緻化紀錄）。
 */
let kernel;
const ITEMS=[
 {
  "file": "props/prop_guild_quest_board.glb",
  "label": "公會任務佈告欄",
  "x": -5.5,
  "z": 7.5,
  "ry": -0.4,
  "h": 2.8,
  "r": 1.2
 },
 {
  "file": "landmarks/landmark_boss_room_bronze_doors.glb",
  "label": "Boss房青銅雙開巨門",
  "x": -30,
  "z": -127.1,
  "ry": 0,
  "h": 8.2,
  "yOff": 1.15
 },
 {
  "file": "props/prop_labyrinth_iron_chest_closed.glb",
  "label": "迷宮鍛鐵寶箱",
  "x": -12.5,
  "z": 11,
  "ry": 0.8,
  "h": 0.95,
  "r": 0.6
 },
 {
  "file": "props/prop_polyhedron_crystal.glb",
  "label": "多面體結晶",
  "x": -13,
  "z": 1,
  "ry": 0,
  "h": 0.8,
  "yOff": 1.6,
  "float": 1,
  "spin": 1
 },
 {
  "file": "npcs/npc_potion_crystal_merchant.glb",
  "label": "藥水結晶商人",
  "x": -5.5, "z": -8.2, "ry": 3.14, "h": 1.72, "r": 0.42,
  "npc": 1, "crowdIdx": 0
 },
 {
  "file": "npcs/npc_intel_ranger.glb",
  "label": "情報遊俠",
  "x": 5.4, "z": -8.6, "ry": 3.0, "h": 1.74, "r": 0.42,
  "npc": 1, "crowdIdx": 3
 },
 {
  "file": "npcs/npc_blacksmith_marla.glb",
  "label": "鍛造師瑪拉",
  "x": 13.8, "z": -8.4, "ry": 3.3, "h": 1.7, "r": 0.42,
  "npc": 1, "crowdIdx": 5
 }
];
/** 純邏輯：目標高度正規化比例（可單元測試）。 */
export function fitScale(sizeY,targetH){return sizeY>0&&targetH>0?targetH/sizeY:1;}
const ENV_ITEMS=[
 {file:"env_market_cart.glb",label:"市集貨車",x:17.5,z:-7.5,ry:-.55,h:2.7,r:1.5,kind:"cart"},
 {file:"env_blacksmith_stall.glb",label:"鐵匠攤",x:15.8,z:12.8,ry:2.35,h:3.1,r:1.6,kind:"stall"},
 {file:"env_bench_planter.glb",label:"長椅花槽",x:-15.8,z:3.2,ry:1.25,h:1.15,r:1.1,kind:"bench"},
];
/* 程序 fallback：Col 頂點色合併成 1 mesh，GLB 到達前先佔位不空場。 */
function envFallback(kind){
  const c=new kernel.Col(),T=kernel.THREE;
  if(kind==="cart"){
    c.put(kernel.RB(2.6,.16,1.5,.03),0x7a5a38,0,.95,0,{});
    [-1,1].forEach(s=>{c.put(kernel.TOR(.62,.06),0x4c3826,.2,.62,s*.82,{});
      c.put(kernel.CYL(.05,.05,1.7,7),0x5c4630,-1.5,.55,s*.5,{rz:1.1})});
    [[-1.15,-.65],[1.15,-.65],[-1.15,.65],[1.15,.65]].forEach(q=>
      c.put(kernel.CYL(.045,.055,1.5,7),0x5c4630,q[0],1.7,q[1],{}));
    c.put(kernel.RB(2.9,.08,1.9,.02),0xa84a3a,0,2.5,0,{rz:.06});
    for(let i=0;i<5;i++)c.put(kernel.SPH(.17,8,6),[0xc96a3a,0xd8a03a,0x8aa04a][i%3],
      -.8+i*.4,1.18,(i%2?.3:-.3),{});
  }else if(kind==="stall"){
    c.put(kernel.RB(2.8,.9,1.3,.04),0x6b5a48,0,.45,0,{});
    [[-1.3,-.55],[1.3,-.55],[-1.3,.55],[1.3,.55]].forEach(q=>
      c.put(kernel.CYL(.06,.07,2.6,7),0x4c3826,q[0],1.3,q[1],{}));
    c.put(kernel.RB(3.3,.09,1.9,.02),0x5c4a3a,0,2.68,0,{rx:.1});
    c.put(kernel.RB(.7,.22,.3,.03),0x3a3f46,.5,1.02,.2,{});
    c.put(kernel.CONE(.13,.45,8),0x3a3f46,1.05,1.02,.2,{rz:-Math.PI/2});
    c.put(kernel.CYL(.3,.36,.7,9),0x6b4e33,-.9,.35,.75,{});
  }else{
    c.put(kernel.RB(2.2,.12,.55,.03),0x8a6a48,0,.52,0,{});
    c.put(kernel.RB(2.2,.5,.1,.02),0x7a5a38,0,.85,-.26,{rx:-.15});
    [-.95,.95].forEach(x=>c.put(kernel.RB(.14,.52,.5,.02),0x5c4630,x,.26,0,{}));
    [-1.45,1.45].forEach(x=>{c.put(kernel.RB(.62,.5,.62,.03),0x9a8a76,x,.25,0,{});
      c.put(kernel.SPH(.34,9,7),0x4e7440,x,.68,0,{sy:.75});
      for(let i=0;i<4;i++)c.put(kernel.SPH(.07,7,5),[0xd86a8a,0xe8c84a,0xffffff][i%3],
        x+(i-1.5)*.16,.92,(i%2?.14:-.12),{})});
  }
  const m=c.mesh(kernel.MAT.cloth);m.castShadow=true;m.receiveShadow=true;return m;
}
/* GLB 依材質合併（靜態道具/NPC 姿勢固定）：多 mesh -> 每材質 1 mesh。 */
function mergeByMaterial(root){
  const T=kernel.THREE;root.updateMatrixWorld(true);
  const inv=new T.Matrix4().copy(root.matrixWorld).invert(),byMat=new Map();
  root.traverse(n=>{
    if(!n.isMesh||n.isSkinnedMesh)return;
    const mats=Array.isArray(n.material)?n.material:[n.material];
    if(mats.length>1)return;
    const g=kernel.prep(n.geometry);
    g.applyMatrix4(inv.clone().multiply(n.matrixWorld));
    const key=mats[0].uuid+"|"+Object.keys(g.attributes).sort().join(",");
    if(!byMat.has(key))byMat.set(key,{mat:mats[0],list:[]});
    byMat.get(key).list.push(g);
  });
  if(!byMat.size)return root;
  const out=new T.Group();
  byMat.forEach(({mat,list})=>{
    const merged=list.length===1?list[0]
      :T.BufferGeometryUtils.mergeGeometries(list,false);
    if(!merged)return;
    const m=new T.Mesh(merged,mat);m.castShadow=true;m.receiveShadow=true;out.add(m);
  });
  return out.children.length?out:root;
}
/* 靜態 bucket 跨 flush 合併：6 次 flushBuckets(scene) 各產生一份
   每材質 mesh，合併成每材質 1 份（同材質+同陰影+同屬性簽名）。 */
function mergeStaticBuckets(){
  const T=kernel.THREE,groups=new Map(),victims=[];
  for(const m of kernel.scene.children){
    if(!m.isMesh||!m.userData.bucketKey)continue;
    const key=m.material.uuid+"|"+(m.castShadow?1:0)+"|"+
      Object.keys(m.geometry.attributes).sort().join(",");
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(m);
  }
  let before=0,after=0;
  groups.forEach(list=>{
    if(list.length<2)return;
    before+=list.length;
    const merged=T.BufferGeometryUtils.mergeGeometries(
      list.map(m=>m.geometry),false);
    if(!merged)return;
    const m=new T.Mesh(merged,list[0].material);
    m.castShadow=list[0].castShadow;m.receiveShadow=true;
    m.userData.bucketKey=list[0].userData.bucketKey;
    kernel.scene.add(m);victims.push(...list);after++;
  });
  victims.forEach(m=>kernel.scene.remove(m));
  if(before)console.info("[shared] 靜態 bucket 合併",before,"->",after);
  return {before,after};
}
/* 場景根層靜態 mesh 再合批：Col 道具等以共用 MAT 材質散落根層者，
   同材質合併（排除 banner 動畫旗幟、透明/特殊材質、隱藏與動態件）。 */
function mergeStaticRootMeshes(){
  const T=kernel.THREE,allow=new Set(["cloth","fabric","wood","log","woodDark",
    "stone","rock","chisel","iron","steel","brass","rope","dark","door",
    "shingle","slate","bark","snow","crystal"].map(k=>kernel.MAT[k]).filter(Boolean));
  const groups=new Map(),victims=[];
  for(const m of kernel.scene.children){
    if(!m.isMesh||m.isInstancedMesh||m.userData.bucketKey||!m.visible)continue;
    if(!allow.has(m.material)||m.onBeforeRender!==T.Mesh.prototype.onBeforeRender&&m.onBeforeRender)continue;
    /* 依 55m 空間格分組合併，保留 frustum culling（全圖合併會讓
       遠景也畫全部道具，labyrinth 實測 calls 反升）。 */
    m.updateMatrixWorld(true);
    const wp=new T.Vector3().setFromMatrixPosition(m.matrixWorld);
    const key=m.material.uuid+"|"+(m.castShadow?1:0)+"|"+
      Math.floor(wp.x/55)+","+Math.floor(wp.z/55);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(m);
  }
  let before=0,after=0;
  groups.forEach(list=>{
    if(list.length<3)return;
    const geos=list.map(m=>{const g=kernel.prep(m.geometry);
      m.updateMatrixWorld(true);g.applyMatrix4(m.matrixWorld);return g});
    const sig=Object.keys(geos[0].attributes).sort().join(",");
    if(!geos.every(g=>Object.keys(g.attributes).sort().join(",")===sig))return;
    const merged=T.BufferGeometryUtils.mergeGeometries(geos,false);
    if(!merged)return;
    before+=list.length;
    const m=new T.Mesh(merged,list[0].material);
    m.castShadow=list[0].castShadow;m.receiveShadow=true;
    kernel.scene.add(m);victims.push(...list);after++;
  });
  victims.forEach(m=>kernel.scene.remove(m));
  if(before)console.info("[shared] 根層靜態合併",before,"->",after);
  return {before,after};
}
export function register(context){kernel=context;kernel.sharedModels=[];kernel.envProps=[];}
export async function init(context){
  kernel=context;
  if(!kernel.scene||!kernel.THREE)return;
  mergeStaticBuckets();
  mergeStaticRootMeshes();
  const animatedEnv=[];
  for(const it of ENV_ITEMS){
    const gy=typeof kernel.groundH==='function'?kernel.groundH(it.x,it.z):0;
    const grp=new kernel.THREE.Group();
    grp.position.set(it.x,gy,it.z);grp.rotation.y=it.ry||0;
    const fb=envFallback(it.kind);grp.add(fb);
    grp.name='env-prop:'+it.label;kernel.scene.add(grp);
    const rec={label:it.label,file:it.file,group:grp,fallback:fb,upgraded:false,it};
    kernel.envProps.push(rec);animatedEnv.push(rec);
    if(it.r&&kernel.collide)try{kernel.collide(it.x,it.z,it.r,
      {y0:gy,y1:gy+it.h,kind:'env-prop'})}catch(_e){}
  }
  kernel._envAnimated=animatedEnv;
  if(new URLSearchParams(location.search).has('nomodels'))return;
  let loader;
  try{
    const mod=await import('../../../../shared/models/rig-loader.js').catch(()=>import('../../../floor-001/glb-rig-loader.js'));
    loader=mod.getSmartGltfLoader();
  }catch(e){console.info('[shared] 模型載入器未就緒，略過共用模型點綴',e);return;}
  const THREE=kernel.THREE,animated=[];
  ITEMS.forEach((it,i)=>setTimeout(()=>{
    const url=new URL('../../../../shared/models/'+it.file,import.meta.url).href;
    loader.load(url,gltf=>{
      try{
        const model=gltf.scene;
        const box=new THREE.Box3().setFromObject(model),size=new THREE.Vector3(),center=new THREE.Vector3();
        box.getSize(size);box.getCenter(center);
        const s=fitScale(size.y,it.h);model.scale.setScalar(s);
        model.position.set(-center.x*s,-box.min.y*s,-center.z*s);
        model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;
          const mats=Array.isArray(n.material)?n.material:[n.material];
          for(const m of mats)if(m&&m.map)m.map.colorSpace=THREE.SRGBColorSpace;}});
        const gy=(typeof kernel.groundH==='function'?kernel.groundH(it.x,it.z):0)+(it.yOff||0);
        const grp=new THREE.Group();grp.position.set(it.x,gy,it.z);grp.rotation.y=it.ry||0;
        grp.add(mergeByMaterial(model));grp.name='shared-model:'+it.label;kernel.scene.add(grp);
        kernel.sharedModels.push({label:it.label,file:it.file,group:grp});
        if(it.r)try{ // 輕量碰撞（與既有系統同形狀），失敗不擋視覺
          if(kernel.colCircle)kernel.colCircle(it.x,it.z,it.r,gy,gy+it.h);
          else if(kernel.solid)kernel.solid(it.x,it.z,it.r*2,it.r*2,gy,gy+it.h,it.ry||0);
          else if(kernel.collide)kernel.collide(it.x,it.z,it.r,{y0:gy,y1:gy+it.h,kind:'shared-model'});
        }catch(_e){}
        if(it.npc&&kernel.crowdHide)kernel.crowdHide(it.crowdIdx);
        if(it.float||it.spin||it.sway||it.npc)animated.push({grp,baseY:gy,it,phase:i*1.7});
        console.info('[shared] 共用模型已放置',it.label,it.file);
      }catch(e){console.info('[shared] 共用模型放置失敗，略過',it.file,e);}
    },undefined,e=>console.info('[shared] 共用模型載入失敗，略過',it.file,e));
  },600+i*700)); // 逐件延遲，避免首幀同時解壓多個 GLB 卡頓
  ENV_ITEMS.forEach((it,i)=>setTimeout(async()=>{
    try{
      const mod=await import('../../../floor-001/env-model-loader.js');
      const res=await mod.loadEnvGlb(it.file,{targetHeight:it.h,preset:'prop'});
      const rec=kernel.envProps[i];
      if(!res||!rec)return;
      rec.group.add(mergeByMaterial(res.group));
      rec.fallback.visible=false;rec.upgraded=true;
      console.info('[shared] env 道具已升級',it.label,it.file);
    }catch(e){console.info('[shared] env 道具載入失敗，保留 fallback',it.file,e)}
  },900+i*800));
  if(ITEMS.some(it=>it.float||it.spin||it.sway||it.npc)||kernel._envAnimated.length){
    const t0=performance.now();
    const loop=()=>{const t=(performance.now()-t0)/1000;
      for(const rec of kernel._envAnimated||[]){
        if(kernel.P){const dx=kernel.P.pos.x-rec.it.x,dz=kernel.P.pos.z-rec.it.z;
          rec.group.visible=dx*dx+dz*dz<12100;} // 110m
      }
      for(const a of animated){
        if(a.it.npc&&kernel.P){ // NPC 距離隱藏（90m），省遠景 draw
          const dx=kernel.P.pos.x-a.it.x,dz=kernel.P.pos.z-a.it.z;
          a.grp.visible=dx*dx+dz*dz<8100;
        }
        if(a.it.float)a.grp.position.y=a.baseY+Math.sin(t*1.4+a.phase)*.18;
        if(a.it.spin)a.grp.rotation.y=(a.it.ry||0)+t*.7;
        if(a.it.sway)a.grp.rotation.z=Math.sin(t*.9+a.phase)*.045;
      }
      requestAnimationFrame(loop);};
    requestAnimationFrame(loop);
  }
}
