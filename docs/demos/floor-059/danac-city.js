// The plan of Danac: streets, rows of houses and what must stay free. No Three.js here. Metres, x east, z south.
// To change the town edit STREETS, ROWS and FIXED. planCity() fills the rows and gives the same town every time.

import { VILLAGE } from './danac-outside.js';

// Plaza (r 30) lies at the origin. w: width of the paving.
export const STREETS = [
  { id: '鐵軸磨坊街', a: [-63, -28], b: [130, -28], w: 15 },
  { id: '北大道', a: [0, 0], b: [0, -82], w: 10 },
  { id: '南門道', a: [0, 0], b: [0, 44], w: 7.2 },
  { id: '西門道', a: [-12, 4], b: [-75, 4], w: 7.6 },
  { id: '暖石東街', a: [27, 4], b: [130, 4], w: 8 },
  { id: '城牆下街', a: [30, 27.2], b: [130, 27.2], w: 5 },
  { id: '風軸後巷', a: [5, -55], b: [130, -55], w: 6 },
  { id: '崖邊巷', a: [30, -83], b: [130, -83], w: 5 },
  { id: '井口巷', a: [50, -20], b: [50, 27], w: 5.5 },
  { id: '鐵匠巷', a: [87, -20], b: [87, 27], w: 5.5 },
  { id: '東城巷', a: [126, -83], b: [126, 27], w: 6 },
  { id: '麥倉巷', a: [70, -83], b: [70, -35], w: 5.5 },
  { id: '西風巷', a: [-5, -53], b: [-61, -53], w: 5 },
  { id: '北岸巷', a: [-5, -84], b: [-61, -84], w: 5 },
  { id: '西垣巷', a: [-58.5, -84], b: [-58.5, -35], w: 5 },
  { id: '帆布巷', a: [-25, -84], b: [-25, -53], w: 5 },
  { id: '井口後院', a: [52.5, -10], b: [66, -10], w: 4.4 },
  { id: '廣場東北角', a: [20, -20], b: [27, 4], w: 6 }
];

// side 1 = to the right when walking from a to b. The houses face the street.
const ROWS = [
  { street: '鐵軸磨坊街', side: 1, from: 100, to: 190, kinds: ['workshop', 'warehouse', 'workshop', 'shop'] },
  { street: '鐵軸磨坊街', side: 1, from: 24, to: 52, kinds: ['workshop', 'row'] },
  { street: '暖石東街', side: -1, from: 6, to: 99, kinds: ['shop', 'row', 'inn', 'shop', 'cottage'] },
  { street: '暖石東街', side: 1, from: 6, to: 99, kinds: ['inn', 'shop', 'row', 'row'] },
  { street: '城牆下街', side: -1, from: 0, to: 96, kinds: ['cottage', 'row', 'cottage', 'shop'] },
  { street: '風軸後巷', side: -1, from: 8, to: 121, kinds: ['warehouse', 'row', 'workshop', 'cottage'] },
  { street: '風軸後巷', side: 1, from: 4, to: 121, kinds: ['row', 'cottage', 'workshop', 'row'] },
  { street: '崖邊巷', side: 1, from: 0, to: 96, kinds: ['row', 'cottage', 'cottage', 'workshop'] },
  { street: '西風巷', side: 1, from: 0, to: 35, kinds: ['cottage', 'row'] },
  { street: '西風巷', side: -1, from: 0, to: 35, kinds: ['row', 'shop'] },
  { street: '北岸巷', side: 1, from: 0, to: 41, kinds: ['cottage', 'warehouse', 'row'] },
  { street: '崖邊巷', side: -1, from: 0, to: 96, kinds: ['cottage', 'row', 'warehouse', 'cottage'] },
  { street: '西門道', side: 1, from: 24, to: 46, kinds: ['shop', 'cottage'] },
  { street: '西門道', side: -1, from: 14, to: 46, kinds: ['row', 'shop'] },
  { street: '北大道', side: 1, from: 44, to: 80, kinds: ['row', 'cottage'] },
  { street: '北大道', side: -1, from: 44, to: 80, kinds: ['cottage', 'row'] },
  { street: '東城巷', side: -1, from: 6, to: 108, kinds: ['cottage', 'row'] },
  // Filled in later, so that the rows above stay as they were
  { street: '西風巷', side: 1, from: 35, to: 56, kinds: ['row', 'cottage'] },
  { street: '西風巷', side: -1, from: 35, to: 56, kinds: ['cottage', 'row'] },
  { street: '北岸巷', side: 1, from: 41, to: 56, kinds: ['row', 'cottage'] },
  { street: '北岸巷', side: -1, from: 0, to: 56, kinds: ['row', 'cottage', 'workshop'] },
  { street: '西垣巷', side: 1, from: 0, to: 49, kinds: ['warehouse', 'cottage', 'row'] },
  { street: '西垣巷', side: -1, from: 0, to: 49, kinds: ['cottage', 'row'] },
  { street: '帆布巷', side: 1, from: 0, to: 31, kinds: ['row', 'cottage'] },
  { street: '帆布巷', side: -1, from: 0, to: 31, kinds: ['cottage', 'row'] },
  { street: '麥倉巷', side: 1, from: 0, to: 48, kinds: ['warehouse', 'cottage'] },
  { street: '麥倉巷', side: -1, from: 0, to: 48, kinds: ['cottage', 'row'] },
  { street: '東城巷', side: 1, from: 0, to: 108, kinds: ['cottage'] },
  // Where the other windmills once stood
  { street: '鐵軸磨坊街', side: -1, from: 0, to: 190, kinds: ['warehouse', 'shop', 'workshop', 'row', 'inn'] }
];

