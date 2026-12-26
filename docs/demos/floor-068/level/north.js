// The far bank: the bridge, the forecourt and the outside of the cathedral · MIT · AI-assisted · @5000user5000
import { buttress, pinnacle, tower, spire, lampPost, wallLamp, candles, brazier, pedestal, banner, run, tone, seeded, TAU, sin, cos, PI, mix } from './shapes.js';

import { ascent } from './nave.js';

// The bridge has a fixed half on each bank and one leaf between them, hinged on the far side.
export const span = { half: 4.5, south: -26, gap: -48, hinge: -68, north: -90 };
export const statues = [-30.5, -37, -43.5, -72.5, -79, -85.5].flatMap((z, i) => [-1, 1].map((s, k) => ({ id: i * 2 + k, x: s * 3.75, z, yaw: -s * PI / 2 })));

export function north(b) {
  b.in('north', bridge);
  b.in('north', forecourt);
  b.in('north', front);
  b.in('north', body);
}

function bridge(b) {
  b.zone('bridge', { name: ['年祭橋', 'Bridge of the Yearly Rite'], r: [-6, -90, 6, -26], y: [-2, 9] });
  const { half: w, south, gap, hinge, north: end } = span;
  for (const [z0, z1] of [[gap, south], [end, hinge]]) {
    b.floor([-w, z0, w, z1], 0, 'flag', { c: tone.lime, t: 1.1, side: 'ashlar', wet: 0.6 });
    b.box([0, 0.005, (z0 + z1) / 2], [1.1, 0.02, z1 - z0 - 0.4], 'cobble', { c: tone.ash, bevel: 0 });
    for (const s of [-1, 1]) {
      for (const [k, dir] of [[0.28, 1], [-0.02, 1]]) b.band(s > 0 ? [s * w, z1] : [s * w, z0], s > 0 ? [s * w, z0] : [s * w, z1], k - 0.75, 'cornice', 'ashlar', { t: 0.02, c: tone.lime, sides: [dir], size: 0.9 });
      const posts = statues.filter(k => Math.sign(k.x) === s && k.z > z0 && k.z < z1).map(k => k.z).sort((a, e) => e - a);
      let from = z1;
      for (const z of [...posts, z0 - 0.9]) { const to = Math.max(z0, z + 0.9); if (from - to > 0.4) b.rail([s * (w - 0.25), 0, from], [s * (w - 0.25), 0, to], 'gothic', { c: tone.lime, h: 1.1 }); from = z - 0.9; }
    }
  }
  for (const { id, x, z } of statues) {
    pedestal(b, x, 0, z, 0.74, 1.05, { c: tone.lime });
    // Only the sentry that still moves has a bare plinth (statue:9 in lairs.js).
    if (id !== 9) b.heap(x - Math.sign(x) * 0.12, 1.04, z, 0.59, 0.21, 0.69, 'ash', { on: 'ashlar', rough: 0.18 });
  }
  // Piers go down into the fog. Each carries a pointed arch.
  for (const [a, c] of [[-26, -37], [-37, -48], [-68, -79], [-79, -90]]) for (const s of [-1, 1]) b.wall([s * (w - 0.5), s > 0 ? a : c], [s * (w - 0.5), s > 0 ? c : a], -16, 15.2, 'ashlar', { t: 0.9, c: tone.ash, solid: false, holes: [{ at: 5.5, w: 8.6, h: 14, sill: 0, rise: 8.4, shut: true, frame: 'front', frameW: 0.5 }] });
  for (const z of [-37, -48, -68, -79]) {
    b.box([0, -60, z], [w * 2 + 0.6, 46, 2.6], 'ashlar', { c: tone.ash, taper: 0.86 }); b.box([0, -14.6, z], [w * 2 + 1.4, 0.8, 3.2], 'ashlar', { c: tone.lime });
    for (const s of [-1, 1]) { b.turn([s * (w + 0.55), -14, z], [[0.1, -2.6], [0.9, -0.4], [1, 0], [0.86, 0.3], [0.86, 13], [1.05, 13.4], [1.05, 13.8], [0.2, 16]], 'ashlar', { c: tone.lime, sides: 8, flat: true }); }
  }
  // The gap: broken masonry on our side, the great hinge on theirs.
  for (const s of [-1, 1]) {
    b.turn([s * 5.6, -0.7, hinge + 0.2], [[1.5, -0.8], [1.5, 0.8]], 'metal', { c: 0x5b5148, sides: 20, roll: PI / 2 });
    tower(b, s * 7.6, hinge - 3.2, -3, 1.7, 21, { stages: 4, c: tone.lime, spire: 8, lit: i => i === 3 });
    lampPost(b, s * 3.4, 0, gap + 1.2, { h: 3 }); lampPost(b, s * 3.4, 0, hinge - 1.2, { h: 3 });
  }
  for (const s of [-1, 1]) for (const z of [south + 0.3, end - 0.3]) b.rail([s * (w - 0.1), 0, z], [s * (w + 1.4), 0, z], 'gothic', { c: tone.lime, h: 1.1 });
  b.site('gapSouth', 0, 0, gap + 1.4);
  for (const z of [-33.7, -40.2, -47]) candles(b, 2.7, 0.01, z, 7, 0.4, z * -7, { k: 0.8 });
  for (const z of [-76, -82.5]) for (const s of [-1, 1]) lampPost(b, s * 3.9, 0, z, { h: 3.2 });
}

