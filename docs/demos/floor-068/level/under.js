// Under the plaza: the drowned chapel, the registry, the gallery of a thousand names, and the crack in the sky · MIT · AI-assisted · @5000user5000
import { extend, tools } from './mason.js';
import { run, form, lanternAt, wallLamp, candles, brazier, pedestal, banner, buttress, drumWall, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';
import { archHeight } from './plan.js';
import { bell } from './east.js';
import { HUB, ropeWell } from './south.js';

export const NAVE = -18, BOOKS = -26, NAMES = -34, DEEP = -40, EDGE = -46;
export const ossuary = { x: -4, z: 24, r: 10.5, y: -36 };

export function under(b) {
  b.in('under', chapel);
  b.in('registry', registry);
  b.in('names', names);
  b.in('gate', gate);
  b.in('rim', rim);
}

function chapel(b) {
  const y = NAVE, m = 'ashlar', c = tone.lime, spring = -10.4, rise = 8.6, xs = [-24, -16.5, -9, 9, 16.5, 24], zs = [-24, -17.5, -11, 7, 14, 21, 28];
  b.zone('chapel', { name: ['井下聖堂', 'The Drowned Chapel'], r: [-24.4, -24.4, 24.4, 28.4], y: [-19, -1.3] });
  // Water has stood here since the bells stopped. It is ankle deep and perfectly still.
  // Keep the registry shaft clear through both the chapel floor and its ceiling.
  const [lx, lz] = [-19.4, -20.4], shaft = [lx - 2.4, lz - 2.4, lx + 2.4, lz + 2.4];
  b.floor([-24, -24, 24, 28], y, 'flag', { c: tone.lime, t: 1, flood: 1, cuts: [[-24, -24, 24, -17.5], [-24, 21, 24, 28]] });
  b.floor([-24, -24, 24, -17.5], y, 'flag', { cuts: [shaft], c: tone.lime, t: 1, wet: 1, ash: 0.1 }); b.floor([-24, 21, 24, 28], y, 'flag', { c: tone.lime, t: 1, wet: 1, ash: 0.1 });
  const lift = (i, k) => i === 0 && k === 0;
  for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) if (!(i === 2 && k === 2) && !lift(i, k)) b.vault([xs[i], zs[k], xs[i + 1], zs[k + 1]], spring, rise, m, { c: tone.ash, rib: m, ribC: c, w: 0.4 });
  for (const x of xs.slice(1, 5)) for (const z of zs.slice(1, 6)) { const big = Math.abs(x) === 9 && (z === -11 || z === 7); b.pier([x, y, z], spring - y, big ? 1.12 : 0.62, m, { c, shafts: big ? 12 : 8 }); }
  b.custom('crossing', { x: 0, z: -2, half: 9, y: spring, rise, r: 6.25, top: -1.5, m, c: tone.ash }); b.turn([0, -1.6, -2], [[6.18, 1.62], [6.18, 0.2], [6.5, 0], [6.5, -0.25], [7.1, -0.4]], m, { c, sides: 48 });
  for (let k = 0; k < 16; k++) { const a = k * TAU / 16; b.box([sin(a) * 6.02, -0.32, -2 + cos(a) * 6.02], [0.12, 0.3, 0.5], 'metal', { yaw: a, c: 0x4b4f58 }); }
  b.lid([-24.4, -24.4, 24.4, 28.4], -1.02, 'brick', { c: 0x3a3a40, t: 0.2, cuts: [shaft, [-7, -9, 7, 5]] });
  // Outer walls with blind arcades, tombs let into them.
  const blind = (at, w = 2.6) => ({ at, w, h: 9, sill: 1.6, rise: 2.8, shut: true, glass: { c: 0x2f5fae, glow: 0.05, style: 2 }, frame: 'front' });
  b.wall([24, 27.8], [-24, 27.8], y, 16.8, m, { t: 0.6, c, caps: false, plinth: 1.2, holes: [6, 12.4, 24, 35.6, 42].map(at => blind(at, at === 24 ? 5 : 2.6)) });
  b.wall([-24, -23.8], [24, -23.8], y, 16.8, m, { t: 0.6, c, caps: false, plinth: 1.2, holes: [12.4, 24, 35.6, 42].map(at => blind(at, at === 24 ? 6 : 2.6)) });
  b.wall([23.8, 28], [23.8, -24], y, 16.8, m, { t: 0.6, c, caps: false, plinth: 1.2, holes: [3.5, 10.5, 17.5, 30, 42.2, 48.6].map(at => blind(at)) });
  b.wall([-23.8, -24], [-23.8, 28], y, 16.8, m, { t: 0.6, c, caps: false, plinth: 1.2, holes: [{ at: 9.75, w: 2.6, h: 3.4, sill: 0, rise: 1.7 }, { at: 34.4, w: 3.2, h: 3.7, sill: 0, rise: 1.8 }, ...[20, 27.5, 41.5, 48.5].map(at => blind(at))] });
  // A dais, an altar with nobody on it, and somebody who has not stopped kneeling.
  for (let i = 0; i < 3; i++) b.floor([-7 + i, -24, 7 - i, -17.6 - i * 0.6], y + 0.2 * (i + 1), m, { c: tone.bone, t: 0.2 });
  b.box([0, y + 0.6, -21.8], [3.6, 1.05, 1.2], m, { c: tone.bone, solid: true, bevel: 0.06 }); b.cloth([-1.5, y + 1.67, -21.16], [1.5, y + 1.67, -21.16], 0.9, tone.wine, { crest: 1 }); candles(b, -1.1, y + 1.65, -21.9, 9, 0.5, 401); candles(b, 1.1, y + 1.65, -21.9, 9, 0.5, 402);
  b.prop('keeper_monument', [0, y + 0.6, -22.9], 0, 1, { solid: 1.1, high: 5 });
  for (const s of [-1, 1]) { candles(b, s * 5, y + 0.41, -20.6, 34, 1.1, 403 + s, { k: 2 }); banner(b, s * 4.6, y + 9.4, -23.5, 0, 1.4, 5.4, tone.indigo, { crest: 2 }); }
  b.site('altar', 0, y + 0.6, -19.8, PI);
  for (const x of [-20.2, -12.7, 12.7, 20.2]) { for (const z of [23.4, 25.9]) { b.box([x, y, z], [1.3, 0.72, 2], m, { c: tone.lime, solid: true }); b.box([x, y + 0.72, z], [1.46, 0.2, 2.16], m, { c: tone.bone, bevel: 0.08, yaw: x < -15 && z < 24 ? 0.2 : 0 }); } candles(b, x, y + 0.01, 22, 8, 0.5, x * 9 + 200); }
  // Sleepers along the aisles, and the light that falls through the plaza floor.
  for (const [x, z] of [[20.2, -14], [20.2, 0], [20.2, 10.5], [-20.2, 17.5], [-20.2, -2]]) { pedestal(b, x, y, z, 0.8, 1.1, { c }); b.prop('hero_statue', [x, y + 1.1, z], x > 0 ? -PI / 2 : PI / 2, 0.72, { solid: 0.8 }); }
  b.lamp('blue', [0, -2.2, -2], { bare: true, power: 520, reach: 27, aim: [0, -1, 0], color: 0x5f9dff }); b.lamp('blue', [0, y + 1.6, -2], { bare: true, power: 26, reach: 17, color: 0x5f9dff });
  for (const [x, z, n] of [[-9, -11, 14], [9, 7, 14], [-9, 7, 10], [9, -11, 10], [16.5, 14, 8], [-16.5, 14, 8], [16.5, -17.5, 9]]) { const a = atan2(-x, -2 - z); candles(b, x + sin(a) * 1.7, y + 0.02, z + cos(a) * 1.7, n, 0.6, x * 13 + z * 5 + 700); }
  for (const [x, z] of [[-23.4, -11.6], [-23.4, 7.4], [23.4, 7]]) wallLamp(b, x, y + 3.6, z, x < 0 ? PI / 2 : -PI / 2);
  b.site('fireChapel', 6.4, y, 17.6);
  // The shaft of the registry lift stands in the north-west corner.
  for (const [p, q] of [[[lx - 2.6, lz + 2.6], [lx + 2.6, lz + 2.6]], [[lx + 2.6, lz + 2.6], [lx + 2.6, lz - 2.6]], [[lx + 2.6, lz - 2.6], [lx - 2.6, lz - 2.6]], [[lx - 2.6, lz - 2.6], [lx - 2.6, lz + 2.6]]]) b.wall(p, q, BOOKS + 5.6, -1 - BOOKS - 5.6, m, { t: 0.5, c, caps: false, holes: [{ at: 2.6, w: 1.5, h: 5, sill: y - BOOKS - 5.6 + 3.2, rise: 1.8, bars: true, shut: true }] });
  // Down to the registry.
  b.floor([-34, -16.4, -23.4, -12.1], y, 'flag', { c: tone.ash, t: 0.6, cuts: [[-34, -16.4, -26, -12.1]] }); b.ramp([-26, y, -14.25], [-31.4, BOOKS + 5.6, -14.25], 3.2, 'flag', { c: tone.lime }); b.floor([-34.1, -16.1, -31.4, -12.4], BOOKS + 5.6, 'flag', { c: tone.lime, t: 0.5 });
  for (const s of [0, 1]) b.wall(s ? [-24.2, -12.4] : [-34, -16.1], s ? [-34, -12.4] : [-24.2, -16.1], BOOKS + 5, 7, 'brick', { t: 0.5, c: 0x9b979a, caps: false }); b.vault([-34, -16, -29, -12.5], y - 0.6, 1.9, 'brick', { c: 0x9b979a, rib: m, ribC: tone.ash, w: 0.24 }); b.vault([-29, -16, -24.2, -12.5], y + 2, 1.9, 'brick', { c: 0x9b979a, rib: m, ribC: tone.ash, w: 0.24 }); wallLamp(b, -28.6, y + 1.7, -15.85, 0);
}

