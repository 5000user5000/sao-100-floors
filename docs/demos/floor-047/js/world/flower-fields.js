/**
 * 第 47 層 回憶之丘與繁花之城 — 花田色塊定義
 * 職責：地形染色與花朵散佈共用的色塊表
 * 來源：原單檔 index.html 第 753–771 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：_mark, fbm
 * 匯出（kernel 共享）：FIELDS, FIELD_COL, fieldAt
 */

let kernel;


function fieldAt(x,z){
  let best=null,bd=1e9,wob=null;
  for(const f of kernel.FIELDS){
    if(Math.abs(x-f[0])>f[2]*1.3||Math.abs(z-f[1])>f[3]*1.3)continue;
    if(wob===null)wob=1+(kernel.fbm(x*.05+9,z*.05,3)-.5)*.55;
    const d=((x-f[0])/f[2])**2+((z-f[1])/f[3])**2;
    if(d<wob&&d<bd){bd=d;best=f}}
  return best;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.fieldAt = fieldAt;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ---------- 花田色塊定義（地形染色 + 花朵散佈共用） ---------- */
kernel.FIELDS = [ // cx,cz,rx,rz, 種類index, 密度
  [-26,-40,20,13,0,1],[24,-38,17,12,1,1],[-46,-62,18,15,2,.95],[52,-70,19,15,3,.95],
  [-18,-64,13,9,4,1],[20,-60,12,8,5,1],[-58,-34,14,10,5,.8],[64,-34,14,10,0,.8],
  [-38,-96,18,14,1,.9],[40,-100,18,14,2,.9],[0,-128,26,12,4,.8],[-76,-84,16,18,3,.75],
  [78,-92,16,18,5,.75],[-30,58,20,11,3,.7],[34,60,20,11,0,.7],[-66,14,15,20,4,.7],[68,16,15,20,1,.7],
  [-14,-46,9,6,2,1],[13,-47,9,6,0,1],
];

kernel.FIELD_COL = [0xe88bb0,0xf2c94c,0x9a7fc9,0xe86a5e,0xf4e3ea,0x6f9fd8];


kernel._mark("fields");
}
