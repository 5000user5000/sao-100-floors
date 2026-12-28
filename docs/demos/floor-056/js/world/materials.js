/**
 * 第 56 層 帕尼村與巨樹古道 — 材質庫
 * 職責：全場共用材質定義
 * 來源：原單檔 index.html 第 776–779 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：SOFTWARE, awningC, bannerC, barkC, chiselC, doorC, flowerC, grassC, leafC, logC, pineC, rockC, shingleC, signC, slateC, steelC, stoneC, tex, windowC, woodC
 * 匯出（kernel 共享）：MAT, std
 */

let kernel;



/* ══════════ materials ══════════ */
function std(c,o){o=Object.assign({},o||{});const useBump=o.bump!==false;delete o.bump;
  const m=new kernel.THREE.MeshStandardMaterial(Object.assign({map:kernel.tex(c),roughness:.92,metalness:0},o));
  if(!kernel.SOFTWARE&&useBump){m.bumpMap=m.map;m.bumpScale=o.bumpScale||.6}return m}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.std = std;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.MAT = {
  rock:   kernel.std(kernel.rockC,{roughness:.92,flatShading:true,bumpScale:1.4}),
  chisel: kernel.std(kernel.chiselC,{roughness:.92,bumpScale:1.1}),
  stone:  kernel.std(kernel.stoneC,{roughness:.92,bumpScale:.9,color:0xb4bcc4}),
  wood:   kernel.std(kernel.woodC,{roughness:.75,bumpScale:.5}),
  log:    kernel.std(kernel.logC,{roughness:.75,bumpScale:.7}),
  woodDark:kernel.std(kernel.woodC,{roughness:.75,color:0xa8845e,bumpScale:.5}),
  bark:   kernel.std(kernel.barkC,{roughness:.98,bumpScale:1.6}),
  steel:  kernel.std(kernel.steelC,{roughness:.36,metalness:.72,bumpScale:.35}),
  iron:   kernel.std(kernel.steelC,{roughness:.56,metalness:.58,color:0x8d97a1,bumpScale:.3}),
  shingle:kernel.std(kernel.shingleC,{roughness:.94,bumpScale:.8}),
  slate:  kernel.std(kernel.slateC,{roughness:.7,metalness:.08,bumpScale:.5}),
  door:   kernel.std(kernel.doorC,{roughness:.75,bumpScale:.4}),
  awning: kernel.std(kernel.awningC,{roughness:.96,side:kernel.THREE.DoubleSide,bump:false}),
  banner: (()=>{const m=kernel.std(kernel.bannerC,{roughness:.94,side:kernel.THREE.DoubleSide,bump:false});m.map.wrapS=m.map.wrapT=kernel.THREE.ClampToEdgeWrapping;return m})(),
  sign:   (()=>{const m=kernel.std(kernel.signC,{roughness:.85,bump:false});m.map.wrapS=m.map.wrapT=kernel.THREE.ClampToEdgeWrapping;return m})(),
  window: new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.windowC,false),emissive:0xffb95a,emissiveMap:kernel.tex(kernel.windowC,false),
             emissiveIntensity:.85,roughness:.4}),
  dark:   new kernel.THREE.MeshStandardMaterial({color:0x171310,roughness:1}),
  rope:   new kernel.THREE.MeshStandardMaterial({color:0x8a764f,roughness:1}),
  brass:  new kernel.THREE.MeshStandardMaterial({color:0xb08a4a,roughness:.22,metalness:.90}), // Gemini 黃銅
  snow:   new kernel.THREE.MeshStandardMaterial({color:0xc7d0d6,roughness:.82,flatShading:true}),
  cloth:  new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0}), // Gemini 布
  fabric: new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,side:kernel.THREE.DoubleSide}),
  leaf:   new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.leafC,false),alphaTest:.42,side:kernel.THREE.DoubleSide,roughness:.95}),
  pine:   new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,flatShading:true}), // Gemini：實體倒角錐松樹，頂點色 #3D6B35/#4E8040（vegetation.js）
  grass:  new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.grassC,false),alphaTest:.3,side:kernel.THREE.DoubleSide,roughness:1}),
  interiorWood:kernel.std(kernel.woodC,{roughness:.75,color:0xc48f5e,bumpScale:.5}), // Gemini 室內淺木 #C48F5E
  interiorDark:kernel.std(kernel.woodC,{roughness:.75,color:0x7a4e2d,bumpScale:.5}), // Gemini 室內深木 #7A4E2D
  flower: new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.flowerC,false),alphaTest:.28,side:kernel.THREE.DoubleSide,roughness:1}),
};
/* 風吹植被（2026-12-27 精緻化）：統一風場 uniform，頂點依高度權重擺動，
   相位由 instance 世界座標決定（陣風掃過感）；非 instanced 時退回本地相位。
   時間由 vegetation 的 InstancedMesh onBeforeRender 更新 kernel.windTime。 */
kernel.windTime={value:0};
kernel.windify=function(mat,amp,mode,tag){
  if(!mat||mat.userData._wind)return mat;mat.userData._wind=true;
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=sh=>{
    if(prev)prev(sh);
    sh.uniforms.uWindTime=kernel.windTime;
    sh.vertexShader=("uniform float uWindTime;\n"+sh.vertexShader)
      .replace("#include <begin_vertex>",`#include <begin_vertex>
      {
        float _w=${mode==="pine"?"smoothstep(2.2,9.5,position.y)":mode==="leaf"?"0.55":"clamp(position.y*1.5,0.0,1.0)"};
        vec2 _ip=vec2(0.0);
        #ifdef USE_INSTANCING
          _ip=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);
        #endif
        float _ph=uWindTime*1.7+_ip.x*0.32+_ip.y*0.41;
        float _gust=0.65+0.35*sin(uWindTime*0.45+_ip.x*0.05+_ip.y*0.03);
        transformed.x+=sin(_ph)*${amp.toFixed(3)}*_w*_gust;
        transformed.z+=cos(_ph*0.83)*${(amp*0.6).toFixed(3)}*_w*_gust;
      }`);
  };
  mat.customProgramCacheKey=()=>"wind56:"+(tag||mode);
  return mat;
};
kernel.windify(kernel.MAT.pine,0.14,"pine");
kernel.windify(kernel.MAT.grass,0.055,"grass");
kernel.windify(kernel.MAT.flower,0.045,"flower");
kernel.windify(kernel.MAT.leaf,0.05,"leaf");
}
