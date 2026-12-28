// 櫻並木道的平面：路、暖管漏熱處、裂谷、沒有樹的地方。座標同場景：東 +x、北 -z。
// 沒有依賴 three，場景（avenue.mjs）、平面圖（world/scene/floor-plan.mjs）與 Node 測試都讀這一份。
import { clamp, smooth } from '../core/math.mjs';

export const ROAD = { from: 120, to: -444, half: 3.5, side: 9 }; // 可走範圍左右各 side
export const LEAKS = [88, 30, -26, -92, -150, -214, -270, -334, -392]; // 暖管漏熱的位置：附近的花開得較盛
export const GORGE = { from: -138, to: -166, half: 3.1 }; // 裂谷：只有黑鋼橋過得去
// 沒有樹的地方：看得到整片極光
export const CLEARINGS = [
  [121, 88],
  [-128, -176],
  [-212, -250],
  [-312, -330],
];
// 庭門前也不種樹：門有 19 公尺高，種了樹就只看得到下面 8 公尺（層主 2026-12-24）。和上面分開寫，因為那四段另外掛著極光
export const FORECOURT = [-392, -446];
export const open = z => [...CLEARINGS, FORECOURT].some(([a, b]) => z < a && z > b),
  gap = z => z < GORGE.from && z > GORGE.to;
// 越往北越冷，花上結著霜：從第 5 具空甲附近開始，到庭門前全白。樹上的花與空中的花瓣用同一份
export const frostAt = z => smooth((-250 - z) / 140);
export const along = z => clamp((ROAD.from - z) / (ROAD.from - ROAD.to)); // 0 在城門，1 在庭門