// Every name the city ever wrote down, shelved to the ceiling. Each one has been read out except the last.
function registry(b) {
  const y = BOOKS, up = y + 5.6, m = 'ashlar', c = tone.lime, [x0, z0, x1, z1] = [-62, -24, -34, 1.6], back = { m: 'plaster', c: 0x9b8f80 };
  b.zone('registry', { name: ['名冊庫', 'The Registry'], r: [-62.5, -25, -15, 2.2], y: [-27, -14] });
  b.floor([x0, z0, x1, z1], y, 'plank', { c: 0x9a8876, t: 1 }); b.lid([x0, z0, x1, z1], -13.4, 'plank', { c: 0x6f6156, t: 0.8 });
  b.box([(x0 + x1) / 2, y + 0.004, -9.6], [6, 0.012, 20], 'cloth', { c: 0x5a2a30, bevel: 0 });
  b.wall([x0, z0 + 0.4], [x1, z0 + 0.4], y, 12.3, m, { t: 0.8, c, caps: false }); b.wall([x1, z1 - 0.4], [x0, z1 - 0.4], y, 12.3, m, { t: 0.8, c, caps: false, holes: [{ at: 13, w: 3, h: 4, sill: 0, rise: 1.8 }] });
  b.wall([x0 + 0.4, z0], [x0 + 0.4, z1], y, 12.3, m, { t: 0.8, c, caps: false, holes: [{ at: 15, w: 4, h: 8.4, sill: 1.6, rise: 3.2, shut: true, glass: { c: 0x3f6fc0, glow: 0.7, style: 2 }, lamp: null }] }); b.lamp('blue', [x0 + 2.4, y + 6, -9], { bare: true, power: 26, reach: 17 });
  b.wall([x1 - 0.4, z1], [x1 - 0.4, z0], y, 12.3, m, { t: 0.8, c, caps: false, holes: [{ at: z1 + 14.25, w: 2.6, h: 3.4, sill: 5.6, rise: 1.7, pass: true }, { at: z1 + 20.4, w: 3.2, h: 3.9, sill: 0, rise: 1.8 }] });
  // Gallery, held on timber posts, with a stair at each end.
  const g = 2.5; for (const r of [[x0 + 0.8, z0 + 0.8, x1 - 0.8, z0 + 0.8 + g], [x0 + 0.8, z1 - 0.8 - g, x1 - 0.8, z1 - 0.8], [x1 - 0.8 - g, z0 + 0.8 + g, x1 - 0.8, z1 - 0.8 - g], [x0 + 0.8, z0 + 0.8 + g, x0 + 0.8 + g, -14.4]]) b.floor(r, up, 'plank', { c: tone.oak, t: 0.24, side: 'timber' });
  b.rail([x0 + 0.8 + g, up, z0 + 0.8 + g], [x1 - 0.8 - g, up, z0 + 0.8 + g], 'timber', { h: 1 }); b.rail([x0 + 0.8 + g, up, z1 - 0.8 - g], [x1 - 0.8 - g, up, z1 - 0.8 - g], 'timber', { h: 1 }); b.rail([x1 - 0.8 - g, up, z0 + 0.8 + g], [x1 - 0.8 - g, up, z1 - 0.8 - g], 'timber', { h: 1 }); b.rail([x0 + 0.8 + g, up, z0 + 0.8 + g], [x0 + 0.8 + g, up, -14.4], 'timber', { h: 1 }); b.rail([x0 + 0.8, up, z1 - 0.8 - g], [x0 + 0.8 + g, up, z1 - 0.8 - g], 'timber', { h: 1 });
  b.ramp([x0 + 2, y, -5.6], [x0 + 2, up, -14.4], 2.2, 'plank', { c: tone.oak, t: 0.24 }); b.rail([x0 + 3.15, y, -5.8], [x0 + 3.15, up, -14.3], 'timber', { h: 1 });
  for (let i = 0; i < 6; i++) for (const z of [z0 + 0.8 + g, z1 - 0.8 - g]) b.box([mix(x0 + 4.4, x1 - 4, i / 5), y, z], [0.26, 5.4, 0.26], 'timber', { c: tone.dark, solid: true });
  for (const z of [-15.4, -9]) b.box([x1 - 0.8 - g, y, z], [0.26, 5.4, 0.26], 'timber', { c: tone.dark, solid: true });
  // The shelves.
  const shelf = (x, z, yaw, w, h, base, seed) => { b.custom('books', { at: [x, base, z], yaw, w, h, d: 0.5, seed }); b.block(x, base, z, w, base + h, 0.62, yaw); };
  let n = 0; for (let x = x0 + 3; x < x1 - 2; x += 3.3) { shelf(x, z0 + 1.1, 0, 3, 4.9, y, ++n); shelf(x, z0 + 1.1, 0, 3, 4.2, up, ++n); if (Math.abs(x + 47) > 3.4) shelf(x, z1 - 1.1, PI, 3, 4.9, y, ++n); shelf(x, z1 - 1.1, PI, 3, 4.2, up, ++n); }
  for (const z of [-10.6, -7, -3.4]) { shelf(x1 - 1.1, z, -PI / 2, 3, 4.9, y, ++n); shelf(x1 - 1.1, z, -PI / 2, 3, 4.2, up, ++n); } shelf(x0 + 1.1, z0 + 6, PI / 2, 3, 4.9, y, ++n);
  for (const [x, z, s] of [[-54, -17, 0.06], [-42, -17, 0], [-55.6, -3.7, 0], [-39.8, -3.9, -0.05]]) { shelf(x, z, s, 5, 4, y, ++n); shelf(x, z + (z < -9 ? 0.52 : -0.52), s + PI, 5, 4, y, ++n); }
  // Reading desks down the middle; at the end, the roster itself.
  for (const x of [-50.8, -43.2]) for (const z of [-12.6, -6.6]) { b.box([x, y, z], [1.5, 0.86, 4], 'plank', { c: tone.wood, solid: true }); candles(b, x, y + 0.86, z + 1.2, 5, 0.24, x * z, { k: 1.2 }); for (let i = 0; i < 3; i++) book(b, x + (i - 1) * 0.3, y + 0.86, z - 1 + i * 0.66, i * 1.3 + x, i === 1); for (const s of [-1, 1]) form(b, x + s * 1.2, y, z, PI / 2, 2.4); }
  for (let i = 0; i < 2; i++) b.floor([-59 + i * 0.6 + 3.6, -11.6 + i * 0.5, -53.6 - i * 0.6 + 0, -6.4 - i * 0.5], y + 0.18 * (i + 1), m, { c: tone.bone, t: 0.2 });
  b.box([-55, y + 0.36, -9], [0.9, 1.05, 1.5], m, { c: tone.bone, solid: true, bevel: 0.05 }); b.box([-54.94, y + 1.41, -9], [0.86, 0.12, 1.34], 'plank', { c: 0x4a342a }); b.box([-54.94, y + 1.52, -9.33], [0.78, 0.05, 0.62], 'plaster', { c: 0xe6dcc2, roll: 0.02 }); b.box([-54.94, y + 1.52, -8.67], [0.78, 0.05, 0.62], 'plaster', { c: 0xe6dcc2, roll: -0.02 });
  candles(b, -55.1, y + 1.41, -10.2, 6, 0.18, 421, { k: 1.4 }); candles(b, -55.1, y + 1.41, -7.8, 6, 0.18, 422, { k: 1.4 }); b.site('roster', -53.6, y + 0.36, -9, -PI / 2);
  for (const [x, z] of [[-48, -12], [-48, -4]]) { b.chain([x, -13.6, z], [x, y + 8, z], 0, 0.22); b.turn([x, y + 7.6, z], [[1.7, 0], [1.75, 0.1], [1.7, 0.2], [1.55, 0.1]], 'metal', { c: 0x5a5148, sides: 20 }); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; b.custom('flame', { at: [x + sin(a) * 1.64, y + 8, z + cos(a) * 1.64], size: 0.08 }); b.turn([x + sin(a) * 1.64, y + 7.8, z + cos(a) * 1.64], [[0.05, 0], [0.045, 0.14]], 'plaster', { c: 0xf0dfc0, sides: 6 }); } for (let i = 0; i < 3; i++) { const a = i * TAU / 3; b.rope([x, y + 8.9, z], [x + sin(a) * 1.65, y + 7.8, z + cos(a) * 1.65], 0, 0.02, 'metal', { n: 1 }); } b.lamp('chandelier', [x, y + 7.3, z], { bare: true, k: 1.25 }); }
  const rnd = seeded(33); for (let i = 0; i < 24; i++) book(b, mix(-58, -37, rnd()), y, mix(-20, 0, rnd()), rnd() * 6, rnd() < 0.3); for (let i = 0; i < 5; i++) b.heap(mix(-57, -38, rnd()), y - 0.02, mix(-19, 0, rnd()), 0.7, 0.24, 0.5, 'ash', { inside: true });
  // The cage of the lift that comes up in the plaza.
  b.floor([-34.4, -23.2, -15.4, -17.6], y, 'flag', { c: tone.ash, t: 0.8 }); for (const [p, q] of [[[-34, -23], [-15.6, -23]], [[-15.6, -17.8], [-34, -17.8]], [[-15.6, -23], [-15.6, -17.8]].reverse()]) b.wall(p, q, y, 5.8, 'brick', { t: 0.5, c: 0x9b979a, caps: false });
  for (const [a, e] of [[-34, -29], [-29, -24]]) b.vault([a, -22.8, e, -18], y + 2.8, 2.6, 'brick', { c: 0x9b979a, rib: m, ribC: tone.ash, w: 0.26 }); b.lid([-24, -23.2, -22, -17.6], y + 5.6, 'brick', { t: 0.3, c: 0x9b979a }); b.lid([-16.8, -23.2, -15.4, -17.6], y + 5.6, 'brick', { t: 0.3, c: 0x9b979a }); b.lid([-22, -18.2, -16.8, -17.6], y + 5.6, 'brick', { t: 0.3 }); b.lid([-22, -23.2, -16.8, -22.6], y + 5.6, 'brick', { t: 0.3 });
  b.lift('registry', { at: [-19.4, -20.4], size: [4, 4], stops: [0, y], start: 1, cage: true, also: ['south'], name: ['升降籠', 'Lift cage'], needs: 'f068_lift_ready' }); for (const side of 'nsew') { const [p, q] = run([-22, -23, -16.8, -17.8], side, 0.2); b.wall(p, q, y + 5.4, 19.6, 'brick', { t: 0.4, c: 0x8d898e, solid: false, caps: false, back: { m: 'brick', c: 0x8d898e } }); } b.site('liftFoot', -24.4, y, -20.4, PI / 2); wallLamp(b, -26.4, y + 3.4, -22.75, 0); wallLamp(b, -32, y + 3.4, -18.05, PI); b.site('liftLever', -23.2, y, -18.5, PI);
  // The long stair to the names.
  b.floor([-49, 0.8, -45, 8.4], y, 'flag', { c: tone.ash, t: 0.6 }); b.vault([-48.8, 1.6, -45.2, 5.8], y + 2.4, 1.9, 'brick', { c: 0x8d898e, rib: m, ribC: tone.ash, w: 0.22 }); b.ramp([-47, y, 8.4], [-47, NAMES, 20.4], 3.4, 'flag', { c: tone.ash });
  for (const s of [-1, 1]) b.wall(s < 0 ? [-48.9, 1.5] : [-45.1, 20.6], s < 0 ? [-48.9, 20.6] : [-45.1, 1.5], NAMES, 12.4, 'brick', { t: 0.4, c: 0x8d898e, caps: false }); for (let i = 0; i < 4; i++) b.vault([-48.8, 5.8 + i * 3.7, -45.2, 9.5 + i * 3.7], y + 2.4 - i * 2.35, 1.9, 'brick', { c: 0x8d898e, rib: m, ribC: tone.ash, w: 0.22 });
  candles(b, -48.3, y + 0.02, 7.2, 8, 0.4, 431); candles(b, -59.2, up + 0.01, 0.35, 6, 0.24, 432, { k: 1.2 });
}
function book(b, x, y, z, yaw, open) { const c = [0x6a3a32, 0x3c4a62, 0x5f5a3a, 0x4a3a52, 0x72604a][Math.abs(Math.round(x * 7 + z * 3)) % 5]; if (open) { b.box([x, y, z], [0.42, 0.03, 0.3], 'plank', { yaw, c, bevel: 0 }); b.box([x, y + 0.03, z], [0.39, 0.035, 0.27], 'plaster', { yaw, c: 0xe0d5ba, bevel: 0.01 }); } else { b.box([x, y, z], [0.2, 0.07, 0.28], 'cloth', { yaw, c, bevel: 0.008 }); if (Math.sin(yaw * 9) > 0) b.box([x + 0.02, y + 0.07, z - 0.01], [0.18, 0.06, 0.26], 'cloth', { yaw: yaw + 0.4, c: 0x5b4b44, bevel: 0.008 }); } }

