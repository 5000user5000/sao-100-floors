// The south bank: the hamlet of embers and the plaza that is still waiting · MIT · AI-assisted · @5000user5000
import { gantry } from './works.js';
import { throat, house, buttress, pinnacle, tower, spire, lampPost, lanternAt, wallLamp, candles, brazier, pedestal, arcade, banner, run, tone, seeded, TAU, sin, cos, PI, mix, hypot, atan2 } from './shapes.js';

export const HUB = 6;
export const skylight = { x: 0, z: -2, rim: 7.1 };

// Everyone who knelt down to wait. Two of them are not going to stay.
export const crowd = (() => {
  const rnd = seeded(1068), people = [];
  const add = (x, z, extra = {}) => people.push({ x, z, yaw: PI + atan2(x * 0.32, z + 60) * 0.9 + (rnd() - 0.5) * 0.3, pose: rnd() < 0.6 ? 'bowed' : 'clasped', size: 0.93 + rnd() * 0.13, y: 0, ...extra });
  add(3.75, -13.4, { pose: 'clasped', yaw: PI + 0.06, size: 1.02 });
  for (let row = 0; row < 9; row++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const x = s * (2.5 + i * 1.72 + (rnd() - 0.5) * 0.7 + (row % 2) * 0.6), z = -21.5 + row * 2.6 + (rnd() - 0.5) * 0.9;
    if (hypot(x, z + 2) < 7.6 || rnd() < 0.16 + Math.abs(x) * 0.016 || (hypot(x - 3.75, z + 13.4) < 1.4) || (Math.abs(x) > 14 && z < -15)) continue;
    add(x, z);
  }
  // The queue runs out along the bridge as far as there is a bridge.
  for (let i = 0; i < 13; i++) add((i % 2 ? 1 : -1) * (1.3 + rnd() * 1.5), -28.5 - i * 1.45);
  const near = (x, z) => people.reduce((a, p) => p !== people[0] && hypot(p.x - x, p.z - z) < hypot(a.x - x, a.z - z) ? p : a, people[1]);
  near(9, -5).leaves = 'f068_bell_birth'; near(-9, -7).leaves = 'f068_bell_rest';
  return people;
})();

// Behind the oven, where it is warm and nobody trips over you. `mira` is the way to look up at her.
export const nook = { child: [-12.75, 6, 49.5], yaw: PI / 2, mira: -2.44 };

export function south(b) {
  b.in('south', hub);
  b.in('south', plaza);
}