function forecourt(b) {
  b.zone('court', { name: ['聖堂前庭', 'Cathedral Forecourt'], r: [-32, -108, 33, -90], y: [-1, 14] });
  b.floor([-32, -108, 32, -90], 0, 'flag', { c: tone.lime, t: 1.2, wet: 0.7 });
  for (const s of [-1, 1]) {
    b.rail([s * 4.6, 0, -90.3], [s * 32, 0, -90.3], 'gothic', { c: tone.lime, h: 1.15 }); b.rail([s * 22.6, 0, -107.8], [s * 32, 0, -107.8], 'gothic', { c: tone.lime, h: 1.15 });
    if (s < 0) b.rail([-31.8, 0, -90.3], [-31.8, 0, -107.8], 'gothic', { c: tone.lime, h: 1.15 }); else { b.rail([31.8, 0, -90.3], [31.8, 0, -96], 'gothic', { c: tone.lime, h: 1.15 }); b.rail([31.8, 0, -103], [31.8, 0, -107.8], 'gothic', { c: tone.lime, h: 1.15 }); for (const z of [-96.1, -102.9]) b.rail([31.8, 0, z], [33, 0, z], 'gothic', { c: tone.lime, h: 1.15 }); }
    b.box([s * 9.4, 0.006, -98.6], [1.1, 0.03, 17], 'cobble', { c: tone.ash, bevel: 0 });
    for (const x of [10, 18.5, 27]) lampPost(b, s * x, 0, -92.2);
    pedestal(b, s * 6.6, 0, -101.6, 1.1, 1.7, { c: tone.bone }); b.prop('hero_statue', [s * 6.6, 1.7, -101.6], -s * 0.3, 0.92, { solid: 1.1 }); b.lamp('lantern', [s * 6.1, 6, -100.6], { bare: true, k: 1.5 });
    for (const [x, z] of [[24, -104.5], [14, -95.4]]) { b.box([s * x, 0, z], [3.4, 0.5, 2.2], 'ashlar', { c: tone.lime, solid: true }); b.heap(s * x, 0.42, z, 1.5, 0.25, 0.9, 'ash'); b.tree(s * x, 0.4, z, 5.6, 11 + x + s, { c: 0x7d726c }); }
    brazier(b, s * 4.1, 0, -106.3, { size: 1.15 });
    b.heap(s * 29.6, -0.03, -96, 2, 0.5, 5, 'ash');
  }
  b.site('fireCourt', 0, 0, -97.4);
  b.ring(0, -97.4, 0, 1.9, 0.12, 'ashlar', { c: tone.bone, t: 0.3 });
  // The steps up to the doors.
  for (let i = 0; i < 3; i++) b.box([0, 0, -106.2 - i * 0.5], [13 - i * 1, 0.16 * (i + 1), 3.6], 'ashlar', { c: tone.bone, bevel: 0.03 });
  b.stand(0, -106.4, 6, 1.6, PI, 0, 0.48, 0.3); b.stand(0, -108.7, 5, 0.9, 0, 0.48, 0.48, 0.5);
  // The sill runs in under the doors as far as the marble, and a step goes down to it.
  b.box([0, 0, -109.29], [5.6, 0.48, 0.62], 'ashlar', { c: tone.bone, bevel: 0 }); b.box([0, 0, -109.8], [5.6, 0.24, 0.4], 'ashlar', { c: tone.bone, bevel: 0.03 }); b.stand(0, -109.8, 2.8, 0.2, 0, 0.24, 0.24, 0.24);
}

