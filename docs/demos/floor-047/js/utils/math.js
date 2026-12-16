/**
 * 第 47 層 回憶之丘與繁花之城 — 數學工具
 * 職責：clamp/lerp/噪聲等純函數工具
 * 來源：原單檔 index.html 第 181–196 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：（無）
 * 匯出（kernel 共享）：$, TAU, V3, _mark, angDiff, angLerp, clamp, damp, fbm, hash2, lerp, mulberry, pick, reduced, rng, rr, sstep
 */

let kernel;
let _T0;


function mulberry(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function hash2(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}

function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return kernel.lerp(kernel.lerp(kernel.hash2(xi,yi),kernel.hash2(xi+1,yi),u),kernel.lerp(kernel.hash2(xi,yi+1),kernel.hash2(xi+1,yi+1),u),v)}

function fbm(x,y,o){let a=.5,s=0,f=1;for(let i=0;i<(o||4);i++){s+=a*vnoise(x*f,y*f);f*=2.03;a*=.5}return s}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.mulberry = mulberry;
  kernel.hash2 = hash2;
  kernel.fbm = fbm;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ============================================================
   第47層 弗洛莉亞 — 繁花之城 / 回憶之丘
   全部程式化生成，無官方素材。Three.js 寫實氛圍路線：
   CanvasTexture PBR、PMREM 環境光、合併幾何 + InstancedMesh、
   程序化人物動畫、感知狀態機、全場碰撞。
   ============================================================ */
kernel.$ = id=>document.getElementById(id);

_T0 = performance.now();
kernel._mark = ()=>{};

kernel.clamp = (v,a,b)=>v<a?a:v>b?b:v;
kernel.lerp = (a,b,t)=>a+(b-a)*t;
kernel.TAU = Math.PI*2;

kernel.sstep = (a,b,v)=>{const t=kernel.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};

kernel.damp = (a,b,l,dt)=>kernel.lerp(a,b,1-Math.exp(-l*dt));

kernel.rng = kernel.mulberry(470047);

kernel.rr = (a,b)=>a+kernel.rng()*(b-a);
kernel.pick = a=>a[(kernel.rng()*a.length)|0];

kernel.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

kernel.V3 = kernel.THREE.Vector3;

kernel.angDiff = (a,b)=>{let d=(b-a)%kernel.TAU;if(d>Math.PI)d-=kernel.TAU;if(d<-Math.PI)d+=kernel.TAU;return d};

kernel.angLerp = (a,b,t)=>a+kernel.angDiff(a,b)*t;
}