function plaza(b) {
  b.zone('square', { name: ['彩窗廣場', 'Plaza of Glass'], r: [-24, -26, 24, 22], y: [-1, 5.5] });
  const cage = [-21.42, -22.42, -17.38, -18.38]; b.floor([-24, -26, 24, 22], 0, 'cobble', { round: [0, -2, 6.9], wet: 1, t: 1, side: 'brick', cuts: [cage] }); throat(b, cage, 0, 9);
  // The great window in the floor, its ring of dressed stone, and the bands that lead to it.
  b.ring(skylight.x, skylight.z, 6.1, skylight.rim, 0.05, 'ashlar', { c: tone.bone, t: 0.4 });
  b.ring(skylight.x, skylight.z, 0, 6.12, 0, 'glass', { draw: false });
  // Exposed courses of roof slate disappear beneath the drifts. Keep the bridge approach clear.
  for (const [x, z, yaw] of [[-5.6, 3.8, -0.78], [6.8, 2, 1.04]]) {
    for (let i = 0; i < 3; i++) for (let j = -3; j <= 3; j++) {
      if ((i === 2 && j < -1) || (i === 0 && j === 2)) continue;
      const u = (j + (i % 2) * 0.5) * 0.45, v = i * 0.44 - 0.43;
      b.box([x + u * cos(yaw) + v * sin(yaw), 0.096 - i * 0.032, z - u * sin(yaw) + v * cos(yaw)],
        [0.435, 0.045, 0.58], 'slate', { c: i % 2 ? 0xb2b8c4 : 0xc1c8d3, yaw, tilt: 0.14, bevel: 0.008 });
    }
  }
  for (const [x, z, rx, h, rz] of [[-5.8, 1.4, 2, 0.23, 2.4], [-5.3, 5.4, 3.2, 0.2, 1.3], [7, 0, 2.6, 0.22, 2.3], [4.8, 3, 1.3, 0.14, 1.6]]) {
    b.heap(x, -0.04, z, rx, h, rz, 'ash', { c: 0xe2e2e6 });
  }
  // Two old iron splints hold the cracked panes. Their other faces can be seen from the pews.
  b.swing('windowRepairs', [0, 0, -2], () => {
    for (const yaw of [0.84, 1.18]) b.box([sin(yaw) * 3.64, -0.14, -2 + cos(yaw) * 3.64], [0.12, 0.19, 5.08], 'metal', { c: tone.iron, yaw });
  }, ['under']);
  b.trim(() => {
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24; b.turn([sin(a) * 6.6, 0.05, -2 + cos(a) * 6.6], [[0.1, 0], [0.09, 0.03], [0.03, 0.05], [0, 0.05]], 'metal', { c: tone.brass, sides: 8 }); }
  });
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + PI / 8, r = 13.2; b.box([sin(a) * r, -0.06, -2 + cos(a) * r], [1, 0.075, 12], 'flag', { yaw: a, c: tone.lime, bevel: 0.01 }); }
  for (const [r0, r1] of [[12.6, 13.2], [18.6, 19.1]]) b.ring(0, -2, r0, r1, 0.015, 'flag', { c: tone.ash, t: 0.1 });

  // North: the edge of the chasm and the head of the bridge.
  for (const s of [-1, 1]) {
    b.rail([s * 9.6, 0, -25.7], [s * 24, 0, -25.7], 'gothic', { c: tone.lime, h: 1.15 });
    tower(b, s * 7.4, -24.6, 0, 1.8, 11.4, { stages: 3, c: tone.lime, lit: (i, side) => i === 2 || (i === 1 && side === 's'), spire: 6.5, spireC: 0xc9ccd6, low: true });
    b.site(s > 0 ? 'winchEast' : 'winchWest', s * 7.4, 0, -22);
    banner(b, s * 7.4, 8.2, -22.75, 0, 1.5, 4.6, tone.wine, { crest: 2 });
    brazier(b, s * 4.9, 0, -21.6);
    for (let i = 0; i < 3; i++) lampPost(b, s * (12.4 + i * 5.2), 0, -24.2, { h: 3.5 });
    // Chains that once drew the bridge up run from the towers out over the gap.
    b.chain([s * 6.4, 10.4, -26.2], [s * 6.2, 19.2, -69.8], 5.5, 0.62, { sway: 0.35 });
  }

  // West and east: guild houses over arcades. An archway opens on each side.
  // The backs step in and out by a metre. Their returns are visible from the
  // lanes, even where the fronts share a wall. Keep the solid side faces.
  const west = [[-34, -26, -24, -15.2, 4], [-35, -15.2, -24, -7.2, 3], [-34, -7.2, -24, 1.6, 4], [-35, 6.4, -24, 14.2, 3], [-34, 14.2, -24, 24, 4]];
  const east = [[24, -16.4, 34, -8, 4], [24, -8, 35.2, 3.6, 3], [24, 8.4, 35.2, 16, 4], [24, 16, 35, 24, 3]];
  west.forEach(([x0, z0, x1, z1, floors], i) => house(b, [x0, z0, x1, z1], 0, { front: 'e', faces: 'ew', floors, seed: 311 + i, upperC: i % 2 ? 0xaf9885 : 0x928e85, bay: i % 2 ? 3.3 : 2.6, lit: 0.08, dormers: i % 2 ? 2 : 1, ground: 4.4, along: i % 2 ? 'x' : 'z' }));
  east.forEach(([x0, z0, x1, z1, floors], i) => house(b, [x0, z0, x1, z1], 0, { front: 'w', faces: 'ew', floors, seed: 431 + i, stone: 'ashlar', timber: i === 3, c: tone.bone, bay: 3.3, lit: 0.23, dormers: i % 2 ? 1 : 2, ground: 4.4, along: i % 2 ? 'z' : 'x' }));
  // West passage to Old Well Street, east passage up to the Foundling Court.
  passage(b, -24, 1.6, 6.4, -1); passage(b, 24, 3.6, 8.4, 1);
  // Shopfronts, awnings, and what was left on the stalls.
  b.prop('cart_crates', [-20.6, 0, 11.6], 1.2, 1, { solid: 1.1 }); b.prop('barrel_stack', [-22.2, 0, 8.3], 0.4, 1, { solid: 0.9 }); b.prop('crate_stack', [22, 0, 11.2], -0.6, 1, { solid: 0.9 });
  b.prop('cart_sacks', [20.7, 0, 18.4], 2.4, 1, { solid: 1.1 }); b.prop('bench', [-17.2, 0, 17.6], PI, 1, { solid: [1.7, 0.6, 0.6] }); b.prop('bench', [15.4, 0, 17.6], PI, 1, { solid: [1.7, 0.6, 0.6] });
  b.prop('fountain', [15.5, 0, 10.6], 0, 1.05, { solid: 1.9, high: 1.1 }); b.prop('notice_pillar', [-12.6, 0, 18.6], 0.4, 1, { solid: 0.6, high: 2 });
  for (const [x, z] of [[-14, 6.2], [14, -8.4], [-14.5, -11], [11, 3.4], [-9.4, 13.4], [9.4, 13.4]]) lampPost(b, x, 0, z);
  // Candles set down by those who came first. The living keep replacing them.
  const rnd = seeded(77);
  for (const p of crowd) if (!p.leaves) b.drum(p.x, 0, p.z, 0.3, 1.02, { low: true });
  for (const p of crowd) if (rnd() < 0.3 && p.z > -26) candles(b, p.x + (rnd() - 0.5) * 0.6, 0.01, p.z - 0.62, 3 + Math.floor(rnd() * 4), 0.24, p.x * 91 + p.z * 17 + 900, { k: 0.42 });
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; candles(b, sin(a) * 7.7, 0.02, -2 + cos(a) * 7.7, 9, 0.5, 40 + i, { k: 0.8 }); }
  for (const s of [-1, 1]) candles(b, s * 3.6, 0.01, -24.4, 26, 1.1, 60 + s, { k: 1.5 });
  // Ash has drifted against everything that did not move.
  for (const [x, z, rx, h, rz] of [[-22.6, -13, 1.6, 0.6, 5], [22.7, -4, 1.5, 0.5, 5.4], [-22.4, 18, 2.2, 0.8, 3.4], [22.2, 14.6, 1.8, 0.5, 3], [-12, 21, 5, 0.7, 1.4], [13, 21.2, 4, 0.55, 1.2], [18, -24.6, 5, 0.4, 1.2], [-17, -24.6, 5, 0.45, 1.2], [6, 7.6, 2.4, 0.16, 1.7], [-5, -11, 2.6, 0.14, 1.6], [-14, -3, 3, 0.18, 2], [13, 2, 2.6, 0.17, 2.2]]) b.heap(x, -0.04, z, rx, h, rz, 'ash', { c: 0xe2e2e6 });
  // Cables between the gables. Nobody has taken the pennants down.
  for (const [p, q, n] of [[[-24, 13.6, -9], [24, 14.4, -13], 11], [[-24, 12.8, 11], [24, 13.2, 12.4], 12]]) {
    b.rope(p, q, 1.5, 0.03, 'metal', { n: 16, c: 0x33363d, sway: 0.4 });
    b.trim(() => { for (let i = 1; i < n; i++) { const t = i / n, x = mix(p[0], q[0], t), y = mix(p[1], q[1], t) - 6 * t * (1 - t), z = mix(p[2], q[2], t); b.cloth([x - 0.5, y, z], [x + 0.5, y, z], 1.5, i % 3 ? 0x4a5272 : 0x6b3a44, { tail: i % 2 ? 'point' : 'torn', crest: 0 }); } });
  }

  // The lift from the registry comes up in the north-west corner, the tower's lower door is in the north-east.
  const [lx, lz] = [-19.4, -20.4];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.pier([lx + sx * 2.1, 0, lz + sz * 2.1], 4.6, 0.3, 'ashlar', { c: tone.lime, shafts: 4, cap: 0.6 });
  for (const side of 'nsew') { const [p, q] = run([lx - 2.45, lz - 2.45, lx + 2.45, lz + 2.45], side, 0.35); b.wall(p, q, 4.4, 1.5, 'ashlar', { t: 0.5, c: tone.lime, solid: false, holes: [] }); }
  b.turn([lx, 5.9, lz], [[3.5, 0], [3.4, 0.15], [0.3, 3], [0, 3.4]], 'slate', { sides: 4, flat: true, yaw: PI / 4 });
  b.site('liftTop', lx, 0, lz + 2.9);
  wallLamp(b, lx + 2.4, 3.3, lz + 1.7, PI / 2);

  // South: the terrace wall, and the great stair between two bearers of light.
  for (const s of [-1, 1]) {
    b.wall(s < 0 ? [-24, 22.4] : [6.2, 22.4], s < 0 ? [-6.2, 22.4] : [24, 22.4], 0, HUB, 'brick', { t: 1, c: tone.lime, plinth: 1.2, cornice: 1, back: { m: 'brick', c: tone.grey },
      holes: [3.2, 8.9, 14.6].map((at, i) => ({ at, w: 3, h: 4.5, sill: 0.7, rise: 2.2, shut: true, glass: i === 1 ? { c: 0x32507f, glow: 0.12, style: 2 } : null, frameM: 'ashlar', frameC: tone.bone })) });
    for (const x of [6.4, 12.1, 17.8]) buttress(b, s * x, 0, 21.9, PI, HUB + 0.5, { d: 1.1, w: 0.9, steps: 2, pinnacle: false });
    for (const x of [9.4, 20.8]) { b.box([s * x, 0, 22.2], [2.4, 0.9, 0.9], 'ashlar', { c: tone.bone, solid: true }); candles(b, s * x, 0.9, 22.1, 16, 0.8, 20 + x * s, { k: 1.2 }); }
    pedestal(b, s * 7.2, 0, 19.6, 1, 1.5, { c: tone.bone }); b.prop('hero_statue', [s * 7.2, 1.5, 19.6], PI + s * 0.22, 0.86, { solid: 1 });
    b.lamp('lantern', [s * 6.7, 5.6, 18.7], { bare: true, k: 1.4 });
    b.rail([s * 5.1, 0, 22], [s * 5.1, HUB, 34], 'stone', { c: tone.lime });
    b.wall([s * 5.55, s < 0 ? 22 : 34], [s * 5.55, s < 0 ? 34 : 22], 0, HUB, 'brick', { t: 0.5, c: tone.lime, solid: false });
  }
  b.ramp([0, 0, 22], [0, HUB, 34], 10, 'ashlar', { c: tone.lime, solid: 0 });
  b.stand(-15, 28, 9.4, 6, 0, HUB, HUB, 1); b.stand(15, 28, 9.4, 6, 0, HUB, HUB, 1);
}