// No lamps are kept down here. What you carry is what you see by.
function names(b) {
  const y = NAMES, wall = { m: 'bone', c: 0xcfc3ae }, stone = 0x85828a;
  b.zone('names', { name: ['千名墓廊', 'Gallery of a Thousand Names'], r: [-56, 8.5, 22.5, 50], y: [-41.5, -24] });
  // First chamber.
  b.floor([-55, 20, -39.6, 31], y, 'flag', { c: stone, t: 0.8 }); for (const [p, q, holes] of [[[-55, 20.2], [-39.6, 20.2], [{ at: 8, w: 3.4, h: 3.6, sill: 0, rise: 1.8, frameM: 'ashlar' }]], [[-39.6, 30.8], [-55, 30.8], []], [[-54.8, 20], [-54.8, 31], []], [[-39.8, 31], [-39.8, 20], [{ at: 6.3, w: 2.8, h: 3, sill: 0, rise: 1.5, frameM: 'ashlar' }]]]) b.wall(p, q, y, 5.6, 'bone', { t: 0.4, c: wall.c, caps: false, holes });
  for (const [a, e] of [[-54.6, -47.2], [-47.2, -39.8]]) for (const [f, g] of [[20.2, 25.5], [25.5, 30.8]]) b.vault([a, f, e, g], y + 2.6, 2.7, 'brick', { c: stone, rib: 'ashlar', ribC: tone.grey, w: 0.28 }); b.pier([-47.2, y, 25.5], 2.6, 0.5, 'ashlar', { c: tone.grey, shafts: 4, cap: 0.8 });
  candles(b, -46.2, y + 0.01, 24.6, 9, 0.5, 501, { k: 1.7 }); candles(b, -52.4, y + 0.87, 22, 6, 0.3, 506, { k: 1.2 }); for (const [x, z] of [[-52.6, 28.8], [-42, 28.4], [-52, 22]]) { b.box([x, y, z], [2.1, 0.7, 1], 'ashlar', { c: tone.grey, solid: true }); b.box([x, y + 0.7, z], [2.2, 0.16, 1.1], 'ashlar', { c: tone.lime, yaw: x === -42 ? 0.18 : 0 }); }
  // The long passage. Shelves on both sides, and every shelf is taken.
  b.floor([-40, 23.2, -14, 26.2], y, 'flag', { c: stone, t: 0.8, cuts: [[-31.4, 21, -28.6, 23.2]] });
  const slots = [3, 7.4, 16.6, 21]; for (const s of [0, 1]) b.wall(s ? [-14.2, 26.3] : [-39.6, 23.1], s ? [-39.6, 26.3] : [-14.2, 23.1], y, 4.6, 'bone', { t: 0.3, c: wall.c, caps: false, holes: [...slots.map(at => ({ at: s ? 25.4 - at : at, w: 2, h: 0.95, sill: 0.55, flat: true, frameM: 'ashlar', frameC: tone.grey, frameW: 0.12 })), ...slots.map(at => ({ at: s ? 25.4 - at : at, w: 2, h: 0.95, sill: 1.95, flat: true, frameM: 'ashlar', frameC: tone.grey, frameW: 0.12 })), { at: s ? 25.4 - 12 : 12, w: 1.5, h: 2.3, sill: 0, rise: 0.75, frameM: 'ashlar', frameC: tone.grey }] });
  for (let i = 0; i < 5; i++) b.vault([-39.6 + i * 5.08, 23.2, -34.52 + i * 5.08, 26.2], y + 2.4, 1.5, 'brick', { c: stone, rib: 'ashlar', ribC: tone.grey, w: 0.2 });
  for (const s of [0, 1]) { const z = s ? 27.4 : 22; b.lid([-39.6, z - 0.95, -14.2, z + 0.95], y + 1.85, 'brick', { c: stone, t: 0.35, cuts: [[-28.6, z - 1, -26.6, z + 1]] }); b.lid([-39.6, z - 0.95, -14.2, z + 0.95], y + 3.4, 'brick', { c: stone, t: 0.35 }); b.lid([-39.6, z - 0.95, -29, z + 0.95], y + 0.5, 'brick', { c: stone, t: 0.5 }); b.lid([-26.4, z - 0.95, -14.2, z + 0.95], y + 0.5, 'brick', { c: stone, t: 0.5 }); b.wall(s ? [-14.2, 28.4] : [-39.6, 21], s ? [-39.6, 28.4] : [-14.2, 21], y, 3.6, 'brick', { t: 0.2, c: 0x5d5a60, caps: false }); b.floor([-29.1, z - 1.25, -26.3, z + 1.25], y, 'flag', { c: stone, t: 0.6 }); for (const x of [-29.2, -26.2]) b.block(x, y, z, 0.4, y + 3.4, 2.4); for (const at of slots) for (const h of [0.52, 1.88]) if ((at * 7 + h * 3 + s) % 2 < 1.2) bones(b, -39.6 + at, y + h, z - (s ? 0.45 : -0.45), s); }
  for (const x of [-34.6, -20.2]) candles(b, x, y + 0.01, x < -30 ? 25.7 : 23.7, 4, 0.2, x * -11, { k: 1.1 });
  // The round ossuary, two metres lower.
  const o = ossuary; b.ramp([-14.2, y, 24.7], [-10.4, o.y, 24.5], 2.8, 'flag', { c: stone }); b.ring(o.x, o.z, 0, o.r, o.y, 'flag', { c: stone, t: 0.8 });
  drumWall(b, o.x, o.z, o.r, 16, o.y, 9, 'bone', { t: 0.5, c: wall.c }, k => ({ holes: k === 12 ? [{ w: 2.9, h: 5, sill: 0, rise: 1.4, frameM: 'ashlar' }] : k === 4 ? [{ w: 2.4, h: 3.2, sill: 0, rise: 1.4, frameM: 'ashlar' }] : [] }));
  b.turn([o.x, o.y + 8.8, o.z], [[o.r + 0.4, 0], [o.r - 0.6, 1.6], [o.r * 0.6, 4], [1.6, 5.4], [0, 5.5]].reverse(), 'brick', { sides: 16, c: stone, flat: true });
  b.turn([o.x, o.y, o.z], [[2.6, 0], [2.6, 0.4], [2, 0.5], [1.7, 1.2], [1.6, 7.4], [2.2, 8.4], [3.4, 9.6], [5, 12]], 'bone', { sides: 14, c: 0xd8ccb6, solid: 2.1 }); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4; candles(b, o.x + sin(a) * 3.3, o.y + 0.01, o.z + cos(a) * 3.3, 5, 0.3, 511 + i, { k: 1.2 }); } b.lamp('candles', [o.x, o.y + 5, o.z + 4], { bare: true, k: 2.4, reach: 13 }); b.lamp('candles', [o.x, o.y + 5, o.z - 4], { bare: true, k: 2.4, reach: 13 });
  for (const a of [0.4, 2.5, 3.4, 5.9]) b.heap(o.x + sin(a) * 8.6, o.y - 0.03, o.z + cos(a) * 8.6, 1.8, 1, 1.2, 'bone', { c: 0xcabfa9 });
  // East: a passage that looks as if it ends.
  b.floor([4.6, 20.4, 19.2, 25.2], o.y, 'flag', { c: stone, t: 0.8, cuts: [[4.6, 20.4, 5.6, 25.2]] }); b.floor([5, 21, 5.6, 25.2], o.y, 'flag', { c: stone, t: 0.8 });
  b.wall([5.4, 20.8], [19, 20.8], o.y, 4, 'bone', { t: 0.3, c: wall.c, caps: false }); b.wall([14.2, 25.2], [5.4, 25.2], o.y, 4, 'bone', { t: 0.3, c: wall.c, caps: false }); b.vault([5.4, 21, 12.2, 25], o.y + 2.2, 1.9, 'brick', { c: stone, rib: 'ashlar', ribC: tone.grey, w: 0.24 }); b.vault([12.2, 21, 19, 25], o.y + 2.2, 1.9, 'brick', { c: stone, rib: 'ashlar', ribC: tone.grey, w: 0.24 });
  b.wall([19, 25.2], [19, 20.8], o.y, 4, 'bone', { t: 0.3, c: wall.c, caps: false, solid: false, holes: [{ at: 2.2, w: 2.2, h: 2.8, sill: 0, flat: true, frame: false }] }); b.block(19, o.y, 24.3, 0.3, o.y + 4, 1.4); b.block(19, o.y, 21.2, 0.3, o.y + 4, 1);
  b.door('falseWall', [19, o.y, 23], [2.24, 2.82, 0.3], -PI / 2, { style: 'bones', hidden: true, name: ['空響的牆', 'A wall that rings hollow'] }); b.site('falseWall', 17.8, o.y, 23, PI / 2);
  // South: down to the bell that calls people to rest.
  b.ramp([16.4, o.y, 25], [16.4, DEEP, 32], 3, 'flag', { c: stone }); for (const s of [0, 1]) b.wall(s ? [14.7, 25] : [18.1, 36], s ? [14.7, 36] : [18.1, 25], DEEP, 8, 'bone', { t: 0.4, c: wall.c, caps: false }); for (let i = 0; i < 2; i++) b.vault([14.8, 25.2 + i * 5.4, 18, 30.6 + i * 5.4], o.y + 1.9 - i * 2.6, 1.7, 'brick', { c: stone, rib: 'ashlar', ribC: tone.grey, w: 0.22 }); b.floor([14.6, 32, 18.2, 36.2], DEEP, 'flag', { c: stone, t: 0.6 });
  restBell(b);
}
function bones(b, x, y, z, s) { const c = 0xd6cab2; b.trim(() => { b.turn([x - 0.7, y + 0.1, z], [[0, -0.09], [0.08, -0.06], [0.1, 0.02], [0.07, 0.1], [0, 0.12]], 'plaster', { c, sides: 8 }); b.box([x - 0.35, y + 0.02, z], [0.42, 0.12, 0.26], 'plaster', { c, bevel: 0.05 }); for (const u of [-0.07, 0.07]) b.rope([x - 0.14, y + 0.06, z + u], [x + 0.7, y + 0.05, z + u * 1.6], 0, 0.024, 'plaster', { n: 2, c }); b.cloth([x - 0.6, y + 0.13, z + (s ? -0.2 : 0.2)], [x + 0.5, y + 0.13, z + (s ? -0.2 : 0.2)], 0.32, 0x5b5750, { tail: 'torn' }); }); }
function restBell(b) {
  const y = DEEP, m = 'ashlar', c = tone.grey, [x0, z0, x1, z1] = [2, 35.6, 22.5, 50];
  const { x: cx, z: cz, r } = ropeWell;
  const shaft = r + 0.48, opening = shaft + 0.05;
  b.floor([x0, z0, x1, z1], y, 'flag', { c: 0x8f8d94, t: 0.8, wet: 0.8 });
  for (const [p, q, holes] of [[[x0, z0 + 0.3], [x1, z0 + 0.3], [{ at: 14.4, w: 3, h: 3.4, sill: 0, rise: 1.7 }]], [[x1, z1 - 0.3], [x0, z1 - 0.3], []], [[x0 + 0.3, z0], [x0 + 0.3, z1], []], [[x1 - 0.3, z1], [x1 - 0.3, z0], []]]) b.wall(p, q, y, 10, 'bone', { t: 0.6, c: 0xc2b7a3, caps: false, holes });
  b.lid([x0, z0, x1, z1], y + 11, 'brick', { c: 0x77747c, t: 1, cuts: [[cx - opening, cz - opening, cx + opening, cz + opening]] });
  for (const x of [5.6, 9.6, 17.4]) for (const z of [38.6, 46.6]) { b.pier([x, y, z], 7, 0.5, m, { c, shafts: 6 }); } for (const [x, z, a] of [[5.6, 38.6, 0], [5.6, 46.6, 0], [9.6, 38.6, 0], [9.6, 46.6, 0]]) b.arch([x, z], [x === 5.6 ? 9.6 : 17.4, z], y + 7, 3.2, m, { c, w: 0.6, d: 0.6 }); for (const x of [5.6, 9.6, 17.4]) b.arch([x, 38.6], [x, 46.6], y + 7, 3.4, m, { c, w: 0.6, d: 0.6 });
  for (const s of [-1, 1]) b.box([6.2, y, 42.6 + s * 2.4], [0.5, 5.2, 0.5], 'timber', { c: tone.dark, solid: true }); b.box([6.2, y + 5.1, 42.6], [0.5, 0.5, 5.8], 'timber', { c: tone.dark });
  b.swing('restBell', [6.2, y + 5.1, 42.6], () => bell(b, 6.2, y + 2.35, 42.6, 1.7, { c: 0x7f8a86 })); b.site('bellRest', 8.6, y, 42.6, -PI / 2);
  brazier(b, 4, y, 47.8, { k: 0.8 }); candles(b, 18.6, y + 0.01, 47.6, 16, 0.9, 521); candles(b, 4, y + 0.01, 38, 12, 0.7, 522); b.lamp('blue', [13, y + 9, 42], { bare: true, power: 30, reach: 16, aim: [0, -1, 0] });
  // Keep the approach from the tombs clear. The hoist occupies a lit recess
  // behind the last pair of pillars, directly beneath the cloister.
  const front = cx - r - 0.2;
  b.lamp('lantern', [front, y + 2.9, cz], { bare: true, power: 9, reach: 5 });
  b.arch([front, cz - opening], [front, cz + opening], y + 3.45, 1.7, m, { c, w: 0.35, d: 0.4 });
  for (const s of [-1, 1]) {
    const u = cz + s * opening;
    b.pier([front, y, u], 3.45, 0.24, m, { c, shafts: 4 });
    wallLamp(b, front - 0.25, y + 2.3, u, -PI / 2, { k: 1.1 });
  }
  // Keep this narrow section visible from both sides of the change of quarter.
  b.in('ropeShaft', () => {
    // Solid masonry keeps the follow camera inside the well. Small bands of
    // lamplight passing the rider make the long ascent legible in the dark.
    const foot = y + 10.6;
    drumWall(b, cx, cz, shaft, 12, foot, HUB - 1.1 - foot, 'brick', { t: 0.3, c: 0x8d898e, back: { m: 'brick', c: 0x8d898e } });
    for (let h = foot + 1; h < HUB - 1; h += 7.5) {
      const at = [cx, h, cz], rim = { sides: 12, flat: true, yaw: PI / 12 };
      b.turn(at, [[shaft - 0.07, 0.32], [shaft - 0.16, 0.26], [shaft - 0.16, 0], [shaft - 0.07, -0.06]], 'metal', { ...rim, c: tone.iron });
      b.turn(at, [[shaft - 0.17, 0.17], [shaft - 0.17, 0.1]], 'glass', { ...rim, c: 0xffb858, glow: 1.8 });
      b.lamp('lantern', [cx - 1, h + 0.14, cz], { bare: true, power: 7, reach: 7 });
    }
    b.turn([cx, y - 0.1, cz], [[shaft + 0.15, 0], [0, 0]], 'slate', { c: 0x14131b });
  });
  b.lift('rope', { at: [cx, cz], r, reveal: 'f068_digger', stops: [HUB, y], start: 1, speed: 6, also: ['south'], name: ['鐘繩吊台', 'Bell-rope hoist'], needs: 'f068_bell_rest' });
  b.site('ropeFoot', cx - 3, y, cz, PI / 2);
}