// w, d: footprint. d stays at 8 m or less so that two rows fit back to back.
const KINDS = {
  cottage: { w: [7, 8.6], d: [6.6, 7.6] },
  row: { w: [6, 7.4], d: [7.4, 8] },
  shop: { w: [8, 9.8], d: [7.2, 8] },
  workshop: { w: [10, 12.4], d: [7.4, 8] },
  warehouse: { w: [9, 11], d: [7.6, 8] },
  inn: { w: [12, 14], d: [7.6, 8] }
};

// Houses of version 0.1 around the plaza and the tavern: the quests are set among them.
export const FIXED = [
  { kind: 'shop', x: 24, z: 14, rot: -Math.PI * 0.62, w: 10.5, d: 8.8, roof: 0xb84c36 },
  { kind: 'row', x: 28, z: -12, rot: -Math.PI * 0.42, w: 10, d: 8.5 },
  { kind: 'shop', x: 18, z: 26, rot: -Math.PI * 0.78, w: 9.6, d: 8.2, roof: 0xb84c36 },
  { kind: 'shop', x: -25, z: -10, rot: Math.PI * 0.45, w: 9.8, d: 8.4 },
  { kind: 'row', x: -34, z: 16, rot: Math.PI * 0.52, w: 9, d: 7.8, roof: 0xb84c36 },
  { kind: 'inn', x: -18, z: 26, rot: Math.PI * 0.8, w: 11.2, d: 9.2, roof: 0xb84c36 }, // 暖石餐館
  { kind: 'cottage', x: -42, z: -6, rot: Math.PI * 0.48, w: 8.6, d: 7.6 }
];

// The third windmill, the only one inside the walls and the largest of the twelve. It stands clear of the brake lever (danac-quests.js).
export const MILL_THREE = [-26, -40.5];
/** All twelve: [x, z, isNo3]. The quests and repairs find a mill by its index: 1 is the third mill, the others stand outside the walls. */
export const MILLS = [VILLAGE.mills[0], [...MILL_THREE, true], ...VILLAGE.mills.slice(1)];

// Kept free: people, quest objects, the forge, Andy's workshop.
const KEEP = [
  [-19.5, -25.5, 5], [-15.5, 21, 4], [-13.2, 20.5, 4], [23, -21.5, 7], [-24.2, -33.2, 4], [-20, -37, 9]
];

// Town wall beyond the gatehouse (which brings its own from x -40 to 40).
export const WALLS = [
  { a: [40, 32], b: [134, 32] },
  { a: [134, 32], b: [134, -77.4] }, // the north-east gate stands between these two (danac-town.js)
  { a: [134, -88.6], b: [134, -90] },
  { a: [-40, 32], b: [-75.8, 32] },
  { a: [-74, 32], b: [-74, 9.6] }, // the west gate stands between these two
  { a: [-74, -1.6], b: [-74, -90] }
];

// Things that stand in the streets. rot: 0 looks to +z.
export const PROPS = [
  { kind: 'stall', x: 40, z: -23.1, rot: Math.PI, cloth: 0xb88636 },
  { kind: 'stall', x: 57, z: -23.1, rot: Math.PI, cloth: 0x2d5e7a },
  { kind: 'stall', x: 78.5, z: -23.1, rot: Math.PI, cloth: 0x9b3632 },
  { kind: 'stall', x: 98, z: -23.1, rot: Math.PI, cloth: 0x4d6b4a },
  { kind: 'cart', x: 44, z: -33.6, rot: 1.45 },
  { kind: 'cart', x: 73, z: -33.4, rot: 1.7 },
  { kind: 'cart', x: 121, z: -33.6, rot: 1.5 },
  { kind: 'cart', x: -44, z: -33.4, rot: 1.62 },
  { kind: 'well', x: 57, z: -10, rot: 0 }
];
const SIZE = { stall: [3.6, 1.5, 1.1], cart: [1.7, 3, 1.2], well: [2.4, 2.4, 1] }; // w, d, height that stops the camera

function dice(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function frame({ a, b }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { length, ux: (b[0] - a[0]) / length, uz: (b[1] - a[1]) / length };
}

// Local x, z of a point as seen from a box with centre x, z turned by rot (as rotation.y in Three.js).
export function toLocal(box, x, z) {
  const c = Math.cos(box.rot), s = Math.sin(box.rot), dx = x - box.x, dz = z - box.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** Is a point (with a margin) inside one of the boxes or circles? */
export const solidIn = (boxes, circles) => (x, z, pad = 0) =>
  circles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + pad)
  || boxes.some((b) => { const far = (b.w + b.d) / 2 + 2 * pad; if (Math.abs(b.x - x) > far || Math.abs(b.z - z) > far) return false; const [lx, lz] = toLocal(b, x, z); return Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad; });

function corners(b, pad = 0) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), w = b.w / 2 + pad, d = b.d / 2 + pad;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [b.x + x * c + z * s, b.z - x * s + z * c]);
}

