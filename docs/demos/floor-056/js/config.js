/**
 * 第 56 層 帕尼村與巨樹古道 — 樓層佈局常數
 * 職責：牆半徑、房屋/巨樹/要塞座標等佈局常數（公尺）
 * 來源：原單檔 index.html 第 302–308 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：（無）
 * 匯出（kernel 共享）：FORT, GATE_X, HOUSES, LULU, SNAKE, TREE, WALL_R, WELL
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ layout (metres; x east, z south) ══════════ */
kernel.WALL_R = 36;
kernel.GATE_X = -36;

kernel.HOUSES = [ // x,z, facing(ry: facade normal = +z rotated), w, h, seed-tint
  [-20,23.5,Math.PI+.12,7.4,5.6],[-7,26.5,Math.PI-.05,8.4,6.4],[6,26.5,Math.PI+.04,7.8,6.0],[18.5,22.5,Math.PI-.35,7.2,5.4],
  [4,-26.5,-.06,8.2,6.2],[16.5,-23.5,-.35,7.4,5.6],[27.5,-9.5,-Math.PI/2+.15,7.6,5.8],[27.5,9.5,-Math.PI/2-.12,7.2,5.4],
  [-24.5,-17.5,.95,6.6,5.0]];

kernel.TREE = {x:-24,z:-80};
kernel.FORT = {x:100,z:-16};
kernel.WELL = {x:-10,z:8.5};
kernel.LULU = {x:-12.6,z:6.2};

kernel.SNAKE = {x:-84,z:5};
}