// The outer wall of the floor. The shutters have been jammed for a hundred years, and light comes through where they do not meet.
function gate(b) {
  const y = EDGE, m = 'metal', c = 0x6b665f, [x0, z0, x1, z1] = [34, 12, 53, 34], rock = 'cliff';
  b.zone('edge', { name: ['外緣天閘', 'The Shutters at the Edge'], r: [19.2, 11, 62, 36], y: [-47.5, -26] });
  b.ramp([19.1, ossuary.y, 23], [33.6, y, 23], 3, 'flag', { c: 0x8f8d94 }); for (const s of [0, 1]) b.wall(s ? [34.2, 24.8] : [19, 21.2], s ? [19, 24.8] : [34.2, 21.2], y, 14, 'brick', { t: 0.5, c: 0x77747c, caps: false }); for (let i = 0; i < 4; i++) b.vault([19.2 + i * 3.7, 21.4, 22.9 + i * 3.7, 24.6], ossuary.y + 2 - i * 2.55, 1.8, 'brick', { c: 0x77747c, rib: 'ashlar', ribC: tone.grey, w: 0.22 });
  b.floor([x0, z0, x1, z1], y, 'metal', { c: 0x8a8178, t: 1 }); b.floor([33.5, 21.4, 34, 24.6], y, 'flag', { c: 0x8f8d94, t: 0.6 }); b.lid([x0, z0, x1, z1], y + 17, 'metal', { c: 0x55514c, t: 0.8 });
  b.wall([x0, z0 + 0.4], [x1, z0 + 0.4], y, 16.6, 'brick', { t: 0.8, c: tone.grey, caps: false }); b.wall([x1, z1 - 0.4], [x0, z1 - 0.4], y, 16.6, 'brick', { t: 0.8, c: tone.grey, caps: false }); b.wall([x0 + 0.4, z0], [x0 + 0.4, z1], y, 16.6, 'brick', { t: 0.8, c: tone.grey, caps: false, holes: [{ at: 11, w: 3, h: 3.6, sill: 0, rise: 1.6 }] });
  // Shutter leaves, ribbed like the ones that ring the sky.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = 23 + s * (0.95 + i * 2.5), e = a + s * 2.4; b.box([x1 - 0.2 + (i % 2) * 0.24, y, (a + e) / 2], [0.36, 16.6, 2.42], m, { c: 0x857a6c, bevel: 0.05 }); for (let k = 0; k < 9; k++) b.box([x1 - 0.5 + (i % 2) * 0.24, y + 1 + k * 1.8, (a + e) / 2], [0.3, 0.26, 2.42], m, { c: 0x6f675d }); }
  b.block(x1, y, 17.2, 0.7, y + 16.6, 9.7); b.block(x1, y, 28.8, 0.7, y + 16.6, 9.7);
  for (const s of [-1, 1]) for (const [r, h, w] of [[2.6, 3.2, 0.4], [1.5, 7, 0.32]]) b.custom('cog', { at: [x1 - 0.95, y + h, 23 + s * (3 + r)], r, w, teeth: Math.round(r * 9), face: 'x', turn: r, c: 0x8f7a58 });
  for (const z of [15.4, 30.6]) { b.box([49, y, z], [3.4, 1.5, 2], m, { c, solid: true, bevel: 0.1 }); b.turn([49, y + 1.5, z], [[0.7, 0], [0.7, 0.8], [0.3, 1], [0.3, 5]], m, { c: 0x7c7264, sides: 14 }); b.rope([49, y + 6.4, z], [x1 - 0.8, y + 12, z], -0.6, 0.12, m, { n: 8, c }); }
  // Outside: a ledge, and nothing.
  b.floor([x1, 19, 60, 27], y, 'metal', { c: 0x9a9086, t: 0.6 }); b.rail([60, y, 27], [60, y, 19], 'iron', { h: 1.1 }); b.rail([53.6, y, 26.8], [60, y, 26.8], 'iron', { h: 1.1 }); b.rail([60, y, 19.2], [53.6, y, 19.2], 'iron', { h: 1.1 });
  b.site('edge', 58.4, y, 23, PI / 2); form(b, 55.4, y, 25.8, 0, 1.6);
  // Bake these as cold sky light so dayward() can tint them by the hour. The lantern stays warm.
  b.lamp('daylight', [x1 + 2, y + 5, 23], { bare: true, power: 60, reach: 27, color: 0x7ea2ff });
  b.lamp('daylight', [x1 - 9, y + 1.6, 23], { bare: true, power: 9, reach: 15, color: 0x7ea2ff });
  b.lamp('lantern', [40, y + 3, 30], { bare: true, k: 0.6 });
  b.lamp('daylight', [30.4, y + 3.4, 23], { bare: true, power: 13, reach: 14, color: 0x7ea2ff });
}