// Two turned rectangles overlap if no side separates them.
export function overlap(p, q, pad = 0) {
  const A = corners(p, pad), B = corners(q);
  for (const box of [p, q]) {
    for (const angle of [box.rot, box.rot + Math.PI / 2]) {
      const nx = Math.cos(angle), nz = -Math.sin(angle);
      const range = (k) => k.map(([x, z]) => x * nx + z * nz);
      const [a, b] = [range(A), range(B)];
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false;
    }
  }
  return true;
}

const asBox = (s) => {
  const f = frame(s);
  return { x: (s.a[0] + s.b[0]) / 2, z: (s.a[1] + s.b[1]) / 2, rot: Math.atan2(-f.uz, f.ux), w: f.length, d: s.w };
};

export function planCity() {
  const paving = STREETS.map(asBox);
  const walls = WALLS.map((s) => asBox({ ...s, w: 3.6 }));
  const rounds = [[0, 0, 30.5], ...KEEP, [...MILL_THREE, 7.2]];
  // The sails turn in front of the tower and come down to 10 m: no roof may stand there.
  const sails = [{ x: MILL_THREE[0], z: MILL_THREE[1] + 6.2, rot: 0, w: 31, d: 3 }];
  const fixed = FIXED.map((h, i) => ({ ...h, seed: 590 + i }));
  const houses = [], props = PROPS.map((q) => ({ ...q, w: SIZE[q.kind][0], d: SIZE[q.kind][1], top: SIZE[q.kind][2] }));

  const free = (b) => {
    if (paving.some((s) => overlap(s, b)) || walls.some((s) => overlap(s, b)) || sails.some((s) => overlap(s, b))) return false;
    if (fixed.some((h) => overlap(h, b, 0.5)) || houses.some((h) => overlap(h, b, 0.12))) return false;
    if (props.some((q) => overlap(q, b, 0.7))) return false;
    return rounds.every(([x, z, r]) => {
      const [lx, lz] = toLocal(b, x, z);
      return Math.hypot(Math.max(Math.abs(lx) - b.w / 2, 0), Math.max(Math.abs(lz) - b.d / 2, 0)) > r;
    });
  };

  ROWS.forEach((row, index) => {
    const street = STREETS.find((s) => s.id === row.street), f = frame(street), roll = dice(5900 + index * 17);
    const within = ([low, high]) => low + (high - low) * roll();
    let at = row.from, n = Math.floor(roll() * row.kinds.length);
    while (at < row.to) {
      const kind = row.kinds[n % row.kinds.length], w = within(KINDS[kind].w), d = within(KINDS[kind].d);
      const out = street.w / 2 + d / 2 + 0.35 + 0.5 * roll(), mid = at + w / 2;
      const house = {
        kind, w, d, seed: Math.floor(roll() * 1e9),
        x: street.a[0] + f.ux * mid - f.uz * out * row.side,
        z: street.a[1] + f.uz * mid + f.ux * out * row.side,
        // the front is local +z and looks at the street
        rot: Math.atan2(f.uz * row.side, -f.ux * row.side)
      };
      if (at + w <= row.to && free(house)) {
        houses.push(house);
        at += w + (roll() < 0.22 ? 2.6 + 2 * roll() : 0.25);
        n++;
      } else at += 1;
    }
  });

  // A lamp every 17 m, on alternating sides, where nothing stands.
  const lamps = [];
  for (const s of STREETS.slice(4)) {
    const f = frame(s);
    for (let at = 5, k = 0; at < f.length - 2; at += 17, k++) {
      const side = k % 2 ? 1 : -1, out = s.w / 2 - 0.35;
      const lamp = { x: s.a[0] + f.ux * at - f.uz * out * side, z: s.a[1] + f.uz * at + f.ux * out * side, rot: Math.atan2(f.uz * side, -f.ux * side) - Math.PI / 2 };
      const crossing = paving.some((p) => p !== paving[STREETS.indexOf(s)] && Math.abs(toLocal(p, lamp.x, lamp.z)[0]) < p.w / 2 && Math.abs(toLocal(p, lamp.x, lamp.z)[1]) < p.d / 2 + 0.3);
      if (!crossing && Math.hypot(lamp.x, lamp.z) > 31) lamps.push(lamp);
    }
  }

  const inside = (b, x, z, pad) => {
    const [lx, lz] = toLocal(b, x, z);
    return Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad;
  };
  return {
    houses, fixed, props, lamps, paving, walls,
    onPaving: (x, z) => paving.some((s) => inside(s, x, z, 0)),
    /** True where no grass or tree belongs. */
    covered: (x, z, pad = 0.2) => Math.hypot(x, z) < 30.6 + pad || [...paving, ...walls, ...houses, ...fixed, ...props].some((b) => inside(b, x, z, pad))
  };
}
