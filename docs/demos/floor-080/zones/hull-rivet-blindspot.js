// F-10f：hull-rivet-blindspot。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=f10f";

export default {
  id: "hull-rivet-blindspot",
  get subZoneId() { return ctx.runtime.zones.blindspot.subId; },
  priority: 10,
  contains(mx, my, mz) {
    const z = ctx.runtime.zones;
    const bl = z.blindspot;
    return Math.abs(mx - bl.x) <= bl.sx / 2 + 1.5 && Math.abs(my - bl.y) <= bl.sy / 2 + 1 && mz <= bl.topZ + 2;
  },
  info() { const z = ctx.runtime.zones.blindspot; return { id: z.subId, label: `${z.subId}（${z.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
