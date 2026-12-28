// 守誓騎士城的平面。座標：東 +x、北 -z；城中心 (0, 320)、半徑 200（floors/floor-093/README.md「城內地點」）。
// 沒有依賴 three，Node 測試直接讀這一份。
export const CITY = { x: 0, z: 320, r: 200 },
  LOOK = 7; // LOOK：南城牆望台的高度
export const STREET = 6,
  LANE = 5;
export const SHAPES = [
  { id: 'gate', x: 0, z: 320, r: 5.1, y: () => 0.42 },
  { id: 'step', x: 0, z: 320, r: 6.3, y: () => 0.22 }, // 轉移門的台階
  { id: 'plaza', x: 0, z: 320, r: 30 },
  { id: 'south', x0: -STREET, x1: STREET, z0: 340, z1: 508 },
  { id: 'southGate', x0: -3.6, x1: 3.6, z0: 505, z1: 530 },
  { id: 'landing', x: 0, z: 536, r: 12 },
  { id: 'north', x0: -STREET, x1: STREET, z0: 131, z1: 300 },
  { id: 'northGate', x0: -3.6, x1: 3.6, z0: 118, z1: 134 },
  { id: 'northYard', x0: -8.7, x1: 8.7, z0: 125.85, z1: 134 },
  { id: 'west', x0: -112, x1: -25, z0: 320 - LANE, z1: 320 + LANE },
  { id: 'forge', x: -128, z: 320, r: 22 },
  { id: 'westGate', x0: -203, x1: -145, z0: 316.6, z1: 323.4 }, // 礦工走的側門，通往櫻花山
  { id: 'east', x0: 25, x1: 100, z0: 320 - LANE, z1: 320 + LANE },
  { id: 'eastNorth', x0: 90, x1: 100, z0: 214, z1: 325 },
  { id: 'grave', x: 95, z: 198, r: 22 },
  { id: 'hall', x: -29, z: 266, r: 11.5 }, // 暖廳前庭：彩窗正前方
  { id: 'hallLane', x0: -31, x1: -22, z0: 274, z1: 307 },
  { id: 'hallDoor', x0: -20.6, x1: -5, z0: 219.6, z1: 226.4 },
  { id: 'ramp', x0: 5, x1: 34, z0: 494, z1: 500, y: x => LOOK * Math.min(1, Math.max(0, (x - 8) / 25)) },
  { id: 'lookout', x0: 33, x1: 64, z0: 494, z1: 511, y: () => LOOK },
];
// 北半圈，朝向圓心；六座刻誓詞、六座空著
export const TOMBS = Array.from({ length: 12 }, (_, i) => {
  const a = Math.PI + ((i + 0.5) / 12) * Math.PI,
    r = 15.5;
  return { x: 95 + Math.cos(a) * r, z: 198 + Math.sin(a) * r, a, carved: i % 2 === 0 };
});
export const VOWS = [-6.6, 6.6].map(x => ({ x, z: 126.2 })); // 北門兩座門塔正面的誓詞板，立誓時站的位置
export const PORTAL = { x: 0, z: 320 },
  ANVIL = { x: -128, z: 322 },
  SMITH = { x: -128, z: 322.92, face: Math.PI },
  FURNACE = { x: -141, z: 320 };
