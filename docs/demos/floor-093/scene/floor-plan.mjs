// 整層的平面圖與轉移點：小地圖、大地圖、轉移都讀這一份。座標同場景：東 +x、北 -z，單位公尺（floors/floor-093/map.yaml 的 y 是這裡的 -z）。
// 路、牆、山徑直接用各張地圖自己的平面資料，場景改了地圖就跟著改。沒有依賴 three，也不碰畫面，Node 測試直接讀。
import { CITY, SHAPES } from './castle-map.mjs';
import { POINTS, MOUTH, PEAK, hill } from './mountain-map.mjs';
import { ROAD, GORGE, open, gap } from '../road/road-map.mjs';
import { FOES } from '../road/duel.mjs';
import { PI, cos, sin, hypot, min } from '../core/math.mjs';

// 可以轉移的地點：城裡的一開始就開放；城外三塊（visit）走到旁邊才亮，之後才能去（systems/CORE_MECHANICS_SPEC.md §5「野外必須親自踏足」）。
// 離團長最近的是裂谷橋頭；眠櫻庭看得到、但不能選，只有標題畫面的「直接挑戰團長」能直接進去。
// yaw 是抵達時鏡頭的方向，0 朝北；name、note 是文字的代號（ui/text.mjs）；side 是地圖上的字放哪一邊
export const STOPS = [
  { id: 'plaza', zone: 'castle', x: 0, z: 311.8, yaw: 0, side: 'right' },
  { id: 'hall', zone: 'castle', x: -29, z: 273, yaw: 0, side: 'left' },
  { id: 'forge', zone: 'castle', x: -111, z: 320, yaw: PI / 2, side: 'below' },
  { id: 'grave', zone: 'castle', x: 95, z: 214, yaw: 0, side: 'right' },
  { id: 'lookout', zone: 'castle', x: 48, z: 501, yaw: PI, side: 'right' },
  { id: 'stairs', zone: 'castle', x: 0, z: 534, yaw: 0, side: 'left', visit: true },
  { id: 'west', zone: 'castle', x: -184, z: 320, yaw: PI / 2, side: 'left' },
  { id: 'north', zone: 'castle', x: 0, z: 132, yaw: 0, side: 'right' },
  { id: 'bridge', zone: 'avenue', x: 0, z: GORGE.from + 7, yaw: 0, side: 'right', visit: true },
  { id: 'pithead', zone: 'mountain', x: -355.5, z: -73.5, yaw: PI / 4, side: 'left', visit: true },
  { id: 'court', zone: 'court', x: 0, z: -480, side: 'right', sealed: true },
].map(s => ({ ...s, name: 'map.' + s.id, note: 'map.' + s.id + 'Note' }));
export const stopOf = id => STOPS.find(s => s.id === id);
// 各張地圖把自己的轉移點併進 spawns：名稱前面加 @，不會和原本的入口撞名
export const landings = zone =>
  Object.fromEntries(STOPS.filter(s => s.zone === zone && !s.sealed).map(({ id, x, z, yaw }) => ['@' + id, { x, z, yaw }]));
// 轉移到這裡，會跳過哪幾具還沒讓路的空甲（第幾具，從 0 算）。空甲不讓路就過不去，所以落在它北邊時當作已經讓路
export const skips = (id, yielded) => {
  const s = stopOf(id);
  return s?.zone === 'avenue' ? FOES.flatMap((f, i) => (f.z > s.z && !yielded.has(i) ? [i] : [])) : [];
};

// 畫圖用的平面
const split = POINTS.findIndex(p => p[0] === MOUTH.x && p[1] === MOUTH.z);
export const PLAN = {
  edge: 700, // 樓層圓盤的半徑
  bay: { x: CITY.x, z: CITY.z, r: 226, half: (66 * PI) / 180 }, // 南側缺口（map.yaml 的 south_gap）
  city: CITY, streets: SHAPES,
  // 城牆上的門：x、z、門洞的方向
  gates: [
    [0, 518, 0],
    [0, 120, 0],
    [-200, 320, PI / 2],
  ],
  road: ROAD, gorge: GORGE, court: { x: 0, z: -480, r: 36, tree: { x: 0, z: -522, r: 4.6 } },
  trail: POINTS.slice(0, split + 1),
  mine: POINTS.slice(split), // 坑道在地下，畫成虛線
  peak: PEAK,
};
// 路旁兩排櫻樹：只畫個意思，不是每一棵的位置
export const TREES = [];
for (let z = ROAD.from - 8; z > ROAD.to + 6; z -= 8.5) if (!open(z) && !gap(z)) TREES.push([-7.4, z], [7.4, z - 4]);
// 山的等高線：從山頂往外找每個方向上，最外面還有這麼高的地方。第一次要畫山時才算
let rings = null;
export const contours = () =>
  (rings ??= [12, 28, 44, 60, 74].map(h =>
    Array.from({ length: 72 }, (_, i) => {
      const a = (i / 72) * PI * 2;
      let r = PEAK.r * 1.06;
      while (r > 4 && hill(PEAK.x + cos(a) * r, PEAK.z + sin(a) * r) < h) r -= 5;
      // 超出樓層邊緣的部分沿邊緣切斷
      const x = PEAK.x + cos(a) * r,
        z = PEAK.z + sin(a) * r,
        k = min(1, PLAN.edge / hypot(x, z));
      return [x * k, z * k];
    }),
  ));
