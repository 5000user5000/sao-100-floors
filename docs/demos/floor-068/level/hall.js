// The wardens' hall: every lamp lit, every place laid, and nobody has eaten here for a hundred years · MIT · AI-assisted · @5000user5000
import { form, lanternAt, wallLamp, candles, buttress, pinnacle, banner, gable, spire, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';

export const UP = 6.6, ROOF = 13.2, LEADS = 15.2;
const pale = { m: 'plaster', c: 0xd8cdb8 }, wood = { m: 'plank', c: 0x8a6c52 };

export function hall(b) {
  b.in('north', outside);
  b.in('hall', dining);
  b.in('hall', passages);
  b.in('hall', upstairs);
  b.in('north', terrace);
}
const lit = (at, o = {}) => ({ at, w: 1.6, h: 3.6, sill: 1.3, rise: 1.5, glass: { c: 0xffc074, glow: 1.05, style: 2 }, frame: 'front', frameM: 'ashlar', frameC: tone.bone, lamp: 'out', power: 7, ...o });

// One building: dining hall to the east, a tower of stairs to the north-west.
function outside(b) {
  const m = 'ashlar', c = tone.bone, w = (p, q, y, h, o) => b.wall(p, q, y, h, m, { t: 0.8, c, caps: false, back: pale, ...o });
  // Dining hall and vestibule, x 33–72, z −118 … −97.
  w([33, -97.4], [72, -97.4], 0, 11, { plinth: 1.3, cornice: 1.2, holes: [3.4, ...[11, 16, 21, 26, 31, 36]].map((at, i) => lit(at, i ? { h: 7, w: 2.2, sill: 1.5, rise: 2, power: 16 } : { h: 2.4 })) });
  w([71.6, -97], [71.6, -134], 0, 11, { plinth: 1.3, cornice: 1.2, holes: [[4, 6], [10.5, 9], [17, 6]].map(([at, h]) => lit(at, { h, w: 2.4, sill: 1.6, rise: 2.4, power: 15 })) });
  w([33.4, -134], [33.4, -97], 0, ROOF, { plinth: 1.3, cornice: 1.2, holes: [{ at: 34.5, w: 2.2, h: 3.6, sill: 0, rise: 1.7, frameM: m, frameC: tone.bone }, ...[4, 9.6, 15, 20.4, 26].map(at => lit(at, { h: 2.8, w: 1.3, sill: 1.2 })), ...[4, 14, 19.6, 32.6].map(at => lit(at, { h: 3.4, w: 1.4, sill: UP + 1.2 })), lit(26, { h: 3.75, w: 4.2, sill: UP + 0.3, rise: 1.7, glass: null, power: 20 })] });
  b.swing('bigPane', [33.4, UP + 0.3, -108], () => b.glass([33.4, -110.1], [33.4, -105.9], UP + 0.3, 3.75, 0xffc074, { glow: 1.15, rise: 1.7, style: 2 }), ['hall']);
  // A balcony in front of it, for one man to stand on.
  b.floor([31.2, -110.6, 33.1, -105.4], UP, 'ashlar', { c, t: 0.4 }); for (const z of [-109.8, -108, -106.2]) b.box([32.6, UP - 1.5, z], [0.9, 1.2, 0.5], 'ashlar', { c, taper: 1.5 }); b.rail([31.35, UP, -110.5], [31.35, UP, -105.5], 'gothic', { c, h: 1 }); for (const z of [-110.5, -105.5]) b.rail([31.35, UP, z], [33.1, UP, z], 'gothic', { c, h: 1 });
  w([72, -133.6], [33, -133.6], 0, ROOF, { plinth: 1.3, cornice: 1.2, holes: [[4, 0], [10, 0], [16, 0], [22, 0], [30, 0], [4, 1], [22, 1], [30, 1], [35.4, 1]].map(([at, u]) => lit(at, { h: 3, w: 1.5, sill: 1.2 + u * UP })) });
  for (const x of [41.5, 46.4, 51.4, 56.4, 61.4, 66.4, 71.6]) buttress(b, x, 0, -97, 0, 11, { w: 0.9, d: 1.3, steps: 3, c, pin: 3.4 }); for (const z of [-104.2, -111, -118]) buttress(b, 72, 0, z, PI / 2, 11, { w: 0.9, d: 1.3, steps: 3, c, pin: 3.4 });
  b.roof([41, -118, 72, -97], 11, 8.4, 'slate', { along: 'x', wall: m, wallC: c, c: 0xc6ccda }); b.roof([33, -104, 41.4, -97], 11, 3.6, 'slate', { along: 'z', c: 0xc6ccda, hip: 2 }); b.roof([47, -134, 72, -118], ROOF, 5.4, 'slate', { along: 'x', wall: m, wallC: c, c: 0xc6ccda });
  b.wall([47, -118], [72, -118], 11, ROOF - 11, m, { t: 0.7, c, solid: false });
  for (let i = 0; i < 4; i++) { const x = 45 + i * 7; b.trim(() => pinnacle(b, x, 19.2, -107.5, 0.18, 1.8, { c })); }
  wallLamp(b, 32.9, 3.8, -97.9, -PI / 2, { size: 1, k: 1.3 }); wallLamp(b, 32.9, 3.8, -101.4, -PI / 2, { size: 1, k: 1.3 }); banner(b, 32.9, 8.6, -99.6, -PI / 2, 1.4, 4, tone.indigo, { crest: 2 });
  b.floor([30.6, -103, 33, -96], 0.02, 'ashlar', { c, t: 0.6 });
}

// Two long tables. The food is very good. It has been painted on.
function dining(b) {
  const [x0, z0, x1, z1] = [41, -118, 71.2, -97.8];
  b.zone('wardens', { name: ['守鐘人宿館', "The Wardens' Hall"], r: [33, -134, 72, -97], y: [-0.5, 13] });
  b.floor([33, -134, 72, -97], 0, 'plank', { c: 0xb08a68, t: 0.8 }); b.box([56.5, 0.004, -107.7], [26, 0.012, 3.2], 'cloth', { c: 0x7a2632, bevel: 0 });
  b.wall([41, -97.4], [41, -118], 0, 12.4, 'plaster', { t: 0.5, c: pale.c, caps: false, holes: [{ at: 4, w: 2.4, h: 3.4, sill: 0, rise: 1.6, frameM: 'ashlar', frameC: tone.bone }, { at: 10.2, w: 14, h: 4.4, sill: UP, flat: true, pass: true, frameM: 'timber', frameC: tone.oak }] });
  b.wall([41, -117.8], [72, -117.8], 0, 11, 'plaster', { t: 0.6, c: pale.c, caps: false, holes: [{ at: 27, w: 1.8, h: 2.8, sill: 0, rise: 1.1, frameM: 'ashlar', frameC: tone.bone }] });
  // Panelling along both long walls. On the north side it stops at the pantry door, which is a way through.
  for (const [z, face, runs] of [[z0 + 0.4, z0 + 0.5, [[41.4, 66.85], [69.15, 71.4]]], [z1 - 0.1, z1 - 0.2, [[41.4, 71.4]]]]) for (const [a, e] of runs) {
    b.box([(a + e) / 2, 0, z], [e - a, 1.25, 0.14], 'plank', { c: wood.c });
    b.trim(() => { for (let i = 0; i < 20; i++) { const l = Math.max(a, 41.4 + i * 1.52), r = Math.min(e + 0.08, 42.6 + i * 1.52); if (r - l > 0.3) b.box([(l + r) / 2, 0.16, face], [r - l, 0.94, 0.06], 'plank', { c: 0x9a7a5c }); } });
  }
  // Hammerbeams.
  for (let i = 0; i < 7; i++) {
    const x = 43.6 + i * 4.3; for (const s of [-1, 1]) { const z = -107.8 + s * 10; b.box([x, 6.4, z - s * 0.1], [0.34, 4.8, 0.4], 'timber', { c: tone.dark }); b.box([x, 10.4, z - s * 1.8], [0.34, 0.4, 4], 'timber', { c: tone.dark }); b.box([x, 7.2, z - s * 0.4], [0.24, 4.4, 0.24], 'timber', { c: tone.dark, tilt: -s * 0.72 }); b.box([x, 10.6, z - s * 3.6], [0.28, 3.8, 0.28], 'timber', { c: tone.dark }); b.box([x, 11, z], [0.3, 13.4, 0.34], 'timber', { c: tone.dark, tilt: -s * 0.893 }); }
    b.box([x, 14.2, -107.8], [0.3, 0.36, 7.4], 'timber', { c: tone.dark });
  }
  gable(b, [71.3, -118], [71.3, -97], 11, 8.6, 'plaster', { c: pale.c }); gable(b, [41.25, -97], [41.25, -118], 11, 8.6, 'plaster', { c: pale.c }); for (const s of [0, 1]) b.wall(s ? [71.6, -98] : [41, -117.5], s ? [41, -98] : [71.6, -117.5], 10.4, 1.2, 'plaster', { t: 0.3, c: pale.c, caps: false, solid: false });
  for (const [z, seed] of [[-103.6, 1], [-112, 2]]) table(b, 45.4, 68.6, z, seed);
  // The fire at the far end has never gone out and has never been fed.
  b.box([70.4, 0, -107.8], [1.8, 0.4, 5.4], 'ashlar', { c: tone.bone, solid: true }); for (const s of [-1, 1]) b.box([70.2, 0.4, -107.8 + s * 2.3], [1.5, 2.6, 0.7], 'ashlar', { c: tone.bone, solid: true }); b.box([70.2, 3, -107.8], [1.9, 0.7, 5.6], 'ashlar', { c: tone.bone }); b.box([70.7, 3.7, -107.8], [1.1, 7, 3.6], 'ashlar', { c: tone.bone, taper: 0.7 });
  b.custom('fire', { at: [70.3, 0.55, -107.8], size: 2 }); b.lamp('hearth', [69, 1.6, -107.8], { bare: true, k: 1.5 }); banner(b, 70, 9.6, -107.8, -PI / 2, 2, 3.4, tone.wine, { crest: 2 });
  for (const x of [49.4, 56.8, 64.2]) chandelier(b, x, 7.4, -107.8, 13.8);
  for (const x of [46.5, 53.8, 61, 68.3]) for (const s of [0, 1]) { wallLamp(b, x, 3.6, s ? z0 + 0.6 : z1 - 0.3, s ? 0 : PI, { size: 0.7, out: 0.4, k: 0.8 }); }
  b.site('feast', 57, 0, -107.8);
}
function table(b, x0, x1, z, seed) {
  const rnd = seeded(seed * 733), y = 0.82, n = 11;
  b.box([(x0 + x1) / 2, y - 0.07, z], [x1 - x0, 0.09, 1.7], 'plank', { c: tone.oak }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box([mix(x0 + 0.6, x1 - 0.6, i / 4), 0, z + s * 0.55], [0.16, y - 0.07, 0.16], 'timber', { c: tone.wood });
  b.block((x0 + x1) / 2, 0, z, x1 - x0, y + 0.3, 1.7); b.cloth([x0, y + 0.03, z + 0.86], [x1, y + 0.03, z + 0.86], 0.34, 0xe8e2d4, { sag: 0.02 }); b.cloth([x1, y + 0.03, z - 0.86], [x0, y + 0.03, z - 0.86], 0.34, 0xe8e2d4, { sag: 0.02 }); b.box([(x0 + x1) / 2, y + 0.02, z], [x1 - x0 + 0.02, 0.012, 1.74], 'cloth', { c: 0xefe9dc, bevel: 0 });
  for (const s of [-1, 1]) form(b, (x0 + x1) / 2, 0, z + s * 1.28, 0, x1 - x0 - 1);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x = mix(x0 + 0.9, x1 - 0.9, i / (n - 1)), pz = z + s * 0.56, food = [0xb5653a, 0x7f8f4a, 0xd4a24f, 0x9a4a3a, 0xcfa07a][Math.floor(rnd() * 5)];
    b.turn([x, y + 0.03, pz], [[0.07, 0], [0.15, 0.02], [0.16, 0.03]], 'plaster', { c: 0xf1ede2, sides: 14 }); b.trim(() => { b.turn([x, y + 0.055, pz], [[0.1, 0], [0, 0.002]], 'plaster', { c: food, sides: 10 }); b.turn([x + 0.03, y + 0.058, pz - 0.02], [[0.05, 0], [0, 0.002]], 'plaster', { c: 0x86a05a, sides: 8 }); for (const u of [-0.21, 0.2]) b.box([x + u, y + 0.032, pz], [0.018, 0.008, 0.19], 'metal', { c: 0xd8d4cc, bevel: 0 }); b.turn([x + 0.24, y + 0.03, pz - s * 0.2], [[0.03, 0], [0.012, 0.03], [0.012, 0.08], [0.036, 0.1], [0.04, 0.17]], 'metal', { c: 0xc79a55, sides: 8 }); });
  }
  for (let i = 0; i < 6; i++) { const x = mix(x0 + 1.8, x1 - 1.8, i / 5); if (i % 2) { b.turn([x, y + 0.03, z], [[0.1, 0], [0.03, 0.05], [0.025, 0.26], [0.05, 0.3]], 'metal', { c: tone.brass, sides: 8 }); for (const u of [-0.16, 0, 0.16]) { b.turn([x + u, y + 0.32, z], [[0.02, 0], [0.018, 0.2]], 'plaster', { c: 0xf0dfc0, sides: 6 }); b.custom('flame', { at: [x + u, y + 0.57, z], size: 0.06 }); } b.box([x, y + 0.3, z], [0.36, 0.02, 0.03], 'metal', { c: tone.brass }); b.lamp('candles', [x, y + 0.8, z], { bare: true, k: 1.1 }); } else { b.turn([x, y + 0.03, z], [[0.2, 0], [0.34, 0.06], [0.36, 0.08]], 'metal', { c: 0xb9a98a, sides: 14 }); b.turn([x, y + 0.08, z], [[0.24, 0], [0.26, 0.06], [0.16, 0.15], [0, 0.17]], 'plaster', { c: [0xa8643a, 0x8a5a34][i % 4 ? 0 : 1], sides: 10 }); } }
}
function chandelier(b, x, y, z, top) {
  b.chain([x, top, z], [x, y + 1.2, z], 0, 0.2);
  for (const [r, h, n] of [[1.7, 0, 16], [1, 0.55, 10]]) { b.turn([x, y + h, z], [[r, -0.05], [r + 0.07, 0], [r, 0.05], [r - 0.07, 0], [r, -0.05]], 'metal', { c: tone.brass, sides: 24 }); for (let i = 0; i < n; i++) { const a = i * TAU / n; b.turn([x + sin(a) * r, y + h + 0.05, z + cos(a) * r], [[0.045, 0], [0.028, 0.02], [0.026, 0.17]], 'plaster', { c: 0xf0dfc0, sides: 6 }); b.custom('flame', { at: [x + sin(a) * r, y + h + 0.29, z + cos(a) * r], size: 0.075 }); } for (let i = 0; i < 4; i++) { const a = i * PI / 2; b.rope([x, y + 1.25, z], [x + sin(a) * r, y + h, z + cos(a) * r], 0, 0.018, 'metal', { n: 1, c: tone.brass }); } }
  b.lamp('chandelier', [x, y - 0.4, z], { bare: true, k: 1.35 });
}

// Where they hung their coats, and the row of armour that stands guard over nothing.
export const armours = [-106.4, -109.4, -112.4, -115.4].flatMap((z, i) => [-1, 1].map((s, k) => ({ id: i * 2 + k, x: 37 + s * 2.4, z, yaw: -s * PI / 2 })));
function passages(b) {
  b.wall([33.6, -104], [41, -104], 0, UP - 0.3, 'plaster', { t: 0.4, c: pale.c, caps: false, holes: [{ at: 3.7, w: 2.6, h: 3.4, sill: 0, rise: 1.6, frameM: 'ashlar', frameC: tone.bone }] });
  b.box([35.6, 1.5, -97.95], [3, 0.1, 0.06], 'timber', { c: tone.oak }); for (let i = 0; i < 6; i++) b.cloth([34.3 + i * 0.5, 1.52, -98.05], [34.7 + i * 0.5, 1.52, -98.05], 1.05, [0x3a4a6a, 0x4a3a3e, 0x3c4a46][i % 3], { sag: 0.05 }); for (let i = 0; i < 6; i++) b.box([34.5 + i * 0.5, 0, -98.2], [0.22, 0.22, 0.3], 'cloth', { c: 0x3a2e28, bevel: 0.06 });
  chandelier(b, 37, 4.7, -100.7, UP - 0.3); form(b, 39.9, 0, -99.4, PI / 2, 1.8);
  // The gallery of armour.
  b.box([37, 0.004, -113], [2.4, 0.012, 17.6], 'cloth', { c: 0x2c3f66, bevel: 0 });
  for (const k of armours) b.box([k.x + Math.sign(k.x - 37) * 0.1, 0, k.z], [1.1, 0.24, 1.1], 'ashlar', { c: tone.bone });
  for (const z of [-108, -111, -114]) for (const s of [-1, 1]) { const x = 37 + s * 3.45; b.box([x - s * 0.05, 1.5, z], [0.08, 2.1, 1.5], 'timber', { c: tone.brass }); b.box([x - s * 0.1, 1.6, z], [0.03, 1.9, 1.3], 'cloth', { c: [0x3a4258, 0x4a3c36, 0x39463e][Math.abs(z) % 3], bevel: 0 }); }
  for (const z of [-107.4, -114.4]) chandelier(b, 37, 4.7, z, UP - 0.3);
  b.wall([41, -122], [33.6, -122], 0, UP - 0.3, 'plaster', { t: 0.4, c: pale.c, caps: false, holes: [{ at: 4, w: 3, h: 3.8, sill: 0, rise: 1.7, frameM: 'ashlar', frameC: tone.bone }] }); b.wall([41, -117.8], [41, -122], 0, UP - 0.3, 'plaster', { t: 0.4, c: pale.c, caps: false });
  // Stair hall: up one flight, and up again.
  b.wall([47, -118], [47, -134], 0, UP, 'plaster', { t: 0.5, c: pale.c, caps: false, holes: [{ at: 4, w: 1.7, h: 2.7, sill: 0, rise: 1.1, frameM: 'ashlar', frameC: tone.bone }] }); b.wall([47, -118], [47, -134], UP, ROOF - UP - 0.3, 'plaster', { t: 0.5, c: pale.c, caps: false, holes: [{ at: 14.1, w: 1.8, h: 2.9, sill: 0, rise: 1.2, frameM: 'ashlar', frameC: tone.bone }] });
  b.ramp([45.06, 0, -122.4], [45.06, UP, -131], 3.34, 'ashlar', { c: tone.bone, solid: 0 }); b.rail([43.3, 0, -122.6], [43.3, UP, -130.8], 'stone', { c: tone.bone, h: 0.95 });
  b.floor([33.8, -133.4, 47, -130.6], UP, 'plank', { c: 0xb08a68, t: 0.3, side: 'timber', cuts: [[43.4, -131, 46.8, -130.6]] }); b.rail([41, UP, -117.9], [41, UP, -121.7], 'stone', { c: tone.bone, h: 0.95 }); b.floor([33.8, -130.6, 38, -122], UP, 'plank', { c: 0xb08a68, t: 0.3, side: 'timber' });
  b.rail([38, UP, -130.6], [38, UP, -122.2], 'stone', { c: tone.bone, h: 0.95 }); b.rail([38, UP, -130.6], [43.2, UP, -130.6], 'stone', { c: tone.bone, h: 0.95 });
  b.ramp([35.18, UP, -131.4], [35.18, ROOF, -122.1], 2.6, 'plank', { c: tone.oak, t: 0.26 }); b.rail([36.5, UP, -131.2], [36.5, ROOF, -122.6], 'timber', { h: 0.95 });
  chandelier(b, 41.4, 8.4, -126.6, ROOF - 0.2); for (const z of [-124, -129]) wallLamp(b, 33.9, 3.4, z, PI / 2, { size: 0.7, out: 0.4 }); b.prop('clocktower', [39.6, 0, -133], 0, 0.34, { solid: 0.7 });
}

// Their own rooms. The big window looks at the bridge, so that they could see who was still kneeling.
function upstairs(b) {
  b.floor([33.8, -122, 41, -97.8], UP, 'plank', { c: 0xb08a68, t: 0.3, side: 'timber' }); b.floor([41, -118, 44.4, -97.8], UP, 'plank', { c: 0xb08a68, t: 0.3, side: 'timber' }); b.rail([44.3, UP, -97.9], [44.3, UP, -117.6], 'stone', { c: tone.bone, h: 0.95 });
  for (const z of [-101, -107.6, -114.6]) b.pier([44, 0, z], UP - 0.3, 0.26, 'ashlar', { c: tone.bone, shafts: 6, cap: 0.7 });
  b.wall([33.6, -121.8], [41, -121.8], UP, ROOF - UP - 0.3, 'plaster', { t: 0.3, c: pale.c, caps: false, holes: [{ at: 3.7, w: 1.8, h: 2.8, sill: 0, rise: 1.1, frameM: 'ashlar', frameC: tone.bone }] }); b.lid([33.8, -122, 41, -97.8], 10.9, 'plank', { c: 0x7d6450, t: 0.2 });
  // Study, x 47–71, z −133 … −118.
  b.floor([47, -133.4, 71.4, -118], UP, 'plank', { c: 0xa8805e, t: 0.3, side: 'timber' }); b.lid([33.8, -133.4, 71.4, -118], ROOF - 0.05, 'plank', { c: 0x7d6450, t: 0.3 }); b.wall([71.4, -118.2], [47, -118.2], UP, 4.4, 'plaster', { t: 0.4, c: pale.c, caps: false });
  study(b);
  for (let i = 0; i < 6; i++) { const x = 49.4 + i * 3.4; if (i && i !== 3) { b.custom('books', { at: [x, UP, -132.7], yaw: 0, w: 3, h: 4, d: 0.5, seed: 640 + i }); b.block(x, UP, -132.7, 3, UP + 4, 0.7); } }
  // Across from the window: everything they ever wrote down about when the morning would come.
  for (const [i, x] of [56.2, 59.5, 62.8].entries()) { b.custom('books', { at: [x, UP, -118.75], yaw: PI, w: 3, h: 3.6, d: 0.5, seed: 650 + i }); b.block(x, UP, -118.75, 3, UP + 3.6, 0.7); } for (const [x, seed] of [[50.4, 1], [69, 2]]) banner(b, x, UP + 4, -118.46, PI, 1.5, 3, seed > 1 ? tone.wine : tone.indigo, { crest: seed });
  b.custom('cog', { at: [53.4, UP + 3, -118.55], r: 0.8, w: 0.12, teeth: 20, face: 'z', c: 0x8f7a58 }); b.custom('cog', { at: [66, UP + 3, -118.55], r: 0.8, w: 0.12, teeth: 20, face: 'z', c: 0x8f7a58 });
  for (const [x, z] of [[53, -121], [66, -121]]) { b.box([x, UP, z], [2, 0.5, 1.1], 'timber', { c: tone.wood, solid: true }); b.box([x, UP + 0.5, z], [1.9, 0.2, 1], 'cloth', { c: 0xb9c0cc, bevel: 0.07 }); }
  chandelier(b, 59, 9.9, -126, ROOF - 0.2); wallLamp(b, 47.4, UP + 2.6, -129, PI / 2, { size: 0.7, out: 0.4 });
  // A telescope pointed at the plaza, and the window behind it.
  b.wall([71.2, -133.4], [71.2, -118], UP, ROOF - UP, 'plaster', { t: 0.3, c: pale.c, caps: false, solid: false }); b.site('bigWindow', 37.2, UP, -109, PI / 2);
  for (const z of [-101.6, -108.4, -115.4]) chandelier(b, 37.2, 9.7, z, 10.9);
}
// The shutters stopped at midnight. Two sets of books, one watch left unfinished.
function study(b) {
  const desk = UP + 0.82, ink = 0x30313e, paper = 0xe6dcc2;
  b.box([59, UP + 0.004, -126], [9, 0.012, 7], 'cloth', { c: 0x35486e, bevel: 0 });
  b.box([60, desk - 0.12, -126], [2.8, 0.12, 1.4], 'plank', { c: tone.oak });
  for (const s of [-1, 1]) {
    b.box([60 + s * 1.12, UP, -126], [0.34, 0.7, 1.2], 'timber', { c: tone.wood, taper: 0.8 });
    b.box([60, desk - 0.28, -126 + s * 0.59], [2.36, 0.16, 0.07], 'timber', { c: tone.wood });
    b.box([59.63 + s * 0.2, desk + 0.03, -125.87], [0.39, 0.046, 0.54], 'plaster', { c: paper });
  }
  b.block(60, UP, -126, 2.8, desk, 1.4);
  b.box([59.63, desk, -125.87], [0.86, 0.03, 0.6], 'cloth', { c: tone.wine });
  b.swing('journalPin', [59.8, desk + 0.08, -125.9], () => {
    b.turn([59.82, desk + 0.117, -126.11], [[0, 0], [0.048, 0], [0.048, 0.06], [0.027, 0.06], [0.027, 0.45], [0, 0.46]], 'metal', { c: tone.brass, tilt: PI / 2, yaw: -0.24 });
  });
  candles(b, 61, desk, -126.2, 5, 0.2, 621, { k: 1.4 });
  b.site('diary', 59.6, UP, -124.6, PI);
  // On the east wall a small copy of the great dial, its two hands together.
  const face = [70.66, UP + 3.32, -126], west = { roll: PI / 2, sides: 36 };
  b.turn(face, [[1.69, -0.4], [1.69, 0.12], [1.59, 0.2], [1.48, 0.18], [1.46, 0.1]], 'metal', { ...west, c: tone.brass });
  b.turn(face, [[1.5, 0.11], [0, 0.11]], 'plank', { ...west, c: ink });
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    b.box([face[0] - 0.15, face[1] + 1.16 * cos(a), face[2] + 1.16 * sin(a)], [0.05, 0.22, i % 3 ? 0.05 : 0.13], 'metal', { c: tone.brass, tilt: a });
  }
  b.swing('studyMinute', face, () => {
    b.box([face[0] - 0.21, face[1], face[2]], [0.06, 1.36, 0.07], 'metal', { c: tone.brass, glow: 0.22 });
  });
  b.box([face[0] - 0.26, face[1], face[2]], [0.06, 0.87, 0.15], 'metal', { c: tone.brass, taper: 0.3, glow: 0.22 });
  b.turn(face, [[0.16, 0.26], [0.12, 0.34], [0, 0.38]], 'metal', { ...west, c: tone.brass });
  for (const s of [-1, 1]) {
    const z = -126 + s * 3.75, c = s === 1 ? tone.wine : tone.indigo;
    banner(b, 70.94, UP + 5.75, z, -PI / 2, 1.95, 4.42, c, { crest: s === 1 ? 1 : 2 });
    b.box([70.22, UP, z], [1.18, 0.94, 4.1], 'plank', { c: tone.wood, solid: true });
    b.box([70.22, UP + 0.94, z], [1.32, 0.09, 4.18], 'timber', { c: tone.oak });
    for (let i = -2; i <= 2; i++) {
      const height = [3, 5, 1, 4, 2][i + 2];
      for (let j = 0; j < height; j++) b.box([70.12, UP + 1.03 + j * 0.091, z + i * 0.58], [0.64, 0.09, 0.45], 'cloth', { c: j % 2 ? ink : c, yaw: sin(i + j) * 0.16, bevel: 0.012 });
    }
    candles(b, 69.97, UP + 1.03, z - s * 1.7, 4, 0.17, 747 + s, { k: 1.3 });
  }
}