// A vaulted way through a row of houses, with rooms above it.
function passage(b, x, z0, z1, s) {
  const mid = (z0 + z1) / 2, far = x + s * 10.5;
  const [p, q] = s < 0 ? [[x, z1], [x, z0]] : [[x, z0], [x, z1]];
  for (const [e, front] of [[x, true], [far, false]]) b.wall([e - s * 0.3, p[1]], [e - s * 0.3, q[1]], 0, 9.6, 'ashlar', { t: 0.7, c: tone.lime, cornice: front ? 1 : 0, caps: !front,
    holes: [{ at: 2.4, w: 3.6, h: 4.3, sill: 0, rise: 2.4, frameW: 0.42 }, { at: 1.3, w: 1, h: 2, sill: 5.9, glass: { c: 0xffb263, glow: front ? 0.9 : 0.04, plain: true }, lamp: front ? 'out' : null }, { at: 3.5, w: 1, h: 2, sill: 5.9, glass: { c: 0x31405c, glow: 0.05, plain: true } }] });
  for (const z of [z0 + 0.3, z1 - 0.3]) b.wall([Math.min(x, far), z], [Math.max(x, far), z], 0, 4.4, 'brick', { t: 0.6, c: tone.grey });
  b.vault([Math.min(x, far), z0 + 0.6, (x + far) / 2, z1 - 0.6], 2.6, 1.9, 'brick', { c: tone.grey, rib: 'ashlar', ribC: tone.lime }); b.vault([(x + far) / 2, z0 + 0.6, Math.max(x, far), z1 - 0.6], 2.6, 1.9, 'brick', { c: tone.grey, rib: 'ashlar', ribC: tone.lime });
  b.floor([Math.min(x, far), z0, Math.max(x, far), z1], 0, 'flag', { c: tone.ash });
  b.block((x + far) / 2, 4.9, mid, 10.5, 9.6, z1 - z0);
  b.roof([Math.min(x, far) - 0.2, z0, Math.max(x, far) + 0.2, z1], 9.6, 3.4, 'slate', { along: 'z' });
  lanternAt(b, (x + far) / 2, 3.5, mid, { size: 1 }); b.chain([(x + far) / 2, 4.4, mid], [(x + far) / 2, 4.05, mid], 0, 0.09);
}

