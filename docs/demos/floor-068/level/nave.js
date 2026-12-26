// Inside the cathedral: the hall where the watch was kept, and the hall where it is still being kept · MIT · AI-assisted · @5000user5000
import { run, form, lanternAt, wallLamp, candles, brazier, pedestal, banner, pinnacle, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2, clamp } from './shapes.js';

export const arena = { x: 0, z: -160, hx: 13, hz: 21.6 };
export const fogGate = { z: -136, w: 4.6, h: 7.3 };
export const ascent = { x: 10.4, w: 3.4, h: 5.8, rise: 1.43 };
const weightHole = [-7.4, -120.8, -3.2, -116.6]; // The clock's weight comes down through the vault here.

export function nave(b) {
  b.in('nave', watch);
  b.in('nave', rest);
}

function watch(b) {
  const m = 'ashlar', c = tone.bone, z0 = fogGate.z, z1 = -109.6, w = 13.6;
  b.zone('watch', { name: ['值更前廳', 'The Hall of the Watch'], r: [-14, z0, 14, -109.4], y: [-0.5, 30] });
  b.floor([-w, z0, w, z1], 0, 'marble', { t: 1, wet: 0.5, ash: 0 });
  for (const s of [-1, 1]) {
    b.wall(s > 0 ? [w, z1 + 1.4] : [-w, z0], s > 0 ? [w, z0] : [-w, z1 + 1.4], 0, 17, m, { t: 0.8, c, caps: false, plinth: 1.3, holes: [7, 14, 21].map(at => ({ at, w: 3.2, h: 9.4, sill: 1.8, rise: 2.8, shut: true, glass: { c: 0x5d86cc, glow: 0.32, style: 2 } })) });
    for (const z of [-111.6, -122.8, -134]) b.pier([s * 12.4, 0, z], 20, 0.7, m, { c, shafts: 8 });
    for (const z of [-117, -128.4]) { pedestal(b, s * 10.6, 0, z, 1, 1.5, { c }); b.prop('keeper_monument', [s * 10.6, 1.5, z], -s * PI / 2, 0.9, { solid: 1 }); candles(b, s * 9.2, 0.01, z, 18, 0.8, 700 + z + s, { k: 1.2 }); }
    banner(b, s * 12.9, 16.2, -122.8 - 5.6, -s * PI / 2, 2, 8, tone.indigo, { crest: 2 }); banner(b, s * 12.9, 16.2, -122.8 + 5.6, -s * PI / 2, 2, 8, tone.indigo, { crest: 2 });
    brazier(b, s * 4.4, 0, -133.6, { size: 1.1 }); brazier(b, s * 4.6, 0, -112, { k: 0.8 });
    b.wall(s > 0 ? [w - 0.1, z1 + 1.4] : [-w + 0.1, z0], s > 0 ? [w - 0.1, z0] : [-w + 0.1, z1 + 1.4], 16.8, 14.4, m, { t: 0.6, c: tone.lime, caps: false, solid: false }); for (const z of [-116.6, -128.6]) { b.chain([s * 6.4, 27, z], [s * 6.4, 12.4, z], 0, 0.26); lanternAt(b, s * 6.4, 11.2, z, { size: 1.9, k: 2.4 }); b.lamp('window', [s * 10.6, 21, z], { bare: true, power: 13, reach: 17, color: 0xffc27a }); }
  }
  for (const [a, e] of [[-134.8, -122.8], [-122.8, -110.6]]) b.vault([-12.4, a, 12.4, e], 20, 8.6, m, { c: 0xc9c2b8, rib: m, ribC: c, w: 0.6, holes: [weightHole] }); for (const side of 'nsew') { const [p, q] = run(weightHole, side, 0.05); b.wall(p, q, 25.4, 5.8, m, { t: 0.4, c, caps: true, solid: false }); } b.lid([-w, z0, w, z1], 31, 'brick', { c: tone.grey, t: 0.6, cuts: [[-7.2, -120.6, -3.4, -116.8]] });
  // Inner faces of the west front, and the screen that divides this hall from the next.
  b.wall([w, z1 + 0.2], [-w, z1 + 0.2], 0, 30.4, m, { t: 0.4, c, caps: false, holes: [{ at: w, w: 5.6, h: 8.7, sill: 0, rise: 5.1, frame: 'front' }] });
  b.wall([-w, z0], [w, z0], 0, 30.4, m, { t: 1.4, c, caps: false, plinth: 1.3, holes: [{ at: w, w: fogGate.w, h: 7.4, sill: 0, rise: 3.6 }, { at: w, w: 7, h: 9, sill: 13, rise: 5, glass: { c: 0xffb35c, glow: 1, style: 2 } }] });
  for (const s of [-1, 1]) { b.block(s * 17.8, 0, z0, 8.4, 13, 1.4); b.wall([s > 0 ? 22 : -13.2, z0 - 0.35], [s > 0 ? 13.2 : -22, z0 - 0.35], 0, 13, m, { t: 0.7, c, caps: true, plinth: 1.3, solid: false }); }
  b.door('fog', [0, 0, z0], [fogGate.w, fogGate.h, 0.3], 0, { style: 'fog', fog: true, name: ['灰幕', 'The veil of ash'] });
  // The prompt remains in reach when the player is flush against the closed gate.
  b.site('line', 0, 0, z0 + 0.5, PI);
  b.door('front', [0, 0, -108.6], [5.36, 8.5, 0.34], PI, { from: 'n', style: 'great', twin: true, also: ['north'], name: ['聖堂正門', 'Great west door'] });
  // The rules of the watch are carved to the left of the veil.
  b.box([-7.6, 0, -132.9], [2.6, 3.4, 0.4], m, { c: tone.lime, solid: true, bevel: 0.07 }); b.box([-7.6, 0.8, -132.66], [2.1, 2.2, 0.04], 'slate', { c: 0x4b4e57, bevel: 0 }); b.site('rules', -7.6, 0, -131.6, 0);
  b.box([9.8, 0, -112.4], [2, 0.86, 1], 'plank', { c: tone.oak, solid: true }); lanternAt(b, 10.4, 0.86, -112.4, { size: 0.8 }); b.site('fireWatch', 0, 0, -119.4); for (const x of [-9.4, 9.4]) form(b, x, 0, -122.8, PI / 2, 2.4);
}

