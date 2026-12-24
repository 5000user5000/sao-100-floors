// Everything that opens, rises or falls: doors, lifts, the leaf of the bridge · MIT · AI-assisted · @5000user5000
import { tone, seeded, sin, cos, PI, TAU } from './shapes.js';
import { archHeight } from './plan.js';
import { span } from './north.js';
import { cable } from './works.js';

// How far the leaf stands open while the bolts are in, and where its chains are wound from.
export const leaf = { up: 0.63, length: span.gap - span.hinge, winch: [6, 17.6, -69.6] };
export const broken = { '-1': [-61.8, -59.2], 1: [-56.6, -54] };
// The stretches of rail that are left on one side.
export const railed = s => [[span.hinge + 0.2, broken[s][0]], [broken[s][1], span.gap - 0.2]];
const arched = (w, h, rise, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const x = w * i / n; return [x, h - rise + archHeight(x - w / 2, w, rise)]; });

export function gear(b) {
  for (const d of b.out.doors) if (d.style !== 'fog') b.in(d.tag, () => door(b, d));
  for (const l of [...b.out.lifts]) { b.in(l.tag, () => lift(b, l)); l.stops.forEach((y, i) => b.in(l.tag, () => fence(b, l, i, y))); }
  b.in('north', () => bridge(b));
  b.in('sky', () => car(b));
}

function door(b, d) {
  const [x, y, z] = d.at, [w, h] = d.size, ax = cos(d.yaw), az = -sin(d.yaw), nx = sin(d.yaw), nz = cos(d.yaw), at = (s, up, out = 0) => [x + ax * s + nx * out, y + up, z + az * s + nz * out];
  if (d.style === 'bones') return b.swing('door_' + d.id, [x, y, z], () => { b.wall([x - ax * w / 2, z - az * w / 2], [x + ax * w / 2, z + az * w / 2], y, h, 'bone', { t: 0.34, solid: false, c: 0xcfc6b4 }); });
  const great = d.style === 'great', iron = d.style === 'iron', leaves = d.twin ? [-1, 1] : [1];
  for (const s of leaves) {
    const wide = d.twin ? w / 2 : w, hinge = d.twin ? s * w / 2 : -w / 2, dir = d.twin ? -s : 1, name = 'door_' + d.id + (d.twin && s > 0 ? '_b' : ''), p = [x + ax * hinge, z + az * hinge], q = [x + ax * (hinge + dir * wide), z + az * (hinge + dir * wide)];
    b.swing(name, [p[0], y, p[1]], () => {
      const rise = great ? 4.6 : iron ? w * 0.42 : w * 0.3, whole = arched(w, h, rise, 16);
      // A twin leaf is half of the pointed arch.
      const top = d.twin ? whole.filter(([k]) => k <= w / 2 + 1e-6) : whole, line = dir > 0 ? [p, q, top] : [q, p, top.map(([k, up]) => [wide - k, up]).reverse()];
      if (iron) {
        const n = Math.round(wide / 0.17); for (let i = 0; i <= n; i++) { const k = wide * i / n; b.box(at(hinge + dir * k, 0.05), [0.045, h - rise + archHeight(k - w / 2, w, rise) - 0.1, 0.045], 'metal', { yaw: d.yaw, c: tone.iron, bevel: 0.008 }); }
        for (const up of [0.24, 1.2, h - rise - 0.1]) b.box(at(hinge + dir * wide / 2, up), [wide, 0.1, 0.07], 'metal', { yaw: d.yaw, c: 0x4b4d54 });
      } else {
        b.wall(line[0], line[1], y, h, 'plank', { t: 0.12, solid: false, c: great ? 0x8a6d54 : tone.oak, top: line[2] });
        const straps = great ? [0.5, 1.9, 3.3] : [0.32, h - rise - 0.24];
        for (const face of [-1, 1]) {
          for (const up of straps) b.box(at(hinge + dir * wide * 0.46, up, face * 0.075), [wide * 0.88, great ? 0.2 : 0.1, 0.03], 'metal', { yaw: d.yaw, c: great ? tone.bronze : tone.iron, bevel: 0.008 });
          if (great) { for (let i = 1; i < 4; i++) for (let k = 0; k < 6; k++) b.turn(at(hinge + dir * wide * i / 4, 0.9 + k * 0.7, face * 0.08), [[0.07, 0], [0.06, 0.04], [0, 0.06]], 'metal', { c: tone.brass, sides: 8, tilt: face * PI / 2, yaw: d.yaw }); }
          b.turn(at(hinge + dir * wide * 0.86, great ? 1.3 : 1.12, face * 0.11), [[great ? 0.17 : 0.08, -0.018], [great ? 0.2 : 0.1, 0], [great ? 0.17 : 0.08, 0.018], [great ? 0.13 : 0.06, 0]], 'metal', { c: tone.brass, sides: 14, tilt: PI / 2, yaw: d.yaw });
        }
      }
    }, d.also);
  }
}

