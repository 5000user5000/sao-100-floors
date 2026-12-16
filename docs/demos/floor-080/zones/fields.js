// F-10f：六大野外區 F1～F6。矩形表是原本 runtime.fieldZones 的內建 fallback（啟動後由 map.yaml 覆寫），原樣搬來。
import { ctx } from "../core/ctx.js?v=f10f";

export const FIELD_FALLBACK = [
    { x: 520,  y: -480, sx: 380, sy: 320, subId: "floor-080-se-rigging-yard",     name: "風力配重吊索場（F1）" },
    { x: 540,  y: 440,  sx: 360, sy: 340, subId: "floor-080-ne-starsteel-quarry", name: "斜樑星鐵露天採場（F2）" },
    { x: -560, y: 470,  sx: 380, sy: 320, subId: "floor-080-nw-louver-forest",    name: "防風冷卻百葉林（F3）" },
    { x: -540, y: -460, sx: 340, sy: 280, subId: "floor-080-sw-retired-truss",    name: "舊檢修桁架廢區（F4）" },
    { x: 0,    y: 300,  sx: 260, sy: 180, subId: "floor-080-spine-plaza",         name: "主軸迎風廣場（F5）" },
    { x: 580,  y: 0,    sx: 360, sy: 300, subId: "floor-080-caravan-deck",        name: "商隊緩衝裝卸坪（F6）" },
];

// T-53：第 79 層登階塔（中心 (−750, −480)、半徑 16 m）在 F4 方框外，子區仍算 F4
const TOWER = { x: -750, y: -480, r: 16, subId: "floor-080-sw-retired-truss" };
const find = (mx, my) => {
  const list = ctx.runtime.fieldZones || [];
  return list.find((fz) => Math.abs(mx - fz.x) <= fz.sx / 2 && Math.abs(my - fz.y) <= fz.sy / 2)
    || (Math.hypot(mx - TOWER.x, my - TOWER.y) <= TOWER.r ? list.find((fz) => fz.subId === TOWER.subId) : undefined);
};

export default {
  id: "fields",
  subZoneId: null, // 六個子區各有自己的 subId
  priority: 90,
  contains(mx, my, mz) { return Boolean(find(mx, my)); },
  info(mx, my) { const fz = find(mx, my); return { id: fz.subId, label: `${fz.subId}（${fz.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
