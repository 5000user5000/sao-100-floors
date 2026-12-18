import { box, flatAt } from "./collision-shapes.js?v=f1a";
// F-10f：froststeel-cistern。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=f1a";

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

  colliders(rt) {
    const c = rt.zones.cistern, z = -c.y, west = c.x - c.sx / 2, east = c.x + c.sx / 2, half = c.sy / 2;
    const top = c.topZ ?? 3.4;
    const list = [box("蓄水堰西牆", west, z, 8, c.sy, 0, top)];
    for (const sign of [-1, 1]) {
      const stops = sign > 0 ? [-545, -340] : [-550];
      let x = west;
      for (const door of [...stops, east + 5]) {
        const end = door - 5;
        list.push(box("蓄水堰橫牆", (x + end) / 2, z + sign * half, end - x, 8, 0, top));
        x = door + 5;
      }
      list.push(box("蓄水堰東牆", east, z + sign * (half + 6) / 2, 8, half - 6, 0, top));
    }
    // 冰臺的垂直面比玩家台階高；低於臺面時擋住側面。
    for (const [mult, level] of [[0.65, 1], [0.32, 2]]) {
      const iceTop = c.floorZ + level;
      list.push(box("蓄水堰冰臺立面", c.x, z, c.sx * mult, c.sy * mult, 0, iceTop - 0.35));
    }
    return list;
  },
  walkable(rt) {
    const y = rt.zones.cistern.floorZ;
    return [{ mesh: "froststeel_cistern", name: "霜鋼蓄水堰冰面", includes: (a, b, c) => flatAt(a, b, c, y, y + 1, y + 2) }];
  },
};
