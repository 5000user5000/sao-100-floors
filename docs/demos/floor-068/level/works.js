// Along the leads, through the clockworks, up to the hour hand and round to the back of the moon · MIT · AI-assisted · @5000user5000
import { extend, tools } from './mason.js';
import { throat, form, rungs, lanternAt, wallLamp, candles, brazier, helixRail, pinnacle, banner, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';
import { bell } from './east.js';
import { dial } from './heavens.js';
import { LEADS } from './hall.js';

export const GUTTER = 31.2, CROWN = 50.4, HAND = 90, MOON = 70;
export const clock = { x: 0, z: -122, half: 8.2 };
export const hoist = { x: 0, z: -132.2 };
// The oil line: a slack rope from the hub of the dial to the hamlet. `at(t)` is a point on it, `dock` where the car waits.
export const cable = { top: [3.6, 98, -55.6], foot: [9.4, 8.2, 36.4], sag: 12, dock: [0.057, 0.975], hang: 2.2,
  at: (t, side = 0) => [mix(3.6, 9.4, t) + side, mix(98, 8.2, t) - 48 * t * (1 - t), mix(-55.6, 36.4, t)] };

export function works(b) {
  b.in('north', leads);
  b.in('works', machine);
  b.in('north', crown);
  b.in('high', hand);
  b.in('high', behind);
}

// The narrow way between the buttresses and the clerestory.
function leads(b) {
  b.zone('leads', { name: ['飛扶壁', 'The Flying Buttresses'], r: [13.4, -186, 34, -112], y: [13, 40] });
  const y = LEADS; b.floor([19.2, -172, 21.5, -118], y, 'plank', { c: tone.oak, t: 0.16, side: 'timber' }); b.floor([21.4, -121.1, 24.5, -118.7], y, 'plank', { c: tone.oak, t: 0.16, side: 'timber' }); for (const z of [-121, -118.8]) b.rail([21.7, y, z], [24.5, y, z], 'timber', { h: 1 }); b.rail([21.6, y, -118.8], [21.6, y, -118.2], 'timber', { h: 1 });
  // Half the end is open: whoever drops onto the leads from the stair above has to come back this way.
  b.rail([20.6, y, -171.8], [21.5, y, -171.8], 'timber', { h: 1 }); b.rail([19.2, y, -118.2], [21.5, y, -118.2], 'timber', { h: 1 });
  // The traveller may cross between the boards and the slates anywhere. The watch keeps to the boards.
  b.block(18.6, y - 1, -146, 0.4, y + 2.4, 60, 0, { foes: true });
  for (let z = -170; z < -118; z += 8) { b.box([20.4, y - 1.1, z + 4], [2.6, 1, 0.24], 'timber', { c: tone.wood }); if (z !== -122) b.rail([21.6, y, z + 7.2], [21.6, y, z + 0.8], 'gothic', { c: tone.lime, h: 0.95 }); }
  b.rail([21.6, y, -122.8], [21.6, y, -121.2], 'gothic', { c: tone.lime, h: 0.95 }); // Up to the footbridge: there was a gap here to step out of.
  for (const z of [-122, -138, -154, -168]) lanternAt(b, 19.5, y + 0.02, z + 1.2, { size: 0.9, k: 1.2 });
  // Rungs up a pier, a flight of steps along the back of an arch, rungs again.
  const fly = -162; b.floor([21.4, fly - 1.6, 23.4, fly + 0.8], 19.7, 'ashlar', { c: tone.lime, t: 0.4 }); b.ladder('pier', 21.24, fly - 1, y, 19.72, -PI / 2, { name: ['扶壁梯', 'Pier rungs'] }); rungs(b, 21.34, fly - 1, y, 19.7, -PI / 2);
  // The pier ends under this landing (`cut` in north.js), so the steps start in the open.
  b.rail([21.4, 19.7, fly - 1.6], [23.4, 19.7, fly - 1.6], 'iron');
  b.rail([23.3, 19.7, fly - 1.6], [23.3, 19.7, fly + 0.7], 'iron'); b.rail([23.3, 19.7, fly + 0.7], [22.3, 19.7, fly + 0.7], 'iron');
  // Meet the upper landing at its edge. Overlapping the last 60 cm made a vertical lip.
  b.ramp([22.2, 19.7, fly], [15.6, 27.2, fly], 1.15, 'ashlar', { c: tone.bone, t: 0.5 }); b.floor([13.9, fly - 1.8, 15.6, fly + 0.7], 27.2, 'ashlar', { c: tone.lime, t: 0.4 }); b.ladder('clerestory', 14.2, fly - 1.3, 27.2, GUTTER + 0.02, PI / 2, { top: [14.75, fly - 0.1], name: ['高窗梯', 'Clerestory rungs'] }); rungs(b, 14.14, fly - 1.3, 27.2, GUTTER, -PI / 2);
  // The gutter under the eaves.
  b.floor([13.7, -185.6, 15.8, -111.4], GUTTER, 'ashlar', { c: tone.lime, t: 0.5, cuts: [[14.1, fly - 1.9, 15.3, fly - 0.7]] }); for (let z = -184; z < -112; z += 4) b.box([14.5, GUTTER - 1.1, z], [2, 0.7, 0.5], 'ashlar', { c: tone.lime, taper: 0.8 });
  b.block(13.3, GUTTER, -156.6, 0.5, GUTTER + 4, 57.6); b.block(13.3, GUTTER, -117.8, 0.5, GUTTER + 4, 13); b.rail([13.7, GUTTER, -185.4], [15.8, GUTTER, -185.4], 'stone', { c: tone.lime }); b.rail([13.7, GUTTER, -111.6], [15.8, GUTTER, -111.6], 'stone', { c: tone.lime });
  for (const z of [-178, -166, -150, -134, -118]) lanternAt(b, 15.2, GUTTER + 1.15, z, { size: 0.8, k: 1.2 });
  // A dormer door into the tower.
  for (const s of [0, 1]) b.wall(s ? [14.4, -127.6] : [8, -124.2], s ? [8, -127.6] : [14.4, -124.2], GUTTER, 4, 'ashlar', { t: 0.4, c: tone.lime, back: { m: 'brick', c: tone.grey } }); b.roof([8, -127.9, 14.8, -123.9], GUTTER + 4, 1.9, 'slate', { along: 'x', wall: 'ashlar', wallC: tone.lime }); b.floor([8, -127.6, 13.8, -124.2], GUTTER, 'flag', { c: tone.ash, t: 0.4 }); lanternAt(b, 14.1, GUTTER + 3, -125.9, { size: 0.8 });
}
// The great clock wants to move. Every few seconds it tries, and something that is missing stops it.
export const cogs = [
  { id: 'main', at: [0, 39.4, -122], r: 4.6, w: 0.5, teeth: 40, face: 'y', c: 0xa58a5a, ratio: 1 }, { id: 'second', at: [-6.1, 39.4, -118.6], r: 1.9, w: 0.42, teeth: 16, face: 'y', c: 0x8a7a66, ratio: -2.5 },
  { id: 'drive', at: [0, 45.6, -127.6], r: 2.6, w: 0.36, teeth: 24, face: 'z', c: 0xb0915c, ratio: 1.7 }, { id: 'crown', at: [3.8, 46.8, -127.6], r: 1.4, w: 0.36, teeth: 13, face: 'z', c: 0x8f7f6a, ratio: -3.1 },
  { id: 'low', at: [2.6, 32.3, -119.4], r: 2.4, w: 0.44, teeth: 22, face: 'y', c: 0x94805a, ratio: -1.9 }, { id: 'west', at: [-7.5, 42.6, -124.6], r: 2.3, w: 0.34, teeth: 20, face: 'x', c: 0xa88c5e, ratio: 2.1 },
];
function machine(b) {
  const { x, z, half: h } = clock, y = GUTTER, m = 'ashlar', c = tone.lime, A = 37.4, B = 43.8;
  b.zone('works', { name: ['大鐘機室', 'The Great Clockworks'], r: [-8.8, -130.8, 14, -113], y: [30.5, 50.2] });
  b.floor([x - h, z - h, x + h, z + h], y, 'plank', { c: 0x9d8f80, t: 0.6, cuts: [[-7.2, -120.6, -3.4, -116.8]] });
  for (const [p, q, holes] of [[[-h, z + h], [h, z + h], []], [[h, z + h], [h, z - h], [{ at: 12.1, w: 2.4, h: 3, sill: 0, rise: 1.3 }]], [[h, z - h], [-h, z - h], []], [[-h, z - h], [-h, z + h], []]]) { b.wall(p, q, y, 5, m, { t: 0.6, c, caps: false, holes, back: { m: 'brick', c: tone.grey } }); }
  for (const s of [-1, 1]) { b.block(x + s * (h + 0.4), y + 5, z, 0.8, CROWN, 2 * h + 1.6); b.block(x, y + 5, z + s * (h + 0.4), 2 * h + 1.6, CROWN, 0.8); }
  // Gantries: west, north, east, each one flight above the last.
  b.ramp([-6.9, y, -114.8], [-6.9, A, -126.2], 1.9, 'plank', { c: tone.oak, t: 0.2 }); b.rail([-5.9, y, -115], [-5.9, A, -126], 'timber', { h: 1 });
  b.floor([-8, -130, 8, -128], A, 'plank', { c: tone.oak, t: 0.2, side: 'timber' }); b.floor([-8, -128, -5.6, -126.2], A, 'plank', { c: tone.oak, t: 0.2, side: 'timber' }); b.rail([-5.6, A, -126.2], [-5.6, A, -128], 'timber', { h: 1 }); b.rail([-5.6, A, -128], [-3, A, -128], 'timber', { h: 1 });
  b.ramp([-4.4, A, -129.1], [6.2, B, -129.1], 1.8, 'plank', { c: tone.oak, t: 0.2 }); b.rail([-4.2, A, -128.1], [6, B, -128.1], 'timber', { h: 1 });
  b.floor([6, -130, 8, -126.4], B, 'plank', { c: tone.oak, t: 0.2, side: 'timber' }); b.rail([6, B, -128.1], [6, B, -126.4], 'timber', { h: 1 }); b.ramp([7.06, B, -126.6], [7.06, CROWN, -115.2], 2.14, 'plank', { c: tone.oak, t: 0.2 }); b.rail([6, B, -126.4], [6, CROWN, -115.4], 'timber', { h: 1 });
  for (const [px, pz] of [[-5.8, -120.4], [-5.8, -116.6], [6, -120.6], [6, -127.4]]) b.box([px, y, pz], [0.26, 18.6, 0.26], 'timber', { c: tone.dark, solid: px > 0 });
  for (const yy of [A - 0.5, B - 0.5, 49.4]) { b.box([0, yy, -122], [16.4, 0.4, 0.4], 'timber', { c: tone.dark }); b.box([0, yy, -122], [0.4, 0.4, 16.4], 'timber', { c: tone.dark }); }
  // Shafts, weights and the bell that strikes the hour, which it has not done yet.
  b.turn([0, y, -122], [[0.9, 0], [0.9, 0.5], [0.34, 0.8], [0.34, 17.6], [0.6, 18]], 'metal', { c: 0x7c7264, sides: 14, solid: 0.9 }); b.turn([-6.1, 37.9, -118.6], [[0.2, 0], [0.2, 11.6]], 'metal', { c: 0x7c7264, sides: 10 }); b.turn([2.6, y, -119.4], [[0.4, 0], [0.24, 0.3], [0.24, 8]], 'metal', { c: 0x7c7264, sides: 10 });
  b.rope([0, 45.6, -127.9], [0, 45.6, -122], 0, 0.16, 'metal', { n: 1, c: 0x7c7264 }); b.rope([-8, 42.6, -124.6], [-2, 42.6, -124.6], 0, 0.14, 'metal', { n: 1, c: 0x7c7264 });
  for (const k of cogs) b.swing('cog_' + k.id, k.at, () => b.custom('cog', k));
  b.block(2.6, 32, -119.4, 4.4, 32.8, 4.4); b.swing('hourBell', [3.9, 49.2, -118.2], () => bell(b, 3.9, 45.4, -118.2, 1.9));
  b.box([0.4, y, -115.3], [2.6, 1.05, 0.9], 'metal', { c: 0x6d655a, solid: true, bevel: 0.06 }); b.box([0.4, y + 1.05, -115.3], [0.3, 0.5, 0.3], 'metal', { c: 0x8a7a5c }); b.site('escapement', 0.4, y, -116.5, 0); lanternAt(b, 1.4, y + 1.05, -115.3, { size: 0.8, k: 1.4 });
  for (const [lx, ly, lz, a] of [[-h + 0.35, y + 3.6, -121.6, PI / 2], [h - 0.35, y + 3.6, -118.6, -PI / 2], [-3, A + 2.6, z - h + 0.35, 0], [-h + 0.35, A + 3, -128, PI / 2], [h - 0.35, B + 2.8, -128.6, -PI / 2], [h - 0.35, B + 4.6, -121, -PI / 2]]) wallLamp(b, lx, ly, lz, a, { k: 1.8 });
  b.lift('weight', { at: [-5.3, -118.7], r: 1.7, stops: [y, 0], start: 0, speed: 5, weight: true, also: ['nave'], name: ['鐘錘', 'The clock weight'] }); throat(b, [-7.2, -120.6, -3.4, -116.8], y - 0.5, 1.4); for (const a of [0.4, 2.5, 4.6]) b.rope([-5.3 + sin(a) * 1.3, 38, -118.7 + cos(a) * 1.3], [-5.3 + sin(a) * 1.3, 0.3, -118.7 + cos(a) * 1.3], 0, 0.05, 'metal', { n: 1, c: 0x5a5a5e }); b.rail([-3.4, y, -120.6], [-3.4, y, -118], 'iron', { h: 1 }); b.rail([-7.2, y, -120.7], [-3.4, y, -120.7], 'iron', { h: 1 });
  b.prop('barrel_stack', [6.4, y, -114.9], 0.4, 0.9, { solid: 0.8 }); b.site('fireWorks', 4.6, y, -126.6);
  b.floor([-8, -115.2, 8, -113.9], CROWN, 'plank', { c: tone.oak, t: 0.2 }); b.lid([-8.2, -130.2, 5.9, -115.2], CROWN, 'plank', { c: tone.oak, t: 0.25, side: 'timber' });
}
// The gallery round the foot of the spire, and the basket the lamplighter's oil goes up in.
function crown(b) {
  b.zone('crown', { name: ['鐘樓頂', 'The Crown of the Tower'], r: [-9.6, -134, 9.6, -112], y: [50, 60] });
  const y = CROWN, h = 8.7; b.floor([-h, -122 - h, h, -122 + h], y + 0.02, 'flag', { c: tone.lime, t: 0.5, cuts: [[6, -126.4, 8, -115.2]] }); b.drum(0, y, -122, 6.2, y + 20);
  for (const [p, q] of [[[-h, y, -113.4], [h, y, -113.4]], [[h, y, -113.4], [h, y, -130.6]], [[-h, y, -130.6], [-h, y, -113.4]], [[h, y, -130.6], [1.5, y, -130.6]], [[-1.5, y, -130.6], [-h, y, -130.6]]]) b.rail(p, q, 'gothic', { draw: false, c: tone.lime, h: 1.2 }); b.rail([6, y, -126.4], [6, y, -115.3], 'iron', { h: 1 }); b.rail([6, y, -126.5], [8, y, -126.5], 'iron', { h: 1 });
  for (const s of [-1, 1]) b.rail([s * 1.42, y, -133.5], [s * 1.42, y, -130.8], 'iron', { h: 1.05 }); b.rail([1.4, y, -133.5], [-1.4, y, -133.5], 'iron', { h: 1.05 }); b.floor([-1.5, -133.6, 1.5, -130.6], y, 'plank', { c: tone.oak, t: 0.2, cuts: [[-1.1, -133.4, 1.1, -131]] });
  for (const s of [-1, 1]) { b.rope([s * 0.9, y, -131.3], [s * 0.9, HAND + 3, -131.3], 0, 0.035, 'metal', { n: 1, c: 0x4b4f58 }); b.rope([s * 0.9, y, -133.1], [s * 0.9, HAND + 3, -133.1], 0, 0.035, 'metal', { n: 1, c: 0x4b4f58 }); }
  b.lift('oil', { at: [hoist.x, hoist.z], size: [2.34, 2.5], stops: [y + 0.02, HAND + 0.06], start: 0, speed: 6, basket: true, name: ['油桶吊籃', 'The oil hoist'] }); b.site('crown', 0, y, -129.4, PI);
  for (const [x, z] of [[-7.6, -129.6], [7.6, -129.6], [-7.6, -114.4]]) lanternAt(b, x, y + 0.04, z, { size: 1.1, k: 1.2 }); b.prop('barrel_stack', [-4.6, y, -129.5], 0, 0.9, { solid: 0.8 }); b.prop('barrel', [3.4, y, -129.7], 0, 1, { solid: 0.42 });
}

// Walking on the hour. It points at twelve and has done for a hundred years.
function hand(b) {
  const y = HAND + 0.05, hz = dial.hub[2], half = d => mix(2.7, 1.5, d / dial.hand) - 0.24;
  b.zone('hand', { name: ['時針', 'The Hour Hand'], r: [-8, -150, 8, -56], y: [84, 100] });
  for (let d = 4; d < 80; d += 4) { const w = half(d + 4), z1 = hz - d, z0 = z1 - 4, cut = z0 < -131 && z1 > -133.4 ? [[-1.12, -133.32, 1.12, -131.08]] : null; b.floor([-w, z0, w, z1], y, 'plank', { draw: false, t: 0.2, cuts: cut ?? [] }); for (const s of [-1, 1]) if (!cut) b.block(s * (w + 0.18), y - 0.4, (z0 + z1) / 2, 0.24, y + 1.1, 4, 0, { low: true }); }
  // The loading stage half way along, the head of the hand, and the hub.
  b.floor([-4, -136.4, -1.36, -128.2], y, 'plank', { c: tone.oak, t: 0.16, side: 'timber' }); b.floor([1.36, -136.4, 4, -128.2], y, 'plank', { c: tone.oak, t: 0.16, side: 'timber' });
  for (const s of [-1, 1]) { b.rail([s * 3.9, y, -136.3], [s * 3.9, y, -128.3], 'iron', { h: 1.05 }); b.rail([s * 1.9, y, -136.3], [s * 3.9, y, -136.3], 'iron', { h: 1.05 }); b.rail([s * 1.9, y, -128.3], [s * 3.9, y, -128.3], 'iron', { h: 1.05 }); }
  for (const [x, z] of [[-3.2, -129.4], [3.1, -135.2], [3.2, -130]]) b.prop('barrel', [x, y, z], x, 1, { solid: 0.42 }); b.prop('barrel_stack', [-3, y, -134.8], 0.3, 0.8, { solid: 0.7 });
  b.floor([-3.4, -150.6, 3.4, -140], y, 'metal', { c: 0x8a7a66, t: 0.2 }); for (const s of [-1, 1]) { b.rail([s * 3.3, y, -150.5], [s * 3.3, y, -140.1], 'iron', { h: 1.05 }); b.rail([s * 1.1, y, -150.5], [s * 3.3, y, -150.5], 'iron', { h: 1.05 }); b.rail([s * 1.7, y, -140.1], [s * 3.3, y, -140.1], 'iron', { h: 1.05 }); }
  b.turn([0, HAND - 0.9, hz], [[5.6, 0], [5.6, 0.92], [1.4, 0.95]], 'metal', { c: 0x8f7a58, sides: 24, flat: true }); b.ring(0, hz, 0, 5.5, y, 'metal', { draw: false, t: 0.6 }); b.drum(0, y, hz, 1.6, y + 6); for (const [from, to] of [[1.02, 2.68], [3.6, TAU + 0.4]]) { const n = Math.ceil((to - from) / 0.5); for (let i = 0; i < n; i++) { const a = mix(from, to, i / n), e = mix(from, to, (i + 1) / n); b.rail([sin(a) * 5.3, y, hz + cos(a) * 5.3], [sin(e) * 5.3, y, hz + cos(e) * 5.3], 'iron', { h: 1.05 }); } }
  for (const [x, z] of [[-1.7, -80], [1.6, -100], [-1.5, -118], [2.9, -141], [-2.9, -149.6], [-4.2, -57.4]]) lanternAt(b, x, y, z, { size: 1, k: 1 });
  // Oil goes up to the lamp on a rope, and whoever minds the lamp comes down on it.
  const [cx, , cz] = cable.top; b.floor([cx - 1.6, cz - 2.2, cx + 1.6, cz + 3.6], y + 0.1, 'plank', { c: tone.oak, t: 0.24, side: 'timber' }); for (const s of [-1, 1]) { b.rail([cx + s * 1.5, y + 0.1, cz - (s > 0 ? 1.8 : -0.5)], [cx + s * 1.5, y + 0.1, cz + 3.5], 'iron', { h: 1.05 }); b.rail([cx + s * 1.5, y + 0.1, cz + 3.5], [cx + s * 1.02, y + 0.1, cz + 3.5], 'iron', { h: 1.05 }); }
  gantry(b, cx, y, cz, 98 - y); for (const [u, v] of [[-1, 0.6], [-1.02, 1.5]]) b.prop('barrel', [cx + u, y + 0.1, cz + v], u, 0.8, { solid: 0.34 }); lanternAt(b, cx + 1.2, y + 0.14, cz + 0.4, { size: 0.9 });
  b.in('sky', () => {
    for (const side of [0, -1.5]) b.rope(cable.at(0, side), cable.at(1, side), cable.sag, 0.05, 'metal', { n: 44, c: 0x3a3e46 });
    for (const t of [0.24, 0.47, 0.7]) { const [x, yy, z] = cable.at(t, -1.5); b.rope([x, yy, z], [x, yy - 1.5, z], 0, 0.03, 'metal', { n: 1, c: 0x3a3e46 }); b.prop('barrel', [x, yy - 2.5, z], t * 9, 0.9); }
  });
  b.site('cableTop', cx, y + 0.1, cz + 2.4, 0);
}

// Two posts, a beam, and a wheel for each rope.
export function gantry(b, x, y, z, up) {
  for (const s of [-1, 1]) { b.box([x - 0.75 + s * 1.5, y, z], [0.26, up + 0.9, 0.26], 'metal', { c: 0x5a5148 }); b.block(x - 0.75 + s * 1.5, y, z, 0.3, y + up, 0.3); }
  b.box([x - 0.75, y + up + 0.6, z], [3.4, 0.3, 0.34], 'metal', { c: 0x5a5148 }); for (const side of [0, -1.5]) b.custom('cog', { at: [x + side, y + up, z], r: 0.62, w: 0.16, teeth: 14, face: 'x', c: 0x8f7a58 });
}

// Behind the moon there is a platform, a bed, and a man who does not dare to let it go out.
function behind(b) {
  const y = MOON, top = HAND + 0.05, [sx, sz] = [0, -156.8], a0 = 0.55, turns = 5;
  b.zone('moon', { name: ['月背', 'Behind the Moon'], r: [-11, -168, 11, -149], y: [68, 89] });
  // A gangway off the tip of the hand, under the rim of the dial, to a stair that winds down behind the lamp.
  b.floor([-1.05, sz + 2.08, 1.05, -149.9], top, 'metal', { c: 0x8a7a66, t: 0.16 }); for (const s of [-1, 1]) b.rail([s * 1.1, top, -150], [s * 1.1, top, sz + 2.1], 'iron', { h: 1.05 }); b.ring(sx, sz, 0.34, 2.2, top, 'metal', { a0: a0 - 0.62, a1: a0, c: 0x8a7a66, t: 0.16 });
  { const from = a0 - turns * TAU, high = a => mix(y, top, (a - from) / (turns * TAU)), e0 = from + 0.85, e1 = a0 - 1.2; b.ring(sx, sz, 0.34, 2.2, y, 'plank', { a0: from, a1: a0, y1: top, c: tone.oak, t: 0.12 }); helixRail(b, sx, sz, 2.1, e0, e1, high(e0), high(e1), 'iron', { n: 66 }); } b.turn([sx, y - 1, sz], [[0.3, 0], [0.3, 22.4], [0.5, 22.6], [0, 23]], 'metal', { c: 0x5a5148, sides: 10, solid: 0.32 });
  b.floor([-9, -166, 9, -155.9], y, 'plank', { c: 0xa58d74, t: 0.24, side: 'timber' }); b.floor([-9, -155.9, -2.3, -150.6], y, 'plank', { c: 0xa58d74, t: 0.24, side: 'timber' }); b.floor([2.3, -155.9, 9, -150.6], y, 'plank', { c: 0xa58d74, t: 0.24, side: 'timber' }); b.floor([-2.3, -155.9, 2.3, -150.6], y - 0.01, 'metal', { c: 0x8a7a66, t: 0.2 });
  for (const [p, q] of [[[-8.9, y, -165.9], [8.9, y, -165.9]], [[-8.9, y, -165.9], [-8.9, y, -151.3]], [[8.9, y, -151.3], [8.9, y, -165.9]]]) b.rail(p, q, 'iron', { h: 1.05 });
  for (const [x, z] of [[-8.6, -165.6], [8.6, -165.6], [-8.6, -152], [8.6, -152]]) b.chain([x, y, z], [x * 0.36, HAND - 1, -151 + (z + 151) * 0.2], 0, 0.5, { c: 0x5a5148 });
  // The back of the lamp: ribs, a great dish, and the burner.
  b.custom('dish', { at: [0, y, -150.1], r: 12.6 }); b.block(0, y, -150.4, 25, y + 14, 0.6);
  b.turn([0, y, -151.7], [[1.3, 0], [1.3, 0.3], [0.7, 0.5], [0.6, 1.2], [1, 1.5], [1.05, 1.9], [0.8, 2]], 'metal', { c: tone.brass, sides: 20, solid: 1.3 }); b.turn([0, y + 2, -151.7], [[0.5, 0], [0.62, 0.6], [0.4, 2.2], [0.1, 3.4], [0, 3.6]], 'glass', { c: 0xfff0d0, glow: 9, sides: 14 }); b.custom('fire', { at: [0, y + 2, -151.7], size: 2.4 });
  for (const s of [-1, 1]) { b.turn([s * 5.6, y, -152.4], [[1.1, 0], [1.1, 2.6], [0.7, 3], [0, 3.1]], 'metal', { c: 0x8f6f45, sides: 18, solid: 1.1 }); b.rope([s * 5.6, y + 2.9, -152.4], [s * 0.7, y + 1, -151.7], 0.9, 0.09, 'metal', { n: 10, c: tone.brass }); b.custom('cog', { at: [s * 7.6, y + 5, -151], r: 1.6, w: 0.24, teeth: 18, face: 'z', c: 0x8f7a58 }); }
  // What he keeps. The shoes are the size he remembers.
  b.box([6.6, y, -163.2], [2.2, 0.5, 1.1], 'timber', { c: tone.wood, solid: true }); b.box([6.6, y + 0.5, -163.2], [2.1, 0.16, 1], 'cloth', { c: 0x8f95a4, bevel: 0.06 }); b.box([5.9, y + 0.62, -163.2], [0.5, 0.12, 0.7], 'cloth', { c: 0xd9d2c4, bevel: 0.05 });
  b.box([2.6, y, -164.6], [1.6, 0.78, 0.8], 'plank', { c: tone.oak, solid: true }); lanternAt(b, 3.1, y + 0.78, -164.6, { size: 0.7 }); for (const u of [0, 0.13]) b.box([2.2 + u, y + 0.78, -164.6], [0.08, 0.07, 0.16], 'cloth', { c: 0x8a4a3a, bevel: 0.03 });
  form(b, -5.4, y, -164.4, 0, 2.4); b.prop('barrel_stack', [-7.4, y, -157.4], 0.6, 0.9, { solid: 0.8 }); b.prop('barrel_rack', [7.6, y, -158], -PI / 2, 0.9, { solid: 0.8 }); b.prop('barrel', [-6.4, y, -161.6], 0, 1, { solid: 0.42 });
  b.site('lamplighter', 0, y, -160.4, PI); b.site('fireMoon', -3.4, y, -160.6);
}

const { use, place, P, D, tube, lathe, face } = tools;
extend({
  // The reflector behind the painted lens.
  dish({ at, r }) {
    place(at, 0, -PI / 2); use('metal', 0xc9a066); lathe([[r, 0], [r * 0.99, -0.3], [r * 0.82, 0.34], [r * 0.5, 0.74], [r * 0.16, 0.9], [r * 0.14, 1.2], [0, 1.2]], 48);
    use('metal', 0x5a5148); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; tube([P(sin(a) * r * 0.18, 1.02, cos(a) * r * 0.18), P(sin(a) * r * 0.5, 0.86, cos(a) * r * 0.5), P(sin(a) * r * 0.99, 0.12, cos(a) * r * 0.99)], 0.14, 5); }
    for (const q of [0.34, 0.66, 0.97]) tube(Array.from({ length: 41 }, (_, i) => { const a = i * TAU / 40; return P(sin(a) * r * q, q < 0.5 ? 0.92 : q < 0.8 ? 0.62 : 0.14, cos(a) * r * q); }), 0.16, 5);
    // Light escapes round the burner.
    use('glass', 0xfff0d0, { glow: 5, spare: 9 }); for (let i = 0; i < 12; i++) { const a = (i + 0.5) * TAU / 12; place([at[0] + sin(a) * r * 0.24, at[1] + cos(a) * r * 0.24, at[2] - 1], 0, -PI / 2); lathe([[0.42, 0], [0.3, 0.05], [0, 0.06]], 10); }
  },
});
