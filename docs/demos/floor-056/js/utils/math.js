/**
 * 第 56 層 帕尼村與巨樹古道 — 數學工具
 * 職責：clamp/lerp/噪聲/隨機種子等純函數工具
 * 來源：原單檔 index.html 第 285–299 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：（無）
 * 匯出（kernel 共享）：TAU, V3, __yield, clamp, fbm, lerp, mulberry, pick, reduced, rng, rr, sstep
 */

let kernel;
let ri;


function mulberry(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* value noise */
function hash2(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);
  h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967295}

function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  return kernel.lerp(kernel.lerp(hash2(xi,yi),hash2(xi+1,yi),u),kernel.lerp(hash2(xi,yi+1),hash2(xi+1,yi+1),u),v)}

function fbm(x,y,o){let a=.5,s=0,f=1;for(let i=0;i<(o||4);i++){s+=a*vnoise(x*f,y*f);f*=2.03;a*=.5}return s}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.mulberry = mulberry;
  kernel.fbm = fbm;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.__yield = ()=>new Promise(r=>setTimeout(r,0));

addEventListener("error",e=>{const d=document.getElementById("err");d.style.display="block";d.textContent="發生錯誤："+(e.message||e.error);});

kernel.V3 = kernel.THREE.Vector3;
kernel.clamp = (v,a,b)=>v<a?a:v>b?b:v;
kernel.lerp = (a,b,t)=>a+(b-a)*t;

kernel.sstep = (a,b,v)=>{const t=kernel.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};

kernel.TAU = Math.PI*2;

kernel.rng = kernel.mulberry(56056);

kernel.rr = (a,b)=>a+kernel.rng()*(b-a);
ri = (a,b)=>Math.floor(kernel.rr(a,b+1));
kernel.pick = a=>a[Math.floor(kernel.rng()*a.length)];

kernel.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
}
