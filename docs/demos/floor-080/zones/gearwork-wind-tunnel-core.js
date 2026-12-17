// F-10f：gearwork-wind-tunnel-core。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=m6a2";

// 破雲外甲板炭盆（A06，甲板地板 y = 68.0 m，置於鏡頭中央 (-670)）；lighting.js 的 buildEmberPoolSources 依原順序串接
export const EMBERS_DECK = [
  { x: -12.0, y: 69.5, z: -670.0, w: 240.0 },
  { x: 12.0, y: 69.5, z: -670.0, w: 240.0 },
];

export default {
  id: "gearwork-wind-tunnel-core",
  get subZoneId() { return ctx.runtime.zones.gearwork.subId; },
  priority: 40,
  contains(mx, my, mz) {
    const z = ctx.runtime.zones;
    return Math.hypot(mx - z.gearwork.x, my - z.gearwork.y) <= z.gearwork.r + 20;
  },
  info() { const z = ctx.runtime.zones.gearwork; return { id: z.subId, label: `${z.subId}（${z.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
