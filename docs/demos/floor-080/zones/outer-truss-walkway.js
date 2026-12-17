// F-10f：outer-truss-walkway。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=m6a2";

export default {
  id: "outer-truss-walkway",
  get subZoneId() { return ctx.runtime.zones.walkway.subId; },
  priority: 80,
  contains(mx, my, mz) {
    const z = ctx.runtime.zones;
    const r = Math.hypot(mx, my), ang = Math.atan2(my, mx);
    const halfAng = (z.walkway.arcLen / 2.0) / z.walkway.arcR + 0.02;
    return Math.abs(r - z.walkway.arcR) <= z.walkway.w && Math.abs(ang) <= halfAng;
  },
  info() { const z = ctx.runtime.zones.walkway; return { id: z.subId, label: `${z.subId}（${z.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