function hub(b) {
  const y = HUB;
  b.zone('hearth', { name: ['餘燼聚落', 'Hamlet of Embers'], r: [-24, 26, 24, 68], y: [4, 16] });
  b.floor([-24, 34, 24, 66], y, 'flag', { c: tone.lime, t: 1.2, wet: 0.35, cuts: [[11.1, 40.1, 14.9, 43.9]] });
  b.floor([-24, 22.9, -5.8, 34], y, 'flag', { c: tone.lime, t: 1, walk: false }); b.floor([5.8, 22.9, 24, 34], y, 'flag', { c: tone.lime, t: 1, walk: false });
  for (const s of [-1, 1]) {
    b.rail([s * 5.6, y, 22.6], [s * 24, y, 22.6], 'gothic', { c: tone.lime });
    b.rail([s * 5.6, y, 22.8], [s * 5.6, y, 33.8], 'gothic', { c: tone.lime });
    for (const x of [6.6, 15, 23.2]) { pinnacle(b, s * x, y + 1.05, 22.6, 0.3, 2.2); }
    lampPost(b, s * 7.4, y, 32.2); lampPost(b, s * 14.6, y, 24.4, { h: 3.3 });
  }

  // What is left of a cloister on both sides. The west walk has lost its vault.
  for (const s of [-1, 1]) {
    const x = s * 17;
    arcade(b, s < 0 ? [x, 64] : [x, 35], s < 0 ? [x, 35] : [x, 64], y, 7, { h: 4.4, pier: 1, c: tone.lime, top: s < 0 ? 5.6 : 6.2, skip: [] });
    for (let i = 0; i <= 7; i++) buttress(b, x - s * 0.35, y, 35 + i * 29 / 7, -s * PI / 2, 5.2, { w: 0.62, d: 0.62, steps: 2, pin: 1.7 });
    b.wall(s < 0 ? [s * 22.6, 34.4] : [s * 22.6, 65.6], s < 0 ? [s * 22.6, 65.6] : [s * 22.6, 34.4], y, 7.2, 'brick', { t: 0.9, c: tone.lime, plinth: 1, cornice: 0.8,
      holes: s < 0 ? [{ at: 9.6, w: 2.6, h: 3.6, sill: 0, rise: 1.9, frameM: 'ashlar', frameC: tone.bone }, ...[18, 24, 29].map(at => ({ at, w: 1.5, h: 3.2, sill: 2, glass: { c: 0x3a5a90, glow: 0.25, style: 2 }, frameM: 'ashlar' }))]
        : [5, 11, 24, 29].map(at => ({ at, w: 1.5, h: 3.2, sill: 2, glass: { c: 0x3a5a90, glow: 0.25, style: 2 }, frameM: 'ashlar' })) });
    if (s > 0) for (let i = 0; i < 7; i++) if (i !== 2) b.vault([17.3, 35 + i * 29 / 7, 22.2, 35 + (i + 1) * 29 / 7], y + 3.3, 2.1, 'plaster', { c: tone.ash, rib: 'ashlar', ribC: tone.lime, w: 0.26 });
    if (s > 0) b.lid([16.6, 34.6, 23, 65.4], y + 7.3, 'slate', { t: 0.4 });
  }
  b.rocks(-19.8, y, 55, 2.6, 22, 'ashlar', { c: tone.lime, size: 0.6 }); b.rocks(-20.4, y, 40.5, 1.8, 12, 'ashlar', { c: tone.lime, size: 0.5 });
  b.box([-19.6, y, 52.6], [0.7, 0.6, 2.4], 'ashlar', { c: tone.lime, yaw: 0.7, solid: true }); b.turn([-20.6, y, 58.2], [[0.44, 0], [0.42, 1.9]], 'ashlar', { c: tone.lime, sides: 14, tilt: 1.45, yaw: 0.6 });

  // The hearth in the middle, with benches round it.
  b.ring(0, 46.5, 0, 3.6, y + 0.16, 'ashlar', { c: tone.bone, t: 0.3 }); b.ring(0, 46.5, 0, 2.2, y + 0.34, 'ashlar', { c: tone.lime, t: 0.3 });
  b.site('fireHearth', 0, y + 0.34, 46.5);
  for (const a of [0.9, 2.2, 4.1, 5.4]) b.prop('bench', [sin(a) * 4.9, y, 46.5 + cos(a) * 4.9], a + PI, 1, { solid: [1.7, 0.6, 0.6] });
  candles(b, 3.1, y + 0.17, 46.9, 9, 0.45, 5); candles(b, -2.9, y + 0.17, 47.6, 7, 0.4, 6);

  // Mira's oven and its lean-to, west. Oren's rubbing table, east.
  b.prop('oven', [-13.6, y, 47.5], PI / 2, 1, { solid: [2.2, 2.4, 2.2] }); b.lamp('torch', [-12, y + 1.3, 47.5], { bare: true, k: 1.1 });
  shed(b, [-16.6, 43.6, -10.8, 51.6], y, 3.5); b.box([-11.6, y, 50.2], [0.9, 0.95, 2.3], 'plank', { c: tone.oak, solid: true });
  for (let i = 0; i < 7; i++) b.turn([-11.7 + (i % 2) * 0.3, y + 0.95, 49.4 + i * 0.26], [[0.13, 0], [0.15, 0.03], [0.1, 0.08], [0, 0.09]], 'plaster', { c: 0xd29a5a, sides: 9 });
  // A board of flour on the ground, with a name in it, wrong way up.
  { const [x, , z] = [nook.child[0] - 0.62, y, nook.child[2]]; b.box([x, y, z], [0.72, 0.1, 0.86], 'plank', { c: tone.oak, solid: true }); b.box([x, y + 0.1, z], [0.62, 0.012, 0.76], 'plaster', { c: 0xe8e2d4, bevel: 0 });
    for (const [u, v, w, d, a] of [[0.1, -0.2, 0.22, 0.02, 0], [0.18, -0.1, 0.02, 0.2, 0.3], [0, -0.02, 0.2, 0.02, 0.5], [-0.08, 0.1, 0.02, 0.22, -0.2], [0.1, 0.14, 0.24, 0.02, 0.1], [-0.12, 0.24, 0.16, 0.02, -0.6]]) b.box([x + u, y + 0.112, z + v], [w, 0.002, d], 'plank', { c: 0x4a3b30, yaw: a, bevel: 0 });
    b.drum(nook.child[0], y, nook.child[2], 0.2, y + 0.9); }
  b.prop('firewood', [-15.7, y, 52.8], PI / 2, 1, { solid: 0.8 }); b.prop('sacks', [-15.4, y, 44.6], 0.3, 1, { solid: 0.7 }); b.prop('barrel', [-10.6, y, 44.2], 0, 1, { solid: 0.42 });
  shed(b, [10.8, 47.4, 16.6, 54.6], y, 3.4); b.box([12, y, 51], [1.1, 0.92, 3], 'plank', { c: tone.wood, solid: true }); lanternAt(b, 12, y + 0.92, 52.1, { size: 0.8 });
  for (let i = 0; i < 6; i++) b.box([11.7 + (i % 3) * 0.24, y + 0.925 + (i % 2) * 0.012, 49.9 + i * 0.22], [0.4, 0.01, 0.28], 'plaster', { c: 0xd8ceb4, yaw: i * 0.7, bevel: 0 });
  for (let i = 0; i < 4; i++) b.box([15.7, y, 48.4 + i * 1.6], [0.16, 1.7 + (i % 2) * 0.3, 0.9], 'ashlar', { c: tone.lime, roll: 0.13, bevel: 0.05 });
  b.rope([10.9, y + 2.9, 47.6], [10.9, y + 2.9, 54.4], 0.12, 0.012, 'timber', { n: 6 }); b.trim(() => { for (let i = 0; i < 6; i++) b.cloth([10.9, y + 2.82, 48 + i * 1.05], [10.9, y + 2.82, 48.7 + i * 1.05], 0.9, 0xcfc4a6, { m: 'plaster' }); });
  // Holen's forge and the pedlar's wagon at the back.
  b.prop('forge', [-13.8, y, 59.8], PI / 2, 1, { solid: [2.6, 2.4, 2] }); b.lamp('torch', [-12.2, y + 1.2, 59.8], { bare: true, k: 1.5, color: 0xff7a30 }); b.prop('anvil', [-10.7, y, 58.4], 0.5, 1, { solid: 0.7 }); b.prop('barrel_rack', [-15.4, y, 56.4], PI / 2, 1, { solid: 0.8 });
  shed(b, [-16.6, 57, -9.4, 63.2], y, 3.7);
  b.prop('wagon', [12.9, y, 60.4], -PI / 2 - 0.3, 1, { solid: [2.4, 2.6, 4] }); lanternAt(b, 10.6, y + 1.9, 58.8, { size: 0.9 }); b.prop('crate_stack', [15.4, y, 57.4], 0.3, 1, { solid: 0.9 });

  // The gate at the south end is how travellers come and go.
  b.site('gate', 0, y, 60.5); b.prop('teleport_gate', [0, y, 62.4], PI, 1, { solid: [6, 0.5, 1.2] });
  b.wall([-22.6, 65.6], [22.6, 65.6], y, 8.4, 'brick', { t: 1, c: tone.lime, plinth: 1, cornice: 1.2, holes: [{ at: 22.6, w: 7.4, h: 7, sill: 0, rise: 4.6, shut: true, glass: { c: 0x4b7fd0, glow: 0.5, style: 2 }, lamp: 'out', light: 0x5b93ea, power: 10, frameM: 'ashlar', frameC: tone.bone }, ...[7, 38.2].map(at => ({ at, w: 2.2, h: 4.4, sill: 1.6, glass: { c: 0x3a5a90, glow: 0.25, style: 2 }, frameM: 'ashlar', frameC: tone.bone }))] });
  for (const s of [-1, 1]) { tower(b, s * 7.2, 65.4, y, 1.4, 11, { stages: 2, c: tone.lime, spire: 6 }); banner(b, s * 11.4, y + 7, 65.05, PI, 1.6, 4.2, tone.indigo, { crest: 1 }); }

  throat(b, [11.1, 40.1, 14.9, 43.9], y - 1, 9);
  // The well-house in the corner has a locked grille. Cold air comes up from a long way down.
  b.site('ropeTop', 13, y, 44.6);
  for (const a of [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4]) b.pier([13 + sin(a) * 2.75, y, 42 + cos(a) * 2.75], 3.9, 0.24, 'ashlar', { c: tone.lime, shafts: 4, cap: 0.55 });
  for (const side of 'nsew') { const [p, q] = run([13 - 2.2, 42 - 2.2, 13 + 2.2, 42 + 2.2], side, 0.25); b.wall(p, q, y + 3.7, 1, 'ashlar', { t: 0.42, c: tone.lime, solid: false }); }
  b.turn([13, y + 4.7, 42], [[3.3, 0], [3.2, 0.12], [1.2, 1.5], [0.26, 3.4], [0, 3.7]], 'slate', { sides: 4, flat: true, yaw: PI / 4 });

  // The oil line comes down here. Nobody in the hamlet has ever seen who empties the barrels.
  b.floor([7.6, 33.4, 11.2, 37], y + 1, 'plank', { c: tone.oak, t: 0.3, side: 'timber' }); for (const [x, z] of [[7.8, 33.6], [11, 33.6], [7.8, 36.8], [11, 36.8]]) b.box([x, y, z], [0.24, 1, 0.24], 'timber', { c: tone.wood }); b.block(9.4, y, 35.2, 3.5, y + 0.7, 3.5);
  b.ramp([9.4, y, 39.2], [9.4, y + 1, 37], 1.8, 'plank', { c: tone.oak, t: 0.16 }); b.rail([11.1, y + 1, 33.5], [11.1, y + 1, 36.9], 'timber', { h: 0.95 }); b.rail([7.7, y + 1, 36.9], [7.7, y + 1, 33.5], 'timber', { h: 0.95 });
  gantry(b, 9.4, y, 36.4, 2.2); b.prop('barrel_rack', [6.4, y, 36.2], PI / 2, 0.8, { solid: 0.7 }); b.prop('barrel', [11.9, y, 37.6], 0.6, 0.9, { solid: 0.38 }); lanternAt(b, 10.8, y + 1, 36.6, { size: 0.8 }); b.site('cableFoot', 9.4, y + 1, 35.4, PI);

  // Backs of the town around the terrace.
  house(b, [-35, 24, -24.4, 34], 0, { front: 'n', faces: 'nes', floors: 4, seed: 71, lit: 0.1 }); house(b, [24.4, 24, 35, 34], 0, { front: 'n', faces: 'nws', floors: 4, seed: 72, lit: 0.1 });
  house(b, [-34, 34, -23.2, 42.3], y, { front: 'e', faces: 'e', floors: 2, party: 'nw', seed: 73, lit: 0.05, door: false, dormers: 1 }); house(b, [-34, 45.6, -23.2, 66], y, { front: 'e', faces: 'e', floors: 3, party: 'w', seed: 74, upperC: 0xcda787, bay: 3, lit: 0.16, door: false });
  house(b, [23.2, 34, 34, 50], y, { front: 'w', faces: 'w', floors: 3, party: 'nse', seed: 75, timber: false, stone: 'ashlar', bay: 3.2, lit: 0.09, door: false, dormers: 2 }); house(b, [23.2, 50, 34, 66], y, { front: 'w', faces: 'w', floors: 2, party: 'ne', seed: 76, lit: 0.05, door: false });
  for (const [x, z, rx, h, rz] of [[-22, 62, 1.2, 0.9, 3], [21, 63, 2, 0.8, 2], [-8, 64.6, 3, 0.5, 0.9], [9, 64.6, 3, 0.6, 0.9], [-21.6, 28, 2, 0.5, 4], [21.8, 27, 1.8, 0.5, 4]]) b.heap(x, y - 0.03, z, rx, h, rz, 'ash', { c: 0xe2e2e6 });
}
// A lean-to on posts.
function shed(b, [x0, z0, x1, z1], y, h) {
  for (const x of [x0 + 0.15, x1 - 0.15]) for (const z of [z0 + 0.15, z1 - 0.15]) b.box([x, y, z], [0.2, h, 0.2], 'timber', { c: tone.wood, solid: true });
  for (const x of [x0 + 0.15, x1 - 0.15]) b.box([x, y + h, (z0 + z1) / 2], [0.2, 0.22, z1 - z0], 'timber', { c: tone.wood });
  b.roof([x0, z0, x1, z1], y + h + 0.2, 1.3, 'slate', { eave: 0.35 });
}