function rest(b) {
  const m = 'ashlar', c = tone.bone, z0 = -185, z1 = fogGate.z, w = 21.4, nave = 13.6, n = 6, bay = 48 / n;
  b.zone('rest', { name: ['安息廳', 'The Hall of Rest'], r: [-22, -186, 22, -136.4], y: [-0.5, 31] });
  b.floor([-w, z0, w, z1], 0, 'marble', { t: 1, wet: 0.8, ash: 0 });
  for (const s of [-1, 1]) {
    const line = (x) => s > 0 ? [[x, z1 - 0.6], [x, z0]] : [[x, z0], [x, z1 - 0.6]];
    b.wall(...line(s * nave), 0, 17.2, m, { t: 1, c, caps: false, solid: false, holes: Array.from({ length: n }, (_, i) => ({ at: (s > 0 ? 0.4 : 0) + bay * (i + 0.5), w: bay - 1.7, h: 11, sill: 0, rise: 4.4, frameW: 0.4 })) });
    for (let i = 0; i <= n; i++) { const z = -136.6 - bay * i + 0.2; if (i && i < n) b.pier([s * nave, 0, z], 6.6, 0.95, m, { c, shafts: 12 }); if (i < n) b.vault([Math.min(s * nave, s * w), z - bay, Math.max(s * nave, s * w), z], 7, 4.8, m, { c: 0xc4bcb1, rib: m, ribC: c, w: 0.34 }); }
    for (let i = 1; i < n; i++) b.box([s * (nave - 0.62), 7.4, -136.4 - bay * i], [0.36, 14, 0.44], m, { c, bevel: 0.1 });
    // Tombs of the wardens in the aisles; each has a place cut for one more name.
    for (let i = 0; i < n; i++) { const z = -140.4 - bay * i; b.box([s * 18.4, 0, z], [1.5, 0.8, 2.6], m, { c: tone.lime, solid: true }); b.box([s * 18.4, 0.8, z], [1.7, 0.22, 2.8], m, { c, bevel: 0.08 }); candles(b, s * 16.7, 0.01, z + 1, 9, 0.5, 740 + i * 2 + (s > 0 ? 1 : 0), { k: 1.1 }); b.lamp('window', [s * 20, 7.4, z], { bare: true, power: 11, reach: 13, color: 0xffb866 }); }
    for (let i = 0; i < n; i += 1) b.lamp('window', [s * 11.4, 23, -140.4 - bay * i], { bare: true, power: 15, reach: 17, color: 0xffc27a });
    banner(b, s * (nave - 0.6), 16.4, -144.4, -s * PI / 2, 1.8, 6.4, tone.wine, { crest: 2 }); banner(b, s * (nave - 0.6), 16.4, -168.4, -s * PI / 2, 1.8, 6.4, tone.wine, { crest: 2 });
  }
  for (let i = 0; i < n; i++) b.vault([-nave, -136.4 - bay * (i + 1), nave, -136.4 - bay * i], 20.6, 9, m, { c: 0xc9c2b8, rib: m, ribC: c, w: 0.56 });
  // At the far end the roster lies open under the last lit window.
  const { x: exit, ...arch } = ascent, threshold = z0 + 0.6;
  // A mourning hanging covers the bright stair throughout the watch. The gate keeps its collision.
  b.swing('ascentVeil', [exit, 0, threshold + 0.62], () => {
    const z = threshold + 0.62;
    b.box([exit, -0.04, z], [3.9, 6.9, 0.09], 'cloth', { c: tone.indigo });
    for (let i = -6; i <= 6; i++) {
      b.box([exit + i * 0.3, 0.03, z + 0.045], [0.17, 6.76, 0.1], 'cloth', { c: tone.indigo, bevel: 0.045 });
    }
    for (const y of [0.24, 0.36, 6.56]) b.box([exit, y, z + 0.1], [3.92, 0.04, 0.03], 'cloth', { c: tone.brass });
    b.box([exit, 6.8, z], [4.1, 0.12, 0.22], 'metal', { c: tone.bronze });
    // Eleven marks around the dial. The stroke that ends the watch is missing.
    for (let i = 1; i < 12; i++) {
      const a = i * TAU / 12;
      b.box([exit + sin(a) * 0.96, 3.52 + cos(a) * 0.96, z + 0.114], [0.07, 0.28, 0.018], 'cloth', { c: tone.brass, roll: -a });
    }
  });
  // The flight beyond the threshold is scenery until Floor 69 is playable.
  const stair = { ...arch, at: w + exit, shut: true, frameW: 0.32 };
  b.door('ascent', [exit, 0, threshold + 0.24], [stair.w, stair.h, 0.16], 0, { style: 'iron', twin: true, name: ['往上的門', 'The way up'] });
  for (const s of [-1, 1]) {
    b.box([exit + s * 1.9, 0, threshold - 2.6], [0.4, 7, 5.2], m, { c });
    lanternAt(b, exit + s * 1.45, 2.6, threshold - 0.9, { size: 1, k: 1 });
  }
  b.box([exit, 6.6, threshold - 2.6], [3.5, 0.4, 5.2], m, { c });
  b.box([exit, -0.2, threshold - 0.8], [3.4, 0.2, 1.6], m, { c });
  for (let i = 0; i < 8; i++) b.box([exit, 0, threshold - 1.8 - i * 0.4], [3.4, (i + 1) * 0.19, 0.4], m, { c });
  b.glass([exit - 1.8, threshold - 4.8], [exit + 1.8, threshold - 4.8], 0, 7, 0xffdfa2, { glow: 2 });
  b.lamp('window', [exit, 3, threshold - 2], { bare: true, power: 32, reach: 8, color: 0xffcd88 });
  b.wall([-w, z0 + 0.6], [w, z0 + 0.6], 0, 30, m, { t: 0.8, c, caps: false, plinth: 1.3, holes: [stair, { at: w, w: 9, h: 18, sill: 7, rise: 7, shut: true, glass: { c: 0x5f93e6, glow: 1.15, style: 2 } }, ...[4, 38.8].map(at => ({ at, w: 3, h: 7, sill: 2.4, rise: 2.6, shut: true, glass: { c: 0xffb35c, glow: 0.8, style: 2 } }))] }); b.lamp('blue', [0, 14, z0 + 5], { bare: true, power: 120, reach: 32, color: 0x6a9cff });
  for (let i = 0; i < 4; i++) b.floor([-8 + i * 0.8, z0 + 0.8, 8 - i * 0.8, z0 + 6.4 - i * 0.8], 0.18 * (i + 1), m, { c, t: 0.2 });
  b.box([0, 0.72, z0 + 3], [2.6, 1.2, 1], m, { c, solid: true, bevel: 0.07 }); b.box([0, 1.92, z0 + 3.05], [2, 0.12, 0.8], 'plank', { c: 0x4a342a }); for (const s of [-1, 1]) { b.box([s * 0.48, 2.03, z0 + 3.05], [0.94, 0.06, 0.7], 'plaster', { c: 0xe6dcc2, roll: s * -0.03 }); candles(b, s * 4.2, 0.55, z0 + 3.4, 40, 1.5, 760 + s, { k: 2.2 }); b.prop('keeper_monument', [s * 6.2, 0, z0 + 2.6], s * 0.2, 1.3, { solid: 1.4 }); }
  b.site('lastRoster', 0, 0.72, z0 + 4.6, 0); b.site('bossGate', 0, 0, -138.4, PI); b.site('boss', 0, 0, -170, 0);
  for (const z of [-146, -160, -174]) for (const s of [-1, 1]) { b.chain([s * 7.6, 28.6, z], [s * 7.6, 11.2, z], 0, 0.3); lanternAt(b, s * 7.6, 9.7, z, { size: 2.4, k: 3 }); }
}