// What the city looks like from below, to somebody standing on the last ledge: a ceiling of stone and iron, and all the cloud there is.
function rim(b) {
  const y = EDGE, m = 'metal', w = 'brick', stone = 0xb3a797, top = -15.4, foot = -132, x0 = 53.2, x1 = 112, z0 = -97.75, z1 = 143.75, rnd = seeded(6868);
  for (let z = z0; z < z1; z += 11.5) {
    const mid = z + 5.75, way = Math.abs(mid - 23) < 6, lap = Math.round((z - z0) / 11.5) % 2;
    if (way) { b.box([x0 + 0.5, foot, mid], [1.6, y - 1.6 - foot, 11.6], w, { c: stone, bevel: 0 }); b.box([x0 + 0.5, y + 16.8, mid], [1.6, top - y - 16.8, 11.6], w, { c: stone, bevel: 0 }); }
    else { b.box([x0 + 0.5, foot, mid], [1.6, top - foot, 11.6], w, { c: stone, bevel: 0 }); for (const h of [foot + 30, foot + 56, y + 1.5]) { b.box([x0 + 1.2, h, mid], [1.3, 1, 11.6], 'ashlar', { c: tone.lime, bevel: 0 }); if (h < y && lap) for (const s of [-1, 1]) b.box([x0 + 1.05, h + 6, mid + s * 2.4], [0.8, 9, 1.5], 'slate', { c: 0x34333a, bevel: 0 }); } }
    // Buttresses, and the iron that hangs the street from them.
    b.box([x0 + 1.9, foot, z], [3.4, y - 4 - foot, 2.6], 'ashlar', { c: tone.lime, bevel: 0, taper: 0.72 }); b.box([x0 + 1.4, y - 5, z], [2, top - y + 5, 1.7], 'ashlar', { c: tone.lime, bevel: 0 });
    b.box([(x0 + x1) / 2, top - 2.3, z], [x1 - x0, 2.4, 0.9], m, { c: 0x5d564d, bevel: 0 }); b.box([x0 + 12, top - 13.6, z], [30, 0.9, 0.8], m, { c: 0x5d564d, bevel: 0, roll: 0.72 });
    for (let x = 62; x < x1; x += 11.6) b.box([x, top - 0.9, mid], [0.6, 1, 11.6], m, { c: 0x5d564d, bevel: 0 });
  }
  b.lid([x0 - 14, z0, x1, z1], top + 1.6, w, { c: 0x8f8780, t: 1.6 }); for (const x of [71, 88, 101]) b.box([x, top - 3.3, (z0 + z1) / 2], [1.1, 3.4, z1 - z0], m, { c: 0x544d46, bevel: 0 });
  b.box([x1, top - 3.6, (z0 + z1) / 2], [1.6, 7.4, z1 - z0], 'ashlar', { c: tone.lime, bevel: 0 }); for (let z = z0 + 2.9; z < z1; z += 5.75) b.box([x1 + 0.9, top - 3.2, z], [0.7, 6.4, 1.1], 'ashlar', { c: tone.lime, bevel: 0 });
  // Whatever the city has let down on a chain in a hundred years, and never drawn up again.
  for (const [x, z, long, k] of [[66, 44, 20, 1], [84, -22, 26, 2], [95, 66, 19, 1], [74, 78, 33, 0], [104, -46, 24, 2], [70, -52, 15, 1], [90, 104, 28, 2], [61.5, 5, 12, 0], [107, 38, 11, 0], [80, 118, 40, 1], [98, -80, 31, 1]]) {
    b.chain([x, top - 1, z], [x, top - long, z], 0, 1.1, { c: 0x5c5348 });
    if (k === 1) b.turn([x, top - long - 3.4, z], [[2.5, 0], [2.3, 0.5], [1.7, 1.2], [1.35, 2.4], [1.1, 3], [0.3, 3.4]], m, { c: 0x8d7650, sides: 16 });
    if (k === 2) { for (const h of [0, 2.9]) b.box([x, top - long - 3.2 + h, z], [2.2, 0.2, 2.2], m, { c: 0x6b6257, bevel: 0 }); for (const s of [-1, 1]) for (const e of [-1, 0, 1]) { b.box([x + s, top - long - 3.1, z + e], [0.1, 3, 0.1], m, { c: 0x6b6257, bevel: 0 }); b.box([x + e, top - long - 3.1, z + s], [0.1, 3, 0.1], m, { c: 0x6b6257, bevel: 0 }); } }
  }
  // The feet of towers that were begun from above, and stopped where the ground stopped.
  for (const [x, z, h, r] of [[78, -36, 21, 5.4], [94, 58, 15, 4], [70, 96, 27, 6.6], [101, -8, 12, 3.4], [84, 128, 19, 5]]) b.turn([x, top - h, z], [[0.1, 0], [r * 0.2, h * 0.12], [r * 0.34, h * 0.16], [r * 0.26, h * 0.24], [r * 0.62, h * 0.55], [r * 0.7, h * 0.58], [r * 0.64, h * 0.62], [r, h * 0.92], [r * 1.14, h]], 'ashlar', { c: tone.lime, sides: 14 });
}