export const LAMPS = [];
for (let z = 352, i = 0; z < 500; z += 18, i++) LAMPS.push([i % 2 ? 5.4 : -5.4, z]);
for (let z = 286, i = 0; z > 138; z -= 18, i++) LAMPS.push([i % 2 ? 5.4 : -5.4, z]);
for (let x = -44, i = 0; x > -104; x -= 18, i++) LAMPS.push([x, i % 2 ? 324.4 : 315.6]);
for (let x = 44, i = 0; x < 88; x += 18, i++) LAMPS.push([x, i % 2 ? 324.4 : 315.6]);
for (let z = 300, i = 0; z > 222; z -= 18, i++) LAMPS.push([i % 2 ? 99.4 : 90.6, z]);
LAMPS.push([-38.5, 261], [-19.6, 261], [-31.4, 282], [-21.6, 292], [-18.4, 219.9], [-18.4, 226.1]);
for (let i = 0; i < 8; i++) {
  const a = ((i + 0.5) / 8) * Math.PI * 2;
  LAMPS.push([Math.cos(a) * 24, 320 + Math.sin(a) * 24]);
}
// 鍛造區的家當：[是什麼, x, z, 轉向]。擋路的大小在 GEAR_R
export const GEAR = [
  ['trough', -131.4, 318.2, 0.2],
  ['ingots', -134.6, 327.4, -0.35],
  ['coal', -139.6, 327.6, 0.15],
  ['rack', -129.5, 330.2, 0],
  ['bellows', -137.6, 313.4, 0.5],
  ['barrel', -124.4, 331.4, 0],
  ['barrel', -123.5, 330.6, 1],
];
// 裝鎖鏈的板車、地上的兩盤鎖鏈（forge-yard.mjs）
export const WAGON = { x: -115.6, z: 307.6, f: 0.42 };
const COILS = [
  [-123.4, 312.6, 0.85],
  [-121.7, 313.9, 0.75],
];
const GEAR_R = { trough: 1.15, ingots: 0.9, coal: 1.3, rack: 1.2, bellows: 1.1, barrel: 0.45 };
// 跨街的鋼桁架，暖管沿著它過街：[x, z, 沿哪一軸, 多高]。都高過鏡頭
export const SPANS = [
  [0, 386, 'x', 7.8],
  [0, 442, 'x', 8.4],
  [0, 252, 'x', 8.1],
  [0, 190, 'x', 7.7],
  [-68, 320, 'z', 8.2],
  [62, 320, 'z', 7.9],
];
export const BLOCKS = [
  [PORTAL.x - 3.4, PORTAL.z, 1],
  [PORTAL.x + 3.4, PORTAL.z, 1],
  [ANVIL.x, ANVIL.z, 0.9],
  [SMITH.x, SMITH.z, 0.35],
  [FURNACE.x, FURNACE.z, 4.6],
  [-126, 336, 2.2],
  ...GEAR.map(([k, x, z]) => [x, z, GEAR_R[k]]),
  ...COILS,
  [WAGON.x, WAGON.z, 1.75],
  ...TOMBS.map(t => [t.x, t.z, 0.8]),
  ...LAMPS.map(([x, z]) => [x, z, 0.25]),
  [-17, 337, 0.7],
  [17, 337, 0.7],
  [-17, 303, 0.7],
  [17, 303, 0.7],
  [95, 190, 0.7],
  [-38.5, 270, 0.7],
  [-19.4, 268.5, 0.7],
];
export const TREES = [
  [-17, 337, 1.15],
  [17, 337, 1.1],
  [-17, 303, 1.1],
  [17, 303, 1.15],
  [95, 190, 1.35],
  [-38.5, 270, 1.25],
  [-19.4, 268.5, 1.1],
];
export const PLACES = [
  ['landing', 'w.stairs'],
  ['hall', 'w.hall'],
  ['hallLane', 'w.hall'],
  ['hallDoor', 'w.hall'],
  ['southGate', 'w.southGate'],
  ['ramp', 'w.lookout'],
  ['lookout', 'w.lookout'],
  ['plaza', 'w.plaza'],
  ['forge', 'w.forge'],
  ['westGate', 'w.westGate'],
  ['grave', 'w.grave'],
  ['northGate', 'w.northGate'],
  ['northYard', 'w.northGate'],
  ['south', 'w.southStreet'],
  ['north', 'w.northStreet'],
  ['west', 'w.westStreet'],
  ['east', 'w.eastStreet'],
  ['eastNorth', 'w.eastStreet'],
];
// x、z、面向（0 朝南）
export const GUARDS = [
  [-4.6, 498, 0],
  [4.6, 484, 0],
  [-4.6, 140, Math.PI],
  [4.6, 140, Math.PI],
  [-22, 312, Math.PI / 2],
  [22, 330, -Math.PI / 2],
  [58, 509, 0],
  [80, 214, Math.PI / 2],
];
