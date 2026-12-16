/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 數學工具
 * 職責：clamp/lerp/角度/隨機種子等純函數工具
 * 來源：原單檔 index.html 第 220–230 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：（無）
 * 匯出（kernel 共享）：$, V3, angDiff, angLerp, clamp, lerp, rnd, rr, smooth
 */

let kernel;
let _seed;


function clamp(v,a,b){return v<a?a:v>b?b:v}

function lerp(a,b,t){return a+(b-a)*t}

function smooth(t){return t*t*(3-2*t)}

function angLerp(a,b,t){var d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t}

function angDiff(a,b){var d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d}
function rnd(){_seed=(_seed*16807)%2147483647;return (_seed-1)/2147483646}

function rr(a,b){return a+kernel.rnd()*(b-a)}

function $(id){return document.getElementById(id)}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.clamp = clamp;
  kernel.lerp = lerp;
  kernel.smooth = smooth;
  kernel.angLerp = angLerp;
  kernel.angDiff = angDiff;
  kernel.rnd = rnd;
  kernel.rr = rr;
  kernel.$ = $;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

"use strict";

window.addEventListener("error",function(e){var d=document.getElementById("err");d.style.display="block";d.textContent="發生錯誤："+(e.message||e.type);});

kernel.V3 = kernel.THREE.Vector3;

_seed = 55055;
}
