/**
 * 第 047 層 — 共用模型圖鑑 shared/models 道具/地標點綴（Jimmy 2026-12-19 核准）
 * 職責：延遲載入 2–4 個英雄級 GLB 點綴場景，不取代既有建築/玩法、不複製共用檔。
 * 路徑以部署 docs/demos/floor-047/ 為準，js/world 退四層到 docs/shared/models。
 * 模型含 EXT_meshopt_compression，必須用共用 getSmartGltfLoader（shared/models/rig-loader.js，
 * 失敗時退 floor-001/glb-rig-loader.js）。fail-soft：?nomodels 關閉；單一模型失敗只略過該件，
 * 場景照常。尺寸以包圍盒正規化到目標高度（公尺），落地用本層 groundH（無則 y=0）。
 */
let kernel;
const ITEMS=[
 {
  "file": "monsters/monster_maneater_flytrap.glb",
  "label": "食人捕蠅花",
  "x": 13,
  "z": -34,
  "ry": -0.6,
  "h": 2.6,
  "r": 0.7,
  "sway": 1
 },
 {
  "file": "landmarks/landmark_monument_of_life_chapel.glb",
  "label": "生命之碑禮拜堂",
  "x": -40,
  "z": -18,
  "ry": 0.9,
  "h": 9,
  "r": 4
 },
 {
  "file": "props/prop_labyrinth_iron_chest_closed.glb",
  "label": "迷宮鍛鐵寶箱",
  "x": 6.8,
  "z": 25.5,
  "ry": -0.5,
  "h": 0.95,
  "r": 0.6
 },
 {
  "file": "props/prop_polyhedron_crystal.glb",
  "label": "多面體結晶",
  "x": 0,
  "z": 19,
  "ry": 0,
  "h": 0.9,
  "yOff": 2.6,
  "float": 1,
  "spin": 1
 }
];
/** 純邏輯：目標高度正規化比例（可單元測試）。 */
export function fitScale(sizeY,targetH){return sizeY>0&&targetH>0?targetH/sizeY:1;}
export function register(context){kernel=context;kernel.sharedModels=[];}
export async function init(context){
  kernel=context;
  if(new URLSearchParams(location.search).has('nomodels'))return;
  if(!kernel.scene||!kernel.THREE)return;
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
        grp.add(model);grp.name='shared-model:'+it.label;kernel.scene.add(grp);
        kernel.sharedModels.push({label:it.label,file:it.file,group:grp});
        if(it.r)try{ // 輕量碰撞（與既有系統同形狀），失敗不擋視覺
          if(kernel.colCircle)kernel.colCircle(it.x,it.z,it.r,gy,gy+it.h);
          else if(kernel.solid)kernel.solid(it.x,it.z,it.r*2,it.r*2,gy,gy+it.h,it.ry||0);
          else if(kernel.collide)kernel.collide(it.x,it.z,it.r,{y0:gy,y1:gy+it.h,kind:'shared-model'});
        }catch(_e){}
        if(it.float||it.spin||it.sway)animated.push({grp,baseY:gy,it,phase:i*1.7});
        console.info('[shared] 共用模型已放置',it.label,it.file);
      }catch(e){console.info('[shared] 共用模型放置失敗，略過',it.file,e);}
    },undefined,e=>console.info('[shared] 共用模型載入失敗，略過',it.file,e));
  },600+i*700)); // 逐件延遲，避免首幀同時解壓多個 GLB 卡頓
  if(ITEMS.some(it=>it.float||it.spin||it.sway)){
    const t0=performance.now();
    const loop=()=>{const t=(performance.now()-t0)/1000;
      for(const a of animated){
        if(a.it.float)a.grp.position.y=a.baseY+Math.sin(t*1.4+a.phase)*.18;
        if(a.it.spin)a.grp.rotation.y=(a.it.ry||0)+t*.7;
        if(a.it.sway)a.grp.rotation.z=Math.sin(t*.9+a.phase)*.045;
      }
      requestAnimationFrame(loop);};
    requestAnimationFrame(loop);
  }
}
