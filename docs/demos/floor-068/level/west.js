// The west side: the lanes below the plaza, the old well, and the granary that was always empty · MIT · AI-assisted · @5000user5000
import { throat, house, lampPost, lanternAt, wallLamp, candles, brazier, banner, run, drumWall, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';
import { ripple } from './plan.js';

export const well = { x: -54, z: 4.5, top: -6, foot: -18 };
export const YARD = -8;

export function west(b) {
  b.in('old', lanes);
  b.in('old', square);
  b.in('old', yard);
  b.in('old', granary);
}

function lanes(b) {
  b.zone('lanes', { name: ['舊井街', 'Old Well Street'], r: [-69, -5, -34.4, 34], y: [-9, 12] });
  // From the passage, a landing with a shrine; the street drops away to the south.
  b.floor([-41, 0.6, -34.4, 8.2], 0, 'flag', { c: tone.ash, t: 1, wet: 0.8 }); b.ramp([-37.2, 0, 8.2], [-37.2, -3, 14.6], 4.5, 'flag', { c: tone.lime, solid: -4 });
  b.block(-40.3, -3, 11.4, 1.6, 0.9, 6.4); b.box([-40.2, -3, 11.4], [1.6, 3.9, 6.4], 'brick', { c: tone.grey }); b.rail([-39.6, 0, 8.3], [-39.5, 0, 8.3], 'stone', { solid: false });
  b.box([-40.4, 0, 3.4], [0.9, 1, 1.5], 'ashlar', { c: tone.bone, solid: true }); candles(b, -40.3, 1, 3.4, 13, 0.4, 301); b.prop('hero_statue', [-40.6, 1, 3.4], PI / 2, 0.42);
  b.floor([-34.4, 0.5, -33.9, 1.6], 0, 'cobble', { c: 0xb9b6b8, t: 1 }); b.floor([-34.4, 6.4, -33.9, 8.2], 0, 'cobble', { c: 0xb9b6b8, t: 1 }); b.wall([-35.3, 0.6], [-33.9, 0.6], -0.4, 4.4, 'brick', { t: 0.4, c: tone.grey });
  // The street itself, an L between tall fronts.
  b.floor([-41, 14.6, -34.7, 25], -3, 'cobble', { c: 0xb9b6b8, t: 1, wet: 1 }); b.floor([-60, 19.4, -41, 25], -3, 'cobble', { c: 0xb9b6b8, t: 1, wet: 1 });
  b.wall([-34.7, 8], [-34.7, 25.2], -3.4, 3.8, 'brick', { t: 0.6, c: tone.grey });
  house(b, [-45, -16, -35.2, 0.6], 0, { front: 's', faces: 'sw', party: 'e', floors: 4, sunk: 6, seed: 601, lit: 0.12, ground: 4 });
  house(b, [-45, 0.6, -41, 13], 0, { front: 'e', faces: 'ew', party: 'ns', floors: 3, sunk: 6, seed: 602, lit: 0.16, ground: 4, along: 'z', rise: 3, chimney: false });
  house(b, [-55.8, 13, -41, 19.4], -3, { front: 's', faces: 'ns', party: '', floors: 4, sunk: 3, seed: 603, lit: 0.14, ground: 4, along: 'x', rise: 4.4 });
  house(b, [-47, 25, -35, 34.2], -3, { front: 'n', faces: 'ns', party: 'e', floors: 4, sunk: 5, seed: 604, lit: 0.12, ground: 4 }); house(b, [-60, 25, -47, 34.2], -3, { front: 'n', faces: 'ns', floors: 4, sunk: 5, seed: 605, lit: 0.1, ground: 4, dormers: 1 });
  house(b, [-62, 13, -60, 34.2], -3, { front: 'e', faces: 'e', party: 'nsw', floors: 4, sunk: 5, seed: 606, lit: 0.14, ground: 4, along: 'z', rise: 2, roof: false, door: false });
  overpass(b, -50.6, -46.8, 19.4, 25, -3);
  // Lines of washing and lamps between the upper floors.
  const line = (p, q, sag, n, seed) => { const rnd = seeded(seed); b.rope(p, q, sag, 0.015, 'timber', { n: 10, c: 0xa89a84 }); b.trim(() => { for (let i = 1; i < n; i++) { const t = i / n, w = 0.34 + rnd() * 0.3, l = hypot(q[0] - p[0], q[2] - p[2]), dx = (q[0] - p[0]) / l * w, dz = (q[2] - p[2]) / l * w, x = mix(p[0], q[0], t), y = mix(p[1], q[1], t) - 4 * sag * t * (1 - t), z = mix(p[2], q[2], t); if (rnd() < 0.2) continue; b.cloth([x - dx, y, z - dz], [x + dx, y, z + dz], 0.6 + rnd() * 0.8, [0xb0a99c, 0x6f7a8c, 0x8d7067, 0x6e7562, 0x9e9384][Math.floor(rnd() * 5)], { tail: rnd() < 0.5 ? 'torn' : undefined }); } }); };
  line([-41, 2.4, 16.4], [-34.8, 2.2, 17.4], 0.4, 7, 1); line([-44, 2.6, 19.4], [-42.6, 2.8, 25], 0.35, 6, 2); line([-54, 1.8, 19.4], [-55.4, 2.2, 25], 0.35, 6, 3); line([-41, 5.4, 4.2], [-34.8, 5.6, 5.6], 0.4, 7, 4);
  for (const [x, y, z, a] of [[-35.2, 3, 7.4, -PI / 2], [-41.2, -0.2, 15.6, PI / 2], [-45.4, -0.1, 24.9, PI], [-53.4, 0, 19.5, 0], [-60, -0.1, 22.4, PI / 2]]) wallLamp(b, x, y, z, a);
  b.prop('barrel_stack', [-35.8, -3, 23.6], 0.2, 1, { solid: 0.9 }); b.prop('crate_stack', [-40, -3, 24], 0.8, 1, { solid: 0.9 }); b.prop('cart_sacks', [-53.8, -3, 24.0], 1.6, 0.95, { solid: 1 }); b.prop('barrel', [-44, -3, 20.2], 0, 1, { solid: 0.42 });
  for (const [x, y, z, rx, h, rz] of [[-35.6, -3, 16.6, 0.9, 0.7, 2.6], [-59, -3, 24.2, 1.6, 0.6, 1.2], [-48.8, -3, 20, 1.8, 0.4, 0.9], [-35.4, 0, 1.4, 1, 0.5, 0.9]]) b.heap(x, y - 0.03, z, rx, h, rz, 'ash');
  // Steps down to the square, and the back lane that leads round to the granary.
  b.ramp([-57.9, -3, 19.4], [-57.9, -6, 13], 3.6, 'flag', { c: tone.lime, solid: -7 }); b.box([-60, -6, 16.2], [0.7, 4, 6.4], 'brick', { c: tone.grey, solid: true });
  b.floor([-68, 7, -64, 13], -6, 'cobble', { c: 0xb0adb0, t: 1, wet: 1 }); b.ramp([-66, -6, 13], [-66, YARD, 18.2], 4, 'cobble', { c: 0xb0adb0, solid: -9 }); b.floor([-68, 18.2, -64, 34.4], YARD, 'cobble', { c: 0xb0adb0, t: 1, wet: 1 });
  b.wall([-59.7, 13.1], [-64.2, 13.1], -6.2, 5, 'brick', { t: 0.5, c: tone.grey }); b.wall([-64.2, 34.3], [-59.9, 34.3], YARD, 9, 'brick', { t: 0.5, c: tone.grey });
  // One of these doors is not as shut as the rest.
  b.wall([-64, 13], [-64, 34.4], YARD - 0.2, 14, 'brick', { t: 0.5, c: tone.lime, holes: [{ at: 4, w: 1.2, h: 2.4, sill: 0.4, rise: 0.7, shut: true, leaf: { c: 0x584a40 }, frameM: 'ashlar', frameC: tone.bone }, { at: 13.4, w: 1.4, h: 2.5, sill: 0.2, rise: 0.8, frameM: 'ashlar', frameC: tone.bone }, ...[4.6, 9, 17.6].map(at => ({ at, w: 1, h: 1.7, sill: 5.4, glass: { c: 0x31405c, glow: 0.06, plain: true } }))] });
  b.floor([-64, 24.4, -62, 28.4], YARD, 'plank', { c: tone.wood, t: 0.4 }); b.lid([-64, 24.4, -62, 28.4], -4.4, 'plank', { t: 0.2 }); for (const z of [24.5, 28.3]) b.wall(z < 25 ? [-63.8, z] : [-62, z], z < 25 ? [-62, z] : [-63.8, z], YARD, 3.6, 'plaster', { t: 0.2, c: 0x8d857c });
  b.door('ambushDoor', [-64, YARD, 26.4], [1.36, 2.5, 0.12], -PI / 2, { style: 'plank', trap: true, name: ['門', 'Door'] });
  house(b, [-79, 7, -68, 20], -6, { front: 'e', faces: 'es', floors: 4, sunk: 3, seed: 607, lit: 0.12, ground: 4 }); house(b, [-79, 20, -68, 34.4], YARD, { front: 'e', faces: 'e', floors: 4, sunk: 1, seed: 608, lit: 0.1, ground: 4, dormers: 1 });
  wallLamp(b, -68, -2.6, 11.6, PI / 2); wallLamp(b, -64.3, -4.8, 21.4, -PI / 2); wallLamp(b, -68, -4.8, 31.6, PI / 2);
  b.prop('sacks', [-67.2, YARD, 23.4], 0.4, 1, { solid: 0.7 }); b.prop('barrel_rack', [-64.9, YARD, 31.4], -PI / 2, 1, { solid: 0.8 });
}
// Rooms built across the street, with just enough height to walk under.
function overpass(b, x0, x1, z0, z1, y) {
  const mid = (z0 + z1) / 2;
  for (const [x, d] of [[x1, 1], [x0, -1]]) b.wall(d > 0 ? [x - 0.2, z1] : [x + 0.2, z0], d > 0 ? [x - 0.2, z0] : [x + 0.2, z1], y, 8.4, 'brick', { t: 0.5, c: tone.lime, caps: false, holes: [{ at: (z1 - z0) / 2, w: 4.2, h: 3.5, sill: 0, rise: 1.7, frameM: 'ashlar', frameC: tone.bone }, ...[1.6, 4].map((at, i) => ({ at, w: 0.95, h: 1.6, sill: 5, flat: true, glass: { c: i ? 0xffb263 : 0x31405c, glow: i ? 0.9 : 0.05, plain: true }, frame: 'front', frameM: 'timber', frameC: tone.wood, lamp: i ? 'out' : null, power: 3 }))] });
  b.vault([x0 + 0.4, z0, x1 - 0.4, z1], y + 1.9, 1.8, 'brick', { c: tone.grey, rib: 'ashlar', ribC: tone.lime, w: 0.24 }); b.block((x0 + x1) / 2, y + 4, mid, x1 - x0, y + 8.4, z1 - z0);
  b.roof([x0 - 0.1, z0, x1 + 0.1, z1], y + 8.4, 2.2, 'slate', { along: 'z' }); lanternAt(b, (x0 + x1) / 2, y + 2.75, mid, { size: 0.8, k: 0.8 });
}

// The square at the bottom of the lanes. Everybody drew water here until the water started answering.
function square(b) {
  const y = well.top, { x, z } = well;
  b.floor([-64, -4, -45, 13], y, 'cobble', { c: 0xbab7ba, t: 1.2, wet: 1, round: [x, z, 2.1], cuts: null });
  house(b, [-66, -16, -45, -4], y, { front: 's', faces: 's', floors: 4, sunk: 1, seed: 611, lit: 0.16, ground: 4.2, dormers: 2, along: 'x' }); house(b, [-77, -8, -64, 7], y, { front: 'e', faces: 'es', floors: 4, sunk: 1, seed: 612, lit: 0.14, ground: 4.2 });
  b.wall([-64.2, 6.8], [-64.2, 13.2], y, 5.6, 'ashlar', { t: 0.7, c: tone.lime, cornice: 0.8, holes: [{ at: 3.2, w: 3, h: 4, sill: 0, rise: 2.1 }] });
  b.box([-59.9, y, 9.6], [0.01, 0.01, 0.01], 'ashlar');
  // The well: a wide kerb, a broken hoist, rungs going down.
  b.turn([x, y, z], [[3.1, 0], [3.1, 0.2], [2.7, 0.22], [2.7, 0.24]], 'ashlar', { c: tone.lime, sides: 24, flat: true });
  drumWall(b, x, z, 2.02, 12, y + 0.1, 0.8, 'ashlar', { t: 0.42, c: tone.bone }, k => k !== 3); b.turn([x, y + 0.9, z], [[1.74, 0], [1.72, 0.1], [2.34, 0.14], [2.38, 0]].reverse(), 'ashlar', { c: tone.bone, sides: 24, flat: true });
  for (const s of [-1, 1]) { b.box([x, y + 0.9, z + s * 2.05], [0.24, 3, 0.24], 'timber', { c: tone.wood }); b.box([x, y + 3.6, z + s * 1.1], [0.16, 0.18, 2.5], 'timber', { c: tone.wood, tilt: s * -0.42 }); }
  b.box([x, y + 3.86, z], [0.22, 0.22, 4.6], 'timber', { c: tone.wood }); b.roof([x - 1.5, z - 2.3, x + 1.5, z + 2.3], y + 4.1, 1, 'slate', { eave: 0.2 }); b.turn([x, y + 3.1, z - 1.4], [[0.2, 0], [0.2, 2.8]], 'timber', { tilt: PI / 2, c: tone.oak });
  throat(b, [x - 2, z - 2, x + 2, z + 2], y - 1.1, 7);
  b.ladder('well', x + 1.48, z, well.foot, y + 0.12, -PI / 2, { name: ['老井', 'Old Well'] }); b.site('well', x + 3.2, y, z, -PI / 2);
  // The mason who built it has his own stone beside it, no higher than a child.
  b.box([-50.1, y, 6.3], [0.95, 0.16, 0.6], 'ashlar', { c: tone.lime, yaw: -PI / 2 }); b.box([-50.1, y + 0.16, 6.3], [0.72, 0.98, 0.16], 'ashlar', { c: tone.bone, yaw: -PI / 2, bevel: 0.03 }); b.turn([-50.1, y + 0.98, 6.3], [[0.36, 0], [0.36, 0.16], [0, 0.16]], 'ashlar', { c: tone.bone, sides: 20, flat: true, tilt: 0 });
  b.block(-50.1, y, 6.3, 0.6, y + 1.2, 0.95); b.site('stele', -50.1, y, 6.3, -PI / 2); candles(b, -50.5, y + 0.02, 7.1, 4, 0.2, 313);
  // The ladder must stay in view after the street gives way to the underground rooms.
  b.swing('wellRungs', [x + 1.62, well.foot, z], () => {
    // Hang the rope to one side of the drum, clear of the view up the ladder.
    b.rope([x, y + 3.1, z - 0.85], [x, -14, z - 0.85], 0, 0.03, 'timber', { n: 1, c: 0xa89a84 });
    for (let i = 0; i <= 24; i++) b.box([x + 1.62, well.foot + 0.3 + i * 0.5, z], [0.05, 0.05, 0.56], 'metal', { c: 0x5a5a5e });
    for (const s of [-1, 1]) b.box([x + 1.64, well.foot, z + s * 0.3], [0.05, 12.4, 0.05], 'metal', { c: 0x5a5a5e });
  }, ['under']);
  // Everything that stands round it.
  lampPost(b, -47.4, y, 10.4); lampPost(b, -61.8, y, -1.8); wallLamp(b, -49.6, y + 3.6, -4.2, 0); wallLamp(b, -45.2, y + 3.4, 2.4, -PI / 2);
  b.prop('cart_crates', [-48, y, -1.4], 2.4, 1, { solid: 1.1 }); b.prop('barrel_stack', [-61.8, y, 11.4], 0.5, 1, { solid: 0.9 }); b.prop('bench', [-50.2, y, 11.8], PI, 1, { solid: [1.7, 0.6, 0.6] }); b.prop('notice_pillar', [-59.4, y, 8.8], 0.5, 1, { solid: 0.6, high: 2 });
  candles(b, x - 2.9, y + 0.02, z + 2.4, 12, 0.6, 311); candles(b, x + 1.4, y + 0.02, z - 3.1, 9, 0.5, 312); banner(b, -58, y + 7.6, -4, 0, 1.2, 3.4, tone.wine, { crest: 2 }); banner(b, -52, y + 7.6, -4, 0, 1.2, 3.4, tone.indigo, { crest: 1 });
  for (const [hx, hz, rx, h, rz] of [[-46.2, -2.6, 1.2, 0.6, 1.6], [-62.8, 2.6, 1.4, 0.6, 3], [-52, 12.2, 3, 0.4, 0.9]]) b.heap(hx, y - 0.03, hz, rx, h, rz, 'ash');
  // Below: a brick shaft, and the old conduit that runs east under the plaza.
  const f = well.foot;
  b.in('under', () => {
    // Carry the shaft up to the lip so the camera also meets stone while crossing into the conduit.
    drumWall(b, x, z, 2, 12, f + 4.2, y - f - 4.2, 'brick', { t: 0.4, c: 0x8f8d92, back: { m: 'brick', c: 0x8f8d92 } });
    drumWall(b, x, z, 2, 12, f, 4.2, 'brick', { t: 0.4, c: 0x8f8d92 }, k => k > 1 && k < 11);
    // A little of the blue light from the mouth catches the rungs above the amber light at the foot.
    b.lamp('blue', [x, y - 2.4, z], { bare: true, power: 8, reach: 10, color: 0x96b9e7 });
    // It leaves southward, turns once, and runs under the lanes to the chapel. You cannot see the end from the foot of the rungs.
    const brick = { t: 0.5, c: 0x9b979a, caps: false }, ribs = { c: 0x9b979a, rib: 'ashlar', ribC: tone.ash, w: 0.26 };
    b.zone('conduit', { name: ['老井暗渠', 'The Old Conduit'], r: [-57, 2, -24.2, 13], y: [-19, -8.6] });
    b.floor([-56.2, 2.3, -51.8, 8.2], f, 'flag', { c: tone.ash, t: 0.8, flood: 1 }); b.floor([-56.2, 8.2, -24, 12.6], f, 'flag', { c: tone.ash, t: 0.8, flood: 1 });
    b.wall([-56, 12.6], [-56, 5.7], f, 4.5, 'brick', brick);
    // Meet at the outside of both wall faces so looking down the passage never reveals a slit.
    b.wall([-52, 5.7], [-52, 8.4 + brick.t / 2], f, 4.5, 'brick', brick);
    b.wall([-52 - brick.t / 2, 8.4], [-24.4, 8.4], f, 4.5, 'brick', brick);
    b.wall([-24.4, 12.4], [-56.2, 12.4], f, 4.5, 'brick', brick); b.lid([-52.2, 8.2, -24, 12.6], f + 4.7, 'brick', { c: 0x77747c, t: 0.3 }); b.lid([-56.2, 5.9, -51.8, 8.6], f + 4.7, 'brick', { c: 0x77747c, t: 0.3 });
    b.vault([-55.8, 6, -52.2, 8.6], f + 2.5, 1.7, 'brick', ribs); for (let i = 0; i < 7; i++) b.vault([mix(-55.8, -24.4, i / 7), 8.6, mix(-55.8, -24.4, (i + 1) / 7), 12.2], f + 2.5, 1.7, 'brick', ribs);
    for (const [cx, s] of [[-55.4, 1], [-46, 0], [-37.6, 1], [-30, 0]]) { b.box([cx, f, s ? 11.9 : 8.9], [1.2, 0.5, 0.5], 'ashlar', { c: tone.lime, solid: true }); candles(b, cx, f + 0.5, s ? 11.9 : 8.9, 7, 0.4, cx * -3, { k: 1.3 }); }
    wallLamp(b, -52.25, f + 2.5, 7.1, -PI / 2, { size: 0.7, out: 0.4 });
  });
}

// The ash comes up to a man's waist here. Something moves underneath it.
export function yardAt(x, z) {
  const edge = clamp(Math.min(x + 67.4, -42.6 - x, z - 34.8, 59.4 - z) / 3, 0, 1), way = clamp(Math.abs(z - 38 - Math.sin(x * 0.2) * 2) / 3 - 0.3, 0, 1);
  return YARD - 0.02 + edge * (0.12 + ripple(x, z, 5.6) * 0.78 + ripple(x, z, 1.9) * 0.16) * (0.35 + 0.65 * way);
}
function yard(b) {
  b.zone('yard', { name: ['井南糧院', 'Granary Yard'], r: [-68.5, 34.2, -34.6, 60.5], y: [-9, 12] });
  b.dunes([-68, 34.4, -42, 60], yardAt, { step: 1.1, m: 'ash', c: 0xc6c6cc });
  house(b, [-79, 34.4, -68, 62], YARD, { front: 'e', faces: 'e', floors: 4, sunk: 1, seed: 621, lit: 0.1, ground: 4, dormers: 2 }); house(b, [-70, 60, -42, 70], YARD, { front: 'n', faces: 'n', floors: 4, sunk: 1, seed: 622, lit: 0.12, ground: 4, dormers: 3, door: false });
  // Two round bins with ladders nobody climbs any more.
  for (const [x, z] of [[-62.4, 53.6], [-52.6, 54.6]]) {
    b.turn([x, YARD - 0.6, z], [[3.7, 0], [3.7, 0.9], [3.4, 1.1], [3.4, 10.4], [3.8, 10.8], [3.8, 11.2]], 'brick', { sides: 20, flat: true, c: tone.lime, solid: 3.6 }); b.turn([x, YARD + 10.4, z], [[4.1, 0], [2.4, 2.4], [0.3, 5], [0, 6.2]], 'slate', { sides: 20, flat: true, c: 0xd9dde6 });
    for (const h of [2.6, 5.4, 8.2]) b.turn([x, YARD + h, z], [[3.42, -0.09], [3.48, 0], [3.42, 0.09]], 'metal', { sides: 20, c: 0x4b4f58 });
    b.box([x + 1.6, YARD, z - 3.2], [1.3, 1.7, 0.4], 'timber', { c: tone.wood, yaw: PI + 0.46, solid: true });
  }
  // A weighing crane, wagons that never left.
  b.box([-54.6, YARD, 45], [0.5, 6.4, 0.5], 'timber', { c: tone.wood, solid: true }); b.box([-55.6, YARD + 6.1, 45], [6, 0.34, 0.34], 'timber', { c: tone.wood }); b.box([-53.6, YARD + 4.6, 45], [0.22, 2.1, 0.22], 'timber', { c: tone.wood, roll: 0.86 }); b.chain([-58.2, YARD + 6.1, 45], [-58.2, YARD + 2.7, 45], 0, 0.2); b.turn([-58.2, YARD + 2.5, 45], [[1, 0], [1, 0.08], [0.1, 0.12], [0.1, 0.3]], 'metal', { c: 0x5a5148 });
  b.prop('wagon', [-47, YARD + 0.1, 53], 0.8, 1, { solid: [2.4, 2.6, 4] }); b.prop('cart_sacks', [-65, YARD + 0.1, 43], 2.3, 1, { solid: 1.1 }); b.prop('sacks_b', [-49.4, YARD + 0.1, 36.6], 0.4, 1, { solid: 0.7 }); b.prop('crate_stack', [-66.4, YARD, 57.4], 1, 1, { solid: 0.9 });
  for (const [x, z] of [[-60.4, 36.2], [-45.6, 45.6], [-57.6, 58.6]]) lampPost(b, x, YARD, z, { h: 3.4 }); wallLamp(b, -42.3, YARD + 3.6, 40.4, -PI / 2);
  b.site('yard', -60, YARD, 44); for (const [x, z] of [[-52.4, 48.6], [-63.8, 50.4]]) brazier(b, x, yardAt(x, z), z, { k: 1.5 }); b.lamp('blue', [-55, 6, 46], { bare: true, power: 60, reach: 26, color: 0x86aef0 });
}

// The granary: five floors of sacks, and what is in the sacks.
function granary(b) {
  const [x0, z0, x1, z1] = [-42, 34.6, -34.8, 60], back = { m: 'plank', c: 0x8b7c6c }, m = 'brick', c = tone.lime, tall = 18.6;
  b.wall([x0 + 0.3, z0], [x0 + 0.3, z1], YARD, tall, m, { t: 0.6, c, back, plinth: 1.2, cornice: 1, caps: false, holes: [{ at: 5.8, w: 2.6, h: 3.4, sill: 0, rise: 1.5, frameM: 'ashlar', frameC: tone.bone }, ...[2.4, 11, 16.4, 21.8].flatMap(at => [[3.2, 0], [7.6, 1], [12.2, 0]].map(([sill, on]) => ({ at, w: 1.1, h: 1.9, sill: sill + 0.4, rise: 0.6, glass: { c: on && at === 11 ? 0xffb263 : 0x31405c, glow: on && at === 11 ? 0.8 : 0.07, plain: true }, frameM: 'ashlar', frameC: tone.bone })))] });
  b.wall([x1 - 0.3, z1], [x1 - 0.3, z0], YARD, tall, m, { t: 0.6, c, back, caps: false, holes: [] , solid: false });
  b.wall([x0, z1 - 0.3], [x1, z1 - 0.3], YARD, tall, m, { t: 0.6, c, back, caps: false }); b.wall([x1, z0 + 0.3], [x0, z0 + 0.3], YARD, tall, m, { t: 0.6, c, back, caps: false });
  b.block(x1 - 0.3, YARD, 38.6, 0.6, 14.6, 8); b.block(x1 - 0.3, YARD, 52.6, 0.6, 14.6, 14.8); b.block(x1 - 0.3, YARD, 43.9, 0.6, 6, 2.6); b.block(x1 - 0.3, 9.2, 43.9, 0.6, 14.6, 2.6);
  b.roof([x0, z0, x1, z1], YARD + tall, 4.4, 'slate', { along: 'z', wall: m, wallC: c, c: 0xd9dde6 });
  const deck = (y, cuts) => b.floor([x0 + 0.6, z0 + 0.6, x1 - 0.6, z1 - 0.6], y, 'plank', { c: 0xa99a88, t: 0.26, side: 'timber', cuts });
  b.floor([x0, z0, x1, z1], YARD + 0.04, 'plank', { c: 0x9d8f80, t: 0.6 });
  deck(-3.3, [[-37.3, 37.6, -35.4, 45.6]]); deck(1.35, [[-37.3, 47.4, -35.4, 55.8]]); deck(6, [[-39.4, 48.4, -37.5, 56.8]]);
  b.ramp([-36.35, YARD + 0.04, 37.4], [-36.35, -3.3, 46], 1.8, 'plank', { c: tone.oak, t: 0.2 }); b.ramp([-36.35, -3.3, 47.2], [-36.35, 1.35, 56], 1.8, 'plank', { c: tone.oak, t: 0.2 }); b.ramp([-38.45, 1.35, 57], [-38.45, 6, 48.2], 1.8, 'plank', { c: tone.oak, t: 0.2 });
  for (const [x, z, y] of [[-37.4, 37.6, -3.3], [-37.4, 47.4, 1.35]]) { b.rail([x, y, z], [x, y, z + 8.2], 'timber', { h: 0.95 }); b.rail([x, y, z], [x + 1.9, y, z], 'timber', { h: 0.95 }); }
  b.rail([-39.5, 6, 48.6], [-39.5, 6, 56.8], 'timber', { h: 0.95 }); b.rail([-37.4, 6, 48.6], [-37.4, 6, 56.8], 'timber', { h: 0.95 }); b.rail([-39.5, 6, 56.9], [-37.4, 6, 56.9], 'timber', { h: 0.95 });
  for (const y of [YARD, -3.3, 1.35, 6]) for (const z of [41.4, 47.6, 53.8]) { b.box([-40.4 + (y === YARD ? 0.2 : 0), y, z], [0.3, y === 6 ? 4.6 : 4.4, 0.3], 'timber', { c: tone.dark, solid: true }); b.box([-38.4, y + (y === 6 ? 4.3 : 4), z], [6.4, 0.32, 0.3], 'timber', { c: tone.dark }); }
  // Sacks to the ceiling. One has split, and it is ash that has run out.
  const rnd = seeded(68);
  for (const [y, list] of [[YARD, [[-40.8, 50, 3], [-40.6, 55.4, 3], [-37.6, 57.6, 2]]], [-3.3, [[-40.8, 38.4, 3], [-40.6, 50.4, 2], [-38.6, 58, 3]]], [1.35, [[-40.8, 38.6, 3], [-37, 38.4, 2], [-40.8, 44.4, 3], [-40.8, 58, 2]]], [6, [[-40.7, 58, 2], [-36.4, 58, 2]]]]) for (const [x, z, h] of list) for (let k = 0; k < h; k++) for (let i = 0; i < 3 - k * 0.6; i++) for (let j = 0; j < 2; j++) sack(b, x + j * 0.62 - 0.3 + rnd() * 0.08, y + k * 0.36, z + i * 0.86 - 0.8 + k * 0.3 + rnd() * 0.1, rnd());
  for (const [x, y, z] of [[-40.8, YARD, 50], [-40.8, -3.3, 38.4], [-40.8, 1.35, 44.4]]) b.block(x + 0.1, y, z, 1.7, y + 1.1, 2.8);
  b.heap(-38.7, 1.33, 44.6, 1.6, 0.5, 1.2, 'ash', { inside: true }); b.heap(-39.4, YARD + 0.02, 46.6, 1.4, 0.3, 2, 'ash', { inside: true }); b.site('sack', -39.6, 1.35, 44.4, -PI / 2);
  for (const [x, y, z] of [[-40.4, YARD + 2.6, 44.6], [-40.4, -0.9, 47.6], [-40.4, 3.8, 41.4], [-40.4, 8.4, 47.6]]) { b.chain([x + 0.5, y + 1.2, z], [x + 0.5, y + 0.6, z], 0, 0.07); lanternAt(b, x + 0.5, y - 0.1, z, { size: 0.8, k: 2.2 }); }
  // Across the roofs to the terrace, through a door that only opens from this side.
  b.floor([-35, 42.4, -22.6, 45.4], 6, 'plank', { c: tone.oak, t: 0.4 }); for (const [p, q] of [[[-34.8, 42.6], [-23, 42.6]], [[-23, 45.2], [-34.8, 45.2]]]) b.wall(p, q, 6, 3.4, 'plaster', { t: 0.3, c: 0xa8a098 });
  b.lid([-35, 42.4, -22.8, 45.4], 9.6, 'timber', { t: 0.24 }); lanternAt(b, -29, 8.3, 43.9, { size: 0.8 }); b.door('granaryGate', [-22.6, 6, 44], [2.5, 3.4, 0.16], PI / 2, { from: 'w', style: 'iron', name: ['糧院閘門', 'Granary gate'] });
}
function sack(b, x, y, z, k) { b.turn([x, y, z], [[0.12, 0], [0.3, 0.05], [0.34, 0.2], [0.27, 0.34], [0, 0.38]], 'cloth', { c: [0xa7977a, 0x9b8b70, 0xb1a184][Math.floor(k * 3)], sides: 8, yaw: k * 6 }); }
