// 第 028 層地面高度（純函式，不依賴 three.js）：遊戲（world.js）和離線烘焙腳本（tools/bake-cliff.mjs）共用同一份，
// 烘焙出的北側崖壁腳才會剛好貼在遊戲的地面上。
// AI-assisted（Claude），human_curator: @clktease。
export const MAP_HALF = 130;          // 260 m × 260 m 的一小片狼之原（全層直徑 7.3 km）
// 2026-12 擴建：城牆由 72×60 m 擴到 120×96 m（舊城核心——廣場、狼燈亭、鍛冶場、道具屋——原地不動，新街區在西、東、南三側）
export const TOWN = { x0: -60, x1: 60, z0: 140, z1: 236, y: 1.2, plaza: [0, 168], gateHalf: 2.9 };

// 碎石路（南→北蜿蜒）與溪水（西→東），座標 [x, z]，-Z 為北。
export const ROAD = [[0, 139], [0, 124], [0, 110], [4, 84], [-6, 62], [-10, 40], [-3, 18], [8, 0], [10, -22], [2, -46], [-10, -68], [-8, -90], [-2, -112], [0, -126]];
export const STREAM = [[-140, -30], [-96, -14], [-62, -4], [-30, 2], [-6, -6], [18, -18], [46, -28], [78, -22], [106, -8], [140, 2]];
export const ROAD_HALF_W = 2.4;
export const WATER_HALF_W = 3.4;

export const OUTCROPS = [
  { pos: [-58, -84], h: 7.5, r: 15 },
  { pos: [64, -66], h: 8.5, r: 17 },
  { pos: [-30, 70], h: 6.0, r: 13 },
  { pos: [92, 40], h: 6.5, r: 14 }
];

// ---------- 幾何工具 ----------
export function distToPolyline(x, z, pts) {
  let best = Infinity, bestT = 0, bestI = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; bestT = t; bestI = i; }
  }
  return { d: best, i: bestI, t: bestT };
}
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function rawHeight(x, z) {
  let h = 2.6 * Math.sin(x * 0.021 + 0.7) * Math.cos(z * 0.017)
        + 1.6 * Math.sin((x + z) * 0.033)
        + 0.8 * Math.cos(x * 0.06 - z * 0.045)
        + 0.35 * Math.sin(x * 0.17 + z * 0.11);
  h += Math.max(0, -z) * 0.035;                // 地形由南往北爬升（README §1）
  for (const o of OUTCROPS) {
    const d2 = (x - o.pos[0]) ** 2 + (z - o.pos[1]) ** 2;
    h += o.h * Math.exp(-d2 / (o.r * o.r));
  }
  const rim = Math.max(Math.abs(x), Math.abs(z));
  h += smooth(MAP_HALF - 12, MAP_HALF + 20, rim) * 9; // 邊緣丘陵把這片草原圍起來
  h += smooth(TOWN.z1, TOWN.z1 + 50, z) * 16;           // 主城背後（南方）的山
  // 主城台地：城牆範圍內整平，北側一段緩坡從碎石路爬上城門
  const m = smooth(TOWN.x1 + 16, TOWN.x1 + 2.5, Math.abs(x)) * smooth(112, TOWN.z0 - 2, z) * smooth(TOWN.z1 + 16, TOWN.z1 + 3, z);
  if (m > 0) h = h * (1 - m) + TOWN.y * m;
  return h;
}

/** 地面高度（不含狼王大廳）：草原起伏、溪床、碎石路略凹。 */
export function groundHeight(x, z) {
  let h = rawHeight(x, z);
  const s = distToPolyline(x, z, STREAM).d;
  h -= 1.1 * (1 - smooth(2.5, 6.0, s));          // 溪床
  const r = distToPolyline(x, z, ROAD).d;
  h -= 0.12 * (1 - smooth(1.6, ROAD_HALF_W + 0.6, r)); // 碎石路略凹
  return h;
}