// Rails round the hole. They drop into the floor while the platform is in.
export const fenceId = (l, i) => 'fence_' + l.id + '_' + i;
function fence(b, l, i, y) {
  const [x, z] = l.at, line = [], n = l.r ? 12 : 4;
  if (l.r) for (let k = 0; k < n; k++) { const a = (k + 0.5) * TAU / n, r = l.r + 0.16; line.push([x + sin(a) * r, z + cos(a) * r]); }
  else { const u = l.size[0] / 2 + 0.08, v = l.size[1] / 2 + 0.08; line.push([x - u, z - v], [x + u, z - v], [x + u, z + v], [x - u, z + v]); }
  // The landing fence sinks on arrival, the fixed bars on the cage do not.
  if (l.cage) for (const s of [-1, 1]) b.block(x, y, z + s * (l.size[1] / 2 - 0.1), l.size[0] - 0.1, y + 3.1, 0.06, 0, { low: true });
  if (l.basket) for (const s of [-1, 1]) b.block(x + s * (l.size[0] / 2 - 0.1), y, z, 0.06, y + 0.96, l.size[1] - 0.1, 0, { low: true });
  b.swing(fenceId(l, i), [x, y, z], () => line.forEach((p, k) => {
    const q = line[(k + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx), mid = [(p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2], m = Math.max(1, Math.round(len / 0.34));
    b.box([p[0], y, p[1]], [0.09, 1.08, 0.09], 'metal', { yaw, c: tone.bronze }); for (const up of [0.16, 0.92]) b.box([mid[0], y + up, mid[2]], [len, 0.05, 0.05], 'metal', { yaw, c: tone.iron });
    for (let j = 1; j < m; j++) b.box([mid[0] - dx / 2 + dx * j / m, y + 0.18, mid[2] - dz / 2 + dz * j / m], [0.03, 0.78, 0.03], 'metal', { yaw, c: 0x4b4d54, bevel: 0.006 });
    b.block(mid[0], y - 0.1, mid[2], len, y + 1.08, 0.12, yaw, { low: true, gate: fenceId(l, i) });
  }), l.also);
}

// Same brass treadle on all five platforms. Keep the moving cap separate from the deck.
export const treadRadius = half => Math.min(0.9, half * 0.6);
function lift(b, l) {
  const [x, z] = l.at, y = l.stops[l.start], name = 'lift_' + l.id;
  const r = treadRadius(l.r ?? Math.min(...l.size) / 2);
  b.swing('tread_' + l.id, [x, y, z], () => {
    b.turn([x, y, z], [[r, 0], [r, 0.05], [r - 0.04, 0.07], [0, 0.07]], 'metal', { c: tone.brass, sides: 24, glow: 0.45 });
    b.turn([x, y + 0.07, z], [[r * 0.72, 0], [r * 0.7, 0.008], [0, 0.008]], 'metal', { c: tone.bronze, sides: 24 });
    for (const s of [-1, 1]) b.box([x + s * r * 0.19, y + 0.079, z], [r * 0.48, 0.006, 0.08], 'metal', { yaw: s * -0.64, c: tone.brass, glow: 0.8 });
  }, l.also);
  b.swing(name, [x, y, z], () => {
    if (l.weight) { // The weight that drives the great clock. You stand on its lid.
      b.turn([x, y - 4.2, z], [[0, 0], [0.5, 0.06], [1.45, 0.7], [1.55, 0.9], [1.55, 3.5], [1.7, 3.6], [1.7, 4.12], [1.6, 4.2], [0, 4.2]], 'metal', { c: tone.bronze, sides: 32 });
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; b.box([x + sin(a) * 1.56, y - 3.2, z + cos(a) * 1.56], [0.16, 2.6, 0.06], 'metal', { yaw: a, c: tone.brass }); }
      for (let i = 0; i < 3; i++) { const a = 0.4 + i * 2.1; b.turn([x + sin(a) * 1.3, y, z + cos(a) * 1.3], [[0.1, 0], [0.12, 0.05], [0.05, 0.1], [0, 0.1]], 'metal', { c: tone.brass, sides: 10 }); }
    } else if (l.r) {
      b.turn([x, y - 0.3, z], [[0, 0], [l.r - 0.12, 0], [l.r - 0.04, 0.05], [l.r - 0.04, 0.27], [l.r - 0.1, 0.3], [0, 0.3]], 'metal', { c: 0x5c5650, sides: 36 });
      const n = Math.round(l.r / 0.28); for (let i = -n; i < n; i++) { const k = (i + 0.5) * l.r / n, half = Math.sqrt(Math.max(0, (l.r - 0.1) ** 2 - k * k)); if (half > 0.1) b.box([x, y - 0.02, z + k], [half * 2, 0.035, l.r / n - 0.02], 'plank', { c: tone.oak, bevel: 0.006 }); }
      if (l.id === 'tower') { b.turn([x, y - 2.4, z], [[0, 0], [1.1, 0.1], [1.5, 0.5], [1.5, 1.9], [1.2, 2.1], [0, 2.1]], 'metal', { c: tone.bronze, sides: 28 }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; b.chain([x + sin(a) * 2.3, y, z + cos(a) * 2.3], [x + sin(a) * 0.5, y + 6.5, z + cos(a) * 0.5], 0, 0.16); } }
      else for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + PI / 4; b.rope([x + sin(a) * (l.r - 0.14), y, z + cos(a) * (l.r - 0.14)], [x, y + 3.4, z], 0, 0.035, 'cloth', { n: 1, c: 0x9a8a72 }); }
      if (l.id === 'rope') b.rope([x, y + 3.4, z], [x, y + 9, z], 0, 0.05, 'cloth', { n: 1, c: 0x9a8a72 });
    } else {
      const [sx, sz] = l.size, h = l.basket ? 0.95 : 3.1;
      b.box([x, y - 0.24, z], [sx - 0.06, 0.24, sz - 0.06], 'plank', { c: tone.oak, bevel: 0.02 });
      for (const i of [-1, 1]) for (const k of [-1, 1]) b.box([x + i * (sx / 2 - 0.1), y, z + k * (sz / 2 - 0.1)], [0.1, h, 0.1], 'metal', { c: tone.iron });
      if (l.basket) for (const k of [-1, 1]) for (const up of [0.4, 0.9]) b.box([x + k * (sx / 2 - 0.1), y + up, z], [0.05, 0.06, sz - 0.2], 'metal', { c: tone.iron });
      else {
        for (const i of [-1, 1]) { b.box([x + i * (sx / 2 - 0.1), y + h, z], [0.12, 0.14, sz - 0.1], 'metal', { c: tone.iron }); b.box([x, y + h, z + i * (sz / 2 - 0.1)], [sx - 0.1, 0.14, 0.12], 'metal', { c: tone.iron }); }
        for (const k of [-1, 1]) for (let i = 0; i < 13; i++) b.box([x - sx / 2 + 0.2 + i * (sx - 0.4) / 12, y, z + k * (sz / 2 - 0.1)], [0.035, h, 0.035], 'metal', { c: 0x4b4d54, bevel: 0.006 });
        for (let i = 0; i < 4; i++) b.box([x, y + h + 0.02, z - sz / 2 + 0.5 + i], [sx - 0.1, 0.08, 0.1], 'metal', { c: tone.iron });
        b.turn([x, y + h, z], [[0.3, 0], [0.34, 0.12], [0.1, 0.3], [0, 0.3]], 'metal', { c: tone.brass, sides: 14 });
      }
      for (const i of [-1, 1]) for (const k of [-1, 1]) b.chain([x + i * (sx / 2 - 0.15), y + h, z + k * (sz / 2 - 0.15)], [x, y + h + 2.6, z], 0, 0.12);
      b.chain([x, y + h + 2.6, z], [x, y + h + (l.basket ? 9 : 14), z], 0, 0.18);
    }
  }, l.also);
}

