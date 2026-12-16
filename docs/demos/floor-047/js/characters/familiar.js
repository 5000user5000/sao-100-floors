/**
 * 第 47 層 回憶之丘與繁花之城 — 使魔羽龍
 * 職責：使魔建模與動畫
 * 來源：原單檔 index.html 第 3797–3847 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CAP, CONE, M, SPH, charMat, partMesh, tube
 * 匯出（kernel 共享）：makeDragon, poseDragon
 */

let kernel;



/* ---------- 使魔羽龍 ---------- */
function makeDragon(col,belly,accent){
  const root=new kernel.THREE.Group();
  const body=new kernel.THREE.Group();root.add(body);
  body.add(kernel.partMesh([
    [kernel.SPH(.15,16,12),kernel.M(0,0,0,0,0,0,.86,.92,1.35),col],
    [kernel.SPH(.12,14,10),kernel.M(0,-.035,.05,0,0,0,.78,.8,1.2),belly],
    [kernel.CAP(.06,.1),kernel.M(0,.1,.17,0,.7),col],
  ],kernel.charMat));
  const head=new kernel.THREE.Group();head.position.set(0,.17,.24);body.add(head);
  head.add(kernel.partMesh([
    [kernel.SPH(.105,17,13),kernel.M(0,0,0,0,0,0,.92,.95,1.05),col],
    [kernel.SPH(.065,12,9),kernel.M(0,-.03,.1,0,0,0,.82,.72,1.25),belly],
    [kernel.SPH(.02,8,6),kernel.M(-.032,.005,.185),0x8a5a6a],
    [kernel.SPH(.02,8,6),kernel.M(.032,.005,.185),0x8a5a6a],
    [kernel.SPH(.034,10,8),kernel.M(-.072,.035,.07,0,0,0,.6,1.15,1),0x241a2e],
    [kernel.SPH(.034,10,8),kernel.M(.072,.035,.07,0,0,0,.6,1.15,1),0x241a2e],
    [kernel.SPH(.012,7,5),kernel.M(-.085,.055,.095),0xffffff],
    [kernel.SPH(.012,7,5),kernel.M(.085,.055,.095),0xffffff],
    [kernel.CONE(.028,.2,8),kernel.M(-.075,.13,-.05,0,-.7,.5),accent],
    [kernel.CONE(.028,.2,8),kernel.M(.075,.13,-.05,0,-.7,-.5),accent],
    [kernel.SPH(.05,9,7),kernel.M(0,.115,-.02,0,-.4,0,.7,1.2,.5),accent],
    [kernel.SPH(.045,9,7),kernel.M(-.11,.02,-.03,0,0,.7,1.3,.5,.6),accent],
    [kernel.SPH(.045,9,7),kernel.M(.11,.02,-.03,0,0,-.7,1.3,.5,.6),accent],
  ],kernel.charMat));
  const wings=[];
  for(const s of [-1,1]){
    const w=new kernel.THREE.Group();w.position.set(s*.1,.1,.02);body.add(w);
    const items=[];
    for(let i=0;i<7;i++){const t=i/6;
      items.push([kernel.SPH(.16,10,7),kernel.M(s*(.14+t*.42),.05-t*.1,-.02-t*.16,0,0,s*(-.15-t*.5),1.7-t*.5,.14,.62-t*.2),i%2?col:accent]);}
    items.push([kernel.SPH(.12,10,8),kernel.M(s*.1,.06,0,0,0,0,1.2,.5,.9),col]);
    w.add(kernel.partMesh(items,kernel.charMat));wings.push({w,s});
    // 小腳
    body.add(kernel.partMesh([
      [kernel.CAP(.032,.07),kernel.M(s*.09,-.14,.08,0,.4),col],
      [kernel.CAP(.036,.08),kernel.M(s*.1,-.14,-.13,0,-.3),col],
      [kernel.SPH(.045,9,7),kernel.M(s*.09,-.2,.13,0,0,0,1,.6,1.4),accent],
      [kernel.SPH(.05,9,7),kernel.M(s*.1,-.2,-.1,0,0,0,1,.6,1.4),accent],
    ],kernel.charMat));
  }
  const tail=new kernel.THREE.Group();tail.position.set(0,.02,-.18);body.add(tail);
  tail.add(kernel.partMesh([
    [kernel.tube([[0,0,0],[.03,.02,-.2],[0,.1,-.38],[-.03,.2,-.5]],.04,12),kernel.M(),col],
    [kernel.SPH(.09,10,8),kernel.M(-.03,.24,-.54,0,-.5,0,.55,1.3,1.1),accent],
    [kernel.SPH(.07,9,7),kernel.M(-.09,.2,-.52,0,0,.6,.5,1.1,.9),accent],
    [kernel.SPH(.07,9,7),kernel.M(.03,.2,-.52,0,0,-.6,.5,1.1,.9),accent],
  ],kernel.charMat));
  root.traverse(m=>{if(m.isMesh)m.castShadow=true});
  return {root,body,head,wings,tail};
}

function poseDragon(d,t,flap){
  d.body.position.y=Math.sin(t*3.2)*.05;
  d.body.rotation.x=Math.sin(t*3.2+1)*.08;
  d.head.rotation.y=Math.sin(t*.9)*.4;
  d.head.rotation.x=Math.sin(t*1.7)*.14;
  for(const {w,s} of d.wings)w.rotation.z=s*(.18+Math.sin(t*(flap||11))*.62);
  d.tail.rotation.y=Math.sin(t*2.4)*.34;
  d.tail.rotation.x=Math.sin(t*3.2+2)*.14;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeDragon = makeDragon;
  kernel.poseDragon = poseDragon;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
