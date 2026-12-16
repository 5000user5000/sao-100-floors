// F-10f：starvault-catwalk。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=f10f";

export default {
  id: "starvault-catwalk",
  get subZoneId() { return ctx.runtime.zones.catwalk.subId; },
  priority: 20,
  contains(mx, my, mz) {
    const z = ctx.runtime.zones;
    const cw = z.catwalk;
    return Math.abs(mx) <= cw.w && my <= cw.yStart && my >= cw.yEnd - 5;
  },
  info() { const z = ctx.runtime.zones.catwalk; return { id: z.subId, label: `${z.subId}（${z.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