// What the oil comes up in: a tray, a rail to hold, and an iron arm bent round to the rope.
function car(b) {
  const [x, y, z] = [0, 0, 0], h = cable.hang;
  b.swing('car', [x, y, z], () => {
    b.box([x, -0.2, z], [1.7, 0.2, 1.7], 'plank', { c: tone.oak, bevel: 0.03 }); b.box([x, -0.34, z], [1.8, 0.14, 0.2], 'metal', { c: tone.iron }); b.box([x, -0.34, z], [0.2, 0.14, 1.8], 'metal', { c: tone.iron });
    for (const i of [-1, 1]) for (const k of [-1, 1]) b.box([x + i * 0.8, 0, z + k * 0.8], [0.06, 1, 0.06], 'metal', { c: tone.iron });
    for (const up of [0.5, 0.98]) { for (const i of [-1, 1]) b.box([x + i * 0.8, up, z], [0.05, 0.05, 1.6], 'metal', { c: tone.iron }); }
    for (const i of [-1, 1]) b.rope([x + i * 0.8, 0.98, z], [x, h - 0.1, z], -0.12, 0.05, 'metal', { n: 8, c: 0x5a5148 }); b.box([x, h - 0.2, z], [0.2, 0.34, 0.5], 'metal', { c: tone.bronze }); for (const k of [-0.2, 0.2]) b.turn([x - 0.07, h + 0.04, z + k], [[0.15, 0], [0.11, 0.05], [0.11, 0.09], [0.15, 0.14]], 'metal', { c: tone.brass, sides: 12, roll: -PI / 2 });
    b.rope([x + 0.62, 0.98, z - 0.8], [x + 0.62, 0.62, z - 0.8], 0, 0.02, 'metal', { n: 1 }); b.box([x + 0.62, 0.36, z - 0.8], [0.2, 0.26, 0.2], 'glass', { c: 0xffbf78, glow: 6 });
  });
}

