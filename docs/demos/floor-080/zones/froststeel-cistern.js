// F-10f：froststeel-cistern。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=m6d2";

export default {
  id: "froststeel-cistern",
  get subZoneId() { return ctx.runtime.zones.cistern.subId; },
  priority: 50,
  contains(mx, my, mz) {
    const z = ctx.runtime.zones;
    return Math.abs(mx - z.cistern.x) <= z.cistern.sx / 2 && Math.abs(my - z.cistern.y) <= z.cistern.sy / 2;
  },
  info() { const z = ctx.runtime.zones.cistern; return { id: z.subId, label: `${z.subId}（${z.name}）` }; },
  build() {},
  lod: { props: [25, 60, 90], interior: 90 },
  audio: { lowpassHz: 18000, atten: 1.0, layers: {} },
  warm: null,
  shots: {},
  colliders: [],
};
