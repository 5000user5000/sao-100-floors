import { arcWall, circle, edge, flatAt } from "./collision-shapes.js?v=f1a";
// F-10f：gearwork-wind-tunnel-core。contains() 的條件是原本 detectSubZone 裡這一區的分支，逐字搬過來。
import { ctx } from "../core/ctx.js?v=f1a";

// 破雲外甲板炭盆（A06，甲板地板 y = 68.0 m，置於鏡頭中央 (-670)）；lighting.js 的 buildEmberPoolSources 依原順序串接
export const EMBERS_DECK = [
  { x: -12.0, y: 69.5, z: -670.0, w: 240.0 },
  { x: 12.0, y: 69.5, z: -670.0, w: 240.0 },
];

function spiralSections(g) {
  const ramp = g.spiral ?? { width_m: 6, start_z: 0, end_z: 68, turns: 0.75 };
  const halfWidth = ramp.width_m / 2, radius = g.r + halfWidth + 0.5;
  const sections = Array.from({ length: 73 }, (_, i) => {
    const t = i / 72, angle = -Math.PI / 2 + t * ramp.turns * Math.PI * 2;
    const y = ramp.start_z + t * (ramp.end_z - ramp.start_z);
    const nx = Math.cos(angle), nz = -Math.sin(angle);
    const x = g.x + radius * nx, z = -g.y + radius * nz;
    return { x, y, z, inner: [x - halfWidth * nx, y, z - halfWidth * nz], outer: [x + halfWidth * nx, y, z + halfWidth * nz] };
  });
  return { halfWidth, radius, sections };
}

function spiralSurface(g) {
  const { sections } = spiralSections(g);
  const positions = [];
  // 相鄰坡段共用同一條橫邊。這是不繪製的可走面，不修改灰盒。
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1], b = sections[i];
    positions.push(...a.inner, ...a.outer, ...b.outer, ...a.inner, ...b.outer, ...b.inner);
  }
  return { name: "風道螺旋坡道", continuous: true, positions };
}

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

  colliders(rt) {
    const g = rt.zones.gearwork, z = -g.y;
    const door = -94.5 * Math.PI / 180, half = 7 / g.r;
    const list = arcWall("齒輪風道圓筒", g.x, z, g.r - 6, door + half, door - half + 2 * Math.PI, 48, 12, 0, 8);
    list.push(...arcWall("齒輪風道圓筒上段", g.x, z, g.r - 6, 0, 2 * Math.PI, 48, 12, 8, 67.98));
    const { halfWidth, radius: r, sections } = spiralSections(g);
    for (let i = 1; i < sections.length; i++) {
      const { x: ax, z: az, y: ay } = sections[i - 1];
      const { x: bx, z: bz, y: by } = sections[i];
      const length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / length, nz = (bx - ax) / length;
      for (const side of [-1, 1]) {
        const offset = side * (halfWidth - 0.45);
        // 內緣末端接連橋，將擋邊收到橋面寬度之外。
        const end = i === sections.length - 1 && side < 0
          ? Math.max(0, Math.min(1, (z - 3.5 - az - nz * offset) / (bz - az))) : 1;
        list.push(edge("螺旋坡道擋邊", ax + nx * offset, az + nz * offset,
          ax + (bx - ax) * end + nx * offset, az + (bz - az) * end + nz * offset,
          -nx * side, -nz * side, ay - 0.4, by + 1.1, i > 1, i + 1 < sections.length));
      }
    }
    const deck = 48, deckY = 68;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = (i + 1) * Math.PI / 4;
      const ax = g.x + deck * Math.cos(a), az = z - deck * Math.sin(a);
      const bx = g.x + deck * Math.cos(b), bz = z - deck * Math.sin(b);
      const length = Math.hypot(bx - ax, bz - az);
      const nx = (bz - az) / length, nz = -(bx - ax) / length;
      const start = [2,4].includes(i) ? 5 / length : 0;
      const end = [1,3].includes(i) ? 1 - 5 / length : 1;
      list.push(edge("破雲外甲板擋邊", ax + (bx - ax) * start + nx * 0.4, az + (bz - az) * start + nz * 0.4,
        ax + (bx - ax) * end + nx * 0.4, az + (bz - az) * end + nz * 0.4,
        nx, nz, deckY - 0.35, deckY + 1.1, start === 0, end === 1));
    }
    for (const side of [-1, 1]) {
      list.push(edge("甲板連橋", g.x - r, z + side * 3.5, g.x - 46, z + side * 3.5, 0, -side, 67.65, 69.1));
      list.push(edge("樓梯井連橋", g.x + side * 1.65, z - 65, g.x + side * 1.65, z - 46, -side, 0, 67.65, 69.1));
      list.push(circle("外甲板暖爐", g.x + side * 22, z, 1.5, 67.65, 70.2));
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      list.push(circle("風道承重柱", g.x + 85 * Math.cos(a), z - 85 * Math.sin(a), 7, 0, 36));
    }
    const shaft = g.stair ?? { center: { x: g.x, y: g.y + 60 }, radius_m: 10, top_z: 285 };
    list.push(circle("第 81 層樓梯井外壁", shaft.center.x, -shaft.center.y, shaft.radius_m, 68, shaft.top_z));
    return list;
  },
  walkable(rt) {
    const g = rt.zones.gearwork, mesh = "gearwork_core_and_boss_arena";
    const radius = p => Math.hypot(p.x - g.x, p.z + g.y);
    const within = (a,b,c,fn) => fn(a) && fn(b) && fn(c);
    return [
      spiralSurface(g),
      { mesh, name: "破雲甲板與連橋", includes: (a,b,c) => flatAt(a,b,c,68,66.5)
        && within(a,b,c,p => radius(p) <= 67 || (p.x < g.x && Math.abs(p.z + g.y) <= 4.02)) },
      { mesh, name: "風道各層走道", includes: (a,b,c) => (flatAt(a,b,c,0.8,12,24,36) && within(a,b,c,p => radius(p) < 134))
        || (within(a,b,c,p => radius(p) < 135 && p.y >= -0.01 && p.y <= 68.01)
          && Math.max(a.y,b.y,c.y) - Math.min(a.y,b.y,c.y) > 0.2) },
    ];
  },
};