function bridge(b) {
  const { half, hinge, gap } = span, w = half * 2, z0 = hinge, rnd = seeded(6868);
  b.swing('leaf', [0, 0, hinge], () => {
    for (let i = 0; i < 48; i++) { const z = z0 + 0.22 + i * (leaf.length - 0.2) / 48; b.box([0, -0.11, z], [w - 0.5 - rnd() * 0.12, 0.12, (leaf.length - 0.2) / 48 - 0.025], 'plank', { c: [0x9a7f66, 0x8c745e, 0xa58a70][i % 3], bevel: 0.012, ash: 0.35 }); }
    for (const x of [-3.9, -1.3, 1.3, 3.9]) b.box([x, -0.72, z0 + leaf.length / 2], [0.34, 0.62, leaf.length], 'timber', { c: tone.wood });
    for (let i = 0; i <= 5; i++) b.box([0, -0.62, z0 + 0.3 + i * (leaf.length - 0.6) / 5], [w - 0.2, 0.34, 0.3], 'metal', { c: 0x4b4d54 });
    for (const s of [-1, 1]) {
      b.box([s * (half - 0.16), -0.06, z0 + leaf.length / 2], [0.32, 0.26, leaf.length], 'metal', { c: tone.iron });
      for (const [from, to] of railed(s)) b.rail([s * (half - 0.16), 0.2, from], [s * (half - 0.16), 0.2, to], 'iron', { solid: false, h: 0.95 });
      b.turn([s * 4.2, 0.16, z0 + leaf.length - 0.7], [[0.2, 0], [0.24, 0.12], [0.1, 0.3], [0, 0.32]], 'metal', { c: tone.bronze, sides: 12 });
    }
  });
  // Drawn straight and as long as it ever gets; the winch takes up the rest.
  for (const s of [-1, 1]) { const [x, y, z] = leaf.winch; b.swing(s > 0 ? 'reel_e' : 'reel_w', [s * x, y, z], () => b.chain([s * x, y, z], [s * x, y, z + 27.2], 0, 0.5)); }
}