function terrace(b) {
  const y = ROOF;
  b.floor([33, -134, 47, -118], y, 'flag', { c: tone.lime, t: 0.4, wet: 0.6, cuts: [[33.9, -130.8, 36.5, -122.2]] }); b.rail([36.6, y, -131], [36.6, y, -122.2], 'iron', { h: 1 }); b.rail([33.9, y, -131], [36.6, y, -131], 'iron', { h: 1 });
  b.rail([33.2, y, -133.8], [47, y, -133.8], 'merlon', { c: tone.bone, h: 1.1 }); b.rail([33.3, y, -133.8], [33.3, y, -121.4], 'merlon', { c: tone.bone, h: 1.1 }); b.rail([33.2, y, -118.2], [47, y, -118.2], 'merlon', { c: tone.bone, h: 1.1 }); b.rail([46.8, y, -118], [46.8, y, -134], 'merlon', { c: tone.bone, h: 1.1 });
  lanternAt(b, 45.8, y + 0.02, -119.2, { size: 1.1 }); lanternAt(b, 38.4, y + 0.02, -132.8, { size: 1.1 }); b.site('terrace', 35.2, y, -118.9); // The one corner the roof of the dining hall leaves open to the plaza.
  // A footbridge to the leads of the cathedral.
  const z = -119.9; b.ramp([33.2, y, z], [24.4, LEADS, z], 2.2, 'plank', { smooth: true, c: tone.oak, t: 0.22, side: 'timber' }); for (const s of [-1, 1]) b.rail([33.2, y, z + s * 1.05], [24.6, LEADS - 0.04, z + s * 1.05], 'timber', { h: 1 });
  for (const x of [30.6, 27.6]) b.box([x, y - 2.2, z], [0.2, 2.4, 2], 'timber', { c: tone.wood });
}