function front(b) {
  const z = -108.6, c = tone.bone, m = 'ashlar';
  // Middle of the west front: portal, gallery, rose, gable.
  b.wall([-11, z], [11, z], 0, 12, m, { t: 1.8, c, holes: [{ at: 11, w: 5.4, h: 8.6, sill: 0, rise: 5, frame: false }], plinth: 1.6, caps: false });
  for (let i = 0; i < 5; i++) b.arch([-2.95 - i * 0.42, z + 0.95 + i * 0.3], [2.95 + i * 0.42, z + 0.95 + i * 0.3], 3.7, 5.3 + i * 0.44, m, { c, w: 0.36, d: 0.44 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (2.95 + i * 0.42), zz = z + 0.95 + i * 0.3; b.turn([x, 0, zz], [[0.26, 0], [0.26, 0.5], [0.2, 0.62], [0.14, 0.7], [0.14, 3.2], [0.2, 3.4], [0.26, 3.7]], m, { c, sides: 10 }); }
  b.wall([-5.6, z + 2.35], [5.6, z + 2.35], 8.4, 3.6, m, { t: 0.4, c, solid: false, top: [[0, 0.2], [5.6, 3.5], [11.2, 0.2]], holes: [{ at: 5.6, w: 1.1, h: 1.1, sill: 1, rise: 0.55, shut: true, glass: { c: 0x4b7fd0, glow: 0.9, plain: true } }] });
  for (const s of [-1, 1]) pinnacle(b, s * 5.7, 8.2, z + 2.3, 0.34, 5, { c });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { b.wall([s * 8 - 1.2 + i * 0.001, z + 0.98], [s * 8 + 1.2, z + 0.98], 1.6, 8, m, { t: 0.2, c, solid: false, holes: i ? [] : [{ at: 1.2, w: 1.5, h: 6.4, sill: 0.5, rise: 1.5, shut: true }] }); if (i) break; }
  // The kings' gallery.
  b.wall([-11, z], [11, z], 12, 5, m, { t: 1.6, c, solid: false, caps: false, holes: Array.from({ length: 11 }, (_, i) => ({ at: 1 + i * 2, w: 1.3, h: 3.6, sill: 0.6, rise: 1.2, glass: { c: i % 2 ? 0xffb760 : 0x5d86cc, glow: 0.7, style: 2, plain: true }, frame: 'front' })) });
  b.band([-11, z], [11, z], 12, 'cornice', m, { t: 1.8, c, sides: [1], size: 1.2 }); b.band([-11, z], [11, z], 17, 'cornice', m, { t: 1.8, c, sides: [1], size: 1.2 });
  for (let i = 0; i < 12; i++) b.trim(() => b.turn([-11 + i * 2, 12.2, z + 1], [[0.16, 0], [0.1, 0.3], [0.1, 3.4], [0.2, 3.7]], m, { c, sides: 8 }));
  // The rose is also the face of the clock.
  b.wall([-11, z], [11, z], 17, 15, m, { t: 1.6, c, solid: false, caps: false, holes: [] });
  b.custom('rose', { at: [0, 24.3, z + 1], r: 6.2, yaw: 0, c, m });
  b.lamp('blue', [0, 24, z + 4.4], { bare: true, power: 60, reach: 30, color: 0x5f93ff });
  b.wall([-11, z], [11, z], 32, 15, m, { t: 1.4, c, solid: false, caps: false, top: [[0, 1], [11, 15], [22, 1]], holes: [[6.2, 1.1, 3.4], [8.6, 1.2, 5], [11, 1.4, 7], [13.4, 1.2, 5], [15.8, 1.1, 3.4]].map(([at, w, h]) => ({ at, w, h, sill: 1.4, rise: w, glass: { c: 0xffb760, glow: 0.8, style: 2, plain: true }, frame: 'front' })) });
  b.band([-11, z], [11, z], 32, 'cornice', m, { t: 1.8, c, sides: [1], size: 1.4 });
  for (const s of [-1, 1]) for (let i = 1; i < 8; i++) { const t = i / 8; pinnacle(b, s * 11 * (1 - t), 33 + 14 * t, z, 0.2, 1.7, { c }); }
  pinnacle(b, 0, 46.8, z, 0.5, 6, { c });
  for (const s of [-1, 1]) {
    // Flanking towers.
    tower(b, s * 16.5, z - 4.6, 0, 5.5, 45, { stages: 4, c, light: 0.42, low: true, lit: i => i > 0, glow: 0xffb660, spire: 23, crown: true });
    for (const e of [-1, 1]) buttress(b, s * 16.5 + e * 5.5, 0, z + 0.9, 0, 36, { w: 1.7, d: 2.4, steps: 4, c, pin: 6 });
    banner(b, s * 11.2, 11.4, z + 1.2, 0, 1.7, 7.6, tone.indigo, { crest: 2, out: 1.4 });
    b.lamp('window', [s * 16.5, 18, z + 3.6], { bare: true, power: 16, reach: 14 }); b.lamp('window', [s * 16.5, 29, z + 3.6], { bare: true, power: 14, reach: 14 });
    wallLamp(b, s * 11, 4.4, z + 3.5, 0);
  }
}

// The long body of the cathedral and the clock tower that rises through its roof.
function body(b) {
  const m = 'ashlar', c = tone.lime, z0 = -186, z1 = -114;
  for (const s of [-1, 1]) {
    const aisle = s * 22, nave = s * 13.6, n = 9, bay = (z1 - z0) / n;
    const line = x => s > 0 ? [[x, z1], [x, z0]] : [[x, z0], [x, z1]];
    b.wall(...line(aisle), 0, 13, m, { t: 1, c, plinth: 1.4, cornice: 1.2, holes: Array.from({ length: n }, (_, i) => ({ at: bay * (i + 0.5), w: 3, h: 8.4, sill: 2.6, rise: 2.8, glass: { c: 0xffb35c, glow: 0.85, style: 2 }, frame: 'front', lamp: 'out', power: 11 })) });
    b.wall(...line(nave), 17, 14, m, { t: 1, c, cornice: 1.3, solid: false, holes: Array.from({ length: n }, (_, i) => ({ at: bay * (i + 0.5), w: 3.6, h: 9.6, sill: 2.4, rise: 3.4, glass: { c: 0xffbd70, glow: 1, style: 2 }, frame: 'front' })) });
    b.block(nave, 17, (z0 + z1) / 2, 1, 31, z1 - z0); b.part('lean', { p: [aisle + s * 0.8, 13, z0], q: [nave, 18.6, z0], z1, m: 'slate' }); b.stand(s * 18.2, (z0 + z1) / 2, (z1 - z0) / 2, 4.6, -s * PI / 2, 13, 18.6, 0.3, { roof: true });
    for (let i = 0; i <= n; i++) {
      const z = z0 + bay * i;
      buttress(b, aisle, 0, z, s * PI / 2, 22, { w: 1.5, d: 2.6, steps: 3, c, pin: 6.5, cut: s > 0 && Math.abs(z + 162) < 0.1 ? 19.4 : undefined, firm: s > 0 && z < -174 ? 2 : 1 }); // Firm further south, the ledge outside the leads would have no way off.
      flyer(b, aisle + s * 0.6, 19.5, nave, 27.6, z, c);
    }
    b.rail(s > 0 ? [15.6, 31.2, z0] : [nave, 31.2, z0], s > 0 ? [15.6, 31.2, z1 + 2] : [nave, 31.2, z1], 'gothic', { c, solid: s > 0, h: 1.15 });
  }
  b.roof([-13.6, z0, 13.6, -130.8], 31, 13, 'slate', { along: 'z', eave: 0.6, c: 0xc3c9d6, wall: m, wallC: c }); b.roof([-13.6, -113.2, 13.6, z1 + 3], 31, 13, 'slate', { along: 'z', eave: 0.6, c: 0xc3c9d6 });
  b.part('lean', { p: [-14.2, 30.6, -130.8], q: [-8.4, 36.4, -130.8], z1: -113.2, m: 'slate' }); b.part('lean', { p: [14.2, 30.6, -130.8], q: [8.4, 36.4, -130.8], z1: -127.8, m: 'slate' }); b.part('lean', { p: [14.2, 30.6, -124], q: [8.4, 36.4, -124], z1: -113.2, m: 'slate' });
  b.wall([14, z0], [-14, z0], 0, 32, m, { t: 1.2, c, holes: [{ at: 14 - ascent.x, w: ascent.w, h: ascent.h, rise: ascent.rise, shut: true, frame: false }] });
  // The clockworks: an octagon-crowned tower over the front hall, and the spire that reaches the hand of the great dial.
  const cz = -122, r = 8.6;
  for (const side of 'nsew') {
    const [p, q] = run([-r, cz - r, r, cz + r], side, 0.4);
    b.wall(p, q, 34, 16, m, { t: 0.9, c, solid: false, cornice: 1.5, holes: [{ at: r, w: 7.6, h: 11.6, sill: 1.8, rise: 6, glass: { c: 0xffa848, glow: 1.25, style: 3 }, frame: 'front', frameW: 0.5, lamp: 'out', power: 34 }] });
    if (side === 'n') { b.rail([r, 50.4, cz - r], [1.5, 50.4, cz - r], 'gothic', { solid: false, c, h: 1.2 }); b.rail([-1.5, 50.4, cz - r], [-r, 50.4, cz - r], 'gothic', { solid: false, c, h: 1.2 }); } else b.rail([p[0], 50.4, p[1]], [q[0], 50.4, q[1]], 'gothic', { solid: false, c, h: 1.2 });
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { b.box([sx * r, 31, cz + sz * r], [2.2, 21, 2.2], m, { c, bevel: 0.14 }); pinnacle(b, sx * r, 52, cz + sz * r, 1, 11, { c }); }
  spire(b, 0, 50.4, cz, 6.4, 35, { c: 0xbfc6d4 });
  for (let i = 0; i < 4; i++) { const a = i * PI / 2; b.wall(...(() => { const x = sin(a) * 5.7, zz = cz + cos(a) * 5.7, tx = cos(a) * 1.5, tz = -sin(a) * 1.5; return [[x - tx, zz - tz], [x + tx, zz + tz]]; })(), 51, 6.4, m, { t: 0.7, c, solid: false, top: [[0, 4], [1.5, 6.4], [3, 4]], holes: [{ at: 1.5, w: 1.3, h: 3.6, sill: 0.7, rise: 1.2, glass: { c: 0xffa848, glow: 1.4, style: 3, plain: true }, frame: 'front' }] }); }
}
function flyer(b, x0, y0, x1, y1, z, c) {
  // A half arch springing from the outer pier to the clerestory.
  const n = 9, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([mix(x0, x1, t), mix(y0 - 3.4, y1 - 1.5, sin(t * PI / 2)), z]); }
  b.part('flyer', { at: [(x0 + x1) / 2, 0, z], pts, top: [[x0, y0], [x1, y1]], w: 0.8, m: 'ashlar', c });
}
