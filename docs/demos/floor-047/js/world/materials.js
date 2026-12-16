/**
 * 第 47 層 回憶之丘與繁花之城 — 材質庫
 * 職責：全場共用材質定義
 * 來源：原單檔 index.html 第 557–578 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：awningCanvas, barkC, beamC, brickC, canopyC, cobbleC, doorC, plasterC, roofC, stainC, stoneC, tex, windowC, woodC
 * 匯出（kernel 共享）：MAT
 */

let kernel;


/* ---------- 材質 ---------- */
function std(o){return new kernel.THREE.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.85,metalness:0},o))}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.MAT = {
  plaster:std({map:kernel.tex(kernel.plasterC),roughness:.92}),
  wood:std({map:kernel.tex(kernel.woodC),roughness:.82}),
  beam:std({map:kernel.tex(kernel.beamC),roughness:.86}),
  roof:std({map:kernel.tex(kernel.roofC),roughness:.78}),
  stone:std({map:kernel.tex(kernel.stoneC),roughness:.9}),
  cobble:std({map:kernel.tex(kernel.cobbleC),roughness:.88}),
  brick:std({map:kernel.tex(kernel.brickC),roughness:.9}),
  bark:std({map:kernel.tex(kernel.barkC),roughness:.95}),
  canopy:std({map:kernel.tex(kernel.canopyC),roughness:.95}),
  solid:std({roughness:.72}),
  cloth:std({roughness:.96,side:kernel.THREE.DoubleSide}),
  metal:std({roughness:.32,metalness:.88}),
  gold:std({roughness:.24,metalness:.95}),
  win:new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.windowC,false),emissiveMap:kernel.tex(kernel.windowC,false),emissive:0xffb45e,emissiveIntensity:0,roughness:.4,vertexColors:true}),
  stain:new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.stainC,false),emissiveMap:kernel.tex(kernel.stainC,false),emissive:0xffffff,emissiveIntensity:.34,roughness:.35,vertexColors:true,side:kernel.THREE.DoubleSide}),
  door:std({map:kernel.tex(kernel.doorC,false),roughness:.8}),
  lamp:new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,emissive:0xffc06a,emissiveIntensity:.12}),
  crystal:new kernel.THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.12,metalness:0,transparent:true,opacity:.86,emissive:0x2e7fc4,emissiveIntensity:.55}),
};

["#c44f5e","#2e7d7b","#e0a13c","#7a5fa8","#4f7fc4","#d97a3c"].forEach((c,i)=>{
  kernel.MAT["awn"+i]=new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.awningCanvas(c)),vertexColors:true,roughness:.94,side:kernel.THREE.DoubleSide})});
}