const { use, place, P, D, box, face, lathe } = tools;
extend({
  // From four arches to a circle: the crossing that carries the glass floor of the plaza.
  crossing({ x, z, half, y, rise, r, top, m, c }) {
    place([x, 0, z]); use(m, c, { ash: 0 });
    const n = 64, k = 7, edge = a => { const s = sin(a), o = cos(a), d = half / Math.max(Math.abs(s), Math.abs(o)), u = Math.abs(s) > Math.abs(o) ? o * d : s * d; return [s * d, y + archHeight(u, half * 2, rise), o * d]; };
    const at = (i, j) => { const a = i * TAU / n, [ex, ey, ez] = edge(a), t = j / k, ease = 1 - (1 - t) ** 1.7; return [x + mix(ex, sin(a) * r, t), mix(ey, top, ease), z + mix(ez, cos(a) * r, t)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) face([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  },
  // A toothed wheel with spokes. `face` is the axis it turns about.
  cog({ at, r, w = 0.3, teeth = 16, face: axis = 'y', turn = 0, c = 0x9a8158, spokes = 6, hub = 0.16 }) {
    if (axis === 'x') place(at, 0, 0, PI / 2); else if (axis === 'z') place(at, 0, PI / 2); else place(at);
    use('metal', c, { ash: 0.1 });
    const rim = r * 0.9, inner = r * 0.74, ring = (a, h, q) => P(sin(a) * q, h, cos(a) * q), n = teeth * 4;
    for (let i = 0; i < n; i++) {
      const a = turn + i * TAU / n, e = turn + (i + 1) * TAU / n, high = i % 4 < 2 ? r : rim, next = (i + 1) % 4 < 2 ? r : rim, top = i % 4 === 1 || i % 4 === 3 ? high : high;
      for (const s of [1, -1]) { const q = [ring(a, s * w / 2, inner), ring(a, s * w / 2, high), ring(e, s * w / 2, high), ring(e, s * w / 2, inner)]; face(s > 0 ? q : q.reverse()); }
      face([ring(a, -w / 2, high), ring(e, -w / 2, high), ring(e, w / 2, high), ring(a, w / 2, high)]); face([ring(e, -w / 2, inner), ring(a, -w / 2, inner), ring(a, w / 2, inner), ring(e, w / 2, inner)]);
      if (high !== next) { const q = [ring(e, -w / 2, rim), ring(e, w / 2, rim), ring(e, w / 2, r), ring(e, -w / 2, r)]; face(high > next ? q : q.reverse()); }
    }
    for (let i = 0; i < spokes; i++) { const a = turn + i * TAU / spokes, o = [P(0, 0, 0), D(sin(a), 0, cos(a)), D(cos(a), 0, -sin(a)), D(0, 1, 0)], q = (d, s, h) => [0, 1, 2].map(k => o[0][k] + o[1][k] * d + o[2][k] * s + o[3][k] * h), t = r * 0.055, d0 = r * hub, d1 = inner + 0.01, v = w * 0.34;
      face([q(d0, t, v), q(d1, t, v), q(d1, -t, v), q(d0, -t, v)].reverse()); face([q(d0, t, -v), q(d1, t, -v), q(d1, -t, -v), q(d0, -t, -v)]); face([q(d0, t, -v), q(d1, t, -v), q(d1, t, v), q(d0, t, v)].reverse()); face([q(d0, -t, -v), q(d1, -t, -v), q(d1, -t, v), q(d0, -t, v)]); }
    lathe([[r * hub * 1.3, -w * 0.7], [r * hub * 1.3, w * 0.7], [r * hub * 0.6, w * 0.9], [r * hub * 0.6, w * 1.3], [0, w * 1.3]], 14); lathe([[0, -w * 1.3], [r * hub * 0.6, -w * 1.3], [r * hub * 0.6, -w * 0.7], [r * hub * 1.3, -w * 0.7]], 14);
  },
  // A case of books: frame, boards, and spines that do not quite line up.
  books({ at, yaw, w, h, d, seed }) {
    const rnd = seeded(seed * 71 + 5), rows = Math.max(2, Math.round(h / 0.62)), step = (h - 0.3) / rows;
    place(at, yaw); use('timber', 0x5f4b3c);
    for (const s of [-1, 1]) box(s * (w / 2 - 0.04) - 0.04, 0, -d / 2, s * (w / 2 - 0.04) + 0.04, h, d / 2, 0.01); box(-w / 2 - 0.05, h - 0.14, -d / 2, w / 2 + 0.05, h + 0.04, d / 2 + 0.06, 0.03); face([P(-w / 2, 0, -d / 2 + 0.03), P(w / 2, 0, -d / 2 + 0.03), P(w / 2, h, -d / 2 + 0.03), P(-w / 2, h, -d / 2 + 0.03)]);
    for (let k = 0; k <= rows; k++) face([P(-w / 2, 0.1 + k * step, d / 2 - 0.02), P(w / 2, 0.1 + k * step, d / 2 - 0.02), P(w / 2, 0.1 + k * step, -d / 2), P(-w / 2, 0.1 + k * step, -d / 2)]);
    for (let k = 0; k <= rows; k++) face([P(-w / 2, 0.06 + k * step, d / 2 - 0.02), P(w / 2, 0.06 + k * step, d / 2 - 0.02), P(w / 2, 0.1 + k * step, d / 2 - 0.02), P(-w / 2, 0.1 + k * step, d / 2 - 0.02)]);
    const dye = [0x7a4a3c, 0x4f5f78, 0x6f6a48, 0x5d4a66, 0x8a7356, 0x4c5a4c, 0x8a5a4a, 0x3f4656];
    for (let k = 0; k < rows; k++) {
      let x = -w / 2 + 0.1; const base = 0.1 + k * step, room = step - 0.09;
      while (x < w / 2 - 0.16) {
        if (rnd() < 0.05) { x += 0.12 + rnd() * 0.3; continue; }
        const t = 0.05 + rnd() * 0.07, high = room * (0.66 + rnd() * 0.32), out = d / 2 - 0.07 - rnd() * 0.07; use('plaster', dye[Math.floor(rnd() * 8)]);
        face([P(x, base, out), P(x + t, base, out), P(x + t, base + high, out), P(x, base + high, out)]); use('plaster', 0xb9ac90); face([P(x, base + high, out), P(x + t, base + high, out), P(x + t, base + high, out - 0.2), P(x, base + high, out - 0.2)]);
        if (rnd() < 0.3) { use('metal', 0xc79a55); face([P(x + 0.004, base + high * 0.74, out + 0.003), P(x + t - 0.004, base + high * 0.74, out + 0.003), P(x + t - 0.004, base + high * 0.8, out + 0.003), P(x + 0.004, base + high * 0.8, out + 0.003)]); }
        x += t + 0.004;
      }
    }
  },
});
