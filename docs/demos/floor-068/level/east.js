// The east side: the foundling court, a street filled to its eaves with ash, and the White Tower · MIT · AI-assisted · @5000user5000
import { bellLiftRadius, liftLanding, house, chimney, lampPost, rungs, lanternAt, wallLamp, candles, brazier, arcade, banner, pinnacle, drumWall, helixRail, gable, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';
import { ripple } from './plan.js';
const ALLEY = 0.54; // One step above the footing of the tower. Any higher, and there is no way back up from there.

export const COURT = 5, ASH = 9.2;
export const white = { x: 46, z: -36, r: 9, gate: 15, top: 42 };

export function east(b) {
  b.in('east', court);
  b.in('east', foundling);
  b.in('roofs', ridge);
  b.in('tower', whiteTower);
}

function court(b) {
  const y = COURT;
  b.zone('foundling', { name: ['育幼庭', 'Foundling Court'], r: [34.5, -17, 68, 26], y: [-1, 17] });
  // Up from the plaza between two blind houses.
  b.floor([34.2, 3.6, 36.2, 8.4], 0, 'flag', { c: tone.ash }); b.ramp([36.2, 0, 6], [44, y, 6], 4.8, 'flag', { c: tone.lime, solid: -1.2 });
  house(b, [35.2, -14, 44, 3.6], 0, { front: 's', faces: 'se', party: 'w', floors: 4, seed: 501, lit: 0.12, ground: 4.4 }); house(b, [35.2, 8.4, 44, 25], 0, { front: 'n', faces: 'ne', party: 'w', floors: 4, seed: 502, lit: 0.1, ground: 4.4 });
  for (const [x, up] of [[36.6, 0], [43.6, y]]) b.wall([x, 3.5], [x, 8.5], up, 6.2, 'ashlar', { t: 0.7, c: tone.lime, cornice: 0.8, holes: [{ at: 2.5, w: 3.3, h: 4.3, sill: 0, rise: 2.4 }] });
  wallLamp(b, 40, 6.4, 3.75, 0); wallLamp(b, 42.6, 8.2, 8.3, PI);
  b.floor([44, -4, 68, 26], y, 'cobble', { c: 0xc9c6c4, t: 1, wet: 0.7, side: 'brick' });
  house(b, [44, 26, 56.4, 36], y, { front: 'n', faces: 'n', floors: 3, seed: 503, lit: 0.14, dormers: 1 }); house(b, [56.4, 26, 68.5, 35], y, { front: 'n', faces: 'n', floors: 2, seed: 504, lit: 0.1, dormers: 2, door: false });

  b.wall([43.9, -4], [45.4, -4], y, 3.6, 'brick', { t: 0.5, c: tone.grey }); b.wall([65.8, -4], [68.2, -4], y, 4.2, 'brick', { t: 0.5, c: tone.grey }); b.wall([44, 26.2], [44, 24.8], y, 4.6, 'brick', { t: 0.5, c: tone.grey });
  // The covered walk on the east side, and behind it the street that is not there any more.
  arcade(b, [64, 1.6], [64, 24.4], y, 6, { h: 3, top: 3.7, pier: 0.8, c: tone.lime, t: 0.6, cornice: 0.7 });
  b.wall([68, 0], [68, 26], y, 4.1, 'brick', { t: 0.8, c: tone.grey, holes: [4, 11.5, 19].map(at => ({ at, w: 1.5, h: 2.4, sill: 0.9, rise: 1, shut: true, frameM: 'ashlar', frameC: tone.lime })) });
  b.wall([64, 1.4], [68, 1.4], y, 4.1, 'brick', { t: 0.6, c: tone.grey }); b.wall([68, 25.6], [44, 25.6], y, 0.4, 'ashlar', { t: 0.4, c: tone.lime, solid: false });
  b.ramp([63.1, 8.72, 13], [68.4, 9.24, 13], 24.8, 'slate', { smooth: true, t: 0.24, side: 'timber' });
  for (const z of [5.4, 13, 20.6]) { lanternAt(b, 66, y + 2.5, z, { size: 0.8, k: 0.55 }); b.chain([66, 8.7, z], [66, y + 3, z], 0, 0.07); }
  for (const z of [3, 9.3, 16.9]) b.prop('bench', [67.2, y, z], -PI / 2, 1, { solid: [1.7, 0.6, 0.6] });
  // The drift that has climbed on to its roof.
  b.dunes([52.5, 20.4, 64.4, 25.6], (x, z) => { const up = clamp((x - 53) / 10.2, 0, 1), side = clamp((z - 20.4) / 2.4, 0, 1); return y - 0.05 + (3.95 * up ** 1.15 + 0.18 * ripple(x, z, 1.7)) * (side * side * (3 - 2 * side)); }, { step: 0.9, m: 'cobble' });

  // A tree that children climbed, a swing that still moves.
  b.tree(52.6, y, 9.4, 11, 17, { c: 0x857a73 }); b.rope([52.7, y + 4.6, 9.5], [57.2, y + 5.3, 10.3], -0.3, 0.13, 'timber', { n: 8, c: 0x6d625c });
  b.ring(52.6, 9.4, 1.5, 2, y + 0.42, 'ashlar', { c: tone.lime, t: 0.6 }); b.ring(52.6, 9.4, 0, 1.5, y + 0.3, 'ash', { t: 0.4 });
  b.swing('swing', [56.3, y + 5.2, 10.15], () => { for (const s of [-1, 1]) b.rope([56.3, y + 5.2, 10.15 + s * 0.3], [56.3, y + 0.62, 10.15 + s * 0.3], 0, 0.018, 'timber', { n: 1, c: 0xa89a84 }); b.box([56.3, y + 0.58, 10.15], [0.26, 0.05, 0.78], 'plank', { c: tone.wood }); });
  b.site('swing', 56.3, y, 10.2);
  b.prop('fountain', [49.6, y, 19], 0, 0.8, { solid: 1.5, high: 0.9 });
  for (const [x, z] of [[47.4, 1.2], [61, 0.4], [47.6, 23.6], [60.4, 15.6]]) lampPost(b, x, y, z, { h: 3.2 });
  // What they were playing with.
  const rnd = seeded(417);
  for (let i = 0; i < 16; i++) b.box([57.6 + rnd() * 3.4, y, 5.4 + rnd() * 3.4], [0.16, 0.16, 0.16], 'timber', { c: [0x8a5648, 0x5c6f86, 0x9b8a5c, 0x6f7f60][i % 4], yaw: rnd() * 3 });
  for (let i = 0; i < 3; i++) b.box([59.2, y + 0.16 * i, 7.2], [0.18, 0.16, 0.18], 'timber', { c: [0x8a5648, 0x5c6f86, 0x9b8a5c][i], yaw: i * 0.4 });
  b.trim(() => { b.rope([58.4, y + 2.2, 0.6], [47.6, y + 2.4, 2.4], 0.35, 0.012, 'timber', { n: 10 }); for (let i = 0; i < 7; i++) { const t = 0.12 + i * 0.12; b.cloth([mix(58.4, 47.6, t), y + 2.02 - 0.9 * t * (1 - t), mix(0.6, 2.4, t)], [mix(58.4, 47.6, t + 0.05), y + 2.02 - 0.9 * t * (1 - t), mix(0.6, 2.4, t + 0.05)], 0.7, [0xb8b2a6, 0x7b8597, 0x9a7f78][i % 3], { tail: 'torn' }); } });
  candles(b, 57.2, y + 0.01, -2.6, 11, 0.5, 91); candles(b, 53.8, y + 0.01, -2.9, 8, 0.4, 92); candles(b, 51.4, y + 0.44, 10.9, 6, 0.3, 93, { k: 0.5 });
  for (const [x, z, rx, h, rz] of [[45.4, 13, 1.4, 0.6, 4], [45.6, 22, 1.8, 0.9, 2.6], [62.6, 5, 1, 0.4, 2.4], [49, -3, 3, 0.4, 1], [62, -3, 2.6, 0.5, 1]]) b.heap(x, y - 0.03, z, rx, h, rz, 'ash');
}

// The house itself: its front door is barred from the inside, and somebody in there is crying.
function foundling(b) {
  const y = COURT, up = 8.6, loft = 11.9, [x0, z0, x1, z1] = [45, -17, 66, -4], inner = { m: 'plaster', c: 0xc9bfae }, dark = { c: 0x3b4c6e, glow: 0.12, plain: true };
  b.floor([x0, z0, x1, z1], y + 0.05, 'plank', { c: 0xa99a88, t: 0.6 });
  b.floor([x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3], up, 'plank', { c: 0xa99a88, t: 0.3, side: 'timber', cuts: [[46, -12.8, 48.4, -6.2]] });
  b.floor([x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3], loft, 'plank', { c: 0x9d8f80, t: 0.3, side: 'timber', cuts: [[62.7, -15.4, 65, -9]] });
  const win = (at, sill = 1.05) => ({ at, w: 1.2, h: 1.75, sill, rise: 0.6, glass: dark, frame: 'front', frameM: 'ashlar', frameC: tone.bone });
  const sides = [[[x0, z1 - 0.3], [x1, z1 - 0.3], [2.6, 6.2, 14.8, 18.4], 's'], [[x1, z0 + 0.3], [x0, z0 + 0.3], [2.6, 7, 14, 18.4], 'n'], [[x0 + 0.3, z0], [x0 + 0.3, z1], [], 'w'], [[x1 - 0.3, z1], [x1 - 0.3, z0], [3.4, 9.6], 'e']];
  for (const [p, q, at, side] of sides) {
    b.wall(p, q, y, up - y, 'brick', { t: 0.6, c: tone.lime, back: inner, plinth: 1, caps: false, holes: [...at.map(k => win(k)), ...(side === 's' ? [{ at: 10.5, w: 1.7, h: 2.6, sill: 0, rise: 0.8, frameM: 'ashlar', frameC: tone.bone }] : [])] });
    b.wall(p, q, up, loft - up, 'plaster', { t: 0.5, c: 0xb9b2aa, back: inner, caps: false, holes: at.map(k => ({ at: k, w: 1, h: 1.5, sill: 1, flat: true, glass: dark, frame: 'front', frameM: 'timber', frameC: tone.wood })) });
    const len = hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len, yaw = atan2(-dz, dx), nx = -dz * 0.3, nz = dx * 0.3;
    for (const h of [up, loft - 0.22]) b.box([(p[0] + q[0]) / 2 + nx, h, (p[1] + q[1]) / 2 + nz], [len, 0.24, 0.14], 'timber', { yaw, c: tone.wood });
    b.trim(() => { for (let i = 0; i <= round(len / 1.9); i++) { const s = clamp(i * 1.9, 0.12, len - 0.12); if (at.some(k => Math.abs(k - s) < 0.7)) continue; b.box([p[0] + dx * s + nx, up + 0.2, p[1] + dz * s + nz], [0.18, loft - up - 0.4, 0.13], 'timber', { yaw, c: tone.wood }); } });
  }
  b.door('foundling', [55.5, y, z1 - 0.3], [1.66, 2.55, 0.14], 0, { from: 'n', style: 'plank', name: ['育幼庭的門', 'Foundling House door'] });
  banner(b, 52.6, y + 5.6, z1 + 0.1, 0, 1, 2.4, 0x3e5270, { crest: 1 });

  // Under the roof. One dormer on the north side has lost its shutters.
  const ridge = 17.3, mid = (z0 + z1) / 2, gap = [58.5, 61.5];
  for (const [a, e] of [[x0, gap[0]], [gap[1], x1]]) b.roof([a, z0, e, z1], loft, ridge - loft, 'slate', { along: 'x', eave: 0.5, walk: true, c: 0xd3d6de });
  gable(b, [x0 + 0.2, z0], [x0 + 0.2, z1], loft, ridge - loft - 0.1, 'plaster', { c: 0xb9b2aa, back: inner }); gable(b, [x1 - 0.2, z1], [x1 - 0.2, z0], loft, ridge - loft - 0.1, 'plaster', { c: 0xb9b2aa, back: inner });
  b.ramp([60, ridge, mid], [60, loft - 0.42, z1 + 0.5], 3.06, 'slate', { smooth: true, t: 0.3, c: 0xd3d6de, side: 'timber' });
  for (const s of [0, 1]) b.wall(s ? [gap[s], mid] : [gap[s], z0], s ? [gap[s], z0] : [gap[s], mid], loft, 4.6, 'plaster', { t: 0.24, c: 0xaaa39c, back: inner, top: s ? [[0, 5.2], [mid - z0 - 0.4, 3.7], [mid - z0, 3.7]] : [[0, 3.7], [0.4, 3.7], [mid - z0, 5.2]], solid: false });
  b.block(gap[0], loft, z0 + 2.4, 0.24, loft + 4, 4.8); b.block(gap[1], loft, z0 + 2.4, 0.24, loft + 4, 4.8);
  b.ramp([60, loft + 3.8, z0 - 0.4], [60, ridge - 0.1, mid], 3.5, 'slate', { smooth: true, t: 0.22, c: 0xd3d6de, side: 'timber' });
  b.wall([gap[1], z0 + 0.12], [gap[0], z0 + 0.12], loft, 3.7, 'timber', { t: 0.2, c: tone.wood, solid: false, holes: [{ at: 1.5, w: 1.7, h: 2.3, sill: 1.1, flat: true, frameM: 'timber', frameC: tone.dark, frameW: 0.14 }] });
  b.block(60, loft, z0 + 0.12, 3, loft + 1.1, 0.24); for (const x of [58.8, 61.2]) b.block(x, loft, z0 + 0.12, 0.66, loft + 3.7, 0.24);
  for (let i = 0; i < 7; i++) { const x = x0 + 1.6 + i * 3; if (x > 57.6 && x < 62.4) continue; for (const s of [-1, 1]) { const l = hypot(6.2, 5.2); b.box([x, loft + 0.02, mid + s * 6.2], [0.18, l, 0.2], 'timber', { c: tone.dark, tilt: -s * atan2(6.2, 5.2) }); } b.box([x, loft + 2.6, mid], [0.16, 0.2, 6.4], 'timber', { c: tone.dark }); }

  // Stairs, partitions and what is left in the rooms.
  b.ramp([47.2, y + 0.05, -5.4], [47.2, up, -12.8], 1.9, 'plank', { c: tone.oak, t: 0.24 }); b.rail([48.3, y + 0.05, -5.6], [48.3, up, -12.6], 'timber', { h: 0.95 });
  b.rail([48.45, up, -6.2], [48.45, up, -12.6], 'timber', { h: 0.95 }); b.rail([46, up, -6.1], [48.4, up, -6.1], 'timber', { h: 0.95 });
  b.ramp([63.8, up, -16], [63.8, loft, -9], 1.9, 'plank', { c: tone.oak, t: 0.24 }); b.rail([62.6, up, -15.8], [62.6, loft, -9.2], 'timber', { h: 0.95 }); b.rail([62.6, loft, -15.4], [62.6, loft, -9], 'timber', { h: 0.95 }); b.rail([62.6, loft, -15.5], [65, loft, -15.5], 'timber', { h: 0.95 });
  b.wall([51.6, z1 - 0.6], [51.6, z0 + 0.6], y + 0.05, up - y - 0.35, 'plaster', { t: 0.28, c: inner.c, holes: [{ at: 4.2, w: 1.2, h: 2.2, sill: 0, flat: true, frameM: 'timber', frameC: tone.oak, frameW: 0.16 }] });
  b.site('notches', 52.2, y + 0.05, -9.4, PI / 2);
  b.trim(() => { for (let i = 0; i < 14; i++) b.box([51.83, y + 0.72 + i * 0.062 + (i % 3) * 0.012, -9.44 - (i % 2) * 0.06], [0.02, 0.012, 0.1], 'timber', { c: 0x2b211b, bevel: 0 }); });
  for (let i = 0; i < 5; i++) for (const s of [0, 1]) bed(b, 53.6 + i * 2.5, y + 0.05, s ? -15.3 : -6.3, s ? 0 : PI, i === 3 && s);
  b.site('bed417', 61.1, y + 0.05, -13.7, PI);
  b.turn([58.8, y + 0.05, -10.6], [[0.42, 0], [0.42, 0.1], [0.34, 0.16], [0.38, 0.9], [0.3, 1.1], [0.1, 1.16], [0.1, 3.5]], 'metal', { c: 0x4c4a4c, solid: 0.42 });
  for (const [x, z, s] of [[53.4, -10.8, 0.4], [64.6, -10.6, 1.4]]) { b.box([x, y + 0.05, z], [0.9, 0.55, 0.5], 'plank', { c: tone.oak, yaw: s, solid: true }); candles(b, x, y + 0.6, z, 4, 0.16, x * 7, { k: 1.5 }); }
  wallLamp(b, 51.78, y + 2.3, -13.2, PI / 2, { size: 0.7, out: 0.4 }); b.chain([61.2, up - 0.35, -10.6], [61.2, y + 2.75, -10.6], 0, 0.06); lanternAt(b, 61.2, y + 2.2, -10.6, { size: 0.8 });
  b.trim(() => { b.rope([52.2, y + 2.3, -4.9], [52.2, y + 2.3, -7.6], 0, 0.02, 'timber', { n: 1 }); });
  // The schoolroom above: small benches, a slate, coats nobody came back for.
  for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { b.box([54 + r * 2.4, up, -10.5 + s * 2.6], [0.5, 0.56, 3], 'plank', { c: tone.oak, solid: true }); b.box([53.4 + r * 2.4, up, -10.5 + s * 2.6], [0.24, 0.32, 3], 'plank', { c: tone.wood }); }
  b.box([50.4, up + 0.8, -10.5], [0.1, 1.5, 3.4], 'timber', { c: tone.wood }); b.box([50.47, up + 0.88, -10.5], [0.02, 1.34, 3.2], 'slate', { c: 0x53565e, bevel: 0 }); lanternAt(b, 51.4, up, -13.4, { size: 0.8, k: 1 }); b.chain([57.6, loft - 0.35, -10.5], [57.6, up + 2.75, -10.5], 0, 0.06); lanternAt(b, 57.6, up + 2.2, -10.5, { size: 0.8 });
  b.trim(() => { for (let i = 0; i < 9; i++) b.cloth([53.6 + i * 0.86, up + 1.42, -4.85], [54.05 + i * 0.86, up + 1.42, -4.85], 0.85, [0x5b6478, 0x7a5a52, 0x6b6e60, 0x807264][i % 4], { sag: 0.05 }); b.box([57.2, up + 1.4, -4.72], [8, 0.1, 0.06], 'timber', { c: tone.oak }); });
  b.box([60.8, up, -6.4], [0.5, 1.9, 2.2], 'plank', { c: tone.wood, solid: true }); b.prop('crate_open', [49.6, up, -15.4], 0.3, 1, { solid: 0.6 });
  // Loft: trunks and a lamp somebody keeps filled.
  b.prop('crate_stack', [47.2, loft, -8.4], 0.3, 0.9, { solid: 0.8 }); b.prop('sacks', [50.2, loft, -13.6], 1.2, 1, { solid: 0.7 }); lanternAt(b, 55.8, loft, -12.4, { size: 0.8, k: 0.55 });
  for (let i = 0; i < 4; i++) b.heap(59.4 + i * 0.5, loft - 0.02, -15.6 + i * 0.7, 1 - i * 0.15, 0.24, 1, 'ash', { inside: true });
  // The painters' gantry along the north eaves.
  b.floor([56.6, -20.4, 64.6, -17.5], 13, 'plank', { c: tone.oak, t: 0.18, side: 'timber' }); b.floor([59.1, -17.5, 60.9, -16.9], 13, 'plank', { c: tone.wood, t: 0.1, side: 'timber' });
  for (const x of [57, 60.6, 64.2]) { b.box([x, -1.2, -20.1], [0.22, 14, 0.22], 'timber', { c: tone.wood }); b.box([x, 12.6, -18.9], [0.2, 0.22, 3], 'timber', { c: tone.wood }); }
  b.rail([56.7, 13, -20.3], [64.6, 13, -20.3], 'timber', { h: 1 }); b.rail([56.7, 13, -20.3], [56.7, 13, -17.4], 'timber', { h: 1 }); lanternAt(b, 57.2, 13, -18, { size: 0.8 });
}
const round = Math.round;
// A child's bed. Number 417's blanket is folded.
function bed(b, x, y, z, yaw, folded) {
  const at = (u, v, h) => [x + cos(yaw) * u + sin(yaw) * v, y + h, z - sin(yaw) * u + cos(yaw) * v];
  b.box(at(0, 0, 0.16), [0.86, 0.14, 1.6], 'timber', { yaw, c: tone.wood }); b.block(x, y, z, 0.86, y + 0.62, 1.6, yaw);
  for (const u of [-0.4, 0.4]) for (const v of [-0.77, 0.77]) b.box(at(u, v, 0), [0.08, v < 0 ? 0.86 : 0.5, 0.08], 'timber', { yaw, c: tone.wood });
  b.box(at(0, -0.77, 0.5), [0.8, 0.26, 0.05], 'plank', { yaw, c: tone.oak }); b.box(at(0, 0, 0.3), [0.78, 0.14, 1.5], 'cloth', { yaw, c: 0xb9b2a4, bevel: 0.05 }); b.box(at(0, -0.56, 0.43), [0.5, 0.1, 0.28], 'cloth', { yaw, c: 0xcfc9bc, bevel: 0.05 });
  if (folded) b.box(at(0, 0.5, 0.44), [0.56, 0.12, 0.34], 'cloth', { yaw, c: 0x5f77a8, bevel: 0.03 }); else b.box(at(0, 0.18, 0.42), [0.84, 0.07, 1.06], 'cloth', { yaw, c: [0x6a6470, 0x74665c, 0x5d6672][Math.abs(round(x * 3 + z)) % 3], bevel: 0.03 });
}

// Only the roofs are left of this street. Everything lower is under the ash.
const roofs = [
  { r: [72.5, 9, 82, 23], along: 'z', eave: 10, rise: 4.4, seed: 1 }, { r: [87.4, 3, 97.4, 21], along: 'z', eave: 11.3, rise: 4.8, seed: 2 }, { r: [72, -8.6, 85, 2], along: 'x', eave: 10.1, rise: 4.5, seed: 3 },
  { r: [89, -16.4, 99, -2.4], along: 'z', eave: 11.7, rise: 4.8, seed: 4 }, { r: [71.4, -20.6, 84.4, -12], along: 'x', eave: 11.5, rise: 3.4, seed: 5 },
];
export function ashAt(x, z) {
  let h = ASH - 0.1 + ripple(x, z, 7) * 0.5 + ripple(x, z, 2.3) * 0.14;
  // Drifts: against the south side of the third roof, the north end of the second and the west side of the fifth.
  const bank = (cx, cz, rx, rz, high) => { const d = hypot((x - cx) / rx, (z - cz) / rz); if (d < 1) h += high * (1 - d * d) ** 2; };
  bank(80, 3.6, 6, 3.4, 0.9); bank(92, 22, 6, 4, 2.2); bank(86.4, -7, 3.4, 7, 0.8); bank(99, 8, 3.4, 10, 1.6); bank(70, -9, 3, 6, 0.5);
  return x < 69.5 ? mix(ASH, h, clamp((x - 68) / 1.5, 0, 1)) : h;
}
function ridge(b) {
  b.zone('ridge', { name: ['屋脊街', 'Ridge Street'], r: [56, -28, 101, 27], y: [7.5, 22] });
  b.dunes([68, -26.6, 100.4, 26.4], ashAt, { step: 1.25, m: 'ash', c: 0xc6c6cc }); b.dunes([65.7, -20.6, 68, -3.9], ashAt, { step: 1.15, m: 'ash', c: 0xc6c6cc }); b.floor([44, -28.4, 70, -16.8], ALLEY, 'cobble', { c: 0xb6b4b8, t: 1.8 });
  for (const k of roofs) buried(b, k);
  // Around the edge the fronts of taller houses still stand, with nothing behind them.
  const shell = (p, q, h, seed, skip = []) => { const rnd = seeded(seed), len = hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(len / 2.6); b.wall(p, q, ASH - 1.6, h + 1.6, rnd() < 0.5 ? 'brick' : 'plaster', { t: 0.6, c: [tone.lime, 0xb9b2aa][seed % 2], top: Array.from({ length: n + 1 }, (_, i) => [len * i / n, h + 1.6 - rnd() * 3.4]), holes: Array.from({ length: n }, (_, i) => skip.includes(i) || rnd() < 0.2 ? null : { at: len * (i + 0.5) / n, w: 1.1, h: 1.7, sill: 2.1, flat: true, shut: true, frameM: 'timber', frameC: tone.wood, bars: rnd() < 0.3 }).filter(Boolean) }); };
  shell([100.3, 26.4], [100.3, 4], 7.4, 61); shell([100.3, 4], [100.3, -26.4], 6.2, 62); shell([100.4, 26.3], [84, 26.3], 6.6, 63); shell([84, 26.3], [68, 26.3], 5.2, 64);
  b.rail([68.4, ASH, -26.2], [100, ASH, -26.2], 'parapet', { c: tone.lime, h: 0.95 });
  // Planks from ridge to ridge.
  const plank = (p, q, w = 1.1, rope = true) => { b.ramp(p, q, w, 'plank', { smooth: true, t: 0.09, c: tone.oak }); if (rope) b.trim(() => { const yaw = atan2(q[0] - p[0], q[2] - p[2]); for (const s of [-1, 1]) { const o = [cos(yaw) * s * w * 0.5, -sin(yaw) * s * w * 0.5]; b.rope([p[0] + o[0], p[1] + 0.8, p[2] + o[1]], [q[0] + o[0], q[1] + 0.8, q[2] + o[1]], 0.25, 0.018, 'timber', { n: 8, c: 0xa89a84 }); } }); };
  plank([78.4, 13.6, -4.4], [78, 14.1, -14.6]); plank([92.4, 16.06, 3.4], [94, 16.44, -2.8]); plank([82, 12.9, -2.4], [90.2, 13.2, -5.4]); plank([76.9, 14.36, 9.4], [77.4, 14.5, -1.9]);
  // The watch platform. From here the bell-ringers went over to the tower.
  b.floor([57, -27, 70, -20.4], 15, 'plank', { c: tone.oak, t: 0.5, side: 'timber' }); b.floor([66, -20.4, 70, -17.5], 15, 'plank', { c: tone.oak, t: 0.4, side: 'timber' });
  b.ramp([66, 15, -19], [62.6, 13, -19], 2.4, 'plank', { c: tone.oak, t: 0.2 });
  b.wall([57.4, -20.8], [70, -20.8], -1.2, 15.6, 'brick', { t: 0.7, c: tone.lime, holes: [{ at: 3, w: 1, h: 1.7, sill: 10.4, flat: true, shut: true }] }); b.wall([69.8, -20.4], [69.8, -27], -1.2, 15.6, 'brick', { t: 0.7, c: tone.lime }); b.wall([70, -26.8], [57, -26.8], -1.2, 15.6, 'brick', { t: 0.7, c: tone.lime, holes: [4, 8.6].map(at => ({ at, w: 1.2, h: 2, sill: 12, rise: 0.7, glass: { c: 0xffb263, glow: 0.9, plain: true } })) }); b.wall([57.3, -27], [57.3, -20.4], -1.2, 15.6, 'brick', { t: 0.7, c: tone.lime });
  b.rail([70, 15, -26.8], [61.4, 15, -26.8], 'timber', { h: 1 }); b.rail([57.2, 15, -20.6], [57.2, 15, -22.4], 'timber', { h: 1 }); b.rail([57.2, 15, -20.6], [65.8, 15, -20.6], 'timber', { h: 1 }); b.rail([69.8, 15, -27], [69.8, 15, -20.8], 'timber', { h: 1 }); b.rail([66.1, 15, -17.6], [69.9, 15, -17.6], 'timber', { h: 1 });
  plank([71.4, 14.92, -16.3], [69.6, 15, -18.6], 1.5, false);
  brazier(b, 67.6, 15, -25.2); b.prop('crate_stack', [68.6, 15, -22.4], 0.4, 1, { solid: 0.9 }); b.prop('barrel', [59.4, 15, -21.6], 0, 1, { solid: 0.42 }); b.prop('barrel', [60.3, 15, -21.4], 0.7, 1, { solid: 0.42 });
  b.site('watch', 65, 15, -23.6);
  // Whoever slips off the edge here may live. There are rungs back up, and a lamp to find them by.
  b.wall([65.92, -20.5], [65.92, -16.9], 0.6, ASH - 0.8, 'brick', { t: 0.3, c: tone.lime, solid: false }); b.block(65.92, 0.6, -18.7, 0.3, ASH - 0.3, 3.6);
  b.ladder('alley', 65.62, -18.4, ALLEY, ASH + 0.02, -PI / 2, { name: ['巷底的鐵梯', 'Rungs from the alley'] }); rungs(b, 65.72, -18.4, ALLEY, ASH, -PI / 2); lanternAt(b, 65.2, ALLEY, -19.7, { size: 0.9, k: 1.1 });
  // The gangway over the drop.
  const n = Math.SQRT1_2, p = [white.x + n * 16.9, 15, white.z + n * 16.9], q = [white.x + n * 8.9, 15, white.z + n * 8.9];
  b.ramp(p, q, 2, 'plank', { smooth: true, t: 0.16, c: tone.oak });
  for (const s of [-1, 1]) { const o = [n * s, -n * s]; b.rail([p[0] + o[0], 15, p[2] + o[1]], [q[0] + o[0], 15, q[2] + o[1]], 'timber', { h: 1 }); b.rope([p[0] + o[0], 14.8, p[2] + o[1]], [q[0] + o[0], 12.6, q[2] + o[1]], 0.6, 0.06, 'timber', { n: 8 }); }
  lanternAt(b, p[0] + 1.5, 15.9, p[2] - 1.2, { size: 0.9 }); b.box([p[0] + 1.5, 15, p[2] - 1.2], [0.3, 0.9, 0.3], 'timber', { c: tone.wood, solid: true });
  for (const [x, z] of [[70.4, 8], [84.6, 13], [86, -1], [87, -19], [70, -11.4]]) { b.box([x, ashAt(x, z) - 0.6, z], [0.12, 2.6, 0.12], 'timber', { c: tone.wood, roll: 0.08 }); lanternAt(b, x + 0.3, ashAt(x, z) + 1.25, z, { size: 0.8 }); }
  b.trim(() => { for (const [p0, q0, k] of [[[77.2, 14.6, 16], [92.4, 16.3, 12], 9], [[78, 14.8, -3], [94, 16.7, -9], 8]]) { b.rope(p0, q0, 1.4, 0.02, 'metal', { n: 14, c: 0x33363d, sway: 0.4 }); for (let i = 1; i < k; i++) { const t = i / k; b.cloth([mix(p0[0], q0[0], t) - 0.35, mix(p0[1], q0[1], t) - 5.6 * t * (1 - t), mix(p0[2], q0[2], t)], [mix(p0[0], q0[0], t) + 0.35, mix(p0[1], q0[1], t) - 5.6 * t * (1 - t), mix(p0[2], q0[2], t)], 0.9, i % 3 ? 0x5a6280 : 0x73414a, { tail: 'torn', crest: 0 }); } } });
}
function buried(b, { r: [x0, z0, x1, z1], along, eave, rise, seed }) {
  const rnd = seeded(seed * 97), m = seed % 2 ? 'plaster' : 'brick', c = seed % 2 ? 0xb7aea4 : tone.lime, base = ASH - 1.8;
  b.block((x0 + x1) / 2, base - 1, (z0 + z1) / 2, x1 - x0, eave - 0.3, z1 - z0);
  for (const [p, q] of [[[x0, z1], [x1, z1]], [[x1, z0], [x0, z0]], [[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) { const len = hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(len / 2.8); b.wall(p, q, base, eave - base, m, { t: 0.3, c, solid: false, holes: Array.from({ length: n }, (_, i) => ({ at: len * (i + 0.5) / n, w: 0.95, h: 1.3, sill: eave - base - 1.62, flat: true, shut: true, glass: { c: rnd() < 0.3 ? 0xffb263 : 0x31405c, glow: rnd() < 0.3 ? 0.9 : 0.05, plain: true }, frame: 'front', frameM: 'timber', frameC: tone.wood })) }); }
  b.roof([x0, z0, x1, z1], eave, rise, 'slate', { along, walk: true, wall: m, wallC: c, eave: 0.5, c: [0xffffff, 0xd9dde6, 0xc9ccd6][seed % 3] });
  chimney(b, along === 'x' ? mix(x0, x1, 0.8) : mix(x0, x1, 0.3), eave + rise * 0.3, along === 'x' ? mix(z0, z1, 0.3) : mix(z0, z1, 0.75), rise * 0.9 + 1, rnd);
  b.block(along === 'x' ? mix(x0, x1, 0.8) : mix(x0, x1, 0.3), eave, along === 'x' ? mix(z0, z1, 0.3) : mix(z0, z1, 0.75), 0.95, eave + rise * 1.2 + 1, 0.8);
}

// The lift has its own bay outside the spiral. The eastern arch opens onto
// both landings, with a view down the cliff between the stone uprights.
function counterweight(b) {
  const { z, top } = white, x = white.x + 12, r = bellLiftRadius, c = tone.lime;
  const post = r + 0.55, edge = post + 0.2, roof = (post + 0.38) * Math.SQRT2;
  const shaft = { x, z, r }, deck = [x - 3.6, z - edge, x + edge, z + edge];
  b.box([x - 0.9, -5.6, z], [4.05, 5, 2.75], 'ashlar', { c, taper: 1.34 });
  b.box([x - 2.1, -9, z], [2.8, 3.4, 1.8], 'ashlar', { c, taper: 1.5 });
  for (const y of [0, top]) {
    liftLanding(b, deck, y - 0.015, shaft, { c, t: 0.65 });
    b.lamp('lantern', [x - 0.7, y + 2.8, z], { bare: true, power: 8, reach: 5 });
    b.rail([x + post, y, z - post], [x + post, y, z + post], 'gothic', { c });
    for (const s of [-1, 1]) {
      const u = z + s * post;
      b.rail([x - 3.5, y, u], [x + post, y, u], 'gothic', { c });
      if (y === top) b.rail([x - 3.5, y, u], [x - 3.5, y, z + s * 3.52], 'gothic', { c });
      b.box([x - post - 0.26, y + 1.1, u], [0.74, 0.12, 0.45], 'ashlar', { c });
      lanternAt(b, x - post - 0.42, y + 1.22, u, { k: 0.8 });
    }
  }
  for (const s of [-1, 1]) {
    const u = z + s * post;
    for (const v of [x - post, x + post]) {
      b.box([v, 0, u], [0.36, top + 4.6, 0.36], 'ashlar', { c, bevel: 0.06, solid: true });
      for (const y of [0, 14, 27, top, top + 4]) b.box([v, y, u], [0.46, 0.26, 0.46], 'metal', { c: tone.iron, bevel: 0.04 });
    }
    for (const y of [14, 27, top + 4]) b.box([x, y, u], [post * 2, 0.3, 0.28], 'timber', { c: tone.dark });
  }
  b.turn([x, top + 4.35, z], [[0, 0], [roof, 0], [roof, 0.22], [0.72, 2.3], [0, 3.1]], 'slate', { sides: 4, yaw: PI / 4, flat: true, c: 0xb5bbcf });
  b.turn([x, top + 7.05, z], [[0.22, 0], [0.13, 0.52], [0.17, 0.58], [0, 1.3]], 'metal', { c: tone.iron, sides: 8 });
  b.lift('tower', { at: [x, z], r, reveal: 'f068_golem', stops: [top, 0], start: 0, name: ['配重平台', 'Counterweight'], needs: 'f068_bell_birth' });
}

function whiteTower(b) {
  const { x, z, r, gate, top } = white, m = 'ashlar', c = 0xefeae2, n = 16, wall = 1.1, mid = r - wall / 2, inner = { m: 'ashlar', c: tone.lime }, door = 2, low = 14;
  b.zone('tower', { name: ['白塔', 'The White Tower'], r: [35, -46, 61, -24], y: [-1, 60] });
  b.turn([x, 0, z], [[7.2, -62], [8.6, -40], [9.2, -18], [10.4, -6], [11, -2.2], [10.4, -1.4], [10, 0]], 'cliff', { sides: 14, flat: true, c: 0xc2c4cc });
  b.ring(x, z, 0, r + 0.6, 0, 'flag', { c: tone.lime, t: 1 });
  const stage = [[0, gate], [gate, 13], [gate + 13, top - gate - 13]];
  stage.forEach(([y0, h], i) => {
    drumWall(b, x, z, mid, n, y0, h, m, { t: wall, c, back: inner }, k => {
      const bay = i === 0 && k === n / 4;
      if (bay || (i === 0 && k === low) || (i === 1 && k === door)) {
        return { holes: [{ w: bay ? 2.5 : 2, h: 3.4, sill: 0, rise: 1.5, frame: 'front', frameM: m, frameC: tone.bone }] };
      }
      if (k % 2 === 1 || i === 0 && k % 4) return {};
      return { holes: [{ w: 1.15, h: 5.2, sill: i === 0 ? 6 : 4, rise: 1.4, glass: { c: 0x7ea2dd, glow: 0.5, style: 2, plain: true }, frame: 'front' }] };
    });
    b.turn([x, y0 + h, z], [[r - 0.05, -0.8], [r + 0.2, -0.6], [r + 0.42, -0.2], [r + 0.42, 0.12], [r - 0.05, 0.3]], m, { sides: n, flat: true, yaw: PI / n, c });
  });
  for (let k = 0; k < n; k++) { const a = (k + 0.5) * TAU / n; b.box([x + sin(a) * (r + 0.08), 0, z + cos(a) * (r + 0.08)], [0.7, top, 0.5], m, { yaw: a, c, bevel: 0.08 }); }
  // The eastern buttress is replaced by the lift bay and its doorway.
  for (let k = 1; k < 4; k++) { const a = k * TAU / 4 + PI / 8 + PI / 4 + 0.39; const g = [x + sin(a) * r, z + cos(a) * r]; for (let i = 0; i < 3; i++) b.box([g[0] + sin(a) * (0.7 - i * 0.18), i * 4.6, g[1] + cos(a) * (0.7 - i * 0.18)], [1.8 - i * 0.3, 4.8, 2.2 - i * 0.4], m, { yaw: a, c, bevel: 0.1, solid: i === 0 }); }

  // Inside: one long spiral. The lower half fell in, so the only way down is the counterweight.
  const a0 = TAU * door / n, turns = 2, a1 = a0 + 0.42 + turns * TAU - 0.9, inn = 5.1, out = r - wall + 0.05;
  b.ring(x, z, inn, out, gate, m, { c: tone.lime, a0: a0 - 0.42, a1: a0 + 0.42, t: 0.5 });
  b.ring(x, z, inn, out, gate, m, { c: tone.lime, a0: a0 + 0.42, a1, y1: top, t: 0.5 });
  helixRail(b, x, z, inn + 0.14, a0 - 0.42, a0 + 0.42, gate, gate, 'iron', { n: 3 });
  helixRail(b, x, z, inn + 0.14, a0 + 0.42, a1, gate, top, 'iron', { skip: i => i === 13 || i === 14 || i === 27 });
  b.rail([x + sin(a0 - 0.42) * inn, gate, z + cos(a0 - 0.42) * inn], [x + sin(a0 - 0.42) * out, gate, z + cos(a0 - 0.42) * out], 'iron');
  b.ring(x, z, inn + 0.4, out, 0, m, { c: tone.lime, a0: a0 + 2.6, a1: a0 + 4.3, y1: 5.4, t: 0.6 });
  b.rocks(x + 4.6, 0, z + 4, 2.2, 18, m, { c: tone.lime, size: 0.8 }); b.rocks(x + 2.4, 0, z + 5.6, 1.6, 10, m, { c: tone.lime, size: 0.5 });
  for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, a = mix(a0 + 0.42, a1, t); wallLamp(b, x + sin(a) * (r - wall - 0.02), mix(gate, top, t) + 2.7, z + cos(a) * (r - wall - 0.02), a + PI, { out: 0.45, k: 0.85 }); }
  counterweight(b);
  brazier(b, x - 4.6, 0, z - 4.4, { k: 0.8 }); candles(b, x - 3.4, 0.01, z + 5.8, 12, 0.7, 201); b.site('fireTower', x - 5.2, 0, z + 1.2);
  b.door('towerFoot', [x + sin(TAU * low / n) * mid, 0, z + cos(TAU * low / n) * mid], [1.96, 3.3, 0.16], TAU * low / n + PI, { from: 'n', style: 'iron', name: ['白塔下門', 'Lower tower door'] });

  // The belfry: eight piers and nothing between them but air.
  // A flush, twelve-point dial under the bell leaves the whole centre walkable.
  b.turn([x, top + 0.008, z], [[2.7, 0], [0, 0]], 'flag', { sides: 48, c: 0x717789 });
  for (const radius of [0.55, 2.18, 2.64]) {
    b.turn([x, top + 0.017, z], [[radius, 0], [radius - 0.065, 0]], 'metal', { sides: 48, c: tone.brass, glow: 0.12 });
  }
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6, length = i % 3 ? 0.55 : 1.5;
    b.box([x + sin(a) * (2.36 - length / 2), top + 0.021, z + cos(a) * (2.36 - length / 2)], [0.095, 0.01, length], 'metal', { yaw: a, c: tone.brass, glow: 0.12, bevel: 0 });
  }
  const hole = 1.25;
  b.ring(x, z, 0, r + 0.9, top, 'flag', { c: tone.lime, a0: a1 + 0.02, a1: a1 + TAU - hole, t: 0.6 }); b.ring(x, z, 0, inn, top, 'flag', { c: tone.lime, a0: a1 - hole - 0.02, a1: a1 + 0.02, t: 0.6 }); b.ring(x, z, r - 1.1, r + 0.9, top, 'flag', { c: tone.lime, a0: a1 - hole - 0.02, a1: a1 + 0.02, t: 0.6 });
  helixRail(b, x, z, inn + 0.1, a1 - hole, a1 - 0.03, top, top, 'iron', { n: 4 }); b.rail([x + sin(a1 - hole) * inn, top, z + cos(a1 - hole) * inn], [x + sin(a1 - hole) * out, top, z + cos(a1 - hole) * out], 'iron');
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * TAU / 8, e = (k + 1.5) * TAU / 8, q = r - 0.1; b.pier([x + sin(a) * q, top, z + cos(a) * q], 6.2, 0.44, m, { c, shafts: 8 });
    b.arch([x + sin(a) * q, z + cos(a) * q], [x + sin(e) * q, z + cos(e) * q], top + 6.2, 3.1, m, { c, w: 0.6, d: 0.6 });
    if (k !== 1) b.rail([x + sin(a) * (q + 0.3), top, z + cos(a) * (q + 0.3)], [x + sin(e) * (q + 0.3), top, z + cos(e) * (q + 0.3)], 'gothic', { c, h: 1.05 });
  }
  drumWall(b, x, z, r - 0.3, 8, top + 8.4, 3, m, { t: 0.7, c, solid: false }, () => ({}));
  b.turn([x, top + 11.4, z], [[r + 0.5, -0.4], [r + 0.8, 0], [r + 0.8, 0.3], [r * 0.52, 8], [r * 0.12, 16.4], [0.5, 16.8], [0, 20]], 'slate', { sides: 16, flat: true, c: 0xd8dce6, ash: 0.9 }); b.turn([x, top + 11.2, z], [[r - 0.6, 0.2], [4.4, 5], [0.4, 9.6]].reverse(), 'timber', { sides: 16, c: tone.dark });
  for (let k = 0; k < 8; k++) { const a = k * TAU / 8; pinnacle(b, x + sin(a) * (r + 0.4), top + 11, z + cos(a) * (r + 0.4), 0.34, 3.6, { c }); }
  for (const s of [-1, 1]) b.box([x, top + 6.2, z + s * 1.5], [r * 1.9, 0.5, 0.46], 'timber', { c: tone.dark });
  b.swing('birthBell', [x, top + 6.1, z], () => bell(b, x, top + 3.2, z, 1.75)); b.site('bellBirth', x, top, z + 3.5);
  for (const k of [1, 3, 5, 7]) { const a = k * TAU / 8 + 0.39; brazier(b, x + sin(a) * 7.2, top, z + cos(a) * 7.2, { k: 0.62, size: 0.8 }); }

  // The lane from the plaza to the lower door.
  b.floor([24, -24.4, 37, -18.6], 0, 'flag', { c: tone.ash, t: 1, side: 'brick' }); b.wall([24.2, -25.9], [24.2, -16.2], 0, 5.4, 'brick', { t: 0.7, c: tone.lime, cornice: 0.8, plinth: 1, holes: [{ at: 4.4, w: 2.4, h: 3.6, sill: 0, rise: 1.5, frameM: m, frameC: tone.bone }] });
  b.door('whiteGate', [24.2, 0, -21.5], [2.36, 3.5, 0.16], PI / 2, { from: 'e', style: 'iron', name: ['白塔側門', 'White Tower gate'] });
  b.wall([24.4, -18.3], [37, -18.3], 0, 5, 'brick', { t: 0.6, c: tone.lime, holes: [{ at: 9, w: 1.3, h: 2.4, sill: 0, rise: 0.8, shut: true, leaf: { c: 0x5a4a40 } }] }); b.wall([37, -18.2], [37, -24.5], 0, 5, 'brick', { t: 0.6, c: tone.lime }); b.rail([35.5, 0, -24.2], [36.9, 0, -24.2], 'gothic', { c: tone.lime }); b.rail([24.5, 0, -24.2], [33.2, 0, -24.2], 'gothic', { c: tone.lime });
  const w = TAU * low / n, u = [sin(w), cos(w)], from = [x + u[0] * 17, 0, z + u[1] * 17], to = [x + u[0] * 9.2, 0, z + u[1] * 9.2];
  b.ramp(from, to, 2.8, 'flag', { smooth: true, t: 0.7, c: tone.lime, side: 'ashlar' }); for (const s of [-1, 1]) b.rail([from[0] - u[1] * s * 1.3, 0, from[2] + u[0] * s * 1.3], [to[0] - u[1] * s * 1.3, 0, to[2] + u[0] * s * 1.3], 'stone', { c: tone.lime, h: 0.95 });
  lampPost(b, 28, 0, -23.4, { h: 3 }); wallLamp(b, 32, 3.2, -18.6, PI);
}
// A bell, cast long before anybody forbade it to ring.
export function bell(b, x, y, z, r, o = {}) {
  const c = o.c ?? 0xa77f4a;
  b.turn([x, y, z], [[r * 0.84, 0.1], [r * 0.98, 0], [r, 0.08], [r * 0.93, 0.3], [r * 0.8, r * 0.5], [r * 0.64, r * 0.96], [r * 0.56, r * 1.3], [r * 0.5, r * 1.44], [r * 0.3, r * 1.54], [0, r * 1.58]], 'metal', { c, sides: 28 });
  b.turn([x, y, z], [[r * 0.84, 0.1], [r * 0.72, r * 0.5], [r * 0.56, r * 0.98], [r * 0.4, r * 1.3], [0, r * 1.4]].reverse(), 'metal', { c: 0x5a4630, sides: 28 });
  for (const h of [0.14, 0.42, 1.16]) b.turn([x, y + r * h, z], [[r * (h < 0.3 ? 0.98 : h < 1 ? 0.86 : 0.61), -0.03], [r * (h < 0.3 ? 1.01 : h < 1 ? 0.9 : 0.65), 0], [r * (h < 0.3 ? 0.98 : h < 1 ? 0.86 : 0.61), 0.05]], 'metal', { c: 0xc79a55, sides: 28 });
  b.box([x, y + r * 1.5, z], [r * 0.5, r * 0.26, r * 0.22], 'metal', { c: 0x5a4630 }); b.rope([x, y + r * 1.4, z], [x, y - r * 0.06, z], 0, r * 0.045, 'metal', { n: 1, c: 0x4c4640 }); b.turn([x, y - r * 0.12, z], [[0, 0], [r * 0.16, r * 0.1], [r * 0.12, r * 0.26], [0, r * 0.3]], 'metal', { c: 0x4c4640, sides: 10 });
}
